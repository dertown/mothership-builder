"use strict";
// Character creation rules (Player's Survival Guide v1.2, p.4-9). No page code in here.

const STATS = ["strength", "speed", "intellect", "combat"];
const SAVES = ["sanity", "fear", "body"];
const RANKS = ["Trained", "Expert", "Master"];
const RANK_BONUS = { Trained: 10, Expert: 15, Master: 20 };

const CLASSES = {
  Marine: {
    desc: "Trained to fight. Dangerous to enemies, and to friends when they crack.",
    changes: "+10 Combat, +10 Body, +20 Fear, +1 Max Wounds",
    mods: { combat: 10, body: 10, fear: 20 }, wounds: 3,
    skills: ["Military Training", "Athletics"], bonus: "1 Expert Skill, or 2 Trained Skills",
    trauma: "When you Panic, every Close friendly player must make a Fear Save."
  },
  Android: {
    desc: "Calm, capable and unsettling company.",
    changes: "+20 Intellect, +60 Fear, −10 to one Stat, +1 Max Wounds",
    mods: { intellect: 20, fear: 60 }, pick: -10, wounds: 3,
    skills: ["Linguistics", "Computers", "Mathematics"], bonus: "1 Expert Skill, or 2 Trained Skills",
    trauma: "Close friendly players make their Fear Saves at Disadvantage."
  },
  Scientist: {
    desc: "Knows what it is. Wishes they did not.",
    changes: "+10 Intellect, +30 Sanity, +5 to one Stat",
    mods: { intellect: 10, sanity: 30 }, pick: 5, wounds: 2,
    skills: [], bonus: "1 Master Skill with an Expert and a Trained Skill that lead to it, plus 1 more Trained Skill",
    trauma: "When you fail a Sanity Save, every Close friendly player gains 1 Stress."
  },
  Teamster: {
    desc: "Keeps the ship running, and keeps going.",
    changes: "+5 to all Stats, +10 to all Saves",
    mods: { strength: 5, speed: 5, intellect: 5, combat: 5, sanity: 10, fear: 10, body: 10 }, wounds: 2,
    skills: ["Industrial Equipment", "Zero-G"], bonus: "1 Trained Skill and 1 Expert Skill",
    trauma: "Once per session, you may take Advantage on a Panic Check."
  }
};

const LIMITS = { stat: [27, 45], save: [12, 30], health: [1, 10], credits: [2, 20], loadout: [0, 9], d100: [0, 99] };

/** Fair whole number from min to max, inclusive. */
function randomInt(min, max) {
  const span = max - min + 1, limit = Math.floor(2 ** 32 / span) * span, buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return min + buf[0] % span;
}
const d10 = () => randomInt(1, 10);
const rollDice = {
  stat: () => d10() + d10() + 25,
  save: () => d10() + d10() + 10,
  health: d10,
  credits: () => d10() + d10(),
  loadout: () => randomInt(0, 9),
  d100: () => randomInt(0, 99)
};
const pickOne = list => list[randomInt(0, list.length - 1)];

function newCharacter() {
  return {
    step: 0, rolls: {}, cls: null, statPick: null, health: null, skills: [],
    kit: "loadout", loadout: null, credits: null, cart: {},
    trinket: { n: null, text: "" }, patch: { n: null, text: "" },
    name: "", pronouns: "", player: "", notes: ""
  };
}

/* ---------- Skills ---------- */

const skillsOf = rank => Object.keys(SKILLS).filter(s => SKILLS[s][0] === rank);
const unlockedBy = (skill, owned) => !SKILLS[skill][1].length || SKILLS[skill][1].some(p => owned.includes(p));

const skillSetCache = {};
/** Every legal finished set of bonus Skills for a class. */
function legalSkillSets(cls) {
  if (skillSetCache[cls]) return skillSetCache[cls];
  const have = CLASSES[cls].skills, out = [];
  const trained = skillsOf("Trained").filter(s => !have.includes(s)), experts = skillsOf("Expert");
  if (cls === "Marine" || cls === "Android") {
    for (const e of experts) if (unlockedBy(e, have)) out.push([e]);
    trained.forEach((a, i) => trained.slice(i + 1).forEach(b => out.push([a, b])));
  } else if (cls === "Teamster") {
    for (const t of trained) for (const e of experts) if (unlockedBy(e, [...have, t])) out.push([t, e]);
  } else {
    for (const m of skillsOf("Master")) for (const e of SKILLS[m][1]) for (const t of SKILLS[e][1])
      for (const b of trained) if (b !== t) out.push([m, e, t, b]);
  }
  return skillSetCache[cls] = out;
}
const fits = (cls, chosen) => legalSkillSets(cls).some(set => chosen.every(s => set.includes(s)));
const canAddSkill = (cls, chosen, skill) => fits(cls, [...chosen, skill]);
const skillsComplete = (cls, chosen) => legalSkillSets(cls).some(set => set.length === chosen.length && chosen.every(s => set.includes(s)));

/* ---------- Gear ---------- */

/** Shop price list, or null if an item cannot be bought. */
function priceOf(name) {
  if (name === "Ammo") return 50;
  if (WEAPONS[name]) return WEAPONS[name][2];
  if (ARMOR[name]) return ARMOR[name][4];
  if (EQUIPMENT[name]) return EQUIPMENT[name][0];
  return null;
}
const cartCost = cart => Object.entries(cart).reduce((sum, [n, q]) => sum + priceOf(n) * q, 0);

