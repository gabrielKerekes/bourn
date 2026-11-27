// The four later classes: Gravewarden, Artificer, Lightbearer, Beastbinder.
import {
  CARDS, HEROES, MAX_BOARD, alive, buff, damage, destroy, draw, drawWhere, eidOf, enemyChars, enemyMinions, exhume,
  flip, freeze, gainArmor, giveKeyword, hasOtherBeast, heal, heroEid, isBeast, myMinions, overclock, overheat, pick,
  resolveEid, spellDmg, summon,
} from './core';
import type { CardDef, Ctx, HeroDef, Minion } from './types';

type Def = Omit<CardDef, 'type' | 'rarity'> & { rarity?: CardDef['rarity'] };
const minion = (d: Def & { attack: number; health: number }) => { CARDS[d.id] = { rarity: 'common', ...d, type: 'minion' }; };
const spell = (d: Def) => { CARDS[d.id] = { rarity: 'common', ...d, type: 'spell' }; };
const hero = (h: HeroDef) => { HEROES[h.id] = h; };
const tgt = (c: Ctx): Minion | undefined => {
  if (!c.target) return undefined;
  const r = resolveEid(c.g, c.target);
  return r?.kind === 'minion' ? r.m : undefined;
};
const randomEnemy = (c: Ctx) => pick(enemyChars(c.g, c.me));
const selfSrc = (c: Ctx) => (c.self ? eidOf(c.self) : undefined);
const sun = (c: Ctx) => c.me.stance === 'sun';
const healAllFriendly = (c: Ctx, n: number) => { heal(c.g, heroEid(c.me), n); myMinions(c.me).forEach((m) => heal(c.g, eidOf(m), n)); };

// ======================================================================== GRAVEWARDEN

minion({ id: 'bone-thrall', name: 'Bone Thrall', cls: 'gravewarden', cost: 1, attack: 1, health: 1, tribe: 'Undead', collectible: false, text: '', icon: 'gi:skeleton' });

hero({
  id: 'aldric', cls: 'gravewarden', name: 'Sir Aldric Mourne', title: 'The Knight Who Would Not Stay Buried', icon: 'gi:cracked-helm',
  lore: 'He was buried with honours on the field where his king fell. Three nights later he dug himself out, and he has not slept since.',
  power: {
    name: 'Raise the Fallen', cost: 2, icon: 'gi:raise-skeleton',
    text: () => 'Exhume the newest minion in your Barrow with 1 Health.',
    onUse: (c) => { exhume(c.g, c.me, { hp: 1 }); },
  },
});
const barrowReady = (c: Ctx) => c.me.barrow.length > 0 && c.me.board.length < MAX_BOARD;

