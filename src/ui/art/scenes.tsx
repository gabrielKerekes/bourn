// Class-specific scenery for procedural card art: skylines, light sources and foreground props.
// Everything is plain SVG (no filters) and seeded so a card always looks the same.
import type { ReactNode } from 'react';
import type { CardClass } from '../../game/types';
import type { Palette } from '../theme';

export const SKYLINES: Record<CardClass, string> = {
  // ash-city spires
  burnwright: 'M0 150V112h10v-14l6-8 6 8v10h14V82l6-12 6 12v28h16V94h14v20h14v-14l6-16 6 16v12h16V78l4-14 4 14v28h16V96h14v16h14V90l6-8 8 8v60Z',
  // shattered plateaus
  oathbound: 'M0 150v-34l28-2 8 8 22-4 6-10h28l6 14h6l6-12 30 2 6 12h4l6-10 44-2v38Z',
  // university domes and towers
  sympathist: 'M0 150v-38h18V98q8-14 16 0v14h20V86l6-10 6 10v26h46V94q12-20 24 0v18h22V90l4-10 4 10v22h28v38Z',
  // tortured void ground
  voidcaller: 'M0 150v-30q18-12 32 2t30-6 32 4 30-4 30 4 30-6 16 0v36Z',
  // pine forest
  wildkin: 'M0 150v-28l8-20 8 20 6-30 9 30 7-18 7 18 8-34 10 34 6-22 7 22 9-28 8 28 6-16 6 16 9-36 10 36 6-20 7 20 8-26 9 26 6-14 6 14V150Z',
  // barrow mounds and leaning crosses
  gravewarden: 'M0 150v-26q25-18 50-2 25-16 50 0 25-18 50 0 25-14 50 2v26ZM44 122v-16h-6v-4h6v-6h4v6h6v4h-6v16ZM146 120l-3-14h-5l-1-4h5l-1-6h4l1 6h5l1 4h-5l3 14Z',
  // brass spires and smokestacks
  artificer: 'M0 150v-36h12V86h6v28h10v-20h14v20h8V70l5-8 5 8v44h18v-30h4v-8h6v8h4v30h16V92h12v22h10V64h6v50h14v-18h14v18h14V98h10v52Z',
  // twin mountain peaks
  lightbearer: 'M0 150v-30l28-24 16 10 30-34 22 22 14-10 30 30 18-14 22 16 20-6v40Z',
  // tangled jungle canopy
  beastbinder: 'M0 150v-28q8-14 18-4 6-18 20-8 10-16 22-2 8-12 18 0 12-20 26-4 10-10 20 2 10-16 24-2 12-10 20 4 8-8 16 2 10-6 16 4v36Z',
  // graveyard hills
  neutral: 'M0 150v-30q40-16 80-4t70-6 50 8v32ZM30 118v-12h-5v-4h5v-6h4v6h5v4h-5v12ZM142 116v-10h-4v-3h4v-5h3v5h4v3h-4v10Z',
};

/** A second, more distant silhouette per class (drawn hazy behind the main skyline). */
export const FAR: Record<CardClass, string> = {
  burnwright: 'M0 150V96l12-6v-18h6v14l14-6 10 8V60h8v30l16-10 14 10V74l10-12 10 12v18l14-8 12 8V70h6v-8h6v26l12-6 14 10v58Z',
  oathbound: 'M0 150V92l18-20 14 8 22-30 18 22 16-12 26 26 20-18 24 16 20-10 22 14v52Z',
  sympathist: 'M0 150V96q14-24 28 0V80h10l4-14 4 14h10v24q20-30 40 0V84l6-14 6 14v22h18q14-22 28 0v-8h12v52Z',
  voidcaller: 'M0 150V100q22-26 46-6 18-32 44-8 20-18 40 0 24-26 46-2 14-10 24 2v64Z',
  wildkin: 'M0 150V104l10-24 10 24 10-40 12 40 10-26 10 26 14-48 14 48 10-30 10 30 12-38 12 38 10-22 10 22 14-44 12 44v46Z',
  gravewarden: 'M0 150V110l16-4 4-26 6 26 22-6 30 10 20-40 6 0 6 40 30-6 24 8 8-30 4 30 24 6v48Z',
  artificer: 'M0 150V98h16V66h6v32h14V80h10v-8h6v8h10v30h16V58l6-10 6 10v40h16V82h20v26h14V70h8v40h22v40Z',
  lightbearer: 'M0 150V102l22-30 20 18 26-44 26 34 18-16 24 28 24-36 22 26 18-10v78Z',
  beastbinder: 'M0 150V106q12-28 26-10 12-30 30-10 14-24 30-4 14-20 30 0 16-28 34-6 16-14 30 4 10-8 20 4v66Z',
  neutral: 'M0 150V108q30-22 62-8 34-28 70-4 30-14 68 4v50Z',
};

