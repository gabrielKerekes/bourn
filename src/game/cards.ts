// All card and hero definitions for the world of Bourn.
import {
  CARDS, HEROES, OATH_THRESHOLDS, alive, allMinions, bind, burn, buff, consume, damage, destroy, draw, eidOf,
  enemyChars, enemyMinions, freeze, gainArmor, giveKeyword, heal, heroEid, ingest, myMinions, pick,
  resolveEid, season, spellDmg, summon, swear,
} from './core';
import type { CardDef, Ctx, HeroDef, Minion } from './types';

type Def = Omit<CardDef, 'type' | 'rarity'> & { rarity?: CardDef['rarity'] };

function minion(d: Def & { attack: number; health: number }) {
  CARDS[d.id] = { rarity: 'common', ...d, type: 'minion' };
}
function spell(d: Def) {
  CARDS[d.id] = { rarity: 'common', ...d, type: 'spell' };
}
function hero(h: HeroDef) {
  HEROES[h.id] = h;
}

const tgt = (c: Ctx): Minion | undefined => {
  if (!c.target) return undefined;
  const r = resolveEid(c.g, c.target);
  return r?.kind === 'minion' ? r.m : undefined;
};
const randomEnemy = (c: Ctx) => pick(enemyChars(c.g, c.me));
const at = (c: Ctx) => c.slot ?? (c.self ? c.me.board.indexOf(c.self) : undefined);

// ======================================================================== TOKENS

spell({
  id: 'ember-of-chance', name: 'Ember of Chance', cls: 'neutral', cost: 0, collectible: false,
  text: 'Gain 1 Mana this turn only.', flavor: 'The second to the fire is given a coal to hold.',
  icon: 'gi:candle-flame', onPlay: (c) => { c.me.mana = Math.min(10, c.me.mana + 1); },
});
minion({ id: 'broodling', name: 'Broodling', cls: 'neutral', cost: 1, attack: 1, health: 1, tribe: 'Beast', collectible: false, text: '', icon: 'gi:hanging-spider' });
minion({ id: 'void-larva', name: 'Void Larva', cls: 'voidcaller', cost: 1, attack: 1, health: 1, tribe: 'Void', collectible: false, text: '', flavor: 'It does not cry. It only opens.', icon: 'gi:worms' });
minion({ id: 'sapling', name: 'Sapling', cls: 'wildkin', cost: 1, attack: 1, health: 1, collectible: false, text: '', icon: 'gi:sprout' });
minion({ id: 'wolf-pup', name: 'Gaunt Pup', cls: 'wildkin', cost: 1, attack: 1, health: 1, tribe: 'Beast', keywords: ['lunge'], collectible: false, text: 'Lunge', icon: 'gi:wolf-head' });
minion({ id: 'bridgeguard-0', name: 'Condemned Runner', cls: 'oathbound', cost: 1, attack: 1, health: 1, tribe: 'Human', collectible: false, text: '', icon: 'gi:stone-spear' });
minion({ id: 'bridgeguard-1', name: 'Bridgeguard', cls: 'oathbound', cost: 1, attack: 1, health: 1, tribe: 'Human', keywords: ['guard'], collectible: false, text: 'Guard', icon: 'gi:checked-shield' });
minion({ id: 'bridgeguard-2', name: 'Sworn Bridgeguard', cls: 'oathbound', cost: 2, attack: 1, health: 2, tribe: 'Human', keywords: ['guard'], collectible: false, text: 'Guard', icon: 'gi:checked-shield' });
minion({ id: 'bridgeguard-3', name: 'Oathknight', cls: 'oathbound', cost: 3, attack: 2, health: 2, tribe: 'Human', keywords: ['guard', 'ward'], collectible: false, text: 'Guard. Ward', icon: 'gi:black-knight-helm' });

// ======================================================================== NEUTRAL

