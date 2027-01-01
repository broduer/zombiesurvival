// Solo Training Range: standalone live-fire sandbox with practice targets.

import { WEAPONS, ROLES, TRINKETS, ZOMBIES, BOSSES, WEATHERS, MAX_TRINKETS_IN_RUN, TRAINING_DRILL_BY_ID, TRAINING_DRILL_ORDER, MEDALS, ELITE_AFFIXES, ROLE_ORDER, WEATHER_ORDER, BESTIARY_ORDER } from './config.js';
import { clamp, angleDiff, rand, dist2, normalizeTargetMotion } from './utils.js';
import { Renderer } from './render.js';

const ARENA_W = 520;
const ARENA_H = 325;
const PLAYER_START = { x: 145, y: 162 };
const TARGET_START = { x: 375, y: 162 };
const MELEE_GAP = 36;
const PLAYER_RADIUS = 12;
const BASE_MOVE_SPEED = 190;
const RESPAWN_DELAY = 1.25;
const MAX_FLOATERS = 42;
const MAX_PARTICLES = 180;
const RANGE_BLIZZARD_FIRST_MIN = 2.5;
const RANGE_BLIZZARD_FIRST_MAX = 4.5;
const RANGE_BLIZZARD_INTERVAL_MIN = 9;
const RANGE_BLIZZARD_INTERVAL_MAX = 13;
const RANGE_BLIZZARD_WARN_TIME = 2.5;
const RANGE_BLIZZARD_GUST_TIME = 5.5;
const RANGE_DUSTWALL_FIRST_MIN = 2.5;
const RANGE_DUSTWALL_FIRST_MAX = 4.5;
const RANGE_DUSTWALL_INTERVAL_MIN = 9;
const RANGE_DUSTWALL_INTERVAL_MAX = 13;
const RANGE_DUSTWALL_WARN_TIME = 2.5;
const RANGE_DUSTWALL_TIME = 5.5;
const RANGE_HAILBURST_FIRST_MIN = 2.5;
const RANGE_HAILBURST_FIRST_MAX = 4.5;
const RANGE_HAILBURST_INTERVAL_MIN = 9;
const RANGE_HAILBURST_INTERVAL_MAX = 13;
const RANGE_HAILBURST_WARN_TIME = 2.5;
const RANGE_HAILBURST_TIME = 5.5;
const RANGE_WEATHER_TRANSITION_TIME = 1;
const TARGET_PATROL_MIN_X = TARGET_START.x - 100;
const TARGET_PATROL_MAX_X = TARGET_START.x + 100;
const TARGET_PATROL_SPEED = 90;
const TARGET_SPRINT_SPEED = 240;
const TARGET_SPRINT_PAUSE = 0.6;
const BOSS_PREVIEW_FIRST_DELAY = 1.1;
const BOSS_PREVIEW_COOLDOWN = 2.7;
const BOSS_PREVIEW_DEFS = {
  slam: { type: 'slam', windup: 0.7, effectTime: 0.55, radius: 96, cooldown: 2.7 },
  blink: { type: 'blink', windup: 0.5, effectTime: 0.45, radius: 54, distance: 72, cooldown: 2.8 },
  bones: { type: 'bones', windup: 0.45, effectTime: 0.35, radius: 34, shardCount: 5, shardSpeed: 285, shardLife: 0.85, cooldown: 2.9 },
};
const MAX_SHOT_LOG = 5;
const MAX_HEATMAP_MARKS = 320;
const DPS_SAMPLE_INTERVAL = 0.2;
const DPS_WINDOW_SAMPLES = 150;

export const TARGET_RESILIENCE = {
  normal: { id: 'normal', name: 'Normal', hpMul: 1, desc: 'Standard target health.' },
  tough: { id: 'tough', name: 'Tough', hpMul: 1.5, desc: '50% more target health.' },
  fragile: { id: 'fragile', name: 'Fragile', hpMul: 0.5, desc: 'Half target health.' },
};
export const TARGET_RESILIENCE_ORDER = ['normal', 'tough', 'fragile'];

export function targetResilienceDef(id) {
  return TARGET_RESILIENCE[id] || TARGET_RESILIENCE.normal;
}

export function scaledPracticeHp(baseHp, resilienceId) {
  const base = Math.max(1, Number(baseHp) || 100);
  const mul = targetResilienceDef(resilienceId).hpMul;
  return Math.max(1, Math.round(base * mul));
}

export function rollTrainingSetup({ fixedTargetId = null } = {}) {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const shuffle = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const weaponPool = Object.keys(WEAPONS).filter((id) => WEAPONS[id]);
  const rolePool = ROLE_ORDER.filter((id) => ROLES[id]);
  const trinketPool = shuffle(Object.keys(TRINKETS).filter((id) => TRINKETS[id]));
  const targetPool = [
    ...BESTIARY_ORDER.filter((id) => ZOMBIES[id]),
    ...Object.keys(BOSSES).filter((id) => BOSSES[id] && !BESTIARY_ORDER.includes(id)),
  ];
  const weatherPool = WEATHER_ORDER.filter((id) => WEATHERS[id]);
  const weaponId = pick(weaponPool);
  const roleId = pick(rolePool);
  const trinketCount = Math.floor(Math.random() * (Math.min(MAX_TRINKETS_IN_RUN, trinketPool.length) + 1));
  const trinketIds = trinketPool.slice(0, trinketCount);
  const targetId = fixedTargetId && (ZOMBIES[fixedTargetId] || BOSSES[fixedTargetId]) ? fixedTargetId : pick(targetPool);
  const targetMotion = Math.random() < 0.5 ? 'stationary' : 'patrol';
  const weatherId = pick(weatherPool);
  return { weaponId, roleId, trinketIds, targetId, targetMotion, weatherId };
}

export function trainingDrillMedalEarned(def, rec) {
  if (!def || !def.medalId || !MEDALS[def.medalId] || !rec || typeof rec !== 'object') return false;
  const threshold = Number(def.medalThreshold);
  if (!Number.isFinite(threshold)) return false;
  if (def.metric === 'time') {
    const time = Number(rec.time);
    return Number.isFinite(time) && time > 0 && time <= threshold;
  }
  if (def.metric === 'score') {
    const score = Number(rec.score);
    return Number.isFinite(score) && score >= threshold;
  }
  return false;
}

export function getNewTrainingDrillMedals(profile) {
  const owned = profile?.medals && typeof profile.medals === 'object' ? profile.medals : {};
  const bests = profile?.trainingDrills && typeof profile.trainingDrills === 'object' ? profile.trainingDrills : {};
  const newly = [];
  for (const drillId of TRAINING_DRILL_ORDER) {
    const def = TRAINING_DRILL_BY_ID[drillId];
    if (!def?.medalId || owned[def.medalId] || !MEDALS[def.medalId]) continue;
    if (trainingDrillMedalEarned(def, bests[drillId])) newly.push({ id: def.medalId, ...MEDALS[def.medalId] });
  }
  return newly;
}

export function awardTrainingDrillMedals(profile) {
  const newly = getNewTrainingDrillMedals(profile);
  if (!newly.length) return [];
  profile.medals = profile.medals && typeof profile.medals === 'object' ? profile.medals : {};
  for (const medal of newly) {
    profile.medals[medal.id] = (profile.medals[medal.id] || 0) + 1;
  }
  return newly;
}

export class TrainingRange {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = opts.audio || null;
    this.onStats = opts.onStats || (() => {});
    this.onDrillComplete = opts.onDrillComplete || (() => false);
    this.onRandomDrillRoll = opts.onRandomDrillRoll || (() => {});
    this.drawTools = Object.create(Renderer.prototype);
    this.drawGame = {
      time: 0,
      coop: false,
      phase: 'wave',
      roundOver: false,
      weatherId: 'clear',
      weather: WEATHERS.clear,
      lightningFlash: 0,
      lightningBolt: null,
      blizzard: null,
      dustWall: null,
      hailBurst: null,
      weatherTransition: null,
      flameCones: [],
      firePatches: [],
    };

    this.running = false;
    this.raf = 0;
    this.lastTs = 0;
    this.time = 0;
    this.cssW = 0;
    this.cssH = 0;
    this.dpr = 1;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    this.state = {
      weaponId: 'battleaxe_pistol',
      roleId: 'assault',
      trinketIds: [],
      targetId: 'classic',
      targetAffix: 'none',
      targetResilience: 'normal',
    };
    this.weapon = WEAPONS.battleaxe_pistol;
    this.role = ROLES.assault;
    this.trinkets = [];
    this.mult = { dmgMul: 1, speedMul: 1, reloadMul: 1, attackSpeedMul: 1, killPointsMul: 1, cachePointsMul: 1, scrapMul: 1 };
    this.weatherId = 'clear';
    this.weather = WEATHERS.clear;
    this.lightningTimer = 0;
    this.lightningFlash = 0;
    this.lightningBolt = null;
    this.blizzard = null;
    this.dustWall = null;
    this.hailBurst = null;
    this.weatherTransition = null;

    this.keys = new Set();
    this.pointer = { x: TARGET_START.x, y: TARGET_START.y, down: false, active: false, id: null };
    this.triggerQueued = false;

    this.stats = { totalDamage: 0, kills: 0, timeOnTarget: 0, shotsFired: 0, hits: 0 };
    this.damageBreakdown = { melee: 0, firearm: 0, explosive: 0, affix: 0 };
    this.dpsSamples = [];
    this._dpsTimer = 0;
    this._dpsLastTotal = 0;
    this.floating = [];
    this.particles = [];
    this.bullets = [];
    this.slashes = [];
    this.flameCones = [];
    this.firePatches = [];
    this.flamePatchCd = 0;
    this.muzzle = null;
    this.deadTimer = 0;
    this.hitFlash = 0;
    this.eliteFlash = 0;
    this.eliteFlashPos = null;
    this.eliteBursts = [];
    this.shotLog = [];
    this._shotSeq = 0;
    this._lastShotAt = null;
    this.heatmapEnabled = false;
    this.hitHeatmap = [];
    this.bossPreviewEnabled = false;
    this.bossPreview = {
      phase: 'idle',
      type: null,
      timer: BOSS_PREVIEW_FIRST_DELAY,
      elapsed: 0,
      duration: 0,
      x: 0,
      y: 0,
      destX: 0,
      destY: 0,
      angle: 0,
      radius: 0,
      seed: 0,
    };
    this.bossPreviewFx = [];
    this.recoil = 0;
    this.shake = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadTotal = 0;
    this.clip = 0;
    this.attackCd = 0;
    this.chainsawHeat = 0;
    this.chainsawCooldown = 0;
    this.chainsawCooldownMax = 0;
    this.chainsawCoolTimer = 0;
    this._lastStatsEmit = 0;

