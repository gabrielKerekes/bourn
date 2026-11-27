# Bourn — The Thinning Edge

An original, grim fantasy collectible card battler for the browser. Two heroes, 30-card decks, mana that grows each turn, minions and spells. Every card is available to every player. Nothing to unlock or upgrade, only deck choices.

![Battle](docs/screenshots/4-battle.jpg)

| | |
|---|---|
| ![Main menu](docs/screenshots/1-menu.jpg) | ![Class picker](docs/screenshots/2-class-picker.jpg) |
| ![Deck builder](docs/screenshots/3-deck-builder.jpg) | ![Attack animation](docs/screenshots/5-attack-animation.jpg) |
| ![Online lobby](docs/screenshots/6-online-lobby.jpg) | ![Online duel](docs/screenshots/7-online-duel-guest.jpg) |

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npx tsx scripts/sim.ts 1000   # headless AI-vs-AI balance simulation
```

## The classes

| Class | Hero | Mechanic |
|---|---|---|
| Burnwright | Vessa Ashkin | **Ingest** Metals (max 10), then **Burn** them for stronger effects. |
| Oathbound | Taren Hollowstride | **Swear** to advance Oaths (3 / 6 / 10). Each Oath upgrades the hero power. |
| Sympathist | Siv Tallyhand | **Bind** a friendly minion to an enemy: damage dealt to yours is mirrored onto theirs. |
| Voidcaller | Mother Nhal | **Consume** friendly minions to grow. **Blood Price** cards cost Health. |
| Wildkin | Branna Oakhide | The **Season** turns every round (Spring → Summer → Autumn → Winter); cards gain seasonal bonuses. |
| Gravewarden | Sir Aldric Mourne | Your last 3 dead minions rest in the **Barrow**; **Exhume** brings them back. |
| Artificer | Juno Brasswick | **Overclock** minions for +1/+1 and +1 Heat; at 3 Heat they **Overheat**, exploding for 2 damage to all enemy minions. |
| Lightbearer | Solenne Dawnward | **Flip** the Eclipse between **Sun** and **Moon**; cards change with the stance. |
| Beastbinder | Rook Tanglebrush | **Pack** bonuses when you control another Beast; hidden **Traps** spring on the enemy's turn. |

Keywords: **Guard** (must be attacked first), **Swift** (attacks immediately), **Lunge** (attacks minions immediately), **Ward** (ignores first damage), **Drain** (damage heals your hero), **Arrival** (on play), **Last Word** (on death), **Freeze**.

## Playing online

Main menu → **Duel a Friend**. One player picks a deck and clicks **Host a Duel**, which shows a five-letter code and an invite link. The other opens the link (or enters the code) and clicks **Join Duel**.

Connections are peer-to-peer over WebRTC via [PeerJS](https://peerjs.com); the free public PeerJS server is used only to introduce the two browsers. The host's browser runs the rules and the guest sends moves. The guest only receives what it may see: the opponent's hand, traps and both deck orders are stripped from every snapshot. On some strict corporate or mobile networks a direct connection can fail without a TURN relay.

## Layout

- `src/game/`: pure rules, no React. `core.ts` (helpers such as damage, summon, class mechanics), `cards.ts` / `cards-ext.ts` (every card and hero), `engine.ts` (turns, play, combat), `ai.ts` (greedy opponent), `decks.ts` (deck rules, starter decks, storage).
- `src/net/`: the peer-to-peer link, message protocol and per-player state redaction.
- `src/ui/`: React screens. `Art.tsx` composes each card's art procedurally from a class-themed SVG scene plus a game-icons.net glyph.
- `scripts/extract-icons.mjs`: bundles only the icons referenced as `gi:<name>` in the source.

### Adding a card

Add a `minion({...})` or `spell({...})` call in `src/game/cards.ts`. Pick any icon name from [game-icons.net](https://game-icons.net) and reference it as `icon: 'gi:<name>'`. The build picks it up automatically.

## Credits

Icons from [game-icons.net](https://game-icons.net) (Lorc, Delapouite and contributors), CC BY 3.0. Fonts: Cinzel and Cormorant Garamond (OFL) via Fontsource.
