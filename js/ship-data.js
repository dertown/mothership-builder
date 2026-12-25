"use strict";
// Ship data for Mothership 1e, Shipbreaker's Toolkit v1.2 (p.6-29). Descriptions are paraphrased, not copied.
// Money is in thousands of credits (kcr).

const SHIPS = {
  "Raider": { model: "Aava Industrial S5", cls: 1, jump: 1, thrusters: 20, battle: 5, systems: 5, price: 75000, hull: 0, crew: 8, cryo: 8, fuel: 12, pods: 1, podNote: "Coffin Lander", hardpoints: 2, slots: 4, mdmg: "1", dock: 1,
    desc: "Cheap, modular and forgettable. Suits crews who want to stay unnoticed.", notes: "A dropship can dock at the nose, but does not raise crew capacity." },
  "Executive Transport": { model: "Sato GS Grail VI", cls: 1, jump: 2, thrusters: 35, battle: 5, systems: 35, price: 350000, hull: 0, crew: 16, cryo: 16, fuel: 14, pods: 4, hardpoints: 1, slots: 3, mdmg: "1",
    upgrades: { "Agar Cushioning": 1, "Cosmetic Remodel": 1, "Medbay": 1 }, desc: "Fast, comfortable, and a target for every pirate who sees it.", notes: "Rest Saves aboard relieve 1 extra Stress." },
  "Freighter": { model: "Valecore T9LC Platypus", cls: 2, jump: 1, thrusters: 25, battle: 20, systems: 20, price: 250000, hull: 0, crew: 12, cryo: 12, fuel: 12, pods: 1, hardpoints: 1, slots: 4, mdmg: "1d5", dock: 1,
    upgrades: { "Contraband Hold": 1 }, desc: "The standard working ship. Hauls fifty 20-foot containers.", notes: "The main cargo deck can double as a makeshift hangar." },
  "Patrol Craft": { model: "Arma Type-19", cls: 2, jump: 0, thrusters: 30, battle: 30, systems: 15, price: 600000, hull: 0, crew: 12, cryo: 24, fuel: 18, pods: 3, hardpoints: 2, slots: 3, mdmg: "1d5", dock: 1,
    weapons: { "Autocannon": 1 }, craft: { "Boarding Skiff": 1 }, desc: "Local law enforcement. Quick, armed and short on range.", notes: "Usually stays in one system, so it has no Jump Drive." },
  "Salvage Cutter": { model: "Sebaco RAS-62", cls: 3, jump: 0, thrusters: 15, battle: 20, systems: 20, price: 200000, hull: 0, crew: 8, cryo: 12, fuel: 6, pods: 1, hardpoints: 1, slots: 4, mdmg: "1d5",
    weapons: { "Laser Cannon": 1 }, upgrades: { "Hangar/Dronebay": 1, "Medbay": 1, "Machine Shop": 1 }, craft: { "Utility Pod": 2 }, desc: "Slow and sturdy, made for pulling wrecks apart.", notes: "The long truss leaves plenty of room to customize." },
  "Jumpliner": { model: "BAS-Lehman Contessa", cls: 3, jump: 1, thrusters: 25, battle: 15, systems: 20, price: 425000, hull: 0, crew: 100, cryo: 500, fuel: 12, pods: 50, hardpoints: 1, slots: 2, mdmg: "1",
    weapons: { "Laser Defense System": 1 }, upgrades: { "Agar Cushioning": 1, "Medbay": 1 }, desc: "A cruise ship with a Jump Drive and hundreds of sleeping passengers.", notes: "Agar Cushioning is for first class only. Carries many cosmetic extras." },
  "Corvette": { model: "Gauss FAC-Grendel", cls: 4, jump: 1, thrusters: 25, battle: 30, systems: 20, price: 800000, hull: 1, crew: 60, cryo: 60, fuel: 6, pods: 15, hardpoints: 3, slots: 4, mdmg: "1d10",
    weapons: { "Missile Launcher (Light)": 1, "Autocannon": 1 }, upgrades: { "Hangar/Dronebay": 1, "Medbay": 1 }, craft: { "Fighter": 2, "Dropship": 1 }, desc: "A real warship, common as a fleet escort.", notes: "Ties with the Troopship for the most Megadamage." },
  "Exploration Vessel": { model: "NorthStar Paragon", cls: 5, jump: 4, thrusters: 20, battle: 25, systems: 40, price: 750000, hull: 0, crew: 48, cryo: 200, fuel: 120, pods: 12, hardpoints: 2, slots: 5, mdmg: "1d5",
    weapons: { "Laser Cannon": 1, "Laser Defense System": 1 }, upgrades: { "Science Lab": 1, "Medbay": 1, "Deep Space Scanners": 1, "Hangar/Dronebay": 1 }, craft: { "Dropship": 2 }, desc: "Long-range survey ship, big enough to start a colony.", notes: "Life support cannot carry everyone in cryo if they all wake." },
  "Troopship": { model: "Tannhäuser Hōshō", cls: 5, jump: 3, thrusters: 25, battle: 30, systems: 25, price: 2500000, hull: 1, crew: 48, cryo: 400, fuel: 24, pods: 100, hardpoints: 4, slots: 5, mdmg: "1d10",
    weapons: { "Missile Launcher (Light)": 1, "Autocannon": 2 }, upgrades: { "Hangar/Dronebay": 2 }, craft: { "Dropship": 4, "Fighter": 4 }, desc: "Carries 400 marines in cryo, ready to drop.", notes: "Marines are often launched in their pods before they wake." }
};

