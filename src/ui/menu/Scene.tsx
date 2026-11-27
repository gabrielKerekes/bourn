// The broken-world backdrop behind every menu screen: layered parallax SVG
// landscape, a tear of pale light in the sky (the Thinning Edge), drifting fog,
// rising embers, falling ash and a candle on the foreground rock.
import { memo, useEffect, useRef } from 'react';
import { seeded } from '../theme';

const W = 1600;
const H = 900;

const rnd = seeded('bourn-title-scene');
const r = (a: number, b: number) => a + rnd() * (b - a);

// ---- procedural geometry, built once at module load ------------------------

const STARS = Array.from({ length: 90 }, () => ({ x: r(0, W), y: r(0, 470), s: r(0.5, 1.7), o: r(0.2, 0.8), d: r(2, 7) }));

function ridge(y0: number, amp: number, step: number, jag: number) {
  let d = `M0 ${H}V${y0}`;
  for (let x = 0; x <= W + step; x += step) d += `L${x.toFixed(0)} ${(y0 - Math.abs(Math.sin(x * 0.0037 + 1.3)) * amp - r(0, jag)).toFixed(0)}`;
  return d + `V${H}Z`;
}
const FAR_RANGE = ridge(610, 150, 34, 46);
const MID_HILLS = ridge(720, 40, 60, 14);

// a jagged vertical tear in the sky
const [RIFT, RIFT_TEAR] = (() => {
  const mid: [number, number][] = [];
  let x = 1170;
  for (let y = 40; y <= 580; y += 22) { x += r(-14, 12); mid.push([x, y]); }
  const n = mid.length - 1;
  const half = mid.map((_, i) => Math.pow(Math.sin((Math.PI * i) / n), 1.4) * (30 + r(-6, 6)));
  const left = mid.map(([mx, y], i) => `${(mx - half[i]).toFixed(1)} ${y}`);
  const right = mid.map(([mx, y], i) => `${(mx + half[i] * 0.7).toFixed(1)} ${y + 6}`).reverse();
  return ['M' + mid.map(([mx, y]) => `${mx.toFixed(1)} ${y}`).join('L'), 'M' + [...left, ...right].join('L') + 'Z'];
})();
const RIFT_BRANCHES = [
  'M1160 190l-38 30-20 42', 'M1150 330l44 22 18 40', 'M1140 470l-30 24-8 36', 'M1166 110l26 -22 30 -6',
];

// floating fragments of broken land drifting towards the tear
const SHARDS = [
  { x: 1000, y: 400, w: 96, h: 80 }, { x: 1310, y: 320, w: 70, h: 58 }, { x: 1060, y: 220, w: 40, h: 34 },
  { x: 1390, y: 470, w: 54, h: 46 }, { x: 1250, y: 170, w: 28, h: 24 }, { x: 930, y: 280, w: 24, h: 20 }, { x: 1200, y: 520, w: 34, h: 28 },
].map((s, i) => {
  const { x, y, w, h } = s;
  const d = `M${x - w / 2} ${y}L${x - w * 0.2} ${y - h * 0.12}L${x + w * 0.15} ${y - h * 0.06}L${x + w / 2} ${y - h * 0.1}` +
    `L${x + w * 0.34} ${y + h * 0.36}L${x + w * 0.08} ${y + h}L${x - w * 0.16} ${y + h * 0.5}L${x - w * 0.42} ${y + h * 0.3}Z`;
  // a little ruin on the bigger shards
  const ruin = w > 60 ? `M${x - w * 0.1} ${y - h * 0.08}v${-h * 0.42}h${w * 0.08}v${h * 0.18}h${w * 0.05}v${h * 0.24}Z` : '';
  return { d, ruin, delay: -i * 1.9, dur: 7 + (i % 3) * 2 };
});

// ruined city silhouette on the middle ridge
const TOWERS = (() => {
  const out: { d: string; lights: { x: number; y: number; d: number }[] }[] = [];
  let x = 20;
  while (x < W) {
    const w = r(14, 42);
    const base = 700 - Math.abs(Math.sin(x * 0.0037 + 1.3)) * 30;
    const h = rnd() < 0.18 ? r(140, 230) : r(36, 120);
    const top = rnd();
    let d = `M${x} ${base}V${base - h}`;
    if (top < 0.35) d += `L${x + w / 2} ${base - h - w * 1.3}L${x + w} ${base - h}`;
    else if (top < 0.7) d += `l${w * 0.3} ${-r(6, 22)}l${w * 0.25} ${r(10, 26)}l${w * 0.2} ${-r(4, 18)}L${x + w} ${base - h + r(0, 14)}`;
    else d += `h${w}`;
    d += `V${base}Z`;
    const lights = Array.from({ length: rnd() < 0.5 ? Math.floor(r(1, 3)) : 0 }, () => ({ x: x + r(3, w - 6), y: base - r(10, h - 6), d: r(-6, 0) }));
    out.push({ d, lights });
    x += w + r(4, 60);
  }
  return out;
})();

