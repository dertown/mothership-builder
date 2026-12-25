"use strict";
// Draws the character sheet PDF. Values that change in play are fillable fields.

const twoDigits = n => String(n).padStart(2, "0");
const keepsake = k => k.text || (k.n == null ? "" : `No. ${twoDigits(k.n)}`);
const withQty = i => i.qty > 1 ? `${i.name} x${i.qty}` : i.name;
const capital = s => s[0].toUpperCase() + s.slice(1);

/** Building blocks shared by the character and ship sheets. */
function sheetTools(pdf) {
  const heading = (str, x, y, w) => { pdf.rect(x, y, w, 14, { fill: 0 }); pdf.text(str, x + 5, y + 10.2, 8.5, { bold: true, gray: 1 }); return y + 14; };
  const labelled = (label, name, x, y, w, h, value, opts) => {
    pdf.text(label, x, y + 6, 6.5, { bold: true, gray: 0.35 });
    pdf.rect(x, y + 9, w, h, { stroke: 0 });
    pdf.field(name, x, y + 9, w, h, value, opts);
  };
  const footer = () => pdf.text("Unofficial fan-made sheet for Mothership 1e. Not affiliated with Tuesday Knight Games.", 306, 770, 6.5, { gray: 0.4, align: "center" });
  /** Pages of name and description pairs. */
  const reference = (title, owner, notes) => {
    if (!notes.length) return;
    const start = () => {
      pdf.addPage();
      pdf.rect(36, 32, 540, 26, { fill: 0 });
      pdf.text(title, 46, 50, 14, { bold: true, gray: 1 });
      pdf.text(owner, 566, 50, 11, { gray: 1, align: "right", maxWidth: 300 });
      footer();
      return 72;
    };
    let y = start();
    for (const [name, desc] of notes) {
      const h = Math.max(wrapText(desc, 9.5, 370).length, wrapText(name, 9.5, 155, true).length) * 9.5 * 1.25;
      if (y + h > 752) y = start();
      pdf.paragraph(name, 36, y, 155, 9.5, { bold: true });
      pdf.paragraph(desc.trim(), 206, y, 370, 9.5);
      y += h + 5;
      pdf.line(36, y, 576, y, { gray: 0.75, width: 0.5 });
      y += 7;
    }
  };
  return { heading, labelled, footer, reference };
}

function drawSkillMap(pdf, owned, x, y, w) {
  const step = 11.8, colX = [x, x + w * 0.375, x + w * 0.75], size = 8, open = trainable(owned);
  const at = s => ({ x: colX[SKILL_POS[s].col], y: y + 13 + SKILL_POS[s].row * step });
  const end = s => at(s).x + 12 + textWidth(s, size, owned.includes(s)) + 3;
  RANKS.forEach((r, i) => pdf.text(`${r.toUpperCase()} +${RANK_BONUS[r]}`, colX[i], y + 8, 7.5, { bold: true }));
  const lit = ([a, b]) => owned.includes(a) && owned.includes(b);
  for (const link of [...SKILL_LINKS].sort((p, q) => lit(p) - lit(q))) {
    const [a, b] = link, x1 = end(a), x2 = at(b).x - 2, on = lit(link);
    pdf.curve(x1, at(a).y + 4, x2, at(b).y + 4, { gray: on ? 0 : 0.6, width: on ? 1.6 : 0.5 });
  }
  for (const s of Object.keys(SKILLS)) {
    const p = at(s), has = owned.includes(s);
    if (open.includes(s)) pdf.rect(p.x + 10, p.y - 1, textWidth(s, size) + 4, 10, { fill: 0.87 });
    pdf.rect(p.x, p.y, 8, 8, { stroke: 0, line: 0.7 });
    pdf.checkbox(`Skill: ${s}`, p.x, p.y, 8, has);
    pdf.text(s, p.x + 12, p.y + 6.9, size, { bold: has });
  }
  return y + 13 + MAP_ROWS * step;
}

