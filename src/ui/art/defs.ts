// Shared SVG paint servers (gradients, patterns). They are injected once into a hidden <svg> in
// the document so every card / portrait can reference them by id instead of re-declaring
// per-instance <defs>. This keeps each card's art tiny and filter-free.
import { PALETTE, RARITY_METAL } from '../theme';

const CLASSES = Object.keys(PALETTE) as (keyof typeof PALETTE)[];

function classDefs() {
  return CLASSES.map((c) => {
    const p = PALETTE[c];
    return `
<linearGradient id="bn-sky-${c}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${p.sky[0]}"/><stop offset="0.5" stop-color="${p.sky[1]}"/><stop offset="1" stop-color="${p.sky[2]}"/>
</linearGradient>
<radialGradient id="bn-halo-${c}" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${p.glow}" stop-opacity="0.55"/><stop offset="0.35" stop-color="${p.glow}" stop-opacity="0.16"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="bn-glow-${c}" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${p.main}" stop-opacity="0.7"/><stop offset="0.45" stop-color="${p.main}" stop-opacity="0.2"/><stop offset="1" stop-color="${p.main}" stop-opacity="0"/>
</radialGradient>
<linearGradient id="bn-ig-${c}" x1="0.1" y1="0" x2="0.35" y2="1">
  <stop offset="0" stop-color="${p.light}"/><stop offset="0.42" stop-color="${p.main}"/><stop offset="1" stop-color="${p.dark}"/>
</linearGradient>
<linearGradient id="bn-fog-${c}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${p.sky[2]}" stop-opacity="0"/><stop offset="1" stop-color="${p.sky[2]}" stop-opacity="0.95"/>
</linearGradient>
<linearGradient id="bn-far-${c}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${p.sky[1]}"/><stop offset="1" stop-color="${p.sky[0]}"/>
</linearGradient>
<linearGradient id="bn-ray-${c}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${p.glow}" stop-opacity="0.32"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/>
</linearGradient>
<linearGradient id="bn-trim-${c}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${p.light}"/><stop offset="0.35" stop-color="${p.trim}"/><stop offset="1" stop-color="${p.dark}"/>
</linearGradient>
<radialGradient id="bn-enamel-${c}" cx="0.4" cy="0.3" r="0.8">
  <stop offset="0" stop-color="${p.main}"/><stop offset="0.6" stop-color="${p.trim}"/><stop offset="1" stop-color="${p.dark}"/>
</radialGradient>`;
  }).join('');
}

function rarityDefs() {
  return Object.entries(RARITY_METAL).map(([r, [hi, mid, lo]]) => `
<linearGradient id="bn-metal-${r}" x1="0" y1="0" x2="0.35" y2="1">
  <stop offset="0" stop-color="${hi}"/><stop offset="0.18" stop-color="${mid}"/><stop offset="0.55" stop-color="${lo}"/><stop offset="0.8" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/>
</linearGradient>
<linearGradient id="bn-edge-${r}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${mid}"/>
</linearGradient>`).join('');
}

const SHARED = `
<radialGradient id="bn-vig" cx="0.5" cy="0.45" r="0.75">
  <stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.85"/>
</radialGradient>
<radialGradient id="bn-flame" cx="0.5" cy="0.7" r="0.6">
  <stop offset="0" stop-color="#fffbe0"/><stop offset="0.35" stop-color="#ffc858"/><stop offset="0.75" stop-color="#ff6a1a" stop-opacity="0.8"/><stop offset="1" stop-color="#ff3a00" stop-opacity="0"/>
</radialGradient>
<radialGradient id="bn-candleglow" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="#ffcf7a" stop-opacity="0.55"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/>
</radialGradient>
<linearGradient id="bn-wax" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#6a5c48"/><stop offset="0.45" stop-color="#e8dcc0"/><stop offset="1" stop-color="#5a4c38"/>
</linearGradient>
<linearGradient id="bn-slab" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#2a251f"/><stop offset="0.5" stop-color="#1b1814"/><stop offset="1" stop-color="#110f0c"/>
</linearGradient>
<radialGradient id="bn-vellum" cx="0.5" cy="0.45" r="0.7">
  <stop offset="0" stop-color="#d9caa2"/><stop offset="0.6" stop-color="#b9a57a"/><stop offset="0.9" stop-color="#7d6a48"/><stop offset="1" stop-color="#4a3c26"/>
</radialGradient>
<linearGradient id="bn-iron" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#5e564a"/><stop offset="0.45" stop-color="#2a2621"/><stop offset="1" stop-color="#121010"/>
</linearGradient>
<linearGradient id="bn-bar" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#4a4036"/><stop offset="0.5" stop-color="#211c17"/><stop offset="1" stop-color="#0e0c0a"/>
</linearGradient>
<radialGradient id="bn-rivet" cx="0.35" cy="0.3" r="0.7">
  <stop offset="0" stop-color="#f4e4c0"/><stop offset="0.35" stop-color="#8a7a5e"/><stop offset="1" stop-color="#1a1510"/>
</radialGradient>
<linearGradient id="bn-ribbon" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#5a3a2a"/><stop offset="0.5" stop-color="#3a2218"/><stop offset="1" stop-color="#1e100a"/>
</linearGradient>`;

let injected = false;
export function ensureDefs() {
  if (injected || typeof document === 'undefined') return;
  injected = true;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  svg.innerHTML = `<defs>${classDefs()}${rarityDefs()}${SHARED}</defs>`;
  document.body.prepend(svg);
}
ensureDefs();
