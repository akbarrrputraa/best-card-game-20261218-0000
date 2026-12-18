// Duel engine: pure state transitions for Emberfall Duels.
// The Warden telegraphs its next move, its affinity rotates each round,
// and chaining one element builds Resonance — three readable decisions
// every hand: counter the intent, hit the weakness, or chain the combo.

import { ELEMENTS, buildDeck, mulberry32, shuffle } from "./cards.js";

export const DIFFICULTIES = {
  sprout:    { label: "Sprout",    enemyHp: 55, enemyDamage: -2, blurb: "A gentle Warden. Learn the wheel." },
  standard:  { label: "Standard",  enemyHp: 78, enemyDamage: 1,  blurb: "The duel as designed." },
  nightmare: { label: "Nightmare", enemyHp: 98, enemyDamage: 4,  blurb: "It hits like a falling tower." },
};

const AFFINITIES = ["ember", "thorn", "storm", "tide"];

export function createGame(seed = 1, difficulty = "standard") {
  const rng = mulberry32(seed);
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.standard;
  const state = {
    seed, difficulty, rng, phase: "title", round: 1,
    player: { hp: 30, maxHp: 30, shield: 0, energy: 3, maxEnergy: 3, burn: 0, poison: 0 },
    enemy: { hp: diff.enemyHp, maxHp: diff.enemyHp, shield: 0, burn: 0, poison: 0, charge: 0, affinity: "thorn" },
    deck: buildDeck(rng), hand: [], discard: [],
    lastElement: null, resonance: 0, intent: null,
    log: [], stats: { played: 0, damage: 0, bestHit: 0, chains: 0 },
    enemyHand: 5,
  };
  drawCards(state, 5);
  rollIntent(state);
  log(state, "The Warden of the Four Courts takes its seat.");
  return state;
}

export function log(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 5);
}

export function drawCards(state, n) {
  for (let i = 0; i < n; i++) {
    if (state.deck.length === 0) {
      state.deck = shuffle(state.discard, state.rng);
      state.discard = [];
      if (state.deck.length === 0) return;
      log(state, "Discard reshuffled into the deck.");
    }
    if (state.hand.length < 8) state.hand.push(state.deck.pop());
  }
}

// Damage preview shared by the card face and the engine, so what the
// player reads is exactly what lands: weakness +50%, Resonance +3.
export function previewDamage(state, card) {
  if (!card.damage) return 0;
  let dmg = card.damage;
  if (ELEMENTS[card.element].beats === state.enemy.affinity) dmg = Math.round(dmg * 1.5);
  if (state.lastElement === card.element) dmg += 3;
  return dmg;
}

function hurt(state, who, amount) {
  const target = state[who];
  const blocked = Math.min(target.shield, amount);
  target.shield -= blocked;
  const dealt = amount - blocked;
  target.hp = Math.max(0, target.hp - dealt);
  return { blocked, dealt };
}

export function playCard(state, uid) {
  if (state.phase !== "play") return null;
  const idx = state.hand.findIndex((c) => c.uid === uid);
  if (idx < 0) return null;
  const card = state.hand[idx];
  if (card.cost > state.player.energy) return { error: "energy", card };
  state.hand.splice(idx, 1);
  state.discard.push(card);
  state.player.energy -= card.cost;
  const chained = state.lastElement === card.element;
  const previewed = previewDamage(state, card); // before lastElement moves
  state.resonance = chained ? state.resonance + 1 : 0;
  if (chained) state.stats.chains++;
  state.lastElement = card.element;
  state.stats.played++;
  const events = [{ type: "play", card, chained }];
  if (card.damage) {
    const { blocked, dealt } = hurt(state, "enemy", previewed);
    state.stats.damage += dealt;
    state.stats.bestHit = Math.max(state.stats.bestHit, dealt);
    events.push({ type: "hit", who: "enemy", amount: dealt, blocked, element: card.element });
    log(state, `${card.name} hits for ${dealt}${blocked ? ` (${blocked} blocked)` : ""}${chained ? " — Resonance!" : ""}.`);
  }
  if (card.shield) {
    const gain = card.shield + (chained ? 3 : 0);
    state.player.shield += gain;
    events.push({ type: "shield", who: "player", amount: gain });
    log(state, `${card.name}: +${gain} shield.`);
  }
  if (card.heal) {
    const gain = Math.min(card.heal + (chained ? 3 : 0), state.player.maxHp - state.player.hp);
    state.player.hp += gain;
    events.push({ type: "heal", who: "player", amount: gain });
    log(state, `${card.name}: healed ${gain}.`);
  }
  if (card.burn) { state.enemy.burn += card.burn; log(state, `The Warden burns (${state.enemy.burn}).`); }
  if (card.poison) { state.enemy.poison += card.poison; log(state, `The Warden is poisoned (${state.enemy.poison}).`); }
  if (card.energy) { state.player.energy += card.energy; log(state, `+${card.energy} energy.`); }
  if (card.draw) drawCards(state, card.draw);
  checkEnd(state);
  return { card, events };
}

