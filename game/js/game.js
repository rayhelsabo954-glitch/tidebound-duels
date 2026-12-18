// game.js — Tidebound Duels: simultaneous-reveal card duels vs three rivals.
// Each round both sides commit a card face-down, flip together, and the
// higher effective power (power + suit advantage + tide chain) wins the
// clash: the loser takes the difference as damage and the winner gains
// Bounty. First to empty the rival's Life or fill 5 Bounty wins the duel.

import { SUITS, SUIT_ORDER, buildDeck, suitBonus, RIVALS } from './cards.js';
import { chooseIntent, chooseCard, intentHint, INTENTS } from './ai.js';
import { penguinSvg, HERO } from './penguin.js';
import { sfx, toggleMute } from './audio.js';

const $ = (id) => document.getElementById(id);
const HAND_SIZE = 5;
const BOUNTY_GOAL = 5;
const PLAYER_LIFE = 20;

const state = {
  screen: 'title',
  duelIndex: 0,
  rival: RIVALS[0],
  round: 1,
  busy: false,
  intent: 'aggressive',
  playerSuitHistory: [],
  stats: { rounds: 0, clashesWon: 0, bestChain: 0, damageDealt: 0 },
  player: freshSide(PLAYER_LIFE),
  enemy: freshSide(RIVALS[0].life),
};

function freshSide(life) {
  return { life, maxLife: life, bounty: 0, grit: 5, hand: [], deck: [], discard: [], lastSuit: null, chain: 0 };
}

// ---------------- screens ----------------
function showScreen(name) {
  state.screen = name;
  for (const s of ['title', 'duel', 'end']) {
    $(`screen-${s}`).classList.toggle('active', s === name);
  }
}

function buildTitle() {
  $('title-penguin').innerHTML = penguinSvg(HERO);
  const legend = $('suit-legend');
  legend.innerHTML = '';
  SUIT_ORDER.forEach((id, i) => {
    const s = SUITS[id];
    const chip = document.createElement('div');
    chip.className = 'legend-chip';
    chip.style.borderColor = s.color;
    chip.innerHTML = `<span class="glyph">${s.glyph}</span> ${s.name} <small>beats ${SUITS[s.beats].name}</small>`;
    legend.appendChild(chip);
    if (i < SUIT_ORDER.length - 1) {
      const arrow = document.createElement('div');
      arrow.className = 'legend-arrow';
      arrow.textContent = '›';
      legend.appendChild(arrow);
    }
  });
  $('ladder').innerHTML = RIVALS.map((r, i) => `
    <div class="ladder-rung">${penguinSvg({ hat: r.hat, body: r.body, mood: i === 2 ? 'stern' : 'happy' })}
      <div><b>${i + 1}. ${r.name}</b><span>${r.life} ♥ · ${r.title}</span></div>
    </div>`).join('');
}

// ---------------- duel flow ----------------
function startCampaign() {
  state.duelIndex = 0;
  state.stats = { rounds: 0, clashesWon: 0, bestChain: 0, damageDealt: 0 };
  startDuel();
}

function startDuel() {
  state.rival = RIVALS[state.duelIndex];
  state.round = 1;
  state.busy = false;
  state.playerSuitHistory = [];
  state.player = freshSide(PLAYER_LIFE);
  state.enemy = freshSide(state.rival.life);
  state.player.deck = buildDeck();
  state.enemy.deck = buildDeck();
  drawTo(state.player, HAND_SIZE);
  drawTo(state.enemy, HAND_SIZE);
  $('enemy-avatar').innerHTML = penguinSvg({ hat: state.rival.hat, body: state.rival.body, mood: state.duelIndex === 2 ? 'stern' : 'happy' });
  $('player-avatar').innerHTML = penguinSvg(HERO);
  $('enemy-name').textContent = state.rival.name;
  $('duel-label').textContent = `DUEL ${state.duelIndex + 1} / ${RIVALS.length}`;
  clearArena();
  showScreen('duel');
  nextRound(true);
}

function drawTo(side, n) {
  while (side.hand.length < n) {
    if (!side.deck.length) {
      side.deck = buildDeck();
      side.discard = [];
    }
    side.hand.push(side.deck.pop());
  }
}