// name: [Battle bonus, Class-I cost, description]
const SHIP_WEAPONS = {
  "Autocannon": [2, 2500, "Ballistic cannon."],
  "Electronic Countermeasures": [1, 5000, "The enemy ship rolls its Megadamage at [-]."],
  "Laser Cannon": [1, 2000, "Cuts up wrecks and asteroids."],
  "Laser Defense System": [1, 1500, "Cancels the Megadamage bonus from enemy Missile Launchers. If it is your only weapon, neither ship deals extra Megadamage from Battle Checks and you deal none."],
  "Missile Launcher (Light)": [3, 3600, "Guided missiles."],
  "Missile Launcher (Heavy)": [5, 7000, "+1 Megadamage."],
  "Particle Beam": [1, 3000, "The enemy makes a Systems Check or its Radiation Level rises by 1."],
  "Railgun": [2, 6200, "Can fire from Detection Range."]
};

// name: [size, Class-I cost (null = not for sale), install time, description, most you can fit]
const SHIP_UPGRADES = {
  "Agar Cushioning": ["Minor", 600, "2 weeks", "Cryosickness lasts 1d10 hours instead of a week. Stats and Saves hold for ten years of cryosleep, then fade at half the usual rate."],
  "Comms Jammer": ["Minor", 450, "1 week", "Systems Check at Firing Range to jam or listen in on communications."],
  "Contraband Hold": ["Minor", 40, "1 month", "A small hidden cargo space that boarders are unlikely to find.", 5],
  "Cosmetic Remodel": ["Minor", 100, "1+ months", "New paint, furniture and decoration. The cost is a minimum."],
  "Cryochamber": ["Minor", 250, "2 weeks", "Adds up to 24 cryopods for each Ship Class."],
  "Dedicated Reactor": ["Minor", 450, "1 month", "+10 Systems."],
  "Deep Space Scanners": ["Minor", 1000, "2 weeks", "All detection works one Range Band farther out."],
  "Emergency Systems": ["Minor", 1000, "1 month", "One month of backup power and life support. Single use."],
  "Expanded Fuel Bay": ["Minor", 750, "3 weeks", "+12 maximum Fuel.", 5],
  "Habitat Module": ["Minor", 350, "1 month", "Adds up to 24 crew capacity for each Ship Class."],
  "Machine Shop": ["Minor", 750, "3 weeks", "Repair up to 3 Megadamage and 3 Hull away from port. Restocking costs 200kcr."],
  "Medbay": ["Minor", 250, "3 weeks", "Rest Saves aboard are at [+]. The Warden may allow other treatments."],
  "Reinforced Plating": ["Minor", 2000, "1 month", "Raises maximum Hull to 1."],
  "Science Lab": ["Minor", 300, "3 weeks", "Study, test and experiment on samples."],
  "Adaptive Armor": ["Major", 10000, "1 month", "Raises maximum Hull to 2."],
  "Enhanced A.I.": ["Major", 10000, "1 week", "+15 Systems."],
  "Expanded Frame": ["Major", 20000, "2 months", "Room for 5 more upgrades."],
  "Hangar/Dronebay": ["Major", 1000, "1 month", "Stores and maintains 4 Class-0 vessels.", 5],
  "Hardpoint": ["Major", 2000, "2 weeks", "+1 Hardpoint. Each extra one costs three times the last.", 4],
  "Improved Radiators": ["Major", 3000, "3 weeks", "+15 Thrusters."],
  "Increased MDMG Output": ["Major", 25000, "1 month", "Megadamage goes from 1 to 1d5, or from 1d5 to 1d10."],
  "Jump-1 Drive": ["Major", 5000, "1 month", "Allows Jump-1 travel."],
  "Jump-2 Drive": ["Major", 20000, "2 months", "Allows Jump-2 travel."],
  "Jump-3 Drive": ["Major", 40000, "3 months", "Allows Jump-3 travel."],
  "Redundant Systems": ["Major", 5000, "1 month", "Ignore one Megadamage roll. Single use."],
  "Signature Reduction": ["Major", 35000, "1 month", "While active, others need a Systems Check [-] at Firing Range to detect you, but fuel costs and travel times double. Does not work in Core Space."],
  "Streamlined Fuel Injectors": ["Major", 50000, "1 month", "1 Fuel lasts 2 months of travel, and each Fuel bid when moving counts as 2."],
  "System Overhaul": ["Major", 20000, "3 months", "Raises Ship Class by 1."],
  "Targeting Sensors": ["Major", 750, "2 weeks", "Systems Check at Firing Range to gain [+] on Battle Checks."]
};

