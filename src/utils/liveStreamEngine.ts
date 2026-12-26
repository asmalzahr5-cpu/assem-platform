import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { sendCloudNotification } from './socialRealtime';

export type LiveFilterCategory = 'all' | 'beauty' | 'cinema' | 'night' | 'art' | 'color';

export interface LiveFilterPreset {
  id: string;
  label: string;
  emoji: string;
  category: Exclude<LiveFilterCategory, 'all'>;
  cssFilter: string;
  tintColor?: string;
}

export const LIVE_FILTER_CATEGORIES: Array<{ id: LiveFilterCategory; label: string }> = [
  { id: 'all', label: 'الكل (18)' },
  { id: 'beauty', label: 'تجميل' },
  { id: 'cinema', label: 'سينما' },
  { id: 'night', label: 'ليلي' },
  { id: 'art', label: 'فني' },
  { id: 'color', label: 'ملوّن' },
];

export const LIVE_FILTERS: LiveFilterPreset[] = [
  { id: 'normal', label: 'طبيعي', emoji: '✨', category: 'beauty', cssFilter: 'none' },
  { id: 'soft_glow', label: 'إشراقة ناعمة', emoji: '🌸', category: 'beauty', cssFilter: 'brightness(1.1) contrast(0.96) saturate(1.12)', tintColor: 'rgba(255,214,224,0.08)' },
  { id: 'porcelain', label: 'جمال بورسلين', emoji: '💎', category: 'beauty', cssFilter: 'brightness(1.16) contrast(0.94) saturate(0.96)', tintColor: 'rgba(240,248,255,0.09)' },
  { id: 'peach_skin', label: 'بشرة خوخية', emoji: '🍑', category: 'beauty', cssFilter: 'brightness(1.08) contrast(1.02) saturate(1.18) sepia(0.08)', tintColor: 'rgba(255,180,145,0.09)' },
  { id: 'warm_cinema', label: 'سينما دافئة', emoji: '🎬', category: 'cinema', cssFilter: 'contrast(1.14) saturate(1.16) sepia(0.16) brightness(1.02)', tintColor: 'rgba(255,160,60,0.08)' },
  { id: 'golden_hour', label: 'ذهبي الغروب', emoji: '🌅', category: 'cinema', cssFilter: 'brightness(1.08) contrast(1.1) saturate(1.32) sepia(0.2)', tintColor: 'rgba(255,175,40,0.12)' },
  { id: 'high_drama', label: 'دراما عالية', emoji: '🎭', category: 'cinema', cssFilter: 'contrast(1.38) brightness(0.95) saturate(1.1)' },
  { id: 'summer_sun', label: 'شمس الصيف', emoji: '☀️', category: 'cinema', cssFilter: 'brightness(1.14) saturate(1.35) contrast(1.06)', tintColor: 'rgba(255,230,120,0.08)' },
  { id: 'arctic_cool', label: 'برودة القطب', emoji: '❄️', category: 'night', cssFilter: 'brightness(1.06) contrast(1.08) saturate(0.88) hue-rotate(18deg)', tintColor: 'rgba(100,210,255,0.12)' },
  { id: 'midnight', label: 'أزرق الليل', emoji: '🌙', category: 'night', cssFilter: 'brightness(0.88) contrast(1.22) saturate(1.15) hue-rotate(-14deg)', tintColor: 'rgba(30,60,180,0.18)' },
  { id: 'cyber_neon', label: 'نيون سايبر', emoji: '⚡', category: 'night', cssFilter: 'contrast(1.28) saturate(1.65) hue-rotate(24deg)', tintColor: 'rgba(180,50,255,0.12)' },
  { id: 'noir', label: 'أبيض وأسود', emoji: '🖤', category: 'art', cssFilter: 'grayscale(1) contrast(1.26) brightness(1.04)' },
  { id: 'vintage', label: 'فينتج قديم', emoji: '📷', category: 'art', cssFilter: 'sepia(0.45) contrast(1.08) brightness(0.96) saturate(0.85)' },
  { id: 'retro90', label: 'ريترو 90s', emoji: '📼', category: 'art', cssFilter: 'contrast(1.16) saturate(1.22) sepia(0.18) hue-rotate(-10deg)', tintColor: 'rgba(255,100,150,0.07)' },
  { id: 'sepia_gold', label: 'سيبّيا ذهبي', emoji: '📜', category: 'art', cssFilter: 'sepia(0.75) contrast(1.1) brightness(1.02)' },
  { id: 'emerald', label: 'زمردي سحري', emoji: '🍀', category: 'color', cssFilter: 'saturate(1.28) contrast(1.08) hue-rotate(14deg)', tintColor: 'rgba(16,185,129,0.11)' },
  { id: 'cosmic_violet', label: 'بنفسجي كوني', emoji: '🔮', category: 'color', cssFilter: 'saturate(1.38) contrast(1.14) hue-rotate(-28deg)', tintColor: 'rgba(139,92,246,0.14)' },
  { id: 'rose_pastel', label: 'باستيل وردي', emoji: '🌷', category: 'color', cssFilter: 'brightness(1.12) saturate(1.2) contrast(0.95)', tintColor: 'rgba(244,114,182,0.12)' },
];