minion({
  id: 'grave-digger', name: 'Grave-Digger', cls: 'gravewarden', cost: 1, attack: 1, health: 1, tribe: 'Human',
  text: 'Arrival: Gain +1/+1 for each minion in your Barrow.', flavor: 'He digs them shallow. They prefer it.', icon: 'gi:hasty-grave',
  onPlay: (c) => { const n = c.me.barrow.length; if (c.self && n) buff(c.g, c.self, n, n); },
});
minion({ id: 'bone-hound', name: 'Bone Hound', cls: 'gravewarden', cost: 2, attack: 3, health: 2, tribe: 'Beast', keywords: ['lunge'], text: 'Lunge', icon: 'gi:bone-gnawer' });
minion({
  id: 'restless-squire', name: 'Restless Squire', cls: 'gravewarden', cost: 2, attack: 2, health: 2, tribe: 'Undead',
  text: 'Last Word: Summon a 1/1 Bone Thrall.', icon: 'gi:raise-zombie', onDeath: (c) => { summon(c.g, c.me.idx, 'bone-thrall', c.slot); },
});
spell({
  id: 'grave-chill', name: 'Grave Chill', cls: 'gravewarden', cost: 2, target: 'minion', ai: 'damage',
  text: 'Deal 3 damage to a minion and Freeze it.', icon: 'gi:snowing',
  onPlay: (c) => { const t = tgt(c); if (!t) return; damage(c.g, eidOf(t), spellDmg(c.me, 3)); freeze(c.g, t); },
});
spell({
  id: 'raise-dead', name: 'Raise the Dead', cls: 'gravewarden', cost: 2, playable: barrowReady,
  text: 'Exhume the newest minion in your Barrow.', flavor: 'Not a resurrection. A conscription.', icon: 'gi:raise-skeleton',
  onPlay: (c) => { exhume(c.g, c.me); },
});
spell({
  id: 'bury-the-living', name: 'Bury the Living', cls: 'gravewarden', cost: 1, target: 'friendlyMinion', ai: 'consume',
  text: 'Destroy a friendly minion. Gain 3 Armor.', icon: 'gi:graveyard',
  onPlay: (c) => { const t = tgt(c); if (t) destroy(c.g, t); gainArmor(c.g, c.me, 3); },
});
minion({
  id: 'mourning-banshee', name: 'Mourning Banshee', cls: 'gravewarden', cost: 3, attack: 3, health: 3, tribe: 'Spirit',
  text: 'Last Word: Deal 1 damage to all enemies.', flavor: 'She keens for every death. Including yours, in advance.', icon: 'gi:ghost',
  onDeath: (c) => enemyChars(c.g, c.me).forEach((e) => damage(c.g, e, 1)),
});
spell({
  id: 'soul-lantern', name: 'Soul Lantern', cls: 'gravewarden', cost: 3, playable: (c) => c.me.barrow.length > 0,
  text: 'Draw a card for each minion in your Barrow.', icon: 'gi:unlit-candelabra',
  onPlay: (c) => draw(c.g, c.me, c.me.barrow.length),
});
minion({
  id: 'barrow-knight', name: 'Barrow-Knight', cls: 'gravewarden', cost: 4, attack: 3, health: 4, tribe: 'Undead', keywords: ['guard'],
  text: 'Guard. Arrival: If your Barrow is full, gain +2/+2.', icon: 'gi:spiked-shield',
  onPlay: (c) => { if (c.self && c.me.barrow.length >= 3) buff(c.g, c.self, 2, 2); },
});
spell({
  id: 'deaths-toll', name: "Death's Toll", cls: 'gravewarden', cost: 4, rarity: 'rare',
  text: 'Deal 2 damage to all minions.', flavor: 'The bell does not ask for whom.', icon: 'gi:death-skull',
  onPlay: (c) => { const n = spellDmg(c.me, 2); [...c.g.players[0].board, ...c.g.players[1].board].filter(alive).forEach((m) => damage(c.g, eidOf(m), n)); },
});
minion({
  id: 'hesk-bonewright', name: 'Hesk the Bonewright', cls: 'gravewarden', cost: 5, attack: 3, health: 5, tribe: 'Undead', rarity: 'epic',
  text: 'Whenever another friendly minion dies, gain +1/+1.', flavor: 'He builds with what the battle leaves.', icon: 'gi:bone-knife',
  onAllyDeath: (c) => { if (c.self) buff(c.g, c.self, 1, 1); },
});
minion({
  id: 'queen-ylva', name: 'Queen Ylva Pale', cls: 'gravewarden', cost: 7, attack: 5, health: 6, tribe: 'Undead', rarity: 'legendary',
  text: 'Arrival: Exhume every minion in your Barrow.', flavor: 'Her court never left. It only lay down for a while.', icon: 'gi:crowned-skull',
  onPlay: (c) => { while (c.me.barrow.length && c.me.board.length < MAX_BOARD) exhume(c.g, c.me); },
});

// ======================================================================== ARTIFICER

