import {
  ASPECT_RATIO_OPTIONS,
  QUOTE_COLOR_THEMES,
  QUOTE_FONT_PRESETS,
  QUOTE_MARKS_OPTIONS,
  type QuoteColorTheme,
  type QuoteDesignState,
  type QuoteFontPreset,
} from '../data/quoteStudioPresets';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function isColorLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length < 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\n+/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export function resolveTheme(design: QuoteDesignState): QuoteColorTheme {
  const base =
    QUOTE_COLOR_THEMES.find((t) => t.id === design.themeId) ?? QUOTE_COLOR_THEMES[0];
  if (!design.useCustomColors) return base;
  return {
    ...base,
    bgStops: [design.customBg1, design.customBg2, design.customBg3],
    textColor: design.customTextColor,
    accentColor: design.customAccentColor,
    metaColor: design.customAccentColor,
    borderColor: design.customAccentColor,
  };
}

export function resolveFontPreset(design: QuoteDesignState): QuoteFontPreset {
  return QUOTE_FONT_PRESETS.find((f) => f.id === design.fontId) ?? QUOTE_FONT_PRESETS[0];
}

function drawBackgroundGradient(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  theme: QuoteColorTheme,
  angleDeg: number
) {
  if (theme.gradientMode === 'radial') {
    const rg = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.08, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    rg.addColorStop(0, theme.bgStops[1]);
    rg.addColorStop(0.65, theme.bgStops[0]);
    rg.addColorStop(1, theme.bgStops[2]);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    return;
  }

  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = W / 2;
  const cy = H / 2;
  const len = Math.sqrt(W * W + H * H) / 2;
  const g = ctx.createLinearGradient(
    cx - Math.cos(rad) * len,
    cy - Math.sin(rad) * len,
    cx + Math.cos(rad) * len,
    cy + Math.sin(rad) * len
  );
  g.addColorStop(0, theme.bgStops[0]);
  g.addColorStop(0.5, theme.bgStops[1]);
  g.addColorStop(1, theme.bgStops[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (theme.gradientMode === 'mesh') {
    const m1 = ctx.createRadialGradient(W * 0.18, H * 0.2, 20, W * 0.18, H * 0.2, Math.max(W, H) * 0.55);
    m1.addColorStop(0, hexToRgba(theme.accentColor, 0.26));
    m1.addColorStop(1, 'transparent');
    ctx.fillStyle = m1;
    ctx.fillRect(0, 0, W, H);

    const m2 = ctx.createRadialGradient(W * 0.82, H * 0.78, 20, W * 0.82, H * 0.78, Math.max(W, H) * 0.58);
    m2.addColorStop(0, hexToRgba(theme.metaColor, 0.2));
    m2.addColorStop(1, 'transparent');
    ctx.fillStyle = m2;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawPattern(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  pattern: QuoteDesignState['patternStyle'],
  opacityPct: number,
  theme: QuoteColorTheme
) {
  if (pattern === 'none' || opacityPct <= 0) return;
  const alpha = Math.min(1, Math.max(0.05, opacityPct / 100));
  ctx.save();
  const rnd = seededRand(2050 + W);

  switch (pattern) {
    case 'stars_2050': {
      for (let i = 0; i < 110; i++) {
        const x = rnd() * W;
        const y = rnd() * H;
        const r = 0.8 + rnd() * 2.8;
        ctx.fillStyle =
          i % 7 === 0
            ? hexToRgba(theme.accentColor, alpha * 0.75)
            : i % 11 === 0
            ? hexToRgba(theme.metaColor, alpha * 0.7)
            : hexToRgba(theme.textColor, alpha * (0.2 + rnd() * 0.5));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle glow orbs
      const orb1 = ctx.createRadialGradient(W * 0.2, H * 0.22, 10, W * 0.2, H * 0.22, W * 0.4);
      orb1.addColorStop(0, hexToRgba(theme.accentColor, alpha * 0.34));
      orb1.addColorStop(1, 'transparent');
      ctx.fillStyle = orb1;
      ctx.fillRect(0, 0, W, H);
      break;
    }

    case 'cyber_grid': {
      const step = Math.round(Math.min(W, H) / 15);
      ctx.strokeStyle = hexToRgba(theme.accentColor, alpha * 0.22);
      ctx.lineWidth = 1.5;
      for (let x = 0; x <= W; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      // Highlight intersections
      ctx.fillStyle = hexToRgba(theme.accentColor, alpha * 0.45);
      for (let x = 0; x <= W; x += step * 2) {
        for (let y = 0; y <= H; y += step * 2) {
          ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
        }
      }
      break;
    }

    case 'hex_mesh': {
      const size = Math.min(W, H) / 14;
      const dx = size * 1.5;
      const dy = size * Math.sqrt(3);
      ctx.strokeStyle = hexToRgba(theme.accentColor, alpha * 0.22);
      ctx.lineWidth = 1.6;
      for (let col = -1; col < W / dx + 2; col++) {
        for (let row = -1; row < H / dy + 2; row++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI / 3) * k;
            const px = cx + size * 0.62 * Math.cos(ang);
            const py = cy + size * 0.62 * Math.sin(ang);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      break;
    }

    case 'radial_rays': {
      const cx = W / 2;
      const cy = H * 0.36;
      const maxR = Math.max(W, H) * 1.05;
      ctx.strokeStyle = hexToRgba(theme.metaColor, alpha * 0.16);
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60);
        ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
        ctx.stroke();
      }
      break;
    }

    case 'floating_bokeh': {
      for (let i = 0; i < 24; i++) {
        const x = rnd() * W;
        const y = rnd() * H;
        const r = 35 + rnd() * 130;
        const col = i % 2 === 0 ? theme.accentColor : theme.metaColor;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, hexToRgba(col, alpha * 0.2));
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'dots_matrix': {
      const step = Math.round(Math.min(W, H) / 20);
      ctx.fillStyle = hexToRgba(theme.accentColor, alpha * 0.32);
      for (let x = step / 2; x < W; x += step) {
        for (let y = step / 2; y < H; y += step) {
          ctx.beginPath();
          ctx.arc(x, y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'rings_orbit': {
      const cx = W / 2;
      const cy = H / 2;
      ctx.strokeStyle = hexToRgba(theme.accentColor, alpha * 0.24);
      ctx.lineWidth = 1.8;
      for (let i = 1; i <= 7; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, i * (Math.min(W, H) * 0.088), 0, Math.PI * 2);
        ctx.stroke();
      }
      // Accent orbiting dots
      for (let i = 1; i <= 5; i++) {
        const ang = i * 1.3;
        const rad = i * (Math.min(W, H) * 0.088);
        ctx.fillStyle = hexToRgba(theme.metaColor, alpha * 0.7);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'waves_aurora': {
      for (let w = 0; w < 6; w++) {
        ctx.beginPath();
        const baseY = H * (0.2 + w * 0.13);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= W; x += 28) {
          const y = baseY + Math.sin(x * 0.006 + w * 1.1) * (35 + w * 6);
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = hexToRgba(
          w % 2 === 0 ? theme.accentColor : theme.metaColor,
          alpha * 0.22
        );
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      break;
    }

    case 'islamic_stars': {
      const cell = Math.min(W, H) / 6;
      ctx.strokeStyle = hexToRgba(theme.metaColor, alpha * 0.22);
      ctx.lineWidth = 1.8;
      for (let x = cell / 2; x < W + cell / 2; x += cell) {
        for (let y = cell / 2; y < H + cell / 2; y += cell) {
          const r = cell * 0.34;
          for (let rot = 0; rot < 2; rot++) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate((rot * Math.PI) / 4);
            ctx.strokeRect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4);
            ctx.restore();
          }
        }
      }
      break;
    }

    case 'diagonal_silk': {
      ctx.strokeStyle = hexToRgba(theme.textColor, alpha * 0.1);
      ctx.lineWidth = 1.5;
      const step = 36;
      for (let i = -H; i < W + H; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - H * 0.7, H);
        ctx.stroke();
      }
      break;
    }

    case 'noise_paper': {
      for (let i = 0; i < 2400; i++) {
        const x = rnd() * W;
        const y = rnd() * H;
        ctx.fillStyle =
          i % 2 === 0
            ? hexToRgba('#000000', alpha * 0.045)
            : hexToRgba('#ffffff', alpha * 0.055);
        ctx.fillRect(x, y, 2, 2);
      }
      break;
    }
  }
  ctx.restore();
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  frame: QuoteDesignState['frameStyle'],
  theme: QuoteColorTheme
) {
  if (frame === 'none') return;
  ctx.save();
  const pad = Math.round(Math.min(W, H) * 0.048);
  const innerPad = pad + 20;

  switch (frame) {
    case 'holo_2050': {
      // Glowing futuristic gradient frame + corner notches
      const fg = ctx.createLinearGradient(0, 0, W, H);
      fg.addColorStop(0, theme.accentColor);
      fg.addColorStop(0.5, theme.metaColor);
      fg.addColorStop(1, theme.borderColor);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 5;
      ctx.shadowColor = theme.accentColor;
      ctx.shadowBlur = 18;
      roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 34);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner crisp hairline
      ctx.strokeStyle = hexToRgba(theme.textColor, 0.25);
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, innerPad, innerPad, W - innerPad * 2, H - innerPad * 2, 24);
      ctx.stroke();

      // Futuristic corner accents
      const len = 56;
      ctx.strokeStyle = theme.metaColor;
      ctx.lineWidth = 6;
      const drawCorner = (x: number, y: number, sx: number, sy: number) => {
        ctx.beginPath();
        ctx.moveTo(x + sx * len, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + sy * len);
        ctx.stroke();
      };
      drawCorner(pad - 6, pad - 6, 1, 1);
      drawCorner(W - pad + 6, pad - 6, -1, 1);
      drawCorner(pad - 6, H - pad + 6, 1, -1);
      drawCorner(W - pad + 6, H - pad + 6, -1, -1);
      break;
    }

    case 'cyber_hud': {
      ctx.strokeStyle = hexToRgba(theme.accentColor, 0.7);
      ctx.lineWidth = 3;
      const cut = 52;
      ctx.beginPath();
      ctx.moveTo(pad + cut, pad);
      ctx.lineTo(W - pad - cut, pad);
      ctx.lineTo(W - pad, pad + cut);
      ctx.lineTo(W - pad, H - pad - cut);
      ctx.lineTo(W - pad - cut, H - pad);
      ctx.lineTo(pad + cut, H - pad);
      ctx.lineTo(pad, H - pad - cut);
      ctx.lineTo(pad, pad + cut);
      ctx.closePath();
      ctx.stroke();

      // Top & bottom HUD telemetry ticks
      ctx.fillStyle = theme.accentColor;
      for (let i = -3; i <= 3; i++) {
        ctx.fillRect(W / 2 + i * 26 - 8, pad - 9, 16, 4);
        ctx.fillRect(W / 2 + i * 26 - 8, H - pad + 5, 16, 4);
      }
      ctx.font = '700 18px "Changa", monospace';
      ctx.fillStyle = hexToRgba(theme.accentColor, 0.75);
      ctx.textAlign = 'left';
      ctx.fillText('ASSEM // 2050', pad + 68, pad + 26);
      ctx.textAlign = 'right';
      ctx.fillText('HD-STUDIO', W - pad - 68, pad + 26);
      break;
    }

    case 'double_gold': {
      ctx.strokeStyle = hexToRgba(theme.borderColor, 0.85);
      ctx.lineWidth = 4;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.strokeStyle = hexToRgba(theme.metaColor, 0.6);
      ctx.lineWidth = 2;
      ctx.strokeRect(innerPad, innerPad, W - innerPad * 2, H - innerPad * 2);
      break;
    }

    case 'royal_corners': {
      ctx.strokeStyle = hexToRgba(theme.metaColor, 0.82);
      ctx.lineWidth = 4;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.lineWidth = 2;
      ctx.strokeRect(innerPad, innerPad, W - innerPad * 2, H - innerPad * 2);

      // Ornate diamond corner rosettes
      const corners = [
        [pad, pad],
        [W - pad, pad],
        [pad, H - pad],
        [W - pad, H - pad],
      ];
      for (const [cx, cy] of corners) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = theme.bgStops[0];
        ctx.fillRect(-15, -15, 30, 30);
        ctx.strokeStyle = theme.metaColor;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(-15, -15, 30, 30);
        ctx.fillStyle = theme.metaColor;
        ctx.fillRect(-5, -5, 10, 10);
        ctx.restore();
      }
      break;
    }

    case 'neon_glow': {
      ctx.strokeStyle = theme.accentColor;
      ctx.lineWidth = 6;
      ctx.shadowColor = theme.accentColor;
      ctx.shadowBlur = 32;
      roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 42);
      ctx.stroke();
      ctx.strokeStyle = theme.textColor;
      ctx.lineWidth = 1.8;
      ctx.shadowBlur = 0;
      roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 42);
      ctx.stroke();
      break;
    }

    case 'geometric_ar': {
      ctx.strokeStyle = hexToRgba(theme.metaColor, 0.7);
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      // Stepped inner corners
      const s = 34;
      ctx.strokeStyle = hexToRgba(theme.accentColor, 0.8);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pad + s, pad);
      ctx.lineTo(pad + s, pad + s);
      ctx.lineTo(pad, pad + s);
      ctx.moveTo(W - pad - s, pad);
      ctx.lineTo(W - pad - s, pad + s);
      ctx.lineTo(W - pad, pad + s);
      ctx.moveTo(pad, H - pad - s);
      ctx.lineTo(pad + s, H - pad - s);
      ctx.lineTo(pad + s, H - pad);
      ctx.moveTo(W - pad, H - pad - s);
      ctx.lineTo(W - pad - s, H - pad - s);
      ctx.lineTo(W - pad - s, H - pad);
      ctx.stroke();
      break;
    }

    case 'glass_card': {
      ctx.strokeStyle = hexToRgba('#ffffff', 0.32);
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 44);
      ctx.stroke();
      break;
    }

    case 'brackets': {
      const bLen = Math.min(W, H) * 0.16;
      ctx.strokeStyle = theme.accentColor;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      // Top-right & bottom-left thick brackets
      ctx.beginPath();
      ctx.moveTo(W - pad - bLen, pad);
      ctx.lineTo(W - pad, pad);
      ctx.lineTo(W - pad, pad + bLen);
      ctx.moveTo(pad + bLen, H - pad);
      ctx.lineTo(pad, H - pad);
      ctx.lineTo(pad, H - pad - bLen);
      ctx.stroke();
      ctx.strokeStyle = theme.metaColor;
      ctx.beginPath();
      ctx.moveTo(pad + bLen, pad);
      ctx.lineTo(pad, pad);
      ctx.lineTo(pad, pad + bLen);
      ctx.moveTo(W - pad - bLen, H - pad);
      ctx.lineTo(W - pad, H - pad);
      ctx.lineTo(W - pad, H - pad - bLen);
      ctx.stroke();
      break;
    }

    case 'portal_ring': {
      const cx = W / 2;
      const cy = H / 2;
      const rad = Math.min(W, H) * 0.44;
      ctx.strokeStyle = hexToRgba(theme.accentColor, 0.72);
      ctx.lineWidth = 6;
      ctx.shadowColor = theme.accentColor;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = hexToRgba(theme.metaColor, 0.48);
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 12]);
      ctx.beginPath();
      ctx.arc(cx, cy, rad - 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'film_strip': {
      ctx.fillStyle = hexToRgba('#000000', 0.48);
      ctx.fillRect(0, 0, W, pad + 26);
      ctx.fillRect(0, H - pad - 26, W, pad + 26);
      ctx.strokeStyle = hexToRgba(theme.metaColor, 0.45);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, pad + 26);
      ctx.lineTo(W, pad + 26);
      ctx.moveTo(0, H - pad - 26);
      ctx.lineTo(W, H - pad - 26);
      ctx.stroke();
      break;
    }

    case 'minimal': {
      ctx.strokeStyle = hexToRgba(theme.borderColor, 0.5);
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      break;
    }
  }
  ctx.restore();
}

function drawEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  emblem: QuoteDesignState['emblemStyle'],
  theme: QuoteColorTheme
) {
  if (emblem === 'none') return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  switch (emblem) {
    case 'holo_hex': {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = cx + 32 * Math.cos(a);
        const py = cy + 32 * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = hexToRgba(theme.accentColor, 0.18);
      ctx.fill();
      ctx.strokeStyle = theme.accentColor;
      ctx.lineWidth = 3;
      ctx.shadowColor = theme.accentColor;
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = theme.metaColor;
      ctx.font = '700 28px "Changa", sans-serif';
      ctx.fillText('❝', cx, cy + 2);
      break;
    }

    case 'circle_quote': {
      ctx.fillStyle = theme.metaColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isColorLight(theme.metaColor) ? '#0f172a' : '#ffffff';
      ctx.font = '700 34px "Amiri", serif';
      ctx.fillText('❝', cx, cy + 3);
      break;
    }

    case 'diamond_star': {
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = theme.metaColor;
      ctx.shadowColor = theme.metaColor;
      ctx.shadowBlur = 16;
      ctx.fillRect(-16, -16, 32, 32);
      ctx.fillStyle = theme.bgStops[0];
      ctx.fillRect(-7, -7, 14, 14);
      break;
    }

    case 'crown_royal': {
      ctx.fillStyle = theme.metaColor;
      ctx.font = '44px serif';
      ctx.fillText('♛', cx, cy);
      break;
    }

    case 'crescent': {
      ctx.fillStyle = theme.metaColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.bgStops[1];
      ctx.beginPath();
      ctx.arc(cx - 10, cy - 5, 20, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'neon_bar': {
      const grad = ctx.createLinearGradient(cx - 70, cy, cx + 70, cy);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(0.5, theme.accentColor);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.shadowColor = theme.accentColor;
      ctx.shadowBlur = 18;
      ctx.fillRect(cx - 70, cy - 3.5, 140, 7);
      break;
    }

    case 'double_guillemet': {
      ctx.fillStyle = theme.metaColor;
      ctx.font = '700 54px "Amiri", serif';
      ctx.fillText('« ✦ »', cx, cy);
      break;
    }
  }
  ctx.restore();
}

export function renderQuoteStudioCanvas(
  canvas: HTMLCanvasElement,
  design: QuoteDesignState,
  loadedBgImage?: HTMLImageElement | null
): void {
  const ratio =
    ASPECT_RATIO_OPTIONS.find((r) => r.id === design.aspectRatio) ??
    ASPECT_RATIO_OPTIONS[0];
  const W = ratio.w;
  const H = ratio.h;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const theme = resolveTheme(design);
  const fontPreset = resolveFontPreset(design);

  // 1) Background Gradient
  drawBackgroundGradient(ctx, W, H, theme, design.gradientAngle);

  // 2) Optional Uploaded Background Image (100% offline data URL)
  if (loadedBgImage && loadedBgImage.complete && loadedBgImage.naturalWidth > 0) {
    ctx.save();
    if (design.bgImageBlur > 0) {
      ctx.filter = `blur(${design.bgImageBlur}px)`;
    }
    const iw = loadedBgImage.naturalWidth;
    const ih = loadedBgImage.naturalHeight;
    const scale = Math.max(W / iw, H / ih) * 1.04;
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(loadedBgImage, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.filter = 'none';
    ctx.fillStyle = hexToRgba(theme.bgStops[0], Math.min(0.92, design.bgImageDim / 100));
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // 3) Procedural Pattern
  drawPattern(ctx, W, H, design.patternStyle, design.patternOpacity, theme);

  // 4) Soft Corner Glows
  const glow1 = ctx.createRadialGradient(W * 0.2, H * 0.2, 20, W * 0.2, H * 0.2, Math.max(W, H) * 0.42);
  glow1.addColorStop(0, hexToRgba(theme.accentColor, 0.16));
  glow1.addColorStop(1, 'transparent');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  // 5) Vignette
  if (design.vignette > 0) {
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(1, hexToRgba('#000000', (design.vignette / 100) * 0.72));
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  // 6) Glass Panel Container
  const padX = Math.round(W * (design.paddingPct / 100));
  const padY = Math.round(H * Math.max(0.08, design.paddingPct / 100));
  if (design.glassPanel) {
    ctx.save();
    const isLightBg = isColorLight(theme.bgStops[1]);
    ctx.fillStyle = hexToRgba(
      isLightBg ? '#ffffff' : '#050816',
      Math.min(0.85, design.glassOpacity / 100)
    );
    roundRectPath(ctx, padX * 0.68, padY * 0.72, W - padX * 1.36, H - padY * 1.44, 40);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(isLightBg ? '#0f172a' : '#ffffff', 0.18);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 7) Frame Style
  if (design.showOrnament) {
    drawFrame(ctx, W, H, design.frameStyle, theme);
  }

  // 8) Typography Setup
  const marks =
    QUOTE_MARKS_OPTIONS.find((m) => m.id === design.quoteMarks) ??
    QUOTE_MARKS_OPTIONS[0];
  const rawText = design.quoteText.trim() || 'اكتب اقتباسك الملهم هنا ليظهر بتصميم 2050 الفائق...';
  const fullText = `${marks.open}${rawText}${marks.close}`;

  const baseSize =
    rawText.length > 210
      ? 38
      : rawText.length > 130
      ? 46
      : rawText.length > 75
      ? 54
      : 64;
  const ratioScale = Math.min(W, H) / 1080;
  const finalSize = Math.max(
    24,
    Math.round((baseSize + design.fontSizeAdjust) * fontPreset.sizeScale * ratioScale)
  );
  const weight = fontPreset.weight;
  const italicStr = fontPreset.italic ? 'italic ' : '';
  const fontStack = `${italicStr}${weight} ${finalSize}px "${fontPreset.fontFamily}", ${fontPreset.cssFallback}`;

  ctx.save();
  ctx.direction = 'rtl';
  ctx.font = fontStack;
  ctx.textBaseline = 'middle';

  const maxTextWidth = W - padX * 2.1;
  const lines = wrapCanvasLines(ctx, fullText, maxTextWidth);
  const effectiveLH = Math.round(finalSize * design.lineHeightMul);
  const totalBlockH = lines.length * effectiveLH;

  let textX = W / 2;
  ctx.textAlign = 'center';
  if (design.textAlign === 'right') {
    ctx.textAlign = 'right';
    textX = W - padX * 1.1;
  } else if (design.textAlign === 'left') {
    ctx.textAlign = 'left';
    textX = padX * 1.1;
  }

  let centerY = H * 0.48;
  if (design.verticalPos === 'top') centerY = Math.max(padY + 180, totalBlockH / 2 + 210);
  if (design.verticalPos === 'bottom') centerY = Math.min(H - padY - 220, H - totalBlockH / 2 - 260);

  const emblemY = Math.max(padY + 75, centerY - totalBlockH / 2 - 78 * ratioScale);
  drawEmblem(ctx, W / 2, emblemY, design.emblemStyle, theme);

  // Text Glow / Shadow / Stroke
  const effectiveGlow = Math.max(design.textGlow, fontPreset.glowBoost || 0);
  const effectiveShadow = Math.max(design.textShadow, fontPreset.shadowBoost || 0);
  const effectiveStroke = Math.max(design.textStroke, fontPreset.strokeWidth || 0);

  let y = centerY - totalBlockH / 2 + effectiveLH / 2;
  for (const line of lines) {
    if (effectiveShadow > 0) {
      ctx.save();
      ctx.shadowColor = hexToRgba('#000000', 0.65);
      ctx.shadowBlur = effectiveShadow * 0.9;
      ctx.shadowOffsetY = Math.round(effectiveShadow * 0.25);
      ctx.fillStyle = theme.textColor;
      ctx.fillText(line, textX, y);
      ctx.restore();
    }

    if (effectiveGlow > 0) {
      ctx.save();
      ctx.shadowColor = theme.accentColor;
      ctx.shadowBlur = effectiveGlow;
      ctx.fillStyle = theme.textColor;
      ctx.fillText(line, textX, y);
      ctx.restore();
    }

    if (effectiveStroke > 0) {
      ctx.lineWidth = effectiveStroke * 1.6;
      ctx.strokeStyle = isColorLight(theme.textColor)
        ? hexToRgba(theme.bgStops[0], 0.85)
        : hexToRgba('#ffffff', 0.7);
      ctx.lineJoin = 'round';
      ctx.strokeText(line, textX, y);
    }

    ctx.fillStyle = theme.textColor;
    ctx.fillText(line, textX, y);
    y += effectiveLH;
  }
  ctx.restore();

  // 9) Divider + Author
  const afterTextY = Math.min(H - padY - 125 * ratioScale, centerY + totalBlockH / 2 + 44 * ratioScale);
  if (design.showDivider) {
    ctx.save();
    const divW = Math.round(W * 0.22);
    const dg = ctx.createLinearGradient(W / 2 - divW, afterTextY, W / 2 + divW, afterTextY);
    dg.addColorStop(0, 'transparent');
    dg.addColorStop(0.5, theme.accentColor);
    dg.addColorStop(1, 'transparent');
    ctx.strokeStyle = dg;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - divW, afterTextY);
    ctx.lineTo(W / 2 + divW, afterTextY);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.metaColor;
  ctx.font = `700 ${Math.round(32 * ratioScale)}px "Cairo", "${fontPreset.fontFamily}", sans-serif`;
  ctx.fillText(
    design.quoteAuthor.trim() || 'منصة عاصم الأدبية',
    W / 2,
    afterTextY + 48 * ratioScale
  );

  // 10) Signature + Watermark + Optional Date
  const footerParts: string[] = [];
  if (design.quoteSignature.trim()) footerParts.push(design.quoteSignature.trim());
  if (design.showWatermark && design.watermarkText.trim()) footerParts.push(design.watermarkText.trim());
  if (design.showDateStamp) {
    footerParts.push(new Date().toLocaleDateString('ar-EG'));
  }

  if (footerParts.length > 0) {
    ctx.fillStyle = hexToRgba(theme.textColor, 0.68);
    ctx.font = `500 ${Math.round(23 * ratioScale)}px "Tajawal", "Cairo", sans-serif`;
    ctx.fillText(footerParts.join('  •  '), W / 2, H - Math.max(88 * ratioScale, padY * 0.92));
  }
  ctx.restore();
}
