// Peer-to-peer link between two browsers (WebRTC data channel via PeerJS).
// The host's browser is authoritative: it runs the engine, the guest sends move
// intents and receives (redacted) state snapshots.
import Peer, { type DataConnection } from 'peerjs';
import type { Move } from '../game/ai';
import type { ClassId, Game } from '../game/types';

export const PROTOCOL = 1;
const PREFIX = 'bourn-duel-';

export type NetMsg =
  | { t: 'hello'; protocol: number; deck: { cls: ClassId; cards: string[]; name: string } }
  | { t: 'reject'; reason: string }
  | { t: 'state'; state: Game; move?: Move; cardId?: string; actor?: 0 | 1 }
  | { t: 'move'; move: Move }
  | { t: 'concede' };

export interface Link {
  send(msg: NetMsg): void;
  onMessage(cb: (msg: NetMsg) => void): () => void;
  onClose(cb: () => void): () => void;
  close(): void;
}

function wrap(conn: DataConnection, peer: Peer): Link {
  const msgs = new Set<(m: NetMsg) => void>();
  const closes = new Set<() => void>();
  // Buffer messages that arrive before anyone subscribes (e.g. while screens switch).
  const backlog: NetMsg[] = [];
  conn.on('data', (d) => {
    const m = d as NetMsg;
    if (msgs.size) msgs.forEach((cb) => cb(m));
    else backlog.push(m);
  });
  const fireClose = () => closes.forEach((cb) => cb());
  conn.on('close', fireClose);
  conn.on('error', fireClose);
  peer.on('disconnected', () => { /* signalling lost; the data channel may still live */ });
  return {
    send: (m) => { if (conn.open) conn.send(m); },
    onMessage: (cb) => {
      msgs.add(cb);
      while (backlog.length) cb(backlog.shift()!);
      return () => msgs.delete(cb);
    },
    onClose: (cb) => { closes.add(cb); return () => closes.delete(cb); },
    close: () => { conn.close(); peer.destroy(); },
  };
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export const inviteUrl = (code: string) => `${location.origin}${location.pathname}?join=${code}`;

export interface HostSession {
  code: string;
  /** Resolves with the first guest that connects. */
  guest: Promise<Link>;
  cancel(): void;
}

/** Open a room. With `preferCode` (resuming a saved duel) the old code is reused so old invite links still
 *  work; if the signalling server still holds it, a fresh code is used instead. */
export function hostGame(preferCode?: string): Promise<HostSession> {
  return new Promise((resolve, reject) => {
    const code = preferCode ?? newCode();
    const peer = new Peer(PREFIX + code);
    let settled = false;
    peer.on('error', (e) => {
      if (settled) return;
      settled = true;
      peer.destroy();
      if (preferCode && (e as { type?: string }).type === 'unavailable-id') hostGame().then(resolve, reject);
      else reject(e);
    });
    peer.on('open', () => {
      settled = true;
      const guest = new Promise<Link>((res) => {
        peer.on('connection', (conn) => {
          conn.on('open', () => res(wrap(conn, peer)));
        });
      });
      resolve({ code, guest, cancel: () => peer.destroy() });
    });
  });
}

export function joinGame(code: string): Promise<Link> {
  return new Promise((resolve, reject) => {
    const peer = new Peer();
    const timer = setTimeout(() => { peer.destroy(); reject(new Error('Could not reach that game. Check the code and that your friend is still waiting.')); }, 15000);
    peer.on('error', (e) => { clearTimeout(timer); peer.destroy(); reject(e); });
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true, serialization: 'json' });
      conn.on('open', () => { clearTimeout(timer); resolve(wrap(conn, peer)); });
    });
  });
}

/** Strip information the viewer must not see: the opponent's hand, traps, and both deck orders. */
export function redactFor(g: Game, viewer: 0 | 1): Game {
  const s: Game = structuredClone(g);
  for (const p of s.players) {
    p.deck = p.deck.map(() => 'hidden');
    if (p.idx !== viewer) {
      p.hand = p.hand.map((h) => ({ uid: h.uid, cardId: 'hidden' }));
      p.traps = p.traps.map(() => 'hidden');
    }
  }
  s.fxSrc = undefined;
  return s;
}