export type LiveLensId =
  | 'none'
  | 'crown'
  | 'neon_shades'
  | 'hearts'
  | 'cosmic_stars'
  | 'neon_rain'
  | 'angel_wings'
  | 'rainbow_aura'
  | 'winter_snow'
  | 'confetti'
  | 'studio_frame'
  | 'mirror_split'
  | 'audio_ring'
  | 'bokeh';

export interface LiveLensPreset {
  id: LiveLensId;
  label: string;
  emoji: string;
}

export const LIVE_LENSES: LiveLensPreset[] = [
  { id: 'none', label: 'بدون عدسة', emoji: '⭕' },
  { id: 'crown', label: 'تاج ملكي', emoji: '👑' },
  { id: 'neon_shades', label: 'نظارة نيون', emoji: '🕶️' },
  { id: 'hearts', label: 'قلوب طائرة', emoji: '💖' },
  { id: 'cosmic_stars', label: 'نجوم كونية', emoji: '🌟' },
  { id: 'neon_rain', label: 'مطر نيون', emoji: '🌧️' },
  { id: 'angel_wings', label: 'أجنحة مضيئة', emoji: '🪽' },
  { id: 'rainbow_aura', label: 'هالة قوس قزح', emoji: '🌈' },
  { id: 'winter_snow', label: 'ثلوج الشتاء', emoji: '❄️' },
  { id: 'confetti', label: 'احتفال ذهبي', emoji: '🎉' },
  { id: 'studio_frame', label: 'إطار استوديو', emoji: '🎥' },
  { id: 'mirror_split', label: 'مرآة مزدوجة', emoji: '🪞' },
  { id: 'audio_ring', label: 'حلقة صوتية', emoji: '🔊' },
  { id: 'bokeh', label: 'أضواء بوكيه', emoji: '🫧' },
];

export type LiveFitMode = 'contain' | 'cover' | 'stretch';

export interface LiveImageAdjustments {
  brightness: number; // 60..160
  contrast: number; // 60..160
  saturation: number; // 0..200
  warmth: number; // 0..60 (sepia)
  vignette: number; // 0..85
  zoom: number; // 0.5..3.0 (zoom OUT below 1.0 or zoom IN up to 3.0!)
  panX: number; // -50..50
  panY: number; // -50..50
  fitMode: LiveFitMode;
  rotation: 0 | 90 | 180 | 270;
  mirror: boolean;
  flipV: boolean;
  fillLight: boolean;
  fillLightColor: string;
  fillLightIntensity: number; // 20..100
  gridGuide: boolean;
  softSkinGlow: boolean;
}

export const DEFAULT_LIVE_ADJUSTMENTS: LiveImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  vignette: 12,
  zoom: 1,
  panX: 0,
  panY: 0,
  fitMode: 'contain',
  rotation: 0,
  mirror: true,
  flipV: false,
  fillLight: false,
  fillLightColor: '#ffffff',
  fillLightIntensity: 65,
  gridGuide: false,
  softSkinGlow: false,
};

export interface LiveStreamSettings {
  aspectRatio: '9:16' | '1:1' | '16:9';
  fps: 24 | 30 | 60;
  privacy: 'public' | 'friends';
  chatMode: 'open' | 'slow' | 'closed';
  slowModeSeconds: number;
  allowGuestRequests: boolean;
  allowGifts: boolean;
  allowHearts: boolean;
  notifyFriends: boolean;
  notifyOnlineUsers: boolean;
  autoWelcome: boolean;
  showClock: boolean;
  showWatermark: boolean;
  autoRecord: boolean;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  autoGainControl: boolean;
  micGain: number; // 0..200
  blockedWords: string;
  coHostLayout: 'split' | 'pip';
}

export const DEFAULT_LIVE_SETTINGS: LiveStreamSettings = {
  aspectRatio: '9:16',
  fps: 30,
  privacy: 'public',
  chatMode: 'open',
  slowModeSeconds: 5,
  allowGuestRequests: true,
  allowGifts: true,
  allowHearts: true,
  notifyFriends: true,
  notifyOnlineUsers: false,
  autoWelcome: true,
  showClock: true,
  showWatermark: true,
  autoRecord: false,
  noiseSuppression: true,
  echoCancellation: true,
  autoGainControl: true,
  micGain: 100,
  blockedWords: '',
  coHostLayout: 'split',
};

export interface LiveSoundEffectItem {
  id: 'chime' | 'applause' | 'bell' | 'fanfare' | 'drum' | 'sparkle';
  label: string;
  emoji: string;
}

export const LIVE_SOUNDBOARD_EFFECTS: LiveSoundEffectItem[] = [
  { id: 'applause', label: 'تصفيق', emoji: '👏' },
  { id: 'fanfare', label: 'هتاف وترحيب', emoji: '🎉' },
  { id: 'bell', label: 'جرس التنبيه', emoji: '🔔' },
  { id: 'chime', label: 'نغمة هادئة', emoji: '✨' },
  { id: 'drum', label: 'إيقاع حماسي', emoji: '🥁' },
  { id: 'sparkle', label: 'بريق سحري', emoji: '🪄' },
];

