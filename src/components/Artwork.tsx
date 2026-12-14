import React from 'react';
import type { CoverTheme } from '../types';

export const AssemLogo3D: React.FC = () => {
  return (
    <div className="relative flex flex-col items-center justify-center select-none pointer-events-none">
      {/* Radiant Cosmic Backdrop Aura */}
      <div
        className="absolute -top-6 w-[360px] h-32 rounded-full blur-2xl opacity-85"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.75) 0%, rgba(192,132,252,0.58) 48%, rgba(251,191,36,0.22) 72%, transparent 82%)',
        }}
      />

      {/* 3D Extruded Chrome & Neon Arabic Wordmark "عاصم" */}
      <div className="relative flex items-center justify-center">
        <svg
          viewBox="0 0 400 132"
          className="w-[318px] h-auto drop-shadow-[0_14px_34px_rgba(56,189,248,0.72)]"
          aria-label="عاصم"
        >
          <defs>
            <linearGradient id="assemMetal" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="18%" stopColor="#e0f2fe" />
              <stop offset="44%" stopColor="#67e8f9" />
              <stop offset="68%" stopColor="#818cf8" />
              <stop offset="88%" stopColor="#4338ca" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>
            <linearGradient id="assemStroke" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#cffafe" />
              <stop offset="42%" stopColor="#f0abfc" />
              <stop offset="75%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <filter id="assemGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Deep Multi-Layer 3D Extrusion */}
          {[12, 9.5, 7, 4.5, 2.5].map((offset, idx) => (
            <text
              key={offset}
              x="200"
              y="92"
              textAnchor="middle"
              fontFamily="Cairo, sans-serif"
              fontWeight="900"
              fontSize="92"
              fill={idx < 2 ? '#06091e' : idx < 4 ? '#31105f' : '#0369a1'}
              stroke={idx < 2 ? '#020617' : '#38bdf8'}
              strokeWidth={idx < 2 ? '4' : '1.8'}
              transform={`translate(0, ${offset})`}
            >
              عاصم
            </text>
          ))}

          {/* Primary Illuminated Chrome Text */}
          <text
            x="200"
            y="92"
            textAnchor="middle"
            fontFamily="Cairo, sans-serif"
            fontWeight="900"
            fontSize="92"
            fill="url(#assemMetal)"
            stroke="url(#assemStroke)"
            strokeWidth="3"
            filter="url(#assemGlow)"
          >
            عاصم
          </text>

          {/* Luminous Star Glints */}
          <path d="M104 30 L107 39 L116 42 L107 45 L104 54 L101 45 L92 42 L101 39 Z" fill="#fef08a" />
          <path d="M294 26 L297 34 L305 37 L297 40 L294 48 L291 40 L283 37 L291 34 Z" fill="#a5f3fc" />
          <path d="M200 13 L202 19 L208 21 L202 23 L200 29 L198 23 L192 21 L198 19 Z" fill="#ffffff" />
          <circle cx="145" cy="24" r="2.2" fill="#f0abfc" />
          <circle cx="255" cy="24" r="2.2" fill="#fde047" />
        </svg>
      </div>

      {/* Golden Chamfered Banner "لعالم مزدهر واسع" */}
      <div className="-mt-4 relative z-10">
        <div
          className="chamfer-banner px-10 py-1.5 flex items-center gap-3 border-2 border-amber-300/95 shadow-[0_5px_0_rgba(120,53,15,0.9),0_0_32px_rgba(251,191,36,0.65)]"
          style={{
            background:
              'linear-gradient(90deg, rgba(12,19,60,0.96) 0%, rgba(58,24,108,0.97) 50%, rgba(12,19,60,0.96) 100%)',
          }}
        >
          <span className="text-amber-300 text-xs drop-shadow-[0_0_6px_#fde047]">★</span>
          <span className="text-amber-200/90 text-[10px]">✦</span>
          <span className="font-display font-black text-base tracking-wide bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(251,191,36,0.8)] whitespace-nowrap">
            لعالم مزدهر واسع
          </span>
          <span className="text-amber-200/90 text-[10px]">✦</span>
          <span className="text-amber-300 text-xs drop-shadow-[0_0_6px_#fde047]">★</span>
        </div>
      </div>
    </div>
  );
};

