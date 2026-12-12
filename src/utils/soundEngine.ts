import type { CallRingtoneId, NotificationSoundId } from '../types';

export interface SoundOption<T extends string> {
  id: T;
  label: string;
  desc: string;
}

export const NOTIFICATION_SOUND_OPTIONS: SoundOption<NotificationSoundId>[] = [
  { id: 'cosmic-chime', label: 'رنين السديم الكوني', desc: 'نغمة ثنائية صافية وهادئة' },
  { id: 'crystal-bell', label: 'جرس الكريستال', desc: 'رنّة زجاجية لامعة عالية النقاء' },
  { id: 'aurora-drop', label: 'قطرة الشفق', desc: 'تدرج موسيقي ناعم ومريح' },
  { id: 'neon-pulse', label: 'نبضة النيون', desc: 'إشعار إلكتروني سريع وحديث' },
  { id: 'royal-harp', label: 'قيثارة المدار الملكي', desc: 'توافق وتري دافئ ثلاثي النغمات' },
  { id: 'star-spark', label: 'وميض النجوم', desc: 'نغمة متلألئة قصيرة للرسائل السريعة' },
  { id: 'cyber-ping', label: 'إشارة 2050 الفورية', desc: 'نغمة مستقبلية واضحة ودقيقة' },
  { id: 'soft-whisper', label: 'همس المساء', desc: 'تنبيه خافت للمطالعة الهادئة' },
];

export const CALL_RINGTONE_OPTIONS: SoundOption<CallRingtoneId>[] = [
  { id: 'galactic-symphony', label: 'سيمفونية المجرة', desc: 'لحن فانتازي متصاعد للمكالمات' },
  { id: 'royal-horizon', label: 'أفق عاصم الملكي', desc: 'نغمة ذهبية واضحة ومهيبة' },
  { id: 'neon-orbit', label: 'المدار النيوني', desc: 'إيقاع مستقبلي متوازن' },
  { id: 'golden-harp', label: 'القيثارة الذهبية', desc: 'تآلف موسيقي دافئ ومستمر' },
  { id: 'crystal-cascade', label: 'شلال البلور', desc: 'تتابع نغمات نقية متلألئة' },
  { id: 'classic-ring', label: 'الرنين الكلاسيكي الحديث', desc: 'رنين هاتفي متعارف عليه وواضح' },
];

let sharedAudioCtx: AudioContext | null = null;
let ambientNodes: {
  gain: GainNode;
  oscs: OscillatorNode[];
} | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  slideToFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideToFreq) {
    osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration * 0.85);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(Math.max(0.01, volume), now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playNotificationSound(
  soundId: NotificationSoundId = 'cosmic-chime',
  volumePct = 75
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const vol = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.16;

    switch (soundId) {
      case 'crystal-bell':
        scheduleTone(ctx, 1046.5, 0, 0.28, vol, 'triangle', 1318.5);
        scheduleTone(ctx, 1567.98, 0.09, 0.32, vol * 0.85, 'sine');
        break;
      case 'aurora-drop':
        scheduleTone(ctx, 440, 0, 0.16, vol, 'sine', 660);
        scheduleTone(ctx, 660, 0.11, 0.24, vol * 0.9, 'sine', 880);
        break;
      case 'neon-pulse':
        scheduleTone(ctx, 740, 0, 0.1, vol, 'sawtooth', 980);
        scheduleTone(ctx, 980, 0.09, 0.14, vol * 0.8, 'triangle');
        break;
      case 'royal-harp':
        scheduleTone(ctx, 523.25, 0, 0.22, vol, 'triangle');
        scheduleTone(ctx, 659.25, 0.08, 0.22, vol, 'triangle');
        scheduleTone(ctx, 783.99, 0.16, 0.3, vol, 'sine');
        break;
      case 'star-spark':
        scheduleTone(ctx, 880, 0, 0.09, vol, 'sine');
        scheduleTone(ctx, 1174.66, 0.07, 0.1, vol, 'sine');
        scheduleTone(ctx, 1479.98, 0.14, 0.2, vol * 0.9, 'sine');
        break;
      case 'cyber-ping':
        scheduleTone(ctx, 920, 0, 0.08, vol, 'square');
        scheduleTone(ctx, 1280, 0.07, 0.16, vol * 0.75, 'sine');
        break;
      case 'soft-whisper':
        scheduleTone(ctx, 392, 0, 0.22, vol * 0.6, 'sine', 440);
        break;
      case 'cosmic-chime':
      default:
        scheduleTone(ctx, 540, 0, 0.16, vol, 'sine', 720);
        scheduleTone(ctx, 810, 0.1, 0.22, vol * 0.85, 'triangle');
        break;
    }
  } catch {
    // Ignore audio context restrictions before user gesture
  }
}

