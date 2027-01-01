// Game data: weapons, trinkets, shop inventory, zombie classes and wave tuning.
// Numbers are adapted from the Garry's Mod Zombie Survival gamemode and rebalanced
// for a fast, single-player top-down round.

export const TILE = 40;
export const NUMBER_OF_WAVES = 6;
export const WAVE_LENGTHS = [46, 50, 54, 58, 62, 66];
export const PREP_TIME = 18;
export const INTERMISSION_TIME = 8;
export const POINTS_PER_DAMAGE = 1 / 42;
export const MAX_BARRICADE_LAYERS = 3;
export const BOARD_HP = 185;
export const MAX_TRINKETS_IN_RUN = 3;

export const DIFFICULTIES = {
  standard: {
    id: 'standard',
    name: 'Standard',
    blurb: 'The intended experience. Hold out for six waves.',
    dmg: 1,
    hp: 1,
    spawn: 1,
    cap: 1,
    xp: 1,
    color: '#f0b541',
  },
  hard: {
    id: 'hard',
    name: 'Hard',
    blurb: 'Denser hordes and tougher dead. More XP.',
    dmg: 1.3,
    hp: 1.25,
    spawn: 1.28,
    cap: 1.15,
    xp: 1.4,
    color: '#f07b41',
  },
  nightmare: {
    id: 'nightmare',
    name: 'Nightmare',
    blurb: 'One mistake is a eulogy. Best XP and glory.',
    dmg: 1.6,
    hp: 1.55,
    spawn: 1.55,
    cap: 1.3,
    xp: 1.9,
    color: '#e24343',
  },
};

export const AMMO = {
  pistol: { name: 'Pistol Rounds', reserve: 84, pickup: 20, color: '#f0b541' },
  shotgun: { name: 'Shotgun Shells', reserve: 28, pickup: 6, color: '#e2634b' },
  smg: { name: 'SMG Rounds', reserve: 140, pickup: 30, color: '#e8c85b' },
  rifle: { name: 'Rifle Rounds', reserve: 140, pickup: 32, color: '#c7d6e0' },
  bolts: { name: 'Crossbow Bolts', reserve: 18, pickup: 4, color: '#59d0c8' },
  fuel: { name: 'Flamethrower Fuel', reserve: 160, pickup: 40, color: '#ff9a4a' },
};

const melee = (def) => ({
  class: 'melee',
  auto: false,
  cleave: 1,
  arc: 1.5,
  knock: 140,
  resetDelay: 0,
  ...def,
});

const gun = (def) => ({
  class: 'gun',
  pellets: 1,
  spread: 2.2,
  auto: false,
  speed: 900,
  range: 620,
  knock: 55,
  pierce: 0,
  reload: 1.2,
  worth: null,
  price: null,
  unlock: 1,
  sfx: 'pistol',
  ...def,
});

export const WEAPONS = {
  fists: melee({
    id: 'fists',
    name: 'Bare Fists',
    icon: 'melee',
    desc: 'Better than nothing. Swing fast, hit soft.',
    dmg: 14,
    range: 34,
    arc: 1.5,
    delay: 0.42,
    knock: 95,
    worth: 0,
    price: null,
    tier: 0,
  }),
  crowbar: melee({
    id: 'crowbar',
    name: 'Crowbar',
    icon: 'melee',
    desc: 'Fast swinging steel. Instantly pulps headcrabs.',
    dmg: 36,
    range: 46,
    arc: 1.5,
    delay: 0.52,
    knock: 175,
    headcrabMul: 4.5,
    worth: 15,
    price: null,
    unlock: 1,
    sfx: 'swing',
  }),
  fryingpan: melee({
    id: 'fryingpan',
    name: 'Frying Pan',
    icon: 'melee',
    desc: 'A clang you can feel. Heavy knockback, slow swing.',
    dmg: 44,
    range: 44,
    arc: 1.55,
    delay: 0.76,
    knock: 245,
    worth: 15,
    price: 25,
    unlock: 1,
    sfx: 'swing',
  }),
  axe: melee({
    id: 'axe',
    name: 'Fire Axe',
    icon: 'melee',
    desc: 'Balanced reach, damage and swing speed.',
    dmg: 50,
    range: 49,
    arc: 1.65,
    delay: 0.68,
    knock: 195,
    worth: 20,
    price: 30,
    unlock: 1,
    sfx: 'swing',
  }),
  carpenter_hammer: melee({
    id: 'carpenter_hammer',
    name: "Carpenter's Hammer",
    icon: 'hammer',
    desc: 'Boards and repairs barricades much faster. Also good for skulls.',
    dmg: 22,
    range: 42,
    arc: 1.4,
    delay: 0.4,
    knock: 140,
    repairMul: 2.3,
    buildMul: 0.55,
    worth: 20,
    price: 25,
    unlock: 1,
    sfx: 'swing',
  }),
  sledgehammer: melee({
    id: 'sledgehammer',
    name: 'Sledgehammer',
    icon: 'hammer',
    desc: 'Slow, crushing blows that send the dead flying.',
    dmg: 92,
    range: 55,
    arc: 1.85,
    delay: 1.06,
    knock: 380,
    cleave: 2,
    worth: 35,
    price: 45,
    unlock: 2,
    sfx: 'heavy',
  }),
  longsword: melee({
    id: 'longsword',
    name: 'Longsword',
    icon: 'melee',
    desc: 'Long reach, wide arc, cuts through two at once.',
    dmg: 56,
    range: 60,
    arc: 2.05,
    delay: 0.56,
    knock: 185,
    cleave: 2,
    worth: 40,
    price: 55,
    unlock: 5,
    sfx: 'swing',
  }),
  executioner: melee({
    id: 'executioner',
    name: 'Executioner',
    icon: 'melee',
    desc: 'Deals massive bonus damage to wounded zombies.',
    dmg: 78,
    range: 53,
    arc: 1.75,
    delay: 0.9,
    knock: 300,
    cleave: 2,
    executeBonus: 2.2,
    worth: 55,
    price: 80,
    unlock: 7,
    sfx: 'heavy',
  }),
  chainsaw: melee({
    id: 'chainsaw',
    name: 'Chainsaw',
    icon: 'chainsaw',
    desc: 'A roaring saw that cuts in rapid ticks while the trigger is held. The heat meter forces a short venting cooldown — no ammo needed.',
    dmg: 12,
    range: 50,
    arc: 1.1,
    delay: 0.1,
    knock: 18,
    cleave: 1,
    chainsaw: true,
    heatMax: 100,
    heatPerTick: 5,
    heatCoolDelay: 0.5,
    heatCoolPerSec: 40,
    chainsawCooldown: 2.2,
    worth: 70,
    price: 85,
    unlock: 6,
    sfx: 'chainsaw',
  }),

  // --- Firearms ---
  peashooter: gun({
    id: 'peashooter',
    name: "'Peashooter' Handgun",
    icon: 'pistol',
    desc: 'Light, accurate and cheap to feed. Fires as fast as you can click.',
    dmg: 16,
    clip: 18,
    delay: 0.16,
    spread: 2.2,
    reload: 0.95,
    ammo: 'pistol',
    knock: 35,
    worth: 25,
    price: 20,
    unlock: 1,
    sfx: 'pistol',
  }),
  battleaxe_pistol: gun({
    id: 'battleaxe_pistol',
    name: "'Battleaxe' Handgun",
    icon: 'pistol',
    desc: 'The reliable sidearm every survivor wants. Accurate and punchy.',
    dmg: 24,
    clip: 12,
    delay: 0.2,
    spread: 2.4,
    reload: 1.1,
    ammo: 'pistol',
    knock: 70,
    worth: 30,
    price: 25,
    unlock: 1,
    sfx: 'pistol',
  }),
  glock3: gun({
    id: 'glock3',
    name: "'Crossfire' Glock 3",
    icon: 'pistol',
    desc: 'Fires three rounds at once. Brutal up close, wild at range.',
    dmg: 14,
    pellets: 3,
    clip: 21,
    delay: 0.34,
    spread: 5.5,
    reload: 1.35,
    ammo: 'pistol',
    knock: 55,
    worth: 40,
    price: 35,
    unlock: 2,
    sfx: 'pistol',
  }),
  eraser: gun({
    id: 'eraser',
    name: "'Eraser' Tactical Pistol",
    icon: 'pistol',
    desc: 'Gains damage as the magazine empties. Rewards emptying the clip.',
    dmg: 23,
    clip: 12,
    delay: 0.15,
    spread: 2.3,
    reload: 1.05,
    ammo: 'pistol',
    knock: 45,
    eraseBonus: 16,
    worth: 40,
    price: 35,
    unlock: 3,
    sfx: 'pistol',
  }),
  magnum: gun({
    id: 'magnum',
    name: "'Ricochet' Magnum",
    icon: 'pistol',
    desc: 'Hand cannon rounds that bounce off walls once and hit harder after.',
    dmg: 62,
    clip: 6,
    delay: 0.68,
    spread: 1.3,
    reload: 1.55,
    ammo: 'pistol',
    knock: 190,
    ricochet: true,
    worth: 45,
    price: 40,
    unlock: 3,
    sfx: 'heavyPistol',
  }),
  blaster: gun({
    id: 'blaster',
    name: "'Blaster' Shotgun",
    icon: 'shotgun',
    desc: 'Eight pellets of close-range problem solving.',
    dmg: 9,
    pellets: 8,
    clip: 5,
    delay: 0.82,
    spread: 9,
    reload: 2,
    ammo: 'shotgun',
    range: 370,
    knock: 45,
    worth: 45,
    price: 35,
    unlock: 1,
    sfx: 'shotgun',
  }),
  sawedoff: gun({
    id: 'sawedoff',
    name: "'Splinter' Sawed-Off",
    icon: 'shotgun',
    desc: 'Two massive blasts. Devastating in a doorway.',
    dmg: 12,
    pellets: 8,
    clip: 2,
    delay: 0.55,
    spread: 11,
    reload: 1.7,
    ammo: 'shotgun',
    range: 330,
    knock: 75,
    worth: 45,
    price: 40,
    unlock: 4,
    sfx: 'shotgun',
  }),
  uzi: gun({
    id: 'uzi',
    name: "'Sprayer' Uzi 9mm",
    icon: 'smg',
    desc: 'A hungry little bullet hose. Hold the trigger and steer the stream.',
    dmg: 16,
    clip: 35,
    delay: 0.075,
    spread: 5.2,
    reload: 1.45,
    ammo: 'smg',
    auto: true,
    knock: 30,
    worth: 45,
    price: 45,
    unlock: 4,
    sfx: 'smg',
  }),
  shredder: gun({
    id: 'shredder',
    name: "'Shredder' SMG",
    icon: 'smg',
    desc: 'Tighter bursts and hard hits at the cost of long-range accuracy.',
    dmg: 21,
    clip: 30,
    delay: 0.088,
    spread: 3.9,
    reload: 1.45,
    ammo: 'smg',
    auto: true,
    knock: 40,
    worth: 60,
    price: 55,
    unlock: 5,
    sfx: 'smg',
  }),
  akbar: gun({
    id: 'akbar',
    name: "'Akbar' Assault Rifle",
    icon: 'rifle',
    desc: 'Reliable full-auto rifle with a quick reload.',
    dmg: 22,
    clip: 30,
    delay: 0.12,
    spread: 2.3,
    reload: 1.4,
    ammo: 'rifle',
    auto: true,
    knock: 65,
    worth: 70,
    price: 65,
    unlock: 5,
    sfx: 'rifle',
  }),
  stalker: gun({
    id: 'stalker',
    name: "'Stalker' M4",
    icon: 'rifle',
    desc: 'Accurate, steady and deadly at any distance.',
    dmg: 25,
    clip: 30,
    delay: 0.108,
    spread: 1.6,
    reload: 1.55,
    ammo: 'rifle',
    auto: true,
    knock: 70,
    worth: 80,
    price: 75,
    unlock: 6,
    sfx: 'rifle',
  }),
  boomstick: gun({
    id: 'boomstick',
    name: 'Boom Stick',
    icon: 'shotgun',
    desc: 'Six heavy shells of pure stop-anything.',
    dmg: 25,
    pellets: 6,
    clip: 6,
    delay: 0.9,
    spread: 7.5,
    reload: 2.25,
    ammo: 'shotgun',
    range: 390,
    knock: 140,
    worth: 80,
    price: 85,
    unlock: 7,
    sfx: 'shotgun',
  }),
  crossbow: gun({
    id: 'crossbow',
    name: "'Impaler' Crossbow",
    icon: 'crossbow',
    desc: 'Slow bolts that pierce through a whole line of zombies.',
    dmg: 96,
    clip: 4,
    delay: 0.9,
    spread: 0.7,
    reload: 1.9,
    ammo: 'bolts',
    projectile: 'bolt',
    speed: 760,
    range: 760,
    pierce: 3,
    knock: 160,
    worth: 70,
    price: 70,
    unlock: 6,
    sfx: 'crossbow',
  }),
  artemis: gun({
    id: 'artemis',
    name: "'Artemis' Dual Crossbows",
    icon: 'crossbow',
    desc: 'Rapid explosive bolts that blow apart packs.',
    dmg: 48,
    clip: 6,
    delay: 0.46,
    spread: 1.8,
    reload: 2.1,
    ammo: 'bolts',
    projectile: 'bolt',
    explosive: { radius: 82, dmg: 55 },
    speed: 700,
    range: 720,
    knock: 90,
    worth: 100,
    price: 95,
    unlock: 8,
    sfx: 'crossbow',
  }),
  scar: gun({
    id: 'scar',
    name: "'Terminus' SCAR-L",
    icon: 'rifle',
    desc: 'A surgeon\'s rifle. Minimal spread, maximum output.',
    dmg: 28,
    clip: 30,
    delay: 0.1,
    spread: 1.15,
    reload: 1.5,
    ammo: 'rifle',
    auto: true,
    knock: 75,
    worth: 100,
    price: 105,
    unlock: 9,
    sfx: 'rifle',
  }),
  flamethrower: gun({
    id: 'flamethrower',
    name: 'Flamethrower',
    icon: 'flamethrower',
    desc: 'A short-range cone of burning fuel. Ignites zombies and leaves small fire patches, but drains fuel fast.',
    dmg: 5,
    clip: 45,
    delay: 0.07,
    spread: 26,
    reload: 1.9,
    ammo: 'fuel',
    range: 140,
    knock: 0,
    auto: true,
    flame: true,
    flameBurnTime: 2,
    flameBurnTick: 0.35,
    flameBurnDamage: 3,
    flamePatchEvery: 0.24,
    flamePatchRadius: 28,
    flamePatchLife: 1.6,
    flamePatchTick: 0.35,
    flamePatchDamage: 3,
    worth: 75,
    price: 85,
    unlock: 6,
    sfx: 'flame',
  }),
};

