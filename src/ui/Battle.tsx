// The battle screen and its controller. One component serves three modes:
//  - 'ai':    local engine, the AI plays seat 1.
//  - 'host':  local engine is authoritative; the remote guest plays seat 1.
//  - 'guest': we play seat 1; we send move intents and render the host's state snapshots.
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactElement } from 'react';
import { nextMove, type Move } from '../game/ai';
import { CARDS, HEROES, SEASONS, getCard, isFrozen, season } from '../game/core';
import { deleteSave, putSave } from '../game/saves';
import {
  attack, attackTargets, canAttack, canPlay, canUsePower, cardTargets, concede, endTurn, heroPower, playCard,
  targetsFor, useHeroPower,
} from '../game/engine';
import type { Game, Minion } from '../game/types';
import { redactFor, type Link, type NetMsg } from '../net/net';
import { Glyph } from './Art';
import { Board, HeroRow, Pile, hasMoves } from './BattleParts';
import { CardView, KEYWORD_HELP, keywordsIn } from './CardView';
import { FxDirector } from './fx/director';
import { delay, nextKey, useFx } from './fx/useFx';
import { Ambient } from './fx/Ambient';

/** Every battle autosaves under `saveId` until it ends. Online modes remember their room `code`. */
export type BattleMode =
  | { kind: 'ai'; game: Game; saveId: string }
  | { kind: 'host'; link: Link; game: Game; saveId: string; code: string }
  | { kind: 'guest'; link: Link; initial: Game; saveId: string; code: string };

type Selection =
  | { kind: 'card'; handUid: number; targets: string[]; source: string }
  | { kind: 'power'; targets: string[]; source: string }
  | { kind: 'attack'; uid: number; targets: string[]; source: string };

interface Line { key: string; x1: number; y1: number; x2: number; y2: number }

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