export function playCallRingtone(
  ringtoneId: CallRingtoneId = 'galactic-symphony',
  volumePct = 75
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const vol = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.18;

    switch (ringtoneId) {
      case 'royal-horizon':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          scheduleTone(ctx, f, i * 0.13, 0.26, vol, 'triangle')
        );
        break;
      case 'neon-orbit':
        [622.25, 783.99, 932.33, 783.99, 1046.5].forEach((f, i) =>
          scheduleTone(ctx, f, i * 0.11, 0.18, vol, 'sine')
        );
        break;
      case 'golden-harp':
        [440, 554.37, 659.25, 880, 659.25].forEach((f, i) =>
          scheduleTone(ctx, f, i * 0.12, 0.28, vol, 'triangle')
        );
        break;
      case 'crystal-cascade':
        [1046.5, 987.77, 880, 1046.5, 1318.5].forEach((f, i) =>
          scheduleTone(ctx, f, i * 0.1, 0.2, vol * 0.9, 'sine')
        );
        break;
      case 'classic-ring':
        scheduleTone(ctx, 440, 0, 0.24, vol, 'sine');
        scheduleTone(ctx, 480, 0, 0.24, vol * 0.8, 'sine');
        scheduleTone(ctx, 440, 0.34, 0.24, vol, 'sine');
        scheduleTone(ctx, 480, 0.34, 0.24, vol * 0.8, 'sine');
        break;
      case 'galactic-symphony':
      default:
        [587.33, 739.99, 880, 1174.66].forEach((f, i) =>
          scheduleTone(ctx, f, i * 0.14, 0.3, vol, 'sine', f * 1.03)
        );
        break;
    }
  } catch {
    // Ignore blocked audio
  }
}

export function playDialTone(volumePct = 70): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const vol = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.1;
    scheduleTone(ctx, 425, 0, 0.35, vol, 'sine');
  } catch {
    // Ignore
  }
}

export function playUiFeedbackClick(volumePct = 60): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const vol = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.06;
    scheduleTone(ctx, 760, 0, 0.05, vol, 'sine', 960);
  } catch {
    // Ignore
  }
}

export function setAmbientSpaceSound(enabled: boolean, volumePct = 70): void {
  try {
    if (!enabled) {
      if (ambientNodes) {
        ambientNodes.oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // Ignore
          }
        });
        ambientNodes = null;
      }
      return;
    }

    const ctx = getAudioContext();
    if (!ctx) return;
    const targetGain = Math.min(1, Math.max(0.05, volumePct / 100)) * 0.035;

    if (ambientNodes) {
      ambientNodes.gain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.2);
      return;
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 1.2);
    masterGain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(110, ctx.currentTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(164.81, ctx.currentTime);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(220, ctx.currentTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, ctx.currentTime);

    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(filter);
    filter.connect(masterGain);

    osc1.start();
    osc2.start();
    osc3.start();

    ambientNodes = { gain: masterGain, oscs: [osc1, osc2, osc3] };
  } catch {
    // Ignore blocked Web Audio
  }
}