function nextRound(first = false) {
  if (!first) {
    state.round += 1;
    state.player.grit = Math.min(6, state.player.grit + 2);
    state.enemy.grit = Math.min(6, state.enemy.grit + 2);
    drawTo(state.player, HAND_SIZE);
    drawTo(state.enemy, HAND_SIZE);
  }
  state.intent = chooseIntent(state);
  state.busy = false;
  clearArena();
  renderAll(true);
  const intent = INTENTS[state.intent];
  setMessage(`${state.rival.name} looks ${intent.text.toLowerCase()} ${intent.icon} — ${intentHint(state.intent)}`);
}

async function playCard(index) {
  if (state.busy || state.screen !== 'duel') return;
  const card = state.player.hand[index];
  if (!card) return;
  if (card.cost > state.player.grit) {
    setMessage(`Not enough Grit ◆ — ${card.name} costs ${card.cost}, you have ${state.player.grit}.`);
    $('grit-box').classList.remove('shake'); void $('grit-box').offsetWidth;
    $('grit-box').classList.add('shake');
    return;
  }
  state.busy = true;
  sfx.pick();
  const enemyCard = chooseCard(state, state.intent) || state.enemy.hand[0];

  // Commit: remove from hands, pay grit, show face-down in the arena.
  state.player.hand.splice(index, 1);
  state.player.grit -= card.cost;
  state.enemy.hand = state.enemy.hand.filter((c) => c !== enemyCard);
  state.enemy.grit = Math.max(0, state.enemy.grit - enemyCard.cost);
  state.playerSuitHistory.push(card.suit);
  renderAll(false);
  placeArenaCard('player', card, false);
  placeArenaCard('enemy', enemyCard, false);
  setMessage('Both cards committed…');
  await wait(620);

  // Reveal together.
  placeArenaCard('player', card, true);
  placeArenaCard('enemy', enemyCard, true);
  sfx.flip();
  await wait(780);

  const result = resolveClash(card, enemyCard);
  await showResult(card, enemyCard, result);
  state.stats.rounds += 1;

  if (checkDuelEnd()) return;
  await wait(650);
  nextRound();
}

function effectivePower(card, foeCard, side) {
  const chainBonus = side.lastSuit === card.suit ? Math.min(3, side.chain) : 0;
  return {
    total: card.power + suitBonus(card.suit, foeCard.suit) + chainBonus,
    suit: suitBonus(card.suit, foeCard.suit),
    chain: chainBonus,
  };
}

function resolveClash(playerCard, enemyCard) {
  const p = effectivePower(playerCard, enemyCard, state.player);
  const e = effectivePower(enemyCard, playerCard, state.enemy);
  updateChain(state.player, playerCard);
  updateChain(state.enemy, enemyCard);
  state.stats.bestChain = Math.max(state.stats.bestChain, state.player.chain);

  const result = { p, e, winner: 'tie', damage: 0, notes: [], playerCard, enemyCard };
  if (p.total > e.total) result.winner = 'player';
  else if (e.total > p.total) result.winner = 'enemy';
  result.damage = Math.abs(p.total - e.total);

  if (result.winner === 'player') {
    applyWin(state.player, state.enemy, playerCard, result, 'player');
    state.stats.clashesWon += 1;
    state.stats.damageDealt += result.damage;
  } else if (result.winner === 'enemy') {
    applyWin(state.enemy, state.player, enemyCard, result, 'enemy');
  } else {
    result.notes.push('Perfectly matched — no damage, no Bounty.');
  }
  // Support effects fire win or lose, so cheap cards always do something.
  applySupport(state.player, playerCard, result, 'You');
  applySupport(state.enemy, enemyCard, result, state.rival.name);
  return result;
}

function updateChain(side, card) {
  side.chain = side.lastSuit === card.suit ? side.chain + 1 : 1;
  side.lastSuit = card.suit;
}

