// Small shared helpers: math, RNG, storage, profile progression.

import { defaultScrapExchange, normalizeScrapExchange } from './scrapExchange.js';
import { TRAINING_DRILL_ORDER, WEAPONS, ROLES, TRINKETS, ZOMBIES, BOSSES, WEATHERS, ELITE_AFFIXES, MAX_TRINKETS_IN_RUN } from './config.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2 = (ax, ay, bx, by) => {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export const TARGET_MOTION_IDS = ['stationary', 'patrol', 'sprint'];
export function normalizeTargetMotion(mode) {
  return mode === 'patrol' || mode === 'sprint' ? mode : 'stationary';
}
export function targetMotionLabel(mode) {
  return mode === 'patrol' ? 'Patrol' : mode === 'sprint' ? 'Sprint' : 'Stationary';
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function approachAngle(current, target, maxStep) {
  const d = angleDiff(target, current);
  if (Math.abs(d) <= maxStep) return target;
  return current + Math.sign(d) * maxStep;
}

export function formatTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function seededRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function weightedPick(items, getWeight, rng = Math.random) {
  let total = 0;
  for (const it of items) total += Math.max(0, getWeight(it));
  if (total <= 0) return items[0];
  let r = rng() * total;
  for (const it of items) {
    const w = Math.max(0, getWeight(it));
    if (r < w) return it;
    r -= w;
  }
  return items[items.length - 1];
}

export function formatNumber(n) {
  return Math.round(n).toLocaleString('en-US');
}

// ---------- Persistent profile ----------

const PROFILE_KEY = 'zs_browser_profile_v1';
const LOADOUT_KEY = 'zs_browser_loadout_v1';

export const MAX_PROFILE_LEVEL = 30;

export function xpForNextLevel(level) {
  return 140 + (level - 1) * 95;
}

export function startingWorth(level) {
  return Math.min(160, 100 + (level - 1) * 5);
}

export function defaultCareer() {
  return {
    runsByMode: { survivor: 0, endless: 0, bossrush: 0, zombie: 0 },
    winsByMode: { survivor: 0, endless: 0, bossrush: 0, zombie: 0 },
    runsByMap: {},
    winsByMap: {},
    runsByDifficulty: { standard: 0, hard: 0, nightmare: 0 },
    wavesSurvived: 0,
    bossKills: 0,
    bossKillsByBoss: {},
    killsByType: {},
    killsByWeapon: {},
    eliteKills: 0,
    eliteKillsByAffix: {},
    shotsFired: 0,
    shotsHit: 0,
    pointsEarned: 0,
    barricadesBuilt: 0,
    timesTurned: 0,
    rolePlays: {},
    mutatorRuns: {},
    weatherRuns: {},
    weatherWins: {},
    weatherFrontWaves: {},
    coopRuns: 0,
    coopWins: 0,
    coopRevives: 0,
    playtime: 0,
  };
}

function cleanCount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function cleanNumberMap(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw)) {
    const n = cleanCount(value);
    if (n > 0) out[String(key)] = n;
  }
  return out;
}

function cleanModeCounts(raw) {
  const base = { survivor: 0, endless: 0, bossrush: 0, zombie: 0 };
  if (!raw || typeof raw !== 'object') return base;
  for (const key of Object.keys(base)) base[key] = cleanCount(raw[key]);
  return base;
}

function cleanDifficultyCounts(raw) {
  const base = { standard: 0, hard: 0, nightmare: 0 };
  if (!raw || typeof raw !== 'object') return base;
  for (const key of Object.keys(base)) base[key] = cleanCount(raw[key]);
  return base;
}

