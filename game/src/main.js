// Emberfall Duels — boot, input and screen flow. The engine owns the
// rules, render.js owns the table; this file wires them to the player
// and stages the title, victory and defeat screens.

import { DIFFICULTIES, createGame, endTurn, playCard } from "./engine.js";
import { cardById } from "./cards.js";
import { floater, renderTable } from "./render.js";
import { setSound, sfx, soundOn } from "./audio.js";

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed")) || Math.floor(Math.random() * 1e9);
const shot = params.get("shot");
let difficulty = params.get("difficulty") || "standard";
let state = createGame(seed, difficulty);
let busy = false;

const mount = document.getElementById("table-mount");
const overlay = document.getElementById("overlay");
const fx = document.getElementById("fx");
const endBtn = document.getElementById("end-turn");
const scoreChip = document.getElementById("score-chip");

function refresh() {
  renderTable(state, mount, onPlayCard);
  scoreChip.textContent = `⚔ ${state.stats.damage} dmg · Round ${state.round}`;
  endBtn.disabled = state.phase !== "play" || busy;
}

function showEvents(events) {
  for (const ev of events ?? []) {
    if (ev.type === "hit" && ev.who === "enemy") { floater(fx, `-${ev.amount}`, "hit", 50, 22); sfx.hit(); shake(".enemy-zone"); }
    if (ev.type === "hit" && ev.who === "player") { floater(fx, ev.amount ? `-${ev.amount}` : "BLOCKED", "hurt", 50, 72); sfx.hit(); shake(".player-zone"); }
    if (ev.type === "heal" && ev.amount) { floater(fx, `+${ev.amount} HP`, "heal", 50, 72); sfx.heal(); }
    if (ev.type === "shield") { floater(fx, `⛨ +${ev.amount}`, "shield", 50, ev.who === "player" ? 72 : 22); sfx.shield(); }
    if (ev.type === "tick") floater(fx, `-${ev.amount} ☠`, ev.who === "enemy" ? "hit" : "hurt", 62, ev.who === "enemy" ? 22 : 72);
    if (ev.type === "charge") floater(fx, "CHARGING ⚡", "hurt", 50, 22);
    if (ev.type === "hex") floater(fx, "POISONED ☠", "hurt", 50, 72);
  }
}

function shake(selector) {
  const node = mount.querySelector(selector);
  if (!node) return;
  node.classList.remove("shake");
  void node.offsetWidth;
  node.classList.add("shake");
}

function onPlayCard(uid, node) {
  if (busy || state.phase !== "play") return;
  const result = playCard(state, uid);
  if (!result) return;
  if (result.error === "energy") {
    sfx.denied();
    floater(fx, "NOT ENOUGH ENERGY ◆", "hurt", 50, 62);
    shake(".player-zone");
    return;
  }
  sfx.play();
  node?.classList.add("playing");
  busy = true;
  refreshSoon(240, result.events);
}

function refreshSoon(ms, events) {
  setTimeout(() => {
    busy = false;
    refresh();
    showEvents(events);
    if (state.phase === "win" || state.phase === "lose") showEnd();
  }, ms);
}

function onEndTurn() {
  if (busy || state.phase !== "play") return;
  busy = true;
  endBtn.disabled = true;
  sfx.deal();
  const events = endTurn(state);
  refreshSoon(420, events);
}

function startDuel() {
  state = createGame(seed + Math.floor(Math.random() * 100000), difficulty);
  state.phase = "play";
  overlay.hidden = true;
  busy = false;
  refresh();
  sfx.deal();
}

function panel(html) {
  overlay.innerHTML = `<div class="panel">${html}</div>`;
  overlay.hidden = false;
}

function showTitle() {
  state.phase = "title";
  refresh();
  const diffs = Object.entries(DIFFICULTIES).map(([key, d]) =>
    `<button class="diff-btn${key === difficulty ? " picked" : ""}" data-diff="${key}">${d.label} · Warden ${d.enemyHp} HP<small>${d.blurb}</small></button>`).join("");
  panel(`
    <div class="glyph-row"><span style="color:#ff6a3d">▲</span><span style="color:#57d977">◆</span><span style="color:#ffd23d">ϟ</span><span style="color:#3db9ff">●</span></div>
    <h1>EMBERFALL<br>DUELS</h1>
    <h2>Outplay the Warden of the Four Courts in a duel of elements.</h2>
    <div class="rules">
      <div class="rule"><b>⚔ Read the intent</b>The Warden announces its next move. Shield before a strike, race a charge, heal through a hex.</div>
      <div class="rule"><b>▲◆ϟ● Hit the weakness</b>Ember beats Thorn, Thorn beats Storm, Storm beats Tide, Tide beats Ember — weakness hits land ×1.5.</div>
      <div class="rule"><b>✦ Chain Resonance</b>Play the same element twice in a row for +3 damage, shield or healing. You have 3 energy a turn.</div>
    </div>
    <div class="diff-row">${diffs}</div>
    <button class="big-btn" id="start-btn">▶ &nbsp;BEGIN THE DUEL</button>
    <p style="color:var(--dim);margin-top:14px">Click cards or press 1–8 · Space ends turn · First to 0 HP falls</p>`);
  overlay.querySelectorAll("[data-diff]").forEach((btn) =>
    btn.addEventListener("click", () => { difficulty = btn.dataset.diff; showTitle(); }));
  overlay.querySelector("#start-btn").addEventListener("click", startDuel);
}

