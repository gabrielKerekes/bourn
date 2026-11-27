// Low-level rules helpers shared by card effects and the engine.
import type { CardDef, Fx, Game, HeroDef, Minion, Player } from './types';

export const CARDS: Record<string, CardDef> = {};
export const HEROES: Record<string, HeroDef> = {};

export const MAX_BOARD = 7;
export const MAX_HAND = 10;
export const MAX_MANA = 10;
export const MAX_METALS = 10;
export const OATH_THRESHOLDS = [3, 6, 10];
export const BARROW_SIZE = 3;
export const OVERHEAT_AT = 3;
export const MAX_TRAPS = 3;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export type Season = (typeof SEASONS)[number];

export function getCard(id: string): CardDef {
  const c = CARDS[id];
  if (!c) throw new Error(`Unknown card ${id}`);
  return c;
}

export const eidOf = (m: Minion) => `m${m.uid}`;
export const heroEid = (p: Player | number) => `h${typeof p === 'number' ? p : p.idx}`;

export function findMinion(g: Game, uid: number): Minion | undefined {
  for (const p of g.players) {
    const m = p.board.find((x) => x.uid === uid);
    if (m) return m;
  }
  return undefined;
}

export type Resolved = { kind: 'hero'; p: Player } | { kind: 'minion'; m: Minion; p: Player };

export function resolveEid(g: Game, eid: string): Resolved | null {
  if (eid[0] === 'h') return { kind: 'hero', p: g.players[Number(eid.slice(1))] };
  if (eid[0] === 'm') {
    const m = findMinion(g, Number(eid.slice(1)));
    return m ? { kind: 'minion', m, p: g.players[m.owner] } : null;
  }
  return null;
}

let fxCounter = 0;
export function fx(g: Game, e: Omit<Fx, 'id'>) {
  g.fx.push({ src: g.fxSrc, ...e, id: ++fxCounter });
  if (g.fx.length > 200) g.fx.splice(0, g.fx.length - 200);
}

let logCounter = 0;
export function log(g: Game, player: 0 | 1, text: string, cardId?: string) {
  // Continue from the game's own last entry so a game reloaded from a save never reuses ids.
  logCounter = Math.max(logCounter, g.log.at(-1)?.id ?? 0) + 1;
  g.log.push({ id: logCounter, player, text, cardId });
  if (g.log.length > 60) g.log.shift();
}

export function pick<T>(arr: T[]): T | undefined {
  return arr.length ? arr[Math.floor(Math.random() * arr.length)] : undefined;
}

export function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const isFrozen = (g: Game, m: Minion) => g.turn <= m.thawAt;
export const alive = (m: Minion) => m.hp > 0 && !m.destroyed;
export const season = (g: Game): Season => SEASONS[Math.floor((g.turn - 1) / 2) % 4];

// ---------------------------------------------------------------- actions

export function damage(g: Game, eid: string, amount: number, sourceEid?: string, mirrored = false): number {
  if (amount <= 0) return 0;
  const r = resolveEid(g, eid);
  if (!r) return 0;
  let dealt = 0;
  if (r.kind === 'hero') {
    const p = r.p;
    const absorbed = Math.min(p.armor, amount);
    p.armor -= absorbed;
    p.hp -= amount - absorbed;
    dealt = amount;
    fx(g, { kind: 'damage', eid, amount, ...(sourceEid ? { src: sourceEid } : {}) });
  } else {
    const m = r.m;
    if (!alive(m)) return 0;
    if (m.keywords.includes('ward')) {
      m.keywords = m.keywords.filter((k) => k !== 'ward');
      fx(g, { kind: 'ward', eid });
      return 0;
    }
    m.hp -= amount;
    dealt = amount;
    fx(g, { kind: 'damage', eid, amount, ...(sourceEid ? { src: sourceEid } : mirrored ? { src: undefined } : {}) });
    if (!mirrored && m.boundTo !== undefined) {
      const t = findMinion(g, m.boundTo);
      if (t && alive(t)) {
        fx(g, { kind: 'bind', eid: eidOf(t) });
        damage(g, eidOf(t), amount, undefined, true);
      }
    }
  }
  if (sourceEid && dealt > 0) {
    const s = resolveEid(g, sourceEid);
    if (s?.kind === 'minion' && s.m.keywords.includes('drain')) heal(g, heroEid(s.m.owner), dealt);
  }
  return dealt;
}

