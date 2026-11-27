// Game flow: setup, turns, playing cards, hero powers, combat.
import './cards';
import './cards-ext';
import {
  BARROW_SIZE, CARDS, HEROES, MAX_BOARD, MAX_MANA, MAX_TRAPS, alive, damage, draw, eidOf, enemyMinions, fx, getCard, heroEid,
  isFrozen, log, resolveEid, shuffle, springTrap, summon,
} from './core';
import { HERO_BY_CLASS } from './cards';
import type { CardDef, ClassId, Ctx, Game, HeroPower, Minion, Player, TargetSpec } from './types';

export function createGame(decks: [{ cls: ClassId; cards: string[] }, { cls: ClassId; cards: string[] }]): Game {
  const mk = (idx: 0 | 1): Player => ({
    idx,
    heroId: HERO_BY_CLASS[decks[idx].cls],
    cls: decks[idx].cls,
    hp: 30, maxHp: 30, armor: 0,
    mana: 0, maxMana: 0,
    deck: shuffle([...decks[idx].cards]),
    hand: [], board: [],
    fatigue: 0, heroPowerUsed: false,
    metals: 0, oath: 0, oathTier: 0,
    barrow: [], stance: 'sun', traps: [],
  });
  const g: Game = { players: [mk(0), mk(1)], current: 0, turn: 0, winner: null, nextUid: 1, fx: [], log: [] };
  // Coin flip for who goes first: index 0 is always the human; swap order by choosing `current`.
  const first = (Math.random() < 0.5 ? 0 : 1) as 0 | 1;
  g.current = first;
  draw(g, g.players[first], 3);
  draw(g, g.players[1 - first], 4);
  g.players[1 - first].hand.push({ uid: g.nextUid++, cardId: 'ember-of-chance' });
  g.fx = [];
  startTurn(g);
  return g;
}

const ctxFor = (g: Game, p: Player, self?: Minion, target?: string): Ctx => ({ g, me: p, op: g.players[1 - p.idx], self, target });

// ------------------------------------------------------------------ targets

export function targetsFor(g: Game, p: Player, spec: TargetSpec | undefined, filter?: CardDef['targetFilter'], self?: Minion): string[] {
  if (!spec) return [];
  const op = g.players[1 - p.idx];
  const mine = p.board.filter((m) => alive(m) && m !== self).map(eidOf);
  const theirs = op.board.filter(alive).map(eidOf);
  let list: string[];
  switch (spec) {
    case 'any': list = [heroEid(p), heroEid(op), ...mine, ...theirs]; break;
    case 'enemy': list = [heroEid(op), ...theirs]; break;
    case 'minion': list = [...mine, ...theirs]; break;
    case 'enemyMinion': list = theirs; break;
    case 'friendlyMinion': list = mine; break;
    case 'friendly': list = [heroEid(p), ...mine]; break;
  }
  if (filter) list = list.filter((e) => filter(g, ctxFor(g, p, self), e));
  return list;
}

export function cardTargets(g: Game, p: Player, cardId: string): string[] {
  const c = getCard(cardId);
  return targetsFor(g, p, c.target, c.targetFilter);
}

export function canPlay(g: Game, p: Player, handUid: number): { ok: boolean; reason?: string } {
  if (g.winner !== null || g.current !== p.idx) return { ok: false, reason: 'Not your turn' };
  const hc = p.hand.find((h) => h.uid === handUid);
  if (!hc) return { ok: false };
  const c = getCard(hc.cardId);
  if (c.bloodPrice ? p.hp <= c.cost : p.mana < c.cost) return { ok: false, reason: c.bloodPrice ? 'Not enough blood' : 'Not enough mana' };
  if (c.type === 'minion' && p.board.length >= MAX_BOARD) return { ok: false, reason: 'Your board is full' };
  if (c.type === 'spell' && c.target && cardTargets(g, p, c.id).length === 0) return { ok: false, reason: 'No valid target' };
  if (c.trap && (p.traps.includes(c.id) || p.traps.length >= MAX_TRAPS)) return { ok: false, reason: p.traps.includes(c.id) ? 'That trap is already set' : 'Too many traps set' };
  if (c.playable && !c.playable(ctxFor(g, p))) return { ok: false, reason: 'Cannot play that now' };
  return { ok: true };
}

