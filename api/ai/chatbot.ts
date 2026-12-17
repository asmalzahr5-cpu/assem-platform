import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI } from '@google/genai';

const DEFAULT_SYSTEM_PROMPT =
  'أنت «ذكاء عاصم»، المساعد الذكي الرسمي لمنصة عاصم الكونية التي طوّرها عاصم حسن زاهر حسن زاهر. أجب على أسئلة المستخدم بدقة ووضوح وباللغة العربية، وتجنب تكرار رسالة التعريف إلا إذا سُئلت مباشرة عن هويتك.';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  try {
    const body =
      typeof req.body === 'string' && req.body.trim()
        ? JSON.parse(req.body)
        : req.body || {};

    const {
      message = '',
      history = [],
      systemInstruction,
      imageBase64,
      imageMimeType,
    } = body as {
      message?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
      systemInstruction?: string;
      imageBase64?: string;
      imageMimeType?: string;
    };

    const cleanMsg = String(message || '').trim();
    if (!cleanMsg && !imageBase64) {
      res.status(400).json({ error: 'يرجى كتابة رسالة أو إرفاق صورة.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'مفتاح GEMINI_API_KEY غير مضبوط في Environment Variables على Vercel.',
      });
      return;
    }

    const ai = new GoogleGenAI({ apiKey });

    const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = [];
    for (const turn of (Array.isArray(history) ? history : []).slice(-10)) {
      if (!turn || typeof turn.text !== 'string' || !turn.text.trim()) continue;
      contents.push({
        role: turn.role === 'model' ? 'model' : 'user',
        parts: [{ text: turn.text.trim() }],
      });
    }

    const currentParts: Array<Record<string, unknown>> = [];
    if (imageBase64 && typeof imageBase64 === 'string') {
      const cleanB64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      currentParts.push({
        inlineData: {
          mimeType: imageMimeType || 'image/jpeg',
          data: cleanB64,
        },
      });
    }
    currentParts.push({
      text: cleanMsg || 'حلل هذه الصورة واشرح محتواها بدقة بالعربية.',
    });
    contents.push({ role: 'user', parts: currentParts });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: contents as any,
      config: {
        systemInstruction: String(systemInstruction || '').trim() || DEFAULT_SYSTEM_PROMPT,
      },
    });

    const reply = (response.text || '').trim();
    if (!reply) {
      res.status(500).json({ error: 'لم يتمكن النموذج من توليد رد حالياً.' });
      return;
    }

    res.status(200).json({
      reply,
      sources: [],
      thoughts: [],
      model: 'gemini-2.5-flash',
    });
  } catch (err: unknown) {
    const messageText = err instanceof Error ? err.message : 'خطأ غير متوقع في خادم المحادثة';
    res.status(500).json({ error: messageText });
  }
}
