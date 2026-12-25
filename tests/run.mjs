// node tests/run.mjs [folder for sample PDFs]
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const js = ["data", "font-widths", "rules", "skill-map", "pdf", "sheet", "ship-data", "ship-rules", "ship-sheet"].map(f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), "utf8")).join("\n");
const g = vm.runInThisContext(`(() => {${js.replaceAll('"use strict";', "")}
  return { SKILLS, WEAPONS, VARIANTS, ARMOR, CLOTHING, EQUIPMENT, LOADOUT_ITEMS, LOADOUTS, CLASSES, STATS, SAVES, LIMITS, rollDice, legalSkillSets, canAddSkill, skillsComplete, newCharacter, randomCharacter, derive, missing, buildSheet, canPrint, SKILL_POS, SKILL_LINKS, SHIPS, newShip, setShip, deriveShip, missingShip, randomShip, nextPrice, money, buildManifest };})()`);

assert.equal(Object.keys(g.SKILLS).length, 42);
for (const [s, [, pre]] of Object.entries(g.SKILLS)) for (const p of pre) assert(g.SKILLS[p], `${s} needs unknown ${p}`);
for (const [cls, rows] of Object.entries(g.LOADOUTS)) {
  assert.equal(rows.length, 10, cls);
  for (const item of rows.flat()) assert(g.VARIANTS[item] || g.WEAPONS[item] || g.ARMOR[item] || item in g.CLOTHING || g.EQUIPMENT[item] || item in g.LOADOUT_ITEMS, `Unknown item ${item}`);
}
for (const [kind, roll] of Object.entries(g.rollDice)) {
  const seen = Array.from({ length: 20000 }, roll), [min, max] = g.LIMITS[kind];
  assert.equal(Math.min(...seen), min, kind); assert.equal(Math.max(...seen), max, kind);
}

// The worked example from the rules summary
const t = Object.assign(g.newCharacter(), { cls: "Teamster", health: 6, loadout: 1, credits: 11, skills: ["Jury-Rigging", "Mechanical Repair"],
  rolls: { strength: 36, speed: 33, intellect: 35, combat: 37, sanity: 22, fear: 19, body: 24 } });
const d = g.derive(t);
assert.deepEqual({ ...d.values }, { strength: 41, speed: 38, intellect: 40, combat: 42, sanity: 32, fear: 29, body: 34 });
assert.deepEqual([d.maxHealth, d.maxWounds, d.credits, d.armors[0].ap], [16, 2, 110, 3]);
assert(g.skillsComplete("Teamster", t.skills));

// Class changes that need a choice
const a = Object.assign(g.newCharacter(), { cls: "Android", statPick: "intellect", rolls: { intellect: 30, fear: 20 } });
assert.equal(g.derive(a).values.intellect, 40); assert.equal(g.derive(a).values.fear, 80); assert.equal(g.derive(a).maxWounds, 3);

// Skill rules
assert(!g.canAddSkill("Marine", [], "Hacking")); assert(g.canAddSkill("Marine", [], "Firearms"));
assert(!g.canAddSkill("Marine", ["Art"], "Firearms")); assert(g.canAddSkill("Marine", ["Art"], "Computers"));
assert(g.canAddSkill("Teamster", [], "Hacking")); assert(!g.canAddSkill("Teamster", ["Hacking"], "Art"));
assert(g.canAddSkill("Scientist", ["Surgery"], "Pathology")); assert(!g.canAddSkill("Scientist", ["Surgery"], "Hacking"));

// Buying gear
const s = Object.assign(g.newCharacter(), { kit: "shop", credits: 10, cart: { Revolver: 1, "Stimpak": 1 } });
assert.equal(g.derive(s).credits, -750); assert(g.missing(s).some(m => /costs more/.test(m.text)));

assert(g.canPrint("Zoë “Łucja” Dvořák?")); assert(!g.canPrint("Юрий"));

// Skill map
assert.deepEqual(Object.keys(g.SKILL_POS).sort(), Object.keys(g.SKILLS).sort());
for (const [a, b] of g.SKILL_LINKS) assert.equal(g.SKILL_POS[b].col - g.SKILL_POS[a].col, 1, `${a} to ${b}`);