// ------------------------------------------------------------------ actions

export function playCard(g: Game, handUid: number, target?: string, boardIndex?: number) {
  const p = g.players[g.current];
  if (!canPlay(g, p, handUid).ok) return;
  const i = p.hand.findIndex((h) => h.uid === handUid);
  const [hc] = p.hand.splice(i, 1);
  const c = getCard(hc.cardId);
  if (target && !cardTargets(g, p, c.id).includes(target)) target = undefined;
  if (c.bloodPrice) damage(g, heroEid(p), c.cost);
  else p.mana -= c.cost;
  const op = g.players[1 - p.idx];
  if (c.trap) {
    p.traps.push(c.id);
    log(g, p.idx, 'set a Trap');
    fx(g, { kind: 'text', eid: heroEid(p), text: 'Trap Set' });
    return;
  }
  log(g, p.idx, c.name, c.id);
  if (c.type === 'minion') {
    const m = summon(g, p.idx, c.id, boardIndex);
    if (m) {
      g.fxSrc = eidOf(m);
      c.onPlay?.(ctxFor(g, p, m, target));
      resolveDeaths(g);
      if (alive(m)) springTrap(g, op, 'enemyMinionPlayed', eidOf(m));
    }
  } else {
    g.fxSrc = heroEid(p);
    c.onPlay?.(ctxFor(g, p, undefined, target));
    resolveDeaths(g);
    springTrap(g, op, 'enemySpell', heroEid(p));
  }
  g.fxSrc = undefined;
  resolveDeaths(g);
}

export function heroPower(p: Player): HeroPower {
  return HEROES[p.heroId].power;
}

export function canUsePower(g: Game, p: Player): boolean {
  const hp = heroPower(p);
  if (g.winner !== null || g.current !== p.idx || p.heroPowerUsed || p.mana < hp.cost) return false;
  if (hp.target && targetsFor(g, p, hp.target).length === 0) return false;
  if (p.heroId === 'siv' && enemyMinions(g, p).length === 0) return false;
  if (['taren', 'nhal', 'rook'].includes(p.heroId) && p.board.length >= MAX_BOARD) return false;
  if (p.heroId === 'aldric' && (!p.barrow.length || p.board.length >= MAX_BOARD)) return false;
  return true;
}

export function useHeroPower(g: Game, target?: string) {
  const p = g.players[g.current];
  if (!canUsePower(g, p)) return;
  const hp = heroPower(p);
  if (hp.target && (!target || !targetsFor(g, p, hp.target).includes(target))) return;
  p.mana -= hp.cost;
  p.heroPowerUsed = true;
  log(g, p.idx, hp.name);
  g.fxSrc = heroEid(p);
  hp.onUse(ctxFor(g, p, undefined, target));
  g.fxSrc = undefined;
  resolveDeaths(g);
}

export function canAttack(g: Game, m: Minion): boolean {
  return (
    g.winner === null && m.owner === g.current && alive(m) && !m.attacked && m.atk > 0 && !isFrozen(g, m) &&
    (!m.sick || m.keywords.includes('swift') || m.keywords.includes('lunge'))
  );
}

export function attackTargets(g: Game, m: Minion): string[] {
  if (!canAttack(g, m)) return [];
  const op = g.players[1 - m.owner];
  const foes = op.board.filter(alive);
  const guards = foes.filter((x) => x.keywords.includes('guard'));
  if (guards.length) return guards.map(eidOf);
  const list = foes.map(eidOf);
  const canHitFace = !m.sick || m.keywords.includes('swift');
  return canHitFace ? [heroEid(op), ...list] : list;
}

