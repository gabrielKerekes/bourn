// Shared framing for every out-of-battle screen: an iron-cornered slate with a
// header row (back button, kicker + title, optional actions).
import type { ReactNode } from 'react';
import { CARDS, HEROES } from '../../game/core';
import { HERO_BY_CLASS } from '../../game/cards';
import { CLASS_INFO, DECK_SIZE, validateDeck } from '../../game/decks';
import type { Deck } from '../../game/types';
import { Art } from '../Art';
import { PALETTE } from '../theme';

export function Panel({ title, kicker, onBack, actions, className = '', children }: {
  title: ReactNode; kicker?: ReactNode; onBack?: () => void; actions?: ReactNode; className?: string; children: ReactNode;
}) {
  return (
    <div className={`panel ${className}`}>
      <header className="panel-head">
        {onBack && <button className="btn ghost small back-btn" onClick={onBack}>← Back</button>}
        <div className="panel-title">
          {kicker && <small className="kicker">{kicker}</small>}
          <h2>{title}</h2>
        </div>
        {actions && <div className="panel-actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

/** Tiny mana curve used on deck tiles. */
export function MiniCurve({ cards }: { cards: string[] }) {
  const curve = Array.from({ length: 8 }, (_, i) => cards.filter((id) => (i === 7 ? CARDS[id]?.cost >= 7 : CARDS[id]?.cost === i)).length);
  const max = Math.max(1, ...curve);
  return (
    <span className="mini-curve" aria-hidden>
      {curve.map((n, i) => <i key={i} style={{ height: `${12 + (n / max) * 88}%`, opacity: n ? 1 : 0.25 }} />)}
    </span>
  );
}

/** A deck shown as a hero-portrait tile. Renders a <button> when `onClick` is given, else a <div>. */
export function DeckTile({ deck, on, onClick, disabled, note, starter, children, style }: {
  deck: Deck; on?: boolean; onClick?: () => void; disabled?: boolean; note?: ReactNode; starter?: boolean;
  children?: ReactNode; style?: React.CSSProperties;
}) {
  const h = HEROES[HERO_BY_CLASS[deck.cls]];
  const ok = !validateDeck(deck);
  const inner = (
    <>
      <div className="deck-tile-art"><Art cls={deck.cls} icon={h.icon} seed={h.id} shape="portrait" intensity={0.6} /></div>
      {starter && <span className="deck-tile-tag">Starter</span>}
      <span className="deck-tile-name">{deck.name}</span>
      <small className="deck-tile-sub">
        {note ?? <>{CLASS_INFO[deck.cls].name}{ok ? '' : <em> · {deck.cards.length}/{DECK_SIZE} incomplete</em>}</>}
      </small>
      <MiniCurve cards={deck.cards} />
      {children}
    </>
  );
  const props = {
    className: `deck-tile ${on ? 'on' : ''} ${starter ? 'starter' : ''}`,
    style: { ['--cls' as string]: PALETTE[deck.cls].main, ...style },
  };
  return onClick
    ? <button {...props} disabled={disabled} aria-pressed={on} onClick={onClick}>{inner}</button>
    : <div {...props}>{inner}</div>;
}
