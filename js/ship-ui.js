"use strict";
// Pages of the ship builder.

const priceTag = kcr => kcr ? money(kcr) : "included";
const custNum = (key, label, value, min, max) => `<label class="text"><span>${label}</span><input id="c-${key}" data-custom="${key}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${value}"></label>`;
const needShip = title => `<div class="intro"><h2 tabindex="-1">${title}</h2><p>Choose a ship first.</p>${button("step", 0, "Choose a ship", { cls: "pill" })}</div>`;
const meter = (used, max, label) => `<span class="tag ${used > max ? "bad" : ""}">${used} of ${max} ${label}</span>`;

const SHIP = {
  steps: ["Ship", "Weapons", "Upgrades", "Craft", "Details", "Manifest"],
  missing: missingShip, file: s => `${s.name.trim() || "ship"} - Mothership manifest`, pdf: buildManifest,

  render(s, tables, character) {
    const d = deriveShip(s), base = shipBase(s);
    const bill = d ? `<p class="hint">Refits so far: <strong>${d.refit ? money(d.refit) : "none"}</strong>. Prices are for a Class-${ROMAN[base.cls]} ship.</p>` : "";
    return [
      () => `<div class="intro"><h2 tabindex="-1">Choose a ship</h2><p>Start from a ship in the Shipbreaker's Toolkit, then refit it. Choosing another ship resets weapons, upgrades and craft.</p>${button("random", "", "Pick a random ship", { cls: "pill" })}</div>
        <div class="cards">${Object.entries(SHIPS).map(([n, b]) => `<button type="button" class="card" data-act="ship" data-arg="${n}" aria-pressed="${s.type === n}"><b>${n}</b><span class="fact">${b.model} · J${b.jump}C-${ROMAN[b.cls]} · ${money(b.price)}</span><span>${b.desc}</span><span class="small-text">Thrusters ${b.thrusters} · Battle ${b.battle} · Systems ${b.systems}<br>Hardpoints ${b.hardpoints} · Upgrades ${b.slots} · Crew ${b.crew}</span></button>`).join("")}
        <button type="button" class="card" data-act="ship" data-arg="${CUSTOM}" aria-pressed="${s.type === CUSTOM}"><b>${CUSTOM}</b><span>Set every number yourself, for a ship from another module or your Warden.</span></button></div>
        ${s.type === CUSTOM ? `<section class="panel form"><h3>Custom ship</h3>${textInput("custom.model", "Make and model", s.custom.model)}<div class="grid-form">
          <label class="text"><span>Class</span><select id="c-cls" data-custom="cls">${ROMAN.slice(1, 6).map((r, i) => `<option value="${i + 1}"${s.custom.cls === i + 1 ? " selected" : ""}>Class-${r}</option>`).join("")}</select></label>
          ${custNum("jump", "Jump rating", s.custom.jump, 0, 9)}${custNum("thrusters", "Thrusters", s.custom.thrusters, 0, 99)}${custNum("battle", "Battle (without weapons)", s.custom.battle, 0, 99)}${custNum("systems", "Systems", s.custom.systems, 0, 99)}${custNum("hull", "Hull", s.custom.hull, 0, 9)}${custNum("crew", "Crew capacity", s.custom.crew, 0, 99999)}${custNum("cryo", "Cryopods", s.custom.cryo, 0, 99999)}${custNum("fuel", "Fuel capacity", s.custom.fuel, 0, 999)}${custNum("pods", "Escape pods", s.custom.pods, 0, 9999)}${custNum("hardpoints", "Hardpoints", s.custom.hardpoints, 0, 20)}${custNum("slots", "Upgrade slots", s.custom.slots, 0, 30)}${custNum("price", "Price in kcr", s.custom.price, 0, 99999999)}
          <label class="text"><span>Base Megadamage</span><select id="c-mdmg" data-custom="mdmg">${MDMG_STEPS.map(m => `<option${s.custom.mdmg === m ? " selected" : ""}>${m}</option>`).join("")}</select></label></div></section>` : ""}`,
      () => !d ? needShip("Fit weapons") : `<div class="intro"><h2 tabindex="-1">Fit weapons</h2><p>Each weapon uses one Hardpoint and adds to Battle. Installing one takes 2 weeks in port.</p><div class="row">${meter(d.weaponCount, d.hardpoints, "Hardpoints used")}<span class="tag">Battle ${d.battle}</span><span class="tag">Megadamage ${d.mdmg}</span></div>${bill}</div>
        <section class="panel"><ul class="shop">${Object.entries(SHIP_WEAPONS).map(([n, w]) => `<li><span><b>${n}</b><span class="fact">Battle +${w[0]} · ${priceTag(nextPrice(s, "weapons", n))}</span><span class="small-text">${w[2]}</span></span>${stepper("weapons", n, s.weapons[n] ?? 0, { canAdd: d.weaponCount < d.hardpoints })}</li>`).join("")}</ul></section>
        ${d.weaponCount >= d.hardpoints ? `<p class="hint">All Hardpoints are in use. The Hardpoint upgrade adds another.</p>` : ""}`,
      () => {
        if (!d) return needShip("Add upgrades");
        const list = size => `<section class="panel"><h3>${size} upgrades</h3><ul class="shop">${Object.entries(SHIP_UPGRADES).filter(([, u]) => u[0] === size).map(([n, u]) => {
          const have = s.upgrades[n] ?? 0, atMax = have >= Math.max(u[4] ?? 1, base.upgrades?.[n] ?? 0);
          const useless = (n === "Increased MDMG Output" && !have && base.mdmg === "1d10") || (/^Jump-\d/.test(n) && !have && d.jump >= Number(n[5]));
          // Expanded Frame takes a slot but opens five, so it always fits.
          const canAdd = !atMax && !useless && (d.upgradeCount < d.slots || n === "Expanded Frame");
          return `<li><span><b>${n}</b><span class="fact">${useless ? "The ship already has this" : atMax ? "Installed" : `${priceTag(nextPrice(s, "upgrades", n))} · ${u[2]}`}</span><span class="small-text">${u[3]}</span></span>${stepper("upgrades", n, have, { canAdd })}</li>`;
        }).join("")}</ul></section>`;
        return `<div class="intro"><h2 tabindex="-1">Add upgrades</h2><p>Each upgrade uses one slot and needs an X, B or A-Class port.</p><div class="row">${meter(d.upgradeCount, d.slots, "slots used")}</div>${bill}</div><div class="two-panels">${list("Minor")}${list("Major")}</div>`;
      },
      () => !d ? needShip("Add small craft") : `<div class="intro"><h2 tabindex="-1">Add small craft</h2><p>Each Hangar/Dronebay holds four craft. Escape pods and landers don't need a hangar.</p><div class="row">${meter(d.berthed, d.berths, "berths used")}<span class="tag">${d.pods} escape pods</span></div></div>
        <section class="panel"><ul class="shop">${Object.entries(SMALL_CRAFT).map(([n, k]) => `<li><span><b>${n}</b><span class="fact">${priceTag(nextPrice(s, "craft", n))}${k[2] ? " · needs a berth" : ""}</span><span class="small-text">${k[1]}</span></span>${stepper("craft", n, s.craft[n] ?? 0, { canAdd: !k[2] || d.berthed < d.berths })}</li>`).join("")}</ul></section>
        ${d.berthed >= d.berths ? `<p class="hint">No free berths. The Hangar/Dronebay upgrade adds four.</p>` : ""}`,
      () => {
        const name = character.name.trim(), aboard = [s.captain, ...s.crew.split("\n")].some(l => l.includes(name));
        return `<div class="intro"><h2 tabindex="-1">Name and crew</h2></div><section class="panel form">
          <div class="with-button">${textInput("name", "Ship name", s.name)}${button("randomName", "", "Suggest", { cls: "pill ghost" })}</div>
          <div class="two">${textInput("captain", "Captain", s.captain)}<label class="text"><span>Warp Cores</span><input id="n-warp" data-warp type="number" inputmode="numeric" min="0" max="99" value="${s.warp}"></label></div>
          ${textInput("crew", "Crew, one per line", s.crew, { area: 4 })}${name && !aboard ? button("addCrew", "", `Add ${esc(name)} to the crew`, { cls: "pill ghost" }) : ""}
          <div class="two">${textInput("cargo", "Cargo", s.cargo, { area: 3 })}${textInput("decks", "Decks and modules, one per line", s.decks, { area: 3, hint: "The PDF has a grid beside this for drawing the deckplan." })}</div>
          <div class="two">${textInput("minor", "Minor repairs needed", s.minor, { area: 2 })}${textInput("major", "Major repairs needed", s.major, { area: 2 })}</div>
          ${textInput("notes", "Notes", s.notes, { area: 3 })}</section>`;
      },
      () => `<div class="intro"><h2 tabindex="-1">Ship manifest</h2><p>The PDF has fillable boxes, a Megadamage tracker and a grid for the deckplan.</p>
          <div class="row">${button("download", "", "Download PDF", { cls: "pill big" })}${button("reset", "", "Start over", { cls: "pill ghost" })}</div>${printNote(s.name + s.captain + s.crew + s.cargo + s.decks + s.minor + s.major + s.notes + s.custom.model)}</div>
          ${todoList(missingShip(s))}${d ? manifestHtml(s, d) : ""}`
    ][s.step]();
  }
};

