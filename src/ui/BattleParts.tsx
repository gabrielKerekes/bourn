// Presentational pieces of the battlefield: heroes, class resources, minions, piles.
import type { MouseEvent } from 'react';
import { CARDS, HEROES, OATH_THRESHOLDS, OVERHEAT_AT, isFrozen } from '../game/core';
import { CLASS_INFO } from '../game/decks';
import { attackTargets, canAttack, canPlay, canUsePower, heroPower } from '../game/engine';
import type { Game, Minion, Player } from '../game/types';
import { Art, Glyph } from './Art';
import { Candles, HERO_CLIP, HeroFrame } from './art/battleArt';
import { RichText } from './CardView';
import { PALETTE } from './theme';

export function hasMoves(g: Game, p: Player) {
  return p.hand.some((h) => canPlay(g, p, h.uid).ok) || canUsePower(g, p) || p.board.some((m) => canAttack(g, m) && attackTargets(g, m).length > 0);
}

export function Pile({ count, label }: { count: number; label: string }) {
  const n = count === 0 ? 0 : Math.max(1, Math.min(5, Math.ceil(count / 6)));
  return (
    <div className={`pile ${count === 0 ? 'empty' : count <= 5 ? 'low' : ''}`} title={label}>
      <div className="pile-stack">
        {n === 0 && <div className="pile-slot" />}
        {Array.from({ length: n }, (_, i) => <div key={i} className="card-back mini" style={{ transform: `translate(${i * 0.12}em, ${-i * 0.16}em)` }} />)}
      </div>
      <div className="pile-count"><span>{count}</span><small>{label}</small></div>
    </div>
  );
}

// ------------------------------------------------------------------ hero

export function HeroRow({ g, p, enemy, targetable, onHero, onPower, powerReady, onInspect }: {
  g: Game; p: Player; enemy?: boolean; targetable: boolean; powerReady?: boolean;
  onHero: (e: MouseEvent) => void; onPower?: (e: MouseEvent) => void; onInspect: (cardId: string | null) => void;
}) {
  const h = HEROES[p.heroId];
  const pal = PALETTE[p.cls];
  const power = heroPower(p);
  const hurt = p.hp < p.maxHp;
  const low = p.hp <= 10;
  return (
    <div className={`hero-row ${enemy ? 'enemy' : 'mine'}`}>
      <div className="hero-side-info">
        <div className="mana" title={`Mana ${p.mana}/${p.maxMana}`}>
          <div className="mana-orb"><span>{p.mana}</span><small>/{p.maxMana}</small></div>
          <div className="mana-gems">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className={`gem ${i < p.mana ? 'full' : i < p.maxMana ? 'spent' : 'locked'}`} />
            ))}
          </div>
        </div>
        <ClassResource p={p} hidden={!!enemy} onInspect={onInspect} />
      </div>

      <div
        data-eid={`h${p.idx}`}
        className={`hero ${targetable ? 'targetable' : ''} ${g.current === p.idx ? 'active' : ''} stance-${p.stance} ${low ? 'low' : ''}`}
        style={{ ['--cls' as string]: pal.main, ['--cls-light' as string]: pal.light }}
        onClick={onHero}
        onMouseEnter={() => onInspect(null)}
      >
        <div className="hero-dais" />
        <div className="hero-portrait" style={{ clipPath: HERO_CLIP }}>
          <Art cls={p.cls} icon={h.icon} seed={h.id} shape="portrait" intensity={1.4} />
        </div>
        <HeroFrame cls={p.cls} />
        <div className="hero-name">{h.name}<small>{h.title}</small></div>
        <div className={`hero-hp ${hurt ? 'hurt' : ''}`}><span>{p.hp}</span></div>
        {p.armor > 0 && <div className="hero-armor"><span>{p.armor}</span></div>}
      </div>

      <div
        data-eid={`power-${p.idx}`}
        className={`hero-power ${p.heroPowerUsed ? 'used' : ''} ${powerReady ? 'ready' : ''}`}
        style={{ ['--cls' as string]: pal.main, ['--cls-light' as string]: pal.light }}
        onClick={onPower ?? ((e) => e.stopPropagation())}
      >
        <div className="hp-disc"><Glyph icon={power.icon} /></div>
        <div className="hp-cost"><span>{power.cost}</span></div>
        <div className="hp-tip">
          <b>{power.name}</b>
          <RichText text={power.text(g, p)} />
        </div>
      </div>
    </div>
  );
}

