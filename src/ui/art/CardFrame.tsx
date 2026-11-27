// The card frame: blackened iron (common), blued steel (rare), witch-bronze (epic) or gilt (legendary),
// with a gothic lancet window for minions and a cut-corner reliquary window for spells.
// Drawn in a 240×336 unit space (20 units = 1em of card font-size).
import { memo, type ReactNode } from 'react';
import type { CardClass, Rarity } from '../../game/types';
import { ICONS } from '../icons.generated';
import { PALETTE, type OrnamentKind } from '../theme';
import './defs';

export const FW = 240;
export const FH = 336;
/** The art box (where .card-art sits), in frame units. */
const AX0 = 12, AY0 = 12, AX1 = 228, AY1 = 174;

type Pt = [number, number];
const r = (n: number) => Math.round(n * 100) / 100;

function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

/** Pointed (lancet) arch inside the box, springing `spring` units below the top. */
function arch(x0: number, y0: number, x1: number, y1: number, spring: number): Pt[] {
  const mid = (x0 + x1) / 2, ys = y0 + spring, w = mid - x0;
  const left = cubic([x0, ys], [x0, y0 + spring * 0.35], [mid - w * 0.36, y0 + spring * 0.2], [mid, y0], 12);
  const right = cubic([mid, y0], [mid + w * 0.36, y0 + spring * 0.2], [x1, y0 + spring * 0.35], [x1, ys], 12);
  return [[x0, y1], [x0, ys], ...left, ...right, [x1, y1]];
}

/** Cut-corner (reliquary) window. */
function octo(x0: number, y0: number, x1: number, y1: number, top: number, bot: number): Pt[] {
  return [[x0, y0 + top], [x0 + top, y0], [x1 - top, y0], [x1, y0 + top], [x1, y1 - bot], [x1 - bot, y1], [x0 + bot, y1], [x0, y1 - bot]];
}

const windowPts = (kind: 'minion' | 'spell', grow = 0): Pt[] =>
  kind === 'minion'
    ? arch(AX0 - grow, AY0 - grow, AX1 + grow, AY1 + grow, 64)
    : octo(AX0 - grow, AY0 - grow, AX1 + grow, AY1 + grow, 30 + grow * 0.4, 10 + grow * 0.4);

const toPath = (pts: Pt[]) => `M${pts.map(([x, y]) => `${r(x)} ${r(y)}`).join('L')}Z`;
const toClip = (pts: Pt[]) =>
  `polygon(${pts.map(([x, y]) => `${r(((x - AX0) / (AX1 - AX0)) * 100)}% ${r(((y - AY0) / (AY1 - AY0)) * 100)}%`).join(', ')})`;

/** CSS clip-path for the .card-art box. */
export const ART_CLIP = { minion: toClip(windowPts('minion')), spell: toClip(windowPts('spell')) };
const WIN = { minion: toPath(windowPts('minion')), spell: toPath(windowPts('spell')) };
const RIM = { minion: toPath(windowPts('minion', 3.5)), spell: toPath(windowPts('spell', 3.5)) };

const chamfer = (x0: number, y0: number, x1: number, y1: number, c: number) => toPath(octo(x0, y0, x1, y1, c, c));
const OUTER = chamfer(0.75, 0.75, FW - 0.75, FH - 0.75, 10);
const PLATE = chamfer(6, 6, FW - 6, FH - 6, 7);

// ------------------------------------------------------------------ spandrel ornaments
// Drawn for the top-left spandrel in a 0..1 space (corner at 0,0); mirrored for the right.