const ASH = Array.from({ length: 34 }, (_, i) => ({ left: (i * 61) % 100, delay: -((i * 2.3) % 16), dur: 12 + (i % 6) * 2.5, size: 0.18 + (i % 4) * 0.08 }));
const EMBERS = Array.from({ length: 26 }, (_, i) => ({ left: 40 + ((i * 37) % 60), delay: -((i * 1.7) % 12), dur: 9 + (i % 5) * 2 }));

// ---- components ------------------------------------------------------------

/** A flickering candle flame, drawn in SVG. Used in the logo, the scene and waiting states. */
export function Flame({ className = '', ...pos }: { className?: string; x?: number; y?: number; width?: number; height?: number }) {
  return (
    <svg className={`candle-flame ${className}`} viewBox="0 0 40 80" aria-hidden {...pos}>
      <defs>
        <radialGradient id="flame-halo" cx="0.5" cy="0.62" r="0.5">
          <stop offset="0" stopColor="#ffb35a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff6a20" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="flame-outer" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff5a1a" />
          <stop offset="0.6" stopColor="#ffa040" />
          <stop offset="1" stopColor="#ffd890" stopOpacity="0.6" />
        </linearGradient>
      </defs>
      <ellipse className="candle-flame-halo" cx="20" cy="50" rx="20" ry="30" fill="url(#flame-halo)" />
      <g className="candle-flame-body">
        <path d="M20 8C24 22 31 30 31 46a11 11 0 0 1-22 0C9 32 17 24 20 8Z" fill="url(#flame-outer)" />
        <path d="M20 28c2 8 6 12 6 19a6 6 0 0 1-12 0c0-7 4-11 6-19Z" fill="#fff1cc" />
        <ellipse cx="20" cy="54" rx="3.4" ry="4" fill="#6fa0ff" opacity="0.55" />
      </g>
    </svg>
  );
}