function ClassResource({ p, hidden, onInspect }: { p: Player; hidden: boolean; onInspect: (cardId: string | null) => void }) {
  switch (p.cls) {
    case 'burnwright':
      return (
        <div className="resource metals" title="Metals — Ingest to fill, Burn to spend.">
          <div className="res-slots">
            {Array.from({ length: 10 }, (_, i) => <div key={i} className={`metal ${i < p.metals ? 'full' : ''}`} />)}
          </div>
          <span><b>{p.metals}</b> Metal</span>
        </div>
      );
    case 'oathbound': {
      const next = OATH_THRESHOLDS[p.oathTier];
      return (
        <div className="resource oath" title="Swear to fulfil Oaths. Each Oath upgrades your hero power.">
          <div className="res-slots">
            {[0, 1, 2].map((i) => <div key={i} className={`oath-pip ${i < p.oathTier ? 'full' : i === p.oathTier ? 'next' : ''}`}><Glyph icon="gi:scroll-unfurled" /></div>)}
          </div>
          <span>{next !== undefined ? <>Oath <b>{p.oath}</b>/{next}</> : 'All Oaths sworn'}</span>
        </div>
      );
    }
    case 'gravewarden':
      return (
        <div className="resource barrow" title="The Barrow — your last 3 dead minions. Exhume brings back the newest.">
          <div className="res-slots">
            {[0, 1, 2].map((i) => {
              const id = p.barrow[i];
              return (
                <div key={i} className={`barrow-slot ${id ? 'full' : ''}`} onMouseEnter={() => id && onInspect(id)}>
                  {id && <Glyph icon={CARDS[id].icon} />}
                </div>
              );
            })}
          </div>
          <span>Barrow</span>
        </div>
      );
    case 'lightbearer':
      return (
        <div className={`resource eclipse eclipse-${p.stance}`} title="The Eclipse — Flip between Sun and Moon.">
          <div className="eclipse-orb"><Glyph icon={p.stance === 'sun' ? 'gi:sun' : 'gi:moon'} /></div>
          <span>{p.stance === 'sun' ? 'Sun' : 'Moon'}</span>
        </div>
      );
    case 'beastbinder':
      return (
        <div className="resource traps" title="Traps spring during the enemy's turn.">
          <div className="res-slots">
            {p.traps.length === 0 && <div className="trap-slot empty" />}
            {p.traps.map((id, i) => (
              <div key={i} className="trap-slot" onMouseEnter={() => !hidden && onInspect(id)}>
                <Glyph icon={hidden ? 'gi:wolf-trap' : CARDS[id].icon} />
              </div>
            ))}
          </div>
          <span>{p.traps.length ? `${p.traps.length} Trap${p.traps.length > 1 ? 's' : ''}` : 'No traps'}</span>
        </div>
      );
    default:
      return (
        <div className="resource class-name">
          <Glyph icon={PALETTE[p.cls].emblem} className="glyph res-emblem" />
          <span>{CLASS_INFO[p.cls].name}</span>
        </div>
      );
  }
}

// ------------------------------------------------------------------ board

