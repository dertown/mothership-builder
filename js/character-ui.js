"use strict";
// Pages of the character wizard. Each step returns HTML; app.js handles clicks and typing.

const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
const show = v => v == null || v === "" ? "–" : esc(v);
const button = (act, arg, label, { cls = "", pressed, disabled, title, aria } = {}) =>
  `<button type="button" class="${cls}" data-act="${act}" data-arg="${esc(arg)}"${pressed == null ? "" : ` aria-pressed="${pressed}"`}${disabled ? " disabled" : ""}${title ? ` title="${esc(title)}"` : ""}${aria ? ` aria-label="${esc(aria)}"` : ""}>${label}</button>`;
const circle = (label, key, value) => `<div class="stat"><span class="ring" data-out="${key}">${show(value)}</span><span class="stat-name">${label}</span></div>`;
const pairPill = (label, a, aName, b, bName) => `<div class="pair"><span class="pair-label">${label}</span><span class="pair-pill"><b>${show(a)}</b><i aria-hidden="true"></i><b>${show(b)}</b></span><span class="pair-names"><small>${aName}</small><small>${bName}</small></span></div>`;
const textInput = (key, label, value, { hint = "", area = 0, placeholder = "" } = {}) => `<label class="text"><span>${label}</span>${area
  ? `<textarea id="f-${key}" data-text="${key}" rows="${area}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
  : `<input id="f-${key}" data-text="${key}" type="text" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off">`}${hint ? `<small>${hint}</small>` : ""}</label>`;
const diceInput = (key, kind, label, value) => `<input id="n-${key}" class="ring-input" data-num="${key}" data-kind="${kind}" type="number" inputmode="numeric" min="${LIMITS[kind][0]}" max="${LIMITS[kind][1]}" value="${value ?? ""}" aria-label="${label}, ${LIMITS[kind][0]} to ${LIMITS[kind][1]}" placeholder="–">`;
const todoList = items => items.length
  ? `<section class="panel"><h3>Still to do</h3><ul class="todo">${items.map(m => `<li>${button("step", m.step, esc(m.text), { cls: "link" })}</li>`).join("")}</ul><p class="hint">You can download now and fill the gaps by hand.</p></section>` : "";
const printNote = text => canPrint(text) ? "" : `<p class="error">Some letters in the text can't be drawn by the PDF's built-in fonts and will show as "?".</p>`;

function skillMapHtml(owned, chosen, cls, live) {
  const given = CLASSES[cls]?.skills ?? [], rowPct = 100 / MAP_ROWS, colPct = [0, 36, 72], width = 28;
  const y = s => (SKILL_POS[s].row + 0.5) * rowPct, open = trainable(owned);
  const lines = SKILL_LINKS.map(([a, b]) => {
    const x1 = colPct[SKILL_POS[a].col] + width, x2 = colPct[SKILL_POS[b].col], m = (x1 + x2) / 2;
    const on = owned.includes(a) && owned.includes(b);
    return [on, `<path class="${on ? "on" : ""}" d="M${x1} ${y(a)}C${m} ${y(a)} ${m} ${y(b)} ${x2} ${y(b)}"/>`];
  }).sort((p, q) => p[0] - q[0]).map(l => l[1]).join("");
  const nodes = Object.keys(SKILL_POS).map(s => {
    const { col, row } = SKILL_POS[s], has = owned.includes(s), needs = SKILLS[s][1];
    const can = live && cls && !given.includes(s) && (chosen.includes(s) || canAddSkill(cls, chosen, s));
    const style = `left:${colPct[col]}%;top:${row * rowPct}%;width:${width}%;height:${rowPct}%`;
    const tip = `${SKILLS[s][2]}${needs.length ? ` Needs one of: ${needs.join(", ")}.` : ""}`;
    const state = has ? "has" : live ? (can ? "can" : "no") : open.includes(s) ? "open" : "no";
    return `<div class="node ${state}" style="${style}">${live
      ? button("skill", s, s, { pressed: has, disabled: !can, title: tip })
      : `<span title="${esc(tip)}">${s}${has ? `<span class="sr"> (known)</span>` : ""}</span>`}</div>`;
  }).join("");
  return `<div class="map-scroll" tabindex="0" role="group" aria-label="Skill map"><div class="map">
    <div class="map-heads">${RANKS.map(r => `<b>${r} <span>+${RANK_BONUS[r]}</span></b>`).join("")}</div>
    <div class="map-body"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nodes}</div></div></div>`;
}

const CHARACTER = {
  steps: ["Stats", "Class", "Health", "Skills", "Gear", "Details", "Sheet"],
  missing, file: c => `${c.name.trim() || "character"} - Mothership`, pdf: buildSheet,

  render(c, tables) {
    const d = derive(c);
    return [
      () => {
        const row = (keys, kind) => `<div class="stats">${keys.map(k => `<div class="stat">${diceInput(k, kind, capital(k), c.rolls[k])}<span class="stat-name">${k}</span>${button("roll", k, "Roll", { cls: "small", aria: `Roll ${k}` })}</div>`).join("")}</div>`;
        return `<div class="intro"><h2 tabindex="-1">Roll Stats and Saves</h2><p>Roll here, or type in the totals from your own dice. Class bonuses are added in the next step.</p>
          <div class="row">${button("rollAll", "", "Roll all seven", { cls: "pill" })}${button("random", "", "Make me a random character", { cls: "pill ghost" })}</div></div>
          <section class="panel"><h3>Stats <small>2d10 + 25</small></h3>${row(STATS, "stat")}</section>
          <section class="panel"><h3>Saves <small>2d10 + 10</small></h3>${row(SAVES, "save")}</section>`;
      },
      () => {
        const pick = c.cls && CLASSES[c.cls].pick;
        return `<div class="intro"><h2 tabindex="-1">Choose a class</h2><p>Changing class later clears your Skills and Loadout.</p></div>
          <div class="cards by-two">${Object.entries(CLASSES).map(([n, k]) => `<button type="button" class="card" data-act="class" data-arg="${n}" aria-pressed="${c.cls === n}"><b>${n}</b><span>${k.desc}</span><span class="fact">${k.changes}</span><span class="small-text"><strong>Trauma Response:</strong> ${k.trauma}</span></button>`).join("")}</div>
          ${pick ? `<section class="panel"><h3>${pick > 0 ? "Which Stat gets +5?" : "Which Stat takes −10?"}</h3><div class="row">${STATS.map(s => button("pick", s, capital(s), { cls: "pill ghost", pressed: c.statPick === s })).join("")}</div></section>` : ""}
          <section class="panel"><h3>${c.cls ? `Totals as ${c.cls === "Android" ? "an" : "a"} ${c.cls}` : "Your rolls"}</h3><div class="stats seven">${[...STATS, ...SAVES].map(k => circle(k, k, d.values[k])).join("")}</div></section>`;
      },
      () => `<div class="intro"><h2 tabindex="-1">Roll Health</h2><p>Roll 1d10 and add 10. That is your Maximum Health, and you start with all of it.</p></div>
        <section class="panel"><h3>Health <small>1d10 + 10</small></h3><div class="stats one"><div class="stat">${diceInput("health", "health", "Health die", c.health)}<span class="stat-name">d10 result</span>${button("roll", "health", "Roll", { cls: "small", aria: "Roll Health" })}</div></div></section>
        <section class="panel" id="live-status">${statusHtml(d)}</section>`,
      () => {
        if (!c.cls) return `<div class="intro"><h2 tabindex="-1">Choose Skills</h2><p>Your class decides which Skills you start with, so choose that first.</p>${button("step", 1, "Choose a class", { cls: "pill" })}</div>`;
        const cls = CLASSES[c.cls], done = skillsComplete(c.cls, c.skills);
        return `<div class="intro"><h2 tabindex="-1">Choose Skills</h2><p>${cls.skills.length ? `A ${c.cls} starts with ${cls.skills.join(", ")}. Choose` : `A ${c.cls} chooses`} <strong>${cls.bonus}</strong>. Follow a line to see what leads where. Only the Skills you can still take are clickable.</p>
          <div class="row"><span class="tag ${done ? "ok" : ""}">${done ? "All Skills chosen" : `${c.skills.length} chosen, more to pick`}</span>${c.skills.length ? button("clearSkills", "", "Clear my choices", { cls: "pill ghost" }) : ""}</div></div>
          <section class="panel">${skillMapHtml(d.skills, c.skills, c.cls, true)}</section>`;
      },
      () => gearHtml(c, d, tables),
      () => `<div class="intro"><h2 tabindex="-1">Who are they?</h2></div><section class="panel form">
          <div class="with-button">${textInput("name", "Character name", c.name)}${button("randomName", "", "Suggest", { cls: "pill ghost" })}</div>
          <div class="two">${textInput("pronouns", "Pronouns", c.pronouns)}${textInput("player", "Player name", c.player)}</div>
          ${textInput("notes", "Notes", c.notes, { area: 5, placeholder: "Debts, family, why they took this job" })}</section>`,
      () => `<div class="intro"><h2 tabindex="-1">Character sheet</h2><p>The PDF has fillable boxes, so you can track Health, Stress and Skills on screen or print it.</p>
          <div class="row">${button("download", "", "Download PDF", { cls: "pill big" })}${button("reset", "", "Start over", { cls: "pill ghost" })}</div>${printNote(c.name + c.pronouns + c.player + c.notes + c.trinket.text + c.patch.text)}</div>
          ${todoList(missing(c))}${characterSheetHtml(c, d)}`
    ][c.step]();
  }
};

const statusHtml = d => `<h3>Status report</h3><div class="pairs">${pairPill("Health", d.maxHealth, "Current", d.maxHealth, "Maximum")}${pairPill("Wounds", 0, "Current", d.maxWounds, "Maximum")}${pairPill("Stress", 2, "Current", 2, "Minimum")}</div><p class="trauma"><strong>Trauma Response</strong> ${d.trauma ? esc(d.trauma) : "Choose a class to see this."}</p>`;

function gearRows(d) {
  const line = (name, facts, desc) => `<li><b>${esc(name)}</b>${facts ? `<span class="fact">${esc(facts)}</span>` : ""}${desc ? `<span class="small-text">${esc(desc)}</span>` : ""}</li>`;
  return [
    ...d.weapons.map(w => line(withQty(w), [`${w.damage} damage`, w.range, w.ammo && `${w.ammo} shots`, w.wound].filter(Boolean).join(" · "), w.desc)),
    ...d.armors.map(a => line(withQty(a), [`AP ${a.ap}`, a.dr && `DR ${a.dr}`, a.oxygen && `${a.oxygen}h oxygen`, a.speed !== "Normal" && `Speed ${a.speed}`].filter(Boolean).join(" · "), a.desc)),
    ...d.gear.map(g => line(withQty(g), "", g.desc))
  ].join("");
}

const stepper = (kind, name, qty, { canAdd = true } = {}) => `<span class="stepper">${button("less", `${kind}|${name}`, "−", { disabled: !qty, aria: `Remove one ${name}` })}<b>${qty}</b>${button("more", `${kind}|${name}`, "+", { disabled: !canAdd, aria: `Add one ${name}` })}</span>`;

function gearHtml(c, d, tables) {
  const shop = c.kit === "shop";
  const keep = kind => {
    const k = c[kind], label = capital(kind);
    return `<div class="keepsake"><div class="stat">${diceInput(kind, "d100", `${label} number`, k.n)}<span class="stat-name">${label}</span>${button("roll", kind, "Roll", { cls: "small", aria: `Roll ${kind}` })}</div>
      ${textInput(`${kind}.text`, `What the ${kind} is`, k.text, { hint: tables?.[kind] ? "Filled in from your list." : `Look the number up in the Player's Survival Guide, p.${kind === "trinket" ? 8 : 9}.` })}</div>`;
  };
  let kit;
  if (shop) {
    const group = (title, names, facts) => `<details data-group="${title}"${openGroups.has(title) ? " open" : ""}><summary>${title}</summary><ul class="shop">${names.map(n => `<li><span><b>${n}</b><span class="fact">${[facts(n), `${priceOf(n).toLocaleString("en-US")}cr`].filter(Boolean).join(" · ")}</span></span>${stepper("cart", n, c.cart[n] ?? 0)}</li>`).join("")}</ul></details>`;
    kit = `<section class="panel"><h3>Shop</h3><p class="budget ${d.credits < 0 ? "error" : ""}">${d.credits == null ? "Roll your credits first to see what you can afford." : d.credits < 0 ? `You are ${(-d.credits).toLocaleString("en-US")}cr over budget.` : `${d.credits.toLocaleString("en-US")}cr left to spend.`}</p>
      ${group("Weapons", ["Ammo", ...Object.keys(WEAPONS).filter(w => w !== "Unarmed")], n => WEAPONS[n] ? `${WEAPONS[n][0]} damage · ${WEAPONS[n][1]}` : "One magazine or container")}
      ${group("Armor", Object.keys(ARMOR), n => `AP ${ARMOR[n][0]}${ARMOR[n][1] ? ` · DR ${ARMOR[n][1]}` : ""}`)}
      ${group("Equipment", Object.keys(EQUIPMENT), () => "")}</section>`;
  } else {
    kit = `<section class="panel"><h3>${c.cls ?? ""} Loadout <small>1d10</small></h3>${c.cls
      ? `<div class="stats one"><div class="stat">${diceInput("loadout", "loadout", "Loadout number", c.loadout)}<span class="stat-name">d10 result</span>${button("roll", "loadout", "Roll", { cls: "small", aria: "Roll Loadout" })}</div></div>`
      : `<p>Loadouts depend on your class.</p>${button("step", 1, "Choose a class", { cls: "pill" })}`}</section>`;
  }
  const rows = gearRows(d);
  return `<div class="intro"><h2 tabindex="-1">Get your gear</h2><div class="row" role="group" aria-label="How to get gear">${button("kit", "loadout", "Roll a Loadout", { cls: "pill ghost", pressed: !shop })}${button("kit", "shop", "Buy gear instead", { cls: "pill ghost", pressed: shop })}</div></div>
    ${shop ? "" : `<div class="two-panels">`}<section class="panel"><h3>Credits <small>2d10 × ${shop ? 100 : 10}</small></h3><div class="stats one"><div class="stat">${diceInput("credits", "credits", "2d10 total", c.credits)}<span class="stat-name">2d10 total</span>${button("roll", "credits", "Roll", { cls: "small", aria: "Roll credits" })}</div><p class="big-number"><span data-out="budget">${d.budget == null ? "–" : d.budget.toLocaleString("en-US")}</span> cr</p></div></section>
    ${kit}${shop ? "" : "</div>"}<div id="live-gear">${rows ? `<section class="panel"><h3>You carry</h3><ul class="gear">${rows}</ul></section>` : ""}</div>
    <section class="panel"><h3>Trinket and Patch <small>1d100 each</small></h3><div class="two">${keep("trinket")}${keep("patch")}</div>
      <p class="hint">${tables ? `Your own Trinket and Patch lists are loaded. ${button("dropTables", "", "Remove them", { cls: "link" })}` : `Have the lists as a file? <label class="file">Load Trinket and Patch lists<input type="file" id="tables-file" accept=".json,application/json"></label>`}</p></section>`;
}

function characterSheetHtml(c, d) {
  const armor = d.armors[0], rows = gearRows(d);
  return `<article class="sheet"><section class="id-panel"><div><small>Character name</small><b>${show(c.name)}</b></div><div><small>Class</small><b>${show(c.cls)}</b></div><div><small>Pronouns</small><b>${show(c.pronouns)}</b></div><div><small>High score</small><b>0</b></div></section>
    <section class="panel">${statusHtml(d)}</section>
    <div class="two-panels"><section class="panel"><h3>Stats</h3><div class="stats">${STATS.map(k => circle(k, k, d.values[k])).join("")}</div></section>
    <section class="panel"><h3>Saves</h3><div class="stats">${SAVES.map(k => circle(k, k, d.values[k])).join("")}</div></section></div>
    <section class="panel"><h3>Skill map</h3><p class="hint">Black: known. Outlined: open to train next. Training takes 2 years and 10,000cr for a Trained Skill, 4 years and 50,000cr for Expert, 6 years and 200,000cr for Master.</p>${skillMapHtml(d.skills, c.skills, c.cls, false)}</section>
    <section class="panel"><h3>Gear</h3><p class="facts"><span><b>${armor?.ap ?? 0}</b> Armor Points</span><span><b>${d.credits == null ? "–" : d.credits.toLocaleString("en-US")}</b> credits</span></p>${rows ? `<ul class="gear">${rows}</ul>` : `<p class="hint">Nothing yet.</p>`}
      <p><strong>Trinket:</strong> ${show(keepsake(c.trinket))}<br><strong>Patch:</strong> ${show(keepsake(c.patch))}</p></section>
    ${c.notes ? `<section class="panel"><h3>Notes</h3><p class="pre">${esc(c.notes)}</p></section>` : ""}</article>`;
}
