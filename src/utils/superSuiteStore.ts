// Persistent client & cross-panel state store for Chats Pro+, Video Playlists,
// Global Mini Audio Player, Call History/Scheduler, Live Reminders/Replays & UI Smoothness.

export type ChatCustomFolderId = 'all' | 'friends' | 'family' | 'readers' | 'work' | 'unread' | 'locked';

export interface ChatFolderMeta {
  id: ChatCustomFolderId;
  label: string;
  emoji: string;
}

export const CHAT_CUSTOM_FOLDERS: ChatFolderMeta[] = [
  { id: 'all', label: 'الكل', emoji: '💬' },
  { id: 'unread', label: 'غير مقروءة', emoji: '🔵' },
  { id: 'friends', label: 'الأصدقاء', emoji: '👥' },
  { id: 'family', label: 'العائلة', emoji: '🏠' },
  { id: 'readers', label: 'القرّاء', emoji: '📚' },
  { id: 'work', label: 'العمل', emoji: '💼' },
  { id: 'locked', label: 'مقفلة', emoji: '🔒' },
];

export interface QuickReplyTemplate {
  id: string;
  command: string; // without leading slash, e.g. "ترحيب"
  text: string;
}

export const DEFAULT_QUICK_TEMPLATES: QuickReplyTemplate[] = [
  { id: 'tpl_welcome', command: 'ترحيب', text: 'أهلاً وسهلاً بك! يسعدني تواصلك معي في منصة عاصم ✨' },
  { id: 'tpl_thanks', command: 'شكرا', text: 'شكراً جزيلاً لك على كلماتك الطيبة ووقتك الثمين 🙏' },
  { id: 'tpl_later', command: 'لاحقا', text: 'سأراجع رسالتك وأرد عليك بتفصيل قريباً بإذن الله.' },
  { id: 'tpl_read', command: 'كتاب', text: 'أوصيك بقراءة هذا الفصل الرائع، أخبرني برأيك بعد الانتهاء! 📖' },
  { id: 'tpl_call', command: 'مكالمة', text: 'هل يناسبك أن نتحدث في مكالمة صوتية سريعة الآن؟ 📞' },
];

export interface ChatTaskItem {
  id: string;
  text: string;
  peerName?: string;
  dueAtMs?: number;
  done: boolean;
  createdAtMs: number;
}

export interface ChatThreadReply {
  id: string;
  parentMsgId: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

export type AudioVoiceEffectId = 'natural' | 'warm' | 'radio' | 'hall' | 'deep';

export const AUDIO_VOICE_EFFECT_META: Record<
  AudioVoiceEffectId,
  { label: string; desc: string; playbackRateMod: number; eqHint: string }
> = {
  natural: { label: 'طبيعي', desc: 'نقاء صوتي متوازن', playbackRateMod: 1, eqHint: 'بدون تعديل' },
  warm: { label: 'دافئ', desc: 'مثالي لقراءة الروايات', playbackRateMod: 0.96, eqHint: 'تعزيز الدفء' },
  radio: { label: 'إذاعي', desc: 'حضور بودكاست واضح', playbackRateMod: 1.0, eqHint: 'وضوح الوسط' },
  hall: { label: 'قاعة', desc: 'صدى واسع خفيف', playbackRateMod: 0.98, eqHint: 'رحابة صوتية' },
  deep: { label: 'عميق', desc: 'نبرة رخيمة وهادئة', playbackRateMod: 0.9, eqHint: 'تعزيز الباس' },
};

export interface VideoPlaylist {
  id: string;
  name: string;
  videoKeys: string[];
  createdAtMs: number;
}

export interface CallLogEntry {
  id: string;
  peerName: string;
  peerId?: string;
  callType: 'voice' | 'video' | 'group';
  direction: 'outgoing' | 'incoming' | 'missed';
  durationSec: number;
  createdAtMs: number;
}

export interface ScheduledCallItem {
  id: string;
  title: string;
  peerName: string;
  callType: 'voice' | 'video';
  scheduledAtMs: number;
  inviteCode: string;
}

export interface LiveReminderItem {
  id: string;
  streamTitle: string;
  hostName: string;
  startsAtMs: number;
  reminded: boolean;
}

export interface LiveReplayEntry {
  id: string;
  title: string;
  hostName: string;
  mode: 'video' | 'audio' | 'reading';
  durationSec: number;
  peakViewers: number;
  savedAtMs: number;
}

const safeGet = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const safeSet = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
};

