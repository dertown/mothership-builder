"use strict";
// Ship building rules (Shipbreaker's Toolkit v1.2, p.6-29). No page code in here.

const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI"];
const MDMG_STEPS = ["1", "1d5", "1d10"];
const CUSTOM = "Custom Ship";
const CUSTOM_DEFAULT = { model: "", cls: 1, jump: 1, thrusters: 20, battle: 10, systems: 10, price: 0, hull: 0, crew: 8, cryo: 8, fuel: 12, pods: 1, hardpoints: 1, slots: 4, mdmg: "1" };

const newShip = () => ({ step: 0, type: null, custom: { ...CUSTOM_DEFAULT }, weapons: {}, upgrades: {}, craft: {},
  name: "", captain: "", crew: "", cargo: "", minor: "", major: "", decks: "", notes: "", warp: 0 });

const shipBase = s => s.type === CUSTOM ? s.custom : SHIPS[s.type];

/** Choosing a ship starts from the equipment it comes with. */
function setShip(s, type) {
  if (s.type === type) return;
  s.type = type;
  const base = shipBase(s);
  for (const kind of ["weapons", "upgrades", "craft"]) s[kind] = { ...base[kind] };
}

const sumOf = o => Object.values(o).reduce((a, b) => a + b, 0);

/** Price of adding one more, in kcr. Equipment the ship came with is free to put back. */
function nextPrice(s, kind, name) {
  const base = shipBase(s), have = s[kind][name] ?? 0;
  if (have < (base[kind]?.[name] ?? 0)) return 0;
  if (kind === "weapons") return SHIP_WEAPONS[name][1] * base.cls;
  if (kind === "craft") return SMALL_CRAFT[name][0];
  return SHIP_UPGRADES[name][1] * base.cls * (name === "Hardpoint" ? 3 ** have : 1);
}
function refitCost(s) {
  const base = shipBase(s);
  let total = 0;
  for (const kind of ["weapons", "upgrades", "craft"]) for (const [name, qty] of Object.entries(s[kind])) {
    const extra = qty - (base[kind]?.[name] ?? 0);
    if (extra <= 0) continue;
    if (name === "Hardpoint") total += SHIP_UPGRADES[name][1] * base.cls * (3 ** extra - 1) / 2;
    else total += extra * (kind === "weapons" ? SHIP_WEAPONS[name][1] * base.cls : kind === "craft" ? SMALL_CRAFT[name][0] : SHIP_UPGRADES[name][1] * base.cls);
  }
  return total;
}

function deriveShip(s) {
  const base = shipBase(s);
  if (!base) return null;
  const up = n => s.upgrades[n] ?? 0;
  const cls = Math.min(6, base.cls + up("System Overhaul"));
  const weaponBonus = Object.entries(s.weapons).reduce((sum, [n, q]) => sum + SHIP_WEAPONS[n][0] * q, 0);
  const fighters = Math.min(10, s.craft["Fighter"] ?? 0);
  const baseMdmg = MDMG_STEPS[Math.min(2, MDMG_STEPS.indexOf(base.mdmg) + up("Increased MDMG Output"))];
  // Defensive systems alone do not deal Megadamage.
  const offensive = Object.keys(s.weapons).some(n => n !== "Laser Defense System" && n !== "Electronic Countermeasures");
  const heavy = s.weapons["Missile Launcher (Heavy)"] ?? 0;
  const jump = Math.max(base.jump, up("Jump-1 Drive") && 1, up("Jump-2 Drive") && 2, up("Jump-3 Drive") && 3);
  return {
    type: s.type, model: base.model, cls, jump, rating: `J${jump}C-${ROMAN[cls]}`,
    thrusters: base.thrusters + 15 * up("Improved Radiators"),
    baseBattle: base.battle, battle: base.battle + weaponBonus + fighters,
    systems: base.systems + 10 * up("Dedicated Reactor") + 15 * up("Enhanced A.I."),
    hull: Math.max(base.hull, up("Reinforced Plating") ? 1 : 0, up("Adaptive Armor") ? 2 : 0),
    crew: base.crew + 24 * cls * up("Habitat Module"), cryo: base.cryo + 24 * cls * up("Cryochamber"),
    fuel: base.fuel + 12 * up("Expanded Fuel Bay"),
    pods: base.pods + (s.craft["Escape Pod"] ?? 0) + (s.craft["Coffin Lander"] ?? 0) + (s.craft["Heavy Drop Pod"] ?? 0), podNote: base.podNote ?? "",
    hardpoints: base.hardpoints + up("Hardpoint"), weaponCount: sumOf(s.weapons),
    slots: base.slots + 5 * up("Expanded Frame"), upgradeCount: sumOf(s.upgrades),
    berths: 4 * up("Hangar/Dronebay") + (base.dock ?? 0),
    berthed: Object.entries(s.craft).reduce((sum, [n, q]) => sum + (SMALL_CRAFT[n][2] ? q : 0), 0),
    baseMdmg, mdmg: offensive ? baseMdmg + (heavy ? `+${heavy}` : "") : "0",
    price: base.price, refit: refitCost(s), notes: base.notes ?? ""
  };
}

function missingShip(s) {
  const d = deriveShip(s), out = [], add = (step, text) => out.push({ step, text });
  if (!d) add(0, "Choose a ship");
  else {
    if (d.weaponCount > d.hardpoints) add(1, `Too many weapons: ${d.weaponCount} on ${d.hardpoints} Hardpoints`);
    if (d.upgradeCount > d.slots) add(2, `Too many upgrades: ${d.upgradeCount} in ${d.slots} slots`);
    if (d.berthed > d.berths) add(3, `Not enough hangar space: ${d.berthed} craft, room for ${d.berths}`);
  }
  if (!s.name.trim()) add(4, "Name the ship");
  return out;
}

/** kcr as the books write it: 750kcr, 2.5mcr, 1.2bcr */
function money(kcr) {
  const [n, unit] = kcr >= 1e6 ? [kcr / 1e6, "bcr"] : kcr >= 1000 ? [kcr / 1000, "mcr"] : [kcr, "kcr"];
  return `${Number(n.toFixed(3))}${unit}`;
}

function randomShip(old) {
  const s = newShip();
  setShip(s, pickOne(Object.keys(SHIPS)));
  const affordable = Object.keys(SHIP_UPGRADES).filter(n => SHIP_UPGRADES[n][0] === "Minor" && !s.upgrades[n]);
  const free = shipBase(s).slots - sumOf(s.upgrades);
  if (free > 0) s.upgrades[pickOne(affordable)] = 1;
  if (shipBase(s).hardpoints > sumOf(s.weapons)) { const w = pickOne(Object.keys(SHIP_WEAPONS)); s.weapons[w] = (s.weapons[w] ?? 0) + 1; }
  for (const k of ["captain", "crew", "cargo", "minor", "major", "decks", "notes"]) s[k] = old[k];
  s.name = old.name || pickOne(SHIP_NAMES);
  return s;
}
