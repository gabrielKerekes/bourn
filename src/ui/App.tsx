import { useEffect, useState } from 'react';
import { HEROES } from '../game/core';
import { HERO_BY_CLASS } from '../game/cards';
import { CLASSES, CLASS_INFO, loadDecks, saveDecks, starterDeck, validateDeck } from '../game/decks';
import { createGame } from '../game/engine';
import { deleteSave, getSave, listSaves, newSaveId, type SavedGame } from '../game/saves';
import type { ClassId, Deck } from '../game/types';
import { Art, Glyph } from './Art';
import { Battle, type BattleMode } from './Battle';
import { Lobby, SavedDuelLine } from './Lobby';
import { ClassPicker, DeckEditor } from './DeckBuilder';
import { PALETTE } from './theme';
import { Flame, Scene } from './menu/Scene';
import { DeckTile, Panel } from './menu/Panel';

type Screen =
  | { name: 'menu' }
  | { name: 'play' }
  | { name: 'decks' }
  | { name: 'new-deck' }
  | { name: 'edit'; deck: Deck; isNew: boolean }
  | { name: 'battle'; mode: BattleMode; key: number; back: 'play' | 'online' | 'saves' }
  | { name: 'online'; code?: string; resume?: SavedGame; rejoin?: { code: string; saveId: string } }
  | { name: 'saves' }
  | { name: 'credits' };

const STARTERS = CLASSES.map(starterDeck);
/** Depth of each screen, so transitions can slide forwards or backwards. */
const DEPTH: Record<Screen['name'], number> = { menu: 0, play: 1, decks: 1, online: 1, credits: 1, saves: 1, 'new-deck': 2, edit: 3, battle: 4 };

function initialScreen(): Screen {
  const code = new URLSearchParams(location.search).get('join');
  if (code) {
    history.replaceState(null, '', location.pathname);
    return { name: 'online', code };
  }
  return { name: 'menu' };
}

