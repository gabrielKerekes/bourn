import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CARDS, HEROES } from '../game/core';
import { HERO_BY_CLASS } from '../game/cards';
import { CLASSES, CLASS_INFO, DECK_SIZE, collectible, maxCopies, starterDeck, validateDeck } from '../game/decks';
import type { ClassId, Deck } from '../game/types';
import { Art, Glyph } from './Art';
import { CardView, KEYWORD_HELP, keywordsIn } from './CardView';
import { PALETTE } from './theme';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ============================================================== class picker

export function ClassPicker({ onPick }: { onPick: (c: ClassId) => void }) {
  const [focus, setFocus] = useState<ClassId>(CLASSES[0]);
  const h = HEROES[HERO_BY_CLASS[focus]];
  const info = CLASS_INFO[focus];
  const pal = PALETTE[focus];
  const signature = useMemo(() => {
    const rank = { legendary: 0, epic: 1, rare: 2, common: 3 } as const;
    return collectible(focus).filter((c) => c.cls === focus).sort((a, b) => rank[a.rarity] - rank[b.rarity] || b.cost - a.cost).slice(0, 3);
  }, [focus]);

  return (
    <div className="class-picker">
      <section className="hero-showcase" key={focus} style={{ ['--cls' as string]: pal.main, ['--cls-light' as string]: pal.light }} aria-live="polite">
        <div className="hero-showcase-art"><Art cls={focus} icon={h.icon} seed={h.id} shape="portrait" intensity={1.6} /></div>
        <div className="hero-showcase-body">
          <small className="kicker">{info.name}</small>
          <h3 className="hero-showcase-hero">{h.name}</h3>
          <div className="hero-showcase-title">{h.title}</div>
          <p className="hero-showcase-lore">{h.lore}</p>
          <div className="hero-showcase-facts">
            <div className="hs-fact">
              <span className="hs-fact-label">The Way of the {info.name}</span>
              <p>{info.mechanic}</p>
            </div>
            <div className="hs-fact power">
              <span className="power-icon"><Glyph icon={h.power.icon} /><i className="power-cost">{h.power.cost}</i></span>
              <div>
                <span className="hs-fact-label">Hero Power · {h.power.name}</span>
                <p>{h.power.text(null, null)}</p>
              </div>
            </div>
          </div>
          <div className="hs-signature" aria-hidden>
            {signature.map((c, i) => <div key={c.id} className="sig-card" style={{ ['--i' as string]: i }}><CardView card={c} size={0.62} /></div>)}
          </div>
          <button className="btn big forge-btn" onClick={() => onPick(focus)}>Forge a {info.name} Deck</button>
        </div>
      </section>

      <div className="class-grid" role="list">
        {CLASSES.map((c) => {
          const hh = HEROES[HERO_BY_CLASS[c]];
          return (
            <button
              key={c}
              role="listitem"
              className={`class-tile ${focus === c ? 'on' : ''}`}
              style={{ ['--cls' as string]: PALETTE[c].main }}
              onMouseEnter={() => setFocus(c)}
              onFocus={() => setFocus(c)}
              onClick={() => onPick(c)}
              aria-label={`${CLASS_INFO[c].name}: ${hh.name}. ${CLASS_INFO[c].blurb}`}
            >
              <div className="class-art"><Art cls={c} icon={hh.icon} seed={hh.id} shape="portrait" intensity={0.8} /></div>
              <div className="class-label">
                <h3>{CLASS_INFO[c].name}</h3>
                <span className="class-hero">{hh.name}</span>
              </div>
              <p className="class-blurb">{CLASS_INFO[c].blurb}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================== deck editor

type Zoom = { id: string; x: number; y: number; side: 'left' | 'right' } | null;

const curveOf = (cards: string[]) => Array.from({ length: 8 }, (_, i) => cards.filter((id) => (i === 7 ? CARDS[id].cost >= 7 : CARDS[id].cost === i)).length);

export function DeckEditor({ initial, onSave, onCancel }: { initial: Deck; onSave: (d: Deck) => void; onCancel: () => void }) {
  const [deck, setDeck] = useState<Deck>(initial);
  const [mana, setMana] = useState<number | null>(null);
  const [scope, setScope] = useState<'all' | 'class' | 'neutral'>('all');
  const [keyword, setKeyword] = useState('');
  const [query, setQuery] = useState('');
  const [zoom, setZoom] = useState<Zoom>(null);
  const [toast, setToast] = useState<{ text: string; n: number; info?: boolean } | null>(null);
  const [pulse, setPulse] = useState<{ id: string; n: number; kind: 'add' | 'remove' } | null>(null);
  const flight = useRef<{ id: string; from: DOMRect; node: HTMLElement } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    deck.cards.forEach((id) => m.set(id, (m.get(id) ?? 0) + 1));
    return m;
  }, [deck.cards]);

  const classPool = useMemo(() => collectible(deck.cls), [deck.cls]);
  const keywordOptions = useMemo(() => {
    const seen = new Set<string>();
    classPool.forEach((c) => keywordsIn(c.text).forEach((k) => seen.add(k)));
    return Object.keys(KEYWORD_HELP).filter((k) => seen.has(k));
  }, [classPool]);

  const q = query.trim().toLowerCase();
  const pool = classPool.filter((c) =>
    (mana === null || (mana >= 7 ? c.cost >= 7 : c.cost === mana)) &&
    (scope === 'all' || (scope === 'class' ? c.cls === deck.cls : c.cls === 'neutral')) &&
    (!keyword || keywordsIn(c.text).includes(keyword)) &&
    (!q || (c.name + ' ' + c.text + ' ' + (c.tribe ?? '')).toLowerCase().includes(q)),
  );

  const say = (text: string, info = false) => setToast((t) => ({ text, info, n: (t?.n ?? 0) + 1 }));
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); } }, [toast]);

  const add = (id: string, node?: HTMLElement | null) => {
    if (deck.cards.length >= DECK_SIZE) { say('Your deck is full — thirty cards, no more.'); return; }
    if ((counts.get(id) ?? 0) >= maxCopies(CARDS[id])) { say(CARDS[id].rarity === 'legendary' ? 'Only one copy of a legendary card.' : 'At most two copies of a card.'); return; }
    if (node && !reducedMotion()) flight.current = { id, from: node.getBoundingClientRect(), node };
    setDeck({ ...deck, cards: [...deck.cards, id] });
    setPulse((p) => ({ id, n: (p?.n ?? 0) + 1, kind: 'add' }));
  };
  const remove = (id: string) => {
    const i = deck.cards.lastIndexOf(id);
    if (i < 0) return;
    const cards = [...deck.cards];
    cards.splice(i, 1);
    setDeck({ ...deck, cards });
    setPulse((p) => ({ id, n: (p?.n ?? 0) + 1, kind: 'remove' }));
    if (!cards.includes(id)) setZoom((z) => (z?.id === id ? null : z));
  };

  // The added card flies from the collection into its row in the deck list.
  useLayoutEffect(() => {
    const f = flight.current;
    flight.current = null;
    if (!f) return;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-row="${f.id}"]`);
    if (!row) return;
    row.scrollIntoView({ block: 'nearest' });
    const to = row.getBoundingClientRect();
    const ghost = f.node.cloneNode(true) as HTMLElement;
    ghost.className = 'fly-card';
    Object.assign(ghost.style, { left: `${f.from.left}px`, top: `${f.from.top}px`, width: `${f.from.width}px`, height: `${f.from.height}px` });
    document.body.appendChild(ghost);
    const dx = to.left + to.width / 2 - (f.from.left + f.from.width / 2);
    const dy = to.top + to.height / 2 - (f.from.top + f.from.height / 2);
    const s = Math.max(0.12, to.height / f.from.height);
    const anim = ghost.animate([
      { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1, filter: 'brightness(1.3)' },
      { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 40}px) scale(0.75) rotate(-6deg)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(0)`, opacity: 0.2, filter: 'brightness(2)' },
    ], { duration: 480, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = () => ghost.remove();
    return () => { if (ghost.isConnected) setTimeout(() => ghost.remove(), 500); };
  }, [deck.cards]);

  const autofill = () => {
    const cards = [...deck.cards];
    const have = new Map(counts);
    for (const id of starterDeck(deck.cls).cards) {
      if (cards.length >= DECK_SIZE) break;
      if ((have.get(id) ?? 0) < maxCopies(CARDS[id])) { cards.push(id); have.set(id, (have.get(id) ?? 0) + 1); }
    }
    for (const c of collectible(deck.cls)) {
      while (cards.length < DECK_SIZE && (have.get(c.id) ?? 0) < maxCopies(c)) { cards.push(c.id); have.set(c.id, (have.get(c.id) ?? 0) + 1); }
    }
    setDeck({ ...deck, cards });
    say(`The forge filled ${cards.length - deck.cards.length} empty slot${cards.length - deck.cards.length === 1 ? '' : 's'}.`, true);
  };
  const save = () => {
    if (!deck.name.trim()) { say('Give your deck a name.'); return; }
    const err = validateDeck(deck);
    if (err) { say(err); return; }
    onSave({ ...deck, name: deck.name.trim() });
  };

  const showZoom = (id: string, el: HTMLElement, prefer: 'left' | 'right' = 'right') => {
    const r = el.getBoundingClientRect();
    const host = editorRef.current?.getBoundingClientRect();
    const em = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const w = 20 * em;
    const panelLeft = host ? host.right - 27 * em : innerWidth;
    const side = prefer === 'left' || r.right + w + em > panelLeft ? 'left' : 'right';
    const y = Math.min(Math.max(r.top + r.height / 2, 16 * em), innerHeight - 16 * em);
    setZoom({ id, x: side === 'right' ? r.right + em * 0.6 : r.left - em * 0.6, y, side });
  };

  const unique = [...counts.keys()].sort((a, b) => CARDS[a].cost - CARDS[b].cost || CARDS[a].name.localeCompare(CARDS[b].name));
  const curve = curveOf(deck.cards);
  const maxCurve = Math.max(4, ...curve);
  const minions = deck.cards.filter((id) => CARDS[id].type === 'minion').length;
  const avg = deck.cards.length ? deck.cards.reduce((s, id) => s + CARDS[id].cost, 0) / deck.cards.length : 0;
  const pal = PALETTE[deck.cls];
  const hero = HEROES[HERO_BY_CLASS[deck.cls]];
  const full = deck.cards.length === DECK_SIZE;
  const legendaries = deck.cards.filter((id) => CARDS[id].rarity === 'legendary').length;
  const status = full ? 'Ready for battle.' : `${DECK_SIZE - deck.cards.length} more card${DECK_SIZE - deck.cards.length === 1 ? '' : 's'} needed.`;
  const zoomCard = zoom ? CARDS[zoom.id] : null;
  const filtersActive = mana !== null || scope !== 'all' || !!keyword || !!q;

  return (
    <div ref={editorRef} className="deck-editor" style={{ ['--cls' as string]: pal.main, ['--cls-light' as string]: pal.light }}>
      <div className="editor-main">
        <header className="editor-head">
          <button className="btn ghost small" onClick={onCancel}>← Decks</button>
          <div className="panel-title">
            <small className="kicker">Deck Builder</small>
            <h2>The Collection</h2>
          </div>
          <div className="seg scope-tabs" role="tablist" aria-label="Card set">
            {(['class', 'neutral', 'all'] as const).map((s) => (
              <button key={s} role="tab" aria-selected={scope === s} className={scope === s ? 'on' : ''} onClick={() => setScope(s)}>
                {s === 'class' && <Glyph icon={hero.icon} className="tab-icon" />}
                {s === 'all' ? 'All' : s === 'class' ? CLASS_INFO[deck.cls].name : 'Neutral'}
              </button>
            ))}
          </div>
        </header>
        <div className="editor-filters">
          <div className="mana-filter" role="group" aria-label="Filter by mana cost">
            {Array.from({ length: 8 }, (_, i) => (
              <button key={i} aria-pressed={mana === i} className={`mana-gem ${mana === i ? 'on' : ''}`} onClick={() => setMana(mana === i ? null : i)}>{i === 7 ? '7+' : i}</button>
            ))}
          </div>
          <label className="kw-filter">
            <span className="sr-only">Keyword</span>
            <select value={keyword} onChange={(e) => setKeyword(e.target.value)}>
              <option value="">Any keyword</option>
              {keywordOptions.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
          <label className="search-wrap">
            <Glyph icon="gi:magnifying-glass" className="search-icon" />
            <input className="search" placeholder="Search name, text, tribe…" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQuery('')} />
          </label>
          <span className="pool-count">{pool.length} card{pool.length === 1 ? '' : 's'}</span>
          {filtersActive && <button className="btn ghost small" onClick={() => { setMana(null); setScope('all'); setKeyword(''); setQuery(''); }}>Reset</button>}
        </div>
        <div className="card-pool" onScroll={() => setZoom(null)}>
          {pool.map((c) => {
            const n = counts.get(c.id) ?? 0;
            const maxed = n >= maxCopies(c);
            return (
              <button
                key={c.id}
                className={`pool-card ${maxed ? 'maxed' : ''}`}
                onClick={(e) => add(c.id, e.currentTarget.querySelector<HTMLElement>('.card'))}
                onContextMenu={(e) => { e.preventDefault(); remove(c.id); }}
                onMouseEnter={(e) => showZoom(c.id, e.currentTarget)}
                onFocus={(e) => showZoom(c.id, e.currentTarget)}
                onMouseLeave={() => setZoom(null)}
                onBlur={() => setZoom(null)}
                aria-label={`${c.name}, ${c.cost} mana. ${c.text}. ${n} in deck.`}
              >
                <CardView card={c} size={0.92} count={n} hideCount />
                {pulse?.id === c.id && <span key={pulse.n} className={`pool-flash ${pulse.kind}`} aria-hidden />}
                <span className="copies" aria-hidden>{Array.from({ length: maxCopies(c) }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
              </button>
            );
          })}
          {!pool.length && (
            <div className="empty">
              <Glyph icon="gi:magnifying-glass" className="empty-icon" />
              No cards match these filters.
            </div>
          )}
        </div>
        <div className="editor-tip">Click a card to add it · Right-click to remove · Hover to read it closely</div>
      </div>

      <aside className="deck-panel">
        <div className="deck-banner">
          <div className="deck-banner-art"><Art cls={deck.cls} icon={hero.icon} seed={hero.id} shape="portrait" intensity={0.8} /></div>
          <label className="deck-name-wrap">
            <span className="sr-only">Deck name</span>
            <input className="deck-name" value={deck.name} maxLength={32} spellCheck={false}
              onChange={(e) => setDeck({ ...deck, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            <Glyph icon="gi:quill" className="deck-name-icon" />
          </label>
          <div className="deck-class">{CLASS_INFO[deck.cls].name} · {hero.name}</div>
        </div>

        <div className="deck-progress" aria-label={`${deck.cards.length} of ${DECK_SIZE} cards`}>
          <div className="deck-progress-bar"><i style={{ width: `${(deck.cards.length / DECK_SIZE) * 100}%` }} /></div>
          <div key={deck.cards.length} className={`deck-count ${full ? 'full' : ''}`}>{deck.cards.length} / {DECK_SIZE}</div>
        </div>

        <div className="curve" aria-label="Mana curve">
          {curve.map((n, i) => (
            <button key={i} className={`curve-col ${mana === i ? 'on' : ''} ${pulse && CARDS[pulse.id] && (i === 7 ? CARDS[pulse.id].cost >= 7 : CARDS[pulse.id].cost === i) ? 'hit' : ''}`}
              onClick={() => setMana(mana === i ? null : i)} title={`${n} card${n === 1 ? '' : 's'} costing ${i === 7 ? '7+' : i}`}>
              <span className="curve-n">{n || ''}</span>
              <div className="curve-track"><div className="curve-bar" style={{ height: `${(n / maxCurve) * 100}%` }} /></div>
              <label>{i === 7 ? '7+' : i}</label>
            </button>
          ))}
        </div>
        <div className="deck-stats">
          <span><b>{minions}</b> minions</span>
          <span><b>{deck.cards.length - minions}</b> spells</span>
          <span><b>{avg.toFixed(1)}</b> avg cost</span>
        </div>

        <div className="deck-list" ref={listRef}>
          {unique.map((id) => {
            const c = CARDS[id];
            const n = counts.get(id)!;
            return (
              <button
                key={id}
                data-row={id}
                className={`deck-row rarity-${c.rarity}`}
                onClick={() => remove(id)}
                onMouseEnter={(e) => showZoom(id, e.currentTarget, 'left')}
                onMouseLeave={() => setZoom(null)}
                title="Click to remove"
                aria-label={`Remove ${c.name}`}
              >
                <span className={`row-cost ${c.bloodPrice ? 'blood' : ''}`}>{c.cost}</span>
                <span className="row-name">{c.name}</span>
                <span className="row-count">{n > 1 ? `×${n}` : c.rarity === 'legendary' ? '★' : ''}</span>
                <div className="row-art"><Art cls={c.cls} icon={c.icon} seed={c.id} intensity={0} /></div>
                {pulse?.id === id && <span key={pulse.n} className={`row-flash ${pulse.kind}`} />}
              </button>
            );
          })}
          {!unique.length && (
            <div className="empty deck-empty">
              <Glyph icon="gi:card-pick" className="empty-icon" />
              Your deck is empty. Click cards in the collection to add them, or let the forge fill the rest for you.
            </div>
          )}
        </div>

        <div className="deck-status" role="status">
          {toast
            ? <span key={toast.n} className={toast.info ? 'info' : 'deck-error'}>{toast.text}</span>
            : <span className={full ? 'ok' : ''}>{status}{legendaries > 0 && <em> · {legendaries} legendary</em>}</span>}
        </div>
        <div className="deck-actions">
          <button className="btn ghost small" onClick={autofill} disabled={deck.cards.length >= DECK_SIZE}>Auto-fill</button>
          <button className="btn ghost small" onClick={() => setDeck({ ...deck, cards: [] })} disabled={!deck.cards.length}>Clear</button>
        </div>
        <div className="deck-actions">
          <button className="btn ghost" onClick={onCancel}>Cancel</button>
          <button className={`btn ${full ? 'ready' : ''}`} onClick={save}>Save Deck</button>
        </div>
      </aside>

      {zoomCard && zoom && (
        <div className={`card-zoom card-zoom-${zoom.side}`} style={{ left: zoom.x, top: zoom.y }} aria-hidden>
          <CardView card={zoomCard} size={1.55} />
          {keywordsIn(zoomCard.text).length > 0 && (
            <div className="card-zoom-help">
              {keywordsIn(zoomCard.text).map((k) => <p key={k}><b>{k}</b> {KEYWORD_HELP[k]}</p>)}
            </div>
          )}
          {zoomCard.flavor && <p className="card-zoom-flavor">{zoomCard.flavor}</p>}
        </div>
      )}
    </div>
  );
}