export function normalizeCareer(raw) {
  const base = defaultCareer();
  if (!raw || typeof raw !== 'object') return base;
  return {
    runsByMode: cleanModeCounts(raw.runsByMode),
    winsByMode: cleanModeCounts(raw.winsByMode),
    runsByMap: cleanNumberMap(raw.runsByMap),
    winsByMap: cleanNumberMap(raw.winsByMap),
    runsByDifficulty: cleanDifficultyCounts(raw.runsByDifficulty),
    wavesSurvived: cleanCount(raw.wavesSurvived),
    bossKills: cleanCount(raw.bossKills),
    bossKillsByBoss: cleanNumberMap(raw.bossKillsByBoss),
    killsByType: cleanNumberMap(raw.killsByType),
    killsByWeapon: cleanNumberMap(raw.killsByWeapon),
    eliteKills: cleanCount(raw.eliteKills),
    eliteKillsByAffix: cleanNumberMap(raw.eliteKillsByAffix),
    shotsFired: cleanCount(raw.shotsFired),
    shotsHit: cleanCount(raw.shotsHit),
    pointsEarned: cleanCount(raw.pointsEarned),
    barricadesBuilt: cleanCount(raw.barricadesBuilt),
    timesTurned: cleanCount(raw.timesTurned),
    rolePlays: cleanNumberMap(raw.rolePlays),
    mutatorRuns: cleanNumberMap(raw.mutatorRuns),
    weatherRuns: cleanNumberMap(raw.weatherRuns),
    weatherWins: cleanNumberMap(raw.weatherWins),
    weatherFrontWaves: cleanNumberMap(raw.weatherFrontWaves),
    coopRuns: cleanCount(raw.coopRuns),
    coopWins: cleanCount(raw.coopWins),
    coopRevives: cleanCount(raw.coopRevives),
    playtime: cleanCount(raw.playtime),
  };
}

export const RUN_HISTORY_LIMIT = 20;
const RUN_HISTORY_MODES = ['survivor', 'endless', 'bossrush', 'zombie'];

export function normalizeRunHistory(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const hasKnownField = [
      'outcome',
      'victory',
      'mode',
      'mapId',
      'mapName',
      'difficulty',
      'difficultyName',
      'wave',
      'waves',
      'kills',
      'points',
      'xp',
      'role',
      'mutators',
      'weather',
      'completedAt',
      'duration',
      'bounties',
      'airdrops',
      'extraction',
      'weatherFronts',
    ].some((key) => key in item);
    if (!hasKnownField) continue;
    const mode = RUN_HISTORY_MODES.includes(item.mode) ? item.mode : 'survivor';
    const outcome = item.outcome === 'victory' || (item.outcome == null && item.victory === true) ? 'victory' : 'defeat';
    const mutators = Array.isArray(item.mutators)
      ? Array.from(new Set(item.mutators.filter((id) => typeof id === 'string' && id)))
      : [];
    const completedAt = Number(item.completedAt);
    const durationRaw = Number(item.duration);
    const duration = item.duration != null && Number.isFinite(durationRaw) && durationRaw >= 0 ? Math.round(durationRaw) : null;
    const bounties = [];
    if (Array.isArray(item.bounties)) {
      for (const bounty of item.bounties.slice(0, 8)) {
        if (!bounty || typeof bounty !== 'object') continue;
        const reward = bounty.reward && typeof bounty.reward === 'object' ? bounty.reward : {};
        const id = typeof bounty.id === 'string' ? bounty.id : '';
        const name = typeof bounty.name === 'string' ? bounty.name : '';
        if (!id && !name) continue;
        bounties.push({
          id,
          name: name || 'Bounty',
          desc: typeof bounty.desc === 'string' ? bounty.desc : '',
          reward: { points: cleanCount(reward.points), scrap: cleanCount(reward.scrap) },
        });
      }
    }
    const airdrops = [];
    if (Array.isArray(item.airdrops)) {
      for (const entry of item.airdrops.slice(0, 20)) {
        if (!entry || typeof entry !== 'object') continue;
        const trinketRaw = entry.trinket ?? entry.trinketName ?? entry.trinketId;
        airdrops.push({
          wave: Math.max(1, cleanCount(entry.wave) || 1),
          points: cleanCount(entry.points),
          boards: cleanCount(entry.boards),
          trinket: typeof trinketRaw === 'string' && trinketRaw ? trinketRaw : 'Trinket',
        });
      }
    }
    let extraction = null;
    if (item.extraction && typeof item.extraction === 'object') {
      const wave = cleanCount(item.extraction.wave);
      const xpBonus = cleanCount(item.extraction.xpBonus);
      const xpPct = cleanCount(item.extraction.xpPct);
      if (wave > 0 || xpBonus > 0 || xpPct > 0) extraction = { wave, xpBonus, xpPct: xpPct || 20 };
    }
    const weatherFronts = [];
    if (Array.isArray(item.weatherFronts)) {
      for (const entry of item.weatherFronts.slice(0, 16)) {
        if (!entry || typeof entry !== 'object') continue;
        const id = typeof entry.id === 'string' ? entry.id.trim() : '';
        const name = typeof entry.name === 'string' ? entry.name.trim() : '';
        const waves = cleanCount(entry.waves);
        if (!id || waves <= 0) continue;
        const shareRaw = Number(entry.share);
        weatherFronts.push({
          id,
          name: name || id,
          waves,
          share: Number.isFinite(shareRaw) ? Math.max(0, Math.min(1, shareRaw)) : 0,
        });
      }
    }
    const weatherFrontWaves = weatherFronts.reduce((sum, entry) => sum + entry.waves, 0);
    for (const entry of weatherFronts) {
      if (!entry.share && weatherFrontWaves > 0) entry.share = entry.waves / weatherFrontWaves;
    }
    out.push({
      outcome,
      mode,
      mapId: typeof item.mapId === 'string' ? item.mapId : '',
      mapName: typeof item.mapName === 'string' ? item.mapName : '',
      difficulty: typeof item.difficulty === 'string' ? item.difficulty : 'standard',
      difficultyName: typeof item.difficultyName === 'string' ? item.difficultyName : '',
      wave: cleanCount(item.wave),
      waves: cleanCount(item.waves),
      kills: cleanCount(item.kills),
      points: cleanCount(item.points),
      xp: cleanCount(item.xp),
      role: typeof item.role === 'string' && item.role ? item.role : null,
      mutators,
      weather: typeof item.weather === 'string' && item.weather ? item.weather : 'clear',
      duration,
      bounties,
      airdrops,
      extraction,
      weatherFronts,
      completedAt: Number.isFinite(completedAt) && completedAt > 0 ? completedAt : 0,
    });
    if (out.length >= RUN_HISTORY_LIMIT) break;
  }
  return out;
}

