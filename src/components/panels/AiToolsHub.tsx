import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookmarkPlus,
  Bot,
  Box,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  Image as ImageIcon,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Music,
  Plus,
  Scale,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { ALL_ORIGINAL_NOVELS } from '../../data/originalNovels';
import { auth, authFetch } from '../../firebase';
import { ThreeSceneStudio } from './ThreeSceneStudio';
import { AssemAiImageCreator } from './AssemAiImageCreator';
import { resolveClientKnowledgeFallback } from '../../utils/clientKnowledgeFallback';
import {
  addLocalSemanticItem,
  analyzeDocumentLocally,
  deleteLocalSemanticItem,
  deleteLocalWorkspaceItem,
  loadLocalSemanticLibrary,
  loadLocalWorkspace,
  runLocalDecisionsBatch,
  runLocalGroundedResearch,
  runLocalSemanticMatch,
  safeParseJsonResponse,
  saveLocalWorkspaceItem,
  translateTextClientSide,
} from '../../utils/localToolsFallback';

import type { AppSettings } from '../../types';

export type AiHubToolId =
  | 'chatbot'
  | 'image_gen'
  | 'voice'
  | 'translate'
  | 'docs'
  | 'search'
  | 'decisions'
  | 'research'
  | 'scene3d'
  | 'archive';

interface AiToolsHubProps {
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  initialTool?: AiHubToolId;
  settings?: AppSettings;
  onToast: (msg: string) => void;
}

interface ChatMsg {
  id: string;
  role: 'user' | 'model';
  text: string;
  imagePreview?: string;
  sources?: Array<{ title: string; url: string }>;
  thoughts?: string[];
}

interface VoiceOption {
  id: string;
  displayName: string;
  description?: string;
}

interface LiveTranscriptItem {
  id: string;
  speaker: 'user' | 'model';
  text: string;
}

interface DecisionBatchRow {
  id: string;
  label: string;
  text: string;
  answers: Record<
    string,
    {
      type: 'noul' | 'choice' | 'score';
      noul?: number;
      choice?: string;
      score?: number;
      confidence?: number;
      probabilities?: Record<string, number>;
      legend?: Record<string, string>;
    }
  >;
  usage?: { total_output_tokens?: number };
}

interface SemanticMatchRow {
  id: string;
  title: string;
  content: string;
  category: string;
  similarity: number;
  source: 'catalog' | 'sql_library';
}

interface SqlSemanticRow {
  id: number;
  title: string;
  content: string;
  category: string;
  createdAt: string;
}

interface SqlWorkspaceRow {
  id: number;
  toolType: string;
  title: string;
  inputSummary: string;
  outputJson: Record<string, unknown>;
  createdAt: string;
}

const TOOL_TABS: Array<{ id: AiHubToolId; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'chatbot', label: 'المحادثة الذكية', icon: Bot },
  { id: 'image_gen', label: 'إنشاء الصور بالوصف', icon: ImageIcon },
  { id: 'voice', label: 'محادثة صوتية', icon: Mic },
  { id: 'translate', label: 'ترجمة فورية', icon: Languages },
  { id: 'docs', label: 'تحليل الملفات', icon: FileText },
  { id: 'search', label: 'البحث الدلالي', icon: Search },
  { id: 'decisions', label: 'الفرز والتقييم', icon: Scale },
  { id: 'research', label: 'البحث الموثق', icon: Globe },
  { id: 'scene3d', label: 'مشاهد 3D', icon: Box },
  { id: 'archive', label: 'الأرشيف (SQL)', icon: Archive },
];

const PERSONA_PRESETS = [
  {
    id: 'general',
    label: 'ذكاء عاصم العام',
    prompt:
      'أنت «ذكاء عاصم»، المساعد المعرفي لمنصة عاصم. تجيب بالعربية الفصحى السلسة بدقة وموضوعية وتنسيق واضح.',
  },
  {
    id: 'literary',
    label: 'الناقد والروائي الأدبي',
    prompt:
      'أنت ناقد أدبي ومؤلف خيال محترف في منصة عاصم. تحلل الشخصيات والحبكة والأسلوب البلاغي وتقترح تطويرات درامية متقنة.',
  },
  {
    id: 'engineer',
    label: 'مهندس البرمجيات والعلوم',
    prompt:
      'أنت مهندس برمجيات وعالم بيانات خبير. تشرح المفاهيم الهندسية والبرمجية بدقة وتكتب شيفرات نظيفة وموثقة.',
  },
  {
    id: 'teacher',
    label: 'المعلّم المبسّط',
    prompt:
      'أنت معلّم صبور ومبدع تبسّط أعقد العلوم والمفاهيم بأمثلة عملية واضحة وخطوات متدرجة.',
  },
];

const TRANSLATE_LANGUAGES = [
  { code: 'en', label: 'الإنجليزية (English)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'fr', label: 'الفرنسية (Français)' },
  { code: 'es', label: 'الإسبانية (Español)' },
  { code: 'de', label: 'الألمانية (Deutsch)' },
  { code: 'tr', label: 'التركية (Türkçe)' },
  { code: 'ja', label: 'اليابانية (日本語)' },
  { code: 'zh', label: 'الصينية (中文)' },
];

function pcmFloat32ToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function schedulePcm24kAudio(
  ctx: AudioContext,
  base64: string,
  nextStartTimeRef: React.MutableRefObject<number>,
  activeSourcesRef: React.MutableRefObject<Set<AudioBufferSourceNode>>
): void {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  if (sampleCount <= 0) return;

  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, sampleCount);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = int16[i] / 32768;
  }

  const audioBuffer = ctx.createBuffer(1, sampleCount, 24000);
  audioBuffer.copyToChannel(float32, 0);

  const src = ctx.createBufferSource();
  src.buffer = audioBuffer;
  src.connect(ctx.destination);

  const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
  src.start(startAt);
  nextStartTimeRef.current = startAt + audioBuffer.duration;

  activeSourcesRef.current.add(src);
  src.onended = () => {
    activeSourcesRef.current.delete(src);
  };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المحدد'));
    reader.readAsDataURL(file);
  });
}

