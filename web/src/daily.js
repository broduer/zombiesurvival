// Deterministic daily challenge board: dates, seeded challenge definitions and streak tracking.

import { seededRng, hashString, formatTime, defaultDailyRewardTrack, normalizeDailyRewardTrack, normalizeFrozenDays, defaultDailyWeeklyCrates, normalizeDailyWeeklyCrates } from './utils.js';
import { DIFFICULTIES, MUTATORS, MUTATOR_ORDER, ROLES, ROLE_ORDER, MEDALS, WEATHERS, WEATHER_ORDER } from './config.js';
import { MAP_LIST } from './maps.js';

export const DAILY_STREAK_TRACK_LENGTH = 7;
export const DAILY_STREAK_REWARDS = [
  { day: 3, xp: 150, scrap: 10, perkPoints: 0 },
  { day: 5, xp: 0, scrap: 0, perkPoints: 1 },
  { day: 7, xp: 400, scrap: 25, perkPoints: 0 },
];
export const DAILY_STREAK_REWARD_DAYS = DAILY_STREAK_REWARDS.map((r) => r.day);
export const DAILY_WEEKLY_CRATES = [
  { threshold: 3, name: 'Weekly Bonus Crate', xp: 200, scrap: 15, perkPoints: 0 },
  { threshold: 5, name: 'Grand Weekly Crate', xp: 300, scrap: 0, perkPoints: 1 },
];
export const DAILY_WEEKLY_CRATE_THRESHOLDS = DAILY_WEEKLY_CRATES.map((c) => c.threshold);
export const DAILY_MEDAL_ORDER = ['first_seed', 'three_day_run', 'full_cycle', 'streak_keeper'];
export const DAILY_BONUS_REWARD = { xp: 100, scrap: 5 };

const DAILY_BONUS_POOLS = {
  survivor: [
    { id: 'melee_kills', kind: 'counter', stat: 'meleeKills', name: 'Close Quarters', desc: 'Kill 5 zombies with melee attacks.', target: 5 },
    { id: 'keep_barricades', kind: 'keep_barricades', name: 'Hold the Line', desc: 'Complete the daily run without losing a barricade.', target: 1 },
    { id: 'boss_kill', kind: 'counter', stat: 'bossKills', name: 'Giant Hunter', desc: 'Eliminate a boss zombie.', target: 1 },
    { id: 'beat_time', kind: 'time', name: 'Against the Clock', desc: 'Complete the daily challenge within 5:00.', target: 300 },
  ],
  endless: [
    { id: 'melee_kills', kind: 'counter', stat: 'meleeKills', name: 'Close Quarters', desc: 'Kill 5 zombies with melee attacks.', target: 5 },
    { id: 'keep_barricades', kind: 'keep_barricades', name: 'Hold the Line', desc: 'Complete the daily run without losing a barricade.', target: 1 },
    { id: 'boss_kill', kind: 'counter', stat: 'bossKills', name: 'Giant Hunter', desc: 'Eliminate a boss zombie.', target: 1 },
    { id: 'endless_time', kind: 'time', name: 'Against the Clock', desc: 'Reach the target waves within 7:00.', target: 420 },
  ],
  zombie: [
    { id: 'infect_survivors', kind: 'counter', stat: 'survivorsInfected', name: 'Spread the Infection', desc: 'Infect 2 survivors in this run.', target: 2 },
    { id: 'damage_survivors', kind: 'counter', stat: 'damageToSurvivors', name: 'Tear Them Down', desc: 'Deal 250 damage to survivors.', target: 250 },
    { id: 'buy_evolutions', kind: 'counter', stat: 'evolutionsBought', name: 'Apex Predator', desc: 'Buy 2 evolution upgrades.', target: 2 },
    { id: 'outbreak_time', kind: 'time', name: 'Quick Outbreak', desc: 'Win the outbreak within 4:00.', target: 240 },
  ],
};

export function getDailyBonusObjective(dateKey, mode) {
  const key = isDateKey(dateKey) ? dateKey : todayKey();
  const pool = DAILY_BONUS_POOLS[mode] || DAILY_BONUS_POOLS.survivor;
  const rng = seededRng(hashString(`zs-daily-bonus-v1:${key}`));
  const def = pool[Math.floor(rng() * pool.length)] || pool[0];
  return { ...def, rewardXp: DAILY_BONUS_REWARD.xp, rewardScrap: DAILY_BONUS_REWARD.scrap };
}