// ---------- Weapon components, assembly variants & scrap ----------
export const COMPONENTS = {
  barrel: {
    id: 'barrel',
    name: 'Modular Barrel',
    icon: 'barrel',
    color: '#c9a35a',
    desc: 'A spare gun barrel. Used to build long-barreled weapon variants.',
  },
  sawblade: {
    id: 'sawblade',
    name: 'Saw Blade',
    icon: 'sawblade',
    color: '#b8c2cc',
    desc: 'A sharp saw blade. Used to graft cutting edges onto melee weapons.',
  },
  energy_core: {
    id: 'energy_core',
    name: 'Energy Core',
    icon: 'energy',
    color: '#5ad2d8',
    desc: 'A humming energy cell. Used to charge weapons with extra punch.',
  },
  propane: {
    id: 'propane',
    name: 'Propane Canister',
    icon: 'propane',
    color: '#f07b41',
    desc: 'A volatile canister. Used to soup up shotguns and heavy handguns.',
  },
};

export const COMPONENT_ORDER = ['barrel', 'sawblade', 'energy_core', 'propane'];

export const WEAPON_VARIANTS = {};
const VARIANT_ORDER = [];

function registerVariant(id, baseId, component, overrides, price) {
  const base = WEAPONS[baseId];
  if (!base) return;
  const variant = {
    ...base,
    ...overrides,
    id,
    price,
    worth: 0,
    unlock: 1,
    isVariant: true,
    variantOf: baseId,
    component,
  };
  WEAPONS[id] = variant;
  WEAPON_VARIANTS[id] = variant;
  VARIANT_ORDER.push(id);
}

// Barrels: long-barreled firearms
registerVariant(
  'v_longslide',
  'battleaxe_pistol',
  'barrel',
  {
    name: "'Battleaxe II' Longslide",
    desc: 'A modular barrel stretched into a longslide. Harder hitting and more accurate, with extra kick.',
    dmg: 30,
    clip: 15,
    spread: 1.8,
    reload: 1.25,
    knock: 95,
    delay: 0.22,
    icon: 'pistol',
    sfx: 'pistol',
  },
  55
);
registerVariant(
  'v_breacher',
  'blaster',
  'barrel',
  {
    name: "'Breacher' Long Blaster",
    desc: 'A long-barreled breacher shotgun: tighter spread, an extra shell and much longer reach.',
    dmg: 10,
    pellets: 9,
    clip: 6,
    spread: 7,
    range: 440,
    reload: 2.2,
    delay: 0.85,
    knock: 65,
    icon: 'shotgun',
    sfx: 'shotgun',
  },
  65
);

// Saw blades: bladed melee conversions
registerVariant(
  'v_sawhack',
  'axe',
  'sawblade',
  {
    name: "'Sawhack' Axe",
    desc: 'A saw blade lashed to an axe head. Wide, brutal swings that cleave through two zombies.',
    dmg: 74,
    delay: 0.84,
    arc: 1.9,
    cleave: 2,
    knock: 230,
    range: 50,
    icon: 'melee',
    sfx: 'heavy',
  },
  65
);
registerVariant(
  'v_ripsaw',
  'crowbar',
  'sawblade',
  {
    name: "'Ripsaw' Crowbar",
    desc: 'Jagged teeth welded along the crowbar. Faster tearing and wider reach, still lethal to headcrabs.',
    dmg: 48,
    delay: 0.56,
    range: 50,
    arc: 1.65,
    cleave: 2,
    knock: 200,
    headcrabMul: 5,
    icon: 'melee',
    sfx: 'swing',
  },
  45
);

// Energy cores: charged firearms
registerVariant(
  'v_ion',
  'glock3',
  'energy_core',
  {
    name: "'Ion' Glock 3",
    desc: 'An energy core feeds the three-round burst: harder hits, a bigger magazine and ricocheting rounds.',
    dmg: 18,
    clip: 24,
    ricochet: true,
    spread: 5,
    reload: 1.4,
    icon: 'pistol',
    sfx: 'pistol',
  },
  65
);
registerVariant(
  'v_volt',
  'akbar',
  'energy_core',
  {
    name: "'Volt' Akbar",
    desc: 'A charged assault rifle with a larger magazine, tighter grouping and heavy knockback.',
    dmg: 27,
    clip: 36,
    spread: 1.8,
    reload: 1.45,
    knock: 95,
    icon: 'rifle',
    sfx: 'rifle',
  },
  95
);
registerVariant(
  'v_gauss',
  'crossbow',
  'energy_core',
  {
    name: "'Gauss' Impaler",
    desc: 'An electrified impaler: faster, harder-hitting bolts that skewer through even more zombies.',
    dmg: 125,
    speed: 920,
    pierce: 5,
    reload: 1.6,
    icon: 'crossbow',
    sfx: 'crossbow',
  },
  100
);

// Propane canisters: volatile shotguns and heavy handguns
registerVariant(
  'v_incinerator',
  'sawedoff',
  'propane',
  {
    name: "'Incinerator' Sawed-Off",
    desc: 'A propane-fed sawed-off: three punishing blasts with a hotter and wider spread of shot.',
    dmg: 15,
    pellets: 9,
    clip: 3,
    spread: 8.5,
    delay: 0.62,
    reload: 1.9,
    range: 350,
    knock: 120,
    icon: 'shotgun',
    sfx: 'shotgun',
  },
  65
);
registerVariant(
  'v_firecracker',
  'magnum',
  'propane',
  {
    name: "'Firecracker' Magnum",
    desc: 'Propane-charged hand cannon rounds with extra knockback and an extra chamber.',
    dmg: 70,
    clip: 7,
    knock: 240,
    spread: 1.5,
    icon: 'pistol',
    sfx: 'heavyPistol',
  },
  65
);

export const WEAPON_VARIANT_ORDER = VARIANT_ORDER;

