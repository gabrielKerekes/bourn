export type ClassId =
  | 'burnwright' | 'oathbound' | 'sympathist' | 'voidcaller' | 'wildkin'
  | 'gravewarden' | 'artificer' | 'lightbearer' | 'beastbinder';
export type CardClass = ClassId | 'neutral';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type Keyword = 'guard' | 'swift' | 'lunge' | 'ward' | 'drain';
export type Tribe = 'Beast' | 'Spirit' | 'Undead' | 'Void' | 'Fae' | 'Construct' | 'Human';

/** Who/what a card or power may target. */
export type TargetSpec =
  | 'any' // any character
  | 'enemy' // enemy hero or minion
  | 'minion' // any minion
  | 'enemyMinion'
  | 'friendlyMinion'
  | 'friendly'; // friendly hero or minion

/** Hint the AI uses when choosing a target. */
export type AiHint = 'damage' | 'destroy' | 'buff' | 'heal' | 'bind' | 'consume' | 'freeze';

/** When a Beastbinder trap springs (always on the opponent's turn). */
export type TrapTrigger = 'enemyAttack' | 'enemyMinionPlayed' | 'enemySpell';

export interface Minion {
  uid: number;
  cardId: string;
  owner: 0 | 1;
  atk: number;
  hp: number;
  maxHp: number;
  keywords: Keyword[];
  spellPower: number;
  /** Summoned this turn. */
  sick: boolean;
  attacked: boolean;
  /** Frozen while game.turn <= thawAt. */
  thawAt: number;
  /** Damage dealt to this minion is mirrored onto the bound enemy minion. */
  boundTo?: number;
  /** Artificer: Overclock heat. At 3 the minion Overheats. */
  heat: number;
  destroyed?: boolean;
}

export interface HandCard {
  uid: number;
  cardId: string;
}

export interface Player {
  idx: 0 | 1;
  heroId: string;
  cls: ClassId;
  hp: number;
  maxHp: number;
  armor: number;
  mana: number;
  maxMana: number;
  deck: string[];
  hand: HandCard[];
  board: Minion[];
  fatigue: number;
  heroPowerUsed: boolean;
  /** Burnwright: metals in reserve. */
  metals: number;
  /** Oathbound: oath progress and tier reached. */
  oath: number;
  oathTier: number;
  /** Gravewarden: card ids of friendly minions that died, newest last (max 3). */
  barrow: string[];
  /** Lightbearer: current Eclipse stance. */
  stance: 'sun' | 'moon';
  /** Beastbinder: hidden traps waiting to spring. */
  traps: string[];
}

export type FxKind =
  | 'damage'
  | 'heal'
  | 'death'
  | 'ward'
  | 'summon'
  | 'freeze'
  | 'bind'
  | 'buff'
  | 'text'
  | 'armor'
  | 'trap'
  | 'overheat'
  | 'exhume'
  | 'flip';

export interface Fx {
  id: number;
  kind: FxKind;
  eid?: string;
  /** Where the effect came from (attacker, spell caster's hero, etc.) when known. */
  src?: string;
  amount?: number;
  text?: string;
}

export interface LogEntry {
  id: number;
  player: 0 | 1;
  cardId?: string;
  text: string;
}

export interface Game {
  players: [Player, Player];
  current: 0 | 1;
  /** Increments every player-turn, starting at 1. */
  turn: number;
  winner: null | 0 | 1 | 'draw';
  nextUid: number;
  fx: Fx[];
  log: LogEntry[];
  /** Transient: the eid currently acting (card's hero, attacker…), stamped onto fx as `src`. */
  fxSrc?: string;
}

export interface Ctx {
  g: Game;
  me: Player;
  op: Player;
  self?: Minion;
  target?: string;
  /** Board slot a dying minion occupied (for Last Word summons). */
  slot?: number;
}

export interface CardDef {
  id: string;
  name: string;
  cls: CardClass;
  type: 'minion' | 'spell';
  cost: number;
  attack?: number;
  health?: number;
  tribe?: Tribe;
  rarity: Rarity;
  text: string;
  flavor?: string;
  keywords?: Keyword[];
  spellPower?: number;
  /** Paid with Health instead of Mana. */
  bloodPrice?: boolean;
  collectible?: boolean;
  target?: TargetSpec;
  /** Spells with a target always require one; minions' Arrival targets are optional. */
  targetFilter?: (g: Game, ctx: Ctx, eid: string) => boolean;
  ai?: AiHint;
  onPlay?: (c: Ctx) => void;
  onDeath?: (c: Ctx) => void;
  onTurnEnd?: (c: Ctx) => void;
  onTurnStart?: (c: Ctx) => void;
  /** Fires on this minion when another friendly minion dies. */
  onAllyDeath?: (c: Ctx) => void;
  /** Fires on this minion when its owner Flips the Eclipse. */
  onFlip?: (c: Ctx) => void;
  /** Beastbinder trap: played face-down; `onPlay` runs when it springs with `target` = triggering enemy. */
  trap?: TrapTrigger;
  /** Extra play condition (e.g. needs a Barrow minion). */
  playable?: (c: Ctx) => boolean;
  icon: string;
}

export interface HeroPower {
  name: string;
  cost: number;
  text: (g: Game | null, p: Player | null) => string;
  target?: TargetSpec;
  ai?: AiHint;
  onUse: (c: Ctx) => void;
  icon: string;
}

export interface HeroDef {
  id: string;
  cls: ClassId;
  name: string;
  title: string;
  icon: string;
  lore: string;
  power: HeroPower;
}

export interface Deck {
  id: string;
  name: string;
  cls: ClassId;
  cards: string[];
}