export function dailyBonusProgress(objective, stats = {}, time = 0) {
  if (!objective) return null;
  const base = { ...objective };
  if (objective.kind === 'counter') {
    const current = Math.max(0, Number(stats[objective.stat]) || 0);
    return { ...base, current, progress: Math.min(objective.target, current), completed: current >= objective.target };
  }
  if (objective.kind === 'keep_barricades') {
    const lost = Math.max(0, Number(stats.barricadesLost) || 0);
    return { ...base, current: lost, progress: lost === 0 ? 1 : 0, completed: lost === 0 };
  }
  if (objective.kind === 'time') {
    const elapsed = Math.max(0, Number(time) || 0);
    return { ...base, current: elapsed, progress: Math.min(objective.target, elapsed), completed: false, onPace: elapsed <= objective.target };
  }
  return { ...base, current: 0, progress: 0, completed: false };
}

export function evaluateDailyBonusObjective(objective, result, dailyCompleted = false) {
  if (!objective || !result) return null;
  const base = {
    id: objective.id,
    kind: objective.kind,
    name: objective.name,
    desc: objective.desc,
    target: objective.target,
    rewardXp: objective.rewardXp ?? DAILY_BONUS_REWARD.xp,
    rewardScrap: objective.rewardScrap ?? DAILY_BONUS_REWARD.scrap,
  };
  if (objective.kind === 'counter') {
    const current = Math.max(0, Number(result[objective.stat]) || 0);
    return { ...base, current, progress: Math.min(objective.target, current), completed: current >= objective.target };
  }
  if (objective.kind === 'keep_barricades') {
    const lost = Math.max(0, Number(result.barricadesLost) || 0);
    return { ...base, current: lost, progress: lost === 0 ? 1 : 0, completed: !!dailyCompleted && lost === 0 };
  }
  if (objective.kind === 'time') {
    const elapsed = Math.max(0, Number(result.time) || 0);
    return { ...base, current: elapsed, progress: Math.min(objective.target, elapsed), completed: !!dailyCompleted && elapsed <= objective.target };
  }
  return { ...base, current: 0, progress: 0, completed: false };
}

function dailyHistorySummary(daily) {
  const days = daily?.days || {};
  const frozen = daily?.frozenDays || {};
  const completedKeys = Object.keys(days)
    .filter((key) => days[key]?.completed)
    .sort();
  let maxStreak = 0;
  if (completedKeys.length) {
    const endKey = completedKeys[completedKeys.length - 1];
    let cursor = completedKeys[0];
    let chain = 0;
    for (let i = 0; i < 3700 && cursor <= endKey; i++) {
      if (days[cursor]?.completed) {
        chain++;
        if (chain > maxStreak) maxStreak = chain;
      } else if (!frozen[cursor]) {
        chain = 0;
      }
      cursor = shiftDateKey(cursor, 1);
    }
  }
  return { completedCount: completedKeys.length, maxStreak };
}

export function getNewDailyMedals(profile, referenceKey) {
  profile.daily = profile.daily || { days: {}, streak: 0, bestStreak: 0 };
  const daily = profile.daily;
  const owned = profile.medals && typeof profile.medals === 'object' ? profile.medals : {};
  const history = dailyHistorySummary(daily);
  const currentStreak = computeDailyStreak(daily, referenceKey);
  const bestStreak = Math.max(Number(daily.bestStreak) || 0, currentStreak, history.maxStreak);
  const progress = Math.max(0, Math.min(DAILY_STREAK_TRACK_LENGTH, Math.floor(Number(daily.rewardTrack?.progress) || 0)));
  const claimed7 = !!(daily.rewardTrack?.claimed && daily.rewardTrack.claimed['7']);
  const fullCycle = progress >= DAILY_STREAK_TRACK_LENGTH || claimed7 || history.maxStreak >= DAILY_STREAK_TRACK_LENGTH;
  const newly = [];
  if (history.completedCount >= 1 && !owned.first_seed && MEDALS.first_seed) {
    newly.push({ id: 'first_seed', ...MEDALS.first_seed });
  }
  if (bestStreak >= 3 && !owned.three_day_run && MEDALS.three_day_run) {
    newly.push({ id: 'three_day_run', ...MEDALS.three_day_run });
  }
  if (fullCycle && !owned.full_cycle && MEDALS.full_cycle) {
    newly.push({ id: 'full_cycle', ...MEDALS.full_cycle });
  }
  if (bestStreak >= 14 && !owned.streak_keeper && MEDALS.streak_keeper) {
    newly.push({ id: 'streak_keeper', ...MEDALS.streak_keeper });
  }
  return newly;
}

