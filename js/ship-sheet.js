"use strict";
// Draws the ship manifest PDF.

function buildManifest(s) {
  const d = deriveShip(s), pdf = new PdfDoc(`${s.name.trim() || "Unnamed ship"} - Mothership ship manifest`);
  const { heading, labelled, footer, reference } = sheetTools(pdf);
  const L = 36, W = 540, R = L + W, colW = 262, X2 = R - colW;
  const list = o => Object.entries(o).filter(([, q]) => q).map(([n, q]) => q > 1 ? `${n} x${q}` : n);

  pdf.rect(L, 32, W, 34, { fill: 0 });
  pdf.text("SHIP MANIFEST", L + 10, 55, 18, { bold: true, gray: 1 });
  pdf.text(d ? `${d.type} ${d.rating}`.toUpperCase() : "", R - 10, 55, 16, { bold: true, gray: 1, align: "right", maxWidth: 330 });

  let y = 74;
  labelled("SHIP IDENTIFIER", "Ship Identifier", L, y, colW, 20, s.name, { size: 13, bold: true });
  y += 33;
  labelled("CAPTAIN", "Captain", L, y, 128, 16, s.captain);
  labelled("MAKE / MODEL", "Model", L + 134, y, 128, 16, d?.model ?? "", { size: 9 });
  y += 34;

  const single = (label, x, w, value, name = label) => {
    pdf.rect(x, y, w, 26, { stroke: 0, line: 1.4 });
    pdf.field(name, x, y, w, 26, value, { size: 16, bold: true, align: "center" });
    pdf.text(label.toUpperCase(), x + w / 2, y + 34, 6.8, { bold: true, align: "center" });
  };
  const pair = (label, x, a, aName, b, bName) => {
    const w = 83.3;
    pdf.text(label, x + w / 2, y + 7, 7.5, { bold: true, align: "center" });
    pdf.rect(x, y + 10, w, 22, { stroke: 0, line: 1.4 });
    pdf.line(x + w / 2, y + 10, x + w / 2, y + 32);
    pdf.field(`${label} ${aName}`, x, y + 10, w / 2, 22, a, { size: 13, bold: true, align: "center" });
    pdf.field(`${label} ${bName}`, x + w / 2, y + 10, w / 2, 22, b, { size: 13, bold: true, align: "center" });
    pdf.text(aName, x + w / 4, y + 39, 6, { gray: 0.35, align: "center" });
    pdf.text(bName, x + w * 0.75, y + 39, 6, { gray: 0.35, align: "center" });
  };
  const cols = [L, L + 89.3, L + 178.6];
  y = heading("STATS & SAVES", L, y, colW) + 5;
  single("Thrusters", cols[0], 83.3, d?.thrusters ?? ""); single("Battle", cols[1], 83.3, d?.battle ?? ""); single("Systems", cols[2], 83.3, d?.systems ?? "");
  y = heading("STATUS", L, y + 40, colW) + 4;
  const crewCount = s.crew.split("\n").filter(l => l.trim()).length + (s.captain.trim() ? 1 : 0);
  pair("FUEL", cols[0], d?.fuel ?? "", "Current", d?.fuel ?? "", "Maximum");
  pair("CREW", cols[1], crewCount || "", "Current", d?.crew ?? "", "Maximum");
  pair("HULL", cols[2], d?.hull ?? "", "Current", d?.hull ?? "", "Maximum");
  y += 43;
  pair("HARDPOINTS", cols[0], d?.weaponCount ?? "", "Installed", d?.hardpoints ?? "", "Maximum");
  pair("UPGRADES", cols[1], d?.upgradeCount ?? "", "Installed", d?.slots ?? "", "Maximum");
  pair("MEGADAMAGE", cols[2], d?.baseMdmg ?? "", "Base", d?.mdmg ?? "", "Total");
  y += 46;
  [["Warp Cores", s.warp], ["Cryopods", d?.cryo ?? ""], ["Escape Pods", d?.pods ?? ""], ["O2 Remaining", ""]].forEach(([n, v], i) => single(n, L + i * 67, 61, v));

  y = heading("MEGADAMAGE", L, y + 41, colW) + 4;
  MEGADAMAGE.forEach(([name, effect], i) => {
    pdf.rect(L, y + 1, 9, 9, { stroke: 0, line: 0.8 });
    pdf.checkbox(`Megadamage ${i + 1}`, L, y + 1, 9, false);
    pdf.text(`${i + 1}  ${name}`, L + 14, y + 7.5, 7.8, { bold: true });
    pdf.text(effect, L + 14, y + 16, 7, { gray: 0.25, maxWidth: colW - 16 });
    y += 20;
  });
  const leftEnd = y;

  y = 74;
  const box = (title, name, h, value) => {
    y = heading(title, X2, y, colW);
    pdf.rect(X2, y, colW, h, { stroke: 0 }); pdf.field(name, X2, y, colW, h, value, { size: 9.5, multiline: true });
    y += h + 6;
  };
  const armed = Object.entries(s.weapons).map(([n, q]) => `${q > 1 ? `${n} x${q}` : n} (+${SHIP_WEAPONS[n][0] * q} Battle)`);
  box("WEAPONS", "Weapons", 48, d ? [`Base Battle ${d.baseBattle}`, ...armed].join(", ") : "");
  box("UPGRADES", "Upgrades", 50, list(s.upgrades).join(", "));
  box("SMALL CRAFT", "Small Craft", 34, [...(d?.podNote ? [`${d.podNote} (escape pod)`] : []), ...list(s.craft)].join(", "));
  box("CREW", "Crew", 64, s.crew);
  box("CARGO", "Cargo", 40, s.cargo);
  const half = (colW - 6) / 2, repairH = 46;
  heading("MINOR REPAIRS", X2, y, half); y = heading("MAJOR REPAIRS", X2 + half + 6, y, half);
  [["Minor Repairs", X2, s.minor], ["Major Repairs", X2 + half + 6, s.major]].forEach(([n, x, v]) => { pdf.rect(x, y, half, repairH, { stroke: 0 }); pdf.field(n, x, y, half, repairH, v, { size: 9, multiline: true }); });
  y += repairH + 6;
  box("NOTES", "Notes", leftEnd - y - 14, s.notes);

  // Deckplan: a list on the left and a grid to draw on
  y = heading("DECKPLAN", L, leftEnd + 7, W);
  const bottom = 758, listW = 150;
  for (let x = L + listW + 12; x < R; x += 12) pdf.line(x, y, x, bottom, { gray: 0.82, width: 0.4 });
  for (let gy = y + 12; gy < bottom; gy += 12) pdf.line(L + listW, gy, R, gy, { gray: 0.82, width: 0.4 });
  pdf.rect(L, y, W, bottom - y, { stroke: 0 });
  pdf.line(L + listW, y, L + listW, bottom);
  pdf.field("Decks", L, y, listW, bottom - y, s.decks, { size: 9, multiline: true });
  footer();

  if (d) {
    const qty = (n, q) => q > 1 ? `${n} x${q}` : n;
    reference("SHIP REFERENCE", s.name.trim(), [
      ...(d.notes ? [[d.type, d.notes]] : []),
      ["Cost", `${money(d.price)} as sold${d.refit ? `, plus ${money(d.refit)} of refits` : ""}.`],
      ...Object.entries(s.weapons).map(([n, q]) => [qty(n, q), `Battle +${SHIP_WEAPONS[n][0] * q}. ${SHIP_WEAPONS[n][2]}`]),
      ...Object.entries(s.upgrades).map(([n, q]) => [qty(n, q), SHIP_UPGRADES[n][3]]),
      ...Object.entries(s.craft).map(([n, q]) => [qty(n, q), SMALL_CRAFT[n][1]])
    ]);
  }
  return pdf.build();
}