export function playLiveSoundEffect(id: LiveSoundEffectItem['id']): void {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;

    if (id === 'bell' || id === 'chime') {
      const freqs = id === 'bell' ? [880, 1320] : [523.25, 659.25, 783.99];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.08);
        gain.gain.setValueAtTime(0.16, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.7);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.75);
      });
    } else if (id === 'fanfare') {
      [392, 523.25, 659.25, 783.99].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + idx * 0.11);
        gain.gain.setValueAtTime(0.18, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.5);
      });
    } else if (id === 'drum') {
      [0, 0.22, 0.44].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(160, now + offset);
        osc.frequency.exponentialRampToValueAtTime(48, now + offset + 0.18);
        gain.gain.setValueAtTime(0.32, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.22);
      });
    } else if (id === 'applause') {
      const bufferSize = Math.floor(ctx.sampleRate * 0.85);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.sin((i / bufferSize) * Math.PI);
        const burst = Math.random() > 0.65 ? 1 : 0.25;
        data[i] = (Math.random() * 2 - 1) * env * burst * 0.35;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      noise.connect(filter);
      filter.connect(ctx.destination);
      noise.start(now);
    } else {
      [1046.5, 1318.5, 1567.98, 2093].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.06);
        gain.gain.setValueAtTime(0.11, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.4);
      });
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // ignore Web Audio errors
  }
}

export interface LiveGiftItem {
  id: string;
  label: string;
  emoji: string;
  stars: number;
  color: string;
}

export const LIVE_GIFTS: LiveGiftItem[] = [
  { id: 'rose', label: 'وردة', emoji: '🌹', stars: 5, color: 'from-rose-500 to-pink-500' },
  { id: 'heart_fire', label: 'قلب ناري', emoji: '❤️‍🔥', stars: 15, color: 'from-orange-500 to-rose-500' },
  { id: 'star', label: 'نجمة ذهبية', emoji: '⭐', stars: 30, color: 'from-amber-400 to-yellow-500' },
  { id: 'crown', label: 'تاج ملكي', emoji: '👑', stars: 100, color: 'from-yellow-400 to-amber-600' },
  { id: 'rocket', label: 'صاروخ فضائي', emoji: '🚀', stars: 250, color: 'from-cyan-400 to-indigo-600' },
  { id: 'diamond', label: 'ماسة كونية', emoji: '💎', stars: 500, color: 'from-sky-400 to-fuchsia-500' },
];

export const AUDIO_LIVE_THEMES = [
  { id: 'cosmic', label: 'نبض كوني', grad: 'from-indigo-950 via-purple-900 to-fuchsia-950', accent: '#a855f7' },
  { id: 'aurora', label: 'شفق أزرق', grad: 'from-slate-950 via-cyan-950 to-indigo-950', accent: '#22d3ee' },
  { id: 'gold', label: 'ذهب ملكي', grad: 'from-zinc-950 via-amber-950 to-orange-950', accent: '#f59e0b' },
  { id: 'emerald', label: 'زمرد حي', grad: 'from-slate-950 via-emerald-950 to-teal-950', accent: '#10b981' },
  { id: 'ember', label: 'نار حمراء', grad: 'from-slate-950 via-rose-950 to-orange-950', accent: '#f43f5e' },
];