export function awardDailyMedals(profile, referenceKey) {
  const newly = getNewDailyMedals(profile, referenceKey);
  if (!newly.length) return [];
  profile.medals = profile.medals && typeof profile.medals === 'object' ? profile.medals : {};
  for (const medal of newly) {
    profile.medals[medal.id] = (profile.medals[medal.id] || 0) + 1;
  }
  return newly;
}

export function dailyStreakRewardForDay(day) {
  return DAILY_STREAK_REWARDS.find((r) => r.day === Number(day)) || null;
}

export function dailyStreakRewardLabel(reward) {
  if (!reward) return '';
  const parts = [];
  if (reward.xp) parts.push(`+${reward.xp} XP`);
  if (reward.scrap) parts.push(`+${reward.scrap} scrap`);
  if (reward.perkPoints) parts.push(`+${reward.perkPoints} bonus perk point${reward.perkPoints === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

export function nextDailyStreakReward(track) {
  const progress = Math.max(0, Math.min(DAILY_STREAK_TRACK_LENGTH, Math.floor(Number(track?.progress) || 0)));
  if (progress >= DAILY_STREAK_TRACK_LENGTH) return null;
  const reward = DAILY_STREAK_REWARDS.find((r) => r.day > progress);
  if (!reward) return null;
  return { ...reward, label: dailyStreakRewardLabel(reward), daysRemaining: reward.day - progress };
}

export function dailyWeekStartKey(dateKey) {
  const key = isDateKey(dateKey) ? dateKey : todayKey();
  const weekday = dateFromKey(key).getDay();
  return shiftDateKey(key, -((weekday + 6) % 7));
}

export function nextDailyWeeklyCrate(state) {
  const completed = Math.max(0, Math.min(7, Math.floor(Number(state?.completed) || 0)));
  if (completed >= 5) return null;
  const crate = DAILY_WEEKLY_CRATES.find((c) => c.threshold > completed);
  if (!crate) return null;
  return { ...crate, label: dailyStreakRewardLabel(crate), completionsRemaining: crate.threshold - completed };
}

export function syncDailyWeeklyCrates(profile, referenceKey) {
  profile.daily = profile.daily || { days: {}, streak: 0, bestStreak: 0 };
  profile.daily.days = profile.daily.days || {};
  const prev = normalizeDailyWeeklyCrates(profile.daily.weeklyCrates);
  const weekStart = dailyWeekStartKey(referenceKey);
  const days = profile.daily.days;
  let completed = 0;
  for (let i = 0; i < 7; i++) {
    const key = shiftDateKey(weekStart, i);
    if (key <= referenceKey && days[key]?.completed) completed++;
  }
  let claimed = {};
  let reset = false;
  if (prev.weekStart === weekStart) {
    claimed = { ...prev.claimed };
  } else {
    reset = prev.weekStart !== null || prev.completed > 0 || Object.keys(prev.claimed).length > 0;
  }
  const newlyClaimed = [];
  for (const crate of DAILY_WEEKLY_CRATES) {
    const key = String(crate.threshold);
    if (completed >= crate.threshold && !claimed[key]) {
      claimed[key] = referenceKey;
      newlyClaimed.push(crate);
    }
  }
  const state = { weekStart, completed, claimed };
  const changed = JSON.stringify(prev) !== JSON.stringify(state);
  profile.daily.weeklyCrates = state;
  return { ...state, newlyClaimed, reset, changed };
}

function dayIsGood(days, frozen, key) {
  return !!days[key]?.completed || !!frozen[key];
}

function findCycleStart(days, frozen, referenceKey, progress) {
  if (progress <= 0) return null;
  let cursor = referenceKey;
  if (!dayIsGood(days, frozen, cursor)) cursor = shiftDateKey(cursor, -1);
  let counted = 0;
  for (let i = 0; i < 3670 && cursor; i++) {
    if (days[cursor]?.completed) {
      counted++;
      if (counted === progress) return cursor;
    } else if (!frozen[cursor]) {
      return null;
    }
    cursor = shiftDateKey(cursor, -1);
  }
  return null;
}

function findLastCompletedKey(days, frozen, referenceKey) {
  let cursor = referenceKey;
  if (!dayIsGood(days, frozen, cursor)) cursor = shiftDateKey(cursor, -1);
  for (let i = 0; i < 3670 && cursor; i++) {
    if (days[cursor]?.completed) return cursor;
    if (!frozen[cursor]) return null;
    cursor = shiftDateKey(cursor, -1);
  }
  return null;
}

export function syncDailyRewardTrack(profile, referenceKey) {
  profile.daily = profile.daily || { days: {}, streak: 0, bestStreak: 0 };
  profile.daily.days = profile.daily.days || {};
  profile.daily.freezeTokens = Math.max(0, Math.floor(Number(profile.daily.freezeTokens) || 0));
  profile.daily.frozenDays = normalizeFrozenDays(profile.daily.frozenDays);
  const days = profile.daily.days;
  const frozen = profile.daily.frozenDays;
  const prev = normalizeDailyRewardTrack(profile.daily.rewardTrack);
  const prevTokens = profile.daily.freezeTokens;
  const prevFrozen = { ...frozen };
  const todayRec = days[referenceKey];
  const todayFrozen = !!frozen[referenceKey];
  const todayCompleted = !!todayRec?.completed || todayFrozen;
  const inProgress = !!todayRec && !!todayRec.attempted && !todayRec.completed && !todayRec.finishedAt && !todayRec.result && !todayFrozen;
  const todayFailed = !!todayRec && !!todayRec.attempted && !todayRec.completed && !inProgress && !todayFrozen;

  const frozenDaysAdded = [];
  let tokensSpent = 0;
  if (!inProgress && profile.daily.freezeTokens > 0) {
    const hasAnyGoodDay =
      Object.keys(frozen).some((k) => frozen[k]) || Object.keys(days).some((k) => days[k]?.completed);
    if (hasAnyGoodDay) {
      let evalEnd;
      let evalEndGood;
      if (todayCompleted) {
        evalEnd = referenceKey;
        evalEndGood = true;
      } else if (todayFailed) {
        evalEnd = referenceKey;
        evalEndGood = false;
      } else {
        evalEnd = shiftDateKey(referenceKey, -1);
        evalEndGood = dayIsGood(days, frozen, evalEnd);
      }
      const gapDays = [];
      let cursor = evalEndGood ? shiftDateKey(evalEnd, -1) : evalEnd;
      let prevGood = null;
      for (let i = 0; i < 3670 && cursor; i++) {
        if (dayIsGood(days, frozen, cursor)) {
          prevGood = cursor;
          break;
        }
        gapDays.push(cursor);
        cursor = shiftDateKey(cursor, -1);
      }
      if (prevGood && gapDays.length > 0 && gapDays.length <= profile.daily.freezeTokens) {
        for (const key of gapDays) {
          if (!frozen[key]) {
            frozen[key] = true;
            frozenDaysAdded.push(key);
          }
        }
        tokensSpent = gapDays.length;
        profile.daily.freezeTokens -= tokensSpent;
      }
    }
  }

  const effectiveRef = inProgress ? shiftDateKey(referenceKey, -1) : referenceKey;
  const streak = computeDailyStreak(profile.daily, effectiveRef);
  let progress = 0;
  let cycleStart = null;
  let lastCompletedKey = null;
  if (streak > 0) {
    progress = ((streak - 1) % DAILY_STREAK_TRACK_LENGTH) + 1;
    cycleStart = findCycleStart(days, frozen, effectiveRef, progress);
    lastCompletedKey = findLastCompletedKey(days, frozen, effectiveRef);
  }
  let claimed = {};
  let reset = false;
  if (progress === 0) {
    reset = prev.progress !== 0 || prev.cycleStart !== null || Object.keys(prev.claimed).length > 0;
  } else if (prev.cycleStart !== cycleStart) {
    reset = prev.progress > 0 || Object.keys(prev.claimed).length > 0;
  } else {
    claimed = { ...prev.claimed };
  }
  const newlyClaimed = [];
  let tokensAwarded = 0;
  if (progress > 0 && cycleStart) {
    const claimDate = lastCompletedKey || cycleStart || referenceKey;
    for (const reward of DAILY_STREAK_REWARDS) {
      const key = String(reward.day);
      if (progress >= reward.day && !claimed[key]) {
        claimed[key] = claimDate;
        newlyClaimed.push(reward);
        if (reward.day === DAILY_STREAK_TRACK_LENGTH) {
          profile.daily.freezeTokens += 1;
          tokensAwarded += 1;
        }
      }
    }
  }
  const track = { progress, cycleStart, claimed };
  const changed =
    JSON.stringify(prev) !== JSON.stringify(track) ||
    prevTokens !== profile.daily.freezeTokens ||
    JSON.stringify(prevFrozen) !== JSON.stringify(frozen);
  profile.daily.rewardTrack = track;
  return {
    ...track,
    streak,
    reset,
    changed,
    newlyClaimed,
    tokensAwarded,
    tokensSpent,
    frozenDaysAdded,
    freezeTokens: profile.daily.freezeTokens,
  };
}

export function applyDailyStreakRewards(profile, rewards) {
  if (!profile) return 0;
  profile.scrap = Math.max(0, Math.floor(Number(profile.scrap) || 0));
  profile.bonusPerkPoints = Math.max(0, Math.floor(Number(profile.bonusPerkPoints) || 0));
  let xp = 0;
  for (const reward of Array.isArray(rewards) ? rewards : []) {
    if (!reward) continue;
    xp += Math.max(0, Math.round(Number(reward.xp) || 0));
    profile.scrap += Math.max(0, Math.floor(Number(reward.scrap) || 0));
    profile.bonusPerkPoints += Math.max(0, Math.floor(Number(reward.perkPoints) || 0));
  }
  return xp;
}

const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DAILY_LOADOUT = ['crowbar', 'battleaxe_pistol', 'tool_barricade'];

export function isDateKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateFromKey(key) {
  const parts = String(key || '').split('-').map((n) => Number(n));
  const y = Number.isFinite(parts[0]) ? parts[0] : 2026;
  const m = Number.isFinite(parts[1]) ? parts[1] : 1;
  const d = Number.isFinite(parts[2]) ? parts[2] : 1;
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function shiftDateKey(key, delta) {
  const dt = dateFromKey(key);
  dt.setDate(dt.getDate() + delta);
  return todayKey(dt);
}

export function lastNDateKeys(endKey, count = 7) {
  const out = [];
  for (let i = count - 1; i >= 0; i--) out.push(shiftDateKey(endKey, -i));
  return out;
}

export function dailyDateParts(key) {
  const dt = dateFromKey(key);
  const weekday = dt.getDay();
  const month = dt.getMonth();
  return {
    key,
    year: dt.getFullYear(),
    month: month + 1,
    day: dt.getDate(),
    weekdayLong: WEEKDAYS_LONG[weekday],
    weekdayShort: WEEKDAYS_SHORT[weekday],
    monthLong: MONTHS_LONG[month],
    monthShort: MONTHS_SHORT[month],
  };
}

export function formatDailyLongDate(key) {
  const p = dailyDateParts(key);
  return `${p.weekdayLong}, ${p.day} ${p.monthLong} ${p.year}`;
}

export function formatDailyShortDate(key) {
  const p = dailyDateParts(key);
  return `${p.weekdayShort} ${p.day} ${p.monthShort}`;
}

const challengeCache = new Map();

export function getDailyChallenge(dateKey) {
  const key = isDateKey(dateKey) ? dateKey : todayKey();
  if (challengeCache.has(key)) return challengeCache.get(key);
  const seed = hashString(`zs-daily-challenge-v1:${key}`);
  const rng = seededRng(seed);
  const map = MAP_LIST[Math.floor(rng() * MAP_LIST.length)] || MAP_LIST[0];
  const diffRoll = rng();
  const difficultyId = diffRoll < 0.45 ? 'standard' : diffRoll < 0.8 ? 'hard' : 'nightmare';
  const modeRoll = rng();
  const mode = modeRoll < 1 / 3 ? 'survivor' : modeRoll < 2 / 3 ? 'endless' : 'zombie';
  let mutatorId = null;
  let role = null;
  let targetWaves = null;
  let zombieCondition = null;
  if (mode === 'zombie') {
    zombieCondition = rng() < 0.5 ? 'classic_only' : 'no_evolutions';
  } else {
    mutatorId = MUTATOR_ORDER[Math.floor(rng() * MUTATOR_ORDER.length)];
    role = ROLE_ORDER[Math.floor(rng() * ROLE_ORDER.length)];
    if (mode === 'endless') {
      const waves = [8, 10, 12];
      targetWaves = waves[Math.floor(rng() * waves.length)];
    }
  }
  const diff = DIFFICULTIES[difficultyId] || { id: difficultyId, name: difficultyId };
  const modeNames = { survivor: 'Survivor', endless: 'Endless', zombie: 'Zombie' };
  const weatherId = WEATHER_ORDER[Math.floor(rng() * WEATHER_ORDER.length)] || 'clear';
  const weatherDef = WEATHERS[weatherId] || WEATHERS.clear;
  const rewardBase = difficultyId === 'nightmare' ? 420 : difficultyId === 'hard' ? 300 : 200;
  const modeBonus = mode === 'survivor' ? 0 : 80;
  const rewardXp = Math.round((rewardBase + modeBonus) / 10) * 10;

  let conditionLabel;
  let conditionDesc;
  let objective;
  if (mode === 'zombie') {
    if (zombieCondition === 'classic_only') {
      conditionLabel = 'Classic only';
      conditionDesc = 'No class switching — play the whole outbreak as the Classic Zombie.';
    } else {
      conditionLabel = 'No evolutions';
      conditionDesc = 'Evolution upgrades are locked for this outbreak.';
    }
    objective = 'Turn all three survivors before wave 6 ends';
  } else {
    const mut = MUTATORS[mutatorId];
    const roleDef = ROLES[role];
    conditionLabel = `${mut.name} · ${roleDef.name} role`;
    conditionDesc = `${mut.name}: ${mut.desc} ${roleDef.name}: ${roleDef.desc}`;
    objective = mode === 'endless' ? `Survive to wave ${targetWaves}` : 'Survive all six waves';
  }

  const challenge = {
    dateKey: key,
    seed,
    mapId: map.id,
    mapName: map.name,
    mapSubtitle: map.subtitle,
    mapBlurb: map.blurb,
    mapThreat: map.threat,
    difficultyId,
    difficultyName: diff.name,
    mode,
    modeName: modeNames[mode],
    role,
    roleName: role ? ROLES[role].name : null,
    roleDesc: role ? ROLES[role].desc : null,
    mutatorId,
    mutatorName: mutatorId ? MUTATORS[mutatorId].name : null,
    mutatorDesc: mutatorId ? MUTATORS[mutatorId].desc : null,
    zombieCondition,
    targetWaves,
    weather: weatherId,
    weatherId,
    weatherName: weatherDef.name,
    weatherDesc: weatherDef.desc,
    weatherEffect: weatherDef.effectDesc,
    objective,
    conditionLabel,
    conditionDesc,
    rewardXp,
    bonusObjective: getDailyBonusObjective(key, mode),
  };
  challengeCache.set(key, challenge);
  return challenge;
}

export function dailyWeatherForChallenge(challenge, record = null) {
  let id = null;
  if (record) {
    const recordId = record.weather || record.result?.weather;
    id = typeof recordId === 'string' && WEATHERS[recordId] ? recordId : 'clear';
  } else {
    const challengeId = challenge?.weather || challenge?.weatherId;
    id = typeof challengeId === 'string' && WEATHERS[challengeId] ? challengeId : 'clear';
  }
  const def = WEATHERS[id] || WEATHERS.clear;
  return { id: def.id, name: def.name, desc: def.desc, effect: def.effect, effectDesc: def.effectDesc, def };
}

export function evaluateDailyResult(challenge, result) {
  if (!challenge || !result) return { completed: false, mismatch: false };
  const modeOk =
    challenge.mode === 'zombie'
      ? result.mode === 'zombie'
      : challenge.mode === 'endless'
        ? result.mode === 'endless'
        : result.mode !== 'zombie' && result.mode !== 'endless';
  const mapOk = result.mapId === challenge.mapId;
  const diffOk = result.difficulty === challenge.difficultyId;
  if (!modeOk || !mapOk || !diffOk) return { completed: false, mismatch: true };
  let completed;
  if (challenge.mode === 'endless') completed = (result.wavesSurvived || 0) >= (challenge.targetWaves || 10);
  else completed = !!result.victory;
  return { completed, mismatch: false };
}

export function dailyResultSummary(result) {
  return {
    victory: !!result.victory,
    waveReached: result.waveReached || 0,
    wavesSurvived: result.wavesSurvived || 0,
    time: Math.round((result.time || 0) * 10) / 10,
    kills: result.kills || 0,
    survivorsInfected: result.survivorsInfected || 0,
    meleeKills: result.meleeKills || 0,
    barricadesLost: result.barricadesLost || 0,
    bossKills: result.bossKills || 0,
    evolutionsBought: result.evolutionsBought || 0,
    damageToSurvivors: result.damageToSurvivors || 0,
    weather: result.weather && WEATHERS[result.weather] ? result.weather : 'clear',
    rewardXp: 0,
  };
}

export function dailyResultLabel(challenge, dayRecordOrSummary) {
  const summary = dayRecordOrSummary?.result || dayRecordOrSummary;
  if (!summary) return 'No attempt recorded';
  const mode = challenge?.mode || 'survivor';
  if (mode === 'endless') {
    return `${summary.wavesSurvived || 0} waves survived · ${formatTime(summary.time || 0)} · ${summary.kills || 0} kills`;
  }
  if (mode === 'zombie') {
    return `${summary.survivorsInfected || 0}/3 infected · wave ${summary.waveReached || 0} · ${formatTime(summary.time || 0)}`;
  }
  return `${summary.victory ? 'Victory' : `Wave ${summary.waveReached || 0}`} · ${summary.kills || 0} kills · ${formatTime(summary.time || 0)}`;
}

export function computeDailyStreak(daily, referenceKey) {
  const days = daily?.days || {};
  const frozen = daily?.frozenDays || {};
  const today = days[referenceKey];
  const todayFrozen = !!frozen[referenceKey];
  if (today && today.attempted && !today.completed && !todayFrozen) return 0;
  let cursor = today?.completed ? referenceKey : shiftDateKey(referenceKey, -1);
  let streak = 0;
  for (let i = 0; i < 3670 && cursor; i++) {
    if (days[cursor]?.completed) streak++;
    else if (!frozen[cursor]) break;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function syncDailyStreak(profile, referenceKey) {
  profile.daily = profile.daily || { days: {}, streak: 0, bestStreak: 0, rewardTrack: defaultDailyRewardTrack(), weeklyCrates: defaultDailyWeeklyCrates() };
  profile.daily.days = profile.daily.days || {};
  profile.daily.rewardTrack = normalizeDailyRewardTrack(profile.daily.rewardTrack);
  profile.daily.freezeTokens = Math.max(0, Math.floor(Number(profile.daily.freezeTokens) || 0));
  profile.daily.frozenDays = normalizeFrozenDays(profile.daily.frozenDays);
  profile.daily.weeklyCrates = normalizeDailyWeeklyCrates(profile.daily.weeklyCrates);
  const streak = computeDailyStreak(profile.daily, referenceKey);
  const bestStreak = Math.max(profile.daily.bestStreak || 0, streak);
  profile.daily.streak = streak;
  profile.daily.bestStreak = bestStreak;
  return { streak, bestStreak };
}