interface AssemEmblemA3DProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'rounded' | 'circle';
  flashPulse?: boolean;
  className?: string;
}

export const AssemEmblemA3D: React.FC<AssemEmblemA3DProps> = ({
  size = 'sm',
  shape = 'rounded',
  flashPulse = false,
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  const radiusCls =
    shape === 'circle'
      ? 'rounded-full'
      : size === 'xl'
      ? 'rounded-3xl'
      : size === 'lg'
      ? 'rounded-2xl'
      : size === 'xs'
      ? 'rounded-lg'
      : 'rounded-xl';

  const boxCls =
    size === 'xl'
      ? `w-20 h-20 sm:w-24 sm:h-24 ${radiusCls}`
      : size === 'lg'
      ? `w-14 h-14 ${radiusCls}`
      : size === 'md'
      ? `w-11 h-11 ${radiusCls}`
      : size === 'xs'
      ? `w-6 h-6 ${radiusCls}`
      : `w-10 h-10 sm:w-11 sm:h-11 ${radiusCls}`;

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        flashPulse ? 'assem-flash-aura' : ''
      } ${boxCls} ${className}`}
      style={{
        background:
          'radial-gradient(circle at 30% 20%, rgba(34,211,238,0.42), rgba(126,34,206,0.92) 55%, rgba(8,14,42,0.98) 100%)',
        boxShadow: flashPulse
          ? undefined
          : '0 3px 0 rgba(14,116,144,0.95), 0 6px 0 rgba(15,23,42,0.92), 0 0 22px rgba(34,211,238,0.68), 0 0 12px rgba(217,70,239,0.52), inset 0 1.5px 2px rgba(224,242,254,0.65)',
        border: '2px solid rgba(103, 232, 249, 0.92)',
      }}
      aria-label="شعار عاصم 𝓐"
    >
      {/* 3D Extruded Calligraphic "𝓐" SVG matching exact mathematical script letter */}
      <svg
        viewBox="0 0 100 100"
        className="w-[86%] h-[86%] overflow-visible drop-shadow-[0_0_12px_rgba(34,211,238,0.92)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`aFace-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="28%" stopColor="#67e8f9" />
            <stop offset="65%" stopColor="#e879f9" />
            <stop offset="100%" stopColor="#fde047" />
          </linearGradient>
          <linearGradient id={`aEdge-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a5f3fc" />
            <stop offset="50%" stopColor="#f0abfc" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
        </defs>

        {/* Deep 3D Extrusion Layers */}
        {[6.5, 4.8, 3.2, 1.6].map((off, idx) => (
          <g key={off} transform={`translate(${off * 0.45}, ${off})`}>
            <path
              d="M17 77 C11 76 11 66 20 65 C25 65 26 70 22 73 C28 73 35 62 43 44 C51 26 59 14 66 13 C70 13 72 17 71 27 L67 66 C66.5 72 68 74 73 74 C78 74 83 71 86 67"
              fill="none"
              stroke={idx < 2 ? '#04091e' : '#3b0764'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M34 56 C46 53 60 52 72 52"
              fill="none"
              stroke={idx < 2 ? '#04091e' : '#0369a1'}
              strokeWidth="8.5"
              strokeLinecap="round"
            />
          </g>
        ))}

        {/* Radiant Neon Outer Aura */}
        <path
          d="M17 77 C11 76 11 66 20 65 C25 65 26 70 22 73 C28 73 35 62 43 44 C51 26 59 14 66 13 C70 13 72 17 71 27 L67 66 C66.5 72 68 74 73 74 C78 74 83 71 86 67"
          fill="none"
          stroke={`url(#aEdge-${uid})`}
          strokeWidth="11.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.55"
        />
        <path
          d="M34 56 C46 53 60 52 72 52"
          fill="none"
          stroke={`url(#aEdge-${uid})`}
          strokeWidth="9.5"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Primary Illuminated Chrome-Neon "𝓐" Strokes */}
        <path
          d="M17 77 C11 76 11 66 20 65 C25 65 26 70 22 73 C28 73 35 62 43 44 C51 26 59 14 66 13 C70 13 72 17 71 27 L67 66 C66.5 72 68 74 73 74 C78 74 83 71 86 67"
          fill="none"
          stroke={`url(#aFace-${uid})`}
          strokeWidth="7.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M34 56 C46 53 60 52 72 52"
          fill="none"
          stroke={`url(#aFace-${uid})`}
          strokeWidth="6.2"
          strokeLinecap="round"
        />

        {/* Specular Highlight Glint */}
        <circle cx="65" cy="15" r="2.6" fill="#ffffff" />
        <circle cx="20" cy="67" r="2" fill="#fef08a" />
      </svg>
    </span>
  );
};