    this.drill = null;
    this.target = null;
    this.targetMotion = 'stationary';
    this.human = null;
    this._initHuman();
    this._bindEvents();
    this._applyLoadout();
    this.resetSession();
  }

  // ---------- Setup & lifecycle ----------
  _initHuman() {
    this.human = {
      isPlayer: true,
      playerIndex: 0,
      name: 'You',
      x: PLAYER_START.x,
      y: PLAYER_START.y,
      radius: PLAYER_RADIUS,
      seed: 0.7,
      jacketColor: '#d9a441',
      aimAngle: 0,
      moving: false,
      walkPhase: 0,
      swingAnim: 0,
      swingDur: 0.2,
      activeSlot: 'melee',
      gun: null,
      melee: WEAPONS.crowbar,
      weapons: { melee: 'crowbar', gun: null },
      chainsawRev: 0,
    };
  }

  _bindEvents() {
    this._onPointerDown = (e) => {
      if (!this.running) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      this.pointer.id = e.pointerId;
      this._updatePointerFromEvent(e);
      this.pointer.down = true;
      this.triggerQueued = true;
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch (err) {
        /* ignore */
      }
      this.audio?.ensure?.();
    };
    this._onPointerMove = (e) => {
      if (!this.running) return;
      if (this.pointer.down && this.pointer.id != null && e.pointerId !== this.pointer.id) return;
      this._updatePointerFromEvent(e);
    };
    this._onPointerUp = (e) => {
      if (this.pointer.id != null && e.pointerId !== this.pointer.id) return;
      this.pointer.down = false;
      this.pointer.id = null;
      try {
        this.canvas.releasePointerCapture?.(e.pointerId);
      } catch (err) {
        /* ignore */
      }
    };
    this._onPointerLeave = (e) => {
      if (e.pointerType === 'mouse' && !this.pointer.down) this.pointer.active = false;
    };
    this._onContextMenu = (e) => e.preventDefault();
    this._onKeyDown = (e) => {
      if (!this.running) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const tracked = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyR'];
      if (!tracked.includes(e.code)) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.keys.add(e.code);
      if (e.code === 'KeyR' && !e.repeat) this._startReload();
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onBlur = () => {
      this.keys.clear();
      this.pointer.down = false;
      this.pointer.id = null;
      this.triggerQueued = false;
    };
    this.canvas.addEventListener('pointerdown', this._onPointerDown, { passive: false });
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  _updatePointerFromEvent(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const wx = (sx - this.offsetX) / (this.scale || 1);
    const wy = (sy - this.offsetY) / (this.scale || 1);
    this.pointer.x = clamp(wx, 0, ARENA_W);
    this.pointer.y = clamp(wy, 0, ARENA_H);
    this.pointer.active = true;
  }

  start() {
    if (this.running) return;
    this.resize();
    this.lastTs = 0;
    this.running = true;
    this._emitStats(true);
    this.raf = requestAnimationFrame(this._frame);
  }

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.keys.clear();
    this.pointer.down = false;
    this.pointer.id = null;
    this.triggerQueued = false;
  }

  destroy() {
    this.stop();
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || 1);
    const h = Math.max(1, this.canvas.clientHeight || 1);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (this.canvas.width !== pw) this.canvas.width = pw;
    if (this.canvas.height !== ph) this.canvas.height = ph;
    const fit = Math.min(w / ARENA_W, h / ARENA_H);
    this.scale = Math.max(0.05, fit);
    this.offsetX = (w - ARENA_W * this.scale) / 2;
    this.offsetY = (h - ARENA_H * this.scale) / 2;
  }

  // ---------- Loadout & session controls ----------
  setLoadout(next = {}, opts = {}) {
    const reset = opts.reset !== false;
    let changed = false;
    const weaponId = WEAPONS[next.weaponId] ? next.weaponId : this.state.weaponId;
    const roleId = ROLES[next.roleId] ? next.roleId : this.state.roleId;
    const targetId = BOSSES[next.targetId] || ZOMBIES[next.targetId] ? next.targetId : this.state.targetId;
    const targetAffix = ZOMBIES[targetId] && ELITE_AFFIXES[next.targetAffix] ? next.targetAffix : 'none';
    const targetResilience = TARGET_RESILIENCE[next.targetResilience] ? next.targetResilience : 'normal';
    if (!BOSSES[targetId] && this.bossPreviewEnabled) {
      this.bossPreviewEnabled = false;
      this._resetBossPreview();
    }
    const trinketIds = (Array.isArray(next.trinketIds) ? next.trinketIds : this.state.trinketIds)
      .filter((id) => TRINKETS[id])
      .slice(0, MAX_TRINKETS_IN_RUN);
    if (
      weaponId !== this.state.weaponId ||
      roleId !== this.state.roleId ||
      targetId !== this.state.targetId ||
      targetAffix !== this.state.targetAffix ||
      targetResilience !== this.state.targetResilience ||
      trinketIds.join('|') !== this.state.trinketIds.join('|')
    ) {
      changed = true;
    }
    this.state = { weaponId, roleId, trinketIds, targetId, targetAffix, targetResilience };
    this._applyLoadout();
    if (reset || changed) this.resetSession();
  }

  setTargetMotion(mode) {
    const next = normalizeTargetMotion(mode);
    this.targetMotion = next;
    const t = this.target;
    if (t && !this.drill) {
      t.moving = (next === 'patrol' || next === 'sprint') && !t.dead;
      if (next !== 'stationary' && !Number.isFinite(t.patrolDir)) t.patrolDir = 1;
      t.sprintPause = 0;
    }
    return this.targetMotion;
  }

  // ---------- Weather preview ----------
  setWeather(id, opts = {}) {
    const next = WEATHERS[id] ? id : 'clear';
    const changed = next !== this.weatherId;
    this.weatherId = next;
    this.weather = WEATHERS[next];
    this.lightningFlash = 0;
    this.lightningBolt = null;
    this.lightningTimer = this.weather.lightning ? rand(1.2, 3.4) : 0;
    if (opts.transition === false) {
      this.weatherTransition = null;
    } else if (changed) {
      this.weatherTransition = this._createWeatherTransition();
    }
    this._resetRangeBlizzard();
    this._resetRangeDustWall();
    this._resetRangeHailBurst();
    this.audio?.setWeather?.(next);
    this._syncWeatherDrawState();
  }

  _createWeatherTransition() {
    return {
      weatherId: this.weatherId,
      id: this.weatherId,
      name: this.weather.name,
      time: RANGE_WEATHER_TRANSITION_TIME,
      duration: RANGE_WEATHER_TRANSITION_TIME,
      seed: rand(0, 1000),
    };
  }

  replayWeatherTransition() {
    if (!WEATHERS[this.weatherId] || !this.weather) return null;
    this.weatherTransition = this._createWeatherTransition();
    this._syncWeatherDrawState();
    return this.weatherTransition;
  }

  _resetRangeBlizzard() {
    if (this.weatherId === 'snow' && this.weather?.snow) {
      this.blizzard = {
        state: 'idle',
        timer: rand(RANGE_BLIZZARD_FIRST_MIN, RANGE_BLIZZARD_FIRST_MAX),
        warnMax: RANGE_BLIZZARD_WARN_TIME,
        gustMax: RANGE_BLIZZARD_GUST_TIME,
        intensity: 0,
        visualTime: 0,
        seed: rand(0, 100),
        dir: Math.random() < 0.5 ? -1 : 1,
      };
    } else {
      this.blizzard = null;
    }
    this._syncWeatherDrawState();
  }

  _updateRangeBlizzard(dt) {
    if (!this.blizzard) {
      if (this.weatherId === 'snow' && this.weather?.snow) this._resetRangeBlizzard();
      else return;
    }
    const b = this.blizzard;
    if (!b) return;
    if (this.weatherId !== 'snow' || !this.weather?.snow) {
      this.blizzard = null;
      return;
    }
    b.visualTime = (b.visualTime || 0) + dt;
    const warnTime = b.warnMax || RANGE_BLIZZARD_WARN_TIME;
    const gustTime = b.gustMax || RANGE_BLIZZARD_GUST_TIME;
    b.timer -= dt;
    if (b.state === 'idle') {
      b.intensity = 0;
      if (b.timer <= 0) {
        b.state = 'warn';
        b.timer = warnTime;
      }
      return;
    }
    if (b.state === 'warn') {
      if (b.timer <= 0) {
        b.state = 'active';
        b.timer = gustTime;
        b.intensity = 0.6;
        b.seed = rand(0, 100);
        b.dir = Math.random() < 0.5 ? -1 : 1;
      }
      return;
    }
    if (b.state === 'active') {
      const elapsed = gustTime - Math.max(0, b.timer);
      const rampIn = clamp((elapsed + 0.35) / 0.6, 0, 1);
      const rampOut = clamp(Math.max(0, b.timer) / 1.15, 0, 1);
      b.intensity = Math.min(rampIn, rampOut);
      if (b.timer <= 0) {
        b.state = 'idle';
        b.intensity = 0;
        b.timer = rand(RANGE_BLIZZARD_INTERVAL_MIN, RANGE_BLIZZARD_INTERVAL_MAX);
        b.seed = rand(0, 100);
        b.dir = Math.random() < 0.5 ? -1 : 1;
      }
    }
  }

  _resetRangeDustWall() {
    if (this.weatherId === 'sandstorm' && this.weather?.sand) {
      this.dustWall = {
        state: 'idle',
        timer: rand(RANGE_DUSTWALL_FIRST_MIN, RANGE_DUSTWALL_FIRST_MAX),
        warnMax: RANGE_DUSTWALL_WARN_TIME,
        wallMax: RANGE_DUSTWALL_TIME,
        intensity: 0,
        visualTime: 0,
        seed: rand(0, 100),
        dir: Math.random() < 0.5 ? -1 : 1,
      };
    } else {
      this.dustWall = null;
    }
    this._syncWeatherDrawState();
  }

  _updateRangeDustWall(dt) {
    if (!this.dustWall) {
      if (this.weatherId === 'sandstorm' && this.weather?.sand) this._resetRangeDustWall();
      else return;
    }
    const w = this.dustWall;
    if (!w) return;
    if (this.weatherId !== 'sandstorm' || !this.weather?.sand) {
      this.dustWall = null;
      return;
    }
    w.visualTime = (w.visualTime || 0) + dt;
    const warnTime = w.warnMax || RANGE_DUSTWALL_WARN_TIME;
    const wallTime = w.wallMax || RANGE_DUSTWALL_TIME;
    w.timer -= dt;
    if (w.state === 'idle') {
      w.intensity = 0;
      if (w.timer <= 0) {
        w.state = 'warn';
        w.timer = warnTime;
      }
      return;
    }
    if (w.state === 'warn') {
      if (w.timer <= 0) {
        w.state = 'active';
        w.timer = wallTime;
        w.intensity = 0.6;
        w.seed = rand(0, 100);
        w.dir = Math.random() < 0.5 ? -1 : 1;
      }
      return;
    }
    if (w.state === 'active') {
      const elapsed = wallTime - Math.max(0, w.timer);
      const rampIn = clamp((elapsed + 0.35) / 0.6, 0, 1);
      const rampOut = clamp(Math.max(0, w.timer) / 1.15, 0, 1);
      w.intensity = Math.min(rampIn, rampOut);
      if (w.timer <= 0) {
        w.state = 'idle';
        w.intensity = 0;
        w.timer = rand(RANGE_DUSTWALL_INTERVAL_MIN, RANGE_DUSTWALL_INTERVAL_MAX);
        w.seed = rand(0, 100);
        w.dir = Math.random() < 0.5 ? -1 : 1;
      }
    }
  }

  _resetRangeHailBurst() {
    if (this.weatherId === 'hailstorm' && this.weather?.hail) {
      this.hailBurst = {
        state: 'idle',
        timer: rand(RANGE_HAILBURST_FIRST_MIN, RANGE_HAILBURST_FIRST_MAX),
        warnMax: RANGE_HAILBURST_WARN_TIME,
        burstMax: RANGE_HAILBURST_TIME,
        intensity: 0,
        visualTime: 0,
        seed: rand(0, 100),
        dir: Math.random() < 0.5 ? -1 : 1,
      };
    } else {
      this.hailBurst = null;
    }
    this._syncWeatherDrawState();
  }

  _updateRangeHailBurst(dt) {
    if (!this.hailBurst) {
      if (this.weatherId === 'hailstorm' && this.weather?.hail) this._resetRangeHailBurst();
      else return;
    }
    const hb = this.hailBurst;
    if (!hb) return;
    if (this.weatherId !== 'hailstorm' || !this.weather?.hail) {
      this.hailBurst = null;
      return;
    }
    hb.visualTime = (hb.visualTime || 0) + dt;
    const warnTime = hb.warnMax || RANGE_HAILBURST_WARN_TIME;
    const burstTime = hb.burstMax || RANGE_HAILBURST_TIME;
    hb.timer -= dt;
    if (hb.state === 'idle') {
      hb.intensity = 0;
      if (hb.timer <= 0) {
        hb.state = 'warn';
        hb.timer = warnTime;
      }
      return;
    }
    if (hb.state === 'warn') {
      if (hb.timer <= 0) {
        hb.state = 'active';
        hb.timer = burstTime;
        hb.intensity = 0.6;
        hb.seed = rand(0, 100);
        hb.dir = Math.random() < 0.5 ? -1 : 1;
      }
      return;
    }
    if (hb.state === 'active') {
      const elapsed = burstTime - Math.max(0, hb.timer);
      const rampIn = clamp((elapsed + 0.35) / 0.6, 0, 1);
      const rampOut = clamp(Math.max(0, hb.timer) / 1.15, 0, 1);
      hb.intensity = Math.min(rampIn, rampOut);
      if (hb.timer <= 0) {
        hb.state = 'idle';
        hb.intensity = 0;
        hb.timer = rand(RANGE_HAILBURST_INTERVAL_MIN, RANGE_HAILBURST_INTERVAL_MAX);
        hb.seed = rand(0, 100);
        hb.dir = Math.random() < 0.5 ? -1 : 1;
      }
    }
  }

  updateWeatherTransition(dt) {
    const tr = this.weatherTransition;
    if (!tr) return null;
    tr.time = Math.max(0, (Number(tr.time) || 0) - dt);
    if (tr.time <= 0) {
      this.weatherTransition = null;
      if (this.drawGame) this.drawGame.weatherTransition = null;
      return null;
    }
    return tr;
  }

  _updateWeatherFx(dt) {
    this.updateWeatherTransition(dt);
    const storm = !!(this.weather && this.weather.lightning);
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * (storm ? 2.1 : 3.2));
      if (this.lightningFlash <= 0) this.lightningBolt = null;
    }
    if (storm) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = rand(4.2, 9.2);
        this.lightningFlash = 1;
        this.lightningBolt = { seed: Math.floor(rand(0, 100000)), x: rand(0.18, 0.82) };
        this.audio?.thunder?.(rand(0.25, 0.85));
      }
    }
    this._updateRangeBlizzard(dt);
    this._updateRangeDustWall(dt);
    this._updateRangeHailBurst(dt);
    this._syncWeatherDrawState();
  }

  _syncWeatherDrawState() {
    const g = this.drawGame;
    g.weatherId = this.weatherId;
    g.weather = this.weather;
    g.lightningFlash = this.lightningFlash;
    g.lightningBolt = this.lightningBolt;
    g.blizzard = this.blizzard;
    g.dustWall = this.dustWall;
    g.hailBurst = this.hailBurst;
    g.weatherTransition = this.weatherTransition;
    g.flameCones = this.flameCones;
    g.firePatches = this.firePatches;
    g.phase = 'wave';
    g.roundOver = false;
  }

  blizzardSnapshot() {
    const b = this.blizzard;
    if (this.weatherId !== 'snow' || !b) return null;
    return { state: b.state, timer: Math.max(0, b.timer || 0), intensity: b.intensity || 0 };
  }

  dustWallSnapshot() {
    const w = this.dustWall;
    if (this.weatherId !== 'sandstorm' || !w) return null;
    return { state: w.state, timer: Math.max(0, w.timer || 0), intensity: w.intensity || 0 };
  }

  hailBurstSnapshot() {
    const hb = this.hailBurst;
    if (this.weatherId !== 'hailstorm' || !hb) return null;
    return { state: hb.state, timer: Math.max(0, hb.timer || 0), intensity: hb.intensity || 0 };
  }

  _applyLoadout() {
    this.weapon = WEAPONS[this.state.weaponId] || WEAPONS.crowbar;
    this.role = ROLES[this.state.roleId] || ROLES.assault;
    this.trinkets = this.state.trinketIds.map((id) => TRINKETS[id]).filter(Boolean);
    const mult = { dmgMul: 1, speedMul: 1, reloadMul: 1, attackSpeedMul: 1, killPointsMul: 1, cachePointsMul: 1, scrapMul: 1 };
    const applyEffects = (effects) => {
      if (!effects) return;
      if (effects.dmgMul) mult.dmgMul *= effects.dmgMul;
      if (effects.speedMul) mult.speedMul *= effects.speedMul;
      if (effects.reloadMul) mult.reloadMul *= effects.reloadMul;
      if (effects.attackSpeedMul) mult.attackSpeedMul *= effects.attackSpeedMul;
      if (effects.killPointsMul) mult.killPointsMul *= effects.killPointsMul;
      if (effects.cachePointsMul) mult.cachePointsMul *= effects.cachePointsMul;
      if (effects.scrapMul) mult.scrapMul *= effects.scrapMul;
    };
    applyEffects(this.role.effects);
    for (const tr of this.trinkets) applyEffects(tr.effects);
    this.mult = mult;

    const h = this.human;
    const isGun = this.weapon.class === 'gun';
    h.activeSlot = isGun ? 'gun' : 'melee';
    h.gun = isGun ? { def: this.weapon, clip: this.weapon.clip || 1 } : null;
    h.melee = isGun ? WEAPONS.crowbar : this.weapon;
    h.weapons = { melee: isGun ? 'crowbar' : this.weapon.id, gun: isGun ? this.weapon.id : null };
    h.swingAnim = 0;
    h.swingDur = 0.2;
    this.clip = isGun ? this.weapon.clip || 1 : 0;
    if (h.gun) h.gun.clip = this.clip;
    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadTotal = 0;
    this.attackCd = 0;
    this.flamePatchCd = 0;
    this.chainsawHeat = 0;
    this.chainsawCooldown = 0;
    this.chainsawCooldownMax = 0;
    this.chainsawCoolTimer = 0;
    h.chainsawRev = 0;
  }

  clearPracticeTracking() {
    this.shotLog = [];
    this._lastShotAt = null;
    this._shotSeq = 0;
    this.hitHeatmap = [];
    this.damageBreakdown = { melee: 0, firearm: 0, explosive: 0, affix: 0 };
    this.dpsSamples = [];
    this._dpsTimer = 0;
    this._dpsLastTotal = 0;
  }

  setHeatmapEnabled(enabled) {
    this.heatmapEnabled = !!enabled;
    return this.heatmapEnabled;
  }

  toggleHeatmap() {
    this.heatmapEnabled = !this.heatmapEnabled;
    this._emitStats(true);
    return this.heatmapEnabled;
  }

  setBossPreviewEnabled(enabled) {
    const next = !!enabled && !this.drill && !!(this.target && this.target.isBoss);
    this.bossPreviewEnabled = next;
    this._resetBossPreview();
    return this.bossPreviewEnabled;
  }

  toggleBossPreview() {
    const next = this.setBossPreviewEnabled(!this.bossPreviewEnabled);
    this._emitStats(true);
    return next;
  }

  _resetBossPreview(delay = BOSS_PREVIEW_FIRST_DELAY) {
    this.bossPreview = {
      phase: 'idle',
      type: null,
      timer: delay,
      elapsed: 0,
      duration: 0,
      x: 0,
      y: 0,
      destX: 0,
      destY: 0,
      angle: 0,
      radius: 0,
      seed: 0,
    };
    this.bossPreviewFx = [];
  }

  resetSession() {
    this.stats = { totalDamage: 0, kills: 0, timeOnTarget: 0, shotsFired: 0, hits: 0 };
    this.clearPracticeTracking();
    this._clearTransient();
    if (this.drill) {
      const d = this.drill;
      d.status = 'ready';
      d.elapsed = 0;
      d.remaining = d.def.timeLimit || 0;
      d.progress = 0;
      d.score = 0;
      d.reloadsLeft = d.def.reloadLimit ?? null;
      d.spawnIndex = 0;
      d.result = null;
      this._spawnDrillTarget(0);
    } else {
      this._spawnTarget();
    }
    this._resetPlayer();
    this._emitStats(true);
  }

  _resetPlayer() {
    const h = this.human;
    const isMelee = this.weapon.class === 'melee';
    if (isMelee && this.target) {
      h.x = this.target.x - MELEE_GAP;
      h.y = this.target.y;
    } else {
      h.x = PLAYER_START.x;
      h.y = PLAYER_START.y;
    }
    h.moving = false;
    h.walkPhase = 0;
    h.swingAnim = 0;
    h.chainsawRev = 0;
    h.reloading = false;
    this.reloading = false;
    this.reloadTimer = 0;
    this.attackCd = 0;
    this.chainsawHeat = 0;
    this.chainsawCooldown = 0;
    this.chainsawCoolTimer = 0;
    this.clip = this.weapon.class === 'gun' ? this.weapon.clip || 1 : 0;
    if (h.gun) h.gun.clip = this.clip;
    const aimX = this.target ? this.target.x : TARGET_START.x;
    const aimY = this.target ? this.target.y : TARGET_START.y;
    h.aimAngle = Math.atan2(aimY - h.y, aimX - h.x);
    this.pointer.x = aimX;
    this.pointer.y = aimY;
    this.pointer.active = false;
    this.pointer.down = false;
    this.pointer.id = null;
    this.triggerQueued = false;
  }

  _spawnTarget(overrideId = null, overridePos = null) {
    const targetId = overrideId && (BOSSES[overrideId] || ZOMBIES[overrideId]) ? overrideId : this.state.targetId;
    const isBoss = !!BOSSES[targetId];
    const def = isBoss ? BOSSES[targetId] : ZOMBIES[targetId];
    if (!def) {
      this.target = null;
      return;
    }
    const baseHpMax = Math.max(1, Number(def.hp) || 100);
    const hpMax = this.drill ? baseHpMax : scaledPracticeHp(baseHpMax, this.state.targetResilience);
    const px = overridePos ? overridePos.x : TARGET_START.x;
    const py = overridePos ? overridePos.y : TARGET_START.y;
    this.target = {
      id: targetId,
      def,
      isBoss,
      bossType: isBoss ? def.id : null,
      name: def.name,
      x: px,
      y: py,
      radius: def.radius || 14,
      hp: hpMax,
      hpMax,
      angle: Math.PI,
      patrolDir: 1,
      sprintPause: 0,
      seed: Math.random() * 10,
      hitFlash: 0,
      moving: false,
      walkPhase: 0,
      slowTimer: 0,
      rootTimer: 0,
      slowed: 0,
      burnTimer: 0,
      burnTick: 0,
      burnTickInterval: 0.35,
      burnDamage: 3,
      attackCd: 0,
      lungeCd: 1,
      lungeTimer: 0,
      specialCd: 3,
      summonCd: 4,
      windup: 0,
      windupType: null,
      telegraph: 0,
      telegraphR: 0,
      isPlayerZombie: false,
      hideHealthBar: true,
      hideEliteLabel: true,
      dead: false,
      spawnT: 0,
      speed: Number(def.speed) || 0,
      attackDelay: Number(def.attackDelay) || 0.8,
      attackDelayMul: 1,
      attackCd: 0,
      attackCycle: 0,
      eliteAffix: null,
      eliteDef: null,
      eliteDamageTakenMul: 1,
      eliteSpeedMul: 1,
      killPoints: def.killPoints || 2,
    };
    const affix = !this.drill && !isBoss && ZOMBIES[targetId] && ELITE_AFFIXES[this.state.targetAffix]
      ? ELITE_AFFIXES[this.state.targetAffix]
      : null;
    if (affix) {
      const t = this.target;
      t.isElite = true;
      t.eliteAffix = affix.id;
      t.eliteDef = affix;
      t.name = `${affix.name} ${def.name}`;
      if (affix.damageResist) t.eliteDamageTakenMul = Math.max(0.05, 1 - affix.damageResist);
      if (affix.speedMul && affix.speedMul !== 1) {
        t.eliteSpeedMul = affix.speedMul;
        t.speed *= affix.speedMul;
      }
      if (affix.attackDelayMul && affix.attackDelayMul !== 1) {
        t.attackDelayMul = affix.attackDelayMul;
      }
    }
    this.target.attackCd = this.target.attackDelay * this.target.attackDelayMul;
    this.deadTimer = 0;
    if (this.human) this.target.angle = Math.atan2(this.human.y - this.target.y, this.human.x - this.target.x);
    this._resetBossPreview();
  }

  // ---------- Timed drills ----------
  setDrillMode(drillId) {
    const def = drillId ? TRAINING_DRILL_BY_ID[drillId] : null;
    this.drill = def
      ? {
          def,
          status: 'ready',
          elapsed: 0,
          remaining: def.timeLimit || 0,
          progress: 0,
          score: 0,
          reloadsLeft: def.reloadLimit ?? null,
          spawnIndex: 0,
          result: null,
          roll: null,
        }
      : null;
    this.resetSession();
  }

  startDrill() {
    if (!this.drill || this.drill.status === 'running') return;
    const d = this.drill;
    if (d.def?.randomLoadout) {
      const roll = rollTrainingSetup({ fixedTargetId: d.def.targetId || 'fresh' });
      d.roll = roll;
      this.state = {
        ...this.state,
        weaponId: roll.weaponId,
        roleId: roll.roleId,
        trinketIds: [...roll.trinketIds],
        targetAffix: 'none',
      };
      this._applyLoadout();
      this.setWeather(roll.weatherId);
      this.setTargetMotion(roll.targetMotion);
      try {
        this.onRandomDrillRoll(roll, { ...this.state });
      } catch (err) {
        /* ignore */
      }
    }
    this.resetSession();
    d.status = 'running';
    d.status = 'running';
    d.elapsed = 0;
    d.remaining = d.def.timeLimit || 0;
    d.progress = 0;
    d.score = 0;
    d.reloadsLeft = d.def.reloadLimit ?? null;
    d.spawnIndex = 0;
    d.result = null;
    this._emitStats(true);
  }

  resetDrill() {
    if (!this.drill) return;
    if (this.drill.def?.randomLoadout) this.drill.roll = null;
    this.resetSession();
  }

  _drillTargetSpec(index = 0) {
    const def = this.drill?.def;
    if (!def) return { id: this.state.targetId, x: TARGET_START.x, y: TARGET_START.y };
    if (def.mode === 'swarm') {
      const sequence = Array.isArray(def.sequence) && def.sequence.length ? def.sequence : ['fresh'];
      const id = ZOMBIES[sequence[index % sequence.length]] ? sequence[index % sequence.length] : 'fresh';
      const points = Array.isArray(def.spawnPoints) && def.spawnPoints.length ? def.spawnPoints : null;
      const pt = points ? points[index % points.length] : TARGET_START;
      return { id, x: clamp(pt.x, 60, ARENA_W - 60), y: clamp(pt.y, 60, ARENA_H - 60) };
    }
    return { id: def.targetId || 'fresh', x: TARGET_START.x, y: TARGET_START.y };
  }

  _spawnDrillTarget(index = 0) {
    if (!this.drill) return;
    const spec = this._drillTargetSpec(index);
    this._spawnTarget(spec.id, { x: spec.x, y: spec.y });
  }

  _updateDrill(dt) {
    const d = this.drill;
    if (!d || d.status !== 'running') return;
    d.elapsed += dt;
    if (d.def.timeLimit > 0) {
      d.remaining = Math.max(0, d.remaining - dt);
      if (d.remaining <= 0) {
        if (d.def.mode === 'swarm') this._finishDrill('survived');
        else this._finishDrill('timeout');
      }
    }
  }

  _onDrillTargetKilled() {
    const d = this.drill;
    if (!d || d.status !== 'running') return;
    const def = d.def;
    d.progress = Math.min(def.targetCount, d.progress + 1);
    if (def.mode === 'rush') {
      d.score = d.progress;
      if (d.progress >= def.targetCount) {
        this.deadTimer = 0;
        this._finishDrill('complete');
      } else {
        this.deadTimer = 0.32;
      }
    } else if (def.mode === 'boss') {
      d.score = 1;
      this.deadTimer = 0;
      this._finishDrill('defeated');
    } else if (def.mode === 'swarm') {
      d.score = d.progress;
      if (d.progress >= def.targetCount) {
        this.deadTimer = 0;
        this._finishDrill('cleared');
      } else {
        this.deadTimer = 0.28;
      }
    }
  }

  _finishDrill(reason) {
    const d = this.drill;
    if (!d || d.status !== 'running') return;
    const success = reason !== 'timeout' && reason !== 'failed';
    d.status = success ? 'success' : 'failed';
    const result = {
      id: d.def.id,
      success,
      metric: d.def.metric,
      time: success ? Math.round(d.elapsed * 100) / 100 : null,
      elapsed: Math.round(d.elapsed * 100) / 100,
      score: d.score,
      reason,
      newBest: false,
    };
    try {
      const completed = this.onDrillComplete(result);
      result.newBest = success ? !!completed : false;
    } catch (err) {
      result.newBest = false;
    }
    d.result = result;
    this._emitStats(true);
  }

  _drillSnapshot() {
    const d = this.drill;
    if (!d) return null;
    return {
      id: d.def.id,
      status: d.status,
      elapsed: d.elapsed,
      remaining: d.remaining,
      timeLimit: d.def.timeLimit || 0,
      progress: d.progress,
      targetCount: d.def.targetCount,
      score: d.score,
      reloadsLeft: d.reloadsLeft,
      reloadLimit: d.def.reloadLimit ?? null,
      result: d.result ? { ...d.result } : null,
      roll: d.roll ? { ...d.roll, trinketIds: [...(d.roll.trinketIds || [])] } : null,
    };
  }

  _formatDrillTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const rest = s - m * 60;
    return `${m}:${rest.toFixed(1).padStart(4, '0')}`;
  }

  resetTarget() {
    if (this.drill) {
      if (this.target && !this.target.dead) {
        this.target.hp = this.target.hpMax;
        this.target.hitFlash = 0;
        this.target.burnTimer = 0;
        this.target.burnTick = 0;
      }
      this._emitStats(true);
      return;
    }
    this._clearTransient();
    if (!this.target || this.target.dead) {
      this._spawnTarget();
      if (this.weapon.class === 'melee') this._resetPlayer();
    } else {
      this.target.hp = this.target.hpMax;
      this.target.hitFlash = 0;
      this.target.burnTimer = 0;
      this.target.burnTick = 0;
      this.deadTimer = 0;
    }
    this._emitStats(true);
  }

  respawnTarget() {
    if (this.drill) {
      this._clearTransient();
      this._spawnDrillTarget(this.drill.spawnIndex);
      this._emitStats(true);
      return;
    }
    this._clearTransient();
    this._spawnTarget();
    if (this.weapon.class === 'melee') this._resetPlayer();
    this._emitStats(true);
  }

  resetStats() {
    this.stats = { totalDamage: 0, kills: 0, timeOnTarget: 0, shotsFired: 0, hits: 0 };
    this.clearPracticeTracking();
    this.bullets.length = 0;
    this.floating.length = 0;
    this.slashes.length = 0;
    this.flameCones.length = 0;
    this.firePatches.length = 0;
    this.chainsawHeat = 0;
    this.chainsawCooldown = 0;
    this.chainsawCoolTimer = 0;
    this.human.chainsawRev = 0;
    this.muzzle = null;
    this.shake = 0;
    this.recoil = 0;
    this._emitStats(true);
  }

  _clearTransient() {
    this.bullets.length = 0;
    this.floating.length = 0;
    this.particles.length = 0;
    this.slashes.length = 0;
    this.flameCones.length = 0;
    this.firePatches.length = 0;
    this.muzzle = null;
    this.deadTimer = 0;
    this.hitFlash = 0;
    this.eliteFlash = 0;
    this.eliteFlashPos = null;
    this.eliteBursts.length = 0;
    this.shake = 0;
    this.recoil = 0;
  }

  _emitStats(force = false) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && now - this._lastStatsEmit < 60) return;
    this._lastStatsEmit = now;
    const accuracy = this.stats.shotsFired > 0 ? this.stats.hits / this.stats.shotsFired : 0;
    const dps = this.stats.timeOnTarget > 0 ? this.stats.totalDamage / Math.max(0.1, this.stats.timeOnTarget) : 0;
    this.onStats({
      totalDamage: Math.round(this.stats.totalDamage),
      dpsSamples: Array.isArray(this.dpsSamples) ? this.dpsSamples.slice(-DPS_WINDOW_SAMPLES) : [],
      damageBreakdown: {
        melee: Math.round(this.damageBreakdown?.melee || 0),
        firearm: Math.round(this.damageBreakdown?.firearm || 0),
        explosive: Math.round(this.damageBreakdown?.explosive || 0),
        affix: Math.round(this.damageBreakdown?.affix || 0),
      },
      dps: Math.round(dps),
      kills: this.stats.kills,
      timeOnTarget: this.stats.timeOnTarget,
      hits: this.stats.hits,
      shotsFired: this.stats.shotsFired,
      accuracy,
      targetHp: this.target ? Math.max(0, Math.ceil(this.target.hp)) : 0,
      targetHpMax: this.target ? this.target.hpMax : 0,
      targetName: this.target?.name || '',
      targetAffix: this.target?.eliteAffix || 'none',
      targetResilience: this.drill ? 'normal' : this.state.targetResilience,
      targetDead: !!(this.target && this.target.dead),
      respawnIn: Math.max(0, this.deadTimer),
      clip: this.clip,
      clipSize: this.weapon.class === 'gun' ? this.weapon.clip || 0 : 0,
      reloading: this.reloading,
      weather: this.weatherId,
      blizzard: this.blizzardSnapshot(),
      dustWall: this.dustWallSnapshot(),
      hailBurst: this.hailBurstSnapshot(),
      drill: this._drillSnapshot(),
      shotLog: this.shotLog.map((e) => ({ ...e })),
      heatmapEnabled: this.heatmapEnabled,
      heatmapCount: this.hitHeatmap.length,
      bossPreviewEnabled: !!this.bossPreviewEnabled,
      bossPreviewPhase: this.bossPreview?.phase || 'idle',
      bossPreviewType: this.bossPreview?.type || null,
    });
  }

  // ---------- Simulation ----------
  _frame = (ts) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._frame);
    if (this.canvas.clientWidth !== this.cssW || this.canvas.clientHeight !== this.cssH) this.resize();
    if (!this.lastTs) this.lastTs = ts;
    let dt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    if (!Number.isFinite(dt) || dt <= 0) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    this.time += dt;
    this.drawGame.time = this.time;
    this._update(dt);
    this._draw();
    this._emitStats();
  };

  _updateTargetMotion(dt) {
    const t = this.target;
    let sprint = false;
    if (this.drill) {
      const def = this.drill.def || {};
      const patrol =
        this.drill.status === 'running' &&
        (!!def.patrolTarget || (!!def.randomLoadout && this.drill.roll?.targetMotion === 'patrol'));
      if (!patrol || !t || t.dead) {
        if (t) t.moving = false;
        return;
      }
    } else {
      if (this.targetMotion === 'stationary') return;
      sprint = this.targetMotion === 'sprint';
    }
    if (!t || t.dead) return;
    if (sprint && (Number(t.sprintPause) || 0) > 0) {
      t.sprintPause = Math.max(0, t.sprintPause - dt);
      t.moving = false;
      return;
    }
    const dir = t.patrolDir === -1 ? -1 : 1;
    const speedMul = t.eliteDef?.speedMul || 1;
    const speed = sprint ? TARGET_SPRINT_SPEED : TARGET_PATROL_SPEED;
    let x = t.x + dir * speed * speedMul * dt;
    let nextDir = dir;
    let hitEnd = false;
    if (x >= TARGET_PATROL_MAX_X) {
      x = TARGET_PATROL_MAX_X;
      nextDir = -1;
      hitEnd = true;
    } else if (x <= TARGET_PATROL_MIN_X) {
      x = TARGET_PATROL_MIN_X;
      nextDir = 1;
      hitEnd = true;
    }
    t.x = x;
    t.patrolDir = nextDir;
    if (sprint && hitEnd) {
      t.sprintPause = TARGET_SPRINT_PAUSE;
      t.moving = false;
    } else {
      t.moving = true;
      t.walkPhase = (Number(t.walkPhase) || 0) + dt * (sprint ? 13 : 8) * speedMul;
    }
  }

  _sampleDps(dt) {
    if (this.drill) return;
    this._dpsTimer += dt;
    if (this._dpsTimer < DPS_SAMPLE_INTERVAL) return;
    const span = this._dpsTimer;
    this._dpsTimer = 0;
    const current = Math.max(0, Number(this.stats.totalDamage) || 0);
    const delta = Math.max(0, current - (Number(this._dpsLastTotal) || 0));
    this._dpsLastTotal = current;
    const dps = span > 0 ? delta / span : 0;
    this.dpsSamples.push(Math.round(dps));
    if (this.dpsSamples.length > DPS_WINDOW_SAMPLES) this.dpsSamples.splice(0, this.dpsSamples.length - DPS_WINDOW_SAMPLES);
  }

  _update(dt) {
    const h = this.human;
    this._updateDrill(dt);
    this._updateWeatherFx(dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.flamePatchCd = Math.max(0, (this.flamePatchCd || 0) - dt);
    if (this.weapon?.chainsaw) {
      if ((this.chainsawCooldown || 0) > 0) {
        this.chainsawCooldown = Math.max(0, this.chainsawCooldown - dt);
        const cdMax = this.chainsawCooldownMax || this.weapon.chainsawCooldown || 2.2;
        this.chainsawHeat = Math.max(0, Math.min(1, this.chainsawCooldown / cdMax) * (this.weapon.heatMax || 100));
        if (this.chainsawCooldown <= 0) this.chainsawHeat = 0;
      } else if ((this.chainsawHeat || 0) > 0) {
        this.chainsawCoolTimer = (this.chainsawCoolTimer || 0) + dt;
        if (this.chainsawCoolTimer >= (this.weapon.heatCoolDelay ?? 0.5)) {
          this.chainsawHeat = Math.max(0, this.chainsawHeat - (this.weapon.heatCoolPerSec ?? 40) * dt);
        }
      } else {
        this.chainsawCoolTimer = 0;
      }
    } else if (this.chainsawHeat || this.chainsawCooldown) {
      this.chainsawHeat = 0;
      this.chainsawCooldown = 0;
      this.chainsawCoolTimer = 0;
    }
    h.chainsawRev = Math.max(0, (h.chainsawRev || 0) - dt);
    h.swingAnim = Math.max(0, h.swingAnim - dt);
    if (this.target) this.target.hitFlash = Math.max(0, this.target.hitFlash - dt);
    if (this.target && !this.target.dead && (this.target.burnTimer || 0) > 0) {
      const t = this.target;
      t.burnTimer = Math.max(0, t.burnTimer - dt);
      t.burnTick = (t.burnTick || 0) - dt;
      if (t.burnTimer > 0 && t.burnTick <= 0.0001) {
        t.burnTick = t.burnTickInterval || 0.35;
        this._applyDamage(t.burnDamage || 3, { kind: 'firearm' });
      }
    }
    if (this.target && !this.target.dead) {
      const t = this.target;
      t.attackCd = Math.max(0, (Number(t.attackCd) || 0) - dt);
      if (t.attackCd <= 0) {
        t.attackCd = Math.max(0.12, (Number(t.attackDelay) || 0.8) * (t.attackDelayMul || 1));
        t.attackCycle = (Number(t.attackCycle) || 0) + 1;
      }
    }
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.eliteFlash > 0) {
      this.eliteFlash = Math.max(0, this.eliteFlash - dt * 3.4);
      if (this.eliteFlash <= 0) this.eliteFlashPos = null;
    }
    for (let i = this.eliteBursts.length - 1; i >= 0; i--) {
      const b = this.eliteBursts[i];
      b.life -= dt;
      if (b.life <= 0) this.eliteBursts.splice(i, 1);
    }
    this.recoil = Math.max(0, this.recoil - dt * 7);
    this.shake = Math.max(0, this.shake - dt * 24);
    if (this.muzzle) {
      this.muzzle.life -= dt;
      if (this.muzzle.life <= 0) this.muzzle = null;
    }
    if (this.target && this.target.dead) {
      this.deadTimer -= dt;
      if (this.deadTimer <= 0) {
        if (this.drill) {
          if (this.drill.status === 'running') {
            this.drill.spawnIndex += 1;
            this._spawnDrillTarget(this.drill.spawnIndex);
          }
        } else {
          this._spawnTarget();
        }
      }
    }
    this._updateTargetMotion(dt);
    this._updateBossPreview(dt);

    // Movement
    const moveX =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const moveY =
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
    const moveLen = Math.hypot(moveX, moveY);
    if (moveLen > 0) {
      const sp = BASE_MOVE_SPEED * this.mult.speedMul;
      h.x += (moveX / moveLen) * sp * dt;
      h.y += (moveY / moveLen) * sp * dt;
      h.moving = true;
      h.walkPhase += dt * 9;
    } else {
      h.moving = false;
    }
    h.x = clamp(h.x, 34, ARENA_W - 34);
    h.y = clamp(h.y, 34, ARENA_H - 34);
    if (this.target && !this.target.dead) {
      const minD = h.radius + this.target.radius - 2;
      const dx = h.x - this.target.x;
      const dy = h.y - this.target.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.001 && d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const push = (minD - d) * 0.5;
        h.x += (dx / d) * push;
        h.y += (dy / d) * push;
      }
      this.target.angle = Math.atan2(h.y - this.target.y, h.x - this.target.x);
      this.stats.timeOnTarget += dt;
    }

    // Aim toward the pointer or default target position
    const aimX = this.pointer.x;
    const aimY = this.pointer.y;
    h.aimAngle = Math.atan2(aimY - h.y, aimX - h.x);

    // Reload
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.reloadTimer = 0;
        this.clip = this.weapon.clip || 1;
        if (h.gun) h.gun.clip = this.clip;
      }
    }

    // Attack input
    const drillInput = !this.drill || this.drill.status === 'running';
    const trigger = drillInput && (this.pointer.down || this.keys.has('Space') || this.triggerQueued);
    if (trigger) {
      if (this.weapon.class === 'melee') {
        if (this.attackCd <= 0) this._doMeleeAttack();
      } else if (!this.reloading) {
        if (this.clip <= 0) this._startReload();
        else if (this.attackCd <= 0) this._fireGun();
      }
    }
    this.triggerQueued = false;

    // Flamethrower cones and small fire patches
    for (let i = this.flameCones.length - 1; i >= 0; i--) {
      const fc = this.flameCones[i];
      fc.life -= dt;
      if (fc.life <= 0) this.flameCones.splice(i, 1);
    }
    for (let i = this.firePatches.length - 1; i >= 0; i--) {
      const fp = this.firePatches[i];
      fp.life -= dt;
      if (fp.life <= 0) {
        this.firePatches.splice(i, 1);
        continue;
      }
      fp.tick = (fp.tick || 0) - dt;
      if (fp.tick <= 0) {
        fp.tick += fp.tickInterval || 0.35;
        if (this.target && !this.target.dead) {
          const rr = fp.radius + this.target.radius * 0.5;
          if (dist2(this.target.x, this.target.y, fp.x, fp.y) <= rr * rr) {
            this._applyDamage(fp.tickDamage || 3, { kind: 'firearm' });
          }
        }
      }
    }

    // Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.x < 8 || b.x > ARENA_W - 8 || b.y < 8 || b.y > ARENA_H - 8 || b.life <= 0) {
        this._recordHeatmap(clamp(b.x, 8, ARENA_W - 8), clamp(b.y, 8, ARENA_H - 8), false);
        this.bullets.splice(i, 1);
        continue;
      }
      if (this.target && !this.target.dead) {
        const rr = this.target.radius + b.radius;
        if (dist2(b.x, b.y, this.target.x, this.target.y) <= rr * rr) {
          this.stats.hits += 1;
          let dmg = b.dmg;
          if (b.explosive) dmg += b.explosive.dmg || 0;
          const applied = this._applyDamage(dmg, b);
          this._recordShotHit(b.shotId, applied, this.target?.dead);
          this._recordHeatmap(b.x, b.y, true);
          if (b.explosive) this._spawnExplosion(b.x, b.y, b.explosive.radius || 60);
          else this._spawnHitParticles(b.x, b.y, Math.atan2(b.vy, b.vx), b.bolt ? '#bfe9ff' : '#ffd58a');
          this.bullets.splice(i, 1);
        }
      }
    }

    // Floating damage numbers
    for (let i = this.floating.length - 1; i >= 0; i--) {
      const f = this.floating[i];
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy += 34 * dt;
      if (f.life <= 0) this.floating.splice(i, 1);
    }
    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.2 * dt);
      p.vy *= Math.exp(-3.2 * dt);
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    // Slash arcs
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) this.slashes.splice(i, 1);
    }
    this._sampleDps(dt);
  }

  _doMeleeAttack() {
    const h = this.human;
    const def = this.weapon;
    const isChainsaw = !!def.chainsaw;
    if (isChainsaw && (this.chainsawCooldown || 0) > 0) {
      this.attackCd = 0.05;
      return;
    }
    const speedMul = this.mult.attackSpeedMul || 1;
    this.attackCd = Math.max(0.05, (def.delay || 0.5) / speedMul);
    if (isChainsaw) {
      h.swingDur = 0.08;
      h.swingAnim = 0.08;
      h.chainsawRev = 0.16;
      this.chainsawCoolTimer = 0;
      if (!this._lastChainsawSound || this.time - this._lastChainsawSound > 0.16) {
        this._lastChainsawSound = this.time;
        this.audio?.chainsaw?.();
      }
    } else {
      h.swingDur = 0.2;
      h.swingAnim = 0.2;
      this.audio?.melee?.(def.sfx === 'heavy' ? 'heavy' : 'light');
    }
    this.stats.shotsFired += 1;
    const shot = this._recordShotStart();
    const swingRange = def.range || 46;
    const missX = clamp(h.x + Math.cos(h.aimAngle) * swingRange, 8, ARENA_W - 8);
    const missY = clamp(h.y + Math.sin(h.aimAngle) * swingRange, 8, ARENA_H - 8);
    if (!isChainsaw) {
      this.slashes.push({
        x: h.x,
        y: h.y,
        angle: h.aimAngle,
        range: swingRange,
        arc: def.arc || 1.5,
        life: 0.16,
        maxLife: 0.16,
        heavy: def.sfx === 'heavy',
      });
    }
    if (this.target && !this.target.dead) {
      const dx = this.target.x - h.x;
      const dy = this.target.y - h.y;
      const d = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      if (d <= swingRange + this.target.radius && Math.abs(angleDiff(ang, h.aimAngle)) <= (def.arc || 1.5) / 2 + 0.12) {
        let dmg = (def.dmg || 10) * this.mult.dmgMul;
        if (def.headcrabMul && this.state.targetId === 'headcrab') dmg *= def.headcrabMul;
        if (def.executeBonus && this.target.hp / this.target.hpMax < 0.35) dmg *= def.executeBonus;
        this.stats.hits += 1;
        const applied = this._applyDamage(dmg, { vx: dx, vy: dy, melee: true });
        const killed = !!this.target?.dead;
        this._recordShotHit(shot?.id, applied, killed);
        this._recordHeatmap(this.target.x, this.target.y, true);
        this._spawnHitParticles(this.target.x - Math.cos(ang) * 6, this.target.y - Math.sin(ang) * 6, ang, '#ffbfa0');
        this.audio?.meleeHit?.();
        this.shake = Math.min(10, this.shake + (isChainsaw ? 0.5 : def.sfx === 'heavy' ? 3 : 1.2));
      } else {
        this._recordHeatmap(missX, missY, false);
      }
    } else {
      this._recordHeatmap(missX, missY, false);
    }
    if (isChainsaw) {
      const heatMax = def.heatMax || 100;
      this.chainsawHeat = Math.min(heatMax, (this.chainsawHeat || 0) + (def.heatPerTick || 5));
      if (this.chainsawHeat >= heatMax) {
        this.chainsawCooldownMax = def.chainsawCooldown || 2.2;
        this.chainsawCooldown = this.chainsawCooldownMax;
        this.chainsawHeat = heatMax;
        h.chainsawRev = 0;
        this.audio?.chainsawStall?.();
      }
    }
  }

  _applyTargetBurn(def) {
    const t = this.target;
    if (!t || t.dead) return;
    t.burnTimer = Math.max(t.burnTimer || 0, def.flameBurnTime ?? 2);
    t.burnTickInterval = def.flameBurnTick ?? 0.35;
    t.burnDamage = def.flameBurnDamage ?? 3;
    if (!(t.burnTick > 0)) t.burnTick = t.burnTickInterval;
  }

  _fireGun() {
    const h = this.human;
    const def = this.weapon;
    this.clip = Math.max(0, this.clip - 1);
    if (h.gun) h.gun.clip = this.clip;
    const delay = Math.max(0.05, (def.delay || 0.2) / (this.mult.attackSpeedMul || 1));
    this.attackCd = delay;
    h.swingAnim = Math.min(0.14, delay * 0.7);
    h.swingDur = Math.max(0.05, h.swingAnim);
    const originX = h.x + Math.cos(h.aimAngle) * 16;
    const originY = h.y + Math.sin(h.aimAngle) * 16;
    const shot = this._recordShotStart();
    let baseDmg = (def.dmg || 10) * this.mult.dmgMul;
    if (def.eraseBonus) {
      const clipMax = def.clip || 1;
      const missing = clipMax - this.clip;
      baseDmg += (def.eraseBonus * missing) / clipMax;
    }
    if (def.flame) {
      const range = def.range || 140;
      const half = ((def.spread ?? 26) * Math.PI) / 180;
      this.flameCones.push({
        x: originX,
        y: originY,
        angle: h.aimAngle,
        range,
        halfAngle: half,
        life: 0.09,
        maxLife: 0.09,
        seed: Math.random() * 10,
      });
      if (this.flameCones.length > 24) this.flameCones.shift();
      let hit = false;
      const t = this.target;
      if (t && !t.dead) {
        const dx = t.x - h.x;
        const dy = t.y - h.y;
        const d = Math.hypot(dx, dy);
        if (d <= range + t.radius && d > 0.001) {
          const ang = Math.atan2(dy, dx);
          const edge = Math.atan2(t.radius, d);
          if (Math.abs(angleDiff(ang, h.aimAngle)) <= half + edge) {
            const applied = this._applyDamage(baseDmg, { kind: 'firearm', vx: dx, vy: dy });
            this._recordShotHit(shot?.id, applied, t.dead);
            if (!t.dead) this._applyTargetBurn(def);
            this._recordHeatmap(t.x, t.y, true);
            this._spawnHitParticles(t.x - Math.cos(ang) * 4, t.y - Math.sin(ang) * 4, h.aimAngle, '#ffb068');
            hit = true;
          }
        }
      }
      if (!hit) {
        const mx = clamp(h.x + Math.cos(h.aimAngle) * range * 0.8, 8, ARENA_W - 8);
        const my = clamp(h.y + Math.sin(h.aimAngle) * range * 0.8, 8, ARENA_H - 8);
        this._recordHeatmap(mx, my, false);
      }
      this.stats.shotsFired += 1;
      if (hit) this.stats.hits += 1;
      if ((this.flamePatchCd || 0) <= 0) {
        this.flamePatchCd = (def.flamePatchEvery || 0.24) / (this.mult.attackSpeedMul || 1);
        const ang = h.aimAngle + (Math.random() - 0.5) * 2 * half * 0.6;
        const d = rand(range * 0.45, range * 0.9);
        const px = clamp(h.x + Math.cos(ang) * d, 14, ARENA_W - 14);
        const py = clamp(h.y + Math.sin(ang) * d, 14, ARENA_H - 14);
        this.firePatches.push({
          x: px,
          y: py,
          radius: def.flamePatchRadius || 28,
          life: def.flamePatchLife || 1.6,
          maxLife: def.flamePatchLife || 1.6,
          tick: 0.05,
          tickInterval: def.flamePatchTick || 0.35,
          tickDamage: def.flamePatchDamage || 3,
          seed: Math.random() * 10,
        });
        if (this.firePatches.length > 24) this.firePatches.shift();
      }
      for (let i = 0; i < 3; i++) {
        const a = h.aimAngle + rand(-half, half) * 0.75;
        const dd = rand(18, range * 0.9);
        this.particles.push({
          x: h.x + Math.cos(a) * dd,
          y: h.y + Math.sin(a) * dd,
          vx: Math.cos(a) * rand(20, 80),
          vy: Math.sin(a) * rand(20, 80),
          life: rand(0.12, 0.26),
          maxLife: 0.26,
          size: i % 2 === 0 ? rand(1.8, 3.6) : rand(4.5, 7),
          color: i % 2 === 0 ? (i === 0 ? '#ffd27a' : '#ff8b42') : 'rgba(84,66,56,0.3)',
        });
      }
      this.muzzle = { x: originX, y: originY, angle: h.aimAngle, life: 0.05, maxLife: 0.05, size: 12 };
      this.audio?.shoot?.(def.sfx || 'flame');
      if (this.clip <= 0) this._startReload();
      return;
    }
    const pellets = Math.max(1, def.pellets || 1);
    for (let n = 0; n < pellets; n++) {
      const spreadRad = ((def.spread ?? 2) * Math.PI) / 180;
      const a = h.aimAngle + (Math.random() - 0.5) * 2 * spreadRad;
      const speed = def.speed || 900;
      const range = def.range || 620;
      this.bullets.push({
        x: originX,
        y: originY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        dmg: baseDmg,
        life: range / speed,
        radius: def.projectile === 'bolt' ? 4 : 2.2,
        bolt: def.projectile === 'bolt',
        explosive: def.explosive || null,
        shotId: shot?.id ?? null,
        seed: Math.random() * 10,
      });
    }
    this.stats.shotsFired += pellets;
    this.muzzle = {
      x: originX,
      y: originY,
      angle: h.aimAngle,
      life: 0.06,
      maxLife: 0.06,
      size: def.sfx === 'shotgun' ? 22 : def.sfx === 'heavyPistol' ? 19 : 14,
    };
    this.audio?.shoot?.(def.sfx || 'pistol');
    this.shake = Math.min(10, this.shake + (def.sfx === 'shotgun' ? 3.2 : def.sfx === 'heavyPistol' ? 2.4 : 0.8));
    if (this.clip <= 0) this._startReload();
  }

  _startReload() {
    if (this.weapon.class !== 'gun') return;
    if (this.reloading) return;
    if (this.clip >= (this.weapon.clip || 1)) return;
    if (this.drill) {
      if (this.drill.status !== 'running') return;
      if (this.drill.reloadsLeft != null) {
        if (this.drill.reloadsLeft <= 0) return;
        this.drill.reloadsLeft -= 1;
      }
    }
    this.reloading = true;
    this.reloadTotal = Math.max(0.15, (this.weapon.reload || 1) * this.mult.reloadMul);
    this.reloadTimer = this.reloadTotal;
    this.audio?.reload?.();
  }

  _applyDamage(dmg, source = {}) {
    const t = this.target;
    if (!t || t.dead) return;
    const rawAmount = Math.max(0, Number(dmg) || 0);
    if (rawAmount <= 0) return;
    let amount = rawAmount;
    const parts = {};
    const kind = source?.kind === 'affixBurst' ? 'affix' : source?.kind;
    if (source?.melee) {
      parts.melee = rawAmount;
    } else if (source?.affixBurst || source?.affix || kind === 'affix' || source?.source === 'affix') {
      parts.affix = rawAmount;
    } else if (kind && ['melee', 'firearm', 'explosive', 'affix'].includes(kind)) {
      parts[kind] = rawAmount;
    } else if (source?.source && ['melee', 'firearm', 'explosive', 'affix'].includes(source.source)) {
      parts[source.source] = rawAmount;
    } else if (source?.explosive) {
      const expDmg = typeof source.explosive === 'object' ? Math.max(0, Number(source.explosive.dmg) || 0) : 0;
      const baseDmg = Math.max(0, Number(source.dmg) || 0);
      const splitTotal = baseDmg + expDmg;
      if (splitTotal > 0) {
        if (baseDmg > 0) parts.firearm = rawAmount * (baseDmg / splitTotal);
        if (expDmg > 0) parts.explosive = rawAmount * (expDmg / splitTotal);
      } else {
        parts.explosive = rawAmount;
      }
    } else {
      parts.firearm = rawAmount;
    }
    if (t.eliteDamageTakenMul && t.eliteDamageTakenMul !== 1) amount *= t.eliteDamageTakenMul;
    const scale = rawAmount > 0 ? amount / rawAmount : 0;
    if (!this.damageBreakdown) this.damageBreakdown = { melee: 0, firearm: 0, explosive: 0, affix: 0 };
    for (const [key, value] of Object.entries(parts)) {
      if (this.damageBreakdown[key] !== undefined) this.damageBreakdown[key] += value * scale;
    }
    t.hp -= amount;
    t.hitFlash = 0.12;
    this.stats.totalDamage += amount;
    const angle = Math.atan2(source?.vy || 0, source?.vx || 0);
    const ox = source?.melee ? Math.cos(angle) * 10 : rand(-10, 10);
    const oy = source?.melee ? Math.sin(angle) * 10 : rand(-8, 8);
    this._addFloater(t.x + ox, t.y - t.radius - 6 + oy, `${Math.round(amount)}`, source?.melee ? '#ffd08a' : '#fff1c6');
    if (t.hp <= 0) this._killTarget();
    return amount;
  }

  _killTarget() {
    const t = this.target;
    if (!t || t.dead) return;
    t.dead = true;
    t.hp = 0;
    this.stats.kills += 1;
    this.deadTimer = RESPAWN_DELAY;
    this._addFloater(t.x, t.y - t.radius - 22, 'KILL', '#ffd678', true);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(30, 150);
      this.particles.push({
        x: t.x,
        y: t.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.25, 0.55),
        maxLife: 0.55,
        size: rand(1.6, 3.4),
        color: i % 3 === 0 ? '#ffd678' : '#8f2a2a',
      });
    }
    this.audio?.zombieDie?.(t.def?.id || 'classic');
    this.shake = Math.min(14, this.shake + 4);
    if (t.eliteAffix === 'volatile') this._spawnVolatileBurst(t.x, t.y, t.eliteDef);
    if (this.drill && this.drill.status === 'running') this._onDrillTargetKilled();
    this._emitStats(true);
  }

  _spawnVolatileBurst(x, y, affix) {
    const col = affix?.color || '#ffd35c';
    const radius = affix?.explosionRadius || 92;
    this.eliteFlash = 1;
    this.eliteFlashPos = { x, y };
    this.eliteBursts.push({ x, y, life: 0.46, maxLife: 0.46, radius, color: col });
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(40, 210);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.24, 0.6),
        maxLife: 0.6,
        size: rand(1.6, 4),
        color: i % 3 === 0 ? '#fff2b0' : i % 3 === 1 ? col : '#ff8a45',
      });
    }
    this.shake = Math.min(14, this.shake + 5);
  }

  _recordShotStart() {
    if (!this.weapon) return null;
    const gap = this._lastShotAt == null ? null : Math.max(0, this.time - this._lastShotAt);
    this._lastShotAt = this.time;
    const entry = {
      id: ++this._shotSeq,
      weaponId: this.weapon.id,
      weaponName: this.weapon.name,
      damage: 0,
      hit: false,
      killed: false,
      gap,
    };
    this.shotLog.unshift(entry);
    if (this.shotLog.length > MAX_SHOT_LOG) this.shotLog.length = MAX_SHOT_LOG;
    return entry;
  }

  _recordShotHit(shotId, damage, killed) {
    if (shotId == null) return;
    const entry = this.shotLog.find((e) => e.id === shotId);
    if (!entry) return;
    if (damage > 0) {
      entry.hit = true;
      entry.damage += damage;
    }
    if (killed) entry.killed = true;
  }

  _recordHeatmap(x, y, hit) {
    if (!this.heatmapEnabled || this.drill) return;
    this.hitHeatmap.push({ x: clamp(Number(x) || 0, 0, ARENA_W), y: clamp(Number(y) || 0, 0, ARENA_H), hit: !!hit });
    if (this.hitHeatmap.length > MAX_HEATMAP_MARKS) this.hitHeatmap.splice(0, this.hitHeatmap.length - MAX_HEATMAP_MARKS);
  }

  _bossPreviewDef() {
    const t = this.target;
    if (!t || !t.isBoss) return null;
    const key = t.def && t.def.ability ? t.def.ability : t.bossType;
    return BOSS_PREVIEW_DEFS[key] || BOSS_PREVIEW_DEFS.slam;
  }

  _triggerBossPreview(def, p) {
    const fx = this.bossPreviewFx;
    if (def.type === 'slam') {
      fx.push({ kind: 'shockwave', x: p.x, y: p.y, radius: p.radius, life: 0.55, maxLife: 0.55, color: '255,130,100' });
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + p.seed;
        const sp = rand(55, 170);
        fx.push({
          kind: 'spark',
          x: p.x + Math.cos(a) * p.radius * 0.25,
          y: p.y + Math.sin(a) * p.radius * 0.25,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: rand(0.22, 0.5),
          maxLife: 0.5,
          size: rand(1.6, 3.2),
          color: i % 3 === 0 ? '#ffe0b8' : '#ff9d78',
        });
      }
    } else if (def.type === 'blink') {
      fx.push({ kind: 'blinkOrigin', x: p.x, y: p.y, radius: p.radius, life: 0.4, maxLife: 0.4, seed: p.seed });
      fx.push({ kind: 'blinkStrike', x: p.destX, y: p.destY, angle: p.angle, radius: p.radius, life: 0.42, maxLife: 0.42, seed: p.seed });
      for (let i = 0; i < 10; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(30, 110);
        const origin = i % 2 === 0;
        fx.push({
          kind: 'spark',
          x: origin ? p.x : p.destX,
          y: origin ? p.y : p.destY,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: rand(0.22, 0.45),
          maxLife: 0.45,
          size: rand(1.4, 2.8),
          color: origin ? '#b9a0ff' : '#d9c2ff',
        });
      }
    } else if (def.type === 'bones') {
      fx.push({ kind: 'boneBurst', x: p.x, y: p.y, radius: p.radius, life: 0.35, maxLife: 0.35, seed: p.seed });
      const count = def.shardCount || 5;
      for (let k = 0; k < count; k++) {
        const a = p.angle + (k - (count - 1) / 2) * 0.2;
        fx.push({
          kind: 'bone',
          x: p.x + Math.cos(a) * 16,
          y: p.y + Math.sin(a) * 16,
          vx: Math.cos(a) * (def.shardSpeed || 285),
          vy: Math.sin(a) * (def.shardSpeed || 285),
          life: def.shardLife || 0.85,
          maxLife: def.shardLife || 0.85,
        });
      }
      for (let i = 0; i < 8; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(25, 95);
        fx.push({
          kind: 'spark',
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: rand(0.2, 0.4),
          maxLife: 0.4,
          size: rand(1.4, 2.6),
          color: '#d6e8c8',
        });
      }
    }
  }

  _updateBossPreview(dt) {
    const fx = this.bossPreviewFx;
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.life -= dt;
      if (f.vx || f.vy) {
        f.x += (f.vx || 0) * dt;
        f.y += (f.vy || 0) * dt;
      }
      if (f.kind === 'bone') f.spin = (f.spin || 0) + dt * 16;
      if (f.life <= 0) fx.splice(i, 1);
    }
    const t = this.target;
    const can = !!(this.bossPreviewEnabled && !this.drill && t && t.isBoss && !t.dead);
    const p = this.bossPreview;
    if (!can) {
      if (p.phase !== 'idle' || p.type || p.radius) {
        p.phase = 'idle';
        p.type = null;
        p.elapsed = 0;
        p.duration = 0;
        p.radius = 0;
        p.timer = BOSS_PREVIEW_FIRST_DELAY;
      }
      if (this.drill) fx.length = 0;
      return;
    }
    const def = this._bossPreviewDef();
    if (!def) return;
    if (p.phase === 'idle') {
      p.timer -= dt;
      if (p.timer > 0) return;
      p.phase = 'windup';
      p.type = def.type;
      p.elapsed = 0;
      p.duration = def.windup;
      p.radius = def.radius;
      p.seed = Math.random() * 10;
      p.x = t.x;
      p.y = t.y;
      p.angle = Math.atan2(this.human.y - t.y, this.human.x - t.x);
      p.destX = t.x;
      p.destY = t.y;
      if (def.type === 'blink') {
        const dist = def.distance || 72;
        p.destX = clamp(t.x + Math.cos(p.angle) * dist, 28, ARENA_W - 28);
        p.destY = clamp(t.y + Math.sin(p.angle) * dist, 28, ARENA_H - 28);
      }
      return;
    }
    if (p.phase === 'windup') {
      p.elapsed += dt;
      p.x = t.x;
      p.y = t.y;
      p.angle = Math.atan2(this.human.y - t.y, this.human.x - t.x);
      if (def.type === 'blink') {
        const dist = def.distance || 72;
        p.destX = clamp(t.x + Math.cos(p.angle) * dist, 28, ARENA_W - 28);
        p.destY = clamp(t.y + Math.sin(p.angle) * dist, 28, ARENA_H - 28);
      }
      if (p.elapsed >= p.duration) {
        p.phase = 'effect';
        p.elapsed = 0;
        p.duration = def.effectTime;
        this._triggerBossPreview(def, p);
      }
      return;
    }
    if (p.phase === 'effect') {
      p.elapsed += dt;
      if (p.elapsed >= p.duration) {
        p.phase = 'idle';
        p.type = null;
        p.elapsed = 0;
        p.duration = 0;
        p.timer = def.cooldown || BOSS_PREVIEW_COOLDOWN;
      }
    }
  }

  _drawBossPreviewTelegraph(ctx) {
    const p = this.bossPreview;
    if (!p || p.phase !== 'windup' || !p.type) return;
    const def = BOSS_PREVIEW_DEFS[p.type];
    if (!def) return;
    const k = clamp(p.elapsed / Math.max(0.01, p.duration), 0, 1);
    ctx.save();
    if (p.type === 'slam') {
      const r = def.radius * (0.55 + k * 0.45);
      ctx.strokeStyle = `rgba(255,95,75,${0.35 + k * 0.5})`;
      ctx.fillStyle = `rgba(255,70,50,${0.06 + k * 0.1})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,190,140,${0.2 + k * 0.4})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.7, p.seed + this.time * 1.5, p.seed + this.time * 1.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (p.type === 'blink') {
      const r = def.radius * (1 - k * 0.35);
      ctx.strokeStyle = `rgba(190,150,255,${0.4 + k * 0.45})`;
      ctx.fillStyle = `rgba(120,80,200,${0.08 + k * 0.12})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const dr = def.radius * (0.65 + k * 0.35);
      ctx.strokeStyle = `rgba(214,178,255,${0.45 + k * 0.45})`;
      ctx.fillStyle = `rgba(150,110,235,${0.06 + k * 0.12})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.destX, p.destY, dr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(p.destX, p.destY, dr * 0.62, p.seed, p.seed + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([3, 7]);
      ctx.strokeStyle = `rgba(190,150,255,${0.14 + k * 0.22})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.destX, p.destY);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (p.type === 'bones') {
      const r = def.radius * (0.55 + k * 0.45);
      ctx.strokeStyle = `rgba(214,232,204,${0.35 + k * 0.45})`;
      ctx.fillStyle = `rgba(170,210,160,${0.05 + k * 0.1})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `rgba(220,240,210,${0.12 + k * 0.24})`;
      ctx.lineWidth = 1.2;
      const count = def.shardCount || 5;
      for (let i = 0; i < count; i++) {
        const a = p.angle + (i - (count - 1) / 2) * 0.2;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * (r + 3), p.y + Math.sin(a) * (r + 3));
        ctx.lineTo(p.x + Math.cos(a) * (r + 36), p.y + Math.sin(a) * (r + 36));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawBossPreviewEffects(ctx) {
    const fx = this.bossPreviewFx;
    if (!fx.length) return;
    ctx.save();
    for (const f of fx) {
      const k = clamp(f.life / Math.max(0.01, f.maxLife), 0, 1);
      if (f.kind === 'shockwave') {
        const rr = f.radius * (0.55 + (1 - k) * 0.65);
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = `rgba(${f.color || '255,130,100'}, 0.9)`;
        ctx.lineWidth = 2 + k * 5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = k * 0.45;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, rr * 0.68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (f.kind === 'blinkOrigin') {
        const rr = Math.max(4, f.radius * (0.3 + k * 0.6));
        ctx.save();
        ctx.globalAlpha = k;
        const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, Math.max(8, f.radius));
        g.addColorStop(0, 'rgba(200,160,255,0.35)');
        g.addColorStop(1, 'rgba(120,70,200,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(205,170,255,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (f.kind === 'blinkStrike') {
        const p = 1 - k;
        const rr = f.radius * (0.45 + p * 0.55);
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = 'rgba(222,190,255,0.92)';
        ctx.fillStyle = 'rgba(155,110,235,0.16)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(245,225,255,0.95)';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(f.x, f.y, rr * 0.85, f.angle - 0.85 - p * 0.4, f.angle + 0.85 + p * 0.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(f.x, f.y, rr * 0.55, f.angle + Math.PI - 0.7, f.angle + Math.PI + 0.7);
        ctx.stroke();
        ctx.restore();
      } else if (f.kind === 'boneBurst') {
        const rr = f.radius * (0.6 + (1 - k) * 0.7);
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = 'rgba(220,240,205,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (f.kind === 'bone') {
        ctx.save();
        ctx.globalAlpha = clamp(k * 1.4, 0, 1);
        ctx.translate(f.x, f.y);
        ctx.rotate(Math.atan2(f.vy, f.vx) + (f.spin || 0) * 0.15);
        ctx.strokeStyle = '#ece4cd';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();
        ctx.fillStyle = '#ece4cd';
        ctx.beginPath();
        ctx.arc(-8, 0, 1.8, 0, Math.PI * 2);
        ctx.arc(8, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (f.kind === 'spark') {
        ctx.save();
        ctx.globalAlpha = clamp(k, 0, 1);
        ctx.fillStyle = f.color || '#ffb38a';
        ctx.beginPath();
        ctx.arc(f.x, f.y, Math.max(0.8, (f.size || 2) * (0.4 + k * 0.8)), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _drawHeatmap(ctx) {
    if (!this.heatmapEnabled || this.drill || !this.hitHeatmap.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.hitHeatmap) {
      if (m.hit) {
        ctx.fillStyle = 'rgba(255, 181, 65, 0.12)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 206, 100, 0.3)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 240, 180, 0.9)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(160, 195, 225, 0.08)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(180, 210, 235, 0.36)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _spawnHitParticles(x, y, angle, color = '#ffd58a') {
    for (let i = 0; i < 5; i++) {
      const a = angle + Math.PI + rand(-1.1, 1.1);
      const sp = rand(30, 120);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.16, 0.34),
        maxLife: 0.34,
        size: rand(1.2, 2.6),
        color: color,
      });
    }
  }

  _spawnExplosion(x, y, radius) {
    this.shake = Math.min(14, this.shake + 4);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(40, 180);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.2, 0.45),
        maxLife: 0.45,
        size: rand(1.6, 3.6),
        color: i % 2 === 0 ? '#ffd678' : '#ff8a45',
      });
    }
    this.floating.push({
      x,
      y: y - 8,
      vy: -34,
      life: 0.45,
      maxLife: 0.45,
      text: 'BLAST',
      color: '#ffb066',
      bold: true,
    });
    if (this.floating.length > MAX_FLOATERS) this.floating.splice(0, this.floating.length - MAX_FLOATERS);
  }

  _addFloater(x, y, text, color, bold = false) {
    this.floating.push({ x, y, vy: -42, life: 0.75, maxLife: 0.75, text, color, bold });
    if (this.floating.length > MAX_FLOATERS) this.floating.splice(0, this.floating.length - MAX_FLOATERS);
  }

  // ---------- Rendering ----------
  _toScreen(wx, wy) {
    return { x: this.offsetX + wx * this.scale, y: this.offsetY + wy * this.scale };
  }

  _draw() {
    const ctx = this.ctx;
    const dpr = this.dpr;
    const w = this.cssW;
    const h = this.cssH;
    if (!w || !h) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // Dark backdrop behind the range
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#08090c');
    bg.addColorStop(1, '#0b0c10');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const shakeX = this.shake > 0.05 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0.05 ? (Math.random() - 0.5) * this.shake : 0;

    // World-space scene
    ctx.save();
    this.drawGame.flameCones = this.flameCones;
    this.drawGame.firePatches = this.firePatches;
    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);
    const tools = this.drawTools;
    tools.roundRect(ctx, 0, 0, ARENA_W, ARENA_H, 18);
    ctx.clip();
    const floor = ctx.createLinearGradient(0, 0, 0, ARENA_H);
    floor.addColorStop(0, '#111419');
    floor.addColorStop(0.5, '#17151a');
    floor.addColorStop(1, '#0c0e12');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    // subtle tile grid
    ctx.strokeStyle = 'rgba(240, 181, 65, 0.055)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= ARENA_W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_H);
      ctx.stroke();
    }
    for (let y = 0; y <= ARENA_H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_W, y);
      ctx.stroke();
    }
    // firing lane and range ticks
    ctx.strokeStyle = 'rgba(240, 181, 65, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(90, TARGET_START.y);
    ctx.lineTo(ARENA_W - 70, TARGET_START.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(240, 181, 65, 0.09)';
    ctx.lineWidth = 1;
    for (let x = 120; x <= ARENA_W - 100; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, TARGET_START.y - 8);
      ctx.lineTo(x, TARGET_START.y + 8);
      ctx.stroke();
    }
    // target platform rings
    if (this.target) {
      const t = this.target;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2 + t.seed);
      ctx.save();
      ctx.strokeStyle = `rgba(240, 181, 65, ${0.12 + pulse * 0.08})`;
      ctx.lineWidth = 2;
      for (let r = 34; r <= 76; r += 21) {
        ctx.beginPath();
        ctx.arc(TARGET_START.x, TARGET_START.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(240, 181, 65, 0.2)';
      ctx.beginPath();
      ctx.moveTo(TARGET_START.x - 84, TARGET_START.y);
      ctx.lineTo(TARGET_START.x + 84, TARGET_START.y);
      ctx.moveTo(TARGET_START.x, TARGET_START.y - 84);
      ctx.lineTo(TARGET_START.x, TARGET_START.y + 84);
      ctx.stroke();
      ctx.restore();
    }
    // boss ability preview telegraph rings
    this._drawBossPreviewTelegraph(ctx);
    this.drawTools.drawFirePatches(ctx, this.drawGame);
    // shadows
    const drawShadow = (x, y, rx, ry) => {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 6, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    if (this.target && !this.target.dead) drawShadow(this.target.x, this.target.y, this.target.radius * 1.25, this.target.radius * 0.8);
    drawShadow(this.human.x, this.human.y, 14, 9);
    // target
    if (this.target && !this.target.dead) {
      this.drawTools.drawZombie(ctx, this.target, this.drawGame);
    }
    // player
    this.drawTools.drawHuman(ctx, this.human, this.drawGame);
    this.drawTools.drawFlameCones(ctx, this.drawGame);
    this._drawHeatmap(ctx);
    this._drawBossPreviewEffects(ctx);

    // slash arcs
    for (const s of this.slashes) {
      const k = clamp(s.life / s.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.35 + k * 0.55;
      ctx.strokeStyle = s.heavy ? '#ffd27a' : '#fff0c2';
      ctx.lineWidth = s.heavy ? 6 : 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.range * 0.82, s.angle - s.arc / 2, s.angle + s.arc / 2);
      ctx.stroke();
      ctx.restore();
    }
    // bullets
    for (const b of this.bullets) {
      const len = b.bolt ? 16 : 10;
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const dx = b.vx / sp;
      const dy = b.vy / sp;
      ctx.save();
      ctx.strokeStyle = b.bolt ? 'rgba(191,233,255,0.95)' : 'rgba(255,232,170,0.9)';
      ctx.lineWidth = b.bolt ? 2.4 : 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - dx * len, b.y - dy * len);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
    // muzzle flash
    if (this.muzzle && this.muzzle.life > 0) {
      const k = clamp(this.muzzle.life / this.muzzle.maxLife, 0, 1);
      ctx.save();
      ctx.translate(this.muzzle.x, this.muzzle.y);
      ctx.rotate(this.muzzle.angle);
      ctx.globalAlpha = 0.55 + k * 0.45;
      ctx.fillStyle = '#ffd58a';
      ctx.beginPath();
      ctx.moveTo(0, -this.muzzle.size * 0.28);
      ctx.lineTo(this.muzzle.size, 0);
      ctx.lineTo(0, this.muzzle.size * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // particles
    for (const p of this.particles) {
      const k = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const b of this.eliteBursts) {
      const k = clamp(b.life / b.maxLife, 0, 1);
      const rr = b.radius * (0.28 + (1 - k) * 0.72);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2 + k * 5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = k * 0.55;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rr * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // gold corners
    ctx.strokeStyle = 'rgba(240, 181, 65, 0.5)';
    ctx.lineWidth = 3;
    const corner = 26;
    for (const [cx, cy, sx, sy] of [
      [10, 10, 1, 1],
      [ARENA_W - 10, 10, -1, 1],
      [10, ARENA_H - 10, 1, -1],
      [ARENA_W - 10, ARENA_H - 10, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * corner, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * corner);
      ctx.stroke();
    }
    ctx.restore();

    // Screen-space weather lighting and particles (preview only)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._syncWeatherDrawState();
    this._drawWeatherLighting(ctx, w, h);
    tools.cssW = w;
    tools.cssH = h;
    tools.drawWeather(ctx, this.drawGame, 0.016);
    if (this.eliteFlash > 0) {
      const pos = this.eliteFlashPos ? this._toScreen(this.eliteFlashPos.x, this.eliteFlashPos.y) : { x: w * 0.5, y: h * 0.5 };
      const a = clamp(this.eliteFlash, 0, 1) * 0.55;
      const g = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, Math.max(w, h) * 0.75);
      g.addColorStop(0, `rgba(255, 240, 180, ${a})`);
      g.addColorStop(0.45, `rgba(255, 211, 92, ${a * 0.5})`);
      g.addColorStop(1, 'rgba(255, 180, 60, 0)');
      ctx.save();
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Screen-space overlays (text, target bar, reticle, floating numbers)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._drawOverlays(ctx, w, h);
  }

  _drawWeatherLighting(ctx, w, h) {
    const weather = this.weather;
    if (!weather || this.weatherId === 'clear') return;
    const fog = clamp(weather.fogDensity || 0, 0, 1);
    const darkMul = weather.darknessMul ?? 1;
    const lampMul = weather.lampMul ?? 1;
    const flash = clamp(this.lightningFlash || 0, 0, 1);
    const gust = this.drawTools.blizzardIntensity(this.drawGame);
    const dustWall = this.drawTools.dustWallIntensity(this.drawGame);
    const hailBurst = this.drawTools.hailBurstIntensity(this.drawGame);
    let alpha = clamp(0.18 + (darkMul - 1) * 0.7 + fog * 0.42 + gust * 0.22 + dustWall * 0.32 + hailBurst * 0.3, 0.12, 0.9);
    if (flash > 0) alpha *= 1 - 0.85 * flash;
    const p = this._toScreen(this.human.x, this.human.y);
    const lightR = Math.max(64, 320 * this.scale * lampMul * (1 - gust * 0.38));
    const maxR = Math.max(w, h) * 1.05;
    const lightStop = Math.min(0.85, lightR / maxR);
    const shade = ctx.createRadialGradient(p.x, p.y, Math.max(20, lightR * 0.28), p.x, p.y, maxR);
    shade.addColorStop(0, `rgba(5, 7, 11, ${alpha * 0.18})`);
    shade.addColorStop(lightStop, `rgba(5, 7, 11, ${alpha * 0.5})`);
    shade.addColorStop(1, `rgba(5, 7, 11, ${alpha})`);
    ctx.save();
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    if (fog > 0) {
      const fogEdge = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.15, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      fogEdge.addColorStop(0, 'rgba(170, 190, 200, 0)');
      fogEdge.addColorStop(1, `rgba(170, 190, 200, ${0.12 + fog * 0.14})`);
      ctx.fillStyle = fogEdge;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  _drawOverlays(ctx, w, h) {
    const t = this.target;
    const tools = this.drawTools;
    if (t && !t.dead) {
      const sp = this._toScreen(t.x, t.y);
      const bw = t.isBoss ? 126 : 94;
      const bh = 6;
      const by = sp.y - t.radius * this.scale - (t.isBoss ? 34 : 26);
      const bx = sp.x - bw / 2;
      // Name
      ctx.save();
      ctx.font = '700 11px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.78)';
      ctx.fillStyle = t.isBoss ? '#ffbfa8' : '#ffe3a3';
      const label = t.isBoss ? `${t.name} · BOSS` : t.name;
      ctx.strokeText(label, sp.x, by - 6);
      ctx.fillText(label, sp.x, by - 6);
      // Health bar
      if (by > 4) {
        ctx.fillStyle = 'rgba(0,0,0,0.74)';
        tools.roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, (bh + 2) / 2);
        ctx.fill();
        const ratio = clamp(t.hp / t.hpMax, 0, 1);
        const fill = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        fill.addColorStop(0, t.isBoss ? '#ff7a4a' : '#e2533c');
        fill.addColorStop(1, t.isBoss ? '#ffd678' : '#ffb541');
        ctx.fillStyle = ratio > 0.35 ? fill : '#ffb541';
        tools.roundRect(ctx, bx, by, Math.max(2, bw * ratio), bh, bh / 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(bx + 2, by + 1, Math.max(0, bw * ratio - 4), 1.4);
      }
      ctx.restore();
    }
    // Reloading bar above player
    if (this.reloading) {
      const hp = this._toScreen(this.human.x, this.human.y);
      const bw = 68;
      const bh = 5;
      const bx = hp.x - bw / 2;
      const by = hp.y - 30;
      const k = clamp(1 - this.reloadTimer / Math.max(0.01, this.reloadTotal), 0, 1);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      tools.roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, 4);
      ctx.fill();
      ctx.fillStyle = '#7fe3f5';
      tools.roundRect(ctx, bx, by, Math.max(2, bw * k), bh, 2.5);
      ctx.fill();
      ctx.font = '700 9px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#b9f1ff';
      ctx.fillText('RELOADING', hp.x, by - 5);
      ctx.restore();
    }
    // Target down banner
    if (t && t.dead && !this.drill) {
      const cx = this.offsetX + ARENA_W * this.scale * 0.5;
      const cy = this.offsetY + ARENA_H * this.scale * 0.5;
      ctx.save();
      ctx.fillStyle = 'rgba(7, 8, 11, 0.72)';
      tools.roundRect(ctx, cx - 112, cy - 34, 224, 64, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 181, 65, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '400 25px "Bebas Neue", Impact, "Arial Narrow", sans-serif';
      ctx.fillStyle = '#ffd678';
      ctx.fillText('TARGET DOWN', cx, cy - 8);
      ctx.font = '700 10px "Trebuchet MS", system-ui, sans-serif';
      ctx.fillStyle = '#cfc9bc';
      ctx.fillText(`RESPAWNING IN ${Math.max(0, this.deadTimer).toFixed(1)}s`, cx, cy + 15);
      ctx.restore();
    }
    // Drill status banner
    if (this.drill && this.drill.status !== 'running') {
      const d = this.drill;
      const def = d.def;
      const smallBanner = h < 320;
      const bw = smallBanner ? Math.min(196, w * 0.72) : 236;
      const bh = smallBanner ? 42 : 64;
      const cx = this.offsetX + ARENA_W * this.scale * 0.5;
      const cy =
        d.status === 'ready'
          ? this.offsetY + (smallBanner ? 27 : ARENA_H * this.scale * 0.16)
          : this.offsetY + ARENA_H * this.scale * 0.5;
      const success = d.status === 'success';
      const failed = d.status === 'failed';
      let title = 'DRILL READY';
      let sub = def.reloadLimit != null ? `PRESS START DRILL · ${def.reloadLimit} RELOADS` : 'PRESS START DRILL';
      if (success) {
        title = def.mode === 'swarm' && d.result?.reason === 'cleared' ? 'WAVE CLEARED' : 'DRILL COMPLETE';
        if (def.metric === 'time') sub = `TIME ${this._formatDrillTime(d.result?.time ?? d.elapsed)}`;
        else sub = `SCORE ${d.result?.score ?? d.score} / ${def.targetCount}`;
        if (d.result?.newBest) sub += ' · NEW BEST';
      } else if (failed) {
        title = 'TIME UP';
        sub = 'PRESS RESET OR START AGAIN';
      }
      ctx.save();
      ctx.fillStyle = 'rgba(7, 8, 11, 0.78)';
      tools.roundRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 8);
      ctx.fill();
      ctx.strokeStyle = failed ? 'rgba(226, 67, 56, 0.7)' : success ? 'rgba(79, 191, 126, 0.7)' : 'rgba(240, 181, 65, 0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `400 ${smallBanner ? 20 : 25}px "Bebas Neue", Impact, "Arial Narrow", sans-serif`;
      ctx.fillStyle = failed ? '#ffb3a6' : success ? '#9de8b8' : '#ffd678';
      ctx.fillText(title, cx, cy - (smallBanner ? 6 : 8));
      ctx.font = `700 ${smallBanner ? 8 : 9}px "Trebuchet MS", system-ui, sans-serif`;
      ctx.fillStyle = '#e2d9c7';
      ctx.fillText(sub, cx, cy + (smallBanner ? 11 : 15));
      ctx.restore();
    }
    // Floating damage numbers
    for (const f of this.floating) {
      const sp = this._toScreen(f.x, f.y);
      if (sp.x < -20 || sp.x > w + 20 || sp.y < -20 || sp.y > h + 20) continue;
      const k = clamp(f.life / f.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.8);
      ctx.font = `${f.bold ? '800 16px' : '700 14px'} "Trebuchet MS", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
      ctx.strokeText(f.text, sp.x, sp.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sp.x, sp.y);
      ctx.restore();
    }
    // Crosshair
    if (t || this.pointer.active || this.pointer.down) {
      const ps = this._toScreen(this.pointer.x, this.pointer.y);
      if (ps.x >= 0 && ps.x <= w && ps.y >= 0 && ps.y <= h) {
        ctx.save();
        ctx.strokeStyle = this.pointer.down ? 'rgba(255, 209, 110, 0.95)' : 'rgba(255, 224, 160, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ps.x - 12, ps.y);
        ctx.lineTo(ps.x - 4, ps.y);
        ctx.moveTo(ps.x + 4, ps.y);
        ctx.lineTo(ps.x + 12, ps.y);
        ctx.moveTo(ps.x, ps.y - 12);
        ctx.lineTo(ps.x, ps.y - 4);
        ctx.moveTo(ps.x, ps.y + 4);
        ctx.lineTo(ps.x, ps.y + 12);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 224, 160, 0.8)';
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    // Bottom status strip
    if (this.weapon.class === 'gun') {
      ctx.save();
      ctx.font = '700 10px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      // ammo pill in lower-left of the canvas
      const ammoText = this.reloading ? 'RELOADING' : `AMMO ${this.clip} / ${this.weapon.clip || 0}`;
      const bx = this.offsetX + 16;
      const by = this.offsetY + ARENA_H * this.scale - 14;
      ctx.fillStyle = 'rgba(7, 8, 11, 0.7)';
      tools.roundRect(ctx, bx - 7, by - 15, 112, 20, 4);
      ctx.fill();
      ctx.fillStyle = this.reloading ? '#7fe3f5' : '#ffd678';
      ctx.fillText(ammoText, bx, by);
      ctx.restore();
    } else if (this.weapon.class === 'melee' && this.weapon.chainsaw) {
      ctx.save();
      const heatMax = this.weapon.heatMax || 100;
      const cooling = (this.chainsawCooldown || 0) > 0;
      const ratio = clamp((this.chainsawHeat || 0) / heatMax, 0, 1);
      const label = cooling ? `VENTING ${this.chainsawCooldown.toFixed(1)}s` : `HEAT ${Math.round(ratio * 100)}%`;
      const bx = this.offsetX + 16;
      const by = this.offsetY + ARENA_H * this.scale - 14;
      ctx.fillStyle = 'rgba(7, 8, 11, 0.7)';
      tools.roundRect(ctx, bx - 7, by - 26, 128, 31, 4);
      ctx.fill();
      ctx.font = '700 10px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = cooling ? '#ff6a55' : '#ffd678';
      ctx.fillText(label, bx, by - 12);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      tools.roundRect(ctx, bx, by - 8, 112, 4, 2);
      ctx.fill();
      ctx.fillStyle = cooling ? '#e24343' : ratio > 0.75 ? '#ff8a45' : '#f0b541';
      tools.roundRect(ctx, bx, by - 8, Math.max(2, 112 * ratio), 4, 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