function SceneImpl({ mode }: { mode: 'title' | 'dim' }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--mx', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty('--my', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
      });
    };
    addEventListener('pointermove', onMove);
    return () => { removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); };
  }, []);

  const svg = (cls: string, children: React.ReactNode, vw = W) => (
    <div className={`ms-layer ${cls}`}>
      <svg viewBox={`0 0 ${vw} ${H}`} preserveAspectRatio="xMidYMax slice">{children}</svg>
    </div>
  );

  return (
    <div ref={root} className={`menu-scene menu-scene-${mode}`} aria-hidden>
      {svg('l-sky', <>
        <defs>
          <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#07060b" />
            <stop offset="0.45" stopColor="#15111c" />
            <stop offset="0.72" stopColor="#2b1a1a" />
            <stop offset="0.86" stopColor="#4a2414" />
            <stop offset="1" stopColor="#120a08" />
          </linearGradient>
          <radialGradient id="sc-rift-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#bcc8ff" stopOpacity="0.32" />
            <stop offset="0.4" stopColor="#7b6cc8" stopOpacity="0.12" />
            <stop offset="1" stopColor="#3a2a60" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sc-moon" cx="0.42" cy="0.4" r="0.6">
            <stop offset="0" stopColor="#e9dfc8" />
            <stop offset="1" stopColor="#8c7f6a" />
          </radialGradient>
          <radialGradient id="sc-moon-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.35" stopColor="#d8c8a6" stopOpacity="0.1" />
            <stop offset="1" stopColor="#d8c8a6" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="sc-shard" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b3552" />
            <stop offset="0.25" stopColor="#1c1826" />
            <stop offset="1" stopColor="#0c0a10" />
          </linearGradient>
          <linearGradient id="sc-tear" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#d8dcff" />
            <stop offset="1" stopColor="#8a7cd8" />
          </linearGradient>
          <filter id="sc-blur-l" filterUnits="userSpaceOnUse" x="-200" y="-200" width="2000" height="1300"><feGaussianBlur stdDeviation="18" /></filter>
          <filter id="sc-blur-s" filterUnits="userSpaceOnUse" x="-200" y="-200" width="2000" height="1300"><feGaussianBlur stdDeviation="4" /></filter>
        </defs>
        <rect width={W} height={H} fill="url(#sc-sky)" />
        {/* eclipsed moon */}
        <circle cx="330" cy="200" r="74" fill="url(#sc-moon)" opacity="0.5" />
        <circle cx="352" cy="190" r="70" fill="#0c0a10" opacity="0.9" />
        <circle cx="330" cy="200" r="190" fill="url(#sc-moon-halo)" />
        {/* horizon glow of the burning cities */}
        <ellipse cx="560" cy="700" rx="700" ry="140" fill="#ff6a20" opacity="0.13" filter="url(#sc-blur-l)" />
      </>)}

      {svg('l-stars', <>
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#e8e0ff" opacity={s.o} className={i % 3 ? 'star' : 'star twinkle'} />
        ))}
      </>)}

      {svg('l-rift', <>
        {/* the rift */}
        <g>
          <ellipse cx="1150" cy="320" rx="300" ry="330" fill="url(#sc-rift-halo)" />
          <path d={RIFT} stroke="#8f9cff" strokeWidth="90" fill="none" opacity="0.45" filter="url(#sc-blur-l)" />
          <path d={RIFT_TEAR} fill="#c9d2ff" opacity="0.7" filter="url(#sc-blur-s)" />
          <path d={RIFT_TEAR} fill="url(#sc-tear)" />
          {RIFT_BRANCHES.map((d, i) => <path key={i} d={d} stroke="#c8d2ff" strokeWidth="2" fill="none" opacity="0.55" />)}
          <path d={RIFT} stroke="#2a1f4a" strokeWidth="2" fill="none" opacity="0.35" />
        </g>
      </>)}

      {svg('l-far', <>
        <path d={FAR_RANGE} fill="#191520" />
        <path d={FAR_RANGE} fill="#0b0a10" opacity="0.55" transform="translate(0 30)" />
        {SHARDS.map((s, i) => (
          <g key={i} className="shard" style={{ animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }}>
            {s.ruin && <path d={s.ruin} fill="#1a1622" />}
            <path d={s.d} fill="url(#sc-shard)" />
          </g>
        ))}
      </>)}

      {svg('l-fog1 fog', <>
        <defs><filter id="sc-fog" filterUnits="userSpaceOnUse" x="-200" y="300" width="3600" height="700"><feGaussianBlur stdDeviation="26" /></filter></defs>
        <g filter="url(#sc-fog)" fill="#6c6070" opacity="0.28">
          {[0, W].map((ox) => <g key={ox} transform={`translate(${ox} 0)`}>
            <ellipse cx="200" cy="640" rx="320" ry="40" /><ellipse cx="760" cy="660" rx="380" ry="34" /><ellipse cx="1300" cy="630" rx="300" ry="44" />
          </g>)}
        </g>
      </>, W * 2)}

      {svg('l-mid', <>
        <path d={MID_HILLS} fill="#0f0c11" />
        {TOWERS.map((t, i) => (
          <g key={i}>
            <path d={t.d} fill="#0f0c11" />
            {t.lights.map((l, j) => <rect key={j} className="window" x={l.x} y={l.y} width="3" height="4" fill="#ffae55" style={{ animationDelay: `${l.d}s` }} />)}
          </g>
        ))}
      </>)}

      {svg('l-fog2 fog', <>
        <g filter="url(#sc-fog)" fill="#5a4c52" opacity="0.32">
          {[0, W].map((ox) => <g key={ox} transform={`translate(${ox} 0)`}>
            <ellipse cx="420" cy="760" rx="420" ry="46" /><ellipse cx="1150" cy="790" rx="460" ry="50" />
          </g>)}
        </g>
      </>, W * 2)}

      {svg('l-near', <>
        <defs>
          <radialGradient id="sc-candle-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ff9a40" stopOpacity="0.38" />
            <stop offset="1" stopColor="#ff6a20" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* left ledge */}
        <path d="M0 900V752l60-14 50 18 70-10 90 40 120 24 40 90Z" fill="#070608" />
        {/* right crag with dead tree, grave marker and candle */}
        <path d="M1600 900V650l-70 10-60 30-40-6-70 46-40 6-60 60-50 104Z" fill="#070608" />
        <path d="M1484 690c-6-60 4-110-12-170M1478 600c-30-20-44-48-70-56M1480 560c22-24 50-30 60-56M1474 520c-10-24-6-40-18-58M1478 640c24-10 44-4 66-26"
          stroke="#070608" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M1528 664v-56h-14v-10h14v-16h10v16h14v10h-14v56Z" fill="#070608" transform="rotate(-8 1530 664)" />
        <circle className="candle-glow" cx="1384" cy="700" r="120" fill="url(#sc-candle-glow)" />
        <rect x="1376" y="706" width="16" height="34" rx="2" fill="#d8c8a6" />
        <rect x="1376" y="706" width="16" height="34" rx="2" fill="#000" opacity="0.35" />
        <path d="M1372 740h24l4 8h-32Z" fill="#100c0a" />
        <Flame className="menu-scene-candle" x={1369} y={652} width={30} height={60} />
      </>)}

      <div className="ash">
        {ASH.map((a, i) => <i key={i} style={{ left: `${a.left}%`, width: `${a.size}em`, height: `${a.size}em`, animationDelay: `${a.delay}s`, animationDuration: `${a.dur}s` }} />)}
      </div>
      <div className="embers">
        {EMBERS.map((e, i) => <i key={i} style={{ left: `${e.left}%`, animationDelay: `${e.delay}s`, animationDuration: `${e.dur}s` }} />)}
      </div>
      <div className="menu-scene-shade" />
    </div>
  );
}

export const Scene = memo(SceneImpl);
