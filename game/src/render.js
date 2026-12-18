// Rendering: builds the table as DOM so every card face stays crisp and
// readable at thumbnail size — big cost orb, element glyph, plain text.

import { ELEMENTS } from "./cards.js";
import { previewDamage } from "./engine.js";

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function hpBar(who, label) {
  const wrap = el("div", "hp-wrap");
  const row = el("div", "hp-row");
  row.append(el("span", "hp-label", label));
  const nums = el("span", "hp-nums", `${who.hp} / ${who.maxHp} HP`);
  if (who.shield > 0) nums.append(el("span", "shield-chip", ` ⛨ ${who.shield}`));
  if (who.burn > 0) nums.append(el("span", "burn-chip", ` 🔥${who.burn}`));
  if (who.poison > 0) nums.append(el("span", "poison-chip", ` ☠${who.poison}`));
  row.append(nums);
  const bar = el("div", "hp-bar");
  const fill = el("div", "hp-fill");
  fill.style.width = `${Math.max(0, (who.hp / who.maxHp) * 100)}%`;
  if (who.hp / who.maxHp < 0.3) fill.classList.add("low");
  bar.append(fill);
  wrap.append(row, bar);
  return wrap;
}

export function cardFace(state, card, index, onPlay) {
  const meta = ELEMENTS[card.element];
  const btn = el("button", `card element-${card.element}`);
  btn.type = "button";
  btn.style.setProperty("--accent", meta.color);
  btn.style.setProperty("--soft", meta.soft);
  btn.style.setProperty("--tilt", `${(index - (state.hand.length - 1) / 2) * 3}deg`);
  btn.style.animationDelay = `${index * 70}ms`;
  const affordable = card.cost <= state.player.energy && state.phase === "play";
  if (!affordable) btn.classList.add("unaffordable");
  const weak = ELEMENTS[card.element].beats === state.enemy.affinity && card.damage;
  const chained = state.lastElement === card.element;
  if (weak) btn.classList.add("weak-hit");
  if (chained) btn.classList.add("resonant");

  const top = el("div", "card-top");
  top.append(el("span", "cost-orb", String(card.cost)));
  top.append(el("span", "card-name", card.name));
  top.append(el("span", "element-glyph", meta.glyph));
  const art = el("div", "card-art");
  art.append(el("span", "art-glyph", meta.glyph));
  if (card.damage) art.append(el("span", "art-number", String(previewDamage(state, card))));
  else if (card.shield) art.append(el("span", "art-number", `⛨${card.shield + (chained ? 3 : 0)}`));
  else if (card.heal) art.append(el("span", "art-number", `✚${card.heal + (chained ? 3 : 0)}`));
  const body = el("div", "card-text", card.text);
  const foot = el("div", "card-foot",
    weak ? "WEAKNESS ×1.5" : chained ? "RESONANCE +3" : `${meta.name.toUpperCase()} · beats ${ELEMENTS[meta.beats].name}`);
  btn.append(top, art, body, foot, el("span", "key-hint", String(index + 1)));
  btn.setAttribute("aria-label", `${card.name}, cost ${card.cost}. ${card.text}`);
  btn.addEventListener("click", () => onPlay(card.uid, btn));
  return btn;
}

export function enemyHand(state) {
  const row = el("div", "enemy-hand");
  for (let i = 0; i < state.enemyHand; i++) {
    const back = el("div", "card-back");
    back.style.setProperty("--tilt", `${(i - (state.enemyHand - 1) / 2) * 4}deg`);
    back.append(el("span", "back-glyph", "✦"));
    row.append(back);
  }
  return row;
}

export function intentBadge(state) {
  const meta = ELEMENTS[state.enemy.affinity];
  const box = el("div", "intent");
  box.style.setProperty("--accent", meta.color);
  const icons = { strike: "⚔", guard: "⛨", charge: "⚡", hex: "☠" };
  box.append(
    el("span", "intent-icon", icons[state.intent.kind]),
    el("span", "intent-label", `Warden will: ${state.intent.label}`),
    el("span", "affinity", `${meta.glyph} attuned to ${meta.name} — ${ELEMENTS[Object.keys(ELEMENTS).find((k) => ELEMENTS[k].beats === state.enemy.affinity)].name} hits ×1.5`),
  );
  return box;
}

export function renderTable(state, mount, onPlay) {
  mount.replaceChildren();
  const table = el("div", "table");

  const enemyZone = el("section", "zone enemy-zone");
  const enemyHead = el("div", "zone-head");
  enemyHead.append(el("div", "avatar warden-avatar", "♜"), hpBar(state.enemy, "THE WARDEN"));
  enemyZone.append(enemyHead, enemyHand(state), intentBadge(state));

  const middle = el("section", "middle-row");
  const piles = el("div", "piles");
  piles.append(
    pile("DECK", state.deck.length),
    el("div", "round-badge", `ROUND ${state.round}`),
    pile("DISCARD", state.discard.length),
  );
  const logBox = el("div", "log");
  for (const line of state.log) logBox.append(el("p", "log-line", line));
  middle.append(piles, logBox);

  const playerZone = el("section", "zone player-zone");
  const playerHead = el("div", "zone-head");
  playerHead.append(el("div", "avatar hero-avatar", "♞"), hpBar(state.player, "YOU"));
  const energy = el("div", "energy");
  energy.append(el("span", "energy-label", "ENERGY"));
  for (let i = 0; i < Math.max(state.player.maxEnergy, state.player.energy); i++) {
    energy.append(el("span", `pip${i < state.player.energy ? " lit" : ""}`, "◆"));
  }
  if (state.lastElement) {
    energy.append(el("span", "resonance-note",
      `Resonance: chain ${ELEMENTS[state.lastElement].name} again for +3`));
  }
  const hand = el("div", "hand");
  state.hand.forEach((card, i) => hand.append(cardFace(state, card, i, onPlay)));
  if (state.hand.length === 0) hand.append(el("p", "empty-hand", "No cards — end the turn to draw."));
  playerZone.append(playerHead, energy, hand);

  table.append(enemyZone, middle, playerZone);
  mount.append(table);
}

function pile(label, count) {
  const box = el("div", "pile");
  box.append(el("span", "pile-count", String(count)), el("span", "pile-label", label));
  return box;
}

export function floater(mount, text, kind, xPct = 50, yPct = 40) {
  const node = el("div", `floater floater-${kind}`, text);
  node.style.left = `${xPct}%`;
  node.style.top = `${yPct}%`;
  mount.append(node);
  setTimeout(() => node.remove(), 1300);
}
