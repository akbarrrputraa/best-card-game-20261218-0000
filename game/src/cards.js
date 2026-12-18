// Card catalogue for Emberfall Duels: four elements, each told apart by
// colour AND shape, and a weakness wheel the player can plan around.

export const ELEMENTS = {
  ember: { name: "Ember", glyph: "▲", color: "#ff6a3d", soft: "#ffb08a", beats: "thorn" },
  thorn: { name: "Thorn", glyph: "◆", color: "#57d977", soft: "#a7ecb6", beats: "storm" },
  storm: { name: "Storm", glyph: "ϟ", color: "#ffd23d", soft: "#ffe89a", beats: "tide" },
  tide:  { name: "Tide",  glyph: "●", color: "#3db9ff", soft: "#a5ddff", beats: "ember" },
};

// kind drives the engine; text is what the card face promises the player.
export const CARD_LIBRARY = [
  { id: "ember-jab",    name: "Ember Jab",    element: "ember", cost: 1, damage: 5,  text: "Deal 5 damage." },
  { id: "flame-arc",    name: "Flame Arc",    element: "ember", cost: 2, damage: 9,  text: "Deal 9 damage." },
  { id: "kindling",     name: "Kindling",     element: "ember", cost: 0, damage: 2, draw: 1, text: "Deal 2 damage. Draw 1." },
  { id: "inferno-sigil",name: "Inferno Sigil",element: "ember", cost: 3, damage: 12, burn: 3, text: "Deal 12 damage. Burn 3." },
  { id: "thorn-dart",   name: "Thorn Dart",   element: "thorn", cost: 1, damage: 4, poison: 3, text: "Deal 4 damage. Poison 3." },
  { id: "barkskin",     name: "Barkskin",     element: "thorn", cost: 1, shield: 6, heal: 2, text: "Gain 6 shield. Heal 2." },
  { id: "briar-trap",   name: "Briar Trap",   element: "thorn", cost: 2, shield: 5, damage: 5, text: "Gain 5 shield. Deal 5." },
  { id: "bloom",        name: "Bloom",        element: "thorn", cost: 2, heal: 9, text: "Heal 9." },
  { id: "spark",        name: "Spark",        element: "storm", cost: 0, damage: 3, text: "Deal 3 damage." },
  { id: "volt-chain",   name: "Volt Chain",   element: "storm", cost: 2, damage: 7, energy: 1, text: "Deal 7 damage. +1 energy." },
  { id: "static-ward",  name: "Static Ward",  element: "storm", cost: 1, shield: 4, damage: 3, text: "Gain 4 shield. Deal 3." },
  { id: "tempest",      name: "Tempest",      element: "storm", cost: 3, damage: 11, draw: 1, text: "Deal 11 damage. Draw 1." },
  { id: "tide-lash",    name: "Tide Lash",    element: "tide",  cost: 1, damage: 4, heal: 3, text: "Deal 4 damage. Heal 3." },
  { id: "deep-guard",   name: "Deep Guard",   element: "tide",  cost: 1, shield: 8, text: "Gain 8 shield." },
  { id: "mist-veil",    name: "Mist Veil",    element: "tide",  cost: 0, shield: 3, draw: 1, text: "Gain 3 shield. Draw 1." },
  { id: "tidal-surge",  name: "Tidal Surge",  element: "tide",  cost: 2, damage: 6, draw: 2, text: "Deal 6 damage. Draw 2." },
];

export const cardById = (id) => CARD_LIBRARY.find((c) => c.id === id);

// A 28-card deck: two copies of the cheap staples, one of each finisher,
// so a hand always mixes attack, defence and a combo starter.
export function buildDeck(rng) {
  const ids = [];
  for (const card of CARD_LIBRARY) {
    ids.push(card.id);
    if (card.cost <= 1) ids.push(card.id);
  }
  return shuffle(ids.map((id, i) => ({ uid: `${id}-${i}`, ...cardById(id) })), rng);
}

export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Deterministic RNG so ?seed= deals the same duel every time.
export function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
