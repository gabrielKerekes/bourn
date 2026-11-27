// A greedy, readable AI. It picks one move at a time so the UI can animate each.
import { CARDS, alive, getCard, heroEid, resolveEid } from './core';
import { attackTargets, canAttack, canPlay, canUsePower, cardTargets, heroPower, targetsFor } from './engine';
import type { AiHint, Game, Minion, Player } from './types';

export type Move =
  | { type: 'play'; handUid: number; target?: string }
  | { type: 'power'; target?: string }
  | { type: 'attack'; uid: number; target: string }
  | { type: 'end' };

const value = (m: Minion) => m.atk + m.hp + (m.keywords.includes('guard') ? 1 : 0);
const minionOf = (g: Game, eid: string) => { const r = resolveEid(g, eid); return r?.kind === 'minion' ? r.m : undefined; };

function chooseTarget(g: Game, p: Player, hint: AiHint | undefined, targets: string[], isSpell: boolean): string | undefined | null {
  // null = "don't play this right now"
  const enemyT = targets.filter((e) => (e[0] === 'h' ? e !== heroEid(p) : minionOf(g, e)?.owner !== p.idx));
  const friendT = targets.filter((e) => !enemyT.includes(e));
  const enemyMins = enemyT.map((e) => minionOf(g, e)).filter(Boolean) as Minion[];
  const friendMins = friendT.map((e) => minionOf(g, e)).filter(Boolean) as Minion[];
  const best = (ms: Minion[], score: (m: Minion) => number) => ms.slice().sort((a, b) => score(b) - score(a))[0];

  switch (hint) {
    case 'damage': {
      const small = enemyMins.filter((m) => m.hp <= 3 && !m.keywords.includes('ward'));
      const m = best(small, value) ?? best(enemyMins, (x) => x.atk);
      if (m) return `m${m.uid}`;
      if (enemyT.includes(heroEid(1 - p.idx))) return heroEid(1 - p.idx);
      return isSpell ? null : undefined;
    }
    case 'destroy': {
      const m = best(enemyMins, value);
      if (!m || (isSpell && value(m) < 6)) return isSpell ? null : undefined;
      return `m${m.uid}`;
    }
    case 'freeze': {
      const m = best(enemyMins, (x) => x.atk);
      return m ? `m${m.uid}` : isSpell ? null : undefined;
    }
    case 'bind': {
      if (enemyMins.length) return `m${best(enemyMins, (x) => x.atk)!.uid}`;
      if (friendMins.length && g.players[1 - p.idx].board.some(alive)) return `m${best(friendMins, (x) => x.hp)!.uid}`;
      return isSpell ? null : undefined;
    }
    case 'consume': {
      const food = best(friendMins, (x) => -value(x) + (CARDS[x.cardId].tribe === 'Void' ? 3 : 0));
      if (!food) return isSpell ? null : undefined;
      if (isSpell && value(food) > 4) return null;
      return `m${food.uid}`;
    }
    case 'heal': {
      if (p.hp <= p.maxHp - 4 && friendT.includes(heroEid(p))) return heroEid(p);
      const hurt = best(friendMins.filter((m) => m.hp < m.maxHp), (x) => x.maxHp - x.hp);
      if (hurt) return `m${hurt.uid}`;
      return isSpell ? null : friendT[0];
    }
    case 'buff':
    default: {
      const cool = friendMins.filter((x) => x.heat < 2);
      const m = best(cool.length ? cool : friendMins, (x) => x.atk + x.hp);
      if (m) return `m${m.uid}`;
      return isSpell ? null : undefined;
    }
  }
}

export function nextMove(g: Game): Move {
  const p = g.players[g.current];
  const op = g.players[1 - p.idx];

  // 1. Lethal check: swing face if we can.
  const attackers = p.board.filter((m) => canAttack(g, m));
  const guards = op.board.some((m) => alive(m) && m.keywords.includes('guard'));
  const faceDmg = attackers.filter((m) => attackTargets(g, m).includes(heroEid(op))).reduce((s, m) => s + m.atk, 0);
  if (!guards && faceDmg >= op.hp + op.armor) {
    const m = attackers.find((x) => attackTargets(g, x).includes(heroEid(op)))!;
    return { type: 'attack', uid: m.uid, target: heroEid(op) };
  }

  // 2. Play cards, most expensive first.
  const hand = p.hand
    .filter((h) => canPlay(g, p, h.uid).ok)
    .sort((a, b) => getCard(b.cardId).cost - getCard(a.cardId).cost);
  for (const h of hand) {
    const c = getCard(h.cardId);
    if (c.id === 'ember-of-chance') {
      const enables = p.hand.some((o) => o.uid !== h.uid && !getCard(o.cardId).bloodPrice && getCard(o.cardId).cost === p.mana + 1);
      if (!enables) continue;
      return { type: 'play', handUid: h.uid };
    }
    if (c.bloodPrice && p.hp - c.cost < 12) continue;
    if (c.id === 'flash-of-ruin' && p.metals < 4) continue;
    if (c.id === 'wax-fever' && !p.board.some((m) => m.boundTo !== undefined)) continue;
    if (c.id === 'highstorm' && op.board.filter(alive).length < p.board.filter(alive).length + 2) continue;
    if (c.target) {
      const t = chooseTarget(g, p, c.ai, cardTargets(g, p, c.id), c.type === 'spell');
      if (t === null) continue;
      return { type: 'play', handUid: h.uid, target: t };
    }
    return { type: 'play', handUid: h.uid };
  }

  // 3. Hero power.
  if (canUsePower(g, p)) {
    const hp = heroPower(p);
    if (!hp.target) return { type: 'power' };
    const t = chooseTarget(g, p, hp.ai, targetsFor(g, p, hp.target), true);
    if (t) return { type: 'power', target: t };
  }

  // 4. Attacks.
  for (const m of attackers) {
    const targets = attackTargets(g, m);
    let bestT: string | undefined;
    let bestScore = -Infinity;
    for (const t of targets) {
      const e = minionOf(g, t);
      if (!e) continue;
      const kills = m.atk >= e.hp && !e.keywords.includes('ward');
      const survives = e.atk < m.hp || m.keywords.includes('ward');
      let s = -Infinity;
      if (kills && survives) s = 10 + value(e);
      else if (kills && value(e) >= value(m)) s = 5 + value(e) - value(m);
      else if (e.keywords.includes('guard')) s = -5 + (survives ? 3 : 0) - e.hp;
      if (s > bestScore) { bestScore = s; bestT = t; }
    }
    if (bestT && bestScore > -Infinity) return { type: 'attack', uid: m.uid, target: bestT };
    if (targets.includes(heroEid(op))) return { type: 'attack', uid: m.uid, target: heroEid(op) };
  }

  return { type: 'end' };
}