function buildSheet(c) {
  const d = derive(c), pdf = new PdfDoc(`${c.name.trim() || "Unnamed"} - Mothership character`);
  const L = 36, W = 540, R = L + W, colW = 262, X2 = R - colW;
  const { heading, labelled, footer, reference } = sheetTools(pdf);

  // Header
  pdf.rect(L, 32, W, 34, { fill: 0 });
  pdf.text("CHARACTER PROFILE", L + 10, 55, 18, { bold: true, gray: 1 });
  pdf.text((c.cls ?? "").toUpperCase(), R - 10, 55, 18, { bold: true, gray: 1, align: "right" });

  // Left column
  let y = 74;
  labelled("NAME", "Name", L, y, colW, 20, c.name, { size: 13, bold: true });
  y += 33;
  labelled("PRONOUNS", "Pronouns", L, y, 84, 16, c.pronouns);
  labelled("PLAYER", "Player", L + 90, y, 112, 16, c.player);
  labelled("HIGH SCORE", "High Score", L + 208, y, 54, 16, "0", { align: "center" });
  y += 34;
  const numbers = (keys, x, w, gap) => keys.forEach((k, i) => {
    const bx = x + i * (w + gap);
    pdf.rect(bx, y, w, 27, { stroke: 0, line: 1.4 });
    pdf.field(capital(k), bx, y, w, 27, d.values[k] ?? "", { size: 17, bold: true, align: "center" });
    pdf.text(k.toUpperCase(), bx + w / 2, y + 35, 6.8, { bold: true, align: "center" });
  });
  y = heading("STATS", L, y, colW) + 5; numbers(STATS, L, 61, 6);
  y = heading("SAVES", L, y + 41, colW) + 5; numbers(SAVES, L, 83.3, 6);
  y = heading("CONDITION", L, y + 41, colW) + 5;
  [["HEALTH", "Current", d.maxHealth, "Maximum", d.maxHealth], ["WOUNDS", "Current", d.maxWounds == null ? "" : 0, "Maximum", d.maxWounds], ["STRESS", "Current", 2, "Minimum", 2]]
    .forEach(([label, aName, a, bName, b], i) => {
      const x = L + i * 89.3, w = 83.3;
      pdf.text(label, x + w / 2, y + 7, 7.5, { bold: true, align: "center" });
      pdf.rect(x, y + 10, w, 24, { stroke: 0, line: 1.4 });
      pdf.line(x + w / 2, y + 10, x + w / 2, y + 34);
      pdf.field(`${capital(label.toLowerCase())} ${aName}`, x, y + 10, w / 2, 24, a ?? "", { size: 14, bold: true, align: "center" });
      pdf.field(`${capital(label.toLowerCase())} ${bName}`, x + w / 2, y + 10, w / 2, 24, b ?? "", { size: 14, bold: true, align: "center" });
      pdf.text(aName, x + w / 4, y + 41, 6, { gray: 0.35, align: "center" });
      pdf.text(bName, x + w * 0.75, y + 41, 6, { gray: 0.35, align: "center" });
    });
  y = heading("TRAUMA RESPONSE", L, y + 48, colW) + 4;
  pdf.paragraph(d.trauma, L + 2, y, colW - 4, 8.5);
  y = heading("ARMOR", L, y + 26, colW) + 4;
  const armor = d.armors[0];
  labelled("WORN", "Armor", L, y, 118, 16, armor?.name ?? "", { size: 9 });
  [["AP", armor?.ap], ["DR", armor?.dr], ["O2 HRS", armor?.oxygen], ["SPEED", armor?.speed]].forEach(([l, v], i) =>
    labelled(l, `Armor ${l}`, L + 124 + i * 35.5, y, 31.5, 16, v ?? "", { size: 9, align: "center" }));
  y = heading("PERSONAL EFFECTS", L, y + 31, colW) + 4;
  labelled("TRINKET", "Trinket", L, y, colW, 16, keepsake(c.trinket), { size: 9 });
  y += 28;
  labelled("PATCH", "Patch", L, y, 176, 16, keepsake(c.patch), { size: 9 });
  labelled("CREDITS", "Credits", L + 182, y, 80, 16, d.credits == null ? "" : `${d.credits}cr`, { size: 10, bold: true, align: "right" });
  const leftEnd = y + 25;

  // Right column: two lines for each weapon
  y = heading("WEAPONS", X2, 74, colW) + 3;
  const ROWS = 4;
  for (let i = 0; i < ROWS; i++, y += 31) {
    const w = d.weapons[i];
    const cell = (label, x, row, width, value, bold) => {
      const cy = y + row * 14;
      pdf.rect(x, cy, width, 14, { stroke: 0.55, line: 0.5 });
      pdf.text(label, x + 3, cy + 9, 5, { gray: 0.4 });
      const lw = textWidth(label, 5) + 3;
      pdf.field(`Weapon ${i + 1} ${label.toLowerCase()}`, x + lw, cy, width - lw, 14, w ? value(w) : "", { size: 8.5, bold });
    };
    cell("NAME", X2, 0, 150, withQty, true); cell("DAMAGE", X2 + 150, 0, 112, v => v.damage, true);
    cell("RANGE", X2, 1, 62, v => v.range); cell("SHOTS", X2 + 62, 1, 88, v => v.ammo); cell("WOUND", X2 + 150, 1, 112, v => v.wound);
  }
  const carried = [...d.weapons.slice(ROWS), ...d.gear, ...d.armors.slice(1)].map(withQty);
  const box = (title, name, h, value) => {
    y = heading(title, X2, y, colW);
    pdf.rect(X2, y, colW, h, { stroke: 0 }); pdf.field(name, X2, y, colW, h, value, { size: 9.5, multiline: true });
    y += h + 6;
  };
  y += 3;
  box("EQUIPMENT", "Equipment", 92, carried.join(", "));
  box("CONDITIONS", "Conditions", 42, "");
  box("NOTES", "Notes", leftEnd - y - 14, c.notes);

  // Skill map
  y = heading("SKILL MAP", L, leftEnd + 7, W);
  pdf.text("Follow a line to see what a Skill unlocks. You need only one line in. Shaded: open to train now.", R - 5, y - 4.2, 7, { gray: 1, align: "right" });
  y = drawSkillMap(pdf, d.skills, L, y + 2, W) + 1;
  labelled("SKILL TRAINING IN PROGRESS", "Training", L, y, 270, 15, "", { size: 9 });
  labelled("TIME REMAINING", "Training Time", L + 276, y, 110, 15, "", { size: 9 });
  pdf.text("Trained: 2 years, 10,000cr", L + 394, y + 8, 7, { gray: 0.3 });
  pdf.text("Expert: 4 years, 50,000cr", L + 394, y + 16.5, 7, { gray: 0.3 });
  pdf.text("Master: 6 years, 200,000cr", L + 394, y + 25, 7, { gray: 0.3 });
  footer();

  // Gear reference
  const notes = [
    ...d.weapons.map(w => [withQty(w), `${w.damage} damage, ${w.range} range${w.ammo ? `, ${w.ammo} shots` : ""}. Wound: ${w.wound}. ${w.desc}`]),
    ...d.armors.map(a => [withQty(a), `AP ${a.ap}${a.dr ? `, DR ${a.dr}` : ""}${a.oxygen ? `, ${a.oxygen}h oxygen` : ""}${a.speed === "Normal" ? "" : `, Speed ${a.speed}`}. ${a.desc}`]),
    ...d.gear.filter(g => g.desc).map(g => [withQty(g), g.desc])
  ];
  reference("GEAR REFERENCE", c.name.trim(), notes);
  return pdf.build();
}
