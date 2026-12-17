import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as serverAiMod from '../../serverAi.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const serverAi: any = serverAiMod;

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
      model = 'gemini-4-hydrogen',
      systemInstruction,
      thinkingLevel,
      useSearch = true,
      imageBase64,
      imageMimeType,
    } = body as {
      message?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
      model?: string;
      systemInstruction?: string;
      thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
      useSearch?: boolean;
      imageBase64?: string;
      imageMimeType?: string;
    };

    const cleanMsg = String(message || '').trim();
    if (!cleanMsg && !imageBase64) {
      res.status(400).json({ error: 'يرجى كتابة رسالة أو إرفاق صورة.' });
      return;
    }

    const allowedModels: Set<string> | undefined = serverAi.ALLOWED_FREE_CHAT_MODELS;
    if (allowedModels && !allowedModels.has(model)) {
      res.status(400).json({
        error: `النموذج ${model} يتطلب مفتاح API مدفوعاً. النماذج المتاحة حالياً هي gemini-4-hydrogen و gemini-3.5-flash-lite.`,
      });
      return;
    }

    const executionModel = 'gemini-3.5-flash-lite';
    const defaultSysPrompt: string =
      serverAi.ASSEM_CHATBOT_SYSTEM_PROMPT ||
      'أنت مساعد ذكي داخل منصة عاصم، أجب بدقة ووضوح باللغة العربية.';

    const isCasualGreeting =
      /^(ال+و+|ألو+|مرحبا+|مرحباً|اهلا+|أهلا+|السلام عليكم|هلا+|سلام|صباح الخير|مساء الخير|كيف حالك|كيفك|تسمعني|موجود|شكرا+|شكراً|تمام|يسعد مساك|hello|hi|hey|alo)[!؟.\s]*$/i.test(
        cleanMsg
      );

    if (isCasualGreeting && !imageBase64) {
      res.status(200).json({
        reply:
          'أهلاً بك! أنا «ذكاء عاصم»، متواجد ومستعد لمساعدتك الآن. تفضل بطرح سؤالك أو الموضوع الذي تبحث عنه وسأجيبك بدقة ووضوح!',
        sources: [],
        thoughts: [],
        model: executionModel,
      });
      return;
    }

    const groundingPromise =
      useSearch && !imageBase64 && cleanMsg.trim().length >= 3 && typeof serverAi.gatherLiveGrounding === 'function'
        ? Promise.race([
            serverAi.gatherLiveGrounding(cleanMsg),
            new Promise<{ contextText: string; sources: Array<{ title: string; url: string }> }>(
              (resolve) =>
                setTimeout(() => resolve({ contextText: '', sources: [] }), 3000)
            ),
          ])
        : Promise.resolve({ contextText: '', sources: [] });

    const inputTurns: Array<Record<string, unknown>> = [];
    for (const turn of (Array.isArray(history) ? history : []).slice(-12)) {
      if (!turn || typeof turn.text !== 'string' || !turn.text.trim()) continue;
      if (turn.role === 'user') {
        inputTurns.push({
          type: 'user_input',
          content: [{ type: 'text', text: turn.text.trim() }],
        });
      } else if (turn.role === 'model') {
        inputTurns.push({
          type: 'model_output',
          content: [{ type: 'text', text: turn.text.trim() }],
        });
      }
    }

    const grounding = await groundingPromise;

    const currentBlocks: Array<Record<string, unknown>> = [];
    if (imageBase64 && typeof imageBase64 === 'string') {
      const cleanB64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
      currentBlocks.push({
        type: 'image',
        mime_type: imageMimeType || 'image/jpeg',
        data: cleanB64,
      });
    }
    currentBlocks.push({
      type: 'text',
      text: cleanMsg || 'حلل هذه الصورة واشرح محتواها بدقة بالعربية.',
    });

    const interactionInput =
      inputTurns.length > 0
        ? [...inputTurns, { type: 'user_input', content: currentBlocks }]
        : imageBase64
        ? currentBlocks
        : cleanMsg;

    const baseSysPrompt = String(systemInstruction || '').trim() || defaultSysPrompt;
    const finalSysPrompt = grounding.contextText
      ? `${baseSysPrompt}\n\nمعلومات مرجعية محدثة للاستئناس بها عند الإجابة:\n${grounding.contextText}`
      : baseSysPrompt;

    const resolvedThinking = thinkingLevel === 'minimal' ? 'minimal' : 'low';

    let reply = '';
    let sources = grounding.sources || [];
    let thoughts: string[] = [];

    const clients = typeof serverAi.ensureClients === 'function' ? serverAi.ensureClients() : null;
    const ai = clients?.ai;

    if (ai?.interactions?.create) {
      const interaction = await Promise.race([
        ai.interactions.create({
          model: executionModel,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          input: interactionInput as any,
          system_instruction: finalSysPrompt,
          generation_config: {
            thinking_level: resolvedThinking,
          },
          store: false,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Chatbot timeout')), 9500)
        ),
      ]);

      const steps = (interaction.steps ?? []) as unknown as Array<Record<string, unknown>>;
      if (typeof serverAi.extractUrlCitations === 'function') {
        const cited = serverAi.extractUrlCitations(steps);
        if (Array.isArray(cited) && cited.length > 0) sources = cited;
      }
      if (typeof serverAi.extractThoughts === 'function') {
        thoughts = serverAi.extractThoughts(steps) || [];
      }

      const outputs = (interaction.outputs ?? []) as unknown as Array<Record<string, unknown>>;
      const textParts: string[] = [];
      for (const out of outputs) {
        if (typeof out?.text === 'string' && out.text.trim()) {
          textParts.push(out.text.trim());
        } else if (Array.isArray(out?.content)) {
          for (const c of out.content as Array<Record<string, unknown>>) {
            if (typeof c?.text === 'string' && c.text.trim()) {
              textParts.push(c.text.trim());
            }
          }
        }
      }
      reply = textParts.join('\n\n').trim();
    }

    if (!reply) {
      reply = grounding.contextText
        ? `إليك معلومات مرجعية متعلقة بطلبك:\n\n${grounding.contextText}`
        : 'تعذر توليد رد من النموذج حالياً؛ تأكد من ضبط GEMINI_API_KEY في متغيرات البيئة على Vercel ثم أعد المحاولة.';
    }

    res.status(200).json({
      reply,
      sources,
      thoughts,
      model: executionModel,
    });
  } catch (err: unknown) {
    const messageText = err instanceof Error ? err.message : 'خطأ غير متوقع في خادم المحادثة';
    res.status(500).json({ error: messageText });
  }
}
