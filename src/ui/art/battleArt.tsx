// SVG pieces of the battlefield: hero reliquary frame, candle clusters, hero-power seal ring.
import { memo } from 'react';
import type { CardClass } from '../../game/types';
import { ICONS } from '../icons.generated';
import { PALETTE } from '../theme';
import './defs';

const HW = 184, HH = 208; // hero frame, 20 units = 1em → 9.2em × 10.4em

function heroArch(grow: number) {
  const x0 = 10 - grow, x1 = HW - 10 + grow, y0 = 12 - grow, y1 = HH - 12 + grow, mid = HW / 2, ys = y0 + 74;
  const w = mid - x0;
  return `M${x0} ${y1}L${x0} ${ys}C${x0} ${y0 + 26} ${mid - w * 0.36} ${y0 + 14} ${mid} ${y0}C${mid + w * 0.36} ${y0 + 14} ${x1} ${y0 + 26} ${x1} ${ys}L${x1} ${y1 - 16}Q${mid} ${y1 + 8} ${x0} ${y1 - 16}Z`;
}
const HERO_WIN = heroArch(0);
const HERO_RIM = heroArch(4);
const HERO_OUT = heroArch(9);

/** CSS clip-path for the hero portrait (percentages of the 184×208 box). */
export const HERO_CLIP = (() => {
  const pts: string[] = [];
  const x0 = 10, x1 = HW - 10, y0 = 12, y1 = HH - 12, mid = HW / 2, ys = y0 + 74, w = mid - x0;
  const P = (x: number, y: number) => pts.push(`${((x / HW) * 100).toFixed(2)}% ${((y / HH) * 100).toFixed(2)}%`);
  const cub = (p0: number[], p1: number[], p2: number[], p3: number[]) => {
    for (let i = 1; i <= 12; i++) {
      const t = i / 12, u = 1 - t;
      P(u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0], u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]);
    }
  };
  P(x0, y1 - 16); P(x0, ys);
  cub([x0, ys], [x0, y0 + 26], [mid - w * 0.36, y0 + 14], [mid, y0]);
  cub([mid, y0], [mid + w * 0.36, y0 + 14], [x1, y0 + 26], [x1, ys]);
  P(x1, y1 - 16);
  for (let i = 1; i < 12; i++) { // quadratic bottom curve
    const t = i / 12, u = 1 - t;
    P(u * u * x1 + 2 * u * t * mid + t * t * x0, u * u * (y1 - 16) + 2 * u * t * (y1 + 8) + t * t * (y1 - 16));
  }
  return `polygon(${pts.join(', ')})`;
})();

function Emblem({ icon, x, y, size, fill }: { icon: string; x: number; y: number; size: number; fill: string }) {
  const d = ICONS[icon.replace(/^gi:/, '')];
  if (!d) return null;
  return (
    <svg x={x - size / 2} y={y - size / 2} width={size} height={size} viewBox={`0 0 ${d.w} ${d.h}`} style={{ color: fill }} overflow="visible">
      <g dangerouslySetInnerHTML={{ __html: d.body }} />
    </svg>
  );
}

function HeroFrameImpl({ cls }: { cls: CardClass }) {
  const pal = PALETTE[cls];
  return (
    <svg className="hero-frame" viewBox={`0 0 ${HW} ${HH}`} aria-hidden overflow="visible">
      <path d={HERO_OUT} fill="none" stroke="#060504" strokeWidth={12} />
      <path d={HERO_OUT} fill="none" stroke="url(#bn-iron)" strokeWidth={9} />
      <path d={HERO_RIM} fill="none" stroke={`url(#bn-trim-${cls})`} strokeWidth={3} />
      <path d={HERO_WIN} fill="none" stroke="#000" strokeWidth={1.5} />
      {/* side buttresses */}
      {[0, 1].map((s) => (
        <g key={s} transform={s ? `translate(${HW} 0) scale(-1 1)` : undefined}>
          <path d="M-6 94L4 80V176L-6 168Z" fill="url(#bn-iron)" stroke="#060504" strokeWidth={1.2} />
          <circle cx={-0.5} cy={100} r={2.6} fill="url(#bn-rivet)" />
          <circle cx={-0.5} cy={156} r={2.6} fill="url(#bn-rivet)" />
        </g>
      ))}
      {/* crest */}
      <path d="M62 8L92 -6L122 8L112 16H72Z" fill="url(#bn-iron)" stroke="#060504" strokeWidth={1.2} />
      <circle cx={92} cy={6} r={17} fill="#060504" />
      <circle cx={92} cy={6} r={15.5} fill="url(#bn-iron)" />
      <circle cx={92} cy={6} r={12} fill={`url(#bn-enamel-${cls})`} stroke="#060504" strokeWidth={1} />
      <Emblem icon={pal.emblem} x={92} y={6} size={16} fill={pal.light} />
    </svg>
  );
}
export const HeroFrame = memo(HeroFrameImpl);

/** A small cluster of guttering candles (decor). */
function CandlesImpl({ n = 3, seed = 0 }: { n?: number; seed?: number }) {
  const heights = [38, 26, 46, 20, 32, 42];
  const xs = [14, 30, 44, 22, 38, 8];
  return (
    <svg className="bf-candles" viewBox="0 0 60 80" aria-hidden overflow="visible">
      <ellipse cx={30} cy={76} rx={28} ry={4} fill="#000" opacity={0.6} />
      <path d="M4 74Q30 64 56 74Q30 80 4 74Z" fill="#cfc2a4" opacity={0.5} />
      {Array.from({ length: n }, (_, i) => {
        const h = heights[(i + seed) % heights.length], x = xs[(i + seed) % xs.length], top = 76 - h;
        return (
          <g key={i}>
            <rect x={x - 4} y={top} width={8} height={h} rx={1.5} fill="url(#bn-wax)" />
            <path d={`M${x - 4} ${top + 2}q1 8 2.4 2q0.8 5 2 0`} stroke="#f6eedc" strokeWidth={1.2} fill="none" opacity={0.7} />
            <path d={`M${x} ${top}v-3`} stroke="#1a1208" strokeWidth={0.8} />
            <ellipse className="art-flame" cx={x} cy={top - 7} rx={3.2} ry={7} fill="url(#bn-flame)" style={{ animationDelay: `${-i * 0.37 - seed * 0.2}s` }} />
          </g>
        );
      })}
    </svg>
  );
}
export const Candles = memo(CandlesImpl);
