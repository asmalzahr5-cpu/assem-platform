import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolveArchiveIdentifierPdfUrl } from '../../serverLibraries.js';

function isBlockedPrivateUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return true;
    }
    if (
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const hostHeader = req.headers.host || 'localhost';
  const reqUrl = new URL(req.url || '/', `https://${hostHeader}`);
  const rawUrl = String(reqUrl.searchParams.get('url') || '').trim();
  const rawTitle = String(reqUrl.searchParams.get('title') || 'book').trim();
  const downloadParam = reqUrl.searchParams.get('download');
  const isDownload = downloadParam === '1' || downloadParam === 'true';
  const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;

  if (!rawUrl) {
    sendJson(res, 400, { error: 'رابط ملف PDF غير موجود' });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    sendJson(res, 400, { error: 'رابط PDF غير صالح' });
    return;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    sendJson(res, 400, { error: 'بروتوكول الرابط غير مسموح به' });
    return;
  }

  const host = parsed.hostname.toLowerCase();
  const isAllowedLibraryHost =
    host === 'foulabook.com' ||
    host === 'www.foulabook.com' ||
    host === 'downloads.hindawi.org' ||
    host === 'archive.org' ||
    host.endsWith('.archive.org');

  if (!isAllowedLibraryHost || isBlockedPrivateUrl(rawUrl)) {
    sendJson(res, 403, { error: 'المصدر غير مدرج ضمن المكتبات الموثقة' });
    return;
  }

  try {
    let targetUrl = rawUrl;
    if (host === 'archive.org' && parsed.pathname.startsWith('/details/')) {
      const ident = parsed.pathname.replace(/^\/details\//, '').split('/')[0];
      const resolved = await resolveArchiveIdentifierPdfUrl(ident);
      if (!resolved) {
        sendJson(res, 404, { error: 'لا يتوفر ملف PDF مباشر لهذا الكتاب حالياً' });
        return;
      }
      targetUrl = resolved;
    }

    const referer = host.includes('foulabook')
      ? 'https://foulabook.com/'
      : host.includes('hindawi')
      ? 'https://www.hindawi.org/'
      : 'https://archive.org/';

    const upstreamHeaders: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      Referer: referer,
      Accept: 'application/pdf,application/octet-stream,*/*;q=0.8',
    };
    if (rangeHeader && !isDownload) {
      upstreamHeaders.Range = rangeHeader;
    }

    const upstream = await fetch(targetUrl, {
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: AbortSignal.timeout(120000),
    });

    if ((!upstream.ok && upstream.status !== 206) || !upstream.body) {
      sendJson(res, upstream.status || 502, { error: 'تعذر جلب ملف PDF من المكتبة المصدر' });
      return;
    }

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    const contentLen = upstream.headers.get('content-length');
    const contentRange = upstream.headers.get('content-range');
    const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';
    const reader = upstream.body.getReader();
    const first = await reader.read();
    if (first.done || !first.value) {
      sendJson(res, 422, { error: 'ملف PDF فارغ من المصدر' });
      return;
    }

    const firstChunk = Buffer.from(first.value);
    const isByteZero = !rangeHeader || /^bytes=0-/i.test(rangeHeader);
    const startsWithPdfSignature = firstChunk.subarray(0, 5).toString('ascii') === '%PDF-';

    if (
      isByteZero &&
      !startsWithPdfSignature &&
      !contentType.includes('application/pdf') &&
      contentType.includes('text/html')
    ) {
      await reader.cancel();
      sendJson(res, 422, { error: 'هذا الملف غير متاح للتنزيل المباشر بصيغة PDF' });
      return;
    }

    const cleanFilename = `${rawTitle.replace(/[\\/:*?"<>|\r\n]+/g, '_').slice(0, 80) || 'book'}.pdf`;
    const encodedFilename = encodeURIComponent(cleanFilename);

    if (upstream.status === 206 && contentRange) {
      res.statusCode = 206;
      res.setHeader('Content-Range', contentRange);
    }
    res.setHeader('Accept-Ranges', acceptRanges);
    res.setHeader('Content-Type', 'application/pdf');
    if (contentLen) res.setHeader('Content-Length', contentLen);
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="book.pdf"; filename*=UTF-8''${encodedFilename}`
    );
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.write(firstChunk);

    req.on('close', () => {
      void reader.cancel().catch(() => {});
    });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        res.write(Buffer.from(value));
      }
    }
    res.end();
  } catch (err) {
    if (!res.headersSent) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل ملف PDF';
      sendJson(res, 502, { error: msg });
    } else {
      res.end();
    }
  }
}
