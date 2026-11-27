// Procedural card art: a class-themed, layered scene with a game-icons.net glyph as the subject.
// Layers (back to front): sky, light source + rays, far silhouette, near skyline, subject glow,
// subject (drop shadow, rim light toward the light source, gradient body), ground, class props,
// fog, particles, vignette. Paint servers are shared (see art/defs.ts) so instances stay light.
import { memo, useId } from 'react';
import type { CardClass } from '../game/types';
import { ICONS } from './icons.generated';
import { PALETTE, seeded } from './theme';
import './art/defs';
import { Celestial, FAR, Foreground, Rays, SKYLINES } from './art/scenes';

interface ArtProps {
  cls: CardClass;
  icon: string;
  seed: string;
  /** 'card' is landscape-ish, 'portrait' is taller (minions / heroes). */
  shape?: 'card' | 'portrait';
  intensity?: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function ArtImpl({ cls, icon, seed, shape = 'card', intensity = 1 }: ArtProps) {
  const pal = PALETTE[cls];
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const rnd = seeded(seed);
  const name = icon.replace(/^gi:/, '');
  const data = ICONS[name];
  const W = 200;
  const H = shape === 'card' ? 150 : 220;
  const iconSize = shape === 'card' ? 96 : 124;
  const cx = W / 2 + (rnd() - 0.5) * 12;
  const cy = shape === 'card' ? 70 : 104;
  const groundY = H - 150;

  // light source, placed away from the subject's centre so the rim light reads
  const lightLeft = rnd() < 0.5;
  const lx = lightLeft ? 22 + rnd() * 40 : W - 22 - rnd() * 40;
  const ly = 16 + rnd() * (shape === 'card' ? 22 : 34);
  const lr = 7 + rnd() * 7;
  const rimDx = lightLeft ? -1.8 : 1.8;
  const farShift = -10 - rnd() * 30;
  const farFlip = rnd() < 0.5;
  const nearShift = -20 - rnd() * 20;

  const particles = Array.from({ length: Math.round(14 * intensity) }, () => ({
    x: rnd() * W, y: rnd() * H, r: 0.5 + rnd() * 1.6, o: 0.3 + rnd() * 0.6, d: 4 + rnd() * 8, delay: -rnd() * 10,
  }));
  const glyphId = `gl${uid}`;
  const body = data?.body ?? '';
  const mainBody = body.replace(/currentColor/g, `url(#bn-ig-${cls})`);
  const scale = data ? iconSize / data.w : 1;
  const place = `translate(${r1(cx - iconSize / 2)} ${r1(cy - iconSize / 2)}) scale(${scale})`;
  const strokeW = 2.2 / scale; // in icon units → ~2.2 viewBox units

  return (
    <svg className="art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      {data && (
        <defs>
          <g id={glyphId} dangerouslySetInnerHTML={{ __html: body }} />
        </defs>
      )}
      <rect width={W} height={H} fill={`url(#bn-sky-${cls})`} />
      <Celestial kind={pal.celestial} cls={cls} pal={pal} x={lx} y={ly} r={lr} sky={pal.sky[0]} />
      <Rays cls={cls} x={lx} y={ly} H={H} rnd={rnd} n={pal.celestial === 'aurora' ? 0 : 4} />

      <g transform={`translate(0 ${groundY - 10})`} opacity={0.55}>
        <path d={FAR[cls]} fill={`url(#bn-far-${cls})`} transform={farFlip ? `translate(${W - farShift} 0) scale(-1.2 1)` : `translate(${farShift} 0) scale(1.2 1)`} />
      </g>
      <g transform={`translate(0 ${groundY + 2}) scale(1 0.92)`} opacity={0.8}>
        <path d={SKYLINES[cls]} fill={pal.dark} transform={`translate(${r1(nearShift)} 6) scale(1.25 1)`} />
      </g>
      <rect y={H * 0.45} width={W} height={H * 0.4} fill={`url(#bn-fog-${cls})`} opacity={0.5} />

      <ellipse cx={cx} cy={cy} rx={iconSize * 0.72} ry={iconSize * 0.6} fill={`url(#bn-glow-${cls})`} />
      {data && (
        <g transform={place}>
          {/* contact shadow */}
          <use href={`#${glyphId}`} style={{ color: '#000' }} opacity={0.6} transform={`translate(${r1(-rimDx * 1.4 / scale)} ${r1(3.2 / scale)})`} />
          {/* soft separation halo */}
          <use href={`#${glyphId}`} style={{ color: pal.main }} stroke={pal.main} strokeWidth={strokeW * 2.4} strokeLinejoin="round" opacity={0.28} />
          {/* rim light from the light source */}
          <use href={`#${glyphId}`} style={{ color: pal.light }} stroke={pal.light} strokeWidth={strokeW * 0.6} strokeLinejoin="round" transform={`translate(${r1(rimDx / scale)} ${r1(-1.4 / scale)})`} />
          <g dangerouslySetInnerHTML={{ __html: mainBody }} />
        </g>
      )}

      <g transform={`translate(0 ${groundY})`}>
        <path d={SKYLINES[cls]} fill={pal.ground} />
      </g>
      <Foreground cls={cls} pal={pal} W={W} H={H} rnd={rnd} />
      <rect y={H * 0.68} width={W} height={H * 0.32} fill={`url(#bn-fog-${cls})`} />
      <ellipse cx={W * (0.3 + rnd() * 0.4)} cy={H - 14} rx={W * 0.55} ry={9} fill={pal.light} opacity={0.06} />
      <g className={`particles p-${pal.particleKind}`}>
        {particles.map((p, i) => (
          <circle
            key={i}
            cx={r1(p.x)}
            cy={r1(p.y)}
            r={r1(p.r)}
            fill={pal.particle}
            opacity={r1(p.o)}
            style={{ animationDuration: `${r1(p.d)}s`, animationDelay: `${r1(p.delay)}s` }}
          />
        ))}
      </g>
      <rect width={W} height={H} fill="url(#bn-vig)" />
    </svg>
  );
}

export const Art = memo(ArtImpl);

export function Glyph({ icon, className, title }: { icon: string; className?: string; title?: string }) {
  const data = ICONS[icon.replace(/^gi:/, '')];
  if (!data) return null;
  return (
    <svg className={className ?? 'glyph'} viewBox={`0 0 ${data.w} ${data.h}`} aria-hidden={!title} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <g dangerouslySetInnerHTML={{ __html: data.body }} />
    </svg>
  );
}
