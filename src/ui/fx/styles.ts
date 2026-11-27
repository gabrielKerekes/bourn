// Per-class visual recipes for spell bolts and impacts. Kept separate from the card/board palette so the
// battlefield artist can restyle cards freely; these only colour the magic.
import type { CardClass } from '../../game/types';
import type { BoltStyle, PKind } from './particles';

export interface ClassFx {
  bolt: BoltStyle;
  /** Impact particle recipe. */
  hit: { kind: PKind; colors: string[] };
  /** Main accent (rings, flashes). */
  accent: string;
}

const B = (o: Partial<BoltStyle> & Pick<BoltStyle, 'core' | 'glow' | 'trailColor'>): BoltStyle => ({
  trail: 'glow', size: 7, wobble: 0, arc: 0.18, speed: 1.6, ...o,
});

export const CLASS_FX: Record<CardClass, ClassFx> = {
  burnwright: {
    bolt: B({ core: '#fff1c2', glow: '#ff7a2a', trailColor: ['#ff9a3a', '#ff5a1a', '#ffd27a'], size: 8, arc: 0.22 }),
    hit: { kind: 'spark', colors: ['#ffb35a', '#ff6a2a', '#fff0b0'] }, accent: '#ff8a3a',
  },
  oathbound: {
    bolt: B({ core: '#ffffff', glow: '#7ab8ff', trailColor: ['#bfe0ff', '#6aa6dc'], size: 6, arc: 0.06, speed: 2.2 }),
    hit: { kind: 'spark', colors: ['#e8f4ff', '#8ec4ff'] }, accent: '#9fd0ff',
  },
  sympathist: {
    bolt: B({ core: '#fff6d8', glow: '#e0a83a', trailColor: ['#ffd27a', '#b47cff'], size: 5, wobble: 10, arc: 0.14 }),
    hit: { kind: 'glow', colors: ['#ffd27a', '#c99aff'] }, accent: '#e8b85a',
  },
  voidcaller: {
    bolt: B({ core: '#f2c8ff', glow: '#9a2ad6', trail: 'void', trailColor: ['#2a0838', '#3c0a52', '#140418'], size: 9, wobble: 4, arc: 0.2, speed: 1.3 }),
    hit: { kind: 'void', colors: ['#2a0838', '#4a0c66'] }, accent: '#c060ff',
  },
  wildkin: {
    bolt: B({ core: '#effff6', glow: '#4fcf9a', trail: 'shard', trailColor: ['#6fc9aa', '#9fe6a0', '#3d8a5a'], size: 6, wobble: 6, arc: 0.24 }),
    hit: { kind: 'shard', colors: ['#6fc9aa', '#a8f0a0', '#2f6e4a'] }, accent: '#7fe0b8',
  },
  gravewarden: {
    bolt: B({ core: '#f2fbff', glow: '#8fb3c4', trail: 'smoke', trailColor: ['#5a6e78', '#8fa8b4'], size: 7, wobble: 12, arc: 0.12, speed: 1.2 }),
    hit: { kind: 'ash', colors: ['#cfe6f0', '#8fa8b4', '#56666e'] }, accent: '#bfe3f0',
  },
  artificer: {
    bolt: B({ core: '#fffbe0', glow: '#c9a03c', trail: 'spark', trailColor: ['#9be86a', '#ffe8a8', '#c9a03c'], size: 6, arc: 0.1, speed: 2 }),
    hit: { kind: 'spark', colors: ['#9be86a', '#ffe08a', '#ffffff'] }, accent: '#c9e86a',
  },
  lightbearer: {
    bolt: B({ core: '#ffffff', glow: '#f0d27a', trailColor: ['#fff4c8', '#f0d27a'], size: 7, arc: 0.16, speed: 1.9 }),
    hit: { kind: 'glow', colors: ['#fff4c8', '#ffd76a'] }, accent: '#ffe08a',
  },
  beastbinder: {
    bolt: B({ core: '#ffe4c8', glow: '#c26b3e', trail: 'shard', trailColor: ['#8a4a26', '#c26b3e', '#e8c88a'], size: 7, arc: 0.2, speed: 1.8 }),
    hit: { kind: 'shard', colors: ['#c26b3e', '#e8c88a', '#5a2e16'] }, accent: '#e89a5a',
  },
  neutral: {
    bolt: B({ core: '#fff8e8', glow: '#c8a868', trailColor: ['#efe4cc', '#b8a682'], size: 6 }),
    hit: { kind: 'spark', colors: ['#efe4cc', '#d8b878'] }, accent: '#e0c890',
  },
};

/** Moon-side Lightbearer magic is cold silver instead of gold. */
export const MOON_FX: ClassFx = {
  bolt: B({ core: '#ffffff', glow: '#8a9cff', trailColor: ['#c8d0ff', '#7a86b8'], size: 7, wobble: 5, arc: 0.16, speed: 1.7 }),
  hit: { kind: 'glow', colors: ['#c8d0ff', '#e8ecff'] }, accent: '#aab8ff',
};

export const HEAL_BOLT: BoltStyle = B({ core: '#f4fff0', glow: '#6fe08a', trailColor: ['#a8ffb0', '#ffe9a0'], size: 6, wobble: 5, arc: 0.18, speed: 1.4 });
export const BUFF_BOLT: BoltStyle = B({ core: '#fffbe8', glow: '#e8c25a', trail: 'spark', trailColor: ['#ffe9a8', '#9dffb0'], size: 5, arc: 0.22, speed: 1.5 });
export const FROST_BOLT: BoltStyle = B({ core: '#ffffff', glow: '#7ec8ff', trail: 'shard', trailColor: ['#dff4ff', '#9fd8ff', '#ffffff'], size: 6, arc: 0.1, speed: 1.9 });
export const BIND_BOLT: BoltStyle = B({ core: '#f6e8ff', glow: '#a25cff', trailColor: ['#e5c4ff', '#a25cff'], size: 5, wobble: 8, arc: 0.12, speed: 1.6 });