// Tools are the "third slot" in the starting loadout.
export const TOOLS = {
  tool_barricade: {
    id: 'tool_barricade',
    name: "'Aegis' Barricade Kit",
    icon: 'boards',
    desc: 'Start with +4 boards. Boarding up is much faster and repairs are stronger.',
    worth: 25,
    unlock: 1,
    effects: { startBoards: 4, buildTimeMul: 0.45, repairMul: 1.7 },
  },
  tool_medic: {
    id: 'tool_medic',
    name: 'Field Medical Kit',
    icon: 'medical',
    desc: 'Start with +2 medical charges and all healing is 25% stronger.',
    worth: 20,
    unlock: 1,
    effects: { startMed: 2, healMul: 1.25 },
  },
  tool_engineer: {
    id: 'tool_engineer',
    name: "Engineer's Rig",
    icon: 'turret',
    desc: 'Start with a deployable turret and +2 boards. Repairs are 35% faster.',
    worth: 30,
    unlock: 4,
    effects: { startTurrets: 1, startBoards: 2, repairMul: 1.35 },
  },
  tool_none: {
    id: 'tool_none',
    name: 'Travel Light',
    icon: 'none',
    desc: 'No tool. Your worth is better spent on weapons.',
    worth: 0,
    unlock: 1,
    effects: {},
  },
};

export const TRINKETS = {
  kevlar: {
    id: 'kevlar',
    name: 'Kevlar Vest',
    icon: 'trinket',
    desc: '+25 maximum health.',
    price: 35,
    worth: 25,
    unlock: 3,
    effects: { maxHp: 25 },
  },
  speed_boots: {
    id: 'speed_boots',
    name: "Runner's Boots",
    icon: 'trinket',
    desc: '+12% movement speed.',
    price: 35,
    worth: 25,
    unlock: 2,
    effects: { speedMul: 1.12 },
  },
  scavenger: {
    id: 'scavenger',
    name: 'Scavenger Charm',
    icon: 'trinket',
    desc: '+25% points earned from kills and damage.',
    price: 35,
    worth: 25,
    unlock: 4,
    effects: { pointsMul: 1.25 },
  },
  ammo_vest: {
    id: 'ammo_vest',
    name: 'Ammo Vest',
    icon: 'trinket',
    desc: '+50% maximum reserve ammunition.',
    price: 35,
    worth: 25,
    unlock: 5,
    effects: { reserveMul: 1.5 },
  },
  quick_hands: {
    id: 'quick_hands',
    name: 'Quick Hands',
    icon: 'trinket',
    desc: '25% faster reloads and 10% faster attacks.',
    price: 40,
    worth: 30,
    unlock: 6,
    effects: { reloadMul: 0.75, attackSpeedMul: 1.1 },
  },
  thick_skin: {
    id: 'thick_skin',
    name: 'Thick Skin',
    icon: 'trinket',
    desc: 'Take 18% less damage from all sources.',
    price: 45,
    worth: 35,
    unlock: 7,
    effects: { damageTakenMul: 0.82 },
  },
  regeneration: {
    id: 'regeneration',
    name: 'Regen Implant',
    icon: 'trinket',
    desc: 'Regenerate 1.6 health per second after 4s without taking damage.',
    price: 50,
    worth: 40,
    unlock: 8,
    effects: { regen: 1.6 },
  },
  vitality: {
    id: 'vitality',
    name: 'Vitality Package',
    icon: 'trinket',
    desc: '+50 maximum health.',
    price: 55,
    worth: 45,
    unlock: 8,
    effects: { maxHp: 50 },
  },
  lucky_coin: {
    id: 'lucky_coin',
    name: 'Lucky Coin',
    icon: 'coins',
    desc: '+10% points and scrap earned from kills and caches.',
    price: 35,
    worth: 25,
    unlock: 1,
    effects: { killPointsMul: 1.1, cachePointsMul: 1.1, scrapMul: 1.1 },
  },
};

export const SHOP_SUPPLIES = [
  {
    id: 'supply_boards',
    cat: 'supplies',
    name: 'Board Pack',
    icon: 'boards',
    desc: '+4 wooden boards for boarding up doorways.',
    cost: 15,
  },
  {
    id: 'supply_medkit',
    cat: 'supplies',
    name: 'Medical Kit',
    icon: 'medical',
    desc: '+2 healing charges. Press F (or HEAL) to patch yourself up.',
    cost: 20,
  },
  {
    id: 'supply_rations',
    cat: 'supplies',
    name: 'Food Rations',
    icon: 'food',
    desc: '+2 rations. Quick snack that restores 35 health.',
    cost: 10,
  },
  {
    id: 'supply_grenade',
    cat: 'supplies',
    name: 'Frag Grenade',
    icon: 'grenade',
    desc: '+1 grenade. Press G (or GRENADE) to throw toward your aim.',
    cost: 20,
  },
  {
    id: 'supply_molotov',
    cat: 'supplies',
    name: 'Molotov Cocktail',
    icon: 'flame',
    desc: '+1 Molotov. Press M (or MOLOTOV / gamepad RB) to lob toward your aim; it shatters on impact into a burning fire patch for several seconds.',
    cost: 30,
  },
  {
    id: 'supply_trap',
    cat: 'supplies',
    name: 'Bear Trap',
    icon: 'trap',
    desc: '+1 bear trap. Press T (or TRAP) to place at your feet. Snaps on the first zombie, dealing heavy damage and rooting it briefly.',
    cost: 25,
  },
  {
    id: 'supply_turret',
    cat: 'supplies',
    name: 'Gun Turret',
    icon: 'turret',
    desc: '+1 deployable turret kit. Press V (or TURRET) to deploy. Lasts 38s.',
    cost: 65,
  },
];

export const SHOP_AMMO = [
  { id: 'ammo_pistol', cat: 'ammo', name: 'Pistol Rounds', icon: 'ammo', ammo: 'pistol', amount: 60, cost: 12, desc: '+60 pistol rounds.' },
  { id: 'ammo_shotgun', cat: 'ammo', name: 'Shotgun Shells', icon: 'ammo', ammo: 'shotgun', amount: 24, cost: 12, desc: '+24 shotgun shells.' },
  { id: 'ammo_smg', cat: 'ammo', name: 'SMG Rounds', icon: 'ammo', ammo: 'smg', amount: 90, cost: 12, desc: '+90 SMG rounds.' },
  { id: 'ammo_rifle', cat: 'ammo', name: 'Rifle Rounds', icon: 'ammo', ammo: 'rifle', amount: 90, amountAlt: 90, cost: 15, desc: '+90 rifle rounds.' },
  { id: 'ammo_bolts', cat: 'ammo', name: 'Crossbow Bolts', icon: 'ammo', ammo: 'bolts', amount: 12, cost: 12, desc: '+12 crossbow bolts.' },
  { id: 'ammo_fuel', cat: 'ammo', name: 'Flamethrower Fuel', icon: 'flame', ammo: 'fuel', amount: 80, cost: 15, desc: '+80 flamethrower fuel.' },
];

// ---------- Zombies ----------