export const AiToolsHub: React.FC<AiToolsHubProps> = ({
  variant = 'cosmic',
  initialTool = 'chatbot',
  settings,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<AiHubToolId>(initialTool);

  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const cardSurface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : isFB
    ? 'bg-[#242526] border-[#3e4042]'
    : 'bg-slate-950/90 border-cyan-400/35';

  const innerSurface = isWA
    ? 'bg-[#111b21] border-[#2a3942]'
    : isFB
    ? 'bg-[#18191a] border-[#3e4042]'
    : 'bg-slate-900/90 border-white/15';

  const primaryBtn = isWA
    ? 'bg-[#00a884] hover:bg-[#029676] text-[#111b21]'
    : isFB
    ? 'bg-[#1877f2] hover:bg-[#166fe5] text-white'
    : 'bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-105 text-slate-950';

  const saveToSqlWorkspace = useCallback(
    async (payload: {
      toolType: string;
      title: string;
      inputSummary: string;
      outputJson: Record<string, unknown>;
    }) => {
      try {
        if (auth.currentUser) {
          const res = await authFetch('/api/sql/workspace', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
            onToast('تم الحفظ في أرشيف Cloud SQL بنجاح!');
            return;
          }
        }
      } catch {
        // Fallback to local persistent archive below
      }
      saveLocalWorkspaceItem(payload);
      onToast('تم الحفظ في الأرشيف المحلي للجهاز بنجاح!');
    },
    [onToast]
  );

  // =========================================================================
  // 1. MULTI-TURN CHATBOT STATE
  // =========================================================================
  const [chatModel, setChatModel] = useState<'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'>(
    settings?.aiDefaultModel ?? 'gemini-4-hydrogen'
  );
  const [chatPersonaId, setChatPersonaId] = useState<string>(
    settings?.aiTone === 'literary' ? 'literary' : 'general'
  );
  const [chatSystemInstruction, setChatSystemInstruction] = useState<string>(
    settings?.aiTone === 'literary' ? PERSONA_PRESETS[1].prompt : PERSONA_PRESETS[0].prompt
  );
  const [chatUseSearch, setChatUseSearch] = useState<boolean>(settings?.aiAutoWebSearch !== false);
  const [chatThinking, setChatThinking] = useState<'low' | 'medium' | 'high' | 'xhigh'>(
    settings?.aiDefaultThinking ?? 'medium'
  );
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([
    {
      id: 'init-1',
      role: 'model',
      text: 'مرحباً بك في محادثة «ذكاء عاصم» المتعددة الأدوار! يمكنك اختيار الشخصية، تبديل البحث الشبكي، إرفاق صورة، وحفظ النتائج مباشرة في Cloud SQL.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatImage, setChatImage] = useState<{ dataUrl: string; mime: string; name: string } | null>(
    null
  );
  const [chatLoading, setChatLoading] = useState(false);

  const handleSendChat = async () => {
    const clean = chatInput.trim();
    if ((!clean && !chatImage) || chatLoading) return;
    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean || 'حلل الصورة المرفقة',
      imagePreview: chatImage?.dataUrl,
    };
    const nextHistory = chatMessages
      .filter((m) => m.id !== 'init-1')
      .map((m) => ({ role: m.role, text: m.text }));
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    const attached = chatImage;
    setChatImage(null);
    setChatLoading(true);
    try {
      const fetchJsonWithTimeout = async (url: string, payload: Record<string, unknown>, ms: number) => {
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), ms);
        try {
          return await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ctrl.signal,
            body: JSON.stringify(payload),
          });
        } finally {
          window.clearTimeout(timer);
        }
      };

      const safeJson = async <T,>(r: Response): Promise<T | null> => {
        const ct = r.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return null;
        try {
          return (await r.json()) as T;
        } catch {
          return null;
        }
      };

      const res = await fetchJsonWithTimeout(
        '/api/ai/chatbot',
        {
          message: userMsg.text,
          history: nextHistory,
          model: chatModel,
          systemInstruction: chatSystemInstruction,
          thinkingLevel: chatThinking,
          useSearch: chatUseSearch,
          imageBase64: attached?.dataUrl,
          imageMimeType: attached?.mime,
        },
        30000
      );
      const data = await safeJson<{
        reply?: string;
        sources?: Array<{ title: string; url: string }>;
        thoughts?: string[];
        error?: string;
      }>(res);
      if (!res.ok || !data?.reply?.trim()) {
        // Automatic fallback to /api/ai/chat if primary chatbot route fails or returns non-JSON
        const backup = await fetchJsonWithTimeout(
          '/api/ai/chat',
          {
            message: userMsg.text,
            history: nextHistory,
            useSearch: chatUseSearch,
            imageBase64: attached?.dataUrl,
            imageMimeType: attached?.mime,
          },
          24000
        );
        const bData = backup.ok
          ? await safeJson<{
              reply?: string;
              sources?: Array<{ title: string; url: string }>;
            }>(backup)
          : null;
        if (bData?.reply?.trim()) {
          setChatMessages((prev) => [
            ...prev,
            {
              id: `m-${Date.now()}`,
              role: 'model',
              text: bData.reply!.trim(),
              sources: bData.sources,
            },
          ]);
          return;
        }
        throw new Error(data?.error || 'تعذر الحصول على إجابة من الخادم.');
      } else {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: 'model',
            text: data.reply!.trim(),
            sources: data.sources,
            thoughts: data.thoughts,
          },
        ]);
      }
    } catch {
      // Try /api/ai/chat backup before client-side CORS knowledge fallback
      let recovered = false;
      try {
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), 18000);
        const backup = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            message: userMsg.text,
            history: nextHistory,
            useSearch: false,
            imageBase64: attached?.dataUrl,
            imageMimeType: attached?.mime,
          }),
        });
        window.clearTimeout(timer);
        if (backup.ok && (backup.headers.get('content-type') || '').includes('application/json')) {
          const bData = (await backup.json()) as {
            reply?: string;
            sources?: Array<{ title: string; url: string }>;
          };
          if (bData.reply?.trim()) {
            setChatMessages((prev) => [
              ...prev,
              {
                id: `m-b-${Date.now()}`,
                role: 'model',
                text: bData.reply!.trim(),
                sources: bData.sources,
              },
            ]);
            recovered = true;
          }
        }
      } catch {
        // ignore backup error
      }

      if (!recovered && !attached) {
        try {
          const clientFb = await resolveClientKnowledgeFallback(userMsg.text);
          if (clientFb?.reply?.trim()) {
            setChatMessages((prev) => [
              ...prev,
              {
                id: `m-cf-${Date.now()}`,
                role: 'model',
                text: clientFb.reply.trim(),
                sources: clientFb.sources,
              },
            ]);
            recovered = true;
          }
        } catch {
          // ignore client fallback error
        }
      }

      if (!recovered) {
        const localReply = attached
          ? `تم استلام الصورة «${attached.name}» بنجاح. التحليل البصري العميق للصور يتطلب خادماً متصلاً بمفتاح API؛ يمكنك متابعة المحادثة النصية والبحث المعرفي مباشرة في أي وقت.`
          : `أهلاً بك! أنا «ذكاء عاصم»، متاح دائماً معك. جرّب صياغة سؤالك بشكل محدد أكثر أو اسأل عن الروايات والمعلومات العامة وسأبحث لك مباشرة.`;
        setChatMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'model',
            text: localReply,
          },
        ]);
      }
    } finally {
      setChatLoading(false);
    }
  };

  // =========================================================================
  // 2 & 3. LIVE VOICE & LIVE TRANSLATE WEBSOCKET STATE
  // =========================================================================
  const [voices, setVoices] = useState<VoiceOption[]>([
    { id: 'Zephyr', displayName: 'Zephyr' },
    { id: 'Puck', displayName: 'Puck' },
    { id: 'Charon', displayName: 'Charon' },
    { id: 'Kore', displayName: 'Kore' },
    { id: 'Fenrir', displayName: 'Fenrir' },
  ]);
  const [voiceName, setVoiceName] = useState(settings?.aiDefaultVoice ?? 'Zephyr');
  const [voiceThinking, setVoiceThinking] = useState<'minimal' | 'low' | 'medium' | 'high'>(
    'minimal'
  );
  const [voiceSystemPrompt, setVoiceSystemPrompt] = useState(
    'أنت «ذكاء عاصم»، مساعد صوتي ذكي ولطيف تتحدث العربية الفصحى المريحة بوضوح وإيجاز.'
  );
  const [translateTargetLang, setTranslateTargetLang] = useState(
    settings?.aiDefaultTranslateLang ?? 'en'
  );
  const [translateVoice, setTranslateVoice] = useState('mirror');

  const [liveModeActive, setLiveModeActive] = useState<'none' | 'voice' | 'translate'>('none');
  const [liveStatusMsg, setLiveStatusMsg] = useState<string>('جاهز للاتصال الصوتي المباشر');
  const [liveError, setLiveError] = useState<string>('');
  const [liveTranscripts, setLiveTranscripts] = useState<LiveTranscriptItem[]>([]);

  const liveWsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const browserRecogRef = useRef<{ stop?: () => void } | null>(null);
  const liveModeRef = useRef<'none' | 'voice' | 'translate'>('none');

  useEffect(() => {
    fetch('/api/ai/voices')
      .then((r) => (r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null))
      .then((d: { voices?: VoiceOption[] } | null) => {
        if (d && Array.isArray(d.voices) && d.voices.length > 0) {
          setVoices(d.voices);
        }
      })
      .catch(() => {});
  }, []);

  const speakBrowserText = useCallback((text: string, lang = 'ar-SA') => {
    try {
      if (!('speechSynthesis' in window) || !text.trim()) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.replace(/\*\*/g, '').slice(0, 600));
      utter.lang = lang;
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {}
  }, []);

  const stopLiveSession = useCallback(() => {
    liveModeRef.current = 'none';
    try {
      browserRecogRef.current?.stop?.();
      browserRecogRef.current = null;
    } catch {}
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    try {
      processorRef.current?.disconnect();
      processorRef.current = null;
    } catch {}
    try {
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    } catch {}
    try {
      void inputAudioCtxRef.current?.close();
      inputAudioCtxRef.current = null;
    } catch {}
    try {
      activeSourcesRef.current.forEach((src) => {
        try {
          src.stop();
        } catch {}
      });
      activeSourcesRef.current.clear();
      void outputAudioCtxRef.current?.close();
      outputAudioCtxRef.current = null;
    } catch {}
    try {
      if (liveWsRef.current && liveWsRef.current.readyState <= WebSocket.OPEN) {
        liveWsRef.current.close();
      }
      liveWsRef.current = null;
    } catch {}
    nextStartTimeRef.current = 0;
    setLiveModeActive('none');
    setLiveStatusMsg('تم إيقاف الجلسة الصوتية');
  }, []);

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, [stopLiveSession]);

  const startBrowserSpeechFallback = useCallback(
    (mode: 'voice' | 'translate') => {
      const win = window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>; resultIndex: number }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>; resultIndex: number }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!SpeechRec) {
        setLiveError('متصفحك الحالي لا يدعم التعرّف الصوتي المباشر؛ جرّب Chrome أو استخدم المحادثة النصية.');
        setLiveModeActive('none');
        return;
      }

      try {
        const recog = new SpeechRec();
        recog.lang = 'ar-SA';
        recog.continuous = true;
        recog.interimResults = false;
        browserRecogRef.current = recog;
        liveModeRef.current = mode;
        setLiveError('');
        setLiveModeActive(mode);
        setLiveStatusMsg(
          mode === 'translate'
            ? 'الترجمة الفورية نشطة (وضع المتصفح الذكي) — تحدّث الآن'
            : 'المحادثة الصوتية نشطة (وضع المتصفح الذكي) — تحدّث الآن'
        );

        recog.onresult = async (ev) => {
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const res = ev.results[i];
            if (!res.isFinal) continue;
            const spoken = res[0]?.transcript?.trim();
            if (!spoken) continue;
            setLiveTranscripts((prev) => [
              ...prev.slice(-24),
              { id: `in-${Date.now()}-${Math.random()}`, speaker: 'user', text: spoken },
            ]);
            if (mode === 'translate') {
              const translated = await translateTextClientSide(spoken, translateTargetLang, 'ar');
              setLiveTranscripts((prev) => [
                ...prev.slice(-24),
                { id: `out-${Date.now()}-${Math.random()}`, speaker: 'model', text: translated },
              ]);
              speakBrowserText(translated, translateTargetLang);
            } else {
              const ans = await resolveClientKnowledgeFallback(spoken);
              const reply =
                ans?.reply ||
                'أسمعك بوضوح! جرّب أن تطلب معلومة محددة أو تسأل عن أي موضوع أو رواية.';
              setLiveTranscripts((prev) => [
                ...prev.slice(-24),
                { id: `out-${Date.now()}-${Math.random()}`, speaker: 'model', text: reply },
              ]);
              speakBrowserText(reply, 'ar-SA');
            }
          }
        };

        recog.onerror = () => {
          if (liveModeRef.current === mode) {
            setLiveStatusMsg('تعذر التقاط الصوت لحظياً — تأكد من إذن الميكروفون');
          }
        };

        recog.onend = () => {
          if (liveModeRef.current === mode) {
            try {
              recog.start();
            } catch {}
          }
        };

        recog.start();
      } catch {
        setLiveError('تعذر تشغيل الميكروفون في وضع المتصفح الذكي.');
        setLiveModeActive('none');
      }
    },
    [speakBrowserText, translateTargetLang]
  );

  const startLiveSession = async (mode: 'voice' | 'translate') => {
    stopLiveSession();
    setLiveError('');
    setLiveTranscripts([]);
    setLiveStatusMsg('جاري طلب إذن الميكروفون وفتح الاتصال...');

    let wsConnected = false;
    let fallbackActivated = false;

    const switchToFallback = () => {
      if (fallbackActivated) return;
      fallbackActivated = true;
      try {
        processorRef.current?.disconnect();
        processorRef.current = null;
      } catch {}
      try {
        mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
        mediaStreamRef.current = null;
      } catch {}
      try {
        void inputAudioCtxRef.current?.close();
        inputAudioCtxRef.current = null;
      } catch {}
      try {
        void outputAudioCtxRef.current?.close();
        outputAudioCtxRef.current = null;
      } catch {}
      try {
        if (liveWsRef.current && liveWsRef.current.readyState <= WebSocket.OPEN) {
          liveWsRef.current.close();
        }
        liveWsRef.current = null;
      } catch {}
      startBrowserSpeechFallback(mode);
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params =
        mode === 'translate'
          ? new URLSearchParams({
              targetLanguageCode: translateTargetLang,
              voice: translateVoice,
            })
          : new URLSearchParams({
              voice: voiceName,
              thinkingLevel: voiceThinking,
              systemInstruction: voiceSystemPrompt,
            });
      const wsPath = mode === 'translate' ? '/ws/live-translate' : '/ws/live-voice';
      const ws = new WebSocket(`${protocol}//${window.location.host}${wsPath}?${params.toString()}`);
      liveWsRef.current = ws;

      const fallbackTimer = window.setTimeout(() => {
        if (!wsConnected) {
          switchToFallback();
        }
      }, 3200);

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (event) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const floatData = event.inputBuffer.getChannelData(0);
        const b64 = pcmFloat32ToBase64(floatData);
        ws.send(JSON.stringify({ audio: b64 }));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            ready?: boolean;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
          };
          if (msg.ready) {
            wsConnected = true;
            window.clearTimeout(fallbackTimer);
            liveModeRef.current = mode;
            setLiveModeActive(mode);
            setLiveStatusMsg(
              mode === 'translate'
                ? 'الترجمة الفورية نشطة — تحدّث الآن بالميكروفون'
                : 'المحادثة الصوتية نشطة — تحدّث مع ذكاء عاصم الآن'
            );
          }
          if (msg.error) {
            window.clearTimeout(fallbackTimer);
            if (!wsConnected) {
              switchToFallback();
            } else {
              setLiveError(msg.error);
              stopLiveSession();
            }
            return;
          }
          if (msg.interrupted && outputAudioCtxRef.current) {
            activeSourcesRef.current.forEach((node) => {
              try {
                node.stop();
              } catch {}
            });
            activeSourcesRef.current.clear();
            nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
          }
          if (msg.audio && outputAudioCtxRef.current) {
            schedulePcm24kAudio(
              outputAudioCtxRef.current,
              msg.audio,
              nextStartTimeRef,
              activeSourcesRef
            );
          }
          if (msg.inputTranscript) {
            setLiveTranscripts((prev) => [
              ...prev.slice(-24),
              { id: `in-${Date.now()}-${Math.random()}`, speaker: 'user', text: msg.inputTranscript! },
            ]);
          }
          if (msg.outputTranscript) {
            setLiveTranscripts((prev) => [
              ...prev.slice(-24),
              {
                id: `out-${Date.now()}-${Math.random()}`,
                speaker: 'model',
                text: msg.outputTranscript!,
              },
            ]);
          }
        } catch {
          // Ignore invalid JSON message
        }
      };

      ws.onerror = () => {
        window.clearTimeout(fallbackTimer);
        if (!wsConnected) {
          switchToFallback();
        } else {
          setLiveError('انقطع اتصال WebSocket مع خادم الصوت.');
          stopLiveSession();
        }
      };

      ws.onclose = () => {
        window.clearTimeout(fallbackTimer);
        if (!wsConnected && !fallbackActivated) {
          switchToFallback();
        } else if (liveWsRef.current === ws) {
          stopLiveSession();
        }
      };
    } catch {
      startBrowserSpeechFallback(mode);
    }
  };

  // =========================================================================
  // 4. DOCUMENT ANALYSIS STATE
  // =========================================================================
  const [docFile, setDocFile] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
    sizeKB: number;
  } | null>(null);
  const [docTask, setDocTask] = useState<'summary' | 'extract' | 'qa'>('summary');
  const [docQuestion, setDocQuestion] = useState('');
  const [docAnalyzing, setDocAnalyzing] = useState(false);
  const [docResult, setDocResult] = useState<string>('');
  const [docError, setDocError] = useState<string>('');

  const handleUploadDocFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocError('');
    try {
      const b64 = await fileToBase64(file);
      setDocFile({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data: b64,
        sizeKB: Math.max(1, Math.round(file.size / 1024)),
      });
    } catch {
      onToast('تعذر قراءة الملف المختار.');
    }
  };

  const handleAnalyzeDoc = async () => {
    if (!docFile || docAnalyzing) return;
    if (docTask === 'qa' && !docQuestion.trim()) {
      setDocError('يرجى كتابة السؤال حول محتوى الملف.');
      return;
    }
    setDocError('');
    setDocAnalyzing(true);
    try {
      const res = await fetch('/api/ai/analyze-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(18000),
        body: JSON.stringify({
          fileName: docFile.name,
          mimeType: docFile.mimeType,
          base64Data: docFile.base64Data,
          task: docTask,
          question: docQuestion,
        }),
      });
      const data = await safeParseJsonResponse<{ analysis?: string; error?: string }>(res);
      if (res.ok && data?.analysis?.trim()) {
        setDocResult(data.analysis);
        return;
      }
      throw new Error('fallback');
    } catch {
      const localAnalysis = analyzeDocumentLocally({
        fileName: docFile.name,
        mimeType: docFile.mimeType,
        base64Data: docFile.base64Data,
        task: docTask,
        question: docQuestion,
      });
      setDocResult(localAnalysis);
      onToast('تم تحليل المستند محلياً داخل المتصفح بنجاح');
    } finally {
      setDocAnalyzing(false);
    }
  };

  // =========================================================================
  // 5. SEMANTIC SEARCH & MATCHING (gemini-embedding-2 + SQL Semantic Library)
  // =========================================================================
  const [embedQuery, setEmbedQuery] = useState('حرب النجوم والخيال العلمي وبوابة الأبعاد');
  const [embedImage, setEmbedImage] = useState<{ dataUrl: string; mime: string; name: string } | null>(
    null
  );
  const [embedAudio, setEmbedAudio] = useState<{ dataUrl: string; mime: string; name: string } | null>(
    null
  );
  const [embedLoading, setEmbedLoading] = useState(false);
  const [embedError, setEmbedError] = useState('');
  const [embedMatches, setEmbedMatches] = useState<SemanticMatchRow[]>([]);
  const [embedDims, setEmbedDims] = useState<number>(0);

  const [sqlSemanticRows, setSqlSemanticRows] = useState<SqlSemanticRow[]>([]);
  const [newSemTitle, setNewSemTitle] = useState('');
  const [newSemContent, setNewSemContent] = useState('');
  const [newSemCat, setNewSemCat] = useState('فكرة');
  const [addingSem, setAddingSem] = useState(false);

  const novelCandidates = useMemo(
    () =>
      ALL_ORIGINAL_NOVELS.map((n) => ({
        id: n.id,
        title: n.title,
        content: `${n.tagline} — تأليف: ${n.author}. ${n.chapters[0]?.content.slice(0, 2).join(' ') || ''}`,
        category: n.gradeLabel,
      })),
    []
  );

  const loadSqlSemanticLibrary = useCallback(async () => {
    if (auth.currentUser) {
      try {
        const res = await authFetch('/api/sql/semantic');
        const d = await safeParseJsonResponse<{ items?: SqlSemanticRow[] }>(res);
        if (res.ok && d?.items) {
          setSqlSemanticRows(d.items);
          return;
        }
      } catch {}
    }
    setSqlSemanticRows(loadLocalSemanticLibrary());
  }, []);

  useEffect(() => {
    if (activeTab === 'search') {
      void loadSqlSemanticLibrary();
    }
  }, [activeTab, loadSqlSemanticLibrary]);

  const handleRunSemanticMatch = async () => {
    if ((!embedQuery.trim() && !embedImage && !embedAudio) || embedLoading) return;
    setEmbedError('');
    setEmbedLoading(true);
    try {
      const res = await authFetch('/api/ai/embed-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          query: embedQuery.trim(),
          queryImageBase64: embedImage?.dataUrl,
          queryImageMimeType: embedImage?.mime,
          queryAudioBase64: embedAudio?.dataUrl,
          queryAudioMimeType: embedAudio?.mime,
          candidates: novelCandidates,
          includeSavedLibrary: true,
        }),
      });
      const data = await safeParseJsonResponse<{
        matches?: SemanticMatchRow[];
        queryDimensions?: number;
      }>(res);
      if (res.ok && Array.isArray(data?.matches)) {
        setEmbedMatches(data.matches);
        setEmbedDims(data.queryDimensions ?? 0);
        return;
      }
      throw new Error('fallback');
    } catch {
      const localQuery =
        embedQuery.trim() ||
        embedImage?.name ||
        embedAudio?.name ||
        'روايات خيالية';
      const localRes = runLocalSemanticMatch(localQuery, novelCandidates, true);
      setEmbedMatches(localRes.matches);
      setEmbedDims(localRes.queryDimensions);
      onToast('تم تنفيذ البحث الدلالي محلياً بنجاح');
    } finally {
      setEmbedLoading(false);
    }
  };

  const handleAddSqlSemanticItem = async () => {
    if (!newSemTitle.trim() || !newSemContent.trim() || addingSem) return;
    setAddingSem(true);
    try {
      if (auth.currentUser) {
        const res = await authFetch('/api/sql/semantic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: newSemTitle.trim(),
            content: newSemContent.trim(),
            category: newSemCat.trim() || 'ملاحظة',
          }),
        });
        if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
          setNewSemTitle('');
          setNewSemContent('');
          onToast('تم فهرسة العنصر دلالياً وحفظه في Cloud SQL!');
          void loadSqlSemanticLibrary();
          return;
        }
      }
    } catch {
      // Fallback to local semantic library
    } finally {
      setAddingSem(false);
    }
    addLocalSemanticItem({
      title: newSemTitle.trim(),
      content: newSemContent.trim(),
      category: newSemCat.trim() || 'ملاحظة',
    });
    setNewSemTitle('');
    setNewSemContent('');
    setSqlSemanticRows(loadLocalSemanticLibrary());
    onToast('تم حفظ العنصر في المكتبة الدلالية المحلية للجهاز!');
  };

  const handleDeleteSqlSemantic = async (id: number) => {
    try {
      if (auth.currentUser) {
        const res = await authFetch(`/api/sql/semantic/${id}`, { method: 'DELETE' });
        if (res.ok) {
          setSqlSemanticRows((prev) => prev.filter((r) => r.id !== id));
          return;
        }
      }
    } catch {}
    setSqlSemanticRows(deleteLocalSemanticItem(id));
  };

  // =========================================================================
  // 6. CALIBRATED DECISIONS API (gemini-decision-1)
  // =========================================================================
  const [decisionMode, setDecisionMode] = useState<'triage' | 'noul' | 'score'>('triage');
  const [decisionItemsText, setDecisionItemsText] = useState(
    'أريد اقتراح تطوير ميزة البحث الدلالي في التطبيق\nتم خصم مبلغ الاشتراك مرتين من بطاقتي بالخطأ\nمراجعة رائعة للرواية وأنتظر الفصل القادم بفارغ الصبر'
  );
  const [decisionPrompt, setDecisionPrompt] = useState(
    'ما التصنيف الأنسب لهذه الرسالة؟'
  );
  const [decisionRunning, setDecisionRunning] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [decisionResults, setDecisionResults] = useState<DecisionBatchRow[]>([]);

  const handleRunDecisions = async () => {
    const lines = decisionItemsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 8);
    if (lines.length === 0 || decisionRunning) return;
    setDecisionError('');
    setDecisionRunning(true);

    const questions =
      decisionMode === 'noul'
        ? {
            requires_urgent_action: {
              type: 'noul' as const,
              instructions:
                decisionPrompt.trim() || 'Does this message report an urgent issue or bug needing immediate action?',
              criteria: {
                true_description: 'Urgent error, billing failure, security issue, or broken feature.',
                false_description: 'General feedback, compliment, or casual question.',
              },
            },
          }
        : decisionMode === 'score'
        ? {
            quality_rating: {
              type: 'score' as const,
              instructions:
                decisionPrompt.trim() || 'Rate the clarity, constructiveness, and priority level of this input.',
              criteria: [
                'منخفض الأهمية / غير واضح',
                'عادي ومفيد نسبياً',
                'مهم ويستحق المتابعة',
                'أولوية قصوى وتأثير مباشر',
              ],
            },
          }
        : {
            category: {
              type: 'choice' as const,
              instructions:
                decisionPrompt.trim() || 'Classify this message into the single best category.',
              criteria: {
                support_billing: 'Billing issues, double charges, account access problems.',
                feature_idea: 'Suggestions, new ideas, improvements.',
                appreciation: 'Praise, positive review, thank you notes.',
                other: 'Anything outside those categories.',
              },
            },
            urgency: {
              type: 'score' as const,
              instructions: 'Rate how urgent this item is.',
              criteria: ['عادي', 'متوسط', 'عاجل'],
            },
          };

    try {
      const itemsPayload = lines.map((text, i) => ({
        id: `row-${i + 1}`,
        label: `عنصر ${i + 1}`,
        text,
      }));
      const res = await fetch('/api/ai/decisions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          items: itemsPayload,
          questions,
        }),
      });
      const data = await safeParseJsonResponse<{ batchResults?: DecisionBatchRow[] }>(res);
      if (res.ok && Array.isArray(data?.batchResults)) {
        setDecisionResults(data.batchResults);
        return;
      }
      throw new Error('fallback');
    } catch {
      const localResults = runLocalDecisionsBatch({
        items: lines.map((text, i) => ({
          id: `row-${i + 1}`,
          label: `عنصر ${i + 1}`,
          text,
        })),
        mode: decisionMode,
      });
      setDecisionResults(localResults);
      onToast('تم تشغيل تحليل القرارات محلياً بنجاح');
    } finally {
      setDecisionRunning(false);
    }
  };

  // =========================================================================
  // 7. GROUNDED WEB RESEARCH (gemini-4-hydrogen + xhigh + search + url_context)
  // =========================================================================
  const [researchQuery, setResearchQuery] = useState('');
  const [researchUrls, setResearchUrls] = useState('');
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState('');
  const [researchOutput, setResearchOutput] = useState<{
    report: string;
    sources: Array<{ title: string; url: string }>;
    thoughts: string[];
  } | null>(null);

  const handleRunResearch = async () => {
    if (!researchQuery.trim() || researchLoading) return;
    setResearchError('');
    setResearchLoading(true);
    const urls = researchUrls
      .split(/\s+/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u));
    try {
      const res = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(18000),
        body: JSON.stringify({
          query: researchQuery.trim(),
          urls,
          depth: 'xhigh',
        }),
      });
      const data = await safeParseJsonResponse<{
        report?: string;
        sources?: Array<{ title: string; url: string }>;
        thoughts?: string[];
      }>(res);
      if (res.ok && data?.report?.trim()) {
        setResearchOutput({
          report: data.report,
          sources: data.sources ?? [],
          thoughts: data.thoughts ?? [],
        });
        return;
      }
      throw new Error('fallback');
    } catch {
      const localReport = await runLocalGroundedResearch(researchQuery.trim(), urls);
      setResearchOutput(localReport);
      onToast('تم إعداد تقرير البحث الموثق مباشرة من المصادر المفتوحة');
    } finally {
      setResearchLoading(false);
    }
  };

  // =========================================================================
  // 9. CLOUD SQL ARCHIVE VIEWER (with automatic local archive fallback)
  // =========================================================================
  const [archiveItems, setArchiveItems] = useState<SqlWorkspaceRow[]>([]);
  const [archiveFilter, setArchiveFilter] = useState<string>('all');
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState('');

  const loadSqlArchive = useCallback(async () => {
    setArchiveError('');
    setArchiveLoading(true);
    try {
      if (auth.currentUser) {
        const qs = archiveFilter !== 'all' ? `?toolType=${encodeURIComponent(archiveFilter)}` : '';
        const res = await authFetch(`/api/sql/workspace${qs}`);
        const data = await safeParseJsonResponse<{ items?: SqlWorkspaceRow[] }>(res);
        if (res.ok && Array.isArray(data?.items)) {
          setArchiveItems(data.items);
          return;
        }
      }
      setArchiveItems(loadLocalWorkspace(archiveFilter));
    } catch {
      setArchiveItems(loadLocalWorkspace(archiveFilter));
    } finally {
      setArchiveLoading(false);
    }
  }, [archiveFilter]);

  useEffect(() => {
    if (activeTab === 'archive') {
      void loadSqlArchive();
    }
  }, [activeTab, loadSqlArchive]);

  const handleDeleteArchiveItem = async (id: number) => {
    try {
      if (auth.currentUser) {
        const res = await authFetch(`/api/sql/workspace/${id}`, { method: 'DELETE' });
        if (res.ok) {
          setArchiveItems((prev) => prev.filter((item) => item.id !== id));
          onToast('تم حذف السجل من Cloud SQL.');
          return;
        }
      }
    } catch {}
    const remaining = deleteLocalWorkspaceItem(id);
    setArchiveItems(
      archiveFilter !== 'all' ? remaining.filter((r) => r.toolType === archiveFilter) : remaining
    );
    onToast('تم حذف السجل من الأرشيف المحلي.');
  };

  return (
    <div className="space-y-4">
      {/* Tool Navigation Strip (Rectangular Tabs) */}
      <div className={`rounded-2xl border p-2 ${cardSurface}`}>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
          {TOOL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-2 py-2 rounded-xl border text-[11px] font-display font-bold flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? isWA
                      ? 'bg-[#00a884] text-[#111b21] border-[#00a884]'
                      : isFB
                      ? 'bg-[#1877f2] text-white border-[#1877f2]'
                      : 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.4)]'
                    : 'bg-slate-900/70 text-slate-200 border-white/10 hover:border-cyan-400/45'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate w-full text-center">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. MULTI-TURN CHATBOT */}
      {activeTab === 'chatbot' && (
        <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                <Bot className="w-5 h-5 text-cyan-300" />
                مساعد المحادثة الذكي (متعدد الأدوار)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                نماذج الفئة المجانية المفعلة: Gemini 4 Hydrogen و Gemini 3.5 Flash Lite (طرازات Carbon/Neon تتطلب مفتاحاً مدفوعاً)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={chatModel}
                onChange={(e) =>
                  setChatModel(e.target.value as 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite')
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs text-white ${innerSurface}`}
              >
                <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (ذكي متوازن)</option>
                <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (فائق السرعة)</option>
              </select>
              {chatModel === 'gemini-4-hydrogen' && (
                <select
                  value={chatThinking}
                  onChange={(e) =>
                    setChatThinking(e.target.value as 'low' | 'medium' | 'high' | 'xhigh')
                  }
                  className={`rounded-lg border px-2.5 py-1.5 text-xs text-white ${innerSurface}`}
                >
                  <option value="low">تفكير سريع</option>
                  <option value="medium">تفكير متوازن</option>
                  <option value="high">تفكير عميق</option>
                  <option value="xhigh">تفكير فائق العمق</option>
                </select>
              )}
              <button
                type="button"
                onClick={() => setChatUseSearch((s) => !s)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                  chatUseSearch
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-slate-900 border-white/15 text-slate-300'
                }`}
              >
                {chatUseSearch ? 'بحث Google مفعّل' : 'بدون بحث ويب'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <select
              value={chatPersonaId}
              onChange={(e) => {
                const found = PERSONA_PRESETS.find((p) => p.id === e.target.value);
                setChatPersonaId(e.target.value);
                if (found) setChatSystemInstruction(found.prompt);
              }}
              className={`rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
            >
              {PERSONA_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={chatSystemInstruction}
              onChange={(e) => setChatSystemInstruction(e.target.value)}
              placeholder="توجيه النظام المخصص للشخصية..."
              className={`md:col-span-2 rounded-xl border px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 ${innerSurface}`}
            />
          </div>

          <div
            className={`rounded-xl border p-3 max-h-[340px] overflow-y-auto cosmic-scroll space-y-2.5 ${innerSurface}`}
          >
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl p-3 text-xs sm:text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-cyan-500/15 border border-cyan-400/35 text-cyan-50 mr-auto max-w-[88%]'
                    : 'bg-slate-950/90 border border-white/10 text-slate-100 ml-auto max-w-[94%]'
                }`}
              >
                {msg.imagePreview && (
                  <img
                    src={msg.imagePreview}
                    alt="مرفق"
                    className="max-h-40 rounded-lg mb-2 border border-white/15"
                  />
                )}
                <p className="whitespace-pre-wrap">{msg.text}</p>
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                    {msg.sources.map((src, i) => (
                      <a
                        key={`${src.url}-${i}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-0.5 rounded-md bg-slate-900 border border-cyan-400/30 text-[10.5px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span className="truncate max-w-[180px]">{src.title}</span>
                      </a>
                    ))}
                  </div>
                )}
                {msg.role === 'model' && msg.id !== 'init-1' && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        void saveToSqlWorkspace({
                          toolType: 'chat',
                          title: msg.text.slice(0, 60),
                          inputSummary: chatModel,
                          outputJson: { text: msg.text, sources: msg.sources ?? [] },
                        })
                      }
                      className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-white/15 text-[10.5px] text-amber-200 flex items-center gap-1 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3 h-3" />
                      <span>حفظ في SQL</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-cyan-300 p-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري التفكير وتوليد الإجابة...</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs text-slate-200 cursor-pointer flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-cyan-300" />
              <span>{chatImage ? chatImage.name : 'إرفاق صورة'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const dataUrl = await fileToBase64(f);
                  setChatImage({ dataUrl, mime: f.type || 'image/jpeg', name: f.name });
                }}
              />
            </label>
            {chatImage && (
              <button
                type="button"
                onClick={() => setChatImage(null)}
                className="p-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSendChat();
                }
              }}
              placeholder="اكتب رسالتك هنا..."
              className={`flex-1 min-w-[200px] rounded-xl border px-3 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-400 ${innerSurface}`}
            />
            <button
              type="button"
              onClick={() => void handleSendChat()}
              disabled={chatLoading}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${primaryBtn}`}
            >
              <Send className="w-4 h-4" />
              <span>إرسال</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. LIVE VOICE CONVERSATION */}
      {activeTab === 'voice' && (
        <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                <Volume2 className="w-5 h-5 text-cyan-300" />
                المحادثة الصوتية المباشرة (Gemini 4 Live)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                بث صوتي ثنائي الاتجاه بزمن استجابة منخفض مع تفريغ فوري للنصوص واختيار نبرة الصوت
              </p>
            </div>
            {liveModeActive === 'voice' ? (
              <button
                type="button"
                onClick={stopLiveSession}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <MicOff className="w-4 h-4" />
                <span>إنهاء المكالمة الصوتية</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startLiveSession('voice')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${primaryBtn}`}
              >
                <Mic className="w-4 h-4" />
                <span>بدء محادثة صوتية الآن</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] text-slate-300 block mb-1">صوت المساعد</label>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                disabled={liveModeActive === 'voice'}
                className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.displayName} {v.description ? `— ${v.description}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-300 block mb-1">مستوى الاستدلال</label>
              <select
                value={voiceThinking}
                onChange={(e) =>
                  setVoiceThinking(e.target.value as 'minimal' | 'low' | 'medium' | 'high')
                }
                disabled={liveModeActive === 'voice'}
                className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
              >
                <option value="minimal">استجابة فورية</option>
                <option value="low">تفكير سريع</option>
                <option value="medium">تفكير متوازن</option>
                <option value="high">تحليل عميق</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-300 block mb-1">توجيه الشخصية الصوتية</label>
              <input
                type="text"
                value={voiceSystemPrompt}
                onChange={(e) => setVoiceSystemPrompt(e.target.value)}
                disabled={liveModeActive === 'voice'}
                className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
              />
            </div>
          </div>

          <div className={`rounded-xl border p-3 text-xs ${innerSurface}`}>
            <p className="font-bold text-cyan-200">{liveStatusMsg}</p>
            {liveError && <p className="text-rose-300 mt-1">{liveError}</p>}
          </div>

          <div
            className={`rounded-xl border p-3 min-h-[190px] max-h-[300px] overflow-y-auto cosmic-scroll space-y-2 ${innerSurface}`}
          >
            {liveTranscripts.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">
                اضغط «بدء محادثة صوتية الآن» وتحدث عبر الميكروفون، وسيظهر نص الحديث والرد الصوتي مباشرة هنا.
              </p>
            ) : (
              liveTranscripts.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-lg px-3 py-2 text-xs ${
                    t.speaker === 'user'
                      ? 'bg-cyan-500/15 border border-cyan-400/30 text-cyan-50'
                      : 'bg-amber-400/15 border border-amber-300/30 text-amber-50'
                  }`}
                >
                  <span className="font-extrabold ml-2">
                    {t.speaker === 'user' ? 'أنت:' : 'ذكاء عاصم:'}
                  </span>
                  <span>{t.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. LIVE SPEECH-TO-SPEECH TRANSLATION */}
      {activeTab === 'translate' && (
        <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                <Languages className="w-5 h-5 text-emerald-300" />
                المترجم الصوتي الفوري المباشر (Gemini 4 Live Translate)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                ترجمة صوتية فورية من أي لغة تتحدث بها إلى اللغة الهدف بصوتك أو بصوت مترجم مخصص
              </p>
            </div>
            {liveModeActive === 'translate' ? (
              <button
                type="button"
                onClick={stopLiveSession}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <MicOff className="w-4 h-4" />
                <span>إيقاف الترجمة</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startLiveSession('translate')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${primaryBtn}`}
              >
                <Mic className="w-4 h-4" />
                <span>بدء الترجمة الصوتية الفورية</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-slate-300 block mb-1">الترجمة إلى لغة</label>
              <select
                value={translateTargetLang}
                onChange={(e) => setTranslateTargetLang(e.target.value)}
                disabled={liveModeActive === 'translate'}
                className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
              >
                {TRANSLATE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-300 block mb-1">صوت المترجم</label>
              <select
                value={translateVoice}
                onChange={(e) => setTranslateVoice(e.target.value)}
                disabled={liveModeActive === 'translate'}
                className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
              >
                <option value="mirror">محاكاة نبرة المتحدث تلقائياً</option>
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={`rounded-xl border p-3 text-xs ${innerSurface}`}>
            <p className="font-bold text-emerald-300">{liveStatusMsg}</p>
            {liveError && <p className="text-rose-300 mt-1">{liveError}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className={`rounded-xl border p-3 min-h-[180px] ${innerSurface}`}>
              <h4 className="text-xs font-extrabold text-cyan-200 mb-2">النص الأصلي المسموع</h4>
              <div className="space-y-1.5 text-xs text-slate-200">
                {liveTranscripts
                  .filter((t) => t.speaker === 'user')
                  .map((t) => (
                    <p key={t.id} className="bg-slate-950/80 rounded-lg p-2 border border-white/10">
                      {t.text}
                    </p>
                  ))}
              </div>
            </div>
            <div className={`rounded-xl border p-3 min-h-[180px] ${innerSurface}`}>
              <h4 className="text-xs font-extrabold text-emerald-200 mb-2">الترجمة الفورية</h4>
              <div className="space-y-1.5 text-xs text-emerald-50">
                {liveTranscripts
                  .filter((t) => t.speaker === 'model')
                  .map((t) => (
                    <p key={t.id} className="bg-emerald-500/10 rounded-lg p-2 border border-emerald-400/25">
                      {t.text}
                    </p>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. DOCUMENTS & FILES ANALYSIS */}
      {activeTab === 'docs' && (
        <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
          <div>
            <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-amber-300" />
              محلل المستندات والملفات الذكي (PDF • Word • Excel • PowerPoint)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              ارفع ملفات .pdf أو .docx أو .xlsx أو .pptx أو صور أو نصوص لاستخراج الجداول والتلخيص والإجابة الدقيقة
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label
              className={`rounded-xl border-2 border-dashed border-cyan-400/40 hover:border-cyan-300 p-4 flex flex-col items-center justify-center gap-2 text-center cursor-pointer ${innerSurface}`}
            >
              <Upload className="w-6 h-6 text-cyan-300" />
              <span className="text-xs font-bold text-white">
                {docFile ? `${docFile.name} (${docFile.sizeKB} KB)` : 'اختر ملفاً للتحليل (.pdf, .docx, .xlsx, .pptx, .txt)'}
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.json,image/*"
                className="hidden"
                onChange={(e) => void handleUploadDocFile(e)}
              />
            </label>

            <div className={`rounded-xl border p-3 space-y-2.5 ${innerSurface}`}>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'summary', label: 'تلخيص شامل' },
                  { id: 'extract', label: 'استخراج البيانات' },
                  { id: 'qa', label: 'سؤال عن الملف' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDocTask(opt.id as 'summary' | 'extract' | 'qa')}
                    className={`px-2 py-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      docTask === opt.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-950 text-slate-200 border-white/15'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {docTask === 'qa' && (
                <input
                  type="text"
                  value={docQuestion}
                  onChange={(e) => setDocQuestion(e.target.value)}
                  placeholder="اكتب سؤالك المحدد حول محتوى هذا المستند..."
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white"
                />
              )}
              <button
                type="button"
                onClick={() => void handleAnalyzeDoc()}
                disabled={!docFile || docAnalyzing}
                className={`w-full py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${primaryBtn}`}
              >
                {docAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{docAnalyzing ? 'جاري تحليل الملف...' : 'تحليل الملف الآن'}</span>
              </button>
            </div>
          </div>

          {docError && (
            <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 p-3 text-xs text-rose-200">
              {docError}
            </div>
          )}

          {docResult && (
            <div className={`rounded-xl border p-4 space-y-3 ${innerSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-amber-200">نتيجة تحليل المستند</h4>
                <button
                  type="button"
                  onClick={() =>
                    void saveToSqlWorkspace({
                      toolType: 'doc_analysis',
                      title: docFile?.name || 'تحليل مستند',
                      inputSummary: docTask === 'qa' ? docQuestion : docTask,
                      outputJson: { analysis: docResult },
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-white/15 text-[11px] text-cyan-200 flex items-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>حفظ في SQL</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
                {docResult}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 5. SEMANTIC SEARCH & MULTIMODAL MATCHING */}
      {activeTab === 'search' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className={`lg:col-span-2 rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
            <div>
              <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                <Search className="w-5 h-5 text-cyan-300" />
                البحث الدلالي والمطابقة متعددة الوسائط (Gemini Embedding 2)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                ابحث بالمعنى والمفهوم عبر نص أو صورة أو صوت ومطابقته مع مكتبة الروايات ومكتبتك الدلالية في Cloud SQL
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={embedQuery}
                onChange={(e) => setEmbedQuery(e.target.value)}
                placeholder="اكتب موضوعاً أو وصفاً للمطابقة الدلالية..."
                className={`flex-1 min-w-[220px] rounded-xl border px-3 py-2 text-xs sm:text-sm text-white ${innerSurface}`}
              />
              <button
                type="button"
                onClick={() => void handleRunSemanticMatch()}
                disabled={embedLoading}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${primaryBtn}`}
              >
                {embedLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>مطابقة دلالية</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-[11px] text-slate-200 cursor-pointer flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-cyan-300" />
                <span>{embedImage ? embedImage.name : 'مقارنة بصورة'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const dataUrl = await fileToBase64(f);
                    setEmbedImage({ dataUrl, mime: f.type || 'image/jpeg', name: f.name });
                  }}
                />
              </label>
              <label className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-[11px] text-slate-200 cursor-pointer flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-amber-300" />
                <span>{embedAudio ? embedAudio.name : 'مقارنة بملف صوتي'}</span>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const dataUrl = await fileToBase64(f);
                    setEmbedAudio({ dataUrl, mime: f.type || 'audio/mpeg', name: f.name });
                  }}
                />
              </label>
              {(embedImage || embedAudio) && (
                <button
                  type="button"
                  onClick={() => {
                    setEmbedImage(null);
                    setEmbedAudio(null);
                  }}
                  className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-200 text-[11px] cursor-pointer"
                >
                  إزالة الوسائط
                </button>
              )}
              {embedDims > 0 && (
                <span className="text-[11px] text-slate-400 mr-auto">
                  أبعاد المتجه: {embedDims}
                </span>
              )}
            </div>

            {embedError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 p-3 text-xs text-rose-200">
                {embedError}
              </div>
            )}

            <div className="space-y-2 max-h-[340px] overflow-y-auto cosmic-scroll">
              {embedMatches.map((m) => (
                <div key={m.id} className={`rounded-xl border p-3 ${innerSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-xs sm:text-sm text-white">{m.title}</h4>
                    <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/40 text-[11px] font-extrabold text-cyan-200">
                      تطابق {(m.similarity * 100).toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">{m.content}</p>
                  <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-400">
                    <span>التصنيف: {m.category}</span>
                    <span>•</span>
                    <span>{m.source === 'sql_library' ? 'مكتبتك في Cloud SQL' : 'أعمال المنصة'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right column: Add & manage Cloud SQL semantic library entries */}
          <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
            <h4 className="font-display font-extrabold text-sm text-amber-200">
              مكتبتك الدلالية في Cloud SQL
            </h4>
            <input
              type="text"
              value={newSemTitle}
              onChange={(e) => setNewSemTitle(e.target.value)}
              placeholder="عنوان الفكرة أو النص..."
              className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
            />
            <textarea
              rows={3}
              value={newSemContent}
              onChange={(e) => setNewSemContent(e.target.value)}
              placeholder="النص الذي سيُفهرس بمتجه Gemini Embedding 2..."
              className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
            />
            <input
              type="text"
              value={newSemCat}
              onChange={(e) => setNewSemCat(e.target.value)}
              placeholder="التصنيف..."
              className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
            />
            <button
              type="button"
              onClick={() => void handleAddSqlSemanticItem()}
              disabled={addingSem}
              className={`w-full py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${primaryBtn}`}
            >
              {addingSem ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>فهرسة وحفظ في SQL</span>
            </button>

            <div className="space-y-1.5 max-h-[200px] overflow-y-auto cosmic-scroll pt-2 border-t border-white/10">
              {sqlSemanticRows.map((row) => (
                <div
                  key={row.id}
                  className={`rounded-lg border p-2 flex items-start justify-between gap-2 ${innerSurface}`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{row.title}</p>
                    <p className="text-[10.5px] text-slate-400 truncate">{row.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSqlSemantic(row.id)}
                    className="p-1 text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. DECISIONS API (SORT, SCORE & DECIDE) */}
      {activeTab === 'decisions' && (
        <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                <Scale className="w-5 h-5 text-amber-300" />
                محرك الفرز والتقييم والقرارات المعايرة (Gemini Decision 1)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                تصنيف احتمالي دقيق، بوابات قرار نعم/لا، ومقاييس جودة مرقّمة بدون أي رموز مخرجات نصية زائدة
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'triage', label: 'فرز وتوجيه تلقائي' },
                { id: 'noul', label: 'بوابة نعم / لا' },
                { id: 'score', label: 'مقياس الجودة (Rubric)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDecisionMode(m.id as 'triage' | 'noul' | 'score')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    decisionMode === m.id
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-slate-200 border-white/15'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <input
              type="text"
              value={decisionPrompt}
              onChange={(e) => setDecisionPrompt(e.target.value)}
              placeholder="صياغة سؤال التقييم..."
              className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
            />
            <textarea
              rows={4}
              value={decisionItemsText}
              onChange={(e) => setDecisionItemsText(e.target.value)}
              placeholder="أدخل عنصراً واحداً في كل سطر للفرز والتقييم الجماعي..."
              className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm text-white ${innerSurface}`}
            />
            <button
              type="button"
              onClick={() => void handleRunDecisions()}
              disabled={decisionRunning}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${primaryBtn}`}
            >
              {decisionRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{decisionRunning ? 'جاري الحساب والمعايرة...' : 'تشغيل الفرز والتقييم'}</span>
            </button>
          </div>

          {decisionError && (
            <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 p-3 text-xs text-rose-200">
              {decisionError}
            </div>
          )}

          {decisionResults.length > 0 && (
            <div className="space-y-2.5">
              {decisionResults.map((row) => (
                <div key={row.id} className={`rounded-xl border p-3 space-y-2 ${innerSurface}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs sm:text-sm font-bold text-white">{row.text}</p>
                    <button
                      type="button"
                      onClick={() =>
                        void saveToSqlWorkspace({
                          toolType: 'decision',
                          title: row.text.slice(0, 60),
                          inputSummary: decisionMode,
                          outputJson: row.answers as unknown as Record<string, unknown>,
                        })
                      }
                      className="px-2 py-1 rounded-md bg-slate-950 border border-white/15 text-[10.5px] text-amber-200 shrink-0 cursor-pointer"
                    >
                      حفظ في SQL
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Object.entries(row.answers).map(([qKey, ans]) => (
                      <div
                        key={qKey}
                        className="rounded-lg bg-slate-950/85 border border-white/10 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                          <span>{qKey}</span>
                          {typeof ans.confidence === 'number' && (
                            <span className="text-cyan-300 font-bold">
                              ثقة: {(ans.confidence * 100).toFixed(1)}%
                            </span>
                          )}
                        </div>
                        {ans.type === 'noul' && typeof ans.noul === 'number' && (
                          <div className="space-y-1">
                            <p className="font-bold text-white">
                              احتمالية (نعم): {(ans.noul * 100).toFixed(1)}%
                            </p>
                            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-emerald-400"
                                style={{ width: `${Math.round(ans.noul * 100)}%` }}
                              />
                            </div>
                          </div>
                        )}
                        {ans.type === 'choice' && (
                          <div className="space-y-1">
                            <p className="font-extrabold text-amber-300">
                              القرار المختار: {ans.choice}
                            </p>
                            {ans.probabilities &&
                              Object.entries(ans.probabilities).map(([k, p]) => (
                                <div key={k} className="flex items-center justify-between text-[10.5px] text-slate-300">
                                  <span>{k}</span>
                                  <span>{(p * 100).toFixed(1)}%</span>
                                </div>
                              ))}
                          </div>
                        )}
                        {ans.type === 'score' && typeof ans.score === 'number' && (
                          <div className="space-y-1">
                            <p className="font-extrabold text-cyan-200">
                              النتيجة المرجحة: {ans.score.toFixed(2)}
                            </p>
                            {ans.legend && ans.probabilities && (
                              <div className="space-y-0.5 text-[10.5px] text-slate-300">
                                {Object.entries(ans.probabilities).map(([idx, p]) => (
                                  <div key={idx} className="flex items-center justify-between">
                                    <span>{ans.legend?.[idx] || idx}</span>
                                    <span>{(p * 100).toFixed(1)}%</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 7. GROUNDED WEB RESEARCH */}
      {activeTab === 'research' && (
        <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
          <div>
            <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-cyan-300" />
              البحث الشبكي الموثق (بحث Google + تحليل الروابط + تفكير فائق)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              يعتمد على Gemini 4 Hydrogen بعمق تفكير xhigh مع أداتي Google Search وURL Context (عميل البحث العميق المستقل يتطلب مفتاحاً مدفوعاً)
            </p>
          </div>

          <div className="space-y-2.5">
            <input
              type="text"
              value={researchQuery}
              onChange={(e) => setResearchQuery(e.target.value)}
              placeholder="اكتب موضوع البحث بالتفصيل..."
              className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm text-white ${innerSurface}`}
            />
            <input
              type="text"
              value={researchUrls}
              onChange={(e) => setResearchUrls(e.target.value)}
              placeholder="روابط مرجعية اختيارية (مفصولة بمسافة) لتحليلها مع البحث..."
              className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
            />
            <button
              type="button"
              onClick={() => void handleRunResearch()}
              disabled={researchLoading}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${primaryBtn}`}
            >
              {researchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              <span>{researchLoading ? 'جاري البحث والتحليل المعمّق...' : 'إنشاء التقرير الموثق'}</span>
            </button>
          </div>

          {researchError && (
            <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 p-3 text-xs text-rose-200">
              {researchError}
            </div>
          )}

          {researchOutput && (
            <div className={`rounded-xl border p-4 space-y-3 ${innerSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-cyan-200">التقرير البحثي الموثق</h4>
                <button
                  type="button"
                  onClick={() =>
                    void saveToSqlWorkspace({
                      toolType: 'research',
                      title: researchQuery.slice(0, 80),
                      inputSummary: researchUrls || 'Google Search Grounding',
                      outputJson: researchOutput as unknown as Record<string, unknown>,
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-white/15 text-[11px] text-amber-200 flex items-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>حفظ في SQL</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
                {researchOutput.report}
              </p>
              {researchOutput.sources.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-300">المصادر المستشهد بها:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {researchOutput.sources.map((src, i) => (
                      <a
                        key={`${src.url}-${i}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-md bg-slate-950 border border-cyan-400/35 text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span className="truncate max-w-[220px]">{src.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 1B. DESCRIPTION-DRIVEN IMAGE CREATOR */}
      {activeTab === 'image_gen' && (
        <AssemAiImageCreator
          cardSurface={cardSurface}
          innerSurface={innerSurface}
          primaryBtn={primaryBtn}
          onSaveToSqlWorkspace={saveToSqlWorkspace}
          onToast={onToast}
        />
      )}

      {/* 8. THREE.JS INTERACTIVE 3D STUDIO */}
      {activeTab === 'scene3d' && (
        <ThreeSceneStudio
          onToast={onToast}
          variant={variant}
          defaultMood={settings?.scene3dDefaultMood ?? 'cosmic-dawn'}
          defaultAutoRotate={settings?.scene3dAutoRotate !== false}
        />
      )}

      {/* 9. CLOUD SQL ARCHIVE */}
      {activeTab === 'archive' && (
        <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                <Archive className="w-5 h-5 text-cyan-300" />
                الأرشيف السحابي الدائم (Cloud SQL PostgreSQL)
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                جميع المحادثات والتقارير وتحليلات الملفات وإعدادات مشاهد 3D المحفوظة بحسابك
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={archiveFilter}
                onChange={(e) => setArchiveFilter(e.target.value)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs text-white ${innerSurface}`}
              >
                <option value="all">كل الأنواع</option>
                <option value="chat">المحادثات</option>
                <option value="research">الأبحاث</option>
                <option value="doc_analysis">تحليل المستندات</option>
                <option value="decision">الفرز والتقييم</option>
                <option value="scene_preset">مشاهد 3D</option>
              </select>
              <button
                type="button"
                onClick={() => void loadSqlArchive()}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
              >
                تحديث
              </button>
            </div>
          </div>

          {archiveError && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200">
              {archiveError}
            </div>
          )}

          {archiveLoading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-xs text-cyan-300">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري التحميل من Cloud SQL...</span>
            </div>
          ) : archiveItems.length === 0 && !archiveError ? (
            <p className="text-xs text-slate-400 text-center py-8">
              لا توجد عناصر محفوظة بعد. استخدم زر «حفظ في SQL» داخل أي أداة لحفظ نتائجك هنا.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto cosmic-scroll">
              {archiveItems.map((item) => (
                <div key={item.id} className={`rounded-xl border p-3 space-y-1.5 ${innerSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/35 text-[10px] font-bold text-cyan-200 shrink-0">
                        {item.toolType}
                      </span>
                      <h4 className="font-bold text-xs sm:text-sm text-white truncate">
                        {item.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteArchiveItem(item.id)}
                      className="p-1 text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {item.inputSummary && (
                    <p className="text-[11px] text-slate-400 truncate">{item.inputSummary}</p>
                  )}
                  <pre className="text-[11px] text-slate-200 bg-slate-950/90 rounded-lg p-2.5 border border-white/10 overflow-x-auto max-h-36 whitespace-pre-wrap">
                    {JSON.stringify(item.outputJson, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
