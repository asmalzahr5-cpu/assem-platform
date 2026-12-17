import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import { fetchRealLibraryCatalog, type ExternalLibraryId } from '../../serverLibraries.js';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const bodyObj = (req as IncomingMessage & { body?: unknown }).body;
  if (bodyObj && typeof bodyObj === 'object') {
    return bodyObj as Record<string, unknown>;
  }
  if (typeof bodyObj === 'string' && bodyObj.trim()) {
    try {
      return JSON.parse(bodyObj) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const {
      libraryId = 'kotobati',
      query = '',
      category = '',
      page = 1,
      limit = 30,
      globalSearch = false,
    } = body as {
      libraryId?: ExternalLibraryId;
      query?: string;
      category?: string;
      page?: number;
      limit?: number;
      globalSearch?: boolean;
    };

    const validIds: ExternalLibraryId[] = [
      'kotobati',
      'noorbook',
      'foulabook',
      'hindawi_archive',
      'archive_novels',
      'archive_books',
    ];
    const safeLibId: ExternalLibraryId = validIds.includes(libraryId)
      ? libraryId
      : 'kotobati';

    const result = await fetchRealLibraryCatalog(
      safeLibId,
      String(query || ''),
      String(category || ''),
      Number(page || 1),
      Number(limit || 30),
      {
        ai: getGeminiClient(),
        globalSearch: Boolean(globalSearch),
      }
    );

    sendJson(res, 200, {
      libraryId: safeLibId,
      books: result.books,
      thinkingNote: result.thinkingNote,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'تعذر جلب الكتب الحقيقية من المكتبة';
    sendJson(res, 500, { error: msg });
  }
}