// 1. Chat folder assignments & locked chat IDs
export const loadChatFolderAssignments = (uid: string): Record<string, ChatCustomFolderId> =>
  uid ? safeGet(`assem_chat_folders_${uid}`, {}) : {};

export const saveChatFolderAssignments = (
  uid: string,
  map: Record<string, ChatCustomFolderId>
): void => {
  if (uid) safeSet(`assem_chat_folders_${uid}`, map);
};

export const loadLockedChatIds = (uid: string): string[] =>
  uid ? safeGet(`assem_locked_chats_${uid}`, []) : [];

export const saveLockedChatIds = (uid: string, ids: string[]): void => {
  if (uid) safeSet(`assem_locked_chats_${uid}`, Array.from(new Set(ids)));
};

// 2. Quick slash templates
export const loadQuickTemplates = (uid: string): QuickReplyTemplate[] =>
  uid ? safeGet(`assem_quick_templates_${uid}`, DEFAULT_QUICK_TEMPLATES) : DEFAULT_QUICK_TEMPLATES;

export const saveQuickTemplates = (uid: string, items: QuickReplyTemplate[]): void => {
  if (uid) safeSet(`assem_quick_templates_${uid}`, items.slice(0, 40));
};

// 3. Chat tasks & reminders
export const loadChatTasks = (uid: string): ChatTaskItem[] =>
  uid ? safeGet(`assem_chat_tasks_${uid}`, []) : [];

export const saveChatTasks = (uid: string, items: ChatTaskItem[]): void => {
  if (uid) safeSet(`assem_chat_tasks_${uid}`, items.slice(0, 100));
};

// 4. Threaded replies per message
export const loadChatThreads = (chatId: string): Record<string, ChatThreadReply[]> =>
  chatId ? safeGet(`assem_msg_threads_${chatId}`, {}) : {};

export const saveChatThreads = (
  chatId: string,
  threads: Record<string, ChatThreadReply[]>
): void => {
  if (chatId) safeSet(`assem_msg_threads_${chatId}`, threads);
};

// 5. Chat draft auto-save per peer
export const loadChatDraft = (chatId: string): string => {
  try {
    return chatId ? localStorage.getItem(`assem_chat_draft_${chatId}`) || '' : '';
  } catch {
    return '';
  }
};

export const saveChatDraft = (chatId: string, text: string): void => {
  if (!chatId) return;
  try {
    if (text.trim()) {
      localStorage.setItem(`assem_chat_draft_${chatId}`, text);
    } else {
      localStorage.removeItem(`assem_chat_draft_${chatId}`);
    }
  } catch {
    // ignore
  }
};

// 6. Video Playlists & Watch Later
export const loadVideoPlaylists = (uid = 'global'): VideoPlaylist[] =>
  safeGet(`assem_video_playlists_${uid}`, [
    { id: 'watch_later', name: 'المشاهدة لاحقاً', videoKeys: [], createdAtMs: Date.now() },
  ]);

export const saveVideoPlaylists = (playlists: VideoPlaylist[], uid = 'global'): void => {
  safeSet(`assem_video_playlists_${uid}`, playlists.slice(0, 30));
};

export const toggleVideoInPlaylist = (
  videoKey: string,
  playlistId = 'watch_later',
  uid = 'global'
): boolean => {
  const lists = loadVideoPlaylists(uid);
  const idx = lists.findIndex((p) => p.id === playlistId);
  if (idx === -1) {
    lists.push({
      id: playlistId,
      name: playlistId === 'watch_later' ? 'المشاهدة لاحقاً' : 'قائمة جديدة',
      videoKeys: [videoKey],
      createdAtMs: Date.now(),
    });
    saveVideoPlaylists(lists, uid);
    return true;
  }
  const has = lists[idx].videoKeys.includes(videoKey);
  lists[idx] = {
    ...lists[idx],
    videoKeys: has
      ? lists[idx].videoKeys.filter((k) => k !== videoKey)
      : [videoKey, ...lists[idx].videoKeys].slice(0, 120),
  };
  saveVideoPlaylists(lists, uid);
  return !has;
};

// 7. Call history, scheduled calls & invite link generator
export const loadCallHistory = (): CallLogEntry[] =>
  safeGet<CallLogEntry[]>('assem_call_history_v1', []);