export function heal(g: Game, eid: string, amount: number) {
  const r = resolveEid(g, eid);
  if (!r || amount <= 0) return;
  const t = r.kind === 'hero' ? r.p : r.m;
  const before = t.hp;
  t.hp = Math.min(t.maxHp, t.hp + amount);
  if (t.hp > before) fx(g, { kind: 'heal', eid, amount: t.hp - before });
}

export function gainArmor(g: Game, p: Player, n: number) {
  p.armor += n;
  fx(g, { kind: 'armor', eid: heroEid(p), amount: n });
}

export function destroy(g: Game, m: Minion) {
  m.destroyed = true;
  fx(g, { kind: 'damage', eid: eidOf(m), text: '☠' });
}

export function buff(g: Game, m: Minion, atk: number, hp: number) {
  m.atk += atk;
  m.hp += hp;
  m.maxHp += hp;
  fx(g, { kind: 'buff', eid: eidOf(m), text: `+${atk}/+${hp}` });
}

export function giveKeyword(g: Game, m: Minion, k: Minion['keywords'][number]) {
  if (!m.keywords.includes(k)) m.keywords.push(k);
  fx(g, { kind: 'buff', eid: eidOf(m), text: k[0].toUpperCase() + k.slice(1) });
}

export function freeze(g: Game, m: Minion) {
  m.thawAt = g.current === m.owner ? g.turn + 2 : g.turn + 1;
  fx(g, { kind: 'freeze', eid: eidOf(m) });
}

export function summon(g: Game, owner: 0 | 1, cardId: string, index?: number): Minion | null {
  const p = g.players[owner];
  if (p.board.length >= MAX_BOARD) return null;
  const c = getCard(cardId);
  const m: Minion = {
    uid: g.nextUid++,
    cardId,
    owner,
    atk: c.attack ?? 0,
    hp: c.health ?? 1,
    maxHp: c.health ?? 1,
    keywords: [...(c.keywords ?? [])],
    spellPower: c.spellPower ?? 0,
    sick: true,
    attacked: false,
    thawAt: 0,
    heat: 0,
  };
  const at = index === undefined ? p.board.length : Math.min(index, p.board.length);
  p.board.splice(at, 0, m);
  fx(g, { kind: 'summon', eid: eidOf(m) });
  return m;
}

export function addToHand(g: Game, p: Player, cardId: string) {
  if (p.hand.length >= MAX_HAND) {
    log(g, p.idx, `${getCard(cardId).name} burned — hand full`, cardId);
    return;
  }
  p.hand.push({ uid: g.nextUid++, cardId });
}

export function draw(g: Game, p: Player, n = 1) {
  for (let i = 0; i < n; i++) {
    const id = p.deck.pop();
    if (id === undefined) {
      p.fatigue++;
      fx(g, { kind: 'text', eid: heroEid(p), text: 'The Dark Takes' });
      damage(g, heroEid(p), p.fatigue);
      continue;
    }
    addToHand(g, p, id);
  }
}

export function spellDmg(p: Player, n: number) {
  return n + p.board.reduce((s, m) => s + (alive(m) ? m.spellPower : 0), 0);
}

// ---- class mechanics

export function ingest(g: Game, p: Player, n: number) {
  p.metals = Math.min(MAX_METALS, p.metals + n);
  fx(g, { kind: 'text', eid: heroEid(p), text: `+${n} Metal` });
}

/** Spend metals for a bonus. Returns true if paid. */
export function burn(g: Game, p: Player, n: number): boolean {
  if (p.metals < n) return false;
  p.metals -= n;
  fx(g, { kind: 'text', eid: heroEid(p), text: `Burn ${n}` });
  return true;
}

export function swear(g: Game, p: Player, n: number) {
  p.oath += n;
  const tier = OATH_THRESHOLDS.filter((t) => p.oath >= t).length;
  if (tier > p.oathTier) {
    p.oathTier = tier;
    fx(g, { kind: 'text', eid: heroEid(p), text: ['', 'First Oath', 'Second Oath', 'Third Oath'][tier] + ' Sworn' });
    log(g, p.idx, `swore the ${['', 'First', 'Second', 'Third'][tier]} Oath`);
  }
}

