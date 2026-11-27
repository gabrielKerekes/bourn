import type { CardClass } from '../game/types';

export type CelestialKind = 'sun' | 'moon' | 'eclipse' | 'aurora' | 'rift' | 'lamp';
export type OrnamentKind = 'spikes' | 'plates' | 'threads' | 'tendrils' | 'leaves' | 'bones' | 'gears' | 'rays' | 'claws' | 'plain';

export interface Palette {
  main: string; // accent
  light: string;
  dark: string;
  sky: [string, string, string];
  ground: string;
  particle: string;
  particleKind: 'ember' | 'mote' | 'spark' | 'speck' | 'snow' | 'dust';
  /** Colour of the light source in the art (sun, moon, rift...). */
  glow: string;
  celestial: CelestialKind;
  /** Class emblem (game-icons.net) shown on card crests and hero frames. */
  emblem: string;
  /** Frame ornament family. */
  ornament: OrnamentKind;
  /** Enamel / trim colour inlaid into the iron frame. */
  trim: string;
}

export const PALETTE: Record<CardClass, Palette> = {
  burnwright: {
    main: '#e0703a', light: '#ffc58a', dark: '#2a1a14', sky: ['#6a3420', '#2b1913', '#0e0907'], ground: '#140c09',
    particle: '#ff9a4a', particleKind: 'ember', glow: '#ff7a32', celestial: 'sun', emblem: 'gi:anvil', ornament: 'spikes', trim: '#b4502a',
  },
  oathbound: {
    main: '#6aa6dc', light: '#e8f1ff', dark: '#141c28', sky: ['#3d5a78', '#1a2638', '#080c12'], ground: '#0b1119',
    particle: '#bfe0ff', particleKind: 'mote', glow: '#a8d4ff', celestial: 'moon', emblem: 'gi:crenulated-shield', ornament: 'plates', trim: '#3f74a6',
  },
  sympathist: {
    main: '#d6a54c', light: '#ffe3a8', dark: '#1e1728', sky: ['#4b3560', '#221a30', '#0b0810'], ground: '#0e0a14',
    particle: '#ffd27a', particleKind: 'spark', glow: '#ffd27a', celestial: 'lamp', emblem: 'gi:puppet', ornament: 'threads', trim: '#8a6a9e',
  },
  voidcaller: {
    main: '#b456e0', light: '#f0c8ff', dark: '#1a0b20', sky: ['#3c1450', '#1a0822', '#050207'], ground: '#070309',
    particle: '#d68cff', particleKind: 'speck', glow: '#c86cff', celestial: 'rift', emblem: 'gi:magic-portal', ornament: 'tendrils', trim: '#7a2aa0',
  },
  wildkin: {
    main: '#6fc9aa', light: '#dffcf2', dark: '#0f1e1b', sky: ['#38605c', '#16302c', '#060e0c'], ground: '#07110e',
    particle: '#ffffff', particleKind: 'snow', glow: '#9cf0d4', celestial: 'aurora', emblem: 'gi:oak-leaf', ornament: 'leaves', trim: '#3a8a70',
  },
  gravewarden: {
    main: '#8fb3c4', light: '#e6f2f7', dark: '#10171b', sky: ['#3a4850', '#182026', '#06090b'], ground: '#070a0c',
    particle: '#cfe6f0', particleKind: 'dust', glow: '#d8eef8', celestial: 'moon', emblem: 'gi:tombstone', ornament: 'bones', trim: '#5f7f8e',
  },
  artificer: {
    main: '#c9a03c', light: '#ffe8a8', dark: '#1c160b', sky: ['#4d4226', '#241e12', '#0b0905'], ground: '#0c0a06',
    particle: '#9be86a', particleKind: 'spark', glow: '#b8f08a', celestial: 'lamp', emblem: 'gi:cog', ornament: 'gears', trim: '#9a7a2a',
  },
  lightbearer: {
    main: '#f0d27a', light: '#fffaf0', dark: '#1c1a24', sky: ['#5a5276', '#28243a', '#0a0912'], ground: '#0b0a10',
    particle: '#fff4c8', particleKind: 'mote', glow: '#fff0b8', celestial: 'eclipse', emblem: 'gi:eclipse', ornament: 'rays', trim: '#b89a48',
  },
  beastbinder: {
    main: '#c26b3e', light: '#ffd2b0', dark: '#1d130c', sky: ['#5c3a22', '#2a1a10', '#0c0705'], ground: '#0d0805',
    particle: '#e8c88a', particleKind: 'dust', glow: '#ffb070', celestial: 'sun', emblem: 'gi:wolf-head', ornament: 'claws', trim: '#8a4a28',
  },
  neutral: {
    main: '#b8a682', light: '#efe4cc', dark: '#1d1a15', sky: ['#4a4336', '#211d17', '#0b0a08'], ground: '#0c0b09',
    particle: '#d8ccb0', particleKind: 'dust', glow: '#f0dcb0', celestial: 'moon', emblem: 'gi:candle-flame', ornament: 'plain', trim: '#6a5c44',
  },
};

export const RARITY_COLOR: Record<string, string> = {
  common: '#cfc6b4',
  rare: '#4f9bff',
  epic: '#b35cff',
  legendary: '#ff9d2e',
};

/** Frame metal per rarity: [highlight, mid, shadow]. */
export const RARITY_METAL: Record<string, [string, string, string]> = {
  common: ['#8a8174', '#4a443b', '#1c1915'],
  rare: ['#a9c6e6', '#4a6a8e', '#141e2c'],
  epic: ['#d2a6f0', '#6a3f86', '#1e1028'],
  legendary: ['#ffe6a0', '#c08a2e', '#3a2208'],
};

/** Deterministic small PRNG so each card's art is stable. */
export function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