function manifestHtml(s, d) {
  const items = (kind, desc, empty) => {
    const rows = Object.entries(s[kind]).map(([n, q]) => `<li><b>${n}${q > 1 ? ` x${q}` : ""}</b><span class="small-text">${desc(n)}</span></li>`).join("");
    return rows ? `<ul class="gear">${rows}</ul>` : `<p class="hint">${empty}</p>`;
  };
  return `<article class="sheet"><section class="id-panel"><div><small>Ship identifier</small><b>${show(s.name)}</b></div><div><small>Type</small><b>${d.type}</b></div><div><small>Captain</small><b>${show(s.captain)}</b></div><div><small>Rating</small><b>${d.rating}</b></div></section>
    <section class="panel"><h3>Stats and Saves</h3><div class="stats">${["thrusters", "battle", "systems"].map(k => circle(k, k, d[k])).join("")}</div></section>
    <section class="panel"><h3>Status report</h3><div class="pairs">${pairPill("Fuel", d.fuel, "Current", d.fuel, "Maximum")}${pairPill("Hull", d.hull, "Current", d.hull, "Maximum")}${pairPill("Megadamage", d.baseMdmg, "Base", d.mdmg, "Total")}</div>
      <p class="facts"><span><b>${d.crew}</b> crew capacity</span><span><b>${d.cryo}</b> cryopods</span><span><b>${d.pods}</b> escape pods${d.podNote ? ` (${d.podNote})` : ""}</span><span><b>${s.warp}</b> Warp Cores</span></p></section>
    <div class="two-panels"><section class="panel"><h3>Weapons <small>${d.weaponCount} of ${d.hardpoints}</small></h3>${items("weapons", n => `Battle +${SHIP_WEAPONS[n][0]}. ${SHIP_WEAPONS[n][2]}`, "None. Without a weapon the ship deals no Megadamage.")}<h3>Small craft <small>${d.berthed} of ${d.berths} berths</small></h3>${items("craft", n => SMALL_CRAFT[n][1], "None.")}</section>
    <section class="panel"><h3>Upgrades <small>${d.upgradeCount} of ${d.slots}</small></h3>${items("upgrades", n => SHIP_UPGRADES[n][3], "None.")}</section></div>
    <section class="panel"><h3>Cost</h3><p>${money(d.price)} as sold${d.refit ? `, plus ${money(d.refit)} of refits: <strong>${money(d.price + d.refit)}</strong>` : ""}.</p>${d.notes ? `<p>${d.notes}</p>` : ""}</section></article>`;
}