const ORN: Record<OrnamentKind, ReactNode> = {
  spikes: (
    <g>
      <path d="M0.02 0.02L0.9 0.1L0.22 0.2ZM0.02 0.02L0.1 0.9L0.2 0.22ZM0.02 0.02L0.62 0.5L0.5 0.62Z" />
      <circle cx="0.2" cy="0.2" r="0.07" className="orn-glow" />
    </g>
  ),
  plates: (
    <g>
      <path d="M0 0.75A0.75 0.75 0 0 0 0.75 0L0.6 0A0.6 0.6 0 0 1 0 0.6Z" />
      <path d="M0 0.45A0.45 0.45 0 0 0 0.45 0L0.32 0A0.32 0.32 0 0 1 0 0.32Z" />
      <circle cx="0.12" cy="0.12" r="0.07" className="orn-rivet" />
    </g>
  ),
  threads: (
    <g>
      <path d="M0.04 0.04L0.9 0.16M0.04 0.04L0.16 0.9M0.04 0.04L0.6 0.6M0.3 0.08Q0.35 0.35 0.08 0.3" strokeWidth="0.06" fill="none" className="orn-line" />
      <circle cx="0.58" cy="0.58" r="0.07" /><circle cx="0.88" cy="0.16" r="0.05" /><circle cx="0.16" cy="0.88" r="0.05" />
    </g>
  ),
  tendrils: (
    <g>
      <path d="M0 0.05C0.5 0 0.8 0.3 0.6 0.5C0.45 0.65 0.3 0.45 0.45 0.38C0.55 0.34 0.56 0.46 0.5 0.46C0.62 0.3 0.4 0.12 0 0.18Z" />
      <path d="M0.05 0C0 0.5 0.3 0.8 0.42 0.62C0.2 0.7 0.16 0.35 0.18 0Z" />
    </g>
  ),
  leaves: (
    <g>
      <path d="M0.02 0.02Q0.6 0.02 0.85 0.22Q0.45 0.4 0.02 0.02Z" />
      <path d="M0.02 0.02Q0.02 0.6 0.22 0.85Q0.4 0.45 0.02 0.02Z" />
      <path d="M0.02 0.02L0.6 0.6" strokeWidth="0.07" className="orn-line" fill="none" />
    </g>
  ),
  bones: (
    <g>
      <path d="M0.12 0.2L0.62 0.7M0.2 0.12L0.7 0.62" strokeWidth="0.09" strokeLinecap="round" className="orn-line" fill="none" />
      <circle cx="0.12" cy="0.1" r="0.08" /><circle cx="0.08" cy="0.18" r="0.08" /><circle cx="0.7" cy="0.68" r="0.08" /><circle cx="0.64" cy="0.74" r="0.08" />
    </g>
  ),
  gears: (
    <g>
      <path d="M0 0.62L0.1 0.62L0.12 0.52L0.24 0.48L0.3 0.56L0.4 0.5L0.36 0.4L0.44 0.3L0.54 0.34L0.6 0.24L0.52 0.18L0.56 0.06L0.64 0.04L0.64 0L0 0Z" />
      <circle cx="0.16" cy="0.16" r="0.07" className="orn-rivet" />
    </g>
  ),
  rays: (
    <g>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * (Math.PI / 2);
        const L = i % 2 ? 0.55 : 0.85;
        return <path key={i} d={`M0.02 0.02L${r(Math.cos(a - 0.08) * L)} ${r(Math.sin(a - 0.08) * L)}L${r(Math.cos(a + 0.08) * L)} ${r(Math.sin(a + 0.08) * L)}Z`} />;
      })}
      <circle cx="0.02" cy="0.02" r="0.22" />
    </g>
  ),
  claws: (
    <g>
      <path d="M0.1 0.02Q0.5 0.25 0.62 0.7Q0.38 0.3 0.04 0.12Z" />
      <path d="M0.3 0.02Q0.66 0.2 0.8 0.5Q0.55 0.22 0.22 0.1Z" />
      <path d="M0.02 0.3Q0.2 0.66 0.5 0.8Q0.22 0.55 0.1 0.22Z" />
    </g>
  ),
  plain: (
    <g>
      <path d="M0 0.55A0.55 0.55 0 0 0 0.55 0L0.46 0A0.46 0.46 0 0 1 0 0.46Z" />
      <circle cx="0.16" cy="0.16" r="0.08" className="orn-rivet" />
    </g>
  ),
};

