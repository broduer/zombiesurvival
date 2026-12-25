// Small shared helpers: math, RNG, storage, profile progression.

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

export function defaultProfile() {
  return {
    level: 1,
    xp: 0,
    wins: 0,
    runs: 0,
    totalKills: 0,
    totalPoints: 0,
    bestWave: {},
    endlessBest: {},
    bossRushBest: {},
    zombieBest: {},
    mutatorBest: {},
    medals: {},
    craftedVariants: {},
    perks: {},
    mapWeather: {},
    loadoutPresets: [],
    daily: { days: {}, streak: 0, bestStreak: 0 },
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
      bestWave: { ...(data.bestWave || {}) },
      endlessBest: { ...(data.endlessBest || {}) },
      bossRushBest: { ...(data.bossRushBest || {}) },
      zombieBest: { ...(data.zombieBest || {}) },
      mutatorBest: { ...(data.mutatorBest || {}) },
      medals: { ...(data.medals || {}) },
      craftedVariants: { ...(data.craftedVariants || {}) },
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
      daily: {
        ...base.daily,
        ...dailyData,
        days: dailyData.days && typeof dailyData.days === 'object' ? { ...dailyData.days } : {},
      },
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
