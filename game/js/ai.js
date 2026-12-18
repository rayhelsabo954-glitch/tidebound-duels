// ai.js — rival brain: a readable intent, then a weighted pick to match it.
// The intent is shown to the player before they choose, so every round is
// a counter-play decision instead of a coin flip.

import { suitBonus, SUITS } from './cards.js';

export const INTENTS = {
  aggressive: { icon: '⚔️', text: 'AGGRESSIVE' },
  guarding:   { icon: '🛡️', text: 'GUARDING' },
  tricky:     { icon: '✦',  text: 'TRICKY' },
  desperate:  { icon: '♥',  text: 'DESPERATE' },
};

/** Decide this round's intent from the duel state. */
export function chooseIntent(state, rng = Math.random) {
  const { enemy, player, rival } = state;
  if (enemy.life <= rival.life * 0.3 && rng() < 0.75) return 'desperate';
  if (player.bounty >= 3 && rng() < 0.6) return 'aggressive'; // race the bounty
  if (enemy.bounty >= 3 && rng() < 0.55) return 'guarding';   // protect the lead
  const roll = rng();
  if (roll < 0.45) return 'aggressive';
  if (roll < 0.72) return 'guarding';
  return 'tricky';
}

/**
 * Pick the rival's card. `skill` (0..1) is how often it plays its best
 * scored card instead of a random affordable one; smarter rivals also
 * counter the suit the player has favoured so far.
 */
export function chooseCard(state, intent, rng = Math.random) {
  const { enemy, player, rival, playerSuitHistory } = state;
  const affordable = enemy.hand.filter((c) => c.cost <= enemy.grit);
  const pool = affordable.length ? affordable : enemy.hand;
  if (!pool.length) return null;

  const favourite = mostPlayedSuit(playerSuitHistory);
  const scored = pool.map((card) => ({ card, score: scoreCard(card, intent, state, favourite) }));
  scored.sort((a, b) => b.score - a.score);

  const best = scored[0].card;
  const second = scored[1]?.card ?? best;
  const roll = rng();
  if (roll < rival.skill) return best;
  if (roll < rival.skill + 0.22) return second;
  return pool[Math.floor(rng() * pool.length)];
}

function scoreCard(card, intent, state, favourite) {
  let score = card.power * 1.6 - card.cost * 0.55;
  // Counter the player's favourite suit: play the suit that beats it.
  if (favourite && suitBonus(card.suit, favourite) > 0) score += 3.2 * state.rival.skill;
  if (favourite && suitBonus(favourite, card.suit) > 0) score -= 2.0 * state.rival.skill;
  // Chain: repeating its own last suit earns the same bonus the player gets.
  if (state.enemy.lastSuit === card.suit) score += 1.6;
  switch (intent) {
    case 'aggressive':
      if (card.kind === 'strike') score += 4;
      if (card.kind === 'hex' && state.player.bounty > 0) score += 2.5;
      break;
    case 'guarding':
      if (card.kind === 'guard') score += 5;
      if (card.kind === 'mend') score += 2;
      break;
    case 'tricky':
      if (card.kind === 'hex') score += 4.5;
      if (card.kind === 'surge') score += 3;
      break;
    case 'desperate':
      if (card.kind === 'mend') score += 6;
      if (card.kind === 'guard') score += 3.5;
      break;
  }
  if (state.enemy.life <= 6 && card.kind === 'mend') score += 4;
  return score;
}

export function mostPlayedSuit(history) {
  if (!history.length) return null;
  const counts = {};
  for (const s of history) counts[s] = (counts[s] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

export function intentHint(intent) {
  return {
    aggressive: 'They mean to hit hard — a Guard or a suit counter blunts it.',
    guarding: 'They will shield — a Hex still steals Bounty through a guard.',
    tricky: 'Expect a Hex or Surge — raw power out-muscles tricks.',
    desperate: 'Hurt and healing — finish them with your biggest Strike.',
  }[intent] || '';
}

export { SUITS };