minion({ id: 'ashen-cur', name: 'Ashen Cur', cls: 'neutral', cost: 1, attack: 2, health: 1, tribe: 'Beast', text: '', flavor: 'Fed on what the pyres leave.', icon: 'gi:wolf-howl' });
minion({
  id: 'gravelight-acolyte', name: 'Gravelight Acolyte', cls: 'neutral', cost: 1, attack: 1, health: 1, tribe: 'Human',
  text: 'Last Word: Draw a card.', flavor: 'She tends the candles so the dead can find their way. Or so they cannot.',
  icon: 'gi:candle-skull', onDeath: (c) => draw(c.g, c.me),
});
minion({ id: 'mire-leech', name: 'Mire Leech', cls: 'neutral', cost: 1, attack: 1, health: 2, tribe: 'Beast', keywords: ['drain'], text: 'Drain', icon: 'gi:leeching-worm' });
minion({
  id: 'lantern-bearer', name: 'Lantern Bearer', cls: 'neutral', cost: 1, attack: 1, health: 1, tribe: 'Human',
  target: 'friendlyMinion', ai: 'buff', text: 'Arrival: Give a friendly minion +1/+1.', flavor: 'Walk close. The dark is listening.',
  icon: 'gi:lantern-flame', onPlay: (c) => { const t = tgt(c); if (t) buff(c.g, t, 1, 1); },
});
minion({ id: 'hollow-sentry', name: 'Hollow-Eyed Sentry', cls: 'neutral', cost: 2, attack: 1, health: 4, tribe: 'Undead', keywords: ['guard'], text: 'Guard', flavor: 'Still at his post. Nobody told him the city fell.', icon: 'gi:crested-helmet' });
minion({ id: 'carrion-raven', name: 'Carrion Raven', cls: 'neutral', cost: 2, attack: 2, health: 1, tribe: 'Beast', keywords: ['swift'], text: 'Swift', icon: 'gi:raven' });
minion({ id: 'debt-sellsword', name: 'Debt-Sworn Sellsword', cls: 'neutral', cost: 2, attack: 3, health: 2, tribe: 'Human', text: '', flavor: 'Paid in advance. Buried in arrears.', icon: 'gi:sword-brandish' });
minion({
  id: 'pyre-tender', name: 'Pyre Tender', cls: 'neutral', cost: 2, attack: 2, health: 2, tribe: 'Human', target: 'any', ai: 'damage',
  text: 'Arrival: Deal 1 damage.', icon: 'gi:fire-bowl', onPlay: (c) => { if (c.target) damage(c.g, c.target, 1, c.self && eidOf(c.self)); },
});
minion({
  id: 'grave-robber', name: 'Grave Robber', cls: 'neutral', cost: 3, attack: 2, health: 2, tribe: 'Human',
  text: 'Arrival: Draw a card.', flavor: 'The dead do not need their rings.', icon: 'gi:hooded-figure', onPlay: (c) => draw(c.g, c.me),
});
minion({ id: 'bonebreaker', name: 'Hired Bonebreaker', cls: 'neutral', cost: 3, attack: 3, health: 4, tribe: 'Human', text: '', icon: 'gi:bone-mace' });
minion({
  id: 'shroud-physician', name: 'Shroud Physician', cls: 'neutral', cost: 3, attack: 2, health: 3, tribe: 'Human', target: 'friendly', ai: 'heal',
  text: 'Arrival: Restore 4 Health.', flavor: 'The beak is full of herbs. It does not help.', icon: 'gi:bird-mask',
  onPlay: (c) => { if (c.target) heal(c.g, c.target, 4); },
});
minion({ id: 'pale-wardknight', name: 'Pale Wardknight', cls: 'neutral', cost: 3, attack: 2, health: 3, tribe: 'Undead', keywords: ['ward'], text: 'Ward', icon: 'gi:visored-helm' });
minion({ id: 'ironbound-watchman', name: 'Ironbound Watchman', cls: 'neutral', cost: 4, attack: 3, health: 5, tribe: 'Human', keywords: ['guard'], text: 'Guard', icon: 'gi:brutal-helm' });
minion({ id: 'crypt-lurker', name: 'Crypt Lurker', cls: 'neutral', cost: 4, attack: 4, health: 3, tribe: 'Undead', keywords: ['lunge'], text: 'Lunge', icon: 'gi:shambling-zombie' });
minion({
  id: 'spider-matron', name: 'Barrow Matron', cls: 'neutral', cost: 4, attack: 2, health: 4, tribe: 'Beast', rarity: 'rare',
  text: 'Last Word: Summon two 1/1 Broodlings.', icon: 'gi:long-legged-spider',
  onDeath: (c) => { summon(c.g, c.me.idx, 'broodling', at(c)); summon(c.g, c.me.idx, 'broodling', at(c)); },
});
minion({
  id: 'fen-witch', name: 'Fen Witch', cls: 'neutral', cost: 5, attack: 4, health: 4, tribe: 'Human', rarity: 'rare',
  text: 'Arrival: Deal 1 damage to all enemy minions.', flavor: 'She boils the drowned for their secrets.', icon: 'gi:cauldron',
  onPlay: (c) => enemyMinions(c.g, c.me).forEach((m) => damage(c.g, eidOf(m), 1, c.self && eidOf(c.self))),
});
minion({ id: 'barrow-golem', name: 'Barrow Golem', cls: 'neutral', cost: 5, attack: 4, health: 6, tribe: 'Construct', keywords: ['guard'], text: 'Guard', icon: 'gi:rock-golem' });
minion({
  id: 'headsman', name: 'Headsman of Grey Hollow', cls: 'neutral', cost: 5, attack: 4, health: 4, tribe: 'Human', rarity: 'rare',
  target: 'enemyMinion', ai: 'destroy', targetFilter: (g, _c, eid) => { const r = resolveEid(g, eid); return r?.kind === 'minion' && r.m.atk <= 2; },
  text: 'Arrival: Destroy an enemy minion with 2 or less Attack.', icon: 'gi:executioner-hood',
  onPlay: (c) => { const t = tgt(c); if (t) destroy(c.g, t); },
});
minion({
  id: 'corpse-wagoner', name: 'Corpse Wagoner', cls: 'neutral', cost: 6, attack: 5, health: 5, tribe: 'Undead',
  text: 'Last Word: Deal 3 damage to a random enemy.', icon: 'gi:scythe',
  onDeath: (c) => { const e = randomEnemy(c); if (e) damage(c.g, e, 3); },
});
minion({
  id: 'ash-wyrm', name: 'Ash Wyrm', cls: 'neutral', cost: 7, attack: 6, health: 6, tribe: 'Beast', rarity: 'epic',
  text: 'Arrival: Deal 2 damage to all other characters.', flavor: 'It sleeps beneath the burned cities. It is not asleep.', icon: 'gi:dragon-head',
  onPlay: (c) => {
    for (const p of c.g.players) {
      damage(c.g, heroEid(p), 2);
      p.board.filter((m) => m !== c.self && alive(m)).forEach((m) => damage(c.g, eidOf(m), 2));
    }
  },
});
minion({
  id: 'pale-ferryman', name: 'The Pale Ferryman', cls: 'neutral', cost: 6, attack: 4, health: 7, tribe: 'Undead', rarity: 'legendary', keywords: ['guard'],
  text: 'Guard. At the end of your turn, restore 2 Health to all friendly characters.', flavor: 'One coin for the crossing. He has never said what the second coin is for.',
  icon: 'gi:grim-reaper',
  onTurnEnd: (c) => { heal(c.g, heroEid(c.me), 2); myMinions(c.me).forEach((m) => heal(c.g, eidOf(m), 2)); },
});
minion({
  id: 'last-bell', name: 'Morrow, the Last Bell', cls: 'neutral', cost: 8, attack: 7, health: 7, tribe: 'Construct', rarity: 'legendary',
  text: 'Arrival: Deal 3 damage to all enemy minions.', flavor: 'It rang once, at the end of the old world. It is ready to ring again.', icon: 'gi:ringing-bell',
  onPlay: (c) => enemyMinions(c.g, c.me).forEach((m) => damage(c.g, eidOf(m), 3, c.self && eidOf(c.self))),
});