// Ships as printed: Battle, weapons / Hardpoints, upgrades / slots, Megadamage, rating
const printed = { Raider: [5, "0/2", "0/4", "0", "J1C-I"], "Executive Transport": [5, "0/1", "3/3", "0", "J2C-I"], Freighter: [20, "0/1", "1/4", "0", "J1C-II"],
  "Patrol Craft": [32, "1/2", "0/3", "1d5", "J0C-II"], "Salvage Cutter": [21, "1/1", "3/4", "1d5", "J0C-III"], Jumpliner: [16, "1/1", "2/2", "0", "J1C-III"],
  Corvette: [37, "2/3", "2/4", "1d10", "J1C-IV"], "Exploration Vessel": [27, "2/2", "4/5", "1d5", "J4C-V"], Troopship: [41, "3/4", "2/5", "1d10", "J3C-V"] };
assert.deepEqual(Object.keys(g.SHIPS).sort(), Object.keys(printed).sort());
for (const [type, want] of Object.entries(printed)) {
  const s = g.newShip(); g.setShip(s, type); s.name = "Test";
  const d = g.deriveShip(s);
  assert.deepEqual([d.battle, `${d.weaponCount}/${d.hardpoints}`, `${d.upgradeCount}/${d.slots}`, d.mdmg, d.rating], want, type);
  assert.equal(d.refit, 0); assert.deepEqual([...g.missingShip(s)], [], type);
}
{ // Refits: Class-II doubles prices, and extra Hardpoints cost 2, 6, 18...
  const s = g.newShip(); g.setShip(s, "Freighter");
  assert.equal(g.nextPrice(s, "upgrades", "Hardpoint"), 4000);
  s.upgrades.Hardpoint = 2; s.weapons = { "Missile Launcher (Heavy)": 1, Autocannon: 2 }; s.upgrades["Increased MDMG Output"] = 1;
  const d = g.deriveShip(s);
  assert.deepEqual([d.hardpoints, d.battle, d.mdmg, d.refit], [3, 29, "1d10+1", 4000 + 12000 + 14000 + 10000 + 50000]);
  delete s.upgrades["Contraband Hold"]; assert.equal(g.nextPrice(s, "upgrades", "Contraband Hold"), 0);
  assert.equal(g.money(2500), "2.5mcr"); assert.equal(g.money(2500000), "2.5bcr");
}

const out = process.argv[2];
for (let i = 0; i < 300; i++) {
  const s = g.randomShip(g.newShip());
  assert.deepEqual([...g.missingShip(s)], []);
  const pdf = g.buildManifest(s);
  assert(!/NaN|undefined|null/.test(pdf));
  if (out && i < 3) fs.writeFileSync(`${out}/ship-${i}.pdf`, pdf, "latin1");
}
g.buildManifest(g.newShip());
for (let i = 0; i < 300; i++) {
  const c = g.randomCharacter(g.newCharacter());
  assert.deepEqual([...g.missing(c)], []);
  const pdf = g.buildSheet(c);
  assert(!/NaN|undefined|null/.test(pdf));
  if (out && i < 8) fs.writeFileSync(`${out}/random-${i}.pdf`, pdf, "latin1");
}
g.buildSheet(g.newCharacter());
if (out) {
  fs.writeFileSync(`${out}/blank.pdf`, g.buildSheet(g.newCharacter()), "latin1");
  const cart = Object.fromEntries([...Object.keys(g.WEAPONS).filter(w => w !== "Unarmed"), ...Object.keys(g.ARMOR), ...Object.keys(g.EQUIPMENT)].map(n => [n, 2]));
  fs.writeFileSync(`${out}/stress.pdf`, g.buildSheet({ ...t, kit: "shop", cart, name: "Zoë “Łucja” Dvořák-Featherstonehaugh of the Outer Rim Юрий", notes: "A long note about debts. ".repeat(40) }), "latin1");
}
console.log("All tests passed");