function Emblem({ icon, x, y, size, fill }: { icon: string; x: number; y: number; size: number; fill: string }) {
  const d = ICONS[icon.replace(/^gi:/, '')];
  if (!d) return null;
  return (
    <svg x={x - size / 2} y={y - size / 2} width={size} height={size} viewBox={`0 0 ${d.w} ${d.h}`} style={{ color: fill }} overflow="visible">
      <g dangerouslySetInnerHTML={{ __html: d.body }} />
    </svg>
  );
}

interface FrameProps { cls: CardClass; rarity: Rarity; kind: 'minion' | 'spell' }

/** Back layer: frame body, spandrel ornaments, text box, type plaque. */
function FrameBackImpl({ cls, rarity, kind }: FrameProps) {
  const pal = PALETTE[cls];
  const minion = kind === 'minion';
  const sp = minion ? 58 : 30; // spandrel ornament scale
  return (
    <svg className="card-frame" viewBox={`0 0 ${FW} ${FH}`} aria-hidden>
      <path d={OUTER} fill={`url(#bn-metal-${rarity})`} stroke="#060504" strokeWidth={1.5} />
      <path d={PLATE} fill={minion ? 'url(#bn-slab)' : pal.dark} stroke="#050404" strokeWidth={1.2} />
      {!minion && <path d={PLATE} fill="url(#bn-slab)" opacity={0.55} />}
      <path d={chamfer(9, 9, FW - 9, FH - 9, 5)} fill="none" stroke={pal.trim} strokeWidth={1} opacity={0.65} />
      {/* spandrels: class enamel behind the ornaments (the art covers the window itself) */}
      <rect x={AX0} y={AY0} width={AX1 - AX0} height={minion ? 70 : 34} fill={`url(#bn-enamel-${cls})`} opacity={0.45} />
      <rect x={AX0} y={AY0} width={AX1 - AX0} height={minion ? 70 : 34} fill="url(#bn-slab)" opacity={0.45} />
      {/* spandrel ornaments */}
      <g className={`orn orn-${pal.ornament}`} fill={`url(#bn-trim-${cls})`} stroke={`url(#bn-trim-${cls})`} strokeWidth={0}>
        <g transform={`translate(${AX0 + 1} ${AY0 + 1}) scale(${sp})`}>{ORN[pal.ornament]}</g>
        <g transform={`translate(${AX1 - 1} ${AY0 + 1}) scale(${-sp} ${sp})`}>{ORN[pal.ornament]}</g>
      </g>
      {/* text box */}
      {minion ? (
        <g>
          <path d={chamfer(16, 200, FW - 16, 312, 9)} fill="#0d0b09" stroke={pal.trim} strokeWidth={1.4} strokeOpacity={0.75} />
          <path d={chamfer(19, 203, FW - 19, 309, 7)} fill="url(#bn-slab)" opacity={0.9} />
        </g>
      ) : (
        <g>
          <path d="M24 206H216V306H24Z" fill="url(#bn-vellum)" />
          <path d="M24 206H216V306H24Z" fill="none" stroke="#3a2a16" strokeWidth={1.2} />
          <rect x={16} y={200} width={FW - 32} height={9} rx={4.5} fill="url(#bn-ribbon)" stroke="#120a05" strokeWidth={1} />
          <rect x={16} y={302} width={FW - 32} height={9} rx={4.5} fill="url(#bn-ribbon)" stroke="#120a05" strokeWidth={1} />
          <path d="M22 203.5H218M22 305.5H218" stroke="#c08a5a" strokeWidth={0.8} opacity={0.5} />
        </g>
      )}
      {/* type plaque */}
      <path d="M62 314H178L170 330H70Z" fill="url(#bn-bar)" stroke={`url(#bn-edge-${rarity})`} strokeWidth={1} />
    </svg>
  );
}