export function bind(g: Game, m: Minion, target: Minion) {
  if (!alive(m) || !alive(target)) return;
  m.boundTo = target.uid;
  fx(g, { kind: 'bind', eid: eidOf(target) });
}

export function consume(g: Game, eater: Minion, food: Minion) {
  if (food === eater || !alive(food)) return;
  const a = food.atk;
  const h = Math.max(food.hp, 1);
  destroy(g, food);
  buff(g, eater, a, h);
}

// ---- target helpers

export const enemyMinions = (g: Game, p: Player) => g.players[1 - p.idx].board.filter(alive);
export const myMinions = (p: Player) => p.board.filter(alive);
export const allMinions = (g: Game) => [...g.players[0].board, ...g.players[1].board].filter(alive);
export const enemyChars = (g: Game, p: Player) => [heroEid(1 - p.idx), ...enemyMinions(g, p).map(eidOf)];

// ---- Gravewarden: the Barrow

/** Summon a copy of the newest (or given) Barrow minion, removing it from the Barrow. */
export function exhume(g: Game, p: Player, opts: { hp?: number; index?: number } = {}): Minion | null {
  if (!p.barrow.length || p.board.length >= MAX_BOARD) return null;
  const i = opts.index ?? p.barrow.length - 1;
  const [id] = p.barrow.splice(i, 1);
  const m = summon(g, p.idx, id);
  if (m) {
    if (opts.hp !== undefined) { m.hp = Math.min(m.hp, opts.hp); }
    fx(g, { kind: 'exhume', eid: eidOf(m) });
  }
  return m;
}

// ---- Artificer: Overclock

/** +1/+1 and +1 Heat. At OVERHEAT_AT heat the minion explodes: it dies and deals 2 damage to all enemy minions. */
export function overclock(g: Game, m: Minion, times = 1) {
  for (let i = 0; i < times && alive(m); i++) {
    m.heat++;
    buff(g, m, 1, 1);
    if (m.heat >= OVERHEAT_AT) overheat(g, m);
  }
}

export function overheat(g: Game, m: Minion) {
  if (!alive(m)) return;
  fx(g, { kind: 'overheat', eid: eidOf(m) });
  m.destroyed = true;
  const src = eidOf(m);
  g.players[1 - m.owner].board.filter(alive).forEach((e) => damage(g, eidOf(e), 2, src));
}

// ---- Lightbearer: the Eclipse

export function flip(g: Game, p: Player) {
  p.stance = p.stance === 'sun' ? 'moon' : 'sun';
  fx(g, { kind: 'flip', eid: heroEid(p), text: p.stance === 'sun' ? 'Sun Rises' : 'Moon Rises' });
  for (const m of [...p.board]) if (alive(m)) CARDS[m.cardId].onFlip?.({ g, me: p, op: g.players[1 - p.idx], self: m });
}

// ---- Beastbinder: traps & pack

export const isBeast = (m: Minion) => CARDS[m.cardId].tribe === 'Beast';
export const hasOtherBeast = (p: Player, self?: Minion) => p.board.some((m) => m !== self && alive(m) && isBeast(m));

/** Spring the first trap of `p` that matches `trigger`. Returns true if one fired. */
export function springTrap(g: Game, p: Player, trigger: string, target?: string): boolean {
  const i = p.traps.findIndex((id) => CARDS[id].trap === trigger);
  if (i < 0) return false;
  const [id] = p.traps.splice(i, 1);
  const prevSrc = g.fxSrc;
  g.fxSrc = heroEid(p);
  fx(g, { kind: 'trap', eid: target ?? heroEid(p), text: CARDS[id].name });
  log(g, p.idx, `Trap sprung: ${CARDS[id].name}`, id);
  CARDS[id].onPlay?.({ g, me: p, op: g.players[1 - p.idx], target });
  g.fxSrc = prevSrc;
  return true;
}

/** Draw the first card in the deck matching `pred` (top of deck first). */
export function drawWhere(g: Game, p: Player, pred: (c: CardDef) => boolean) {
  for (let i = p.deck.length - 1; i >= 0; i--) {
    if (pred(CARDS[p.deck[i]])) {
      const [id] = p.deck.splice(i, 1);
      addToHand(g, p, id);
      return;
    }
  }
}
