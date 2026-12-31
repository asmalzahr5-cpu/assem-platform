import React, { useEffect, useRef, useState } from 'react';
import { FileText, Headphones, Mic, Pause, Play } from 'lucide-react';
import { publishGlobalAudioTrack } from '../../utils/superSuiteStore';

interface ChatAudioMessageProps {
  src: string;
  durationSec?: number;
  isMine: boolean;
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  defaultSpeed?: 1 | 1.5 | 2;
  transcript?: string;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const BARS = [35, 65, 50, 88, 42, 95, 60, 78, 45, 90, 52, 72, 38, 82, 55, 68, 40, 60];

export const ChatAudioMessage: React.FC<ChatAudioMessageProps> = ({
  src,
  durationSec = 0,
  isMine,
  variant = 'cosmic',
  defaultSpeed = 1,
  transcript,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec);
  const [speed, setSpeed] = useState<number>(defaultSpeed);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    setSpeed(defaultSpeed);
  }, [defaultSpeed]);

  useEffect(() => {
    setTotalDuration((prev) => (durationSec > 0 ? durationSec : prev));
  }, [durationSec]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      try {
        audio.playbackRate = speed;
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const cycleSpeed = () => {
    const opts = [0.75, 1, 1.25, 1.5, 2, 2.5];
    setSpeed((prev) => opts[(opts.indexOf(prev) + 1) % opts.length]);
  };

  const progress =
    totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const playBtnCls = isWA
    ? 'bg-[#00a884] text-[#111b21]'
    : isFB
    ? isMine
      ? 'bg-white text-[#1877f2]'
      : 'bg-[#1877f2] text-white'
    : 'bg-gradient-to-br from-cyan-400 to-amber-300 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.45)]';

  return (
    <div className="min-w-[220px] sm:min-w-[260px] py-1 space-y-1.5">
      <div className="flex items-center gap-2.5">
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setTotalDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setPlaying(false);
            setCurrentTime(0);
          }}
          onPause={() => setPlaying(false)}
        />

        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل المقطع الصوتي'}
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105 ${playBtnCls}`}
        >
          {playing ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current translate-x-[1px]" />
          )}
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          {/* Interactive Waveform Seek Bar */}
          <div
            role="slider"
            aria-label="شريط تقدم الصوت"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, Math.round(totalDuration))}
            aria-valuenow={Math.round(currentTime)}
            tabIndex={0}
            onClick={(e) => {
              const audio = audioRef.current;
              if (!audio || !totalDuration) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const isRtl =
                typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
              const clickRatio = Math.min(
                1,
                Math.max(
                  0,
                  isRtl ? (rect.right - e.clientX) / rect.width : (e.clientX - rect.left) / rect.width
                )
              );
              audio.currentTime = clickRatio * totalDuration;
              setCurrentTime(audio.currentTime);
            }}
            className="flex items-center gap-[3px] h-6 cursor-pointer select-none"
          >
            {BARS.map((h, i) => {
              const barPct = ((i + 1) / BARS.length) * 100;
              const filled = barPct <= progress;
              return (
                <span
                  key={i}
                  style={{ height: `${h}%` }}
                  className={`flex-1 rounded-full transition-colors ${
                    filled
                      ? isWA
                        ? 'bg-[#25d366]'
                        : isFB
                        ? 'bg-white'
                        : 'bg-amber-300'
                      : 'bg-white/30'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-200/85 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Mic className="w-3 h-3 opacity-80" />
              <span>
                {playing || currentTime > 0
                  ? formatClock(currentTime)
                  : formatClock(totalDuration)}
              </span>
            </span>

            <div className="flex items-center gap-1">
              {transcript?.trim() && (
                <button
                  type="button"
                  onClick={() => setShowTranscript((v) => !v)}
                  title="عرض النص المفرغ"
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-cyan-500/25 hover:bg-cyan-500/40 text-cyan-100 text-[9.5px] font-bold cursor-pointer"
                >
                  <FileText className="w-2.5 h-2.5" />
                  <span>{showTranscript ? 'إخفاء النص' : 'نص'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  audioRef.current?.pause();
                  setPlaying(false);
                  publishGlobalAudioTrack({
                    id: `aud_${Date.now()}`,
                    src,
                    title: transcript?.trim() ? transcript.trim().slice(0, 36) : 'رسالة صوتية',
                    durationSec: totalDuration,
                  });
                }}
                title="تشغيل في المشغّل المصغّر للاستمرار أثناء التصفح"
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-purple-500/25 hover:bg-purple-500/40 text-purple-100 text-[9.5px] font-bold cursor-pointer"
              >
                <Headphones className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                onClick={cycleSpeed}
                title="تغيير سرعة التشغيل"
                className="px-1.5 py-0.5 rounded bg-black/25 hover:bg-black/40 text-[9.5px] font-bold cursor-pointer"
              >
                {speed}x
              </button>
            </div>
          </div>
        </div>
      </div>

      {transcript?.trim() && showTranscript && (
        <div className="rounded-xl bg-black/30 border border-white/15 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-100">
          {transcript}
        </div>
      )}
    </div>
  );
};
