"use strict";
// Page behavior: saved state, clicks, typing and downloads.

const STORE = "mothership-builder-v1";
const openGroups = new Set(["Weapons"]);
const $ = id => document.getElementById(id);
const BUILDERS = { character: CHARACTER, ship: SHIP };

let state = { tab: "character", character: newCharacter(), ship: newShip(), tables: null };
try {
  const old = JSON.parse(localStorage.getItem(STORE));
  if (old?.character && old?.ship) state = { ...state, ...old, character: { ...newCharacter(), ...old.character }, ship: { ...newShip(), ...old.ship } };
} catch { /* start fresh */ }

const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* private browsing */ } };
const current = () => state[state.tab];
const say = text => { $("status").textContent = text; };

function renderSteps() {
  const c = current(), builder = BUILDERS[state.tab], todo = new Set(builder.missing(c).map(m => m.step)), last = builder.steps.length - 1;
  $("steps").innerHTML = `<ol>${builder.steps.map((name, i) => `<li><button type="button" data-act="step" data-arg="${i}"${i === c.step ? ' aria-current="step"' : ""}><span class="dot">${i !== last && !todo.has(i) ? "✓" : i + 1}</span>${name}</button></li>`).join("")}</ol>`;
}
function render(moved) {
  const c = current(), builder = BUILDERS[state.tab], last = builder.steps.length - 1;
  const el = document.activeElement, key = el?.dataset?.act ? `[data-act="${el.dataset.act}"][data-arg="${CSS.escape(el.dataset.arg)}"]` : null;
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.arg === state.tab));
  renderSteps();
  $("main").innerHTML = builder.render(c, state.tables, state.character);
  $("pager").innerHTML = (c.step ? button("step", c.step - 1, "Back", { cls: "pill ghost" }) : "<span></span>") + (c.step < last ? button("step", c.step + 1, `Next: ${builder.steps[c.step + 1]}`, { cls: "pill" }) : "");
  if (moved) {
    window.scrollTo(0, 0);
    $("main").querySelector("h2")?.focus({ preventScroll: true });
    $("steps").querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  } else if (key) document.querySelector(key)?.focus({ preventScroll: true });
  save();
}

/** Update totals while someone types, without redrawing the box they are typing in. */
function refreshLive() {
  if (state.tab === "character") {
    const d = derive(state.character);
    document.querySelectorAll("[data-out]").forEach(el => { const v = el.dataset.out === "budget" ? d.budget?.toLocaleString("en-US") : d.values[el.dataset.out]; el.textContent = v ?? "–"; });
    if ($("live-status")) $("live-status").innerHTML = statusHtml(d);
    if ($("live-gear")) { const rows = gearRows(d); $("live-gear").innerHTML = rows ? `<section class="panel"><h3>You carry</h3><ul class="gear">${rows}</ul></section>` : ""; }
  }
  renderSteps();
  save();
}

function setNumber(key, value) {
  const c = state.character;
  if (key === "trinket" || key === "patch") {
    c[key].n = value;
    const text = state.tables?.[key]?.[value];
    if (text) { c[key].text = text; const box = $(`f-${key}.text`); if (box) box.value = text; }
  } else if (["health", "loadout", "credits"].includes(key)) c[key] = value;
  else c.rolls[key] = value;
}
const kindOf = key => STATS.includes(key) ? "stat" : SAVES.includes(key) ? "save" : key === "trinket" || key === "patch" ? "d100" : key;