export function defaultFieldGuide() {
  return { enemies: {}, weapons: {}, maps: {}, trinkets: {} };
}

export function defaultDailyRewardTrack() {
  return { progress: 0, cycleStart: null, claimed: {} };
}

export function defaultDailyWeeklyCrates() {
  return { weekStart: null, completed: 0, claimed: {} };
}

export function normalizeDailyWeeklyCrates(raw) {
  const base = defaultDailyWeeklyCrates();
  if (!raw || typeof raw !== 'object') return base;
  const weekStart = typeof raw.weekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.weekStart) ? raw.weekStart : null;
  if (!weekStart) return base;
  const completed = Math.max(0, Math.min(7, Math.floor(Number(raw.completed) || 0)));
  const claimed = {};
  if (raw.claimed && typeof raw.claimed === 'object') {
    for (const key of ['3', '5']) {
      const value = raw.claimed[key];
      if (typeof value === 'string' && value) claimed[key] = value;
      else if (value === true) claimed[key] = true;
    }
  }
  return { weekStart, completed, claimed };
}

export function normalizeFrozenDays(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key) && value) out[key] = true;
  }
  return out;
}

export function normalizeDailyRewardTrack(raw) {
  const base = defaultDailyRewardTrack();
  if (!raw || typeof raw !== 'object') return base;
  const progress = Math.max(0, Math.min(7, Math.floor(Number(raw.progress) || 0)));
  const cycleStart = typeof raw.cycleStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.cycleStart) ? raw.cycleStart : null;
  const claimed = {};
  if (progress > 0 && raw.claimed && typeof raw.claimed === 'object') {
    for (const [key, value] of Object.entries(raw.claimed)) {
      if (!/^[1-7]$/.test(key)) continue;
      if (typeof value === 'string' && value) claimed[key] = value;
      else if (value === true) claimed[key] = true;
    }
  }
  return { progress, cycleStart: progress > 0 ? cycleStart : null, claimed };
}

function cleanUnlockBucket(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, value] of Object.entries(raw)) {
    if (typeof id === 'string' && id && value) out[id] = true;
  }
  return out;
}

export function normalizeFieldGuide(raw) {
  const base = defaultFieldGuide();
  if (!raw || typeof raw !== 'object') return base;
  return {
    enemies: cleanUnlockBucket(raw.enemies),
    weapons: cleanUnlockBucket(raw.weapons),
    maps: cleanUnlockBucket(raw.maps),
    trinkets: cleanUnlockBucket(raw.trinkets),
  };
}

export function unlockFieldGuide(profile, category, id) {
  if (!profile || !id) return false;
  if (!['enemies', 'weapons', 'maps', 'trinkets'].includes(category)) return false;
  const base = normalizeFieldGuide(profile.fieldGuide);
  if (base[category][id]) return false;
  base[category][id] = true;
  profile.fieldGuide = base;
  saveProfile(profile);
  return true;
}