export const appendCallHistory = (entry: Omit<CallLogEntry, 'id' | 'createdAtMs'>): void => {
  const next: CallLogEntry[] = [
    {
      ...entry,
      id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAtMs: Date.now(),
    },
    ...loadCallHistory(),
  ].slice(0, 80);
  safeSet('assem_call_history_v1', next);
};

export const clearCallHistory = (): void => {
  safeSet('assem_call_history_v1', []);
};

export const loadScheduledCalls = (): ScheduledCallItem[] =>
  safeGet<ScheduledCallItem[]>('assem_scheduled_calls_v1', []);

export const saveScheduledCalls = (items: ScheduledCallItem[]): void => {
  safeSet('assem_scheduled_calls_v1', items.slice(0, 40));
};

export const generateCallInviteLink = (roomCode?: string): string => {
  const code = roomCode || Math.random().toString(36).slice(2, 8).toUpperCase();
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  return `${base}/?call_room=${code}`;
};

// 8. Live Reminders & Replays
export const loadLiveReminders = (): LiveReminderItem[] =>
  safeGet<LiveReminderItem[]>('assem_live_reminders_v1', []);

export const saveLiveReminders = (items: LiveReminderItem[]): void => {
  safeSet('assem_live_reminders_v1', items.slice(0, 40));
};

export const loadLiveReplays = (): LiveReplayEntry[] =>
  safeGet<LiveReplayEntry[]>('assem_live_replays_v1', []);

export const saveLiveReplays = (items: LiveReplayEntry[]): void => {
  safeSet('assem_live_replays_v1', items.slice(0, 40));
};

// 9. Global Mini Audio Player Pub/Sub Singleton
export interface GlobalAudioTrack {
  id: string;
  src: string;
  title: string;
  subtitle?: string;
  durationSec?: number;
  voiceEffect?: AudioVoiceEffectId;
  skipSilence?: boolean;
  sleepMinutes?: number;
}

type AudioListener = (track: GlobalAudioTrack | null) => void;
let currentGlobalTrack: GlobalAudioTrack | null = null;
const audioListeners = new Set<AudioListener>();

export const publishGlobalAudioTrack = (track: GlobalAudioTrack | null): void => {
  currentGlobalTrack = track;
  audioListeners.forEach((fn) => fn(currentGlobalTrack));
};

export const getCurrentGlobalAudioTrack = (): GlobalAudioTrack | null => currentGlobalTrack;

export const subscribeGlobalAudioTrack = (listener: AudioListener): (() => void) => {
  audioListeners.add(listener);
  listener(currentGlobalTrack);
  return () => {
    audioListeners.delete(listener);
  };
};

// 10. Scroll position memory
const scrollPositions = new Map<string, number>();

export const savePanelScroll = (panelId: string, scrollTop: number): void => {
  scrollPositions.set(panelId, scrollTop);
};

export const getPanelScroll = (panelId: string): number =>
  scrollPositions.get(panelId) ?? 0;

// 11. Minimal safe Markdown formatter tokens (no raw HTML injection!)
export interface FormattedSegment {
  kind: 'text' | 'bold' | 'italic' | 'code' | 'mention' | 'link';
  value: string;
}

export function parseRichMessageSegments(text: string): FormattedSegment[] {
  const regex = /(\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|@[\p{L}\p{N}_]+|https?:\/\/[^\s]+)/gu;
  const segments: FormattedSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      segments.push({ kind: 'bold', value: token.slice(1, -1) });
    } else if (token.startsWith('_') && token.endsWith('_') && token.length > 2) {
      segments.push({ kind: 'italic', value: token.slice(1, -1) });
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      segments.push({ kind: 'code', value: token.slice(1, -1) });
    } else if (token.startsWith('@')) {
      segments.push({ kind: 'mention', value: token });
    } else {
      segments.push({ kind: 'link', value: token });
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    segments.push({ kind: 'text', value: text.slice(lastIndex) });
  }
  return segments;
}

// 12. Real Geolocation helper returning a safe maps URL
export function requestCurrentLocationUrl(): Promise<{ lat: number; lng: number; url: string }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('المتصفح لا يدعم تحديد الموقع الجغرافي'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        resolve({
          lat,
          lng,
          url: `https://maps.google.com/?q=${lat},${lng}`,
        });
      },
      () => reject(new Error('تعذر الحصول على الموقع — تحقق من إذن الموقع في المتصفح')),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}
