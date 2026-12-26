export type CreativeVisualStyle =
  | 'cosmic-fantasy'
  | 'cinematic-realism'
  | 'cyberpunk-2050'
  | 'luminous-anime'
  | 'oil-painting'
  | 'luxury-3d';

export type CreativeAspectRatio = '1:1' | '16:9' | '9:16' | '4:3';

export type VideoMotionPreset =
  | 'cinematic-zoom'
  | 'cosmic-drift'
  | 'panorama-sweep'
  | 'magic-pulse'
  | 'dramatic-waves';

export interface StylePalette {
  id: CreativeVisualStyle;
  label: string;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  accentA: string;
  accentB: string;
  accentC: string;
  glow: string;
}

export const CREATIVE_STYLES: StylePalette[] = [
  {
    id: 'cosmic-fantasy',
    label: 'فانتازيا كونية',
    bgTop: '#050824',
    bgMid: '#18104a',
    bgBottom: '#071b3d',
    accentA: '#38bdf8',
    accentB: '#c084fc',
    accentC: '#fbbf24',
    glow: 'rgba(56, 189, 248, 0.55)',
  },
  {
    id: 'cinematic-realism',
    label: 'سينمائي واقعي',
    bgTop: '#0c1322',
    bgMid: '#1d2d44',
    bgBottom: '#2d1e2f',
    accentA: '#f59e0b',
    accentB: '#38bdf8',
    accentC: '#fde68a',
    glow: 'rgba(245, 158, 11, 0.45)',
  },
  {
    id: 'cyberpunk-2050',
    label: 'سايبر بانك 2050',
    bgTop: '#08051a',
    bgMid: '#240b4c',
    bgBottom: '#091f36',
    accentA: '#00f5d4',
    accentB: '#f72585',
    accentC: '#7209b7',
    glow: 'rgba(247, 37, 133, 0.55)',
  },
  {
    id: 'luminous-anime',
    label: 'أنمي مضيء',
    bgTop: '#161b40',
    bgMid: '#3a2d6d',
    bgBottom: '#1c4966',
    accentA: '#ff7eb6',
    accentB: '#7afcff',
    accentC: '#feff9c',
    glow: 'rgba(122, 252, 255, 0.5)',
  },
  {
    id: 'oil-painting',
    label: 'لوحة زيتية كلاسيكية',
    bgTop: '#1c1814',
    bgMid: '#3c2a1e',
    bgBottom: '#1b2838',
    accentA: '#e09f3e',
    accentB: '#9e2a2b',
    accentC: '#fff3b0',
    glow: 'rgba(224, 159, 62, 0.45)',
  },
  {
    id: 'luxury-3d',
    label: 'ثلاثي الأبعاد فخم',
    bgTop: '#070b14',
    bgMid: '#112238',
    bgBottom: '#1c112d',
    accentA: '#22d3ee',
    accentB: '#fbbf24',
    accentC: '#f472b6',
    glow: 'rgba(251, 191, 36, 0.5)',
  },
];

export const VIDEO_MOTION_PRESETS: { id: VideoMotionPreset; label: string }[] = [
  { id: 'cinematic-zoom', label: 'تقريب سينمائي' },
  { id: 'cosmic-drift', label: 'تحليق كوني عائم' },
  { id: 'panorama-sweep', label: 'بانوراما أفقية' },
  { id: 'magic-pulse', label: 'نبض سحري متوهج' },
  { id: 'dramatic-waves', label: 'تموج درامي متحرك' },
];

export function getDimensionsForRatio(
  ratio: CreativeAspectRatio,
  baseSize = 768
): { width: number; height: number } {
  switch (ratio) {
    case '16:9':
      return { width: Math.round(baseSize * 1.15), height: Math.round((baseSize * 1.15 * 9) / 16) };
    case '9:16':
      return { width: Math.round((baseSize * 1.15 * 9) / 16), height: Math.round(baseSize * 1.15) };
    case '4:3':
      return { width: baseSize, height: Math.round((baseSize * 3) / 4) };
    default:
      return { width: baseSize, height: baseSize };
  }
}

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) || 1337;
}

function makeRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface PromptMotifs {
  hasSpace: boolean;
  hasWater: boolean;
  hasMountain: boolean;
  hasCity: boolean;
  hasFire: boolean;
  hasForest: boolean;
  hasBook: boolean;
}

function detectMotifs(prompt: string): PromptMotifs {
  const p = prompt.toLowerCase();
  return {
    hasSpace: /فضاء|نجم|نجوم|قمر|كوكب|مجرة|كون|شمس|سماء|galaxy|star|moon|space|planet/.test(p),
    hasWater: /بحر|محيط|نهر|ماء|مطر|شلال|أمواج|بحيرة|sea|ocean|water|rain|river/.test(p),
    hasMountain: /جبل|جبال|صحراء|كثبان|وادي|صخر|قمة|mountain|desert|dune/.test(p),
    hasCity: /مدينة|برج|مباني|نيون|مستقبل|سيارة|طريق|أبراج|city|cyber|neon|tower/.test(p),
    hasFire: /نار|لهب|عنقاء|بركان|شمس|غروب|ذهبي|fire|flame|phoenix|sunset|gold/.test(p),
    hasForest: /غابة|شجر|ورد|زهر|حديقة|طبيعة|ربيع|forest|tree|flower|nature/.test(p),
    hasBook: /كتاب|رواية|قصة|مكتبة|قلم|خيال|حلم|book|novel|story|library/.test(p),
  };
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

export function renderCreativeSceneFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: {
    prompt: string;
    style: CreativeVisualStyle;
    motion?: VideoMotionPreset;
    progress: number; // 0..1 animation progress
    showCaptionOverlay?: boolean;
  }
): void {
  const palette =
    CREATIVE_STYLES.find((s) => s.id === options.style) ?? CREATIVE_STYLES[0];
  const motifs = detectMotifs(options.prompt);
  const seed = hashSeed(`${options.prompt}::${options.style}`);
  const rng = makeRng(seed);
  const t = options.progress;
  const twoPi = Math.PI * 2;
  const motion = options.motion ?? 'cinematic-zoom';

  // Camera transform based on motion preset
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  let zoom = 1;
  let panX = 0;
  let panY = 0;
  if (motion === 'cinematic-zoom') {
    zoom = 1 + 0.08 * t;
    panX = Math.sin(t * Math.PI) * width * 0.015;
  } else if (motion === 'panorama-sweep') {
    zoom = 1.07;
    panX = (0.5 - t) * width * 0.06;
  } else if (motion === 'cosmic-drift') {
    zoom = 1.04 + Math.sin(t * twoPi) * 0.025;
    panX = Math.sin(t * twoPi) * width * 0.025;
    panY = Math.cos(t * twoPi) * height * 0.02;
  } else if (motion === 'magic-pulse') {
    zoom = 1.02 + Math.sin(t * twoPi * 2) * 0.03;
  } else if (motion === 'dramatic-waves') {
    zoom = 1.05;
    panY = Math.sin(t * twoPi) * height * 0.02;
  }

  ctx.translate(width / 2 + panX, height / 2 + panY);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height / 2);

  // 1. Sky / Cosmic Atmospheric Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, width * 0.2, height);
  skyGrad.addColorStop(0, palette.bgTop);
  skyGrad.addColorStop(0.52, palette.bgMid);
  skyGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-width * 0.1, -height * 0.1, width * 1.2, height * 1.2);

  // 2. Nebula / Aura Blooms
  for (let i = 0; i < 4; i++) {
    const cx = rng() * width + Math.sin(t * twoPi + i) * width * 0.03;
    const cy = rng() * height * 0.72 + Math.cos(t * twoPi + i) * height * 0.02;
    const r = Math.min(width, height) * (0.3 + rng() * 0.28);
    const orbGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const col = i % 3 === 0 ? palette.accentA : i % 3 === 1 ? palette.accentB : palette.accentC;
    orbGrad.addColorStop(0, `${col}55`);
    orbGrad.addColorStop(0.55, `${col}18`);
    orbGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = orbGrad;
    ctx.fillRect(-width * 0.1, -height * 0.1, width * 1.2, height * 1.2);
  }

  // 3. Stars & Floating Light Particles
  const starCount = motifs.hasSpace ? 130 : 75;
  for (let i = 0; i < starCount; i++) {
    const sx = rng() * width;
    const sy = rng() * height * 0.85;
    const baseR = 0.8 + rng() * 2.1;
    const phase = rng() * twoPi;
    const twinkle = 0.45 + 0.55 * Math.sin(t * twoPi * 2 + phase);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = i % 5 === 0 ? palette.accentC : i % 3 === 0 ? palette.accentA : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, baseR, 0, twoPi);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 4. Celestial Moon / Sun / Planet Focal Sphere
  const sphereX = width * (0.28 + rng() * 0.44);
  const sphereY = height * (0.24 + rng() * 0.16);
  const sphereR = Math.min(width, height) * (motifs.hasSpace ? 0.17 : 0.13);
  const haloR = sphereR * (1.8 + 0.15 * Math.sin(t * twoPi * 2));
  const haloGrad = ctx.createRadialGradient(sphereX, sphereY, sphereR * 0.4, sphereX, sphereY, haloR);
  haloGrad.addColorStop(0, `${palette.accentC}75`);
  haloGrad.addColorStop(0.5, `${palette.accentA}30`);
  haloGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(sphereX, sphereY, haloR, 0, twoPi);
  ctx.fill();

  const planetGrad = ctx.createRadialGradient(
    sphereX - sphereR * 0.35,
    sphereY - sphereR * 0.35,
    sphereR * 0.1,
    sphereX,
    sphereY,
    sphereR
  );
  planetGrad.addColorStop(0, '#ffffff');
  planetGrad.addColorStop(0.35, palette.accentC);
  planetGrad.addColorStop(0.85, palette.accentB);
  planetGrad.addColorStop(1, palette.bgTop);
  ctx.fillStyle = planetGrad;
  ctx.beginPath();
  ctx.arc(sphereX, sphereY, sphereR, 0, twoPi);
  ctx.fill();

  // Optional orbital ring for space / fantasy / 3D
  if (motifs.hasSpace || options.style === 'cosmic-fantasy' || options.style === 'luxury-3d') {
    ctx.save();
    ctx.translate(sphereX, sphereY);
    ctx.rotate(-0.28 + Math.sin(t * twoPi) * 0.04);
    ctx.strokeStyle = `${palette.accentA}aa`;
    ctx.lineWidth = Math.max(2, sphereR * 0.06);
    ctx.beginPath();
    ctx.ellipse(0, 0, sphereR * 1.65, sphereR * 0.36, 0, 0, twoPi);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Midground Silhouette Layers (Mountains / City Skyline / Forest / Abstract Waves)
  const horizonY = height * 0.68;

  if (motifs.hasCity || options.style === 'cyberpunk-2050') {
    // Futuristic Skyline
    const bCount = 16;
    const bw = (width * 1.1) / bCount;
    for (let i = 0; i < bCount; i++) {
      const bh = height * (0.14 + rng() * 0.28);
      const bx = -width * 0.05 + i * bw;
      const by = horizonY - bh + height * 0.08;
      ctx.fillStyle = i % 2 === 0 ? '#090d1e' : '#111633';
      ctx.fillRect(bx, by, bw - 3, bh + height * 0.25);

      // Neon window strips
      ctx.fillStyle = i % 3 === 0 ? palette.accentA : palette.accentB;
      const pulse = 0.4 + 0.5 * Math.sin(t * twoPi * 2 + i);
      ctx.globalAlpha = pulse;
      for (let wy = by + 12; wy < horizonY; wy += 16) {
        if (rng() > 0.35) {
          ctx.fillRect(bx + 6, wy, bw - 15, 4);
        }
      }
      ctx.globalAlpha = 1;
    }
  } else {
    // Layered Ridges / Dunes / Fantasy Peaks
    for (let layer = 0; layer < 3; layer++) {
      const baseY = horizonY - (2 - layer) * height * 0.07;
      ctx.beginPath();
      ctx.moveTo(-width * 0.1, height * 1.1);
      ctx.lineTo(-width * 0.1, baseY);
      const steps = 9;
      for (let s = 0; s <= steps; s++) {
        const px = -width * 0.1 + (s / steps) * (width * 1.2);
        const amp = (motifs.hasMountain ? 0.14 : 0.09) * height;
        const py =
          baseY -
          Math.abs(Math.sin(s * 1.35 + layer * 2.1 + seed * 0.01)) * amp +
          Math.sin(t * twoPi + s + layer) * (motifs.hasWater ? 6 : 2);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(width * 1.1, height * 1.1);
      ctx.closePath();

      const ridgeGrad = ctx.createLinearGradient(0, baseY - height * 0.15, 0, height);
      ridgeGrad.addColorStop(
        0,
        layer === 0 ? `${palette.accentB}44` : layer === 1 ? `${palette.bgMid}` : '#060916'
      );
      ridgeGrad.addColorStop(1, '#040611');
      ctx.fillStyle = ridgeGrad;
      ctx.fill();
    }
  }

  // 6. Water Reflection or Glowing Ground Horizon
  if (motifs.hasWater || !motifs.hasCity) {
    const waterY = height * 0.72;
    const waterGrad = ctx.createLinearGradient(0, waterY, 0, height);
    waterGrad.addColorStop(0, `${palette.accentA}30`);
    waterGrad.addColorStop(0.45, `${palette.bgMid}cc`);
    waterGrad.addColorStop(1, '#030510');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(-width * 0.1, waterY, width * 1.2, height * 0.4);

    // Shimmering reflection ripples
    for (let r = 0; r < 14; r++) {
      const ry = waterY + 10 + r * ((height - waterY) / 15);
      const rw = width * (0.12 + (1 - r / 15) * 0.32) * (0.85 + 0.15 * Math.sin(t * twoPi + r));
      const rx = sphereX - rw / 2 + Math.sin(t * twoPi * 2 + r) * 14;
      ctx.fillStyle = r % 2 === 0 ? `${palette.accentC}55` : `${palette.accentA}44`;
      ctx.fillRect(rx, ry, rw, 2.5);
    }
  }

  // 7. Book / Fire / Forest Special Accents
  if (motifs.hasFire) {
    for (let e = 0; e < 24; e++) {
      const ex = (rng() * width + t * 55 * (e % 2 === 0 ? 1 : -1) + width) % width;
      const ey = ((height * 0.9 - rng() * height * 0.5 - t * height * 0.45) + height) % height;
      ctx.fillStyle = e % 2 === 0 ? '#fbbf24' : '#fb7185';
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.5 + rng() * 3, 0, twoPi);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (motifs.hasForest) {
    ctx.fillStyle = '#071411';
    for (let i = 0; i < 12; i++) {
      const tx = (i / 11) * width;
      const th = height * (0.08 + rng() * 0.12);
      ctx.beginPath();
      ctx.moveTo(tx - 18, height);
      ctx.lineTo(tx, height - th);
      ctx.lineTo(tx + 18, height);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (motifs.hasBook) {
    const bx = width / 2;
    const by = height * 0.76 + Math.sin(t * twoPi) * 6;
    ctx.save();
    ctx.strokeStyle = `${palette.accentC}dd`;
    ctx.lineWidth = 3;
    ctx.shadowColor = palette.accentC;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx - 48, by - 22, bx - 92, by - 6);
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + 48, by - 22, bx + 92, by - 6);
    ctx.stroke();
    ctx.restore();
  }

  // 8. Luminous Floating Dust Orbs in Foreground
  for (let p = 0; p < 22; p++) {
    const px = ((rng() * width) + Math.sin(t * twoPi + p) * 28 + width) % width;
    const py = ((rng() * height) - t * 65 * (0.4 + rng() * 0.6) + height) % height;
    const pr = 1.6 + rng() * 3.8;
    ctx.globalAlpha = 0.35 + 0.45 * Math.sin(t * twoPi * 2 + p);
    ctx.fillStyle = p % 2 === 0 ? palette.accentA : palette.accentC;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, twoPi);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // 9. Optional Subtle Cinematic Lower Caption Strip for Scene Clarity
  if (options.showCaptionOverlay && options.prompt.trim()) {
    const pad = Math.max(16, Math.round(width * 0.03));
    const grad = ctx.createLinearGradient(0, height * 0.78, 0, height);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.86)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height * 0.78, width, height * 0.22);

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    const fontSize = Math.max(14, Math.round(width * 0.025));
    ctx.font = `700 ${fontSize}px Cairo, Tajawal, sans-serif`;
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 8;
    const lines = wrapTextLines(ctx, options.prompt, width - pad * 2.5, 2);
    lines.forEach((line, idx) => {
      const y = height - pad - (lines.length - 1 - idx) * (fontSize * 1.45);
      ctx.fillText(line, width - pad, y);
    });
    ctx.restore();
  }
}