hero({
  id: 'juno', cls: 'artificer', name: 'Juno Brasswick', title: 'Prodigy of the Brass Spire', icon: 'gi:steampunk-goggles',
  lore: 'The Spire took her parents in a boiler explosion and gave her their workshop as compensation. She has been improving on the explosion ever since.',
  power: {
    name: 'Tune Up', cost: 2, target: 'friendlyMinion', ai: 'buff', icon: 'gi:gear-hammer',
    text: () => 'Overclock a friendly minion.',
    onUse: (c) => { const t = tgt(c); if (t) overclock(c.g, t); },
  },
});
minion({
  id: 'cogling', name: 'Cogling', cls: 'artificer', cost: 1, attack: 1, health: 2, tribe: 'Construct', target: 'friendlyMinion', ai: 'buff',
  text: 'Arrival: Overclock another friendly minion.', icon: 'gi:cog', onPlay: (c) => { const t = tgt(c); if (t) overclock(c.g, t); },
});
spell({
  id: 'salvage', name: 'Salvage', cls: 'artificer', cost: 1, target: 'friendlyMinion', ai: 'buff',
  text: 'Give a friendly minion +0/+2 and reset its Heat. Draw a card.', icon: 'gi:big-gear',
  onPlay: (c) => { const t = tgt(c); if (t) { buff(c.g, t, 0, 2); t.heat = 0; } draw(c.g, c.me); },
});
minion({
  id: 'spark-turret', name: 'Spark Turret', cls: 'artificer', cost: 2, attack: 1, health: 3, tribe: 'Construct',
  text: 'At the end of your turn, deal 1 damage to a random enemy.', icon: 'gi:tesla-turret',
  onTurnEnd: (c) => { const e = randomEnemy(c); if (e) damage(c.g, e, 1, selfSrc(c)); },
});
minion({
  id: 'clockwork-hound', name: 'Clockwork Hound', cls: 'artificer', cost: 2, attack: 2, health: 2, tribe: 'Construct', keywords: ['lunge'],
  text: 'Lunge. Arrival: Overclock this.', icon: 'gi:spider-bot', onPlay: (c) => { if (c.self) overclock(c.g, c.self); },
});
spell({
  id: 'volatile-flask', name: 'Volatile Flask', cls: 'artificer', cost: 2, target: 'minion', ai: 'damage',
  text: 'Deal 3 damage to a minion. Overclock a random friendly minion.', flavor: 'Shake well. Then run.', icon: 'gi:fizzing-flask',
  onPlay: (c) => { if (c.target) damage(c.g, c.target, spellDmg(c.me, 3)); const f = pick(myMinions(c.me)); if (f) overclock(c.g, f); },
});
minion({ id: 'brass-sentinel', name: 'Brass Sentinel', cls: 'artificer', cost: 3, attack: 2, health: 5, tribe: 'Construct', keywords: ['guard'], text: 'Guard', icon: 'gi:robot-helmet' });
minion({
  id: 'undercity-chemist', name: 'Undercity Chemist', cls: 'artificer', cost: 3, attack: 3, health: 3, tribe: 'Human', target: 'friendlyMinion', ai: 'buff',
  text: 'Arrival: Overclock a friendly minion twice.', flavor: 'The fumes below the Spire are free. That is the only thing that is.', icon: 'gi:bubbling-flask',
  onPlay: (c) => { const t = tgt(c); if (t) overclock(c.g, t, 2); },
});
spell({
  id: 'steam-vent', name: 'Open the Vents', cls: 'artificer', cost: 3, rarity: 'rare',
  text: 'Overclock all friendly minions.', icon: 'gi:steam-blast',
  onPlay: (c) => myMinions(c.me).forEach((m) => overclock(c.g, m)),
});
minion({
  id: 'ratchet-bomber', name: 'Ratchet Bomber', cls: 'artificer', cost: 4, attack: 3, health: 2, tribe: 'Construct', keywords: ['swift'],
  text: 'Swift. Last Word: Deal 2 damage to a random enemy.', icon: 'gi:rolling-bomb',
  onDeath: (c) => { const e = randomEnemy(c); if (e) damage(c.g, e, 2); },
});
minion({
  id: 'chem-baron', name: 'The Chem-Baron', cls: 'artificer', cost: 5, attack: 4, health: 5, tribe: 'Human', rarity: 'epic', target: 'friendlyMinion', ai: 'consume',
  text: 'Arrival: Make a friendly minion Overheat.', flavor: 'He rules the undercity with a gas mask and a very short fuse.', icon: 'gi:gas-mask',
  onPlay: (c) => { const t = tgt(c); if (t) overheat(c.g, t); },
});
minion({
  id: 'copperjack', name: 'Copperjack, the Thinking Engine', cls: 'artificer', cost: 6, attack: 5, health: 6, tribe: 'Construct', rarity: 'legendary',
  text: 'At the end of your turn, Overclock all other friendly minions.', flavor: 'It asked Juno what it was for. She has not answered yet.', icon: 'gi:vintage-robot',
  onTurnEnd: (c) => myMinions(c.me).filter((m) => m !== c.self).forEach((m) => overclock(c.g, m)),
});
minion({ id: 'iron-colossus', name: 'Iron Colossus', cls: 'artificer', cost: 7, attack: 7, health: 7, tribe: 'Construct', keywords: ['guard'], text: 'Guard', icon: 'gi:metal-golem-head' });