// ======================================================================== BURNWRIGHT

hero({
  id: 'vessa', cls: 'burnwright', name: 'Vessa Ashkin', title: 'Burnwright of the Ashen Ward', icon: 'gi:hooded-assassin',
  lore: 'Born under falling ash, she learned to swallow metal before she learned to read. Now she burns it for the rebellion.',
  power: {
    name: 'Steelflare', cost: 2, target: 'any', ai: 'damage', icon: 'gi:thrown-daggers',
    text: () => 'Deal 1 damage. Ingest 1.',
    onUse: (c) => { if (c.target) damage(c.g, c.target, 1); ingest(c.g, c.me, 1); },
  },
});
spell({
  id: 'pewter-vial', name: 'Vial of Pewter', cls: 'burnwright', cost: 1,
  text: 'Ingest 2. Draw a card.', flavor: 'It tastes of blood and old coins.', icon: 'gi:vial',
  onPlay: (c) => { ingest(c.g, c.me, 2); draw(c.g, c.me); },
});
minion({
  id: 'ash-urchin', name: 'Ash-Street Urchin', cls: 'burnwright', cost: 1, attack: 1, health: 2, tribe: 'Human',
  text: 'Arrival: Ingest 1.', icon: 'gi:hood', onPlay: (c) => ingest(c.g, c.me, 1),
});
spell({
  id: 'steelpush', name: 'Steelpush', cls: 'burnwright', cost: 1, target: 'minion', ai: 'damage',
  text: 'Deal 2 damage to a minion. Burn 2: Deal 4 instead.', icon: 'gi:flying-dagger',
  onPlay: (c) => { const n = burn(c.g, c.me, 2) ? 4 : 2; if (c.target) damage(c.g, c.target, spellDmg(c.me, n)); },
});
minion({
  id: 'mistcloak-cutpurse', name: 'Mistcloak Cutpurse', cls: 'burnwright', cost: 2, attack: 2, health: 2, tribe: 'Human',
  text: 'Arrival: Burn 2: Gain +1 Attack and Swift.', icon: 'gi:cloak-dagger',
  onPlay: (c) => { if (c.self && burn(c.g, c.me, 2)) { buff(c.g, c.self, 1, 0); giveKeyword(c.g, c.self, 'swift'); } },
});
minion({
  id: 'tin-eyed-scout', name: 'Tin-Eyed Scout', cls: 'burnwright', cost: 2, attack: 2, health: 3, tribe: 'Human',
  text: 'Arrival: Ingest 2.', flavor: 'Burning tin, she can hear a heartbeat through a wall.', icon: 'gi:all-seeing-eye',
  onPlay: (c) => ingest(c.g, c.me, 2),
});
minion({
  id: 'coinshot-rebel', name: 'Coinshot Rebel', cls: 'burnwright', cost: 3, attack: 3, health: 3, tribe: 'Human', target: 'enemy', ai: 'damage',
  text: 'Arrival: Deal 1 damage to an enemy. Burn 2: Deal 3 instead.', icon: 'gi:two-coins',
  onPlay: (c) => { if (c.target) damage(c.g, c.target, burn(c.g, c.me, 2) ? 3 : 1, c.self && eidOf(c.self)); },
});
minion({
  id: 'pewterarm-brawler', name: 'Pewterarm Brawler', cls: 'burnwright', cost: 3, attack: 2, health: 4, tribe: 'Human', keywords: ['guard'],
  text: 'Guard. Arrival: Burn 2: Gain +2/+2.', icon: 'gi:metal-hand',
  onPlay: (c) => { if (c.self && burn(c.g, c.me, 2)) buff(c.g, c.self, 2, 2); },
});
spell({
  id: 'flare-of-iron', name: 'Flare of Iron', cls: 'burnwright', cost: 3, rarity: 'rare',
  text: 'Deal 2 damage to all enemy minions. Burn 2: Deal 3 instead.', icon: 'gi:melting-metal',
  onPlay: (c) => { const n = spellDmg(c.me, burn(c.g, c.me, 2) ? 3 : 2); enemyMinions(c.g, c.me).forEach((m) => damage(c.g, eidOf(m), n)); },
});
spell({
  id: 'seek-the-bronze', name: 'Seek the Bronze', cls: 'burnwright', cost: 3,
  text: 'Draw 2 cards. Ingest 1.', icon: 'gi:metal-bar', onPlay: (c) => { draw(c.g, c.me, 2); ingest(c.g, c.me, 1); },
});
minion({
  id: 'smokebinder', name: 'Smokebinder', cls: 'burnwright', cost: 4, attack: 4, health: 5, tribe: 'Human', rarity: 'rare',
  text: 'Arrival: Ingest 1. Burn 3: Give your other minions Ward.', flavor: 'Inside her smoke, no one can find you. Not even the Inquisitors.', icon: 'gi:smoking-orb',
  onPlay: (c) => { ingest(c.g, c.me, 1); if (burn(c.g, c.me, 3)) myMinions(c.me).filter((m) => m !== c.self).forEach((m) => giveKeyword(c.g, m, 'ward')); },
});
spell({
  id: 'flash-of-ruin', name: 'Flash of Ruin', cls: 'burnwright', cost: 2, rarity: 'epic', target: 'any', ai: 'damage',
  text: 'Burn ALL your Metals. Deal that much damage.', flavor: 'Everything at once. Nothing after.', icon: 'gi:focused-lightning',
  onPlay: (c) => { const n = c.me.metals; burn(c.g, c.me, n); if (c.target) damage(c.g, c.target, spellDmg(c.me, n)); },
});
minion({
  id: 'inquisitor-defector', name: 'Inquisitor Defector', cls: 'burnwright', cost: 5, attack: 5, health: 5, tribe: 'Construct', rarity: 'epic',
  target: 'enemyMinion', ai: 'destroy',
  text: 'Arrival: Burn 3: Destroy an enemy minion.', flavor: 'They drove spikes through his eyes. He still sees what they did.', icon: 'gi:spiked-halo',
  onPlay: (c) => { const t = tgt(c); if (t && burn(c.g, c.me, 3)) destroy(c.g, t); },
});
minion({
  id: 'ashen-saint', name: 'The Ashen Saint', cls: 'burnwright', cost: 7, attack: 6, health: 6, tribe: 'Human', rarity: 'legendary', keywords: ['ward'],
  text: 'Ward. Arrival: Burn ALL your Metals. Deal that much damage randomly split among enemies.', flavor: 'She survived the pits. The pits did not survive her.',
  icon: 'gi:burning-skull',
  onPlay: (c) => {
    const n = c.me.metals; burn(c.g, c.me, n);
    for (let i = 0; i < n; i++) { const e = randomEnemy(c); if (e) damage(c.g, e, 1, c.self && eidOf(c.self)); }
  },
});