interface UserAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  withCrown?: boolean;
  photoUrl?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  size = 'md',
  withCrown = false,
  photoUrl,
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const dim =
    size === 'lg' ? 'w-16 h-16' : size === 'md' ? 'w-12 h-12' : 'w-11 h-11';

  return (
    <div className={`relative shrink-0 ${dim}`}>
      {withCrown && (
        <svg
          viewBox="0 0 40 28"
          className="w-6 h-5 absolute -top-3.5 -left-1 -rotate-12 z-20 drop-shadow-[0_0_10px_rgba(251,191,36,0.95)]"
          aria-hidden="true"
        >
          <path
            d="M4 22 L2 8 L11 14 L20 3 L29 14 L38 8 L36 22 Z"
            fill="url(#crownGrad)"
            stroke="#fef08a"
            strokeWidth="1.6"
          />
          <defs>
            <linearGradient id="crownGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
        </svg>
      )}
      <div className="w-full h-full rounded-full p-[2.5px] bg-gradient-to-tr from-cyan-400 via-purple-400 to-amber-300 shadow-[0_0_18px_rgba(56,189,248,0.7)]">
        <div className="w-full h-full rounded-full overflow-hidden bg-slate-950 flex items-center justify-center">
          {photoUrl && !imgFailed ? (
            <img
              src={photoUrl}
              alt="الصورة الشخصية"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <svg viewBox="0 0 80 80" className="w-full h-full" aria-label="صورة المستخدم">
              <defs>
                <linearGradient id="avBg" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1e1b4b" />
                  <stop offset="100%" stopColor="#0f172a" />
                </linearGradient>
              </defs>
              <rect width="80" height="80" fill="url(#avBg)" />
              <circle cx="40" cy="40" r="34" fill="#38bdf8" opacity="0.14" />
              <path d="M14 80 C16 61 27 56 40 56 C53 56 64 61 66 80 Z" fill="#1e293b" />
              <path d="M28 57 L40 74 L52 57" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.3" />
              <rect x="34" y="45" width="12" height="14" rx="5" fill="#e2b49a" />
              <ellipse cx="40" cy="34" rx="14" ry="17" fill="#ecc4ad" />
              <path
                d="M25 32 C24 18 33 12 43 13 C53 14 57 22 55 33 C52 24 46 22 39 23 C33 24 28 27 25 32 Z"
                fill="#0f172a"
              />
              <path d="M32 32 Q35 30 37 32" stroke="#0f172a" strokeWidth="1.8" fill="none" />
              <path d="M43 32 Q45 30 48 32" stroke="#0f172a" strokeWidth="1.8" fill="none" />
              <circle cx="35" cy="34.5" r="1.4" fill="#0f172a" />
              <circle cx="45" cy="34.5" r="1.4" fill="#0f172a" />
              <path d="M36 42 Q40 45 44 42" stroke="#9f5b46" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};

interface BookCoverArtProps {
  theme: CoverTheme;
  title: string;
  className?: string;
}

export const BookCoverArt: React.FC<BookCoverArtProps> = ({
  theme,
  title,
  className = '',
}) => {
  return (
    <div
      className={`relative overflow-hidden rounded-lg border-2 select-none ${
        theme === 'phoenix'
          ? 'border-amber-400/85 shadow-[0_0_28px_rgba(249,115,22,0.55)]'
          : theme === 'cosmos'
          ? 'border-purple-400/85 shadow-[0_0_26px_rgba(168,85,247,0.55)]'
          : theme === 'hope'
          ? 'border-sky-300/85 shadow-[0_0_26px_rgba(56,189,248,0.5)]'
          : 'border-cyan-400/85 shadow-[0_0_26px_rgba(34,211,238,0.5)]'
      } ${className}`}
    >
      {/* 3D Spine Highlight */}
      <div className="absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-white/30 via-black/40 to-transparent z-20 pointer-events-none" />

      {theme === 'phoenix' && (
        <svg viewBox="0 0 180 250" className="w-full h-full object-cover block">
          <defs>
            <linearGradient id="phxSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="42%" stopColor="#9a3412" />
              <stop offset="100%" stopColor="#090617" />
            </linearGradient>
            <radialGradient id="phxFire" cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="40%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#7c2d12" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="180" height="250" fill="url(#phxSky)" />
          <circle cx="90" cy="92" r="84" fill="url(#phxFire)" />
          <path
            d="M90 105 C62 62 24 34 10 20 C26 50 38 78 52 98 C33 88 18 82 10 80 C28 98 55 114 82 120 Z"
            fill="#fb923c"
            opacity="0.95"
          />
          <path
            d="M90 105 C118 62 156 34 170 20 C154 50 142 78 128 98 C147 88 162 82 170 80 C152 98 125 114 98 120 Z"
            fill="#fb923c"
            opacity="0.95"
          />
          <path d="M90 36 C97 60 95 94 90 122 C85 94 83 60 90 36 Z" fill="#fef08a" />
          <path d="M77 188 L83 146 L90 132 L97 146 L103 188 Z" fill="#090617" />
          <circle cx="90" cy="126" r="7.5" fill="#090617" />
          {[
            [35, 160], [140, 145], [50, 50], [130, 55], [70, 175], [115, 170], [90, 26], [26, 118], [154, 114]
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="2.4" fill="#fde047" opacity="0.9" />
          ))}
          <rect x="0" y="180" width="180" height="70" fill="rgba(9,6,23,0.78)" />
        </svg>
      )}

      {theme === 'cosmos' && (
        <svg viewBox="0 0 180 250" className="w-full h-full object-cover block">
          <defs>
            <linearGradient id="cosBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="50%" stopColor="#4c1d95" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
            <radialGradient id="cosCore" cx="50%" cy="42%" r="48%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="25%" stopColor="#e879f9" />
              <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="180" height="250" fill="url(#cosBg)" />
          <ellipse cx="90" cy="96" rx="72" ry="46" transform="rotate(-24 90 96)" fill="url(#cosCore)" />
          <ellipse
            cx="90"
            cy="96"
            rx="64"
            ry="24"
            transform="rotate(-24 90 96)"
            fill="none"
            stroke="#c084fc"
            strokeWidth="2.8"
            opacity="0.85"
          />
          <ellipse
            cx="90"
            cy="96"
            rx="46"
            ry="15"
            transform="rotate(14 90 96)"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2"
            opacity="0.85"
          />
          {[
            [28, 36], [150, 44], [40, 148], [142, 140], [90, 22], [122, 165]
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="2.2" fill="#e0f2fe" />
          ))}
          <rect x="0" y="180" width="180" height="70" fill="rgba(7,10,30,0.8)" />
        </svg>
      )}

      {theme === 'hope' && (
        <svg viewBox="0 0 180 250" className="w-full h-full object-cover block">
          <defs>
            <linearGradient id="hopeSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="55%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
          </defs>
          <rect width="180" height="250" fill="url(#hopeSky)" />
          <circle cx="90" cy="64" r="36" fill="#fef9c3" opacity="0.9" />
          <path d="M0 165 Q90 138 180 165 L180 250 L0 250 Z" fill="#15803d" />
          <path d="M0 175 Q90 152 180 175 L180 250 L0 250 Z" fill="#166534" />
          <path d="M84 162 L87 104 L93 104 L96 162 Z" fill="#451a03" />
          <circle cx="90" cy="84" r="36" fill="#22c55e" />
          <circle cx="68" cy="96" r="22" fill="#4ade80" opacity="0.88" />
          <circle cx="112" cy="96" r="22" fill="#16a34a" opacity="0.92" />
          <circle cx="90" cy="70" r="18" fill="#fde047" opacity="0.45" />
          <rect x="0" y="180" width="180" height="70" fill="rgba(12,24,48,0.78)" />
        </svg>
      )}

      {theme === 'portal' && (
        <svg viewBox="0 0 180 250" className="w-full h-full object-cover block">
          <defs>
            <linearGradient id="porBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#082f49" />
              <stop offset="60%" stopColor="#1e1b4b" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
          </defs>
          <rect width="180" height="250" fill="url(#porBg)" />
          <circle cx="90" cy="96" r="54" fill="none" stroke="#22d3ee" strokeWidth="4" />
          <circle cx="90" cy="96" r="38" fill="none" stroke="#818cf8" strokeWidth="2.5" strokeDasharray="6 4" />
          <circle cx="90" cy="96" r="22" fill="#38bdf8" opacity="0.5" />
          <rect x="0" y="180" width="180" height="70" fill="rgba(5,12,34,0.82)" />
        </svg>
      )}

      <div className="absolute inset-x-0 bottom-0 px-2 pb-2.5 pt-3 text-center z-10 bg-gradient-to-t from-black/95 via-black/65 to-transparent">
        <p className="font-display font-extrabold text-[13px] leading-tight text-amber-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
          {title}
        </p>
      </div>
    </div>
  );
};