const ACTIONS = {
  tab(arg) { state.tab = arg; render(true); },
  step(arg) { current().step = Number(arg); render(true); },
  roll(key) {
    const value = rollDice[kindOf(key)]();
    // An old description does not belong to a new number.
    if (key === "trinket" || key === "patch") state.character[key].text = "";
    setNumber(key, value); say(`${capital(key)}: ${value}`); render();
  },
  rollAll() {
    for (const k of [...STATS, ...SAVES]) setNumber(k, rollDice[kindOf(k)]());
    say([...STATS, ...SAVES].map(k => `${k} ${state.character.rolls[k]}`).join(", ")); render();
  },
  random() {
    if (state.tab === "character") {
      const c = state.character;
      if ((c.cls || Object.keys(c.rolls).length) && !confirm("Replace this character's rolls, class, Skills and gear?")) return;
      state.character = randomCharacter(c, state.tables);
      state.character.step = CHARACTER.steps.length - 1;
    } else {
      if (state.ship.type && !confirm("Replace this ship and its refits?")) return;
      state.ship = randomShip(state.ship);
      state.ship.step = SHIP.steps.length - 1;
    }
    render(true);
  },
  class(name) { setClass(state.character, name); render(); },
  pick(stat) { state.character.statPick = stat; render(); },
  skill(name) {
    const c = state.character;
    c.skills = c.skills.includes(name) ? c.skills.filter(s => s !== name) : [...c.skills, name];
    render();
  },
  clearSkills() { state.character.skills = []; render(); },
  kit(kind) { state.character.kit = kind; render(); },
  ship(type) { setShip(state.ship, type); render(); },
  more(arg) { const [kind, name] = arg.split("|"), o = current()[kind]; o[name] = (o[name] ?? 0) + 1; render(); },
  less(arg) { const [kind, name] = arg.split("|"), o = current()[kind]; if (--o[name] <= 0) delete o[name]; render(); },
  randomName() { current().name = state.tab === "ship" ? pickOne(SHIP_NAMES) : randomName(); render(); },
  addCrew() { const s = state.ship; s.crew = [s.crew.trimEnd(), state.character.name.trim()].filter(Boolean).join("\n"); render(); },
  dropTables() { state.tables = null; render(); },
  reset() {
    if (!confirm(state.tab === "ship" ? "Erase this ship and start over?" : "Erase this character and start over?")) return;
    state[state.tab] = state.tab === "ship" ? newShip() : newCharacter();
    render(true);
  },
  download() {
    const c = current(), builder = BUILDERS[state.tab];
    const url = URL.createObjectURL(new Blob([builder.pdf(c)], { type: "application/pdf" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${builder.file(c).replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")}.pdf` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    say("PDF downloaded");
  }
};

document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (b && !b.disabled) ACTIONS[b.dataset.act](b.dataset.arg);
});

/** A whole number within the input's limits, or null. Marks the box if it is wrong. */
function readNumber(el) {
  const n = el.value.trim() === "" ? null : Number(el.value), ok = n == null || (Number.isInteger(n) && n >= Number(el.min) && n <= Number(el.max));
  el.setAttribute("aria-invalid", !ok);
  el.title = ok ? "" : `Enter ${el.min} to ${el.max}`;
  if (!ok) say(`Enter a number from ${el.min} to ${el.max}`);
  return ok ? n : null;
}

document.addEventListener("input", e => {
  const el = e.target, c = current();
  if (el.dataset.text) {
    const [a, b] = el.dataset.text.split(".");
    if (b) c[a][b] = el.value; else c[a] = el.value;
  } else if (el.dataset.num) setNumber(el.dataset.num, readNumber(el));
  else if (el.dataset.custom) {
    const key = el.dataset.custom;
    if (el.tagName === "SELECT") c.custom[key] = key === "cls" ? Number(el.value) : el.value;
    else { const n = readNumber(el); if (n != null) c.custom[key] = n; }
  } else if (el.dataset.warp != null) c.warp = readNumber(el) ?? 0;
  else return;
  refreshLive();
});

document.addEventListener("change", async e => {
  if (e.target.id !== "tables-file") return;
  try {
    const data = JSON.parse(await e.target.files[0].text());
    const list = k => { const l = data[k]; if (!Array.isArray(l) || l.length !== 100 || !l.every(x => typeof x === "string")) throw new Error(k); return l; };
    state.tables = { trinket: list("trinkets"), patch: list("patches") };
    for (const k of ["trinket", "patch"]) if (state.character[k].n != null && !state.character[k].text) setNumber(k, state.character[k].n);
    render(); say("Lists loaded");
  } catch {
    alert('That file did not work. It should be JSON with two lists of 100 entries, named "trinkets" and "patches".');
    e.target.value = "";
  }
});

document.addEventListener("toggle", e => {
  const g = e.target.dataset?.group;
  if (g) e.target.open ? openGroups.add(g) : openGroups.delete(g);
}, true);

render();
