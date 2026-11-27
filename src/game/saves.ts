// Games in progress, kept in localStorage so a battle can be left and continued later.
//  - 'ai':    the full game against the AI.
//  - 'host':  the full game of an online duel we host; resuming reopens the room for anyone to rejoin.
//  - 'guest': only the redacted view we were shown, kept so the duel can be listed and rejoined by code.
//             The host's browser holds the real save.
import { CARDS } from './core';
import type { Game } from './types';

export type SaveKind = 'ai' | 'host' | 'guest';

export interface SavedGame {
  id: string;
  kind: SaveKind;
  savedAt: number;
  game: Game;
  /** Seat the local player occupies. */
  pov: 0 | 1;
  /** Online room code (host: the code to reopen; guest: the code to rejoin). */
  code?: string;
}

const KEY = 'bourn.saves.v1';
const MAX_SAVES = 20;

export const newSaveId = () => `save-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** A save is only usable if every card it mentions still exists in this version of the game. */
function compatible(s: SavedGame): boolean {
  const ok = (id: string) => id === 'hidden' || !!CARDS[id];
  try {
    return s.game.players.every((p) =>
      p.deck.every(ok) && p.hand.every((h) => ok(h.cardId)) && p.board.every((m) => ok(m.cardId)) && p.traps.every(ok) && p.barrow.every(ok));
  } catch { return false; }
}

export function listSaves(): SavedGame[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return (JSON.parse(raw) as SavedGame[]).filter(compatible).sort((a, b) => b.savedAt - a.savedAt);
  } catch { return []; }
}

const write = (saves: SavedGame[]) => {
  try { localStorage.setItem(KEY, JSON.stringify(saves.slice(0, MAX_SAVES))); } catch { /* storage full or blocked */ }
};

export const getSave = (id: string) => listSaves().find((s) => s.id === id);

/** Store the current state of a game; a finished game is removed instead. */
export function putSave(s: Omit<SavedGame, 'savedAt'>) {
  const rest = listSaves().filter((x) => x.id !== s.id);
  if (s.game.winner !== null) { write(rest); return; }
  const game: Game = structuredClone(s.game);
  game.fx = []; // effects already played; never replay them on resume
  game.fxSrc = undefined;
  write([{ ...s, game, savedAt: Date.now() }, ...rest]);
}

export function deleteSave(id: string) {
  write(listSaves().filter((x) => x.id !== id));
}