// ======================================================================== OATHBOUND

hero({
  id: 'taren', cls: 'oathbound', name: 'Taren Hollowstride', title: 'Captain of the Condemned', icon: 'gi:spartan-helmet',
  lore: 'Sentenced to carry bridges under arrow-fire, he swore he would bring every runner home. The storm-spirits heard him.',
  power: {
    name: 'Muster the Bridge', cost: 2, icon: 'gi:knight-banner',
    text: (_g, p) => {
      const t = p?.oathTier ?? 0;
      return ['Summon a 1/1 Runner.', 'Summon a 1/1 Guard.', 'Summon a 1/2 Guard.', 'Summon a 2/2 Guard with Ward.'][t];
    },
    onUse: (c) => { summon(c.g, c.me.idx, `bridgeguard-${c.me.oathTier}`); },
  },
});
minion({
  id: 'bridge-runner', name: 'Bridge Runner', cls: 'oathbound', cost: 1, attack: 1, health: 2, tribe: 'Human',
  text: 'Arrival: Swear 1.', flavor: 'Thirty went out. Four came back. He was one of the four.', icon: 'gi:stone-spear', onPlay: (c) => swear(c.g, c.me, 1),
});
minion({ id: 'mote-of-resolve', name: 'Mote of Resolve', cls: 'oathbound', cost: 1, attack: 1, health: 1, tribe: 'Spirit', keywords: ['ward'], text: 'Ward', icon: 'gi:spark-spirit' });
spell({
  id: 'first-ideal', name: 'The First Ideal', cls: 'oathbound', cost: 1, target: 'friendlyMinion', ai: 'buff',
  text: 'Give a friendly minion +1/+2 and Guard. Swear 1.', flavor: 'Life before death.', icon: 'gi:scroll-unfurled',
  onPlay: (c) => { const t = tgt(c); if (t) { buff(c.g, t, 1, 2); giveKeyword(c.g, t, 'guard'); } swear(c.g, c.me, 1); },
});
minion({
  id: 'chasm-spearman', name: 'Chasm Spearman', cls: 'oathbound', cost: 2, attack: 2, health: 2, tribe: 'Human',
  text: 'Arrival: If you have sworn an Oath, gain +1/+1.', icon: 'gi:barbed-spear',
  onPlay: (c) => { if (c.self && c.me.oathTier >= 1) buff(c.g, c.self, 1, 1); },
});
minion({
  id: 'stormcharged-squire', name: 'Stormcharged Squire', cls: 'oathbound', cost: 2, attack: 2, health: 2, tribe: 'Human',
  text: 'Last Word: Deal 2 damage to a random enemy.', flavor: 'The light in him leaves the way it came — violently.', icon: 'gi:lightning-helix',
  onDeath: (c) => { const e = randomEnemy(c); if (e) damage(c.g, e, 2); },
});
spell({
  id: 'words-of-the-oath', name: 'Words of the Oath', cls: 'oathbound', cost: 2,
  text: 'Swear 2. Draw a card.', icon: 'gi:quill-ink', onPlay: (c) => { swear(c.g, c.me, 2); draw(c.g, c.me); },
});
minion({
  id: 'gemheart-hunter', name: 'Gemheart Hunter', cls: 'oathbound', cost: 3, attack: 3, health: 2, tribe: 'Human', keywords: ['lunge'],
  text: 'Lunge. Last Word: Swear 1.', icon: 'gi:gems', onDeath: (c) => swear(c.g, c.me, 1),
});
spell({
  id: 'stand-together', name: 'Stand Together', cls: 'oathbound', cost: 4, rarity: 'rare',
  text: 'Give your minions +1/+1. If you have sworn the Second Oath, +2/+2 instead.', icon: 'gi:crossed-swords',
  onPlay: (c) => { const n = c.me.oathTier >= 2 ? 2 : 1; myMinions(c.me).forEach((m) => buff(c.g, m, n, n)); },
});
minion({ id: 'chasm-shellback', name: 'Chasm Shellback', cls: 'oathbound', cost: 4, attack: 2, health: 6, tribe: 'Beast', keywords: ['guard'], text: 'Guard', flavor: 'Somewhere inside it, a gemheart the size of a fist.', icon: 'gi:crab-claw' });
minion({
  id: 'spirit-bonded-blade', name: 'Spirit-Bonded Blade', cls: 'oathbound', cost: 4, attack: 2, health: 3, tribe: 'Spirit', rarity: 'epic',
  text: 'Arrival: Gain +1/+1 for each Oath you have sworn.', icon: 'gi:rune-sword',
  onPlay: (c) => { if (c.self && c.me.oathTier) buff(c.g, c.self, c.me.oathTier, c.me.oathTier); },
});
spell({
  id: 'highstorm', name: 'Highstorm', cls: 'oathbound', cost: 5, rarity: 'rare',
  text: 'Deal 3 damage to all minions. Swear 1.', flavor: 'Hide, or be remade.', icon: 'gi:lightning-storm',
  onPlay: (c) => { const n = spellDmg(c.me, 3); allMinions(c.g).forEach((m) => damage(c.g, eidOf(m), n)); swear(c.g, c.me, 1); },
});
minion({ id: 'shardplate-veteran', name: 'Shardplate Veteran', cls: 'oathbound', cost: 5, attack: 4, health: 5, tribe: 'Human', keywords: ['guard', 'ward'], text: 'Guard. Ward', icon: 'gi:breastplate' });
minion({
  id: 'warden-ostrem', name: 'Warden Ostrem, Last of the Order', cls: 'oathbound', cost: 7, attack: 6, health: 7, tribe: 'Human', rarity: 'legendary', keywords: ['guard'],
  text: 'Guard. Arrival: Swear until you reach your next Oath.', flavor: 'His brothers broke their oaths and their blades. He kept both.', icon: 'gi:black-knight-helm',
  onPlay: (c) => { const next = OATH_THRESHOLDS.find((t) => c.me.oath < t); if (next !== undefined) swear(c.g, c.me, next - c.me.oath); },
});