function applyWin(winnerSide, loserSide, winnerCard, result, who) {
  let damage = result.damage;
  // A guard card on the losing side absorbs up to 4 damage.
  const loserPlayedGuard = (who === 'player' ? result.enemyCard : result.playerCard)?.kind === 'guard';
  if (loserPlayedGuard && damage > 0) {
    const blocked = Math.min(4, damage);
    damage -= blocked;
    result.notes.push(`🛡️ Guard blocks ${blocked} damage!`);
    result.blocked = blocked;
  }
  loserSide.life = Math.max(0, loserSide.life - damage);
  result.dealt = damage;
  winnerSide.bounty = Math.min(BOUNTY_GOAL, winnerSide.bounty + 1);
  if (winnerCard.kind === 'hex' && loserSide.bounty > 0) {
    loserSide.bounty -= 1;
    winnerSide.bounty = Math.min(BOUNTY_GOAL, winnerSide.bounty + 1);
    result.notes.push('✦ Hex steals 1 Bounty ★!');
    result.hexed = true;
  }
}

function applySupport(side, card, result, who) {
  if (card.kind === 'mend') {
    const healed = Math.min(3, side.maxLife - side.life);
    side.life += healed;
    if (healed > 0) result.notes.push(`♥ ${who} mend${who === 'You' ? '' : 's'} ${healed} Life.`);
  }
  if (card.kind === 'surge') {
    side.grit = Math.min(7, side.grit + 1);
    drawTo(side, Math.min(HAND_SIZE + 1, side.hand.length + 1));
    result.notes.push(`◆ ${who} surge${who === 'You' ? '' : 's'}: +1 Grit, draw a card.`);
  }
}

async function showResult(playerCard, enemyCard, result) {
  const pEl = $('slot-player').querySelector('.card');
  const eEl = $('slot-enemy').querySelector('.card');
  sfx.clash();
  if (result.winner === 'player') {
    pEl?.classList.add('winner', 'slam'); eEl?.classList.add('loser');
    showBanner('YOU WIN THE CLASH!', 'win');
    floater('enemy', result.dealt > 0 ? `-${result.dealt} ♥` : 'BLOCKED 🛡️');
    floater('player', '+1 ★', 'gold');
    sfx.star();
  } else if (result.winner === 'enemy') {
    eEl?.classList.add('winner', 'slam'); pEl?.classList.add('loser');
    showBanner(`${state.rival.name.split(' ')[0].toUpperCase()} WINS THE CLASH`, 'lose');
    floater('player', result.dealt > 0 ? `-${result.dealt} ♥` : 'BLOCKED 🛡️');
    floater('enemy', '+1 ★', 'gold');
    sfx.hurt();
    document.querySelector('.hud-side.player')?.classList.add('shake');
    setTimeout(() => document.querySelector('.hud-side.player')?.classList.remove('shake'), 500);
  } else {
    showBanner('A DRAW!', '');
    sfx.shield();
  }
  if (result.blocked) sfx.shield();
  if (result.notes.some((n) => n.includes('mend'))) sfx.heal();

  const breakdown = (label, card, eff) =>
    `${label} ${card.name} ${eff.total}` +
    (eff.suit ? ` (+${eff.suit} suit)` : '') + (eff.chain ? ` (+${eff.chain} chain)` : '');
  const lines = [`${breakdown('You', playerCard, result.p)} vs ${breakdown(state.rival.name, enemyCard, result.e)}.`];
  lines.push(...result.notes);
  setMessage(lines.join(' '));
  renderHud();
  await wait(1250);
}

function checkDuelEnd() {
  const p = state.player, e = state.enemy;
  const playerWon = e.life <= 0 || p.bounty >= BOUNTY_GOAL;
  const enemyWon = p.life <= 0 || e.bounty >= BOUNTY_GOAL;
  if (!playerWon && !enemyWon) return false;
  const won = playerWon && !enemyWon ? true : enemyWon && !playerWon ? false : p.life >= e.life;
  state.endReason = won
    ? (e.life <= 0 ? `${state.rival.name}’s Life hit zero.` : 'You filled all 5 Bounty ★ first.')
    : (p.life <= 0 ? 'Your Life hit zero.' : `${state.rival.name} filled all 5 Bounty ★ first.`);
  setTimeout(() => showEnd(won), 500);
  return true;
}

