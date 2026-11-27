// Headless AI-vs-AI simulation: catches rule bugs and gives rough class win rates.
// Usage: npx tsx scripts/sim.ts [games]
import { nextMove } from '../src/game/ai';
import { CLASSES, starterDeck, validateDeck } from '../src/game/decks';
import { attack, createGame, endTurn, playCard, useHeroPower } from '../src/game/engine';
import type { ClassId } from '../src/game/types';

const N = Number(process.argv[2] ?? 500);
for (const c of CLASSES) { const err = validateDeck(starterDeck(c)); if (err) throw new Error(`${c}: ${err}`); }
const wins: Record<string, number> = {}, games: Record<string, number> = {};
let turns = 0, stuck = 0;
for (let i = 0; i < N; i++) {
  const K = CLASSES.length;
  const a = CLASSES[i % K] as ClassId, b = CLASSES[Math.floor(i / K) % K] as ClassId;
  const g = createGame([starterDeck(a), starterDeck(b)]);
  let moves = 0;
  while (g.winner === null && g.turn < 120) {
    let n = 0;
    for (;;) {
      const m = nextMove(g);
      if (m.type === 'end' || ++n > 40) { if (n > 40) stuck++; break; }
      if (m.type === 'play') playCard(g, m.handUid, m.target);
      else if (m.type === 'power') useHeroPower(g, m.target);
      else attack(g, m.uid, m.target);
      moves++;
      if (g.winner !== null) break;
    }
    if (g.winner === null) endTurn(g);
  }
  turns += g.turn;
  games[a] = (games[a] ?? 0) + 1; games[b] = (games[b] ?? 0) + 1;
  if (g.winner === 0) wins[a] = (wins[a] ?? 0) + 1;
  if (g.winner === 1) wins[b] = (wins[b] ?? 0) + 1;
}
console.log(`games ${N}, avg turns ${(turns / N).toFixed(1)}, stuck turns ${stuck}`);
for (const c of CLASSES) console.log(c.padEnd(12), (((wins[c] ?? 0) / games[c]) * 100).toFixed(1) + '%');
