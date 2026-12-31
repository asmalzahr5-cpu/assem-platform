import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Moon, Pause, Play, Sparkles, Volume2, X } from 'lucide-react';
import {
  AUDIO_VOICE_EFFECT_META,
  publishGlobalAudioTrack,
  subscribeGlobalAudioTrack,
  type AudioVoiceEffectId,
  type GlobalAudioTrack,
} from '../utils/superSuiteStore';

interface GlobalMiniAudioPlayerProps {
  enabled?: boolean;
  defaultSleepMinutes?: 0 | 15 | 30 | 60;
  defaultVoiceEffect?: AudioVoiceEffectId;
  pitchPreserve?: boolean;
  onToast?: (msg: string) => void;
}

const RATES = [0.75, 1, 1.25, 1.5, 2, 2.5] as const;

function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const GlobalMiniAudioPlayer: React.FC<GlobalMiniAudioPlayerProps> = ({
  enabled = true,
  defaultSleepMinutes = 0,
  defaultVoiceEffect = 'natural',
  pitchPreserve = true,
  onToast,
}) => {
  const [track, setTrack] = useState<GlobalAudioTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rateIdx, setRateIdx] = useState(1);
  const [effect, setEffect] = useState<AudioVoiceEffectId>(defaultVoiceEffect);
  const [sleepLeftSec, setSleepLeftSec] = useState<number>(defaultSleepMinutes * 60);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => subscribeGlobalAudioTrack((next) => {
    setTrack(next);
    setCurrent(0);
    setDuration(next?.durationSec || 0);
    setEffect(next?.voiceEffect || defaultVoiceEffect);
    setSleepLeftSec((next?.sleepMinutes ?? defaultSleepMinutes) * 60);
    setPlaying(Boolean(next));
  }), [defaultSleepMinutes, defaultVoiceEffect]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !track) return;
    const rate = RATES[rateIdx] * AUDIO_VOICE_EFFECT_META[effect].playbackRateMod;
    el.playbackRate = Math.max(0.5, Math.min(3, rate));
    if ('preservesPitch' in el) {
      (el as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = pitchPreserve;
    }
  }, [rateIdx, effect, pitchPreserve, track]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !track) return;
    if (playing) {
      void el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [playing, track]);

  useEffect(() => {
    if (!track || !playing || sleepLeftSec <= 0) return;
    const id = window.setInterval(() => {
      setSleepLeftSec((prev) => {
        if (prev <= 1) {
          audioRef.current?.pause();
          setPlaying(false);
          onToast?.('توقف الصوت تلقائياً بانتهاء مؤقت النوم');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [track, playing, sleepLeftSec, onToast]);

  if (!enabled || !track) return null;

  const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;

  return (
    <div
      dir="rtl"
      className="fixed bottom-16 sm:bottom-4 left-1/2 -translate-x-1/2 z-[115] w-[calc(100%-20px)] max-w-md rounded-2xl border border-cyan-400/55 bg-[#060e26]/95 backdrop-blur-xl shadow-[0_14px_45px_rgba(0,0,0,0.65)] px-3 py-2.5 flex items-center gap-2.5"
    >
      <audio
        ref={audioRef}
        src={track.src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onEnded={() => setPlaying(false)}
      />

      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer"
        aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
      >
        {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Headphones className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="text-xs font-extrabold text-white truncate">{track.title}</span>
          </div>
          <span className="text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
            {fmt(current)} / {fmt(duration)}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(1, duration)}
          step={0.1}
          value={Math.min(current, Math.max(1, duration))}
          onChange={(e) => {
            const val = Number(e.target.value);
            if (audioRef.current) audioRef.current.currentTime = val;
            setCurrent(val);
          }}
          className="w-full h-1.5 accent-cyan-400 cursor-pointer"
          aria-label="تقديم الصوت"
          style={{
            background: `linear-gradient(to left, rgba(34,211,238,0.85) ${pct}%, rgba(255,255,255,0.18) ${pct}%)`,
          }}
        />

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <button
            type="button"
            onClick={() => setRateIdx((i) => (i + 1) % RATES.length)}
            className="px-1.5 py-0.5 rounded-lg bg-white/10 border border-white/15 text-cyan-200 font-bold tabular-nums cursor-pointer"
            title="تغيير سرعة التشغيل"
          >
            {RATES[rateIdx]}x
          </button>

          <button
            type="button"
            onClick={() => {
              const keys = Object.keys(AUDIO_VOICE_EFFECT_META) as AudioVoiceEffectId[];
              const next = keys[(keys.indexOf(effect) + 1) % keys.length];
              setEffect(next);
              onToast?.(`نبرة الصوت: ${AUDIO_VOICE_EFFECT_META[next].label}`);
            }}
            className="px-1.5 py-0.5 rounded-lg bg-purple-500/20 border border-purple-400/35 text-purple-100 font-bold flex items-center gap-0.5 cursor-pointer"
            title="تبديل نبرة الصوت"
          >
            <Sparkles className="w-2.5 h-2.5" />
            <span>{AUDIO_VOICE_EFFECT_META[effect].label}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const opts = [0, 15, 30, 60];
              const curMin = Math.ceil(sleepLeftSec / 60);
              const nextMin = opts.find((m) => m > curMin) ?? 0;
              setSleepLeftSec(nextMin * 60);
              onToast?.(nextMin > 0 ? `مؤقت النوم: ${nextMin} دقيقة` : 'تم إيقاف مؤقت النوم');
            }}
            className={`px-1.5 py-0.5 rounded-lg border font-bold flex items-center gap-0.5 cursor-pointer ${
              sleepLeftSec > 0
                ? 'bg-amber-500/25 border-amber-400/50 text-amber-100'
                : 'bg-white/10 border-white/15 text-slate-300'
            }`}
            title="مؤقت النوم"
          >
            <Moon className="w-2.5 h-2.5" />
            <span>{sleepLeftSec > 0 ? `${Math.ceil(sleepLeftSec / 60)}د` : 'نوم'}</span>
          </button>

          {track.skipSilence && (
            <span className="px-1.5 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-200 font-bold flex items-center gap-0.5">
              <Volume2 className="w-2.5 h-2.5" />
              <span>تخطي صمت</span>
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          audioRef.current?.pause();
          publishGlobalAudioTrack(null);
        }}
        className="w-7 h-7 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
        aria-label="إغلاق المشغل المصغّر"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