export async function generateCreativeImageFile(options: {
  prompt: string;
  style: CreativeVisualStyle;
  ratio: CreativeAspectRatio;
}): Promise<{ dataUrl: string; file: File; width: number; height: number }> {
  const { width, height } = getDimensionsForRatio(options.ratio, 800);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  renderCreativeSceneFrame(ctx, width, height, {
    prompt: options.prompt,
    style: options.style,
    motion: 'cinematic-zoom',
    progress: 0.42,
    showCaptionOverlay: false,
  });

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed generating image blob'))),
      'image/png'
    );
  });
  const file = new File([blob], `assem-art-${Date.now()}.png`, {
    type: 'image/png',
  });
  return { dataUrl, file, width, height };
}

export async function exportSceneCanvasToVideo(options: {
  prompt: string;
  style: CreativeVisualStyle;
  motion: VideoMotionPreset;
  durationSec: number;
  ratio?: CreativeAspectRatio;
  showCaptionOverlay?: boolean;
  onProgress?: (pct: number) => void;
}): Promise<{ file: File; previewUrl: string; sizeKB: number }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('متصفحك لا يدعم تصدير الفيديو المباشر (MediaRecorder)');
  }

  const ratio = options.ratio ?? '16:9';
  // Keep video compact (~640px width) so clips export fast & sync smoothly
  const { width, height } = getDimensionsForRatio(ratio, 560);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType =
    mimeCandidates.find((m) => {
      try {
        return MediaRecorder.isTypeSupported(m);
      } catch {
        return false;
      }
    }) || '';

  const stream = canvas.captureStream(24);
  const chunks: BlobPart[] = [];
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 420_000 })
    : new MediaRecorder(stream, { videoBitsPerSecond: 420_000 });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const totalMs = Math.max(2500, Math.min(10000, options.durationSec * 1000));
  const fps = 24;
  const frameIntervalMs = 1000 / fps;

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    };
    recorder.onerror = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      reject(new Error('تعذر تسجيل مشهد الفيديو'));
    };
  });

  renderCreativeSceneFrame(ctx, width, height, {
    prompt: options.prompt,
    style: options.style,
    motion: options.motion,
    progress: 0,
    showCaptionOverlay: options.showCaptionOverlay,
  });

  recorder.start(250);
  const start = performance.now();

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - start;
      const progress = Math.min(1, elapsed / totalMs);
      renderCreativeSceneFrame(ctx, width, height, {
        prompt: options.prompt,
        style: options.style,
        motion: options.motion,
        progress,
        showCaptionOverlay: options.showCaptionOverlay,
      });
      options.onProgress?.(Math.round(progress * 100));
      if (progress >= 1) {
        resolve();
      } else {
        window.setTimeout(tick, frameIntervalMs);
      }
    };
    window.setTimeout(tick, frameIntervalMs);
  });

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }

  const blob = await stopPromise;
  const ext = (blob.type || '').toLowerCase().includes('mp4') ? 'mp4' : 'webm';
  const file = new File([blob], `assem-scene-${Date.now()}.${ext}`, {
    type: blob.type || `video/${ext}`,
  });
  const previewUrl = URL.createObjectURL(file);
  return {
    file,
    previewUrl,
    sizeKB: Math.max(1, Math.round(file.size / 1024)),
  };
}

