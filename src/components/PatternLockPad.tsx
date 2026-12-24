import React, { useCallback, useRef, useState } from 'react';
import { getPatternIntermediateNode, PATTERN_NODES } from '../utils/biometrics';

export interface PatternLockPadProps {
  /** Called immediately when the user finishes lifting their finger/pointer */
  onComplete: (pattern: number[]) => void;
  /** Optional callback when pattern changes during drag */
  onChange?: (pattern: number[]) => void;
  /** Visual state */
  status?: 'idle' | 'error' | 'success';
  /** Hide trail & active node highlight (Ghost/Stealth pattern) */
  invisible?: boolean;
  /** Show small directional chevron arrows along drawn segments */
  showArrows?: boolean;
  /** Disable interaction (e.g. during lockout) */
  disabled?: boolean;
  /** Size in px (default 252) */
  size?: number;
  /** Callback on each newly connected dot (for subtle sound/haptic) */
  onNodeHit?: (nodeId: number, stepIndex: number) => void;
  /** Controlled visual pattern (optional, used e.g. to clear from parent) */
  controlledPattern?: number[];
  /** Custom accent hex color */
  accentColor?: string;
}

const HIT_RADIUS = 33; // Generous smartphone-like hit area in 300x300 SVG space

export const PatternLockPad: React.FC<PatternLockPadProps> = ({
  onComplete,
  onChange,
  status = 'idle',
  invisible = false,
  showArrows = true,
  disabled = false,
  size = 252,
  onNodeHit,
  controlledPattern,
  accentColor = '#22d3ee',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [internalPattern, setInternalPattern] = useState<number[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const patternRef = useRef<number[]>([]);
  const isDrawingRef = useRef(false);

  const displayedPattern = controlledPattern ?? internalPattern;

  const updatePattern = useCallback(
    (next: number[]) => {
      patternRef.current = next;
      setInternalPattern(next);
      onChange?.(next);
    },
    [onChange]
  );

  const getSvgCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 300,
      y: ((clientY - rect.top) / rect.height) * 300,
    };
  };

  const findNearestNode = (x: number, y: number): number | null => {
    let bestId: number | null = null;
    let bestDist = HIT_RADIUS;
    for (const node of PATTERN_NODES) {
      const dx = x - node.x;
      const dy = y - node.y;
      const d = Math.hypot(dx, dy);
      if (d <= bestDist) {
        bestDist = d;
        bestId = node.id;
      }
    }
    return bestId;
  };

  const tryAddNode = useCallback(
    (nodeId: number) => {
      const current = patternRef.current;
      if (current.includes(nodeId)) return;

      const additions: number[] = [];
      if (current.length > 0) {
        const last = current[current.length - 1];
        const middle = getPatternIntermediateNode(last, nodeId);
        if (middle !== null && !current.includes(middle)) {
          additions.push(middle);
        }
      }
      additions.push(nodeId);

      const next = [...current, ...additions];
      updatePattern(next);
      additions.forEach((id, i) => onNodeHit?.(id, current.length + i));
    },
    [onNodeHit, updatePattern]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    const pos = getSvgCoords(e.clientX, e.clientY);
    if (!pos) return;

    isDrawingRef.current = true;
    setIsDrawing(true);
    patternRef.current = [];
    setInternalPattern([]);
    onChange?.([]);
    setPointerPos(pos);

    const hit = findNearestNode(pos.x, pos.y);
    if (hit !== null) {
      tryAddNode(hit);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawingRef.current || disabled) return;
    e.preventDefault();
    const pos = getSvgCoords(e.clientX, e.clientY);
    if (!pos) return;
    setPointerPos(pos);

    const hit = findNearestNode(pos.x, pos.y);
    if (hit !== null) {
      tryAddNode(hit);
    }
  };

  const finishStroke = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawingRef.current) return;
    if (e) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
    isDrawingRef.current = false;
    setIsDrawing(false);
    setPointerPos(null);

    const drawn = [...patternRef.current];
    if (drawn.length > 0) {
      onComplete(drawn);
    }
  };

  const activeColor =
    status === 'error'
      ? '#f43f5e'
      : status === 'success'
      ? '#34d399'
      : accentColor;

  const activeFillSoft =
    status === 'error'
      ? 'rgba(244,63,94,0.22)'
      : status === 'success'
      ? 'rgba(52,211,153,0.22)'
      : 'rgba(34,211,238,0.18)';

  const lastNodeId =
    displayedPattern.length > 0 ? displayedPattern[displayedPattern.length - 1] : null;
  const lastNode = lastNodeId !== null ? PATTERN_NODES[lastNodeId] : null;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-3xl border bg-slate-950/75 backdrop-blur-md flex items-center justify-center shadow-inner transition-colors ${
        status === 'error'
          ? 'border-rose-500/80 shadow-[0_0_24px_rgba(244,63,94,0.35)]'
          : status === 'success'
          ? 'border-emerald-400/80 shadow-[0_0_24px_rgba(52,211,153,0.35)]'
          : 'border-white/15'
      }`}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 300 300"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={(e) => {
          if (isDrawingRef.current && e.buttons === 0) finishStroke(e);
        }}
        className={`w-full h-full touch-none select-none ${
          disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-crosshair'
        }`}
        aria-label="لوحة رسم النمط"
      >
        {/* Drawn segments */}
        {!invisible &&
          displayedPattern.map((nodeId, idx) => {
            if (idx === 0) return null;
            const prevId = displayedPattern[idx - 1];
            const p1 = PATTERN_NODES[prevId];
            const p2 = PATTERN_NODES[nodeId];
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            const angle = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

            return (
              <g key={`${prevId}-${nodeId}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={activeColor}
                  strokeOpacity="0.28"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={activeColor}
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                {showArrows && (
                  <g transform={`translate(${midX}, ${midY}) rotate(${angle})`}>
                    <polygon
                      points="6,0 -4,-5 -4,5"
                      fill="#ffffff"
                      fillOpacity="0.9"
                    />
                  </g>
                )}
              </g>
            );
          })}

        {/* Live elastic trailing line to finger tip */}
        {!invisible && isDrawing && lastNode && pointerPos && (
          <line
            x1={lastNode.x}
            y1={lastNode.y}
            x2={pointerPos.x}
            y2={pointerPos.y}
            stroke={activeColor}
            strokeOpacity="0.65"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="6 6"
          />
        )}

        {/* Pattern nodes */}
        {PATTERN_NODES.map((node) => {
          const idx = displayedPattern.indexOf(node.id);
          const isSelected = !invisible && idx !== -1;

          return (
            <g key={node.id} className="pointer-events-none">
              {/* Outer pulse halo when selected */}
              {isSelected && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="28"
                  fill={activeFillSoft}
                  stroke={activeColor}
                  strokeWidth="2.5"
                  strokeOpacity="0.85"
                />
              )}
              {/* Passive ring */}
              <circle
                cx={node.x}
                cy={node.y}
                r={isSelected ? '14' : '16'}
                fill={isSelected ? 'rgba(2,6,23,0.7)' : 'rgba(255,255,255,0.06)'}
                stroke={isSelected ? activeColor : 'rgba(255,255,255,0.22)'}
                strokeWidth={isSelected ? '2.5' : '1.5'}
              />
              {/* Center core dot */}
              <circle
                cx={node.x}
                cy={node.y}
                r={isSelected ? '7' : '5.5'}
                fill={isSelected ? activeColor : '#cbd5e1'}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