const f = (n: number) => Math.round(n * 10) / 10;

// ------------------------------------------------------------------ light sources

export function Celestial({ kind, cls, pal, x, y, r, sky }: { kind: Palette['celestial']; cls: CardClass; pal: Palette; x: number; y: number; r: number; sky: string }) {
  const halo = <circle cx={x} cy={y} r={r * 4.2} fill={`url(#bn-halo-${cls})`} />;
  switch (kind) {
    case 'sun':
      return (<g>{halo}<circle cx={x} cy={y} r={r} fill={pal.glow} opacity={0.7} /><circle cx={x} cy={y} r={r * 0.7} fill={pal.light} opacity={0.55} /></g>);
    case 'moon':
      return (
        <g>{halo}<circle cx={x} cy={y} r={r} fill={pal.light} opacity={0.75} />
          <circle cx={x + r * 0.45} cy={y - r * 0.25} r={r * 0.9} fill={sky} opacity={0.85} /></g>
      );
    case 'eclipse':
      return (
        <g>{halo}<circle cx={x} cy={y} r={r * 1.25} fill={pal.glow} opacity={0.35} />
          <circle cx={x} cy={y} r={r} fill="#08070c" stroke={pal.light} strokeWidth={1.2} opacity={0.95} /></g>
      );
    case 'rift':
      return (
        <g>{halo}
          <path d={`M${x} ${y - r * 2}Q${x + r * 0.9} ${y} ${x} ${y + r * 2}Q${x - r * 0.9} ${y} ${x} ${y - r * 2}Z`} fill={pal.light} opacity={0.5} />
          <path d={`M${x} ${y - r * 1.6}Q${x + r * 0.4} ${y} ${x} ${y + r * 1.6}Q${x - r * 0.4} ${y} ${x} ${y - r * 1.6}Z`} fill="#050207" />
        </g>
      );
    case 'aurora':
      return (
        <g opacity={0.55}>
          <path d={`M-10 ${f(y + 6)}C40 ${f(y - 20)} 80 ${f(y + 22)} 120 ${f(y - 2)}S180 ${f(y - 18)} 210 ${f(y + 4)}`} stroke={pal.glow} strokeWidth={7} fill="none" opacity={0.35} />
          <path d={`M-10 ${f(y + 16)}C50 ${f(y - 6)} 90 ${f(y + 30)} 130 ${f(y + 10)}S180 ${f(y - 4)} 210 ${f(y + 14)}`} stroke={pal.light} strokeWidth={2.5} fill="none" opacity={0.3} />
          <circle cx={x} cy={y} r={r * 0.6} fill={pal.light} opacity={0.6} />
        </g>
      );
    default: // lamp: a warm diffuse source with a bright point
      return (<g>{halo}<circle cx={x} cy={y} r={r * 0.35} fill={pal.light} opacity={0.9} /></g>);
  }
}

export function Rays({ cls, x, y, H, rnd, n }: { cls: CardClass; x: number; y: number; H: number; rnd: () => number; n: number }) {
  return (
    <g style={{ mixBlendMode: 'screen' }}>
      {Array.from({ length: n }, (_, i) => {
        const a = (-0.75 + (i + rnd() * 0.6) / n * 1.5) + Math.PI / 2;
        const w = 0.03 + rnd() * 0.05;
        const L = H * 1.3;
        const x1 = x + Math.cos(a - w) * L, y1 = y + Math.sin(a - w) * L;
        const x2 = x + Math.cos(a + w) * L, y2 = y + Math.sin(a + w) * L;
        return <path key={i} d={`M${f(x)} ${f(y)}L${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}Z`} fill={`url(#bn-ray-${cls})`} opacity={0.5 + rnd() * 0.5} />;
      })}
    </g>
  );
}

// ------------------------------------------------------------------ foreground props

function Candle({ x, y, h, w = 3.4, k }: { x: number; y: number; h: number; w?: number; k: string | number }) {
  return (
    <g key={k}>
      <circle cx={x} cy={y - h - 3} r={9} fill="url(#bn-candleglow)" />
      <rect x={x - w / 2} y={y - h} width={w} height={h} rx={0.8} fill="url(#bn-wax)" />
      <path d={`M${f(x - w / 2)} ${f(y - h + 0.5)}q0.8 3 1.4 0.5`} stroke="#f4ecd8" strokeWidth={0.6} fill="none" opacity={0.8} />
      <ellipse className="art-flame" cx={x} cy={y - h - 2.6} rx={1.4} ry={3} fill="url(#bn-flame)" />
    </g>
  );
}