function showEnd(won) {
  const isFinal = state.duelIndex === RIVALS.length - 1;
  const champion = won && isFinal;
  $('screen-end').classList.toggle('lost', !won);
  $('end-penguin').innerHTML = penguinSvg(won ? HERO : { ...HERO, mood: 'dizzy' });
  $('end-eyebrow').textContent = champion ? '★ CHAMPION OF THE TIDES ★' : won ? 'DUEL WON' : 'DUEL LOST';
  $('end-title').textContent = champion ? 'Champion of the Tides!' : won ? 'Victory at Sea!' : 'Washed Overboard…';
  $('end-text').textContent = (state.endReason ? state.endReason + ' ' : '') + (champion
    ? 'You out-duelled Pip, Captain Brine and Admiral Aurora. The whole harbour cheers your name, Sailor Penguin!'
    : won
      ? `${state.rival.name} tips their hat to you. ${RIVALS[state.duelIndex + 1].name} is waiting on the next deck…`
      : `${state.rival.name} takes the duel this time. Shuffle up, read their intent, and counter their suit!`);
  $('end-stats').innerHTML = `
    <div><b>${state.stats.rounds}</b><span>ROUNDS</span></div>
    <div><b>${state.stats.clashesWon}</b><span>CLASHES WON</span></div>
    <div><b>×${Math.max(1, state.stats.bestChain)}</b><span>BEST CHAIN</span></div>
    <div><b>${state.player.life} ♥</b><span>LIFE LEFT</span></div>`;
  $('btn-next').textContent = champion ? '↻ Play Again' : won ? `Next Duel: ${RIVALS[state.duelIndex + 1].name} →` : '↻ Retry this Duel';
  $('btn-next').onclick = () => {
    sfx.pick();
    if (champion) startCampaign();
    else if (won) { state.duelIndex += 1; startDuel(); }
    else startDuel();
  };
  showScreen('end');
  if (won) { sfx.win(); launchConfetti(); } else sfx.lose();
}

// ---------------- rendering ----------------
function cardElement(card, { faceUp = true, index = null, dealt = false } = {}) {
  const el = document.createElement('div');
  if (!faceUp) {
    el.className = 'card back';
    el.innerHTML = '<div class="back-mark">⚓</div>';
    return el;
  }
  const suit = SUITS[card.suit];
  el.className = 'card' + (dealt ? ' dealt' : '');
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--suit-light', suit.light);
  el.dataset.power = card.power;
  el.dataset.cost = card.cost;
  el.dataset.kind = card.kind;
  el.innerHTML = `
    <div class="cost" title="Grit cost">${card.cost}</div>
    ${index !== null ? `<div class="key-hint">${index + 1}</div>` : ''}
    <div class="suit-band"><div class="glyph">${suit.glyph}</div><div class="suit-name">${suit.name}</div></div>
    <div class="power-row"><span class="power">${card.power}</span><span class="power-label">POWER</span></div>
    <div class="card-name">${card.name}</div>
    <div class="card-text">${card.text}</div>
    <div class="type-tag">${card.label}</div>`;
  return el;
}

function renderAll(dealt) {
  renderHud();
  const enemyHand = $('enemy-hand');
  enemyHand.innerHTML = '';
  state.enemy.hand.forEach((_, i) => {
    const el = cardElement(null, { faceUp: false });
    el.style.transform = `rotate(${(i - (state.enemy.hand.length - 1) / 2) * 5}deg) translateY(${Math.abs(i - 2) * 4}px)`;
    enemyHand.appendChild(el);
  });
  const playerHand = $('player-hand');
  playerHand.innerHTML = '';
  const mid = (state.player.hand.length - 1) / 2;
  state.player.hand.forEach((card, i) => {
    const el = cardElement(card, { index: i, dealt });
    el.style.animationDelay = `${i * 70}ms`;
    el.style.transform = `rotate(${(i - mid) * 4.5}deg) translateY(${Math.abs(i - mid) * 7}px)`;
    if (card.cost > state.player.grit) el.classList.add('unaffordable');
    el.title = `${card.name} — ${card.power} power, costs ${card.cost} Grit. ${card.text}`;
    el.addEventListener('click', () => playCard(i));
    playerHand.appendChild(el);
  });
  if (dealt) sfx.deal();
}

function bountyStars(n) {
  let out = '<label>BOUNTY</label>';
  for (let i = 0; i < BOUNTY_GOAL; i++) out += `<span class="${i < n ? 'on' : ''}">★</span>`;
  return out;
}