/** Sort item names into weapons, armor and other gear, with everything the sheet needs. */
function describeGear(entries) {
  const weapons = [], armors = [], gear = [];
  for (const [name, qty] of entries) {
    const variant = VARIANTS[name], base = WEAPONS[variant?.base ?? name];
    if (base) {
      const [damage, range, , shots, wound, aa, desc] = base;
      let ammo = "";
      if (shots !== null) ammo = variant ? String(variant.loaded) + (variant.spare ? ` (+${variant.spare} spare)` : "") : String(shots);
      const special = variant?.desc ?? desc;
      weapons.push({ name: name.replace(/ \(.*\)$/, ""), qty, damage: variant?.damage ?? damage, range, ammo, wound,
        desc: aa && !/anti-armor/i.test(special) ? `Anti-Armor. ${special}` : special });
    } else if (ARMOR[name]) {
      const [ap, dr, oxygen, speed, , desc] = ARMOR[name];
      armors.push({ name, qty, ap, dr, oxygen, speed, desc });
    } else if (name in CLOTHING) {
      armors.push({ name, qty, ap: CLOTHING[name], dr: 0, oxygen: 0, speed: "Normal", desc: "" });
    } else {
      gear.push({ name, qty, desc: name === "Ammo" ? "Magazines or containers. Note which weapon each is for." : EQUIPMENT[name]?.[1] ?? LOADOUT_ITEMS[name] ?? "" });
    }
  }
  armors.sort((a, b) => b.ap - a.ap);
  return { weapons, armors, gear };
}

/** Everything worked out from the choices. Unfinished values are null. */
function derive(c) {
  const cls = c.cls ? CLASSES[c.cls] : null, values = {};
  for (const key of [...STATS, ...SAVES]) {
    const roll = c.rolls[key];
    let mod = cls?.mods[key] ?? 0;
    if (cls?.pick && c.statPick === key) mod += cls.pick;
    values[key] = roll == null ? null : roll + mod;
  }
  let entries = [];
  if (c.kit === "shop") entries = Object.entries(c.cart);
  else if (c.cls && c.loadout != null) {
    const count = new Map();
    for (const item of LOADOUTS[c.cls][c.loadout]) count.set(item, (count.get(item) ?? 0) + 1);
    entries = [...count];
  }
  const budget = c.credits == null ? null : c.credits * (c.kit === "shop" ? 100 : 10);
  const spent = c.kit === "shop" ? cartCost(c.cart) : 0;
  return {
    values, maxHealth: c.health == null ? null : c.health + 10, maxWounds: cls?.wounds ?? null, trauma: cls?.trauma ?? "",
    skills: cls ? [...cls.skills, ...c.skills] : [], ...describeGear(entries),
    budget, credits: budget == null ? null : budget - spent
  };
}

/** What is left to do, by step number. */
function missing(c) {
  const out = [], add = (step, text) => out.push({ step, text }), cls = c.cls && CLASSES[c.cls];
  if ([...STATS, ...SAVES].some(k => c.rolls[k] == null)) add(0, "Roll all Stats and Saves");
  if (!cls) add(1, "Choose a class");
  else if (cls.pick && !c.statPick) add(1, `Choose which Stat gets ${cls.pick > 0 ? "+5" : "−10"}`);
  if (c.health == null) add(2, "Roll Health");
  if (!cls || !skillsComplete(c.cls, c.skills)) add(3, "Finish choosing Skills");
  if (c.kit === "loadout" && c.loadout == null) add(4, "Roll a Loadout");
  if (c.credits == null) add(4, "Roll credits");
  else if (derive(c).credits < 0) add(4, "Your gear costs more credits than you have");
  if (c.trinket.n == null && !c.trinket.text) add(4, "Roll a Trinket");
  if (c.patch.n == null && !c.patch.text) add(4, "Roll a Patch");
  if (!c.name.trim()) add(5, "Give your character a name");
  return out;
}

function setClass(c, name) {
  if (c.cls === name) return;
  Object.assign(c, { cls: name, statPick: null, skills: [], loadout: null });
}

const FIRST_NAMES = ["Adaeze", "Bex", "Cato", "Dov", "Ekene", "Fenn", "Goran", "Hana", "Ines", "Jun", "Kestrel", "Lior", "Mirela", "Nico", "Oksana", "Pell", "Quill", "Rafi", "Sunniva", "Tavi", "Uma", "Viggo", "Wren", "Yusuf"];
const LAST_NAMES = ["Abara", "Brandt", "Castellan", "Dragomir", "Eklund", "Faraday", "Grigsby", "Holloway", "Ibarra", "Jansen", "Kowalczyk", "Lindqvist", "Marsh", "Nakamura", "Okafor", "Petrov", "Quispe", "Rask", "Sato", "Tran", "Ueda", "Vance", "Whitlock", "Zielinski"];
const randomName = () => `${pickOne(FIRST_NAMES)} ${pickOne(LAST_NAMES)}`;

/** A complete random character that keeps anything already typed in the details step. */
function randomCharacter(old, tables) {
  const c = newCharacter();
  for (const k of STATS) c.rolls[k] = rollDice.stat();
  for (const k of SAVES) c.rolls[k] = rollDice.save();
  c.cls = pickOne(Object.keys(CLASSES));
  if (CLASSES[c.cls].pick) c.statPick = pickOne(STATS);
  c.health = rollDice.health();
  c.skills = [...pickOne(legalSkillSets(c.cls))];
  c.loadout = rollDice.loadout();
  c.credits = rollDice.credits();
  for (const kind of ["trinket", "patch"]) {
    const n = rollDice.d100();
    c[kind] = { n, text: tables?.[kind]?.[n] ?? "" };
  }
  Object.assign(c, { name: old.name || randomName(), pronouns: old.pronouns, player: old.player, notes: old.notes });
  return c;
}
