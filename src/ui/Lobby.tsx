import { useEffect, useRef, useState } from 'react';
import { HEROES } from '../game/core';
import { HERO_BY_CLASS } from '../game/cards';
import { CLASS_INFO, validateDeck } from '../game/decks';
import { createGame } from '../game/engine';
import type { Deck } from '../game/types';
import { PROTOCOL, hostGame, inviteUrl, joinGame, redactFor, type HostSession, type Link, type NetMsg } from '../net/net';
import { Art, Glyph } from './Art';
import type { BattleMode } from './Battle';
import { PALETTE } from './theme';
import { DeckTile, Panel } from './menu/Panel';
import { Flame } from './menu/Scene';

type Phase = { name: 'pick' } | { name: 'hosting'; code?: string } | { name: 'joining' };

export function Lobby({ decks, initialCode, onStart, onBack }: {
  decks: Deck[]; initialCode?: string; onStart: (m: BattleMode) => void; onBack: () => void;
}) {
  const playable = decks.filter((d) => !validateDeck(d));
  const [deck, setDeck] = useState<Deck>(playable[0]);
  const [code, setCode] = useState(initialCode ?? '');
  const [phase, setPhase] = useState<Phase>({ name: 'pick' });
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const session = useRef<HostSession | null>(null);
  const started = useRef(false);

  useEffect(() => () => { if (!started.current) session.current?.cancel(); }, []);

  const fail = (e: unknown) => {
    setError(e instanceof Error ? e.message : String(e));
    setPhase({ name: 'pick' });
  };

  const host = async () => {
    setError(null);
    setPhase({ name: 'hosting' });
    try {
      const s = await hostGame();
      session.current = s;
      setPhase({ name: 'hosting', code: s.code });
      const link = await s.guest;
      const off = link.onMessage((msg: NetMsg) => {
        if (msg.t !== 'hello') return;
        off();
        const guestDeck: Deck = { id: 'guest', name: msg.deck.name, cls: msg.deck.cls, cards: msg.deck.cards };
        const problem = msg.protocol !== PROTOCOL ? 'Game versions differ — both players should refresh.' : validateDeck(guestDeck);
        if (problem) { link.send({ t: 'reject', reason: problem }); setTimeout(() => link.close(), 300); fail(`Opponent's deck was rejected: ${problem}`); return; }
        const game = createGame([{ cls: deck.cls, cards: deck.cards }, { cls: guestDeck.cls, cards: guestDeck.cards }]);
        link.send({ t: 'state', state: redactFor(game, 1) });
        started.current = true;
        onStart({ kind: 'host', link, game });
      });
    } catch (e) { fail(e); }
  };

  const join = async () => {
    if (!code.trim()) { setError('Enter the code your friend gave you.'); return; }
    setError(null);
    setPhase({ name: 'joining' });
    let link: Link;
    try { link = await joinGame(code); } catch (e) { fail(e); return; }
    const off = link.onMessage((msg) => {
      if (msg.t === 'reject') { off(); link.close(); fail(msg.reason); }
      if (msg.t === 'state') { off(); started.current = true; onStart({ kind: 'guest', link, initial: msg.state }); }
    });
    link.send({ t: 'hello', protocol: PROTOCOL, deck: { cls: deck.cls, cards: deck.cards, name: deck.name } });
  };

  const cancel = () => { session.current?.cancel(); session.current = null; setPhase({ name: 'pick' }); };
  const copy = async (text: string, what = 'link') => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(null), 1500); } catch { /* clipboard blocked */ }
  };

  const h = deck ? HEROES[HERO_BY_CLASS[deck.cls]] : null;
  const yourDeck = deck && h && (
    <div className="lobby-you" style={{ ['--cls' as string]: PALETTE[deck.cls].main }}>
      <span className="lobby-you-art"><Art cls={deck.cls} icon={h.icon} seed={h.id} shape="portrait" intensity={0} /></span>
      <span><small>You bring</small><b>{deck.name}</b><em>{h.name}, {CLASS_INFO[deck.cls].name}</em></span>
    </div>
  );
  const waiting = (text: string) => (
    <div className="waiting">
      <div className="ward-ring" aria-hidden>
        <svg viewBox="0 0 100 100" className="ward-runes">
          <circle cx="50" cy="50" r="44" />
          <circle cx="50" cy="50" r="36" strokeDasharray="2 6" />
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M50 4v8M47 8h6" transform={`rotate(${i * 30} 50 50)`} />)}
        </svg>
        <Flame className="waiting-flame" />
      </div>
      <p className="waiting-text">{text}<span className="dots"><i>.</i><i>.</i><i>.</i></span></p>
    </div>
  );

  return (
    <Panel className="lobby" kicker="Online Duel" title="Duel a Friend" onBack={() => { cancel(); onBack(); }}>
      {phase.name === 'pick' && (
        <div className="lobby-grid">
          <section className="lobby-decks">
            <h3 className="section-label">1 · Choose your deck</h3>
            <div className="menu-scroll lobby-deck-scroll">
              <div className="deck-choices">
                {playable.map((d) => (
                  <DeckTile key={d.id} deck={d} starter={d.id.startsWith('starter-')} on={deck?.id === d.id} onClick={() => setDeck(d)} />
                ))}
              </div>
            </div>
          </section>
          <section className="lobby-side">
            <h3 className="section-label">2 · Open the way</h3>
            {yourDeck}
            <div className="lobby-actions">
              <div className="lobby-card host-card">
                <Glyph icon="gi:candle-light" className="lobby-card-icon" />
                <h3>Host</h3>
                <p>Open a duel and send the invite link to a friend.</p>
                <button className="btn big" onClick={host} disabled={!deck}>Host a Duel</button>
              </div>
              <div className="lobby-or"><span>or</span></div>
              <div className={`lobby-card join-card ${initialCode ? 'invited' : ''}`}>
                {initialCode && <span className="invited-tag">You have been invited</span>}
                <Glyph icon="gi:wax-seal" className="lobby-card-icon" />
                <h3>Join</h3>
                <p>Enter the five-letter code your friend sent you.</p>
                <input className="code-input" maxLength={5} placeholder="CODE" aria-label="Duel code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && join()} />
                <button className="btn big" onClick={join} disabled={!deck}>Join Duel</button>
              </div>
            </div>
            <ol className="lobby-steps">
              <li><b>Host</b> a duel and send the code or link.</li>
              <li>Your friend picks a deck and <b>joins</b>.</li>
              <li>The candle is lit — the duel begins at once.</li>
            </ol>
            {error && (
              <div className="lobby-error" role="alert">
                <Glyph icon="gi:broken-shield" className="lobby-error-icon" />
                <div><b>The way is closed.</b><span>{error}</span></div>
                <button className="lobby-error-x" aria-label="Dismiss" onClick={() => setError(null)}>×</button>
              </div>
            )}
          </section>
        </div>
      )}

      {phase.name === 'hosting' && (
        <div className="lobby-wait">
          {phase.code ? (
            <>
              <p className="wait-lead">Send this code to your opponent</p>
              <div className="invite-code" aria-label={`Room code ${phase.code}`}>
                {phase.code.split('').map((ch, i) => <span key={i} style={{ ['--i' as string]: i }}>{ch}</span>)}
              </div>
              <div className="invite-link">
                <input readOnly aria-label="Invite link" value={inviteUrl(phase.code)} onFocus={(e) => e.target.select()} />
                <button className="btn small" onClick={() => copy(inviteUrl(phase.code!))}>{copied === 'link' ? 'Copied ✓' : 'Copy Link'}</button>
                <button className="btn ghost small" onClick={() => copy(phase.code!, 'code')}>{copied === 'code' ? 'Copied ✓' : 'Copy Code'}</button>
              </div>
              {waiting('Waiting for a challenger')}
            </>
          ) : (
            waiting('Opening a path through the fog')
          )}
          {yourDeck}
          <button className="btn ghost" onClick={cancel}>Cancel</button>
        </div>
      )}

      {phase.name === 'joining' && (
        <div className="lobby-wait">
          <p className="wait-lead">Seeking duel</p>
          <div className="join-code">{code.split('').map((ch, i) => <span key={i} style={{ ['--i' as string]: i }}>{ch}</span>)}</div>
          {waiting(`Seeking duel ${code}`)}
          {yourDeck}
          <button className="btn ghost" onClick={() => setPhase({ name: 'pick' })}>Cancel</button>
        </div>
      )}
    </Panel>
  );
}
