import './cards';
import './cards-ext';
import { CARDS } from './core';
import type { CardDef, ClassId, Deck } from './types';

export const DECK_SIZE = 30;
export const CLASSES: ClassId[] = ['burnwright', 'oathbound', 'sympathist', 'voidcaller', 'wildkin', 'gravewarden', 'artificer', 'lightbearer', 'beastbinder'];
export const CLASS_INFO: Record<ClassId, { name: string; blurb: string; mechanic: string }> = {
  burnwright: { name: 'Burnwright', blurb: 'Rebels of the ash-cities who swallow metal and burn it for power.', mechanic: 'Ingest Metals, then Burn them for stronger effects.' },
  oathbound: { name: 'Oathbound', blurb: 'Condemned soldiers bound to storm-spirits by the oaths they keep.', mechanic: 'Swear to fulfil Oaths. Each Oath sworn upgrades your hero power.' },
  sympathist: { name: 'Sympathist', blurb: 'Expelled arcanists who bind one thing to another with thread and will.', mechanic: 'Bind your minions to enemies. Whatever hurts yours hurts theirs.' },
  voidcaller: { name: 'Voidcaller', blurb: 'Threshold-cultists who feed the hunger beyond the edge of the world.', mechanic: 'Consume your own minions. Pay Blood Price cards with Health.' },
  wildkin: { name: 'Wildkin', blurb: 'Shapeshifters of the frozen north who live by the turning of the year.', mechanic: 'The Season turns every round. Cards grow stronger in their Season.' },
  gravewarden: { name: 'Gravewarden', blurb: 'Fallen knights raised to guard the border of death, slowly forgetting which side they serve.', mechanic: 'Your last 3 dead minions rest in the Barrow. Exhume them to fight again.' },
  artificer: { name: 'Artificer', blurb: 'Gadgeteers and chem-alchemists from the brass towers above the poisoned undercity.', mechanic: 'Overclock minions for +1/+1. At 3 Heat they Overheat and explode.' },
  lightbearer: { name: 'Lightbearer', blurb: 'Mountain priests of sun and moon, forever arguing which will outlast the dark.', mechanic: 'Flip between Sun and Moon. Cards change with the Eclipse.' },
  beastbinder: { name: 'Beastbinder', blurb: 'Wardens and trappers who run with the monstrous packs of the Tangle.', mechanic: 'Pack cards grow stronger with another Beast. Traps spring on the enemy turn.' },
};

export const maxCopies = (c: CardDef) => (c.rarity === 'legendary' ? 1 : 2);

export function collectible(cls?: ClassId): CardDef[] {
  return Object.values(CARDS)
    .filter((c) => c.collectible !== false && (c.cls === 'neutral' || !cls || c.cls === cls))
    .sort((a, b) => a.cost - b.cost || (a.cls === 'neutral' ? 1 : 0) - (b.cls === 'neutral' ? 1 : 0) || a.name.localeCompare(b.name));
}

export function validateDeck(d: Deck): string | null {
  if (d.cards.length !== DECK_SIZE) return `Deck needs exactly ${DECK_SIZE} cards (has ${d.cards.length}).`;
  const counts = new Map<string, number>();
  for (const id of d.cards) {
    const c = CARDS[id];
    if (!c || c.collectible === false) return `Unknown card ${id}.`;
    if (c.cls !== 'neutral' && c.cls !== d.cls) return `${c.name} belongs to another class.`;
    counts.set(id, (counts.get(id) ?? 0) + 1);
    if (counts.get(id)! > maxCopies(c)) return `Too many copies of ${c.name}.`;
  }
  return null;
}

const NEUTRAL_PREF = [
  'grave-robber', 'shroud-physician', 'hollow-sentry', 'pyre-tender', 'ironbound-watchman', 'spider-matron',
  'fen-witch', 'headsman', 'bonebreaker', 'carrion-raven', 'barrow-golem', 'pale-ferryman', 'last-bell', 'ash-wyrm',
];

/** A sensible starter deck for a class. */
export function starterDeck(cls: ClassId): Deck {
  const cards: string[] = [];
  for (const c of collectible(cls).filter((c) => c.cls === cls)) for (let i = 0; i < maxCopies(c); i++) cards.push(c.id);
  for (const id of NEUTRAL_PREF) {
    const c = CARDS[id];
    for (let i = 0; i < maxCopies(c) && cards.length < DECK_SIZE; i++) cards.push(id);
  }
  // Trim the most expensive cards if the class pool is large.
  cards.sort((a, b) => CARDS[a].cost - CARDS[b].cost);
  while (cards.length > DECK_SIZE) cards.splice(cards.length - 1, 1);
  return { id: `starter-${cls}`, name: `${CLASS_INFO[cls].name} Starter`, cls, cards };
}

const KEY = 'bourn.decks.v1';

export function loadDecks(): Deck[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return (JSON.parse(raw) as Deck[]).filter((d) => CLASSES.includes(d.cls));
  } catch { /* ignore corrupt storage */ }
  return [];
}

export function saveDecks(decks: Deck[]) {
  localStorage.setItem(KEY, JSON.stringify(decks));
}