export const OpenGlowingBook: React.FC = () => (
  <svg
    viewBox="0 0 360 90"
    className="w-full max-w-[340px] h-auto drop-shadow-[0_0_28px_rgba(251,191,36,0.6)] pointer-events-none select-none"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="bookHalo" cx="50%" cy="35%" r="55%">
        <stop offset="0%" stopColor="#fde047" stopOpacity="0.72" />
        <stop offset="55%" stopColor="#a855f7" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="pageLeft" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#e0f2fe" />
        <stop offset="85%" stopColor="#fef3c7" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
      <linearGradient id="pageRight" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#d97706" />
        <stop offset="15%" stopColor="#fef3c7" />
        <stop offset="100%" stopColor="#e0f2fe" />
      </linearGradient>
    </defs>
    <ellipse cx="180" cy="45" rx="165" ry="42" fill="url(#bookHalo)" />
    <path d="M22 68 L180 82 L338 68 L314 38 L180 52 L46 38 Z" fill="#1e1b4b" stroke="#fbbf24" strokeWidth="2.2" />
    <path d="M35 60 Q105 38 180 56 L180 74 Q105 56 35 68 Z" fill="url(#pageLeft)" />
    <path d="M325 60 Q255 38 180 56 L180 74 Q255 56 325 68 Z" fill="url(#pageRight)" />
    <rect x="178" y="18" width="4" height="58" fill="#fef08a" opacity="0.9" />
  </svg>
);