function renderHud() {
  const p = state.player, e = state.enemy;
  $('round-label').textContent = `Round ${state.round}`;
  $('player-life-fill').style.width = `${(p.life / p.maxLife) * 100}%`;
  $('enemy-life-fill').style.width = `${(e.life / e.maxLife) * 100}%`;
  $('player-life-text').textContent = `${p.life} / ${p.maxLife} ♥`;
  $('enemy-life-text').textContent = `${e.life} / ${e.maxLife} ♥`;
  $('player-bounty').innerHTML = bountyStars(p.bounty);
  $('enemy-bounty').innerHTML = bountyStars(e.bounty);
  const intent = INTENTS[state.intent];
  $('enemy-intent').innerHTML = `<div class="intent-icon">${intent.icon}</div><div class="intent-text">${intent.text}</div>`;
  let pips = '';
  for (let i = 0; i < 7; i++) pips += `<span class="${i < p.grit ? '' : 'off'}">◆</span>`;
  $('grit-box').innerHTML = `<div class="grit-pips">${pips}</div><div class="intent-text">GRIT ${p.grit}</div>`;
  $('chain-meter').textContent = p.chain >= 2 && p.lastSuit
    ? `🔗 Tide Chain ×${p.chain} (${SUITS[p.lastSuit].name})`
    : p.lastSuit ? `Last suit: ${SUITS[p.lastSuit].glyph} ${SUITS[p.lastSuit].name}` : '';
}

function placeArenaCard(who, card, faceUp) {
  const slot = $(who === 'player' ? 'slot-player' : 'slot-enemy');
  slot.querySelector('.card')?.remove();
  const el = cardElement(card, { faceUp });
  if (faceUp) el.classList.add('flip-in');
  slot.appendChild(el);
}

function clearArena() {
  for (const id of ['slot-player', 'slot-enemy']) {
    $(id).querySelector('.card')?.remove();
  }
  $('banner').className = '';
  $('floaters').innerHTML = '';
}

function showBanner(text, cls) {
  const b = $('banner');
  b.textContent = text;
  b.className = '';
  void b.offsetWidth;
  b.className = `show ${cls}`;
}

function floater(who, text, cls = '') {
  const f = document.createElement('div');
  f.className = `floater ${cls}`;
  f.textContent = text;
  f.style.left = who === 'player' ? '62%' : '16%';
  f.style.top = '6%';
  $('floaters').appendChild(f);
  setTimeout(() => f.remove(), 1200);
}

function setMessage(text) { $('message').textContent = text; }
function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

// ---------------- confetti ----------------
function launchConfetti() {
  const canvas = $('confetti');
  const ctx = canvas.getContext('2d');
  canvas.width = innerWidth; canvas.height = innerHeight;
  const colors = ['#e8b34b', '#1e90d6', '#e2483d', '#2fae6e', '#8a6fd6', '#fdf6e3'];
  const pieces = Array.from({ length: 170 }, () => ({
    x: Math.random() * canvas.width, y: -30 - Math.random() * canvas.height * 0.5,
    w: 6 + Math.random() * 7, h: 9 + Math.random() * 9,
    vy: 2.2 + Math.random() * 3.4, vx: -1.6 + Math.random() * 3.2,
    rot: Math.random() * Math.PI, vr: -0.12 + Math.random() * 0.24,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();
  (function frame(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (now - start < 3400) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  })(start);
}

// ---------------- input ----------------
$('btn-start').addEventListener('click', () => { sfx.pick(); startCampaign(); });
$('btn-again').addEventListener('click', () => { buildTitle(); showScreen('title'); });
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'm' || ev.key === 'M') {
    setMessage(toggleMute() ? 'Sound off (M to unmute).' : 'Sound on.');
    return;
  }
  if (ev.key === 'Escape') { buildTitle(); showScreen('title'); return; }
  if (state.screen === 'title' && (ev.key === ' ' || ev.key === 'Enter')) {
    ev.preventDefault(); startCampaign(); return;
  }
  if (state.screen === 'end' && (ev.key === ' ' || ev.key === 'Enter')) {
    ev.preventDefault(); $('btn-next').click(); return;
  }
  if (state.screen === 'duel' && /^[1-9]$/.test(ev.key)) {
    playCard(Number(ev.key) - 1);
  }
});

buildTitle();
showScreen('title');