// The Warden announces itself: strike, guard, charge or hex. Reading the
// intent and answering it (shield up, race it, cleanse by healing) is
// the counter-play at the heart of the duel.
export function rollIntent(state) {
  const diff = DIFFICULTIES[state.difficulty];
  const roll = state.rng();
  const base = 9 + Math.floor(state.round / 2) + diff.enemyDamage + state.enemy.charge;
  if (state.enemy.hp < state.enemy.maxHp * 0.35 && roll < 0.3) {
    state.intent = { kind: "guard", amount: 9, label: "Ward: gains 9 shield" };
  } else if (roll < 0.18) {
    state.intent = { kind: "charge", amount: 4, label: "Charge: next strike +4" };
  } else if (roll < 0.34) {
    state.intent = { kind: "hex", amount: 3, label: "Hex: poison 3 on you" };
  } else {
    state.intent = { kind: "strike", amount: Math.max(3, base), label: `Strike: ${Math.max(3, base)} damage` };
  }
  state.enemyHand = 4 + Math.floor(state.rng() * 3);
}

function tickStatus(state, who, events) {
  const target = state[who];
  const total = target.burn + target.poison;
  if (total > 0) {
    target.hp = Math.max(0, target.hp - total);
    events.push({ type: "tick", who, amount: total });
    log(state, `${who === "enemy" ? "The Warden" : "You"} suffer ${total} from burn/poison.`);
    target.burn = Math.max(0, target.burn - 1);
    target.poison = Math.max(0, target.poison - 1);
  }
}

export function endTurn(state) {
  if (state.phase !== "play") return [];
  const events = [];
  tickStatus(state, "enemy", events);
  if (checkEnd(state)) return events;
  const intent = state.intent;
  if (intent.kind === "strike") {
    const { blocked, dealt } = hurt(state, "player", intent.amount);
    events.push({ type: "hit", who: "player", amount: dealt, blocked, element: state.enemy.affinity });
    log(state, `Warden strikes for ${dealt}${blocked ? ` (${blocked} blocked by your shield)` : ""}.`);
    state.enemy.charge = 0;
  } else if (intent.kind === "guard") {
    state.enemy.shield += intent.amount;
    events.push({ type: "shield", who: "enemy", amount: intent.amount });
    log(state, "The Warden raises a ward (+9 shield).");
  } else if (intent.kind === "charge") {
    state.enemy.charge += intent.amount;
    events.push({ type: "charge", who: "enemy", amount: intent.amount });
    log(state, "The Warden charges its next strike (+4).");
  } else if (intent.kind === "hex") {
    state.player.poison += intent.amount;
    events.push({ type: "hex", who: "player", amount: intent.amount });
    log(state, "Hexed: poison 3 creeps through your guard.");
  }
  if (checkEnd(state)) return events;
  state.round++;
  state.enemy.affinity = AFFINITIES[(state.round - 1) % AFFINITIES.length];
  state.player.shield = 0;
  state.player.energy = state.player.maxEnergy;
  state.lastElement = null;
  state.resonance = 0;
  tickStatus(state, "player", events);
  if (checkEnd(state)) return events;
  drawCards(state, 2);
  rollIntent(state);
  log(state, `Round ${state.round}. The Warden attunes to ${ELEMENTS[state.enemy.affinity].name}.`);
  return events;
}

export function checkEnd(state) {
  if (state.enemy.hp <= 0) { state.phase = "win"; return true; }
  if (state.player.hp <= 0) { state.phase = "lose"; return true; }
  return false;
}