export const ZOMBIES = {
  fresh: {
    id: 'fresh',
    name: 'Fresh Dead',
    desc: 'Recently turned and dangerously quick. Weak individually.',
    hp: 85,
    speed: 97,
    dmg: 10,
    attackDelay: 0.9,
    radius: 12,
    killPoints: 2,
    minWave: 1,
    weight: 3,
    growth: 0.25,
    spawnCost: 1,
    color: '#7c9a68',
    dark: '#4e6542',
    eye: '#e8e47a',
    shape: 'zombie',
  },
  classic: {
    id: 'classic',
    name: 'Classic Zombie',
    desc: 'The backbone of the horde. Slow, stubborn and hungry.',
    hp: 130,
    speed: 82,
    dmg: 14,
    attackDelay: 1.0,
    radius: 13,
    killPoints: 3,
    minWave: 1,
    weight: 4,
    growth: 0.3,
    spawnCost: 1.6,
    color: '#688a58',
    dark: '#3f5937',
    eye: '#f2c14e',
    shape: 'zombie',
  },
  headcrab: {
    id: 'headcrab',
    name: 'Headcrab',
    desc: 'Tiny, fast and numerous. A crowbar makes short work of them.',
    hp: 38,
    speed: 142,
    dmg: 7,
    attackDelay: 0.6,
    radius: 8,
    killPoints: 1,
    minWave: 1,
    weight: 2,
    growth: 0.35,
    spawnCost: 0.8,
    small: true,
    color: '#a3764d',
    dark: '#5f4127',
    eye: '#ff7a59',
    shape: 'headcrab',
  },
  ghoul: {
    id: 'ghoul',
    name: 'Ghoul',
    desc: 'Toxic claws slow your movement. Keep your distance.',
    hp: 170,
    speed: 76,
    dmg: 15,
    attackDelay: 1.1,
    radius: 14,
    killPoints: 3,
    minWave: 2,
    weight: 2.2,
    growth: 0.3,
    spawnCost: 2.2,
    toxic: true,
    color: '#8d9c5a',
    dark: '#525e32',
    eye: '#d7ff5c',
    shape: 'zombie',
  },
  fast: {
    id: 'fast',
    name: 'Fast Zombie',
    desc: 'Bony sprinters that lunge across open ground.',
    hp: 105,
    speed: 127,
    dmg: 11,
    attackDelay: 0.62,
    radius: 12,
    killPoints: 3,
    minWave: 2,
    weight: 2.4,
    growth: 0.35,
    spawnCost: 2,
    lunge: true,
    color: '#b08f7a',
    dark: '#6e4e42',
    eye: '#ff5b45',
    shape: 'fast',
  },
  bloated: {
    id: 'bloated',
    name: 'Bloated Zombie',
    desc: 'Bursts into a cloud of toxic bile when killed. Pop it from range.',
    hp: 200,
    speed: 64,
    dmg: 14,
    attackDelay: 1.2,
    radius: 16,
    killPoints: 4,
    minWave: 2,
    weight: 1.4,
    growth: 0.35,
    spawnCost: 2.8,
    explosive: true,
    color: '#7f9e54',
    dark: '#495c2c',
    eye: '#c8ff58',
    shape: 'bloated',
  },
  poison: {
    id: 'poison',
    name: 'Poison Zombie',
    desc: 'Lobs toxic globs from range and soaks up bullets.',
    hp: 300,
    speed: 58,
    dmg: 12,
    attackDelay: 1.3,
    radius: 16,
    killPoints: 5,
    minWave: 3,
    weight: 1.25,
    growth: 0.4,
    spawnCost: 4,
    ranged: true,
    color: '#8f7aa8',
    dark: '#534268',
    eye: '#b9ff4d',
    shape: 'poison',
  },
  lurker: {
    id: 'lurker',
    name: 'Shadow Lurker',
    desc: 'Fast and vicious. Prefers to strike from the dark.',
    hp: 140,
    speed: 114,
    dmg: 16,
    attackDelay: 0.8,
    radius: 12,
    killPoints: 5,
    minWave: 4,
    weight: 1.4,
    growth: 0.4,
    spawnCost: 3.2,
    color: '#4a4a63',
    dark: '#232333',
    eye: '#ff3b52',
    shape: 'lurker',
  },
  lacerator: {
    id: 'lacerator',
    name: 'Lacerator',
    desc: 'A whirling frenzy of claws. Drops a headcrab when killed.',
    hp: 185,
    speed: 132,
    dmg: 17,
    attackDelay: 0.58,
    radius: 13,
    killPoints: 6,
    minWave: 5,
    weight: 1.2,
    growth: 0.45,
    spawnCost: 3.6,
    spawnsCrab: true,
    color: '#a8555a',
    dark: '#632a30',
    eye: '#ffe04d',
    shape: 'fast',
  },
  supply_runner: {
    id: 'supply_runner',
    name: 'Supply Runner',
    desc: 'A jittery courier hauling a glowing pack of stolen supplies. Quicker than the usual dead — drop it to claim the bundle.',
    hp: 120,
    speed: 124,
    dmg: 11,
    attackDelay: 0.8,
    radius: 12,
    killPoints: 5,
    minWave: 2,
    weight: 0.4,
    growth: 0.04,
    spawnCost: 2.4,
    maxAlive: 1,
    supplyRunner: true,
    color: '#b39352',
    dark: '#5f4a27',
    eye: '#ffe36e',
    shape: 'zombie',
  },
  screamer: {
    id: 'screamer',
    name: 'Screamer',
    desc: 'A gaunt howler that periodically winds up a piercing shriek. The scream briefly speeds every zombie near it — silence it first.',
    hp: 155,
    speed: 88,
    dmg: 12,
    attackDelay: 1.0,
    radius: 13,
    killPoints: 6,
    minWave: 2,
    weight: 0.35,
    growth: 0.03,
    spawnCost: 2.4,
    maxAlive: 1,
    screamer: true,
    color: '#a98a90',
    dark: '#5d4049',
    eye: '#ff7a9c',
    shape: 'zombie',
  },
  brute: {
    id: 'brute',
    name: 'Brute',
    desc: 'A hulking dead with a bone-crushing swing. Its heavy strike knocks survivors back and tears through barricades faster, and its health climbs with every wave.',
    hp: 420,
    speed: 56,
    dmg: 22,
    attackDelay: 1.45,
    radius: 17,
    killPoints: 8,
    minWave: 3,
    weight: 0.35,
    growth: 0.02,
    spawnCost: 5.5,
    maxAlive: 1,
    brute: true,
    waveHpGrowth: 0.12,
    color: '#9a6a52',
    dark: '#5c3a2a',
    eye: '#ffb347',
    shape: 'brute',
  },
  spitter: {
    id: 'spitter',
    name: 'Spitter',
    desc: 'A hunched spitter that lobs corrosive globs from range. Each glob splashes into a brief pool of acid that burns anything standing in it.',
    hp: 150,
    speed: 82,
    dmg: 11,
    attackDelay: 1.1,
    radius: 13,
    killPoints: 5,
    minWave: 2,
    weight: 1.2,
    growth: 0.25,
    spawnCost: 3,
    ranged: true,
    spitter: true,
    color: '#8f9a52',
    dark: '#555c2c',
    eye: '#d8ff52',
    shape: 'spitter',
  },
};

// ---------- Elite zombie affixes ----------
export const ELITE_AFFIXES = {
  armored: {
    id: 'armored',
    name: 'Armored',
    desc: 'Takes 35% less damage and moves slightly slower.',
    color: '#9cc7e8',
    damageResist: 0.35,
    speedMul: 0.85,
  },
  frenzied: {
    id: 'frenzied',
    name: 'Frenzied',
    desc: 'Moves and attacks much faster.',
    color: '#ff8a5c',
    speedMul: 1.35,
    attackDelayMul: 0.65,
  },
  volatile: {
    id: 'volatile',
    name: 'Volatile',
    desc: 'Explodes in a damaging burst when killed.',
    color: '#ffd35c',
    explosionRadius: 92,
    explosionDamage: 26,
    explosionZombieDamage: 20,
  },
};
export const ELITE_AFFIX_ORDER = ['armored', 'frenzied', 'volatile'];
export const ELITE_SPAWN_CHANCE = 0.06;
export const ELITE_KILL_POINT_BONUS = 6;

export const BOSSES = {
  butcher: {
    id: 'butcher',
    name: 'The Butcher',
    title: 'Wave 3 Boss',
    desc: 'A crazed undead butcher. Cleaves through barricades and survivors alike.',
    hp: 560,
    speed: 80,
    dmg: 22,
    attackDelay: 1.05,
    radius: 17,
    killPoints: 60,
    wave: 3,
    ability: 'slam',
    shape: 'butcher',
    color: '#b47662',
    dark: '#6e3f34',
    eye: '#ffb02e',
  },
  nightmare: {
    id: 'nightmare',
    name: 'Nightmare',
    title: 'Wave 5 Boss',
    desc: 'A rare mutation that blinks through the dark and tears through anything close.',
    hp: 840,
    speed: 100,
    dmg: 26,
    attackDelay: 0.9,
    radius: 16,
    killPoints: 90,
    wave: 5,
    ability: 'blink',
    shape: 'nightmare',
    color: '#4b3b66',
    dark: '#241a38',
    eye: '#ff4d6a',
  },
  bonemesh: {
    id: 'bonemesh',
    name: 'Bonemesh',
    title: 'Final Boss',
    desc: 'A towering ossuary horror. Rains bone shards and calls the horde to its side.',
    hp: 1180,
    speed: 70,
    dmg: 24,
    attackDelay: 1.1,
    radius: 17,
    killPoints: 140,
    wave: 6,
    ability: 'bones',
    shape: 'bonemesh',
    color: '#c9bfa3',
    dark: '#6f6650',
    eye: '#8ef2dd',
  },
};

// Spawn pressure per wave: cost-per-second budget and active horde cap.
export const WAVE_PRESSURE = [
  { budget: 1.25, cap: 10 },
  { budget: 1.75, cap: 14 },
  { budget: 2.35, cap: 18 },
  { budget: 3.1, cap: 23 },
  { budget: 3.9, cap: 28 },
  { budget: 4.9, cap: 34 },
];

export const WAVE_BOSSES = { 3: 'butcher', 5: 'nightmare', 6: 'bonemesh' };

// ---------- Boss Rush (solo Survivor gauntlet) ----------
export const BOSS_RUSH_MODIFIERS = {
  frenzied: {
    id: 'frenzied',
    name: 'Frenzied',
    desc: 'Boss moves and strikes 25% faster.',
    speedMul: 1.25,
    attackDelayMul: 0.8,
  },
  armored: {
    id: 'armored',
    name: 'Armored',
    desc: 'Boss has 30% more health.',
    hpMul: 1.3,
  },
  relentless: {
    id: 'relentless',
    name: 'Relentless',
    desc: 'More support zombies join the fight and arrive faster.',
    supportBonus: 2,
    supportInterval: 4.2,
  },
};

// Five short timed boss encounters; each round ends when its boss dies or the timer expires.
export const BOSS_RUSH_ROUNDS = [
  { bossId: 'butcher', modifier: 'frenzied', support: 1, time: 32 },
  { bossId: 'nightmare', modifier: 'armored', support: 2, time: 34 },
  { bossId: 'butcher', modifier: 'relentless', support: 2, time: 36 },
  { bossId: 'nightmare', modifier: 'frenzied', support: 2, time: 38 },
  { bossId: 'bonemesh', modifier: 'armored', support: 3, time: 45 },
];

export const MEDALS = {
  survivor: { name: 'Survivor', desc: 'Held the line until the sixth wave ended.' },
  last_human: { name: 'Last Human', desc: 'Won even after the rest of the squad had fallen.' },
  butcher: { name: 'Horde Breaker', desc: 'Killed 25 or more zombies in a single run.' },
  architect: { name: 'Architect', desc: 'Built or repaired barricades at least 10 times.' },
  boss_slayer: { name: 'Giant Slayer', desc: 'Put down a boss zombie.' },
  sharpshooter: { name: 'Sharpshooter', desc: 'Landed 45% or more of your shots in a run.' },
  untouchable: { name: 'Untouchable', desc: 'Finished a run without being turned.' },
  party_saver: { name: 'Team Player', desc: 'Kept every squadmate alive through a full run.' },
  guardian_angel: { name: 'Guardian Angel', desc: 'Revived a downed co-op teammate during a Survivor or Endless run.' },
  outbreak: { name: 'Outbreak', desc: 'Turned every AI survivor before wave six ended.' },
  predator: { name: 'Predator', desc: 'Personally infected all three survivors in a single run.' },
  relentless: { name: 'Relentless', desc: 'Won as the horde without your zombie being destroyed.' },
  outlast: { name: 'Outlast', desc: 'Survived ten or more waves in Endless Horde.' },
  all_fronts: { name: 'All Fronts', desc: 'Encountered all nine weather fronts in a single Endless Horde run.' },
  service_denied: { name: 'Service Denied', desc: 'Won on Subway Station without entering the central service room.' },
  night_line: { name: 'Night Line', desc: 'Reached wave 10 of Endless Horde on Subway Station without entering the central service room.' },
  glass_ceiling: { name: 'Glass Ceiling', desc: 'Won a Survivor run on Rooftop Mall without any survivor taking skylight glass damage.' },
  night_shift: { name: 'Night Shift', desc: 'Reached wave 10 of Endless Horde on Rooftop Mall.' },
  dockworker: { name: 'Dockworker', desc: 'Won a Survivor run on Harbor Docks.' },
  night_pier: { name: 'Night Pier', desc: 'Reached wave 10 of Endless Horde on Harbor Docks.' },
  home_guard: { name: 'Home Guard', desc: 'Won a Survivor run on Old House.' },
  porch_light: { name: 'Porch Light', desc: 'Reached wave 10 of Endless Horde on Old House.' },
  closing_time: { name: 'Closing Time', desc: 'Won a Survivor run on Dead Mall.' },
  after_hours: { name: 'After Hours', desc: 'Reached wave 10 of Endless Horde on Dead Mall.' },
  first_seed: { name: 'First Seed', desc: 'Completed one Daily Challenge.' },
  three_day_run: { name: 'Three-Day Run', desc: 'Reached a three-day Daily Challenge streak.' },
  full_cycle: { name: 'Full Cycle', desc: 'Completed a seven-day Daily Challenge reward cycle.' },
  streak_keeper: { name: 'Streak Keeper', desc: 'Reached a fourteen-day best Daily Challenge streak.' },
  drill_rush: { name: 'Headshot Ace', desc: 'Finished Headshot Rush in 10 seconds or less.' },
  drill_swarm: { name: 'Swarm Breaker', desc: 'Scored at least 8 in Swarm Control.' },
  drill_boss: { name: 'Boss Burner', desc: 'Defeated The Butcher in Boss Burn in 15 seconds or less.' },
  drill_moving: { name: 'Fast Tracker', desc: 'Finished Moving Target in 20 seconds or less.' },
  drill_shuffle: { name: 'Deck Shuffler', desc: 'Finished Random Loadout in 25 seconds or less.' },
  mist_walker: { name: 'Mist Walker', desc: 'Won a Survivor run in Fog.' },
  storm_chaser: { name: 'Storm Chaser', desc: 'Won a Survivor run in Storm.' },
  blood_moon_survivor: { name: 'Blood Moon Survivor', desc: 'Won a Survivor run in Blood Moon.' },
};