/** `onExit(true)` asks to reconnect: reinvite (host) or rejoin (guest) a dropped duel. */
export function Battle({ mode, onExit }: { mode: BattleMode; onExit: (reconnect?: boolean) => void }) {
  const pov: 0 | 1 = mode.kind === 'guest' ? 1 : 0;
  const gRef = useRef<Game | null>(null);
  if (!gRef.current) gRef.current = mode.kind === 'guest' ? mode.initial : mode.game;
  const g = gRef.current;
  const me = g.players[pov];
  const foe = g.players[1 - pov];
  const link = mode.kind === 'ai' ? null : mode.link;

  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [sel, setSel] = useState<Selection | null>(null);
  const [busy, setBusy] = useState(false);
  const [showcase, setShowcase] = useState<{ cardId: string; mine: boolean; key: number; wait?: boolean } | null>(null);
  const [banner, setBanner] = useState<{ text: string; key: number; mine: boolean } | null>(null);
  const [overShown, setOverShown] = useState(g.winner !== null);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [lines, setLines] = useState<Line[]>([]);
  const [disconnected, setDisconnected] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const aiRunning = useRef(false);
  const endRef = useRef<HTMLButtonElement>(null);
  const handSeen = useRef(new Set<string>());
  const finaleRan = useRef(g.winner !== null);
  const fx = useFx(rootRef, () => gRef.current!, pov);

  const el = (eid: string) => rootRef.current?.querySelector<HTMLElement>(`[data-eid="${eid}"]`) ?? null;
  const rootOffset = () => rootRef.current?.getBoundingClientRect() ?? new DOMRect();
  const enqueue = (job: () => Promise<void>) => { queue.current = queue.current.then(job).catch((e) => console.error(e)); };
  const turnBanner = () => {
    const cur = gRef.current!.current;
    setBanner({ text: cur === pov ? 'Your Turn' : 'The Enemy Stirs', key: nextKey(), mine: cur === pov });
    fx.turnStart(cur === pov, cur);
  };

  const save = useCallback(() => {
    putSave({ id: mode.saveId, kind: mode.kind, game: gRef.current!, pov, code: mode.kind === 'ai' ? undefined : mode.code });
  }, [mode, pov]);

  /** Apply a state change, autosave it, and play the resulting fx. */
  const apply = useCallback((fn: () => void) => {
    fx.snapshot();
    fn();
    save();
    rerender();
    requestAnimationFrame(() => requestAnimationFrame(() => fx.process(gRef.current!)));
  }, [fx.snapshot, fx.process, save]);

  /** Animate a move. `doApply` performs the actual state change at the right moment. */
  const runMove = useCallback(async (m: Move, doApply: () => void, cardId: string | undefined, actor: 0 | 1) => {
    const mine = actor === pov;
    if (m.type === 'play') {
      // Never reveal what the opponent can't see: their traps stay face-down, hidden ids stay hidden.
      const reveal = !!cardId && cardId !== 'hidden' && !(CARDS[cardId]?.trap && !mine);
      const card = reveal ? CARDS[cardId!] : undefined;
      const handEl = el(mine ? `hand-${m.handUid}` : `fh-${m.handUid}`);
      const ghost = fx.ghostOf(handEl);
      if (handEl) handEl.style.visibility = 'hidden';
      const restore = () => { if (handEl) handEl.style.visibility = ''; };
      if (!card || card.trap) {
        // face-down: the card slips to its hero
        const hero = fx.box(`h${actor}`);
        if (hero) await fx.fly(ghost, hero, { dur: 420, scale: 0.3, fade: true, spin: mine ? -24 : 24 });
        else FxDirector.drop(ghost);
        apply(doApply);
        restore();
        await delay(mine ? 250 : 450);
      } else if (mine && card.type === 'minion') {
        // straight from the hand onto the board
        fx.setContext({ playedFrom: ghost ?? undefined });
        apply(doApply);
        restore();
        await delay(450);
      } else {
        // revealed: the card is shown first (the opponent's flips over as it arrives)
        setShowcase({ cardId: cardId!, mine, key: nextKey(), wait: true });
        await nextFrame();
        const sc = rootRef.current?.querySelector<HTMLElement>('.fx-showcase');
        const scCard = sc?.firstElementChild as HTMLElement | null;
        if (sc && scCard && ghost) {
          const r = scCard.getBoundingClientRect();
          const o = rootOffset();
          await fx.fly(ghost, { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, w: r.width, h: r.height }, {
            dur: mine ? 260 : 340, scale: r.height / (ghost.offsetHeight || r.height), flip: !mine, arc: mine ? 30 : -30,
          });
        } else FxDirector.drop(ghost);
        setShowcase((x) => (x ? { ...x, wait: false } : x));
        await delay(mine ? 160 : 620);
        if (card.type === 'spell' && m.target) await fx.cast(`h${actor}`, m.target);
        if (card.type === 'minion') {
          const g2 = fx.ghostOf(rootRef.current?.querySelector<HTMLElement>('.fx-showcase > *') ?? null);
          fx.setContext({ playedFrom: g2 ?? undefined });
          setShowcase(null);
        }
        apply(doApply);
        restore();
        await delay(card.type === 'minion' ? 420 : 520);
        setShowcase(null);
      }
    } else if (m.type === 'attack') {
      await fx.lunge(`m${m.uid}`, m.target, () => apply(doApply));
    } else if (m.type === 'power') {
      await fx.powerFlare(actor);
      fx.setContext({ origin: { [`h${actor}`]: `power-${actor}` } });
      if (m.target) await fx.cast(`h${actor}`, m.target, `power-${actor}`);
      apply(doApply);
    } else {
      apply(doApply);
    }
    if (m.type === 'end' && gRef.current!.winner === null) turnBanner();
  }, [apply, fx, pov]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- authoritative path (ai / host)

  const broadcast = useCallback((m?: Move, cardId?: string, actor?: 0 | 1) => {
    if (mode.kind !== 'host') return;
    const hiddenCard = cardId && CARDS[cardId]?.trap ? undefined : cardId;
    mode.link.send({ t: 'state', state: redactFor(gRef.current!, 1), move: m, cardId: hiddenCard, actor });
  }, [mode]);

  const engineOp = (m: Move) => {
    const gg = gRef.current!;
    if (m.type === 'play') playCard(gg, m.handUid, m.target);
    else if (m.type === 'power') useHeroPower(gg, m.target);
    else if (m.type === 'attack') attack(gg, m.uid, m.target);
    else endTurn(gg);
  };

  const perform = useCallback(async (m: Move) => {
    const gg = gRef.current!;
    const actor = gg.current;
    const cardId = m.type === 'play' ? gg.players[actor].hand.find((h) => h.uid === m.handUid)?.cardId : undefined;
    if (m.type === 'play' && !cardId) { broadcast(); return; }
    await runMove(m, () => { engineOp(m); broadcast(m, cardId, actor); }, cardId, actor);
  }, [runMove, broadcast]);

  /** The local player wants to make a move. */
  const act = (m: Move) => {
    setSel(null);
    setBusy(true);
    if (mode.kind === 'guest') { mode.link.send({ t: 'move', move: m }); return; } // busy clears when the host's state arrives
    enqueue(async () => { await perform(m); setBusy(false); });
  };

  // ---- AI driver
  useEffect(() => {
    if (mode.kind !== 'ai' || g.current !== 1 || g.winner !== null || aiRunning.current) return;
    aiRunning.current = true;
    setBusy(true);
    enqueue(async () => {
      await delay(1100);
      for (let i = 0; i < 40 && g.winner === null; i++) {
        const mv = nextMove(g);
        if (mv.type === 'end') break;
        await perform(mv);
        await delay(420);
      }
      if (g.winner === null) await perform({ type: 'end' });
      aiRunning.current = false;
      setBusy(false);
    });
  }, [g, g.turn, g.current, perform, mode.kind]);

  // ---- network wiring
  useEffect(() => {
    if (!link) return;
    const offMsg = link.onMessage((msg: NetMsg) => {
      if (mode.kind === 'host') {
        if (msg.t === 'move') {
          enqueue(async () => {
            if (gRef.current!.current === 1 && gRef.current!.winner === null) await perform(msg.move);
            else broadcast();
          });
        } else if (msg.t === 'concede') {
          enqueue(async () => apply(() => { concede(gRef.current!, 1); broadcast(); }));
        }
      } else if (msg.t === 'state') {
        enqueue(async () => {
          const next = msg.state;
          if (msg.move && msg.actor !== undefined) await runMove(msg.move, () => { gRef.current = next; }, msg.cardId, msg.actor);
          else apply(() => { gRef.current = next; });
          setBusy(false);
        });
      }
    });
    const offClose = link.onClose(() => setDisconnected(true));
    return () => { offMsg(); offClose(); };
  }, [link, mode.kind, perform, runMove, broadcast, apply]);

  useEffect(() => () => link?.close(), [link]);
  useEffect(() => { save(); turnBanner(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- binding chains between minions
  useLayoutEffect(() => {
    const o = rootOffset();
    const next: Line[] = [];
    for (const p of g.players) for (const m of p.board) {
      if (m.boundTo === undefined) continue;
      const a = el(`m${m.uid}`)?.getBoundingClientRect();
      const b = el(`m${m.boundTo}`)?.getBoundingClientRect();
      if (a && b) next.push({ key: `${m.uid}-${m.boundTo}`, x1: a.left - o.left + a.width / 2, y1: a.top - o.top + a.height / 2, x2: b.left - o.left + b.width / 2, y2: b.top - o.top + b.height / 2 });
    }
    if (JSON.stringify(next) !== JSON.stringify(lines)) {
      for (const l of lines) if (!next.some((n) => n.key === l.key)) fx.chainSnap(l.x1, l.y1, l.x2, l.y2);
      setLines(next);
    }
  });

  // ---- freshly drawn cards fly in from their deck
  useLayoutEffect(() => {
    const seen = handSeen.current;
    const cur = new Set<string>();
    const fresh: { node: HTMLElement; from: DOMRect | null; inner: boolean }[] = [];
    const pile = (who: string) => {
      const w = rootRef.current?.querySelector(`[data-fx="pile-${who}"]`);
      return (w?.querySelector('.pile-stack') ?? w)?.getBoundingClientRect() ?? null;
    };
    const track = (k: string, from: () => DOMRect | null, inner: boolean) => {
      cur.add(k);
      if (seen.has(k)) return;
      const n = el(k);
      if (n) fresh.push({ node: n, from: from(), inner });
    };
    for (const h of me.hand) track(`hand-${h.uid}`, () => pile('me'), true);
    for (const h of foe.hand) track(`fh-${h.uid}`, () => pile('foe'), false);
    handSeen.current = cur;
    if (fresh.length) fx.dealIn(fresh);
  });

  // ---- the finale: let the killing blow land, then crack the fallen hero before the verdict
  useEffect(() => {
    if (g.winner === null || finaleRan.current) return;
    finaleRan.current = true;
    const w = g.winner;
    void (async () => {
      await delay(500);
      await fx.finale(w === 'draw' ? [0, 1] : [(1 - w) as 0 | 1], w === 'draw' ? null : w);
      setOverShown(true);
    })();
  }, [g.winner]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const myTurn = g.current === pov && !busy && g.winner === null && !disconnected;
  const say = (text: string) => setToast({ text, key: nextKey() });

  // ---- input
  const onHandClick = (uid: number) => {
    if (!myTurn) return;
    const hc = me.hand.find((h) => h.uid === uid)!;
    const chk = canPlay(g, me, uid);
    if (!chk.ok) { if (chk.reason) say(chk.reason); return; }
    const c = getCard(hc.cardId);
    if (c.target && !c.trap) {
      const targets = cardTargets(g, me, c.id);
      if (targets.length) { setSel({ kind: 'card', handUid: uid, targets, source: `hand-${uid}` }); return; }
    }
    act({ type: 'play', handUid: uid });
  };

  const onPowerClick = () => {
    if (!myTurn) return;
    if (!canUsePower(g, me)) { say(me.heroPowerUsed ? 'Already used this turn' : 'Cannot use that now'); return; }
    const hp = heroPower(me);
    if (hp.target) setSel({ kind: 'power', targets: targetsFor(g, me, hp.target), source: `power-${pov}` });
    else act({ type: 'power' });
  };

  const onTargetClick = (eid: string, m?: Minion) => {
    if (sel && sel.targets.includes(eid)) {
      const s = sel;
      if (s.kind === 'card') act({ type: 'play', handUid: s.handUid, target: eid });
      else if (s.kind === 'power') act({ type: 'power', target: eid });
      else act({ type: 'attack', uid: s.uid, target: eid });
      return;
    }
    if (m && m.owner === pov && myTurn) {
      if (canAttack(g, m)) {
        const targets = attackTargets(g, m);
        if (targets.length) { setSel({ kind: 'attack', uid: m.uid, targets, source: `m${m.uid}` }); return; }
        say('No valid targets');
      } else if (!m.attacked && m.sick) say('Just arrived — it cannot attack yet');
      else if (isFrozen(g, m)) say('Frozen');
      else if (m.attacked) say('Already attacked');
    }
    setSel(null);
  };

  const onConcede = () => {
    if (!confirm('Concede this battle?')) return;
    if (mode.kind === 'ai') { deleteSave(mode.saveId); onExit(); return; }
    if (mode.kind === 'guest') { mode.link.send({ t: 'concede' }); return; }
    enqueue(async () => apply(() => { concede(gRef.current!, 0); broadcast(); }));
  };

  const targetable = (eid: string) => !!sel?.targets.includes(eid);

  // ---- targeting arrow
  let arrow: ReactElement | null = null;
  if (sel) {
    const s = el(sel.source)?.getBoundingClientRect();
    if (s) {
      const o = rootOffset();
      const x1 = s.left - o.left + s.width / 2, y1 = s.top - o.top + s.height / 2;
      const x2 = mouse.x, y2 = mouse.y;
      const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 80;
      arrow = (
        <svg className="arrow-layer">
          <defs>
            <marker id="arrowhead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#ff5a3c" />
            </marker>
          </defs>
          <path d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`} className="arrow-path" markerEnd="url(#arrowhead)" />
          <circle cx={x1} cy={y1} r="10" className="arrow-origin" />
        </svg>
      );
    }
  }

  const s = season(g);
  const won = g.winner === pov;
  const lost = g.winner === 1 - pov;

  return (
    <div
      className={`battle ${sel ? 'is-targeting' : ''} pov-${pov}`}
      ref={rootRef}
      onMouseMove={(e) => { if (sel) { const o = rootOffset(); setMouse({ x: e.clientX - o.left, y: e.clientY - o.top }); } }}
      onContextMenu={(e) => { e.preventDefault(); setSel(null); }}
      onClick={() => setSel(null)}
    >
      <div className="battle-bg" />
      <div className="fog fog-a" /><div className="fog fog-b" />

      {/* ---------------- left: inspect + log */}
      <aside className="side side-left" onClick={(e) => e.stopPropagation()}>
        <div className="inspect">
          {inspect && CARDS[inspect] ? (
            <>
              <CardView card={getCard(inspect)} size={1.05} />
              <div className="kw-help">
                {keywordsIn(getCard(inspect).text).map((k) => (
                  <div key={k}><b>{k}</b> — {KEYWORD_HELP[k]}</div>
                ))}
              </div>
            </>
          ) : (
            <div className="inspect-empty">Hover a card or minion to study it.</div>
          )}
        </div>
        <div className="battle-log">
          {g.log.slice(-9).reverse().map((l) => (
            <div key={l.id} className={`log-row ${l.player === pov ? 'log-me' : 'log-foe'}`} onMouseEnter={() => l.cardId && setInspect(l.cardId)}>
              <span className="log-who">{l.player === pov ? 'You' : 'Foe'}</span> {l.text}
            </div>
          ))}
        </div>
      </aside>

      {/* ---------------- center */}
      <main className="field">
        <Ambient />
        <div className="enemy-hand">
          {foe.hand.map((h, i) => (
            <div key={h.uid} data-eid={`fh-${h.uid}`} className="card-back" style={{ transform: `rotate(${(i - (foe.hand.length - 1) / 2) * -4}deg)` }}>
              <Glyph icon="gi:all-seeing-eye" />
            </div>
          ))}
        </div>

        <HeroRow
          g={g} p={foe} enemy targetable={targetable(`h${foe.idx}`)}
          onHero={(e) => { e.stopPropagation(); onTargetClick(`h${foe.idx}`); }}
          onInspect={setInspect}
        />

        <Board g={g} p={foe} targetable={targetable} onMinion={onTargetClick} onInspect={setInspect} />
        <div className="midline"><span /></div>
        <Board g={g} p={me} targetable={targetable} selectedUid={sel?.kind === 'attack' ? sel.uid : undefined} onMinion={onTargetClick} onInspect={setInspect} myTurn={myTurn} />

        <HeroRow
          g={g} p={me} targetable={targetable(`h${me.idx}`)}
          onHero={(e) => { e.stopPropagation(); onTargetClick(`h${me.idx}`); }}
          onPower={(e) => { e.stopPropagation(); onPowerClick(); }}
          powerReady={myTurn && canUsePower(g, me)}
          onInspect={setInspect}
        />

        <div className="hand">
          {me.hand.map((h, i) => {
            const n = me.hand.length;
            const off = i - (n - 1) / 2;
            const c = CARDS[h.cardId];
            if (!c) return null;
            const playable = myTurn && canPlay(g, me, h.uid).ok;
            const selected = sel?.kind === 'card' && sel.handUid === h.uid;
            return (
              <div
                key={h.uid}
                data-eid={`hand-${h.uid}`}
                className={`hand-card ${playable ? 'playable' : ''} ${selected ? 'selected' : ''}`}
                style={{ ['--rot' as string]: `${off * 3.2}deg`, ['--lift' as string]: `${Math.abs(off) ** 2 * 0.18}em`, zIndex: selected ? 40 : 10 + i }}
                onClick={(e) => { e.stopPropagation(); onHandClick(h.uid); }}
                onMouseEnter={() => setInspect(h.cardId)}
              >
                <CardView card={c} />
              </div>
            );
          })}
        </div>
      </main>

      {/* ---------------- right */}
      <aside className="side side-right" onClick={(e) => e.stopPropagation()}>
        {mode.kind !== 'ai' && <div className="net-badge">{disconnected ? 'Disconnected' : mode.kind === 'host' ? 'Hosting duel' : 'Online duel'}</div>}
        <div data-fx="pile-foe"><Pile count={foe.deck.length} label="Enemy deck" /></div>
        <div className="season-wheel" title={KEYWORD_HELP.Season}>
          {SEASONS.map((x, i) => (
            <div key={x} className={`season season-${x.toLowerCase()} ${x === s ? 'on' : ''}`} style={{ ['--i' as string]: i }}>
              <Glyph icon={{ Spring: 'gi:sprout', Summer: 'gi:sun', Autumn: 'gi:falling-leaf', Winter: 'gi:snowflake-1' }[x]} />
            </div>
          ))}
          <div className="season-label"><span>{s}</span><small>Round {Math.ceil(g.turn / 2)}</small></div>
        </div>
        <button
          className={`end-turn ${myTurn ? 'ready' : ''} ${myTurn && !hasMoves(g, me) ? 'urgent' : ''}`}
          ref={endRef}
          disabled={!myTurn}
          onClick={() => { fx.press(endRef.current); act({ type: 'end' }); }}
        >
          {myTurn ? 'End Turn' : g.current !== pov ? 'Enemy Turn' : '…'}
        </button>
        <div data-fx="pile-me"><Pile count={me.deck.length} label="Your deck" /></div>
        <button
          className="btn ghost small"
          onClick={() => onExit()}
          disabled={g.winner !== null}
          title={mode.kind === 'guest' ? 'Leave; your host keeps the duel and can reinvite you' : 'Leave now and continue later from the main menu'}
        >
          {mode.kind === 'guest' ? 'Leave' : 'Save & Leave'}
        </button>
        <button className="btn ghost small" onClick={onConcede} disabled={g.winner !== null}>Concede</button>
      </aside>

      {/* ---------------- overlays */}
      <svg className="bind-layer">
        {lines.map((l) => (
          <g key={l.key}>
            <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} className="bind-line-glow" />
            <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} className="bind-line" />
          </g>
        ))}
      </svg>
      {arrow}
      {fx.layer}
      {showcase && CARDS[showcase.cardId] && (
        <div key={showcase.key} className={`fx-showcase ${showcase.mine ? 'fx-showcase-mine' : 'fx-showcase-foe'} ${showcase.wait ? 'fx-wait' : 'fx-show'}`}>
          <CardView card={CARDS[showcase.cardId]} size={1.35} />
        </div>
      )}
      {banner && (
        <div key={banner.key} className={`turn-banner ${banner.mine ? 'tb-mine' : 'tb-foe'}`} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setBanner(null); }}>
          <i className="tb-rule" /><span>{banner.text}</span><i className="tb-rule" />
        </div>
      )}
      {toast && <div key={toast.key} className="toast" onAnimationEnd={() => setToast(null)}>{toast.text}</div>}
      {((g.winner !== null && overShown) || disconnected) && (
        <div className={`gameover ${won ? 'fx-win' : 'fx-loss'}`}>
          <div className={`gameover-panel ${won ? 'win' : 'loss'}`}>
            <h1>{won ? 'Victory' : lost ? 'Defeat' : g.winner === 'draw' ? 'Mutual Ruin' : 'Silence'}</h1>
            <p>
              {won
                ? `${HEROES[foe.heroId].name} falls. The edge holds — for now.`
                : lost
                  ? `${HEROES[me.heroId].name} is lost to the dark.`
                  : g.winner === 'draw' ? 'Both lie still beneath the grey sky.'
                    : mode.kind === 'host' ? 'Your opponent has vanished into the fog. The duel is saved — reinvite them, or anyone, to finish it.'
                      : 'Your host has vanished into the fog. They keep the duel and can reopen it for you.'}
            </p>
            <div className="gameover-actions">
              {g.winner === null && disconnected && (
                <button className="btn" onClick={() => onExit(true)}>{mode.kind === 'host' ? 'Reinvite' : 'Rejoin'}</button>
              )}
              <button className={g.winner === null ? 'btn ghost' : 'btn'} onClick={() => onExit()}>Return</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