export function normalizeTrainingDrills(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const id of TRAINING_DRILL_ORDER) {
    const rec = raw[id];
    if (!rec || typeof rec !== 'object') continue;
    const next = {};
    const time = Number(rec.time);
    if (Number.isFinite(time) && time > 0) next.time = Math.round(time * 100) / 100;
    const score = Number(rec.score);
    if (Number.isFinite(score) && score >= 0) next.score = Math.floor(score);
    if (Object.keys(next).length) out[id] = next;
  }
  return out;
}

export function normalizeTrainingDrillHistory(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  for (const id of TRAINING_DRILL_ORDER) {
    const list = raw[id];
    if (!Array.isArray(list)) continue;
    const cleaned = [];
    for (const rec of list) {
      if (!rec || typeof rec !== 'object') continue;
      const entry = { success: !!rec.success };
      let hasValue = false;
      const time = Number(rec.time);
      if (Number.isFinite(time) && time > 0) {
        entry.time = Math.round(time * 100) / 100;
        hasValue = true;
      }
      const score = Number(rec.score);
      if (Number.isFinite(score) && score >= 0) {
        entry.score = Math.floor(score);
        hasValue = true;
      }
      if (!hasValue) continue;
      let date = typeof rec.date === 'string' ? Date.parse(rec.date) : Number(rec.date);
      if (!Number.isFinite(date) || date <= 0) date = Date.now();
      entry.date = Math.round(date);
      cleaned.push(entry);
      if (cleaned.length >= 5) break;
    }
    if (cleaned.length) out[id] = cleaned;
  }
  return out;
}

export function normalizeTrainingPresets(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const p of raw) {
    if (!p || typeof p !== 'object') continue;
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, 24) : '';
    if (!name) continue;
    const weaponId = WEAPONS[p.weaponId] ? p.weaponId : null;
    const roleId = ROLES[p.roleId] ? p.roleId : null;
    const targetId = BOSSES[p.targetId] || ZOMBIES[p.targetId] ? p.targetId : null;
    const weatherId = WEATHERS[p.weatherId] ? p.weatherId : 'clear';
    if (!weaponId || !roleId || !targetId) continue;
    const targetAffix = ZOMBIES[targetId] && ELITE_AFFIXES[p.targetAffix] ? p.targetAffix : 'none';
    const trinketIds = [...new Set((Array.isArray(p.trinketIds) ? p.trinketIds : []).filter((id) => TRINKETS[id]))].slice(
      0,
      MAX_TRINKETS_IN_RUN
    );
    const targetMotion = normalizeTargetMotion(p.targetMotion);
    const id = typeof p.id === 'string' && p.id ? p.id : `training_preset_${out.length}_${Date.now()}`;
    out.push({ id, name, weaponId, roleId, trinketIds, targetId, targetAffix, targetMotion, weatherId });
    if (out.length >= 3) break;
  }
  return out;
}

export function defaultProfile() {
  return {
    level: 1,
    xp: 0,
    wins: 0,
    runs: 0,
    totalKills: 0,
    totalPoints: 0,
    bonusPerkPoints: 0,
    scrap: 0,
    milestonesClaimed: {},
    career: defaultCareer(),
    bestWave: {},
    endlessBest: {},
    weatherBest: {},
    bossRushBest: {},
    zombieBest: {},
    mutatorBest: {},
    medals: {},
    craftedVariants: {},
    fieldGuide: defaultFieldGuide(),
    perks: {},
    mapWeather: {},
    loadoutPresets: [],
    scrapExchange: defaultScrapExchange(),
    trainingDrills: {},
    trainingDrillHistory: {},
    trainingPresets: [],
    daily: {
      days: {},
      streak: 0,
      bestStreak: 0,
      rewardTrack: defaultDailyRewardTrack(),
      freezeTokens: 0,
      freezeTokenPurchaseWeek: null,
      frozenDays: {},
      weeklyCrates: defaultDailyWeeklyCrates(),
    },
    runHistory: [],
    settings: {
      sfx: 0.75,
      music: 0.45,
      shake: true,
      brightness: 1,
      touch: 'auto',
      aimAssist: true,
      difficulty: 'standard',
    },
  };
}

function cleanMilestoneClaims(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, value] of Object.entries(raw)) {
    if (typeof id !== 'string' || !id || !value) continue;
    out[id] = typeof value === 'number' && Number.isFinite(value) ? value : true;
  }
  return out;
}