/** Cross-browser safe rounded rectangle path (fallback for Safari < 16 & older WebViews). */
export function drawSafeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Draw animated AR lenses cleanly over the live broadcast canvas at 30fps. */
export function renderLiveLensOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lens: LiveLensId,
  t: number,
  audioLevel: number,
  hostName: string,
  title: string
): void {
  if (lens === 'none') return;
  ctx.save();

  if (lens === 'crown') {
    const cx = w / 2;
    const cy = h * 0.2 + Math.sin(t * 2.4) * 6;
    const cw = Math.min(w, h) * 0.34;
    const ch = cw * 0.56;
    ctx.shadowColor = 'rgba(251,191,36,0.9)';
    ctx.shadowBlur = 20;
    const grad = ctx.createLinearGradient(cx - cw / 2, cy, cx + cw / 2, cy + ch);
    grad.addColorStop(0, '#fde68a');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - cw / 2, cy + ch);
    ctx.lineTo(cx - cw / 2 - cw * 0.08, cy + ch * 0.25);
    ctx.lineTo(cx - cw * 0.2, cy + ch * 0.55);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + cw * 0.2, cy + ch * 0.55);
    ctx.lineTo(cx + cw / 2 + cw * 0.08, cy + ch * 0.25);
    ctx.lineTo(cx + cw / 2, cy + ch);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    [cx - cw * 0.26, cx, cx + cw * 0.26].forEach((gx, i) => {
      ctx.beginPath();
      ctx.arc(gx, cy + ch * 0.78, i === 1 ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (lens === 'neon_shades') {
    const cx = w / 2;
    const cy = h * 0.42;
    const sw = Math.min(w, h) * 0.52;
    const lh = sw * 0.22;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 22;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    // Left lens
    drawSafeRoundRect(ctx, cx - sw / 2, cy - lh / 2, sw * 0.44, lh, 18);
    ctx.fill();
    ctx.stroke();
    // Right lens
    drawSafeRoundRect(ctx, cx + sw * 0.06, cy - lh / 2, sw * 0.44, lh, 18);
    ctx.fill();
    ctx.stroke();
    // Bridge
    ctx.beginPath();
    ctx.moveTo(cx - sw * 0.06, cy - lh * 0.1);
    ctx.lineTo(cx + sw * 0.06, cy - lh * 0.1);
    ctx.stroke();
    // Shimmer line
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - sw * 0.42, cy - lh * 0.22);
    ctx.lineTo(cx - sw * 0.25, cy + lh * 0.22);
    ctx.moveTo(cx + sw * 0.14, cy - lh * 0.22);
    ctx.lineTo(cx + sw * 0.31, cy + lh * 0.22);
    ctx.stroke();
  } else if (lens === 'hearts') {
    for (let i = 0; i < 16; i++) {
      const seed = i * 97.3;
      const x = ((Math.sin(seed) * 0.5 + 0.5) * w) + Math.sin(t * 1.4 + i) * 24;
      const y = h - (((t * 58 + i * (h / 16)) % (h + 60)) - 20);
      const size = 16 + (i % 4) * 7;
      ctx.globalAlpha = 0.75;
      ctx.font = `${size}px sans-serif`;
      ctx.fillText(i % 3 === 0 ? '💖' : i % 3 === 1 ? '💗' : '❤️', x, y);
    }
  } else if (lens === 'cosmic_stars') {
    for (let i = 0; i < 24; i++) {
      const x = ((i * 173.1) % 100) / 100 * w;
      const y = ((i * 91.7) % 100) / 100 * h;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.5 + i);
      ctx.globalAlpha = 0.35 + pulse * 0.6;
      ctx.fillStyle = i % 2 === 0 ? '#fde68a' : '#67e8f9';
      ctx.beginPath();
      ctx.arc(x, y, 2 + pulse * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.9;
    ctx.font = '34px sans-serif';
    ctx.fillText('🪐', w * 0.12, h * 0.2 + Math.sin(t * 1.2) * 10);
    ctx.fillText('✨', w * 0.82, h * 0.18 + Math.cos(t * 1.5) * 10);
  } else if (lens === 'neon_rain') {
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 38; i++) {
      const x = ((i * 57) % 100) / 100 * w;
      const y = ((t * 420 + i * 95) % (h + 80)) - 40;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(34,211,238,0.65)' : 'rgba(232,121,249,0.6)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 30);
      ctx.stroke();
    }
  } else if (lens === 'angel_wings') {
    const cx = w / 2;
    const cy = h * 0.55;
    const span = Math.min(w, h) * 0.44;
    const flap = Math.sin(t * 3.2) * 0.12;
    ctx.shadowColor = 'rgba(255,255,255,0.85)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    [-1, 1].forEach((dir) => {
      ctx.save();
      ctx.translate(cx + dir * 24, cy);
      ctx.rotate(dir * flap);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dir * span, -span * 0.75, dir * span * 0.95, -span * 0.05);
      ctx.quadraticCurveTo(dir * span * 0.55, span * 0.35, 0, span * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  } else if (lens === 'rainbow_aura') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, `hsla(${(t * 60) % 360}, 95%, 65%, 0.45)`);
    grad.addColorStop(0.5, `hsla(${(t * 60 + 120) % 360}, 95%, 65%, 0.18)`);
    grad.addColorStop(1, `hsla(${(t * 60 + 240) % 360}, 95%, 65%, 0.45)`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, w - 22, h - 22);
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(0, 0, w, h);
  } else if (lens === 'winter_snow') {
    for (let i = 0; i < 42; i++) {
      const x = (((i * 83.3) % 100) / 100 * w) + Math.sin(t * 1.1 + i) * 18;
      const y = ((t * (45 + (i % 4) * 18) + i * 71) % (h + 30)) - 15;
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.arc(x, y, 2.5 + (i % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (lens === 'confetti') {
    const colors = ['#f59e0b', '#22d3ee', '#e879f9', '#10b981', '#f43f5e', '#fde047'];
    for (let i = 0; i < 36; i++) {
      const x = ((i * 61.9) % 100) / 100 * w + Math.sin(t * 2 + i) * 16;
      const y = ((t * (80 + (i % 3) * 32) + i * 52) % (h + 40)) - 20;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 3 + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-6, -3, 12, 6);
      ctx.restore();
    }
  } else if (lens === 'studio_frame') {
    ctx.strokeStyle = 'rgba(34,211,238,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = 'rgba(2,6,23,0.65)';
    drawSafeRoundRect(ctx, 26, h - 68, Math.min(w - 52, 280), 42, 14);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(title.slice(0, 26) || 'بث مباشر • منصة عاصم', Math.min(w - 40, 294), h - 42);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.fillText(hostName.slice(0, 24), Math.min(w - 40, 294), h - 27);
  } else if (lens === 'audio_ring') {
    const cx = w / 2;
    const cy = h / 2;
    const baseR = Math.min(w, h) * 0.28 + audioLevel * 38;
    const grad = ctx.createRadialGradient(cx, cy, baseR * 0.6, cx, cy, baseR + 40);
    grad.addColorStop(0, 'rgba(34,211,238,0.0)');
    grad.addColorStop(0.6, 'rgba(168,85,247,0.45)');
    grad.addColorStop(1, 'rgba(34,211,238,0.0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 10 + audioLevel * 12;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.stroke();
  } else if (lens === 'bokeh') {
    for (let i = 0; i < 18; i++) {
      const x = ((i * 119.3) % 100) / 100 * w + Math.cos(t * 0.6 + i) * 18;
      const y = ((i * 67.1) % 100) / 100 * h + Math.sin(t * 0.5 + i) * 14;
      const r = 24 + (i % 5) * 16;
      const color = i % 3 === 0 ? '251,191,36' : i % 3 === 1 ? '34,211,238' : '244,114,182';
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${color},0.32)`);
      g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

// =========================================================================
// FIRESTORE LIVE STREAMING ENGINE + WEBRTC SIGNALING
// =========================================================================
export interface LiveGuestRequest {
  uid: string;
  name: string;
  photo?: string;
  mode: 'video' | 'audio';
  requestedAtMs?: number;
}

export interface LiveCoHost {
  uid: string;
  name: string;
  photo?: string;
  mode: 'video' | 'audio';
  muted: boolean;
  camOn: boolean;
  joinedAtMs: number;
}

export interface LivePollDoc {
  id: string;
  question: string;
  options: Array<{ id: string; text: string; votes: number }>;
  voters: Record<string, string>;
  active: boolean;
}

export interface LiveStreamDoc {
  id: string;
  title: string;
  category: string;
  mode: 'video' | 'audio';
  hostId: string;
  hostName: string;
  hostPhoto?: string;
  filterId: string;
  lensId: LiveLensId;
  audioThemeId: string;
  isLive: boolean;
  privacy?: 'public' | 'friends';
  chatMode?: 'open' | 'slow' | 'closed';
  slowModeSeconds?: number;
  allowGuestRequests?: boolean;
  allowGifts?: boolean;
  allowHearts?: boolean;
  autoWelcome?: boolean;
  coHostLayout?: 'split' | 'pip';
  topicBanner?: string;
  viewerIds: string[];
  viewersCount: number;
  heartsCount: number;
  starsCount: number;
  lastGiftText?: string;
  pinnedComment?: string;
  activePoll?: LivePollDoc | null;
  guestRequests: LiveGuestRequest[];
  activeCoHosts: LiveCoHost[];
  createdAtMs: number;
}

export interface LiveChatMsgDoc {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  kind: 'chat' | 'gift' | 'system';
  createdAtMs: number;
}

export interface LiveReactionDoc {
  id: string;
  senderId: string;
  emoji: string;
  createdAtMs: number;
}

export interface WebRTCSignalDoc {
  id: string;
  fromUid: string;
  toUid: string;
  kind: 'join' | 'offer' | 'answer' | 'ice';
  payload: string;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds: number }).seconds);
    if (Number.isFinite(secs)) return secs * 1000;
  }
  return Date.now();
}

export async function createLiveStream(params: {
  hostId: string;
  hostName: string;
  hostPhoto?: string;
  title: string;
  category: string;
  mode: 'video' | 'audio';
  filterId: string;
  lensId: LiveLensId;
  audioThemeId: string;
  settings?: Partial<LiveStreamSettings>;
  topicBanner?: string;
}): Promise<string> {
  const id = `live_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const s = params.settings;
  const payload: Record<string, unknown> = {
    title: params.title.trim().slice(0, 120) || 'بث مباشر الآن',
    category: params.category.slice(0, 40) || 'دردشة',
    mode: params.mode,
    hostId: params.hostId,
    hostName: params.hostName.trim().slice(0, 80) || 'مذيع عاصم',
    filterId: params.filterId,
    lensId: params.lensId,
    audioThemeId: params.audioThemeId,
    isLive: true,
    privacy: s?.privacy || 'public',
    chatMode: s?.chatMode || 'open',
    slowModeSeconds: s?.slowModeSeconds ?? 5,
    allowGuestRequests: s?.allowGuestRequests !== false,
    allowGifts: s?.allowGifts !== false,
    allowHearts: s?.allowHearts !== false,
    autoWelcome: s?.autoWelcome !== false,
    coHostLayout: s?.coHostLayout || 'split',
    topicBanner: (params.topicBanner || '').trim().slice(0, 140),
    viewerIds: [params.hostId],
    viewersCount: 1,
    heartsCount: 0,
    starsCount: 0,
    guestRequests: [],
    activeCoHosts: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.hostPhoto && params.hostPhoto.length <= 2400) {
    payload.hostPhoto = params.hostPhoto;
  }
  await setDoc(doc(db, 'live_streams', id), payload);
  return id;
}

export async function notifyFriendsGoingLive(params: {
  hostId: string;
  hostName: string;
  hostPhoto?: string;
  streamId: string;
  title: string;
  mode: 'video' | 'audio';
  notifyOnlineUsers?: boolean;
}): Promise<number> {
  const recipients = new Set<string>();
  try {
    const friendsSnap = await getDocs(
      query(collection(db, 'friendships'), where('status', '==', 'accepted'), limit(250))
    );
    friendsSnap.docs.forEach((d) => {
      const data = d.data();
      if (data.fromUid === params.hostId && typeof data.toUid === 'string') {
        recipients.add(data.toUid);
      } else if (data.toUid === params.hostId && typeof data.fromUid === 'string') {
        recipients.add(data.fromUid);
      }
    });
  } catch {
    // ignore permission/index errors gracefully
  }

  try {
    const followersSnap = await getDocs(
      query(collection(db, 'follows'), where('targetId', '==', params.hostId), limit(250))
    );
    followersSnap.docs.forEach((d) => {
      const fid = d.data().followerId;
      if (typeof fid === 'string' && fid !== params.hostId) {
        recipients.add(fid);
      }
    });
  } catch {
    // ignore
  }

  if (params.notifyOnlineUsers) {
    try {
      const usersSnap = await getDocs(
        query(collection(db, 'users'), where('isOnline', '==', true), limit(120))
      );
      usersSnap.docs.forEach((d) => {
        if (d.id !== params.hostId) recipients.add(d.id);
      });
    } catch {
      // ignore
    }
  }

  recipients.delete(params.hostId);
  const targets = Array.from(recipients).slice(0, 80);
  if (targets.length === 0) return 0;

  const modeLabel = params.mode === 'audio' ? 'بث صوتي مباشر' : 'بث فيديو مباشر';
  await Promise.allSettled(
    targets.map((recipientId) =>
      sendCloudNotification({
        recipientId,
        senderId: params.hostId,
        senderName: params.hostName,
        senderPhoto: params.hostPhoto,
        type: 'live',
        title: `🔴 ${params.hostName} متصل الآن في ${modeLabel}!`,
        detail: `«${params.title.slice(0, 90)}» — اضغط للمشاهدة والتفاعل المباشر الآن.`,
        postId: params.streamId,
      })
    )
  );
  return targets.length;
}

export function subscribeLiveStreams(onData: (items: LiveStreamDoc[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'live_streams'), orderBy('createdAt', 'desc'), limit(40)),
    (snap) => {
      onData(
        snap.docs
          .map((d) => {
            const data = d.data();
            const rawReqs = Array.isArray(data.guestRequests) ? data.guestRequests : [];
            const rawCoHosts = Array.isArray(data.activeCoHosts) ? data.activeCoHosts : [];
            return {
              id: d.id,
              title: String(data.title || 'بث مباشر'),
              category: String(data.category || 'عام'),
              mode: data.mode === 'audio' ? ('audio' as const) : ('video' as const),
              hostId: String(data.hostId || ''),
              hostName: String(data.hostName || 'مذيع'),
              hostPhoto: typeof data.hostPhoto === 'string' ? data.hostPhoto : undefined,
              filterId: String(data.filterId || 'normal'),
              lensId: (data.lensId as LiveLensId) || 'none',
              audioThemeId: String(data.audioThemeId || 'cosmic'),
              isLive: data.isLive !== false,
              privacy: data.privacy === 'friends' ? ('friends' as const) : ('public' as const),
              chatMode:
                data.chatMode === 'slow' || data.chatMode === 'closed'
                  ? data.chatMode
                  : ('open' as const),
              slowModeSeconds: Number(data.slowModeSeconds || 5),
              allowGuestRequests: data.allowGuestRequests !== false,
              allowGifts: data.allowGifts !== false,
              allowHearts: data.allowHearts !== false,
              autoWelcome: data.autoWelcome !== false,
              coHostLayout: data.coHostLayout === 'pip' ? ('pip' as const) : ('split' as const),
              topicBanner: typeof data.topicBanner === 'string' ? data.topicBanner : '',
              viewerIds: Array.isArray(data.viewerIds) ? data.viewerIds : [],
              viewersCount: Number(data.viewersCount || 1),
              heartsCount: Number(data.heartsCount || 0),
              starsCount: Number(data.starsCount || 0),
              lastGiftText: typeof data.lastGiftText === 'string' ? data.lastGiftText : undefined,
              pinnedComment: typeof data.pinnedComment === 'string' ? data.pinnedComment : undefined,
              activePoll:
                data.activePoll && typeof data.activePoll === 'object'
                  ? (data.activePoll as LivePollDoc)
                  : null,
              guestRequests: rawReqs.map((g: Partial<LiveGuestRequest>) => ({
                uid: String(g.uid || ''),
                name: String(g.name || 'ضيف'),
                photo: typeof g.photo === 'string' ? g.photo : undefined,
                mode: g.mode === 'audio' ? ('audio' as const) : ('video' as const),
                requestedAtMs: Number(g.requestedAtMs || Date.now()),
              })),
              activeCoHosts: rawCoHosts.map((c: Partial<LiveCoHost>) => ({
                uid: String(c.uid || ''),
                name: String(c.name || 'ضيف'),
                photo: typeof c.photo === 'string' ? c.photo : undefined,
                mode: c.mode === 'audio' ? ('audio' as const) : ('video' as const),
                muted: Boolean(c.muted),
                camOn: c.camOn !== false,
                joinedAtMs: Number(c.joinedAtMs || Date.now()),
              })),
              createdAtMs: toMs(data.createdAt),
            };
          })
          .filter((s) => s.isLive)
      );
    },
    () => {}
  );
}

export async function updateLiveStreamMeta(streamId: string, patch: Record<string, unknown>): Promise<void> {
  await updateDoc(doc(db, 'live_streams', streamId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function endLiveStream(streamId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'live_streams', streamId));
  } catch {
    try {
      await updateDoc(doc(db, 'live_streams', streamId), { isLive: false, updatedAt: serverTimestamp() });
    } catch {
      // ignore
    }
  }
}

export async function joinLiveStreamViewer(stream: LiveStreamDoc, uid: string): Promise<void> {
  if (!uid || stream.viewerIds.includes(uid)) return;
  try {
    await updateDoc(doc(db, 'live_streams', stream.id), {
      viewerIds: arrayUnion(uid),
      viewersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore
  }
}

export async function sendLiveChatMessage(
  streamId: string,
  authorId: string,
  authorName: string,
  text: string,
  kind: 'chat' | 'gift' | 'system' = 'chat'
): Promise<void> {
  const id = `lm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'live_streams', streamId, 'messages', id), {
    authorId,
    authorName: authorName.slice(0, 80),
    text: text.trim().slice(0, 580),
    kind,
    createdAt: serverTimestamp(),
  });
}

export function subscribeLiveChatMessages(
  streamId: string,
  onData: (items: LiveChatMsgDoc[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'live_streams', streamId, 'messages'), orderBy('createdAt', 'asc'), limit(120)),
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          authorId: String(d.data().authorId || ''),
          authorName: String(d.data().authorName || 'مشاهد'),
          text: String(d.data().text || ''),
          kind:
            d.data().kind === 'gift' || d.data().kind === 'system'
              ? d.data().kind
              : ('chat' as const),
          createdAtMs: toMs(d.data().createdAt),
        }))
      );
    },
    () => {}
  );
}

export async function sendLiveReaction(streamId: string, senderId: string, emoji: string): Promise<void> {
  const id = `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'live_streams', streamId, 'reactions', id), {
    senderId,
    emoji,
    createdAt: serverTimestamp(),
  });
  void updateDoc(doc(db, 'live_streams', streamId), {
    heartsCount: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}

export function subscribeLiveReactions(
  streamId: string,
  onNewReaction: (rx: LiveReactionDoc) => void
): () => void {
  let first = true;
  const seen = new Set<string>();
  return onSnapshot(
    query(collection(db, 'live_streams', streamId, 'reactions'), orderBy('createdAt', 'desc'), limit(25)),
    (snap) => {
      snap.docs.forEach((d) => {
        if (!first && !seen.has(d.id)) {
          onNewReaction({
            id: d.id,
            senderId: String(d.data().senderId || ''),
            emoji: String(d.data().emoji || '❤️'),
            createdAtMs: toMs(d.data().createdAt),
          });
        }
        seen.add(d.id);
      });
      first = false;
    },
    () => {}
  );
}

export async function sendLiveGift(
  streamId: string,
  senderId: string,
  senderName: string,
  gift: LiveGiftItem
): Promise<void> {
  const label = `أرسل ${senderName} ${gift.emoji} ${gift.label} (+${gift.stars} نجمة)`;
  await Promise.all([
    updateDoc(doc(db, 'live_streams', streamId), {
      starsCount: increment(gift.stars),
      lastGiftText: label,
      updatedAt: serverTimestamp(),
    }),
    sendLiveChatMessage(streamId, senderId, senderName, label, 'gift'),
    sendLiveReaction(streamId, senderId, gift.emoji),
  ]);
}

export async function sendLiveGuestRequest(
  stream: LiveStreamDoc,
  user: LiveGuestRequest
): Promise<void> {
  if (stream.guestRequests.some((g) => g.uid === user.uid)) return;
  if (stream.activeCoHosts.some((c) => c.uid === user.uid)) return;
  const clean: LiveGuestRequest = {
    uid: user.uid,
    name: user.name.slice(0, 80),
    mode: user.mode,
    requestedAtMs: Date.now(),
  };
  if (user.photo && user.photo.length <= 2400) clean.photo = user.photo;
  await updateDoc(doc(db, 'live_streams', stream.id), {
    guestRequests: [...stream.guestRequests, clean].slice(-20),
    updatedAt: serverTimestamp(),
  });
}

export async function cancelLiveGuestRequest(stream: LiveStreamDoc, uid: string): Promise<void> {
  await updateDoc(doc(db, 'live_streams', stream.id), {
    guestRequests: stream.guestRequests.filter((g) => g.uid !== uid),
    updatedAt: serverTimestamp(),
  });
}

export async function acceptGuestAsCoHost(
  stream: LiveStreamDoc,
  guest: LiveGuestRequest,
  forcedMode?: 'video' | 'audio'
): Promise<void> {
  const nextMode = forcedMode || guest.mode;
  const nextCoHost: LiveCoHost = {
    uid: guest.uid,
    name: guest.name.slice(0, 80),
    mode: nextMode,
    muted: false,
    camOn: nextMode === 'video',
    joinedAtMs: Date.now(),
  };
  if (guest.photo && guest.photo.length <= 2400) nextCoHost.photo = guest.photo;

  const updatedHosts = [
    ...stream.activeCoHosts.filter((c) => c.uid !== guest.uid),
    nextCoHost,
  ].slice(-2);

  await updateDoc(doc(db, 'live_streams', stream.id), {
    guestRequests: stream.guestRequests.filter((g) => g.uid !== guest.uid),
    activeCoHosts: updatedHosts,
    updatedAt: serverTimestamp(),
  });
}

export async function declineGuestRequest(stream: LiveStreamDoc, uid: string): Promise<void> {
  await updateDoc(doc(db, 'live_streams', stream.id), {
    guestRequests: stream.guestRequests.filter((g) => g.uid !== uid),
    updatedAt: serverTimestamp(),
  });
}

export async function removeCoHost(stream: LiveStreamDoc, uid: string): Promise<void> {
  await updateDoc(doc(db, 'live_streams', stream.id), {
    activeCoHosts: stream.activeCoHosts.filter((c) => c.uid !== uid),
    updatedAt: serverTimestamp(),
  });
}

export async function updateCoHostState(
  stream: LiveStreamDoc,
  uid: string,
  patch: Partial<Pick<LiveCoHost, 'muted' | 'camOn'>>
): Promise<void> {
  await updateDoc(doc(db, 'live_streams', stream.id), {
    activeCoHosts: stream.activeCoHosts.map((c) => (c.uid === uid ? { ...c, ...patch } : c)),
    updatedAt: serverTimestamp(),
  });
}

export async function createLivePoll(
  streamId: string,
  question: string,
  optionTexts: string[]
): Promise<void> {
  const options = optionTexts
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 4)
    .map((text, idx) => ({ id: `opt_${idx}`, text: text.slice(0, 60), votes: 0 }));
  if (!question.trim() || options.length < 2) return;
  const poll: LivePollDoc = {
    id: `poll_${Date.now()}`,
    question: question.trim().slice(0, 120),
    options,
    voters: {},
    active: true,
  };
  await updateDoc(doc(db, 'live_streams', streamId), {
    activePoll: poll,
    updatedAt: serverTimestamp(),
  });
}

export async function voteLivePoll(
  stream: LiveStreamDoc,
  uid: string,
  optionId: string
): Promise<void> {
  const poll = stream.activePoll;
  if (!poll || !poll.active) return;
  const prev = poll.voters[uid];
  if (prev === optionId) return;
  const nextOptions = poll.options.map((o) => {
    if (o.id === optionId) return { ...o, votes: o.votes + 1 };
    if (prev && o.id === prev) return { ...o, votes: Math.max(0, o.votes - 1) };
    return o;
  });
  await updateDoc(doc(db, 'live_streams', stream.id), {
    activePoll: {
      ...poll,
      options: nextOptions,
      voters: { ...poll.voters, [uid]: optionId },
    },
    updatedAt: serverTimestamp(),
  });
}

export async function closeLivePoll(streamId: string): Promise<void> {
  await updateDoc(doc(db, 'live_streams', streamId), {
    activePoll: null,
    updatedAt: serverTimestamp(),
  });
}

export async function sendWebRTCSignal(
  streamId: string,
  fromUid: string,
  toUid: string,
  kind: WebRTCSignalDoc['kind'],
  payload: unknown
): Promise<void> {
  const id = `sig_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(db, 'live_streams', streamId, 'signals', id), {
    fromUid,
    toUid,
    kind,
    payload: JSON.stringify(payload),
    createdAt: serverTimestamp(),
  });
}

export function subscribeWebRTCSignals(
  streamId: string,
  myUid: string,
  onSignal: (sig: WebRTCSignalDoc) => void
): () => void {
  const seen = new Set<string>();
  return onSnapshot(
    query(collection(db, 'live_streams', streamId, 'signals'), where('toUid', '==', myUid), limit(80)),
    (snap) => {
      snap.docs.forEach((d) => {
        if (seen.has(d.id)) return;
        seen.add(d.id);
        const data = d.data();
        onSignal({
          id: d.id,
          fromUid: String(data.fromUid || ''),
          toUid: String(data.toUid || ''),
          kind: data.kind as WebRTCSignalDoc['kind'],
          payload: String(data.payload || '{}'),
        });
      });
    },
    () => {}
  );
}

export async function deleteWebRTCSignal(streamId: string, signalId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'live_streams', streamId, 'signals', signalId));
  } catch {
    // ignore
  }
}