// name: [cost, description, true if it needs a hangar or dock]
const SMALL_CRAFT = {
  "Fighter": [75000, "Carries 2. Each one gives +1 Battle, up to +10.", true],
  "Dropship": [50000, "Carries 24, or 12 with a vehicle or container aboard. Two months of travel. Lands on planets.", true],
  "Boarding Skiff": [20000, "Carries 12. Clamps on at Contact Range and forces a boarding party in. The enemy may resist with a Battle Check.", true],
  "Utility Pod": [2500, "Carries 2. Two robot arms and a Laser Cutter. Cannot land on planets.", true],
  "Coffin Lander": [1000, "Carries 4. Lands once and can launch its command module back to orbit once.", false],
  "Escape Pod": [5000, "Carries 4 for up to 40 years in cryo. On a hard landing everyone makes a Body Save or takes 1 Wound.", false],
  "Heavy Drop Pod": [12000, "Carries 12. Survives hard landings and gives each passenger a stimpak on landing.", false]
};

const MEGADAMAGE = [
  ["Emergency fuel leak", "Spend 1 extra Fuel each time you spend any."],
  ["Weapons offline", "Battle Checks fail automatically."],
  ["Navigation offline", "No Thrusters Checks. 10% chance that navigation data is lost."],
  ["Fire on deck", "It spreads through the ship. Toxic, corrosive air: 10 damage a round."],
  ["Hull breach", "Everyone makes a Body Save or takes a Wound. Critical Failure: pulled into space."],
  ["Life support offline", "Oxygen is limited to 1d10 x crew capacity."],
  ["Radiation leak", "Radiation Level rises every 2d10 minutes."],
  ["Dead in the water", "Everything is offline except emergency power."],
  ["Abandon ship (9+)", "The ship is destroyed in 1d10 minutes."]
];

const SHIP_NAMES = ["Second Dividend", "Perihelion Debt", "Quiet Arithmetic", "Margin of Error", "Last Good Offer", "Cold Ledger", "Patience of Rust", "Tallow", "No Fixed Address", "Hours Not Paid", "Lesser Evil", "Gannet", "Severance", "Borrowed Light", "Ordinary Mercy", "Dead Reckoner", "Salt Hymn", "Petty Cash", "The Long Shift", "Marrow", "Act of God", "Kindly Remit"];