// ---------- In-run bounty contracts ----------
export const BOUNTY_COUNT = 3;
export const BOUNTY_POOLS = {
  survivor: [
    {
      id: 'b_melee_kills',
      key: 'meleeKills',
      name: 'Melee Kills',
      desc: 'Kill 6 zombies with melee attacks.',
      target: 6,
      reward: { points: 90, scrap: 6 },
    },
    {
      id: 'b_boards_built',
      key: 'boardsBuilt',
      name: 'Board Up',
      desc: 'Build 6 barricade boards.',
      target: 6,
      reward: { points: 80, scrap: 5 },
    },
    {
      id: 'b_repairs',
      key: 'repairs',
      name: 'Field Repairs',
      desc: 'Repair barricades 3 times.',
      target: 3,
      reward: { points: 90, scrap: 6 },
    },
    {
      id: 'b_boss_kills',
      key: 'bossKills',
      name: 'Boss Hunt',
      desc: 'Slay a boss zombie.',
      target: 1,
      reward: { points: 130, scrap: 8 },
    },
    {
      id: 'b_clean_wave',
      key: 'cleanWave',
      name: 'Clean Wave',
      desc: 'Clear a wave without taking any damage.',
      target: 1,
      reward: { points: 110, scrap: 8 },
    },
    {
      id: 'b_squad_survives',
      key: 'squadSurvives',
      name: 'All Present',
      desc: 'Finish a wave with the whole squad alive.',
      target: 1,
      reward: { points: 100, scrap: 7 },
    },
    {
      id: 'b_storm_reveal_kills',
      key: 'stormRevealKills',
      weather: 'storm',
      name: 'Storm Strikes',
      desc: 'Kill 3 zombies while Storm lightning reveals the horde.',
      target: 3,
      reward: { points: 120, scrap: 7 },
    },
    {
      id: 'b_fog_clean_wave',
      key: 'fogCleanWave',
      weather: 'fog',
      name: 'Mist Survivor',
      desc: 'Survive a Fog wave without taking any damage.',
      target: 1,
      reward: { points: 110, scrap: 8 },
    },
    {
      id: 'b_snow_blizzard_kills',
      key: 'snowBlizzardKills',
      weather: 'snow',
      name: 'Blizzard Hunter',
      desc: 'Kill 3 zombies during a Snow blizzard gust.',
      target: 3,
      reward: { points: 140, scrap: 8 },
    },
  ],
  zombie: [
    {
      id: 'z_infections',
      key: 'zInfections',
      name: 'Spread Infection',
      desc: 'Infect 2 survivors.',
      target: 2,
      reward: { points: 110, scrap: 6 },
    },
    {
      id: 'z_damage',
      key: 'zDamage',
      name: 'Tear Them Down',
      desc: 'Deal 300 damage to survivors.',
      target: 300,
      reward: { points: 95, scrap: 5 },
    },
    {
      id: 'z_evolutions',
      key: 'zEvolutions',
      name: 'Apex Predator',
      desc: 'Buy 2 evolution upgrades.',
      target: 2,
      reward: { points: 120, scrap: 6 },
    },
  ],
};

// ---------- Endless Horde mode ----------
export const ENDLESS_PERK_INTERVAL = 3;
export const ENDLESS_WEATHER_INTERVAL = 3;
export const ENDLESS_WAVE_MILESTONES = [
  { wave: 10, points: 100, scrap: 10 },
  { wave: 20, points: 200, scrap: 20 },
  { wave: 30, points: 300, scrap: 30 },
  { wave: 40, points: 400, scrap: 40 },
  { wave: 50, points: 500, scrap: 50 },
];
export const ENDLESS_PERKS = {
  fury: {
    id: 'fury',
    name: 'Fury',
    icon: 'flame',
    color: '#ff6a4f',
    desc: '+12% weapon and melee damage for the whole squad per stack.',
  },
  fortitude: {
    id: 'fortitude',
    name: 'Fortitude',
    icon: 'shield',
    color: '#62d68f',
    desc: '+20 maximum health for you and +15% maximum health for the squad per stack.',
  },
  swift: {
    id: 'swift',
    name: 'Swift',
    icon: 'boot',
    color: '#5ad2d8',
    desc: '+8% movement speed for you and the squad per stack.',
  },
  scavenger: {
    id: 'scavenger',
    name: 'Scavenger',
    icon: 'magnet',
    color: '#f0b541',
    desc: '+15% points earned per stack.',
  },
};
export const ENDLESS_PERK_ORDER = ['fury', 'fortitude', 'swift', 'scavenger'];

// ---------- Playable Zombie Mode ----------
export const ZOMBIE_POINTS_PER_DAMAGE = 1 / 4;
export const ZOMBIE_INFECT_POINTS = 30;
export const ZOMBIE_RESPAWN_TIME = 3.5;
export const ZOMBIE_DEFAULT_CLASS = 'classic';

export const ZOMBIE_PLAYABLES = {
  classic: {
    id: 'classic',
    source: 'zombie',
    unlockWave: 1,
    clawDelay: 0.55,
    ability: null,
    desc: 'The default zombie. Balanced health and speed with no active ability.',
  },
  fresh: {
    id: 'fresh',
    source: 'zombie',
    unlockWave: 1,
    clawDelay: 0.48,
    ability: null,
    desc: 'Quick and fragile. Swarm survivors before they can reload.',
  },
  headcrab: {
    id: 'headcrab',
    source: 'zombie',
    unlockWave: 1,
    clawDelay: 0.4,
    ability: { type: 'pounce', name: 'Pounce', desc: 'Leap forward and bite a survivor in your path.', cooldown: 2.8, distance: 130, dmg: 12 },
    desc: 'Tiny, fast and hard to hit. Great for slipping through barricades.',
  },
  ghoul: {
    id: 'ghoul',
    source: 'zombie',
    unlockWave: 2,
    clawDelay: 0.62,
    ability: null,
    desc: 'Toxic claws slow survivors you strike. Durable and relentless.',
  },
  fast: {
    id: 'fast',
    source: 'zombie',
    unlockWave: 2,
    clawDelay: 0.4,
    ability: { type: 'pounce', name: 'Pounce', desc: 'Leap across open ground and tear into a survivor.', cooldown: 3.0, distance: 175, dmg: 14 },
    desc: 'A bony sprinter built for chasing down wounded survivors.',
  },
  bloated: {
    id: 'bloated',
    source: 'zombie',
    unlockWave: 2,
    clawDelay: 0.85,
    ability: { type: 'detonate', name: 'Detonate', desc: 'Burst into toxic bile, hurting nearby survivors and barricades. Destroys your current body.', cooldown: 7, radius: 105, dmg: 28, boardDmg: 80 },
    desc: 'A walking bomb. Slow, but its explosion can break a fortified room wide open.',
  },
  poison: {
    id: 'poison',
    source: 'zombie',
    unlockWave: 3,
    clawDelay: 0.7,
    ability: { type: 'spit', name: 'Toxic Spit', desc: 'Lob a toxic glob that damages and slows survivors.', cooldown: 2.6, dmg: 15 },
    desc: 'A durable ranged zombie that chokes survivors out of cover.',
  },
  lurker: {
    id: 'lurker',
    source: 'zombie',
    unlockWave: 4,
    clawDelay: 0.45,
    ability: null,
    desc: 'Fast and vicious. Closes distance before survivors can react.',
  },
  lacerator: {
    id: 'lacerator',
    source: 'zombie',
    unlockWave: 5,
    clawDelay: 0.38,
    ability: null,
    desc: 'A blur of claws. Spawns a headcrab when destroyed.',
  },
  butcher: {
    id: 'butcher',
    source: 'boss',
    unlockWave: 3,
    clawDelay: 0.75,
    ability: { type: 'slam', name: 'Cleave Slam', desc: 'Smash the ground around you, badly hurting survivors and barricades.', cooldown: 5, radius: 108, dmg: 32, boardDmg: 95 },
    desc: 'Boss class. A hulking butcher with crushing melee and a barricade-shattering slam.',
  },
  nightmare: {
    id: 'nightmare',
    source: 'boss',
    unlockWave: 5,
    clawDelay: 0.65,
    ability: { type: 'blink', name: 'Shadow Blink', desc: 'Teleport toward your aim and strike everything at the destination.', cooldown: 5, distance: 210, dmg: 26, radius: 70 },
    desc: 'Boss class. Blinks through the dark to punish survivors who keep their distance.',
  },
  bonemesh: {
    id: 'bonemesh',
    source: 'boss',
    unlockWave: 6,
    clawDelay: 0.85,
    ability: { type: 'bones', name: 'Bone Volley', desc: 'Fire a fan of bone shards and call two horde zombies to your side.', cooldown: 6.5, dmg: 13, summon: 2 },
    desc: 'Final boss class. A towering ossuary horror that rains bone shards and commands the horde.',
  },
};