// ======================================================================== LIGHTBEARER

hero({
  id: 'solenne', cls: 'lightbearer', name: 'Solenne Dawnward', title: 'Crusader of the Last Dawn', icon: 'gi:sun-priest',
  lore: 'The mountain priests argue whether the sun or the moon will outlast the dark. Solenne serves both, and trusts neither.',
  power: {
    name: 'Turn of the Sky', cost: 2, icon: 'gi:eclipse',
    text: (_g, p) => (p?.stance === 'moon'
      ? 'Flip to Sun: restore 3 Health to your hero.'
      : p ? 'Flip to Moon: deal 2 damage to a random enemy minion.' : 'Flip the Eclipse. Sun rising heals your hero; Moon rising strikes an enemy.'),
    onUse: (c) => {
      flip(c.g, c.me);
      if (sun(c)) heal(c.g, heroEid(c.me), 3);
      else { const e = pick(enemyMinions(c.g, c.me)); if (e) damage(c.g, eidOf(e), 2); }
    },
  },
});
minion({
  id: 'dawn-acolyte', name: 'Twilight Acolyte', cls: 'lightbearer', cost: 1, attack: 1, health: 2, tribe: 'Human',
  text: 'Arrival — Sun: Gain Ward. Moon: Gain +1 Attack and Lunge.', icon: 'gi:sunbeams',
  onPlay: (c) => { if (!c.self) return; if (sun(c)) giveKeyword(c.g, c.self, 'ward'); else { buff(c.g, c.self, 1, 0); giveKeyword(c.g, c.self, 'lunge'); } },
});
spell({
  id: 'moonblade', name: 'Moonblade', cls: 'lightbearer', cost: 1, target: 'any', ai: 'damage',
  text: 'Deal 2 damage. Moon: Deal 3 instead. Flip.', icon: 'gi:moon-claws',
  onPlay: (c) => { if (c.target) damage(c.g, c.target, spellDmg(c.me, sun(c) ? 2 : 3)); flip(c.g, c.me); },
});
spell({
  id: 'radiant-ward', name: 'Radiant Aegis', cls: 'lightbearer', cost: 1, target: 'friendlyMinion', ai: 'buff',
  text: 'Give a friendly minion Ward. Sun: Also +0/+2. Flip.', icon: 'gi:angel-wings',
  onPlay: (c) => { const t = tgt(c); if (t) { giveKeyword(c.g, t, 'ward'); if (sun(c)) buff(c.g, t, 0, 2); } flip(c.g, c.me); },
});
minion({
  id: 'pilgrim-two-skies', name: 'Pilgrim of Two Skies', cls: 'lightbearer', cost: 2, attack: 2, health: 2, tribe: 'Human',
  text: 'Arrival: Flip. Draw a card.', flavor: 'She walks east at dawn and west at dusk, and has never arrived.', icon: 'gi:falling-star',
  onPlay: (c) => { flip(c.g, c.me); draw(c.g, c.me); },
});
minion({
  id: 'eclipse-wisp', name: 'Eclipse Wisp', cls: 'lightbearer', cost: 2, attack: 2, health: 1, tribe: 'Spirit',
  text: 'Whenever you Flip, gain +1/+1.', icon: 'gi:eclipse-flare', onFlip: (c) => { if (c.self) buff(c.g, c.self, 1, 1); },
});
minion({
  id: 'sister-of-veil', name: 'Sister of the Veil', cls: 'lightbearer', cost: 2, attack: 2, health: 3, tribe: 'Human',
  text: 'Arrival — Sun: Gain Ward. Moon: Gain Drain.', icon: 'gi:nun-face',
  onPlay: (c) => { if (c.self) giveKeyword(c.g, c.self, sun(c) ? 'ward' : 'drain'); },
});
minion({
  id: 'star-warden', name: 'Star-Warden', cls: 'lightbearer', cost: 3, attack: 3, health: 4, tribe: 'Spirit', keywords: ['guard'],
  text: 'Guard. Arrival — Sun: Gain +0/+2.', icon: 'gi:allied-star', onPlay: (c) => { if (c.self && sun(c)) buff(c.g, c.self, 0, 2); },
});
minion({
  id: 'veil-assassin', name: 'Veil Assassin', cls: 'lightbearer', cost: 3, attack: 3, health: 2, tribe: 'Human', target: 'enemyMinion', ai: 'destroy',
  targetFilter: (g, c, eid) => { const r = resolveEid(g, eid); return c.me.stance === 'moon' && r?.kind === 'minion' && r.m.hp < r.m.maxHp; },
  text: 'Arrival — Moon: Destroy a damaged enemy minion.', flavor: 'The moon sees every wound.', icon: 'gi:dripping-star',
  onPlay: (c) => { const t = tgt(c); if (t && !sun(c)) destroy(c.g, t); },
});
minion({
  id: 'celestial-lion', name: 'Celestial Lion', cls: 'lightbearer', cost: 4, attack: 4, health: 5, tribe: 'Beast',
  text: 'Arrival: Flip. Then — Sun: Gain Guard. Moon: Gain Swift.', icon: 'gi:lion',
  onPlay: (c) => { flip(c.g, c.me); if (c.self) giveKeyword(c.g, c.self, sun(c) ? 'guard' : 'swift'); },
});
spell({
  id: 'dawnfire', name: 'Dawnfire', cls: 'lightbearer', cost: 3, rarity: 'rare',
  text: 'Sun: Restore 4 Health to all friendly characters. Moon: Deal 2 damage to all enemy minions. Flip.', icon: 'gi:sun-radiations',
  onPlay: (c) => {
    if (sun(c)) healAllFriendly(c, 4);
    else { const n = spellDmg(c.me, 2); enemyMinions(c.g, c.me).forEach((m) => damage(c.g, eidOf(m), n)); }
    flip(c.g, c.me);
  },
});
spell({
  id: 'judgement-of-dusk', name: 'Judgement of Dusk', cls: 'lightbearer', cost: 5, rarity: 'epic', target: 'minion', ai: 'destroy',
  text: 'Destroy a minion. Sun: Restore 5 Health to your hero.', icon: 'gi:eclipse-saw',
  onPlay: (c) => { const t = tgt(c); if (t) destroy(c.g, t); if (sun(c)) heal(c.g, heroEid(c.me), 5); },
});
minion({
  id: 'twin-crowned', name: 'The Twin-Crowned', cls: 'lightbearer', cost: 7, attack: 5, health: 7, tribe: 'Spirit', rarity: 'legendary',
  text: 'At the end of your turn, Flip. Then — Sun: Restore 3 Health to all friendly characters. Moon: Deal 3 damage to a random enemy.',
  flavor: 'One face weeps light. The other does not weep.', icon: 'gi:nested-eclipses',
  onTurnEnd: (c) => { flip(c.g, c.me); if (sun(c)) healAllFriendly(c, 3); else { const e = randomEnemy(c); if (e) damage(c.g, e, 3, selfSrc(c)); } },
});

