// cards.js — the Tidebound deck: four suits in a cycle, five card kinds.
// Suit cycle: Tide beats Ember, Ember beats Gale, Gale beats Stone, Stone beats Tide.

export const SUITS = {
  tide:  { id: 'tide',  name: 'TIDE',  glyph: '🌊', color: '#1e90d6', light: '#6fc6f2', beats: 'ember' },
  ember: { id: 'ember', name: 'EMBER', glyph: '🔥', color: '#e2483d', light: '#ff9a6b', beats: 'gale' },
  gale:  { id: 'gale',  name: 'GALE',  glyph: '🍃', color: '#2fae6e', light: '#7fe0a8', beats: 'stone' },
  stone: { id: 'stone', name: 'STONE', glyph: '⛰️', color: '#8a6fd6', light: '#c0aef2', beats: 'tide' },
};
export const SUIT_ORDER = ['tide', 'ember', 'gale', 'stone'];

/** +2 when `a` has suit advantage over `b`, else 0. */
export function suitBonus(a, b) {
  return SUITS[a].beats === b ? 2 : 0;
}

// Card kinds: strike deals its power, guard shields, hex steals bounty,
// surge draws and refills grit, mend heals. Power is the big number.
const KINDS = [
  { kind: 'strike', label: 'STRIKE', text: 'Deal the difference.' },
  { kind: 'guard',  label: 'GUARD',  text: 'Blocks 4 damage.' },
  { kind: 'hex',    label: 'HEX',    text: 'Steal 1 Bounty ★.' },
  { kind: 'surge',  label: 'SURGE',  text: 'Draw 1 · +1 Grit ◆.' },
  { kind: 'mend',   label: 'MEND',   text: 'Heal 3 Life ♥.' },
];

const NAMES = {
  tide:  ['Breaking Wave', 'Harbour Wall', 'Siren’s Trick', 'Foam Runner', 'Calm Current'],
  ember: ['Cannon Spark', 'Powder Keg', 'Ash Hex', 'Stoke the Boiler', 'Warm Hearth'],
  gale:  ['Tailwind Slash', 'Sailcloth Shield', 'Crosswind Curse', 'Gust of Luck', 'Sea Breeze'],
  stone: ['Reef Ram', 'Anchor Guard', 'Barnacle Hex', 'Ballast Surge', 'Stone Soup'],
};

// Power/cost table per kind index: strikes hit hard, support cards are cheap.
const STATS = [
  { power: 7, cost: 3 }, { power: 5, cost: 2 }, { power: 4, cost: 2 },
  { power: 3, cost: 1 }, { power: 3, cost: 2 },
];
const BIG_STRIKES = [
  { suit: 'tide', name: 'Kraken’s Grasp', power: 10, cost: 5 },
  { suit: 'ember', name: 'Broadside!', power: 10, cost: 5 },
  { suit: 'gale', name: 'Tempest Wing', power: 9, cost: 4 },
  { suit: 'stone', name: 'Living Reef', power: 9, cost: 4 },
];

let nextId = 1;
function makeCard(suit, kindIndex, name, power, cost) {
  const k = KINDS[kindIndex];
  return { id: nextId++, suit, kind: k.kind, label: k.label, text: k.text, name, power, cost };
}

/** A fresh shuffled 24-card deck (20 suit cards + 4 big strikes). */
export function buildDeck(rng = Math.random) {
  const deck = [];
  for (const suit of SUIT_ORDER) {
    KINDS.forEach((_, i) => deck.push(makeCard(suit, i, NAMES[suit][i], STATS[i].power, STATS[i].cost)));
  }
  for (const b of BIG_STRIKES) deck.push(makeCard(b.suit, 0, b.name, b.power, b.cost));
  return shuffle(deck, rng);
}

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The three rivals on the ladder, weakest first. */
export const RIVALS = [
  { name: 'Pip the Deckhand', title: 'Eager, lucky, easily read', life: 14, skill: 0.3, hat: 'bandana', body: '#3d6e8f' },
  { name: 'Captain Brine', title: 'Counts your suits, guards when hurt', life: 20, skill: 0.65, hat: 'captain', body: '#274b63' },
  { name: 'Admiral Aurora', title: 'Counters your favourite suit', life: 24, skill: 0.9, hat: 'admiral', body: '#1d2f52' },
];