export const ZOMBIE_CLASS_ORDER = [
  'classic',
  'fresh',
  'headcrab',
  'ghoul',
  'fast',
  'bloated',
  'poison',
  'lurker',
  'lacerator',
  'butcher',
  'nightmare',
  'bonemesh',
];

export const EVOLUTIONS = {
  toughness: {
    id: 'toughness',
    name: 'Toughness',
    icon: 'medical',
    desc: '+30 maximum health for your zombie forms.',
    maxLevel: 3,
    costs: [30, 50, 75],
  },
  ferocity: {
    id: 'ferocity',
    name: 'Ferocity',
    icon: 'claw',
    desc: '+20% damage for claws and special abilities.',
    maxLevel: 3,
    costs: [30, 50, 75],
  },
  swiftness: {
    id: 'swiftness',
    name: 'Swiftness',
    icon: 'trinket',
    desc: '+10% movement speed.',
    maxLevel: 2,
    costs: [35, 60],
  },
  focus: {
    id: 'focus',
    name: 'Focus',
    icon: 'evolution',
    desc: '-18% ability cooldown.',
    maxLevel: 2,
    costs: [35, 60],
  },
  virulence: {
    id: 'virulence',
    name: 'Virulence',
    icon: 'grenade',
    desc: '+25% points earned from damaging and infecting survivors.',
    maxLevel: 2,
    costs: [25, 45],
  },
};

export const EVOLUTION_ORDER = ['toughness', 'ferocity', 'swiftness', 'focus', 'virulence'];

// ---------- Challenge mutators (optional solo Survivor / Endless modifiers) ----------
export const MUTATOR_XP_BONUS = 0.25;
export const MUTATORS = {
  blackout: {
    id: 'blackout',
    name: 'Blackout',
    desc: 'Lights fail on waves 2, 4 and 6.',
  },
  glass_cannon: {
    id: 'glass_cannon',
    name: 'Glass Cannon',
    desc: 'Survivors deal and take double damage.',
  },
  berserk_horde: {
    id: 'berserk_horde',
    name: 'Berserk Horde',
    desc: 'Zombies move 30% faster and points earned are increased by 50%.',
  },
  scarce_supplies: {
    id: 'scarce_supplies',
    name: 'Scarce Supplies',
    desc: 'Scrap rewards and pickups are halved.',
  },
  hardcore: {
    id: 'hardcore',
    name: 'Hardcore',
    desc: 'One life — downed squadmates stay down and your death ends the run immediately.',
  },
  blitz: {
    id: 'blitz',
    name: 'Blitz',
    desc: 'Waves are 25% shorter, zombies spawn faster, and points earned are increased by 50%.',
  },
};
export const MUTATOR_ORDER = ['blackout', 'glass_cannon', 'berserk_horde', 'scarce_supplies', 'hardcore', 'blitz'];

export function mutatorXpMultiplier(ids = []) {
  const active = Array.isArray(ids) ? MUTATOR_ORDER.filter((id) => ids.includes(id)) : [];
  return 1 + active.length * MUTATOR_XP_BONUS;
}

// ---------- Survivor role classes (solo Survivor / Endless) ----------
export const DEFAULT_ROLE = 'assault';
export const ROLES = {
  assault: {
    id: 'assault',
    name: 'Assault',
    desc: 'Weapon damage +25%. Starts with extra reserve ammunition.',
    start: { ammoMul: 1.6 },
    effects: { dmgMul: 1.25 },
  },
  engineer: {
    id: 'engineer',
    name: 'Engineer',
    desc: 'Barricade boards +50% stronger, repairs +50% faster, turrets 30% cheaper. Starts with +3 boards and a turret kit.',
    start: { boards: 3, turrets: 1 },
    effects: { boardHpMul: 1.5, repairMul: 1.5, turretCostMul: 0.7 },
  },
  medic: {
    id: 'medic',
    name: 'Medic',
    desc: 'Healing +50% stronger, squad regenerates 0.8 HP/s. Starts with an extra medical charge.',
    start: { med: 1 },
    effects: { healMul: 1.5, squadRegen: 0.8 },
  },
  scout: {
    id: 'scout',
    name: 'Scout',
    desc: 'Movement speed +15%, dash cooldown 40% shorter. Starts with an extra ration.',
    start: { rations: 1 },
    effects: { speedMul: 1.15, dashCdMul: 0.6 },
  },
};
export const ROLE_ORDER = ['assault', 'engineer', 'medic', 'scout'];

// ---------- Profile perk tree (permanent, account-wide passives) ----------
export const PERK_BRANCHES = [
  {
    id: 'survival',
    name: 'Survival',
    desc: 'Tougher body, harder to put down.',
    nodes: ['survival_vigor', 'survival_resilience'],
  },
  {
    id: 'combat',
    name: 'Combat',
    desc: 'Hit harder and reload faster.',
    nodes: ['combat_marksman', 'combat_quickhands'],
  },
  {
    id: 'scavenging',
    name: 'Scavenging',
    desc: 'Start richer, salvage more, learn faster.',
    nodes: ['scavenging_stash', 'scavenging_scrapper', 'scavenging_scholar'],
  },
];

export const PERK_NODES = {
  survival_vigor: {
    id: 'survival_vigor',
    branch: 'survival',
    name: 'Vigor',
    icon: 'heart',
    desc: 'Harden your body against the night. Each rank raises your maximum health.',
    maxRank: 3,
    requires: null,
    perRank: { maxHp: 10 },
    effectText: (rank) => (rank > 0 ? `+${rank * 10} max health` : 'No bonus yet'),
    nextText: (rank) => `+10 max health (total +${(rank + 1) * 10})`,
  },
  survival_resilience: {
    id: 'survival_resilience',
    branch: 'survival',
    name: 'Resilience',
    icon: 'shield',
    desc: 'Shrug off blows that would drop anyone else.',
    maxRank: 3,
    requires: { id: 'survival_vigor', rank: 2 },
    perRank: { dmgTaken: 0.06 },
    effectText: (rank) => (rank > 0 ? `${Math.round(rank * 6)}% less damage taken` : 'No bonus yet'),
    nextText: (rank) => `6% less damage taken (total ${(rank + 1) * 6}%)`,
  },
  combat_marksman: {
    id: 'combat_marksman',
    branch: 'combat',
    name: 'Marksman',
    icon: 'target',
    desc: 'Every shot and swing lands with extra force.',
    maxRank: 3,
    requires: null,
    perRank: { dmg: 0.06 },
    effectText: (rank) => (rank > 0 ? `+${rank * 6}% weapon damage` : 'No bonus yet'),
    nextText: (rank) => `+6% weapon damage (total +${(rank + 1) * 6}%)`,
  },
  combat_quickhands: {
    id: 'combat_quickhands',
    branch: 'combat',
    name: 'Quick Hands',
    icon: 'reload',
    desc: 'Reload magazines faster between volleys.',
    maxRank: 3,
    requires: { id: 'combat_marksman', rank: 2 },
    perRank: { reload: 0.1 },
    effectText: (rank) => (rank > 0 ? `Reload ${rank * 10}% faster` : 'No bonus yet'),
    nextText: (rank) => `Reload 10% faster (total ${(rank + 1) * 10}%)`,
  },
  scavenging_stash: {
    id: 'scavenging_stash',
    branch: 'scavenging',
    name: 'Field Stash',
    icon: 'coins',
    desc: 'Stash extra points to spend before the first wave.',
    maxRank: 3,
    requires: null,
    perRank: { startPoints: 30 },
    effectText: (rank) => (rank > 0 ? `+${rank * 30} starting points` : 'No bonus yet'),
    nextText: (rank) => `+30 starting points (total +${(rank + 1) * 30})`,
  },
  scavenging_scrapper: {
    id: 'scavenging_scrapper',
    branch: 'scavenging',
    name: 'Scrapper',
    icon: 'scrap',
    desc: 'Squeeze more usable scrap out of everything you salvage.',
    maxRank: 3,
    requires: null,
    perRank: { scrap: 0.15 },
    effectText: (rank) => (rank > 0 ? `+${rank * 15}% scrap gain` : 'No bonus yet'),
    nextText: (rank) => `+15% scrap gain (total +${(rank + 1) * 15}%)`,
  },
  scavenging_scholar: {
    id: 'scavenging_scholar',
    branch: 'scavenging',
    name: 'Fast Learner',
    icon: 'spark',
    desc: 'Turn every hard-won lesson into more profile XP.',
    maxRank: 3,
    requires: { id: 'scavenging_scrapper', rank: 2 },
    perRank: { xp: 0.05 },
    effectText: (rank) => (rank > 0 ? `+${rank * 5}% XP gain` : 'No bonus yet'),
    nextText: (rank) => `+5% XP gain (total +${(rank + 1) * 5}%)`,
  },
};

export const PERK_NODE_ORDER = PERK_BRANCHES.flatMap((b) => b.nodes);

export function perkRank(profile, nodeId) {
  const node = PERK_NODES[nodeId];
  if (!node) return 0;
  const raw = profile?.perks?.[nodeId];
  const rank = Number.isFinite(raw) ? Math.floor(raw) : 0;
  return Math.max(0, Math.min(node.maxRank, rank));
}

export function perkPointsEarned(profile) {
  return (
    Math.max(0, Math.floor(Number(profile?.level) || 0)) +
    Math.max(0, Math.floor(Number(profile?.bonusPerkPoints) || 0))
  );
}

export function perkPointsSpent(profile) {
  return PERK_NODE_ORDER.reduce((sum, id) => sum + perkRank(profile, id), 0);
}

export function perkPointsAvailable(profile) {
  return Math.max(0, perkPointsEarned(profile) - perkPointsSpent(profile));
}

export function perkPrereqMet(profile, nodeId) {
  const node = PERK_NODES[nodeId];
  if (!node) return false;
  if (!node.requires) return true;
  return perkRank(profile, node.requires.id) >= (node.requires.rank || 1);
}

