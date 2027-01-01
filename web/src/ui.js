// DOM UI: menus, loadout picker, in-game HUD, touch controls, shop, pause, results.

import {
  WEAPONS,
  TOOLS,
  TRINKETS,
  SHOP_SUPPLIES,
  SHOP_AMMO,
  DIFFICULTIES,
  AMMO,
  ZOMBIES,
  BOSSES,
  BESTIARY_ORDER,
  ELITE_AFFIXES,
  ELITE_AFFIX_ORDER,
  TIPS,
  WAVE_LENGTHS,
  PREP_TIME,
  INTERMISSION_TIME,
  NUMBER_OF_WAVES,
  MAX_TRINKETS_IN_RUN,
  ZOMBIE_PLAYABLES,
  ZOMBIE_CLASS_ORDER,
  ZOMBIE_DEFAULT_CLASS,
  EVOLUTIONS,
  EVOLUTION_ORDER,
  ENDLESS_PERKS,
  ENDLESS_PERK_ORDER,
  ENDLESS_PERK_INTERVAL,
  ENDLESS_WEATHER_INTERVAL,
  ENDLESS_WAVE_MILESTONES,
  COMPONENTS,
  COMPONENT_ORDER,
  WEAPON_VARIANTS,
  WEAPON_VARIANT_ORDER,
  MEDALS,
  MUTATORS,
  MUTATOR_ORDER,
  MUTATOR_XP_BONUS,
  mutatorXpMultiplier,
  ROLES,
  ROLE_ORDER,
  DEFAULT_ROLE,
  BOSS_RUSH_ROUNDS,
  BOSS_RUSH_MODIFIERS,
  PERK_BRANCHES,
  PERK_NODES,
  PERK_NODE_ORDER,
  perkRank,
  perkPointsEarned,
  perkPointsSpent,
  perkPointsAvailable,
  perkPrereqMet,
  WEATHERS,
  WEATHER_ORDER,
  MILESTONES,
  MILESTONE_ORDER,
  MILESTONE_CATEGORIES,
  MILESTONE_CATEGORY_ORDER,
  milestoneProgress,
  milestoneSummary,
  TRAINING_DRILL_BY_ID,
  TRAINING_DRILL_ORDER,
} from './config.js';
import { MAP_LIST, getMap } from './maps.js';
import {
  todayKey,
  getDailyChallenge,
  dailyDateParts,
  formatDailyLongDate,
  formatDailyShortDate,
  shiftDateKey,
  lastNDateKeys,
  computeDailyStreak,
  syncDailyStreak,
  dailyResultLabel,
  DAILY_STREAK_TRACK_LENGTH,
  dailyStreakRewardForDay,
  dailyStreakRewardLabel,
  nextDailyStreakReward,
  syncDailyRewardTrack,
  applyDailyStreakRewards,
  DAILY_WEEKLY_CRATES,
  dailyWeekStartKey,
  DAILY_MEDAL_ORDER,
  nextDailyWeeklyCrate,
  syncDailyWeeklyCrates,
  awardDailyMedals,
  evaluateDailyBonusObjective,
  dailyWeatherForChallenge,
} from './daily.js';
import {
  SCRAP_EXCHANGE_UPGRADES,
  SCRAP_EXCHANGE_BY_ID,
  SCRAP_EXCHANGE_ORDER,
  SCRAP_EXCHANGE_PACKS,
  SCRAP_PACK_STOCK_CAP,
  SCRAP_FREEZE_TOKEN_OFFER,
  SCRAP_FREEZE_TOKEN_PRICE,
  buyScrapUpgrade,
  buyScrapPack,
  buyScrapFreezeToken,
  getOwnedScrapUpgrades,
  getScrapPackStock,
  getFreezeTokenOfferState,
} from './scrapExchange.js';
import {
  $id,
  clamp,
  formatTime,
  loadProfile,
  saveProfile,
  addXP,
  startingWorth,
  xpForNextLevel,
  loadLoadout,
  saveLoadout,
  clearProfile,
  defaultProfile,
  normalizeCareer,
  prefersTouch,
  unlockFieldGuide,
  TARGET_MOTION_IDS,
  normalizeTargetMotion,
  targetMotionLabel,
} from './utils.js';
import { TrainingRange, awardTrainingDrillMedals, rollTrainingSetup, TARGET_RESILIENCE, TARGET_RESILIENCE_ORDER, targetResilienceDef, scaledPracticeHp } from './training.js';

function esc(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const LEVEL_TITLES = [
  [25, 'Legend of the Outbreak'],
  [18, 'Nightmare Warden'],
  [13, 'Barricade Baron'],
  [9, 'Ghoul Hunter'],
  [6, 'Veteran'],
  [4, 'Survivor'],
  [2, 'Scavenger'],
  [1, 'Novice'],
];

function levelTitle(level) {
  for (const [min, title] of LEVEL_TITLES) if (level >= min) return title;
  return 'Novice';
}

function formatPlaytime(sec) {
  const total = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function fmtNum(n) {
  return Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US');
}

const RUN_HISTORY_FILTERS = [
  { id: 'all', name: 'All' },
  { id: 'survivor', name: 'Survivor' },
  { id: 'endless', name: 'Endless' },
  { id: 'bossrush', name: 'Boss Rush' },
  { id: 'zombie', name: 'Zombie' },
];

const RUN_HISTORY_MODE_NAMES = {
  survivor: 'Survivor',
  endless: 'Endless',
  bossrush: 'Boss Rush',
  zombie: 'Zombie',
};

const TRAINING_TABS = ['weapon', 'role', 'trinket', 'target', 'weather', 'drills'];
const WEATHER_ICON_NAMES = {
  clear: 'weather-clear',
  rain: 'weather-rain',
  fog: 'weather-fog',
  ash: 'weather-ash',
  storm: 'weather-storm',
  snow: 'snowflake',
  bloodmoon: 'weather-bloodmoon',
  sandstorm: 'weather-sandstorm',
  hailstorm: 'weather-hailstorm',
};
const TRAINING_ROLE_ICONS = {
  assault: 'pistol',
  engineer: 'hammer',
  medic: 'medical',
  scout: 'boot',
};
const TRAINING_TRINKET_ICONS = {
  kevlar: 'shield',
  speed_boots: 'boot',
  scavenger: 'magnet',
  ammo_vest: 'ammo',
  quick_hands: 'reload',
  thick_skin: 'heart',
  regeneration: 'heart',
  vitality: 'heart',
  lucky_coin: 'coins',
};

function formatHistoryDate(ts) {
  const date = new Date(Number(ts));
  if (!Number.isFinite(date.getTime()) || date.getTime() <= 0) return '—';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${months[date.getMonth()]} ${date.getDate()} · ${hh}:${mm}`;
}

function iconSvg(name) {
  const base = '<svg viewBox="0 0 24 24" aria-hidden="true">';
  switch (name) {
    case 'pistol':
      return base + '<path d="M3 8h13l2 3 2 1v3h-5l-1-3H9l-1 7H4l2-7H3z"/></svg>';
    case 'shotgun':
      return base + '<path d="M2 9h19v3h-8l-2 2H9l-1 6H4l1-8H2z"/></svg>';
    case 'smg':
      return base + '<path d="M3 8h15l2 3v3h-4v4h-4v-4H8v4H4v-4H3z"/></svg>';
    case 'rifle':
      return base + '<path d="M1 10h18l2 2-2 2h-6l-2 3H8l1-5H6v5H3v-5H1z"/></svg>';
    case 'crossbow':
      return base + '<path d="M12 3l3 5H9zM11 8h2v12l7-4v2l-8 4-8-4v-2l7 4z"/></svg>';
    case 'melee':
      return base + '<path d="M19 3l2 2-9 11 3 3-2 2-4-4-5 5-2-2 5-5-4-4 2-2 3 3z"/></svg>';
    case 'hammer':
      return base + '<path d="M14 3l7 7-3 3-7-7zM12 7l2 2-8 12-3-3z"/></svg>';
    case 'boards':
      return base + '<path d="M3 5h18v3H3zM3 10h18v3H3zM3 15h18v3H3z"/></svg>';
    case 'medical':
      return base + '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>';
    case 'food':
      return base + '<path d="M7 3h10l-1 8a4 4 0 0 1-3 3v7h-2v-7a4 4 0 0 1-3-3z"/></svg>';
    case 'grenade':
      return base + '<path d="M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0-3h4v3h-4zM8 4l2 2-2 1z"/></svg>';
    case 'trap':
      return base + '<path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 2.4a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2zM3 11h5.2l1 2-1 2H3zm18 0h-5.2l-1 2 1 2H21zM11 0h2v4h-2zm0 20h2v4h-2z"/></svg>';
    case 'turret':
      return base + '<path d="M4 14h11v4H4zM12 9l8-3 1 3-8 3zM7 18h2v3H7zM14 18h2v3h-2z"/></svg>';
    case 'ammo':
      return base + '<path d="M5 8h3v11H5zM10 8h3v11h-3zM15 8h3v11h-3zM5 4h3v3H5zM10 4h3v3h-3zM15 4h3v3h-3z"/></svg>';
    case 'trinket':
      return base + '<path d="M12 3l7 5-7 13L5 8zM12 6l-4 3 4 8 4-8z"/></svg>';
    case 'claw':
      return base + '<path d="M4 3c4 3 7 7 9 13l-2 1C9 11 6 7 3 5zm6-1c3 3 5 7 6 12l-2 1c-1-4-3-8-6-11zm6 0c2 3 3 6 3 10l-2 1c0-4-1-7-3-10z"/></svg>';
    case 'evolution':
      return base + '<path d="M12 2l7 6h-4v7h4l-7 7-7-7h4V8H5zm-2 8v5l2 2 2-2v-5z"/></svg>';
    case 'barrel':
      return base + '<path d="M6 5h12v14H6zM4 8h2v2H4zm0 6h2v2H4zm14-6h2v2h-2zm0 6h2v2h-2zM9 3h6v2H9z" fill-rule="evenodd"/></svg>';
    case 'sawblade':
      return base + '<path d="M12 2l2.2 3.1 3.6-1.2 1 3.7 3.7 1-1.2 3.6L22 12l-3.1 2.2 1.2 3.6-3.7 1-1 3.7-3.6-1.2L12 22l-2.2-3.1-3.6 1.2-1-3.7-3.7-1 1.2-3.6L2 12l3.1-2.2-1.2-3.6 3.7-1 1-3.7 3.6 1.2zm0 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/></svg>';
    case 'energy':
      return base + '<path d="M12 2l6 6-6 14L6 8zm0 4.5L8.7 9.8 12 17.5l3.3-7.7z"/></svg>';
    case 'flame':
      return base + '<path d="M12 2c2 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-5 .5 1.5 1.2 2.4 2 3 .2-3 .7-5.5 1-8z"/></svg>';
    case 'flamethrower':
      return base + '<path d="M3 9h7v6H3zM4.5 6h4v3h-4zM10 11h5l2-2v6l-2-2h-5z"/><path d="M19.5 10c1.3 1.2 1.9 2.1 1.9 3.1a1.9 1.9 0 0 1-3.8 0c0-1 .6-1.9 1.9-3.1z"/></svg>';
    case 'chainsaw':
      return base + '<path d="M2 8h6v8H2zM8 10h13v4H8zM9 7.5l2 1.5v1.5L9 9zm3 0l2 1.5v1.5L12 9zm3 0l2 1.5v1.5L15 9zm3 0l2 1.5v1.5L18 9zM9 14.5l2 1.5v1.5l-2-1.5zm3 0l2 1.5v1.5l-2-1.5zm3 0l2 1.5v1.5l-2-1.5zm3 0l2 1.5v1.5l-2-1.5z"/></svg>';
    case 'shield':
      return base + '<path d="M12 2l8 3v6c0 5-3.4 8.6-8 11-4.6-2.4-8-6-8-11V5z"/></svg>';
    case 'boot':
      return base + '<path d="M5 4h5v7l6 2 3 3v3H5z"/></svg>';
    case 'magnet':
      return base + '<path d="M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0z"/></svg>';
    case 'propane':
      return base + '<path d="M9 4h6v2h-6zm-2 3h10v13H7zm3 3v7h4v-7zm1-7h2V1h-2z"/></svg>';
    case 'workbench':
      return base + '<path d="M3 6h18v4H3zm2 6h5v7H5zm7 0h7v2h-7zm0 4h7v2h-7z"/></svg>';
    case 'scrap':
      return base + '<path d="M4 6l5 2-2 5 5-2 1 5 4-5 3 2-6 8-2-4-5 2 1-5-5 1z"/></svg>';
    case 'voucher':
      return base + '<path fill-rule="evenodd" d="M3 5h18v4.2a2.8 2.8 0 0 0 0 5.6V19H3v-4.2a2.8 2.8 0 0 0 0-5.6zm5 3v8h2V8zm4 1h6v2h-6zm0 4h4v2h-4z"/></svg>';
    case 'gift':
      return base + '<path d="M3 8h18v4h-1v9H4v-9H3zm8 0v13h2V8zM7 4a2.5 2.5 0 0 1 4.2-1.8L12 3l.8-.8A2.5 2.5 0 1 1 17 5v3h-2V5a.5.5 0 0 0-1-.8L12 6l-2-1.8A.5.5 0 0 0 9 5v3H7z"/></svg>';
    case 'snowflake':
      return base + '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M4.2 9.4l3.4-.6-.6-3.4M19.8 14.6l-3.4.6.6 3.4M19.8 9.4l-3.4-.6.6-3.4M4.2 14.6l3.4.6-.6 3.4"/></g></svg>';
    case 'weather-clear':
      return base + '<path d="M13.5 2a8.5 8.5 0 1 0 8.2 10.7A7.2 7.2 0 0 1 13.5 2z"/>';
    case 'weather-rain':
      return base + '<path d="M7.2 12.5h9.6a3.9 3.9 0 0 0 .6-7.8A5.6 5.6 0 0 0 7 5.7a3.6 3.6 0 0 0 .2 6.8zM6 15h2l-1 4H5zm5 0h2l-1 4h-2zm5 0h2l-1 4h-2z"/>';
    case 'weather-fog':
      return base + '<path d="M4 7h16v2H4zm3 4h10v2H7zm-3 4h16v2H4z"/>';
    case 'weather-ash':
      return base + '<path d="M7.2 12h9.6a3.9 3.9 0 0 0 .6-7.8A5.6 5.6 0 0 0 7 5.2a3.6 3.6 0 0 0 .2 6.8zM5 15h2v2H5zm4 1h2v2H9zm4-1h2v2h-2zm4 1h2v2h-2z"/>';
    case 'weather-storm':
      return base + '<path d="M13.5 2L5 13.5h5L9 22l9-12h-5.2z"/>';
    case 'weather-bloodmoon':
      return base + '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm3.2 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8.8 12a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zm5.7 2.4a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/>';
    case 'weather-sandstorm':
      return base + '<path d="M3 8h11a3 2.6 0 1 0-2.8-3.2M3 12h15a2.8 2.4 0 1 1-2.6 3M3 16h9a2.2 1.9 0 1 0-2.1 2.4"/><circle cx="18" cy="17" r=".9"/><circle cx="14" cy="20" r=".7"/><circle cx="8" cy="20" r=".7"/>';
    case 'weather-hailstorm':
      return base + '<path d="M7 11h10a4 4 0 0 0 .6-8A5.5 5.5 0 0 0 7 4.4 3.6 3.6 0 0 0 7 11z"/><circle cx="8" cy="15" r="1"/><circle cx="12" cy="19" r="1"/><circle cx="16" cy="15" r="1"/><circle cx="10" cy="21" r=".7"/><circle cx="14" cy="21" r=".7"/>';
    case 'heart':
      return base + '<path d="M12 21s-7-4.6-9.2-8.8C1 8.7 3 5 6.6 5c2 0 3.4 1 4.4 2.4l1 1.4 1-1.4C14 6 15.4 5 17.4 5 21 5 23 8.7 21.2 12.2 19 16.4 12 21 12 21z"/></svg>';
    case 'target':
      return base + '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM11 0h2v5h-2zm0 19h2v5h-2zM0 11h5v2H0zm19 0h5v2h-5zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>';
    case 'reload':
      return base + '<path d="M12 4a8 8 0 1 0 7.5 5.2h-2.4A5.8 5.8 0 1 1 12 6.2V9l4.5-3.6L12 1.8z"/></svg>';
    case 'dice':
      return base + '<path fill-rule="evenodd" d="M4 4h16v16H4zm3 3a1.4 1.4 0 1 0 0 2.8A1.4 1.4 0 0 0 7 7zm10 0a1.4 1.4 0 1 0 0 2.8A1.4 1.4 0 0 0 17 7zM12 10.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM7 14.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zm10 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"/></svg>';
    case 'coins':
      return base + '<path d="M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zm-8 5.5C4 10.2 7.6 11.5 12 11.5s8-1.3 8-3V11c0 1.7-3.6 3-8 3s-8-1.3-8-3zm0 4C4 14.2 7.6 15.5 12 15.5s8-1.3 8-3V15c0 1.7-3.6 3-8 3s-8-1.3-8-3z"/></svg>';
    case 'spark':
      return base + '<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg>';
    case 'none':
      return base + '<path d="M5 12h14v2H5z"/></svg>';
    case 'skull':
      return base + '<path d="M12 2a8 8 0 0 0-8 8c0 3 1.5 5.2 4 6.4V20h8v-3.6c2.5-1.2 4-3.4 4-6.4a8 8 0 0 0-8-8zm-3.2 7.4a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zm6.4 0a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zM10 17h4v2h-4z"/></svg>';
    case 'flag':
      return base + '<path d="M5 3h2v18H5zM8 4h11l-2.5 4L19 12H8z"/></svg>';
    case 'crown':
      return base + '<path d="M3 18h18l-1.5-9-4.5 4-3-6-3 6-4.5-4zM5 20h14v2H5z"/></svg>';
    case 'clock':
      return base + '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm-1 3h2v4.2l3 1.8-1 1.7-4-2.4z"/></svg>';
    case 'calendar':
      return base + '<path d="M4 4h16v18H4zm2 5v11h12V9zm2-7h2v4H8zm6 0h2v4h-2zM7 11h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 15h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/></svg>';
    case 'hourglass':
      return base + '<path fill-rule="evenodd" d="M6 2h12v2h-1v2.5L13.5 12 17 17.5V20h1v2H6v-2h1v-2.5L10.5 12 7 6.5V4H6zm3 3v1.3l3 4.7 3-4.7V5zm0 11.4V20h6v-3.6l-3-4.7z"/></svg>';
    case 'map':
      return base + '<path fill-rule="evenodd" d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zm7 1.4v11.6l4 1.4V7.8zm6 1.8v11.6l3-1V6.8z"/></svg>';
    case 'trophy':
      return base + '<path d="M7 3h10v3h4v3a5 5 0 0 1-4.6 5 7 7 0 0 1-3.4 4.3V20h4v2H7v-2h4v-1.7A7 7 0 0 1 7.6 14 5 5 0 0 1 3 9V6h4zm0 5H5v1a3 3 0 0 0 2 2.8zm10 0v3.8A3 3 0 0 0 19 9V8z"/></svg>';
    default:
      return base + '<circle cx="12" cy="12" r="8"/></svg>';
  }
}


const GUIDE_TABS = [
  { id: 'enemies', label: 'Enemies' },
  { id: 'weapons', label: 'Weapons' },
  { id: 'trinkets', label: 'Trinkets' },
  { id: 'maps', label: 'Maps' },
  { id: 'weather', label: 'Weather' },
];
const GUIDE_ENEMY_ORDER = [...BESTIARY_ORDER, ...Object.keys(BOSSES)];
const GUIDE_BASE_WEAPON_ORDER = Object.keys(WEAPONS).filter((id) => !WEAPONS[id].isVariant);

const GUIDE_ENEMY_TIPS = {
  fresh: 'Drop them first — their speed makes them dangerous in packs.',
  classic: 'Keep a doorway between you and the pack; boarded doors slow them down.',
  headcrab: 'A crowbar or any wide swing pulps them before they can close in.',
  ghoul: 'Kill them at range — their claws slow your movement.',
  fast: 'Strafe sideways when they lunge, then punish them during the recovery.',
  bloated: 'Pop them from range; their death blast hurts survivors and damages barricades.',
  poison: 'Break line of sight or use cover — their globs are slow but toxic.',
  lurker: 'Watch the dark edges and keep your light swept across open flanks.',
  lacerator: 'Kill it cleanly and back away — a headcrab bursts out of the body.',
  supply_runner: 'Chase it down first — its glowing pack drops a bonus bundle of points, boards, ammo and a weapon component for the squad.',
  screamer: 'When a Screamer winds up its shriek, back away or kill it first — the scream briefly speeds every zombie near it and an alert shows in the HUD.',
  brute: 'Meet a Brute in the open and sidestep its heavy swing — the strike knocks survivors back and tears through barricades much faster, and its health climbs every wave.',
  spitter: 'Its globs splash into brief acid pools — keep moving out of the splash and break line of sight to stop the next lob.',
  butcher: 'Dodge the ground slam, keep moving, and repair barricades after he leaves.',
  nightmare: 'Keep your distance until the blink lands, then punish it before it strikes again.',
  bonemesh: 'Strafe the bone fan and thin out the summoned horde before focusing the boss.',
};

const GUIDE_BOSS_ABILITY = {
  butcher: 'Cleave Slam — winds up, then smashes the ground around it, hurting survivors and damaging barricades.',
  nightmare: 'Shadow Blink — teleports toward a survivor and strikes everything at the destination.',
  bonemesh: 'Bone Volley — fires a fan of bone shards and calls horde zombies to its side.',
};

const GUIDE_MAP_TIPS = {
  oldhouse: 'The farmhouse has tight interior chokepoints; board the doorways and fall back toward the Arsenal Crate room.',
  deadmall: 'Four entrances and six storefronts: board the entrances early and watch the long concourse sightlines.',
  asylum: 'Zombies spawn inside the ward wings — clear them early and keep the nurse-station doors boarded.',
  ravenholm: 'Use the warehouse as your fallback point and keep the street cars between you and the spawns.',
  subway: 'Stay off the tracks when the express horn sounds and use ticket gates as layered barricade choke points.',
  harbor: 'The crane lane is a death trap when the horn sounds; fight around the container stacks and keep the pier path clear.',
  rooftopmall: 'When the skylight warning lamps flicker, clear the marked zone — falling glass shreds zombies, survivors and damaged barricades, and the rooftop service corridor holds the Arsenal Crate.',
  cargoship: 'When the ship horn sounds and the deck warning lights flash, clear the marked cargo hook lane; the engine room holds the Arsenal Crate behind four barricade doors and the narrow hull catwalks are a tight fallback route.',
  hospital: 'When the generator warning hum rises, expect the halls to go dark and lights to flicker; fall back through the central reception choke point and defend the basement generator room holding the Arsenal Crate.',
  amusement: 'When the coaster warning bells ring, get off the marked track around the fairground plaza; the maintenance shed holds the Arsenal Crate and the ride queue corridors make layered barricade chokepoints.',
};

const GUIDE_WEATHER_TIPS = {
  clear: 'Baseline conditions — practice a map on Clear before adding weather pressure.',
  rain: 'Rain masks zombie footsteps outside line of sight; watch the wet sheen to read open lanes.',
  fog: 'Lamps reach only 62% as far in Fog — stay near lit pools and avoid long open corridors.',
  ash: 'Reloads take 10% longer — top off between waves and keep a melee fallback ready.',
  storm: 'Lightning flashes briefly reveal the map; use them to read the horde and stay clear of strike warnings.',
  snow: 'Zombies move 10% slower in Snow; when a blizzard gust is announced, expect visibility to drop for a few seconds.',
  bloodmoon: 'Zombies move 10% faster under the Blood Moon — keep room to back off and protect your barricades.',
  sandstorm: 'When a dust wall warning sounds, expect ochre grit to heavily cut visibility for a few seconds; hold a tight position and wait for it to pass.',
  hailstorm: 'When a hail burst warning sounds, visibility drops and anyone caught outdoors moves 30% slower until it passes — duck indoors or hold a tight position.',
};

function guideZombieSpecial(def) {
  const bits = [];
  if (def.supplyRunner) bits.push('Carries a glowing supply backpack and drops a bonus bundle for the squad when killed');
  if (def.screamer) bits.push('Periodically winds up a piercing shriek that briefly speeds nearby zombies');
  if (def.brute) bits.push('Heavy strike knocks survivors back and damages barricades faster');
  if (def.spitter) bits.push('Lobs corrosive globs that leave brief damaging puddles on the floor');
  if (def.waveHpGrowth) bits.push('Health scales up with each wave');
  if (def.toxic) bits.push('Toxic claws slow survivors');
  if (def.lunge) bits.push('Lunges across open ground');
  if (def.explosive) bits.push('Bursts into toxic bile on death');
  if (def.ranged && !def.spitter) bits.push('Lobs toxic globs from range');
  if (def.spawnsCrab) bits.push('Spawns a headcrab when killed');
  if (def.small) bits.push('Small, fast target');
  if (!bits.length) bits.push('Standard melee attacker');
  return bits.join(' · ');
}

function guideWeaponSpecial(def) {
  const bits = [];
  if (def.chainsaw) bits.push('Rapid damage ticks while revved; the heat meter overheats and forces a short cooldown instead of using ammo');
  if (def.flame) bits.push('Short-range cone of flame that sets zombies burning and leaves small fire patches');
  if (def.explosive) bits.push(`Explosive impact (${def.explosive.radius} radius, ${def.explosive.dmg} damage)`);
  if (def.ricochet) bits.push('Rounds ricochet once off walls');
  if (def.pierce > 0) bits.push(`Pierces ${def.pierce + 1} targets`);
  if (def.auto) bits.push('Fully automatic fire');
  if (def.cleave > 1) bits.push(`Cleaves up to ${def.cleave} zombies`);
  if (def.headcrabMul) bits.push(`×${def.headcrabMul} damage to headcrabs`);
  if (def.executeBonus) bits.push('Bonus damage to wounded zombies');
  if (def.eraseBonus) bits.push('Damage rises as the magazine empties');
  if (def.pellets > 1) bits.push(`${def.pellets} pellets per shot`);
  if (!bits.length) bits.push(def.class === 'melee' ? 'Reliable melee swing' : 'Standard single-shot fire');
  return bits.join(' · ');
}

function guideWeaponTip(def) {
  if (def.isVariant) return 'Craft it at the Workbench to keep the base weapon rhythm with upgraded stats; check ammo before a wave.';
  if (def.chainsaw) return 'Hold the trigger to saw through a target in fast ticks, then ease off before the heat meter fills — overheating locks the saw for a few seconds.';
  if (def.flame) return 'Get close and sweep the cone across packs — burning and fire patches add up, but the fuel drains fast, so reload before the horde closes in.';
  if (def.explosive) return 'Fire into packed groups and away from your own feet — the blast hurts survivors too.';
  if (def.pierce > 0) return 'Line up a corridor of zombies before firing so one bolt skewers the whole column.';
  if (def.ricochet) return 'Bounce rounds around corners when zombies bunch up in a doorway.';
  if (def.class === 'melee') return 'Fight in doorways and corners so zombies enter your swing arc one at a time.';
  if (def.pellets > 1) return 'Get close enough for most pellets to connect, then back off to reload.';
  if (def.auto) return 'Short controlled bursts keep the spread tight and stretch your reserve ammo.';
  return 'Aim for the head and keep spare ammo for boss waves.';
}

function codexIconSvg(category, id, def = null) {
  const base = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  const end = '</svg>';
  if (category === 'enemies') {
    switch (id) {
      case 'headcrab':
        return base + '<ellipse cx="12" cy="13" rx="5.5" ry="4"/><path d="M6.5 11 3 9M6.3 13H2.5M6.8 15 4 18M17.5 11 21 9M17.7 13h3.8M17.2 15 20 18M10 9l-1-3M14 9l1-3"/></svg>';
      case 'ghoul':
        return base + '<path d="M4 4c4 3 7 7 8.5 12M8 3c3 3 5 7 6 12M12 3c2 3 3.5 6.5 4 10M5 20h14"/></svg>';
      case 'fast':
        return base + '<path d="M3 12h8M7 8l4 4-4 4M12 8l4 4-4 4M17 8l4 4-4 4"/></svg>';
      case 'bloated':
        return base + '<circle cx="12" cy="13" r="7"/><path d="M9 10h.01M15 10h.01M9 15h6M12 2v3M5 4l2 2M19 4l-2 2"/></svg>';
      case 'poison':
        return base + '<path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10z"/><path d="M9 14a3 3 0 0 0 3 3"/></svg>';
      case 'lurker':
        return base + '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
      case 'lacerator':
        return base + '<path d="M4 4c4 3 7 7 8.5 12M8 3c3 3 5 7 6 12M12 3c2 3 3.5 6.5 4 10M5 20h14"/></svg>';
      case 'supply_runner':
        return base + '<path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><rect x="5" y="7" width="14" height="13" rx="2"/><path d="M9 4v3M15 4v3M9 12h6M12 9v6M2.5 11v4M21.5 11v4"/></svg>';
      case 'screamer':
        return base + '<circle cx="12" cy="12" r="5"/><path d="M9.5 11h.01M14.5 11h.01M10 14.5c1.2 1.2 2.8 1.2 4 0M18 7.5c1.4 1.2 1.4 3.8 0 5M21 5c2.4 2.2 2.4 7.8 0 10M6 7.5c-1.4 1.2-1.4 3.8 0 5M3 5c-2.4 2.2-2.4 7.8 0 10"/></svg>';
      case 'brute':
        return base + '<path d="M6 12V9.5a1.5 1.5 0 0 1 3 0V11M9 10.5V8a1.5 1.5 0 0 1 3 0V11M12 11V8.5a1.5 1.5 0 0 1 3 0V11M15 11v-1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a5 5 0 0 1-5-5v-3a1.5 1.5 0 0 1 3 0"/></svg>';
      case 'spitter':
        return base + '<path d="M9 3h6M10 3v5.5L5.6 16a2 2 0 0 0 1.8 3h9.2a2 2 0 0 0 1.8-3L14 8.5V3"/><path d="M8 14h8M12 18.5v2.5"/></svg>';
      case 'butcher':
        return base + '<path d="M5 4h9l3 5-3 4H5zM5 13h9v3H5zM8 16v5h3v-5"/><circle cx="15.5" cy="5.5" r="1"/></svg>';
      case 'nightmare':
        return base + '<path d="M16 4a8 8 0 1 0 4 12A6.5 6.5 0 0 1 16 4z"/><path d="M15 10h.01M18 13h.01"/></svg>';
      case 'bonemesh':
        return base + '<path d="M6 8a2.2 2.2 0 1 1 2.6 2.6l6.8 6.8A2.2 2.2 0 1 1 18 20a2.2 2.2 0 1 1-2.6-2.6L8.6 10.6A2.2 2.2 0 1 1 6 8z"/></svg>';
      default:
        return base + '<circle cx="12" cy="8" r="4.2"/><path d="M9.5 8.3h.01M14.5 8.3h.01M10 11.2h4M8 20c.6-3 2-4.2 4-4.2s3.4 1.2 4 4.2M8.5 17l-2 3M15.5 17l2 3"/></svg>';
    }
  }
  if (category === 'weapons') {
    switch (def?.icon || 'melee') {
      case 'pistol':
        return base + '<path d="M2 8h15v4h-4l-1 2H8l-1 5H4l1-5H2z"/></svg>';
      case 'shotgun':
        return base + '<path d="M2 10h18v3h-9l-3 2H5l-1 4H2z"/></svg>';
      case 'smg':
        return base + '<path d="M3 8h14v4h-3v3h-3v-3H7v5H4z"/></svg>';
      case 'rifle':
        return base + '<path d="M1 10h19v3h-8l-3 2H6v-3H1zM8 7h6v3"/></svg>';
      case 'crossbow':
        return base + '<path d="M12 3l4 6H8zM11 9v11M5 15l7-4 7 4M4 14l8 4 8-4"/></svg>';
      case 'flamethrower':
        return base + '<path d="M3 9h6v6H3zM4.5 6h3v3h-3zM9 11h5l2-2v6l-2-2H9z"/><path d="M19 10c1.4 1.2 2 2.2 2 3.2a2 2 0 0 1-4 0c0-1 .6-2 2-3.2z"/></svg>';
      case 'chainsaw':
        return base + '<path d="M3 8h5v8H3zM8 10h13v4H8zM9 7.5l2 1.5M12 7.5l2 1.5M15 7.5l2 1.5M18 7.5l2 1.5M9 16.5l2-1.5M12 16.5l2-1.5M15 16.5l2-1.5M18 16.5l2-1.5"/><path d="M4.5 5.5h2v2.5h-2z"/></svg>';
      default:
        return base + '<path d="M19 4l1.5 1.5-9 9-2-2 9-9zM11 13l-3 3M5 19l4-4M4 20l2-2"/></svg>';
    }
  }
  if (category === 'trinkets') {
    if (def?.icon === 'coins') {
      return base + '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.4"/><path d="M12 9v6M10.2 10.5h2.6a1.6 1.6 0 0 1 0 3.2h-2.6"/></svg>';
    }
    return base + '<path d="M12 3l7 5-7 13L5 8zM12 6l-4 3 4 8 4-8z"/></svg>';
  }
  if (category === 'weather') {
    switch (id) {
      case 'clear':
        return base + '<path d="M16.5 4.2a8 8 0 1 0 3.3 10.8 6.4 6.4 0 0 1-3.3-10.8z"/><path d="M18.5 3.5v2M21 6h-2"/>';
      case 'rain':
        return base + '<path d="M7 14h10a4 4 0 0 0 .6-8A5.5 5.5 0 0 0 7 7.4 3.6 3.6 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>';
      case 'fog':
        return base + '<path d="M4 8h16M6 12h12M4 16h16"/>';
      case 'ash':
        return base + '<path d="M7 13h10a4 4 0 0 0 .6-8A5.5 5.5 0 0 0 7 6.4 3.6 3.6 0 0 0 7 13z"/><circle cx="8" cy="17" r=".8"/><circle cx="12" cy="19" r=".8"/><circle cx="16" cy="17" r=".8"/>';
      case 'storm':
        return base + '<path d="M13 2L5 13h5l-1 9 9-12h-5z"/>';
      case 'snow':
        return base + '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5L4.2 16.5"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 9.5l3 .5-.5-3M19.5 14.5l-3-.5.5 3M19.5 9.5l-3 .5.5-3M4.5 14.5l3-.5-.5 3"/>';
      case 'bloodmoon':
        return base + '<circle cx="12" cy="12" r="8.5"/><circle cx="9.5" cy="10" r="1"/><circle cx="14" cy="14" r="1.4"/><path d="M7 16.5c1.5-1.2 3-1.8 4.5-1.8"/>';
      case 'sandstorm':
        return base + '<path d="M3 8h11a3 2.6 0 1 0-2.8-3.2M3 12h15a2.8 2.4 0 1 1-2.6 3M3 16h9a2.2 1.9 0 1 0-2.1 2.4"/><circle cx="18" cy="17" r=".9"/><circle cx="14" cy="20" r=".7"/><circle cx="8" cy="20" r=".7"/>';
      case 'hailstorm':
        return base + '<path d="M7 11h10a4 4 0 0 0 .6-8A5.5 5.5 0 0 0 7 4.4 3.6 3.6 0 0 0 7 11z"/><circle cx="8" cy="15" r="1"/><circle cx="12" cy="19" r="1"/><circle cx="16" cy="15" r="1"/><circle cx="10" cy="21" r=".7"/><circle cx="14" cy="21" r=".7"/>';
      default:
        return base + '<path d="M7 14h10a4 4 0 0 0 .6-8A5.5 5.5 0 0 0 7 7.4 3.6 3.6 0 0 0 7 14z"/>';
    }
  }
  switch (id) {
    case 'oldhouse':
      return base + '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-5h4v5"/></svg>';
    case 'deadmall':
      return base + '<path d="M4 8h16l-1 12H5zM8 8V6a4 4 0 0 1 8 0v2M9 12v4h6v-4"/></svg>';
    case 'asylum':
      return base + '<path d="M5 21V6h14v15M9 21v-5h6v5M12 7v4M10 9h4M3 21h18"/></svg>';
    case 'ravenholm':
      return base + '<path d="M3 12l5-4 5 4M11 12l5-4 5 4M5 11v9h14v-9M9 20v-5h4v5"/></svg>';
    case 'subway':
      return base + '<path d="M6 4h12v12a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3zM6 11h12M9 8h6M8 19l-2 2M16 19l2 2"/></svg>';
    case 'harbor':
      return base + '<path d="M12 3v16M9 6h6M5 12H3a9 9 0 0 0 18 0h-2M12 19a3 3 0 0 0 3-3H9a3 3 0 0 0 3 3z"/></svg>';
    case 'rooftopmall':
      return base + '<path d="M4 20V9l8-5 8 5v11M4 13h16M8 20v-4h8v4M9 9l6 4M15 9l-6 4"/></svg>';
    case 'cargoship':
      return base + '<path d="M3 15h18l-2 5H5zM6 15V9h12v6M9 9V6h6v3M12 3v3M7 20v2M17 20v2"/></svg>';
    case 'hospital':
      return base + '<path d="M4 21V7h16v14M8 21v-5h8v5M12 9v6M9 12h6M2 21h20"/></svg>';
    case 'amusement':
      return base + '<circle cx="12" cy="9" r="6"/><path d="M12 3v12M6 9h12M7.8 4.8l8.4 8.4M16.2 4.8l-8.4 8.4M9 20l3-4 3 4M7 22h10"/></svg>';
    default:
      return base + '<path d="M4 6h16v12H4zM4 10h16M9 6v12"/></svg>';
  }
}

function loadoutKind(id) {
  if (WEAPONS[id]) return WEAPONS[id].class;
  if (TOOLS[id]) return 'tool';
  if (TRINKETS[id]) return 'trinket';
  return null;
}

function itemWorth(id) {
  if (WEAPONS[id]) return WEAPONS[id].worth || 0;
  if (TOOLS[id]) return TOOLS[id].worth || 0;
  if (TRINKETS[id]) return TRINKETS[id].worth || 0;
  return 0;
}

function itemUnlock(id) {
  if (WEAPONS[id]) return WEAPONS[id].unlock || 1;
  if (TOOLS[id]) return TOOLS[id].unlock || 1;
  if (TRINKETS[id]) return TRINKETS[id].unlock || 1;
  return 1;
}

function weaponStatsLine(w) {
  if (w.class === 'melee') {
    if (w.chainsaw) {
      return `DMG ${w.dmg}/tick · RANGE ${w.range} · HEAT ${w.heatMax}`;
    }
    return `DMG ${w.dmg} · RANGE ${w.range} · SWING ${w.delay}s`;
  }
  if (w.flame) {
    return `DMG ${w.dmg}/tick · CLIP ${w.clip} · CONE ${w.range} · BURN`;
  }
  return `DMG ${w.dmg}${w.pellets > 1 ? '×' + w.pellets : ''} · CLIP ${w.clip} · ${w.delay}s${w.auto ? ' · AUTO' : ''}`;
}

export class UI {
  constructor(app) {
    this.app = app;
    this.profile = app.profile;
    this.activeGame = null;
    this.deploy = {
      mapId: app.loadout.map || 'oldhouse',
      difficultyId: app.loadout.difficulty || app.profile.settings.difficulty || 'standard',
      mode:
        app.loadout.mode === 'zombie'
          ? 'zombie'
          : app.loadout.mode === 'endless'
            ? 'endless'
            : app.loadout.mode === 'bossrush'
              ? 'bossrush'
              : 'survivor',
      items: Array.isArray(app.loadout.items) ? [...app.loadout.items] : ['crowbar', 'battleaxe_pistol', 'tool_barricade'],
      coop: app.loadout.mode !== 'zombie' && app.loadout.mode !== 'bossrush' && !!app.loadout.coop,
      mutators: Array.isArray(app.loadout.mutators) ? app.loadout.mutators.filter((id) => MUTATORS[id]) : [],
      role: ROLES[app.loadout.role] ? app.loadout.role : DEFAULT_ROLE,
      presetId: null,
    };
    if (!DIFFICULTIES[this.deploy.difficultyId]) this.deploy.difficultyId = 'standard';
    if (!MAP_LIST.some((m) => m.id === this.deploy.mapId)) this.deploy.mapId = 'oldhouse';
    this.deploy.mutators = MUTATOR_ORDER.filter((id) => this.deploy.mutators.includes(id));
    this.deploy.weather = this.weatherForMap(this.deploy.mapId);
    this.currentTab = 'guns';
    this.shopOpen = false;
    this.pauseOpen = false;
    this.classOpen = false;
    this.evolveOpen = false;
    this.modalHelpOpen = false;
    this.perkDraftOpen = false;
    this.perkDraftFocus = 0;
    this.perkDraftOptions = [];
    this._perkPadRaf = 0;
    this._perkPadPrev = {};
    this.recordsReturn = 'title';
    this.activeRecordsTab = 'medals';
    this.medalSearch = '';
    this.medalFilter = 'all';
    this.activeHistoryFilter = 'all';
    this.activeHistoryMapFilter = 'all';
    this.activeHistoryWeatherFilter = 'all';
    this.activeHistoryResultFilter = 'all';
    this.historySelectedIndex = null;
    this.guideReturn = 'title';
    this.activeGuideTab = 'enemies';
    this.guideSelected = null;
    this.guideDetailOpen = false;
    this.guideSearch = '';
    this.guideStatusFilter = 'all';
    this.statsReturn = 'title';
    this.milestonesReturn = 'title';
    this.activeMilestoneTab = 'combat';
    this.training = null;
    this.trainingTab = 'weapon';
    this.trainingState = { weaponId: 'battleaxe_pistol', roleId: 'assault', trinketIds: [], targetId: 'classic', targetMotion: 'stationary', weatherId: 'clear', targetAffix: 'none', targetResilience: 'normal' };
    this._trainingPresetDraft = '';
    this.trainingStatsCache = null;
    this.trainingDrillId = TRAINING_DRILL_ORDER[0] || null;
    this.perksFocus = null;
    this.scrapExchangeReturn = 'title';
    this.scrapExchangeSelected = SCRAP_EXCHANGE_ORDER[0];
    this.scrapExchangeFeedback = null;
    this.scrapPackFeedback = null;
    this.scrapTokenFeedback = null;
    this.dailyCalendarYear = null;
    this.dailyCalendarMonth = null;
    this.dailyCalendarSelected = null;
    this.squadRows = [];
    this.shopToastTimer = null;
    this.bannerTimer = null;
    this.invChips = {};
    this.slotChips = {};
    this.lastPromptKey = '';
    this.touchModeEnabled = false;
    this.shopPlayerIndex = 0;
    this._presetDraftName = '';
    this._promptCache = [null, null];
    this._progCache = [null, null];
    this._p2ChipSig = null;
    this._p2HpPct = null;
    this._p2HpText = null;
    this._p2Weapon = null;
    this._p2Ammo = null;
    this.init();
  }

  // ================= Initialization =================
  init() {
    this.initScreens();
    this.initHelp();
    this.initFieldGuide();
    this.initSettings();
    this.initDeployScreen();
    this.initShop();
    this.initZombieOverlays();
    this.initPerkDraft();
    this.initPause();
    this.initResult();
    this.initRecords();
    this.initHistory();
    this.initStats();
    this.initMilestones();
    this.initDaily();
    this.initDailyCalendar();
    this.initScrapExchange();
    this.initProfilePerks();
    this.initTraining();
    this.initTouch();
    this.initKeyboard();
    this.renderProfile();
    this.syncSettingsUI();
    this.applyTouchMode();
    this.showScreen('title');
  }

  initScreens() {
    document.querySelectorAll('[data-back]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.app.audio.uiClick();
        this.showScreen(btn.dataset.back || 'title');
      });
    });
    $id('btn-play').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openDeploy();
    });
    $id('btn-help').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.showScreen('help');
    });
    $id('btn-settings').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.showScreen('settings');
    });
    $id('btn-clear-best').addEventListener('click', () => this.handleResetProgress($id('btn-clear-best')));
    $id('pause-btn').addEventListener('click', () => this.togglePause());
    $id('skip-phase-btn').addEventListener('click', () => {
      if (this.activeGame) this.activeGame.skipPhase();
    });
    $id('extract-btn').addEventListener('click', () => {
      if (this.activeGame) this.activeGame.confirmExtraction();
    });
  }

  showScreen(name) {
    this.currentScreen = name;
    document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === `screen-${name}`));
    if (name === 'title') this.renderProfile();
  }

  initHelp() {
    const best = $id('bestiary');
    if (best) {
      let html = '';
      for (const id of BESTIARY_ORDER) {
        const def = ZOMBIES[id];
        if (!def) continue;
        html += `<div class="best"><span class="swatch" style="background:${def.color};color:${def.color}"></span><div><div class="best-name">${esc(def.name)} <span class="muted">· wave ${def.minWave}+</span></div><div class="best-desc">${esc(def.desc)}</div></div></div>`;
      }
      for (const def of Object.values(BOSSES)) {
        html += `<div class="best"><span class="swatch" style="background:${def.color};color:${def.eye}"></span><div><div class="best-name" style="color:${def.eye}">${esc(def.name)} <span class="muted">· ${esc(def.title)}</span></div><div class="best-desc">${esc(def.desc)}</div></div></div>`;
      }
      best.innerHTML = html;
    }
    const tips = $id('tips-list');
    if (tips) tips.innerHTML = TIPS.map((t) => `<li>${esc(t)}</li>`).join('');
  }

  initSettings() {
    const s = this.profile.settings;
    const sfx = $id('set-sfx');
    const music = $id('set-music');
    const bright = $id('set-bright');
    const shake = $id('set-shake');
    const assist = $id('set-assist');
    const touch = $id('set-touch');
    const diff = $id('set-difficulty');
    diff.innerHTML = Object.values(DIFFICULTIES)
      .map((d) => `<option value="${d.id}">${esc(d.name)}</option>`)
      .join('');
    sfx.addEventListener('input', () => {
      this.profile.settings.sfx = Number(sfx.value) / 100;
      this.app.audio.setVolumes(this.profile.settings.sfx, this.profile.settings.music);
      $id('sfx-val').textContent = `${Math.round(this.profile.settings.sfx * 100)}%`;
      saveProfile(this.profile);
    });
    music.addEventListener('input', () => {
      this.profile.settings.music = Number(music.value) / 100;
      this.app.audio.setVolumes(this.profile.settings.sfx, this.profile.settings.music);
      $id('music-val').textContent = `${Math.round(this.profile.settings.music * 100)}%`;
      saveProfile(this.profile);
    });
    bright.addEventListener('input', () => {
      this.profile.settings.brightness = Number(bright.value) / 100;
      this.app.renderer.brightness = this.profile.settings.brightness;
      $id('bright-val').textContent = `${Math.round(this.profile.settings.brightness * 100)}%`;
      saveProfile(this.profile);
    });
    shake.addEventListener('change', () => {
      this.profile.settings.shake = shake.checked;
      saveProfile(this.profile);
    });
    assist.addEventListener('change', () => {
      this.profile.settings.aimAssist = assist.checked;
      saveProfile(this.profile);
    });
    touch.addEventListener('change', () => {
      this.profile.settings.touch = touch.value;
      saveProfile(this.profile);
      this.applyTouchMode();
    });
    diff.addEventListener('change', () => {
      this.profile.settings.difficulty = diff.value;
      saveProfile(this.profile);
    });
    $id('btn-settings-done').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.showScreen('title');
    });
    $id('btn-settings-reset').addEventListener('click', () => this.handleResetProgress($id('btn-settings-reset')));
  }

  syncSettingsUI() {
    const s = this.profile.settings;
    $id('set-sfx').value = Math.round((s.sfx ?? 0.75) * 100);
    $id('set-music').value = Math.round((s.music ?? 0.45) * 100);
    $id('set-bright').value = Math.round((s.brightness ?? 1) * 100);
    $id('set-shake').checked = s.shake !== false;
    $id('set-assist').checked = s.aimAssist !== false;
    $id('set-touch').value = s.touch || 'auto';
    $id('set-difficulty').value = DIFFICULTIES[s.difficulty] ? s.difficulty : 'standard';
    $id('sfx-val').textContent = `${Math.round((s.sfx ?? 0.75) * 100)}%`;
    $id('music-val').textContent = `${Math.round((s.music ?? 0.45) * 100)}%`;
    $id('bright-val').textContent = `${Math.round((s.brightness ?? 1) * 100)}%`;
  }

  handleResetProgress(btn) {
    if (!btn.dataset.confirm) {
      btn.dataset.confirm = '1';
      btn.textContent = 'Click again to confirm reset';
      setTimeout(() => {
        if (btn.dataset.confirm) {
          delete btn.dataset.confirm;
          btn.textContent = btn.id === 'btn-clear-best' ? 'Reset progress' : 'Reset all progress';
        }
      }, 3500);
      return;
    }
    delete btn.dataset.confirm;
    btn.textContent = btn.id === 'btn-clear-best' ? 'Reset progress' : 'Reset all progress';
    clearProfile();
    const fresh = defaultProfile();
    Object.keys(this.profile).forEach((k) => delete this.profile[k]);
    Object.assign(this.profile, fresh);
    saveProfile(this.profile);
    this.app.loadout = loadLoadout();
    this.deploy = { mapId: 'oldhouse', difficultyId: 'standard', mode: 'survivor', items: ['crowbar', 'battleaxe_pistol', 'tool_barricade'], coop: false };
    this.syncSettingsUI();
    this.applyTouchMode();
    this.app.audio.setVolumes(this.profile.settings.sfx, this.profile.settings.music);
    this.app.renderer.brightness = this.profile.settings.brightness;
    this.renderProfile();
    this.app.audio.buy();
  }

  renderProfile() {
    const p = this.profile;
    $id('profile-level').textContent = p.level;
    $id('profile-title').textContent = levelTitle(p.level);
    const need = xpForNextLevel(p.level);
    const ratio = p.level >= 30 ? 1 : clamp(p.xp / need, 0, 1);
    $id('profile-xp-fill').style.width = `${Math.round(ratio * 100)}%`;
    $id('profile-xp-text').textContent = p.level >= 30 ? 'Maximum level reached' : `${p.xp} / ${need} XP to level ${p.level + 1}`;
    $id('profile-wins').textContent = p.wins;
    $id('profile-runs').textContent = p.runs;
    $id('profile-kills').textContent = p.totalKills;
    // Best record
    let best = null;
    for (const [mapId, rec] of Object.entries(p.bestWave || {})) {
      if (!rec) continue;
      if (!best || (rec.victory && !best.victory) || (rec.victory === best.victory && rec.wave > best.wave)) {
        best = { ...rec, mapId };
      }
    }
    const bestEl = $id('profile-best');
    if (!best) {
      bestEl.textContent = 'No runs on record. The night is waiting.';
    } else {
      const mapName = MAP_LIST.find((m) => m.id === best.mapId)?.name || best.mapId;
      const diffName = DIFFICULTIES[best.difficulty]?.name || 'Standard';
      bestEl.innerHTML = `Best run: <b>${esc(mapName)}</b> — ${best.victory ? '<span style="color:var(--green)">survived six waves</span>' : `reached wave ${best.wave}`} <span class="muted">(${esc(diffName)})</span>`;
    }
  }

  weatherForMap(mapId) {
    const saved = this.profile.mapWeather?.[mapId];
    if (saved && WEATHERS[saved]) return saved;
    const loadout = this.app?.loadout;
    if (loadout && loadout.map === mapId && WEATHERS[loadout.weather]) return loadout.weather;
    return 'clear';
  }

  setWeather(id) {
    if (!WEATHERS[id]) return;
    this.clearDeployPreset();
    this.deploy.weather = id;
    this.profile.mapWeather = { ...(this.profile.mapWeather || {}) };
    this.profile.mapWeather[this.deploy.mapId] = id;
    saveProfile(this.profile);
    this.app.audio.ensure?.();
    this.app.audio.setWeather?.(id);
    this.app.audio.uiClick();
    this.persistDeploy();
    this.renderDeploy();
  }

  clearDeployPreset() {
    if (this.deploy) this.deploy.presetId = null;
  }

  activePreset() {
    const id = this.deploy?.presetId;
    if (!id) return null;
    const list = Array.isArray(this.profile.loadoutPresets) ? this.profile.loadoutPresets : [];
    return list.find((p) => p && p.id === id) || null;
  }

  presetMeta(p) {
    const mapName = MAP_LIST.find((m) => m.id === p.mapId)?.name || 'Old House';
    const diff = DIFFICULTIES[p.difficultyId]?.name || 'Standard';
    const modeNames = { survivor: 'Survivor', endless: 'Endless', bossrush: 'Boss Rush', zombie: 'Zombie' };
    const mode = modeNames[p.mode] || 'Survivor';
    const wx = WEATHERS[p.weather]?.name || 'Clear';
    const items = Array.isArray(p.items) ? p.items.length : 0;
    const role = ROLES[p.role]?.name || 'Assault';
    const muts = Array.isArray(p.mutators) ? MUTATOR_ORDER.filter((id) => p.mutators.includes(id)).length : 0;
    const rolePart = mode === 'Zombie' ? '' : ` · ${role}`;
    const mutPart = muts ? ` · ${muts} mutator${muts === 1 ? '' : 's'}` : '';
    return `${mapName} · ${diff} · ${mode} · ${wx} · ${items} item${items === 1 ? '' : 's'}${rolePart}${mutPart}`;
  }

  validatePresetItems(list, level) {
    const budget = startingWorth(level);
    const out = [];
    const seen = {};
    let used = 0;
    if (!Array.isArray(list)) return out;
    for (const id of list) {
      const kind = loadoutKind(id);
      if (!kind || seen[kind]) continue;
      if (itemUnlock(id) > level) continue;
      const worth = itemWorth(id);
      if (!Number.isFinite(worth) || worth < 0) continue;
      if (used + worth > budget) continue;
      seen[kind] = true;
      out.push(id);
      used += worth;
    }
    return out;
  }

  renderPresets() {
    const box = $id('deploy-presets');
    if (!box) return;
    const presets = (Array.isArray(this.profile.loadoutPresets) ? this.profile.loadoutPresets : []).slice(0, 3);
    const full = presets.length >= 3;
    const draft = this._presetDraftName || '';
    const rows = presets
      .map((p) => {
        const active = this.deploy.presetId === p.id;
        return `<div class="preset-row ${active ? 'active' : ''}" data-preset="${esc(p.id)}">
          <div class="preset-info">
            <div class="preset-name">${esc(p.name)}</div>
            <div class="preset-meta">${esc(this.presetMeta(p))}</div>
          </div>
          <button class="btn tiny preset-load ui-interactive" data-preset-action="load" data-preset="${esc(p.id)}" type="button">LOAD</button>
          <button class="btn tiny preset-del ui-interactive" data-preset-action="delete" data-preset="${esc(p.id)}" type="button" aria-label="Delete preset ${esc(p.name)}">DELETE</button>
        </div>`;
      })
      .join('');
    box.innerHTML = `<div class="preset-save-row">
        <input id="preset-name-input" class="preset-input" type="text" maxlength="28" placeholder="Name this setup..." value="${esc(draft)}" aria-label="Preset name" autocomplete="off" />
        <button id="btn-save-preset" class="btn tiny ui-interactive" type="button" ${full ? 'disabled' : ''}>SAVE</button>
      </div>
      <div class="preset-note" id="preset-count">${presets.length} / 3 presets · loading checks unlocks and Worth</div>
      <div class="preset-list">${rows || '<div class="preset-empty muted">No custom presets yet — name this setup and save it.</div>'}</div>`;
    const input = $id('preset-name-input');
    if (input) {
      input.addEventListener('input', () => {
        this._presetDraftName = input.value;
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.saveCurrentPreset();
        }
      });
    }
    $id('btn-save-preset')?.addEventListener('click', () => this.saveCurrentPreset());
    box.querySelectorAll('[data-preset-action="load"]').forEach((btn) => {
      btn.addEventListener('click', () => this.loadPreset(btn.dataset.preset));
    });
    box.querySelectorAll('[data-preset-action="delete"]').forEach((btn) => {
      btn.addEventListener('click', () => this.deletePreset(btn.dataset.preset));
    });
  }

  saveCurrentPreset() {
    const input = $id('preset-name-input');
    const raw = input ? input.value : this._presetDraftName || '';
    const name = String(raw || '').trim().slice(0, 28);
    if (!name) {
      this.app.audio.deny?.();
      this.toast('Name the preset first', 'bad');
      return;
    }
    this.profile.loadoutPresets = Array.isArray(this.profile.loadoutPresets) ? [...this.profile.loadoutPresets] : [];
    if (this.profile.loadoutPresets.length >= 3) {
      this.app.audio.deny?.();
      this.toast('Preset slots full — delete one first', 'bad');
      return;
    }
    const preset = {
      id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      mapId: this.deploy.mapId,
      difficultyId: this.deploy.difficultyId,
      mode: this.deploy.mode,
      weather: WEATHERS[this.deploy.weather] ? this.deploy.weather : 'clear',
      items: [...this.deploy.items],
      role: ROLES[this.deploy.role] ? this.deploy.role : DEFAULT_ROLE,
      mutators: MUTATOR_ORDER.filter((id) => this.deploy.mutators.includes(id)),
    };
    this.profile.loadoutPresets.push(preset);
    saveProfile(this.profile);
    this._presetDraftName = '';
    this.deploy.presetId = preset.id;
    this.app.audio.uiClick();
    this.app.audio.buy?.();
    this.persistDeploy();
    this.renderDeploy();
    this.toast(`Preset saved: ${name}`);
  }

  loadPreset(id) {
    const presets = Array.isArray(this.profile.loadoutPresets) ? this.profile.loadoutPresets : [];
    const preset = presets.find((p) => p && p.id === id);
    if (!preset) {
      this.app.audio.deny?.();
      return;
    }
    this.app.audio.uiClick();
    const mapId = MAP_LIST.some((m) => m.id === preset.mapId) ? preset.mapId : 'oldhouse';
    const difficultyId = DIFFICULTIES[preset.difficultyId] ? preset.difficultyId : 'standard';
    const mode = ['survivor', 'endless', 'bossrush', 'zombie'].includes(preset.mode) ? preset.mode : 'survivor';
    const weather = WEATHERS[preset.weather] ? preset.weather : 'clear';
    const role = ROLES[preset.role] ? preset.role : DEFAULT_ROLE;
    const savedMutators = Array.isArray(preset.mutators) ? preset.mutators : [];
    const mutators = MUTATOR_ORDER.filter((m) => savedMutators.includes(m));
    const items = this.validatePresetItems(preset.items, this.profile.level);
    this.deploy.mapId = mapId;
    this.deploy.difficultyId = difficultyId;
    this.deploy.mode = mode;
    if (mode === 'zombie' || mode === 'bossrush') this.deploy.coop = false;
    this.deploy.weather = weather;
    this.deploy.role = role;
    this.deploy.mutators = mutators;
    this.deploy.items = items;
    this.deploy.presetId = preset.id;
    this.profile.mapWeather = { ...(this.profile.mapWeather || {}) };
    this.profile.mapWeather[mapId] = weather;
    saveProfile(this.profile);
    this.app.audio.ensure?.();
    this.app.audio.setWeather?.(weather);
    this.persistDeploy();
    this.renderDeploy();
    if (items.length < (Array.isArray(preset.items) ? preset.items.length : 0)) {
      this.toast('Preset loaded — locked or over-budget items were skipped', 'bad');
    } else {
      this.toast(`Preset loaded: ${preset.name}`);
    }
  }

  deletePreset(id) {
    const list = Array.isArray(this.profile.loadoutPresets) ? this.profile.loadoutPresets : [];
    const preset = list.find((p) => p && p.id === id);
    if (!preset) return;
    this.profile.loadoutPresets = list.filter((p) => p && p.id !== id);
    if (this.deploy.presetId === id) this.deploy.presetId = null;
    saveProfile(this.profile);
    this.app.audio.uiClick();
    this.renderDeploy();
    this.toast(`Preset deleted: ${preset.name}`);
  }

  // ================= Deploy / loadout =================
  initDeployScreen() {
    $id('btn-deploy').addEventListener('click', () => this.deployNow());
    $id('btn-surprise')?.addEventListener('click', () => this.surpriseMe());
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.applyPreset(btn.dataset.preset);
        this.app.audio.uiClick();
      });
    });
    const coopEl = $id('deploy-coop');
    if (coopEl) {
      coopEl.addEventListener('change', () => {
        this.deploy.coop = !!coopEl.checked;
        this.app.audio.uiClick();
        this.persistDeploy();
        this.renderDeploy();
      });
    }
  }

  persistDeploy(items = this.deploy.items) {
    saveLoadout({
      map: this.deploy.mapId,
      difficulty: this.deploy.difficultyId,
      items,
      mode: this.deploy.mode,
      weather: this.deploy.weather,
      coop: this.deploy.mode !== 'zombie' && this.deploy.mode !== 'bossrush' && !!this.deploy.coop,
      mutators: MUTATOR_ORDER.filter((id) => this.deploy.mutators.includes(id)),
      role: ROLES[this.deploy.role] ? this.deploy.role : DEFAULT_ROLE,
    });
  }

  openDeploy() {
    this.renderDeploy();
    this.showScreen('deploy');
  }

  randomLoadoutForProfile() {
    const level = Math.max(1, Math.floor(Number(this.profile?.level) || 1));
    const budget = startingWorth(level);
    const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
    const shuffle = (list) => {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    };
    const eligible = (item) =>
      item &&
      item.id &&
      itemUnlock(item.id) <= level &&
      Number.isFinite(itemWorth(item.id)) &&
      itemWorth(item.id) >= 0 &&
      itemWorth(item.id) <= budget;
    const pools = {
      melee: Object.values(WEAPONS).filter(
        (w) => !w.isVariant && w.class === 'melee' && w.id !== 'fists' && (w.worth > 0 || w.price !== null) && eligible(w)
      ),
      gun: Object.values(WEAPONS).filter((w) => !w.isVariant && w.class === 'gun' && eligible(w)),
      tool: Object.values(TOOLS).filter((t) => t.id !== 'tool_none' && eligible(t)),
      trinket: Object.values(TRINKETS).filter((t) => eligible(t)),
    };
    const chosen = [];
    let used = 0;
    const tryAdd = (kind) => {
      if (chosen.some((id) => loadoutKind(id) === kind)) return false;
      const pool = (pools[kind] || []).filter((it) => used + itemWorth(it.id) <= budget);
      if (!pool.length) return false;
      const item = pickOne(pool);
      chosen.push(item.id);
      used += itemWorth(item.id);
      return true;
    };
    const weaponKinds = shuffle(['melee', 'gun'].filter((kind) => (pools[kind] || []).length));
    if (weaponKinds.length) tryAdd(weaponKinds[0]);
    const otherKinds = shuffle(['melee', 'gun', 'tool', 'trinket']);
    for (const kind of otherKinds) {
      if (Math.random() > 0.68) continue;
      tryAdd(kind);
    }
    if (!chosen.length) {
      for (const kind of shuffle(['melee', 'gun', 'tool', 'trinket'])) {
        if (tryAdd(kind)) break;
      }
    }
    return chosen;
  }

  surpriseMe() {
    const mapDef = MAP_LIST[Math.floor(Math.random() * MAP_LIST.length)] || MAP_LIST[0];
    const difficulties = Object.keys(DIFFICULTIES).filter((id) => DIFFICULTIES[id]);
    const difficultyId = difficulties[Math.floor(Math.random() * difficulties.length)] || 'standard';
    const modes = ['survivor', 'endless', 'bossrush', 'zombie'];
    const mode = modes[Math.floor(Math.random() * modes.length)] || 'survivor';
    const weatherIds = WEATHER_ORDER.filter((id) => WEATHERS[id]);
    const weather = weatherIds[Math.floor(Math.random() * weatherIds.length)] || 'clear';
    const coop = mode !== 'zombie' && mode !== 'bossrush' && !!this.deploy.coop;
    const allowsRole = mode !== 'zombie' && !coop;
    const rolePool = ROLE_ORDER.filter((id) => ROLES[id]);
    const role = allowsRole && rolePool.length ? rolePool[Math.floor(Math.random() * rolePool.length)] : DEFAULT_ROLE;
    let mutators = [];
    if (allowsRole) {
      const pool = [...MUTATOR_ORDER];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const count = Math.min(pool.length, 1 + Math.floor(Math.random() * 2));
      mutators = MUTATOR_ORDER.filter((id) => pool.slice(0, count).includes(id));
    }
    const items = this.randomLoadoutForProfile();
    this.clearDeployPreset();
    this.deploy.mapId = mapDef.id;
    this.deploy.difficultyId = difficultyId;
    this.deploy.mode = mode;
    this.deploy.coop = coop;
    this.deploy.weather = weather;
    this.deploy.role = role;
    this.deploy.mutators = mutators;
    this.deploy.items = items;
    this.profile.mapWeather = { ...(this.profile.mapWeather || {}) };
    this.profile.mapWeather[mapDef.id] = weather;
    saveProfile(this.profile);
    this.app.audio.ensure?.();
    this.app.audio.setWeather?.(weather);
    this.app.audio.uiClick();
    this.persistDeploy(items);
    this.renderDeploy();
    const modeName = { survivor: 'Survivor', endless: 'Endless', bossrush: 'Boss Rush', zombie: 'Zombie' }[mode] || mode;
    const diffName = DIFFICULTIES[difficultyId]?.name || difficultyId;
    const weatherName = WEATHERS[weather]?.name || weather;
    const roleName = this.rolesAllowed() ? ROLES[this.deploy.role]?.name : '';
    const mutNames = this.activeMutators().map((id) => MUTATORS[id]?.name || id);
    const itemNames = items.map((id) => WEAPONS[id]?.name || TOOLS[id]?.name || TRINKETS[id]?.name || id);
    const parts = [`Surprise roll: ${mapDef.name}`, diffName, modeName, weatherName];
    if (roleName) parts.push(roleName);
    if (mutNames.length) parts.push(mutNames.join(', '));
    parts.push(itemNames.length ? itemNames.join(', ') : 'No loadout');
    this.toast(parts.join(' · '));
  }

  renderDeploy() {
    // Map cards
    const mapCards = $id('map-cards');
    mapCards.innerHTML = MAP_LIST.map((m) => {
      let bestTxt;
      if (this.deploy.mode === 'endless') {
        const er = this.profile.endlessBest?.[m.id]?.[this.deploy.difficultyId];
        bestTxt = er ? `W${er.waves} · ${formatTime(er.time)}` : 'NO RECORD';
      } else if (this.deploy.mode === 'bossrush') {
        const br = this.profile.bossRushBest?.[m.id]?.[this.deploy.difficultyId];
        bestTxt = br
          ? br.bestTime != null
            ? `CLEAR ${formatTime(br.bestTime)}`
            : `${br.roundsCleared || 0}/${BOSS_RUSH_ROUNDS.length} ROUNDS`
          : 'NO RECORD';
      } else {
        const rec = this.profile.bestWave?.[m.id];
        bestTxt = rec ? (rec.victory ? 'SURVIVED' : `WAVE ${rec.wave}`) : 'NO RECORD';
      }
      const stars = '☠'.repeat(m.threat);
      const mapWx = WEATHERS[this.weatherForMap(m.id)] || WEATHERS.clear;
      return `<button class="map-card ${this.deploy.mapId === m.id ? 'selected' : ''}" data-map="${m.id}" type="button">
        <div class="map-name">${esc(m.name)}</div>
        <div class="map-sub">${esc(m.subtitle)}</div>
        <div class="map-blurb">${esc(m.blurb)}</div>
        <div class="map-weather" title="${esc(mapWx.effectDesc)}"><span>Weather</span> ${esc(mapWx.name)}</div>
        <div class="map-meta"><span class="threat">Threat ${stars}</span><span>Best: ${bestTxt}</span></div>
      </button>`;
    }).join('');
    mapCards.querySelectorAll('.map-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.clearDeployPreset();
        this.deploy.mapId = card.dataset.map;
        this.deploy.weather = this.weatherForMap(this.deploy.mapId);
        this.app.audio.uiClick();
        this.renderDeploy();
      });
    });
    // difficulty
    const picker = $id('difficulty-picker');
    picker.innerHTML = Object.values(DIFFICULTIES)
      .map((d) => `<button class="seg-btn ${this.deploy.difficultyId === d.id ? 'selected' : ''}" data-diff="${d.id}" type="button">${esc(d.name)}<small>${esc(d.blurb)}</small></button>`)
      .join('');
    picker.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.clearDeployPreset();
        this.deploy.difficultyId = btn.dataset.diff;
        this.app.audio.uiClick();
        this.renderDeploy();
      });
    });
    // weather picker
    const weatherPicker = $id('weather-picker');
    const activeWeather = WEATHERS[this.deploy.weather] ? this.deploy.weather : 'clear';
    if (this.deploy.weather !== activeWeather) this.deploy.weather = activeWeather;
    weatherPicker.innerHTML = WEATHER_ORDER.map((id) => {
      const w = WEATHERS[id];
      const sel = activeWeather === id;
      return `<button class="seg-btn weather-opt weather-${id} ${sel ? 'selected' : ''}" data-weather="${id}" type="button" aria-pressed="${sel ? 'true' : 'false'}">${esc(w.name)}<small>${esc(w.effect)}</small></button>`;
    }).join('');
    weatherPicker.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.setWeather(btn.dataset.weather));
    });
    const activeWeatherDef = WEATHERS[activeWeather] || WEATHERS.clear;
    const weatherNote = $id('weather-note');
    if (weatherNote) weatherNote.innerHTML = `<b>${esc(activeWeatherDef.name)}</b> — ${esc(activeWeatherDef.desc)} <b>Effect:</b> ${esc(activeWeatherDef.effectDesc)}`;
    const weatherPreview = $id('endless-weather-preview');
    if (weatherPreview) {
      if (this.deploy.mode === 'endless') {
        const interval = Math.max(1, ENDLESS_WEATHER_INTERVAL);
        const startIdx = Math.max(0, WEATHER_ORDER.indexOf(activeWeather));
        const wavesLabel = `${interval} wave${interval === 1 ? '' : 's'}`;
        const items = WEATHER_ORDER.map((_, offset) => {
          const id = WEATHER_ORDER[(startIdx + offset) % WEATHER_ORDER.length];
          const def = WEATHERS[id] || WEATHERS.clear;
          const startWave = offset * interval + 1;
          const endWave = (offset + 1) * interval;
          const waveRange = startWave === endWave ? `Wave ${startWave}` : `Waves ${startWave}–${endWave}`;
          return `<div class="ewp-item${offset === 0 ? ' active' : ''}" data-weather="${esc(id)}" data-front-index="${offset}" role="listitem"${offset === 0 ? ' aria-current="true"' : ''} title="${esc(`${def.name} — ${wavesLabel} (${waveRange}) · ${def.effectDesc}`)}">
              <span class="ewp-icon" data-weather="${esc(id)}">${iconSvg(WEATHER_ICON_NAMES[id] || 'weather-clear')}</span>
              <b class="ewp-name">${esc(def.name)}</b>
              <small class="ewp-waves">${esc(wavesLabel)}</small>
            </div>`;
        }).join('');
        weatherPreview.innerHTML = `<div class="ewp-head">
            <span class="ewp-title">Endless weather rotation</span>
            <span class="ewp-note">Starts on ${esc(activeWeatherDef.name)} · ${esc(wavesLabel)} per front</span>
          </div>
          <div class="ewp-track" role="list" aria-label="Endless weather front order">${items}</div>`;
        weatherPreview.classList.remove('hidden');
      } else {
        weatherPreview.classList.add('hidden');
        weatherPreview.innerHTML = '';
      }
    }
    // side / mode picker
    const modePicker = $id('mode-picker');
    const modes = [
      { id: 'survivor', name: 'Survivor', blurb: 'Survive six waves with your squad.' },
      { id: 'endless', name: 'Endless', blurb: 'No wave cap. Bosses rotate, perks every 3 waves.' },
      { id: 'bossrush', name: 'Boss Rush', blurb: 'Five timed boss rounds with brief intermissions. Solo only.' },
      { id: 'zombie', name: 'Zombie', blurb: 'Lead the horde and turn all three survivors.' },
    ];
    modePicker.innerHTML = modes
      .map((m) => `<button class="seg-btn ${this.deploy.mode === m.id ? 'selected' : ''}" data-mode="${m.id}" type="button">${esc(m.name)}<small>${esc(m.blurb)}</small></button>`)
      .join('');
    modePicker.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.clearDeployPreset();
        this.deploy.mode = btn.dataset.mode;
        if (this.deploy.mode === 'zombie' || this.deploy.mode === 'bossrush') this.deploy.coop = false;
        this.app.audio.uiClick();
        this.persistDeploy();
        this.renderDeploy();
      });
    });
    // co-op toggle
    const isZombieMode = this.deploy.mode === 'zombie';
    const isBossRush = this.deploy.mode === 'bossrush';
    const isSoloOnly = isZombieMode || isBossRush;
    const coopToggle = $id('coop-toggle');
    const coopEl = $id('deploy-coop');
    if (coopEl) {
      coopEl.disabled = isSoloOnly;
      coopEl.checked = !isSoloOnly && !!this.deploy.coop;
    }
    if (coopToggle) {
      coopToggle.classList.toggle('disabled', isSoloOnly);
      coopToggle.classList.toggle('checked', coopEl && coopEl.checked);
    }
    // survivor role
    this.renderRolePicker();
    // challenge mutators
    this.renderMutators();
    // brief
    const mapDef = getMap(this.deploy.mapId);
    const diff = DIFFICULTIES[this.deploy.difficultyId];
    const slotCount = mapDef.slots.length;
    const spawnCount = mapDef.spawns.length;
    const coopLine = !isSoloOnly && this.deploy.coop ? ' <b>Local co-op on:</b> Player 2 joins with arrows / Right Shift / / / . / , / Right Ctrl, or a controller.' : '';
    const weatherLine = ` <b>Weather — ${esc(activeWeatherDef.name)}:</b> ${esc(activeWeatherDef.desc)} <b>Effect:</b> ${esc(activeWeatherDef.effectDesc)}`;
    const subwayLine = mapDef.id === 'subway' ? ' <b>Hazard:</b> an express train periodically tears along the tracks between the platforms; warning strobes and a horn telegraph it, and anyone caught on the tracks is hurt. The Arsenal Crate is inside the central service room — win without entering it for map medals.' : '';
    const harborLine = mapDef.id === 'harbor' ? ' <b>Hazard:</b> a dockside gantry crane periodically swings a hanging container across the marked central lane; flashing warning strobes and a horn telegraph it, and anyone caught underneath is crushed. The Arsenal Crate is inside the dock warehouse. Win a Survivor run for the Dockworker medal, or reach wave 10 of Endless Horde for Night Pier.' : '';
    const rooftopLine = mapDef.id === 'rooftopmall' ? ' <b>Hazard:</b> the collapsed skylight periodically gives way — warning lights flicker around a marked ground zone before glass falls, damaging zombies, survivors and damaged barricades inside it. The Arsenal Crate and barricade doors are in the rooftop service corridor above the collapsed atrium, escalators and storefront choke points. Win a Survivor run without any survivor taking skylight glass damage for the Glass Ceiling medal, or reach wave 10 of Endless Horde for Night Shift.' : '';
    const cargoLine = mapDef.id === 'cargoship' ? ' <b>Hazard:</b> a cargo hook periodically swings across the marked container deck lane — a horn and warning lights telegraph it, and anyone caught underneath is flattened. The Arsenal Crate and barricade doors are in the engine room aft, with narrow catwalks running the hull and stacked containers across the deck.' : '';
    const hospitalLine = mapDef.id === 'hospital' ? ' <b>Hazard:</b> the basement generator periodically gives a warning hum before a brownout darkens the hospital halls and flickers the lights. The Arsenal Crate sits in the basement generator room behind barricade doors, while ward corridors and the central reception choke point control the routes through the wards.' : '';
    const amusementLine = mapDef.id === 'amusement' ? ' <b>Hazard:</b> a runaway coaster car periodically tears around the marked track looping the fairground plaza — warning bells and flashing track beacons telegraph it, and anyone caught on the track is struck. The Arsenal Crate sits in the maintenance shed behind barricade doors, while the ride queue corridors make layered barricade chokepoints.' : '';
    if (this.deploy.mode === 'zombie') {
      $id('map-brief').innerHTML = `<b>${esc(mapDef.name)}</b> has ${slotCount} barricade doorways, ${spawnCount} zombie entry points and ${mapDef.supplies.length} supply caches. Playing as the <b>Horde</b>: start each wave as the default Classic Zombie, pick unlocked classes with <kbd>C</kbd>, spend points on evolutions with <kbd>B</kbd>, and turn all three AI survivors before wave ${NUMBER_OF_WAVES} ends. Difficulty <b>${esc(diff.name)}</b>: survivors have ×${diff.hp} health and ×${diff.dmg} firepower, XP ×${diff.xp}.${weatherLine}${subwayLine}${harborLine}${rooftopLine}${cargoLine}${hospitalLine}${amusementLine}`;
    } else if (this.deploy.mode === 'endless') {
      $id('map-brief').innerHTML = `<b>${esc(mapDef.name)}</b> has ${slotCount} barricade doorways, ${spawnCount} zombie entry points and ${mapDef.supplies.length} supply caches. <b>Endless Horde</b>: there is no wave cap — spawn pressure keeps escalating, bosses rotate back through the roster after wave ${NUMBER_OF_WAVES}, and every ${ENDLESS_PERK_INTERVAL} waves the squad drafts a survivor perk from three random choices, and the weather shifts to a new front every ${ENDLESS_WEATHER_INTERVAL} waves. Best waves and survival times are tracked separately for this map and difficulty. Difficulty <b>${esc(diff.name)}</b>: enemy damage ×${diff.dmg}, health ×${diff.hp}, spawn pressure ×${diff.spawn}, XP ×${diff.xp}.${weatherLine}${subwayLine}${harborLine}${rooftopLine}${cargoLine}${hospitalLine}${amusementLine}${coopLine}`;
    } else if (this.deploy.mode === 'bossrush') {
      const lineup = BOSS_RUSH_ROUNDS.map((r) => `${BOSSES[r.bossId]?.name || r.bossId} · ${BOSS_RUSH_MODIFIERS[r.modifier]?.name || r.modifier}`).join(' → ');
      $id('map-brief').innerHTML = `<b>${esc(mapDef.name)}</b> has ${slotCount} barricade doorways, ${spawnCount} zombie entry points and ${mapDef.supplies.length} supply caches. <b>Boss Rush</b>: ${BOSS_RUSH_ROUNDS.length} short timed rounds against The Butcher, Nightmare and Bonemesh, each twisted by a rotating modifier and backed by support zombies. Kill the boss before its timer runs out to clear the round — each kill is followed by a brief ${INTERMISSION_TIME}s intermission. Lose the boss timer or the whole squad and the gauntlet ends. Solo only; best clear times and rounds cleared are tracked per map and difficulty. Difficulty <b>${esc(diff.name)}</b>: enemy damage ×${diff.dmg}, health ×${diff.hp}, XP ×${diff.xp}. Lineup: ${esc(lineup)}.${weatherLine}${subwayLine}${harborLine}${rooftopLine}${cargoLine}${hospitalLine}${amusementLine}`;
    } else {
      $id('map-brief').innerHTML = `<b>${esc(mapDef.name)}</b> has ${slotCount} barricade doorways, ${spawnCount} zombie entry points and ${mapDef.supplies.length} supply caches. Difficulty <b>${esc(diff.name)}</b>: enemy damage ×${diff.dmg}, health ×${diff.hp}, spawn pressure ×${diff.spawn}, XP ×${diff.xp}.${weatherLine}${subwayLine}${harborLine}${rooftopLine}${cargoLine}${hospitalLine}${amusementLine}${coopLine}`;
    }
    this.renderPresets();
    this.renderLoadout();
  }

  rolesAllowed() {
    return this.deploy.mode !== 'zombie' && !this.deploy.coop;
  }

  activeRole() {
    if (!this.rolesAllowed()) return null;
    const id = ROLES[this.deploy.role] ? this.deploy.role : DEFAULT_ROLE;
    return ROLES[id] ? id : null;
  }

  selectRole(id) {
    if (!ROLES[id] || !this.rolesAllowed()) {
      this.app.audio.deny?.();
      return;
    }
    this.clearDeployPreset();
    this.deploy.role = id;
    this.app.audio.uiClick();
    this.persistDeploy();
    this.renderDeploy();
  }

  renderRolePicker() {
    const picker = $id('role-picker');
    const note = $id('role-note');
    if (!picker || !note) return;
    const allowed = this.rolesAllowed();
    const active = allowed ? this.activeRole() : null;
    picker.innerHTML = ROLE_ORDER.map((id) => {
      const def = ROLES[id];
      const on = active === id;
      return `<button class="role-card role-${esc(id)} ${on ? 'selected' : ''}" data-role="${esc(id)}" type="button" aria-pressed="${on ? 'true' : 'false'}" ${allowed ? '' : 'disabled'} title="${esc(def.desc)}">
        <span class="role-card-top"><b>${esc(def.name)}</b><em>${on ? 'ACTIVE' : 'ROLE'}</em></span>
        <small>${esc(def.desc)}</small>
      </button>`;
    }).join('');
    picker.querySelectorAll('.role-card').forEach((btn) => {
      btn.addEventListener('click', () => this.selectRole(btn.dataset.role));
    });
    if (!allowed) {
      note.textContent =
        this.deploy.mode === 'zombie'
          ? 'Survivor roles are unavailable in Zombie mode — pick solo Survivor or Endless.'
          : 'Survivor roles are solo only — turn off local co-op to pick a role.';
    } else if (active) {
      const def = ROLES[active];
      note.innerHTML = `<b>${esc(def.name)}</b> · ${esc(def.desc)}`;
    } else {
      note.textContent = 'Pick a survivor role for this solo run.';
    }
  }

  mutatorsAllowed() {
    return this.deploy.mode !== 'zombie' && !this.deploy.coop;
  }

  activeMutators() {
    if (!this.mutatorsAllowed()) return [];
    return MUTATOR_ORDER.filter((id) => this.deploy.mutators.includes(id));
  }

  toggleMutator(id) {
    if (!MUTATORS[id] || !this.mutatorsAllowed()) {
      this.app.audio.deny?.();
      return;
    }
    const next = this.deploy.mutators.includes(id) ? this.deploy.mutators.filter((x) => x !== id) : [...this.deploy.mutators, id];
    this.clearDeployPreset();
    this.deploy.mutators = MUTATOR_ORDER.filter((x) => next.includes(x));
    this.app.audio.uiClick();
    this.persistDeploy();
    this.renderDeploy();
  }

  renderMutators() {
    const picker = $id('mutator-picker');
    const note = $id('mutator-note');
    if (!picker || !note) return;
    const allowed = this.mutatorsAllowed();
    const active = allowed ? this.activeMutators() : [];
    picker.innerHTML = MUTATOR_ORDER.map((id) => {
      const def = MUTATORS[id];
      const on = active.includes(id);
      return `<button class="mutator-chip ${on ? 'selected' : ''}" data-mutator="${esc(id)}" type="button" aria-pressed="${on ? 'true' : 'false'}" ${allowed ? '' : 'disabled'} title="${esc(def.desc)}">
        <span class="mutator-chip-top"><b>${esc(def.name)}</b><em>+${Math.round(MUTATOR_XP_BONUS * 100)}% XP</em></span>
        <small>${esc(def.desc)}</small>
      </button>`;
    }).join('');
    picker.querySelectorAll('.mutator-chip').forEach((btn) => {
      btn.addEventListener('click', () => this.toggleMutator(btn.dataset.mutator));
    });
    if (!allowed) {
      note.textContent =
        this.deploy.mode === 'zombie'
          ? 'Challenge mutators are unavailable in Zombie mode — pick solo Survivor or Endless.'
          : 'Challenge mutators are solo only — turn off local co-op to enable them.';
    } else if (!active.length) {
      note.textContent = 'No mutators active · XP ×1.00';
    } else {
      note.innerHTML = `<b>${active.length} active</b> · XP multiplier <b>×${mutatorXpMultiplier(active).toFixed(2)}</b> · ${esc(active.map((id) => MUTATORS[id].name).join(', '))}`;
    }
  }

  renderLoadout() {
    const isZombie = this.deploy.mode === 'zombie';
    document.querySelectorAll('#screen-deploy .worth-bar, #screen-deploy #loadout-slots, #screen-deploy #loadout-list').forEach((el) => {
      el.classList.toggle('hidden', isZombie);
    });
    $id('zombie-info').classList.toggle('hidden', !isZombie);
    const loadoutLabel = $id('loadout-label');
    if (loadoutLabel) {
      loadoutLabel.innerHTML = isZombie
        ? 'HORDE BRIEFING <span class="muted">— play as the zombies</span>'
        : 'LOADOUT <span class="muted">— spend your Worth</span>';
    }
    const activePresetDef = this.activePreset();
    const presetTag = activePresetDef ? ` · <b style="color:var(--teal)">Preset: ${esc(activePresetDef.name)}</b>` : '';
    const btn = $id('btn-deploy');
    const isEndless = this.deploy.mode === 'endless';
    const isBossRush = this.deploy.mode === 'bossrush';
    btn.innerHTML = isZombie
      ? 'DEPLOY AS ZOMBIE <span class="arrow">→</span>'
      : isBossRush
        ? 'DEPLOY BOSS RUSH <span class="arrow">→</span>'
        : isEndless
          ? 'DEPLOY ENDLESS <span class="arrow">→</span>'
          : 'DEPLOY <span class="arrow">→</span>';
    const items = this.deploy.items;
    const budget = startingWorth(this.profile.level);
    const used = items.reduce((sum, id) => sum + itemWorth(id), 0);
    $id('worth-text').textContent = `${used} / ${budget}`;
    const fill = $id('worth-fill');
    fill.style.width = `${clamp((used / budget) * 100, 0, 100)}%`;
    fill.style.background = used > budget ? 'linear-gradient(90deg,#c33,#f66)' : used >= budget * 0.9 ? 'linear-gradient(90deg,#e8a63a,#ffd27a)' : 'linear-gradient(90deg,#3e9b7a,#6de0ae)';

    const sel = {
      melee: items.find((id) => loadoutKind(id) === 'melee'),
      gun: items.find((id) => loadoutKind(id) === 'gun'),
      tool: items.find((id) => loadoutKind(id) === 'tool'),
      trinket: items.find((id) => loadoutKind(id) === 'trinket'),
    };
    const slotDefs = [
      ['melee', 'MELEE', sel.melee ? WEAPONS[sel.melee]?.name : null],
      ['gun', 'FIREARM', sel.gun ? WEAPONS[sel.gun]?.name : null],
      ['tool', 'TOOL', sel.tool && sel.tool !== 'tool_none' ? TOOLS[sel.tool]?.name : null],
      ['trinket', 'TRINKET', sel.trinket ? TRINKETS[sel.trinket]?.name : null],
    ];
    $id('loadout-slots').innerHTML = slotDefs
      .map(([slot, label, name]) => `<div class="lslot"><div class="eyebrow">${label}</div><div class="lslot-val ${name ? '' : 'empty'}">${name ? esc(name) : 'Empty'}</div></div>`)
      .join('');

    // Groups
    const groups = [
      {
        name: 'Melee weapons',
        items: Object.values(WEAPONS).filter((w) => !w.isVariant && w.class === 'melee' && w.id !== 'fists' && (w.worth > 0 || w.price !== null)),
      },
      { name: 'Firearms', items: Object.values(WEAPONS).filter((w) => !w.isVariant && w.class === 'gun') },
      { name: 'Tools', items: Object.values(TOOLS) },
      { name: 'Trinkets', items: Object.values(TRINKETS) },
    ];
    const listEl = $id('loadout-list');
    let html = '';
    for (const g of groups) {
      const sorted = [...g.items].sort((a, b) => (a.unlock || 1) - (b.unlock || 1) || (a.worth || 0) - (b.worth || 0));
      html += `<div class="loadout-group-title">${esc(g.name)}</div><div class="item-grid">`;
      for (const it of sorted) {
        const kind = loadoutKind(it.id);
        const selected = items.includes(it.id);
        const unlock = it.unlock || 1;
        const locked = unlock > this.profile.level;
        const worth = it.worth || 0;
        const tooMuch = !selected && !locked && used + worth > budget;
        const desc = it.class ? weaponStatsLine(it) : it.desc;
        let tag = '';
        if (locked) tag = `<span class="ic-tag locked-tag">Lvl ${unlock}</span>`;
        else if (selected) tag = `<span class="ic-tag">Equipped</span>`;
        html += `<button class="item-card ${selected ? 'selected' : ''} ${locked ? 'locked' : ''} ${tooMuch ? 'cant' : ''}" data-item="${it.id}" type="button" title="${esc(it.desc || '')}">
          ${tag}
          <div class="ic-top"><span class="ic-name">${esc(it.name)}</span><span class="ic-cost">${worth > 0 ? worth + 'w' : 'free'}</span></div>
          <div class="ic-desc">${esc(desc || '')}</div>
        </button>`;
      }
      html += '</div>';
    }
    listEl.innerHTML = html;
    listEl.querySelectorAll('.item-card').forEach((card) => {
      card.addEventListener('click', () => this.toggleLoadoutItem(card.dataset.item));
    });
    // footer summary
    const mapName = MAP_LIST.find((m) => m.id === this.deploy.mapId)?.name || this.deploy.mapId;
    const diff = DIFFICULTIES[this.deploy.difficultyId];
    if (isZombie) {
      $id('deploy-summary').innerHTML = `Deploying to <b>${esc(mapName)}</b> on <b>${esc(diff.name)}</b> as the <b>Horde</b> · ${NUMBER_OF_WAVES} waves · Turn all 3 survivors before the final timer${presetTag}`;
      btn.disabled = false;
      return;
    }
    const modeLine = isEndless
      ? `Endless Horde · no wave cap · perk draft every ${ENDLESS_PERK_INTERVAL} waves · weather fronts shift every ${ENDLESS_WEATHER_INTERVAL} waves`
      : isBossRush
        ? `Boss Rush · ${BOSS_RUSH_ROUNDS.length} boss rounds · brief intermissions`
        : `${NUMBER_OF_WAVES} waves`;
    const coopTag = !isBossRush && this.deploy.coop ? ' · <b style="color:var(--teal)">2-player co-op</b>' : '';
    const activeRoleId = this.activeRole();
    const roleTag = activeRoleId ? ` · <b style="color:var(--gold-soft)">Role: ${esc(ROLES[activeRoleId].name)}</b>` : '';
    const activeMuts = this.activeMutators();
    const mutTag = activeMuts.length ? ` · <b style="color:var(--gold-soft)">Mutators: ${esc(activeMuts.map((id) => MUTATORS[id].name).join(', '))}</b> · XP ×${mutatorXpMultiplier(activeMuts).toFixed(2)}` : '';
    const weatherDef = WEATHERS[this.deploy.weather] || WEATHERS.clear;
    const weatherTag = ` · <b style="color:var(--blue)">Weather: ${esc(weatherDef.name)}</b>`;
    $id('deploy-summary').innerHTML = `Deploying to <b>${esc(mapName)}</b> on <b>${esc(diff.name)}</b> · ${modeLine}${weatherTag}${roleTag}${mutTag}${coopTag}${presetTag} · Worth <b>${used}/${budget}</b>${used > budget ? ' <span style="color:var(--red-bright)">(over budget)</span>' : ''}`;
    $id('btn-deploy').disabled = false;
  }

  toggleLoadoutItem(id) {
    const unlock = itemUnlock(id);
    if (unlock > this.profile.level) {
      this.app.audio.deny();
      this.toast(`Unlocks at level ${unlock}`, 'bad');
      return;
    }
    const kind = loadoutKind(id);
    if (!kind) return;
    const budget = startingWorth(this.profile.level);
    let items = [...this.deploy.items];
    if (items.includes(id)) {
      if (id === 'tool_none') return;
      items = items.filter((x) => x !== id);
    } else {
      items = items.filter((x) => loadoutKind(x) !== kind);
      items.push(id);
      if (kind === 'trinket' && TRINKETS[id]) unlockFieldGuide(this.profile, 'trinkets', id);
      if (kind === 'tool' && id !== 'tool_none') {
        // fine
      }
      const used = items.reduce((s, x) => s + itemWorth(x), 0);
      if (used > budget) {
        this.app.audio.deny();
        this.toast(`Over budget (${used}/${budget}) — drop something first`, 'bad');
        return;
      }
    }
    // Keep tool_none out when a real tool is selected
    if (kind === 'tool' && id !== 'tool_none') items = items.filter((x) => x !== 'tool_none');
    this.clearDeployPreset();
    this.deploy.items = items;
    this.app.audio.uiClick();
    this.persistDeploy(items);
    this.renderPresets();
    this.renderLoadout();
  }

  applyPreset(name) {
    const lockedOk = (id) => itemUnlock(id) <= this.profile.level;
    const budget = startingWorth(this.profile.level);
    const trySet = (list) => {
      const items = list.filter((id, idx, arr) => id && lockedOk(id) && arr.indexOf(id) === idx);
      const used = items.reduce((s, x) => s + itemWorth(x), 0);
      return used <= budget ? items : null;
    };
    const sets = {
      balanced: [
        ['crowbar', 'battleaxe_pistol', 'tool_barricade', 'speed_boots'],
        ['crowbar', 'battleaxe_pistol', 'tool_barricade', 'kevlar'],
        ['crowbar', 'battleaxe_pistol', 'tool_barricade'],
      ],
      gunslinger: [
        ['crowbar', 'blaster', 'tool_barricade', 'kevlar'],
        ['crowbar', 'blaster', 'tool_barricade'],
        ['crowbar', 'battleaxe_pistol', 'tool_barricade'],
      ],
      bruiser: [
        ['sledgehammer', 'battleaxe_pistol', 'tool_barricade', 'speed_boots'],
        ['crowbar', 'battleaxe_pistol', 'tool_barricade', 'speed_boots'],
        ['crowbar', 'axe', 'tool_barricade'],
      ],
      medic: [
        ['crowbar', 'battleaxe_pistol', 'tool_medic', 'regeneration'],
        ['crowbar', 'battleaxe_pistol', 'tool_medic', 'kevlar'],
        ['crowbar', 'battleaxe_pistol', 'tool_medic'],
      ],
    };
    if (name === 'clear') {
      this.clearDeployPreset();
      this.deploy.items = [];
      this.renderPresets();
      this.renderLoadout();
      return;
    }
    const candidates = sets[name] || [];
    for (const cand of candidates) {
      const valid = trySet(cand);
      if (valid) {
        this.clearDeployPreset();
        this.deploy.items = valid;
        this.renderPresets();
        this.renderLoadout();
        this.persistDeploy(valid);
        return;
      }
    }
    this.app.audio.deny();
  }

  deployNow() {
    const budget = startingWorth(this.profile.level);
    let items = this.deploy.items.filter((id) => itemUnlock(id) <= this.profile.level && itemWorth(id) >= 0);
    // limit one per slot
    const seen = {};
    items = items.filter((id) => {
      const k = loadoutKind(id);
      if (!k || seen[k]) return false;
      seen[k] = true;
      return true;
    });
    if (this.deploy.mode !== 'zombie' && (!Number.isFinite(items.reduce((s, id) => s + itemWorth(id), 0)) || items.reduce((s, id) => s + itemWorth(id), 0) > budget)) {
      this.app.audio.deny();
      this.toast('Loadout is over budget', 'bad');
      return;
    }
    const mode = this.deploy.mode === 'zombie' ? 'zombie' : this.deploy.mode === 'endless' ? 'endless' : this.deploy.mode === 'bossrush' ? 'bossrush' : 'survivor';
    const coop = mode !== 'zombie' && mode !== 'bossrush' && !!this.deploy.coop;
    const mutators = mode === 'zombie' || coop ? [] : this.activeMutators();
    const role = ROLES[this.deploy.role] ? this.deploy.role : DEFAULT_ROLE;
    const weather = WEATHERS[this.deploy.weather] ? this.deploy.weather : 'clear';
    saveLoadout({ map: this.deploy.mapId, difficulty: this.deploy.difficultyId, items, mode, coop, mutators, role, weather });
    this.app.audio.ensure();
    this.app.audio.uiClick();
    this.app.startRun({ mapId: this.deploy.mapId, difficultyId: this.deploy.difficultyId, items, mode, coop, mutators, role, weather });
  }

  // ================= Touch controls =================
  applyTouchMode() {
    const setting = this.profile.settings.touch || 'auto';
    let enabled = false;
    if (setting === 'on') enabled = true;
    else if (setting === 'auto') enabled = prefersTouch() || window.matchMedia('(pointer: coarse)').matches;
    this.touchModeEnabled = enabled;
    this.app.input.setTouchMode(enabled);
    document.body.classList.toggle('touch-mode', enabled);
    if (document.body.classList.contains('playing')) {
      document.body.style.setProperty('--touch', enabled ? '1' : '0');
    }
  }

  initTouch() {
    const input = this.app.input;
    const setupJoystick = (zoneId, knobId, state, onChange, onStart, onEnd) => {
      const zone = $id(zoneId);
      const knob = $id(knobId);
      if (!zone || !knob) return;
      let pid = null;
      let rect = null;
      const maxR = () => Math.min(rect.width, rect.height) * 0.3;
      const move = (e) => {
        if (e.pointerId !== pid) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const max = maxR();
        const len = Math.hypot(dx, dy);
        if (len > max) {
          dx = (dx / len) * max;
          dy = (dy / len) * max;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        onChange(dx / max, dy / max);
      };
      zone.addEventListener('pointerdown', (e) => {
        if (pid !== null) return;
        pid = e.pointerId;
        rect = zone.getBoundingClientRect();
        try {
          zone.setPointerCapture(pid);
        } catch (err) {
          /* ignore */
        }
        onStart?.();
        move(e);
        e.preventDefault();
        e.stopPropagation();
      });
      zone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== pid) return;
        move(e);
        e.preventDefault();
      });
      const end = (e) => {
        if (e.pointerId !== pid) return;
        pid = null;
        knob.style.transform = 'translate(0px, 0px)';
        onEnd?.();
        e.preventDefault();
      };
      zone.addEventListener('pointerup', end);
      zone.addEventListener('pointercancel', end);
      zone.addEventListener('lostpointercapture', end);
    };

    const bindMoveStick = (zoneId, knobId, playerIndex) => {
      const state = input.touchStates[playerIndex] || input.getTouchState(playerIndex);
      setupJoystick(
        zoneId,
        knobId,
        state,
        (nx, ny) => {
          state.moveX = nx;
          state.moveY = ny;
        },
        () => {},
        () => {
          state.moveX = 0;
          state.moveY = 0;
        }
      );
    };
    const bindAimStick = (zoneId, knobId, playerIndex) => {
      const state = input.touchStates[playerIndex] || input.getTouchState(playerIndex);
      setupJoystick(
        zoneId,
        knobId,
        state,
        (nx, ny) => {
          state.aimX = nx;
          state.aimY = ny;
          state.firing = true;
        },
        () => {
          state.aimActive = true;
          state.firing = true;
        },
        () => {
          state.aimActive = false;
          state.firing = false;
          state.aimX = 0;
          state.aimY = 0;
        }
      );
    };

    bindMoveStick('joy-move', 'joy-move-knob', 0);
    bindAimStick('joy-aim', 'joy-aim-knob', 0);
    bindMoveStick('joy-move2', 'joy-move2-knob', 1);
    bindAimStick('joy-aim2', 'joy-aim2-knob', 1);

    const bindButton = (id, opts) => {
      const el = $id(id);
      if (!el) return;
      const playerIndex = opts.playerIndex || 0;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.add('down');
        if (opts.onDown) opts.onDown();
        else if (opts.action) input.press(opts.action, playerIndex);
        if (opts.onUp) el.dataset.held = '1';
      });
      const up = (e) => {
        el.classList.remove('down');
        if (opts.onUp && el.dataset.held) {
          delete el.dataset.held;
          opts.onUp();
        }
        if (e) e.preventDefault();
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', (e) => {
        if (opts.onUp && el.dataset.held) up(e);
      });
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    };

    // Player 1 touch controls
    bindButton('tbtn-use', {
      onDown: () => {
        const g = this.activeGame;
        if (g && (g.coop ? g.canOpenShopFor(0) : g.canOpenShop())) {
          input.press('shop', 0);
          return;
        }
        input.touchStates[0].useHeld = true;
        input.press('interact', 0);
      },
      onUp: () => {
        input.touchStates[0].useHeld = false;
      },
    });
    bindButton('tbtn-swap', { action: 'swap', playerIndex: 0 });
    bindButton('tbtn-reload', { action: 'reload', playerIndex: 0 });
    bindButton('tbtn-dash', { action: 'dash', playerIndex: 0 });
    bindButton('tbtn-order', { action: 'order', playerIndex: 0 });
    bindButton('tbtn-shove', {
      onDown: () => {
        input.touchStates[0].shoveHeld = true;
        input.press('shove', 0);
      },
      onUp: () => {
        input.touchStates[0].shoveHeld = false;
      },
    });
    bindButton('tbtn-heal', { action: 'heal', playerIndex: 0 });
    bindButton('tbtn-grenade', { action: 'throw', playerIndex: 0 });
    bindButton('tbtn-molotov', { action: 'molotov', playerIndex: 0 });
    bindButton('tbtn-trap', { action: 'trap', playerIndex: 0 });
    bindButton('tbtn-turret', { action: 'turret', playerIndex: 0 });
    bindButton('tbtn-shop', {
      onDown: () => {
        if (this.activeGame && this.activeGame.canOpenShop()) this.openShop(this.activeGame, 0);
      },
    });
    bindButton('tbtn-ability', { action: 'interact', playerIndex: 0 });
    bindButton('tbtn-class', { action: 'classPicker', playerIndex: 0 });
    bindButton('tbtn-evolve', { action: 'shop', playerIndex: 0 });

    // Player 2 touch controls (co-op)
    bindButton('tbtn2-use', {
      onDown: () => {
        const g = this.activeGame;
        if (g && g.canOpenShopFor(1)) {
          input.press('shop', 1);
          return;
        }
        input.touchStates[1].useHeld = true;
        input.press('interact', 1);
      },
      onUp: () => {
        input.touchStates[1].useHeld = false;
      },
    });
    bindButton('tbtn2-swap', { action: 'swap', playerIndex: 1 });
    bindButton('tbtn2-reload', { action: 'reload', playerIndex: 1 });
    bindButton('tbtn2-dash', { action: 'dash', playerIndex: 1 });
    bindButton('tbtn2-trap', { action: 'trap', playerIndex: 1 });
    bindButton('tbtn2-molotov', { action: 'molotov', playerIndex: 1 });
  }

  initKeyboard() {
    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (this.currentScreen === 'field-guide') {
        if (e.code === 'Escape') {
          e.preventDefault();
          if (this.guideDetailOpen) this.closeGuideDetail();
          else this.closeFieldGuide();
        }
        return;
      }
      if (this.currentScreen === 'milestones') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeMilestones();
        }
        return;
      }
      if (this.currentScreen === 'stats') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeStats();
        }
        return;
      }
      if (this.currentScreen === 'records') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeRecords();
        }
        return;
      }
      if (this.currentScreen === 'history') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeHistory();
        }
        return;
      }
      if (this.currentScreen === 'daily') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeDaily();
        }
        return;
      }
      if (this.currentScreen === 'daily-calendar') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeDailyCalendar();
        }
        return;
      }
      if (this.currentScreen === 'scrap-exchange') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeScrapExchange();
        }
        return;
      }
      if (this.currentScreen === 'training') {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeTraining();
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.target && e.target.isContentEditable) return;
        const tabKey = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
        if (tabKey) {
          e.preventDefault();
          if (e.repeat) return;
          const tab = TRAINING_TABS[Number(tabKey[1]) - 1];
          if (tab && tab !== this.trainingTab) {
            this.app.audio.uiClick();
            this.setTrainingTab(tab);
          }
          return;
        }
        if (e.code === 'KeyH') {
          e.preventDefault();
          if (e.repeat) return;
          if (this.training && this.trainingTab !== 'drills') {
            this.app.audio.ensure?.();
            this.app.audio.uiClick();
            this.training.toggleHeatmap();
            this.renderTraining();
          }
          return;
        }
        if (e.code === 'KeyT') {
          e.preventDefault();
          if (e.repeat) return;
          if (this.training) {
            this.app.audio.uiClick();
            this.training.resetTarget();
          }
          return;
        }
        return;
      }
      if (this.perkDraftOpen) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          this.movePerkFocus(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          this.movePerkFocus(1);
        } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space' || e.code === 'KeyE' || e.code === 'Slash') {
          e.preventDefault();
          if (!e.repeat) this.confirmPerkDraft();
        } else if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyQ' || e.code === 'Period') {
          e.preventDefault();
          if (!e.repeat) this.cancelPerkDraft();
        }
        return;
      }
      if (this.modalHelpOpen) {
        if (e.code === 'Escape' || e.code === 'Enter') {
          e.preventDefault();
          this.closeModalHelp();
        }
        return;
      }
      if (this.classOpen) {
        if (e.code === 'Escape' || e.code === 'KeyC') {
          e.preventDefault();
          this.closeClassPicker();
        }
        return;
      }
      if (this.evolveOpen) {
        if (e.code === 'Escape' || e.code === 'KeyB') {
          e.preventDefault();
          this.closeEvolve();
        }
        return;
      }
      if (this.shopOpen) {
        if (e.code === 'Escape' || e.code === 'KeyB') {
          e.preventDefault();
          this.closeShop();
        }
        return;
      }
      if (this.pauseOpen) {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          this.closePause();
        }
        return;
      }
      if (this.activeGame && !this.activeGame.roundOver && document.body.classList.contains('playing')) {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          this.openPause();
        }
      }
    });
  }

  // ================= Game binding & HUD =================
  bindGame(game) {
    this.activeGame = game;
    this.shopOpen = false;
    this.pauseOpen = false;
    this.classOpen = false;
    this.evolveOpen = false;
    this.perkDraftOpen = false;
    this.modalHelpOpen = false;
    this.stopPerkDraftGamepad();
    $id('shop-overlay').classList.add('hidden');
    $id('perk-overlay').classList.add('hidden');
    $id('pause-overlay').classList.add('hidden');
    $id('class-overlay').classList.add('hidden');
    $id('evolve-overlay').classList.add('hidden');
    $id('modal-help').classList.add('hidden');
    document.body.classList.add('playing');
    document.body.classList.remove('menu-open');
    const isZombie = game.mode === 'zombie';
    document.body.classList.toggle('mode-zombie', isZombie);
    document.body.classList.toggle('endless-mode', !!game.endless);
    document.body.classList.toggle('coop-mode', !!game.coop);
    this.app.input.setCoop(!!game.coop);
    const squadEyebrow = document.querySelector('#squad-panel .eyebrow');
    if (squadEyebrow) squadEyebrow.textContent = isZombie ? 'SURVIVORS' : 'SQUAD';
    this._orderSig = null;
    this._bountySig = null;
    this._weatherSig = null;
    this._milestoneSig = null;
    this._blizzardSig = null;
    this._dustwallSig = null;
    this._hailburstSig = null;
    this._screamerSig = null;
    this._airdropSig = null;
    this._extractionSig = null;
    this._bleedSig = null;
    this._hpState = null;
    $id('hud-airdrop').classList.add('hidden');
    $id('hud-blizzard').classList.add('hidden');
    if ($id('hud-dustwall')) $id('hud-dustwall').classList.add('hidden');
    if ($id('hud-hailburst')) $id('hud-hailburst').classList.add('hidden');
    if ($id('hud-screamer')) $id('hud-screamer').classList.add('hidden');
    if ($id('hud-weather-next')) {
      $id('hud-weather-next').className = 'hud-weather-next hidden';
      $id('hud-weather-next').innerHTML = '';
    }
    const milestoneEl = $id('hud-milestone');
    if (milestoneEl) {
      milestoneEl.className = 'hud-milestone hidden';
      milestoneEl.innerHTML = '';
      delete milestoneEl.dataset.milestoneWave;
    }
    $id('extract-btn').classList.add('hidden');
    $id('squad-order-chip').classList.toggle('hidden', isZombie);
    $id('shop-hint').innerHTML = isZombie
      ? 'B · Evolution upgrades'
      : game.coop
        ? 'Arsenal Crate nearby — P1 <kbd>B</kbd> · P2 <kbd>/</kbd>'
        : 'Arsenal Crate nearby — press <kbd>B</kbd>';
    $id('game-layer').classList.remove('hidden');
    $id('game-layer').setAttribute('aria-hidden', 'false');
    $id('toasts').innerHTML = '';
    $id('combo-hud').classList.add('hidden');
    $id('combo-hud').classList.remove('max');
    this._comboSig = '';
    this._dailyBonusSig = '';
    this._bountySig = null;
    $id('daily-bonus-hud').classList.add('hidden');
    $id('daily-bonus-hud').classList.remove('done', 'failed');
    $id('kill-feed').innerHTML = '';
    $id('kill-feed').classList.add('hidden');
    this._feedSeen = 0;
    this._feedItems = [];
    $id('banner').classList.add('hidden');
    $id('banner').classList.remove('show');
    this._slotLabel = null;
    this._wName = null;
    this._ammoBig = null;
    this._ammoReserve = null;
    this._pts = null;
    this._meleeChip = null;
    this._gunChip = null;
    this._promptText = null;
    this._promptSub = null;
    this._lastPromptKey = '';
    this._progLabel = null;
    this._useLabel = null;
    this._useLabel2 = null;
    this._promptCache = [null, null];
    this._progCache = [null, null];
    this._p2ChipSig = null;
    this._p2HpPct = null;
    this._p2HpText = null;
    this._p2Alive = null;
    this._p2Weapon = null;
    this.shopPlayerIndex = 0;
    this._pts = null;
    this._chipSig = null;
    this._zChipSig = null;
    this._perkSig = null;
    this._shopHint = null;
    this._bountySig = null;
    this.lastHpPct = null;
    this.lastHpText = null;
    $id('prompt').classList.add('hidden');
    $id('progress-channel').classList.add('hidden');
    $id('prompt2').classList.add('hidden');
    $id('progress-channel2').classList.add('hidden');
    $id('p2-panel').classList.add('hidden');
    $id('hud-airdrop').classList.add('hidden');
    $id('hud-blizzard').classList.add('hidden');
    if ($id('hud-dustwall')) $id('hud-dustwall').classList.add('hidden');
    if ($id('hud-hailburst')) $id('hud-hailburst').classList.add('hidden');
    if ($id('hud-screamer')) $id('hud-screamer').classList.add('hidden');
    $id('tbtn-trap').classList.add('hidden');
    $id('tbtn2-trap').classList.add('hidden');
    $id('tbtn-molotov').classList.add('hidden');
    $id('tbtn2-molotov').classList.add('hidden');
    this._airdropSig = null;
    $id('shop-player-switch').classList.add('hidden');
    $id('legend-p2').classList.toggle('hidden', !game.coop);
    $id('legend-p2-label').classList.toggle('hidden', !game.coop);
    $id('spectate-note').classList.add('hidden');
    $id('bleedout-hud').classList.add('hidden');
    document.body.classList.remove('has-bleedout');
    $id('perk-list').classList.add('hidden');
    this.buildSquad(game);
    this.buildChips();
    // touch button visibility
    $id('tbtn-turret').classList.toggle('hidden', !game.player || !game.player.turretKits);
    $id('tbtn-trap').classList.toggle('hidden', !game.player || !(game.player.traps > 0));
    $id('tbtn-molotov').classList.toggle('hidden', !game.player || !(game.player.molotovs > 0));
    $id('tbtn2-trap').classList.add('hidden');
    $id('tbtn2-molotov').classList.add('hidden');
    this.applyTouchMode();
    this.updateHud(game);
  }

  buildSquad(game) {
    const list = $id('squad-list');
    list.innerHTML = '';
    this.squadRows = [];
    for (const h of game.humans) {
      const row = document.createElement('div');
      row.className = 'squad-row';
      const isP2 = h.isPlayer && h.playerIndex === 1;
      const roleTxt = h.isPlayer
        ? game.coop
          ? isP2
            ? 'P2'
            : 'P1'
          : 'YOU'
        : h.role === 'pistol'
          ? 'GUNNER'
          : h.role === 'shotgun'
            ? 'BREACHER'
            : 'BRUISER';
      row.innerHTML = `<span class="sq-name ${isP2 ? 'p2' : h.isPlayer ? 'you' : ''}">${esc(h.name)}</span><span class="sq-status">${esc(roleTxt)}</span><div class="squad-track"><div class="squad-fill"></div></div>`;
      list.appendChild(row);
      this.squadRows.push({
        row,
        status: row.querySelector('.sq-status'),
        fill: row.querySelector('.squad-fill'),
        roleTxt,
      });
    }
  }

  buildChips() {
    const inv = $id('inventory-chips');
    inv.innerHTML = `
      <span class="inv-chip" data-chip="boards">Boards <b>0</b></span>
      <span class="inv-chip" data-chip="med">Med <b>0</b></span>
      <span class="inv-chip" data-chip="ration">Food <b>0</b></span>
      <span class="inv-chip" data-chip="grenade">Nades <b>0</b></span>
      <span class="inv-chip" data-chip="molotov">Molotovs <b>0</b></span>
      <span class="inv-chip" data-chip="trap">Traps <b>0</b></span>
      <span class="inv-chip" data-chip="turret">Turrets <b>0</b></span>`;
    this.invChips = {};
    inv.querySelectorAll('.inv-chip').forEach((el) => {
      this.invChips[el.dataset.chip] = { el, val: el.querySelector('b') };
    });
    const slots = $id('slot-chips');
    slots.innerHTML = `<span class="slot-chip" data-slot="melee">1 · Melee</span><span class="slot-chip" data-slot="gun">2 · Gun</span>`;
    this.slotChips = {
      melee: slots.querySelector('[data-slot="melee"]'),
      gun: slots.querySelector('[data-slot="gun"]'),
    };
  }

  unbindGame() {
    this.activeGame = null;
    this.shopOpen = false;
    this.pauseOpen = false;
    this.classOpen = false;
    this.evolveOpen = false;
    this.perkDraftOpen = false;
    this.stopPerkDraftGamepad();
    $id('class-overlay').classList.add('hidden');
    $id('evolve-overlay').classList.add('hidden');
    $id('perk-overlay').classList.add('hidden');
    $id('game-layer').classList.add('hidden');
    $id('game-layer').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('playing');
    document.body.classList.remove('mode-zombie');
    document.body.classList.remove('endless-mode');
    document.body.classList.remove('coop-mode');
    document.body.classList.add('menu-open');
    $id('squad-order-chip').classList.add('hidden');
    $id('squad-order-chip').classList.remove('no-doorway');
    this._orderSig = null;
    this._bleedSig = null;
    this.app.input.setCoop(false);
    $id('prompt2').classList.add('hidden');
    $id('progress-channel2').classList.add('hidden');
    $id('p2-panel').classList.add('hidden');
    $id('bleedout-hud').classList.add('hidden');
    $id('extract-btn').classList.add('hidden');
    this._extractionSig = null;
    document.body.classList.remove('has-bleedout');
    $id('legend-p2').classList.add('hidden');
    $id('legend-p2-label').classList.add('hidden');
    $id('shop-player-switch').classList.add('hidden');
    $id('kill-feed').innerHTML = '';
    $id('kill-feed').classList.add('hidden');
    $id('combo-hud').classList.add('hidden');
    $id('combo-hud').classList.remove('max');
    $id('daily-bonus-hud').classList.add('hidden');
    $id('daily-bonus-hud').classList.remove('done', 'failed');
    this._dailyBonusSig = '';
    this._comboSig = '';
    this._feedSeen = 0;
    this._feedItems = [];
    const squadEyebrow = document.querySelector('#squad-panel .eyebrow');
    if (squadEyebrow) squadEyebrow.textContent = 'SQUAD';
  }

  updateHud(game) {
    if (!this.activeGame || this.activeGame !== game) return;
    this.updateComboHud(game);
    this.updateKillFeed(game);
    this.updateBountyHud(game);
    this.updateDailyBonusHud(game);
    this.updateMutatorHud(game);
    this.updateRoleHud(game);
    this.updateWeatherHud(game);
    this.updateMilestoneHud(game);
    this.updateBlizzardHud(game);
    this.updateDustWallHud(game);
    this.updateHailBurstHud(game);
    this.updateScreamerHud(game);
    this.updateAirdropHud(game);
    this.updateExtractionHud(game);
    if (game.mode === 'zombie') {
      this.updateHudZombie(game);
      return;
    }
    const p = game.player;
    const touch = this.touchModeEnabled;

    // Wave header
    const isWave = game.phase === 'wave';
    const isPrep = game.phase === 'prep';
    const isInter = game.phase === 'intermission';
    const isEndless = !!game.endless;
    const isBossRush = !!game.bossRush;
    const extractionReady = isEndless && isInter && !!game.extraction?.available && !game.roundOver;
    const bossRushTotal = game.bossRushTotalRounds || BOSS_RUSH_ROUNDS.length;
    let stateTxt = isEndless ? 'ENDLESS HORDE' : isBossRush ? 'BOSS RUSH' : 'PREPARATION';
    let titleTxt = 'Get ready';
    let totalT = PREP_TIME;
    let fillCls = 'prep';
    if (isWave) {
      stateTxt = isEndless ? 'ENDLESS · WAVE ACTIVE' : isBossRush ? 'BOSS RUSH · ROUND ACTIVE' : 'WAVE ACTIVE';
      titleTxt = isEndless
        ? `Wave ${game.wave}`
        : isBossRush
          ? `Round ${game.wave} / ${bossRushTotal}`
          : `Wave ${game.wave} / ${NUMBER_OF_WAVES}`;
      totalT = game.waveDuration || WAVE_LENGTHS[game.wave - 1] || 60;
      fillCls = '';
    } else if (isInter) {
      stateTxt = isBossRush ? 'BOSS RUSH · INTERMISSION' : extractionReady ? 'EXTRACTION READY' : 'INTERMISSION';
      titleTxt = isBossRush ? `Round ${game.wave} cleared` : `Wave ${game.wave} cleared`;
      totalT = INTERMISSION_TIME;
      fillCls = 'inter';
    } else if (game.phase === 'victory' || game.phase === 'defeat') {
      stateTxt = isEndless
        ? 'ENDLESS RUN ENDED'
        : isBossRush
          ? 'BOSS RUSH ENDED'
          : game.phase === 'victory'
            ? 'VICTORY'
            : 'OVERRUN';
      titleTxt = isEndless
        ? 'Horde overrun'
        : isBossRush
          ? game.phase === 'victory'
            ? 'Gauntlet cleared'
            : 'Gauntlet failed'
          : game.phase === 'victory'
            ? 'Survivors win'
            : 'The horde prevails';
      totalT = 1;
      fillCls = 'inter';
    }
    $id('wave-state').textContent = stateTxt;
    $id('wave-title').textContent = titleTxt;
    const timerFill = $id('wave-timer-fill');
    timerFill.className = fillCls;
    const remaining = game.roundOver ? 0 : Math.max(0, game.phaseTime);
    timerFill.style.width = `${clamp(remaining / totalT, 0, 1) * 100}%`;
    $id('wave-time').textContent = game.roundOver ? '—' : formatTime(remaining);
    let threatTxt = 'Threat: calm';
    if (isWave) {
      const n = game.zombies.length;
      threatTxt = `Undead: ${n}`;
      if (isBossRush) {
        const boss = game.activeBoss;
        threatTxt = boss && !boss.dead
          ? `Boss: ${boss.name}${boss.bossModifierName ? ` · ${boss.bossModifierName}` : ''}`
          : 'Boss down';
      } else if (game.activeBoss) threatTxt += ' · BOSS';
      else if (n > 28) threatTxt = `Undead: ${n} · OVERRUN`;
      else if (n > 14) threatTxt = `Undead: ${n} · HEAVY`;
      else if (n > 6) threatTxt = `Undead: ${n} · RISING`;
    } else if (isPrep) threatTxt = isBossRush ? 'Prepare for round 1' : 'Board up & buy';
    else if (isInter) threatTxt = extractionReady ? 'Extract (+20% XP) or hold out' : 'Re-arm & repair';
    $id('wave-enemies').textContent = threatTxt;
    const skipBtn = $id('skip-phase-btn');
    if ((isPrep || isInter) && game.phaseTime > 0.6 && !game.roundOver) {
      skipBtn.classList.remove('hidden');
      skipBtn.innerHTML = isBossRush
        ? `${isPrep ? 'START ROUND' : 'NEXT ROUND'} ${touch ? '' : '<kbd>Enter</kbd>'}`
        : `${isPrep ? 'START WAVE' : 'NEXT WAVE'} ${touch ? '' : '<kbd>Enter</kbd>'}`;
    } else {
      skipBtn.classList.add('hidden');
    }

    // Boss bar
    const boss = game.activeBoss;
    if (boss && !boss.dead) {
      $id('boss-hud').classList.remove('hidden');
      $id('boss-name').textContent = `${boss.name}${boss.bossModifierName ? ` · ${boss.bossModifierName}` : ''}`;
      $id('boss-hp-text').textContent = `${Math.ceil(boss.hp)} / ${boss.hpMax}`;
      $id('boss-hp-fill').style.width = `${clamp(boss.hp / boss.hpMax, 0, 100) * 100}%`;
    } else {
      $id('boss-hud').classList.add('hidden');
    }

    // Squad order chip
    if (game.getSquadOrderInfo) {
      const info = game.getSquadOrderInfo();
      const chip = $id('squad-order-chip');
      chip.classList.remove('hidden');
      chip.classList.toggle('no-doorway', !!info.noDoorway);
      const sig = `${info.id}|${info.noDoorway ? 1 : 0}`;
      if (this._orderSig !== sig) {
        this._orderSig = sig;
        $id('squad-order-text').textContent = info.display;
      }
    }

    // Squad
    for (let i = 0; i < game.humans.length; i++) {
      const h = game.humans[i];
      const r = this.squadRows[i];
      if (!r) continue;
      r.fill.style.width = `${clamp(h.hp / h.hpMax, 0, 1) * 100}%`;
      r.row.classList.toggle('down', !h.alive);
      if (h.alive) r.status.textContent = r.roleTxt;
      else if (h.status === 'bleeding') r.status.textContent = `DOWN ${Math.ceil(h.bleedTimer)}s`;
      else if (h.status === 'down') r.status.textContent = 'DOWN';
      else r.status.textContent = 'TURNED';
    }

    // Vitals
    const hpState = p.alive ? 'alive' : p.status || 'turned';
    if (
      this.lastHpPct !== Math.round((p.hp / p.hpMax) * 100) ||
      this.lastHpText !== `${Math.ceil(p.hp)} / ${p.hpMax}` ||
      this._hpState !== hpState
    ) {
      this.lastHpPct = Math.round((p.hp / p.hpMax) * 100);
      this.lastHpText = `${Math.ceil(p.hp)} / ${p.hpMax}`;
      this._hpState = hpState;
      $id('hp-numbers').textContent = p.alive ? this.lastHpText : p.status === 'bleeding' ? 'BLEEDING' : 'TURNED';
      const hpFill = $id('hp-fill');
      hpFill.style.width = `${clamp(p.hp / p.hpMax, 0, 1) * 100}%`;
      hpFill.classList.toggle('low', this.lastHpPct <= 30);
      hpFill.classList.toggle('mid', this.lastHpPct > 30 && this.lastHpPct <= 60);
    }
    // status chips signature
    const chips = [];
    if (!p.alive) chips.push([p.status === 'bleeding' ? `BLEEDING ${Math.ceil(p.bleedTimer)}s` : 'TURNED', p.status === 'bleeding' ? 'warn' : 'bad']);
    if (p.slowTimer > 0) chips.push(['SLOWED', 'bad']);
    if (game.healChannel) chips.push(['HEALING', 'warn']);
    if (p.invuln > 0) chips.push(['GHOSTED', '']);
    if (p.mult.regen > 0 && p.hurtTimer > 4 && p.hp < p.hpMax) chips.push(['REGEN', '']);
    if (isEndless && touch) {
      for (const id of ENDLESS_PERK_ORDER) {
        const stacks = game.endlessPerks?.[id] || 0;
        if (stacks > 0) chips.push([`${ENDLESS_PERKS[id].name.toUpperCase()} ×${stacks}`, '']);
      }
    }
    const chipSig = chips.map((c) => c[0] + c[1]).join('|');
    if (chipSig !== this._chipSig) {
      this._chipSig = chipSig;
      $id('status-chips').innerHTML = chips.map(([label, cls]) => `<span class="status-chip ${cls}">${label}</span>`).join('');
    }
    // Endless survivor perks (desktop/tablet: dedicated strip under the squad list)
    const perkEl = $id('perk-list');
    if (isEndless && !touch) {
      const parts = [];
      ENDLESS_PERK_ORDER.forEach((id) => {
        const stacks = game.endlessPerks?.[id] || 0;
        if (stacks > 0) parts.push(`<span class="perk-chip"><b>${esc(ENDLESS_PERKS[id].name)}</b> ×${stacks}</span>`);
      });
      if (!game.roundOver) {
        const nextWave = (Math.floor(game.wave / ENDLESS_PERK_INTERVAL) + 1) * ENDLESS_PERK_INTERVAL;
        parts.push(`<span class="perk-next">Next perk draft: wave ${nextWave}</span>`);
      }
      const sig = parts.join('|');
      if (sig !== this._perkSig) {
        this._perkSig = sig;
        perkEl.innerHTML = parts.join('');
      }
      perkEl.classList.toggle('hidden', parts.length === 0);
    } else {
      perkEl.classList.add('hidden');
    }

    // inventory chips values
    const invVals = {
      boards: p.boards,
      med: p.medCharges,
      ration: p.rations,
      grenade: p.grenades,
      molotov: p.molotovs || 0,
      trap: p.traps || 0,
      turret: p.turretKits,
    };
    for (const [k, v] of Object.entries(invVals)) {
      const chip = this.invChips[k];
      if (!chip) continue;
      if (chip.last !== v) {
        chip.last = v;
        chip.val.textContent = v;
        chip.el.classList.toggle('zero', v <= 0);
        chip.el.classList.toggle('warn', false);
      }
    }

    // Weapon panel
    let slotLabel = 'MELEE';
    let wName = p.melee?.name || 'Bare Fists';
    let ammoBig = '—';
    let ammoReserve = '';
    if (!p.alive) {
      slotLabel = 'SPECTATING';
      wName = 'Squad';
      ammoBig = '—';
    } else if (p.activeSlot === 'gun' && p.gun) {
      slotLabel = 'FIREARM';
      wName = p.gun.def.name;
      ammoBig = `${p.gun.clip}`;
      ammoReserve = `/ ${p.ammoReserves[p.gun.def.ammo] || 0}`;
    } else if (p.activeSlot === 'melee') {
      slotLabel = 'MELEE';
      wName = p.melee?.name || 'Bare Fists';
      ammoBig = '—';
      ammoReserve = '';
      if (p.melee?.chainsaw) {
        const heatMax = p.melee.heatMax || 100;
        if ((p.chainsawCooldown || 0) > 0) {
          ammoBig = `${Math.ceil(p.chainsawCooldown)}s`;
          ammoReserve = 'VENTING';
        } else {
          ammoBig = `${Math.round(clamp((p.chainsawHeat || 0) / heatMax, 0, 1) * 100)}%`;
          ammoReserve = 'HEAT';
        }
      } else if (p.weapons.gun && p.gun) {
        ammoReserve = `gun: ${p.gun.clip} / ${p.ammoReserves[p.gun.def.ammo] || 0}`;
      }
    }
    if (slotLabel !== this._slotLabel) {
      this._slotLabel = slotLabel;
      $id('weapon-slot-label').textContent = slotLabel;
    }
    if (wName !== this._wName) {
      this._wName = wName;
      $id('weapon-name').textContent = wName;
    }
    if (ammoBig !== this._ammoBig) {
      this._ammoBig = ammoBig;
      $id('ammo-big').textContent = ammoBig;
    }
    if (ammoReserve !== this._ammoReserve) {
      this._ammoReserve = ammoReserve;
      $id('ammo-reserve').textContent = ammoReserve;
    }
    const reloadTrack = $id('reload-track');
    reloadTrack.classList.remove('heat', 'overheat');
    if (p.reloading && p.gun) {
      reloadTrack.classList.remove('hidden');
      $id('reload-fill').style.width = `${clamp(1 - p.reloadTimer / p.reloadTotal, 0, 1) * 100}%`;
    } else if (p.alive && p.activeSlot === 'melee' && p.melee?.chainsaw) {
      reloadTrack.classList.remove('hidden');
      const heatRatio = clamp((p.chainsawHeat || 0) / (p.melee.heatMax || 100), 0, 1);
      $id('reload-fill').style.width = `${Math.round(heatRatio * 100)}%`;
      reloadTrack.classList.add((p.chainsawCooldown || 0) > 0 ? 'overheat' : 'heat');
    } else {
      reloadTrack.classList.add('hidden');
    }
    const pts = game.points;
    if (pts !== this._pts) {
      this._pts = pts;
      $id('points-value').textContent = pts;
    }
    this.updateP2Hud(game);
    // slot chips labels
    const meleeLabel = `1 · ${p.melee?.name || 'Fists'}`;
    if (this.slotChips.melee && this._meleeChip !== meleeLabel + (p.activeSlot === 'melee' ? '*' : '')) {
      this._meleeChip = meleeLabel + (p.activeSlot === 'melee' ? '*' : '');
      this.slotChips.melee.textContent = meleeLabel;
      this.slotChips.melee.classList.toggle('active', p.activeSlot === 'melee' && p.alive);
    }
    const gunLabel = p.gun ? `2 · ${p.gun.def.name}` : '2 · Empty';
    if (this.slotChips.gun && this._gunChip !== gunLabel + (p.activeSlot === 'gun' ? '*' : '')) {
      this._gunChip = gunLabel + (p.activeSlot === 'gun' ? '*' : '');
      this.slotChips.gun.textContent = gunLabel;
      this.slotChips.gun.classList.toggle('active', p.activeSlot === 'gun' && p.alive);
      this.slotChips.gun.style.opacity = p.gun ? '1' : '0.55';
    }
    const shopHint = $id('shop-hint');
    const nearCrate = game.coop ? game.canOpenShopFor(0) || game.canOpenShopFor(1) : game.canOpenShop();
    shopHint.classList.toggle('hidden', !(nearCrate && !game.roundOver));

    // Prompts & progress channels (P1 and P2)
    this.updatePromptFor(game, p, 0, touch);
    if (game.coop && game.player2) this.updatePromptFor(game, game.player2, 1, touch);
    else this.updatePromptFor(game, null, 1, touch);

    // Co-op bleed-out timer HUD
    this.updateBleedoutHud(game);

    // Spectate note
    const spec = $id('spectate-note');
    if (!p.alive && p.status !== 'bleeding' && !game.roundOver) {
      spec.classList.remove('hidden');
      const tag = spec.querySelector('.tag');
      if (tag) tag.textContent = 'TURNED';
      const others = game.humans.filter((h) => h !== p && h.alive).length;
      $id('spectate-text').textContent = others
        ? `Spectating your squad (${others} still standing) — you'll be patched up next wave.`
        : 'You were the last one standing...';
    } else {
      spec.classList.add('hidden');
    }

    // Touch buttons visibility/labels
    if (touch) {
      $id('tbtn-turret').classList.toggle('hidden', p.turretKits <= 0);
      $id('tbtn-trap').classList.toggle('hidden', (p.traps || 0) <= 0);
      $id('tbtn-molotov').classList.toggle('hidden', (p.molotovs || 0) <= 0);
      $id('tbtn2-trap').classList.toggle('hidden', !(game.coop && game.player2 && (game.player2.traps || 0) > 0));
      $id('tbtn2-molotov').classList.toggle('hidden', !(game.coop && game.player2 && (game.player2.molotovs || 0) > 0));
      const useBtn = $id('tbtn-use');
      const useLabel = this.touchUseLabel(game.prompt);
      if (this._useLabel !== useLabel) {
        this._useLabel = useLabel;
        useBtn.querySelector('span').textContent = useLabel;
      }
      if (game.coop && game.player2) {
        const useBtn2 = $id('tbtn2-use');
        const useLabel2 = this.touchUseLabel(game.player2.prompt);
        if (this._useLabel2 !== useLabel2) {
          this._useLabel2 = useLabel2;
          useBtn2.querySelector('span').textContent = useLabel2;
        }
      }
    }

    // Minimap
    this.app.renderer.drawMinimap($id('minimap'), game);
  }

  touchUseLabel(prompt) {
    if (!prompt || prompt.key === 'OK' || prompt.key === '!') return 'USE';
    if (prompt.text === 'Search supply cache') return 'SEARCH';
    if (prompt.text.startsWith('Board')) return 'BOARD';
    if (prompt.text.startsWith('Repair')) return 'REPAIR';
    if (prompt.text.startsWith('Revive')) return 'REVIVE';
    if (prompt.text.startsWith('Open emergency')) return 'OPEN';
    if (prompt.text === 'Arsenal Crate') return 'SHOP';
    return 'USE';
  }

  promptEls(idx) {
    if (idx === 1) {
      return {
        prompt: 'prompt2',
        key: 'prompt2-key',
        text: 'prompt2-text',
        sub: 'prompt2-sub',
        track: 'prompt2-track',
        fill: 'prompt2-fill',
        prog: 'progress-channel2',
        progLabel: 'progress2-label',
        progFill: 'progress2-fill',
      };
    }
    return {
      prompt: 'prompt',
      key: 'prompt-key',
      text: 'prompt-text',
      sub: 'prompt-sub',
      track: 'prompt-track',
      fill: 'prompt-fill',
      prog: 'progress-channel',
      progLabel: 'progress-label',
      progFill: 'progress-fill',
    };
  }

  updatePromptFor(game, p, idx, touch) {
    const el = this.promptEls(idx);
    const promptEl = $id(el.prompt);
    const cache = this._promptCache[idx] || (this._promptCache[idx] = { key: null, text: null, sub: null });
    if (p && p.prompt && p.alive && !game.roundOver) {
      promptEl.classList.remove('hidden');
      promptEl.className = `tone-${p.prompt.tone || 'gold'}`;
      if (idx === 1) promptEl.classList.add('p2-prompt');
      let key = p.prompt.key;
      if (touch) key = key.replace('E', 'USE').replace('B', 'SHOP').replace('/', 'USE');
      if (key !== cache.key) {
        cache.key = key;
        $id(el.key).textContent = key;
      }
      if (cache.text !== p.prompt.text) {
        cache.text = p.prompt.text;
        $id(el.text).textContent = p.prompt.text;
      }
      if (cache.sub !== p.prompt.sub) {
        cache.sub = p.prompt.sub;
        $id(el.sub).textContent = p.prompt.sub;
      }
      const pt = $id(el.track);
      if (p.prompt.progress !== undefined && p.prompt.progress !== null) {
        pt.classList.remove('hidden');
        $id(el.fill).style.width = `${clamp(p.prompt.progress, 0, 1) * 100}%`;
      } else {
        pt.classList.add('hidden');
      }
    } else {
      promptEl.classList.add('hidden');
      cache.key = null;
      cache.text = null;
      cache.sub = null;
    }
    const pc = $id(el.prog);
    if (p && p.progressUI) {
      pc.classList.remove('hidden');
      if (this._progCache[idx] !== p.progressUI.label) {
        this._progCache[idx] = p.progressUI.label;
        $id(el.progLabel).textContent = p.progressUI.label;
      }
      $id(el.progFill).style.width = `${clamp(p.progressUI.progress, 0, 1) * 100}%`;
    } else {
      pc.classList.add('hidden');
    }
  }

  updateBleedoutHud(game) {
    const el = $id('bleedout-hud');
    if (!el) return;
    const bleeding = (game.players || []).filter((pl) => !pl.alive && pl.status === 'bleeding');
    if (!bleeding.length) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      if (this._bleedSig) el.innerHTML = '';
      this._bleedSig = '';
      document.body.classList.remove('has-bleedout');
      return;
    }
    el.classList.remove('hidden');
    document.body.classList.add('has-bleedout');
    const sig = bleeding
      .map((pl) => {
        const other = (game.players || []).find((q) => q !== pl);
        return `${pl.playerIndex}:${Math.ceil(pl.bleedTimer * 10)}:${other && other.alive ? 1 : 0}`;
      })
      .join('|');
    if (sig === this._bleedSig) return;
    this._bleedSig = sig;
    el.innerHTML = bleeding
      .map((pl) => {
        const pct = clamp(pl.bleedTimer / Math.max(0.1, pl.bleedMax || 1), 0, 1);
        const label = pl.playerIndex === 1 ? 'Player 2' : 'Player 1';
        const other = (game.players || []).find((q) => q !== pl);
        const canRevive = !!(other && other.alive);
        return `<div class="bleedout-row" data-player="${pl.playerIndex}">
          <div class="bleedout-head"><span class="tag">DOWN</span><span class="bleedout-name">${esc(label)} bleeding out</span><span class="bleedout-time">${pl.bleedTimer.toFixed(1)}s</span></div>
          <div class="bleedout-track"><div class="bleedout-fill" style="width:${Math.round(pct * 100)}%"></div></div>
          <div class="bleedout-sub">${canRevive ? 'Hold interact nearby to revive' : 'No one left to revive — turning soon'}</div>
        </div>`;
      })
      .join('');
  }

  updateKillFeed(game) {
    const el = $id('kill-feed');
    if (!el) return;
    const now = performance.now();
    const events = Array.isArray(game.feedEvents) ? game.feedEvents : [];
    if (!Array.isArray(this._feedItems)) this._feedItems = [];
    if (typeof this._feedSeen !== 'number') this._feedSeen = 0;
    for (const ev of events) {
      if (!ev || ev.id <= this._feedSeen) continue;
      this._feedSeen = ev.id;
      const row = document.createElement('div');
      const tone = ev.tone || 'kill';
      row.className = `kill-feed-row feed-${tone}`;
      row.dataset.tone = tone;
      row.dataset.eventId = String(ev.id);
      row.textContent = ev.text;
      el.appendChild(row);
      this._feedItems.push({ id: ev.id, el: row, expires: now + 4200 });
    }
    while (this._feedItems.length > 4) {
      const old = this._feedItems.shift();
      if (old.el && old.el.parentNode) old.el.remove();
    }
    for (let i = this._feedItems.length - 1; i >= 0; i--) {
      const item = this._feedItems[i];
      if (now >= item.expires) {
        if (item.el && item.el.parentNode) item.el.remove();
        this._feedItems.splice(i, 1);
      }
    }
    if (this._feedItems.length) {
      if (el.classList.contains('hidden')) el.classList.remove('hidden');
    } else if (!el.classList.contains('hidden')) {
      el.classList.add('hidden');
    }
  }

  updateComboHud(game) {
    const el = $id('combo-hud');
    if (!el) return;
    const active = game.isComboMode ? game.isComboMode() : false;
    const c = game.combo;
    if (!active || !c || (c.streak || 0) <= 0 || (c.timer || 0) <= 0) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      el.classList.remove('max');
      this._comboSig = '';
      return;
    }
    el.classList.remove('hidden');
    const maxTier = c.maxTier || 5;
    el.classList.toggle('max', (c.tier || 0) >= maxTier);
    const sig = `${c.streak}|${c.tier}|${Math.round((game.getComboPointsMul ? game.getComboPointsMul() : 1) * 100)}`;
    if (this._comboSig !== sig) {
      this._comboSig = sig;
      $id('combo-streak').textContent = String(c.streak);
      $id('combo-mult').textContent = `×${(game.getComboPointsMul ? game.getComboPointsMul() : 1).toFixed(2)}`;
    }
    const pct = clamp((c.timer || 0) / Math.max(0.1, c.window || 3.5), 0, 1);
    $id('combo-fill').style.width = `${pct * 100}%`;
    $id('combo-time').textContent = `${Math.max(0, c.timer || 0).toFixed(1)}s`;
  }

  updateRoleHud(game) {
    const el = $id('hud-role');
    if (!el) return;
    const roleId = game.mode === 'zombie' ? null : game.role;
    const def = roleId ? ROLES[roleId] : null;
    if (!def) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      this._roleSig = '';
      return;
    }
    el.classList.remove('hidden');
    if (this._roleSig !== roleId) {
      this._roleSig = roleId;
      el.textContent = def.name;
      el.title = `${def.name} role — ${def.desc}`;
      el.className = `hud-role-chip role-${roleId}`;
    }
  }

  updateWeatherHud(game) {
    const el = $id('hud-weather');
    if (!el) return;
    const id = game.weatherId && WEATHERS[game.weatherId] ? game.weatherId : 'clear';
    const forecast =
      game.endless && !game.roundOver && game.phase !== 'intermission' && typeof game.endlessWeatherForecast === 'function'
        ? game.endlessWeatherForecast(game.wave)
        : null;
    const sig = `${id}|${forecast ? `${forecast.id}:${forecast.wavesRemaining}` : ''}`;
    if (this._weatherSig === sig) return;
    this._weatherSig = sig;
    const def = WEATHERS[id] || WEATHERS.clear;
    el.classList.remove('hidden');
    el.className = `hud-weather weather-${id}`;
    el.innerHTML = `<span class="hud-weather-chip weather-${id}" title="${esc(`${def.desc} ${def.effectDesc}`)}"><span class="hw-tag">Weather</span> ${esc(def.name)}${id === 'clear' ? '' : `<span class="hw-effect"> · ${esc(def.effect)}</span>`}</span>`;
    const nextEl = $id('hud-weather-next');
    if (!nextEl) return;
    if (!forecast) {
      nextEl.className = 'hud-weather-next hidden';
      nextEl.innerHTML = '';
      return;
    }
    const fdef = forecast.def || WEATHERS[forecast.id] || WEATHERS.clear;
    const waves = Math.max(1, Number(forecast.wavesRemaining) || 1);
    const waveLabel = `${waves} wave${waves === 1 ? '' : 's'}`;
    nextEl.className = `hud-weather-next weather-next-${forecast.id}`;
    nextEl.innerHTML = `<span class="hud-weather-chip hud-forecast-chip weather-${forecast.id}" title="${esc(`Next front: ${fdef.name} in ${waveLabel} — ${fdef.desc} ${fdef.effectDesc}`)}"><span class="hw-tag">Next</span> ${esc(fdef.name)}<span class="hw-waves"> · in ${waveLabel}</span></span>`;
  }

  updateMilestoneHud(game) {
    const el = $id('hud-milestone');
    if (!el) return;
    const active = !!game.endless && !game.roundOver;
    const reached = new Set(
      (Array.isArray(game.waveMilestones) ? game.waveMilestones : [])
        .map((entry) => Math.max(0, Math.round(Number(entry?.wave) || 0)))
        .filter((wave) => wave > 0)
    );
    const next = active
      ? ENDLESS_WAVE_MILESTONES.filter((def) => def && Number(def.wave) > 0 && !reached.has(Math.round(Number(def.wave))))
          .slice()
          .sort((a, b) => Number(a.wave) - Number(b.wave))[0]
      : null;
    if (!next) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      if (el.innerHTML) el.innerHTML = '';
      delete el.dataset.milestoneWave;
      this._milestoneSig = null;
      return;
    }
    const wave = Math.round(Number(next.wave) || 0);
    const points = Math.max(0, Math.round(Number(next.points) || 0));
    const scrap = Math.max(0, Math.round(Number(next.scrap) || 0));
    const sig = `${wave}|${points}|${scrap}`;
    if (this._milestoneSig === sig && !el.classList.contains('hidden')) return;
    this._milestoneSig = sig;
    const bits = [];
    if (points > 0) bits.push(`+${fmtNum(points)} points`);
    if (scrap > 0) bits.push(`+${fmtNum(scrap)} banked scrap`);
    const rewardText = bits.join(' · ');
    const rewardHtml = rewardText ? `<span class="hm-reward"> · ${esc(rewardText)}</span>` : '';
    el.classList.remove('hidden');
    el.dataset.milestoneWave = String(wave);
    el.innerHTML = `<span class="hud-milestone-chip" title="${esc(`Next wave milestone: Wave ${wave}${rewardText ? ` — ${rewardText}` : ''}`)}"><span class="hm-tag">Next milestone</span> Wave ${wave}${rewardHtml}</span>`;
  }

  updateBlizzardHud(game) {
    const el = $id('hud-blizzard');
    if (!el) return;
    const b = game.blizzard;
    const active = game.weatherId === 'snow' && !!game.weather?.snow && !!b && !game.roundOver;
    if (!active) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      this._blizzardSig = null;
      return;
    }
    let state = b.state;
    let label = '';
    const remaining = Math.max(0, b.timer || 0);
    if (game.phase === 'intermission') {
      state = 'paused';
      label = `Gust paused · ${Math.ceil(remaining)}s`;
    } else if (b.state === 'warn') {
      label = `Gust in ${remaining.toFixed(1)}s`;
    } else if (b.state === 'active') {
      label = `Gusting ${remaining.toFixed(1)}s`;
    } else {
      label = `Next gust ${Math.ceil(remaining)}s`;
    }
    const sig = `${state}|${label}`;
    if (this._blizzardSig === sig) return;
    this._blizzardSig = sig;
    el.classList.remove('hidden');
    el.dataset.state = state;
    el.innerHTML = `<span class="hud-blizzard-chip blizzard-${state}" title="${esc(`Blizzard gust — ${label}`)}"><span class="hb-tag">Blizzard</span> ${esc(label)}</span>`;
  }

  updateDustWallHud(game) {
    const el = $id('hud-dustwall');
    if (!el) return;
    const w = game.dustWall;
    const active = game.weatherId === 'sandstorm' && !!game.weather?.sand && !!w && !game.roundOver;
    if (!active) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      if (el.innerHTML) el.innerHTML = '';
      this._dustwallSig = null;
      return;
    }
    let state = w.state;
    let label = '';
    const remaining = Math.max(0, w.timer || 0);
    if (game.phase === 'intermission') {
      state = 'paused';
      label = `Dust wall paused · ${Math.ceil(remaining)}s`;
    } else if (w.state === 'warn') {
      label = `Dust wall in ${remaining.toFixed(1)}s`;
    } else if (w.state === 'active') {
      label = `Whiteout ${remaining.toFixed(1)}s`;
    } else {
      label = `Next dust wall ${Math.ceil(remaining)}s`;
    }
    const sig = `${state}|${label}`;
    if (this._dustwallSig === sig) return;
    this._dustwallSig = sig;
    el.classList.remove('hidden');
    el.dataset.state = state;
    el.innerHTML = `<span class="hud-blizzard-chip dustwall-${state}" title="${esc(`Sandstorm dust wall — ${label}`)}"><span class="hb-tag">Dust wall</span> ${esc(label)}</span>`;
  }

  updateHailBurstHud(game) {
    const el = $id('hud-hailburst');
    if (!el) return;
    const hb = game.hailBurst;
    const active = game.weatherId === 'hailstorm' && !!game.weather?.hail && !!hb && !game.roundOver;
    if (!active) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      if (el.innerHTML) el.innerHTML = '';
      this._hailburstSig = null;
      return;
    }
    let state = hb.state;
    let label = '';
    const remaining = Math.max(0, hb.timer || 0);
    if (game.phase === 'intermission') {
      state = 'paused';
      label = `Burst paused · ${Math.ceil(remaining)}s`;
    } else if (hb.state === 'warn') {
      label = `Burst in ${remaining.toFixed(1)}s`;
    } else if (hb.state === 'active') {
      label = `Bursting ${remaining.toFixed(1)}s`;
    } else {
      label = `Next burst ${Math.ceil(remaining)}s`;
    }
    const sig = `${state}|${label}`;
    if (this._hailburstSig === sig) return;
    this._hailburstSig = sig;
    el.classList.remove('hidden');
    el.dataset.state = state;
    el.innerHTML = `<span class="hud-blizzard-chip hailburst-${state}" title="${esc(`Hail burst — ${label}`)}"><span class="hb-tag">Hail</span> ${esc(label)}</span>`;
  }

  updateScreamerHud(game) {
    const el = $id('hud-screamer');
    if (!el) return;
    const a = game.screamerAlert;
    const active = !!a && !game.roundOver;
    if (!active) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      if (el.innerHTML) el.innerHTML = '';
      this._screamerSig = null;
      return;
    }
    const phase = ['spotted', 'warn', 'active'].includes(a.phase) ? a.phase : 'spotted';
    const remaining = Math.max(0, Number(a.timer) || 0);
    const pct = Math.max(0, Math.round(Number(a.speedPct) || 40));
    let label = 'Screamer spotted';
    if (phase === 'warn') label = `Shriek in ${remaining.toFixed(1)}s`;
    else if (phase === 'active') label = `Zombies +${pct}% · ${remaining.toFixed(1)}s`;
    const sig = `${phase}|${label}`;
    if (this._screamerSig === sig) return;
    this._screamerSig = sig;
    el.classList.remove('hidden');
    el.dataset.state = phase;
    const title =
      phase === 'warn'
        ? `Screamer winding up — shriek in ${remaining.toFixed(1)}s`
        : phase === 'active'
          ? `Screamer shriek — nearby zombies are ${pct}% faster for ${remaining.toFixed(1)}s`
          : 'Screamer spotted — silence it before it shrieks';
    el.innerHTML = `<span class="hud-blizzard-chip screamer-${phase}" title="${esc(title)}"><span class="hb-tag">Screamer</span> ${esc(label)}</span>`;
  }

  updateAirdropHud(game) {
    const el = $id('hud-airdrop');
    if (!el) return;
    const a = game.airdrop;
    const active = game.mode === 'survivor' && !game.bossRush && !!a && !game.roundOver;
    if (!active) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      this._airdropSig = '';
      return;
    }
    let state = '';
    let value = '';
    if (a.state === 'incoming') {
      state = 'incoming';
      value = `INBOUND ${Math.max(0, a.telegraph).toFixed(1)}s`;
    } else if (a.state === 'landed') {
      state = 'landed';
      value = `CRATE READY ${Math.max(0, Math.ceil(a.crateLife))}s`;
    } else {
      const max = game.getMaxAirdrops ? game.getMaxAirdrops() : 0;
      if (a.dropsUsed < max) {
        state = 'idle';
        value = `NEXT DROP ${Math.ceil(Math.max(0, a.timer))}s`;
      } else if (game.endless) {
        const nextWave = game.getNextAirdropWave ? game.getNextAirdropWave() : null;
        if (nextWave == null) {
          if (!el.classList.contains('hidden')) el.classList.add('hidden');
          this._airdropSig = '';
          return;
        }
        state = 'idle';
        value = `NEXT DROP WAVE ${nextWave}`;
      } else {
        if (!el.classList.contains('hidden')) el.classList.add('hidden');
        this._airdropSig = '';
        return;
      }
    }
    const sig = `${state}|${value}`;
    if (this._airdropSig === sig) return;
    this._airdropSig = sig;
    el.classList.remove('hidden');
    el.dataset.state = state;
    el.innerHTML = `<span class="hud-airdrop-chip airdrop-${state}" title="${esc('Emergency supply airdrop — ' + value)}"><span class="ad-tag">Airdrop</span> ${esc(value)}</span>`;
  }

  updateExtractionHud(game) {
    const btn = $id('extract-btn');
    const cd = $id('extract-countdown');
    if (!btn || !cd) return;
    const active =
      !!game.endless &&
      !game.bossRush &&
      game.mode === 'survivor' &&
      !!game.extraction?.available &&
      game.phase === 'intermission' &&
      !game.roundOver;
    if (!active) {
      if (!btn.classList.contains('hidden')) btn.classList.add('hidden');
      btn.classList.remove('urgent');
      this._extractionSig = null;
      return;
    }
    btn.classList.remove('hidden');
    const remaining = Math.max(0, Math.min(game.phaseTime || 0, game.extraction.timeLeft ?? game.phaseTime ?? 0));
    const text = formatTime(remaining);
    if (this._extractionSig !== text) {
      this._extractionSig = text;
      cd.textContent = text;
    }
    btn.classList.toggle('urgent', remaining <= 3);
  }

  updateMutatorHud(game) {
    const el = $id('hud-mutators');
    if (!el) return;
    const list = (game.mutators || []).filter((id) => MUTATORS[id]);
    if (!list.length) {
      if (!el.classList.contains('hidden')) el.classList.add('hidden');
      document.body.classList.remove('has-mutators');
      this._mutatorSig = '';
      return;
    }
    el.classList.remove('hidden');
    document.body.classList.add('has-mutators');
    const blackout = game.isBlackoutActive ? game.isBlackoutActive() : false;
    const sig = `${list.join('|')}|${blackout ? 1 : 0}`;
    if (sig === this._mutatorSig) return;
    this._mutatorSig = sig;
    el.innerHTML = list
      .map((id) => {
        const def = MUTATORS[id];
        const firing = id === 'blackout' && blackout;
        return `<span class="hud-mutator-chip ${firing ? 'firing' : ''}" title="${esc(def.desc)}">${esc(def.name)}${firing ? ' · ACTIVE' : ''}</span>`;
      })
      .join('');
  }

  updateBountyHud(game) {
    const panel = $id('bounty-panel');
    if (!panel) return;
    const list = game.bounties || [];
    if (!list.length) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    const prep = game.phase === 'prep';
    const sig = `${prep ? 'p' : 'a'}|` + list.map((b) => `${b.id}:${b.done ? 1 : 0}:${Math.floor(b.progress)}`).join('|');
    if (sig === this._bountySig) return;
    this._bountySig = sig;
    $id('bounty-note').textContent = prep ? 'Starts wave 1' : 'Optional';
    $id('bounty-list').innerHTML = list
      .map((b) => {
        const done = !!b.done;
        const prog = Math.min(b.target, Math.floor(b.progress));
        const reward = b.reward || { points: 0, scrap: 0 };
        return `<div class="bounty-row ${done ? 'done' : ''}" title="${esc(b.desc)} · Reward: +${reward.points} points, +${reward.scrap} scrap">
          <span class="bounty-check" aria-hidden="true">${done ? '✓' : ''}</span>
          <div class="bounty-info">
            <div class="bounty-top"><span class="bounty-name">${esc(b.name)}</span><span class="bounty-progress">${prog}/${b.target}</span></div>
            <div class="bounty-desc">${esc(b.desc)}</div>
          </div>
        </div>`;
      })
      .join('');
  }

  updateDailyBonusHud(game) {
    const panel = $id('daily-bonus-hud');
    if (!panel) return;
    const obj = game.dailyBonusObjective;
    if (!obj) {
      if (!panel.classList.contains('hidden')) panel.classList.add('hidden');
      this._dailyBonusSig = '';
      return;
    }
    panel.classList.remove('hidden');
    const state = game.getDailyBonusState ? game.getDailyBonusState() : null;
    if (!state) {
      panel.classList.add('hidden');
      return;
    }
    let progressText = '';
    let pct = 0;
    let cls = 'active';
    if (state.kind === 'counter') {
      const cur = Math.min(state.target, Math.max(0, Number(state.current) || 0));
      progressText = `${cur}/${state.target}`;
      pct = state.target > 0 ? Math.round((cur / state.target) * 100) : 100;
      cls = state.completed ? 'done' : 'active';
    } else if (state.kind === 'keep_barricades') {
      const lost = Math.max(0, Number(state.current) || 0);
      progressText = lost === 0 ? 'Intact' : `${lost} lost`;
      pct = lost === 0 ? 100 : Math.max(0, 100 - lost * 35);
      cls = lost === 0 ? 'active' : 'failed';
    } else if (state.kind === 'time') {
      const elapsed = Math.max(0, Number(state.current) || 0);
      progressText = `${formatTime(elapsed)} / ${formatTime(state.target)}`;
      pct = state.target > 0 ? Math.min(100, Math.round((elapsed / state.target) * 100)) : 100;
      cls = elapsed <= state.target ? 'active' : 'failed';
    }
    const sig = `${obj.id}|${progressText}|${cls}|${pct}`;
    if (sig === this._dailyBonusSig) return;
    this._dailyBonusSig = sig;
    panel.dataset.bonusId = obj.id || '';
    panel.dataset.state = cls;
    panel.classList.toggle('done', cls === 'done');
    panel.classList.toggle('failed', cls === 'failed');
    $id('daily-bonus-name').textContent = obj.name || 'Bonus Objective';
    $id('daily-bonus-desc').textContent = obj.desc || '';
    $id('daily-bonus-progress').textContent = progressText;
    $id('daily-bonus-reward').textContent = `+${obj.rewardXp ?? 100} XP · +${obj.rewardScrap ?? 5} scrap`;
    $id('daily-bonus-check').textContent = cls === 'done' ? '✓' : cls === 'failed' ? '✕' : '';
    $id('daily-bonus-fill').style.width = `${pct}%`;
  }

  updateP2Hud(game) {
    const panel = $id('p2-panel');
    if (!game.coop || !game.player2) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    const p = game.player2;
    const pct = Math.round((p.hp / p.hpMax) * 100);
    const txt = `${Math.ceil(p.hp)} / ${p.hpMax}`;
    const stateTxt = p.alive ? txt : p.status === 'bleeding' ? `BLEEDING ${Math.ceil(p.bleedTimer)}s` : 'TURNED';
    if (this._p2HpPct !== pct || this._p2HpText !== stateTxt || this._p2Alive !== p.alive) {
      this._p2HpPct = pct;
      this._p2HpText = stateTxt;
      this._p2Alive = p.alive;
      $id('p2-hp-numbers').textContent = stateTxt;
      const fill = $id('p2-hp-fill');
      fill.style.width = `${clamp(p.hp / p.hpMax, 0, 1) * 100}%`;
      fill.classList.toggle('low', pct <= 30);
      fill.classList.toggle('mid', pct > 30 && pct <= 60);
    }
    let wName = p.melee?.name || 'Bare Fists';
    let ammo = '—';
    if (!p.alive) {
      wName = p.status === 'bleeding' ? 'Bleeding out' : 'Down';
    } else if (p.activeSlot === 'gun' && p.gun) {
      wName = p.gun.def.name;
      ammo = `${p.gun.clip} / ${p.ammoReserves[p.gun.def.ammo] || 0}`;
    } else if (p.activeSlot === 'melee' && p.melee?.chainsaw) {
      wName = p.melee.name;
      const heatPct = Math.round(clamp((p.chainsawHeat || 0) / (p.melee.heatMax || 100), 0, 1) * 100);
      ammo = (p.chainsawCooldown || 0) > 0 ? `VENT ${p.chainsawCooldown.toFixed(1)}s` : `HEAT ${heatPct}%`;
    } else if (p.gun) {
      ammo = `gun: ${p.gun.clip}`;
    }
    const wSig = `${wName}|${ammo}`;
    if (this._p2Weapon !== wSig) {
      this._p2Weapon = wSig;
      $id('p2-weapon-name').textContent = wName;
      $id('p2-ammo').textContent = ammo;
    }
    const chips = [];
    if (!p.alive) chips.push([p.status === 'bleeding' ? `BLEEDING ${Math.ceil(p.bleedTimer)}s` : 'TURNED', p.status === 'bleeding' ? 'warn' : 'bad']);
    if (p.slowTimer > 0) chips.push(['SLOWED', 'bad']);
    if (p.healChannel) chips.push(['HEALING', 'warn']);
    if (p.invuln > 0) chips.push(['GHOSTED', '']);
    if (p.mult.regen > 0 && p.hurtTimer > 4 && p.hp < p.hpMax) chips.push(['REGEN', '']);
    if ((p.traps || 0) > 0) chips.push([`TRAPS ×${p.traps}`, '']);
    const sig = chips.map((c) => c[0] + c[1]).join('|');
    if (sig !== this._p2ChipSig) {
      this._p2ChipSig = sig;
      $id('p2-status-chips').innerHTML = chips.map(([label, cls]) => `<span class="status-chip ${cls}">${label}</span>`).join('');
    }
  }

  // ================= Zombie HUD =================
  updateHudZombie(game) {
    $id('squad-order-chip').classList.add('hidden');
    const touch = this.touchModeEnabled;
    const isWave = game.phase === 'wave';
    const isPrep = game.phase === 'prep';
    const isInter = game.phase === 'intermission';
    let stateTxt = 'PREPARATION';
    let titleTxt = 'Get ready';
    let totalT = PREP_TIME;
    let fillCls = 'prep';
    if (isWave) {
      stateTxt = 'WAVE ACTIVE';
      titleTxt = `Wave ${game.wave} / ${NUMBER_OF_WAVES}`;
      totalT = game.waveDuration || WAVE_LENGTHS[game.wave - 1] || 60;
      fillCls = '';
    } else if (isInter) {
      stateTxt = 'INTERMISSION';
      titleTxt = `Wave ${game.wave} ended`;
      totalT = INTERMISSION_TIME;
      fillCls = 'inter';
    } else if (game.phase === 'victory' || game.phase === 'defeat') {
      stateTxt = game.phase === 'victory' ? 'OUTBREAK' : 'SURVIVORS HOLD';
      titleTxt = game.phase === 'victory' ? 'Outbreak complete' : 'Survivors hold';
      totalT = 1;
      fillCls = 'inter';
    }
    $id('wave-state').textContent = stateTxt;
    $id('wave-title').textContent = titleTxt;
    const timerFill = $id('wave-timer-fill');
    timerFill.className = fillCls;
    const remaining = game.roundOver ? 0 : Math.max(0, game.phaseTime);
    timerFill.style.width = `${clamp(remaining / totalT, 0, 1) * 100}%`;
    $id('wave-time').textContent = game.roundOver ? '—' : formatTime(remaining);
    const aliveSurvivors = game.getAliveHumans().length;
    let threatTxt = 'Pick a class (C) · Evolve (B)';
    if (isWave) {
      threatTxt = `Survivors: ${aliveSurvivors} / ${game.humans.length} · Horde: ${game.zombies.length}`;
    } else if (isInter) {
      threatTxt = `Survivors left: ${aliveSurvivors} / ${game.humans.length}`;
    }
    $id('wave-enemies').textContent = threatTxt;
    const skipBtn = $id('skip-phase-btn');
    if ((isPrep || isInter) && game.phaseTime > 0.6 && !game.roundOver) {
      skipBtn.classList.remove('hidden');
      skipBtn.innerHTML = `${isPrep ? 'START WAVE' : 'NEXT WAVE'} ${touch ? '' : '<kbd>Enter</kbd>'}`;
    } else {
      skipBtn.classList.add('hidden');
    }
    $id('boss-hud').classList.add('hidden');

    // Squad rows (the AI survivors)
    for (let i = 0; i < game.humans.length; i++) {
      const h = game.humans[i];
      const r = this.squadRows[i];
      if (!r) continue;
      r.fill.style.width = `${clamp(h.hp / h.hpMax, 0, 1) * 100}%`;
      r.row.classList.toggle('down', !h.alive);
      r.status.textContent = h.alive ? r.roleTxt : 'TURNED';
    }

    // Vitals (player zombie)
    const z = game.zombiePlayer;
    const alive = !!(z && !z.dead);
    const pd = game.getPlayableDef(game.zombieClassId);
    const formName = pd?.def?.name || 'Classic Zombie';
    if (alive) {
      const pct = Math.round((z.hp / z.hpMax) * 100);
      $id('hp-numbers').textContent = `${Math.ceil(z.hp)} / ${z.hpMax}`;
      const hpFill = $id('hp-fill');
      hpFill.style.width = `${clamp(z.hp / z.hpMax, 0, 1) * 100}%`;
      hpFill.classList.toggle('low', pct <= 30);
      hpFill.classList.toggle('mid', pct > 30 && pct <= 60);
    } else {
      $id('hp-numbers').textContent = 'DESTROYED';
      const hpFill = $id('hp-fill');
      hpFill.style.width = '0%';
      hpFill.classList.add('low');
      hpFill.classList.remove('mid');
    }
    const chips = [];
    if (!alive) chips.push(['DESTROYED', 'bad']);
    if (alive && z.isBoss) chips.push(['BOSS CLASS', 'warn']);
    const ab = pd?.ability;
    if (ab) {
      chips.push([game.abilityCd > 0.05 ? `${ab.name.toUpperCase()} ${game.abilityCd.toFixed(1)}s` : `${ab.name.toUpperCase()} READY`, game.abilityCd > 0.05 ? 'warn' : '']);
    } else {
      chips.push(['NO ACTIVE ABILITY', '']);
    }
    const chipSig = chips.map((c) => c[0] + c[1]).join('|');
    if (chipSig !== this._zChipSig) {
      this._zChipSig = chipSig;
      $id('status-chips').innerHTML = chips.map(([label, cls]) => `<span class="status-chip ${cls}">${label}</span>`).join('');
    }

    // Weapon panel repurposed as zombie class / ability panel
    const slotLabel = alive && z.isBoss ? 'BOSS CLASS' : 'ZOMBIE CLASS';
    if (slotLabel !== this._slotLabel) {
      this._slotLabel = slotLabel;
      $id('weapon-slot-label').textContent = slotLabel;
    }
    if (formName !== this._wName) {
      this._wName = formName;
      $id('weapon-name').textContent = formName;
    }
    const ammoBig = ab ? (game.abilityCd > 0.05 ? `${game.abilityCd.toFixed(1)}s` : 'READY') : '—';
    if (ammoBig !== this._ammoBig) {
      this._ammoBig = ammoBig;
      $id('ammo-big').textContent = ammoBig;
    }
    const ammoReserve = ab ? ab.name : 'No special ability';
    if (ammoReserve !== this._ammoReserve) {
      this._ammoReserve = ammoReserve;
      $id('ammo-reserve').textContent = ammoReserve;
    }
    $id('reload-track').classList.add('hidden');
    $id('reload-track').classList.remove('heat', 'overheat');
    const pts = game.points;
    if (pts !== this._pts) {
      this._pts = pts;
      $id('points-value').textContent = pts;
    }
    const chipL = ab ? `RMB / E · ${ab.name}` : 'No ability';
    const slotSig = chipL + '|' + (touch ? 't' : 'd');
    if (this._meleeChip !== slotSig) {
      this._meleeChip = slotSig;
      this.slotChips.melee.textContent = chipL;
      this.slotChips.melee.classList.remove('active');
      this.slotChips.gun.textContent = 'C · Classes';
      this.slotChips.gun.classList.remove('active');
      this.slotChips.gun.style.opacity = '1';
    }
    $id('shop-hint').classList.remove('hidden');
    $id('prompt').classList.add('hidden');
    this._promptText = null;
    this._promptSub = null;

    const pc = $id('progress-channel');
    if (game.progressUI) {
      pc.classList.remove('hidden');
      if (this._progLabel !== game.progressUI.label) {
        this._progLabel = game.progressUI.label;
        $id('progress-label').textContent = game.progressUI.label;
      }
      $id('progress-fill').style.width = `${clamp(game.progressUI.progress, 0, 1) * 100}%`;
    } else {
      pc.classList.add('hidden');
    }

    const spec = $id('spectate-note');
    if (!alive && !game.roundOver) {
      spec.classList.remove('hidden');
      const tag = spec.querySelector('.tag');
      if (tag) tag.textContent = 'DOWN';
      $id('spectate-text').textContent = `DESTROYED — re-forming as ${formName} in ${Math.max(0, game.respawnTimer).toFixed(1)}s`;
    } else {
      spec.classList.add('hidden');
    }

    if (touch) {
      const abBtn = $id('tbtn-ability');
      abBtn.classList.toggle('hidden', !ab);
      if (ab) {
        const small = abBtn.querySelector('small');
        const txt = game.abilityCd > 0.05 ? `${game.abilityCd.toFixed(1)}s` : 'READY';
        if (small.textContent !== txt) small.textContent = txt;
      }
    }

    this.app.renderer.drawMinimap($id('minimap'), game);
  }

  // ================= Banners, toasts =================
  showBanner(title, sub, tone) {
    const el = $id('banner');
    $id('banner-title').textContent = title;
    $id('banner-sub').textContent = sub || '';
    el.className = tone || '';
    el.classList.remove('hidden');
    // restart animation
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      el.classList.add('hidden');
      el.classList.remove('show');
    }, 2850);
  }

  notify(text, tone = 'gold') {
    const box = $id('toasts');
    if (!box) return;
    const div = document.createElement('div');
    div.className = `toast ${tone}`;
    div.textContent = text;
    box.appendChild(div);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => {
      div.classList.add('fade');
      setTimeout(() => div.remove(), 450);
    }, 3400);
  }

  toast(text, kind = '') {
    const shop = $id('shop-overlay');
    document.querySelectorAll('.shop-toast').forEach((n) => n.remove());
    const el = document.createElement('div');
    el.className = `shop-toast ${kind === 'bad' ? 'bad' : ''}`;
    el.textContent = text;
    (shop.classList.contains('hidden') ? document.body : shop).appendChild(el);
    setTimeout(() => el.remove(), 1800);
  }

  // ================= Endless perk drafting =================
  initPerkDraft() {
    $id('perk-draft-confirm').addEventListener('click', () => this.confirmPerkDraft());
    $id('perk-draft-cancel').addEventListener('click', () => this.cancelPerkDraft());
  }

  openPerkDraft(game) {
    if (!game || !game.endless || !game.perkDraft || game.roundOver) return;
    if (this.activeGame && this.activeGame !== game) return;
    if (this.perkDraftOpen || this.shopOpen || this.pauseOpen || this.classOpen || this.evolveOpen) return;
    this.perkDraftOpen = true;
    this.perkDraftFocus = 0;
    this.perkDraftOptions = [...game.perkDraft.options];
    game.setPaused(true);
    this.renderPerkDraft();
    $id('perk-overlay').classList.remove('hidden');
    this.startPerkDraftGamepad();
    this.app.audio.uiClick();
  }

  renderPerkDraft() {
    const game = this.activeGame;
    if (!game || !this.perkDraftOptions.length) return;
    if (this.perkDraftFocus < 0 || this.perkDraftFocus >= this.perkDraftOptions.length) this.perkDraftFocus = 0;
    $id('perk-draft-kicker').textContent = `ENDLESS HORDE · WAVE ${game.wave} CLEARED`;
    $id('perk-draft-sub').textContent = game.coop
      ? 'The squad earned a survivor perk. Either player can pick — it applies to everyone immediately.'
      : 'The squad earned a survivor perk. Pick one — it applies to everyone immediately.';
    const grid = $id('perk-draft-cards');
    grid.innerHTML = this.perkDraftOptions
      .map((id, idx) => {
        const def = ENDLESS_PERKS[id];
        if (!def) return '';
        const stacks = game.endlessPerks?.[id] || 0;
        const focused = idx === this.perkDraftFocus;
        return `<button class="perk-card ${focused ? 'focused' : ''}" data-perk="${esc(id)}" data-idx="${idx}" type="button" style="--perk-accent:${esc(def.color || '#f0b541')}" aria-pressed="${focused ? 'true' : 'false'}">
          <span class="perk-card-band"></span>
          <span class="perk-card-icon">${iconSvg(def.icon || 'trinket')}</span>
          <span class="perk-card-eyebrow">ENDLESS PERK</span>
          <span class="perk-card-name">${esc(def.name)}</span>
          <span class="perk-card-stacks">Current stacks ×${stacks}</span>
          <span class="perk-card-desc">${esc(def.desc)}</span>
          <span class="perk-card-hint">${focused ? 'CONFIRM PERK' : 'SELECT'}</span>
        </button>`;
      })
      .join('');
    grid.querySelectorAll('.perk-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        e.preventDefault();
        const idx = Number(card.dataset.idx);
        if (idx !== this.perkDraftFocus) {
          this.perkDraftFocus = idx;
          this.app.audio.uiClick();
          this.renderPerkDraft();
        } else {
          this.confirmPerkDraft();
        }
        card.blur && card.blur();
      });
    });
  }

  movePerkFocus(delta) {
    if (!this.perkDraftOpen) return;
    const n = this.perkDraftOptions.length;
    if (!n) return;
    this.perkDraftFocus = (this.perkDraftFocus + delta + n) % n;
    this.app.audio.uiClick();
    this.renderPerkDraft();
  }

  confirmPerkDraft() {
    if (!this.perkDraftOpen || !this.activeGame) return;
    const key = this.perkDraftOptions[this.perkDraftFocus];
    if (!key) return;
    this.activeGame.resolveEndlessPerkDraft(key);
    this.closePerkDraft();
  }

  cancelPerkDraft() {
    if (!this.perkDraftOpen || !this.activeGame) return;
    this.activeGame.resolveEndlessPerkDraft(null);
    this.closePerkDraft();
  }

  closePerkDraft() {
    if (!this.perkDraftOpen) return;
    this.perkDraftOpen = false;
    this.stopPerkDraftGamepad();
    $id('perk-overlay').classList.add('hidden');
    if (this.activeGame) {
      this.activeGame.setPaused(false);
      this.updateHud(this.activeGame);
    }
    this.app.audio.uiClick();
  }

  startPerkDraftGamepad() {
    this.stopPerkDraftGamepad();
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const loop = () => {
      if (!this.perkDraftOpen) {
        this._perkPadRaf = 0;
        return;
      }
      this._perkPadRaf = requestAnimationFrame(loop);
      let pads;
      try {
        pads = navigator.getGamepads() || [];
      } catch (err) {
        return;
      }
      for (const pad of pads) {
        if (!pad || pad.connected === false) continue;
        const idx = typeof pad.index === 'number' ? pad.index : 0;
        const press = (i) => {
          const b = pad.buttons && pad.buttons[i];
          return !!(b && (b.pressed || (b.value || 0) > 0.5));
        };
        const ax = pad.axes ? pad.axes[0] || 0 : 0;
        const ay = pad.axes ? pad.axes[1] || 0 : 0;
        const left = ax < -0.6 || press(14);
        const right = ax > 0.6 || press(15);
        const up = ay < -0.6;
        const down = ay > 0.6;
        const a = press(0);
        const b = press(1);
        const prev = this._perkPadPrev[idx];
        if (!prev) {
          this._perkPadPrev[idx] = { left, right, up, down, a, b };
          continue;
        }
        if ((left && !prev.left) || (up && !prev.up)) this.movePerkFocus(-1);
        else if ((right && !prev.right) || (down && !prev.down)) this.movePerkFocus(1);
        if (a && !prev.a) {
          this.confirmPerkDraft();
          return;
        }
        if (b && !prev.b) {
          this.cancelPerkDraft();
          return;
        }
        prev.left = left;
        prev.right = right;
        prev.up = up;
        prev.down = down;
        prev.a = a;
        prev.b = b;
      }
    };
    this._perkPadPrev = {};
    this._perkPadRaf = requestAnimationFrame(loop);
  }

  stopPerkDraftGamepad() {
    if (this._perkPadRaf) {
      cancelAnimationFrame(this._perkPadRaf);
      this._perkPadRaf = 0;
    }
    this._perkPadPrev = {};
  }

  // ================= Zombie overlays =================
  initZombieOverlays() {
    $id('class-close').addEventListener('click', () => this.closeClassPicker());
    $id('class-overlay').addEventListener('pointerdown', (e) => {
      if (e.target === $id('class-overlay')) this.closeClassPicker();
    });
    $id('evolve-close').addEventListener('click', () => this.closeEvolve());
    $id('evolve-overlay').addEventListener('pointerdown', (e) => {
      if (e.target === $id('evolve-overlay')) this.closeEvolve();
    });
  }

  openClassPicker(game) {
    if (!game || game.mode !== 'zombie' || game.roundOver) return;
    if (game.canPickZombieClass && !game.canPickZombieClass()) {
      this.toast('Daily condition: Classic only', 'bad');
      return;
    }
    if (this.classOpen || this.evolveOpen || this.shopOpen || this.pauseOpen || this.perkDraftOpen) return;
    this.classOpen = true;
    game.setPaused(true);
    this.renderClassPicker();
    $id('class-overlay').classList.remove('hidden');
    this.app.audio.uiClick();
  }

  closeClassPicker() {
    if (!this.classOpen) return;
    this.classOpen = false;
    $id('class-overlay').classList.add('hidden');
    if (this.activeGame) {
      this.activeGame.setPaused(false);
      this.updateHud(this.activeGame);
    }
    this.app.audio.uiClick();
  }

  renderClassPicker() {
    const game = this.activeGame;
    if (!game || game.mode !== 'zombie') return;
    const wave = game.getEffectiveWave();
    $id('class-wave-note').textContent = `Wave ${wave} unlocks`;
    const grid = $id('class-grid');
    grid.innerHTML = ZOMBIE_CLASS_ORDER.map((id) => {
      const pd = game.getPlayableDef(id);
      if (!pd) return '';
      const def = pd.def;
      const unlock = pd.unlockWave;
      const locked = unlock > wave;
      const selected = game.zombieClassId === id;
      const aliveNow = selected && game.zombiePlayer && !game.zombiePlayer.dead;
      const stats = game.getZombieStats(id);
      const ab = pd.ability;
      const role = pd.source === 'boss' ? 'Boss class' : 'Zombie class';
      const roleTxt = `${role}${locked ? ` · unlocks wave ${unlock}` : ''}`;
      let btnTxt;
      let disabled = false;
      if (locked) {
        btnTxt = `LOCKED · WAVE ${unlock}`;
        disabled = true;
      } else if (aliveNow) {
        btnTxt = 'ACTIVE';
        disabled = true;
      } else if (selected) {
        btnTxt = 'RESPAWN';
      } else {
        btnTxt = 'BECOME';
      }
      return `<div class="class-card ${selected ? 'selected' : ''} ${locked ? 'locked' : ''} ${pd.source === 'boss' ? 'boss-card' : ''}">
        <div class="cc-head">
          <div class="cc-swatch" style="background:${def.color};color:${def.color};"></div>
          <div>
            <div class="cc-name">${esc(def.name)}</div>
            <div class="cc-role ${pd.source === 'boss' ? 'boss-role' : ''}">${esc(roleTxt)}</div>
          </div>
        </div>
        <div class="cc-desc">${esc(pd.desc || def.desc || '')}</div>
        <div class="cc-stats"><span>HP ${stats.hp}</span><span>SPD ${Math.round(stats.speed)}</span><span>DMG ×${stats.dmgMul.toFixed(2)}</span></div>
        <div class="cc-ability ${ab ? '' : 'none'}">${ab ? `<b>${esc(ab.name)}</b> · ${esc(ab.desc)} (${stats.abilityCd.toFixed(1)}s cooldown)` : 'No active ability'}</div>
        <button class="class-pick ${aliveNow ? 'active-pick' : ''}" data-pick="${id}" type="button" ${disabled ? 'disabled' : ''}>${btnTxt}</button>
      </div>`;
    }).join('');
    grid.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pick;
        const ok = game.setZombieClass(id);
        if (ok) {
          this.closeClassPicker();
        } else {
          this.toast('Class is still locked', 'bad');
          this.renderClassPicker();
        }
      });
    });
  }

  openEvolve(game) {
    if (!game || game.mode !== 'zombie' || game.roundOver) return;
    if (this.classOpen || this.evolveOpen || this.shopOpen || this.pauseOpen || this.perkDraftOpen) return;
    this.evolveOpen = true;
    game.setPaused(true);
    this.renderEvolve();
    $id('evolve-overlay').classList.remove('hidden');
    this.app.audio.uiClick();
  }

  closeEvolve() {
    if (!this.evolveOpen) return;
    this.evolveOpen = false;
    $id('evolve-overlay').classList.add('hidden');
    if (this.activeGame) {
      this.activeGame.setPaused(false);
      this.updateHud(this.activeGame);
    }
    this.app.audio.uiClick();
  }

  renderEvolve() {
    const game = this.activeGame;
    if (!game || game.mode !== 'zombie') return;
    $id('evolve-points-value').textContent = game.points;
    const grid = $id('evolve-grid');
    grid.innerHTML = EVOLUTION_ORDER.map((id) => {
      const evo = EVOLUTIONS[id];
      if (!evo) return '';
      const lvl = game.zombieUpgrades[id] || 0;
      const maxed = lvl >= evo.maxLevel;
      const cost = maxed ? 0 : evo.costs[lvl];
      const lockedByDaily = game.dailyCondition === 'no_evolutions';
      const canBuy = !maxed && !lockedByDaily && game.points >= cost;
      const pips = Array.from({ length: evo.maxLevel }, (_, i) => `<span class="evo-pip ${i < lvl ? 'on' : ''}"></span>`).join('');
      return `<div class="shop-item ${maxed ? 'owned' : ''} ${canBuy ? '' : 'cant'}">
        <div class="si-head">
          <div class="si-icon">${iconSvg(evo.icon)}</div>
          <div class="si-title">
            <div class="si-name">${esc(evo.name)}</div>
            <div class="si-meta">Level ${lvl} / ${evo.maxLevel}</div>
          </div>
        </div>
        <div class="evo-pips">${pips}</div>
        <div class="si-desc">${esc(evo.desc)}</div>
        <button class="shop-buy ${maxed ? 'equipped' : ''}" data-evo="${id}" type="button" ${canBuy ? '' : 'disabled'}>${maxed ? 'MAXED' : lockedByDaily ? 'NO EVOLUTIONS' : `EVOLVE · ◆ ${cost}`}</button>
      </div>`;
    }).join('');
    grid.querySelectorAll('[data-evo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = game.buyEvolution(btn.dataset.evo);
        this.toast(res.msg, res.ok ? '' : 'bad');
        this.renderEvolve();
        this.updateHud(game);
      });
    });
    const pd = game.getPlayableDef(game.zombieClassId);
    const stats = game.getZombieStats(game.zombieClassId);
    const rows = [
      ['Current form', pd?.def?.name || 'Classic Zombie'],
      ['Health', stats?.hp ?? '—'],
      ['Move speed', Math.round(stats?.speed ?? 0)],
      ['Damage', `×${(stats?.dmgMul ?? 1).toFixed(2)}`],
      ['Ability cooldown', pd?.ability ? `${(stats?.abilityCd ?? 0).toFixed(1)}s` : 'None'],
      ['Points multiplier', `×${(stats?.pointsMul ?? 1).toFixed(2)}`],
      ['Points', game.points],
    ];
    $id('evolve-current').innerHTML = rows
      .map(([k, v]) => `<div class="shop-current-row"><span>${esc(k)}</span><span>${esc(String(v))}</span></div>`)
      .join('');
  }

  // ================= Results =================
  initResult() {
    $id('btn-result-retry').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.app.restartRun();
    });
    $id('btn-result-loadout').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.app.openDeployWith(this.app.lastRun || this.deploy);
    });
    $id('btn-result-records').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openRecords('result');
    });
    $id('btn-result-menu').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.app.quitToMenu();
    });
  }

  // ================= Pause =================
  initPause() {
    $id('btn-resume').addEventListener('click', () => this.closePause());
    $id('btn-pause-help').addEventListener('click', () => this.openModalHelp());
    $id('btn-pause-restart').addEventListener('click', () => {
      this.closePause(true);
      this.app.restartRun();
    });
    $id('btn-pause-quit').addEventListener('click', () => {
      this.closePause(true);
      this.app.quitToMenu();
    });
    $id('modal-help-close').addEventListener('click', () => this.closeModalHelp());
  }

  togglePause() {
    if (!this.activeGame || this.activeGame.roundOver || this.shopOpen || this.perkDraftOpen) return;
    if (this.pauseOpen) this.closePause();
    else this.openPause();
  }

  openPause() {
    if (!this.activeGame || this.shopOpen) return;
    this.pauseOpen = true;
    this.activeGame.setPaused(true);
    $id('pause-title').textContent = this.activeGame.phase === 'wave' ? `Wave ${this.activeGame.wave} — take a breath` : 'Take a breath';
    $id('pause-overlay').classList.remove('hidden');
    this.app.audio.uiClick();
  }

  closePause(silent = false) {
    if (!this.pauseOpen) return;
    this.pauseOpen = false;
    $id('pause-overlay').classList.add('hidden');
    if (this.activeGame && !this.modalHelpOpen) this.activeGame.setPaused(false);
    if (!silent) this.app.audio.uiClick();
  }

  openModalHelp() {
    this.modalHelpOpen = true;
    $id('modal-help').classList.remove('hidden');
  }

  closeModalHelp() {
    this.modalHelpOpen = false;
    $id('modal-help').classList.add('hidden');
    if (this.activeGame && this.pauseOpen) this.activeGame.setPaused(true);
  }

  // ================= Shop =================
  initShop() {
    $id('shop-close').addEventListener('click', () => this.closeShop());
    $id('shop-overlay').addEventListener('pointerdown', (e) => {
      if (e.target === $id('shop-overlay')) this.closeShop();
    });
    $id('shop-player-switch').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-shop-player]');
      if (!btn || btn.disabled || !this.activeGame) return;
      this.shopPlayerIndex = btn.dataset.shopPlayer === '1' ? 1 : 0;
      this.app.audio.uiClick();
      this.renderShop();
    });
  }

  shopActivePlayer() {
    const game = this.activeGame;
    if (!game) return null;
    if (this.shopPlayerIndex === 1 && game.players && game.players[1]) return game.players[1];
    return game.player || (game.players && game.players[0]) || null;
  }

  openShop(game, playerIndex = 0) {
    if (!game || game.roundOver || this.perkDraftOpen) return;
    let idx = playerIndex === 1 ? 1 : 0;
    if (!game.canOpenShopFor(idx)) {
      const other = idx === 0 ? 1 : 0;
      if (game.canOpenShopFor(other)) idx = other;
      else return;
    }
    this.shopPlayerIndex = idx;
    this.shopOpen = true;
    game.markServiceRoomUsed?.();
    game.setPaused(true);
    $id('shop-overlay').classList.remove('hidden');
    this.renderShop();
    this.app.audio.uiClick();
  }

  closeShop() {
    if (!this.shopOpen) return;
    this.shopOpen = false;
    $id('shop-overlay').classList.add('hidden');
    if (this.activeGame) {
      this.activeGame.setPaused(false);
      this.updateHud(this.activeGame);
    }
    this.app.audio.uiClick();
  }

  shopTabDefs() {
    const p = this.shopActivePlayer();
    return [
      ['guns', 'Firearms'],
      ['melee', 'Melee'],
      ['ammo', 'Ammo'],
      ['supplies', 'Supplies'],
      ['workbench', 'Workbench'],
      ['trinkets', `Trinkets ${p ? p.trinkets.length : 0}/${MAX_TRINKETS_IN_RUN}`],
    ];
  }

  describeVariantChanges(base, def) {
    const parts = [];
    const cmp = (label, key, digits) => {
      if (def[key] === undefined || base[key] === undefined || def[key] === base[key]) return;
      const fmt = (v) => (typeof v === 'number' ? (digits !== undefined ? Number(v.toFixed(digits)).toString() : String(v)) : String(v));
      parts.push(`${label} ${fmt(base[key])}→${fmt(def[key])}`);
    };
    cmp('DMG', 'dmg', 1);
    cmp('PELLETS', 'pellets');
    cmp('CLIP', 'clip');
    cmp('SPREAD', 'spread', 1);
    cmp('DELAY', 'delay', 2);
    cmp('RELOAD', 'reload', 2);
    cmp('RANGE', 'range');
    cmp('SPEED', 'speed');
    cmp('KNOCK', 'knock');
    cmp('CLEAVE', 'cleave');
    cmp('ARC', 'arc', 2);
    cmp('PIERCE', 'pierce');
    cmp('HEADCRAB x', 'headcrabMul', 1);
    if (def.ricochet && !base.ricochet) parts.push('RICOCHET ROUNDS');
    return parts.join(' · ') || 'Adjusted handling';
  }

  renderWorkbench(game) {
    const p = this.shopActivePlayer() || game.player;
    const playerIndex = this.shopPlayerIndex === 1 ? 1 : 0;
    const grid = $id('shop-grid');
    const compHtml = COMPONENT_ORDER.map((id) => {
      const c = COMPONENTS[id];
      const n = p.components?.[id] || 0;
      return `<div class="wb-comp ${n > 0 ? 'have' : ''}">
        <div class="wb-comp-icon">${iconSvg(c.icon)}</div>
        <div class="wb-comp-text"><b>${esc(c.name)} <em>×${n}</em></b><small>${esc(c.desc)}</small></div>
      </div>`;
    }).join('');
    const recipesHtml = WEAPON_VARIANT_ORDER.map((vid) => {
      const def = WEAPONS[vid];
      if (!def) return '';
      const base = WEAPONS[def.variantOf];
      const comp = COMPONENTS[def.component];
      const have = p.components?.[def.component] || 0;
      const equippedBase = def.class === 'gun' ? p.gun && p.gun.def.id === def.variantOf : p.weapons.melee === def.variantOf;
      const inProfile = !!this.profile.craftedVariants?.[vid];
      const changes = this.describeVariantChanges(base, def);
      let btnTxt;
      let disabled = false;
      if (have <= 0) {
        btnTxt = `NEED ${comp.name.toUpperCase()}`;
        disabled = true;
      } else if (!equippedBase) {
        btnTxt = `EQUIP ${base.name.toUpperCase()} FIRST`;
        disabled = true;
      } else {
        btnTxt = 'ASSEMBLE';
      }
      return `<div class="wb-recipe ${inProfile ? 'known' : ''} ${equippedBase && have > 0 ? 'ready' : ''}">
        <div class="wb-recipe-head">
          <div class="si-icon">${iconSvg(def.icon)}</div>
          <div class="si-title">
            <div class="si-name">${esc(def.name)}</div>
            <div class="si-meta">${esc(base.name)} + ${esc(comp.name)}${inProfile ? ' · In profile ✓' : ''}</div>
          </div>
        </div>
        <div class="si-desc">${esc(def.desc)}</div>
        <div class="wb-changes">${esc(changes)}</div>
        <div class="wb-have">${esc(comp.name)}: ${have} available</div>
        <button class="shop-buy" data-craft="${vid}" type="button" ${disabled ? 'disabled' : ''}>${esc(btnTxt)}</button>
      </div>`;
    }).join('');
    const dismantle = [];
    if (p.gun) dismantle.push({ slot: 'gun', def: p.gun.def });
    if (p.weapons.melee && p.weapons.melee !== 'fists') dismantle.push({ slot: 'melee', def: p.melee || WEAPONS[p.weapons.melee] });
    const dismantleHtml = dismantle.length
      ? dismantle
          .map(
            (d) =>
              `<div class="wb-dismantle-item"><div><b>${esc(d.def.name)}</b><small>${d.slot === 'gun' ? 'Equipped firearm' : 'Equipped melee'}</small></div><button class="shop-buy" data-scrap="${d.slot}" type="button">BREAK DOWN · +${game.getScrapValue(d.def, p)} SCRAP</button></div>`
          )
          .join('')
      : '<p class="muted tiny">No weapons equipped to dismantle.</p>';
    grid.innerHTML = `<div class="workbench-wrap">
      <div class="wb-section-title">Salvaged components</div>
      <div class="wb-components">${compHtml}</div>
      <div class="wb-section-title">Assembly recipes</div>
      <div class="wb-recipes">${recipesHtml}</div>
      <div class="wb-section-title">Dismantle for scrap</div>
      <div class="wb-dismantle">${dismantleHtml}</div>
      <div class="wb-note">Scrap automatically discounts Arsenal purchases by 1 point per scrap, up to half the item's cost. Crafted variants are saved to your profile and listed in the shop weapon tabs.</div>
    </div>`;
    grid.querySelectorAll('[data-craft]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = game.craftVariant(btn.dataset.craft, playerIndex);
        this.toast(res.msg, res.ok ? '' : 'bad');
        this.renderShop();
        this.updateHud(game);
      });
    });
    grid.querySelectorAll('[data-scrap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = game.scrapWeapon(btn.dataset.scrap, playerIndex);
        this.toast(res.msg, res.ok ? '' : 'bad');
        this.renderShop();
        this.updateHud(game);
      });
    });
  }

  renderShop() {
    const game = this.activeGame;
    if (!game) return;
    if (this.shopPlayerIndex === 1 && !(game.players && game.players[1])) this.shopPlayerIndex = 0;
    const p = this.shopActivePlayer() || game.player;
    const playerIndex = this.shopPlayerIndex === 1 ? 1 : 0;
    $id('shop-points-value').textContent = game.points;
    $id('shop-scrap-value').textContent = p.scrap || 0;
    // co-op player switcher
    const switcher = $id('shop-player-switch');
    if (game.coop && game.players && game.players.length > 1) {
      switcher.classList.remove('hidden');
      switcher.querySelectorAll('[data-shop-player]').forEach((btn) => {
        const idx = btn.dataset.shopPlayer === '1' ? 1 : 0;
        const pl = game.players[idx];
        btn.classList.toggle('active', idx === playerIndex);
        btn.disabled = !pl || !pl.alive;
        btn.textContent = idx === 0 ? 'P1' : 'P2';
        btn.title = pl ? (pl.alive ? pl.name : 'Turned') : '';
      });
    } else {
      switcher.classList.add('hidden');
    }
    // tabs
    $id('shop-tabs').innerHTML = this.shopTabDefs()
      .map(([id, label]) => `<button class="shop-tab ${this.currentTab === id ? 'active' : ''}" data-tab="${id}" type="button">${esc(label)}</button>`)
      .join('');
    $id('shop-tabs')
      .querySelectorAll('.shop-tab')
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          this.currentTab = btn.dataset.tab;
          this.app.audio.uiClick();
          this.renderShop();
        });
      });

    const grid = $id('shop-grid');
    if (this.currentTab === 'workbench') {
      this.renderWorkbench(game);
    } else {
      const items = [];
      const crafted = this.profile.craftedVariants || {};
      const mkCard = (opts) => {
        let canBuy;
        let btnLabel;
        if (opts.owned && !opts.refill) {
          canBuy = false;
          btnLabel = opts.ownedLabel || 'EQUIPPED';
        } else {
          const baseCost = opts.refill ? opts.refill : opts.cost || 0;
          const adjustedCost = game.getAdjustedItemCost(opts.id, baseCost, p);
          const disc = game.getScrapDiscount(adjustedCost, p);
          canBuy = opts.canBuy !== false && game.points >= disc.finalCost;
          if (opts.canBuy === false && opts.disabledLabel) {
            canBuy = false;
            btnLabel = opts.disabledLabel;
          } else {
            const discountBits = [];
            if (disc.voucherDiscount > 0) discountBits.push(`−${disc.voucherDiscount} voucher`);
            if (disc.discount > 0) discountBits.push(`−${disc.discount} scrap`);
            const priceTxt = `◆ ${disc.finalCost}${discountBits.length ? ` (${discountBits.join(', ')})` : ''}`;
            btnLabel = opts.owned ? `REFILL + AMMO · ${priceTxt}` : `BUY · ${priceTxt}`;
          }
        }
        return `<div class="shop-item ${opts.owned ? 'owned' : ''} ${canBuy ? '' : 'cant'}">
          <div class="si-head">
            <div class="si-icon">${iconSvg(opts.icon)}</div>
            <div class="si-title">
              <div class="si-name">${esc(opts.name)}</div>
              <div class="si-meta">${esc(opts.meta || '')}</div>
            </div>
          </div>
          <div class="si-desc">${esc(opts.desc || '')}</div>
          <button class="shop-buy ${opts.owned ? 'equipped' : ''}" data-buy="${opts.id}" type="button" ${canBuy ? '' : 'disabled'}>${esc(btnLabel)}</button>
        </div>`;
      };

      if (this.currentTab === 'guns') {
        const sorted = Object.values(WEAPONS)
          .filter((w) => w.class === 'gun' && (!w.isVariant || crafted[w.id]))
          .sort((a, b) => a.price - b.price);
        for (const w of sorted) {
          const owned = p.gun && p.gun.def.id === w.id;
          items.push(
            mkCard({
              id: w.id,
              icon: w.icon,
              name: w.name,
              meta: `${w.isVariant ? 'Crafted variant · ' : ''}${weaponStatsLine(w)} · ${AMMO[w.ammo].name}`,
              desc: w.desc,
              cost: w.price,
              canBuy: true,
              owned,
              refill: owned ? w.price : null,
              ownedLabel: 'EQUIPPED',
            })
          );
        }
      } else if (this.currentTab === 'melee') {
        const sorted = Object.values(WEAPONS)
          .filter((w) => w.class === 'melee' && w.price !== null && w.price !== undefined && w.price > 0 && (!w.isVariant || crafted[w.id]))
          .sort((a, b) => a.price - b.price);
        for (const w of sorted) {
          const owned = p.weapons.melee === w.id;
          items.push(
            mkCard({
              id: w.id,
              icon: w.icon,
              name: w.name,
              meta: `${w.isVariant ? 'Crafted variant · ' : ''}${weaponStatsLine(w)}`,
              desc: w.desc,
              cost: w.price,
              canBuy: true,
              owned,
            })
          );
        }
      } else if (this.currentTab === 'ammo') {
        for (const a of SHOP_AMMO) {
          const cur = p.ammoReserves[a.ammo] || 0;
          const max = game.maxReserve(a.ammo, p);
          const full = cur >= max;
          const owned = p.gun && p.gun.def.ammo === a.ammo;
          items.push(
            mkCard({
              id: a.id,
              icon: 'ammo',
              name: a.name,
              meta: `Your reserve: ${cur} / ${max}${owned ? ' · current weapon' : ''}`,
              desc: a.desc,
              cost: a.cost,
              canBuy: !full,
              owned: full,
              ownedLabel: 'FULL',
            })
          );
        }
      } else if (this.currentTab === 'supplies') {
        const counts = {
          supply_boards: `Boards: ${p.boards}`,
          supply_medkit: `Medical charges: ${p.medCharges}`,
          supply_rations: `Rations: ${p.rations}`,
          supply_grenade: `Grenades: ${p.grenades}`,
          supply_molotov: `Molotovs: ${p.molotovs || 0}`,
          supply_trap: `Bear traps: ${p.traps || 0}`,
          supply_turret: `Turret kits: ${p.turretKits}`,
        };
        for (const s of SHOP_SUPPLIES) {
          items.push(
            mkCard({
              id: s.id,
              icon: s.icon,
              name: s.name,
              meta: counts[s.id] || '',
              desc: s.desc,
              cost: s.cost,
              canBuy: true,
            })
          );
        }
      } else if (this.currentTab === 'trinkets') {
        for (const t of Object.values(TRINKETS)) {
          const owned = p.trinkets.includes(t.id);
          const full = p.trinkets.length >= MAX_TRINKETS_IN_RUN;
          items.push(
            mkCard({
              id: t.id,
              icon: t.icon,
              name: t.name,
              meta: owned ? 'Installed' : `Run upgrade · slots ${p.trinkets.length}/${MAX_TRINKETS_IN_RUN}`,
              desc: t.desc,
              cost: t.price,
              canBuy: !owned && !full,
              owned,
              ownedLabel: 'INSTALLED',
              disabledLabel: !owned && full ? 'SLOTS FULL' : undefined,
            })
          );
        }
      }
      grid.innerHTML = items.join('') || '<p class="muted">Nothing here.</p>';
      grid.querySelectorAll('[data-buy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.buy;
          const res = game.buyItem(id, playerIndex);
          this.toast(res.msg, res.ok ? '' : 'bad');
          this.renderShop();
          this.updateHud(game);
        });
      });
    }

    // current kit
    const compSummary = COMPONENT_ORDER.filter((id) => (p.components?.[id] || 0) > 0)
      .map((id) => `${COMPONENTS[id].name} ×${p.components[id]}`)
      .join(', ');
    const kitRows = [
      ['Melee', p.melee?.name || 'Bare Fists'],
      ['Firearm', p.gun ? `${p.gun.def.name} (${p.gun.clip}/${p.ammoReserves[p.gun.def.ammo] || 0})` : 'None'],
      ['Scrap', p.scrap || 0],
      ['Components', compSummary || 'None'],
      ['Boards', p.boards],
      ['Medical charges', p.medCharges],
      ['Rations', p.rations],
      ['Grenades', p.grenades],
      ['Molotovs', p.molotovs || 0],
      ['Bear traps', p.traps || 0],
      ['Turret kits', p.turretKits],
      ['Trinkets', p.trinkets.length ? p.trinkets.map((t) => TRINKETS[t]?.name || t).join(', ') : 'None'],
    ];
    if (p.shopVoucher) kitRows.splice(3, 0, ['Voucher', '25% off next purchase']);
    $id('shop-current').innerHTML = kitRows.map(([k, v]) => `<div class="shop-current-row"><span>${esc(k)}</span><span>${esc(String(v))}</span></div>`).join('');
  }

  // ================= Daily Challenge =================
  initDaily() {
    $id('btn-daily').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openDaily();
    });
    $id('daily-back').addEventListener('click', () => this.closeDaily());
    $id('daily-start').addEventListener('click', () => this.startDailyChallenge());
  }

  openDaily() {
    this.renderDaily();
    this.showScreen('daily');
    const el = $id('screen-daily');
    if (el) el.scrollTop = 0;
  }

  closeDaily() {
    this.app.audio.uiClick();
    this.showScreen('title');
  }

  markDailyAttempt(dateKey) {
    const daily = this.profile.daily || (this.profile.daily = { days: {}, streak: 0, bestStreak: 0 });
    daily.days = daily.days || {};
    if (daily.days[dateKey]?.attempted) return false;
    daily.days[dateKey] = { attempted: true, completed: false, startedAt: Date.now() };
    syncDailyStreak(this.profile, dateKey);
    saveProfile(this.profile);
    return true;
  }

  syncDailyStreakTrack(referenceKey) {
    const res = syncDailyRewardTrack(this.profile, referenceKey);
    let gainedXp = 0;
    if (res.newlyClaimed.length) {
      gainedXp = applyDailyStreakRewards(this.profile, res.newlyClaimed);
      if (gainedXp > 0) addXP(this.profile, gainedXp);
    }
    const weekly = syncDailyWeeklyCrates(this.profile, referenceKey);
    let weeklyXp = 0;
    if (weekly.newlyClaimed.length) {
      weeklyXp = applyDailyStreakRewards(this.profile, weekly.newlyClaimed);
      if (weeklyXp > 0) addXP(this.profile, weeklyXp);
    }
    const streakInfo = syncDailyStreak(this.profile, referenceKey);
    const dailyMedals = awardDailyMedals(this.profile, referenceKey);
    if (
      res.changed ||
      res.newlyClaimed.length ||
      res.tokensAwarded ||
      res.tokensSpent ||
      weekly.changed ||
      weekly.newlyClaimed.length ||
      dailyMedals.length
    ) {
      saveProfile(this.profile);
    }
    return { ...res, streak: streakInfo.streak, bestStreak: streakInfo.bestStreak, weekly, dailyMedals };
  }

  startDailyChallenge() {
    const dateKey = todayKey();
    if (this.profile.daily?.days?.[dateKey]?.attempted) {
      this.app.audio.deny?.();
      return;
    }
    this.app.audio.ensure();
    this.app.audio.uiClick();
    if (!this.markDailyAttempt(dateKey)) return;
    this.app.startRun({ dailyDate: dateKey });
  }

  dailyBonusRecordInfo(challenge, rec) {
    const def = challenge?.bonusObjective;
    if (!def) return null;
    if (rec?.bonusObjective && typeof rec.bonusObjective === 'object') {
      return { ...def, ...rec.bonusObjective, completed: !!rec.bonusObjective.completed };
    }
    if (rec?.result) {
      return evaluateDailyBonusObjective(def, rec.result, !!rec.completed) || { ...def, completed: false };
    }
    return null;
  }

  weatherBadgeHtml(weatherInfo, title, className) {
    const info = weatherInfo || { id: 'clear', name: 'Clear', effectDesc: '' };
    const id = WEATHERS[info.id] ? info.id : 'clear';
    const def = WEATHERS[id] || WEATHERS.clear;
    const tooltip = title || `Weather: ${def.name} — ${def.effectDesc}`;
    return `<span class="${esc(className)} weather-${esc(id)}" data-weather="${esc(id)}" data-marker="weather" title="${esc(tooltip)}">${iconSvg(WEATHER_ICON_NAMES[id] || 'weather-clear')}</span>`;
  }

  weatherFrontRows(fronts) {
    const entries = Array.isArray(fronts)
      ? fronts.filter((entry) => entry && WEATHERS[entry.id] && Math.floor(Number(entry.waves) || 0) > 0)
      : [];
    const totalWaves = entries.reduce((sum, entry) => sum + Math.max(0, Math.floor(Number(entry.waves) || 0)), 0);
    if (!entries.length || totalWaves <= 0) return { html: '', count: 0, totalWaves: 0 };
    const html = entries
      .map((entry) => {
        const id = WEATHERS[entry.id] ? entry.id : 'clear';
        const def = WEATHERS[id] || WEATHERS.clear;
        const waves = Math.max(0, Math.floor(Number(entry.waves) || 0));
        const rawShare = Number(entry.share);
        const share = Number.isFinite(rawShare) ? Math.max(0, Math.min(1, rawShare)) : waves / totalWaves;
        const pct = Math.round(share * 100);
        const waveLabel = `${waves} wave${waves === 1 ? '' : 's'}`;
        const shareLabel = `${pct}% of run`;
        return `<div class="weather-front-row" data-weather="${esc(id)}">
            <span class="weather-front-badge" data-weather="${esc(id)}" title="${esc(`Weather front: ${def.name} — ${def.effectDesc}`)}">${iconSvg(WEATHER_ICON_NAMES[id] || 'weather-clear')}</span>
            <div class="weather-front-main">
              <div class="weather-front-head">
                <b>${esc(def.name)}</b>
                <span class="weather-front-meta">${esc(waveLabel)} · ${esc(shareLabel)}</span>
              </div>
              <div class="weather-front-track" role="img" aria-label="${esc(`${def.name} front: ${waveLabel}, ${shareLabel}`)}"><div class="weather-front-fill" style="width:${Math.max(2, Math.min(100, pct))}%"></div></div>
            </div>
          </div>`;
      })
      .join('');
    return { html, count: entries.length, totalWaves };
  }

  renderDaily() {
    const today = todayKey();
    const challenge = getDailyChallenge(today);
    const track = this.syncDailyStreakTrack(today);
    const daily = this.profile.daily || { days: {}, streak: 0, bestStreak: 0 };
    const records = daily.days || {};
    const todayRec = records[today];
    const attempted = !!todayRec?.attempted;
    const completed = !!todayRec?.completed;
    const streak = computeDailyStreak(daily, today);
    const bestStreak = Math.max(daily.bestStreak || 0, streak);
    const trackProgress = Math.max(0, Math.min(DAILY_STREAK_TRACK_LENGTH, Number(track.progress) || 0));
    const nextReward = nextDailyStreakReward({ progress: trackProgress });
    const weeklyState = track.weekly || { weekStart: null, completed: 0, claimed: {} };
    const weeklyCompleted = Math.max(0, Math.min(7, Math.floor(Number(weeklyState.completed) || 0)));
    const weeklyClaimed = weeklyState.claimed && typeof weeklyState.claimed === 'object' ? weeklyState.claimed : {};
    const nextWeeklyCrate = nextDailyWeeklyCrate({ completed: weeklyCompleted });
    const todayBonus = this.dailyBonusRecordInfo(challenge, todayRec);

    $id('daily-date').textContent = formatDailyLongDate(today);
    $id('daily-streak').innerHTML = `Streak <b>${streak}</b> · Best <b>${bestStreak}</b>`;

    const keys = lastNDateKeys(today, 7);
    $id('daily-strip').innerHTML = keys
      .map((key) => {
        const p = dailyDateParts(key);
        const rec = records[key];
        const dayChallenge = getDailyChallenge(key);
        const dayWeather = dailyWeatherForChallenge(dayChallenge, rec || null);
        const done = !!rec?.completed;
        const failed = !done && !!rec?.attempted;
        const isToday = key === today;
        const isPast = key < today;
        const cls = [
          'daily-day',
          done ? 'done' : '',
          isToday ? 'today' : '',
          failed ? 'failed' : '',
          isPast && !done && !failed ? 'missed' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const title = done ? 'Completed' : failed ? 'Attempted' : isToday ? 'Today' : 'Missed';
        return `<div class="${cls}" data-date="${key}" data-weather="${esc(dayWeather.id)}" title="${esc(`${formatDailyShortDate(key)} — ${title} · Weather: ${dayWeather.name} — ${dayWeather.effectDesc}`)}">
          <span class="dd-week">${esc(p.weekdayShort)}</span>
          <span class="dd-num">${p.day}</span>
          <span class="dd-month">${esc(p.monthShort)}</span>
          ${this.weatherBadgeHtml(dayWeather, `Weather: ${dayWeather.name} — ${dayWeather.effectDesc}`, 'dd-weather')}
          <span class="dd-stamp">${done ? '✓' : failed ? '✕' : isToday ? 'TODAY' : ''}</span>
        </div>`;
      })
      .join('');

    const streakNodes = [];
    for (let day = 1; day <= DAILY_STREAK_TRACK_LENGTH; day++) {
      const reward = dailyStreakRewardForDay(day);
      const claimedNode = day <= trackProgress;
      const current = trackProgress < DAILY_STREAK_TRACK_LENGTH && day === trackProgress + 1;
      const state = claimedNode ? 'claimed' : current ? 'current' : 'locked';
      const rewardClaimed = !!reward && !!(track.claimed && track.claimed[String(day)]);
      const stateTag = claimedNode ? '✓ DONE' : current ? 'CURRENT' : this.lockSvg();
      const rewardTxt = reward ? dailyStreakRewardLabel(reward) : claimedNode ? 'Checked in' : current ? 'Complete today' : 'Locked';
      streakNodes.push(`<div class="streak-node ${state}${reward ? ' reward' : ''}" role="listitem" data-streak-day="${day}" data-state="${state}" title="${esc(`Day ${day} — ${state}`)}">
        <div class="sn-head"><span class="sn-day">DAY ${day}</span><span class="sn-state">${stateTag}</span></div>
        <div class="sn-reward">${esc(rewardTxt)}</div>
        ${reward ? `<div class="sn-claim ${rewardClaimed ? 'claimed' : ''}">${rewardClaimed ? 'Reward claimed' : state === 'locked' ? 'Reward locked' : 'Reward pending'}</div>` : ''}
      </div>`);
    }
    const trackPct = nextReward ? Math.round((trackProgress / nextReward.day) * 100) : 100;
    const bankedScrap = Math.max(0, Math.floor(Number(this.profile.scrap) || 0));
    const freezeTokens = Math.max(0, Math.floor(Number(track.freezeTokens ?? this.profile.daily?.freezeTokens) || 0));
    const weeklyNodes = DAILY_WEEKLY_CRATES.map((crate) => {
      const key = String(crate.threshold);
      const isClaimed = weeklyCompleted >= crate.threshold || !!weeklyClaimed[key];
      const isCurrent = !isClaimed && !!nextWeeklyCrate && crate.threshold === nextWeeklyCrate.threshold;
      const state = isClaimed ? 'claimed' : isCurrent ? 'current' : 'locked';
      const stateTag = isClaimed ? '✓ CLAIMED' : isCurrent ? 'CURRENT' : this.lockSvg();
      const remaining = Math.max(0, crate.threshold - weeklyCompleted);
      const claimTxt = isClaimed
        ? 'Crate claimed'
        : isCurrent
          ? `${remaining} more completion${remaining === 1 ? '' : 's'} to unlock`
          : 'Crate locked';
      return `<div class="weekly-crate-node ${state}" role="listitem" data-weekly-crate="${crate.threshold}" data-state="${state}">
        <div class="wcn-head">
          <span class="wcn-icon">${iconSvg('gift')}</span>
          <div class="wcn-title-wrap">
            <div class="wcn-name">${esc(crate.name)}</div>
            <div class="wcn-threshold">${crate.threshold} completions</div>
          </div>
          <span class="wcn-state">${stateTag}</span>
        </div>
        <div class="wcn-reward">${esc(dailyStreakRewardLabel(crate))}</div>
        <div class="wcn-claim">${esc(claimTxt)}</div>
      </div>`;
    }).join('');
    const weeklyPct = Math.min(100, Math.round((weeklyCompleted / 5) * 100));
    const weeklyNextTitle = nextWeeklyCrate
      ? `Next weekly crate: ${nextWeeklyCrate.threshold} completions · ${esc(nextWeeklyCrate.label)}`
      : 'All weekly crates claimed';
    const weeklyNextSub = nextWeeklyCrate
      ? `${nextWeeklyCrate.completionsRemaining} more completion${nextWeeklyCrate.completionsRemaining === 1 ? '' : 's'} this week · ${weeklyCompleted} completed`
      : `All rewards claimed · ${weeklyCompleted} completion${weeklyCompleted === 1 ? '' : 's'} this week`;
    $id('daily-track').innerHTML = `<div class="daily-track-head">
        <div>
          <div class="section-label">SEVEN-DAY STREAK REWARDS <span class="muted">— complete consecutive days to claim</span></div>
          <div class="daily-track-title">${nextReward ? `Next reward: Day ${nextReward.day} · ${esc(nextReward.label)}` : 'Seven-day cycle complete'}</div>
          <div class="daily-track-sub">${nextReward ? `${nextReward.daysRemaining} day${nextReward.daysRemaining === 1 ? '' : 's'} to go · ${trackProgress} of ${nextReward.day} days completed` : 'Your next daily completion starts a fresh cycle with day 1.'}</div>
        </div>
        <span class="daily-track-count">${trackProgress}<small> / ${DAILY_STREAK_TRACK_LENGTH}</small></span>
      </div>
      <div class="daily-track-bar"><div class="daily-track-fill" style="width:${trackPct}%"></div></div>
      <div class="daily-track-nodes" role="list" aria-label="Seven-day streak reward track">${streakNodes.join('')}</div>
      <div class="daily-weekly" data-week-start="${esc(weeklyState.weekStart || '')}" data-week-completed="${weeklyCompleted}">
        <div class="daily-weekly-head">
          <div>
            <div class="section-label">WEEKLY CRATES <span class="muted">— Monday to Sunday</span></div>
            <div class="daily-weekly-title">${weeklyNextTitle}</div>
            <div class="daily-weekly-sub">${weeklyNextSub}</div>
          </div>
          <span class="daily-weekly-count">${Math.min(weeklyCompleted, 5)}<small> / 5</small></span>
        </div>
        <div class="daily-weekly-bar"><div class="daily-weekly-fill" style="width:${weeklyPct}%"></div></div>
        <div class="daily-weekly-nodes" role="list" aria-label="Weekly daily challenge crates">${weeklyNodes}</div>
      </div>
      <div class="daily-track-freeze ${freezeTokens > 0 ? 'has-tokens' : ''}" data-freeze-tokens="${freezeTokens}">
        <span class="dtf-title">STREAK FREEZE TOKENS <b>${freezeTokens}</b></span>
        <span class="dtf-desc">${freezeTokens > 0 ? 'Spent automatically to bridge one missed or failed day, keeping your streak and reward track progress.' : 'Complete a seven-day streak cycle to earn a token that bridges a missed or failed day.'}</span>
      </div>
      ${bankedScrap > 0 ? `<div class="daily-track-bank">Banked scrap: <b>${bankedScrap}</b> — spend in Scrap Exchange or carry into your next Survivor run</div>` : ''}`;

    const condRows = [['Objective', challenge.objective]];
    const challengeWeather = dailyWeatherForChallenge(challenge);
    if (challenge.mode === 'zombie') {
      condRows.push(['Starting Condition', `${challenge.conditionLabel} — ${challenge.conditionDesc}`]);
    } else {
      condRows.push(['Active Mutator', `${challenge.mutatorName} — ${challenge.mutatorDesc}`]);
      condRows.push(['Role', `${challenge.roleName} — ${challenge.roleDesc}`]);
    }
    condRows.push(['Weather', `${challengeWeather.name} — ${challengeWeather.effectDesc}`]);
    condRows.push(['Run Rules', 'Standard survivor kit · solo · one attempt per day']);

    $id('daily-card').innerHTML = `<div class="daily-card-head">
        <div>
          <div class="kicker">TODAY'S SEED · ${esc(today)}</div>
          <div class="daily-card-title">${esc(challenge.mapName)}</div>
          <div class="daily-card-sub">${esc(challenge.mapSubtitle)} — ${esc(challenge.mapBlurb)}</div>
        </div>
        <span class="threat">${'☠'.repeat(challenge.mapThreat || 1)}</span>
      </div>
      <div class="daily-stat-grid">
        <div class="daily-stat"><small>Map</small><b>${esc(challenge.mapName)}</b></div>
        <div class="daily-stat"><small>Difficulty</small><b>${this.diffBadge(challenge.difficultyId)}</b><span>${esc(DIFFICULTIES[challenge.difficultyId]?.blurb || challenge.difficultyName)}</span></div>
        <div class="daily-stat"><small>Mode</small><b>${esc(challenge.modeName)}</b></div>
        <div class="daily-stat reward"><small>Reward</small><b>+${challenge.rewardXp} XP</b><span>on completion</span></div>
      </div>
      <div class="daily-next-reward ${nextReward ? '' : 'complete'}">
        <span class="section-label">NEXT STREAK REWARD</span>
        <b>${nextReward ? `Day ${nextReward.day} · ${esc(nextReward.label)}` : 'Seven-day cycle complete'}</b>
        <small>${nextReward ? `${nextReward.daysRemaining} day${nextReward.daysRemaining === 1 ? '' : 's'} to go · track ${trackProgress}/${DAILY_STREAK_TRACK_LENGTH}` : 'New cycle starts with your next daily completion.'}</small>
      </div>
      <div class="daily-next-reward daily-next-weekly ${nextWeeklyCrate ? '' : 'complete'}" data-weekly-completed="${weeklyCompleted}">
        <span class="section-label">NEXT WEEKLY CRATE</span>
        <b>${nextWeeklyCrate ? `${nextWeeklyCrate.threshold} completions · ${esc(nextWeeklyCrate.label)}` : 'All weekly crates claimed'}</b>
        <small>${nextWeeklyCrate ? `${nextWeeklyCrate.completionsRemaining} more completion${nextWeeklyCrate.completionsRemaining === 1 ? '' : 's'} this week · ${weeklyCompleted} completed` : 'Resets Monday for a fresh weekly set.'}</small>
      </div>
      <div class="daily-conditions">
        ${condRows.map(([label, val]) => `<div class="daily-cond-row"><span>${esc(label)}</span><b>${esc(val)}</b></div>`).join('')}
      </div>
      ${challenge.bonusObjective ? `<div class="daily-bonus-card ${todayBonus ? (todayBonus.completed ? 'done' : 'missed') : ''}" data-bonus-id="${esc(challenge.bonusObjective.id)}">
        <span class="section-label">OPTIONAL BONUS OBJECTIVE</span>
        <b>${esc(challenge.bonusObjective.name)}</b>
        <span class="daily-bonus-card-desc">${esc(challenge.bonusObjective.desc)}</span>
        <small>Bonus reward: +${challenge.bonusObjective.rewardXp ?? 100} XP · +${challenge.bonusObjective.rewardScrap ?? 5} scrap${todayBonus ? ` · ${todayBonus.completed ? '✓ Completed' : '✕ Missed'}` : ' · Optional'}</small>
      </div>` : ''}
      ${completed ? `<div class="daily-done-stamp"><span>✓ COMPLETED TODAY</span><small>Reward claimed: +${todayRec.rewardXp || challenge.rewardXp} XP</small></div>` : ''}`;

    const pbSummary = todayRec?.result || null;
    if (pbSummary) {
      $id('daily-pb').innerHTML = `<div class="daily-pb-head">
          <span class="section-label">PERSONAL BEST <span class="muted">— today's seed</span></span>
          <span class="daily-pb-status ${completed ? 'done' : 'failed'}">${completed ? 'COMPLETED' : 'NOT COMPLETED'}</span>
        </div>
        <div class="daily-pb-main">${esc(dailyResultLabel(challenge, todayRec))}</div>
        <div class="daily-pb-sub">${completed ? `Reward claimed: +${todayRec.rewardXp || challenge.rewardXp} XP` : `Reward missed: +${challenge.rewardXp} XP · one attempt per day`}</div>`;
    } else {
      $id('daily-pb').innerHTML = `<div class="daily-pb-head">
          <span class="section-label">PERSONAL BEST <span class="muted">— today's seed</span></span>
          <span class="daily-pb-status pending">${attempted ? 'IN PROGRESS' : 'NO ATTEMPT YET'}</span>
        </div>
        <div class="daily-pb-main muted">${attempted ? 'Attempt consumed — finish the run to record your best.' : 'Complete today\'s challenge to set your personal best.'}</div>`;
    }

    const historyKeys = [...keys].reverse();
    $id('daily-history-list').innerHTML = historyKeys
      .map((key) => {
        const ch = getDailyChallenge(key);
        const rec = records[key];
        const isToday = key === today;
        const done = !!rec?.completed;
        const tried = !!rec?.attempted;
        const failed = tried && !done;
        let status = 'available';
        let cls = 'pending';
        let stamp = '·';
        if (done) {
          status = 'completed';
          cls = 'done';
          stamp = '✓';
        } else if (failed) {
          status = 'attempted';
          cls = 'failed';
          stamp = '✕';
        } else if (!isToday) {
          status = 'missed';
          cls = 'missed';
          stamp = '—';
        }
        const detail = rec?.result ? dailyResultLabel(ch, rec) : `${ch.modeName} · ${ch.mapName} · ${ch.difficultyName}`;
        const historyWeather = dailyWeatherForChallenge(ch, rec || null);
        const dateLabel = isToday ? 'Today' : formatDailyShortDate(key);
        const bonusDef = ch.bonusObjective;
        const bonusRec = this.dailyBonusRecordInfo(ch, rec);
        const bonusDone = !!(bonusRec && bonusRec.completed);
        const bonusState = bonusRec ? (bonusDone ? 'done' : 'missed') : isToday ? 'pending' : 'missed';
        const bonusText = bonusRec ? (bonusDone ? '✓ Completed' : '✕ Missed') : isToday ? 'Pending' : '✕ Missed';
        return `<div class="daily-history-row ${cls}" data-date="${key}">
          <div class="dhr-date"><b>${esc(dateLabel)}</b><small>${esc(status)}</small></div>
          <div class="dhr-body">
            <div class="dhr-map">${esc(ch.mapName)} · ${esc(ch.modeName)}</div>
            <div class="dhr-meta">${esc(detail)}</div>
            <div class="dhr-meta dhr-weather" title="${esc(`${historyWeather.desc} ${historyWeather.effectDesc}`)}">Weather: ${esc(historyWeather.name)} — ${esc(historyWeather.effectDesc)}</div>
            ${bonusDef ? `<div class="dhr-bonus ${bonusState}" title="${esc(bonusDef.desc)}">Bonus: ${esc(bonusDef.name)} — ${esc(bonusText)}</div>` : ''}
          </div>
          <span class="dhr-stamp" aria-hidden="true">${stamp}</span>
        </div>`;
      })
      .join('');

    const startBtn = $id('daily-start');
    const note = $id('daily-start-note');
    startBtn.disabled = attempted;
    startBtn.classList.toggle('completed', completed);
    startBtn.classList.toggle('failed', attempted && !completed);
    if (attempted) {
      startBtn.innerHTML = completed ? 'COMPLETED TODAY' : 'ATTEMPTED TODAY';
      note.textContent = completed
        ? `Come back tomorrow for a new seed. Reward claimed: +${todayRec.rewardXp || challenge.rewardXp} XP.`
        : 'One attempt used today. Come back tomorrow for a new seed.';
    } else {
      startBtn.innerHTML = 'START CHALLENGE <span class="arrow">→</span>';
      note.textContent = "One attempt only · all modifiers and rewards are fixed for today's seed.";
    }
  }

  // ================= Daily Challenge Calendar =================
  initDailyCalendar() {
    $id('daily-calendar-btn').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openDailyCalendar();
    });
    $id('daily-calendar-back').addEventListener('click', () => this.closeDailyCalendar());
    $id('daily-calendar-prev').addEventListener('click', () => this.shiftDailyCalendarMonth(-1));
    $id('daily-calendar-next').addEventListener('click', () => this.shiftDailyCalendarMonth(1));
    $id('daily-calendar-today').addEventListener('click', () => this.goDailyCalendarToday());
    $id('daily-calendar-grid').addEventListener('click', (e) => {
      const cell = e.target.closest('[data-date]');
      if (!cell) return;
      this.selectDailyCalendarDay(cell.dataset.date);
    });
    $id('daily-calendar-detail').addEventListener('click', (e) => {
      if (e.target.closest('[data-calendar-close]')) this.closeDailyCalendarDetail();
    });
  }

  openDailyCalendar() {
    const parts = todayKey().split('-').map(Number);
    this.dailyCalendarYear = parts[0];
    this.dailyCalendarMonth = parts[1];
    this.dailyCalendarSelected = null;
    this.renderDailyCalendar();
    this.showScreen('daily-calendar');
    const el = $id('screen-daily-calendar');
    if (el) el.scrollTop = 0;
  }

  closeDailyCalendar() {
    this.app.audio.uiClick();
    this.renderDaily();
    this.showScreen('daily');
    const el = $id('screen-daily');
    if (el) el.scrollTop = 0;
  }

  shiftDailyCalendarMonth(delta) {
    if (!this.dailyCalendarYear || !this.dailyCalendarMonth) {
      const parts = todayKey().split('-').map(Number);
      this.dailyCalendarYear = parts[0];
      this.dailyCalendarMonth = parts[1];
    }
    const d = new Date(this.dailyCalendarYear, this.dailyCalendarMonth - 1 + delta, 1);
    this.dailyCalendarYear = d.getFullYear();
    this.dailyCalendarMonth = d.getMonth() + 1;
    this.dailyCalendarSelected = null;
    this.app.audio.uiClick();
    this.renderDailyCalendar();
    const el = $id('screen-daily-calendar');
    if (el) el.scrollTop = 0;
  }

  goDailyCalendarToday() {
    const parts = todayKey().split('-').map(Number);
    this.dailyCalendarYear = parts[0];
    this.dailyCalendarMonth = parts[1];
    this.dailyCalendarSelected = null;
    this.app.audio.uiClick();
    this.renderDailyCalendar();
    const el = $id('screen-daily-calendar');
    if (el) el.scrollTop = 0;
  }

  selectDailyCalendarDay(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
    this.dailyCalendarSelected = key;
    this.app.audio.uiClick();
    this.renderDailyCalendar();
  }

  closeDailyCalendarDetail() {
    this.dailyCalendarSelected = null;
    this.app.audio.uiClick();
    this.renderDailyCalendar();
  }

  dailyCalendarDayState(key, today, daily) {
    const days = daily?.days || {};
    const frozen = daily?.frozenDays || {};
    const rec = days[key] || null;
    const isFuture = key > today;
    const isToday = key === today;
    const isFrozen = !!frozen[key];
    let state = 'missed';
    if (isFuture) state = 'locked';
    else if (isToday) state = 'today';
    else if (rec?.completed) state = 'completed';
    else if (isFrozen) state = 'frozen';
    else if (rec?.attempted) state = 'attempted';
    return { key, rec, isFuture, isToday, isFrozen, state };
  }

  dailyCalendarStateLabel(state) {
    return (
      {
        completed: 'Completed',
        attempted: 'Attempted',
        missed: 'Missed',
        frozen: 'Frozen',
        today: 'Today',
        locked: 'Locked',
      }[state] || state
    );
  }

  buildDailyCalendarMarkers(daily) {
    const markers = {};
    const add = (key, marker) => {
      if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
      markers[key] = markers[key] || [];
      if (!markers[key].some((m) => m.type === marker.type && m.id === marker.id)) markers[key].push(marker);
    };
    const days = daily?.days && typeof daily.days === 'object' ? daily.days : {};
    const completedKeys = Object.keys(days)
      .filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key) && days[key]?.completed)
      .sort();
    const weeklyCounts = new Map();
    for (const key of completedKeys) {
      const weekStart = dailyWeekStartKey(key);
      const list = weeklyCounts.get(weekStart) || [];
      list.push(key);
      weeklyCounts.set(weekStart, list);
      if (list.length === 3) {
        const crate = DAILY_WEEKLY_CRATES.find((c) => c.threshold === 3);
        add(key, { type: 'crate', id: 'crate3', threshold: 3, name: crate?.name || 'Weekly Bonus Crate' });
      } else if (list.length === 5) {
        const crate = DAILY_WEEKLY_CRATES.find((c) => c.threshold === 5);
        add(key, { type: 'crate', id: 'crate5', threshold: 5, name: crate?.name || 'Grand Weekly Crate' });
      }
    }
    const weekly = daily?.weeklyCrates && typeof daily.weeklyCrates === 'object' ? daily.weeklyCrates : null;
    if (weekly?.claimed && typeof weekly.claimed === 'object') {
      for (const threshold of [3, 5]) {
        const key = weekly.claimed[String(threshold)];
        if (typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
          const crate = DAILY_WEEKLY_CRATES.find((c) => c.threshold === threshold);
          add(key, { type: 'crate', id: `crate${threshold}`, threshold, name: crate?.name || 'Weekly Crate' });
        }
      }
    }
    const dailyMedalSet = new Set(Array.isArray(DAILY_MEDAL_ORDER) ? DAILY_MEDAL_ORDER : []);
    for (const [key, rec] of Object.entries(days)) {
      if (!rec || !Array.isArray(rec.medals)) continue;
      for (const id of rec.medals) {
        if (typeof id === 'string' && dailyMedalSet.has(id) && MEDALS[id]) {
          add(key, { type: 'medal', id, name: MEDALS[id].name });
        }
      }
    }
    const ownedMedals = this.profile.medals && typeof this.profile.medals === 'object' ? this.profile.medals : {};
    if (completedKeys.length && (ownedMedals.first_seed || ownedMedals.three_day_run || ownedMedals.full_cycle || ownedMedals.streak_keeper)) {
      const frozen = daily?.frozenDays && typeof daily.frozenDays === 'object' ? daily.frozenDays : {};
      const endKey = completedKeys[completedKeys.length - 1];
      let cursor = completedKeys[0];
      let chain = 0;
      for (let i = 0; i < 3700 && cursor <= endKey; i++) {
        if (days[cursor]?.completed) {
          chain++;
          if (chain === 1 && ownedMedals.first_seed) add(cursor, { type: 'medal', id: 'first_seed', name: MEDALS.first_seed?.name || 'First Seed' });
          if (chain === 3 && ownedMedals.three_day_run) add(cursor, { type: 'medal', id: 'three_day_run', name: MEDALS.three_day_run?.name || 'Three-Day Run' });
          if (chain === 7 && ownedMedals.full_cycle) add(cursor, { type: 'medal', id: 'full_cycle', name: MEDALS.full_cycle?.name || 'Full Cycle' });
          if (chain === 14 && ownedMedals.streak_keeper) add(cursor, { type: 'medal', id: 'streak_keeper', name: MEDALS.streak_keeper?.name || 'Streak Keeper' });
        } else if (!frozen[cursor]) {
          chain = 0;
        }
        cursor = shiftDateKey(cursor, 1);
      }
    }
    return markers;
  }

  dailyCalendarMonthSummary(year, month, today, daily, markers) {
    const pad = (n) => String(n).padStart(2, '0');
    const monthId = `${year}-${pad(month)}`;
    const daysInMonth = new Date(year, month, 0).getDate();
    const days = daily?.days && typeof daily.days === 'object' ? daily.days : {};
    const frozenDays = daily?.frozenDays && typeof daily.frozenDays === 'object' ? daily.frozenDays : {};
    const summary = { completed: 0, attempted: 0, missed: 0, frozen: 0, crates: 0, medals: 0 };
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${monthId}-${pad(day)}`;
      if (key > today) continue;
      const rec = days[key] || null;
      if (rec?.completed) summary.completed += 1;
      else if (frozenDays[key]) summary.frozen += 1;
      else if (rec?.attempted) summary.attempted += 1;
      else if (key < today) summary.missed += 1;
    }
    for (const [key, list] of Object.entries(markers || {})) {
      if (!key.startsWith(`${monthId}-`) || key > today || !Array.isArray(list)) continue;
      for (const marker of list) {
        if (marker?.type === 'crate') summary.crates += 1;
        else if (marker?.type === 'medal') summary.medals += 1;
      }
    }
    return summary;
  }

  renderDailyCalendar() {
    const today = todayKey();
    this.syncDailyStreakTrack(today);
    const daily = this.profile.daily || { days: {}, frozenDays: {} };
    const todayParts = today.split('-').map(Number);
    if (!Number.isFinite(this.dailyCalendarYear)) this.dailyCalendarYear = todayParts[0];
    if (!Number.isFinite(this.dailyCalendarMonth) || this.dailyCalendarMonth < 1 || this.dailyCalendarMonth > 12) {
      this.dailyCalendarMonth = todayParts[1];
    }
    const year = this.dailyCalendarYear;
    const month = this.dailyCalendarMonth;
    const pad = (n) => String(n).padStart(2, '0');
    const monthKey = `${year}-${pad(month)}-01`;
    $id('daily-calendar-month').textContent = `${dailyDateParts(monthKey).monthLong} ${year}`;
    const isCurrentMonth = year === todayParts[0] && month === todayParts[1];
    const todayBtn = $id('daily-calendar-today');
    if (todayBtn) todayBtn.classList.toggle('is-current', isCurrentMonth);
    const markers = this.buildDailyCalendarMarkers(daily);
    const summary = this.dailyCalendarMonthSummary(year, month, today, daily, markers);
    const summaryEl = $id('daily-calendar-summary');
    if (summaryEl) {
      const cards = [
        ['completed', 'Completed', 'Completed days this month', summary.completed],
        ['attempted', 'Attempted', 'Attempted days this month', summary.attempted],
        ['missed', 'Missed', 'Missed days this month', summary.missed],
        ['frozen', 'Frozen', 'Frozen days this month', summary.frozen],
        ['crates', '<span class="cal-label-full">Weekly crates</span><span class="cal-label-short">Crates</span>', 'Weekly crates earned this month', summary.crates],
        ['medals', '<span class="cal-label-full">Daily medals</span><span class="cal-label-short">Medals</span>', 'Daily medals earned this month', summary.medals],
      ];
      const summaryHtml = cards
        .map(
          ([key, label, title, value]) =>
            `<div class="cal-summary-item" data-summary="${key}" title="${esc(title)}" aria-label="${esc(`${title}: ${value}`)}"><span class="cal-summary-label">${label}</span><b class="cal-summary-value" data-summary-value="${key}">${value}</b></div>`
        )
        .join('');
      if (summaryEl.innerHTML !== summaryHtml) summaryEl.innerHTML = summaryHtml;
    }
    const firstWeekday = (new Date(year, month - 1, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstWeekday; i++) cells.push('<div class="cal-cell blank" aria-hidden="true"></div>');
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${year}-${pad(month)}-${pad(day)}`;
      const info = this.dailyCalendarDayState(key, today, daily);
      const { rec, isFuture, isToday, isFrozen, state } = info;
      const stateLabel = this.dailyCalendarStateLabel(state);
      let stamp = '—';
      let stampLabel = stateLabel;
      if (isFuture) {
        stamp = this.lockSvg();
      } else if (state === 'completed') {
        stamp = '✓';
      } else if (state === 'attempted') {
        stamp = '✕';
      } else if (state === 'frozen') {
        stamp = '❄';
      } else if (state === 'today') {
        stamp = rec?.completed ? '✓' : rec?.attempted ? '✕' : 'TODAY';
        stampLabel = rec?.completed ? 'Today — Completed' : rec?.attempted ? 'Today — Attempted' : 'Today';
      }
      const cellWeatherChallenge = getDailyChallenge(key);
      const cellWeather = dailyWeatherForChallenge(cellWeatherChallenge, rec || null);
      const cellMarkerList = isFuture ? [] : markers[key] || [];
      const markersHtml = cellMarkerList
        .map((m) =>
          m.type === 'crate'
            ? `<span class="cal-marker crate" data-marker="crate" data-crate-threshold="${m.threshold}" title="${esc(`${m.name} — ${m.threshold} completions`)}">${iconSvg('gift')}</span>`
            : `<span class="cal-marker medal" data-marker="medal" data-medal-id="${esc(m.id)}" title="${esc(m.name)}">${this.medalRibbonSvg()}</span>`
        )
        .join('');
      const cls = [
        'cal-day',
        'cal-cell',
        `state-${state}`,
        isToday ? 'today' : '',
        isFuture ? 'locked' : '',
        isFrozen ? 'frozen' : '',
        key === this.dailyCalendarSelected ? 'selected' : '',
        rec?.completed ? 'result-completed' : rec?.attempted ? 'result-attempted' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const title = `${formatDailyShortDate(key)} — ${stampLabel} · Weather: ${cellWeather.name} — ${cellWeather.effectDesc}${cellMarkerList.length ? ` · ${cellMarkerList.map((m) => m.name).join(', ')}` : ''}`;
      cells.push(`<button type="button" class="${cls}" data-date="${key}" data-state="${state}" data-weather="${esc(cellWeather.id)}" data-locked="${isFuture ? 'true' : 'false'}" ${key === this.dailyCalendarSelected ? 'aria-selected="true"' : ''} aria-label="${esc(title)}" title="${esc(title)}">
        <span class="cal-day-num">${day}</span>
        <span class="cal-day-stamp" aria-hidden="true">${stamp}</span>
        ${this.weatherBadgeHtml(cellWeather, `Weather: ${cellWeather.name} — ${cellWeather.effectDesc}`, 'cal-weather')}
        <span class="cal-day-markers">${markersHtml}</span>
      </button>`);
    }
    const trailing = (7 - ((firstWeekday + daysInMonth) % 7)) % 7;
    for (let i = 0; i < trailing; i++) cells.push('<div class="cal-cell blank" aria-hidden="true"></div>');
    $id('daily-calendar-grid').innerHTML = cells.join('');
    const detail = $id('daily-calendar-detail');
    if (!detail) return;
    const selectedKey = this.dailyCalendarSelected;
    if (!selectedKey || !/^\d{4}-\d{2}-\d{2}$/.test(selectedKey) || selectedKey.slice(0, 7) !== `${year}-${pad(month)}`) {
      detail.classList.remove('open');
      detail.innerHTML = `<div class="section-label">DAY DETAILS</div><p class="cal-detail-empty">Select a day to view its seeded challenge and recorded result.</p>`;
      return;
    }
    detail.classList.add('open');
    const info = this.dailyCalendarDayState(selectedKey, today, daily);
    const stateLabel = this.dailyCalendarStateLabel(info.state);
    const head = `<div class="cal-detail-head">
        <div class="cal-detail-title-wrap">
          <div class="section-label">SELECTED DAY</div>
          <div class="cal-detail-title">${esc(formatDailyLongDate(selectedKey))}</div>
          <span class="cal-detail-badge state-${info.state}">${esc(stateLabel)}</span>
        </div>
        <button class="cal-detail-close" data-calendar-close type="button" aria-label="Close day details">✕</button>
      </div>`;
    if (info.isFuture) {
      detail.innerHTML = `${head}
        <p class="cal-detail-locked">Locked — this daily challenge unlocks on ${esc(formatDailyLongDate(selectedKey))}.</p>`;
      return;
    }
    const challenge = getDailyChallenge(selectedKey);
    const selectedWeather = dailyWeatherForChallenge(challenge, info.rec || null);
    const bonusDef = challenge.bonusObjective || null;
    const bonusRec = this.dailyBonusRecordInfo(challenge, info.rec);
    let resultHtml;
    if (info.state === 'frozen' && !info.rec) {
      resultHtml = `<div class="cal-detail-result frozen">
          <div class="section-label">RECORDED RESULT</div>
          <div class="cal-detail-result-main">Frozen day — bridged by a streak freeze token.</div>
        </div>`;
    } else if (info.rec) {
      const rec = info.rec;
      const resultLabel = rec.result ? dailyResultLabel(challenge, rec) : 'Attempt recorded';
      const outcome = rec.completed ? 'Completed' : 'Attempted — not completed';
      const rewardText = rec.completed ? `Daily reward: +${rec.rewardXp || challenge.rewardXp} XP` : 'Daily reward: missed';
      resultHtml = `<div class="cal-detail-result ${rec.completed ? 'done' : 'failed'}">
          <div class="section-label">RECORDED RESULT</div>
          <div class="cal-detail-result-main">${esc(resultLabel)}</div>
          <div class="cal-detail-result-sub">${esc(outcome)} · ${esc(rewardText)}</div>
          ${bonusDef && bonusRec ? `<div class="cal-detail-result-sub">Bonus objective: ${esc(bonusDef.name)} — ${bonusRec.completed ? '✓ Completed' : '✕ Missed'}</div>` : ''}
        </div>`;
    } else {
      resultHtml = `<div class="cal-detail-result none">
          <div class="section-label">RECORDED RESULT</div>
          <div class="cal-detail-result-main">${info.isToday ? "No attempt yet — today's challenge is still available." : 'No attempt recorded — missed day.'}</div>
        </div>`;
    }
    detail.innerHTML = `${head}
      <div class="cal-detail-map">${esc(challenge.mapName)}</div>
      <div class="cal-detail-map-sub">${esc(challenge.mapSubtitle)} — ${esc(challenge.mapBlurb)}</div>
      <div class="cal-detail-grid">
        <div><small>Difficulty</small><b>${esc(challenge.difficultyName)}</b></div>
        <div><small>Mode</small><b>${esc(challenge.modeName)}</b></div>
        <div><small>Reward</small><b>+${challenge.rewardXp} XP</b></div>
        <div><small>Condition</small><b>${esc(challenge.conditionLabel)}</b></div>
      </div>
      <div class="cal-detail-line"><span>Objective</span><b>${esc(challenge.objective)}</b></div>
      <div class="cal-detail-line"><span>Weather</span><b>${esc(`${selectedWeather.name} — ${selectedWeather.desc} ${selectedWeather.effectDesc}`)}</b></div>
      <div class="cal-detail-line"><span>${challenge.mode === 'zombie' ? 'Starting condition' : 'Run condition'}</span><b>${esc(challenge.conditionDesc)}</b></div>
      ${bonusDef ? `<div class="cal-detail-line"><span>Bonus objective</span><b>${esc(bonusDef.name)} — ${esc(bonusDef.desc)}${bonusRec ? ` · ${bonusRec.completed ? '✓ Completed' : '✕ Missed'}` : ''}</b></div>` : ''}
      ${resultHtml}`;
  }

  // ================= Scrap Exchange =================
  initScrapExchange() {
    $id('btn-scrap-exchange').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openScrapExchange('title');
    });
    $id('daily-scrap-exchange').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openScrapExchange('daily');
    });
    $id('scrap-exchange-back').addEventListener('click', () => this.closeScrapExchange());
    $id('scrap-exchange-grid').addEventListener('click', (e) => {
      const buy = e.target.closest('[data-buy-scrap]');
      if (buy) {
        this.buyScrapExchangeUpgrade(buy.dataset.buyScrap);
        return;
      }
      const card = e.target.closest('[data-scrap-upgrade]');
      if (!card) return;
      this.selectScrapExchangeUpgrade(card.dataset.scrapUpgrade);
    });
    $id('scrap-exchange-detail').addEventListener('click', (e) => {
      const buy = e.target.closest('[data-buy-scrap]');
      if (buy) this.buyScrapExchangeUpgrade(buy.dataset.buyScrap);
    });
    $id('scrap-exchange-packs').addEventListener('click', (e) => {
      const buy = e.target.closest('[data-buy-scrap-pack]');
      if (buy) this.buyScrapExchangePack(buy.dataset.buyScrapPack);
    });
    $id('scrap-token-offer')?.addEventListener('click', (e) => {
      const buy = e.target.closest('[data-buy-scrap-token]');
      if (buy) this.buyScrapExchangeToken();
    });
  }

  openScrapExchange(from = 'title') {
    this.scrapExchangeReturn = from === 'daily' ? 'daily' : 'title';
    if (!SCRAP_EXCHANGE_BY_ID[this.scrapExchangeSelected]) this.scrapExchangeSelected = SCRAP_EXCHANGE_ORDER[0];
    this.scrapExchangeFeedback = null;
    this.scrapPackFeedback = null;
    this.scrapTokenFeedback = null;
    this.renderScrapExchange();
    this.showScreen('scrap-exchange');
    const el = $id('screen-scrap-exchange');
    if (el) el.scrollTop = 0;
  }

  closeScrapExchange() {
    this.app.audio.uiClick();
    if (this.scrapExchangeReturn === 'daily') {
      this.renderDaily();
      this.showScreen('daily');
      const el = $id('screen-daily');
      if (el) el.scrollTop = 0;
    } else {
      this.showScreen('title');
    }
  }

  selectScrapExchangeUpgrade(id) {
    if (!SCRAP_EXCHANGE_BY_ID[id] || this.scrapExchangeSelected === id) return;
    this.scrapExchangeSelected = id;
    this.scrapExchangeFeedback = null;
    this.app.audio.uiClick();
    this.renderScrapExchange();
  }

  buyScrapExchangeUpgrade(id) {
    const res = buyScrapUpgrade(this.profile, id);
    if (res.ok) {
      this.scrapExchangeSelected = id;
      this.scrapExchangeFeedback = {
        tone: 'success',
        text: `Purchased ${res.upgrade.name} for ${res.upgrade.price} scrap. Banked scrap: ${res.balance}.`,
      };
      saveProfile(this.profile);
      this.app.audio.buy?.();
      this.renderScrapExchange();
      return true;
    }
    if (res.reason === 'owned') {
      this.scrapExchangeSelected = id;
      this.scrapExchangeFeedback = {
        tone: 'owned',
        text: `${res.upgrade.name} is already owned and applies automatically at run start.`,
      };
      this.app.audio.deny?.();
      this.renderScrapExchange();
      return false;
    }
    if (res.reason === 'scrap') {
      this.scrapExchangeSelected = id;
      this.scrapExchangeFeedback = {
        tone: 'error',
        text: `Not enough scrap — need ${res.shortfall} more for ${res.upgrade.name} (price ${res.upgrade.price}, banked ${res.balance}).`,
      };
      this.app.audio.deny?.();
      this.renderScrapExchange();
      return false;
    }
    return false;
  }

  buyScrapExchangePack(id) {
    const res = buyScrapPack(this.profile, id);
    if (res.ok) {
      this.scrapPackFeedback = {
        tone: 'success',
        text: `Added ${res.pack.name} to stock (${res.stock} / ${res.cap}). Banked scrap: ${res.balance}.`,
      };
      saveProfile(this.profile);
      this.app.audio.buy?.();
      this.renderScrapExchange();
      return true;
    }
    if (res.reason === 'cap') {
      this.scrapPackFeedback = {
        tone: 'owned',
        text: `${res.pack.name} stock is full (${res.cap} / ${res.cap}) — spend packs in your next run first.`,
      };
      this.app.audio.deny?.();
      this.renderScrapExchange();
      return false;
    }
    if (res.reason === 'scrap') {
      this.scrapPackFeedback = {
        tone: 'error',
        text: `Not enough scrap — need ${res.shortfall} more for ${res.pack.name} (price ${res.pack.price}, banked ${res.balance}).`,
      };
      this.app.audio.deny?.();
      this.renderScrapExchange();
      return false;
    }
    return false;
  }

  buyScrapExchangeToken() {
    const weekStart = dailyWeekStartKey(todayKey());
    const res = buyScrapFreezeToken(this.profile, weekStart);
    if (res.ok) {
      saveProfile(this.profile);
      this.app.audio.buy?.();
      this.renderDaily();
      this.renderRecords();
      const tokens = getFreezeTokenOfferState(this.profile, weekStart).tokens;
      const balance = Math.max(0, Math.floor(Number(this.profile.scrap) || 0));
      this.scrapTokenFeedback = {
        tone: 'success',
        text: `Purchased ${res.offer.name} for ${res.offer.price} scrap. Freeze tokens: ${tokens}. Banked scrap: ${balance}.`,
      };
      this.renderScrapExchange();
      return true;
    }
    if (res.reason === 'weekly') {
      this.scrapTokenFeedback = {
        tone: 'owned',
        text: `Already purchased this week — only one ${res.offer.name} per calendar week. Freeze tokens: ${res.tokens}.`,
      };
      this.app.audio.deny?.();
      this.renderScrapExchange();
      return false;
    }
    if (res.reason === 'scrap') {
      this.scrapTokenFeedback = {
        tone: 'error',
        text: `Not enough scrap — need ${res.shortfall} more for ${res.offer.name} (price ${res.offer.price}, banked ${res.balance}).`,
      };
      this.app.audio.deny?.();
      this.renderScrapExchange();
      return false;
    }
    return false;
  }

  renderScrapExchange() {
    const p = this.profile;
    const balance = Math.max(0, Math.floor(Number(p.scrap) || 0));
    const owned = getOwnedScrapUpgrades(p);
    if (!SCRAP_EXCHANGE_BY_ID[this.scrapExchangeSelected]) this.scrapExchangeSelected = SCRAP_EXCHANGE_ORDER[0];
    const selected = SCRAP_EXCHANGE_BY_ID[this.scrapExchangeSelected];
    const balanceEl = $id('scrap-exchange-balance');
    if (balanceEl) balanceEl.textContent = fmtNum(balance);
    const grid = $id('scrap-exchange-grid');
    if (grid) {
      grid.innerHTML = SCRAP_EXCHANGE_UPGRADES.map((u) => {
        const isOwned = !!owned[u.id];
        const canAfford = balance >= u.price;
        const isSelected = this.scrapExchangeSelected === u.id;
        const state = isOwned ? 'owned' : canAfford ? 'available' : 'short';
        return `<article class="scrap-card hud-card ${isSelected ? 'selected' : ''} ${isOwned ? 'owned' : ''} ${canAfford ? '' : 'cant'}" data-scrap-upgrade="${esc(u.id)}" data-owned="${isOwned ? 'true' : 'false'}" data-state="${state}" role="listitem" tabindex="0">
          <div class="scrap-card-head">
            <span class="scrap-card-icon">${iconSvg(u.icon)}</span>
            <div class="scrap-card-title-wrap">
              <h3 class="scrap-card-name">${esc(u.name)}</h3>
              <div class="scrap-card-effect">${esc(u.short)}</div>
            </div>
          </div>
          <div class="scrap-card-foot">
            <span class="scrap-price"><span aria-hidden="true">⚙</span> <b>${u.price}</b><small>scrap</small></span>
            ${isOwned ? '<span class="scrap-owned-tag">✓ OWNED</span>' : `<button class="btn primary scrap-card-buy" data-buy-scrap="${esc(u.id)}" type="button">BUY</button>`}
          </div>
        </article>`;
      }).join('');
    }
    const detail = $id('scrap-exchange-detail');
    if (detail) {
      const isOwned = !!owned[selected.id];
      const shortfall = Math.max(0, selected.price - balance);
      const fb = this.scrapExchangeFeedback;
      let statusCls = 'available';
      let statusTxt = 'Ready to purchase';
      if (isOwned) {
        statusCls = 'owned';
        statusTxt = '✓ OWNED — applies automatically at run start';
      } else if (shortfall > 0) {
        statusCls = 'short';
        statusTxt = `Need ${shortfall} more scrap`;
      }
      detail.innerHTML = `<div class="scrap-detail-head">
          <span class="scrap-detail-icon">${iconSvg(selected.icon)}</span>
          <div>
            <div class="section-label">SELECTED UPGRADE</div>
            <h3 class="scrap-detail-title">${esc(selected.name)}</h3>
            <div class="scrap-detail-effect">${esc(selected.short)}</div>
          </div>
        </div>
        <p class="scrap-detail-desc">${esc(selected.desc)}</p>
        <div class="scrap-detail-stats">
          <div><small>Price</small><b><span aria-hidden="true">⚙</span> ${selected.price} scrap</b></div>
          <div><small>Banked scrap</small><b><span aria-hidden="true">⚙</span> ${fmtNum(balance)}</b></div>
        </div>
        <div class="scrap-detail-status ${statusCls}">${esc(statusTxt)}</div>
        ${fb ? `<div class="scrap-feedback ${esc(fb.tone)}">${esc(fb.text)}</div>` : ''}
        <button class="btn primary scrap-confirm" data-buy-scrap="${esc(selected.id)}" type="button" ${isOwned ? 'disabled' : ''}>${isOwned ? 'OWNED' : `BUY · ⚙ ${selected.price} SCRAP`}</button>
        <p class="scrap-detail-hint">Owned upgrades apply automatically at the start of Survivor, Endless and Daily runs.</p>`;
    }
    const packStock = getScrapPackStock(p);
    const packsGrid = $id('scrap-exchange-packs');
    if (packsGrid) {
      packsGrid.innerHTML = SCRAP_EXCHANGE_PACKS.map((pack) => {
        const stock = packStock[pack.id] || 0;
        const isFull = stock >= SCRAP_PACK_STOCK_CAP;
        const canAfford = balance >= pack.price;
        const state = isFull ? 'full' : stock > 0 ? 'stocked' : 'empty';
        const pips = Array.from({ length: SCRAP_PACK_STOCK_CAP }, (_, i) => `<span class="scrap-pack-pip ${i < stock ? 'on' : ''}"></span>`).join('');
        return `<article class="scrap-pack-card hud-card ${stock > 0 ? 'stocked' : ''} ${isFull ? 'full' : ''} ${canAfford ? '' : 'cant'}" data-scrap-pack="${esc(pack.id)}" data-stock="${stock}" data-stock-cap="${SCRAP_PACK_STOCK_CAP}" data-state="${state}" role="listitem">
          <div class="scrap-pack-head">
            <span class="scrap-pack-icon">${iconSvg(pack.icon)}</span>
            <div class="scrap-pack-title-wrap">
              <h3 class="scrap-pack-name">${esc(pack.name)}</h3>
              <div class="scrap-pack-effect">${esc(pack.short)}</div>
            </div>
          </div>
          <p class="scrap-pack-desc">${esc(pack.desc)}</p>
          <div class="scrap-pack-stock">
            <span class="scrap-pack-stock-label">STOCK</span>
            <span class="scrap-pack-pips" aria-label="Stock ${stock} of ${SCRAP_PACK_STOCK_CAP}">${pips}</span>
            <b class="scrap-pack-stock-count">${stock} / ${SCRAP_PACK_STOCK_CAP}</b>
          </div>
          <div class="scrap-pack-ready ${stock > 0 ? 'active' : ''}">${stock > 0 ? `${stock} pack${stock === 1 ? '' : 's'} ready for next run` : 'No packs stocked'}</div>
          <div class="scrap-pack-foot">
            <span class="scrap-price"><span aria-hidden="true">⚙</span> <b>${pack.price}</b><small>scrap</small></span>
            ${isFull ? '<span class="scrap-owned-tag">✓ STOCK FULL</span>' : `<button class="btn primary scrap-pack-buy" data-buy-scrap-pack="${esc(pack.id)}" type="button">BUY</button>`}
          </div>
        </article>`;
      }).join('');
    }
    const packFeedbackEl = $id('scrap-pack-feedback');
    if (packFeedbackEl) {
      const fb = this.scrapPackFeedback;
      packFeedbackEl.className = `scrap-feedback scrap-pack-feedback${fb ? ` ${fb.tone}` : ''}`;
      packFeedbackEl.textContent = fb ? fb.text : '';
    }
    const weekStart = dailyWeekStartKey(todayKey());
    const tokenState = getFreezeTokenOfferState(p, weekStart);
    const tokenTokens = tokenState.tokens;
    const tokenPurchased = tokenState.purchased;
    const tokenCanAfford = balance >= SCRAP_FREEZE_TOKEN_PRICE;
    const tokenStateName = tokenPurchased ? 'purchased' : tokenCanAfford ? 'available' : 'short';
    const tokenOfferEl = $id('scrap-token-offer');
    if (tokenOfferEl) {
      tokenOfferEl.innerHTML = `<article id="scrap-token-card" class="scrap-token-card hud-card ${tokenPurchased ? 'purchased' : ''} ${tokenCanAfford ? '' : 'cant'}" data-scrap-token-offer="${esc(SCRAP_FREEZE_TOKEN_OFFER.id)}" data-state="${tokenStateName}" data-purchased="${tokenPurchased ? 'true' : 'false'}" data-week-start="${esc(weekStart)}" data-price="${SCRAP_FREEZE_TOKEN_PRICE}" data-tokens="${tokenTokens}" role="listitem">
        <div class="scrap-token-main">
          <div class="scrap-card-head">
            <span class="scrap-card-icon scrap-token-icon">${iconSvg(SCRAP_FREEZE_TOKEN_OFFER.icon)}</span>
            <div class="scrap-card-title-wrap">
              <h3 class="scrap-card-name">${esc(SCRAP_FREEZE_TOKEN_OFFER.name)}</h3>
              <div class="scrap-card-effect">${esc(SCRAP_FREEZE_TOKEN_OFFER.short)}</div>
            </div>
          </div>
          <p class="scrap-token-desc">${esc(SCRAP_FREEZE_TOKEN_OFFER.desc)}</p>
          <div class="scrap-token-stats">
            <div class="scrap-token-stat"><small>Current tokens</small><b class="scrap-token-count">${tokenTokens}</b></div>
            <div class="scrap-token-stat"><small>Weekly purchase</small><b class="scrap-token-weekly">${tokenPurchased ? 'Purchased this week' : 'Available this week'}</b></div>
          </div>
        </div>
        <div class="scrap-token-side">
          <span class="scrap-price"><span aria-hidden="true">⚙</span> <b>${SCRAP_FREEZE_TOKEN_PRICE}</b><small>scrap</small></span>
          ${tokenPurchased ? '<span class="scrap-owned-tag scrap-token-bought">✓ PURCHASED THIS WEEK</span>' : `<button class="btn primary scrap-token-buy" data-buy-scrap-token="${esc(SCRAP_FREEZE_TOKEN_OFFER.id)}" type="button">BUY</button>`}
        </div>
      </article>`;
    }
    const tokenFeedbackEl = $id('scrap-token-feedback');
    if (tokenFeedbackEl) {
      const fb = this.scrapTokenFeedback;
      tokenFeedbackEl.className = `scrap-feedback scrap-token-feedback${fb ? ` ${fb.tone}` : ''}`;
      tokenFeedbackEl.textContent = fb ? fb.text : '';
    }
  }

  // ================= Profile Perks =================
  initProfilePerks() {
    $id('btn-perks').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openPerks();
    });
    $id('perks-back').addEventListener('click', () => this.closePerks());
  }

  openPerks() {
    this.perksFocus =
      PERK_NODE_ORDER.find((id) => perkPrereqMet(this.profile, id) && perkRank(this.profile, id) < PERK_NODES[id].maxRank) ||
      PERK_NODE_ORDER[0];
    this.renderPerks();
    this.showScreen('perks');
    const el = $id('screen-perks');
    if (el) el.scrollTop = 0;
  }

  closePerks() {
    this.app.audio.uiClick();
    this.showScreen('title');
  }

  renderPerks() {
    const p = this.profile;
    const earned = perkPointsEarned(p);
    const spent = perkPointsSpent(p);
    const points = perkPointsAvailable(p);
    if (!PERK_NODES[this.perksFocus]) this.perksFocus = PERK_NODE_ORDER[0];

    $id('perks-level').textContent = p.level;
    $id('perks-level-title').textContent = levelTitle(p.level);
    $id('perks-points').textContent = points;
    $id('perks-points-sub').textContent = `${earned} earned · ${spent} spent · 1 point per profile level`;

    const treeEl = $id('perks-tree');
    treeEl.innerHTML = PERK_BRANCHES.map((branch) => {
      const nodes = branch.nodes.map((id) => PERK_NODES[id]).filter(Boolean);
      const parts = [];
      nodes.forEach((node, idx) => {
        const rank = perkRank(p, node.id);
        const maxed = rank >= node.maxRank;
        const unlocked = perkPrereqMet(p, node.id);
        const focused = this.perksFocus === node.id;
        const cls = [
          'perk-node',
          unlocked ? (maxed ? 'maxed' : 'unlocked') : 'locked',
          focused ? 'focused' : '',
          unlocked && !maxed && points > 0 ? 'can-buy' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const pips = Array.from({ length: node.maxRank }, (_, i) => `<span class="perk-pip ${i < rank ? 'on' : ''}"></span>`).join('');
        parts.push(`<button class="${cls}" data-perk="${node.id}" type="button" aria-pressed="${focused ? 'true' : 'false'}">
          <span class="perk-node-circle">${iconSvg(node.icon)}</span>
          <span class="perk-node-name">${esc(node.name)}</span>
          <span class="perk-node-pips" aria-label="Rank ${rank} of ${node.maxRank}">${pips}</span>
          <span class="perk-node-effect">${esc(node.effectText(rank))}</span>
        </button>`);
        if (idx < nodes.length - 1) {
          const next = nodes[idx + 1];
          const gold = rank > 0 && perkPrereqMet(p, next.id);
          parts.push(`<span class="perk-connector ${gold ? 'gold' : 'steel'}" aria-hidden="true"></span>`);
        }
      });
      const spentBranch = nodes.reduce((sum, n) => sum + perkRank(p, n.id), 0);
      const maxBranch = nodes.reduce((sum, n) => sum + n.maxRank, 0);
      return `<div class="perk-branch perk-branch-${branch.id}">
        <div class="perk-branch-head">
          <div class="perk-branch-name">${esc(branch.name)}</div>
          <div class="perk-branch-desc">${esc(branch.desc)}</div>
          <div class="perk-branch-meta">${spentBranch} / ${maxBranch} ranks</div>
        </div>
        <div class="perk-branch-track">${parts.join('')}</div>
      </div>`;
    }).join('');
    treeEl.querySelectorAll('.perk-node').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.perksFocus = btn.dataset.perk;
        this.app.audio.uiClick();
        this.renderPerks();
      });
    });

    const node = PERK_NODES[this.perksFocus];
    const branch = PERK_BRANCHES.find((b) => b.id === node.branch);
    const rank = perkRank(p, node.id);
    const maxed = rank >= node.maxRank;
    const reqMet = perkPrereqMet(p, node.id);
    const req = node.requires;
    const reqNode = req ? PERK_NODES[req.id] : null;
    const canBuy = !maxed && reqMet && points > 0;
    let reqText = 'None';
    if (reqNode) {
      reqText = reqMet
        ? `${reqNode.name} rank ${req.rank} — met`
        : `${reqNode.name} rank ${req.rank} (currently ${perkRank(p, req.id)})`;
    }
    let btnLabel = 'SPEND 1 POINT';
    if (maxed) btnLabel = 'MAX RANK REACHED';
    else if (!reqMet) btnLabel = `LOCKED · NEEDS ${reqNode ? reqNode.name.toUpperCase() : 'PREREQUISITE'} RANK ${req.rank}`;
    else if (points <= 0) btnLabel = 'NO PERK POINTS AVAILABLE';
    const note = maxed
      ? 'Fully ranked. This bonus is permanently active.'
      : !reqMet
        ? `Invest in ${reqNode?.name || 'the previous node'} to unlock this rank.`
        : points > 0
          ? 'Perks apply to every run — Survivor, Endless, Zombie and Daily.'
          : 'Earn XP to reach your next profile level and gain another perk point.';
    const detailEl = $id('perks-detail');
    detailEl.className = `perks-detail hud-card perk-branch-${node.branch}`;
    detailEl.innerHTML = `<div class="perk-detail-head">
        <span class="perk-detail-icon">${iconSvg(node.icon)}</span>
        <div class="perk-detail-title">
          <div class="perk-detail-branch">${esc(branch?.name || node.branch)}</div>
          <div class="perk-detail-name">${esc(node.name)}</div>
          <div class="perk-detail-rank">Rank ${rank} / ${node.maxRank}</div>
        </div>
      </div>
      <p class="perk-detail-desc">${esc(node.desc)}</p>
      <div class="perk-detail-rows">
        <div class="perk-detail-row"><span>Current effect</span><b>${esc(node.effectText(rank))}</b></div>
        <div class="perk-detail-row"><span>Next rank</span><b>${esc(maxed ? 'Maximum rank reached' : node.nextText(rank))}</b></div>
        <div class="perk-detail-row"><span>Prerequisite</span><b>${esc(reqText)}</b></div>
        <div class="perk-detail-row"><span>Cost</span><b>${maxed ? '—' : '1 perk point'}</b></div>
      </div>
      <button id="perk-confirm" class="btn primary perk-confirm" type="button" ${canBuy ? '' : 'disabled'}>${esc(btnLabel)}</button>
      <div class="perk-detail-note">${esc(note)}</div>`;
    $id('perk-confirm').addEventListener('click', () => this.spendPerk(node.id));
  }

  spendPerk(nodeId) {
    const p = this.profile;
    const node = PERK_NODES[nodeId];
    if (!node) return;
    if (!perkPrereqMet(p, nodeId) || perkRank(p, nodeId) >= node.maxRank || perkPointsAvailable(p) <= 0) {
      this.app.audio.deny?.();
      return;
    }
    p.perks = { ...(p.perks || {}) };
    p.perks[nodeId] = perkRank(p, nodeId) + 1;
    saveProfile(p);
    this.app.audio.buy?.();
    this.renderPerks();
    this.renderProfile();
  }

  // ================= Field Guide =================
  initFieldGuide() {
    $id('btn-field-guide')?.addEventListener('click', () => {
      this.app.audio.ensure?.();
      this.app.audio.uiClick();
      this.openFieldGuide('title');
    });
    $id('help-field-guide-btn')?.addEventListener('click', () => {
      this.app.audio.uiClick();
      this.openFieldGuide('help');
    });
    $id('field-guide-back')?.addEventListener('click', () => this.closeFieldGuide());
    $id('guide-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-guide-tab]');
      if (!btn) return;
      this.app.audio.uiClick();
      this.setGuideTab(btn.dataset.guideTab);
    });
    $id('guide-grid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-guide-entry]');
      if (!btn) return;
      this.app.audio.uiClick();
      this.selectGuideEntry(btn.dataset.guideEntry);
    });
    $id('guide-detail')?.addEventListener('click', (e) => {
      const practiceBtn = e.target.closest('[data-guide-practice]');
      if (practiceBtn) {
        this.app.audio.uiClick();
        this.practiceFromFieldGuide(practiceBtn.dataset.guidePractice);
        return;
      }
      if (!e.target.closest('[data-guide-detail-back]')) return;
      this.app.audio.uiClick();
      this.closeGuideDetail();
    });
    $id('guide-search')?.addEventListener('input', (e) => {
      this.setGuideSearch(e.target.value);
    });
    $id('guide-status-filter')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-guide-status]');
      if (!btn) return;
      this.app.audio.uiClick();
      this.setGuideStatusFilter(btn.dataset.guideStatus);
    });
  }

  openFieldGuide(from = 'title') {
    this.guideReturn = from === 'help' ? 'help' : 'title';
    this.activeGuideTab = 'enemies';
    this.guideSelected = null;
    this.guideDetailOpen = false;
    this.guideSearch = '';
    this.guideStatusFilter = 'all';
    const search = $id('guide-search');
    if (search) search.value = '';
    this.renderFieldGuide();
    this.showScreen('field-guide');
    const el = $id('screen-field-guide');
    if (el) el.scrollTop = 0;
  }

  closeFieldGuide() {
    this.app.audio.uiClick();
    this.guideDetailOpen = false;
    this.guideSelected = null;
    this.showScreen(this.guideReturn === 'help' ? 'help' : 'title');
  }

  practiceFromFieldGuide(enemyId) {
    if (!ZOMBIES[enemyId] && !BOSSES[enemyId]) {
      if (WEAPONS[enemyId]) return this.practiceWeaponFromFieldGuide(enemyId);
      if (WEATHERS[enemyId]) return this.previewWeatherFromFieldGuide(enemyId);
      return false;
    }
    this.trainingState.targetId = enemyId;
    if (BOSSES[enemyId] || !ZOMBIES[enemyId] || !ELITE_AFFIXES[this.trainingState.targetAffix]) this.trainingState.targetAffix = 'none';
    this.trainingState.targetMotion = normalizeTargetMotion(this.trainingState.targetMotion);
    this.trainingState.weatherId = WEATHERS[this.trainingState.weatherId] ? this.trainingState.weatherId : 'clear';
    this.trainingTab = 'target';
    this.openTraining();
    return true;
  }

  practiceWeaponFromFieldGuide(weaponId) {
    if (!WEAPONS[weaponId]) return false;
    this.trainingState.weaponId = weaponId;
    this.trainingState.targetMotion = normalizeTargetMotion(this.trainingState.targetMotion);
    this.trainingState.weatherId = WEATHERS[this.trainingState.weatherId] ? this.trainingState.weatherId : 'clear';
    this.trainingTab = 'weapon';
    this.openTraining();
    return true;
  }

  previewWeatherFromFieldGuide(weatherId) {
    if (!WEATHERS[weatherId]) return false;
    this.trainingState.weatherId = weatherId;
    this.trainingState.targetMotion = normalizeTargetMotion(this.trainingState.targetMotion);
    this.trainingTab = 'weather';
    this.openTraining();
    return true;
  }

  setGuideTab(tab) {
    if (!GUIDE_TABS.some((t) => t.id === tab)) tab = 'enemies';
    if (tab === this.activeGuideTab) return;
    this.activeGuideTab = tab;
    this.guideSelected = null;
    this.guideDetailOpen = false;
    this.renderFieldGuide();
    const wrap = $id('guide-grid-wrap');
    if (wrap) wrap.scrollTop = 0;
    const screen = $id('screen-field-guide');
    if (screen) screen.scrollTop = 0;
  }

  setGuideSearch(value) {
    const next = typeof value === 'string' ? value : '';
    if (this.guideSearch === next) return;
    this.guideSearch = next;
    this.renderFieldGuide();
  }

  setGuideStatusFilter(status) {
    const next = ['all', 'unlocked', 'locked'].includes(status) ? status : 'all';
    if (this.guideStatusFilter === next) return;
    this.guideStatusFilter = next;
    this.renderFieldGuide();
  }

  guideMatchesFilter(category, id) {
    const entry = this.guideEntry(category, id);
    if (!entry) return false;
    if (this.guideStatusFilter === 'unlocked' && !entry.unlocked) return false;
    if (this.guideStatusFilter === 'locked' && entry.unlocked) return false;
    const query = String(this.guideSearch || '').trim().toLowerCase();
    if (!query) return true;
    const haystack = `${entry.name || ''} ${entry.desc || ''} ${entry.keywords || ''}`.toLowerCase();
    const tokens = query.split(/\s+/).filter(Boolean);
    return tokens.every((token) => haystack.includes(token));
  }

  selectGuideEntry(key, openDetail = true) {
    if (!key) return;
    const [category] = String(key).split(':');
    if (category !== this.activeGuideTab) return;
    this.guideSelected = key;
    this.guideDetailOpen = !!openDetail;
    const grid = $id('guide-grid');
    if (grid) {
      grid.querySelectorAll('.guide-card').forEach((card) => {
        card.classList.toggle('selected', card.dataset.guideEntry === key);
      });
    }
    this.renderGuideDetail();
    if (openDetail) {
      const screen = $id('screen-field-guide');
      if (screen) screen.scrollTop = 0;
      const detail = $id('guide-detail');
      if (detail) detail.scrollTop = 0;
    }
  }

  closeGuideDetail() {
    this.guideDetailOpen = false;
    this.guideSelected = null;
    const grid = $id('guide-grid');
    if (grid) grid.querySelectorAll('.guide-card.selected').forEach((card) => card.classList.remove('selected'));
    this.renderGuideDetail();
  }

  guideIds(tab) {
    if (tab === 'enemies') return GUIDE_ENEMY_ORDER.filter((id) => ZOMBIES[id] || BOSSES[id]);
    if (tab === 'weapons') return [...GUIDE_BASE_WEAPON_ORDER, ...WEAPON_VARIANT_ORDER].filter((id) => WEAPONS[id]);
    if (tab === 'trinkets') return Object.keys(TRINKETS).filter((id) => TRINKETS[id]);
    if (tab === 'maps') return MAP_LIST.map((m) => m.id);
    if (tab === 'weather') return WEATHER_ORDER.filter((id) => WEATHERS[id]);
    return [];
  }

  guideUnlocked(category, id) {
    if (category === 'weather') return !!WEATHERS[id];
    const fg = this.profile?.fieldGuide;
    return !!(fg && fg[category] && fg[category][id]);
  }

  guideEntry(category, id) {
    const unlocked = this.guideUnlocked(category, id);
    if (category === 'enemies') {
      const bossDef = BOSSES[id];
      const def = bossDef || ZOMBIES[id];
      if (!def) return null;
      const stats = [
        ['Health', fmtNum(def.hp)],
        ['Speed', fmtNum(Math.round(def.speed))],
        ['Damage', fmtNum(def.dmg)],
        ['Attack delay', `${def.attackDelay}s`],
        ['Kill points', fmtNum(def.killPoints)],
        [bossDef ? 'Boss round' : 'First wave', bossDef ? `Wave ${def.wave}` : `Wave ${def.minWave}+`],
      ];
      const special = bossDef ? GUIDE_BOSS_ABILITY[id] || def.desc : guideZombieSpecial(def);
      const hazards =
        !bossDef && def.spitter
          ? [
              'Corrosive globs: lobs slow globs from range that splash into an acid puddle on the floor where they land.',
              'Acid puddle: lasts about 3 seconds and damages anyone standing in it every 0.4 seconds — step out of the pool to stop the burning.',
              'Cover: break line of sight or duck behind walls and barricades to block the lobbed globs.',
            ]
          : null;
      return {
        category,
        id,
        unlocked,
        categoryLabel: bossDef ? 'Boss' : 'Enemy',
        name: def.name,
        subtitle: bossDef ? def.title : `Wave ${def.minWave}+ threat`,
        desc: def.desc,
        stats,
        special,
        hazards,
        tip: GUIDE_ENEMY_TIPS[id] || 'Keep your distance, watch its pattern and finish it cleanly.',
        hint: bossDef ? 'Defeat this boss in a run to unlock.' : 'Kill this zombie type in a run to unlock.',
        icon: codexIconSvg('enemies', id),
      };
    }
    if (category === 'weapons') {
      const def = WEAPONS[id];
      if (!def) return null;
      const isMelee = def.class === 'melee';
      const baseDef = def.isVariant ? WEAPONS[def.variantOf] : null;
      const comp = def.component ? COMPONENTS[def.component] : null;
      const stats = def.chainsaw
        ? [
            ['Damage per tick', fmtNum(def.dmg)],
            ['Tick delay', `${def.delay}s`],
            ['Range', fmtNum(def.range)],
            ['Heat capacity', fmtNum(def.heatMax)],
            ['Overheat cooldown', `${def.chainsawCooldown}s`],
            ['Knockback', fmtNum(def.knock || 0)],
          ]
        : isMelee
        ? [
            ['Damage', fmtNum(def.dmg)],
            ['Swing', `${def.delay}s`],
            ['Range', fmtNum(def.range)],
            ['Arc', `${Math.round((def.arc || 1.5) * (180 / Math.PI))}°`],
            ['Cleave', fmtNum(def.cleave || 1)],
            ['Knockback', fmtNum(def.knock || 0)],
          ]
        : [
            ['Damage', def.pellets > 1 ? `${fmtNum(def.dmg)} × ${def.pellets}` : fmtNum(def.dmg)],
            ['Magazine', fmtNum(def.clip)],
            ['Fire delay', `${def.delay}s`],
            ['Spread', `${def.spread ?? 0}°`],
            ['Reload', `${def.reload ?? 0}s`],
            ['Range', fmtNum(def.range)],
            ['Knockback', fmtNum(def.knock || 0)],
            ['Ammo', AMMO[def.ammo]?.name || def.ammo || '—'],
          ];
      const recipe = def.isVariant && baseDef && comp ? `Combine ${baseDef.name} with a ${comp.name} at the Arsenal Workbench.` : '';
      return {
        category,
        id,
        unlocked,
        categoryLabel: def.isVariant ? 'Crafted Weapon' : isMelee ? 'Melee' : 'Firearm',
        name: def.name,
        subtitle: def.isVariant ? `Variant of ${baseDef?.name || 'base weapon'}` : `Tier ${def.tier ?? 0}`,
        desc: def.desc,
        stats,
        special: guideWeaponSpecial(def),
        recipe,
        hazards: null,
        tip: guideWeaponTip(def),
        hint: def.isVariant ? 'Craft this variant at the Workbench to unlock.' : 'Use this weapon in a run to unlock.',
        icon: codexIconSvg('weapons', id, def),
      };
    }
    if (category === 'trinkets') {
      const def = TRINKETS[id];
      if (!def) return null;
      const killPct = def.effects?.killPointsMul ? Math.round((def.effects.killPointsMul - 1) * 100) : 0;
      const cachePct = def.effects?.cachePointsMul ? Math.round((def.effects.cachePointsMul - 1) * 100) : 0;
      const scrapPct = def.effects?.scrapMul ? Math.round((def.effects.scrapMul - 1) * 100) : 0;
      const stats =
        id === 'lucky_coin'
          ? [
              ['Kill points', `+${killPct}%`],
              ['Cache rewards', `+${cachePct}%`],
              ['Scrap gain', `+${scrapPct}%`],
              ['Shop price', `◆ ${def.price}`],
              ['Worth', `${def.worth}w`],
              ['Run slots', `${MAX_TRINKETS_IN_RUN} max`],
              ['Unlock', `Level ${def.unlock || 1}`],
            ]
          : [
              ['Effect', def.desc],
              ['Shop price', `◆ ${def.price}`],
              ['Worth', `${def.worth}w`],
              ['Run slots', `${MAX_TRINKETS_IN_RUN} max`],
              ['Unlock', `Level ${def.unlock || 1}`],
            ];
      const special =
        id === 'lucky_coin'
          ? 'Kills, cache pickups and scrap payouts are boosted by a small percentage; collecting loot occasionally flashes a gold coin sparkle.'
          : def.desc;
      return {
        category,
        id,
        unlocked,
        categoryLabel: 'Trinket',
        name: def.name,
        subtitle: 'Run upgrade · Arsenal trinket',
        desc: def.desc,
        stats,
        special,
        hazards: null,
        tip:
          id === 'lucky_coin'
            ? 'Worth equipping when you plan to farm points, search caches and dismantle spare weapons for scrap.'
            : 'Stack up to three trinkets that cover different weaknesses in your loadout.',
        hint: 'Equip or find this trinket in a run to unlock.',
        icon: codexIconSvg('trinkets', id, def),
      };
    }
    if (category === 'maps') {
      const meta = MAP_LIST.find((m) => m.id === id);
      if (!meta) return null;
      const map = getMap(id);
      const hazards = [];
      if (map.train) {
        hazards.push(`Express train: sweeps the tracks for ${map.train.damage} damage every ${map.train.interval}s; the horn and warning strobes give ${map.train.warn}s to clear the rails.`);
      }
      if (map.crane) {
        hazards.push(`Gantry crane: a hanging container swings across the central lane for ${map.crane.damage} damage every ${map.crane.interval}s, announced by a horn and strobes ${map.crane.warn}s ahead.`);
      }
      if (map.skylight) {
        const sk = map.skylight;
        hazards.push(`Skylight collapse: warning lights flicker around a marked ground zone for ${sk.warn}s before falling glass hits zombies, survivors and damaged barricades inside it for ${sk.damage} damage, every ${sk.interval}s.`);
      }
      const mapHook = map.hook || map.cargoHook;
      if (mapHook) {
        hazards.push(`Cargo hook: a heavy hook swings across the marked container deck lane for ${mapHook.damage} damage every ${mapHook.interval}s, announced by a horn and warning lights ${mapHook.warn}s ahead.`);
      }
      const mapBrown = map.brownout || map.generatorBrownout;
      if (mapBrown) {
        hazards.push(`Generator brownout: a warning hum sounds for ${mapBrown.warn}s before a ${mapBrown.duration}s brownout darkens the halls and flickers the lights, every ${mapBrown.interval}s.`);
      }
      const mapCoaster = map.coaster || map.coasterTrack;
      if (mapCoaster) {
        hazards.push(`Runaway coaster car: warning bells ring for ${mapCoaster.warn}s before a runaway coaster car tears around the marked track for ${mapCoaster.damage} damage, every ${mapCoaster.interval}s.`);
      }
      if (map.serviceRoom) {
        hazards.push('Service room: entering the central room locks the Service Denied and Night Line medals for that run.');
      }
      if (map.barrels?.length) {
        hazards.push(`${map.barrels.length} red fuel barrels sit in fixed spots — shoot one from cover and back away before the fuse burns down.`);
      }
      if (!hazards.length) hazards.push('No special map hazard — the horde and the doorways you leave open are the danger.');
      const stats = [
        ['Threat', `${'☠'.repeat(meta.threat)} (${meta.threat})`],
        ['Barricade doors', fmtNum(map.slots.length)],
        ['Zombie entries', fmtNum(map.spawns.length)],
        ['Supply caches', fmtNum(map.supplies.length)],
        ['Fuel barrels', fmtNum(map.barrels?.length || 0)],
        ['Grid size', `${map.cols} × ${map.rows}`],
      ];
      return {
        category,
        id,
        unlocked,
        categoryLabel: 'Map',
        name: meta.name,
        subtitle: meta.subtitle,
        desc: meta.blurb,
        stats,
        special: hazards[0],
        hazards,
        tip: GUIDE_MAP_TIPS[id] || 'Learn the chokepoints, keep your exits covered and watch the wave timer.',
        hint: 'Deploy on this map to unlock.',
        icon: codexIconSvg('maps', id),
      };
    }
    if (category === 'weather') {
      const def = WEATHERS[id];
      if (!def) return null;
      const lampPct = Math.round((def.lampMul ?? 1) * 100);
      const speedPct = Math.round((def.zombieSpeedMul ?? 1) * 100);
      const reloadPct = Math.round((def.reloadMul ?? 1) * 100);
      const fogPct = Math.round((def.fogDensity ?? 0) * 100);
      const stats = [
        ['Lamp reach', `${lampPct}%`],
        ['Zombie speed', `${speedPct}%`],
        ['Reload time', `${reloadPct}%`],
        ['Darkness', `×${def.darknessMul ?? 1}`],
        ['Fog density', `${fogPct}%`],
      ];
      return {
        category,
        id,
        unlocked: true,
        categoryLabel: 'Weather',
        name: def.name,
        subtitle: def.effect,
        desc: def.desc,
        keywords: `${def.effect} ${def.effectDesc}`,
        stats,
        special: def.effectDesc,
        hazards: null,
        tip: GUIDE_WEATHER_TIPS[id] || 'Check the deployment weather picker before choosing your loadout.',
        hint: '',
        icon: codexIconSvg('weather', id),
      };
    }
    return null;
  }

  guideCard(category, id) {
    const entry = this.guideEntry(category, id);
    if (!entry) return '';
    const key = `${category}:${id}`;
    const selected = this.guideSelected === key;
    if (!entry.unlocked) {
      return `<button class="guide-card locked${selected ? ' selected' : ''}" data-guide-entry="${esc(key)}" data-entry-id="${esc(id)}" data-guide-category="${esc(category)}" data-status="locked" type="button">
        <div class="guide-card-top">
          <span class="guide-card-icon">${entry.icon}</span>
          <div class="guide-card-title-wrap">
            <span class="guide-card-cat">${esc(entry.categoryLabel)}</span>
            <h3 class="guide-card-name">???</h3>
          </div>
          <span class="guide-card-lock">${this.lockSvg()}</span>
        </div>
        <p class="guide-card-hint">${esc(entry.hint)}</p>
      </button>`;
    }
    const cardStats = entry.stats.slice(0, 4).map(([label, value]) => `<div class="guide-stat"><span>${esc(label)}</span><b>${esc(value)}</b></div>`).join('');
    return `<button class="guide-card unlocked${selected ? ' selected' : ''}" data-guide-entry="${esc(key)}" data-entry-id="${esc(id)}" data-guide-category="${esc(category)}" data-status="unlocked" type="button">
      <div class="guide-card-top">
        <span class="guide-card-icon">${entry.icon}</span>
        <div class="guide-card-title-wrap">
          <span class="guide-card-cat">${esc(entry.categoryLabel)}</span>
          <h3 class="guide-card-name">${esc(entry.name)}</h3>
          ${entry.subtitle ? `<div class="guide-card-sub">${esc(entry.subtitle)}</div>` : ''}
        </div>
        <span class="guide-card-unlocked-tag">Unlocked</span>
      </div>
      <div class="guide-card-stats">${cardStats}</div>
      <p class="guide-card-special">${esc(entry.special)}</p>
    </button>`;
  }

  renderFieldGuide() {
    const tabs = GUIDE_TABS;
    if (!tabs.some((t) => t.id === this.activeGuideTab)) this.activeGuideTab = 'enemies';
    if (this.guideSelected && !this.guideSelected.startsWith(`${this.activeGuideTab}:`)) {
      this.guideSelected = null;
      this.guideDetailOpen = false;
    }
    const counts = {};
    let total = 0;
    let unlockedTotal = 0;
    for (const tab of tabs) {
      const ids = this.guideIds(tab.id);
      const unlocked = ids.filter((id) => this.guideUnlocked(tab.id, id)).length;
      counts[tab.id] = { unlocked, total: ids.length };
      total += ids.length;
      unlockedTotal += unlocked;
    }
    $id('guide-unlocked-count').textContent = String(unlockedTotal);
    $id('guide-total-count').textContent = String(total);
    const pct = total ? Math.round((unlockedTotal / total) * 100) : 0;
    $id('guide-progress-fill').style.width = `${pct}%`;
    $id('guide-progress-track').setAttribute('aria-valuenow', String(pct));
    $id('guide-head-breakdown').innerHTML = tabs
      .map((tab) => `<div class="guide-head-pill" data-guide-stat="${esc(tab.id)}"><span>${esc(tab.label)}</span><b>${counts[tab.id].unlocked}<small>/${counts[tab.id].total}</small></b></div>`)
      .join('');
    $id('guide-tabs')
      .querySelectorAll('[data-guide-tab]')
      .forEach((btn) => {
        const tab = btn.dataset.guideTab;
        const active = tab === this.activeGuideTab;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        const badge = btn.querySelector('span');
        if (badge && counts[tab]) badge.textContent = `${counts[tab].unlocked}/${counts[tab].total}`;
      });
    const grid = $id('guide-grid');
    const allIds = this.guideIds(this.activeGuideTab);
    const visibleIds = allIds.filter((id) => this.guideMatchesFilter(this.activeGuideTab, id));
    if (this.guideSelected && this.guideSelected.startsWith(`${this.activeGuideTab}:`)) {
      const selectedId = this.guideSelected.slice(this.activeGuideTab.length + 1);
      if (!visibleIds.includes(selectedId)) {
        this.guideSelected = null;
        this.guideDetailOpen = false;
      }
    }
    const searchInput = $id('guide-search');
    if (searchInput && searchInput.value !== this.guideSearch) searchInput.value = this.guideSearch;
    $id('guide-status-filter')
      ?.querySelectorAll('[data-guide-status]')
      .forEach((btn) => {
        const active = btn.dataset.guideStatus === this.guideStatusFilter;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    const visibleCount = $id('guide-visible-count');
    if (visibleCount) {
      visibleCount.textContent = `Showing ${visibleIds.length} of ${allIds.length} entries`;
      visibleCount.dataset.visible = String(visibleIds.length);
      visibleCount.dataset.total = String(allIds.length);
      visibleCount.classList.toggle('filtered', visibleIds.length !== allIds.length);
    }
    if (grid) {
      grid.dataset.visibleCount = String(visibleIds.length);
      grid.dataset.totalCount = String(allIds.length);
      grid.innerHTML = visibleIds.length
        ? visibleIds.map((id) => this.guideCard(this.activeGuideTab, id)).join('')
        : `<div class="guide-empty" id="guide-empty">${allIds.length ? 'No entries match your search and filter.' : 'No entries available.'}</div>`;
    }
    this.renderGuideDetail();
  }

  renderGuideDetail() {
    const el = $id('guide-detail');
    if (!el) return;
    let entry = null;
    if (this.guideSelected) {
      const [category, ...rest] = String(this.guideSelected).split(':');
      const id = rest.join(':');
      if (category === this.activeGuideTab) entry = this.guideEntry(category, id);
    }
    const open = !!(entry && this.guideDetailOpen);
    el.classList.toggle('open', open);
    el.classList.toggle('locked-detail', !!(entry && !entry.unlocked));
    const body = $id('guide-body');
    if (body) body.classList.toggle('detail-open', open);
    const backBtn = '<button class="btn text guide-detail-back" data-guide-detail-back type="button">← BACK TO ENTRIES</button>';
    if (!entry) {
      el.innerHTML = `<div class="guide-detail-placeholder">
        <div class="guide-detail-icon">${codexIconSvg('maps', 'oldhouse')}</div>
        <h3>Select an entry</h3>
        <p>Pick a card from the grid to inspect its stats, behaviours and survival notes. Locked entries show a silhouette and a hint on how to unlock them.</p>
      </div>`;
      return;
    }
    if (!entry.unlocked) {
      el.innerHTML = `${backBtn}
        <div class="guide-detail-head">
          <span class="guide-detail-icon">${entry.icon}</span>
          <div class="guide-detail-title-wrap">
            <span class="guide-detail-cat">${esc(entry.categoryLabel)} · Locked</span>
            <h3>Locked Entry</h3>
            <div class="guide-detail-sub">Undiscovered silhouette</div>
          </div>
        </div>
        <div class="guide-detail-section">
          <div class="guide-detail-label">Unlock hint</div>
          <p>${esc(entry.hint)}</p>
        </div>`;
      return;
    }
    const statsHtml = entry.stats.map(([label, value]) => `<div class="guide-detail-stat"><span>${esc(label)}</span><b>${esc(value)}</b></div>`).join('');
    const recipeHtml = entry.recipe
      ? `<div class="guide-detail-section"><div class="guide-detail-label">Assembly recipe</div><p>${esc(entry.recipe)}</p></div>`
      : '';
    const notesHtml = entry.hazards
      ? `<ul>${entry.hazards.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>`
      : `<p>${esc(entry.special)}</p>`;
    const practiceHtml =
      entry.category === 'enemies' || entry.category === 'weapons'
        ? `<div class="guide-detail-section guide-practice">
      <div class="guide-detail-label">Training Range</div>
      <button id="guide-practice-btn" class="btn primary guide-practice-btn" data-guide-practice="${esc(entry.id)}" type="button" title="${esc(`Practice ${entry.name} in the Training Range`)}">PRACTICE IN TRAINING RANGE</button>
    </div>`
        : entry.category === 'weather'
          ? `<div class="guide-detail-section guide-practice">
      <div class="guide-detail-label">Training Range</div>
      <button id="guide-practice-btn" class="btn primary guide-practice-btn guide-weather-preview-btn" data-guide-practice="${esc(entry.id)}" data-guide-weather-preview="${esc(entry.id)}" type="button" title="${esc(`Preview ${entry.name} in the Training Range`)}">PREVIEW IN TRAINING RANGE</button>
    </div>`
          : '';
    el.innerHTML = `${backBtn}
      <div class="guide-detail-head">
        <span class="guide-detail-icon">${entry.icon}</span>
        <div class="guide-detail-title-wrap">
          <span class="guide-detail-cat">${esc(entry.categoryLabel)} · Unlocked</span>
          <h3>${esc(entry.name)}</h3>
          ${entry.subtitle ? `<div class="guide-detail-sub">${esc(entry.subtitle)}</div>` : ''}
        </div>
      </div>
      <p class="guide-detail-desc">${esc(entry.desc)}</p>
      ${practiceHtml}
      <div class="guide-detail-section">
        <div class="guide-detail-label">Stats</div>
        <div class="guide-detail-stats">${statsHtml}</div>
      </div>
      ${recipeHtml}
      <div class="guide-detail-section">
        <div class="guide-detail-label">${entry.hazards ? 'Hazard notes' : 'Special behaviour'}</div>
        <div class="guide-detail-notes">${notesHtml}</div>
      </div>
      <div class="guide-detail-section guide-detail-tip">
        <div class="guide-detail-label">Survival tips</div>
        <p>${esc(entry.tip)}</p>
      </div>`;
  }

  // ================= Records & Medal Cabinet =================
  initRecords() {
    $id('btn-records').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openRecords('title');
    });
    $id('records-back').addEventListener('click', () => this.closeRecords());
    $id('records-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-records-tab]');
      if (!btn) return;
      this.app.audio.uiClick();
      this.setRecordsTab(btn.dataset.recordsTab);
    });
    $id('medal-search')?.addEventListener('input', (e) => {
      this.setMedalSearch(e.target.value);
    });
    $id('medal-state-filter')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-medal-filter]');
      if (!btn) return;
      this.app.audio.uiClick();
      this.setMedalFilter(btn.dataset.medalFilter);
    });
  }

  initHistory() {
    $id('records-history-btn').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.openHistory();
    });
    $id('history-back').addEventListener('click', () => this.closeHistory());
    $id('history-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-history-filter]');
      if (!btn) return;
      this.app.audio.uiClick();
      this.setHistoryFilter(btn.dataset.historyFilter);
    });
    const mapSelect = $id('history-map-filter');
    if (mapSelect) {
      mapSelect.innerHTML = `<option value="all">All</option>${MAP_LIST.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}`;
      mapSelect.addEventListener('change', (e) => {
        this.app.audio.uiClick();
        this.setHistoryMapFilter(e.target.value);
      });
    }
    const weatherSelect = $id('history-weather-filter');
    if (weatherSelect) {
      weatherSelect.innerHTML = `<option value="all">All</option>${WEATHER_ORDER.filter((id) => WEATHERS[id])
        .map((id) => `<option value="${esc(id)}">${esc(WEATHERS[id].name)}</option>`)
        .join('')}`;
      weatherSelect.addEventListener('change', (e) => {
        this.app.audio.uiClick();
        this.setHistoryWeatherFilter(e.target.value);
      });
    }
    const resultSelect = $id('history-result-filter');
    if (resultSelect) {
      resultSelect.addEventListener('change', (e) => {
        this.app.audio.uiClick();
        this.setHistoryResultFilter(e.target.value);
      });
    }
    $id('history-rows').addEventListener('click', (e) => {
      const copyBtn = e.target.closest('[data-history-copy]');
      if (copyBtn) {
        this.copyHistoryRun(Number(copyBtn.dataset.historyCopy));
        return;
      }
      const row = e.target.closest('[data-history-index]');
      if (!row) return;
      this.selectHistoryRun(Number(row.dataset.historyIndex));
    });
    $id('history-rows').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ' && e.code !== 'Space') return;
      const row = e.target.closest('[data-history-index]');
      if (!row) return;
      e.preventDefault();
      this.selectHistoryRun(Number(row.dataset.historyIndex));
    });
  }

  openHistory() {
    this.activeHistoryFilter = 'all';
    this.activeHistoryMapFilter = 'all';
    this.activeHistoryWeatherFilter = 'all';
    this.activeHistoryResultFilter = 'all';
    this.historySelectedIndex = null;
    this.renderHistory();
    this.showScreen('history');
    const el = $id('screen-history');
    if (el) el.scrollTop = 0;
  }

  closeHistory() {
    this.app.audio.uiClick();
    this.showScreen('records');
  }

  setHistoryFilter(filter) {
    if (!RUN_HISTORY_FILTERS.some((f) => f.id === filter)) filter = 'all';
    this.activeHistoryFilter = filter;
    this.historySelectedIndex = null;
    this.renderHistory();
  }

  setHistoryMapFilter(mapId) {
    if (mapId !== 'all' && !MAP_LIST.some((m) => m.id === mapId)) mapId = 'all';
    this.activeHistoryMapFilter = mapId;
    this.historySelectedIndex = null;
    this.renderHistory();
  }

  setHistoryWeatherFilter(weather) {
    if (weather !== 'all' && !WEATHERS[weather]) weather = 'all';
    this.activeHistoryWeatherFilter = weather;
    this.historySelectedIndex = null;
    this.renderHistory();
  }

  setHistoryResultFilter(result) {
    if (!['all', 'victory', 'defeat'].includes(result)) result = 'all';
    this.activeHistoryResultFilter = result;
    this.historySelectedIndex = null;
    this.renderHistory();
  }

  selectHistoryRun(index) {
    if (!Number.isInteger(index)) return;
    const list = Array.isArray(this.profile.runHistory) ? this.profile.runHistory : [];
    if (index < 0 || index >= list.length) return;
    this.app.audio.uiClick();
    this.historySelectedIndex = this.historySelectedIndex === index ? null : index;
    this.renderHistory();
  }

  runHistoryWaveLabel(run) {
    const mode = run.mode;
    if (mode === 'endless') return `${fmtNum(run.waves)} waves`;
    if (mode === 'bossrush') {
      const rounds = Math.min(Math.max(Math.round(Number(run.waves) || Number(run.wave) || 0), 0), BOSS_RUSH_ROUNDS.length);
      return `${rounds}/${BOSS_RUSH_ROUNDS.length} rounds`;
    }
    if (mode === 'zombie') {
      const wave = Math.min(Math.max(Math.round(Number(run.wave) || Number(run.waves) || 0), 0), NUMBER_OF_WAVES);
      return `Wave ${wave}/${NUMBER_OF_WAVES}`;
    }
    if (run.outcome === 'victory') return `${NUMBER_OF_WAVES}/${NUMBER_OF_WAVES} waves`;
    return `Wave ${Math.max(0, Math.round(Number(run.wave) || Number(run.waves) || 0))}`;
  }

  historyRow(run, index = -1, selected = false) {
    const outcome = run.outcome === 'victory' ? 'victory' : 'defeat';
    const mode = RUN_HISTORY_MODE_NAMES[run.mode] ? run.mode : 'survivor';
    const mapDef = MAP_LIST.find((m) => m.id === run.mapId);
    const mapName = run.mapName || mapDef?.name || run.mapId || 'Unknown map';
    const roleName =
      mode === 'zombie'
        ? 'Zombie side'
        : run.role && ROLES[run.role]
          ? ROLES[run.role].name
          : run.role || 'Unspecified';
    const weatherName = WEATHERS[run.weather]?.name || run.weather || 'Clear';
    const mutatorNames = Array.isArray(run.mutators)
      ? run.mutators.map((id) => MUTATORS[id]?.name || id).join(', ')
      : '';
    const dateFull = run.completedAt ? new Date(run.completedAt).toLocaleString('en-US') : '';
    const toneClass = outcome === 'victory' ? 'win' : 'loss';
    const selectable = index >= 0;
    const rowAttrs = selectable
      ? ` data-history-index="${index}" tabindex="0" aria-expanded="${selected ? 'true' : 'false'}" title="Select this run to view its breakdown"`
      : '';
    const row = `<tr class="history-row ${outcome} ${toneClass} mode-${esc(mode)}${selected ? ' selected' : ''}" data-outcome="${outcome}" data-mode="${esc(mode)}"${rowAttrs}>
      <td data-label="Result"><span class="history-cell"><span class="history-badge ${outcome}">${outcome === 'victory' ? 'VICTORY' : 'DEFEAT'}</span></span></td>
      <td data-label="Map"><span class="history-cell">
        <span class="history-map">${esc(mapName)}</span>
        <span class="history-detail">Role: ${esc(roleName)} · Weather: ${esc(weatherName)} · ◆ ${fmtNum(run.points)} pts</span>
        <span class="history-detail">Mutators: ${esc(mutatorNames || 'None')}</span>
      </span></td>
      <td data-label="Difficulty"><span class="history-cell">${this.diffBadge(run.difficulty)}</span></td>
      <td data-label="Mode"><span class="history-cell"><span class="history-mode-chip mode-${esc(mode)}">${esc(RUN_HISTORY_MODE_NAMES[mode])}</span></span></td>
      <td data-label="Waves"><span class="history-cell">${esc(this.runHistoryWaveLabel({ ...run, mode }))}</span></td>
      <td data-label="Kills"><span class="history-cell">${fmtNum(run.kills)}</span></td>
      <td data-label="XP"><span class="history-cell history-xp">+${fmtNum(run.xp)}</span></td>
      <td data-label="Date"><span class="history-cell history-date" title="${esc(dateFull)}">${esc(formatHistoryDate(run.completedAt))}</span></td>
    </tr>`;
    if (!selected || !selectable) return row;
    return row + this.historyDetailRow(run, index);
  }

  historyDetailRow(run, index) {
    return `<tr class="history-detail-row" data-history-detail="${index}">
      <td colspan="8">${this.historyDetailHtml(run, index)}</td>
    </tr>`;
  }

  historyDetailHtml(run, index = -1) {
    const outcome = run.outcome === 'victory' ? 'victory' : 'defeat';
    const mode = RUN_HISTORY_MODE_NAMES[run.mode] ? run.mode : 'survivor';
    const mapDef = MAP_LIST.find((m) => m.id === run.mapId);
    const mapName = run.mapName || mapDef?.name || run.mapId || 'Unknown map';
    const roleName =
      mode === 'zombie'
        ? 'Zombie side'
        : run.role && ROLES[run.role]
          ? ROLES[run.role].name
          : run.role || 'Unspecified';
    const weatherName = WEATHERS[run.weather]?.name || run.weather || 'Clear';
    const difficultyName = run.difficultyName || DIFFICULTIES[run.difficulty]?.name || run.difficulty || 'Standard';
    const modeName = RUN_HISTORY_MODE_NAMES[mode];
    const wavesLabel = this.runHistoryWaveLabel({ ...run, mode });
    const durationLabel =
      run.duration != null && Number.isFinite(Number(run.duration)) ? formatTime(Number(run.duration)) : '—';
    const dateFull = run.completedAt ? new Date(run.completedAt).toLocaleString('en-US') : '';
    const mutatorIds = Array.isArray(run.mutators) ? run.mutators.filter((id) => typeof id === 'string' && id) : [];
    const bounties = Array.isArray(run.bounties) ? run.bounties : [];
    const airdrops = Array.isArray(run.airdrops) ? run.airdrops : [];
    const stat = (field, label, valueHtml) =>
      `<div class="history-detail-stat" data-history-field="${field}"><small>${esc(label)}</small><b>${valueHtml}</b></div>`;
    const mutatorsHtml = mutatorIds.length
      ? `<div class="history-run-mutator-list">${mutatorIds
          .map((id) => `<span class="history-run-mutator" title="${esc(MUTATORS[id]?.desc || '')}">${esc(MUTATORS[id]?.name || id)}</span>`)
          .join('')}</div>`
      : '<span class="history-run-empty">No mutators active.</span>';
    const bountiesHtml = bounties.length
      ? bounties
          .map((bounty) => {
            const reward = bounty?.reward && typeof bounty.reward === 'object' ? bounty.reward : {};
            const desc = typeof bounty?.desc === 'string' && bounty.desc ? bounty.desc : '';
            return `<div class="history-run-bounty"><b>${esc(bounty?.name || 'Bounty')}</b><small>${esc(desc)}${desc ? ' · ' : ''}+${fmtNum(reward.points || 0)} points · +${fmtNum(reward.scrap || 0)} scrap</small></div>`;
          })
          .join('')
      : '<span class="history-run-empty">No completed bounties recorded.</span>';
    const airdropsHtml = airdrops.length
      ? airdrops
          .map(
            (entry) =>
              `<div class="history-run-bounty"><b>Wave ${fmtNum(entry?.wave || 1)}</b><small>+${fmtNum(entry?.points || 0)} points · +${fmtNum(entry?.boards || 0)} boards · ammo · ${esc(entry?.trinket || 'Trinket')} pickup</small></div>`
          )
          .join('')
      : '<span class="history-run-empty">No airdrops opened.</span>';
    const extraction = run.extraction && typeof run.extraction === 'object' ? run.extraction : null;
    let extractionHtml;
    if (extraction) {
      extractionHtml = `<div class="history-run-extraction-summary"><b>Extracted after wave ${fmtNum(extraction.wave || 0)}</b><small>+${fmtNum(extraction.xpPct || 20)}% XP bonus${extraction.xpBonus ? ` · +${fmtNum(extraction.xpBonus)} XP` : ''}</small></div>`;
    } else if (mode === 'endless' && outcome === 'victory') {
      extractionHtml = '<span class="history-run-empty">Extraction recorded — detailed summary unavailable for older runs.</span>';
    } else if (mode === 'endless') {
      extractionHtml = '<span class="history-run-empty">No extraction — the run ended before extraction.</span>';
    } else {
      extractionHtml = '<span class="history-run-empty">Not applicable for this mode.</span>';
    }
    const weatherFronts = mode === 'endless' ? this.weatherFrontRows(run.weatherFronts) : { html: '', count: 0, totalWaves: 0 };
    const weatherFrontsHtml =
      weatherFronts.count > 0
        ? `<div class="history-run-section history-weather-fronts">
            <div class="history-run-section-title"><span>Weather fronts</span> <span class="muted">${weatherFronts.count} front${weatherFronts.count === 1 ? '' : 's'} · ${weatherFronts.totalWaves} wave${weatherFronts.totalWaves === 1 ? '' : 's'}</span></div>
            ${weatherFronts.html}
          </div>`
        : '';
    return `<div class="history-run-detail" role="region" aria-label="Run breakdown for ${esc(mapName)}">
      <div class="history-run-detail-head">
        <div>
          <div class="section-label">RUN BREAKDOWN${dateFull ? ` <span class="muted">— ${esc(dateFull)}</span>` : ''}</div>
          <div class="history-run-detail-title">${esc(mapName)} <span class="history-run-detail-outcome ${outcome}">${outcome === 'victory' ? 'VICTORY' : 'DEFEAT'}</span></div>
        </div>
        <button class="btn ghost history-copy-summary" data-history-copy="${index}" type="button" title="Copy a plain-text summary of this run">Copy Summary</button>
      </div>
      <div class="history-detail-summary">
        ${stat('map', 'Map', esc(mapName))}
        ${stat('difficulty', 'Difficulty', esc(difficultyName))}
        ${stat('mode', 'Mode', esc(modeName))}
        ${stat('role', 'Role', esc(roleName))}
        ${stat('weather', 'Weather', esc(weatherName))}
        ${stat('waves', 'Waves', esc(wavesLabel))}
        ${stat('kills', 'Kills', fmtNum(run.kills))}
        ${stat('points', 'Points', fmtNum(run.points))}
        ${stat('xp', 'XP', `+${fmtNum(run.xp)}`)}
        ${stat('duration', 'Duration', esc(durationLabel))}
      </div>
      <div class="history-detail-sections">
        <div class="history-run-section"><div class="history-run-section-title">Mutators</div>${mutatorsHtml}</div>
        <div class="history-run-section"><div class="history-run-section-title"><span>Completed bounties</span><span class="muted">${bounties.length}</span></div>${bountiesHtml}</div>
        <div class="history-run-section"><div class="history-run-section-title"><span>Opened airdrops</span><span class="muted">${airdrops.length}</span></div>${airdropsHtml}</div>
        <div class="history-run-section"><div class="history-run-section-title">Extraction summary</div>${extractionHtml}</div>
      </div>
      ${weatherFrontsHtml}
    </div>`;
  }

  historyRunSummaryText(run) {
    const outcome = run?.outcome === 'victory' ? 'victory' : 'defeat';
    const mode = RUN_HISTORY_MODE_NAMES[run?.mode] ? run.mode : 'survivor';
    const mapDef = MAP_LIST.find((m) => m.id === run?.mapId);
    const mapName = run?.mapName || mapDef?.name || run?.mapId || 'Unknown map';
    const roleName =
      mode === 'zombie'
        ? 'Zombie side'
        : run?.role && ROLES[run.role]
          ? ROLES[run.role].name
          : run?.role || 'Unspecified';
    const weatherName = WEATHERS[run?.weather]?.name || run?.weather || 'Clear';
    const difficultyName = run?.difficultyName || DIFFICULTIES[run?.difficulty]?.name || run?.difficulty || 'Standard';
    const modeName = RUN_HISTORY_MODE_NAMES[mode];
    const wavesLabel = this.runHistoryWaveLabel({ ...run, mode });
    const durationLabel =
      run?.duration != null && Number.isFinite(Number(run.duration)) ? formatTime(Number(run.duration)) : '—';
    const mutatorIds = Array.isArray(run?.mutators) ? run.mutators.filter((id) => typeof id === 'string' && id) : [];
    const mutatorsValue = mutatorIds.length ? mutatorIds.map((id) => MUTATORS[id]?.name || id).join(', ') : 'None';
    const bounties = Array.isArray(run?.bounties) ? run.bounties : [];
    const airdrops = Array.isArray(run?.airdrops) ? run.airdrops : [];
    const extraction = run?.extraction && typeof run.extraction === 'object' ? run.extraction : null;
    const lines = [
      'RUN SUMMARY',
      `Outcome: ${outcome === 'victory' ? 'VICTORY' : 'DEFEAT'}`,
      `Map: ${mapName}`,
      `Difficulty: ${difficultyName}`,
      `Mode: ${modeName}`,
      `Role: ${roleName}`,
      `Mutators: ${mutatorsValue}`,
      `Weather: ${weatherName}`,
      `Waves: ${wavesLabel}`,
      `Kills: ${fmtNum(run?.kills)}`,
      `Points: ${fmtNum(run?.points)}`,
      `XP: +${fmtNum(run?.xp)}`,
      `Duration: ${durationLabel}`,
    ];
    if (bounties.length) {
      lines.push('Completed bounties:');
      for (const bounty of bounties) {
        const reward = bounty?.reward && typeof bounty.reward === 'object' ? bounty.reward : {};
        const desc = typeof bounty?.desc === 'string' && bounty.desc ? bounty.desc : '';
        lines.push(
          `- ${bounty?.name || 'Bounty'}${desc ? ` — ${desc}` : ''} (+${fmtNum(reward.points || 0)} points, +${fmtNum(reward.scrap || 0)} scrap)`
        );
      }
    } else {
      lines.push('Completed bounties: None');
    }
    if (airdrops.length) {
      lines.push('Opened airdrops:');
      for (const entry of airdrops) {
        const trinket = entry?.trinket || entry?.trinketName || entry?.trinketId || 'Trinket';
        lines.push(
          `- Wave ${fmtNum(entry?.wave || 1)}: +${fmtNum(entry?.points || 0)} points, +${fmtNum(entry?.boards || 0)} boards, ammo, ${trinket} pickup`
        );
      }
    } else {
      lines.push('Opened airdrops: None');
    }
    let extractionLine;
    if (extraction) {
      extractionLine = `Extracted after wave ${fmtNum(extraction.wave || 0)} (+${fmtNum(extraction.xpPct || 20)}% XP bonus${extraction.xpBonus ? `, +${fmtNum(extraction.xpBonus)} XP` : ''})`;
    } else if (mode === 'endless' && outcome === 'victory') {
      extractionLine = 'Extraction recorded — detailed summary unavailable for older runs.';
    } else if (mode === 'endless') {
      extractionLine = 'No extraction — the run ended before extraction.';
    } else {
      extractionLine = 'Not applicable for this mode.';
    }
    lines.push(`Extraction summary: ${extractionLine}`);
    return lines.join('\n');
  }

  async copyHistoryRun(index) {
    const list = Array.isArray(this.profile.runHistory) ? this.profile.runHistory : [];
    const run = list[index];
    if (!run) return false;
    const summary = this.historyRunSummaryText(run);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(summary);
    } catch (err) {
      this.app.audio.deny?.();
      this.toast('Could not copy summary — clipboard access is unavailable', 'bad');
      return false;
    }
    this.app.audio.uiClick?.();
    this.toast('Run summary copied to clipboard');
    return true;
  }

  renderHistory() {
    const list = Array.isArray(this.profile.runHistory) ? this.profile.runHistory : [];
    const filter = RUN_HISTORY_FILTERS.some((f) => f.id === this.activeHistoryFilter) ? this.activeHistoryFilter : 'all';
    this.activeHistoryFilter = filter;
    const mapFilter = this.activeHistoryMapFilter === 'all' || MAP_LIST.some((m) => m.id === this.activeHistoryMapFilter) ? this.activeHistoryMapFilter : 'all';
    this.activeHistoryMapFilter = mapFilter;
    const weatherFilter = this.activeHistoryWeatherFilter === 'all' || WEATHERS[this.activeHistoryWeatherFilter] ? this.activeHistoryWeatherFilter : 'all';
    this.activeHistoryWeatherFilter = weatherFilter;
    const resultFilter = ['all', 'victory', 'defeat'].includes(this.activeHistoryResultFilter) ? this.activeHistoryResultFilter : 'all';
    this.activeHistoryResultFilter = resultFilter;
    if (!Number.isInteger(this.historySelectedIndex) || this.historySelectedIndex < 0 || this.historySelectedIndex >= list.length) {
      this.historySelectedIndex = null;
    }
    $id('history-total').textContent = fmtNum(list.length);
    $id('history-filters')
      .querySelectorAll('[data-history-filter]')
      .forEach((btn) => {
        const active = btn.dataset.historyFilter === filter;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    const mapSelect = $id('history-map-filter');
    if (mapSelect && mapSelect.value !== mapFilter) mapSelect.value = mapFilter;
    const weatherSelect = $id('history-weather-filter');
    if (weatherSelect && weatherSelect.value !== weatherFilter) weatherSelect.value = weatherFilter;
    const resultSelect = $id('history-result-filter');
    if (resultSelect && resultSelect.value !== resultFilter) resultSelect.value = resultFilter;
    const indexed = list.map((run, index) => ({ run, index }));
    const filtered = indexed.filter(({ run }) => {
      if (filter !== 'all' && run.mode !== filter) return false;
      if (mapFilter !== 'all') {
        const mapMeta = MAP_LIST.find((m) => m.id === mapFilter);
        if (run.mapId !== mapFilter && (run.mapName || '') !== (mapMeta?.name || '')) return false;
      }
      if (weatherFilter !== 'all') {
        const runWeather = run.weather && WEATHERS[run.weather] ? run.weather : 'clear';
        if (runWeather !== weatherFilter) return false;
      }
      if (resultFilter !== 'all') {
        const runOutcome = run.outcome === 'victory' ? 'victory' : 'defeat';
        if (runOutcome !== resultFilter) return false;
      }
      return true;
    });
    if (!filtered.some(({ index }) => index === this.historySelectedIndex)) this.historySelectedIndex = null;
    const wrap = $id('history-table-wrap');
    const empty = $id('history-empty');
    if (!filtered.length) {
      $id('history-rows').innerHTML = '';
      wrap.classList.add('hidden');
      empty.classList.remove('hidden');
      if (!list.length) {
        empty.textContent = 'No finished runs logged yet. Complete a deployment to start your archive.';
      } else {
        empty.textContent = 'No runs match the current filters. Try changing the mode, map or result filter.';
      }
      return;
    }
    wrap.classList.remove('hidden');
    empty.classList.add('hidden');
    empty.textContent = '';
    const scrollTop = wrap.scrollTop;
    $id('history-rows').innerHTML = filtered
      .map(({ run, index }) => this.historyRow(run, index, index === this.historySelectedIndex))
      .join('');
    wrap.scrollTop = scrollTop;
  }

  initStats() {
    $id('btn-stats').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openStats('title');
    });
    $id('records-stats-btn').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.openStats('records');
    });
    $id('stats-back').addEventListener('click', () => this.closeStats());
  }

  openStats(from = 'title') {
    this.statsReturn = from === 'records' ? 'records' : 'title';
    this.renderStats();
    this.showScreen('stats');
    const el = $id('screen-stats');
    if (el) el.scrollTop = 0;
  }

  closeStats() {
    this.app.audio.uiClick();
    this.showScreen(this.statsReturn === 'records' ? 'records' : 'title');
  }

  initMilestones() {
    $id('btn-milestones').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openMilestones('title');
    });
    $id('stats-milestones-btn').addEventListener('click', () => {
      this.app.audio.uiClick();
      this.openMilestones('stats');
    });
    $id('milestones-back').addEventListener('click', () => this.closeMilestones());
    $id('milestones-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-milestone-tab]');
      if (!btn) return;
      this.app.audio.uiClick();
      this.setMilestoneTab(btn.dataset.milestoneTab);
    });
    $id('milestones-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-claim-milestone]');
      if (!btn) return;
      this.claimMilestone(btn.dataset.claimMilestone);
    });
  }

  openMilestones(from = 'title') {
    this.milestonesReturn = from === 'stats' ? 'stats' : 'title';
    this.activeMilestoneTab = 'combat';
    this.renderMilestones();
    this.showScreen('milestones');
    const el = $id('screen-milestones');
    if (el) el.scrollTop = 0;
  }

  closeMilestones() {
    this.app.audio.uiClick();
    this.showScreen(this.milestonesReturn === 'stats' ? 'stats' : 'title');
  }

  setMilestoneTab(tab) {
    if (!MILESTONE_CATEGORY_ORDER.includes(tab)) tab = 'combat';
    this.activeMilestoneTab = tab;
    this.renderMilestones();
  }

  milestoneState(id) {
    const def = MILESTONES[id];
    if (!def) return null;
    const prog = milestoneProgress(id, this.profile);
    const claimedMap = this.profile.milestonesClaimed && typeof this.profile.milestonesClaimed === 'object' ? this.profile.milestonesClaimed : {};
    const claimed = !!claimedMap[id];
    return {
      def,
      current: prog.current,
      target: prog.target,
      pct: prog.pct,
      done: prog.done,
      claimed,
      claimable: prog.done && !claimed,
    };
  }

  milestoneCard(id) {
    const st = this.milestoneState(id);
    if (!st) return '';
    const { def, current, target, pct, claimed, claimable } = st;
    const cls = ['milestone-card', 'hud-card', claimed ? 'claimed' : claimable ? 'claimable' : 'locked'].join(' ');
    const rewardXp = Math.max(0, Math.round(Number(def.reward?.xp) || 0));
    const rewardPp = Math.max(0, Math.floor(Number(def.reward?.perkPoints) || 0));
    const progressText = `${fmtNum(current)} / ${fmtNum(target)}${def.unit ? ` ${def.unit}` : ''}`;
    let action;
    if (claimed) action = '<span class="milestone-claimed-tag">✓ Claimed</span>';
    else if (claimable) action = `<button class="btn primary milestone-claim" data-claim-milestone="${esc(def.id)}" type="button">CLAIM</button>`;
    else action = '<span class="milestone-locked-tag">In progress</span>';
    return `<article class="${cls}" data-milestone="${esc(def.id)}" data-category="${esc(def.category)}" data-status="${claimed ? 'claimed' : claimable ? 'claimable' : 'locked'}">
      <div class="milestone-head">
        <span class="milestone-icon">${iconSvg(def.icon)}</span>
        <div class="milestone-title-wrap">
          <h3 class="milestone-title">${esc(def.name)}</h3>
          <div class="milestone-cat">${esc(MILESTONE_CATEGORIES.find((c) => c.id === def.category)?.name || def.category)}</div>
        </div>
      </div>
      <p class="milestone-desc">${esc(def.desc)}</p>
      <div class="milestone-progress">
        <div class="milestone-progress-head">
          <span class="milestone-progress-label">Progress</span>
          <span class="milestone-progress-val">${esc(progressText)}</span>
        </div>
        <div class="milestone-progress-track" role="progressbar" aria-label="${esc(def.name)} progress" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${Math.min(current, target)}">
          <div class="milestone-progress-fill" style="width:${pct}%"></div>
        </div>
      </div>
      <div class="milestone-reward">
        <span class="milestone-reward-tag">Reward</span>
        <b>+${fmtNum(rewardXp)} XP</b>
        <b class="pp">+${fmtNum(rewardPp)} perk point${rewardPp === 1 ? '' : 's'}</b>
      </div>
      <div class="milestone-footer">${action}</div>
    </article>`;
  }

  renderMilestones() {
    const p = this.profile;
    if (!MILESTONE_CATEGORY_ORDER.includes(this.activeMilestoneTab)) this.activeMilestoneTab = 'combat';
    const summary = milestoneSummary(p);
    const bonusPoints = Math.max(0, Math.floor(Number(p.bonusPerkPoints) || 0));
    $id('milestones-level').textContent = p.level;
    $id('milestones-level-title').textContent = levelTitle(p.level);
    $id('milestones-head-sub').textContent = `Lifetime goals across all modes · ${bonusPoints} bonus perk point${bonusPoints === 1 ? '' : 's'} earned`;
    $id('milestones-completed').textContent = summary.completed;
    $id('milestones-claimable').textContent = summary.claimable;
    const claimStat = $id('milestones-claimable')?.closest('.milestones-stat');
    if (claimStat) claimStat.classList.toggle('hot', summary.claimable > 0);
    $id('milestones-tabs')
      .querySelectorAll('[data-milestone-tab]')
      .forEach((btn) => {
        const active = btn.dataset.milestoneTab === this.activeMilestoneTab;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    const ids = MILESTONE_ORDER.filter((id) => MILESTONES[id] && MILESTONES[id].category === this.activeMilestoneTab);
    $id('milestones-grid').innerHTML = ids.map((id) => this.milestoneCard(id)).join('');
  }

  claimMilestone(id) {
    const def = MILESTONES[id];
    if (!def) return false;
    const p = this.profile;
    p.milestonesClaimed = p.milestonesClaimed && typeof p.milestonesClaimed === 'object' ? { ...p.milestonesClaimed } : {};
    if (p.milestonesClaimed[id]) {
      this.app.audio.deny?.();
      return false;
    }
    const st = this.milestoneState(id);
    if (!st || !st.done) {
      this.app.audio.deny?.();
      return false;
    }
    p.milestonesClaimed[id] = Date.now();
    const rewardXp = Math.max(0, Math.round(Number(def.reward?.xp) || 0));
    const rewardPp = Math.max(0, Math.floor(Number(def.reward?.perkPoints) || 0));
    p.bonusPerkPoints = Math.max(0, Math.floor(Number(p.bonusPerkPoints) || 0)) + rewardPp;
    const beforeLevel = p.level;
    if (rewardXp > 0) addXP(p, rewardXp);
    saveProfile(p);
    this.app.audio.buy?.();
    this.renderMilestones();
    this.renderProfile();
    const ppText = rewardPp > 0 ? ` · +${rewardPp} bonus perk point${rewardPp === 1 ? '' : 's'}` : '';
    const levelText = p.level > beforeLevel ? ` · Level ${p.level}!` : '';
    $id('milestones-head-sub').textContent = `Claimed ${def.name}: +${rewardXp} XP${ppText}${levelText}`;
    return true;
  }

  openRecords(from = 'title') {
    this.recordsReturn = from === 'result' ? 'result' : 'title';
    this.medalSearch = '';
    this.medalFilter = 'all';
    const medalSearch = $id('medal-search');
    if (medalSearch) medalSearch.value = '';
    this.renderRecords();
    this.setRecordsTab('medals');
    this.showScreen('records');
    const el = $id('screen-records');
    if (el) el.scrollTop = 0;
  }

  closeRecords() {
    this.app.audio.uiClick();
    this.showScreen(this.recordsReturn || 'title');
  }

  setRecordsTab(tab) {
    const valid = ['medals', 'records', 'zombie'];
    if (!valid.includes(tab)) tab = 'medals';
    this.activeRecordsTab = tab;
    $id('records-tabs').querySelectorAll('[data-records-tab]').forEach((btn) => {
      const active = btn.dataset.recordsTab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    for (const id of valid) {
      $id(`records-view-${id}`).classList.toggle('hidden', id !== tab);
    }
  }

  setMedalSearch(value) {
    this.medalSearch = String(value ?? '');
    this.renderMedalGrid();
  }

  setMedalFilter(filter) {
    this.medalFilter = ['all', 'earned', 'locked'].includes(filter) ? filter : 'all';
    this.renderMedalGrid();
  }

  renderMedalGrid() {
    const p = this.profile;
    const medalIds = Object.keys(MEDALS);
    const counts = p.medals || {};
    const filter = ['all', 'earned', 'locked'].includes(this.medalFilter) ? this.medalFilter : 'all';
    this.medalFilter = filter;
    const query = String(this.medalSearch || '').trim().toLowerCase();
    const visibleIds = medalIds.filter((id) => {
      const def = MEDALS[id];
      if (!def) return false;
      const count = counts[id] || 0;
      if (filter === 'earned' && count <= 0) return false;
      if (filter === 'locked' && count > 0) return false;
      if (!query) return true;
      return `${def.name || ''} ${def.desc || ''}`.toLowerCase().includes(query);
    });
    const searchInput = $id('medal-search');
    if (searchInput && searchInput.value !== this.medalSearch) searchInput.value = this.medalSearch;
    $id('medal-state-filter')
      ?.querySelectorAll('[data-medal-filter]')
      .forEach((btn) => {
        const active = btn.dataset.medalFilter === filter;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    const countEl = $id('medal-visible-count');
    if (countEl) {
      countEl.textContent = `Showing ${visibleIds.length} of ${medalIds.length} medals`;
      countEl.dataset.visible = String(visibleIds.length);
      countEl.dataset.total = String(medalIds.length);
      countEl.classList.toggle('filtered', visibleIds.length !== medalIds.length);
    }
    const grid = $id('records-medal-grid');
    if (!grid) return;
    grid.dataset.visibleCount = String(visibleIds.length);
    grid.dataset.totalCount = String(medalIds.length);
    grid.innerHTML = visibleIds.length
      ? visibleIds
          .map((id) => {
            const def = MEDALS[id];
            const count = counts[id] || 0;
            const earned = count > 0;
            return `<div class="medal-tile ${earned ? 'earned' : 'locked'}" data-medal="${esc(id)}" title="${esc(earned ? `${def.name} — ${def.desc}` : `Locked — ${def.desc}`)}">
              <div class="medal-ribbon">${this.medalRibbonSvg()}<span class="medal-seal">${earned ? '★' : '?'}</span>${earned ? '' : `<span class="medal-lock">${this.lockSvg()}</span>`}</div>
              <div class="medal-tile-info">
                <div class="medal-tile-head"><span class="medal-tile-name">${esc(def.name)}</span>${earned ? `<span class="medal-earned-tag">Earned${count > 1 ? ` ×${count}` : ''}</span>` : '<span class="medal-locked-tag">LOCKED</span>'}</div>
                <div class="medal-tile-desc">${esc(earned ? def.desc : `Unlock: ${def.desc}`)}</div>
              </div>
            </div>`;
          })
          .join('')
      : '<div class="medal-empty" id="medal-empty">No medals match your search and filter.</div>';
  }

  medalRibbonSvg() {
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><path class="ribbon-tail" d="M15 4h8l4 14-8 10-5-14zM33 4h-8l-4 14 8 10 5-14z"/><circle class="ribbon-medal" cx="24" cy="30" r="11"/><circle class="ribbon-inner" cx="24" cy="30" r="7"/></svg>`;
  }

  lockSvg() {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1v10H6V10zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>`;
  }

  diffBadge(id) {
    const d = DIFFICULTIES[id] || { name: id || 'Standard' };
    return `<span class="diff-badge diff-${esc(id || 'standard')}">${esc(d.name)}</span>`;
  }

  mapRecordCard(m, detailed) {
    const p = this.profile;
    const rec = p.bestWave?.[m.id];
    const survHtml = rec
      ? `<div class="record-line"><span>Survivor</span><span>${rec.victory ? 'Survived all six waves' : `Reached wave ${rec.wave}`} ${this.diffBadge(rec.difficulty)}</span></div>`
      : `<div class="record-line"><span>Survivor</span><span class="muted">No record yet</span></div>`;
    let endlessHtml = '';
    if (detailed) {
      const rows = Object.values(DIFFICULTIES)
        .map((d) => {
          const er = p.endlessBest?.[m.id]?.[d.id];
          return `<div class="record-line"><span>${this.diffBadge(d.id)}</span><span>${er ? `${er.waves} waves · ${formatTime(er.time)}` : '<span class="muted">—</span>'}</span></div>`;
        })
        .join('');
      endlessHtml = `<div class="record-subhead">Endless Horde</div>${rows}`;
    } else {
      let bestEr = null;
      let bestD = null;
      for (const d of Object.values(DIFFICULTIES)) {
        const er = p.endlessBest?.[m.id]?.[d.id];
        if (er && (!bestEr || er.waves > bestEr.waves || (er.waves === bestEr.waves && er.time > bestEr.time))) {
          bestEr = er;
          bestD = d;
        }
      }
      endlessHtml = bestEr
        ? `<div class="record-line"><span>Endless ${this.diffBadge(bestD.id)}</span><span>${bestEr.waves} waves · ${formatTime(bestEr.time)}</span></div>`
        : `<div class="record-line"><span>Endless</span><span class="muted">No record yet</span></div>`;
    }
    let bossRushHtml = '';
    if (detailed) {
      const rows = Object.values(DIFFICULTIES)
        .map((d) => {
          const br = p.bossRushBest?.[m.id]?.[d.id];
          const txt = br
            ? br.bestTime != null
              ? `Cleared · ${formatTime(br.bestTime)}`
              : `${br.roundsCleared || 0}/${BOSS_RUSH_ROUNDS.length} rounds`
            : '<span class="muted">—</span>';
          return `<div class="record-line"><span>${this.diffBadge(d.id)}</span><span>${txt}</span></div>`;
        })
        .join('');
      bossRushHtml = `<div class="record-subhead">Boss Rush</div>${rows}`;
    } else {
      let bestBr = null;
      let bestBrD = null;
      for (const d of Object.values(DIFFICULTIES)) {
        const br = p.bossRushBest?.[m.id]?.[d.id];
        if (!br) continue;
        if (!bestBr) {
          bestBr = br;
          bestBrD = d;
          continue;
        }
        const cleared = br.bestTime != null;
        const bestCleared = bestBr.bestTime != null;
        if (cleared && !bestCleared) {
          bestBr = br;
          bestBrD = d;
        } else if (cleared && bestCleared && br.bestTime < bestBr.bestTime) {
          bestBr = br;
          bestBrD = d;
        } else if (!cleared && !bestCleared && (br.roundsCleared || 0) > (bestBr.roundsCleared || 0)) {
          bestBr = br;
          bestBrD = d;
        }
      }
      bossRushHtml =
        bestBr && bestBr.bestTime != null
          ? `<div class="record-line"><span>Boss Rush ${this.diffBadge(bestBrD.id)}</span><span>Cleared · ${formatTime(bestBr.bestTime)}</span></div>`
          : bestBr
            ? `<div class="record-line"><span>Boss Rush ${this.diffBadge(bestBrD.id)}</span><span>${bestBr.roundsCleared || 0}/${BOSS_RUSH_ROUNDS.length} rounds</span></div>`
            : `<div class="record-line"><span>Boss Rush</span><span class="muted">No record yet</span></div>`;
    }
    const mut = this.profile.mutatorBest?.[m.id];
    let mutHtml = '';
    if (mut) {
      const wins = mut.wins || 0;
      const bestMutators = mut.survivor?.mutators || mut.endless?.mutators || [];
      const names = MUTATOR_ORDER.filter((id) => bestMutators.includes(id)).map((id) => MUTATORS[id].name);
      const titleAttr = names.length ? ` title="${esc(`Mutators: ${names.join(', ')}`)}"` : '';
      if (detailed) {
        const rows = [];
        if (mut.survivor) {
          rows.push(
            `<div class="record-line"><span>Survivor ${this.diffBadge(mut.survivor.difficulty)}</span><span>${mut.survivor.victory ? 'Victory' : `Wave ${mut.survivor.wave}`}</span></div>`
          );
        }
        if (mut.endless) {
          rows.push(
            `<div class="record-line"><span>Endless ${this.diffBadge(mut.endless.difficulty)}</span><span>${mut.endless.waves} waves · ${formatTime(mut.endless.time)}</span></div>`
          );
        }
        mutHtml = `<div class="record-subhead"${titleAttr}>Challenge Mutators · ${wins} win${wins === 1 ? '' : 's'}</div>${rows.join('')}`;
      } else {
        const bits = [];
        if (wins > 0) bits.push(`${wins} win${wins === 1 ? '' : 's'}`);
        if (mut.survivor?.victory) bits.push('Survivor win');
        else if (mut.survivor) bits.push(`Wave ${mut.survivor.wave}`);
        else if (mut.endless) bits.push(`${mut.endless.waves} waves`);
        mutHtml = `<div class="record-line mutator-line"${titleAttr}><span>Mutators</span><span>${esc(bits.join(' · ') || 'Recorded')}</span></div>`;
      }
    }
    const rememberedWx = WEATHERS[p.mapWeather?.[m.id]] ? p.mapWeather[m.id] : 'clear';
    const rememberedWxDef = WEATHERS[rememberedWx] || WEATHERS.clear;
    const weatherRecordHtml = `<div class="record-line record-weather-line" title="${esc(rememberedWxDef.effectDesc)}"><span>Weather</span><span>${esc(rememberedWxDef.name)}</span></div>`;
    return `<div class="records-map-card ${detailed ? 'detailed' : ''}">
      <div class="records-map-head">
        <div><div class="records-map-name">${esc(m.name)}</div><div class="records-map-sub">${esc(m.subtitle)}</div></div>
        <span class="threat">${'☠'.repeat(m.threat)}</span>
      </div>
      ${weatherRecordHtml}
      ${survHtml}
      ${endlessHtml}
      ${bossRushHtml}
      ${mutHtml}
    </div>`;
  }

  weatherRecordCard(id) {
    const def = WEATHERS[id] || WEATHERS.clear;
    const recRaw = this.profile.weatherBest?.[id];
    const rec = recRaw && typeof recRaw === 'object' ? recRaw : {};
    const surv = rec.survivor && typeof rec.survivor === 'object' ? rec.survivor : null;
    const end = rec.endless && typeof rec.endless === 'object' ? rec.endless : null;
    const survWave = surv ? Math.max(0, Math.round(Number(surv.wave) || 0)) : 0;
    const survVictory = !!(surv && surv.victory);
    const endWaves = end ? Math.max(0, Math.round(Number(end.waves) || 0)) : 0;
    const endTime = end ? Math.max(0, Number(end.time) || 0) : 0;
    const survText = surv ? `${survVictory ? 'Victory' : 'Defeat'} · wave ${survWave}` : 'No record yet';
    const endText = end ? `${endWaves} waves · ${formatTime(endTime)}` : 'No record yet';
    return `<div class="records-map-card weather-record-card" data-weather="${esc(id)}" data-survivor-wave="${surv ? survWave : ''}" data-survivor-victory="${surv ? (survVictory ? 'true' : 'false') : ''}" data-endless-waves="${end ? endWaves : ''}">
      <div class="records-map-head">
        <div><div class="records-map-name">${esc(def.name)}</div><div class="records-map-sub">${esc(def.effect)}</div></div>
      </div>
      <div class="record-line"><span>Survivor</span> <span${surv ? '' : ' class="muted"'}>${esc(survText)}</span></div>
      <div class="record-line"><span>Endless</span> <span${end ? '' : ' class="muted"'}>${esc(endText)}</span></div>
    </div>`;
  }

  zombieRecordCard(m) {
    const zmap = this.profile.zombieBest?.[m.id] || {};
    const rows = Object.values(DIFFICULTIES)
      .map((d) => {
        const rec = zmap[d.id];
        const txt = rec
          ? `${rec.wins || 0} win${(rec.wins || 0) === 1 ? '' : 's'} · Wave ${rec.bestWave || 0} · ${rec.bestInfections || 0}/3 infected${rec.bestTime != null ? ` · ${formatTime(rec.bestTime)}` : ''}`
          : '<span class="muted">No record yet</span>';
        return `<div class="record-line"><span>${this.diffBadge(d.id)}</span><span>${txt}</span></div>`;
      })
      .join('');
    return `<div class="records-map-card zombie-card">
      <div class="records-map-head">
        <div><div class="records-map-name">${esc(m.name)}</div><div class="records-map-sub">${esc(m.subtitle)}</div></div>
        <span class="threat">${'☠'.repeat(m.threat)}</span>
      </div>
      <div class="record-subhead">Zombie mode bests</div>
      ${rows}
    </div>`;
  }

  renderRecords() {
    const p = this.profile;
    const dailyToday = todayKey();
    const dailyChallenge = getDailyChallenge(dailyToday);
    const dailyTrack = this.syncDailyStreakTrack(dailyToday);
    const newDrillMedals = awardTrainingDrillMedals(this.profile);
    if (newDrillMedals.length) saveProfile(this.profile);
    const medalIds = Object.keys(MEDALS);
    const counts = p.medals || {};
    const earnedIds = medalIds.filter((id) => (counts[id] || 0) > 0);
    const totalAwards = medalIds.reduce((sum, id) => sum + (counts[id] || 0), 0);
    const craftedMap = p.craftedVariants || {};
    const craftedIds = WEAPON_VARIANT_ORDER.filter((id) => craftedMap[id]);

    let zombieWins = 0;
    let zombieBestInf = 0;
    let zombieBestWave = 0;
    let zombieFastest = null;
    for (const mapBest of Object.values(p.zombieBest || {})) {
      if (!mapBest || typeof mapBest !== 'object') continue;
      for (const rec of Object.values(mapBest)) {
        if (!rec) continue;
        zombieWins += rec.wins || 0;
        if ((rec.bestInfections || 0) > zombieBestInf) zombieBestInf = rec.bestInfections;
        if ((rec.bestWave || 0) > zombieBestWave) zombieBestWave = rec.bestWave;
        if (rec.bestTime != null && (zombieFastest == null || rec.bestTime < zombieFastest)) zombieFastest = rec.bestTime;
      }
    }

    let mutatorWins = 0;
    let mutatorBest = null;
    let mutatorBestScore = -1;
    for (const m of MAP_LIST) {
      const entry = p.mutatorBest?.[m.id];
      if (!entry) continue;
      mutatorWins += entry.wins || 0;
      if (entry.survivor) {
        const s = entry.survivor;
        const score = (s.victory ? 100000 : 0) + (s.wave || 0) * 100;
        if (score > mutatorBestScore) {
          mutatorBestScore = score;
          mutatorBest = `${m.name} · ${s.victory ? 'Survivor win' : `Wave ${s.wave}`}`;
        }
      }
      if (entry.endless) {
        const e = entry.endless;
        const score = 50000 + (e.waves || 0) * 100;
        if (score > mutatorBestScore) {
          mutatorBestScore = score;
          mutatorBest = `${m.name} · ${e.waves} waves`;
        }
      }
    }

    $id('records-level').textContent = p.level;
    $id('records-level-title').textContent = levelTitle(p.level);
    const need = xpForNextLevel(p.level);
    const ratio = p.level >= 30 ? 1 : clamp(p.xp / need, 0, 1);
    $id('records-xp-fill').style.width = `${Math.round(ratio * 100)}%`;
    $id('records-xp-text').textContent = p.level >= 30 ? 'Maximum level reached' : `${p.xp} / ${need} XP to level ${p.level + 1}`;
    $id('records-medals-earned').textContent = earnedIds.length;
    $id('records-medals-total').textContent = `/ ${medalIds.length}`;
    $id('records-medal-awards').textContent = `${totalAwards} total award${totalAwards === 1 ? '' : 's'}`;
    $id('records-crafted-summary').textContent = craftedIds.length;
    $id('records-crafted-total').textContent = `/ ${WEAPON_VARIANT_ORDER.length}`;
    $id('records-zombie-wins').textContent = zombieWins;
    $id('records-zombie-best').textContent = zombieBestInf || zombieBestWave ? `Best: ${zombieBestInf}/3 infected · wave ${zombieBestWave}` : 'Best: —';
    $id('records-mutator-wins').textContent = mutatorWins;
    $id('records-mutator-best').textContent = mutatorBest ? `Best: ${mutatorBest}` : 'Best: —';

    const dailyRec = p.daily?.days?.[dailyToday];
    const dailyStreak = computeDailyStreak(p.daily || { days: {} }, dailyToday);
    const dailyBestStreak = Math.max(p.daily?.bestStreak || 0, dailyStreak);
    const dailyNextReward = nextDailyStreakReward({ progress: dailyTrack.progress });
    const dailyRewardSuffix = dailyNextReward
      ? ` · next streak reward: day ${dailyNextReward.day} ${esc(dailyNextReward.label)} (${dailyNextReward.daysRemaining} day${dailyNextReward.daysRemaining === 1 ? '' : 's'} to go)`
      : ' · streak track complete (new cycle starts with your next completion)';
    const dailyFreezeTokens = Math.max(0, Math.floor(Number(dailyTrack.freezeTokens ?? p.daily?.freezeTokens) || 0));
    const dailyFreezeSuffix = ` · freeze tokens: ${dailyFreezeTokens} (${dailyFreezeTokens > 0 ? 'auto-spends to bridge a missed or failed day and keep your streak' : 'complete a seven-day cycle to earn one'})`;
    const dailyWeeklyNext = nextDailyWeeklyCrate(dailyTrack.weekly || { completed: 0 });
    const dailyWeeklySuffix = dailyWeeklyNext
      ? ` · next weekly crate: ${dailyWeeklyNext.threshold} completions ${esc(dailyWeeklyNext.label)} (${dailyWeeklyNext.completionsRemaining} more this week)`
      : ' · weekly crates complete this week';
    const dailySummaryEl = $id('records-daily-summary');
    if (dailySummaryEl) {
      const todayWeather = dailyWeatherForChallenge(dailyChallenge, dailyRec || null);
      if (dailyRec?.completed) {
        dailySummaryEl.className = 'records-daily-summary done';
        dailySummaryEl.innerHTML = `<span class="rds-tag">✓</span><b>Daily Challenge:</b> completed today — ${esc(dailyChallenge.mapName)} · ${esc(dailyChallenge.modeName)} · Weather: ${esc(todayWeather.name)} · +${dailyRec.rewardXp || dailyChallenge.rewardXp} XP · ${dailyStreak}-day streak (best ${dailyBestStreak})${dailyRewardSuffix}${dailyFreezeSuffix}${dailyWeeklySuffix}`;
      } else if (dailyRec?.attempted) {
        dailySummaryEl.className = 'records-daily-summary failed';
        dailySummaryEl.innerHTML = `<span class="rds-tag">✕</span><b>Daily Challenge:</b> not completed today — attempt used · Weather: ${esc(todayWeather.name)} · streak ${dailyStreak} (best ${dailyBestStreak})${dailyRewardSuffix}${dailyFreezeSuffix}${dailyWeeklySuffix}`;
      } else {
        dailySummaryEl.className = 'records-daily-summary pending';
        dailySummaryEl.innerHTML = `<span class="rds-tag">·</span><b>Daily Challenge:</b> not completed today — ${esc(dailyChallenge.modeName)} on ${esc(dailyChallenge.mapName)} · Weather: ${esc(todayWeather.name)} available from the title screen · best streak ${dailyBestStreak}${dailyRewardSuffix}${dailyFreezeSuffix}${dailyWeeklySuffix}`;
      }
    }

    this.renderMedalGrid();

    $id('records-map-panel').innerHTML = MAP_LIST.map((m) => this.mapRecordCard(m, false)).join('');
    $id('records-map-grid').innerHTML = MAP_LIST.map((m) => this.mapRecordCard(m, true)).join('');
    $id('records-weather-grid').innerHTML = WEATHER_ORDER.map((id) => this.weatherRecordCard(id)).join('');

    const zombieMini = `<div class="records-note-title">ZOMBIE MODE &amp; WORKSHOP</div>
      <div class="records-note-grid">
        <div><span>${zombieWins}</span><small>Outbreaks won</small></div>
        <div><span>${zombieBestInf ? `${zombieBestInf}/3` : '—'}</span><small>Best infected</small></div>
        <div><span>${zombieBestWave || '—'}</span><small>Highest wave</small></div>
        <div><span>${zombieFastest != null ? formatTime(zombieFastest) : '—'}</span><small>Fastest win</small></div>
        <div><span>${craftedIds.length}/${WEAPON_VARIANT_ORDER.length}</span><small>Variants crafted</small></div>
      </div>
      <p class="muted tiny">Open the Zombie tab for per-map record cards and the full crafted variant list.</p>`;
    $id('records-zombie-mini').innerHTML = zombieMini;
    $id('records-side-extra').innerHTML = `<div class="records-side-note"><b>Zombie:</b> ${zombieWins} win${zombieWins === 1 ? '' : 's'}${zombieBestInf ? ` · best ${zombieBestInf}/3 infected` : ''} · <b>Crafted:</b> ${craftedIds.length}/${WEAPON_VARIANT_ORDER.length} · <b>Mutators:</b> ${mutatorWins} win${mutatorWins === 1 ? '' : 's'}</div>`;

    $id('records-zombie-summary').innerHTML = [
      ['Outbreaks won', zombieWins],
      ['Best survivors infected', zombieBestInf ? `${zombieBestInf} / 3` : '—'],
      ['Highest wave reached', zombieBestWave || '—'],
      ['Fastest outbreak', zombieFastest != null ? formatTime(zombieFastest) : '—'],
    ]
      .map(([label, val]) => `<div class="records-zombie-stat"><b>${esc(String(val))}</b><small>${esc(label)}</small></div>`)
      .join('');
    $id('records-zombie-grid').innerHTML = MAP_LIST.map((m) => this.zombieRecordCard(m)).join('');
    $id('records-crafted-count').textContent = `${craftedIds.length} / ${WEAPON_VARIANT_ORDER.length} crafted`;
    $id('records-crafted-list').innerHTML = WEAPON_VARIANT_ORDER.map((vid) => {
      const def = WEAPONS[vid];
      if (!def) return '';
      const base = WEAPONS[def.variantOf];
      const comp = COMPONENTS[def.component];
      const crafted = !!craftedMap[vid];
      return `<div class="crafted-row ${crafted ? 'done' : 'locked'}">
        <span class="bounty-check" aria-hidden="true">${crafted ? '✓' : ''}</span>
        <div><b>${esc(def.name)}</b><small>${esc(base?.name || def.variantOf)} + ${esc(comp?.name || def.component)}</small></div>
      </div>`;
    }).join('');
  }

  // ================= Career Stats =================
  statsFavourite(counts, order, defs) {
    const map = counts && typeof counts === 'object' ? counts : {};
    let bestId = null;
    let bestCount = 0;
    let total = 0;
    for (const id of order) {
      const n = Number(map[id]) || 0;
      if (n <= 0) continue;
      total += n;
      if (n > bestCount) {
        bestCount = n;
        bestId = id;
      }
    }
    if (!bestId) return { id: null, name: '—', count: 0, total: 0, pct: 0 };
    const def = defs && defs[bestId];
    return {
      id: bestId,
      name: def?.name || bestId,
      count: bestCount,
      total,
      pct: total > 0 ? Math.round((bestCount / total) * 100) : 0,
    };
  }

  statsFavCard(key, label, fav, emptyText, unit, share) {
    const meta = fav.id
      ? `${fmtNum(fav.count)} ${unit}${fav.count === 1 ? '' : 's'} · ${fav.pct}% ${share}`
      : emptyText;
    return `<div class="stats-fav-card" data-fav="${key}">
      <div class="stats-fav-label">${esc(label)}</div>
      <div class="stats-fav-value">${esc(fav.id ? fav.name : '—')}</div>
      <div class="stats-fav-meta">${esc(meta)}</div>
      <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${fav.pct}%"></div></div>
    </div>`;
  }

  statsBreakdownCard(kind, title, note, rows) {
    const total = rows.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
    const rowHtml = rows
      .map((row) => {
        const count = Number(row.count) || 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return `<div class="stats-breakdown-row" data-${kind}="${esc(row.id)}">
          <div class="stats-breakdown-top">
            <span class="stats-breakdown-name">${esc(row.name)}</span>
            <span class="stats-breakdown-val">${fmtNum(count)} <small>${pct}%</small></span>
          </div>
          <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${pct}%"></div></div>
        </div>`;
      })
      .join('');
    return `<div class="stats-card-head"><span class="stats-card-title">${esc(title)}</span><span class="stats-card-note">${esc(note)}</span></div>${rowHtml}`;
  }

  statsMapBreakdownCard(title, note, rows) {
    const total = rows.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
    const rowHtml = rows
      .map((row) => {
        const count = Number(row.count) || 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        const wins = Math.max(0, Math.min(count, Number(row.wins) || 0));
        const winRate = count > 0 ? Math.round((wins / count) * 100) : 0;
        return `<div class="stats-breakdown-row stats-map-row" data-map="${esc(row.id)}" data-runs="${count}" data-wins="${wins}" data-win-rate="${winRate}" title="${esc(`${row.name} — ${fmtNum(count)} run${count === 1 ? '' : 's'}, ${fmtNum(wins)} win${wins === 1 ? '' : 's'}, ${winRate}% win rate`)}">
          <div class="stats-breakdown-top">
            <span class="stats-breakdown-name">${esc(row.name)}</span>
            <span class="stats-breakdown-val">${fmtNum(count)} <small>${pct}%</small></span>
          </div>
          <div class="stats-breakdown-bar-row">
            <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${pct}%"></div></div>
            <b class="stats-map-win-rate">${winRate}% win rate</b>
          </div>
        </div>`;
      })
      .join('');
    return `<div class="stats-card-head"><span class="stats-card-title">${esc(title)}</span><span class="stats-card-note">${esc(note)}</span></div>${rowHtml}`;
  }

  renderStats() {
    const p = this.profile;
    const c = normalizeCareer(p.career);
    const accuracyShots = c.shotsFired || 0;
    const accuracyHits = Math.min(c.shotsHit || 0, accuracyShots);
    const accuracy = accuracyShots > 0 ? `${Math.round((accuracyHits / accuracyShots) * 100)}%` : '—';
    const bestStreak = Math.max(0, Number(p.daily?.bestStreak) || 0);

    $id('stats-level').textContent = p.level;
    $id('stats-level-title').textContent = levelTitle(p.level);
    $id('stats-head-sub').textContent = `Lifetime career across all modes · ${fmtNum(p.runs || 0)} run${(p.runs || 0) === 1 ? '' : 's'}`;
    $id('stats-playtime').textContent = formatPlaytime(c.playtime);

    const highlights = [
      ['runs', 'Runs', fmtNum(p.runs || 0), 'all modes'],
      ['wins', 'Wins', fmtNum(p.wins || 0), 'runs won'],
      ['kills', 'Kills', fmtNum(p.totalKills || 0), 'enemies put down'],
      ['accuracy', 'Accuracy', accuracy, accuracyShots > 0 ? `${fmtNum(accuracyShots)} shots fired` : 'No shots fired'],
      ['streak', 'Best streak', fmtNum(bestStreak), 'daily challenges'],
    ];
    $id('stats-highlights').innerHTML = highlights
      .map(
        ([id, label, value, sub]) => `<div class="stats-highlight" data-stat="${id}">
          <div class="stats-highlight-label">${esc(label)}</div>
          <div class="stats-highlight-value">${esc(value)}</div>
          <div class="stats-highlight-sub">${esc(sub)}</div>
        </div>`
      )
      .join('');

    const diffOrder = { standard: 1, hard: 2, nightmare: 3 };
    const diffName = (id) => DIFFICULTIES[id]?.name || id || 'Standard';

    // Survivor best record
    let bestSurv = null;
    for (const m of MAP_LIST) {
      const rec = p.bestWave?.[m.id];
      if (!rec) continue;
      if (!bestSurv) {
        bestSurv = { map: m, rec };
        continue;
      }
      const prev = bestSurv.rec;
      const better =
        (rec.victory && !prev.victory) ||
        (!!rec.victory === !!prev.victory && (rec.wave || 0) > (prev.wave || 0)) ||
        (rec.victory && prev.victory && (diffOrder[rec.difficulty] || 0) > (diffOrder[prev.difficulty] || 0));
      if (better) bestSurv = { map: m, rec };
    }

    // Endless best record
    let bestEndless = null;
    for (const m of MAP_LIST) {
      for (const d of Object.values(DIFFICULTIES)) {
        const rec = p.endlessBest?.[m.id]?.[d.id];
        if (!rec) continue;
        if (
          !bestEndless ||
          (rec.waves || 0) > (bestEndless.rec.waves || 0) ||
          ((rec.waves || 0) === (bestEndless.rec.waves || 0) && (rec.time || 0) > (bestEndless.rec.time || 0))
        ) {
          bestEndless = { map: m, diff: d, rec };
        }
      }
    }

    // Boss Rush best record
    let bestBr = null;
    for (const m of MAP_LIST) {
      for (const d of Object.values(DIFFICULTIES)) {
        const rec = p.bossRushBest?.[m.id]?.[d.id];
        if (!rec) continue;
        const cleared = rec.bestTime != null;
        const rounds = Math.min(rec.roundsCleared || 0, BOSS_RUSH_ROUNDS.length);
        const cand = { map: m, diff: d, rec, cleared, rounds, time: rec.bestTime };
        if (!bestBr) bestBr = cand;
        else if (cand.cleared && !bestBr.cleared) bestBr = cand;
        else if (cand.cleared && bestBr.cleared && cand.time < bestBr.time) bestBr = cand;
        else if (!cand.cleared && !bestBr.cleared && cand.rounds > bestBr.rounds) bestBr = cand;
      }
    }

    // Zombie best record
    let zombieWins = 0;
    let zombieBestInf = 0;
    let zombieBestWave = 0;
    let bestZombie = null;
    for (const m of MAP_LIST) {
      for (const d of Object.values(DIFFICULTIES)) {
        const rec = p.zombieBest?.[m.id]?.[d.id];
        if (!rec) continue;
        zombieWins += rec.wins || 0;
        zombieBestInf = Math.max(zombieBestInf, rec.bestInfections || 0);
        zombieBestWave = Math.max(zombieBestWave, rec.bestWave || 0);
        const score = (rec.wins || 0) * 1000 + (rec.bestInfections || 0) * 100 + (rec.bestWave || 0);
        if (!bestZombie || score > bestZombie.score) bestZombie = { map: m, diff: d, rec, score };
      }
    }

    const modeCards = [];
    {
      const runs = Number(c.runsByMode.survivor) || 0;
      const wins = Number(c.winsByMode.survivor) || 0;
      const pct = runs > 0 ? Math.round((wins / runs) * 100) : 0;
      const bestText = bestSurv
        ? `${bestSurv.map.name} · ${bestSurv.rec.victory ? 'Survived all six waves' : `Reached wave ${bestSurv.rec.wave}`} · ${diffName(bestSurv.rec.difficulty)}`
        : 'No record yet';
      modeCards.push(
        this.statsModeCard('survivor', 'Survivor', runs, wins, pct, runs > 0 ? `${pct}% win rate` : 'No runs yet', bestText)
      );
    }
    {
      const runs = Number(c.runsByMode.endless) || 0;
      const wins = Number(c.winsByMode.endless) || 0;
      const waves = bestEndless?.rec.waves || 0;
      const pct = Math.min(100, Math.round((waves / 10) * 100));
      const bestText = bestEndless
        ? `${bestEndless.map.name} · ${waves} waves · ${formatTime(bestEndless.rec.time)} · ${diffName(bestEndless.diff.id)}`
        : 'No record yet';
      modeCards.push(
        this.statsModeCard('endless', 'Endless', runs, wins, pct, bestEndless ? `Best ${waves} waves · 10-wave milestone` : 'No runs yet', bestText)
      );
    }
    {
      const runs = Number(c.runsByMode.bossrush) || 0;
      const wins = Number(c.winsByMode.bossrush) || 0;
      const rounds = bestBr ? (bestBr.cleared ? BOSS_RUSH_ROUNDS.length : bestBr.rounds) : 0;
      const pct = Math.min(100, Math.round((rounds / BOSS_RUSH_ROUNDS.length) * 100));
      const bestText = bestBr
        ? `${bestBr.map.name} · ${bestBr.cleared ? `Cleared · ${formatTime(bestBr.time)}` : `${rounds}/${BOSS_RUSH_ROUNDS.length} rounds`} · ${diffName(bestBr.diff.id)}`
        : 'No record yet';
      modeCards.push(
        this.statsModeCard(
          'bossrush',
          'Boss Rush',
          runs,
          wins,
          pct,
          bestBr ? (bestBr.cleared ? `Cleared all ${BOSS_RUSH_ROUNDS.length} rounds` : `${rounds}/${BOSS_RUSH_ROUNDS.length} rounds best`) : 'No runs yet',
          bestText
        )
      );
    }
    {
      const runs = Number(c.runsByMode.zombie) || 0;
      const wins = zombieWins || Number(c.winsByMode.zombie) || 0;
      const pct = Math.min(100, Math.round((zombieBestInf / 3) * 100));
      const bestText = bestZombie
        ? `${bestZombie.map.name} · ${zombieWins} win${zombieWins === 1 ? '' : 's'} · ${zombieBestInf}/3 infected · wave ${zombieBestWave}`
        : 'No record yet';
      modeCards.push(
        this.statsModeCard('zombie', 'Zombie', runs, wins, pct, bestZombie ? `Best ${zombieBestInf}/3 infected` : 'No runs yet', bestText)
      );
    }
    $id('stats-modes').innerHTML = `<div class="section-label">MODES <span class="muted">— runs, progress and bests</span></div>${modeCards.join('')}`;

    const totalTiles = [
      ['Waves survived', c.wavesSurvived],
      ['Bosses killed', c.bossKills],
      ['Points earned', c.pointsEarned],
      ['Barricades built', c.barricadesBuilt],
      ['Times turned', c.timesTurned],
      ['Shots fired', c.shotsFired],
    ];
    $id('stats-totals').innerHTML = `<div class="stats-card-head"><span class="stats-card-title">Lifetime totals</span><span class="stats-card-note">All modes</span></div>
      <div class="stats-totals-grid">${totalTiles
        .map(
          ([label, value]) => `<div class="stats-total" data-total="${esc(label.toLowerCase().replace(/[^a-z]+/g, '-'))}">
            <b>${fmtNum(value)}</b><small>${esc(label)}</small>
          </div>`
        )
        .join('')}</div>`;

    const mapRows = MAP_LIST.map((m) => {
      const count = Number(c.runsByMap[m.id]) || 0;
      const wins = count > 0 ? Math.min(count, Number(c.winsByMap?.[m.id]) || 0) : 0;
      return { id: m.id, name: m.name, count, wins };
    });
    const diffRows = Object.values(DIFFICULTIES).map((d) => ({
      id: d.id,
      name: d.name,
      count: Number(c.runsByDifficulty[d.id]) || 0,
    }));
    const mapRunsTotal = mapRows.reduce((sum, row) => sum + row.count, 0);
    $id('stats-map-breakdown').innerHTML = this.statsMapBreakdownCard('Maps', `${fmtNum(mapRunsTotal)} run${mapRunsTotal === 1 ? '' : 's'}`, mapRows);
    $id('stats-diff-breakdown').innerHTML = this.statsBreakdownCard('difficulty', 'Difficulty', 'By runs', diffRows);

    const weatherBreakdownRows = WEATHER_ORDER.map((id) => {
      const def = WEATHERS[id];
      const runs = Number(c.weatherRuns?.[id]) || 0;
      const wins = runs > 0 ? Math.min(runs, Number(c.weatherWins?.[id]) || 0) : 0;
      const winRate = runs > 0 ? Math.round((wins / runs) * 100) : 0;
      return { id, name: def?.name || id, runs, wins, winRate };
    });
    const weatherRunsTotal = weatherBreakdownRows.reduce((sum, row) => sum + row.runs, 0);
    const weatherWinsTotal = weatherBreakdownRows.reduce((sum, row) => sum + row.wins, 0);
    $id('stats-weather-breakdown').innerHTML = `<div class="stats-card-head"><span class="stats-card-title">Weather breakdown</span><span class="stats-card-note">${fmtNum(weatherRunsTotal)} run${weatherRunsTotal === 1 ? '' : 's'} · ${fmtNum(weatherWinsTotal)} win${weatherWinsTotal === 1 ? '' : 's'}</span></div>
      <div class="stats-weather-table">
        <div class="stats-weather-head"><span>Weather</span><span>Runs</span><span>Wins</span><span>Win rate</span></div>
        ${weatherBreakdownRows
          .map(
            (row) => `<div class="stats-weather-row" data-weather="${esc(row.id)}" data-runs="${row.runs}" data-wins="${row.wins}" data-win-rate="${row.winRate}" title="${esc(`${row.name} — ${fmtNum(row.runs)} run${row.runs === 1 ? '' : 's'}, ${fmtNum(row.wins)} win${row.wins === 1 ? '' : 's'}, ${row.winRate}% win rate`)}">
              <span class="stats-weather-name">${esc(row.name)}</span>
              <b class="stats-weather-runs">${fmtNum(row.runs)}</b>
              <b class="stats-weather-wins">${fmtNum(row.wins)}</b>
              <b class="stats-weather-rate">${row.winRate}%</b>
              <div class="stats-bar-track stats-weather-bar"><div class="stats-bar-fill" style="width:${row.winRate}%"></div></div>
            </div>`
          )
          .join('')}
      </div>`;

    const frontRows = WEATHER_ORDER.map((id) => {
      const def = WEATHERS[id];
      return { id, name: def?.name || id, waves: Math.max(0, Math.floor(Number(c.weatherFrontWaves?.[id]) || 0)) };
    });
    const frontTotal = frontRows.reduce((sum, row) => sum + row.waves, 0);
    $id('stats-weather-fronts').innerHTML = `<div class="stats-card-head"><span class="stats-card-title">Weather fronts</span><span class="stats-card-note">${fmtNum(frontTotal)} wave${frontTotal === 1 ? '' : 's'} · Endless Horde</span></div>
      <div class="stats-front-table">
        <div class="stats-front-head"><span>Front</span><span>Waves</span><span>Share</span></div>
        ${frontRows
          .map((row) => {
            const share = frontTotal > 0 ? Math.round((row.waves / frontTotal) * 100) : 0;
            return `<div class="stats-front-row" data-weather="${esc(row.id)}" data-waves="${row.waves}" data-share="${share}" title="${esc(`${row.name} — ${fmtNum(row.waves)} wave${row.waves === 1 ? '' : 's'}, ${share}% of Endless front waves`)}">
              <span class="stats-front-name">${esc(row.name)}</span>
              <b class="stats-front-waves">${fmtNum(row.waves)}</b>
              <b class="stats-front-share">${share}%</b>
              <div class="stats-bar-track stats-front-bar"><div class="stats-bar-fill" style="width:${share}%"></div></div>
            </div>`;
          })
          .join('')}
      </div>`;

    const bossRows = Object.values(BOSSES).map((def) => ({
      id: def.id,
      name: def.name || def.id,
      kills: Math.max(0, Math.floor(Number(c.bossKillsByBoss?.[def.id]) || 0)),
    }));
    const bossKillsTotal = bossRows.reduce((sum, row) => sum + row.kills, 0);
    $id('stats-bosses').innerHTML = `<div class="stats-card-head"><span class="stats-card-title">Bosses</span><span class="stats-card-note">${fmtNum(bossKillsTotal)} kill${bossKillsTotal === 1 ? '' : 's'} · All modes</span></div>
      <div class="stats-boss-table">
        <div class="stats-boss-head"><span>Boss</span><span>Kills</span><span>Share</span></div>
        ${bossRows
          .map((row) => {
            const share = bossKillsTotal > 0 ? Math.round((row.kills / bossKillsTotal) * 100) : 0;
            return `<div class="stats-boss-row" data-boss="${esc(row.id)}" data-kills="${row.kills}" data-share="${share}" title="${esc(`${row.name} — ${fmtNum(row.kills)} kill${row.kills === 1 ? '' : 's'}, ${share}% of all boss kills`)}">
              <span class="stats-boss-name">${esc(row.name)}</span>
              <b class="stats-boss-kills">${fmtNum(row.kills)}</b>
              <b class="stats-boss-share">${share}%</b>
              <div class="stats-bar-track stats-boss-bar"><div class="stats-bar-fill" style="width:${share}%"></div></div>
            </div>`;
          })
          .join('')}
      </div>`;

    const weaponRows = Object.values(WEAPONS).filter((def) => def && def.id).map((def) => ({
      id: def.id,
      name: def.name || def.id,
      kills: Math.max(0, Math.floor(Number(c.killsByWeapon?.[def.id]) || 0)),
    }));
    const weaponKillsTotal = weaponRows.reduce((sum, row) => sum + row.kills, 0);
    $id('stats-weapons').innerHTML = `<div class="stats-card-head"><span class="stats-card-title">Weapons</span><span class="stats-card-note">${fmtNum(weaponKillsTotal)} kill${weaponKillsTotal === 1 ? '' : 's'} · All modes</span></div>
      <div class="stats-weapon-table">
        <div class="stats-weapon-head"><span>Weapon</span><span>Kills</span><span>Share</span></div>
        ${weaponRows
          .map((row) => {
            const share = weaponKillsTotal > 0 ? Math.round((row.kills / weaponKillsTotal) * 100) : 0;
            return `<div class="stats-weapon-row" data-weapon="${esc(row.id)}" data-kills="${row.kills}" data-share="${share}" title="${esc(`${row.name} — ${fmtNum(row.kills)} kill${row.kills === 1 ? '' : 's'}, ${share}% of all weapon kills`)}">
              <span class="stats-weapon-name">${esc(row.name)}</span>
              <b class="stats-weapon-kills">${fmtNum(row.kills)}</b>
              <b class="stats-weapon-share">${share}%</b>
              <div class="stats-bar-track stats-weapon-bar"><div class="stats-bar-fill" style="width:${share}%"></div></div>
            </div>`;
          })
          .join('')}
      </div>`;

    const coopRuns = Math.max(0, Math.floor(Number(c.coopRuns) || 0));
    const coopWins = Math.min(coopRuns, Math.max(0, Math.floor(Number(c.coopWins) || 0)));
    const coopRevives = Math.max(0, Math.floor(Number(c.coopRevives) || 0));
    const coopWinRate = coopRuns > 0 ? Math.round((coopWins / coopRuns) * 100) : 0;
    $id('stats-coop').innerHTML = `<div class="stats-card-head"><span class="stats-card-title">Co-op</span><span class="stats-card-note">${fmtNum(coopRuns)} run${coopRuns === 1 ? '' : 's'} · ${fmtNum(coopWins)} win${coopWins === 1 ? '' : 's'}</span></div>
      <div class="stats-coop-grid" data-coop-runs="${coopRuns}" data-coop-wins="${coopWins}" data-coop-win-rate="${coopWinRate}" data-coop-revives="${coopRevives}">
        <div class="stats-coop-stat" data-coop="runs"><b>${fmtNum(coopRuns)}</b><small>Runs</small></div>
        <div class="stats-coop-stat" data-coop="wins"><b>${fmtNum(coopWins)}</b><small>Wins</small></div>
        <div class="stats-coop-stat" data-coop="win-rate"><b>${coopWinRate}%</b><small>Win rate</small></div>
        <div class="stats-coop-stat" data-coop="revives"><b>${fmtNum(coopRevives)}</b><small>Revives</small></div>
      </div>`;

    const roleFav = this.statsFavourite(c.rolePlays, ROLE_ORDER, ROLES);
    const mutFav = this.statsFavourite(c.mutatorRuns, MUTATOR_ORDER, MUTATORS);
    const wxFav = this.statsFavourite(c.weatherRuns, WEATHER_ORDER, WEATHERS);
    const weaponFav = this.statsFavourite(c.killsByWeapon, Object.keys(WEAPONS), WEAPONS);
    const enemyDefs = [];
    const seenEnemy = new Set();
    for (const id of BESTIARY_ORDER) {
      if (!ZOMBIES[id]) continue;
      enemyDefs.push({ id, name: ZOMBIES[id].name });
      seenEnemy.add(id);
    }
    for (const id of Object.keys(BOSSES)) {
      if (!BOSSES[id] || seenEnemy.has(id)) continue;
      enemyDefs.push({ id, name: BOSSES[id].name });
      seenEnemy.add(id);
    }
    for (const id of Object.keys(c.killsByType || {})) {
      if (seenEnemy.has(id)) continue;
      enemyDefs.push({ id, name: id === 'turned' ? 'Turned Survivor' : id });
      seenEnemy.add(id);
    }
    const enemyRows = enemyDefs
      .map((e) => ({ ...e, count: Number(c.killsByType?.[e.id]) || 0 }))
      .filter((e) => e.count > 0)
      .sort((a, b) => b.count - a.count);
    const enemyTotal = enemyRows.reduce((sum, e) => sum + e.count, 0);
    const enemyHtml = enemyRows.length
      ? enemyRows
          .map((e) => {
            const pct = enemyTotal > 0 ? Math.round((e.count / enemyTotal) * 100) : 0;
            return `<div class="stats-enemy-row" data-enemy="${esc(e.id)}">
              <div class="stats-breakdown-top"><span class="stats-breakdown-name">${esc(e.name)}</span><span class="stats-breakdown-val">${fmtNum(e.count)} <small>${pct}%</small></span></div>
              <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${pct}%"></div></div>
            </div>`;
          })
          .join('')
      : '<div class="stats-empty">No enemy kills recorded yet.</div>';
    const eliteTotal = Number(c.eliteKills) || 0;
    const eliteRows = ELITE_AFFIX_ORDER.map((id) => ({
      id,
      name: ELITE_AFFIXES[id]?.name || id,
      count: Number(c.eliteKillsByAffix?.[id]) || 0,
    })).filter((row) => row.count > 0);
    const eliteHtml =
      eliteTotal > 0 || eliteRows.length
        ? `<div class="stats-card-head stats-enemy-head"><span class="stats-card-title">Elite kills</span><span class="stats-card-note">${fmtNum(eliteTotal || eliteRows.reduce((s, r) => s + r.count, 0))} elite${(eliteTotal || eliteRows.reduce((s, r) => s + r.count, 0)) === 1 ? '' : 's'}</span></div>
          ${eliteRows
            .map((e) => {
              const pct = eliteTotal > 0 ? Math.round((e.count / eliteTotal) * 100) : 0;
              return `<div class="stats-enemy-row stats-elite-row" data-enemy="elite_${esc(e.id)}" data-elite="${esc(e.id)}">
                <div class="stats-breakdown-top"><span class="stats-breakdown-name">${esc(e.name)} Elite</span><span class="stats-breakdown-val">${fmtNum(e.count)} <small>${pct}%</small></span></div>
                <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${pct}%"></div></div>
              </div>`;
            })
            .join('')}`
        : '';

    $id('stats-favourites').innerHTML = `<div class="stats-card-head"><span class="stats-card-title">Favourites</span><span class="stats-card-note">Lifetime picks</span></div>
      ${this.statsFavCard('role', 'Favourite role', roleFav, 'No role runs yet', 'run', 'of role runs')}
      ${this.statsFavCard('mutator', 'Favourite mutator', mutFav, 'No mutator runs yet', 'pick', 'of mutator picks')}
      ${this.statsFavCard('weather', 'Favourite weather', wxFav, 'No weather runs yet', 'run', 'of all runs')}
      ${this.statsFavCard('weapon', 'Favourite weapon', weaponFav, 'No weapon kills yet', 'kill', 'of all weapon kills')}
      <div class="stats-card-head stats-enemy-head"><span class="stats-card-title">Enemy breakdown</span><span class="stats-card-note">${fmtNum(enemyTotal)} kill${enemyTotal === 1 ? '' : 's'}</span></div>
      ${enemyHtml}
      ${eliteHtml}`;
  }

  statsModeCard(id, name, runs, wins, pct, caption, bestText) {
    return `<div class="stats-mode-card hud-card" data-mode="${id}">
      <div class="stats-mode-head">
        <div class="stats-mode-name">${esc(name)}</div>
        <div class="stats-mode-runs">${fmtNum(runs)} run${runs === 1 ? '' : 's'} · ${fmtNum(wins)} win${wins === 1 ? '' : 's'}</div>
      </div>
      <div class="stats-progress-track" role="progressbar" aria-label="${esc(name)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.max(0, Math.min(100, pct))}">
        <div class="stats-progress-fill" style="width:${Math.max(0, Math.min(100, pct))}%"></div>
      </div>
      <div class="stats-progress-label">${esc(caption)}</div>
      <div class="stats-mode-best"><small>Best record</small><b>${esc(bestText)}</b></div>
    </div>`;
  }

  // ================= Training Range =================
  initTraining() {
    $id('btn-training').addEventListener('click', () => {
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.openTraining();
    });
    $id('training-back').addEventListener('click', () => this.closeTraining());
    $id('training-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-training-tab]');
      if (!btn) return;
      this.app.audio.uiClick();
      this.setTrainingTab(btn.dataset.trainingTab);
    });
    $id('training-list').addEventListener('click', (e) => {
      const card = e.target.closest('[data-training-kind]');
      if (!card) return;
      this.selectTrainingItem(card.dataset.trainingKind, card.dataset.trainingId);
    });
    $id('training-affix-picker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-training-affix]');
      if (!btn || btn.disabled) return;
      this.selectTrainingItem('affix', btn.dataset.trainingAffix);
    });
    $id('training-motion').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-training-motion]');
      if (!btn) return;
      this.selectTrainingItem('motion', btn.dataset.trainingMotion);
    });
    $id('training-resilience').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-training-resilience]');
      if (!btn) return;
      this.selectTrainingItem('resilience', btn.dataset.trainingResilience);
    });
    $id('training-reset-target').addEventListener('click', () => {
      if (!this.training) return;
      this.app.audio.uiClick();
      this.training.resetTarget();
    });
    $id('training-respawn').addEventListener('click', () => {
      if (!this.training) return;
      this.app.audio.uiClick();
      this.training.respawnTarget();
    });
    $id('training-reset-stats').addEventListener('click', () => {
      if (!this.training) return;
      this.app.audio.uiClick();
      this.training.resetStats();
    });
    $id('training-reset-range').addEventListener('click', () => {
      this.app.audio.ensure?.();
      this.app.audio.uiClick();
      this.resetTrainingRange();
    });
    $id('training-random-setup').addEventListener('click', () => {
      this.app.audio.ensure?.();
      this.app.audio.uiClick();
      this.randomTrainingSetup();
    });
    const trainingPresetInput = $id('training-preset-name');
    if (trainingPresetInput) {
      trainingPresetInput.addEventListener('input', () => {
        this._trainingPresetDraft = trainingPresetInput.value;
      });
      trainingPresetInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.saveTrainingPreset();
        }
      });
    }
    $id('training-preset-save').addEventListener('click', () => this.saveTrainingPreset());
    $id('training-preset-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-training-preset-action]');
      if (!btn) return;
      const id = btn.dataset.trainingPresetId || '';
      if (btn.dataset.trainingPresetAction === 'load') this.loadTrainingPreset(id);
      else if (btn.dataset.trainingPresetAction === 'delete') this.deleteTrainingPreset(id);
    });
    $id('training-heatmap-toggle').addEventListener('click', () => {
      if (!this.training) return;
      this.app.audio.ensure?.();
      this.app.audio.uiClick();
      this.training.toggleHeatmap();
      this.renderTraining();
    });
    $id('training-boss-preview-toggle').addEventListener('click', () => {
      if (!this.training || this.trainingTab === 'drills') return;
      if (!this.training.target || !this.training.target.isBoss) return;
      this.app.audio.ensure?.();
      this.app.audio.uiClick();
      this.training.toggleBossPreview();
      this.renderTraining();
    });
    $id('training-replay-transition').addEventListener('click', () => {
      if (!this.training || this.trainingTab !== 'weather') return;
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.training.replayWeatherTransition();
    });
    $id('training-drill-start').addEventListener('click', () => {
      if (!this.training || !this.training.drill) return;
      this.app.audio.ensure();
      this.app.audio.uiClick();
      this.training.startDrill();
      this.renderTraining();
    });
    $id('training-drill-reset').addEventListener('click', () => {
      if (!this.training || !this.training.drill) return;
      this.app.audio.uiClick();
      this.training.resetDrill();
    });
  }

  syncTrainingDrillMedals() {
    const newly = awardTrainingDrillMedals(this.profile);
    if (newly.length) saveProfile(this.profile);
    return newly;
  }

  openTraining() {
    this.app.audio.ensure();
    if (!this.training) {
      this.training = new TrainingRange($id('training-canvas'), {
        audio: this.app.audio,
        onStats: (stats) => this.updateTrainingStats(stats),
        onDrillComplete: (result) => this.recordTrainingDrillResult(result),
        onRandomDrillRoll: (roll) => this.applyRandomDrillRoll(roll),
      });
    }
    if (BOSSES[this.trainingState.targetId] || !ZOMBIES[this.trainingState.targetId] || !ELITE_AFFIXES[this.trainingState.targetAffix]) {
      this.trainingState.targetAffix = 'none';
    }
    this.trainingState.targetMotion = normalizeTargetMotion(this.trainingState.targetMotion);
    this.trainingState.targetResilience = TARGET_RESILIENCE[this.trainingState.targetResilience] ? this.trainingState.targetResilience : 'normal';
    this.training.setLoadout(this.trainingState, { reset: true });
    if (!TRAINING_DRILL_BY_ID[this.trainingDrillId]) this.trainingDrillId = TRAINING_DRILL_ORDER[0] || null;
    this.training.setDrillMode(this.trainingTab === 'drills' ? this.trainingDrillId : null);
    this.trainingState.targetMotion = normalizeTargetMotion(this.trainingState.targetMotion);
    this.training.setTargetMotion(this.trainingState.targetMotion);
    this.trainingState.weatherId = WEATHERS[this.trainingState.weatherId] ? this.trainingState.weatherId : 'clear';
    this.training.setWeather(this.trainingState.weatherId, { transition: false });
    this._trainingWeatherSig = null;
    this.syncTrainingDrillMedals();
    this.renderTraining();
    this.showScreen('training');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const el = $id('screen-training');
    if (el) el.scrollTop = 0;
    this.training.start();
  }

  closeTraining() {
    this.app.audio.uiClick();
    if (this.training) {
      this.training.stop();
      this.training.clearPracticeTracking();
      this.training.setHeatmapEnabled(false);
      this.training.setBossPreviewEnabled(false);
      this.training.setWeather('clear', { transition: false });
    }
    this.trainingState.weatherId = 'clear';
    this._trainingWeatherSig = null;
    this.renderTrainingDpsSparkline([]);
    this.renderTrainingShotLog([]);
    this.renderTrainingDamageBreakdown(null);
    this.updateTrainingHeatmapButton();
    this.updateTrainingBossPreviewButton();
    this.showScreen('title');
  }

  resetTrainingRange() {
    const state = this.trainingState;
    state.weaponId = 'battleaxe_pistol';
    state.roleId = 'assault';
    state.trinketIds = [];
    state.targetId = 'classic';
    state.targetAffix = 'none';
    state.targetResilience = 'normal';
    state.targetMotion = 'stationary';
    state.weatherId = 'clear';
    if (this.trainingTab === 'drills') {
      this.trainingTab = 'weapon';
      if (this.training) this.training.setDrillMode(null);
    }
    if (this.training) {
      this.training.setWeather('clear', { transition: false });
      this.training.setLoadout(state, { reset: true });
      this.training.setTargetMotion('stationary');
      this.training.setHeatmapEnabled(false);
      this.training.setBossPreviewEnabled(false);
      this.training.clearPracticeTracking();
    }
    this._trainingWeatherSig = null;
    this.renderTraining();
    this.toast('Range reset to defaults');
  }

  randomTrainingSetup() {
    const roll = rollTrainingSetup();
    const { weaponId, roleId, trinketIds, targetId, targetMotion, weatherId } = roll;
    const state = this.trainingState;
    state.weaponId = weaponId;
    state.roleId = roleId;
    state.trinketIds = trinketIds;
    state.targetId = targetId;
    if (!ZOMBIES[targetId] || !ELITE_AFFIXES[state.targetAffix]) state.targetAffix = 'none';
    state.targetMotion = targetMotion;
    state.weatherId = weatherId;
    if (this.training) {
      this.training.setLoadout(state, { reset: true });
      this.training.setWeather(weatherId);
      this.training.setTargetMotion(targetMotion);
    }
    this.renderTraining();
    return roll;
  }

  applyRandomDrillRoll(roll) {
    if (!roll) return;
    const state = this.trainingState;
    state.weaponId = WEAPONS[roll.weaponId] ? roll.weaponId : state.weaponId;
    state.roleId = ROLES[roll.roleId] ? roll.roleId : state.roleId;
    state.trinketIds = Array.isArray(roll.trinketIds) ? roll.trinketIds.filter((id) => TRINKETS[id]).slice(0, MAX_TRINKETS_IN_RUN) : [];
    state.targetMotion = normalizeTargetMotion(roll.targetMotion);
    state.weatherId = WEATHERS[roll.weatherId] ? roll.weatherId : 'clear';
    state.targetAffix = 'none';
    this.renderTraining();
  }

  trainingPresets() {
    return Array.isArray(this.profile.trainingPresets) ? this.profile.trainingPresets.slice(0, 3) : [];
  }

  trainingPresetMeta(p) {
    const weapon = WEAPONS[p.weaponId]?.name || '—';
    const role = ROLES[p.roleId]?.name || '—';
    const target = (BOSSES[p.targetId] || ZOMBIES[p.targetId])?.name || '—';
    const affix = ZOMBIES[p.targetId] && ELITE_AFFIXES[p.targetAffix] ? ELITE_AFFIXES[p.targetAffix].name : '';
    const trinkets = (Array.isArray(p.trinketIds) ? p.trinketIds : []).map((id) => TRINKETS[id]?.name).filter(Boolean);
    const motion = targetMotionLabel(p.targetMotion);
    const weather = WEATHERS[p.weatherId]?.name || 'Clear';
    return `${weapon} · ${role} · ${trinkets.length ? trinkets.join(', ') : 'No trinkets'} · ${affix ? `${affix} ` : ''}${target} · ${motion} · ${weather}`;
  }

  renderTrainingPresets() {
    const presets = this.trainingPresets();
    const full = presets.length >= 3;
    const countEl = $id('training-preset-count');
    if (countEl) countEl.textContent = `${presets.length} / 3`;
    const input = $id('training-preset-name');
    if (input && this._trainingPresetDraft != null && input.value !== this._trainingPresetDraft) input.value = this._trainingPresetDraft;
    const saveBtn = $id('training-preset-save');
    if (saveBtn) saveBtn.disabled = full;
    const listEl = $id('training-preset-list');
    if (!listEl) return;
    if (!presets.length) {
      listEl.innerHTML = '<div class="training-preset-empty">Save up to 3 range loadouts.</div>';
      return;
    }
    listEl.innerHTML = presets
      .map(
        (p) => `<div class="training-preset-row" data-training-preset="${esc(p.id)}">
          <span class="training-preset-name" title="${esc(this.trainingPresetMeta(p))}">${esc(p.name)}</span>
          <button class="btn tiny training-preset-load" data-training-preset-action="load" data-training-preset-id="${esc(p.id)}" type="button" title="${esc(`Load ${p.name}`)}">LOAD</button>
          <button class="btn tiny training-preset-del" data-training-preset-action="delete" data-training-preset-id="${esc(p.id)}" type="button" title="${esc(`Delete ${p.name}`)}" aria-label="${esc(`Delete training preset ${p.name}`)}">DELETE</button>
        </div>`
      )
      .join('');
  }

  saveTrainingPreset() {
    const input = $id('training-preset-name');
    const raw = input ? input.value : this._trainingPresetDraft || '';
    const name = String(raw || '').trim().slice(0, 24);
    if (!name) {
      this.app.audio.deny?.();
      this.toast('Name the preset first', 'bad');
      return;
    }
    const presets = this.trainingPresets();
    if (presets.length >= 3) {
      this.app.audio.deny?.();
      this.toast('Preset slots full — delete one first', 'bad');
      return;
    }
    const state = this.trainingState;
    const targetId = BOSSES[state.targetId] || ZOMBIES[state.targetId] ? state.targetId : 'classic';
    const preset = {
      id: `training_preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      weaponId: WEAPONS[state.weaponId] ? state.weaponId : 'battleaxe_pistol',
      roleId: ROLES[state.roleId] ? state.roleId : 'assault',
      trinketIds: (Array.isArray(state.trinketIds) ? state.trinketIds : [])
        .filter((id) => TRINKETS[id])
        .slice(0, MAX_TRINKETS_IN_RUN),
      targetId,
      targetAffix: ZOMBIES[targetId] && ELITE_AFFIXES[state.targetAffix] ? state.targetAffix : 'none',
      targetMotion: normalizeTargetMotion(state.targetMotion),
      weatherId: WEATHERS[state.weatherId] ? state.weatherId : 'clear',
    };
    this.profile.trainingPresets = [...presets, preset];
    saveProfile(this.profile);
    this._trainingPresetDraft = '';
    if (input) input.value = '';
    this.app.audio.uiClick();
    this.renderTrainingPresets();
    this.toast(`Range preset saved: ${name}`);
  }

  loadTrainingPreset(id) {
    const preset = this.trainingPresets().find((p) => p && p.id === id);
    if (!preset) return;
    const state = this.trainingState;
    const targetId = BOSSES[preset.targetId] || ZOMBIES[preset.targetId] ? preset.targetId : state.targetId;
    const next = {
      weaponId: WEAPONS[preset.weaponId] ? preset.weaponId : state.weaponId,
      roleId: ROLES[preset.roleId] ? preset.roleId : state.roleId,
      trinketIds: (Array.isArray(preset.trinketIds) ? preset.trinketIds : [])
        .filter((id) => TRINKETS[id])
        .slice(0, MAX_TRINKETS_IN_RUN),
      targetId,
      targetAffix: ZOMBIES[targetId] && ELITE_AFFIXES[preset.targetAffix] ? preset.targetAffix : 'none',
      targetMotion: normalizeTargetMotion(preset.targetMotion),
      weatherId: WEATHERS[preset.weatherId] ? preset.weatherId : 'clear',
    };
    Object.assign(state, next);
    this.app.audio.ensure?.();
    this.app.audio.uiClick();
    if (this.training) {
      this.training.setLoadout(state, { reset: true });
      this.training.setWeather(state.weatherId);
      this.training.setTargetMotion(state.targetMotion);
    }
    this.renderTraining();
    this.toast(`Range preset loaded: ${preset.name}`);
  }

  deleteTrainingPreset(id) {
    const presets = this.trainingPresets();
    const preset = presets.find((p) => p && p.id === id);
    if (!preset) return;
    this.profile.trainingPresets = presets.filter((p) => p && p.id !== id);
    saveProfile(this.profile);
    this.app.audio.uiClick();
    this.renderTrainingPresets();
    this.toast(`Range preset deleted: ${preset.name}`);
  }

  setTrainingTab(tab) {
    if (!TRAINING_TABS.includes(tab)) tab = 'weapon';
    const prev = this.trainingTab;
    this.trainingTab = tab;
    if (this.training) {
      if (tab === 'drills') {
        if (!TRAINING_DRILL_BY_ID[this.trainingDrillId]) this.trainingDrillId = TRAINING_DRILL_ORDER[0] || null;
        if (prev !== 'drills' || !this.training.drill || this.training.drill.def.id !== this.trainingDrillId) {
          this.training.setDrillMode(this.trainingDrillId);
        }
      } else if (prev === 'drills' || this.training.drill) {
        this.training.setDrillMode(null);
      }
    }
    this.renderTraining();
  }

  selectTrainingItem(kind, id) {
    const state = this.trainingState;
    if (kind === 'affix') {
      const next = id === 'none' ? 'none' : ELITE_AFFIXES[id] ? id : null;
      if (!next || !ZOMBIES[state.targetId] || BOSSES[state.targetId] || state.targetAffix === next) return;
      this.app.audio.uiClick();
      state.targetAffix = next;
      if (this.training) this.training.setLoadout(state);
      this.renderTraining();
      return;
    }
    if (kind === 'drill') {
      if (!TRAINING_DRILL_BY_ID[id] || this.trainingDrillId === id) return;
      this.app.audio.uiClick();
      this.trainingDrillId = id;
      if (this.training) this.training.setDrillMode(id);
      this.renderTraining();
      return;
    }
    if (kind === 'weapon') {
      if (!WEAPONS[id] || state.weaponId === id) return;
      this.app.audio.uiClick();
      state.weaponId = id;
    } else if (kind === 'role') {
      if (!ROLES[id] || state.roleId === id) return;
      this.app.audio.uiClick();
      state.roleId = id;
    } else if (kind === 'trinket') {
      if (!TRINKETS[id]) return;
      const list = Array.isArray(state.trinketIds) ? [...state.trinketIds] : [];
      const idx = list.indexOf(id);
      if (idx >= 0) {
        list.splice(idx, 1);
        this.app.audio.uiClick();
      } else if (list.length >= MAX_TRINKETS_IN_RUN) {
        this.app.audio.deny?.();
        return;
      } else {
        list.push(id);
        this.app.audio.uiClick();
      }
      state.trinketIds = list;
    } else if (kind === 'target') {
      if (!(ZOMBIES[id] || BOSSES[id]) || state.targetId === id) return;
      this.app.audio.uiClick();
      state.targetId = id;
      if (BOSSES[id]) state.targetAffix = 'none';
    } else if (kind === 'motion') {
      if (!TARGET_MOTION_IDS.includes(id) || state.targetMotion === id) return;
      this.app.audio.uiClick();
      state.targetMotion = id;
      if (this.training) this.training.setTargetMotion(id);
      this.renderTraining();
      return;
    } else if (kind === 'resilience') {
      if (!TARGET_RESILIENCE[id] || state.targetResilience === id) return;
      this.app.audio.uiClick();
      state.targetResilience = id;
      if (this.training) this.training.setLoadout(state);
      this.renderTraining();
      return;
    } else if (kind === 'weather') {
      if (!WEATHERS[id] || state.weatherId === id) return;
      this.app.audio.ensure();
      this.app.audio.uiClick();
      state.weatherId = id;
      if (this.training) this.training.setWeather(id);
      this.renderTraining();
      return;
    } else {
      return;
    }
    if (this.training) this.training.setLoadout(state);
    this.renderTraining();
  }

  trainingAffixPickerHtml() {
    const state = this.trainingState;
    const bossSelected = !!BOSSES[state.targetId];
    const current = bossSelected ? 'none' : ELITE_AFFIXES[state.targetAffix] ? state.targetAffix : 'none';
    const options = [
      { id: 'none', name: 'None', desc: 'No affix — standard practice target.' },
      ...ELITE_AFFIX_ORDER.map((id) => ELITE_AFFIXES[id]).filter(Boolean),
    ];
    const buttons = options
      .map((a) => {
        const active = current === a.id;
        const cls = `training-affix-btn${active ? ' active' : ''}${a.id !== 'none' ? ` affix-${a.id}` : ''}`;
        return `<button class="${cls}" data-training-affix="${esc(a.id)}" type="button" aria-pressed="${active ? 'true' : 'false'}" title="${esc(a.desc)}"${bossSelected ? ' disabled' : ''}>${esc(a.name)}</button>`;
      })
      .join('');
    return `<div class="training-affix-head"><span class="section-label">Target Affix</span><small>${esc(bossSelected ? 'Bosses have no affix.' : 'Ordinary zombies only.')}</small></div><div class="training-affix-tabs" role="group" aria-label="Target affix">${buttons}</div>`;
  }

  trainingCard({ kind, id, name, meta, iconHtml, lineIcon, selected, badge }) {
    return `<button class="training-card${selected ? ' selected' : ''}" data-training-kind="${esc(kind)}" data-training-id="${esc(id)}" type="button" aria-pressed="${selected ? 'true' : 'false'}">
      <span class="training-card-icon ${lineIcon ? 'line' : 'fill'}">${iconHtml}</span>
      <span class="training-card-body">
        <span class="training-card-name">${esc(name)}${badge ? ` <em>${esc(badge)}</em>` : ''}</span>
        <small>${esc(meta)}</small>
      </span>
      ${selected ? '<span class="training-card-check" aria-hidden="true">✓</span>' : ''}
    </button>`;
  }

  trainingListHtml() {
    const state = this.trainingState;
    if (this.trainingTab === 'weather') {
      return WEATHER_ORDER.map((id) => {
        const wx = WEATHERS[id];
        if (!wx) return '';
        return this.trainingCard({
          kind: 'weather',
          id,
          name: wx.name,
          meta: wx.effect,
          iconHtml: iconSvg(WEATHER_ICON_NAMES[id] || 'weather-clear'),
          selected: state.weatherId === id,
          badge: state.weatherId === id ? 'PREVIEW' : '',
        });
      }).join('');
    }
    if (this.trainingTab === 'drills') {
      return TRAINING_DRILL_ORDER.map((id) => {
        const def = TRAINING_DRILL_BY_ID[id];
        if (!def) return '';
        const selected = this.trainingDrillId === id;
        const best = this.trainingDrillBestLabel(def);
        const medalDef = def.medalId ? MEDALS[def.medalId] : null;
        const medalEarned = !!(medalDef && ((this.profile.medals && this.profile.medals[def.medalId]) || 0) > 0);
        const badge = medalEarned
          ? `<span class="training-drill-medal-badge" data-drill-medal="${esc(def.medalId)}" title="${esc(`${medalDef.name} medal earned`)}" aria-label="${esc(`${medalDef.name} medal earned`)}">${this.medalRibbonSvg()}<span>Medal</span></span>`
          : '';
        return `<button class="training-card training-drill-card${selected ? ' selected' : ''}" data-training-kind="drill" data-training-id="${esc(id)}" type="button" aria-pressed="${selected ? 'true' : 'false'}">
          <span class="training-card-icon">${iconSvg(def.icon)}</span>
          <span class="training-card-body">
            <span class="training-card-name">${esc(def.name)} <em>${def.metric === 'time' ? 'FASTEST TIME' : 'BEST SCORE'}</em></span>
            <small>${esc(def.description)}</small>
            <span class="training-drill-card-best">Best <b>${esc(best)}</b></span>
            ${badge}
          </span>
          ${selected ? '<span class="training-card-check" aria-hidden="true">✓</span>' : ''}
        </button>`;
      }).join('');
    }
    if (this.trainingTab === 'role') {
      return ROLE_ORDER.map((id) => {
        const role = ROLES[id];
        if (!role) return '';
        return this.trainingCard({
          kind: 'role',
          id,
          name: role.name,
          meta: role.desc,
          iconHtml: iconSvg(TRAINING_ROLE_ICONS[id] || 'shield'),
          selected: state.roleId === id,
        });
      }).join('');
    }
    if (this.trainingTab === 'trinket') {
      return Object.keys(TRINKETS)
        .map((id) => {
          const tr = TRINKETS[id];
          if (!tr) return '';
          return this.trainingCard({
            kind: 'trinket',
            id,
            name: tr.name,
            meta: tr.desc,
            iconHtml: iconSvg(TRAINING_TRINKET_ICONS[id] || 'trinket'),
            selected: state.trinketIds.includes(id),
            badge: state.trinketIds.includes(id) ? 'EQUIPPED' : '',
          });
        })
        .join('');
    }
    if (this.trainingTab === 'target') {
      const enemyIds = BESTIARY_ORDER.filter((id) => ZOMBIES[id]);
      const bossIds = Object.keys(BOSSES);
      return [...enemyIds, ...bossIds]
        .map((id) => {
          const isBoss = !!BOSSES[id];
          const def = isBoss ? BOSSES[id] : ZOMBIES[id];
          if (!def) return '';
          const meta = isBoss ? `${def.title || 'Boss'} · HP ${def.hp}` : `HP ${def.hp} · Speed ${def.speed}`;
          return this.trainingCard({
            kind: 'target',
            id,
            name: def.name,
            meta,
            iconHtml: codexIconSvg('enemies', id),
            lineIcon: true,
            selected: state.targetId === id,
            badge: isBoss ? 'BOSS' : 'ENEMY',
          });
        })
        .join('');
    }
    const baseIds = Object.keys(WEAPONS).filter((id) => !WEAPONS[id].isVariant);
    const variantIds = WEAPON_VARIANT_ORDER.filter((id) => WEAPONS[id]);
    return [...baseIds, ...variantIds]
      .map((id) => {
        const w = WEAPONS[id];
        if (!w) return '';
        const meta =
          w.class === 'melee'
            ? w.chainsaw
              ? `Melee · DMG ${w.dmg}/tick · Heat ${w.heatMax} · Range ${w.range}`
              : `Melee · DMG ${w.dmg} · Range ${w.range}`
            : w.flame
              ? `Flame · DMG ${w.dmg}/tick · Cone ${w.range} · Clip ${w.clip}`
              : `Firearm · DMG ${w.dmg}${w.pellets > 1 ? `×${w.pellets}` : ''} · Clip ${w.clip}`;
        return this.trainingCard({
          kind: 'weapon',
          id,
          name: w.name,
          meta,
          iconHtml: iconSvg(w.icon),
          selected: state.weaponId === id,
          badge: w.isVariant ? 'CRAFTED' : '',
        });
      })
      .join('');
  }

  trainingLoadoutHtml() {
    const state = this.trainingState;
    const w = WEAPONS[state.weaponId] || WEAPONS.battleaxe_pistol;
    const role = ROLES[state.roleId] || ROLES.assault;
    const drillDef = this.trainingTab === 'drills' ? TRAINING_DRILL_BY_ID[this.trainingDrillId] : null;
    let targetName;
    let targetMeta;
    let targetAffix = null;
    if (drillDef) {
      if (drillDef.mode === 'swarm') {
        targetName = 'Scripted swarm';
        targetMeta = `${drillDef.targetCount} targets · ${drillDef.timeLimit}s · ${drillDef.reloadLimit} reloads`;
      } else {
        const targetDef = BOSSES[drillDef.targetId] || ZOMBIES[drillDef.targetId] || ZOMBIES.classic;
        targetName = targetDef.name;
        targetMeta = BOSSES[drillDef.targetId] ? `${targetDef.title || 'Boss'} · HP ${targetDef.hp}` : `Enemy · HP ${targetDef.hp}`;
      }
    } else {
      const targetDef = BOSSES[state.targetId] || ZOMBIES[state.targetId] || ZOMBIES.classic;
      const isBoss = !!BOSSES[state.targetId];
      const resilience = targetResilienceDef(state.targetResilience);
      const scaledHp = scaledPracticeHp(targetDef.hp, state.targetResilience);
      targetAffix = !isBoss && ZOMBIES[state.targetId] && ELITE_AFFIXES[state.targetAffix] ? ELITE_AFFIXES[state.targetAffix] : null;
      targetName = targetAffix ? `${targetAffix.name} ${targetDef.name}` : targetDef.name;
      targetMeta = isBoss
        ? `${targetDef.title || 'Boss'} · HP ${scaledHp} · ${resilience.name} resilience`
        : `Enemy · HP ${scaledHp} · ${resilience.name} resilience`;
      if (targetAffix) targetMeta += ` · ${targetAffix.desc}`;
    }
    const trinketNames = state.trinketIds.map((id) => TRINKETS[id]?.name).filter(Boolean);
    const weatherDef = WEATHERS[state.weatherId] || WEATHERS.clear;
    const weaponMeta =
      w.class === 'melee'
        ? w.chainsaw
          ? `Melee · DMG ${w.dmg}/tick · Heat ${w.heatMax} · Cooldown ${w.chainsawCooldown}s`
          : `Melee · DMG ${w.dmg} · Range ${w.range}`
        : w.flame
          ? `Flame · DMG ${w.dmg}/tick · Cone ${w.range} · Clip ${w.clip} · Burn ${w.flameBurnTime}s`
          : `Firearm · DMG ${w.dmg}${w.pellets > 1 ? `×${w.pellets}` : ''} · Clip ${w.clip}`;
    return `<div class="training-loadout-row">
        <span>Weapon</span>
        <b>${esc(w.name)}${w.isVariant ? ' <em>CRAFTED</em>' : ''}</b>
        <small>${esc(weaponMeta)}</small>
      </div>
      <div class="training-loadout-row">
        <span>Role</span>
        <b>${esc(role.name)}</b>
        <small>${esc(role.desc)}</small>
      </div>
      <div class="training-loadout-row">
        <span>Trinkets</span>
        <b>${esc(trinketNames.length ? trinketNames.join(', ') : 'None')}</b>
        <small>${esc(`${state.trinketIds.length} / ${MAX_TRINKETS_IN_RUN} equipped`)}</small>
      </div>
      <div class="training-loadout-row">
        <span>${drillDef ? 'Drill target' : 'Target'}</span>
        <b>${esc(targetName)}${targetAffix ? ' <em>AFFIX</em>' : ''}</b>
        <small>${esc(targetMeta)}</small>
      </div>
      <div class="training-loadout-row">
        <span>Weather</span>
        <b>${esc(weatherDef.name)}${state.weatherId !== 'clear' ? ' <em>PREVIEW</em>' : ''}</b>
        <small>${esc(state.weatherId === 'clear' ? 'Clear conditions — no weather modifiers.' : `${weatherDef.desc} ${weatherDef.effectDesc}`)}</small>
      </div>`;
  }

  formatDrillTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const rest = s - m * 60;
    return `${m}:${rest.toFixed(1).padStart(4, '0')}`;
  }

  trainingDrillBestLabel(def) {
    if (!def) return '—';
    const rec = this.profile?.trainingDrills && typeof this.profile.trainingDrills === 'object' ? this.profile.trainingDrills[def.id] : null;
    if (def.metric === 'time') {
      const time = Number(rec?.time);
      return Number.isFinite(time) && time > 0 ? this.formatDrillTime(time) : '—';
    }
    const score = Number(rec?.score);
    return Number.isFinite(score) && score >= 0 ? `${Math.floor(score)} / ${def.targetCount}` : '—';
  }

  recordTrainingDrillAttempt(def, result) {
    if (!def || !result) return null;
    const history =
      this.profile.trainingDrillHistory && typeof this.profile.trainingDrillHistory === 'object'
        ? { ...this.profile.trainingDrillHistory }
        : {};
    const prev = Array.isArray(history[def.id]) ? history[def.id] : [];
    const entry = { success: !!result.success, date: Date.now() };
    if (def.metric === 'time') {
      const raw = result.success ? result.time : result.elapsed ?? result.time;
      const time = Number(raw);
      entry.time = Math.round(Math.max(0.01, Number.isFinite(time) && time > 0 ? time : 0.01) * 100) / 100;
    } else {
      entry.score = Math.max(0, Math.floor(Number(result.score) || 0));
    }
    history[def.id] = [entry, ...prev].slice(0, 5);
    this.profile.trainingDrillHistory = history;
    return entry;
  }

  recordTrainingDrillResult(result) {
    const def = TRAINING_DRILL_BY_ID[result?.id];
    if (!def) return false;
    const success = !!result?.success;
    const attempt = this.recordTrainingDrillAttempt(def, result);
    let improved = false;
    if (success) {
      if (!this.profile.trainingDrills || typeof this.profile.trainingDrills !== 'object') this.profile.trainingDrills = {};
      const prev =
        this.profile.trainingDrills[def.id] && typeof this.profile.trainingDrills[def.id] === 'object'
          ? this.profile.trainingDrills[def.id]
          : {};
      const next = { ...prev };
      if (def.metric === 'time') {
        const time = Number(result.time);
        const prevTime = Number(prev.time);
        if (Number.isFinite(time) && time > 0 && (!Number.isFinite(prevTime) || prevTime <= 0 || time < prevTime)) {
          next.time = Math.round(time * 100) / 100;
          improved = true;
        }
      } else if (def.metric === 'score') {
        const score = Math.max(0, Math.floor(Number(result.score) || 0));
        const prevScore = Number(prev.score);
        if (!Number.isFinite(prevScore) || score > prevScore) {
          next.score = score;
          improved = true;
        }
      }
      if (improved) {
        this.profile.trainingDrills[def.id] = next;
      }
    }
    const newMedals = success ? awardTrainingDrillMedals(this.profile) : [];
    if (newMedals.length) {
      result.medals = newMedals.map((m) => ({ id: m.id, name: m.name, desc: m.desc }));
    }
    if (attempt || improved || newMedals.length) {
      saveProfile(this.profile);
      this.renderTraining();
    }
    return improved;
  }

  trainingDrillStatusText(def, snap, status) {
    if (status === 'ready') {
      return def.reloadLimit != null
        ? `Ready — press Start Drill. Limited to ${def.reloadLimit} reloads.`
        : 'Ready — press Start Drill.';
    }
    if (status === 'running') {
      if (def.mode === 'swarm') {
        const left = Math.max(0, Number(snap.reloadsLeft) || 0);
        return left > 0 ? `Reloads left: ${left} / ${def.reloadLimit}` : 'No reloads left — make every shot count.';
      }
      if (def.mode === 'boss') return `Defeat ${BOSSES[def.targetId]?.name || 'the boss'} before time runs out.`;
      if (def.randomLoadout) return `Destroy ${def.targetCount} Fresh Dead targets with the rolled loadout as fast as possible.`;
      if (def.patrolTarget) return `Destroy ${def.targetCount} patrolling ${ZOMBIES[def.targetId]?.name || 'Fresh Dead'} as fast as possible.`;
      return `Destroy ${def.targetCount} targets as fast as possible.`;
    }
    const res = snap.result || {};
    if (status === 'success') {
      let msg;
      if (def.metric === 'time') {
        const time = res.time ?? snap.elapsed;
        msg = def.mode === 'boss' ? `Boss defeated in ${this.formatDrillTime(time)}.` : `Drill complete in ${this.formatDrillTime(time)}.`;
      } else {
        const score = res.score ?? snap.score;
        msg = `${res.reason === 'cleared' ? 'Wave cleared' : 'Wave survived'} — score ${score} / ${def.targetCount}.`;
      }
      if (res.newBest) msg += ' New best!';
      if (Array.isArray(res.medals) && res.medals.length) {
        msg += ` ${res.medals.map((m) => `${m.name} medal earned!`).join(' ')}`;
      }
      return msg;
    }
    if (status === 'failed') {
      return res.reason === 'timeout' ? `Time expired — ${BOSSES[def.targetId]?.name || 'the boss'} survived.` : 'Drill failed — press Reset Drill to try again.';
    }
    return '';
  }

  renderTrainingDpsSparkline(samples = []) {
    const wrap = $id('training-dps-spark');
    const lineEl = $id('training-dps-line');
    const areaEl = $id('training-dps-area');
    const peakEl = $id('training-dps-peak');
    if (wrap) wrap.classList.toggle('hidden', this.trainingTab === 'drills');
    if (!lineEl || !areaEl) return;
    const raw = Array.isArray(samples)
      ? samples.map((v) => Math.max(0, Number(v) || 0)).slice(-150)
      : [];
    const vals = raw.length >= 150 ? raw : [...new Array(150 - raw.length).fill(0), ...raw];
    const peak = Math.max(0, ...vals);
    const max = Math.max(1, peak);
    const pointList = vals.map((v, i) => {
      const x = (i / (vals.length - 1)) * 100;
      const y = 28 - (v / max) * 24;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    });
    const pointsAttr = pointList.join(' ');
    if (this._trainingDpsSig !== pointsAttr) {
      this._trainingDpsSig = pointsAttr;
      lineEl.setAttribute('points', pointsAttr);
      areaEl.setAttribute('points', `0,28 ${pointsAttr} 100,28`);
      if (peakEl) peakEl.textContent = `Peak ${fmtNum(Math.round(peak))}`;
    }
  }

  renderTrainingDamageBreakdown(breakdown = null) {
    const source = breakdown || {};
    const keys = ['melee', 'firearm', 'explosive', 'affix'];
    const values = Object.fromEntries(keys.map((k) => [k, Math.max(0, Math.round(Number(source[k]) || 0))]));
    const total = keys.reduce((sum, k) => sum + values[k], 0);
    const sig = `${total}|${keys.map((k) => values[k]).join('|')}`;
    if (this._trainingDamageSig === sig) return;
    this._trainingDamageSig = sig;
    const totalEl = $id('training-damage-total');
    if (totalEl) totalEl.textContent = fmtNum(total);
    for (const key of keys) {
      const value = values[key];
      const share = total > 0 ? Math.round((value / total) * 100) : 0;
      const valueEl = $id(`training-damage-${key}`);
      const shareEl = $id(`training-damage-share-${key}`);
      const barEl = $id(`training-damage-bar-${key}`);
      const rowEl = document.querySelector(`[data-damage-row="${key}"]`);
      if (valueEl) valueEl.textContent = fmtNum(value);
      if (shareEl) shareEl.textContent = `${share}%`;
      if (barEl) barEl.style.width = `${share}%`;
      if (rowEl) {
        rowEl.classList.toggle('has-damage', value > 0);
        rowEl.title = `${value} damage · ${share}% of range damage`;
      }
    }
  }

  renderTrainingShotLog(entries = []) {
    const el = $id('training-shot-log');
    if (!el) return;
    const list = Array.isArray(entries) ? entries.slice(0, 5) : [];
    const sig = JSON.stringify(list);
    if (this._trainingShotLogSig === sig) return;
    this._trainingShotLogSig = sig;
    if (!list.length) {
      el.innerHTML = '<div class="training-shot-empty">No shots yet.</div>';
      return;
    }
    el.innerHTML = list
      .map((e) => {
        const hit = !!e.hit;
        const gap = e.gap == null || !Number.isFinite(Number(e.gap)) ? '—' : `${Number(e.gap).toFixed(2)}s`;
        const dmg = Math.max(0, Math.round(Number(e.damage) || 0));
        const result = hit ? `HIT ${dmg}` : 'MISS 0';
        const kill = e.killed ? 'KILL' : 'NO KILL';
        return `<div class="training-shot-row ${hit ? 'hit' : 'miss'}${e.killed ? ' killed' : ''}">
          <span class="tsl-weapon" title="${esc(e.weaponName || '')}">${esc(e.weaponName || '—')}</span>
          <span class="tsl-result">${esc(result)}</span>
          <span class="tsl-kill">${esc(kill)}</span>
          <span class="tsl-gap">${esc(gap)}</span>
        </div>`;
      })
      .join('');
  }

  updateTrainingHeatmapButton() {
    const wrap = $id('training-heatmap-wrap');
    const btn = $id('training-heatmap-toggle');
    if (!wrap || !btn) return;
    const hidden = this.trainingTab === 'drills';
    wrap.classList.toggle('hidden', hidden);
    const enabled = !!this.training?.heatmapEnabled;
    btn.disabled = hidden;
    btn.classList.toggle('active', enabled && !hidden);
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    const label = enabled ? 'HIT HEATMAP ON' : 'HIT HEATMAP';
    if (btn.textContent !== label) btn.textContent = label;
    btn.title = enabled ? 'Hide hit and miss markers on the range' : 'Show where shots land and miss on the range';
  }

  updateTrainingBossPreviewButton() {
    const wrap = $id('training-boss-preview');
    const btn = $id('training-boss-preview-toggle');
    const note = $id('training-boss-preview-note');
    if (!btn) return;
    const hidden = this.trainingTab === 'drills';
    if (wrap) wrap.classList.toggle('hidden', hidden);
    const isBoss = !!(this.training?.target ? this.training.target.isBoss : BOSSES[this.trainingState.targetId]);
    const enabled = !!(this.training?.bossPreviewEnabled && isBoss && !hidden);
    btn.disabled = hidden || !isBoss;
    btn.classList.toggle('active', enabled);
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    const label = enabled ? 'BOSS ABILITY PREVIEW ON' : 'BOSS ABILITY PREVIEW';
    if (btn.textContent !== label) btn.textContent = label;
    btn.title = isBoss ? (enabled ? 'Hide the non-damaging boss ability preview' : 'Preview the boss signature ability without taking damage') : 'Select a boss target to preview its signature ability';
    if (note) note.textContent = hidden ? '' : isBoss ? 'Non-damaging signature telegraph · free-play only' : 'Boss targets only · free-play';
  }

  trainingDrillRollHtml(roll) {
    if (!roll) return '<span class="training-drill-roll-empty">Starts with a fresh random weapon, role, trinkets, target motion and weather.</span>';
    const weapon = WEAPONS[roll.weaponId]?.name || '—';
    const role = ROLES[roll.roleId]?.name || '—';
    const trinkets = (roll.trinketIds || []).map((id) => TRINKETS[id]?.name).filter(Boolean);
    const trinketText = trinkets.length ? trinkets.join(', ') : 'None';
    const motion = targetMotionLabel(roll.targetMotion);
    const weather = WEATHERS[roll.weatherId]?.name || 'Clear';
    return `<div class="training-drill-roll-grid">
      <span class="training-drill-roll-chip"><small>Weapon</small><b>${esc(weapon)}</b></span>
      <span class="training-drill-roll-chip"><small>Role</small><b>${esc(role)}</b></span>
      <span class="training-drill-roll-chip"><small>Trinkets</small><b>${esc(trinketText)}</b></span>
      <span class="training-drill-roll-chip"><small>Motion</small><b>${esc(motion)}</b></span>
      <span class="training-drill-roll-chip"><small>Weather</small><b>${esc(weather)}</b></span>
    </div>`;
  }

  trainingDrillHistoryHtml(def) {
    const raw =
      this.profile?.trainingDrillHistory && typeof this.profile.trainingDrillHistory === 'object'
        ? this.profile.trainingDrillHistory[def.id]
        : null;
    const list = Array.isArray(raw) ? raw.slice(0, 5) : [];
    if (!list.length) return '<div class="training-drill-history-empty">No attempts yet.</div>';
    return list
      .map((entry) => {
        const success = !!entry?.success;
        const time = Number(entry?.time);
        const score = Number(entry?.score);
        const valueText =
          def.metric === 'time'
            ? Number.isFinite(time) && time > 0
              ? this.formatDrillTime(time)
              : '—'
            : Number.isFinite(score) && score >= 0
              ? `${Math.floor(score)} / ${def.targetCount}`
              : '—';
        const date = Number(entry?.date);
        const dateText = Number.isFinite(date) && date > 0 ? formatHistoryDate(date) : '—';
        return `<div class="training-drill-history-row ${success ? 'success' : 'failed'}" data-attempt-success="${success ? 'true' : 'false'}">
          <span class="tdh-result">${success ? 'SUCCESS' : 'FAILED'}</span>
          <b class="tdh-value">${esc(valueText)}</b>
          <small class="tdh-date">${esc(dateText)}</small>
        </div>`;
      })
      .join('');
  }

  updateTrainingDrillHistory(def) {
    const el = $id('training-drill-history-list');
    if (!el) return;
    const raw =
      this.profile?.trainingDrillHistory && typeof this.profile.trainingDrillHistory === 'object'
        ? this.profile.trainingDrillHistory[def.id]
        : null;
    const list = Array.isArray(raw) ? raw.slice(0, 5) : [];
    const sig = `${def.id}|${JSON.stringify(list)}`;
    if (this._trainingDrillHistorySig === sig) return;
    this._trainingDrillHistorySig = sig;
    el.innerHTML = this.trainingDrillHistoryHtml(def);
  }

  updateTrainingDrillPanel(snapshot = null) {
    const panel = $id('training-drill-panel');
    if (!panel) return;
    if (this.trainingTab !== 'drills') {
      panel.classList.add('hidden');
      return;
    }
    const def = TRAINING_DRILL_BY_ID[this.trainingDrillId] || TRAINING_DRILL_BY_ID[TRAINING_DRILL_ORDER[0]];
    if (!def) {
      panel.classList.add('hidden');
      return;
    }
    if (!snapshot && this.training) snapshot = this.training._drillSnapshot();
    const snap = snapshot && snapshot.id === def.id ? snapshot : {
      id: def.id,
      status: 'ready',
      elapsed: 0,
      remaining: def.timeLimit || 0,
      progress: 0,
      targetCount: def.targetCount,
      score: 0,
      reloadsLeft: def.reloadLimit ?? null,
      reloadLimit: def.reloadLimit ?? null,
      result: null,
      roll: this.training?.drill?.roll ? { ...this.training.drill.roll, trinketIds: [...(this.training.drill.roll.trinketIds || [])] } : null,
    };
    panel.classList.remove('hidden');
    const titleEl = $id('training-drill-title');
    const descEl = $id('training-drill-desc');
    if (titleEl.textContent !== def.name) titleEl.textContent = def.name;
    if (descEl.textContent !== def.description) descEl.textContent = def.description;
    $id('training-drill-timer-label').textContent = def.timerLabel || (def.timeLimit > 0 ? 'Time left' : 'Time');
    $id('training-drill-timer').textContent = this.formatDrillTime(def.timeLimit > 0 ? snap.remaining : snap.elapsed);
    $id('training-drill-counter-label').textContent = def.counterLabel || 'Targets';
    $id('training-drill-counter').textContent = `${snap.progress} / ${def.targetCount}`;
    $id('training-drill-best').textContent = this.trainingDrillBestLabel(def);
    const status = snap.status || 'ready';
    const statusEl = $id('training-drill-status');
    const statusCls = `training-drill-status ${status}`;
    if (statusEl.className !== statusCls) statusEl.className = statusCls;
    const statusText = this.trainingDrillStatusText(def, snap, status);
    if (statusEl.textContent !== statusText) statusEl.textContent = statusText;
    const rollEl = $id('training-drill-roll');
    if (rollEl) {
      if (!def.randomLoadout) {
        rollEl.classList.add('hidden');
        if (rollEl.innerHTML) rollEl.innerHTML = '';
      } else {
        rollEl.classList.remove('hidden');
        const roll = snap.roll || this.training?.drill?.roll || null;
        const html = this.trainingDrillRollHtml(roll);
        if (rollEl.dataset.rollSig !== (roll ? JSON.stringify(roll) : '')) {
          rollEl.dataset.rollSig = roll ? JSON.stringify(roll) : '';
          rollEl.innerHTML = html;
        }
      }
    }
    const startBtn = $id('training-drill-start');
    const running = status === 'running';
    startBtn.disabled = running;
    const startLabel = running ? 'RUNNING' : status === 'success' || status === 'failed' ? 'START AGAIN' : 'START DRILL';
    if (startBtn.textContent !== startLabel) startBtn.textContent = startLabel;
    this.updateTrainingDrillHistory(def);
  }

  updateTrainingWeatherHud(weatherId, blizzard = null, affixId = 'none', resilience = null, dustWall = null, hailBurst = null) {
    const el = $id('training-weather-hud');
    if (!el) return;
    const id = WEATHERS[weatherId] ? weatherId : 'clear';
    const def = WEATHERS[id] || WEATHERS.clear;
    const b = id === 'snow' && blizzard ? blizzard : null;
    const state = b ? b.state || 'idle' : '';
    const remaining = b ? Math.max(0, Number(b.timer) || 0) : 0;
    const dw = id === 'sandstorm' && dustWall ? dustWall : null;
    const dwState = dw ? dw.state || 'idle' : '';
    const dwRemaining = dw ? Math.max(0, Number(dw.timer) || 0) : 0;
    const hb = id === 'hailstorm' && hailBurst ? hailBurst : null;
    const hbState = hb ? hb.state || 'idle' : '';
    const hbRemaining = hb ? Math.max(0, Number(hb.timer) || 0) : 0;
    const affix = ELITE_AFFIXES[affixId] || null;
    const affixKey = affix ? affix.id : '';
    const resDef = resilience && TARGET_RESILIENCE[resilience.id] ? TARGET_RESILIENCE[resilience.id] : null;
    const resHp = resDef ? Math.max(0, Math.ceil(Number(resilience.hp) || 0)) : 0;
    const resHpMax = resDef ? Math.max(1, Math.round(Number(resilience.hpMax) || 0)) : 0;
    const resKey = resDef ? `${resDef.id}|${resHp}|${resHpMax}` : '';
    const sig = `${id}|${b ? `${state}|${Math.round(remaining * 10)}` : ''}|${dw ? `${dwState}|${Math.round(dwRemaining * 10)}` : ''}|${hb ? `${hbState}|${Math.round(hbRemaining * 10)}` : ''}|${affixKey}|${resKey}`;
    if (this._trainingWeatherSig === sig) return;
    this._trainingWeatherSig = sig;
    const effect = id === 'clear' ? '' : `<span class="hw-effect"> · ${esc(def.effect)}</span>`;
    let blizzardHtml = '';
    if (b) {
      let label = `Next gust ${Math.ceil(remaining)}s`;
      if (state === 'warn') label = `Gust in ${remaining.toFixed(1)}s`;
      else if (state === 'active') label = `Gusting ${remaining.toFixed(1)}s`;
      blizzardHtml = `<span class="hud-blizzard-chip blizzard-${esc(state)}" title="${esc(`Blizzard gust — ${label}`)}"><span class="hb-tag">Blizzard</span> ${esc(label)}</span>`;
    }
    let dustWallHtml = '';
    if (dw) {
      let label = `Next dust wall ${Math.ceil(dwRemaining)}s`;
      if (dwState === 'warn') label = `Dust wall in ${dwRemaining.toFixed(1)}s`;
      else if (dwState === 'active') label = `Whiteout ${dwRemaining.toFixed(1)}s`;
      dustWallHtml = `<span class="hud-blizzard-chip dustwall-${esc(dwState)}" title="${esc(`Sandstorm dust wall — ${label}`)}"><span class="hb-tag">Dust wall</span> ${esc(label)}</span>`;
    }
    let hailBurstHtml = '';
    if (hb) {
      let label = `Next burst ${Math.ceil(hbRemaining)}s`;
      if (hbState === 'warn') label = `Burst in ${hbRemaining.toFixed(1)}s`;
      else if (hbState === 'active') label = `Bursting ${hbRemaining.toFixed(1)}s`;
      hailBurstHtml = `<span class="hud-blizzard-chip hailburst-${esc(hbState)}" title="${esc(`Hail burst — ${label}`)}"><span class="hb-tag">Hail</span> ${esc(label)}</span>`;
    }
    const affixHtml = affix
      ? `<span class="hud-affix-chip affix-${esc(affix.id)}" title="${esc(affix.desc)}"><span class="ha-tag">Affix</span> ${esc(affix.name)}</span>`
      : '';
    const resilienceHtml = resDef
      ? `<span class="hud-resilience-chip resilience-${esc(resDef.id)}" title="${esc(`${resDef.name} target resilience — ${resDef.desc}`)}"><span class="hr-tag">Resilience</span> ${esc(resDef.name)} · HP ${resHp}/${resHpMax}</span>`
      : '';
    el.innerHTML = `<span class="hud-weather-chip weather-${id}" title="${esc(`${def.desc} ${def.effectDesc}`)}"><span class="hw-tag">Weather</span> ${esc(def.name)}${effect}</span>${affixHtml}${resilienceHtml}${blizzardHtml}${dustWallHtml}${hailBurstHtml}`;
  }

  renderTraining() {
    const state = this.trainingState;
    if (!WEAPONS[state.weaponId]) state.weaponId = 'battleaxe_pistol';
    if (!ROLES[state.roleId]) state.roleId = 'assault';
    state.trinketIds = (Array.isArray(state.trinketIds) ? state.trinketIds : [])
      .filter((id) => TRINKETS[id])
      .slice(0, MAX_TRINKETS_IN_RUN);
    if (!ZOMBIES[state.targetId] && !BOSSES[state.targetId]) state.targetId = 'classic';
    if (!ZOMBIES[state.targetId] || !ELITE_AFFIXES[state.targetAffix]) state.targetAffix = 'none';
    if (!TARGET_RESILIENCE[state.targetResilience]) state.targetResilience = 'normal';
    if (!WEATHERS[state.weatherId]) state.weatherId = 'clear';
    state.targetMotion = normalizeTargetMotion(state.targetMotion);
    if (!TRAINING_TABS.includes(this.trainingTab)) this.trainingTab = 'weapon';
    if (!TRAINING_DRILL_BY_ID[this.trainingDrillId]) this.trainingDrillId = TRAINING_DRILL_ORDER[0] || null;

    $id('training-tabs')
      .querySelectorAll('[data-training-tab]')
      .forEach((btn) => {
        const active = btn.dataset.trainingTab === this.trainingTab;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    const replayBtn = $id('training-replay-transition');
    if (replayBtn) replayBtn.classList.toggle('hidden', this.trainingTab !== 'weather');
    const motionWrap = $id('training-motion');
    if (motionWrap) {
      motionWrap.querySelectorAll('[data-training-motion]').forEach((btn) => {
        const active = btn.dataset.trainingMotion === state.targetMotion;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
    const resilienceWrap = $id('training-resilience');
    if (resilienceWrap) {
      resilienceWrap.querySelectorAll('[data-training-resilience]').forEach((btn) => {
        const active = btn.dataset.trainingResilience === state.targetResilience;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
    const resilienceNote = $id('training-resilience-note');
    if (resilienceNote) {
      const targetDef = BOSSES[state.targetId] || ZOMBIES[state.targetId] || ZOMBIES.classic;
      const resDef = targetResilienceDef(state.targetResilience);
      resilienceNote.textContent = `${resDef.name} · HP ${scaledPracticeHp(targetDef.hp, state.targetResilience)} · drills unchanged`;
    }
    const railLabel = $id('training-rail-label');
    if (railLabel) railLabel.textContent = this.trainingTab === 'drills' ? 'TIMED DRILLS' : 'RANGE LOADOUT';
    const screen = $id('screen-training');
    if (screen) screen.classList.toggle('drill-tab', this.trainingTab === 'drills');
    const notes = {
      weapon: 'Any weapon is unlocked here, including all crafted variants.',
      role: 'Role passive bonuses apply inside the range.',
      trinket: `Choose up to ${MAX_TRINKETS_IN_RUN} trinkets · ${state.trinketIds.length} / ${MAX_TRINKETS_IN_RUN} selected`,
      target: 'Pick any enemy or boss as the practice target. Ordinary zombies can use an elite affix; resilience presets scale free-play target HP.',
      weather: 'Preview lighting, particles, ambient audio and HUD in the range. Damage, rewards and career stats stay unchanged.',
      drills: 'Pick a drill, then press Start Drill above the range. Best results are saved to your profile.',
    };
    $id('training-rail-note').textContent = notes[this.trainingTab];
    $id('training-list').innerHTML = this.trainingListHtml();
    const affixPicker = $id('training-affix-picker');
    if (affixPicker) {
      const showAffix = this.trainingTab === 'target';
      affixPicker.classList.toggle('hidden', !showAffix);
      affixPicker.innerHTML = showAffix ? this.trainingAffixPickerHtml() : '';
    }
    $id('training-loadout').innerHTML = this.trainingLoadoutHtml();
    this.renderTrainingPresets();
    this.updateTrainingHeatmapButton();
    this.updateTrainingBossPreviewButton();
    const hudAffix =
      this.trainingTab !== 'drills' && ZOMBIES[state.targetId] && ELITE_AFFIXES[state.targetAffix] ? state.targetAffix : 'none';
    const hudTargetDef = BOSSES[state.targetId] || ZOMBIES[state.targetId] || ZOMBIES.classic;
    const hudScaledHp = scaledPracticeHp(hudTargetDef.hp, state.targetResilience);
    const liveTarget = this.trainingTab !== 'drills' ? this.training?.target : null;
    const hudResilience =
      this.trainingTab !== 'drills'
        ? {
            id: state.targetResilience,
            hp: liveTarget ? Math.max(0, Math.ceil(liveTarget.hp)) : hudScaledHp,
            hpMax: liveTarget ? liveTarget.hpMax : hudScaledHp,
          }
        : null;
    this.updateTrainingWeatherHud(
      state.weatherId,
      this.training?.blizzardSnapshot?.() || null,
      hudAffix,
      hudResilience,
      this.training?.dustWallSnapshot?.() || null,
      this.training?.hailBurstSnapshot?.() || null
    );
    this.renderTrainingDpsSparkline(this.trainingStatsCache?.dpsSamples || []);
    this.renderTrainingDamageBreakdown(this.trainingStatsCache?.damageBreakdown || null);
    this.renderTrainingShotLog(this.trainingStatsCache?.shotLog || []);
    this.updateTrainingDrillPanel(this.training?._drillSnapshot?.() || this.trainingStatsCache?.drill || null);
  }

  updateTrainingStats(stats) {
    if (stats) this.trainingStatsCache = stats;
    const s = stats || this.trainingStatsCache;
    if (!s) return;
    const timeText = formatTime(s.timeOnTarget || 0);
    const dpsText = fmtNum(s.dps || 0);
    const killsText = fmtNum(s.kills || 0);
    $id('training-pill-dps').textContent = dpsText;
    $id('training-pill-kills').textContent = killsText;
    $id('training-pill-time').textContent = timeText;
    $id('training-stat-damage').textContent = fmtNum(s.totalDamage || 0);
    $id('training-stat-dps').textContent = dpsText;
    $id('training-stat-kills').textContent = killsText;
    $id('training-stat-time').textContent = timeText;
    $id('training-stat-hits').textContent = fmtNum(s.hits || 0);
    $id('training-stat-accuracy').textContent =
      s.shotsFired > 0 ? `${Math.round(clamp(s.accuracy || 0, 0, 1) * 100)}%` : '—';
    const statsAffix = ELITE_AFFIXES[s.targetAffix] ? s.targetAffix : 'none';
    const statsResilience = s.drill
      ? null
      : {
          id: TARGET_RESILIENCE[s.targetResilience] ? s.targetResilience : this.trainingState.targetResilience,
          hp: Math.max(0, Number(s.targetHp) || 0),
          hpMax: Math.max(1, Number(s.targetHpMax) || 0),
        };
    this.updateTrainingWeatherHud(s.weather || this.trainingState.weatherId, s.blizzard || null, statsAffix, statsResilience, s.dustWall || null, s.hailBurst || null);
    this.renderTrainingDpsSparkline(s.dpsSamples || []);
    this.renderTrainingDamageBreakdown(s.damageBreakdown || null);
    this.renderTrainingShotLog(s.shotLog || []);
    this.updateTrainingHeatmapButton();
    if (s.drill !== undefined) this.updateTrainingDrillPanel(s.drill);
  }

  // ================= Results =================
  showResult(result, xpInfo) {
    this.unbindGame();
    this.showScreen('result');
    const title = $id('result-title');
    const recordEl = $id('result-record');
    const roleBadge = $id('result-role');
    if (roleBadge) {
      const roleDef = result.role && ROLES[result.role] ? ROLES[result.role] : null;
      if (roleDef) {
        roleBadge.classList.remove('hidden');
        roleBadge.innerHTML = `<span class="result-role-tag">${esc(roleDef.name)} Role</span><small>${esc(roleDef.desc)}</small>`;
      } else {
        roleBadge.classList.add('hidden');
        roleBadge.innerHTML = '';
      }
    }
    const weatherBadge = $id('result-weather');
    if (weatherBadge) {
      const wDef = result.weather && WEATHERS[result.weather] ? WEATHERS[result.weather] : null;
      if (wDef) {
        weatherBadge.classList.remove('hidden');
        weatherBadge.innerHTML = `<span class="result-weather-tag">Weather · ${esc(wDef.name)}</span><small>${esc(wDef.desc)} — ${esc(wDef.effectDesc)}</small>`;
      } else {
        weatherBadge.classList.add('hidden');
        weatherBadge.innerHTML = '';
      }
    }
    const dailyEl = $id('result-daily');
    if (dailyEl) {
      const dailyContent = $id('result-daily-content');
      if (result.daily && result.daily.challenge) {
        const d = result.daily;
        const ch = d.challenge;
        const dailyResultWeather = dailyWeatherForChallenge(ch, d.weather ? { weather: d.weather } : null);
        dailyEl.classList.remove('hidden');
        dailyContent.innerHTML = `<div class="daily-result-status ${d.completed ? 'done' : 'failed'}">${d.completed ? '✓ COMPLETED' : 'NOT COMPLETED'}</div>
          <div class="daily-result-line">${esc(ch.mapName)} · ${esc(ch.difficultyName)} · ${esc(ch.modeName)} — ${esc(ch.conditionLabel)}</div>
          <div class="daily-result-line">Weather: ${esc(dailyResultWeather.name)} — ${esc(dailyResultWeather.effectDesc)}</div>
          <div class="daily-result-line">${d.completed ? `Reward claimed: +${d.rewardXp} XP` : `Reward missed: +${ch.rewardXp} XP`} · Streak ${d.streak} (best ${d.bestStreak})</div>
          ${Array.isArray(d.streakRewards) && d.streakRewards.length ? `<div class="daily-result-line daily-result-reward">Streak rewards claimed: ${d.streakRewards.map((r) => `Day ${r.day} — ${esc(r.label)}`).join(' · ')}</div>` : ''}
          ${Array.isArray(d.medals) && d.medals.length ? `<div class="daily-result-line daily-result-medal">Daily medals earned: ${d.medals.map((m) => esc(m.name)).join(' · ')}</div>` : ''}
          ${d.bonusObjective ? `<div class="daily-result-line daily-result-bonus ${d.bonusObjective.completed ? 'done' : 'missed'}">Bonus objective: ${esc(d.bonusObjective.name)} — ${d.bonusObjective.completed ? `✓ COMPLETED (+${d.bonusObjective.rewardXp ?? 100} XP · +${d.bonusObjective.rewardScrap ?? 5} scrap)` : '✕ MISSED'} · ${esc(d.bonusObjective.desc)}</div>` : ''}`;
      } else {
        dailyEl.classList.add('hidden');
        dailyContent.innerHTML = '';
      }
    }
    const extractionEl = $id('result-extraction');
    if (extractionEl) {
      const extractionContent = $id('result-extraction-content');
      if (result.mode === 'endless' && result.extracted) {
        const wave = Math.max(0, Number(result.extractionWave ?? result.wavesSurvived) || 0);
        const bonusXp = Math.max(0, Math.round(Number(result.extractionXpBonus) || 0));
        extractionEl.classList.remove('hidden');
        extractionContent.innerHTML = `<div class="extraction-summary-grid">
            <div class="extraction-summary-stat"><b>${esc(String(wave))}</b><small>Wave extracted</small></div>
            <div class="extraction-summary-stat"><b>${esc(formatTime(result.time || 0))}</b><small>Extraction time</small></div>
            <div class="extraction-summary-stat"><b>${fmtNum(result.kills || 0)}</b><small>Kills</small></div>
            <div class="extraction-summary-stat gold"><b>+20%</b><small>XP bonus${bonusXp > 0 ? ` · +${fmtNum(bonusXp)} XP` : ''}</small></div>
          </div>
          <div class="extraction-summary-line">Helicopter extraction confirmed after wave ${esc(String(wave))} on ${esc(result.mapName)} (${esc(result.difficultyName)}). The run is banked as a victory.</div>`;
      } else {
        extractionEl.classList.add('hidden');
        extractionContent.innerHTML = '';
      }
    }
    const weatherFrontsEl = $id('result-weather-fronts');
    if (weatherFrontsEl) {
      const weatherFrontsContent = $id('result-weather-fronts-content');
      const weatherFrontsCount = $id('result-weather-fronts-count');
      const fronts = this.weatherFrontRows(result.mode === 'endless' ? result.weatherFronts : []);
      if (fronts.count > 0) {
        weatherFrontsEl.classList.remove('hidden');
        if (weatherFrontsCount) {
          weatherFrontsCount.textContent = `${fronts.count} front${fronts.count === 1 ? '' : 's'} · ${fronts.totalWaves} wave${fronts.totalWaves === 1 ? '' : 's'}`;
        }
        if (weatherFrontsContent) weatherFrontsContent.innerHTML = fronts.html;
      } else {
        weatherFrontsEl.classList.add('hidden');
        if (weatherFrontsCount) weatherFrontsCount.textContent = '';
        if (weatherFrontsContent) weatherFrontsContent.innerHTML = '';
      }
    }
    const milestonesEl = $id('result-milestones');
    if (milestonesEl) {
      const milestonesList = $id('result-milestones-list');
      const milestonesCount = $id('result-milestones-count');
      const list =
        result.mode === 'endless' && Array.isArray(result.waveMilestones)
          ? result.waveMilestones
              .filter((entry) => entry && Math.max(0, Math.round(Number(entry.wave) || 0)) > 0)
              .map((entry) => ({
                wave: Math.max(1, Math.round(Number(entry.wave) || 0)),
                points: Math.max(0, Math.round(Number(entry.points) || 0)),
                scrap: Math.max(0, Math.round(Number(entry.scrap) || 0)),
              }))
              .sort((a, b) => a.wave - b.wave)
          : [];
      if (list.length) {
        milestonesEl.classList.remove('hidden');
        if (milestonesCount) milestonesCount.textContent = `${list.length} reached`;
        if (milestonesList) {
          milestonesList.innerHTML = list
            .map(
              (entry) =>
                `<div class="milestone-log-row" data-milestone-wave="${entry.wave}"><span class="milestone-log-wave">WAVE ${entry.wave}</span> <span class="milestone-log-rewards">+${fmtNum(entry.points)} points · +${fmtNum(entry.scrap)} banked scrap</span></div>`
            )
            .join('');
        }
      } else {
        milestonesEl.classList.add('hidden');
        if (milestonesCount) milestonesCount.textContent = '';
        if (milestonesList) milestonesList.innerHTML = '';
      }
    }
    let stats;
    if (result.mode === 'endless') {
      const rec = result.endlessRecord || { newRecord: false, best: { waves: result.wavesSurvived, time: result.time }, previous: null };
      const extracted = !!result.extracted;
      if (extracted) {
        title.textContent = rec.newRecord ? 'EXTRACTION COMPLETE · NEW RECORD' : 'EXTRACTION COMPLETE';
        title.classList.remove('defeat');
        $id('result-kicker').textContent = 'AFTER ACTION REPORT · ENDLESS HORDE';
        $id('result-sub').textContent = `The squad called extraction after wave ${result.extractionWave ?? result.wavesSurvived} on ${result.mapName} (${result.difficultyName}) and lifted out in ${formatTime(result.time)}. +20% extraction XP bonus applied.`;
      } else {
        title.textContent = rec.newRecord ? 'NEW ENDLESS RECORD' : 'ENDLESS HORDE OVERRUN';
        title.classList.toggle('defeat', !rec.newRecord);
        $id('result-kicker').textContent = 'AFTER ACTION REPORT · ENDLESS HORDE';
        $id('result-sub').textContent = `The squad held ${result.mapName} (${result.difficultyName}) for ${formatTime(result.time)} and ${result.wavesSurvived} full wave${result.wavesSurvived === 1 ? '' : 's'} before being overrun on wave ${result.waveReached}.`;
      }
      recordEl.classList.remove('hidden');
      recordEl.classList.toggle('new-record', !!rec.newRecord);
      const prevTxt = rec.newRecord && rec.previous
        ? `<div class="record-prev">Previous best: ${rec.previous.waves} waves survived · ${formatTime(rec.previous.time)}</div>`
        : '';
      recordEl.innerHTML = `<div class="record-head"><span class="record-tag ${rec.newRecord ? 'new' : ''}">${rec.newRecord ? 'NEW RECORD' : 'PERSONAL BEST'}</span><span>${esc(result.mapName)} · ${esc(result.difficultyName)}</span></div>
        <div class="record-main">${rec.best.waves} waves survived <span>·</span> ${formatTime(rec.best.time)}</div>${prevTxt}`;
      const perkSummary = ENDLESS_PERK_ORDER.filter((id) => (result.perks?.[id] || 0) > 0)
        .map((id) => `${ENDLESS_PERKS[id].name} ×${result.perks[id]}`)
        .join(', ') || 'None yet';
      stats = [
        ['Waves survived', result.wavesSurvived],
        ['Wave reached', result.waveReached],
        ['Time survived', formatTime(result.time)],
        ['Kills', result.kills],
        ['Bosses slain', result.bossKills],
        ['Points earned', result.pointsEarned],
        ['Damage dealt', Math.round(result.damageDealt).toLocaleString('en-US')],
        ['Accuracy', `${Math.round(result.accuracy * 100)}%`],
        ['Boards built', result.boardsBuilt],
        ['Perks earned', perkSummary],
        ['Airdrops opened', result.airdropsOpened || 0],
      ];
      if (extracted) {
        stats.push(['Extracted after', `Wave ${result.extractionWave ?? result.wavesSurvived}`]);
        stats.push(['Extraction bonus', '+20% XP']);
      }
    } else if (result.mode === 'bossrush') {
      recordEl.classList.add('hidden');
      recordEl.innerHTML = '';
      title.textContent = result.victory ? 'BOSS RUSH CLEARED' : 'BOSS RUSH FAILED';
      title.classList.toggle('defeat', !result.victory);
      $id('result-kicker').textContent = 'AFTER ACTION REPORT · BOSS RUSH';
      $id('result-sub').textContent = result.victory
        ? `All ${result.roundsTotal} boss rounds were cleared on ${result.mapName} (${result.difficultyName}) in ${formatTime(result.time)}.`
        : `${result.roundsCleared} / ${result.roundsTotal} boss rounds cleared on ${result.mapName} (${result.difficultyName}) before the gauntlet ended.`;
      stats = [
        ['Rounds cleared', `${result.roundsCleared} / ${result.roundsTotal}`],
        ['Run time', formatTime(result.time)],
        ['Bosses slain', result.bossKills],
        ['Kills', result.kills],
        ['Points earned', result.pointsEarned],
        ['Damage dealt', Math.round(result.damageDealt).toLocaleString('en-US')],
        ['Accuracy', `${Math.round(result.accuracy * 100)}%`],
        ['Boards built', result.boardsBuilt],
        ['Repairs', result.repairs],
        ['Times turned', result.timesTurned],
      ];
    } else if (result.mode === 'zombie') {
      recordEl.classList.add('hidden');
      title.textContent = result.victory ? 'OUTBREAK COMPLETE' : 'SURVIVORS HOLD';
      title.classList.toggle('defeat', !result.victory);
      $id('result-kicker').textContent = result.victory
        ? 'AFTER ACTION REPORT · HORDE VICTORIOUS'
        : 'AFTER ACTION REPORT · EXTRACTION COMPLETE';
      $id('result-sub').textContent = result.victory
        ? `All ${result.survivorsInfected} AI survivors were turned on ${result.mapName} (${result.difficultyName}) before wave ${NUMBER_OF_WAVES} ended. The outbreak is complete.`
        : `The survivors held ${result.mapName} through wave ${result.waveReached} on ${result.difficultyName}. You turned ${result.survivorsInfected} of 3 before extraction.`;
      stats = [
        ['Survivors turned', `${result.survivorsInfected} / 3`],
        ['Wave reached', `${result.waveReached} / ${NUMBER_OF_WAVES}`],
        ['Damage to survivors', Math.round(result.damageToSurvivors).toLocaleString('en-US')],
        ['Points earned', result.pointsEarned],
        ['Infections by you', result.playerInfections],
        ['Evolutions', result.evolutionsBought],
        ['Times destroyed', result.zombieDeaths],
        ['Time elapsed', formatTime(result.time)],
      ];
    } else {
      recordEl.classList.add('hidden');
      title.textContent = result.victory ? 'SURVIVORS WIN' : 'OVERRUN';
      title.classList.toggle('defeat', !result.victory);
      $id('result-kicker').textContent = result.victory ? 'AFTER ACTION REPORT · EXTRACTION COMPLETE' : 'AFTER ACTION REPORT · SIGNAL LOST';
      $id('result-sub').textContent = result.victory
        ? `You held ${result.mapName} for all six waves on ${result.difficultyName}. The horde falls back into the dark.`
        : `The squad fell on wave ${result.waveReached} at ${result.mapName} (${result.difficultyName}). The dead keep what they take.`;
      stats = [
        ['Wave reached', `${Math.max(result.waveReached, result.victory ? NUMBER_OF_WAVES : 0)} / ${NUMBER_OF_WAVES}`],
        ['Kills', result.kills],
        ['Bosses slain', result.bossKills],
        ['Points earned', result.pointsEarned],
        ['Damage dealt', Math.round(result.damageDealt).toLocaleString('en-US')],
        ['Accuracy', `${Math.round(result.accuracy * 100)}%`],
        ['Boards built', result.boardsBuilt],
        ['Repairs', result.repairs],
        ['Times turned', result.timesTurned],
        ['Time survived', formatTime(result.time)],
        ['Airdrops opened', result.airdropsOpened || 0],
      ];
    }
    $id('result-stats').innerHTML = stats.map(([label, val]) => `<div class="stat-row"><span>${esc(String(val))}</span><small>${esc(label)}</small></div>`).join('');
    const brEl = $id('result-bossrush');
    if (brEl) {
      if (result.mode === 'bossrush') {
        brEl.classList.remove('hidden');
        const rec = result.bossRushRecord || null;
        const best = rec?.best || null;
        $id('result-bossrush-record').textContent = best
          ? best.bestTime != null
            ? `Best cleared: ${formatTime(best.bestTime)}${rec.newRecord ? ' · NEW RECORD' : ''}`
            : `Best: ${best.roundsCleared}/${result.roundsTotal} rounds${rec.newRecord ? ' · NEW RECORD' : ''}`
          : '';
        const logByRound = new Map((result.rounds || []).map((r) => [r.round, r]));
        $id('result-bossrush-list').innerHTML = BOSS_RUSH_ROUNDS.map((round, idx) => {
          const n = idx + 1;
          const entry = logByRound.get(n);
          const bossDef = BOSSES[round.bossId];
          const mod = BOSS_RUSH_MODIFIERS[round.modifier];
          let cls = 'skipped';
          let status = 'NOT REACHED';
          let detail = `${round.time}s limit`;
          if (entry) {
            if (entry.cleared) {
              cls = 'cleared';
              status = 'CLEARED';
              detail = `Cleared in ${formatTime(entry.time)} / ${entry.duration}s`;
            } else {
              cls = 'failed';
              status = 'FAILED';
              const timedOut = entry.failReason === 'timeout' || (!entry.failReason && entry.time >= (entry.duration || 0) - 0.5);
              detail = timedOut ? `Time expired (${entry.duration}s)` : `Squad wiped at ${formatTime(entry.time)}`;
            }
          }
          return `<div class="bossrush-round ${cls}">
            <span class="br-round">${n}</span>
            <span class="br-boss"><b>${esc(bossDef?.name || round.bossId)}</b><small>${esc(mod?.name || round.modifier)} · ${esc(mod?.desc || '')}</small></span>
            <span class="br-status">${status}</span>
            <span class="br-detail">${esc(detail)}</span>
          </div>`;
        }).join('');
      } else {
        brEl.classList.add('hidden');
        $id('result-bossrush-list').innerHTML = '';
        $id('result-bossrush-record').textContent = '';
      }
    }
    const adEl = $id('result-airdrops');
    if (adEl) {
      const log = Array.isArray(result.airdrops) ? result.airdrops : [];
      if (log.length) {
        adEl.classList.remove('hidden');
        $id('result-airdrops-count').textContent = `${log.length} opened`;
        $id('result-airdrops-list').innerHTML = log
          .map(
            (entry) => `<div class="airdrop-log-row"><span class="airdrop-log-wave">WAVE ${entry.wave}</span><span class="airdrop-log-rewards">+${entry.points} points · +${entry.boards} boards · ammo · ${esc(entry.trinketName || entry.trinketId || 'Trinket')} pickup</span></div>`
          )
          .join('');
      } else {
        adEl.classList.add('hidden');
        $id('result-airdrops-list').innerHTML = '';
        $id('result-airdrops-count').textContent = '';
      }
    }
    const medalsEl = $id('result-medals');
    if (result.medals.length) {
      medalsEl.innerHTML = result.medals
        .map((m) => `<div class="medal"><div class="medal-icon">★</div><div><b>${esc(m.name)}</b><small>${esc(m.desc)}</small></div></div>`)
        .join('');
    } else {
      medalsEl.innerHTML =
        result.mode === 'zombie'
          ? '<p class="muted tiny">No medals this run. Turn all survivors, land the infecting blows, or win without losing a body to earn one.</p>'
          : '<p class="muted tiny">No medals this run. Survive longer, build more, or drop a boss to earn one.</p>';
    }
    const bSummary = result.bounties || { list: [], total: 0, completed: 0 };
    const bList = bSummary.list || [];
    const doneBounties = bList.filter((b) => b.done);
    $id('result-bounties-count').textContent = `${doneBounties.length} / ${bSummary.total || bList.length} completed`;
    $id('result-bounties-list').innerHTML = doneBounties.length
      ? doneBounties
          .map(
            (b) =>
              `<div class="medal result-bounty"><div class="medal-icon">✓</div><div><b>${esc(b.name)}</b><small>${esc(b.desc)} · +${b.reward.points} points · +${b.reward.scrap} scrap</small></div></div>`
          )
          .join('')
      : '<p class="muted tiny">No bounty contracts completed this run.</p>';
    const muts = Array.isArray(result.mutators) ? MUTATOR_ORDER.filter((id) => result.mutators.includes(id)) : [];
    const mutEl = $id('result-mutators');
    if (mutEl) {
      if (muts.length) {
        mutEl.classList.remove('hidden');
        const xpMul = Number(result.mutatorXpMul || mutatorXpMultiplier(muts));
        $id('result-mutators-mul').textContent = `${muts.length} active · XP ×${xpMul.toFixed(2)}`;
        $id('result-mutators-list').innerHTML = muts
          .map((id) => {
            const def = MUTATORS[id];
            return `<div class="result-mutator-row"><b>${esc(def.name)}</b><small>${esc(def.desc)}</small></div>`;
          })
          .join('');
      } else {
        mutEl.classList.add('hidden');
        $id('result-mutators-list').innerHTML = '';
      }
    }
    const prof = this.profile;
    const need = xpForNextLevel(prof.level);
    $id('result-level').textContent = `Level ${prof.level}${prof.level >= 30 ? ' (MAX)' : ''}`;
    $id('result-xp-gain').textContent = `+${result.xp} XP`;
    const fill = $id('result-xp-fill');
    fill.style.width = '0%';
    setTimeout(() => {
      fill.style.width = `${prof.level >= 30 ? 100 : clamp((prof.xp / need) * 100, 0, 100)}%`;
    }, 120);
    let xpText = prof.level >= 30 ? 'Maximum level reached.' : `${prof.xp} / ${need} XP toward level ${prof.level + 1}`;
    if (xpInfo && xpInfo.levelsGained > 0) {
      const unlocked = Object.values(WEAPONS)
        .filter((w) => !w.isVariant)
        .concat(Object.values(TRINKETS), Object.values(TOOLS))
        .filter((it) => it.unlock && it.unlock > xpInfo.newLevel - xpInfo.levelsGained && it.unlock <= xpInfo.newLevel)
        .map((it) => it.name);
      xpText = `LEVEL UP! You reached level ${prof.level}` + (unlocked.length ? ` — unlocked: ${unlocked.join(', ')}` : '') + `. ${xpText}`;
    }
    $id('result-xp-text').textContent = xpText;
    this.renderProfile();
  }

  // ================= Modal for mid-game? =================
  update(dt) {
    // reserved for future animated UI; kept for hook compatibility
  }
}