// ======================================================================== SYMPATHIST

hero({
  id: 'siv', cls: 'sympathist', name: 'Siv Tallyhand', title: 'Expelled Arcanist', icon: 'gi:lyre',
  lore: 'A trouper\'s child who talked her way into the Archive and was thrown out for binding a master\'s shadow to his boots.',
  power: {
    name: 'Thread of Sympathy', cost: 2, target: 'friendlyMinion', ai: 'bind', icon: 'gi:crossed-chains',
    text: () => 'Bind a friendly minion to a random enemy minion, then deal 1 damage to it.',
    onUse: (c) => { const m = tgt(c); const e = pick(enemyMinions(c.g, c.me)); if (m && e) { bind(c.g, m, e); damage(c.g, eidOf(m), 1); } },
  },
});
minion({
  id: 'straw-effigy', name: 'Straw Effigy', cls: 'sympathist', cost: 1, attack: 1, health: 3, tribe: 'Construct', target: 'enemyMinion', ai: 'bind',
  text: 'Arrival: Bind this to an enemy minion.', flavor: 'A lock of hair, a drop of blood. Enough.', icon: 'gi:voodoo-doll',
  onPlay: (c) => { const t = tgt(c); if (t && c.self) bind(c.g, c.self, t); },
});
spell({
  id: 'tallow-candle', name: 'Tallow Kindling', cls: 'sympathist', cost: 1, target: 'minion', ai: 'damage',
  text: 'Deal 2 damage to a minion. Draw a card.', icon: 'gi:candle-light',
  onPlay: (c) => { if (c.target) damage(c.g, c.target, spellDmg(c.me, 2)); draw(c.g, c.me); },
});
spell({
  id: 'thread-binding', name: 'Lodestone Thread', cls: 'sympathist', cost: 1, target: 'friendlyMinion', ai: 'bind',
  text: 'Give a friendly minion +0/+2 and Bind it to a random enemy minion.', icon: 'gi:andromeda-chain',
  onPlay: (c) => { const t = tgt(c); if (t) { buff(c.g, t, 0, 2); const e = pick(enemyMinions(c.g, c.me)); if (e) bind(c.g, t, e); } },
});
minion({ id: 'archive-novice', name: 'Archive Novice', cls: 'sympathist', cost: 2, attack: 2, health: 3, tribe: 'Human', spellPower: 1, text: 'Spell Damage +1', flavor: 'Third year. Second warning.', icon: 'gi:open-book' });
spell({
  id: 'wax-fever', name: 'Wax Fever', cls: 'sympathist', cost: 1, rarity: 'rare',
  text: 'Deal 2 damage to each of your Bound minions.', flavor: 'Melt the doll. Watch the man.', icon: 'gi:candles',
  onPlay: (c) => { const n = spellDmg(c.me, 2); myMinions(c.me).filter((m) => m.boundTo !== undefined).forEach((m) => damage(c.g, eidOf(m), n)); },
});
spell({
  id: 'mirror-wound', name: 'Mirror Wound', cls: 'sympathist', cost: 2, target: 'minion', ai: 'damage',
  text: 'Deal 3 damage to a minion. If it\'s friendly, draw a card.', icon: 'gi:mirror-mirror',
  onPlay: (c) => { const t = tgt(c); if (!t) return; damage(c.g, eidOf(t), spellDmg(c.me, 3)); if (t.owner === c.me.idx) draw(c.g, c.me); },
});
minion({
  id: 'sympathetic-duelist', name: 'Sympathetic Duelist', cls: 'sympathist', cost: 3, attack: 3, health: 4, tribe: 'Human', keywords: ['lunge'], target: 'enemyMinion', ai: 'bind',
  text: 'Lunge. Arrival: Bind this to an enemy minion.', flavor: 'Every cut she takes, you take twice.', icon: 'gi:dervish-swords',
  onPlay: (c) => { const t = tgt(c); if (t && c.self) bind(c.g, c.self, t); },
});
minion({
  id: 'fae-courtier', name: 'Gloaming Courtier', cls: 'sympathist', cost: 3, attack: 3, health: 3, tribe: 'Fae', keywords: ['ward'],
  text: 'Ward. Arrival: If you control a Bound minion, draw a card.', flavor: 'Never thank her. Never tell her your name.', icon: 'gi:fairy',
  onPlay: (c) => { if (myMinions(c.me).some((m) => m.boundTo !== undefined)) draw(c.g, c.me); },
});
minion({
  id: 'scrivener-of-bindings', name: 'Scrivener of Bindings', cls: 'sympathist', cost: 4, attack: 4, health: 5, tribe: 'Human', rarity: 'rare',
  text: 'Arrival: Bind each of your unbound minions to a random enemy minion.', icon: 'gi:scroll-quill',
  onPlay: (c) => myMinions(c.me).filter((m) => m.boundTo === undefined).forEach((m) => { const e = pick(enemyMinions(c.g, c.me)); if (e) bind(c.g, m, e); }),
});
minion({
  id: 'blue-flame-harbinger', name: 'Blue-Flame Harbinger', cls: 'sympathist', cost: 5, attack: 5, health: 5, tribe: 'Undead', rarity: 'epic',
  text: 'Arrival: Deal 1 damage to all other minions.', flavor: 'When the candles burn blue, the Unkindled are near.', icon: 'gi:spectre',
  onPlay: (c) => allMinions(c.g).filter((m) => m !== c.self).forEach((m) => damage(c.g, eidOf(m), 1, c.self && eidOf(c.self))),
});
spell({
  id: 'iron-will', name: 'Alar of Iron', cls: 'sympathist', cost: 2, target: 'friendlyMinion', ai: 'buff',
  text: 'Give a friendly minion +1/+1 and Ward.', flavor: 'Believe a thing hard enough and the world agrees.', icon: 'gi:shield-reflect',
  onPlay: (c) => { const t = tgt(c); if (t) { buff(c.g, t, 1, 1); giveKeyword(c.g, t, 'ward'); } },
});
minion({
  id: 'master-lumen', name: 'Master Lumen, Who Hears the Wind', cls: 'sympathist', cost: 6, attack: 5, health: 5, tribe: 'Human', rarity: 'legendary',
  text: 'Arrival: Speak the Name of the Wind — deal 8 damage randomly split among enemies.', flavor: 'He opened his mouth and the sky answered.', icon: 'gi:whirlwind',
  onPlay: (c) => { for (let i = 0; i < 8; i++) { const e = randomEnemy(c); if (e) damage(c.g, e, 1, c.self && eidOf(c.self)); } },
});