function gear(cx: number, cy: number, r: number, teeth: number, rot: number) {
  const pts: string[] = [];
  for (let i = 0; i < teeth * 4; i++) {
    const a = rot + (i / (teeth * 4)) * Math.PI * 2;
    const rr = i % 4 < 2 ? r : r * 0.8;
    pts.push(`${f(cx + Math.cos(a) * rr)},${f(cy + Math.sin(a) * rr)}`);
  }
  return pts.join(' ');
}

function deadTree(x: number, y: number, len: number, ang: number, depth: number, rnd: () => number, out: string[]) {
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
  out.push(`M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}`);
  if (depth <= 0) return;
  const n = 2 + (rnd() > 0.6 ? 1 : 0);
  for (let i = 0; i < n; i++) deadTree(x2, y2, len * (0.55 + rnd() * 0.2), ang + (rnd() - 0.5) * 1.3, depth - 1, rnd, out);
}

function tendril(x0: number, y0: number, x1: number, y1: number, bend: number, w: number) {
  // A tapered curve: two cubic sides meeting at the tip.
  const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2;
  return `M${f(x0 - w)} ${f(y0)}Q${f(mx - w * 0.5)} ${f(my)} ${f(x1)} ${f(y1)}Q${f(mx + w * 0.5)} ${f(my)} ${f(x0 + w)} ${f(y0)}Z`;
}

