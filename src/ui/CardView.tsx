import { memo } from 'react';
import type { CardDef } from '../game/types';
import { Art } from './Art';
import { ART_CLIP, FrameBack, FrameFront } from './art/CardFrame';
import { CLASS_INFO } from '../game/decks';
import { PALETTE, RARITY_COLOR } from './theme';

const TERMS = [
  'Guard', 'Swift', 'Lunge', 'Ward', 'Drain', 'Arrival', 'Last Word', 'Ingest \\d+', 'Burn \\d+', 'Burn ALL', 'Swear \\d+', 'Swear',
  'Bind', 'Bound', 'Consume', 'Blood Price', 'Spell Damage \\+\\d', 'Freeze', 'Spring', 'Summer', 'Autumn', 'Winter', 'Oath', 'Season',
];
const TERM_RE = new RegExp(`(${TERMS.join('|')})`, 'g');

export function RichText({ text }: { text: string }) {
  const parts = text.split(TERM_RE);
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <b key={i} className={`kw kw-${p.split(' ')[0].toLowerCase()}`}>{p}</b> : p))}
    </>
  );
}

export const KEYWORD_HELP: Record<string, string> = {
  Guard: 'Enemies must attack this minion first.',
  Swift: 'Can attack immediately.',
  Lunge: 'Can attack minions immediately.',
  Ward: 'The first damage this takes is ignored.',
  Drain: 'Damage this deals heals your hero.',
  Arrival: 'Happens when you play this card.',
  'Last Word': 'Happens when this minion dies.',
  Ingest: 'Add Metals to your reserve (max 10).',
  Burn: 'Spend Metals for a stronger effect.',
  Swear: 'Advance your Oath. Each Oath sworn upgrades your hero power.',
  Bind: 'Damage dealt to your Bound minion is also dealt to the enemy it is bound to.',
  Consume: 'Destroy a friendly minion and gain its Attack and Health.',
  'Blood Price': 'Costs Health instead of Mana.',
  Freeze: 'Frozen minions skip their next attack.',
  Season: 'The Season turns every round: Spring, Summer, Autumn, Winter.',
};

export function keywordsIn(text: string): string[] {
  return Object.keys(KEYWORD_HELP).filter((k) => text.includes(k) || (k === 'Season' && /Spring|Summer|Autumn|Winter/.test(text)));
}

interface Props {
  card: CardDef;
  /** Font size in em multiplies the whole card. */
  size?: number;
  costOverride?: number;
  className?: string;
  dim?: boolean;
  count?: number;
  /** Suppress the ×N copies badge even when `count` is given. */
  hideCount?: boolean;
}

const RARITY_LABEL: Record<string, string> = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };

function CardViewImpl({ card, size = 1, className = '', dim, count, costOverride, hideCount }: Props) {
  const pal = PALETTE[card.cls];
  const isMinion = card.type === 'minion';
  const kind = isMinion ? 'minion' : 'spell';
  const len = card.text.length;
  const textSize = len > 130 ? 0.68 : len > 95 ? 0.76 : len > 60 ? 0.84 : 0.92;
  const showFlavor = !!card.flavor && len <= 62;
  const nameLen = card.name.length;
  const nameSize = nameLen > 28 ? 0.5 : nameLen > 22 ? 0.58 : nameLen > 17 ? 0.67 : 0.76;
  const cost = costOverride ?? card.cost;
  return (
    <div
      className={`card card-${card.type} rarity-${card.rarity} cls-${card.cls} ${dim ? 'dim' : ''} ${className}`}
      style={{
        fontSize: `${size}em`, ['--cls' as string]: pal.main, ['--cls-light' as string]: pal.light, ['--cls-dark' as string]: pal.dark,
        ['--rarity' as string]: RARITY_COLOR[card.rarity],
      }}
    >
      <FrameBack cls={card.cls} rarity={card.rarity} kind={kind} />
      <div className="card-art" style={{ clipPath: ART_CLIP[kind] }}>
        <Art cls={card.cls} icon={card.icon} seed={card.id} />
      </div>
      <FrameFront cls={card.cls} rarity={card.rarity} kind={kind} />
      <div className="card-name"><span style={{ fontSize: `${nameSize}em` }}>{card.name}</span></div>
      <div className="card-gem" title={RARITY_LABEL[card.rarity]} />
      <div className="card-text">
        <div style={{ fontSize: `${textSize}em` }}><RichText text={card.text} /></div>
        {showFlavor && <div className="card-flavor">{card.flavor}</div>}
      </div>
      <div className="card-type">
        {card.cls === 'neutral' ? 'Neutral' : CLASS_INFO[card.cls].name} · {isMinion ? card.tribe ?? 'Minion' : 'Spell'}
      </div>
      <div className={`card-cost ${card.bloodPrice ? 'blood' : ''}`}>
        <span>{cost}</span>
      </div>
      {isMinion && (
        <>
          <div className="stat stat-atk"><span>{card.attack}</span></div>
          <div className="stat stat-hp"><span>{card.health}</span></div>
        </>
      )}
      {!hideCount && count !== undefined && count > 0 && <div className="card-count">×{count}</div>}
    </div>
  );
}

export const CardView = memo(CardViewImpl);
