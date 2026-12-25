"use strict";
// Where each Skill sits on the skill map. Rows match the book, so prerequisite lines stay short.

const SKILL_ROWS = {
  Trained: ["Linguistics", "Zoology", null, "Botany", "Geology", "Industrial Equipment", "Jury-Rigging", "Chemistry", "Computers", "Zero-G", "Mathematics", "Art", "Archaeology", "Theology", "Military Training", "Rimwise", "Athletics"],
  Expert: ["Psychology", "Pathology", "Field Medicine", "Ecology", "Asteroid Mining", "Mechanical Repair", "Explosives", "Pharmacology", "Hacking", "Piloting", "Physics", "Mysticism", null, "Wilderness Survival", "Firearms", "Hand-to-Hand Combat"],
  Master: ["Sophontology", "Exobiology", "Surgery", "Planetology", "Robotics", "Engineering", "Cybernetics", null, "Artificial Intelligence", null, "Hyperspace", "Xenoesotericism", null, null, "Command"]
};
const MAP_ROWS = 17;
const SKILL_POS = {};
RANKS.forEach((rank, col) => SKILL_ROWS[rank].forEach((name, row) => { if (name) SKILL_POS[name] = { col, row }; }));
/** Every prerequisite line, as [from, to]. */
const SKILL_LINKS = Object.entries(SKILLS).flatMap(([name, [, needs]]) => needs.map(from => [from, name]));
/** Skills the character could start training now. */
const trainable = owned => Object.keys(SKILLS).filter(s => !owned.includes(s) && unlockedBy(s, owned));