function showHelp() {
  const wasTitle = state.phase === "title";
  panel(`
    <h1 style="font-size:44px">HOW TO PLAY</h1>
    <div class="rules">
      <div class="rule"><b>Your turn</b>Spend 3 energy on cards from your hand, then END TURN. You draw 2 fresh cards each round; shield fades at round's end.</div>
      <div class="rule"><b>The Warden</b>It telegraphs strike, ward, charge or hex, and re-attunes to a new element each round — its weakness rotates with it.</div>
      <div class="rule"><b>Combos</b>Resonance (+3 on a repeated element), weakness (×1.5), burn and poison that tick through shield. Stack them to win.</div>
    </div>
    <button class="big-btn" id="back-btn">${wasTitle ? "← BACK" : "▶ KEEP DUELLING"}</button>`);
  overlay.querySelector("#back-btn").addEventListener("click", () => {
    if (wasTitle) showTitle(); else { overlay.hidden = true; refresh(); }
  });
}

function statRow() {
  const s = state.stats;
  return `<div class="stats">
    <div class="stat"><b>${state.round}</b><span>ROUNDS</span></div>
    <div class="stat"><b>${s.damage}</b><span>DAMAGE DEALT</span></div>
    <div class="stat"><b>${s.bestHit}</b><span>BIGGEST HIT</span></div>
    <div class="stat"><b>${s.chains}</b><span>RESONANCE CHAINS</span></div>
    <div class="stat"><b>${s.played}</b><span>CARDS PLAYED</span></div>
  </div>`;
}

function confetti() {
  const colors = ["#ff6a3d", "#57d977", "#ffd23d", "#3db9ff", "#f2c14e"];
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = `${2.2 + Math.random() * 2}s`;
    piece.style.animationDelay = `${Math.random() * 0.7}s`;
    fx.append(piece);
    setTimeout(() => piece.remove(), 5500);
  }
}

function showEnd() {
  const won = state.phase === "win";
  refresh();
  if (won) { sfx.win(); confetti(); } else sfx.lose();
  panel(won ? `
    <div class="glyph-row">✦ ✦ ✦</div>
    <h1 class="win-title">VICTORY!</h1>
    <h2>The Warden bows. The Four Courts are yours, duellist.</h2>
    ${statRow()}
    <button class="big-btn" id="again-btn">↻ &nbsp;DUEL AGAIN</button>` : `
    <div class="glyph-row">♜</div>
    <h1 class="lose-title">DEFEAT</h1>
    <h2>The Warden keeps its court… this time. Read its intent, chain your elements, and return.</h2>
    ${statRow()}
    <button class="big-btn" id="again-btn">↻ &nbsp;TRY AGAIN</button>`);
  overlay.querySelector("#again-btn").addEventListener("click", startDuel);
}

// Screenshot staging (?shot=play|title|win|lose&seed=N): real game states,
// arranged so each capture shows the duel at its clearest.
function stageShot(kind) {
  state = createGame(seed, "standard");
  state.phase = "play";
  if (kind === "play" || kind === "win" || kind === "lose") {
    state.round = 4;
    state.player = { ...state.player, hp: 23, shield: 6, energy: 3 };
    state.enemy = { ...state.enemy, hp: 19, shield: 4, burn: 2, affinity: "thorn" };
    state.intent = { kind: "strike", amount: 9, label: "Strike: 9 damage" };
    state.enemyHand = 5;
    state.lastElement = "ember";
    state.hand = ["flame-arc", "deep-guard", "thorn-dart", "volt-chain", "tide-lash"]
      .map((id, i) => ({ uid: `shot-${i}`, ...cardById(id) }));
    state.stats = { played: 11, damage: 27, bestHit: 13, chains: 3 };
    state.log = [
      "Round 4. The Warden attunes to Thorn — Ember hits ×1.5.",
      "Ember Jab hits for 8 — Resonance!",
      "Warden strikes for 3 (6 blocked by your shield).",
      "The Warden burns (2).",
    ];
  }
  if (kind === "win") { state.enemy.hp = 0; state.phase = "win"; state.stats.damage = 46; }
  if (kind === "lose") { state.player.hp = 0; state.player.shield = 0; state.phase = "lose"; }
  refresh();
  if (kind === "title") showTitle();
  if (kind === "win" || kind === "lose") showEnd();
}

endBtn.addEventListener("click", onEndTurn);
document.getElementById("restart-btn").addEventListener("click", startDuel);
document.getElementById("help-btn").addEventListener("click", showHelp);
document.getElementById("sound-btn").addEventListener("click", (e) => {
  setSound(!soundOn());
  e.currentTarget.textContent = soundOn() ? "🔊 Sound" : "🔇 Muted";
});
document.addEventListener("keydown", (e) => {
  if (!overlay.hidden && e.key !== "Enter") return;
  if (e.key === "Enter" && !overlay.hidden) { startDuel(); return; }
  if (e.code === "Space") { e.preventDefault(); onEndTurn(); }
  if (e.key === "r" || e.key === "R") startDuel();
  const n = Number(e.key);
  if (n >= 1 && n <= state.hand.length) {
    const node = mount.querySelectorAll(".card")[n - 1];
    onPlayCard(state.hand[n - 1].uid, node);
  }
});

if (shot) { document.body.classList.add("shot"); stageShot(shot); }
else showTitle();