// ======================================================================== VOIDCALLER

hero({
  id: 'nhal', cls: 'voidcaller', name: 'Mother Nhal', title: 'Priestess of the Threshold', icon: 'gi:cultist',
  lore: 'She was the first to hear the hungry thing beyond the edge. She was the first to answer.',
  power: {
    name: 'Open the Threshold', cost: 2, icon: 'gi:magic-portal',
    text: () => 'Summon a 1/1 Void Larva.',
    onUse: (c) => { summon(c.g, c.me.idx, 'void-larva'); },
  },
});
minion({
  id: 'gnawing-burrower', name: 'Gnawing Burrower', cls: 'voidcaller', cost: 1, attack: 2, health: 1, tribe: 'Void',
  text: 'Last Word: Summon a 1/1 Void Larva.', icon: 'gi:earth-worm', onDeath: (c) => { summon(c.g, c.me.idx, 'void-larva', at(c)); },
});
spell({
  id: 'blood-pact', name: 'Blood Pact', cls: 'voidcaller', cost: 3, bloodPrice: true,
  text: 'Blood Price. Draw 2 cards.', flavor: 'The Void takes a tithe. It always takes a tithe.', icon: 'gi:bleeding-heart',
  onPlay: (c) => draw(c.g, c.me, 2),
});
minion({
  id: 'threshold-cultist', name: 'Threshold Cultist', cls: 'voidcaller', cost: 2, attack: 2, health: 3, tribe: 'Human', target: 'friendlyMinion', ai: 'consume',
  text: 'Arrival: Consume a friendly minion.', icon: 'gi:warlock-hood',
  onPlay: (c) => { const t = tgt(c); if (t && c.self) consume(c.g, c.self, t); },
});
spell({
  id: 'feast-of-self', name: 'Feast of Self', cls: 'voidcaller', cost: 1, target: 'friendlyMinion', ai: 'consume',
  text: 'Destroy a friendly minion. Draw 2 cards.', icon: 'gi:sacrificial-dagger',
  onPlay: (c) => { const t = tgt(c); if (t) { destroy(c.g, t); draw(c.g, c.me, 2); } },
});
minion({
  id: 'eyeless-maw', name: 'Eyeless Maw', cls: 'voidcaller', cost: 4, attack: 4, health: 4, tribe: 'Void', bloodPrice: true,
  text: 'Blood Price.', flavor: 'Pay what it asks. Pay it quickly.', icon: 'gi:carnivore-mouth',
});
spell({
  id: 'whispering-rift', name: 'Whispering Rift', cls: 'voidcaller', cost: 3,
  text: 'Summon three 1/1 Void Larvae.', icon: 'gi:portal',
  onPlay: (c) => { for (let i = 0; i < 3; i++) summon(c.g, c.me.idx, 'void-larva'); },
});
spell({
  id: 'void-bolt', name: 'Bolt of Nothing', cls: 'voidcaller', cost: 3, bloodPrice: true, target: 'any', ai: 'damage',
  text: 'Blood Price. Deal 4 damage.', icon: 'gi:tentacle-strike',
  onPlay: (c) => { if (c.target) damage(c.g, c.target, spellDmg(c.me, 4)); },
});
minion({
  id: 'hunger-born', name: 'Hunger-Born', cls: 'voidcaller', cost: 4, attack: 4, health: 4, tribe: 'Void', rarity: 'rare',
  text: 'Arrival: Consume all other friendly Void minions.', icon: 'gi:worm-mouth',
  onPlay: (c) => myMinions(c.me).filter((m) => m !== c.self && CARDS[m.cardId].tribe === 'Void').forEach((m) => c.self && consume(c.g, c.self, m)),
});
minion({ id: 'leeching-horror', name: 'Leeching Horror', cls: 'voidcaller', cost: 4, attack: 4, health: 5, tribe: 'Void', keywords: ['drain'], text: 'Drain', icon: 'gi:tentacle-heart' });
spell({
  id: 'unmaking', name: 'The Unmaking', cls: 'voidcaller', cost: 4, rarity: 'rare', target: 'minion', ai: 'destroy',
  text: 'Destroy a minion. Your hero takes 3 damage.', flavor: 'Not killed. Never was.', icon: 'gi:vortex',
  onPlay: (c) => { const t = tgt(c); if (t) destroy(c.g, t); damage(c.g, heroEid(c.me), 3); },
});
minion({
  id: 'hollow-child', name: 'The Hollow Child', cls: 'voidcaller', cost: 5, attack: 3, health: 5, tribe: 'Void', rarity: 'legendary',
  text: 'At the end of your turn, Consume a random other friendly minion.', flavor: 'It calls her Mother. She does not correct it.', icon: 'gi:floating-ghost',
  onTurnEnd: (c) => { const f = pick(myMinions(c.me).filter((m) => m !== c.self)); if (f && c.self) consume(c.g, c.self, f); },
});
minion({
  id: 'maw-titan', name: 'Maw-Titan of the Edge', cls: 'voidcaller', cost: 7, attack: 6, health: 7, tribe: 'Void', rarity: 'epic', keywords: ['guard'], target: 'friendlyMinion', ai: 'consume',
  text: 'Guard. Arrival: Consume a friendly minion.', icon: 'gi:spiked-tentacle',
  onPlay: (c) => { const t = tgt(c); if (t && c.self) consume(c.g, c.self, t); },
});