export function Board({ g, p, targetable, selectedUid, onMinion, onInspect, myTurn }: {
  g: Game; p: Player; targetable: (eid: string) => boolean; selectedUid?: number;
  onMinion: (eid: string, m?: Minion) => void; onInspect: (id: string) => void; myTurn?: boolean;
}) {
  return (
    <div className={`board board-p${p.idx}`}>
      <div className="bf-board-decor" aria-hidden>
        <div className="bf-decor-candles bf-decor-l"><Candles n={3} seed={p.idx * 2} /></div>
        <div className="bf-decor-candles bf-decor-r"><Candles n={2} seed={p.idx * 2 + 3} /></div>
      </div>
      {p.board.map((m) => (
        <MinionView
          key={m.uid}
          g={g}
          m={m}
          targetable={targetable(`m${m.uid}`)}
          selected={selectedUid === m.uid}
          ready={!!myTurn && selectedUid === undefined && canAttack(g, m) && attackTargets(g, m).length > 0}
          onClick={(e) => { e.stopPropagation(); onMinion(`m${m.uid}`, m); }}
          onHover={() => onInspect(m.cardId)}
        />
      ))}
    </div>
  );
}

function MinionView({ g, m, targetable, selected, ready, onClick, onHover }: {
  g: Game; m: Minion; targetable: boolean; selected: boolean; ready: boolean;
  onClick: (e: MouseEvent) => void; onHover: () => void;
}) {
  const c = CARDS[m.cardId];
  const pal = PALETTE[c.cls];
  const has = (k: string) => m.keywords.includes(k as never);
  const hurt = m.hp < m.maxHp;
  const buffedAtk = m.atk > (c.attack ?? 0);
  const buffedHp = m.maxHp > (c.health ?? 0);
  const frozen = isFrozen(g, m);
  const bound = m.boundTo !== undefined;
  return (
    <div
      data-eid={`m${m.uid}`}
      className={[
        'minion', `rarity-${c.rarity}`, has('guard') && 'guard', has('ward') && 'ward', frozen && 'frozen',
        targetable && 'targetable', selected && 'selected', ready && 'ready', m.sick && !has('swift') && !has('lunge') && 'sick',
        m.heat > 0 && `heat-${m.heat}`, bound && 'bound',
      ].filter(Boolean).join(' ')}
      style={{ ['--cls' as string]: pal.main, ['--cls-light' as string]: pal.light, ['--trim' as string]: pal.trim }}
      onClick={onClick}
      onMouseEnter={onHover}
    >
      {has('guard') && <div className="guard-plate" />}
      <div className="minion-base" />
      <div className="minion-portrait">
        <Art cls={c.cls} icon={c.icon} seed={c.id} shape="portrait" intensity={0.6} />
      </div>
      <div className="minion-rim" />
      {c.rarity === 'legendary' && <div className="minion-crest"><Glyph icon="gi:candle-flame" /></div>}
      {bound && <div className="bind-ring" />}
      {m.heat > 0 && <div className="heat-glow" />}
      {has('ward') && <div className="ward-bubble" />}
      {frozen && <div className="frost"><Glyph icon="gi:snowflake-2" /></div>}
      <div className="minion-badges">
        {c.onDeath && <span title="Last Word"><Glyph icon="gi:skull-crossed-bones" /></span>}
        {(c.onTurnEnd || c.onTurnStart || c.onAllyDeath || c.onFlip) && <span title="Triggered effect"><Glyph icon="gi:hourglass" /></span>}
        {has('drain') && <span title="Drain" className="b-drain"><Glyph icon="gi:droplets" /></span>}
        {bound && <span title="Bound" className="b-bound"><Glyph icon="gi:crossed-chains" /></span>}
        {m.spellPower > 0 && <span title="Spell Damage" className="b-sp">+{m.spellPower}</span>}
        {m.heat > 0 && <span className="heat-badge" title={`Heat ${m.heat}/${OVERHEAT_AT}`}><Glyph icon="gi:flame" />{m.heat}</span>}
      </div>
      <div className={`stat stat-atk ${buffedAtk ? 'up' : ''}`}><span>{m.atk}</span></div>
      <div className={`stat stat-hp ${hurt ? 'down' : buffedHp ? 'up' : ''}`}><span>{m.hp}</span></div>
    </div>
  );
}