export function loadProfile() {
  const base = defaultProfile();
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return base;
    const dailyData = data.daily && typeof data.daily === 'object' ? data.daily : {};
    return {
      ...base,
      ...data,
      bonusPerkPoints: Math.max(0, Math.floor(Number(data.bonusPerkPoints) || 0)),
      scrap: Math.max(0, Math.floor(Number(data.scrap) || 0)),
      milestonesClaimed: cleanMilestoneClaims(data.milestonesClaimed),
      career: normalizeCareer(data.career),
      bestWave: { ...(data.bestWave || {}) },
      endlessBest: { ...(data.endlessBest || {}) },
      weatherBest: data.weatherBest && typeof data.weatherBest === 'object' ? { ...data.weatherBest } : {},
      bossRushBest: { ...(data.bossRushBest || {}) },
      zombieBest: { ...(data.zombieBest || {}) },
      mutatorBest: { ...(data.mutatorBest || {}) },
      medals: { ...(data.medals || {}) },
      craftedVariants: { ...(data.craftedVariants || {}) },
      fieldGuide: normalizeFieldGuide(data.fieldGuide),
      perks: { ...(data.perks || {}) },
      mapWeather: { ...(data.mapWeather || {}) },
      loadoutPresets: Array.isArray(data.loadoutPresets)
        ? data.loadoutPresets
            .filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.name === 'string')
            .slice(0, 3)
            .map((p) => ({
              id: p.id,
              name: String(p.name).slice(0, 28),
              mapId: typeof p.mapId === 'string' ? p.mapId : 'oldhouse',
              difficultyId: typeof p.difficultyId === 'string' ? p.difficultyId : 'standard',
              mode: typeof p.mode === 'string' ? p.mode : 'survivor',
              weather: typeof p.weather === 'string' ? p.weather : 'clear',
              items: Array.isArray(p.items) ? p.items.filter((x) => typeof x === 'string') : [],
              role: typeof p.role === 'string' ? p.role : 'assault',
              mutators: Array.isArray(p.mutators) ? p.mutators.filter((x) => typeof x === 'string') : [],
            }))
        : [],
      scrapExchange: normalizeScrapExchange(data.scrapExchange),
      trainingDrills: normalizeTrainingDrills(data.trainingDrills),
      trainingDrillHistory: normalizeTrainingDrillHistory(data.trainingDrillHistory),
      trainingPresets: normalizeTrainingPresets(data.trainingPresets),
      daily: {
        ...base.daily,
        ...dailyData,
        days: dailyData.days && typeof dailyData.days === 'object' ? { ...dailyData.days } : {},
        rewardTrack: normalizeDailyRewardTrack(dailyData.rewardTrack),
        freezeTokens: Math.max(0, Math.floor(Number(dailyData.freezeTokens) || 0)),
        freezeTokenPurchaseWeek: typeof dailyData.freezeTokenPurchaseWeek === 'string' ? dailyData.freezeTokenPurchaseWeek : null,
        frozenDays: normalizeFrozenDays(dailyData.frozenDays),
        weeklyCrates: normalizeDailyWeeklyCrates(dailyData.weeklyCrates),
      },
      runHistory: normalizeRunHistory(data.runHistory),
      settings: { ...base.settings, ...(data.settings || {}) },
    };
  } catch (err) {
    return base;
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (err) {
    // Storage unavailable (private mode etc.) - game still works for this session.
  }
}

export function addXP(profile, amount) {
  const result = { gained: Math.max(0, Math.round(amount)), levelsGained: 0, newLevel: profile.level };
  profile.xp += result.gained;
  while (profile.level < MAX_PROFILE_LEVEL && profile.xp >= xpForNextLevel(profile.level)) {
    profile.xp -= xpForNextLevel(profile.level);
    profile.level++;
    result.levelsGained++;
  }
  if (profile.level >= MAX_PROFILE_LEVEL) profile.xp = Math.min(profile.xp, xpForNextLevel(MAX_PROFILE_LEVEL));
  result.newLevel = profile.level;
  return result;
}

export function loadLoadout() {
  try {
    const raw = localStorage.getItem(LOADOUT_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && typeof data === 'object') return data;
    }
  } catch (err) {
    /* ignore */
  }
  return { map: 'oldhouse', difficulty: 'standard', items: ['crowbar', 'battleaxe_pistol', 'tool_barricade'] };
}

export function saveLoadout(loadout) {
  try {
    localStorage.setItem(LOADOUT_KEY, JSON.stringify(loadout));
  } catch (err) {
    /* ignore */
  }
}

export function clearProfile() {
  try {
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem(LOADOUT_KEY);
  } catch (err) {
    /* ignore */
  }
}

export function prefersTouch() {
  return (
    (typeof window !== 'undefined' && 'ontouchstart' in window) ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );
}

export function $id(id) {
  return document.getElementById(id);
}