export function getPerkEffects(profile) {
  const fx = { maxHp: 0, dmgTakenMul: 1, dmgMul: 1, reloadMul: 1, startPoints: 0, scrapMul: 1, xpMul: 1 };
  for (const id of PERK_NODE_ORDER) {
    const node = PERK_NODES[id];
    const rank = perkRank(profile, id);
    if (!rank) continue;
    const per = node.perRank || {};
    if (per.maxHp) fx.maxHp += per.maxHp * rank;
    if (per.dmgTaken) fx.dmgTakenMul *= Math.max(0.2, 1 - per.dmgTaken * rank);
    if (per.dmg) fx.dmgMul *= 1 + per.dmg * rank;
    if (per.reload) fx.reloadMul *= Math.max(0.2, 1 - per.reload * rank);
    if (per.startPoints) fx.startPoints += per.startPoints * rank;
    if (per.scrap) fx.scrapMul *= 1 + per.scrap * rank;
    if (per.xp) fx.xpMul *= 1 + per.xp * rank;
  }
  fx.maxHp = Math.round(fx.maxHp);
  fx.startPoints = Math.round(fx.startPoints);
  return fx;
}

// ---------- Selectable weather variants (deployment screen, per map) ----------
export const WEATHERS = {
  clear: {
    id: 'clear',
    name: 'Clear',
    desc: 'A still night with open skies.',
    effect: 'Baseline conditions',
    effectDesc: 'No weather modifiers — baseline visibility, lamps and footing.',
    darknessMul: 1,
    fogDensity: 0,
    lampMul: 1,
    rain: 0,
    ash: 0,
    wet: 0,
    lightning: 0,
    reloadMul: 1,
    maskedFootsteps: 0,
  },
  rain: {
    id: 'rain',
    name: 'Rain',
    desc: 'Cold drizzle streaks the dark and slicks the floor.',
    effect: 'Masked footsteps',
    effectDesc: 'Rain masks footsteps — zombies without line of sight trail 15% slower.',
    darknessMul: 1.04,
    fogDensity: 0.2,
    lampMul: 0.92,
    rain: 1,
    ash: 0,
    wet: 0.85,
    lightning: 0,
    reloadMul: 1,
    maskedFootsteps: 0.15,
  },
  fog: {
    id: 'fog',
    name: 'Fog',
    desc: 'A thick bank of fog swallows every lamp.',
    effect: 'Reduced lamp radius',
    effectDesc: 'Lamp radius reduced by 38% — lit pools shrink and visibility drops.',
    darknessMul: 1.06,
    fogDensity: 1,
    lampMul: 0.62,
    rain: 0,
    ash: 0,
    wet: 0.2,
    lightning: 0,
    reloadMul: 1,
    maskedFootsteps: 0,
  },
  ash: {
    id: 'ash',
    name: 'Ash',
    desc: 'Drifting ash and embers choke the air.',
    effect: 'Clogged reloads',
    effectDesc: 'Ash fouls weapons — reloads take 10% longer.',
    darknessMul: 1.08,
    fogDensity: 0.4,
    lampMul: 1,
    rain: 0,
    ash: 1,
    wet: 0,
    lightning: 0,
    reloadMul: 1.1,
    maskedFootsteps: 0,
  },
  storm: {
    id: 'storm',
    name: 'Storm',
    desc: 'Sheets of rain, rolling thunder and stabbing lightning.',
    effect: 'Lightning reveals',
    effectDesc: 'Lightning flashes briefly reveal the whole map and the horde.',
    darknessMul: 1.05,
    fogDensity: 0.3,
    lampMul: 0.9,
    rain: 1.4,
    ash: 0,
    wet: 1,
    lightning: 1,
    reloadMul: 1,
    maskedFootsteps: 0,
  },
  snow: {
    id: 'snow',
    name: 'Snow',
    desc: 'Slow snow drifts down while frost creeps across every surface. Periodic blizzard gusts thicken the snow and cut visibility.',
    effect: 'Slowed zombies',
    effectDesc: 'Snow chills the dead — zombies move 10% slower. Blizzard gusts periodically sweep the map, thickening the snow and briefly reducing visibility.',
    darknessMul: 1,
    fogDensity: 0,
    lampMul: 1,
    rain: 0,
    ash: 0,
    wet: 0,
    snow: 1,
    frost: 1,
    lightning: 0,
    reloadMul: 1,
    maskedFootsteps: 0,
    zombieSpeedMul: 0.9,
  },
  bloodmoon: {
    id: 'bloodmoon',
    name: 'Blood Moon',
    desc: 'A crimson moon stains the sky red while embers drift on a hot wind.',
    effect: 'Frenzied dead',
    effectDesc: 'The blood moon drives the horde into a frenzy — zombies move 10% faster and lamp reach is slightly reduced.',
    darknessMul: 1.04,
    fogDensity: 0,
    lampMul: 0.88,
    rain: 0,
    ash: 0,
    wet: 0,
    snow: 0,
    frost: 0,
    lightning: 0,
    reloadMul: 1,
    maskedFootsteps: 0,
    zombieSpeedMul: 1.1,
    bloodMoon: 1,
  },
  sandstorm: {
    id: 'sandstorm',
    name: 'Sandstorm',
    desc: 'Dry ochre wind drives stinging grit across the map. Periodic dust walls sweep through and heavily cut visibility.',
    effect: 'Dust walls',
    effectDesc: 'Sandstorm dust tints the air ochre — periodic warned dust walls sweep across the map and heavily cut visibility for a few seconds.',
    darknessMul: 1.04,
    fogDensity: 0.25,
    lampMul: 1,
    rain: 0,
    ash: 0,
    wet: 0,
    snow: 0,
    frost: 0,
    lightning: 0,
    reloadMul: 1,
    maskedFootsteps: 0,
    sand: 1,
  },
  hailstorm: {
    id: 'hailstorm',
    name: 'Hailstorm',
    desc: 'Icy skies drop rattling hail across the map. Periodic hail bursts cut visibility and slow anyone caught in the open.',
    effect: 'Hail bursts',
    effectDesc: 'Hail batters the map — periodic warned hail bursts briefly cut visibility and slow survivors caught outdoors until they pass.',
    darknessMul: 1.05,
    fogDensity: 0.2,
    lampMul: 1,
    rain: 0,
    ash: 0,
    wet: 0,
    snow: 0,
    frost: 0,
    lightning: 0,
    reloadMul: 1,
    maskedFootsteps: 0,
    hail: 1,
  },
};

export const WEATHER_ORDER = ['clear', 'rain', 'fog', 'ash', 'storm', 'snow', 'bloodmoon', 'sandstorm', 'hailstorm'];

// ---------- Career milestone goals ----------
export const MILESTONE_CATEGORIES = [
  { id: 'combat', name: 'Combat', desc: 'Put the dead down and prove your aim.' },
  { id: 'survival', name: 'Survival', desc: 'Outlast the horde and take on the hardest nights.' },
  { id: 'scavenging', name: 'Scavenging', desc: 'Stockpile, build and explore every corner of the outbreak.' },
];
export const MILESTONE_CATEGORY_ORDER = MILESTONE_CATEGORIES.map((c) => c.id);

const milestoneNum = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const milestoneCareer = (profile) => (profile && profile.career && typeof profile.career === 'object' ? profile.career : {});
const milestoneKills = (profile, enemyId) => milestoneNum(milestoneCareer(profile).killsByType?.[enemyId]);
const milestoneTotalKills = (profile) => {
  const career = milestoneCareer(profile);
  let sum = 0;
  for (const value of Object.values(career.killsByType || {})) sum += milestoneNum(value);
  return Math.max(sum, milestoneNum(profile?.totalKills));
};
const milestonePoints = (profile) =>
  Math.max(milestoneNum(milestoneCareer(profile).pointsEarned), milestoneNum(profile?.totalPoints));
const milestoneHardWins = (profile) => {
  let count = 0;
  for (const rec of Object.values(profile?.bestWave || {})) {
    if (rec && rec.victory && (rec.difficulty === 'hard' || rec.difficulty === 'nightmare')) count++;
  }
  return count;
};
const milestoneEndlessBest = (profile) => {
  let best = 0;
  for (const mapRec of Object.values(profile?.endlessBest || {})) {
    if (!mapRec || typeof mapRec !== 'object') continue;
    for (const rec of Object.values(mapRec)) {
      best = Math.max(best, milestoneNum(rec?.waves));
    }
  }
  return best;
};
const milestoneDailyDone = (profile) => {
  let count = 0;
  for (const rec of Object.values(profile?.daily?.days || {})) {
    if (rec && rec.completed) count++;
  }
  return count;
};
const milestoneBossRushCleared = (profile) => {
  let cleared = 0;
  for (const mapRec of Object.values(profile?.bossRushBest || {})) {
    if (!mapRec || typeof mapRec !== 'object') continue;
    for (const rec of Object.values(mapRec)) {
      if (rec && rec.bestTime != null) cleared = 1;
    }
  }
  return Math.max(milestoneNum(milestoneCareer(profile).winsByMode?.bossrush), cleared);
};
const milestoneMaps = (profile) => {
  const known = ['oldhouse', 'deadmall', 'asylum', 'ravenholm', 'subway', 'harbor', 'rooftopmall', 'cargoship', 'hospital', 'amusement'];
  const seen = new Set();
  const career = milestoneCareer(profile);
  for (const id of known) {
    if (milestoneNum(career.runsByMap?.[id]) > 0) seen.add(id);
    for (const key of ['bestWave', 'endlessBest', 'bossRushBest', 'zombieBest', 'mutatorBest']) {
      const rec = profile?.[key]?.[id];
      if (rec && typeof rec === 'object' && Object.keys(rec).length > 0) seen.add(id);
    }
  }
  return seen.size;
};
const milestoneRoles = (profile) => {
  const plays = milestoneCareer(profile).rolePlays || {};
  return ROLE_ORDER.filter((id) => milestoneNum(plays[id]) > 0).length;
};
const milestoneMutators = (profile) => {
  const runs = milestoneCareer(profile).mutatorRuns || {};
  return MUTATOR_ORDER.filter((id) => milestoneNum(runs[id]) > 0).length;
};

const milestoneDef = (id, category, name, desc, icon, target, reward, progress, unit = '') => ({
  id,
  category,
  name,
  desc,
  icon,
  target,
  unit,
  reward,
  progress,
});