export async function exportImageToAnimatedVideo(options: {
  imageDataUrl: string;
  caption?: string;
  motion: VideoMotionPreset;
  durationSec: number;
  ratio?: CreativeAspectRatio;
  showCaptionOverlay?: boolean;
  onProgress?: (pct: number) => void;
}): Promise<{ file: File; previewUrl: string; sizeKB: number }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('متصفحك لا يدعم تصدير الفيديو المباشر (MediaRecorder)');
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('تعذر قراءة الصورة لتحريكها'));
    el.src = options.imageDataUrl;
  });

  const ratio = options.ratio ?? '16:9';
  const { width, height } = getDimensionsForRatio(ratio, 560);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const mimeType =
    mimeCandidates.find((m) => {
      try {
        return MediaRecorder.isTypeSupported(m);
      } catch {
        return false;
      }
    }) || '';

  const stream = canvas.captureStream(24);
  const chunks: BlobPart[] = [];
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 520_000 })
    : new MediaRecorder(stream, { videoBitsPerSecond: 520_000 });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    };
    recorder.onerror = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      reject(new Error('تعذر تسجيل فيديو الصورة المتحركة'));
    };
  });

  const drawAnimatedImageFrame = (t: number) => {
    const twoPi = Math.PI * 2;
    let zoom = 1.06;
    let panX = 0;
    let panY = 0;
    if (options.motion === 'cinematic-zoom') {
      zoom = 1.0 + 0.14 * t;
      panX = Math.sin(t * Math.PI) * width * 0.02;
    } else if (options.motion === 'panorama-sweep') {
      zoom = 1.14;
      panX = (0.5 - t) * width * 0.09;
    } else if (options.motion === 'cosmic-drift') {
      zoom = 1.1 + Math.sin(t * twoPi) * 0.04;
      panX = Math.sin(t * twoPi) * width * 0.03;
      panY = Math.cos(t * twoPi) * height * 0.025;
    } else if (options.motion === 'magic-pulse') {
      zoom = 1.06 + Math.sin(t * twoPi * 2) * 0.045;
    } else {
      zoom = 1.1;
      panY = Math.sin(t * twoPi) * height * 0.03;
    }

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#040817';
    ctx.fillRect(0, 0, width, height);

    const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const canvasAspect = width / height;
    let drawW = width;
    let drawH = height;
    if (imgAspect > canvasAspect) {
      drawH = height;
      drawW = height * imgAspect;
    } else {
      drawW = width;
      drawH = width / Math.max(0.1, imgAspect);
    }

    ctx.save();
    ctx.translate(width / 2 + panX, height / 2 + panY);
    ctx.scale(zoom, zoom);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Subtle atmospheric sparkles
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 97 + t * 80 * (i % 2 === 0 ? 1 : -1)) % width + width) % width;
      const sy = ((i * 61 - t * 90) % height + height) % height;
      ctx.globalAlpha = 0.25 + 0.45 * Math.sin(t * twoPi * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 3), 0, twoPi);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (options.showCaptionOverlay && options.caption?.trim()) {
      const grad = ctx.createLinearGradient(0, height * 0.78, 0, height);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(1, 'rgba(2, 6, 23, 0.86)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, height * 0.78, width, height * 0.22);

      ctx.save();
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      const fontSize = Math.max(14, Math.round(width * 0.025));
      ctx.font = `700 ${fontSize}px Cairo, Tajawal, sans-serif`;
      ctx.fillStyle = '#f8fafc';
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 8;
      ctx.fillText(options.caption.trim().slice(0, 80), width - 20, height - 18);
      ctx.restore();
    }
  };

  drawAnimatedImageFrame(0);
  recorder.start(250);

  const totalMs = Math.max(2500, Math.min(10000, options.durationSec * 1000));
  const frameIntervalMs = 1000 / 24;
  const start = performance.now();

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - start;
      const progress = Math.min(1, elapsed / totalMs);
      drawAnimatedImageFrame(progress);
      options.onProgress?.(Math.round(progress * 100));
      if (progress >= 1) {
        resolve();
      } else {
        window.setTimeout(tick, frameIntervalMs);
      }
    };
    window.setTimeout(tick, frameIntervalMs);
  });

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }

  const blob = await stopPromise;
  const ext = (blob.type || '').toLowerCase().includes('mp4') ? 'mp4' : 'webm';
  const file = new File([blob], `assem-animated-image-${Date.now()}.${ext}`, {
    type: blob.type || `video/${ext}`,
  });
  const previewUrl = URL.createObjectURL(file);
  return {
    file,
    previewUrl,
    sizeKB: Math.max(1, Math.round(file.size / 1024)),
  };
}