// ======================================================================== BEASTBINDER

minion({ id: 'pack-hound', name: 'Tracking Hound', cls: 'beastbinder', cost: 1, attack: 1, health: 1, tribe: 'Beast', keywords: ['lunge'], collectible: false, text: 'Lunge', icon: 'gi:hound' });
minion({ id: 'grimmet-hound', name: "Grimmet's Hound", cls: 'beastbinder', cost: 2, attack: 2, health: 2, tribe: 'Beast', keywords: ['lunge'], collectible: false, text: 'Lunge', icon: 'gi:sitting-dog' });

hero({
  id: 'rook', cls: 'beastbinder', name: 'Rook Tanglebrush', title: 'The One-Eyed Tracker', icon: 'gi:hunter-eyes',
  lore: 'He lost the eye to a dune-wyrm and the wyrm lost everything else. The beasts of the Tangle have followed him since.',
  power: {
    name: 'Call the Pack', cost: 2, icon: 'gi:paw-print',
    text: () => 'Give a random friendly Beast +1/+1. If you have none, summon a 1/1 Hound with Lunge.',
    onUse: (c) => { const b = pick(myMinions(c.me).filter(isBeast)); if (b) buff(c.g, b, 1, 1); else summon(c.g, c.me.idx, 'pack-hound'); },
  },
});
minion({
  id: 'sabre-cub', name: 'Sabre Cub', cls: 'beastbinder', cost: 1, attack: 1, health: 1, tribe: 'Beast', keywords: ['lunge'],
  text: 'Lunge. Arrival — Pack: Gain +1/+1.', icon: 'gi:saber-toothed-cat-head',
  onPlay: (c) => { if (c.self && hasOtherBeast(c.me, c.self)) buff(c.g, c.self, 1, 1); },
});
spell({
  id: 'blood-scent', name: 'Blood Scent', cls: 'beastbinder', cost: 1, target: 'friendlyMinion', ai: 'buff',
  targetFilter: (g, _c, eid) => { const r = resolveEid(g, eid); return r?.kind === 'minion' && isBeast(r.m); },
  text: 'Give a friendly Beast +2/+2.', icon: 'gi:paw-heart',
  onPlay: (c) => { const t = tgt(c); if (t) buff(c.g, t, 2, 2); },
});
spell({
  id: 'trackers-mark', name: "Tracker's Mark", cls: 'beastbinder', cost: 1,
  text: 'Draw a Beast from your deck.', flavor: 'Read the ground. It never lies.', icon: 'gi:deer-track',
  onPlay: (c) => { drawWhere(c.g, c.me, (d) => d.tribe === 'Beast'); },
});
minion({
  id: 'packrunner', name: 'Packrunner', cls: 'beastbinder', cost: 2, attack: 2, health: 2, tribe: 'Beast',
  text: 'Arrival — Pack: Draw a card.', icon: 'gi:sniffing-dog', onPlay: (c) => { if (hasOtherBeast(c.me, c.self)) draw(c.g, c.me); },
});
spell({
  id: 'snare-pit', name: 'Snare Pit', cls: 'beastbinder', cost: 2, trap: 'enemyAttack',
  text: 'Trap: When an enemy minion attacks, deal 2 damage to it and Freeze it.', icon: 'gi:wolf-trap',
  onPlay: (c) => { const t = tgt(c); if (t) { damage(c.g, eidOf(t), 2); freeze(c.g, t); } },
});
spell({
  id: 'venom-spike', name: 'Venom Spike', cls: 'beastbinder', cost: 2, trap: 'enemyMinionPlayed',
  text: 'Trap: After your opponent plays a minion, deal 4 damage to it.', icon: 'gi:venus-flytrap',
  onPlay: (c) => { if (c.target) damage(c.g, c.target, 4); },
});
spell({
  id: 'wolf-call-snare', name: 'Wolf-Call Snare', cls: 'beastbinder', cost: 3, trap: 'enemySpell', rarity: 'rare',
  text: "Trap: After your opponent casts a spell, summon two 2/2 Grimmet's Hounds with Lunge.", icon: 'gi:box-trap',
  onPlay: (c) => { summon(c.g, c.me.idx, 'grimmet-hound'); summon(c.g, c.me.idx, 'grimmet-hound'); },
});
minion({
  id: 'tangle-spider', name: 'Tangle Spider', cls: 'beastbinder', cost: 3, attack: 2, health: 4, tribe: 'Beast', keywords: ['guard'],
  text: 'Guard. Arrival — Pack: Gain +1/+1.', icon: 'gi:spider-web',
  onPlay: (c) => { if (c.self && hasOtherBeast(c.me, c.self)) buff(c.g, c.self, 1, 1); },
});
spell({
  id: 'arrow-volley', name: 'Arrow Volley', cls: 'beastbinder', cost: 3,
  text: 'Deal 1 damage to all enemies. Pack: Deal 2 instead.', icon: 'gi:arrow-cluster',
  onPlay: (c) => { const n = spellDmg(c.me, hasOtherBeast(c.me) ? 2 : 1); enemyChars(c.g, c.me).forEach((e) => damage(c.g, e, n)); },
});
minion({
  id: 'asha-venn', name: 'Asha Venn, Dune-Tamer', cls: 'beastbinder', cost: 4, attack: 3, health: 3, tribe: 'Human', rarity: 'epic',
  text: 'Arrival: Give your other Beasts +1/+1.', flavor: 'The desert gave her nothing. She took the wyrms anyway.', icon: 'gi:bowman',
  onPlay: (c) => myMinions(c.me).filter((m) => m !== c.self && isBeast(m)).forEach((m) => buff(c.g, m, 1, 1)),
});
minion({ id: 'griffon', name: 'Carrion Griffon', cls: 'beastbinder', cost: 4, attack: 4, health: 3, tribe: 'Beast', keywords: ['swift'], text: 'Swift', icon: 'gi:griffin-symbol' });
minion({
  id: 'dune-wyrm', name: 'Dune-Wyrm', cls: 'beastbinder', cost: 5, attack: 5, health: 5, tribe: 'Beast', rarity: 'rare', target: 'enemy', ai: 'damage',
  text: 'Arrival: Deal 2 damage. Pack: Deal 4 instead.', icon: 'gi:spiked-tail',
  onPlay: (c) => { if (c.target) damage(c.g, c.target, hasOtherBeast(c.me, c.self) ? 4 : 2, selfSrc(c)); },
});
minion({
  id: 'old-grimmet', name: 'Old Grimmet', cls: 'beastbinder', cost: 6, attack: 4, health: 4, tribe: 'Human', rarity: 'legendary',
  text: "Arrival: Summon three 2/2 Grimmet's Hounds with Lunge.", flavor: 'Nobody remembers his first name. Nobody remembers him without the dogs.', icon: 'gi:basset-hound-head',
  onPlay: (c) => { for (let i = 0; i < 3; i++) summon(c.g, c.me.idx, 'grimmet-hound'); },
});