export const MILESTONES = {
  fresh_dead_100: milestoneDef(
    'fresh_dead_100',
    'combat',
    'Fresh Dead Hunter',
    'Kill 100 Fresh Dead across any run.',
    'target',
    100,
    { xp: 150, perkPoints: 1 },
    (p) => milestoneKills(p, 'fresh')
  ),
  boss_slayer_10: milestoneDef(
    'boss_slayer_10',
    'combat',
    'Giantslayer',
    'Slay 10 boss zombies across all runs.',
    'flame',
    10,
    { xp: 250, perkPoints: 1 },
    (p) => milestoneNum(milestoneCareer(p).bossKills)
  ),
  horde_500: milestoneDef(
    'horde_500',
    'combat',
    'Horde Breaker',
    'Kill 500 zombies across all runs.',
    'claw',
    500,
    { xp: 220, perkPoints: 1 },
    (p) => milestoneTotalKills(p)
  ),
  shots_200: milestoneDef(
    'shots_200',
    'combat',
    'Dead-Eye',
    'Land 200 firearm hits across all runs.',
    'pistol',
    200,
    { xp: 180, perkPoints: 1 },
    (p) => milestoneNum(milestoneCareer(p).shotsHit)
  ),
  boss_rush_clear: milestoneDef(
    'boss_rush_clear',
    'combat',
    'Gauntlet Runner',
    'Clear a Boss Rush run.',
    'spark',
    1,
    { xp: 300, perkPoints: 2 },
    (p) => milestoneBossRushCleared(p)
  ),
  waves_100: milestoneDef(
    'waves_100',
    'survival',
    'Last Line Standing',
    'Survive 100 total waves across all modes.',
    'shield',
    100,
    { xp: 220, perkPoints: 1 },
    (p) => milestoneNum(milestoneCareer(p).wavesSurvived)
  ),
  hard_win: milestoneDef(
    'hard_win',
    'survival',
    'Hard Victory',
    'Win a Survivor run on Hard difficulty or Nightmare.',
    'crown',
    1,
    { xp: 300, perkPoints: 2 },
    (p) => milestoneHardWins(p)
  ),
  endless_20: milestoneDef(
    'endless_20',
    'survival',
    'Endless Voyager',
    'Reach wave 20 in Endless Horde.',
    'clock',
    20,
    { xp: 260, perkPoints: 1 },
    (p) => milestoneEndlessBest(p)
  ),
  daily_10: milestoneDef(
    'daily_10',
    'survival',
    'Daily Devotion',
    'Complete 10 Daily Challenges.',
    'calendar',
    10,
    { xp: 300, perkPoints: 2 },
    (p) => milestoneDailyDone(p)
  ),
  playtime_60: milestoneDef(
    'playtime_60',
    'survival',
    'Seasoned Survivor',
    'Spend 60 total minutes in runs across all modes.',
    'hourglass',
    60,
    { xp: 150, perkPoints: 1 },
    (p) => Math.floor(milestoneNum(milestoneCareer(p).playtime) / 60),
    'min'
  ),
  points_10000: milestoneDef(
    'points_10000',
    'scavenging',
    'Point Hoarder',
    'Earn 10,000 lifetime points.',
    'coins',
    10000,
    { xp: 200, perkPoints: 1 },
    (p) => milestonePoints(p)
  ),
  barricades_100: milestoneDef(
    'barricades_100',
    'scavenging',
    'Master Carpenter',
    'Build 100 barricade boards across all runs.',
    'hammer',
    100,
    { xp: 180, perkPoints: 1 },
    (p) => milestoneNum(milestoneCareer(p).barricadesBuilt)
  ),
  maps_6: milestoneDef(
    'maps_6',
    'scavenging',
    'Cartographer',
    'Complete runs on six different maps.',
    'map',
    6,
    { xp: 250, perkPoints: 1 },
    (p) => milestoneMaps(p)
  ),
  roles_4: milestoneDef(
    'roles_4',
    'scavenging',
    'Wear Every Hat',
    'Play solo Survivor or Endless as each of the four roles.',
    'boot',
    4,
    { xp: 180, perkPoints: 1 },
    (p) => milestoneRoles(p)
  ),
  mutators_5: milestoneDef(
    'mutators_5',
    'scavenging',
    'Rule Breaker',
    'Try five challenge mutators in solo Survivor or Endless.',
    'evolution',
    5,
    { xp: 220, perkPoints: 1 },
    (p) => milestoneMutators(p)
  ),
};

export const MILESTONE_ORDER = [
  'fresh_dead_100',
  'boss_slayer_10',
  'horde_500',
  'shots_200',
  'boss_rush_clear',
  'waves_100',
  'hard_win',
  'endless_20',
  'daily_10',
  'playtime_60',
  'points_10000',
  'barricades_100',
  'maps_6',
  'roles_4',
  'mutators_5',
];

export function milestoneProgress(milestoneId, profile) {
  const def = MILESTONES[milestoneId];
  if (!def) return { current: 0, target: 1, pct: 0, done: false };
  const current = Math.max(0, Math.floor(Number(def.progress(profile)) || 0));
  const target = Math.max(1, Math.floor(Number(def.target) || 1));
  return {
    current,
    target,
    pct: Math.min(100, Math.round((current / target) * 100)),
    done: current >= target,
  };
}

export function milestoneSummary(profile) {
  const claimedMap = profile && profile.milestonesClaimed && typeof profile.milestonesClaimed === 'object' ? profile.milestonesClaimed : {};
  let completed = 0;
  let claimed = 0;
  let claimable = 0;
  for (const id of MILESTONE_ORDER) {
    const prog = milestoneProgress(id, profile);
    const isClaimed = !!claimedMap[id];
    if (prog.done) completed++;
    if (isClaimed) claimed++;
    if (prog.done && !isClaimed) claimable++;
  }
  return { total: MILESTONE_ORDER.length, completed, claimed, claimable };
}

// ---------- Training Range timed drills ----------

export const TRAINING_DRILLS = [
  {
    id: 'headshot_rush',
    name: 'Headshot Rush',
    icon: 'target',
    mode: 'rush',
    metric: 'time',
    description: 'Destroy 8 Fresh Dead targets as fast as possible. Your fastest completion time is saved.',
    targetId: 'fresh',
    targetCount: 8,
    timeLimit: 0,
    reloadLimit: null,
    timerLabel: 'Time',
    counterLabel: 'Targets',
    medalId: 'drill_rush',
    medalThreshold: 10,
  },
  {
    id: 'swarm_control',
    name: 'Swarm Control',
    icon: 'skull',
    mode: 'swarm',
    metric: 'score',
    description: 'Survive a 30-second scripted wave of 10 targets with only 2 reloads. Destroy as many as you can.',
    sequence: ['fresh', 'fresh', 'classic', 'fresh', 'fast', 'fresh', 'classic', 'fast', 'fresh', 'classic'],
    spawnPoints: [
      { x: 420, y: 95 },
      { x: 340, y: 245 },
      { x: 450, y: 170 },
      { x: 300, y: 85 },
      { x: 390, y: 220 },
      { x: 455, y: 115 },
      { x: 310, y: 190 },
      { x: 430, y: 265 },
      { x: 350, y: 120 },
      { x: 460, y: 215 },
    ],
    targetCount: 10,
    timeLimit: 30,
    reloadLimit: 2,
    timerLabel: 'Time left',
    counterLabel: 'Destroyed',
    medalId: 'drill_swarm',
    medalThreshold: 8,
  },
  {
    id: 'boss_burn',
    name: 'Boss Burn',
    icon: 'flame',
    mode: 'boss',
    metric: 'time',
    description: 'Defeat The Butcher before the 35-second timer expires. Your fastest kill time is saved.',
    targetId: 'butcher',
    targetCount: 1,
    timeLimit: 35,
    reloadLimit: null,
    timerLabel: 'Time left',
    counterLabel: 'Boss',
    medalId: 'drill_boss',
    medalThreshold: 15,
  },
  {
    id: 'moving_target',
    name: 'Moving Target',
    icon: 'target',
    mode: 'rush',
    metric: 'time',
    description: 'Destroy 10 patrolling Fresh Dead targets as fast as possible. The target moves only while the drill is running.',
    targetId: 'fresh',
    targetCount: 10,
    timeLimit: 0,
    reloadLimit: null,
    timerLabel: 'Time',
    counterLabel: 'Targets',
    patrolTarget: true,
    medalId: 'drill_moving',
    medalThreshold: 20,
  },
  {
    id: 'random_loadout',
    name: 'Random Loadout',
    icon: 'dice',
    mode: 'rush',
    metric: 'time',
    description: 'Roll a fresh random weapon, role, trinkets, target motion and weather, then destroy 8 Fresh Dead targets as fast as possible. Your fastest time is saved.',
    targetId: 'fresh',
    targetCount: 8,
    timeLimit: 0,
    reloadLimit: null,
    timerLabel: 'Time',
    counterLabel: 'Targets',
    randomLoadout: true,
    medalId: 'drill_shuffle',
    medalThreshold: 25,
  },
];

export const TRAINING_DRILL_BY_ID = Object.fromEntries(TRAINING_DRILLS.map((drill) => [drill.id, drill]));
export const TRAINING_DRILL_ORDER = TRAINING_DRILLS.map((drill) => drill.id);

export const TIPS = [
  'Wooden boards buy time, not immortality. Layer a doorway before a wave starts.',
  'Zombies that cannot path around a barricade will tear it down. Watch for splinters.',
  'Points come from damage and kills. Spending them at the Arsenal crate is how you scale.',
  'Headcrabs die instantly to a crowbar. Save your bullets for the big ones.',
  'Popping a Bloated Zombie next to its friends hurts them too. Mind the bile.',
  'A well-placed Frag Grenade can erase a doorway full of zombies.',
  'Sprinting out of a doorway? Dash with Space to slip past grasping hands.',
  'On Subway Station the express does not stop: when the horn sounds and the rails strobe, get off the tracks.',
  'Subway Station rewards nerve: staying out of the central service room earns its own medals.',
  'At Harbor Docks the gantry crane horns before a container swings across the marked lane — never stand under the hook.',
  'At Rooftop Mall the skylight warning lamps flicker before glass falls — clear the marked zone, barricades and all.',
];

export const BESTIARY_ORDER = ['fresh', 'classic', 'headcrab', 'ghoul', 'fast', 'bloated', 'poison', 'lurker', 'lacerator', 'supply_runner', 'screamer', 'brute', 'spitter'];

export const MAP_UNLOCK_HINT = 'No map is locked. Each has its own layout, mood and barricade choke points.';