/** Front layer, above the art: window rim, name banner, crest. */
function FrameFrontImpl({ cls, rarity, kind }: FrameProps) {
  const pal = PALETTE[cls];
  const minion = kind === 'minion';
  const legendary = rarity === 'legendary';
  return (
    <svg className="card-ornament" viewBox={`0 0 ${FW} ${FH}`} aria-hidden overflow="visible">
      <path d={RIM[kind]} fill="none" stroke="#070605" strokeWidth={7} />
      <path d={RIM[kind]} fill="none" stroke={`url(#bn-metal-${rarity})`} strokeWidth={4.6} />
      <path d={WIN[kind]} fill="none" stroke="#000" strokeWidth={1} opacity={0.8} />
      {/* name banner */}
      {minion ? (
        <g>
          <path d="M4 172L16 165H224L236 172V191L224 198H16L4 191Z" fill="#070605" />
          <path d="M6 172.5L17 166.5H223L234 172.5V190.5L223 196.5H17L6 190.5Z" fill="url(#bn-bar)" stroke={`url(#bn-edge-${rarity})`} strokeWidth={1.3} />
          <path d="M18 169H222" stroke="#fff" strokeOpacity={0.12} strokeWidth={1} />
          <circle cx={12} cy={181.5} r={2.6} fill="url(#bn-rivet)" /><circle cx={228} cy={181.5} r={2.6} fill="url(#bn-rivet)" />
        </g>
      ) : (
        <g>
          <path d="M-2 174H26V200H-2L8 187Z" fill="url(#bn-ribbon)" stroke="#0e0703" strokeWidth={1} />
          <path d="M242 174H214V200H242L232 187Z" fill="url(#bn-ribbon)" stroke="#0e0703" strokeWidth={1} />
          <path d="M14 169Q120 160 226 169V194Q120 185 14 194Z" fill="url(#bn-ribbon)" stroke={`url(#bn-edge-${rarity})`} strokeWidth={1.2} />
          <path d="M18 172.5Q120 164 222 172.5" stroke={pal.main} strokeOpacity={0.55} strokeWidth={0.8} fill="none" />
        </g>
      )}
      {/* class crest */}
      <g>
        {legendary && (
          <g className="crest-legend">
            <path d="M120 12C102 2 84 4 62 18C80 10 94 12 104 22Z M120 12C138 2 156 4 178 18C160 10 146 12 136 22Z" fill="url(#bn-metal-legendary)" stroke="#2a1606" strokeWidth={0.8} />
            <circle cx={120} cy={-6} r={12} fill="url(#bn-candleglow)" />
            <ellipse className="art-flame crest-flame" cx={120} cy={-7} rx={3.6} ry={7.5} fill="url(#bn-flame)" />
          </g>
        )}
        {rarity === 'epic' && <path d="M84 15L104 9L104 21ZM156 15L136 9L136 21Z" fill="url(#bn-metal-epic)" stroke="#12081a" strokeWidth={0.8} />}
        {rarity === 'rare' && <path d="M92 15L104 11.5L104 18.5ZM148 15L136 11.5L136 18.5Z" fill="url(#bn-metal-rare)" stroke="#0a1018" strokeWidth={0.8} />}
        <path d="M100 6H140L134 14H106Z" fill="#070605" />
        <path d="M101.5 7H138.5L133.5 12.5H106.5Z" fill={`url(#bn-metal-${rarity})`} />
        <circle cx={120} cy={15} r={16.5} fill="#070605" />
        <circle cx={120} cy={15} r={15} fill={`url(#bn-metal-${rarity})`} />
        <circle cx={120} cy={15} r={11.5} fill={`url(#bn-enamel-${cls})`} stroke="#0a0806" strokeWidth={1} />
        <Emblem icon={pal.emblem} x={120} y={15} size={15.5} fill={pal.light} />
      </g>
    </svg>
  );
}

export const FrameBack = memo(FrameBackImpl);
export const FrameFront = memo(FrameFrontImpl);
