import type { IncomingMessage, ServerResponse } from 'node:http';
import { createAssemApp } from '../serverApp.ts';

const app = createAssemApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/';
  if (rawUrl.startsWith('/api/index')) {
    const parsed = new URL(rawUrl, 'http://localhost');
    const subPath = parsed.searchParams.get('__path');
    if (subPath !== null) {
      parsed.searchParams.delete('__path');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${subPath}${qs ? `?${qs}` : ''}`;
    }
  }
  return app(req as unknown as Parameters<typeof app>[0], res as unknown as Parameters<typeof app>[1]);
}