/** Foreground silhouettes that frame the subject. `side` alternates which corner gets the big prop. */
export function Foreground({ cls, pal, W, H, rnd }: { cls: CardClass; pal: Palette; W: number; H: number; rnd: () => number }): ReactNode {
  const left = rnd() < 0.5;
  const sx = (x: number) => (left ? x : W - x); // mirror helper
  const ink = pal.ground;
  switch (cls) {
    case 'burnwright': {
      const chains: ReactNode[] = [];
      const nC = 1 + Math.round(rnd());
      for (let c = 0; c < nC; c++) {
        const x = c === 0 ? sx(14 + rnd() * 16) : W - sx(14 + rnd() * 16);
        const links = 5 + Math.floor(rnd() * 6);
        chains.push(
          <g key={c} stroke={ink} strokeWidth={1.4} fill="none">
            {Array.from({ length: links }, (_, i) => (i % 2 ? <ellipse key={i} cx={x} cy={i * 5 + 2} rx={0.7} ry={2.8} /> : <ellipse key={i} cx={x} cy={i * 5 + 2} rx={1.9} ry={2.9} />))}
            <path d={`M${f(x - 5)} ${links * 5}h10l-2 6h-6Z`} fill={ink} />
            <path d={`M${f(x - 4)} ${links * 5 + 0.5}h8`} stroke={pal.glow} strokeWidth={0.8} opacity={0.9} />
          </g>,
        );
      }
      const bx = sx(30 + rnd() * 10);
      return (
        <g>
          {chains}
          <circle cx={bx} cy={H - 22} r={16} fill="url(#bn-candleglow)" />
          <ellipse className="art-flame" cx={bx} cy={H - 21} rx={5} ry={8} fill="url(#bn-flame)" />
          <path d={`M${bx - 11} ${H - 16}h22l-4 7h-14ZM${bx - 2} ${H - 9}h4l3 9h-10Z`} fill={ink} />
        </g>
      );
    }
    case 'oathbound': {
      const px = sx(16 + rnd() * 12);
      const top = 18 + rnd() * 20;
      const bw = 15 + rnd() * 6;
      const dir = left ? 1 : -1;
      const swords = Array.from({ length: 2 + Math.floor(rnd() * 2) }, (_, i) => {
        const x = W - sx(18 + i * 14 + rnd() * 6);
        const tilt = (rnd() - 0.5) * 24;
        return (
          <g key={i} transform={`rotate(${f(tilt)} ${f(x)} ${H})`}>
            <path d={`M${f(x - 0.9)} ${H}v-22l0.9-3 0.9 3v22Z`} fill={ink} />
            <path d={`M${f(x - 5)} ${H - 20}h10v1.8h-10ZM${f(x - 0.8)} ${H - 26}h1.6v-5h-1.6Z`} fill={ink} />
          </g>
        );
      });
      return (
        <g>
          <path d={`M${f(px)} ${H}V${f(top - 3)}`} stroke={ink} strokeWidth={1.8} />
          <path d={`M${f(px)} ${f(top)}h${f(bw * dir)}v${f(bw * 1.7)}l${f(-bw * 0.25 * dir)} -5 ${f(-bw * 0.25 * dir)} 7 ${f(-bw * 0.25 * dir)} -6 ${f(-bw * 0.25 * dir)} 5Z`} fill={ink} />
          <path d={`M${f(px + 3 * dir)} ${f(top + 3)}h${f((bw - 6) * dir)}`} stroke={pal.main} strokeWidth={1} opacity={0.6} />
          {swords}
        </g>
      );
    }
    case 'sympathist': {
      const threads = Array.from({ length: 3 + Math.floor(rnd() * 2) }, (_, i) => {
        const y0 = rnd() * H * 0.7, y1 = rnd() * H * 0.9;
        const sag = 6 + rnd() * 14;
        return (
          <g key={i}>
            <path d={`M-4 ${f(y0)}Q${W / 2} ${f((y0 + y1) / 2 + sag)} ${W + 4} ${f(y1)}`} stroke={pal.light} strokeWidth={0.5} fill="none" opacity={0.28} />
            <circle cx={rnd() * W} cy={f((y0 + y1) / 2 + sag * 0.6)} r={0.9} fill={pal.glow} opacity={0.8} />
          </g>
        );
      });
      const cx = sx(26);
      return (
        <g>
          {threads}
          <g stroke={ink} strokeWidth={1.6} fill="none">
            <path d={`M${cx - 12} 10h24M${cx} 4v12`} />
            <path d={`M${cx - 12} 10L${cx - 8} 46M${cx + 12} 10L${cx + 7} 48M${cx} 16v20`} strokeWidth={0.5} stroke={pal.light} opacity={0.5} />
          </g>
        </g>
      );
    }
    case 'voidcaller': {
      const t1 = tendril(sx(4), H + 4, sx(30 + rnd() * 18), H - 60 - rnd() * 30, (left ? -1 : 1) * (14 + rnd() * 10), 7);
      const t2 = tendril(W - sx(10), H + 4, W - sx(28 + rnd() * 10), H - 34 - rnd() * 20, (left ? 1 : -1) * 10, 5);
      const shards = Array.from({ length: 4 }, (_, i) => {
        const x = 20 + rnd() * (W - 40), y = 10 + rnd() * H * 0.5, s = 2 + rnd() * 3;
        return <path key={i} d={`M${f(x)} ${f(y - s)}l${f(s * 0.6)} ${f(s)} ${f(-s * 0.6)} ${f(s)} ${f(-s * 0.6)} ${f(-s)}Z`} fill={pal.main} opacity={0.35 + rnd() * 0.3} />;
      });
      return (
        <g>
          {shards}
          <path d={t1} fill={ink} stroke={pal.main} strokeWidth={0.6} strokeOpacity={0.5} />
          <path d={t2} fill={ink} stroke={pal.main} strokeWidth={0.5} strokeOpacity={0.4} />
        </g>
      );
    }
    case 'wildkin': {
      // a pine bough hanging in from a top corner + snow drifts
      const x0 = left ? -6 : W + 6;
      const dir = left ? 1 : -1;
      const len = 50 + rnd() * 30;
      const y0 = 4 + rnd() * 10;
      const needles: string[] = [];
      for (let i = 0; i < 16; i++) {
        const t = i / 16;
        const x = x0 + dir * len * t, y = y0 + t * t * 18;
        const l = 9 * (1 - t) + 3;
        needles.push(`M${f(x)} ${f(y)}l${f(dir * l * 0.5)} ${f(l)}M${f(x)} ${f(y)}l${f(dir * l * 0.6)} ${f(-l * 0.5)}`);
      }
      return (
        <g>
          <path d={`M${x0} ${y0}Q${f(x0 + dir * len * 0.5)} ${f(y0 + 2)} ${f(x0 + dir * len)} ${f(y0 + 18)}`} stroke={ink} strokeWidth={2.2} fill="none" />
          <path d={needles.join('')} stroke={ink} strokeWidth={1.1} />
          <path d={`M0 ${H}v-8q${W * 0.25} -10 ${W * 0.5} -2t${W * 0.5} -4V${H}Z`} fill={pal.light} opacity={0.14} />
        </g>
      );
    }
    case 'gravewarden': {
      const stones = Array.from({ length: 2 + Math.floor(rnd() * 2) }, (_, i) => {
        const x = W - sx(16 + i * 20 + rnd() * 8), w = 9 + rnd() * 5, h = 12 + rnd() * 9;
        const tilt = (rnd() - 0.5) * 16;
        return (
          <path key={i} transform={`rotate(${f(tilt)} ${f(x)} ${H})`} d={`M${f(x - w / 2)} ${H + 2}V${f(H - h + w / 2)}a${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(w)} 0V${H + 2}Z`} fill={ink} stroke={pal.main} strokeWidth={0.4} strokeOpacity={0.4} />
        );
      });
      const branches: string[] = [];
      deadTree(sx(12), H, 26 + rnd() * 8, -Math.PI / 2 + (left ? 0.15 : -0.15), 4, rnd, branches);
      return (
        <g>
          <path d={branches.join('')} stroke={ink} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          {stones}
        </g>
      );
    }
    case 'artificer': {
      const gx = sx(14), gy = H - 12, r = 18 + rnd() * 6;
      const rot = rnd() * 3;
      const px = W - sx(10);
      return (
        <g>
          <polygon points={gear(gx, gy, r, 9, rot)} fill={ink} />
          <circle cx={gx} cy={gy} r={r * 0.35} fill="none" stroke={pal.main} strokeWidth={1} opacity={0.5} />
          <polygon points={gear(sx(14 + r * 1.55), gy - r * 0.55, r * 0.55, 7, -rot)} fill={ink} />
          <path d={`M${f(px)} -2V${f(H * 0.45)}q0 8 ${left ? -8 : 8} 8H${f(px + (left ? -26 : 26))}`} stroke={ink} strokeWidth={5} fill="none" />
          <path d={`M${f(px - 4)} ${f(H * 0.22)}h8M${f(px - 4)} ${f(H * 0.4)}h8`} stroke={ink} strokeWidth={9} strokeOpacity={0.9} />
          <circle cx={px} cy={H * 0.3} r={3} fill={pal.glow} opacity={0.8} />
          <circle cx={px} cy={H * 0.3} r={8} fill={pal.glow} opacity={0.12} />
        </g>
      );
    }
    case 'lightbearer': {
      const n = 3 + Math.floor(rnd() * 3);
      const base = sx(12);
      const dir = left ? 1 : -1;
      const n2 = 2 + Math.floor(rnd() * 2);
      return (
        <g>
          {Array.from({ length: n }, (_, i) => <Candle key={i} k={i} x={base + dir * i * 6.5} y={H - 2 - (i % 2) * 2} h={10 + rnd() * 16} />)}
          {Array.from({ length: n2 }, (_, i) => <Candle key={`b${i}`} k={`b${i}`} x={W - base - dir * i * 6.5} y={H - 2} h={6 + rnd() * 10} w={3} />)}
        </g>
      );
    }
    case 'beastbinder': {
      const blades: string[] = [];
      for (let i = 0; i < 26; i++) {
        const x = rnd() * W, h = 8 + rnd() * 22, lean = (rnd() - 0.5) * 12;
        blades.push(`M${f(x - 1.6)} ${H}Q${f(x + lean * 0.3)} ${f(H - h * 0.5)} ${f(x + lean)} ${f(H - h)}Q${f(x + lean * 0.3 + 1)} ${f(H - h * 0.5)} ${f(x + 1.6)} ${H}Z`);
      }
      const cx = 40 + rnd() * 120, cy = 14 + rnd() * 20;
      return (
        <g>
          <g stroke={pal.light} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.18}>
            {[0, 1, 2].map((i) => <path key={i} d={`M${f(cx - 16 + i * 7)} ${f(cy - 10)}q6 14 ${f(14 + i)} 28`} />)}
          </g>
          <path d={blades.join('')} fill={ink} />
        </g>
      );
    }
    default: {
      const branches: string[] = [];
      deadTree(sx(-2), 8 + rnd() * 12, 30, left ? 0.25 : Math.PI - 0.25, 3, rnd, branches);
      const lx = sx(30 + rnd() * 16), ly = 28 + rnd() * 12;
      return (
        <g>
          <path d={branches.join('')} stroke={ink} strokeWidth={1.8} strokeLinecap="round" fill="none" />
          <path d={`M${f(lx)} ${f(ly - 14)}v8`} stroke={ink} strokeWidth={0.7} />
          <circle cx={lx} cy={ly} r={11} fill="url(#bn-candleglow)" />
          <path d={`M${f(lx - 3)} ${f(ly - 6)}h6l1.5 3v6l-1.5 3h-6l-1.5-3v-6Z`} fill={ink} />
          <ellipse className="art-flame" cx={lx} cy={ly} rx={1.6} ry={2.6} fill="url(#bn-flame)" />
        </g>
      );
    }
  }
}
