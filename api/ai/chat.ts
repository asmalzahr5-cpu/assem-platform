import type { VercelRequest, VercelResponse } from '@vercel/node';
import chatbotHandler from './chatbot.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  return chatbotHandler(req, res);
}