export function attack(g: Game, attackerUid: number, targetEid: string) {
  const r = resolveEid(g, `m${attackerUid}`);
  if (!r || r.kind !== 'minion') return;
  const m = r.m;
  if (!attackTargets(g, m).includes(targetEid)) return;
  m.attacked = true;
  if (!resolveEid(g, targetEid)) return;
  const atkEid = eidOf(m);
  g.fxSrc = atkEid;
  // A defender's trap may spring first; if the attacker dies or is frozen, the attack fizzles.
  if (springTrap(g, g.players[1 - m.owner], 'enemyAttack', atkEid)) {
    resolveDeaths(g);
    if (!alive(m) || isFrozen(g, m) || !resolveEid(g, targetEid)) { g.fxSrc = undefined; return; }
  }
  const defender = resolveEid(g, targetEid);
  damage(g, targetEid, m.atk, atkEid);
  if (defender?.kind === 'minion') damage(g, atkEid, defender.m.atk, targetEid);
  g.fxSrc = undefined;
  resolveDeaths(g);
}

export function endTurn(g: Game) {
  if (g.winner !== null) return;
  const p = g.players[g.current];
  for (const m of [...p.board]) if (alive(m) && CARDS[m.cardId].onTurnEnd) { g.fxSrc = eidOf(m); CARDS[m.cardId].onTurnEnd!(ctxFor(g, p, m)); }
  g.fxSrc = undefined;
  resolveDeaths(g);
  if (g.winner !== null) return;
  g.current = (1 - g.current) as 0 | 1;
  startTurn(g);
}

function startTurn(g: Game) {
  g.turn++;
  const p = g.players[g.current];
  p.maxMana = Math.min(MAX_MANA, p.maxMana + 1);
  p.mana = p.maxMana;
  p.heroPowerUsed = false;
  for (const m of p.board) { m.sick = false; m.attacked = false; }
  draw(g, p);
  for (const m of [...p.board]) if (alive(m) && CARDS[m.cardId].onTurnStart) { g.fxSrc = eidOf(m); CARDS[m.cardId].onTurnStart!(ctxFor(g, p, m)); }
  g.fxSrc = undefined;
  resolveDeaths(g);
}

export function resolveDeaths(g: Game) {
  for (let guard = 0; guard < 50; guard++) {
    const dead: { m: Minion; index: number }[] = [];
    for (const p of [g.players[g.current], g.players[1 - g.current]]) {
      p.board.forEach((m, index) => { if (!alive(m)) dead.push({ m, index }); });
    }
    if (!dead.length) break;
    const deadIds = new Set(dead.map((d) => d.m.uid));
    for (const p of g.players) {
      p.board = p.board.filter((m) => !deadIds.has(m.uid));
      for (const m of p.board) if (m.boundTo !== undefined && deadIds.has(m.boundTo)) m.boundTo = undefined;
    }
    for (const { m, index } of dead) {
      fx(g, { kind: 'death', eid: eidOf(m) });
      const def = CARDS[m.cardId];
      const owner = g.players[m.owner];
      owner.barrow.push(m.cardId);
      if (owner.barrow.length > BARROW_SIZE) owner.barrow.shift();
      const prevSrc = g.fxSrc;
      for (const ally of owner.board) {
        if (alive(ally) && CARDS[ally.cardId].onAllyDeath) { g.fxSrc = eidOf(ally); CARDS[ally.cardId].onAllyDeath!(ctxFor(g, owner, ally)); }
      }
      g.fxSrc = eidOf(m);
      if (def.onDeath) {
        def.onDeath({ ...ctxFor(g, owner), slot: Math.min(index, owner.board.length) });
      }
      g.fxSrc = prevSrc;
    }
  }
  const [a, b] = g.players;
  if (a.hp <= 0 && b.hp <= 0) g.winner = 'draw';
  else if (a.hp <= 0) g.winner = 1;
  else if (b.hp <= 0) g.winner = 0;
}

export function concede(g: Game, loser: 0 | 1) {
  if (g.winner === null) g.winner = (1 - loser) as 0 | 1;
}
