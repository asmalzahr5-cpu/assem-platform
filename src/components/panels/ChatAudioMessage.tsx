import React, { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play } from 'lucide-react';

interface ChatAudioMessageProps {
  src: string;
  durationSec?: number;
  isMine: boolean;
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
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
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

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
    setSpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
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
    <div className="flex items-center gap-2.5 min-w-[220px] sm:min-w-[260px] py-1">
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
            // RTL visual direction: right edge is 0%, left edge is 100%
            const clickRatio = Math.min(
              1,
              Math.max(0, (rect.right - e.clientX) / rect.width)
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

        <div className="flex items-center justify-between text-[10px] text-slate-200/85 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Mic className="w-3 h-3 opacity-80" />
            <span>
              {playing || currentTime > 0
                ? formatClock(currentTime)
                : formatClock(totalDuration)}
            </span>
          </span>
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
  );
};