// ======================================================================== WILDKIN

const seasonal = (c: Ctx) => season(c.g);

hero({
  id: 'branna', cls: 'wildkin', name: 'Branna Oakhide', title: 'Matriarch of the Thaw', icon: 'gi:bear-face',
  lore: 'Her clan froze in the Long Winter. She wore the bear\'s skin until the bear wore hers.',
  power: {
    name: 'Turn of the Wheel', cost: 2, icon: 'gi:sundial',
    text: (g) => {
      const s = g ? season(g) : null;
      const bonus = { Spring: 'restore 2 Health to all friendly characters', Summer: 'give a random friendly minion +2 Attack', Autumn: 'summon a 1/1 Sapling', Winter: 'Freeze a random enemy minion' };
      return s ? `Gain 1 Armor and ${bonus[s]} (${s}).` : 'Gain 1 Armor plus a bonus that changes with the Season.';
    },
    onUse: (c) => {
      gainArmor(c.g, c.me, 1);
      const s = seasonal(c);
      if (s === 'Spring') { heal(c.g, heroEid(c.me), 2); myMinions(c.me).forEach((m) => heal(c.g, eidOf(m), 2)); }
      if (s === 'Summer') { const m = pick(myMinions(c.me)); if (m) buff(c.g, m, 2, 0); }
      if (s === 'Autumn') summon(c.g, c.me.idx, 'sapling');
      if (s === 'Winter') { const m = pick(enemyMinions(c.g, c.me)); if (m) freeze(c.g, m); }
    },
  },
});
minion({
  id: 'thaw-wolf', name: 'Thaw-Starved Wolf', cls: 'wildkin', cost: 1, attack: 1, health: 2, tribe: 'Beast',
  text: 'Arrival — Summer: Gain +2 Attack.', icon: 'gi:direwolf', onPlay: (c) => { if (c.self && seasonal(c) === 'Summer') buff(c.g, c.self, 2, 0); },
});
spell({
  id: 'frostbite', name: 'Frostbite', cls: 'wildkin', cost: 1, target: 'minion', ai: 'damage',
  text: 'Deal 2 damage to a minion. Winter: Freeze it too.', icon: 'gi:ice-spear',
  onPlay: (c) => { const t = tgt(c); if (!t) return; damage(c.g, eidOf(t), spellDmg(c.me, 2)); if (seasonal(c) === 'Winter') freeze(c.g, t); },
});
spell({
  id: 'gather-harvest', name: 'Gather the Last Harvest', cls: 'wildkin', cost: 2,
  text: 'Draw a card. Autumn: Draw 2 instead.', flavor: 'Take what you can. Winter takes the rest.', icon: 'gi:wheat',
  onPlay: (c) => draw(c.g, c.me, seasonal(c) === 'Autumn' ? 2 : 1),
});
spell({
  id: 'bloom', name: 'Grave-Bloom', cls: 'wildkin', cost: 2, target: 'friendly', ai: 'heal',
  text: 'Restore 4 Health. Spring: Also summon two 1/1 Saplings.', flavor: 'The flowers grow best where the dead are buried.', icon: 'gi:flower-twirl',
  onPlay: (c) => { if (c.target) heal(c.g, c.target, 4); if (seasonal(c) === 'Spring') { summon(c.g, c.me.idx, 'sapling'); summon(c.g, c.me.idx, 'sapling'); } },
});
minion({
  id: 'rot-caller', name: 'Rot-Caller', cls: 'wildkin', cost: 3, attack: 2, health: 3, tribe: 'Human',
  text: 'Last Word: Summon two 1/1 Saplings.', icon: 'gi:mushrooms',
  onDeath: (c) => { summon(c.g, c.me.idx, 'sapling', at(c)); summon(c.g, c.me.idx, 'sapling', at(c)); },
});
minion({
  id: 'rimehide-bear', name: 'Rimehide Bear', cls: 'wildkin', cost: 3, attack: 3, health: 4, tribe: 'Beast', keywords: ['guard'],
  text: 'Guard. Arrival — Winter: Gain +2 Health.', icon: 'gi:polar-bear', onPlay: (c) => { if (c.self && seasonal(c) === 'Winter') buff(c.g, c.self, 0, 2); },
});
spell({
  id: 'wheel-of-year', name: 'The Wheel of the Year', cls: 'wildkin', cost: 3, rarity: 'rare',
  text: 'Spring: Restore 6 Health to your hero. Summer: Give your minions +1/+1. Autumn: Draw 2 cards. Winter: Freeze all enemy minions.',
  icon: 'gi:aztec-calendar-sun',
  onPlay: (c) => {
    const s = seasonal(c);
    if (s === 'Spring') heal(c.g, heroEid(c.me), 6);
    if (s === 'Summer') myMinions(c.me).forEach((m) => buff(c.g, m, 1, 1));
    if (s === 'Autumn') draw(c.g, c.me, 2);
    if (s === 'Winter') enemyMinions(c.g, c.me).forEach((m) => freeze(c.g, m));
  },
});
minion({
  id: 'pack-mother', name: 'Grey Pack-Mother', cls: 'wildkin', cost: 4, attack: 2, health: 3, tribe: 'Beast',
  text: 'Arrival: Summon two 1/1 Gaunt Pups with Lunge.', icon: 'gi:wolf-howl',
  onPlay: (c) => { const i = at(c); summon(c.g, c.me.idx, 'wolf-pup', i); summon(c.g, c.me.idx, 'wolf-pup', (i ?? 0) + 2); },
});
minion({
  id: 'long-summer-stag', name: 'Stag of the Long Summer', cls: 'wildkin', cost: 4, attack: 4, health: 4, tribe: 'Beast', keywords: ['lunge'],
  text: 'Lunge. Arrival — Summer: Gain Swift.', icon: 'gi:stag-head',
  onPlay: (c) => { if (c.self && seasonal(c) === 'Summer') giveKeyword(c.g, c.self, 'swift'); },
});
minion({
  id: 'thunderhawk', name: 'Thunderhawk', cls: 'wildkin', cost: 5, attack: 4, health: 4, tribe: 'Beast', rarity: 'epic', target: 'enemy', ai: 'damage',
  text: 'Arrival: Deal 1 damage. Summer: Deal 4 instead.', icon: 'gi:eagle-emblem',
  onPlay: (c) => { if (c.target) damage(c.g, c.target, seasonal(c) === 'Summer' ? 4 : 1, c.self && eidOf(c.self)); },
});
minion({
  id: 'hoarfrost-witch', name: 'Hoarfrost Witch', cls: 'wildkin', cost: 5, attack: 4, health: 5, tribe: 'Human', rarity: 'rare',
  text: 'Arrival: Freeze all enemy minions. Winter: Also deal 1 damage to them.', icon: 'gi:ice-bolt',
  onPlay: (c) => enemyMinions(c.g, c.me).forEach((m) => { freeze(c.g, m); if (seasonal(c) === 'Winter') damage(c.g, eidOf(m), 1, c.self && eidOf(c.self)); }),
});
minion({
  id: 'green-wanderer', name: 'The Green Wanderer', cls: 'wildkin', cost: 8, attack: 6, health: 8, tribe: 'Spirit', rarity: 'legendary', keywords: ['guard'],
  text: 'Guard. Arrival: Turn the whole Wheel — restore 6 Health to your hero, give your other minions +1/+1, draw 2 cards, and Freeze all enemy minions.',
  flavor: 'Where it walks, a year passes.', icon: 'gi:ent-mouth',
  onPlay: (c) => {
    heal(c.g, heroEid(c.me), 6);
    myMinions(c.me).filter((m) => m !== c.self).forEach((m) => buff(c.g, m, 1, 1));
    draw(c.g, c.me, 2);
    enemyMinions(c.g, c.me).forEach((m) => freeze(c.g, m));
  },
});


export const HERO_BY_CLASS: Record<string, string> = {
  burnwright: 'vessa', oathbound: 'taren', sympathist: 'siv', voidcaller: 'nhal', wildkin: 'branna',
  gravewarden: 'aldric', artificer: 'juno', lightbearer: 'solenne', beastbinder: 'rook',
};