export function App() {
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [nav, setNav] = useState({ n: 0, dir: 'fwd' as 'fwd' | 'back' });
  const [decks, setDecks] = useState<Deck[]>(loadDecks);
  const [chosen, setChosen] = useState<Deck>(STARTERS[0]);
  const [enemy, setEnemy] = useState<ClassId | 'random'>('random');
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const persist = (next: Deck[]) => { setDecks(next); saveDecks(next); };
  const go = (next: Screen) => {
    setNav((v) => ({ n: v.n + 1, dir: DEPTH[next.name] < DEPTH[screen.name] ? 'back' : 'fwd' }));
    setScreen(next);
  };

  // Escape steps back out of the simple screens.
  useEffect(() => {
    const back: Partial<Record<Screen['name'], Screen>> = { play: { name: 'menu' }, decks: { name: 'menu' }, credits: { name: 'menu' }, saves: { name: 'menu' }, 'new-deck': { name: 'decks' } };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as HTMLElement).closest?.('input, textarea, select')) return;
      const to = back[screen.name];
      if (to) go(to);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  useEffect(() => { if (confirmDel) { const t = setTimeout(() => setConfirmDel(null), 3500); return () => clearTimeout(t); } }, [confirmDel]);

  const continueSave = (s: SavedGame) => {
    if (s.kind === 'ai') go({ name: 'battle', key: Date.now(), back: 'saves', mode: { kind: 'ai', game: s.game, saveId: s.id } });
    else if (s.kind === 'host') go({ name: 'online', resume: s });
    else go({ name: 'online', rejoin: { code: s.code ?? '', saveId: s.id } });
  };

  if (screen.name === 'battle') {
    const mode = screen.mode;
    const onExit = (reconnect?: boolean) => {
      const saved = reconnect && mode.kind === 'host' ? getSave(mode.saveId) : undefined;
      if (saved) go({ name: 'online', resume: saved });
      else if (reconnect && mode.kind === 'guest') go({ name: 'online', rejoin: { code: mode.code, saveId: mode.saveId } });
      // Left unfinished: back to the menu, where Continue picks it up again.
      else go({ name: getSave(mode.saveId) ? 'menu' : screen.back });
    };
    return (
      <>
        <Battle key={screen.key} mode={mode} onExit={onExit} />
        <div key={`veil-${nav.n}`} className="menu-veil menu-veil-battle" aria-hidden />
      </>
    );
  }

  const saves = screen.name === 'menu' || screen.name === 'saves' ? listSaves() : [];

  const allPlayable = [...decks, ...STARTERS];
  const enemyHero = enemy === 'random' ? null : HEROES[HERO_BY_CLASS[enemy]];
  const myHero = HEROES[HERO_BY_CLASS[chosen.cls]];

  return (
    <div className="shell">
      <Scene mode={screen.name === 'menu' ? 'title' : 'dim'} />

      <div key={nav.n} className={`menu-screen menu-screen-${screen.name} nav-${nav.dir}`}>
        {screen.name === 'menu' && (
          <div className="menu">
            <div className="logo">
              <Flame className="logo-flame" />
              <h1 className="logo-word" data-text="BOURN">BOURN</h1>
              <div className="logo-rule"><i /><span>The Thinning Edge</span><i /></div>
            </div>
            <p className="tagline">The edges of the world are wearing thin. Something is coming through.</p>
            <nav className="menu-actions" aria-label="Main menu">
              {saves.length > 0 && (
                <button className="menu-item primary continue-item" onClick={() => (saves.length === 1 ? continueSave(saves[0]) : go({ name: 'saves' }))}>
                  <Glyph icon="gi:hourglass" className="mi-icon" />
                  <span className="mi-label">Continue</span>
                  <small>{saves.length === 1 ? <SavedDuelLine save={saves[0]} /> : `${saves.length} battles left unfinished`}</small>
                </button>
              )}
              <button className="menu-item primary" onClick={() => go({ name: 'play' })}>
                <Glyph icon="gi:crossed-swords" className="mi-icon" />
                <span className="mi-label">Battle the Dark</span>
                <small>Stand alone against the hollow hosts</small>
              </button>
              <button className="menu-item primary" onClick={() => go({ name: 'online' })}>
                <Glyph icon="gi:duel" className="mi-icon" />
                <span className="mi-label">Duel a Friend</span>
                <small>Share a code, cross blades</small>
              </button>
              <div className="menu-row">
                <button className="menu-item" onClick={() => go({ name: 'decks' })}>
                  <Glyph icon="gi:card-pick" className="mi-icon" />
                  <span className="mi-label">Decks</span>
                </button>
                <button className="menu-item" onClick={() => go({ name: 'credits' })}>
                  <Glyph icon="gi:scroll-unfurled" className="mi-icon" />
                  <span className="mi-label">Credits</span>
                </button>
              </div>
            </nav>
            <footer className="menu-foot">Every card belongs to every hand. Nothing to unlock — only choices to make.</footer>
          </div>
        )}

        {screen.name === 'play' && (
          <Panel className="play-setup" kicker="Battle the Dark" title="Choose Your Deck" onBack={() => go({ name: 'menu' })}>
            <div className="play-grid">
              <section className="play-decks menu-scroll">
                {decks.length > 0 && <h3 className="section-label">Your Decks</h3>}
                {decks.length > 0 && (
                  <div className="deck-choices">
                    {decks.map((d) => {
                      const ok = !validateDeck(d);
                      return <DeckTile key={d.id} deck={d} on={chosen.id === d.id} disabled={!ok} onClick={() => setChosen(d)} />;
                    })}
                  </div>
                )}
                <h3 className="section-label">Starter Decks</h3>
                <div className="deck-choices">
                  {STARTERS.map((d) => <DeckTile key={d.id} deck={d} starter on={chosen.id === d.id} onClick={() => setChosen(d)} />)}
                </div>
              </section>

              <aside className="versus" style={{ ['--cls' as string]: PALETTE[chosen.cls].main, ['--foe' as string]: enemy === 'random' ? '#8a7d6a' : PALETTE[enemy].main }}>
                <div className="vs-row">
                  <div className="vs-hero you" key={chosen.id}>
                    <div className="vs-portrait"><Art cls={chosen.cls} icon={myHero.icon} seed={myHero.id} shape="portrait" intensity={1.2} /></div>
                    <b>{myHero.name}</b>
                    <small>{chosen.name}</small>
                  </div>
                  <div className="vs-mark">vs</div>
                  <div className="vs-hero foe" key={enemy}>
                    <div className="vs-portrait">
                      {enemyHero
                        ? <Art cls={enemyHero.cls} icon={enemyHero.icon} seed={enemyHero.id} shape="portrait" intensity={1.2} />
                        : <div className="vs-unknown"><Glyph icon="gi:hood" /><span>?</span></div>}
                    </div>
                    <b>{enemyHero ? enemyHero.name : 'Unknown Foe'}</b>
                    <small>{enemy === 'random' ? 'Any class may answer' : CLASS_INFO[enemy].name}</small>
                  </div>
                </div>
                <div className="vs-power" key={`p-${chosen.cls}`}>
                  <span className="power-icon"><Glyph icon={myHero.power.icon} /><i className="power-cost">{myHero.power.cost}</i></span>
                  <div>
                    <small>Your Hero Power · {myHero.power.name}</small>
                    <p>{myHero.power.text(null, null)}</p>
                    <p className="vs-mech">{CLASS_INFO[chosen.cls].mechanic}</p>
                  </div>
                </div>
                <div className="enemy-pick">
                  <span>Opponent</span>
                  <div className="seg opp-grid" role="radiogroup" aria-label="Opponent class">
                    <button role="radio" aria-checked={enemy === 'random'} className={enemy === 'random' ? 'on' : ''} onClick={() => setEnemy('random')}>
                      <span className="opp-thumb random"><Glyph icon="gi:perspective-dice-six-faces-random" /></span>Random
                    </button>
                    {CLASSES.map((c) => {
                      const h = HEROES[HERO_BY_CLASS[c]];
                      return (
                        <button key={c} role="radio" aria-checked={enemy === c} className={enemy === c ? 'on' : ''} style={{ ['--cls' as string]: PALETTE[c].main }} onClick={() => setEnemy(c)}>
                          <span className="opp-thumb"><Art cls={c} icon={h.icon} seed={h.id} shape="portrait" intensity={0} /></span>{CLASS_INFO[c].name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  className="btn big fray-btn"
                  onClick={() => go({
                    name: 'battle', key: Date.now(), back: 'play',
                    mode: {
                      kind: 'ai', saveId: newSaveId(),
                      game: createGame([
                        { cls: chosen.cls, cards: chosen.cards },
                        starterDeck(enemy === 'random' ? CLASSES[Math.floor(Math.random() * CLASSES.length)] : enemy),
                      ]),
                    },
                  })}
                >
                  Enter the Fray
                </button>
              </aside>
            </div>
          </Panel>
        )}

        {screen.name === 'decks' && (
          <Panel
            kicker="The Armoury" title="Your Decks" onBack={() => go({ name: 'menu' })}
            actions={<button className="btn small" onClick={() => go({ name: 'new-deck' })}>+ New Deck</button>}
          >
            <p className="hint">Every card is available to everyone. There is nothing to unlock or upgrade — only choices to make.</p>
            <div className="menu-scroll decks-scroll">
              <div className="deck-choices">
                <button className="deck-tile forge-tile" onClick={() => go({ name: 'new-deck' })}>
                  <Glyph icon="gi:anvil" className="forge-icon" />
                  <span className="deck-tile-name">Forge a New Deck</span>
                  <small className="deck-tile-sub">Pick a hero, then thirty cards</small>
                </button>
                {decks.map((d) => (
                  <DeckTile key={d.id} deck={d}>
                    <div className="deck-tile-actions">
                      <button className="btn small" onClick={() => go({ name: 'edit', deck: d, isNew: false })}>Edit</button>
                      {confirmDel === d.id
                        ? <button className="btn danger small" onClick={() => { persist(decks.filter((x) => x.id !== d.id)); setConfirmDel(null); }}>Really?</button>
                        : <button className="btn ghost small" onClick={() => setConfirmDel(d.id)}>Delete</button>}
                    </div>
                  </DeckTile>
                ))}
              </div>
              <h3 className="section-label">Starter Decks <small>read only</small></h3>
              <div className="deck-choices">
                {STARTERS.map((d) => (
                  <DeckTile key={d.id} deck={d} starter>
                    <div className="deck-tile-actions">
                      <button className="btn ghost small" onClick={() => go({ name: 'edit', isNew: true, deck: { ...d, id: `deck-${Date.now()}`, name: `${d.name} (copy)` } })}>Copy & Edit</button>
                    </div>
                  </DeckTile>
                ))}
              </div>
            </div>
          </Panel>
        )}

        {screen.name === 'new-deck' && (
          <Panel className="new-deck" kicker="Forge a New Deck" title="Choose a Class" onBack={() => go({ name: 'decks' })}>
            <ClassPicker
              onPick={(c) => go({ name: 'edit', isNew: true, deck: { id: `deck-${Date.now()}`, name: `My ${CLASS_INFO[c].name}`, cls: c, cards: [] } })}
            />
          </Panel>
        )}

        {screen.name === 'edit' && (
          <DeckEditor
            initial={screen.deck}
            onCancel={() => go({ name: 'decks' })}
            onSave={(d) => {
              persist(screen.isNew ? [...decks, d] : decks.map((x) => (x.id === d.id ? d : x)));
              go({ name: 'decks' });
            }}
          />
        )}

        {screen.name === 'online' && (
          <Lobby
            decks={allPlayable}
            key={screen.resume?.id ?? screen.rejoin?.saveId ?? 'new'}
            initialCode={screen.code}
            resume={screen.resume}
            rejoin={screen.rejoin}
            onBack={() => go({ name: 'menu' })}
            onStart={(mode) => go({ name: 'battle', mode, key: Date.now(), back: 'online' })}
          />
        )}

        {screen.name === 'saves' && (
          <Panel kicker="Unfinished Battles" title="Continue" onBack={() => go({ name: 'menu' })}>
            <p className="hint">
              Battles save themselves as you play. A duel you host can be reopened for your friend — or anyone — to take the empty seat.
              A duel you joined lives in your host's keeping; rejoin once they reopen it.
            </p>
            <div className="menu-scroll decks-scroll">
              {saves.length === 0 && <p className="hint">Nothing left unfinished.</p>}
              <div className="deck-choices">
                {saves.map((s) => <SaveTile key={s.id} save={s} onContinue={() => continueSave(s)} confirming={confirmDel === s.id}
                  onDelete={() => { if (confirmDel === s.id) { deleteSave(s.id); setConfirmDel(null); } else setConfirmDel(s.id); }} />)}
              </div>
            </div>
          </Panel>
        )}

        {screen.name === 'credits' && (
          <Panel className="credits" kicker="Bourn — The Thinning Edge" title="Credits" onBack={() => go({ name: 'menu' })}>
            <div className="menu-scroll credits-scroll">
              <section className="credit-block">
                <h3>The Game</h3>
                <p>Bourn is an original card game. All characters, cards and the world of Bourn are made up for this project.</p>
              </section>
              <section className="credit-block">
                <h3>Icons</h3>
                <p>
                  Icons by Lorc, Delapouite and the contributors of{' '}
                  <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>, licensed under{' '}
                  <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>. Icons are recoloured and composited into procedural scenes.
                </p>
              </section>
              <section className="credit-block">
                <h3>Typefaces</h3>
                <p>Typefaces: Cinzel and Cormorant Garamond (SIL Open Font License), via Fontsource.</p>
              </section>
              <h3 className="section-label">The Heroes</h3>
              <div className="lore-list">
                {CLASSES.map((c) => {
                  const h = HEROES[HERO_BY_CLASS[c]];
                  return (
                    <div key={c} className="lore-entry" style={{ ['--cls' as string]: PALETTE[c].main }}>
                      <div className="lore-portrait"><Art cls={c} icon={h.icon} seed={h.id} shape="portrait" intensity={0} /></div>
                      <p><b>{h.name}</b>, {h.title}. {h.lore}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </Panel>
        )}
      </div>
      <div key={`veil-${nav.n}`} className="menu-veil" aria-hidden />
    </div>
  );
}

const KIND_LABEL = { ai: 'Vs the Dark', host: 'Duel · Host', guest: 'Duel · Guest' } as const;

function ago(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

function SaveTile({ save, onContinue, onDelete, confirming }: { save: SavedGame; onContinue: () => void; onDelete: () => void; confirming: boolean }) {
  const me = save.game.players[save.pov];
  const h = HEROES[me.heroId];
  const yourTurn = save.game.current === save.pov;
  return (
    <div className="deck-tile save-tile" style={{ ['--cls' as string]: PALETTE[me.cls].main }}>
      <div className="deck-tile-art"><Art cls={me.cls} icon={h.icon} seed={h.id} shape="portrait" intensity={0.6} /></div>
      <span className="deck-tile-tag">{KIND_LABEL[save.kind]}</span>
      <span className="deck-tile-name">{h.name}</span>
      <SavedDuelLine save={save} />
      <small className="deck-tile-sub">{yourTurn ? 'Your turn' : 'Their turn'} · {ago(save.savedAt)}{save.code ? ` · ${save.code}` : ''}</small>
      <div className="deck-tile-actions">
        <button className="btn small" onClick={onContinue}>{save.kind === 'ai' ? 'Continue' : save.kind === 'host' ? 'Reopen' : 'Rejoin'}</button>
        <button className={confirming ? 'btn danger small' : 'btn ghost small'} onClick={onDelete}>{confirming ? 'Really?' : 'Abandon'}</button>
      </div>
    </div>
  );
}
