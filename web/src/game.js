// Core game simulation: waves, survivors, zombie AI, barricades, shop economy.

import {
  TILE,
  NUMBER_OF_WAVES,
  WAVE_LENGTHS,
  PREP_TIME,
  INTERMISSION_TIME,
  POINTS_PER_DAMAGE,
  MAX_BARRICADE_LAYERS,
  BOARD_HP,
  MAX_TRINKETS_IN_RUN,
  DIFFICULTIES,
  AMMO,
  WEAPONS,
  TOOLS,
  TRINKETS,
  SHOP_SUPPLIES,
  SHOP_AMMO,
  ZOMBIES,
  BOSSES,
  ELITE_AFFIXES,
  ELITE_AFFIX_ORDER,
  ELITE_SPAWN_CHANCE,
  ELITE_KILL_POINT_BONUS,
  WAVE_PRESSURE,
  WAVE_BOSSES,
  BOSS_RUSH_MODIFIERS,
  BOSS_RUSH_ROUNDS,
  MEDALS,
  ZOMBIE_PLAYABLES,
  ZOMBIE_CLASS_ORDER,
  ZOMBIE_DEFAULT_CLASS,
  ZOMBIE_POINTS_PER_DAMAGE,
  ZOMBIE_INFECT_POINTS,
  ZOMBIE_RESPAWN_TIME,
  EVOLUTIONS,
  ENDLESS_PERK_INTERVAL,
  ENDLESS_WEATHER_INTERVAL,
  ENDLESS_WAVE_MILESTONES,
  ENDLESS_PERKS,
  ENDLESS_PERK_ORDER,
  BOUNTY_COUNT,
  BOUNTY_POOLS,
  COMPONENTS,
  COMPONENT_ORDER,
  MUTATORS,
  MUTATOR_ORDER,
  mutatorXpMultiplier,
  ROLES,
  WEATHERS,
  WEATHER_ORDER,
  getPerkEffects,
} from './config.js';
import {
  clamp,
  dist,
  dist2,
  rand,
  randInt,
  pick,
  angleDiff,
  approachAngle,
  weightedPick,
  saveProfile,
  unlockFieldGuide,
} from './utils.js';
import { getMap } from './maps.js';
import { dailyBonusProgress } from './daily.js';

const HUMAN_SPEED = 188;
const DASH_COOLDOWN = 2.1;
const DASH_TIME = 0.16;
const DASH_SPEED = 590;
const SHOP_RADIUS = 108;
const SLOT_USE_RADIUS = 68;
const SUPPLY_RADIUS = 52;
const GUARD_NEARBY_RADIUS = 520;
const TRAIN_WARN_FALLBACK = 3.2;
const TRAIN_PASS_FALLBACK = 2.6;
const TRAIN_INTERVAL_FALLBACK = 24;
const CRANE_WARN_FALLBACK = 3.2;
const CRANE_SWING_FALLBACK = 2.4;
const CRANE_INTERVAL_FALLBACK = 24;
const HOOK_WARN_FALLBACK = 3.1;
const HOOK_SWING_FALLBACK = 2.2;
const HOOK_INTERVAL_FALLBACK = 22;
const BROWNOUT_WARN_FALLBACK = 3.4;
const BROWNOUT_DURATION_FALLBACK = 6.5;
const BROWNOUT_INTERVAL_FALLBACK = 26;
const COASTER_WARN_FALLBACK = 3.2;
const COASTER_SPEED_FALLBACK = 430;
const COASTER_INTERVAL_FALLBACK = 24;
const COASTER_DAMAGE_FALLBACK = 60;
const SKYLIGHT_WARN_FALLBACK = 3.4;
const SKYLIGHT_COLLAPSE_FALLBACK = 1.6;
const SKYLIGHT_INTERVAL_FALLBACK = 22;
const SKYLIGHT_DAMAGE_FALLBACK = 55;
const SKYLIGHT_BARRICADE_DAMAGE_FALLBACK = 80;
const SKYLIGHT_BARRICADE_BONUS_FALLBACK = 200;
const SCREAMER_WINDUP_TIME = 1.1;
const SCREAMER_COOLDOWN_MIN = 9;
const SCREAMER_COOLDOWN_MAX = 13;
const SCREAMER_SHRIEK_RADIUS = 230;
const SCREAMER_SPEED_MUL = 1.4;
const SCREAMER_BUFF_TIME = 4;
const SCREAMER_SPAWN_ALERT_TIME = 3;
const BRUTE_KNOCKBACK = 280;
const BRUTE_BARRICADE_DAMAGE_MUL = 2;
const SPITTER_PUDDLE_RADIUS = 46;
const SPITTER_PUDDLE_LIFE = 3;
const SPITTER_PUDDLE_TICK_INTERVAL = 0.4;
const SPITTER_PUDDLE_TICK_DAMAGE = 5;
const COOP_BLEEDOUT_TIME = 12;
const COOP_REVIVE_TIME = 2.0;
const COOP_REVIVE_RADIUS = 82;
const COOP_REVIVE_HP = 0.5;
const COOP_REVIVE_INVULN = 2.5;
const AIRDROP_FIRST_DELAY = 10;
const AIRDROP_INTERVAL = 34;
const AIRDROP_TELEGRAPH = 4.0;
const AIRDROP_CRATE_LIFE = 60;
const AIRDROP_USE_RADIUS = 68;
const AIRDROP_LURE_RADIUS = 480;
const AIRDROP_LURE_TIME = 7;
const AIRDROP_OPEN_LURE_TIME = 4.5;
const AIRDROP_POINTS = 45;
const AIRDROP_BOARDS = 2;
const AIRDROP_AMMO_FRAC = 0.25;
const AIRDROP_TRINKET_PICKUP_LIFE = 45;
const AIRDROP_MAX_PER_RUN = 2;
const AIRDROP_MAX_CAP = 8;
const STORM_STRIKE_RADIUS = 66;
const STORM_STRIKE_WARN_TIME = 1.7;
const STORM_STRIKE_INTERVAL_MIN = 4.5;
const STORM_STRIKE_INTERVAL_MAX = 8.5;
const STORM_STRIKE_INITIAL_MIN = 2.4;
const STORM_STRIKE_INITIAL_MAX = 4.2;
const STORM_STRIKE_MIN_SPAWN_DIST = 170;
const STORM_STRIKE_ZOMBIE_DAMAGE = 90;
const STORM_STRIKE_HUMAN_DAMAGE = 38;
const STORM_STRIKE_BARRICADE_DAMAGE = 80;
const STORM_STRIKE_DAMAGED_BARRICADE_BONUS = 240;
const BLIZZARD_FIRST_DELAY_MIN = 8;
const BLIZZARD_FIRST_DELAY_MAX = 14;
const BLIZZARD_INTERVAL_MIN = 24;
const BLIZZARD_INTERVAL_MAX = 38;
const BLIZZARD_WARN_TIME = 4.2;
const BLIZZARD_GUST_TIME = 5.5;
const SANDSTORM_FIRST_DELAY_MIN = 8;
const SANDSTORM_FIRST_DELAY_MAX = 14;
const SANDSTORM_INTERVAL_MIN = 24;
const SANDSTORM_INTERVAL_MAX = 38;
const SANDSTORM_WARN_TIME = 4.2;
const SANDSTORM_WALL_TIME = 5.5;
const HAILBURST_FIRST_DELAY_MIN = 8;
const HAILBURST_FIRST_DELAY_MAX = 14;
const HAILBURST_INTERVAL_MIN = 24;
const HAILBURST_INTERVAL_MAX = 38;
const HAILBURST_WARN_TIME = 4.2;
const HAILBURST_TIME = 5.5;
const HAIL_SLOW_MULT = 0.7;
const WEATHER_FRONT_TRANSITION_TIME = 1.0;
const COMBO_WINDOW = 3.5;
const COMBO_MAX_TIER = 5;
const SUPPLY_RUNNER_POINTS = 30;
const SUPPLY_RUNNER_BOARDS = 3;
const SUPPLY_RUNNER_AMMO_FRAC = 0.2;
const SUPPLY_BUNDLE_PICKUP_LIFE = 35;
const LUCKY_COIN_SPARKLE_CHANCE = 0.35;
const ENDLESS_EXTRACTION_MIN_WAVE = 3;
const EXTRACTION_XP_BONUS = 0.2;
const COMBO_TIER_BONUS = 0.1;
const MOLOTOV_SPEED = 540;
const MOLOTOV_MIN_RANGE = 110;
const MOLOTOV_MAX_RANGE = 380;
const MOLOTOV_DEFAULT_RANGE = 250;
const MOLOTOV_PATCH_RADIUS = 56;
const MOLOTOV_PATCH_TIME = 4.5;
const MOLOTOV_TICK_INTERVAL = 0.35;
const MOLOTOV_TICK_DAMAGE = 14;
const BARREL_FUSE_TIME = 0.45;
const BARREL_BLAST_RADIUS = 128;
const BARREL_DAMAGE = 160;
const BARREL_ZOMBIE_KNOCKBACK = 320;
const BARREL_HUMAN_KNOCKBACK = 240;
const TRAP_ARM_TIME = 0.8;
const TRAP_DAMAGE = 180;
const TRAP_ROOT_TIME = 3.0;
const TRAP_BOSS_ROOT_MUL = 0.4;
const TRAP_RADIUS = 14;
const TRAP_TRIGGER_RADIUS = 18;
const MAX_PARTICLES = 520;
const MAX_FLOATING = 48;

class MinHeap {
  constructor() {
    this.items = [];
  }
  push(node) {
    const a = this.items;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].d <= node.d) break;
      a[i] = a[p];
      i = p;
    }
    a[i] = node;
  }
  pop() {
    const a = this.items;
    if (!a.length) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      let i = 0;
      const n = a.length;
      while (true) {
        let l = i * 2 + 1;
        let r = l + 1;
        let m = i;
        if (l < n && a[l].d < (m === i ? last.d : a[m].d)) m = l;
        if (r < n && a[r].d < (m === i ? last.d : a[m].d)) m = r;
        if (m === i) break;
        a[i] = a[m];
        i = m;
      }
      a[i] = last;
    }
    return top;
  }
  get size() {
    return this.items.length;
  }
}

export class Game {
  constructor({ renderer, input, audio, mapId, difficultyId, loadout, profile, hooks, mode, endless, coop, bossRush, mutators, role, weather, dailyDate, dailyCondition, startingScrap, scrapBonuses, dailyBonusObjective }) {
    this.renderer = renderer;
    this.input = input;
    this.audio = audio;
    this.mapId = mapId;
    this.mode = mode === 'zombie' ? 'zombie' : 'survivor';
    this.bossRush = this.mode === 'survivor' && !!bossRush;
    this.endless = this.mode === 'survivor' && !!endless && !this.bossRush;
    this.coop = this.mode === 'survivor' && !!coop && !this.bossRush;
    const cleanMutators = Array.isArray(mutators) ? mutators.filter((id) => MUTATORS[id]) : [];
    this.mutators = this.mode === 'zombie' || this.coop ? [] : MUTATOR_ORDER.filter((id) => cleanMutators.includes(id));
    this.mutatorXpMul = mutatorXpMultiplier(this.mutators);
    this.role = this.mode === 'zombie' || this.coop || !ROLES[role] ? null : role;
    this.dailyDate = typeof dailyDate === 'string' ? dailyDate : null;
    this.dailyCondition = typeof dailyCondition === 'string' ? dailyCondition : null;
    this.dailyBonusObjective =
      dailyBonusObjective && typeof dailyBonusObjective === 'object' && dailyBonusObjective.kind ? { ...dailyBonusObjective } : null;
    this.startingScrap = Math.max(0, Math.floor(Number(startingScrap) || 0));
    this.scrapBonuses = {
      extraBoard: Math.max(0, Math.floor(Number(scrapBonuses?.extraBoard) || 0)),
      extraMed: Math.max(0, Math.floor(Number(scrapBonuses?.extraMed) || 0)),
      extraGrenade: Math.max(0, Math.floor(Number(scrapBonuses?.extraGrenade) || 0)),
      shopVoucher: !!scrapBonuses?.shopVoucher,
      fullAmmo: !!scrapBonuses?.fullAmmo,
    };
    this.squadOrder = 'follow';
    this.squadOrderNoDoorway = false;
    this._guardSlotSig = null;
    this.renderer.setCoopMode(this.coop);
    this.endlessPerks = { fury: 0, fortitude: 0, swift: 0, scavenger: 0 };
    this.endlessPerkCycleIndex = 0;
    this.perkDraft = null;
    this.difficultyId = difficultyId in DIFFICULTIES ? difficultyId : 'standard';
    this.difficulty = DIFFICULTIES[this.difficultyId];
    this.loadout = loadout;
    this.profile = profile;
    this.perks = getPerkEffects(this.profile);
    this.settings = { ...profile.settings };
    this.hooks = hooks || {};
    this.map = getMap(mapId);
    this.weatherId = WEATHERS[weather] ? weather : 'clear';
    this.startingWeatherId = this.weatherId;
    this.weather = WEATHERS[this.weatherId];
    this.weatherTransition = null;
    this.waveMilestones = [];
    this.usedServiceRoom = false;
    this.extraction = {
      available: false,
      wave: 0,
      timeLeft: 0,
      zone: { x: this.map.playerSpawn.x, y: this.map.playerSpawn.y },
    };
    this.extracted = false;
    this.airdrop = {
      state: 'idle',
      timer: AIRDROP_FIRST_DELAY,
      telegraph: 0,
      totalTelegraph: AIRDROP_TELEGRAPH,
      crateLife: 0,
      crateMaxLife: AIRDROP_CRATE_LIFE,
      dropsUsed: 0,
      zone: null,
      lastZone: null,
      smokeAccum: 0,
    };
    this.airdropZones = [];
    this.airdropNoise = null;
    this.airdropLog = [];
    const trainDef = this.map.train;
    this.train = trainDef
      ? {
          state: 'idle',
          timer: Math.max(7, (trainDef.interval || TRAIN_INTERVAL_FALLBACK) * 0.55),
          x: -9999,
          hitHumans: new Set(),
          hitZombies: new Set(),
        }
      : null;
    const craneDef = this.map.crane;
    this.crane = craneDef
      ? {
          state: 'idle',
          timer: Math.max(7, (craneDef.interval || CRANE_INTERVAL_FALLBACK) * 0.55),
          y: (craneDef.startY ?? 8) * TILE,
          fromY: (craneDef.startY ?? 8) * TILE,
          toY: (craneDef.startY ?? 8) * TILE,
          dir: 1,
          hitHumans: new Set(),
          hitZombies: new Set(),
        }
      : null;
    const hookDef = this.map.hook || this.map.cargoHook;
    this.hook = hookDef
      ? {
          state: 'idle',
          timer: Math.max(7, (hookDef.interval || HOOK_INTERVAL_FALLBACK) * 0.55),
          y: (hookDef.startY ?? 5) * TILE,
          fromY: (hookDef.startY ?? 5) * TILE,
          toY: (hookDef.startY ?? 5) * TILE,
          dir: 1,
          hitHumans: new Set(),
          hitZombies: new Set(),
        }
      : null;
    this.cargoHook = this.hook;
    const brownoutDef = this.map.brownout || this.map.generatorBrownout;
    this.brownout = brownoutDef
      ? {
          state: 'idle',
          timer: Math.max(6, (brownoutDef.interval || BROWNOUT_INTERVAL_FALLBACK) * 0.55),
          warnMax: brownoutDef.warn || BROWNOUT_WARN_FALLBACK,
          durationMax: brownoutDef.duration || BROWNOUT_DURATION_FALLBACK,
        }
      : null;
    this.generatorBrownout = this.brownout;
    const coasterDef = this.map.coaster || this.map.coasterTrack;
    this.coaster = coasterDef
      ? {
          state: 'idle',
          timer: Math.max(7, (coasterDef.interval || COASTER_INTERVAL_FALLBACK) * 0.55),
          dist: 0,
          runMax: 0,
          path: (coasterDef.path || []).map(([x, y]) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE })),
          segments: [],
          length: 0,
          hitHumans: new Set(),
          hitZombies: new Set(),
        }
      : null;
    this.coasterTrack = this.coaster;
    if (this.coaster) {
      let total = 0;
      for (let i = 0; i < this.coaster.path.length - 1; i++) {
        const a = this.coaster.path[i];
        const b = this.coaster.path[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        this.coaster.segments.push({ a, b, len, start: total });
        total += len;
      }
      this.coaster.length = total;
    }
    const skylightDef = this.map.skylight;
    this.skylight = skylightDef && Array.isArray(skylightDef.zones) && skylightDef.zones.length
      ? {
          state: 'idle',
          timer: Math.max(7, (skylightDef.interval || SKYLIGHT_INTERVAL_FALLBACK) * 0.55),
          zoneIndex: -1,
          zone: null,
          warnMax: skylightDef.warn || SKYLIGHT_WARN_FALLBACK,
          collapseMax: skylightDef.collapse || SKYLIGHT_COLLAPSE_FALLBACK,
          hitHumans: new Set(),
          hitZombies: new Set(),
          hitSlots: new Set(),
        }
      : null;
    this.renderer.setMap(this.map);
    this.renderer.clearDecals();
    this.renderer.brightness = this.settings.brightness;

    this.time = 0;
    this.realTime = 0;
    this.lastTs = 0;
    this.raf = 0;
    this.lightningTimer = this.weather.lightning ? rand(1.2, 3.4) : 0;
    this.lightningFlash = 0;
    this.lightningBolt = null;
    this.lightningStrikes = 0;
    this.stormStrikeTimer = this.weatherId === 'storm' ? rand(STORM_STRIKE_INITIAL_MIN, STORM_STRIKE_INITIAL_MAX) : 0;
    this.stormStrikeWarnings = [];
    this.stormStrikeFlashes = [];
    this.stormStrikeCount = 0;
    this.blizzard = null;
    this.resetBlizzard(true);
    this.dustWall = null;
    this.resetDustWall(true);
    this.hailBurst = null;
    this.resetHailBurst(true);
    this.screamerAlert = null;
    this.audio.setWeather?.(this.weatherId);
    this.hudAccum = 0;
    this.paused = false;
    this.destroyed = false;
    this.roundOver = false;
    this.endTimer = 0;
    this.endVictory = false;
    this.endSlowTimer = 0;
    this.resultSent = false;

    this.phase = 'prep';
    this.wave = 0;
    this.phaseTime = PREP_TIME;
    this.waveDuration = 0;
    this.spawnCredit = 0;
    this.spawnTimer = 0.8;
    this.bossSpawned = false;
    this.activeBoss = null;
    this.suppliesUsed = false;
    this.bossRushRoundLog = [];
    this.bossRushRoundStart = 0;
    this.bossRushRoundLogged = false;
    this.bossRushTimeout = false;
    this.bossRushSupportTimer = 0;
    this.bossRushTotalRounds = BOSS_RUSH_ROUNDS.length;

    this.points = Math.max(0, Math.round(this.perks.startPoints || 0));
    this.pointsRemainder = 0;
    this.stats = {
      kills: 0,
      killsByType: {},
      killsByWeapon: {},
      eliteKills: 0,
      eliteKillsByAffix: {},
      bossKills: 0,
      bossKillsByBoss: {},
      damageDealt: 0,
      pointsEarned: 0,
      pointsSpent: 0,
      boardsBuilt: 0,
      repairs: 0,
      bulletsFired: 0,
      bulletsHit: 0,
      timesTurned: 0,
      botsTurned: 0,
      coopRevives: 0,
      wavesSurvived: 0,
      survivorsInfected: 0,
      playerInfections: 0,
      damageToSurvivors: 0,
      zombieDeaths: 0,
      evolutionsBought: 0,
      bountiesCompleted: 0,
      bountyScrap: 0,
      airdropsOpened: 0,
      meleeKills: 0,
      barricadesLost: 0,
      skylightDamage: false,
      skylightHits: 0,
    };
    this.bounties = [];
    this.combo = { streak: 0, tier: 0, timer: 0, window: COMBO_WINDOW, maxTier: COMBO_MAX_TIER, tierBonus: COMBO_TIER_BONUS };
    this.feedEvents = [];
    this._feedId = 0;
    this.waveDamage = 0;
    this.initBounties();

    // Zombie mode state (unused in survivor mode)
    this.zombiePlayer = null;
    this.zombieClassId = ZOMBIE_DEFAULT_CLASS;
    this.zombieUpgrades = {};
    this.playerZombieDead = false;
    this.respawnTimer = 0;
    this.abilityCd = 0;
    this.abilityCdMax = 0;
    this.zombiePointsRemainder = 0;
    this.survivorHpMul = this.mode === 'zombie' ? 2.0 * this.difficulty.hp : 1;
    this.survivorDmgMul = this.mode === 'zombie' ? 0.8 * this.difficulty.dmg : 1;
    this.hordeDmgMul = 0.28;

    this.humans = [];
    this.zombies = [];
    this.bullets = [];
    this.projectiles = [];
    this.particles = [];
    this.lights = [];
    this.floatingTexts = [];
    this.pickups = [];
    this.turrets = [];
    this.traps = [];
    this.firePatches = [];
    this.flameCones = [];
    this.corrosivePuddles = [];
    this.barrels = (this.map.barrels || []).map((b) => ({
      ...b,
      radius: b.radius || 13,
      state: 'live',
      fuse: 0,
      fuseMax: BARREL_FUSE_TIME,
      playerTriggered: false,
      triggerSource: null,
      owner: null,
      sparkTimer: 0,
    }));
    this.pendingExplosions = [];
    this.delayedSpawns = [];
    this.flow = null;
    this.flowTimer = 0;
    this.flowDirty = true;
    this.slotByTile = new Map();
    for (const slot of this.map.slots) {
      this.slotByTile.set(slot.gy * this.map.cols + slot.gx, slot);
    }

    this.camera = { x: this.map.playerSpawn.x, y: this.map.playerSpawn.y };
    this.shake = 0;
    this.hurtFlash = 0;
    this.whiteFlash = 0;
    this.turretSoundCd = 0;
    this.players = [];
    this.player = null;
    this.player2 = null;
    // Legacy single-player properties forward to Player 1 (or a fallback in zombie mode).
    this._legacy = {
      prompt: null,
      highlightSlot: null,
      nearSupply: null,
      progressUI: null,
      mouseWorld: { x: 0, y: 0 },
      reticleHot: false,
      aimTarget: null,
      repairTickAccum: 0,
      healChannel: null,
      boardChannel: null,
      grenadeCd: 0,
    };
    for (const key of Object.keys(this._legacy)) {
      Object.defineProperty(this, key, {
        configurable: true,
        get: () => (this.player ? this.player[key] : this._legacy[key]),
        set: (v) => {
          if (this.player) this.player[key] = v;
          else this._legacy[key] = v;
        },
      });
    }

    this.initHumans();
    this.buildAirdropZones();
    this.computeFlowField();
    this.hooks.updateHud?.(this);
    this.frame = this.frame.bind(this);
  }

  // ---------- Setup ----------
  createSurvivorPlayer(playerIndex, x, y, name) {
    const isP1 = playerIndex === 0;
    return {
      id: isP1 ? 'player' : 'player2',
      isPlayer: true,
      playerIndex,
      survivorRole: isP1 ? this.role : null,
      name: name || (isP1 ? 'You' : 'Player 2'),
      alive: true,
      status: 'alive',
      x,
      y,
      radius: 12,
      hpMax: 100,
      hp: 100,
      aimAngle: 0,
      moveAngle: 0,
      walkPhase: 0,
      moving: false,
      seed: isP1 ? 0.7 : 4.2,
      jacketColor: isP1 ? '#d9a441' : '#4aa8cf',
      hairColor: '#3b2c20',
      weapons: { melee: 'crowbar', gun: null },
      activeSlot: 'melee',
      gun: null,
      melee: WEAPONS.crowbar,
      ammoReserves: { pistol: 0, shotgun: 0, smg: 0, rifle: 0, bolts: 0, fuel: 0 },
      components: { barrel: 0, sawblade: 0, energy_core: 0, propane: 0 },
      scrap: 0,
      shopVoucher: false,
      boards: 3,
      medCharges: 1,
      rations: 1,
      grenades: 1,
      molotovs: 0,
      turretKits: 0,
      traps: 0,
      trinkets: [],
      toolId: 'tool_none',
      mult: {
        maxHp: 0,
        dmgTakenMul: 1,
        speedMul: 1,
        pointsMul: 1,
        killPointsMul: 1,
        cachePointsMul: 1,
        scrapMul: 1,
        reloadMul: 1,
        attackSpeedMul: 1,
        reserveMul: 1,
        regen: 0,
        healMul: 1,
        buildTimeMul: 1,
        repairMul: 1,
        dmgMul: 1,
        boardHpMul: 1,
        turretCostMul: 1,
        dashCdMul: 1,
        squadRegen: 0,
      },
      attackCd: 0,
      shoveCd: 0,
      swingAnim: 0,
      swingDur: 0.2,
      reloading: false,
      reloadTimer: 0,
      reloadTotal: 0,
      dashCd: 0,
      dashTime: 0,
      dashDirX: 0,
      dashDirY: 0,
      knockVx: 0,
      knockVy: 0,
      invuln: 0,
      slowTimer: 0,
      hurtTimer: 99,
      regenAccum: 0,
      lastSlot: null,
      prompt: null,
      highlightSlot: null,
      nearSupply: null,
      healChannel: null,
      boardChannel: null,
      reviveChannel: null,
      bleedTimer: 0,
      bleedMax: 0,
      progressUI: null,
      aimTarget: null,
      reticleHot: false,
      mouseWorld: { x: 0, y: 0 },
      grenadeCd: 0,
      flamePatchCd: 0,
      chainsawHeat: 0,
      chainsawCooldown: 0,
      chainsawCooldownMax: 0,
      chainsawCoolTimer: 0,
      chainsawRev: 0,
      repairTickAccum: 0,
    };
  }

  getPlayerByIndex(idx) {
    return this.players[idx] || this.player;
  }

  initHumans() {
    const spawn = this.map.playerSpawn;
    const botDefs = [
      { id: 'mara', name: 'Mara', jacketColor: '#b94d45', hairColor: '#2a1d18', role: 'pistol', hp: 145 },
      { id: 'rook', name: 'Rook', jacketColor: '#5a7d58', hairColor: '#1f1f1f', role: 'shotgun', hp: 150 },
      { id: 'sledge', name: 'Sledge', jacketColor: '#4a6a91', hairColor: '#3c2b1e', role: 'melee', hp: 185 },
    ];
    this.players = [];
    let player = null;
    if (this.mode === 'survivor') {
      player = this.createSurvivorPlayer(0, spawn.x, spawn.y, 'You');
      this.player = player;
      this.applyLoadoutToPlayer(player);
      this.humans.push(player);
      this.players.push(player);
      if (this.coop) {
        const spot =
          this.findSquadSpot(spawn.x, spawn.y, 12, [
            { x: spawn.x, y: spawn.y },
            { x: this.map.crate.x, y: this.map.crate.y },
          ]) || { x: spawn.x, y: spawn.y };
        const p2 = this.createSurvivorPlayer(1, spot.x, spot.y, 'Player 2');
        this.applyLoadoutToPlayer(p2);
        this.humans.push(p2);
        this.players.push(p2);
        this.player2 = p2;
      }
    } else {
      this.player = null;
      this.player2 = null;
      this.zombieClassId = ZOMBIE_DEFAULT_CLASS;
    }

    const taken = [];
    for (const pl of this.players) taken.push({ x: pl.x, y: pl.y });
    taken.push({ x: this.map.crate.x, y: this.map.crate.y });
    for (let i = 0; i < 3; i++) {
      const bd = botDefs[i];
      const spot = this.findSquadSpot(spawn.x, spawn.y, 12, taken) || { x: spawn.x, y: spawn.y };
      taken.push(spot);
      const roleWeapon =
        bd.role === 'pistol'
          ? { ...WEAPONS.battleaxe_pistol, dmg: 15, pellets: 1, spread: 1.6, delay: 0.44, range: 460, sfx: 'pistol' }
          : bd.role === 'shotgun'
            ? { ...WEAPONS.blaster, dmg: 7, pellets: 5, spread: 7, delay: 0.92, range: 300, sfx: 'shotgun' }
            : WEAPONS.axe;
      const botHp = Math.round(bd.hp * this.survivorHpMul);
      this.humans.push({
        id: bd.id,
        botIndex: i,
        isPlayer: false,
        name: bd.name,
        alive: true,
        status: 'alive',
        x: spot.x,
        y: spot.y,
        radius: 12,
        hpMax: botHp,
        hp: botHp,
        aimAngle: 0,
        moveAngle: 0,
        walkPhase: Math.random() * 6,
        moving: false,
        seed: Math.random() * 10,
        jacketColor: bd.jacketColor,
        hairColor: bd.hairColor,
        role: bd.role,
        baseHp: botHp,
        weaponVisual: roleWeapon,
        botWeapon: roleWeapon,
        attackDelay: roleWeapon.class === 'melee' ? 0.72 : roleWeapon.delay,
        attackCd: 0.3,
        swingAnim: 0,
        swingDur: 0.2,
        slowTimer: 0,
        knockVx: 0,
        knockVy: 0,
        homeX: spot.x,
        homeY: spot.y,
        turnTimer: 0,
        hurtTimer: 99,
      });
    }
    if (this.mode === 'zombie') {
      this.spawnPlayerZombie(ZOMBIE_DEFAULT_CLASS);
      if (this.zombiePlayer) {
        this.camera.x = this.zombiePlayer.x;
        this.camera.y = this.zombiePlayer.y;
      }
    }
  }

  applyLoadoutToPlayer(p = this.player) {
    if (!p) return;
    const items = Array.isArray(this.loadout?.items) ? this.loadout.items : [];
    let meleeId = 'crowbar';
    let gunId = null;
    let toolId = 'tool_none';
    let trinketId = null;
    for (const id of items) {
      const w = WEAPONS[id];
      if (w) {
        if (w.class === 'melee' && id !== 'fists') meleeId = id;
        if (w.class === 'gun') gunId = id;
      } else if (TOOLS[id]) {
        toolId = id;
      } else if (TRINKETS[id]) {
        trinketId = id;
      }
    }
    const roleStart = ROLES[p.survivorRole]?.start || {};
    p.weapons.melee = meleeId;
    p.weapons.gun = gunId;
    p.toolId = toolId;
    p.melee = WEAPONS[meleeId] || WEAPONS.crowbar;
    if (trinketId) {
      p.trinkets = [trinketId];
      unlockFieldGuide(this.profile, 'trinkets', trinketId);
    }
    if (meleeId) unlockFieldGuide(this.profile, 'weapons', meleeId);
    if (gunId && WEAPONS[gunId]) {
      const def = WEAPONS[gunId];
      unlockFieldGuide(this.profile, 'weapons', gunId);
      p.gun = { def, clip: def.clip };
      const cap = this.maxReserve(def.ammo, p);
      p.ammoReserves[def.ammo] = Math.min(cap, Math.floor(cap * 0.55 * (roleStart.ammoMul || 1)));
      p.activeSlot = 'gun';
    } else {
      p.gun = null;
      p.activeSlot = 'melee';
    }
    this.recomputeMultipliers(true, p);
    const tool = TOOLS[toolId] || TOOLS.tool_none;
    const fx = tool.effects || {};
    p.boards = 3 + (fx.startBoards || 0) + (roleStart.boards || 0);
    p.medCharges = 1 + (fx.startMed || 0) + (roleStart.med || 0);
    p.rations = 1 + (roleStart.rations || 0);
    p.grenades = 1 + (roleStart.grenades || 0);
    p.molotovs = 0;
    p.turretKits = (fx.startTurrets || 0) + (roleStart.turrets || 0);
    p.traps = 0;
    if (p === this.player) {
      if (this.scrapBonuses.extraBoard) p.boards += this.scrapBonuses.extraBoard;
      if (this.scrapBonuses.extraMed) p.medCharges += this.scrapBonuses.extraMed;
      if (this.scrapBonuses.extraGrenade) p.grenades += this.scrapBonuses.extraGrenade;
      if (this.scrapBonuses.shopVoucher) p.shopVoucher = true;
      if (this.scrapBonuses.fullAmmo) {
        for (const type of Object.keys(p.ammoReserves)) {
          p.ammoReserves[type] = this.maxReserve(type, p);
        }
      }
      if (this.startingScrap > 0) p.scrap = (p.scrap || 0) + this.startingScrap;
    }
  }

  recomputeMultipliers(initial = false, p = this.player) {
    if (!p) return;
    const tool = TOOLS[p.toolId] || TOOLS.tool_none;
    const mult = {
      maxHp: 0,
      dmgTakenMul: 1,
      speedMul: 1,
      pointsMul: 1,
      killPointsMul: 1,
      cachePointsMul: 1,
      scrapMul: 1,
      reloadMul: 1,
      attackSpeedMul: 1,
      reserveMul: 1,
      regen: 0,
      healMul: 1,
      buildTimeMul: 1,
      repairMul: 1,
      dmgMul: 1,
      boardHpMul: 1,
      turretCostMul: 1,
      dashCdMul: 1,
      squadRegen: 0,
    };
    const applyEffects = (effects) => {
      if (!effects) return;
      if (effects.maxHp) mult.maxHp += effects.maxHp;
      if (effects.dmgTakenMul) mult.dmgTakenMul *= effects.dmgTakenMul;
      if (effects.speedMul) mult.speedMul *= effects.speedMul;
      if (effects.pointsMul) mult.pointsMul *= effects.pointsMul;
      if (effects.killPointsMul) mult.killPointsMul *= effects.killPointsMul;
      if (effects.cachePointsMul) mult.cachePointsMul *= effects.cachePointsMul;
      if (effects.scrapMul) mult.scrapMul *= effects.scrapMul;
      if (effects.reloadMul) mult.reloadMul *= effects.reloadMul;
      if (effects.attackSpeedMul) mult.attackSpeedMul *= effects.attackSpeedMul;
      if (effects.reserveMul) mult.reserveMul *= effects.reserveMul;
      if (effects.regen) mult.regen += effects.regen;
      if (effects.healMul) mult.healMul *= effects.healMul;
      if (effects.buildTimeMul) mult.buildTimeMul *= effects.buildTimeMul;
      if (effects.repairMul) mult.repairMul *= effects.repairMul;
      if (effects.dmgMul) mult.dmgMul *= effects.dmgMul;
      if (effects.boardHpMul) mult.boardHpMul *= effects.boardHpMul;
      if (effects.turretCostMul) mult.turretCostMul *= effects.turretCostMul;
      if (effects.dashCdMul) mult.dashCdMul *= effects.dashCdMul;
      if (effects.squadRegen) mult.squadRegen += effects.squadRegen;
    };
    applyEffects(tool.effects);
    for (const tr of p.trinkets) applyEffects(TRINKETS[tr]?.effects);
    if (p.survivorRole) applyEffects(ROLES[p.survivorRole]?.effects);
    const perks = this.perks || {};
    if (perks.maxHp) mult.maxHp += perks.maxHp;
    if (perks.dmgTakenMul && perks.dmgTakenMul !== 1) mult.dmgTakenMul *= perks.dmgTakenMul;
    if (perks.dmgMul && perks.dmgMul !== 1) mult.dmgMul *= perks.dmgMul;
    if (perks.reloadMul && perks.reloadMul !== 1) mult.reloadMul *= perks.reloadMul;
    const oldMax = p.hpMax;
    p.hpMax = 100 + mult.maxHp + (this.endless ? this.getEndlessHpBonus() : 0);
    p.mult = mult;
    if (initial) {
      p.hp = p.hpMax;
    } else if (p.hpMax > oldMax) {
      p.hp = Math.min(p.hpMax, p.hp + (p.hpMax - oldMax));
    } else if (p.hp > p.hpMax) {
      p.hp = p.hpMax;
    }
    // trim reserves if needed
    for (const type of Object.keys(p.ammoReserves)) {
      p.ammoReserves[type] = Math.min(p.ammoReserves[type], this.maxReserve(type, p));
    }
  }

  maxReserve(ammoType, p = this.player) {
    return Math.round((AMMO[ammoType]?.reserve || 0) * (p?.mult?.reserveMul || 1));
  }

  findSquadSpot(originX, originY, radius, taken) {
    const offsets = [];
    for (let ring = 1; ring <= 4; ring++) {
      const d = ring * 34;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + ring * 0.4;
        offsets.push([Math.cos(a) * d, Math.sin(a) * d * 0.85]);
      }
    }
    for (const [ox, oy] of offsets) {
      const nx = originX + ox;
      const ny = originY + oy;
      if (this.circleHitsSolid(nx, ny, radius + 2)) continue;
      let ok = true;
      for (const t of taken) {
        if (dist2(nx, ny, t.x, t.y) < 36 * 36) {
          ok = false;
          break;
        }
      }
      if (ok) return { x: nx, y: ny };
    }
    return this.findFreeSpotNear(originX, originY, radius, 95);
  }

  findFreeSpotNear(x, y, radius, spread) {
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * spread;
      const nx = x + Math.cos(a) * r;
      const ny = y + Math.sin(a) * r;
      if (this.circleHitsSolid(nx, ny, radius)) continue;
      return { x: nx, y: ny };
    }
    return null;
  }

  // ---------- Zombie mode helpers ----------
  getEffectiveWave() {
    return Math.max(1, this.wave);
  }

  getPlayableDef(classId) {
    const pd = ZOMBIE_PLAYABLES[classId];
    if (!pd) return null;
    const def = pd.source === 'boss' ? BOSSES[classId] : ZOMBIES[classId];
    if (!def) return null;
    return { ...pd, def };
  }

  getZombieStats(classId) {
    const pd = this.getPlayableDef(classId);
    if (!pd) return null;
    const up = this.zombieUpgrades || {};
    const perkFx = this.perks || {};
    const hp = Math.max(1, Math.round(pd.def.hp + (up.toughness || 0) * 30 + (perkFx.maxHp || 0)));
    const speed = pd.def.speed * (1 + (up.swiftness || 0) * 0.1);
    const dmgMul = 1.4 * (1 + (up.ferocity || 0) * 0.2) * (perkFx.dmgMul || 1);
    const cdMul = Math.max(0.4, 1 - (up.focus || 0) * 0.18);
    const pointsMul = 1 + (up.virulence || 0) * 0.25;
    const abilityCd = pd.ability ? pd.ability.cooldown * cdMul : 0;
    return { hp, speed, dmgMul, cdMul, pointsMul, abilityCd };
  }

  getUnlockedZombieClasses() {
    const w = this.getEffectiveWave();
    return ZOMBIE_CLASS_ORDER.filter((id) => ZOMBIE_PLAYABLES[id] && ZOMBIE_PLAYABLES[id].unlockWave <= w);
  }

  spawnPlayerZombie(classId, opts = {}) {
    const pd = this.getPlayableDef(classId);
    if (!pd) return null;
    const old = this.zombiePlayer;
    if (this.zombiePlayer) {
      this.zombies = this.zombies.filter((z) => z !== this.zombiePlayer);
      this.zombiePlayer = null;
    }
    const stats = this.getZombieStats(classId);
    let sp = null;
    if (opts.keepPosition && old && !old.dead && !this.circleHitsSolid(old.x, old.y, pd.def.radius)) {
      sp = { x: old.x, y: old.y };
    } else {
      sp = this.pickSpawnPoint(true);
    }
    const z = this.createZombie(pd.def, sp.x, sp.y, stats.hp, { name: pd.def.name });
    z.isPlayerZombie = true;
    z.isBoss = pd.source === 'boss';
    z.bossType = pd.source === 'boss' ? classId : null;
    z.classId = classId;
    z.speed = stats.speed;
    z.hpMax = stats.hp;
    z.hp = stats.hp;
    if (opts.keepPosition && old && !old.dead) {
      const ratio = clamp(old.hp / Math.max(1, old.hpMax), 0.15, 1);
      z.hp = Math.max(1, Math.round(stats.hp * ratio));
      z.angle = old.angle;
      z.aimAngle = old.aimAngle;
    }
    z.radius = pd.def.radius;
    z.playerDmgMul = stats.dmgMul;
    z.playerCdMul = stats.cdMul;
    z.playerPointsMul = stats.pointsMul;
    z.playerAbility = pd.ability || null;
    z.playerClawDelay = pd.clawDelay || 0.55;
    z.playerPounceTime = 0;
    z.playerPounceDirX = 0;
    z.playerPounceDirY = 0;
    z.playerPounceHit = false;
    z.playerDetonated = false;
    z.abilityCd = 0;
    z.aimAngle = Math.PI;
    z.angle = Math.PI;
    z.attackCd = 0.2;
    z.windup = 0;
    z.telegraph = 0;
    z.lungeTimer = 0;
    z.lungeCd = 0;
    z.specialCd = 0;
    z.summonCd = 0;
    z.hitFlash = 0;
    z.knockVx = 0;
    z.knockVy = 0;
    this.zombies.push(z);
    this.zombiePlayer = z;
    this.zombieClassId = classId;
    this.playerZombieDead = false;
    this.respawnTimer = 0;
    this.abilityCd = 0;
    this.abilityCdMax = stats.abilityCd;
    this.spawnMist(sp.x, sp.y, 16);
    if (opts.snapCamera !== false) {
      this.camera.x = z.x;
      this.camera.y = z.y;
    }
    return z;
  }

  canPickZombieClass() {
    return this.mode === 'zombie' && this.dailyCondition !== 'classic_only';
  }

  setZombieClass(classId) {
    if (this.mode !== 'zombie' || this.roundOver) return false;
    if (this.dailyCondition === 'classic_only' && classId !== ZOMBIE_DEFAULT_CLASS) return false;
    const pd = this.getPlayableDef(classId);
    if (!pd) return false;
    if (pd.unlockWave > this.getEffectiveWave()) return false;
    const wasAlive = !!(this.zombiePlayer && !this.zombiePlayer.dead);
    this.zombieClassId = classId;
    this.abilityCd = 0;
    this.spawnPlayerZombie(classId, { keepPosition: wasAlive, snapCamera: !wasAlive });
    this.hooks.notify?.(`Now playing as ${pd.def.name}`, 'gold');
    this.audio.zombieGroan(classId === 'butcher' || classId === 'nightmare' || classId === 'bonemesh' ? 'bloated' : classId, 0.9);
    return true;
  }

  buyEvolution(id) {
    if (this.mode !== 'zombie') return { ok: false, msg: 'Zombie mode only' };
    const evo = EVOLUTIONS[id];
    const deny = (msg) => {
      this.audio.deny();
      return { ok: false, msg };
    };
    if (this.dailyCondition === 'no_evolutions') return deny('Daily condition: no evolutions');
    if (!evo) return deny('Unknown evolution');
    const lvl = this.zombieUpgrades[id] || 0;
    if (lvl >= evo.maxLevel) return deny('Already at maximum level');
    const cost = evo.costs[lvl];
    if (this.points < cost) return deny('Not enough points');
    this.points -= cost;
    this.stats.pointsSpent += cost;
    this.zombieUpgrades[id] = lvl + 1;
    this.stats.evolutionsBought++;
    this.recordBounty('zEvolutions', 1);
    const z = this.zombiePlayer;
    if (z && !z.dead) {
      const stats = this.getZombieStats(this.zombieClassId);
      const oldMax = z.hpMax;
      z.hpMax = stats.hp;
      if (stats.hp > oldMax) z.hp = Math.min(z.hpMax, z.hp + (stats.hp - oldMax));
      else z.hp = Math.min(z.hp, z.hpMax);
      z.speed = stats.speed;
      z.playerDmgMul = stats.dmgMul;
      z.playerCdMul = stats.cdMul;
      z.playerPointsMul = stats.pointsMul;
    }
    this.audio.buy();
    return { ok: true, msg: `${evo.name} advanced to level ${lvl + 1}` };
  }

  awardZombieDamagePoints(dmg, x, y) {
    const mult = this.zombiePlayer?.playerPointsMul || 1 + (this.zombieUpgrades?.virulence || 0) * 0.25;
    this.zombiePointsRemainder = (this.zombiePointsRemainder || 0) + dmg * ZOMBIE_POINTS_PER_DAMAGE * mult;
    const whole = Math.floor(this.zombiePointsRemainder);
    if (whole > 0) {
      this.zombiePointsRemainder -= whole;
      this.addPoints(whole, undefined, undefined, true);
    }
  }

  humanDamageMul() {
    return this.mode === 'zombie' ? this.hordeDmgMul : this.difficulty.dmg;
  }

  findAimAssistHuman(from, angle, maxCone, maxRange) {
    let best = null;
    let bestScore = Infinity;
    for (const h of this.humans) {
      if (!h.alive) continue;
      const dx = h.x - from.x;
      const dy = h.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d > maxRange) continue;
      const a = Math.atan2(dy, dx);
      const diff = Math.abs(angleDiff(a, angle));
      if (diff > maxCone) continue;
      const score = diff * 190 + d * 0.35;
      if (score < bestScore) {
        bestScore = score;
        best = h;
      }
    }
    return best;
  }

  findNearestAliveHuman(x, y, maxRange) {
    let best = null;
    let bestD = maxRange * maxRange;
    for (const h of this.humans) {
      if (!h.alive) continue;
      const d = dist2(x, y, h.x, h.y);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  updateZombiePlayerMeta(dt) {
    const input = this.input;
    this.prompt = null;
    this.highlightSlot = null;
    this.nearSupply = null;
    this.abilityCd = Math.max(0, this.abilityCd - dt);

    if (input.wasPressed('shop')) this.hooks.openEvolve?.(this);
    if (input.wasPressed('classPicker') && this.canPickZombieClass()) this.hooks.openClassPicker?.(this);

    const z = this.zombiePlayer;
    if (z && !z.dead) {
      if (!input.touchMode) {
        this.mouseWorld = this.renderer.worldFromScreen(input.mouse.x, input.mouse.y, this.camera);
        z.aimAngle = Math.atan2(this.mouseWorld.y - z.y, this.mouseWorld.x - z.x);
        this.reticleHot = false;
        const m = this.mouseWorld;
        for (const h of this.humans) {
          if (!h.alive) continue;
          if (dist2(m.x, m.y, h.x, h.y) < (h.radius + 16) * (h.radius + 16)) {
            this.reticleHot = true;
            break;
          }
        }
      } else {
        this.reticleHot = false;
        const t = input.touch;
        const mag = Math.hypot(t.aimX, t.aimY);
        let desired = z.aimAngle;
        let target = null;
        if (mag > 0.18) {
          desired = Math.atan2(t.aimY, t.aimX);
          if (this.settings.aimAssist) {
            target = this.findAimAssistHuman(z, desired, 0.78, 470);
            if (target) desired = Math.atan2(target.y - z.y, target.x - z.x);
          }
          t.aimDir = desired;
        } else if (t.aimActive || t.firing) {
          if (this.settings.aimAssist) {
            target = this.findNearestAliveHuman(z.x, z.y, 430);
            if (target) desired = Math.atan2(target.y - z.y, target.x - z.x);
            else desired = t.aimDir ?? z.aimAngle;
          } else {
            desired = t.aimDir ?? z.aimAngle;
          }
        } else {
          this.aimTarget = null;
          z.angle = z.aimAngle;
          return;
        }
        z.aimAngle = approachAngle(z.aimAngle, desired, 0.5);
        this.aimTarget = target;
      }
      z.angle = z.aimAngle;
    } else {
      this.aimTarget = null;
      this.reticleHot = false;
      if (!this.roundOver) {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) {
          this.spawnPlayerZombie(this.zombieClassId, { snapCamera: false });
          this.hooks.notify?.('You re-form in the dark.', 'red');
        }
      }
    }
  }

  controlPlayerZombie(z, dt, humans) {
    const input = this.input;
    if (this.roundOver) return;

    // Movement / pounce
    if (z.playerPounceTime > 0) {
      z.playerPounceTime -= dt;
      this.moveCircle(z, z.playerPounceDirX * 560 * dt, z.playerPounceDirY * 560 * dt, z.radius);
      z.moving = true;
      z.walkPhase += dt * 10;
      if (!z.playerPounceHit) {
        for (const h of humans) {
          if (!h.alive) continue;
          const rr = z.radius + h.radius + 6;
          if (dist2(z.x, z.y, h.x, h.y) < rr * rr) {
            this.playerZombieHitHuman(z, h, (z.def.dmg * 0.8 + 8) * (z.playerDmgMul || 1));
            z.playerPounceHit = true;
            break;
          }
        }
      }
    } else {
      const move = input.getMoveVector();
      let speed = z.speed;
      if (z.slowTimer > 0) speed *= 0.65;
      if (move.len > 0.08) {
        this.moveCircle(z, move.x * speed * dt, move.y * speed * dt, z.radius);
        z.moving = true;
        z.walkPhase += dt * 9;
      } else {
        z.moving = false;
      }
    }
    z.angle = z.aimAngle;

    // Claw attack
    if (input.isFiring() && z.attackCd <= 0) {
      z.attackCd = z.playerClawDelay || 0.55;
      let hit = false;
      const reach = z.radius + 20 + (z.def.meleeReach || 0);
      let bestH = null;
      let bestHD = Infinity;
      for (const h of humans) {
        if (!h.alive) continue;
        const d = dist(z.x, z.y, h.x, h.y);
        if (d > reach + h.radius) continue;
        const ang = Math.atan2(h.y - z.y, h.x - z.x);
        if (Math.abs(angleDiff(ang, z.aimAngle)) > 1.1) continue;
        if (d < bestHD) {
          bestHD = d;
          bestH = h;
        }
      }
      if (bestH) {
        this.playerZombieHitHuman(z, bestH, z.def.dmg * (z.playerDmgMul || 1));
        hit = true;
      } else {
        let bestSlot = null;
        let bestSD = Infinity;
        for (const slot of this.map.slots) {
          if (!slot.boards.length) continue;
          const d = dist(z.x, z.y, slot.x, slot.y);
          if (d > z.radius + 34) continue;
          const ang = Math.atan2(slot.y - z.y, slot.x - z.x);
          if (Math.abs(angleDiff(ang, z.aimAngle)) > 1.1) continue;
          if (d < bestSD) {
            bestSD = d;
            bestSlot = slot;
          }
        }
        if (bestSlot) {
          this.damageBarricade(bestSlot, (z.def.dmg * 2.35 + 6) * (z.playerDmgMul || 1) * 0.85);
          hit = true;
        }
      }
      this.audio.melee(z.isBoss ? 'heavy' : 'light');
      if (hit) this.audio.meleeHit();
    }

    // Signature ability
    const abilityPressed = input.wasPressed('interact') || input.wasPressed('shove');
    if (abilityPressed && z.playerAbility && this.abilityCd <= 0) {
      this.useZombieAbility(z, humans);
    }
  }

  playerZombieHitHuman(z, h, dmg) {
    this.damageHuman(h, dmg, z, { angle: z.angle });
    if (z.def.toxic && h.alive) h.slowTimer = Math.max(h.slowTimer || 0, 1.4);
    this.spawnBlood(h.x - Math.cos(z.angle) * 6, h.y - Math.sin(z.angle) * 6, 5, z.angle);
    this.addFloating(h.x, h.y - 30, `-${Math.round(dmg)}`, '#ff9a84', false);
    this.audio.hitFlesh();
  }

  useZombieAbility(z, humans) {
    const ability = z.playerAbility;
    if (!ability) return;
    const cd = (ability.cooldown || 4) * (z.playerCdMul || 1);
    this.abilityCd = cd;
    this.abilityCdMax = cd;
    const dmgMul = z.playerDmgMul || 1;
    const aim = z.aimAngle;
    if (ability.type === 'slam') {
      const r = ability.radius;
      this.telegraphRing(z.x, z.y, r);
      this.spawnExplosionFx(z.x, z.y, r * 0.75, '#ffb060', false);
      this.audio.explosion(false);
      this.audio.growlBoss();
      this.shake = Math.min(20, this.shake + 9);
      for (const h of humans) {
        if (h.alive && dist(z.x, z.y, h.x, h.y) < r + h.radius) {
          this.playerZombieHitHuman(z, h, ability.dmg * dmgMul);
        }
      }
      for (const slot of this.map.slots) {
        if (slot.boards.length && dist(z.x, z.y, slot.x, slot.y) < r + 18) {
          this.damageBarricade(slot, ability.boardDmg * dmgMul);
        }
      }
    } else if (ability.type === 'blink') {
      let tx = z.x;
      let ty = z.y;
      for (let step = 1; step >= 0.2; step -= 0.1) {
        const cx = z.x + Math.cos(aim) * ability.distance * step;
        const cy = z.y + Math.sin(aim) * ability.distance * step;
        if (!this.circleHitsSolid(cx, cy, z.radius)) {
          tx = cx;
          ty = cy;
          break;
        }
      }
      this.spawnMist(z.x, z.y, 22);
      z.x = tx;
      z.y = ty;
      this.spawnMist(z.x, z.y, 22);
      this.audio.zombieGroan('lurker', 1);
      this.audio.shoot('crossbow');
      let hit = false;
      for (const h of humans) {
        if (h.alive && dist(z.x, z.y, h.x, h.y) < ability.radius + h.radius) {
          this.playerZombieHitHuman(z, h, ability.dmg * dmgMul);
          hit = true;
        }
      }
      if (hit) this.shake = Math.min(18, this.shake + 6);
    } else if (ability.type === 'bones') {
      for (let k = -2; k <= 2; k++) {
        const a = aim + k * 0.2;
        this.projectiles.push({
          type: 'bone',
          x: z.x + Math.cos(a) * 16,
          y: z.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 320,
          vy: Math.sin(a) * 320,
          dmg: ability.dmg * dmgMul,
          life: 2.2,
          radius: 5,
          owner: 'zombiePlayer',
        });
      }
      this.audio.melee('heavy');
      const count = ability.summon || 2;
      for (let k = 0; k < count; k++) {
        const add = this.createZombie(ZOMBIES[Math.random() < 0.5 ? 'fresh' : 'classic'], z.x + rand(-36, 36), z.y + rand(-36, 36), ZOMBIES.classic.hp, {});
        this.zombies.push(add);
        this.spawnMist(add.x, add.y, 12);
      }
      this.hooks.notify?.('Bone volley! The horde answers your call.', 'red');
    } else if (ability.type === 'spit') {
      this.projectiles.push({
        type: 'glob',
        x: z.x + Math.cos(aim) * 16,
        y: z.y + Math.sin(aim) * 16,
        vx: Math.cos(aim) * 270,
        vy: Math.sin(aim) * 270,
        dmg: ability.dmg * dmgMul,
        life: 1.8,
        seed: Math.random() * 8,
        radius: 6,
        owner: 'zombiePlayer',
      });
      this.audio.zombieGroan('bloated', 0.7);
      this.spawnMist(z.x + Math.cos(aim) * 16, z.y + Math.sin(aim) * 16, 5);
    } else if (ability.type === 'pounce') {
      z.playerPounceTime = 0.24;
      z.playerPounceDirX = Math.cos(aim);
      z.playerPounceDirY = Math.sin(aim);
      z.playerPounceHit = false;
      this.audio.dash();
      this.spawnDust(z.x, z.y, 6);
    } else if (ability.type === 'detonate') {
      z.playerDetonated = true;
      this.explode({
        x: z.x,
        y: z.y,
        radius: ability.radius,
        dmg: ability.dmg * dmgMul,
        zombieDmg: 0,
        source: 'zombiePlayer',
        color: '#b9f24d',
        bile: true,
        damageHumans: true,
        damageBarricades: true,
        shake: 10,
        big: true,
      });
      this.damageZombie(z, z.hp + 999, { source: 'selfDestruct' });
    }
  }

  healSurvivorsBetweenWaves() {
    for (const h of this.humans) {
      if (h.alive) {
        h.hp = h.hpMax;
        h.attackCd = 0.4;
        h.slowTimer = 0;
        h.hurtTimer = 99;
      }
      h.turnTimer = 0;
    }
  }

  // ---------- Endless Horde helpers ----------
  getWavePressure(wave) {
    if (wave <= WAVE_PRESSURE.length) return WAVE_PRESSURE[wave - 1];
    const last = WAVE_PRESSURE[WAVE_PRESSURE.length - 1];
    const extra = wave - WAVE_PRESSURE.length;
    return { budget: last.budget + extra * 1.15, cap: Math.min(66, last.cap + extra * 4) };
  }

  getWaveLength(wave) {
    const base = wave <= WAVE_LENGTHS.length ? WAVE_LENGTHS[wave - 1] : WAVE_LENGTHS[WAVE_LENGTHS.length - 1];
    return base * this.getMutatorWaveLengthMul();
  }

  getBossForWave(wave) {
    if (!this.endless) return WAVE_BOSSES[wave] || null;
    if (wave <= NUMBER_OF_WAVES) return WAVE_BOSSES[wave] || null;
    const extra = wave - NUMBER_OF_WAVES - 1;
    if (extra % 2 !== 0) return null;
    const cycle = ['butcher', 'nightmare', 'bonemesh'];
    return cycle[(extra / 2) % cycle.length];
  }

  getEndlessDamageMul() {
    return 1 + (this.endlessPerks?.fury || 0) * 0.12;
  }

  getEndlessSpeedMul() {
    return 1 + (this.endlessPerks?.swift || 0) * 0.08;
  }

  getEndlessPointsMul() {
    return 1 + (this.endlessPerks?.scavenger || 0) * 0.15;
  }

  getEndlessHpBonus() {
    return (this.endlessPerks?.fortitude || 0) * 20;
  }

  // ---------- Boss Rush helpers ----------
  getBossRushRound(roundNum = this.wave) {
    const idx = clamp((roundNum || 1) - 1, 0, BOSS_RUSH_ROUNDS.length - 1);
    return BOSS_RUSH_ROUNDS[idx];
  }

  getBossRushSupportPool() {
    const pool = ['classic', 'fresh'];
    if (this.wave >= 3) pool.push('fast');
    if (this.wave >= 5) pool.push('ghoul');
    return pool.filter((id) => ZOMBIES[id]);
  }

  spawnBossRushSupport(count) {
    const pool = this.getBossRushSupportPool();
    for (let i = 0; i < count; i++) {
      const def = ZOMBIES[pick(pool)];
      if (!def) continue;
      const sp = this.pickSpawnPoint(false);
      const z = this.spawnZombieFromDef(def, sp.x + rand(-6, 6), sp.y + rand(-6, 6), {});
      if (z) this.spawnMist(sp.x, sp.y, def.small ? 8 : 13);
    }
  }

  logBossRushRound(cleared) {
    if (!this.bossRush || this.bossRushRoundLogged) return;
    this.bossRushRoundLogged = true;
    const round = this.getBossRushRound(this.wave);
    const bossDef = BOSSES[round.bossId];
    const mod = BOSS_RUSH_MODIFIERS[round.modifier];
    this.bossRushRoundLog.push({
      round: this.wave,
      bossId: round.bossId,
      bossName: bossDef?.name || round.bossId,
      modifierId: round.modifier,
      modifierName: mod?.name || round.modifier,
      cleared: !!cleared,
      failReason: cleared ? null : this.bossRushTimeout ? 'timeout' : 'wipe',
      time: Math.max(0, Math.round((this.time - this.bossRushRoundStart) * 10) / 10),
      duration: this.waveDuration,
    });
  }

  updateBossRushRound(dt) {
    if (this.bossSpawned && !this.activeBoss) {
      this.waveCleared();
      return;
    }
    const round = this.getBossRushRound(this.wave);
    const mod = BOSS_RUSH_MODIFIERS[round?.modifier];
    this.bossRushSupportTimer -= dt;
    if (this.bossRushSupportTimer <= 0) {
      const cap = (round?.support || 0) + (mod?.supportBonus || 0) + 1;
      const supportAlive = this.zombies.filter((z) => !z.dead && !z.isBoss).length;
      if (supportAlive < cap) {
        this.spawnBossRushSupport(Math.min(cap - supportAlive, mod?.supportBonus ? 2 : 1));
      }
      this.bossRushSupportTimer = mod?.supportInterval ?? 6.5;
    }
    if (this.phaseTime <= 0) {
      this.bossRushTimeout = true;
      this.endRound(false);
    }
  }

  // ---------- Kill-streak combo ----------
  isComboMode() {
    return this.mode === 'survivor' && !this.bossRush;
  }

  getComboPointsMul() {
    if (!this.isComboMode() || !this.combo) return 1;
    if ((this.combo.timer || 0) <= 0 || (this.combo.tier || 0) <= 0) return 1;
    return 1 + Math.min(COMBO_MAX_TIER, this.combo.tier) * COMBO_TIER_BONUS;
  }

  registerComboKill() {
    if (!this.isComboMode() || !this.combo) return;
    const c = this.combo;
    if ((c.timer || 0) <= 0) {
      c.streak = 0;
      c.tier = 0;
    }
    c.streak = (c.streak || 0) + 1;
    c.tier = Math.min(COMBO_MAX_TIER, (c.tier || 0) + 1);
    c.timer = COMBO_WINDOW;
    c.window = COMBO_WINDOW;
    c.maxTier = COMBO_MAX_TIER;
    c.tierBonus = COMBO_TIER_BONUS;
  }

  resetCombo() {
    if (!this.combo) return;
    const had = (this.combo.streak || 0) > 0 || (this.combo.tier || 0) > 0 || (this.combo.timer || 0) > 0;
    this.combo.streak = 0;
    this.combo.tier = 0;
    this.combo.timer = 0;
    if (had) this.hooks.updateHud?.(this);
  }

  updateCombo(dt) {
    if (!this.isComboMode() || !this.combo) return;
    const c = this.combo;
    if ((c.timer || 0) <= 0) return;
    c.timer = Math.max(0, c.timer - dt);
    if (c.timer <= 0) this.resetCombo();
  }

  // ---------- Challenge mutators ----------
  hasMutator(id) {
    return this.mutators.includes(id);
  }

  getMutatorZombieSpeedMul() {
    return this.hasMutator('berserk_horde') ? 1.3 : 1;
  }

  getMutatorPointsMul() {
    let mul = 1;
    if (this.hasMutator('berserk_horde')) mul *= 1.5;
    if (this.hasMutator('blitz')) mul *= 1.5;
    return mul;
  }

  getMutatorWaveLengthMul() {
    return this.hasMutator('blitz') ? 0.75 : 1;
  }

  getMutatorSpawnRateMul() {
    return this.hasMutator('blitz') ? 1.35 : 1;
  }

  getMutatorDamageMul() {
    return this.hasMutator('glass_cannon') ? 2 : 1;
  }

  getMutatorScarcityMul() {
    return this.hasMutator('scarce_supplies') ? 0.5 : 1;
  }

  isBlackoutActive() {
    if (!this.hasMutator('blackout')) return false;
    if (this.phase !== 'wave') return false;
    return this.wave > 0 && this.wave % 2 === 0;
  }

  isBrownoutActive() {
    return !!(this.brownout && this.brownout.state === 'brownout');
  }

  brownoutLevel() {
    const br = this.brownout || this.generatorBrownout;
    if (!br || br.state === 'idle') return 0;
    return br.state === 'warn' ? 0.35 : 1;
  }

  updateWeather(dt) {
    this.updateWeatherTransition(dt);
    const storm = !!(this.weather && this.weather.lightning);
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * (storm ? 2.1 : 3.2));
      if (this.lightningFlash <= 0) this.lightningBolt = null;
    }
    if (storm && !this.roundOver) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = rand(4.2, 9.2);
        this.lightningFlash = 1;
        this.lightningStrikes++;
        this.lightningBolt = { seed: Math.floor(rand(0, 100000)), x: rand(0.18, 0.82) };
        this.audio.thunder?.(rand(0.25, 0.85));
      }
    }
    this.updateBlizzard(dt);
    this.updateDustWall(dt);
    this.updateHailBurst(dt);
  }

  updateWeatherTransition(dt) {
    const tr = this.weatherTransition;
    if (!tr) return null;
    tr.time = Math.max(0, (Number(tr.time) || 0) - dt);
    if (tr.time <= 0) {
      this.weatherTransition = null;
      return null;
    }
    return tr;
  }

  resetBlizzard(first = false) {
    if (this.weatherId === 'snow' && this.weather?.snow) {
      this.blizzard = {
        state: 'idle',
        timer: first ? rand(BLIZZARD_FIRST_DELAY_MIN, BLIZZARD_FIRST_DELAY_MAX) : rand(BLIZZARD_INTERVAL_MIN, BLIZZARD_INTERVAL_MAX),
        warnMax: BLIZZARD_WARN_TIME,
        gustMax: BLIZZARD_GUST_TIME,
        intensity: 0,
        visualTime: 0,
        seed: rand(0, 100),
        dir: Math.random() < 0.5 ? -1 : 1,
      };
    } else {
      this.blizzard = null;
    }
  }

  updateBlizzard(dt) {
    if (!this.blizzard) {
      if (this.weatherId === 'snow' && this.weather?.snow) this.resetBlizzard(true);
      else return;
    }
    const b = this.blizzard;
    if (!b) return;
    if (this.weatherId !== 'snow' || !this.weather?.snow) {
      this.blizzard = null;
      return;
    }
    if (this.roundOver) {
      b.intensity = 0;
      return;
    }
    // Gusts pause during intermissions: freeze the countdown, state and visual clock.
    if (this.phase === 'intermission') return;
    b.visualTime = (b.visualTime || 0) + dt;
    const warnTime = b.warnMax || BLIZZARD_WARN_TIME;
    const gustTime = b.gustMax || BLIZZARD_GUST_TIME;
    b.timer -= dt;
    if (b.state === 'idle') {
      b.intensity = 0;
      if (b.timer <= 0) {
        b.state = 'warn';
        b.timer = warnTime;
        b.warnMax = warnTime;
        this.hooks.banner?.('BLIZZARD INCOMING', 'A snow gust is building — visibility will drop', 'wave');
        this.hooks.notify?.('Blizzard gust incoming — brace for whiteout visibility!', 'teal');
        this.hooks.updateHud?.(this);
      }
      return;
    }
    if (b.state === 'warn') {
      if (b.timer <= 0) {
        b.state = 'active';
        b.timer = gustTime;
        b.gustMax = gustTime;
        b.intensity = 0.6;
        b.seed = rand(0, 100);
        b.dir = Math.random() < 0.5 ? -1 : 1;
        this.hooks.notify?.('Blizzard gust — swirling snow cuts visibility!', 'teal');
        this.hooks.updateHud?.(this);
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
        b.timer = rand(BLIZZARD_INTERVAL_MIN, BLIZZARD_INTERVAL_MAX);
        b.seed = rand(0, 100);
        b.dir = Math.random() < 0.5 ? -1 : 1;
        this.hooks.updateHud?.(this);
      }
    }
  }

  resetDustWall(first = false) {
    if (this.weatherId === 'sandstorm' && this.weather?.sand) {
      this.dustWall = {
        state: 'idle',
        timer: first ? rand(SANDSTORM_FIRST_DELAY_MIN, SANDSTORM_FIRST_DELAY_MAX) : rand(SANDSTORM_INTERVAL_MIN, SANDSTORM_INTERVAL_MAX),
        warnMax: SANDSTORM_WARN_TIME,
        wallMax: SANDSTORM_WALL_TIME,
        intensity: 0,
        visualTime: 0,
        seed: rand(0, 100),
        dir: Math.random() < 0.5 ? -1 : 1,
      };
    } else {
      this.dustWall = null;
    }
  }

  updateDustWall(dt) {
    if (!this.dustWall) {
      if (this.weatherId === 'sandstorm' && this.weather?.sand) this.resetDustWall(true);
      else return;
    }
    const w = this.dustWall;
    if (!w) return;
    if (this.weatherId !== 'sandstorm' || !this.weather?.sand) {
      this.dustWall = null;
      return;
    }
    if (this.roundOver) {
      w.intensity = 0;
      return;
    }
    // Dust walls pause during intermissions, matching blizzard gusts.
    if (this.phase === 'intermission') return;
    w.visualTime = (w.visualTime || 0) + dt;
    const warnTime = w.warnMax || SANDSTORM_WARN_TIME;
    const wallTime = w.wallMax || SANDSTORM_WALL_TIME;
    w.timer -= dt;
    if (w.state === 'idle') {
      w.intensity = 0;
      if (w.timer <= 0) {
        w.state = 'warn';
        w.timer = warnTime;
        w.warnMax = warnTime;
        this.hooks.banner?.('DUST WALL BUILDING', 'An ochre dust wall is rolling in — visibility will drop', 'wave');
        this.hooks.notify?.('Sandstorm dust wall incoming — brace for heavy ochre visibility!', 'teal');
        this.hooks.updateHud?.(this);
      }
      return;
    }
    if (w.state === 'warn') {
      if (w.timer <= 0) {
        w.state = 'active';
        w.timer = wallTime;
        w.wallMax = wallTime;
        w.intensity = 0.6;
        w.seed = rand(0, 100);
        w.dir = Math.random() < 0.5 ? -1 : 1;
        this.hooks.notify?.('Dust wall sweeping across — grit cuts visibility!', 'teal');
        this.hooks.updateHud?.(this);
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
        w.timer = rand(SANDSTORM_INTERVAL_MIN, SANDSTORM_INTERVAL_MAX);
        w.seed = rand(0, 100);
        w.dir = Math.random() < 0.5 ? -1 : 1;
        this.hooks.updateHud?.(this);
      }
    }
  }

  resetHailBurst(first = false) {
    if (this.weatherId === 'hailstorm' && this.weather?.hail) {
      this.hailBurst = {
        state: 'idle',
        timer: first ? rand(HAILBURST_FIRST_DELAY_MIN, HAILBURST_FIRST_DELAY_MAX) : rand(HAILBURST_INTERVAL_MIN, HAILBURST_INTERVAL_MAX),
        warnMax: HAILBURST_WARN_TIME,
        burstMax: HAILBURST_TIME,
        intensity: 0,
        visualTime: 0,
        seed: rand(0, 100),
        dir: Math.random() < 0.5 ? -1 : 1,
      };
    } else {
      this.hailBurst = null;
    }
  }

  updateHailBurst(dt) {
    if (!this.hailBurst) {
      if (this.weatherId === 'hailstorm' && this.weather?.hail) this.resetHailBurst(true);
      else return;
    }
    const hb = this.hailBurst;
    if (!hb) return;
    if (this.weatherId !== 'hailstorm' || !this.weather?.hail) {
      this.hailBurst = null;
      return;
    }
    if (this.roundOver) {
      hb.intensity = 0;
      return;
    }
    // Hail bursts pause during intermissions, matching the other weather hazards.
    if (this.phase === 'intermission') return;
    hb.visualTime = (hb.visualTime || 0) + dt;
    const warnTime = hb.warnMax || HAILBURST_WARN_TIME;
    const burstTime = hb.burstMax || HAILBURST_TIME;
    hb.timer -= dt;
    if (hb.state === 'idle') {
      hb.intensity = 0;
      if (hb.timer <= 0) {
        hb.state = 'warn';
        hb.timer = warnTime;
        hb.warnMax = warnTime;
        this.hooks.banner?.('HAIL BURST INCOMING', 'A hail burst is building — visibility will drop', 'wave');
        this.hooks.notify?.('Hail burst incoming — brace for rattling hail!', 'teal');
        this.hooks.updateHud?.(this);
      }
      return;
    }
    if (hb.state === 'warn') {
      if (hb.timer <= 0) {
        hb.state = 'active';
        hb.timer = burstTime;
        hb.burstMax = burstTime;
        hb.intensity = 0.6;
        hb.seed = rand(0, 100);
        hb.dir = Math.random() < 0.5 ? -1 : 1;
        this.hooks.notify?.('Hail burst — hail rattles down and slows anyone in the open!', 'teal');
        this.hooks.updateHud?.(this);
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
        hb.timer = rand(HAILBURST_INTERVAL_MIN, HAILBURST_INTERVAL_MAX);
        hb.seed = rand(0, 100);
        hb.dir = Math.random() < 0.5 ? -1 : 1;
        this.hooks.updateHud?.(this);
      }
    }
  }

  hailBurstActive() {
    const hb = this.hailBurst;
    if (!hb || hb.state !== 'active') return false;
    if (this.weatherId !== 'hailstorm' || !this.weather?.hail) return false;
    if (this.phase === 'intermission' || this.roundOver) return false;
    return true;
  }

  isSurvivorInOpen(human) {
    if (!human) return false;
    const cols = this.map.cols;
    const gx = Math.floor(human.x / TILE);
    const gy = Math.floor(human.y / TILE);
    if (gx < 0 || gy < 0 || gx >= cols || gy >= this.map.rows) return true;
    return this.map.floorKind[gy * cols + gx] === ',';
  }

  hailSlowFactor(human) {
    if (!human || !human.alive) return 1;
    if (!this.hailBurstActive()) return 1;
    if (!this.isSurvivorInOpen(human)) return 1;
    return HAIL_SLOW_MULT;
  }

  // ---------- Storm lightning strikes ----------
  resetStormStrikes() {
    this.stormStrikeWarnings = [];
    this.stormStrikeFlashes = [];
    this.stormStrikeTimer = this.weatherId === 'storm' ? rand(STORM_STRIKE_INITIAL_MIN, STORM_STRIKE_INITIAL_MAX) : 0;
  }

  pickStormStrikePoint() {
    const margin = 36;
    const pxW = this.map.pxW;
    const pxH = this.map.pxH;
    const prep = this.phase === 'prep';
    const spawn = this.map.playerSpawn;
    const valid = (x, y) => {
      if (x < margin || y < margin || x > pxW - margin || y > pxH - margin) return false;
      const gx = Math.floor(x / TILE);
      const gy = Math.floor(y / TILE);
      if (gx < 0 || gy < 0 || gx >= this.map.cols || gy >= this.map.rows) return false;
      const idx = gy * this.map.cols + gx;
      if (this.map.tiles[idx] === '#' || this.map.solid[idx]) return false;
      if (prep && dist2(x, y, spawn.x, spawn.y) < STORM_STRIKE_MIN_SPAWN_DIST * STORM_STRIKE_MIN_SPAWN_DIST) return false;
      for (const w of this.stormStrikeWarnings) {
        if (dist2(x, y, w.x, w.y) < (w.radius * 1.8) * (w.radius * 1.8)) return false;
      }
      return true;
    };
    let anchor = null;
    if (!prep && Math.random() < 0.6) {
      const targets = [...this.getAliveHumans(), ...this.zombies.filter((z) => !z.dead)];
      if (targets.length) anchor = pick(targets);
    }
    for (let attempt = 0; attempt < 70; attempt++) {
      let x;
      let y;
      if (anchor && attempt < 26) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * STORM_STRIKE_RADIUS * 0.85;
        x = anchor.x + Math.cos(a) * d;
        y = anchor.y + Math.sin(a) * d;
      } else {
        x = rand(margin, pxW - margin);
        y = rand(margin, pxH - margin);
      }
      if (valid(x, y)) return { x, y };
    }
    // Fallback: pick any valid walkable tile.
    const fallback = [];
    for (let gy = 1; gy < this.map.rows - 1; gy++) {
      for (let gx = 1; gx < this.map.cols - 1; gx++) {
        const x = gx * TILE + TILE / 2;
        const y = gy * TILE + TILE / 2;
        if (valid(x, y)) fallback.push({ x, y });
      }
    }
    return fallback.length ? pick(fallback) : null;
  }

  spawnStormStrikeWarning() {
    const point = this.pickStormStrikePoint();
    if (!point) return null;
    const warning = {
      x: point.x,
      y: point.y,
      radius: STORM_STRIKE_RADIUS,
      delay: STORM_STRIKE_WARN_TIME,
      time: STORM_STRIKE_WARN_TIME,
      seed: Math.random() * 10,
    };
    this.stormStrikeWarnings.push(warning);
    return warning;
  }

  resolveStormStrike(warning) {
    if (!warning) return false;
    const { x, y, radius } = warning;
    this.stormStrikeCount = (this.stormStrikeCount || 0) + 1;
    this.lightningStrikes++;
    this.lightningFlash = Math.max(this.lightningFlash || 0, 1);
    this.stormStrikeFlashes.push({
      x,
      y,
      radius,
      life: 0.44,
      maxLife: 0.44,
      seed: warning.seed ?? Math.random() * 10,
    });
    this.lights.push({ x, y, r: radius * 5.2, color: '#cfe4ff', life: 0.5, maxLife: 0.5 });
    this.audio.thunder?.(rand(0.8, 1));
    this.shake = Math.min(20, (this.shake || 0) + 8);
    for (const z of this.zombies) {
      if (z.dead) continue;
      if (dist(z.x, z.y, x, y) <= radius + z.radius) {
        this.damageZombie(z, STORM_STRIKE_ZOMBIE_DAMAGE, {
          source: 'lightning',
          owner: null,
          knock: 110,
          angle: Math.atan2(z.y - y, z.x - x),
          showNumber: false,
        });
      }
    }
    for (const h of this.humans) {
      if (!h.alive) continue;
      if (dist(h.x, h.y, x, y) <= radius + h.radius) {
        this.damageHuman(h, STORM_STRIKE_HUMAN_DAMAGE, 'lightning', {
          angle: Math.atan2(h.y - y, h.x - x),
          knock: 120,
        });
      }
    }
    for (const slot of this.map.slots) {
      if (!slot.boards.length) continue;
      if (dist(slot.x, slot.y, x, y) > radius + 20) continue;
      const damaged = slot.boards.some((b) => b.hp < b.max - 0.01);
      const dmg = STORM_STRIKE_BARRICADE_DAMAGE + (damaged ? STORM_STRIKE_DAMAGED_BARRICADE_BONUS : 0);
      this.damageBarricade(slot, dmg);
    }
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(50, 190);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.2, 0.5),
        maxLife: 0.5,
        size: rand(1.6, 3.2),
        color: k % 2 ? '#dceaff' : '#8fc4ff',
        drag: 3,
      });
    }
    return true;
  }

  updateStormStrikes(dt) {
    for (let i = (this.stormStrikeFlashes || []).length - 1; i >= 0; i--) {
      const f = this.stormStrikeFlashes[i];
      f.life -= dt;
      if (f.life <= 0) this.stormStrikeFlashes.splice(i, 1);
    }
    const storm = this.weatherId === 'storm' && this.weather && this.weather.lightning;
    if (!storm || this.roundOver) {
      if (this.stormStrikeWarnings && this.stormStrikeWarnings.length) this.stormStrikeWarnings.length = 0;
      return;
    }
    this.stormStrikeTimer = (this.stormStrikeTimer || 0) - dt;
    if (this.stormStrikeTimer <= 0) {
      if (this.stormStrikeWarnings.length < 2) this.spawnStormStrikeWarning();
      this.stormStrikeTimer = rand(STORM_STRIKE_INTERVAL_MIN, STORM_STRIKE_INTERVAL_MAX);
    }
    for (let i = this.stormStrikeWarnings.length - 1; i >= 0; i--) {
      const w = this.stormStrikeWarnings[i];
      w.time -= dt;
      if (w.time <= 0) {
        this.stormStrikeWarnings.splice(i, 1);
        this.resolveStormStrike(w);
      }
    }
  }

  // ---------- Survivor role passives ----------
  updateRolePassives(dt) {
    if (this.mode !== 'survivor' || !this.role || this.roundOver) return;
    const effects = ROLES[this.role]?.effects;
    const regen = effects?.squadRegen || 0;
    if (regen <= 0) return;
    for (const h of this.humans) {
      if (!h.alive || h.hp >= h.hpMax) continue;
      h.hp = Math.min(h.hpMax, h.hp + regen * dt);
    }
  }

  getAdjustedItemCost(id, cost, p = this.player) {
    if (id === 'supply_turret' && p?.mult?.turretCostMul && p.mult.turretCostMul !== 1) {
      return Math.max(1, Math.round(cost * p.mult.turretCostMul));
    }
    return cost;
  }

  grantEndlessPerk(key = null) {
    if (!this.endless) return null;
    const chosen = key && ENDLESS_PERKS[key] ? key : ENDLESS_PERK_ORDER[this.endlessPerkCycleIndex % ENDLESS_PERK_ORDER.length];
    this.endlessPerkCycleIndex++;
    this.endlessPerks[chosen] = (this.endlessPerks[chosen] || 0) + 1;
    const def = ENDLESS_PERKS[chosen];
    if (chosen === 'fortitude') {
      for (const pl of this.players) this.recomputeMultipliers(false, pl);
      for (const h of this.humans) {
        if (h.isPlayer) continue;
        const base = h.baseHp || h.hpMax;
        const newMax = Math.round(base * (1 + (this.endlessPerks.fortitude || 0) * 0.15));
        const delta = newMax - h.hpMax;
        h.hpMax = newMax;
        if (h.alive && delta > 0) h.hp = Math.min(h.hpMax, h.hp + delta);
      }
    }
    return { key: chosen, name: def.name, desc: def.desc, stacks: this.endlessPerks[chosen] };
  }

  rollEndlessPerkDraft() {
    if (!this.endless) return null;
    const pool = [...ENDLESS_PERK_ORDER];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const options = pool.slice(0, Math.min(3, pool.length));
    this.perkDraft = { wave: this.wave, options };
    return this.perkDraft;
  }

  resolveEndlessPerkDraft(key) {
    const draft = this.perkDraft;
    if (!draft) return { ok: false, skipped: false, key: null, info: null };
    this.perkDraft = null;
    if (!key || !draft.options.includes(key)) {
      this.hooks.notify?.('Perk draft skipped — no perk chosen.', 'gold');
      return { ok: true, skipped: true, key: null, info: null };
    }
    const info = this.grantEndlessPerk(key);
    this.hooks.notify?.(`Perk drafted: ${info.name} ×${info.stacks} — ${info.desc}`, 'gold');
    return { ok: true, skipped: false, key, info };
  }

  // ---------- Main loop ----------
  start() {
    this.lastTs = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.renderer.setCoopMode(false);
  }

  setPaused(paused) {
    if (this.paused === paused) return;
    this.paused = paused;
    this.input.setEnabled(!paused && !this.roundOver);
    if (!paused) this.input.endFrame();
  }

  frame(ts) {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    const rawDt = this.lastTs ? Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000)) : 0.016;
    this.lastTs = ts;
    this.realTime += rawDt;
    if (!this.paused) {
      if (this.roundOver) {
        this.endTimer -= rawDt;
        if (this.endSlowTimer > 0) this.endSlowTimer -= rawDt;
        const dt = rawDt * (this.endSlowTimer > 0 ? 0.28 : 0.65);
        this.time += dt;
        this.updateWeatherTransition(rawDt);
        this.updateEffects(dt);
        this.updateCamera(dt);
        if (this.endTimer <= 0 && !this.resultSent) this.finishRound();
      } else {
        this.update(rawDt);
      }
    } else {
      this.input.endFrame();
    }
    this.renderer.render(this, rawDt);
    this.hudAccum += rawDt;
    if (this.hudAccum >= 0.07) {
      this.hudAccum = 0;
      this.hooks.updateHud?.(this);
    }
  }

  update(rawDt) {
    const dt = rawDt;
    this.time += dt;
    this.updateWeather(dt);
    this.updateStormStrikes(dt);
    this.updateCombo(dt);
    this.updateCoopBleedOut(dt);
    this.updateAirdrop(dt);
    this.spawnTimer -= dt;
    for (const pl of this.players) pl.grenadeCd = Math.max(0, pl.grenadeCd - dt);
    this.turretSoundCd -= dt;
    this.shake = Math.max(0, this.shake - dt * 26);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.6);
    this.whiteFlash = Math.max(0, this.whiteFlash - dt * 2.2);

    const input = this.input;
    input.poll?.();

    // Start-wave skip
    if (input.wasPressed('startWave')) this.skipPhase();

    // Squad order cycle (survivor modes only)
    if (input.wasPressed('order')) this.cycleSquadOrder();

    // Phase timers
    this.updatePhase(dt);
    this.updateHumanKnockback(dt);
    this.pollExtractionChoice();

    if (this.mode === 'zombie') {
      // Zombie controller: aim, class/evolve keys, respawn timer
      this.updateZombiePlayerMeta(dt);
    } else {
      // Aim (needed before attacks)
      for (let i = 0; i < this.players.length; i++) this.updateAimAndReticle(i);
      // Player input & actions (prompt scanning, movement, attacks)
      for (let i = 0; i < this.players.length; i++) this.updatePlayer(dt, i);
    }

    // Squad order state and AI bots
    this.updateSquadOrderState();
    for (const h of this.humans) {
      if (!h.isPlayer) this.updateBot(h, dt);
    }
    this.updateRolePassives(dt);

    // Flow field refresh
    this.flowTimer -= dt;
    if (this.flowDirty || this.flowTimer <= 0) {
      this.computeFlowField();
      this.flowTimer = 0.22;
      this.flowDirty = false;
    }

    // Explosions queued by deaths/chains
    for (let i = this.pendingExplosions.length - 1; i >= 0; i--) {
      const ex = this.pendingExplosions[i];
      ex.timer -= dt;
      if (ex.timer <= 0) {
        this.pendingExplosions.splice(i, 1);
        this.explode(ex);
      }
    }
    for (let i = this.delayedSpawns.length - 1; i >= 0; i--) {
      const sp = this.delayedSpawns[i];
      sp.timer -= dt;
      if (sp.timer <= 0) {
        this.delayedSpawns.splice(i, 1);
        sp.fn();
      }
    }

    // Explosive fuel barrels (burning fuses and chain reactions)
    this.updateBarrels(dt);

    // Zombies
    this.updateZombies(dt);
    this.updateScreamerAlert(dt);

    // Map hazard: passing express train
    this.updateTrain(dt);

    // Map hazard: dockside crane swinging a container across the lane
    this.updateCrane(dt);

    // Map hazard: cargo ship hook swinging across the marked deck lane
    this.updateHook(dt);

    // Map hazard: collapsing skylight dropping glass onto a marked zone
    this.updateSkylight(dt);

    // Map hazard: hospital generator brownouts
    this.updateBrownout(dt);

    // Map hazard: runaway coaster car on the marked amusement park track
    this.updateCoaster(dt);

    // Turrets
    this.updateTurrets(dt);

    // Bear traps
    this.updateTraps(dt);

    // Fire patches left by Molotov cocktails
    this.updateFirePatches(dt);

    // Corrosive acid puddles left by Spitter globs
    this.updateCorrosivePuddles(dt);

    // Projectiles & bullets
    this.updateBullets(dt);
    this.updateProjectiles(dt);

    // Pickups
    this.updatePickups(dt);

    // Effects
    this.updateEffects(dt);

    // Clean up dead zombies
    if (this.zombies.some((z) => z.dead)) {
      this.zombies = this.zombies.filter((z) => !z.dead);
      if (this.activeBoss && this.activeBoss.dead) this.activeBoss = null;
    }

    this.updateCamera(dt);
    this.updateProgressUI();

    // Team wipe check
    this.checkTeamWipe();

    input.endFrame();
  }

  updateEffects(dt) {
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.drag) {
        const f = Math.exp(-p.drag * dt);
        p.vx *= f;
        p.vy *= f;
      }
      if (p.gravity) p.vy += p.gravity * dt;
    }
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      l.life -= dt;
      if (l.life <= 0) this.lights.splice(i, 1);
    }
    if (this.flameCones && this.flameCones.length) {
      for (let i = this.flameCones.length - 1; i >= 0; i--) {
        const fc = this.flameCones[i];
        fc.life -= dt;
        if (fc.life <= 0) this.flameCones.splice(i, 1);
      }
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  updatePhase(dt) {
    if (this.phase === 'prep' || this.phase === 'intermission') {
      this.phaseTime -= dt;
      if (this.extraction?.available) this.extraction.timeLeft = Math.max(0, this.phaseTime);
      if (this.phaseTime <= 0) {
        this.startWave(this.wave + 1);
      }
      return;
    }
    if (this.phase !== 'wave') return;
    this.phaseTime -= dt;
    if (this.bossRush) {
      this.updateBossRushRound(dt);
      return;
    }

    // Boss trigger around the halfway point of boss waves
    const bossId = this.getBossForWave(this.wave);
    if (this.mode === 'survivor' && bossId && !this.bossSpawned && this.phaseTime <= this.waveDuration * 0.7 && this.getAliveHumans().length > 0) {
      this.bossSpawned = true;
      this.spawnBoss(bossId);
    }

    // Horde spawner
    const pressure = this.getWavePressure(this.wave);
    const cap = Math.round(pressure.cap * (this.mode === 'zombie' ? 1 : this.difficulty.cap));
    const budget = pressure.budget * (this.mode === 'zombie' ? 1 : this.difficulty.spawn) * this.getMutatorSpawnRateMul();
    this.spawnCredit = Math.min(budget * 2.2, this.spawnCredit + budget * dt);
    if (this.spawnCredit >= 0.8 && this.zombies.length < cap && this.spawnTimer <= 0) {
      let spawned = 0;
      while (spawned < 3 && this.spawnCredit >= 0.8 && this.zombies.length < cap) {
        const chosen = this.pickZombieForSpawn();
        if (!chosen) break;
        this.spawnCredit -= chosen.spawnCost;
        this.spawnZombie(chosen.id);
        spawned++;
      }
      this.spawnTimer = rand(0.18, 0.48) * (1.08 - Math.min(0.4, this.wave * 0.045)) / this.getMutatorSpawnRateMul();
    }

    if (this.phaseTime <= 0) {
      this.waveCleared();
    }
  }

  pickZombieForSpawn() {
    const options = [];
    for (const def of Object.values(ZOMBIES)) {
      if (def.minWave > this.wave) continue;
      if (def.maxAlive && this.zombies.filter((z) => !z.dead && z.def?.id === def.id).length >= def.maxAlive) continue;
      if (def.supplyRunner && (this.mode !== 'survivor' || this.bossRush)) continue;
      if (def.screamer && (this.mode !== 'survivor' || this.bossRush)) continue;
      if (def.brute && (this.mode !== 'survivor' || this.bossRush)) continue;
      if (def.spitter && (this.mode !== 'survivor' || this.bossRush)) continue;
      const weight = def.weight * (1 + (this.wave - def.minWave) * def.growth);
      options.push({ id: def.id, def, weight, spawnCost: def.spawnCost });
    }
    if (!options.length) return null;
    const affordable = options.filter((o) => o.spawnCost <= this.spawnCredit + 0.001);
    if (!affordable.length) return null;
    return weightedPick(affordable, (o) => o.weight);
  }

  startWave(waveNum) {
    if (waveNum > NUMBER_OF_WAVES && !this.endless && !this.bossRush) return;
    if (this.bossRush && waveNum > BOSS_RUSH_ROUNDS.length) return;
    if (this.extraction) {
      this.extraction.available = false;
      this.extraction.timeLeft = 0;
    }
    this.wave = waveNum;
    this.phase = 'wave';
    this.waveDuration = (this.bossRush ? this.getBossRushRound(waveNum).time : this.getWaveLength(waveNum));
    if (this.bossRush) this.waveDuration *= this.getMutatorWaveLengthMul();
    this.phaseTime = this.waveDuration;
    this.spawnCredit = this.bossRush ? 0 : 4 + waveNum * 1.4;
    this.spawnTimer = 0.4 / this.getMutatorSpawnRateMul();
    this.waveDamage = 0;
    this.bossSpawned = false;
    this.flowDirty = true;
    if (this.bossRush) {
      const round = this.getBossRushRound(waveNum);
      const bossDef = BOSSES[round.bossId];
      const mod = BOSS_RUSH_MODIFIERS[round.modifier];
      this.bossRushRoundLogged = false;
      this.bossRushTimeout = false;
      this.bossRushRoundStart = this.time;
      this.bossRushSupportTimer = mod?.supportInterval ?? 6.5;
      this.audio.setIntensity(0.8);
      this.audio.waveStart();
      this.spawnBoss(round.bossId, round.modifier, { quiet: true });
      this.bossSpawned = true;
      const supportCount = round.support + (mod?.supportBonus || 0);
      if (supportCount > 0) this.spawnBossRushSupport(supportCount);
      this.hooks.banner?.(
        `ROUND ${waveNum} / ${BOSS_RUSH_ROUNDS.length}`,
        `${bossDef?.name || round.bossId} · ${mod?.name || round.modifier} — ${mod?.desc || ''} · ${this.waveDuration}s`,
        'boss'
      );
      const modNote = mod ? ` — ${mod.name}: ${mod.desc}` : '';
      this.hooks.notify?.(
        `Round ${waveNum}: ${bossDef?.name || round.bossId}${modNote}. Kill it within ${this.waveDuration}s!`,
        'red'
      );
      return;
    }
    this.audio.setIntensity(0.65 + waveNum * 0.04);
    this.audio.waveStart();
    if (this.mode === 'zombie') {
      // Every wave starts as the default Classic Zombie; unlocked classes can be chosen with C.
      this.spawnPlayerZombie(ZOMBIE_DEFAULT_CLASS);
      const newClasses = ZOMBIE_CLASS_ORDER.filter((id) => ZOMBIE_PLAYABLES[id].unlockWave === waveNum).map(
        (id) => (ZOMBIE_PLAYABLES[id].source === 'boss' ? BOSSES[id].name : ZOMBIES[id].name)
      );
      let sub = `Infect all ${this.humans.length} survivors before wave ${NUMBER_OF_WAVES} ends`;
      if (this.dailyCondition === 'classic_only') sub += ' · Daily: Classic only';
      else if (this.dailyCondition === 'no_evolutions') sub += ' · Daily: No evolutions';
      if (this.canPickZombieClass()) sub += ' · Press C to pick a class';
      if (newClasses.length) sub += ` · Unlocked: ${newClasses.join(', ')}`;
      this.hooks.banner?.(`WAVE ${waveNum} / ${NUMBER_OF_WAVES}`, sub, 'wave');
      const classNote = this.dailyCondition === 'classic_only' ? 'Classic only today.' : `Press C to change class.`;
      this.hooks.notify?.(`Wave ${waveNum} begun — you are a ${ZOMBIES[ZOMBIE_DEFAULT_CLASS].name}. ${classNote}`, 'red');
      return;
    }
    if (this.squadOrder !== 'follow') this.setSquadOrder('follow');
    const newThreats = Object.values(ZOMBIES)
      .filter((z) => z.minWave === waveNum)
      .map((z) => z.name);
    let sub = '';
    let title = `WAVE ${waveNum} / ${NUMBER_OF_WAVES}`;
    if (this.endless) {
      title = `ENDLESS WAVE ${waveNum}`;
      sub = `Hold out for ${this.waveDuration}s · Escalating pressure`;
      if (waveNum === 1) sub += ` · Perk draft every ${ENDLESS_PERK_INTERVAL} waves`;
      if (newThreats.length) sub += ` · New threats: ${newThreats.join(', ')}`;
      if (this.getBossForWave(waveNum)) sub += ' · Boss detected';
    } else if (waveNum === 1) {
      sub = `Hold out for ${this.waveDuration}s · New threats: ${newThreats.join(', ')}`;
    } else if (newThreats.length) {
      sub = `Hold out for ${this.waveDuration}s · New threats: ${newThreats.join(', ')}`;
    } else {
      sub = `Hold out for ${this.waveDuration}s`;
    }
    if (!this.endless && WAVE_BOSSES[waveNum]) sub += ' · Boss detected';
    const blackout = this.isBlackoutActive();
    if (blackout) sub += ' · BLACKOUT';
    this.hooks.banner?.(title, sub, 'wave');
    if (blackout) this.hooks.notify?.(`Blackout! Wave ${waveNum} — the lights are dead.`, 'red');
    else this.hooks.notify?.(`Wave ${waveNum} has begun!`, 'red');
    if (this.endless) {
      this.applyEndlessWeatherFront(waveNum);
      this.warnNextEndlessWeatherFront(waveNum);
      this.checkEndlessWaveMilestones(waveNum);
    }
  }

  endlessWeatherForecast(waveNum = this.wave) {
    if (!this.endless || this.roundOver) return null;
    const interval = Math.max(1, ENDLESS_WEATHER_INTERVAL);
    const startIdx = WEATHER_ORDER.indexOf(this.startingWeatherId || this.weatherId);
    const base = startIdx >= 0 ? startIdx : 0;
    const wave = Math.max(1, Math.floor(Number(waveNum) || this.wave || 1));
    const block = Math.floor((wave - 1) / interval);
    const nextId = WEATHER_ORDER[(base + block + 1) % WEATHER_ORDER.length];
    const def = WEATHERS[nextId];
    if (!def) return null;
    return {
      id: nextId,
      def,
      name: def.name,
      wavesRemaining: interval - ((wave - 1) % interval),
      nextWave: (block + 1) * interval + 1,
    };
  }

  warnNextEndlessWeatherFront(waveNum = this.wave) {
    if (!this.endless || this.roundOver) return false;
    const forecast = this.endlessWeatherForecast(waveNum);
    if (!forecast || forecast.wavesRemaining !== 1) return false;
    if (!['storm', 'snow', 'bloodmoon', 'sandstorm', 'hailstorm'].includes(forecast.id)) return false;
    const key = `${waveNum}:${forecast.id}`;
    if (this._endlessWeatherWarnKey === key) return false;
    this._endlessWeatherWarnKey = key;
    const messages = {
      storm: 'Storm front in 1 wave — lightning strikes incoming!',
      snow: 'Snow front in 1 wave — blizzard gusts incoming!',
      bloodmoon: 'Blood Moon front in 1 wave — the horde will frenzy!',
      sandstorm: 'Sandstorm front in 1 wave — dust walls incoming!',
      hailstorm: 'Hailstorm front in 1 wave — hail bursts incoming!',
    };
    this.hooks.notify?.(messages[forecast.id], 'teal');
    return true;
  }

  applyEndlessWeatherFront(waveNum) {
    if (!this.endless) return false;
    const block = Math.floor((Math.max(1, waveNum) - 1) / ENDLESS_WEATHER_INTERVAL);
    const startIdx = WEATHER_ORDER.indexOf(this.startingWeatherId || this.weatherId);
    const base = startIdx >= 0 ? startIdx : 0;
    const nextId = WEATHER_ORDER[(base + block) % WEATHER_ORDER.length];
    if (!WEATHERS[nextId] || nextId === this.weatherId) return false;
    this.weatherId = nextId;
    this.weather = WEATHERS[nextId];
    this.weatherTransition = {
      weatherId: nextId,
      id: nextId,
      name: this.weather.name,
      time: WEATHER_FRONT_TRANSITION_TIME,
      duration: WEATHER_FRONT_TRANSITION_TIME,
      seed: rand(0, 1000),
    };
    this.audio.setWeather?.(nextId);
    this.lightningTimer = this.weather.lightning ? rand(1.2, 3.4) : 0;
    this.lightningFlash = 0;
    this.lightningBolt = null;
    this.resetStormStrikes();
    this.resetBlizzard(true);
    this.resetDustWall(true);
    this.resetHailBurst(true);
    const def = this.weather;
    this.hooks.banner?.(`WEATHER FRONT: ${def.name.toUpperCase()}`, `${def.desc} — ${def.effectDesc}`, 'wave');
    this.hooks.notify?.(`Weather front: ${def.name} — ${def.effectDesc}`, 'teal');
    this.hooks.updateHud?.(this);
    return true;
  }

  endlessWeatherFrontSummary() {
    if (!this.endless) return [];
    const totalWaves = Math.max(0, Math.floor(Number(this.wave) || 0));
    if (totalWaves <= 0) return [];
    const interval = Math.max(1, ENDLESS_WEATHER_INTERVAL);
    const startIdx = WEATHER_ORDER.indexOf(this.startingWeatherId || this.weatherId);
    const base = startIdx >= 0 ? startIdx : 0;
    const byId = new Map();
    const fronts = [];
    for (let wave = 1; wave <= totalWaves; wave++) {
      const block = Math.floor((wave - 1) / interval);
      const id = WEATHER_ORDER[(base + block) % WEATHER_ORDER.length];
      const def = WEATHERS[id];
      if (!def) continue;
      let entry = byId.get(id);
      if (!entry) {
        entry = { id, name: def.name, waves: 0, share: 0 };
        byId.set(id, entry);
        fronts.push(entry);
      }
      entry.waves += 1;
    }
    const counted = fronts.reduce((sum, entry) => sum + entry.waves, 0);
    if (counted <= 0) return [];
    for (const entry of fronts) entry.share = entry.waves / counted;
    return fronts;
  }

  checkEndlessWaveMilestones(waveNum = this.wave) {
    if (!this.endless || this.roundOver) return [];
    const wave = Math.max(1, Math.floor(Number(waveNum) || 0));
    const awarded = [];
    for (const def of ENDLESS_WAVE_MILESTONES) {
      if (!def || wave < def.wave) continue;
      if (this.waveMilestones.some((entry) => entry.wave === def.wave)) continue;
      const entry = {
        wave: def.wave,
        points: Math.max(0, Math.round(Number(def.points) || 0)),
        scrap: Math.max(0, Math.round(Number(def.scrap) || 0)),
      };
      this.waveMilestones.push(entry);
      if (entry.points > 0) this.addPoints(entry.points, undefined, undefined, true);
      if (entry.scrap > 0 && this.profile) {
        this.profile.scrap = Math.max(0, Math.floor(Number(this.profile.scrap) || 0)) + entry.scrap;
        saveProfile(this.profile);
      }
      const bits = [];
      if (entry.points > 0) bits.push(`+${entry.points} points`);
      if (entry.scrap > 0) bits.push(`+${entry.scrap} banked scrap`);
      const rewardText = bits.join(' · ');
      this.audio.buy?.();
      this.hooks.notify?.(`Wave ${entry.wave} milestone reached: ${rewardText}`, 'gold');
      this.hooks.banner?.(`WAVE ${entry.wave} MILESTONE`, rewardText, 'clear');
      awarded.push(entry);
    }
    if (awarded.length) this.hooks.updateHud?.(this);
    return awarded;
  }

  waveCleared() {
    if (this.phase !== 'wave') return;
    this.resetCombo();
    if (this.mode === 'zombie') {
      this.clearZombies(true);
      this.pendingExplosions.length = 0;
      this.projectiles = [];
      this.stats.wavesSurvived = this.wave;
      this.audio.waveCleared();
      if (this.wave >= NUMBER_OF_WAVES) {
        const alive = this.getAliveHumans();
        this.endRound(alive.length === 0);
        return;
      }
      this.phase = 'intermission';
      this.phaseTime = INTERMISSION_TIME;
      this.audio.setIntensity(0.22);
      this.healSurvivorsBetweenWaves();
      this.spawnPlayerZombie(ZOMBIE_DEFAULT_CLASS);
      this.flowDirty = true;
      const left = this.getAliveHumans().length;
      this.hooks.banner?.(
        `WAVE ${this.wave} ENDED`,
        `${left} survivor${left === 1 ? '' : 's'} left · Next wave starts as a Classic Zombie — press C to choose`,
        'clear'
      );
      this.hooks.notify?.(
        `${left} survivor${left === 1 ? '' : 's'} still standing. Wave ${this.wave} is over.`,
        left > 0 ? 'red' : 'gold'
      );
      return;
    }
    if (this.bossRush) {
      this.logBossRushRound(true);
      this.clearZombies(true);
      this.pendingExplosions.length = 0;
      this.projectiles = this.projectiles.filter((p) => p.type === 'grenade');
      this.stats.wavesSurvived = this.wave;
      const bonus = 30 + this.wave * 10;
      this.addPoints(bonus, this.player.x, this.player.y - 20, true);
      this.audio.waveCleared();
      if (this.wave >= BOSS_RUSH_ROUNDS.length) {
        this.endRound(true);
        return;
      }
      this.phase = 'intermission';
      this.phaseTime = INTERMISSION_TIME;
      this.audio.setIntensity(0.3);
      this.reviveSquad();
      this.flowDirty = true;
      const next = this.getBossRushRound(this.wave + 1);
      const nextBoss = BOSSES[next.bossId];
      const nextMod = BOSS_RUSH_MODIFIERS[next.modifier];
      this.hooks.banner?.(
        `ROUND ${this.wave} CLEARED`,
        `+${bonus} bonus points · Next: ${nextBoss?.name || next.bossId} · ${nextMod?.name || next.modifier}`,
        'clear'
      );
      this.hooks.notify?.(
        `Round ${this.wave} cleared! +${bonus} points. Next round in ${INTERMISSION_TIME}s.`,
        'gold'
      );
      return;
    }
    const bossLeft = this.activeBoss && !this.activeBoss.dead ? this.activeBoss.name : null;
    this.clearZombies(true);
    if (bossLeft) {
      this.hooks.notify?.(`${bossLeft} retreats into the dark... for now.`, 'red');
    }
    this.pendingExplosions.length = 0;
    this.projectiles = this.projectiles.filter((p) => p.type === 'grenade');
    this.stats.wavesSurvived = this.wave;
    if ((this.waveDamage || 0) <= 0) {
      this.recordBounty('cleanWave', 1);
      if (this.weatherId === 'fog') this.recordBounty('fogCleanWave', 1);
    }
    if (this.humans.every((h) => h.alive)) this.recordBounty('squadSurvives', 1);
    const bonus = 8 + (this.wave - 1) * 2;
    this.addPoints(bonus, this.player.x, this.player.y - 20, true);
    this.audio.waveCleared();
    let perkDraft = null;
    if (this.endless && this.wave % ENDLESS_PERK_INTERVAL === 0) {
      perkDraft = this.rollEndlessPerkDraft();
    }

    if (!this.endless && this.wave >= NUMBER_OF_WAVES) {
      const alive = this.getAliveHumans();
      this.endRound(alive.length > 0);
      return;
    }
    this.phase = 'intermission';
    this.phaseTime = INTERMISSION_TIME;
    this.audio.setIntensity(0.22);
    this.reviveSquad();
    this.flowDirty = true;
    if (this.endless) {
      this.beginExtractionWindow();
      const extractText = this.extraction.available ? ' · Extraction ready (+20% XP)' : '';
      const perkText = perkDraft
        ? ` · Perk draft ready — choose your reward`
        : ` · Endless continues — next perk draft after wave ${Math.ceil((this.wave + 1) / ENDLESS_PERK_INTERVAL) * ENDLESS_PERK_INTERVAL}`;
      this.hooks.banner?.(
        `ENDLESS WAVE ${this.wave} SURVIVED`,
        `+${bonus} bonus points${perkText}${extractText}`,
        'clear'
      );
      this.hooks.notify?.(
        `${perkDraft ? `Wave ${this.wave} cleared! +${bonus} points · Choose one of three survivor perks` : `Wave ${this.wave} cleared! +${bonus} points`}${extractText}`,
        'gold'
      );
      if (perkDraft) {
        if (this.hooks.openPerkDraft) this.hooks.openPerkDraft(this);
        else this.resolveEndlessPerkDraft(perkDraft.options[0]);
      }
      this.checkEndlessWaveMilestones(this.wave);
    } else {
      this.hooks.banner?.(
        `WAVE ${this.wave} SURVIVED`,
        `+${bonus} bonus points · Catch your breath, re-arm, and repair`,
        'clear'
      );
      this.hooks.notify?.(`Wave ${this.wave} cleared! +${bonus} points`, 'gold');
    }
  }

  skipPhase() {
    if (this.roundOver) return;
    if ((this.phase === 'prep' || this.phase === 'intermission') && this.phaseTime > 0.6) {
      this.phaseTime = 0.02;
      this.audio.uiClick();
    }
  }

  beginExtractionWindow() {
    if (!this.endless || this.bossRush || this.mode !== 'survivor') return false;
    if (this.wave < ENDLESS_EXTRACTION_MIN_WAVE) return false;
    this.extraction.available = true;
    this.extraction.wave = this.wave;
    this.extraction.timeLeft = Math.max(0, this.phaseTime);
    return true;
  }

  pollExtractionChoice() {
    if (!this.endless || this.roundOver || this.phase !== 'intermission' || !this.extraction?.available) return false;
    for (let i = 0; i < this.players.length; i++) {
      const pl = this.players[i];
      if (!pl || !pl.alive) continue;
      if (this.input.wasPressed('interact', i)) return this.confirmExtraction();
    }
    return false;
  }

  confirmExtraction() {
    if (!this.endless || this.roundOver || this.phase !== 'intermission' || !this.extraction?.available) return false;
    if (this.extraction.wave < ENDLESS_EXTRACTION_MIN_WAVE) return false;
    this.extracted = true;
    this.extraction.available = false;
    this.hooks.notify?.('Extraction confirmed — helicopter inbound!', 'gold');
    this.endRound(true);
    return true;
  }

  clearZombies(withFade = false) {
    for (const z of this.zombies) {
      if (withFade && Math.random() < 0.5) {
        this.spawnMist(z.x, z.y, z.radius);
      }
    }
    this.zombies = [];
    this.activeBoss = null;
    this.spawnCredit = 0;
    if (this.mode === 'zombie') {
      this.zombiePlayer = null;
      this.playerZombieDead = false;
    }
  }

  reviveSquad() {
    const hardcore = this.hasMutator('hardcore');
    for (const pl of this.players) pl.reviveChannel = null;
    for (const h of this.humans) {
      if (h.bleedTimer || h.bleedMax) {
        h.bleedTimer = 0;
        h.bleedMax = 0;
      }
    }
    const wasDead = [];
    for (const h of this.humans) {
      const wasDown = !h.alive;
      if (wasDown) wasDead.push(h);
      if (wasDown && hardcore) continue;
      h.alive = true;
      h.status = 'alive';
      h.slowTimer = 0;
      h.attackCd = 0.4;
      h.turnTimer = 0;
      h.invuln = h.isPlayer ? 1.2 : 0;
      if (wasDown) {
        const taken = this.humans.filter((o) => o !== h && o.alive).map((o) => ({ x: o.x, y: o.y }));
        const spot = this.findSquadSpot(this.map.playerSpawn.x, this.map.playerSpawn.y, h.radius, taken) || {
          x: this.map.playerSpawn.x,
          y: this.map.playerSpawn.y,
        };
        h.x = spot.x;
        h.y = spot.y;
        h.hp = Math.round(h.hpMax * 0.62);
      } else {
        h.hp = Math.min(h.hpMax, h.hp + Math.round(h.hpMax * 0.22));
      }
    }
    for (const h of this.humans) {
      if (h.isPlayer) {
        h.healChannel = null;
        h.boardChannel = null;
        h.prompt = null;
        h.highlightSlot = null;
        h.nearSupply = null;
        h.progressUI = null;
      }
    }
    this.healChannel = null;
    this.boardChannel = null;
    if (wasDead.length) {
      this.hooks.notify?.(
        hardcore ? 'Hardcore: downed squadmates stay down.' : 'The squad patches up. Reinforcements arrive by next wave.',
        'teal'
      );
    }
  }

  // ---------- Co-op bleed-out & revive ----------
  playerLabel(p) {
    if (!p) return 'Player';
    return p.playerIndex === 1 ? 'Player 2' : 'Player 1';
  }

  getBleedingTeammate(p) {
    if (!this.coop || this.mode !== 'survivor') return null;
    for (const pl of this.players) {
      if (pl !== p && !pl.alive && pl.status === 'bleeding') return pl;
    }
    return null;
  }

  beginCoopBleedOut(h) {
    h.status = 'bleeding';
    h.bleedMax = COOP_BLEEDOUT_TIME;
    h.bleedTimer = COOP_BLEEDOUT_TIME;
    h.reviveChannel = null;
    h.slowTimer = 0;
    h.hurtTimer = 0;
    this.audio.hurt?.();
    this.shake = Math.min(18, this.shake + 8);
    const label = this.playerLabel(h);
    const other = this.players.find((pl) => pl !== h);
    const otherLabel = this.playerLabel(other);
    this.hooks.banner?.(`${label.toUpperCase()} DOWN`, `Bleed-out — revive within ${COOP_BLEEDOUT_TIME}s`, 'defeat');
    this.hooks.notify?.(`${label} is down! ${otherLabel}: hold interact nearby to revive (${COOP_BLEEDOUT_TIME}s).`, 'red');
    this.pushFeedEvent(`${label} downed`, 'downed');
  }

  updateCoopBleedOut(dt) {
    if (!this.coop || this.mode !== 'survivor') return;
    for (const h of this.humans) {
      if (!h.isPlayer || h.alive || h.status !== 'bleeding') continue;
      h.bleedTimer = Math.max(0, h.bleedTimer - dt);
      if (h.bleedTimer <= 0) this.finishCoopBleedOut(h);
    }
  }

  finishCoopBleedOut(h) {
    if (!h || h.alive || h.status !== 'bleeding') return;
    h.status = 'turned';
    h.bleedTimer = 0;
    h.bleedMax = 0;
    h.reviveChannel = null;
    for (const pl of this.players) {
      if (pl.reviveChannel && pl.reviveChannel.target === h) pl.reviveChannel = null;
    }
    this.audio.zombieDie('classic');
    const msg = h.playerIndex === 1 ? 'Player 2 was turned! Your squad fights on.' : 'You were turned! Spectating your squad...';
    this.hooks.notify?.(msg, 'red');
    this.spawnTurnedHumanZombie(h);
    this.shake = Math.min(18, this.shake + 9);
  }

  completeCoopRevive(reviver, target) {
    if (!target || target.alive || target.status !== 'bleeding') return false;
    target.alive = true;
    target.status = 'alive';
    target.bleedTimer = 0;
    target.bleedMax = 0;
    target.hp = Math.max(1, Math.round(target.hpMax * COOP_REVIVE_HP));
    target.invuln = COOP_REVIVE_INVULN;
    target.slowTimer = 0;
    target.hurtTimer = 99;
    target.attackCd = 0.4;
    target.healChannel = null;
    target.boardChannel = null;
    target.reviveChannel = null;
    target.prompt = null;
    target.highlightSlot = null;
    target.nearSupply = null;
    target.progressUI = null;
    this.audio.heal?.();
    this.spawnHealSparkles(target.x, target.y);
    this.addFloating(target.x, target.y - 26, 'REVIVED', '#6de39c', true);
    const targetLabel = this.playerLabel(target);
    this.hooks.banner?.('REVIVED', `${targetLabel} is back on their feet`, 'clear');
    this.hooks.notify?.(`${this.playerLabel(reviver)} revived ${targetLabel}!`, 'teal');
    this.pushFeedEvent(`${targetLabel} revived by ${this.playerLabel(reviver)}`, 'revived');
    this.stats.coopRevives = (this.stats.coopRevives || 0) + 1;
    return true;
  }

  // ---------- Emergency airdrops ----------
  isAirdropMode() {
    return this.mode === 'survivor' && !this.bossRush;
  }

  getMaxAirdropsForWave(wave) {
    if (!this.isAirdropMode()) return 0;
    if (this.endless) return Math.min(AIRDROP_MAX_CAP, AIRDROP_MAX_PER_RUN + Math.floor((Math.max(1, wave || 1) - 1) / 4));
    return AIRDROP_MAX_PER_RUN;
  }

  getMaxAirdrops() {
    return this.getMaxAirdropsForWave(this.wave);
  }

  getNextAirdropWave() {
    if (!this.isAirdropMode() || !this.endless) return null;
    const used = this.airdrop?.dropsUsed || 0;
    if (used >= AIRDROP_MAX_CAP) return null;
    return Math.max((this.wave || 1) + 1, used * 4 - 3);
  }

  buildAirdropZones() {
    const zones = [];
    this.airdropZones = zones;
    if (!this.isAirdropMode()) return;
    const { cols, rows, tiles, solid, floorKind, crate, supplies, playerSpawn } = this.map;
    const train = this.map.train || null;
    const lane = this.map.lane || null;
    const water = this.map.water || null;
    const inRect = (x, y, r) => !!r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
    const candidates = [];
    for (let gy = 2; gy < rows - 2; gy++) {
      for (let gx = 2; gx < cols - 2; gx++) {
        const idx = gy * cols + gx;
        if (solid[idx]) continue;
        const ch = tiles[idx];
        if (ch === '#' || ch === 'D') continue;
        const fk = floorKind[idx];
        if (fk !== '.' && fk !== ',') continue;
        let ok = true;
        for (let oy = -1; oy <= 1 && ok; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = gx + ox;
            const ny = gy + oy;
            const ni = ny * cols + nx;
            if (solid[ni] || tiles[ni] === '#' || tiles[ni] === 'D') {
              ok = false;
              break;
            }
            const nfk = floorKind[ni];
            if (nfk !== '.' && nfk !== ',') {
              ok = false;
              break;
            }
            if (inRect(nx, ny, train) || inRect(nx, ny, lane) || inRect(nx, ny, water)) {
              ok = false;
              break;
            }
          }
        }
        if (!ok) continue;
        if (Math.abs(gx - crate.gx) <= 2 && Math.abs(gy - crate.gy) <= 2) continue;
        if (supplies.some((sp) => Math.abs(gx - sp.gx) <= 2 && Math.abs(gy - sp.gy) <= 2)) continue;
        if (Math.abs(gx - playerSpawn.gx) <= 2 && Math.abs(gy - playerSpawn.gy) <= 2) continue;
        candidates.push({ gx, gy, x: gx * TILE + TILE / 2, y: gy * TILE + TILE / 2 });
      }
    }
    if (!candidates.length) {
      for (let gy = 1; gy < rows - 1; gy++) {
        for (let gx = 1; gx < cols - 1; gx++) {
          const idx = gy * cols + gx;
          if (solid[idx] || tiles[idx] === '#' || tiles[idx] === 'D') continue;
          if (inRect(gx, gy, train) || inRect(gx, gy, lane) || inRect(gx, gy, water)) continue;
          candidates.push({ gx, gy, x: gx * TILE + TILE / 2, y: gy * TILE + TILE / 2 });
        }
      }
    }
    if (!candidates.length) return;
    const spawn = playerSpawn;
    let first = candidates[0];
    let bestD = -1;
    for (const c of candidates) {
      const d = dist2(c.x, c.y, spawn.x, spawn.y);
      if (d > bestD) {
        bestD = d;
        first = c;
      }
    }
    zones.push(first);
    const maxZones = 6;
    const minSep = 12 * TILE;
    while (zones.length < maxZones) {
      let best = null;
      let bestScore = -1;
      for (const c of candidates) {
        let minD = Infinity;
        for (const z of zones) minD = Math.min(minD, dist2(c.x, c.y, z.x, z.y));
        if (minD > bestScore) {
          bestScore = minD;
          best = c;
        }
      }
      if (!best || bestScore < minSep * minSep) break;
      zones.push(best);
    }
  }

  chooseAirdropZone() {
    const zones = this.airdropZones || [];
    if (!zones.length) return null;
    const humans = this.getAliveHumans();
    let best = null;
    let bestScore = -1;
    for (const z of zones) {
      let minD = Infinity;
      for (const h of humans) minD = Math.min(minD, dist2(z.x, z.y, h.x, h.y));
      if (!humans.length) minD = 100000 + Math.random() * 1000;
      let score = minD * (0.85 + Math.random() * 0.3);
      if (this.airdrop && this.airdrop.lastZone === z) score *= 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = z;
      }
    }
    return best || pick(zones);
  }

  finishAirdropState() {
    const a = this.airdrop;
    if (!a) return;
    a.state = 'idle';
    a.zone = null;
    a.timer = AIRDROP_INTERVAL;
    a.telegraph = 0;
    a.totalTelegraph = AIRDROP_TELEGRAPH;
    a.crateLife = 0;
    a.smokeAccum = 0;
  }

  spawnAirdropSmoke(zone) {
    if (!zone) return;
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = rand(2, 18);
      this.addParticle({
        kind: 'smoke',
        x: zone.x + Math.cos(a) * d,
        y: zone.y + Math.sin(a) * d,
        vx: rand(-6, 14),
        vy: rand(-30, -12),
        life: rand(0.45, 0.85),
        maxLife: 0.85,
        size: rand(9, 16),
        color: Math.random() < 0.5 ? 'rgba(255,120,60,0.42)' : 'rgba(205,80,50,0.34)',
        drag: 1.3,
      });
    }
    if (Math.random() < 0.35) {
      this.addParticle({
        kind: 'rect',
        x: zone.x + rand(-8, 8),
        y: zone.y + rand(-8, 8),
        vx: rand(-18, 18),
        vy: rand(-42, -18),
        life: rand(0.25, 0.5),
        maxLife: 0.5,
        size: rand(1.6, 2.6),
        color: '#ffb066',
        drag: 1.4,
      });
    }
  }

  beginAirdrop() {
    if (!this.isAirdropMode()) return false;
    const zone = this.chooseAirdropZone();
    if (!zone) return false;
    const a = this.airdrop;
    a.state = 'incoming';
    a.zone = zone;
    a.lastZone = zone;
    a.telegraph = AIRDROP_TELEGRAPH;
    a.totalTelegraph = AIRDROP_TELEGRAPH;
    a.crateLife = 0;
    a.smokeAccum = 0;
    a.dropsUsed++;
    this.spawnAirdropSmoke(zone);
    this.hooks.notify?.('Emergency airdrop inbound — follow the smoke flare!', 'gold');
    this.pushFeedEvent('Airdrop called: supply inbound', 'airdrop');
    this.audio.uiClick?.();
    return true;
  }

  landAirdrop() {
    const a = this.airdrop;
    if (!a || !a.zone) {
      this.finishAirdropState();
      return;
    }
    const { x, y } = a.zone;
    a.state = 'landed';
    a.telegraph = 0;
    a.crateLife = AIRDROP_CRATE_LIFE;
    a.crateMaxLife = AIRDROP_CRATE_LIFE;
    this.spawnMist(x, y, 20);
    for (let k = 0; k < 3; k++) {
      this.addParticle({
        kind: 'ring',
        x,
        y,
        vx: 0,
        vy: 0,
        r: 18 + k * 15,
        life: 0.55,
        maxLife: 0.55,
        size: 2,
        color: 'rgba(255,200,120,0.55)',
        drag: 0,
      });
    }
    this.shake = Math.min(16, (this.shake || 0) + 6);
    this.triggerAirdropNoise(x, y, AIRDROP_LURE_TIME, AIRDROP_LURE_RADIUS);
    this.hooks.notify?.('Emergency airdrop landed — nearby zombies heard it!', 'red');
    this.audio.pickup?.();
  }

  triggerAirdropNoise(x, y, time = AIRDROP_LURE_TIME, radius = AIRDROP_LURE_RADIUS) {
    this.airdropNoise = { x, y, timer: time, radius };
  }

  updateAirdrop(dt) {
    if (!this.isAirdropMode() || this.roundOver) return;
    const a = this.airdrop;
    if (!a) return;
    if (this.airdropNoise) {
      this.airdropNoise.timer -= dt;
      if (this.airdropNoise.timer <= 0) this.airdropNoise = null;
    }
    if (a.state === 'idle') {
      if (a.dropsUsed >= this.getMaxAirdrops()) return;
      if (this.phase !== 'wave') return;
      a.timer -= dt;
      if (a.timer <= 0) this.beginAirdrop();
      return;
    }
    if (a.state === 'incoming') {
      if (!a.zone) {
        this.finishAirdropState();
        return;
      }
      a.telegraph -= dt;
      a.smokeAccum += dt;
      if (a.smokeAccum >= 0.16) {
        a.smokeAccum = 0;
        this.spawnAirdropSmoke(a.zone);
      }
      if (a.telegraph <= 0) this.landAirdrop();
      return;
    }
    if (a.state === 'landed') {
      a.crateLife -= dt;
      if (a.crateLife <= 0) {
        this.hooks.notify?.('Unclaimed emergency airdrop was lost.', 'red');
        this.finishAirdropState();
      }
    }
  }

  openAirdrop(i = 0) {
    const p = this.players[i] || this.player;
    if (!p || !p.alive) return false;
    const a = this.airdrop;
    if (!a || a.state !== 'landed' || !a.zone) return false;
    if (dist2(p.x, p.y, a.zone.x, a.zone.y) > AIRDROP_USE_RADIUS * AIRDROP_USE_RADIUS) return false;
    const { x, y } = a.zone;
    const trinketIds = Object.keys(TRINKETS);
    const trinketId = trinketIds.length ? pick(trinketIds) : null;
    const trinketDef = trinketId ? TRINKETS[trinketId] : null;
    const airdropPoints = Math.max(1, Math.round(AIRDROP_POINTS * (p.mult.cachePointsMul || 1)));
    this.addPoints(airdropPoints, x, y - 28, false);
    this.maybeLuckySparkle(x, y - 12, p);
    for (const pl of this.players) {
      if (!pl.alive) continue;
      pl.boards = (pl.boards || 0) + AIRDROP_BOARDS;
      for (const type of Object.keys(pl.ammoReserves || {})) {
        const cap = this.maxReserve(type, pl);
        if (cap <= 0) continue;
        const add = Math.max(1, Math.round(cap * AIRDROP_AMMO_FRAC));
        pl.ammoReserves[type] = Math.min(cap, (pl.ammoReserves[type] || 0) + add);
      }
    }
    if (trinketId) {
      const pk = this.spawnPickup(x + 30, y + 22, `trinket_${trinketId}`);
      if (pk) {
        pk.life = AIRDROP_TRINKET_PICKUP_LIFE;
        pk.maxLife = AIRDROP_TRINKET_PICKUP_LIFE;
      }
    }
    this.stats.airdropsOpened = (this.stats.airdropsOpened || 0) + 1;
    this.airdropLog.push({
      wave: Math.max(1, this.wave),
      points: airdropPoints,
      boards: AIRDROP_BOARDS,
      trinketId,
      trinketName: trinketDef?.name || 'Trinket',
    });
    this.triggerAirdropNoise(x, y, AIRDROP_OPEN_LURE_TIME, AIRDROP_LURE_RADIUS);
    this.addFloating(x, y - 38, 'AIRDROP OPEN', '#ffd678', true);
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2;
      this.addParticle({
        kind: 'rect',
        x: x + Math.cos(a) * rand(4, 18),
        y: y + Math.sin(a) * rand(4, 18),
        vx: Math.cos(a) * rand(20, 60),
        vy: Math.sin(a) * rand(20, 60) - 20,
        life: rand(0.35, 0.65),
        maxLife: 0.65,
        size: rand(1.8, 3),
        color: '#ffd678',
        drag: 1.6,
      });
    }
    this.hooks.notify?.(
      `Airdrop opened: +${airdropPoints} points, +${AIRDROP_BOARDS} boards, ammo and a ${trinketDef?.name || 'trinket'} pickup!`,
      'gold'
    );
    this.audio.pickup?.();
    this.finishAirdropState();
    return true;
  }

  // ---------- Aim & prompt ----------
  updateAimAndReticle(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    const input = this.input;
    const info = input.getAimInfo(i);
    p.reticleHot = false;
    if (info.type === 'mouse') {
      const m = this.renderer.worldFromScreen(info.x, info.y, this.camera);
      p.mouseWorld = m;
      if (p.alive) {
        p.aimAngle = Math.atan2(m.y - p.y, m.x - p.x);
        for (const zb of this.zombies) {
          if (zb.dead) continue;
          if (dist2(m.x, m.y, zb.x, zb.y) < (zb.radius + 14) * (zb.radius + 14)) {
            p.reticleHot = true;
            break;
          }
        }
      }
      p.aimTarget = null;
      return;
    }
    if (info.type === 'stick') {
      let desired = info.angle;
      let target = null;
      if (this.settings.aimAssist) {
        target = this.findAimAssistTarget(p, desired, 0.5, 480);
        if (target) desired = Math.atan2(target.y - p.y, target.x - p.x);
      }
      if (p.alive) p.aimAngle = approachAngle(p.aimAngle, desired, 0.42);
      p.aimTarget = target;
      return;
    }
    if (info.type === 'touch') {
      const t = info.touch;
      const mag = Math.hypot(t.aimX, t.aimY);
      let desired = p.aimAngle;
      let target = null;
      const assist = this.settings.aimAssist;
      if (mag > 0.18) {
        desired = Math.atan2(t.aimY, t.aimX);
        if (assist) {
          target = this.findAimAssistTarget(p, desired, 0.72, 470);
          if (target) desired = Math.atan2(target.y - p.y, target.x - p.x);
        }
        t.aimDir = desired;
      } else if (t.aimActive) {
        // Holding aim stick near center: snap to nearest target if assist is on.
        if (assist) {
          target = this.findNearestZombie(p.x, p.y, 430);
          if (target) desired = Math.atan2(target.y - p.y, target.x - p.x);
          else desired = t.aimDir || p.aimAngle;
        } else {
          desired = t.aimDir || p.aimAngle;
        }
      } else {
        p.aimTarget = null;
        return;
      }
      if (p.alive) {
        p.aimAngle = approachAngle(p.aimAngle, desired, 16 * 0.016 + 0.25);
      }
      p.aimTarget = target;
      return;
    }
    // Auto-aim: P2 keyboard layout, or an idle stick/touch aim.
    if (!p.alive) {
      p.aimTarget = null;
      return;
    }
    let target = this.findNearestZombie(p.x, p.y, 520);
    let desired = p.aimAngle;
    if (target) {
      desired = Math.atan2(target.y - p.y, target.x - p.x);
    } else {
      const mv = input.getMoveVector(i);
      if (mv.len > 0.1) desired = Math.atan2(mv.y, mv.x);
    }
    p.aimAngle = approachAngle(p.aimAngle, desired, 0.5);
    p.aimTarget = target;
  }

  findAimAssistTarget(from, angle, maxCone, maxRange) {
    let best = null;
    let bestScore = Infinity;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const dx = z.x - from.x;
      const dy = z.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d > maxRange) continue;
      const a = Math.atan2(dy, dx);
      const diff = Math.abs(angleDiff(a, angle));
      if (diff > maxCone) continue;
      const score = diff * 190 + d * 0.35;
      if (score < bestScore) {
        bestScore = score;
        best = z;
      }
    }
    return best;
  }

  findNearestZombie(x, y, maxRange) {
    let best = null;
    let bestD = maxRange * maxRange;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = dist2(x, y, z.x, z.y);
      if (d < bestD) {
        bestD = d;
        best = z;
      }
    }
    return best;
  }

  promptKey(i, base) {
    if (this.input.usesGamepad?.(i)) return 'A';
    if (i === 1) return '/';
    return base;
  }

  scanInteractions(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    p.prompt = null;
    p.highlightSlot = null;
    p.nearSupply = null;
    if (this.roundOver || !p.alive) return;

    // 0. Co-op downed teammate revive (highest priority)
    if (this.coop && this.mode === 'survivor') {
      const mate = this.getBleedingTeammate(p);
      if (mate && dist2(p.x, p.y, mate.x, mate.y) <= COOP_REVIVE_RADIUS * COOP_REVIVE_RADIUS) {
        const holdKey = this.input.usesGamepad?.(i) ? 'HOLD A' : i === 0 ? 'HOLD E' : 'HOLD /';
        const ch = p.reviveChannel && p.reviveChannel.target === mate ? p.reviveChannel : null;
        p.prompt = {
          key: holdKey,
          text: `Revive ${this.playerLabel(mate)}`,
          sub: `${Math.ceil(mate.bleedTimer)}s left · hold to revive`,
          tone: 'red',
          progress: ch ? clamp(1 - ch.timeLeft / ch.total, 0, 1) : 0,
        };
        return;
      }
    }

    // Airdrop crate (priority over nearby world interactables)
    const ad = this.airdrop;
    if (
      ad &&
      ad.state === 'landed' &&
      ad.zone &&
      dist2(p.x, p.y, ad.zone.x, ad.zone.y) <= AIRDROP_USE_RADIUS * AIRDROP_USE_RADIUS
    ) {
      p.prompt = {
        key: this.promptKey(i, 'E'),
        text: 'Open emergency airdrop',
        sub: 'Points · ammo · boards · trinket pickup',
        tone: 'gold',
      };
      if (this.input.wasPressed('interact', i)) this.openAirdrop(i);
      return;
    }

    // 1. Crate
    const crate = this.map.crate;
    if (dist2(p.x, p.y, crate.x, crate.y) <= SHOP_RADIUS * SHOP_RADIUS) {
      p.prompt = {
        key: this.promptKey(i, 'B'),
        text: 'Arsenal Crate',
        sub: `Open shop · ${this.points} points available`,
        tone: 'cyan',
      };
      if (this.input.wasPressed('shop', i)) {
        if (this.canOpenShopFor(i)) this.hooks.openShop?.(this, i);
      }
      return;
    }

    // 2. Nearest barricade slot
    let nearSlot = null;
    let nearSlotD = 1e9;
    for (const slot of this.map.slots) {
      const d = dist2(p.x, p.y, slot.x, slot.y);
      if (d < SLOT_USE_RADIUS * SLOT_USE_RADIUS && d < nearSlotD) {
        nearSlotD = d;
        nearSlot = slot;
      }
    }
    if (nearSlot) {
      p.highlightSlot = nearSlot;
      const layers = nearSlot.boards.length;
      const top = layers ? nearSlot.boards[layers - 1] : null;
      const damaged = top && top.hp < top.max - 0.5;
      const useKey = this.promptKey(i, 'E');
      if (layers < MAX_BARRICADE_LAYERS && p.boards > 0) {
        p.prompt = {
          key: useKey,
          text: `Board up doorway (${layers}/${MAX_BARRICADE_LAYERS})`,
          sub: `Boards left: ${p.boards}`,
          tone: 'gold',
        };
      } else if (damaged) {
        p.prompt = {
          key: i === 0 ? 'HOLD E' : this.input.usesGamepad?.(i) ? 'HOLD A' : 'HOLD /',
          text: 'Repair barricade',
          sub: `${Math.ceil(top.hp)} / ${top.max} HP`,
          tone: 'gold',
          progress: top.hp / top.max,
        };
      } else if (layers < MAX_BARRICADE_LAYERS) {
        p.prompt = {
          key: '!',
          text: 'No boards left',
          sub: 'Buy a Board Pack at the Arsenal Crate',
          tone: 'red',
        };
      } else {
        p.prompt = {
          key: 'OK',
          text: 'Barricade fully reinforced',
          sub: `${layers} / ${MAX_BARRICADE_LAYERS} layers`,
          tone: 'teal',
        };
      }
      return;
    }

    // 3. Supply cache
    for (const s of this.map.supplies) {
      if (s.usedWave === this.wave) continue;
      if (dist2(p.x, p.y, s.x, s.y) < SUPPLY_RADIUS * SUPPLY_RADIUS) {
        const labels = { boards: '3 wooden boards', med: '1 medical charge', ammo: 'ammunition', food: '1 food ration' };
        if (this.getMutatorScarcityMul() !== 1) {
          const scarceBoards = Math.max(1, Math.round(3 * this.getMutatorScarcityMul()));
          labels.boards = `${scarceBoards} wooden board${scarceBoards === 1 ? '' : 's'}`;
        }
        p.prompt = {
          key: this.promptKey(i, 'E'),
          text: 'Search supply cache',
          sub: `Contains: ${labels[s.type] || 'supplies'}`,
          tone: 'gold',
        };
        p.nearSupply = s;
        break;
      }
    }
  }

  updateProgressUI() {
    for (const p of this.players) {
      p.progressUI = null;
      if (p.healChannel) {
        const c = p.healChannel;
        p.progressUI = {
          label: c.type === 'med' ? 'Applying medkit...' : 'Eating rations...',
          progress: clamp(1 - c.timeLeft / c.total, 0, 1),
        };
      }
      if (p.boardChannel) {
        const c = p.boardChannel;
        p.progressUI = { label: 'Boarding up doorway...', progress: clamp(1 - c.timeLeft / c.total, 0, 1) };
      }
      if (p.reviveChannel) {
        const c = p.reviveChannel;
        p.progressUI = {
          label: `Reviving ${this.playerLabel(c.target)}...`,
          progress: clamp(1 - c.timeLeft / c.total, 0, 1),
        };
      }
    }
    if (!this.players.length) {
      this._legacy.progressUI = null;
    }
  }

  // ---------- Player update ----------
  updatePlayer(dt, i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    const input = this.input;
    const touch = input.getTouchState(i);
    touch.fireHeld = touch.fireHeld || false;

    if (!p.alive) {
      p.healChannel = null;
      p.boardChannel = null;
      p.reviveChannel = null;
      return;
    }

    p.invuln = Math.max(0, p.invuln - dt);
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.shoveCd = Math.max(0, p.shoveCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.flamePatchCd = Math.max(0, (p.flamePatchCd || 0) - dt);
    p.slowTimer = Math.max(0, p.slowTimer - dt);
    p.hurtTimer += dt;
    if (p.swingAnim > 0) p.swingAnim = Math.max(0, p.swingAnim - dt);
    if (p.melee?.chainsaw) {
      if ((p.chainsawCooldown || 0) > 0) {
        p.chainsawCooldown = Math.max(0, p.chainsawCooldown - dt);
        const cdMax = p.chainsawCooldownMax || p.melee.chainsawCooldown || 2.2;
        p.chainsawHeat = Math.max(0, Math.min(1, p.chainsawCooldown / cdMax) * (p.melee.heatMax || 100));
        if (p.chainsawCooldown <= 0) p.chainsawHeat = 0;
      } else if ((p.chainsawHeat || 0) > 0) {
        p.chainsawCoolTimer = (p.chainsawCoolTimer || 0) + dt;
        if (p.chainsawCoolTimer >= (p.melee.heatCoolDelay ?? 0.5)) {
          p.chainsawHeat = Math.max(0, p.chainsawHeat - (p.melee.heatCoolPerSec ?? 40) * dt);
        }
      } else {
        p.chainsawCoolTimer = 0;
      }
      p.chainsawRev = Math.max(0, (p.chainsawRev || 0) - dt);
    } else if (p.chainsawHeat || p.chainsawCooldown || p.chainsawRev) {
      p.chainsawHeat = 0;
      p.chainsawCooldown = 0;
      p.chainsawCoolTimer = 0;
      p.chainsawRev = 0;
    }

    // Regeneration trinket
    if (p.mult.regen > 0 && p.hurtTimer > 4 && p.hp < p.hpMax) {
      p.hp = Math.min(p.hpMax, p.hp + p.mult.regen * dt);
    }

    // Movement
    const move = input.getMoveVector(i);
    p.moving = move.len > 0.08;
    let speed = HUMAN_SPEED * p.mult.speedMul * (this.endless ? this.getEndlessSpeedMul() : 1);
    if (p.slowTimer > 0) speed *= 0.7;
    speed *= this.hailSlowFactor(p);
    if (p.healChannel) speed *= 0.55;
    if (p.boardChannel) speed *= 0.4;
    if (p.reviveChannel) speed *= 0.55;
    let mvx = move.x;
    let mvy = move.y;

    if (input.wasPressed('dash', i) && p.dashCd <= 0) {
      let dx = move.x;
      let dy = move.y;
      if (Math.hypot(dx, dy) < 0.1) {
        dx = Math.cos(p.aimAngle);
        dy = Math.sin(p.aimAngle);
      }
      const len = Math.hypot(dx, dy) || 1;
      p.dashTime = DASH_TIME;
      p.dashDirX = dx / len;
      p.dashDirY = dy / len;
      p.dashCd = DASH_COOLDOWN * (p.mult.dashCdMul || 1);
      p.invuln = Math.max(p.invuln, 0.22);
      this.audio.dash();
      this.spawnDust(p.x, p.y, 8);
    }
    if (p.dashTime > 0) {
      p.dashTime -= dt;
      mvx = p.dashDirX;
      mvy = p.dashDirY;
      speed = DASH_SPEED;
    }

    if (p.moving || p.dashTime > 0) {
      const dx = mvx * speed * dt;
      const dy = mvy * speed * dt;
      this.moveCircle(p, dx, dy, p.radius);
      p.moveAngle = Math.atan2(mvy, mvx);
      p.walkPhase += dt * 13;
    }

    const room = this.map.serviceRoom;
    if (room && !this.usedServiceRoom && p.x >= room.x && p.x <= room.x + room.w && p.y >= room.y && p.y <= room.y + room.h) {
      this.markServiceRoomUsed();
    }

    this.scanInteractions(i);

    // Co-op bleed-out revive channel
    if (this.coop && this.mode === 'survivor') {
      const mate = this.getBleedingTeammate(p);
      const nearMate = !!mate && dist2(p.x, p.y, mate.x, mate.y) <= COOP_REVIVE_RADIUS * COOP_REVIVE_RADIUS;
      if (p.reviveChannel && (!nearMate || p.reviveChannel.target !== mate)) p.reviveChannel = null;
      if (p.reviveChannel) {
        const ch = p.reviveChannel;
        if (!input.isInteracting(i)) {
          p.reviveChannel = null;
        } else {
          ch.timeLeft -= dt;
          if (ch.timeLeft <= 0) {
            this.completeCoopRevive(p, ch.target);
            p.reviveChannel = null;
          }
        }
      } else if (mate && nearMate && input.isInteracting(i) && !p.boardChannel) {
        if (p.healChannel) p.healChannel = null;
        p.reviveChannel = { target: mate, total: COOP_REVIVE_TIME, timeLeft: COOP_REVIVE_TIME };
        this.audio.uiClick?.();
      }
    } else if (p.reviveChannel) {
      p.reviveChannel = null;
    }

    // Actions
    if (input.wasPressed('swap', i) || input.wasPressed('slot1', i) || input.wasPressed('slot2', i)) {
      if (input.wasPressed('slot1', i)) this.switchSlot('melee', i);
      else if (input.wasPressed('slot2', i)) this.switchSlot('gun', i);
      else this.switchSlot(p.activeSlot === 'melee' ? 'gun' : 'melee', i);
    }
    if (input.wasPressed('reload', i)) this.startReload(i);
    if (input.wasPressed('heal', i)) this.startHeal(i);
    if (input.wasPressed('throw', i)) this.throwGrenade(i);
    if (input.wasPressed('molotov', i)) this.throwMolotov(i);
    if (input.wasPressed('turret', i)) this.deployTurret(i);
    if (input.wasPressed('trap', i)) this.deployTrap(i);

    // Attack
    const fireHeld = input.isFiring(i);
    if (fireHeld && p.attackCd <= 0 && !p.boardChannel) {
      if (p.activeSlot === 'gun' && p.gun) {
        this.tryFireGun(i);
      } else if (p.activeSlot === 'melee') {
        this.doMeleeAttack(i);
      }
    }
    // Shove
    if ((input.isShoving(i) || input.wasPressed('shove', i)) && p.shoveCd <= 0 && !p.boardChannel) {
      this.doShove(i);
    }

    // Reload tick
    if (p.reloading && p.gun) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloading = false;
        const def = p.gun.def;
        const type = def.ammo;
        const max = this.maxReserve(type, p);
        const need = def.clip - p.gun.clip;
        const take = Math.min(need, p.ammoReserves[type]);
        p.gun.clip += take;
        p.ammoReserves[type] -= take;
        (p.ammoReserves[type] = Math.min(p.ammoReserves[type], max));
        this.audio.reload();
      }
    }

    // Board / repair handling near slot
    const slot = p.highlightSlot;
    if (p.boardChannel) {
      const ch = p.boardChannel;
      ch.timeLeft -= dt;
      if (ch.timeLeft <= 0) {
        const targetSlot = this.map.slots[ch.slotId];
        const stillNear = targetSlot && dist2(p.x, p.y, targetSlot.x, targetSlot.y) <= 82 * 82;
        if (stillNear && p.boards > 0 && targetSlot.boards.length < MAX_BARRICADE_LAYERS) {
          const boardMax = BOARD_HP * (p.mult.boardHpMul || 1);
          targetSlot.boards.push({ hp: boardMax, max: boardMax });
          p.boards--;
          this.stats.boardsBuilt++;
          this.recordBounty('boardsBuilt', 1);
          this.flowDirty = true;
          this.audio.build();
          this.spawnWood(targetSlot.x, targetSlot.y, 8, Math.atan2(targetSlot.y - p.y, targetSlot.x - p.x));
          this.addFloating(targetSlot.x, targetSlot.y - 16, 'BOARDED', '#f0c060', false);
          this.hooks.notify?.(`${this.coop ? (i === 1 ? 'P2' : 'P1') + ' ' : ''}Boarded up (${targetSlot.boards.length}/${MAX_BARRICADE_LAYERS})`, 'gold');
        }
        p.boardChannel = null;
      } else if (dist2(p.x, p.y, this.map.slots[ch.slotId].x, this.map.slots[ch.slotId].y) > 84 * 84) {
        p.boardChannel = null;
      }
    }

    if (slot && !p.boardChannel) {
      const layers = slot.boards.length;
      const top = layers ? slot.boards[layers - 1] : null;
      const damaged = top && top.hp < top.max - 0.5;
      const canBoard = layers < MAX_BARRICADE_LAYERS && p.boards > 0;
      if (canBoard && input.wasPressed('interact', i)) {
        const weaponDef = this.getActiveMeleeDef(p);
        const buildMul = (weaponDef?.buildMul || 1) * p.mult.buildTimeMul;
        p.boardChannel = {
          slotId: slot.id,
          total: 0.68 * buildMul,
          timeLeft: 0.68 * buildMul,
        };
        this.audio.uiClick();
        // moving will slow; cancel heal channel when starting board
        if (p.healChannel) p.healChannel = null;
      } else if (!canBoard && damaged && layers > 0) {
        const holding = input.isInteracting(i);
        if (holding) {
          const weaponDef = this.getActiveMeleeDef(p);
          const rate = 46 * p.mult.repairMul * (weaponDef?.repairMul || 1);
          const healed = Math.min(top.max - top.hp, rate * dt);
          if (healed > 0) {
            top.hp += healed;
            p.repairTickAccum += healed;
            if (p.repairTickAccum >= 34) {
              p.repairTickAccum -= 34;
              this.stats.repairs++;
              this.recordBounty('repairs', 1);
            }
            if (!this._lastRepairSound || this.time - this._lastRepairSound > 0.24) {
              this._lastRepairSound = this.time;
              this.audio.repairTick();
              this.spawnWood(slot.x, slot.y, 2, Math.random() * Math.PI * 2, true);
            }
          }
        }
      }
    }

    // Supply collect
    if (input.wasPressed('interact', i) && p.nearSupply) {
      this.collectSupply(i);
    }

    // Medical channel
    if (p.healChannel) {
      const c = p.healChannel;
      c.timeLeft -= dt;
      if (c.timeLeft <= 0) {
        const amount = Math.round((c.type === 'med' ? 55 : 35) * p.mult.healMul);
        const before = p.hp;
        p.hp = Math.min(p.hpMax, p.hp + amount);
        const gained = Math.round(p.hp - before);
        if (c.type === 'med') p.medCharges = Math.max(0, p.medCharges - 1);
        else p.rations = Math.max(0, p.rations - 1);
        p.healChannel = null;
        this.audio.heal();
        this.addFloating(p.x, p.y - 22, `+${gained}`, '#6de39c', true);
        this.spawnHealSparkles(p.x, p.y);
      }
    }
  }

  getActiveMeleeDef(p = this.player) {
    if (!p) return null;
    return p.weapons.melee ? WEAPONS[p.weapons.melee] : null;
  }

  switchSlot(slot, i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    if (slot === 'gun') {
      if (!p.gun) {
        this.audio.empty();
        return;
      }
      if (p.activeSlot === 'gun') return;
      p.activeSlot = 'gun';
      p.reloading = false;
      p.attackCd = Math.max(p.attackCd, 0.14);
      this.audio.reload();
    } else {
      if (p.activeSlot === 'melee') return;
      p.activeSlot = 'melee';
      p.reloading = false;
      p.attackCd = Math.max(p.attackCd, 0.12);
      this.audio.uiClick();
    }
  }

  startReload(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    if (!p.gun || p.reloading) return;
    if (p.activeSlot !== 'gun') return;
    const def = p.gun.def;
    if (p.gun.clip >= def.clip) return;
    const reserve = p.ammoReserves[def.ammo] || 0;
    if (reserve <= 0) {
      this.audio.empty();
      return;
    }
    p.reloading = true;
    p.reloadTotal = def.reload * p.mult.reloadMul * (this.weather?.reloadMul || 1);
    p.reloadTimer = p.reloadTotal;
    this.audio.reload();
  }

  tryFireGun(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    const gun = p.gun;
    if (!gun) {
      this.switchSlot('melee', i);
      return;
    }
    if (p.reloading) return;
    const def = gun.def;
    if (gun.clip <= 0) {
      if ((p.ammoReserves[def.ammo] || 0) > 0) {
        this.startReload(i);
      } else {
        this.audio.empty();
        p.attackCd = 0.25;
      }
      return;
    }
    gun.clip--;
    unlockFieldGuide(this.profile, 'weapons', def.id);
    const delay = def.delay / p.mult.attackSpeedMul;
    p.attackCd = delay;
    p.swingAnim = Math.min(0.14, delay * 0.7);
    p.swingDur = p.swingAnim;

    const originX = p.x + Math.cos(p.aimAngle) * 15;
    const originY = p.y + Math.sin(p.aimAngle) * 15;
    const pellets = def.pellets || 1;
    let baseDmg = def.dmg * (p.mult.dmgMul || 1);
    if (def.eraseBonus) {
      const missing = def.clip - gun.clip;
      baseDmg += (def.eraseBonus * missing) / def.clip;
    }
    if (def.flame) {
      this.fireFlamePulse(p, def, baseDmg);
      return;
    }
    for (let n = 0; n < pellets; n++) {
      const spreadRad = ((def.spread || 2) * Math.PI) / 180;
      const a = p.aimAngle + (Math.random() - 0.5) * 2 * spreadRad;
      const speed = def.speed || 900;
      if (def.projectile === 'bolt') {
        this.spawnBolt(originX, originY, a, def, baseDmg, 'player', p, def.id);
      } else {
        this.spawnBullet({
          x: originX,
          y: originY,
          angle: a,
          speed,
          dmg: baseDmg,
          range: def.range,
          source: 'player',
          owner: p,
          weaponId: def.id,
          knock: def.knock || 50,
          ricochet: !!def.ricochet,
          color: 'rgba(255,232,170,0.95)',
        });
      }
    }
    this.stats.bulletsFired += pellets;
    this.spawnMuzzle(originX, originY, p.aimAngle, def);
    this.lights.push({ x: originX, y: originY, r: 150, color: '#ffd58a', life: 0.09, maxLife: 0.09 });
    this.audio.shoot(def.sfx || 'pistol');
    this.shake = Math.min(12, this.shake + (def.sfx === 'shotgun' ? 4.2 : def.sfx === 'heavyPistol' ? 3 : 1.1));
    // shells
    for (let n = 0; n < (pellets > 1 ? 2 : 1); n++) {
      this.addParticle({
        kind: 'rect',
        x: p.x,
        y: p.y,
        vx: Math.cos(p.aimAngle + 1.7) * rand(40, 90),
        vy: Math.sin(p.aimAngle + 1.7) * rand(40, 90),
        life: 0.5,
        maxLife: 0.5,
        size: 2.4,
        color: '#d9b25c',
        drag: 3,
      });
    }
  }

  fireFlamePulse(p, def, baseDmg) {
    const originX = p.x + Math.cos(p.aimAngle) * 15;
    const originY = p.y + Math.sin(p.aimAngle) * 15;
    const range = def.range || 140;
    const half = ((def.spread ?? 26) * Math.PI) / 180;
    this.flameCones.push({
      x: originX,
      y: originY,
      angle: p.aimAngle,
      range,
      halfAngle: half,
      life: 0.09,
      maxLife: 0.09,
      seed: Math.random() * 10,
    });
    if (this.flameCones.length > 24) this.flameCones.shift();
    let hits = 0;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > range + z.radius) continue;
      const ang = Math.atan2(dy, dx);
      const edge = d > 0.001 ? Math.atan2(z.radius, d) : 0;
      if (Math.abs(angleDiff(ang, p.aimAngle)) > half + edge) continue;
      if (!this.hasLineOfSight(p.x, p.y, z.x, z.y, true)) continue;
      this.damageZombie(z, baseDmg, {
        source: 'player',
        owner: p,
        weaponId: def.id,
        knock: def.knock || 0,
        angle: ang,
        showNumber: false,
      });
      if (!z.dead) this.applyFlameBurn(z, def, p, 'player');
      hits++;
    }
    this.stats.bulletsFired += 1;
    if (hits > 0) this.stats.bulletsHit += 1;
    if ((p.flamePatchCd || 0) <= 0) {
      p.flamePatchCd = (def.flamePatchEvery || 0.24) / (p.mult.attackSpeedMul || 1);
      const ang = p.aimAngle + (Math.random() - 0.5) * 2 * half * 0.6;
      let px = p.x;
      let py = p.y;
      for (let d = 16; d <= range * 0.85; d += 12) {
        const nx = p.x + Math.cos(ang) * d;
        const ny = p.y + Math.sin(ang) * d;
        if (this.pointBlockedWalls(nx, ny)) break;
        px = nx;
        py = ny;
      }
      if (dist2(px, py, p.x, p.y) > 16 * 16) {
        this.firePatches.push({
          x: px,
          y: py,
          radius: def.flamePatchRadius || 28,
          life: def.flamePatchLife || 1.6,
          maxLife: def.flamePatchLife || 1.6,
          tick: 0.05,
          tickInterval: def.flamePatchTick || 0.35,
          tickDamage: def.flamePatchDamage || 3,
          weaponId: def.id,
          ownerPlayer: p,
          seed: Math.random() * 10,
          smokeAccum: 0,
        });
        if (this.firePatches.length > 96) this.firePatches.shift();
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = p.aimAngle + rand(-half, half) * 0.75;
      const d = rand(18, range * 0.9);
      this.addParticle({
        kind: i % 2 === 0 ? 'rect' : 'smoke',
        x: p.x + Math.cos(a) * d,
        y: p.y + Math.sin(a) * d,
        vx: Math.cos(a) * rand(20, 80),
        vy: Math.sin(a) * rand(20, 80),
        life: rand(0.12, 0.26),
        maxLife: 0.26,
        size: i % 2 === 0 ? rand(2, 3.6) : rand(5, 8),
        color: i % 2 === 0 ? (i === 0 ? '#ffd27a' : '#ff8b42') : 'rgba(84,66,56,0.3)',
        drag: 3,
      });
    }
    this.lights.push({
      x: p.x + Math.cos(p.aimAngle) * range * 0.55,
      y: p.y + Math.sin(p.aimAngle) * range * 0.55,
      r: 96,
      color: '#ff9a4a',
      life: 0.08,
      maxLife: 0.08,
    });
    this.audio.shoot(def.sfx || 'flame');
    this.shake = Math.min(12, this.shake + 0.25);
  }

  applyFlameBurn(z, def, owner, source = 'player') {
    if (!z || z.dead || !def) return;
    const time = def.flameBurnTime ?? 2;
    z.burnTimer = Math.max(z.burnTimer || 0, time);
    z.burnTickInterval = def.flameBurnTick ?? 0.35;
    z.burnDamage = def.flameBurnDamage ?? 3;
    if (!(z.burnTick > 0)) z.burnTick = z.burnTickInterval;
    z.burnOwner = owner || null;
    z.burnWeaponId = def.id || null;
    z.burnSource = source;
  }

  doMeleeAttack(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    const def = this.getActiveMeleeDef(p) || WEAPONS.fists;
    if (def.chainsaw && (p.chainsawCooldown || 0) > 0) {
      p.attackCd = 0.05;
      return;
    }
    const isChainsaw = !!def.chainsaw;
    if (def.id) unlockFieldGuide(this.profile, 'weapons', def.id);
    p.attackCd = def.delay / p.mult.attackSpeedMul;
    if (isChainsaw) {
      p.swingAnim = 0.08;
      p.swingDur = 0.08;
      p.chainsawRev = 0.16;
      p.chainsawCoolTimer = 0;
      if (this.time - (this._lastChainsawSound || 0) > 0.16) {
        this._lastChainsawSound = this.time;
        this.audio.chainsaw?.();
      }
    } else {
      p.swingAnim = 0.2;
      p.swingDur = 0.2;
      this.audio.melee(def.sfx === 'heavy' ? 'heavy' : 'light');
    }
    let hits = 0;
    const hitZombies = [];
    for (const z of this.zombies) {
      if (z.dead) continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > def.range + z.radius) continue;
      const ang = Math.atan2(dy, dx);
      if (Math.abs(angleDiff(ang, p.aimAngle)) > def.arc / 2 + 0.12) continue;
      if (!this.hasLineOfSight(p.x, p.y, z.x, z.y, true)) continue;
      hitZombies.push({ z, d, ang });
    }
    hitZombies.sort((a, b) => a.d - b.d);
    for (const { z, ang } of hitZombies.slice(0, def.cleave || 1)) {
      let dmg = def.dmg * (p.mult.dmgMul || 1);
      if (def.headcrabMul && z.def.id === 'headcrab') dmg *= def.headcrabMul;
      if (def.executeBonus && z.hp / z.hpMax < 0.35) dmg *= def.executeBonus;
      this.damageZombie(z, dmg, {
        source: 'player',
        owner: p,
        weaponId: def.id,
        melee: true,
        knock: (def.knock || 120) * (z.isBoss ? 0.25 : 1),
        angle: ang,
        showNumber: true,
      });
      hits++;
      this.spawnBlood(z.x - Math.cos(ang) * 6, z.y - Math.sin(ang) * 6, isChainsaw ? 4 : 7, ang);
    }
    if (hits > 0) {
      if (!isChainsaw || this.time - (this._lastChainsawHitSound || 0) > 0.14) {
        if (isChainsaw) this._lastChainsawHitSound = this.time;
        this.audio.meleeHit();
      }
      this.shake = Math.min(12, this.shake + (isChainsaw ? 0.6 : def.sfx === 'heavy' ? 4 : 1.8));
    }
    if (isChainsaw) {
      const heatMax = def.heatMax || 100;
      p.chainsawHeat = Math.min(heatMax, (p.chainsawHeat || 0) + (def.heatPerTick || 5));
      if (p.chainsawHeat >= heatMax) {
        p.chainsawCooldownMax = def.chainsawCooldown || 2.2;
        p.chainsawCooldown = p.chainsawCooldownMax;
        p.chainsawHeat = heatMax;
        p.chainsawRev = 0;
        p.attackCd = Math.max(p.attackCd, 0.05);
        this.audio.chainsawStall?.();
        this.hooks.notify?.('Chainsaw overheated — venting heat!', 'red');
      }
    }
    // chop through loose debris? no
  }

  doShove(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    p.shoveCd = 0.95;
    this.audio.shove();
    p.swingAnim = 0.16;
    p.swingDur = 0.16;
    let pushed = 0;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const dx = z.x - p.x;
      const dy = z.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 66 + z.radius) continue;
      const ang = Math.atan2(dy, dx);
      if (Math.abs(angleDiff(ang, p.aimAngle)) > 1.15) continue;
      if (!this.hasLineOfSight(p.x, p.y, z.x, z.y, true)) continue;
      this.damageZombie(z, 6, {
        source: 'player',
        owner: p,
        knock: 390 * (z.isBoss ? 0.2 : 1),
        angle: ang,
        showNumber: false,
      });
      pushed++;
    }
    this.spawnDust(p.x + Math.cos(p.aimAngle) * 26, p.y + Math.sin(p.aimAngle) * 26, 4);
  }

  startHeal(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    if (p.healChannel) return;
    if (p.hp >= p.hpMax - 0.5) {
      this.audio.deny();
      this.hooks.notify?.('Already at full health', 'teal');
      return;
    }
    let type = null;
    if (p.medCharges > 0) type = 'med';
    else if (p.rations > 0) type = 'ration';
    if (!type) {
      this.audio.deny();
      this.hooks.notify?.('No healing items — buy Medical Kits or rations at the Arsenal', 'red');
      return;
    }
    if (p.boardChannel) p.boardChannel = null;
    const total = type === 'med' ? 0.95 : 1.15;
    p.healChannel = { type, total, timeLeft: total };
    this.audio.uiClick();
  }

  throwGrenade(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    if (p.grenadeCd > 0) return;
    if (p.grenades <= 0) {
      this.audio.deny();
      this.hooks.notify?.('No grenades — buy more at the Arsenal', 'red');
      return;
    }
    p.grenades--;
    p.grenadeCd = 0.65;
    let distTarget = 235;
    const aimInfo = this.input.getAimInfo(i);
    if (aimInfo.type === 'mouse' && p.mouseWorld) {
      const d = dist(p.x, p.y, p.mouseWorld.x, p.mouseWorld.y);
      distTarget = clamp(d, 110, 330);
    }
    const tx = p.x + Math.cos(p.aimAngle) * distTarget;
    const ty = p.y + Math.sin(p.aimAngle) * distTarget;
    this.projectiles.push({
      type: 'grenade',
      x: p.x,
      y: p.y,
      sx: p.x,
      sy: p.y,
      tx,
      ty,
      t: 0,
      dur: 0.55,
      radius: 5,
      ownerPlayer: p,
    });
    this.audio.melee('light');
  }

  // ---------- Molotov cocktails ----------
  throwMolotov(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return false;
    if (this.mode !== 'survivor') return false;
    if (!p.alive) return false;
    if ((p.molotovs || 0) <= 0) {
      this.audio.deny();
      this.hooks.notify?.('No Molotovs — buy more at the Arsenal', 'red');
      return false;
    }
    const dx = Math.cos(p.aimAngle);
    const dy = Math.sin(p.aimAngle);
    let distTarget = MOLOTOV_DEFAULT_RANGE;
    const aimInfo = this.input.getAimInfo(i);
    if (aimInfo.type === 'mouse' && p.mouseWorld) {
      distTarget = clamp(dist(p.x, p.y, p.mouseWorld.x, p.mouseWorld.y), MOLOTOV_MIN_RANGE, MOLOTOV_MAX_RANGE);
    }
    // Start just in front of the thrower, never inside a wall or at their feet.
    let sx = p.x + dx * 18;
    let sy = p.y + dy * 18;
    if (this.pointBlocked(sx, sy)) {
      sx = p.x;
      sy = p.y;
      for (let d = 6; d <= 18; d += 6) {
        const cx = p.x + dx * d;
        const cy = p.y + dy * d;
        if (this.pointBlocked(cx, cy)) break;
        sx = cx;
        sy = cy;
      }
    }
    p.molotovs--;
    const startDist = Math.hypot(sx - p.x, sy - p.y);
    this.projectiles.push({
      type: 'molotov',
      x: sx,
      y: sy,
      vx: dx * MOLOTOV_SPEED,
      vy: dy * MOLOTOV_SPEED,
      speed: MOLOTOV_SPEED,
      radius: 6,
      traveled: 0,
      maxDist: Math.max(10, distTarget - startDist),
      spin: Math.random() * 6,
      ownerPlayer: p,
    });
    this.audio.melee('light');
    return true;
  }

  shatterMolotov(p) {
    if (!p) return;
    const x = p.x;
    const y = p.y;
    this.firePatches.push({
      x,
      y,
      radius: MOLOTOV_PATCH_RADIUS,
      life: MOLOTOV_PATCH_TIME,
      maxLife: MOLOTOV_PATCH_TIME,
      tick: 0.06,
      ownerPlayer: p.ownerPlayer || null,
      seed: Math.random() * 10,
      smokeAccum: 0,
    });
    this.spawnExplosionFx(x, y, 42, '#ff8b42', false);
    this.spawnSparks(x, y, 10, '#ffcf8a');
    for (let k = 0; k < 7; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(35, 130);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        life: rand(0.25, 0.55),
        maxLife: 0.55,
        size: rand(1.6, 3),
        color: 'rgba(185,230,236,0.85)',
        drag: 3,
        gravity: 140,
      });
    }
    this.lights.push({ x, y, r: 155, color: '#ff8b42', life: 0.45, maxLife: 0.45 });
    this.audio.explosion(false);
  }

  updateFirePatches(dt) {
    if (!this.firePatches || !this.firePatches.length) return;
    for (let i = this.firePatches.length - 1; i >= 0; i--) {
      const patch = this.firePatches[i];
      patch.life -= dt;
      if (patch.life <= 0) {
        this.firePatches.splice(i, 1);
        continue;
      }
      patch.tick -= dt;
      patch.smokeAccum += dt;
      if (patch.tick <= 0) {
        patch.tick += patch.tickInterval || MOLOTOV_TICK_INTERVAL;
        for (const z of this.zombies) {
          if (z.dead) continue;
          const rr = patch.radius + z.radius * 0.5;
          if (dist2(z.x, z.y, patch.x, patch.y) <= rr * rr) {
            this.damageZombie(z, patch.tickDamage ?? MOLOTOV_TICK_DAMAGE, {
              source: 'player',
              owner: patch.ownerPlayer || null,
              weaponId: patch.weaponId || null,
              knock: 0,
              showNumber: false,
            });
          }
        }
      }
      if (patch.smokeAccum >= 0.09) {
        patch.smokeAccum = 0;
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * patch.radius * 0.8;
        this.addParticle({
          kind: 'smoke',
          x: patch.x + Math.cos(a) * d,
          y: patch.y + Math.sin(a) * d,
          vx: rand(-8, 8),
          vy: rand(-34, -16),
          life: rand(0.35, 0.65),
          maxLife: 0.65,
          size: rand(6, 11),
          color: 'rgba(74,58,46,0.32)',
          drag: 1.5,
        });
      }
    }
  }

  updateCorrosivePuddles(dt) {
    if (!this.corrosivePuddles || !this.corrosivePuddles.length) return;
    for (let i = this.corrosivePuddles.length - 1; i >= 0; i--) {
      const pd = this.corrosivePuddles[i];
      pd.life -= dt;
      if (pd.life <= 0) {
        this.corrosivePuddles.splice(i, 1);
        continue;
      }
      pd.tick -= dt;
      if (pd.tick <= 0) {
        pd.tick += SPITTER_PUDDLE_TICK_INTERVAL;
        for (const h of this.getAliveHumans()) {
          const rr = pd.radius + h.radius * 0.3;
          if (dist2(h.x, h.y, pd.x, pd.y) <= rr * rr) {
            this.damageHuman(h, SPITTER_PUDDLE_TICK_DAMAGE * this.humanDamageMul(), 'spitter', {});
          }
        }
      }
    }
  }

  deployTurret(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    if (p.turretKits <= 0) {
      this.audio.deny();
      return;
    }
    if (this.turrets.length >= 3) {
      this.audio.deny();
      this.hooks.notify?.('Maximum active turrets reached', 'red');
      return;
    }
    let tx = p.x + Math.cos(p.aimAngle) * 36;
    let ty = p.y + Math.sin(p.aimAngle) * 36;
    if (this.circleHitsSolid(tx, ty, 11)) {
      tx = p.x;
      ty = p.y;
    }
    p.turretKits--;
    this.turrets.push({
      x: tx,
      y: ty,
      radius: 10,
      angle: p.aimAngle,
      life: 38,
      maxLife: 38,
      fireCd: 0.4,
      ammo: 95,
      seed: Math.random() * 10,
      ownerPlayer: p,
    });
    this.audio.build();
    this.hooks.notify?.('Gun turret deployed', 'teal');
  }

  // ---------- Bear traps ----------
  canPlaceTrapAt(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const cols = this.map.cols;
    const rows = this.map.rows;
    const gx = Math.floor(x / TILE);
    const gy = Math.floor(y / TILE);
    if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return false;
    const idx = gy * cols + gx;
    if (this.map.solid[idx]) return false;
    const tile = this.map.tiles[idx];
    if (tile === '#' || tile === 'D') return false;
    if (this.pointBlockedWalls(x, y)) return false;
    if (this.circleHitsSolid(x, y, 8)) return false;
    const water = this.map.water;
    if (water && gx >= water.x && gy >= water.y && gx < water.x + water.w && gy < water.y + water.h) return false;
    const crate = this.map.crate;
    if (dist2(x, y, crate.x, crate.y) < 48 * 48) return false;
    for (const s of this.map.supplies) {
      if (dist2(x, y, s.x, s.y) < 38 * 38) return false;
    }
    for (const slot of this.map.slots) {
      if (dist2(x, y, slot.x, slot.y) < 34 * 34) return false;
    }
    for (const sp of this.map.spawns) {
      if (dist2(x, y, sp.x, sp.y) < 28 * 28) return false;
    }
    return true;
  }

  deployTrap(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    if (this.mode !== 'survivor') return;
    if (!p.alive) return;
    if ((p.traps || 0) <= 0) {
      this.audio.deny();
      this.hooks.notify?.('No bear traps — buy more at the Arsenal', 'red');
      return;
    }
    if (!this.canPlaceTrapAt(p.x, p.y)) {
      this.audio.deny();
      this.hooks.notify?.('Cannot place a bear trap here', 'red');
      return;
    }
    p.traps--;
    this.traps.push({
      x: p.x,
      y: p.y,
      radius: TRAP_RADIUS,
      armLeft: TRAP_ARM_TIME,
      armTotal: TRAP_ARM_TIME,
      armed: false,
      ownerPlayer: p,
      seed: Math.random() * 10,
    });
    this.spawnDust(p.x, p.y, 5);
    this.audio.build();
    this.hooks.notify?.('Bear trap placed — arming...', 'teal');
  }

  updateTraps(dt) {
    if (!this.traps.length) return;
    for (let i = 0; i < this.traps.length; i++) {
      const tr = this.traps[i];
      if (tr.armed) continue;
      tr.armLeft -= dt;
      if (tr.armLeft <= 0) {
        tr.armed = true;
        tr.armLeft = 0;
        this.addParticle({
          kind: 'ring',
          x: tr.x,
          y: tr.y,
          r: 18,
          vx: 0,
          vy: 0,
          life: 0.22,
          maxLife: 0.22,
          size: 2,
          color: 'rgba(255,190,110,0.65)',
          drag: 0,
        });
      }
    }
    if (this.mode !== 'survivor' || this.roundOver) return;
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      if (!tr.armed) continue;
      let victim = null;
      let bestD = Infinity;
      for (const z of this.zombies) {
        if (z.dead || z.isPlayerZombie) continue;
        if ((z.rootTimer || 0) > 0) continue;
        const rr = TRAP_TRIGGER_RADIUS + z.radius;
        const d = dist2(z.x, z.y, tr.x, tr.y);
        if (d <= rr * rr && d < bestD) {
          bestD = d;
          victim = z;
        }
      }
      if (!victim) continue;
      this.springTrap(tr, victim);
      this.traps.splice(i, 1);
    }
  }

  springTrap(trap, z) {
    if (!trap || !z) return;
    const root = z.isBoss ? TRAP_ROOT_TIME * TRAP_BOSS_ROOT_MUL : TRAP_ROOT_TIME;
    z.rootTimer = Math.max(z.rootTimer || 0, root);
    if (z.lungeTimer > 0) z.lungeTimer = 0;
    this.damageZombie(z, TRAP_DAMAGE, {
      source: 'player',
      owner: trap.ownerPlayer || null,
      showNumber: true,
      knock: 0,
    });
    this.spawnSparks(trap.x, trap.y, 12, '#ffcf8a');
    this.spawnMist(trap.x, trap.y, 14);
    this.addParticle({
      kind: 'ring',
      x: trap.x,
      y: trap.y,
      r: 30,
      vx: 0,
      vy: 0,
      life: 0.3,
      maxLife: 0.3,
      size: 3,
      color: 'rgba(255,150,70,0.75)',
      drag: 0,
    });
    this.lights.push({ x: trap.x, y: trap.y, r: 90, color: '#ffb257', life: 0.16, maxLife: 0.16 });
    this.audio.melee('heavy');
    this.audio.meleeHit();
    this.addFloating(trap.x, trap.y - 22, 'SNAPPED!', '#ffb257', false);
    this.hooks.notify?.('Bear trap snapped shut!', 'gold');
    this.shake = Math.min(12, (this.shake || 0) + 3);
  }

  collectSupply(i = 0) {
    const p = this.players[i] || this.player;
    if (!p) return;
    const s = p.nearSupply || this.map.supplies.find((x) => x.usedWave !== this.wave && dist2(p.x, p.y, x.x, x.y) < SUPPLY_RADIUS * SUPPLY_RADIUS);
    if (!s || s.usedWave === this.wave) return;
    s.usedWave = this.wave;
    const scarceMul = this.getMutatorScarcityMul();
    const half = (n) => (scarceMul === 1 ? n : Math.max(1, Math.round(n * scarceMul)));
    let msg = 'Found supplies';
    if (s.type === 'boards') {
      const amount = half(3);
      p.boards += amount;
      msg = `Found ${amount} wooden board${amount === 1 ? '' : 's'}`;
    } else if (s.type === 'med') {
      p.medCharges += half(1);
      msg = 'Found a medical charge';
    } else if (s.type === 'food') {
      p.rations += half(1);
      msg = 'Found food rations';
    } else if (s.type === 'ammo') {
      let added = 0;
      for (const type of Object.keys(p.ammoReserves)) {
        const cap = this.maxReserve(type, p);
        const add = Math.max(1, Math.round(cap * 0.24 * scarceMul));
        const before = p.ammoReserves[type];
        p.ammoReserves[type] = Math.min(cap, before + add);
        added += p.ammoReserves[type] - before;
      }
      msg = added > 0 ? `Found ammunition (+${added})` : 'Found ammunition (already full)';
    }
    this.audio.pickup();
    this.addFloating(s.x, s.y - 18, '+Loot', '#f0d27a', false);
    this.maybeLuckySparkle(s.x, s.y - 10, p);
    this.hooks.notify?.(msg, 'gold');
  }

  // ---------- Bounty contracts ----------
  initBounties() {
    const source = this.mode === 'zombie' ? BOUNTY_POOLS.zombie : BOUNTY_POOLS.survivor;
    const activeWeather = this.weatherId && WEATHERS[this.weatherId] ? this.weatherId : 'clear';
    const eligible = source.filter((b) => !b.weather || b.weather === activeWeather);
    const pool = eligible.map((b) => ({ ...b, reward: { ...b.reward } }));
    let chosen;
    if (this.mode === 'zombie') {
      chosen = pool.slice(0, BOUNTY_COUNT);
    } else {
      const shuffled = [...pool];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      chosen = shuffled.slice(0, BOUNTY_COUNT);
      const weatherPool = pool.filter((b) => b.weather === activeWeather);
      if (weatherPool.length && !chosen.some((b) => b.weather === activeWeather)) {
        chosen[chosen.length - 1] = weatherPool[Math.floor(Math.random() * weatherPool.length)];
      }
    }
    this.bounties = chosen.map((b) => ({ ...b, progress: 0, done: false }));
    this.stats.bountiesCompleted = 0;
    this.stats.bountyScrap = 0;
  }

  getDailyBonusState() {
    if (!this.dailyBonusObjective) return null;
    return dailyBonusProgress(this.dailyBonusObjective, this.stats, this.time);
  }

  getBountySummary() {
    const list = this.bounties.map((b) => ({
      id: b.id,
      name: b.name,
      desc: b.desc,
      target: b.target,
      progress: b.progress,
      done: b.done,
      weather: b.weather || null,
      reward: { ...b.reward },
    }));
    return {
      total: list.length,
      completed: list.filter((b) => b.done).length,
      scrap: this.stats.bountyScrap || 0,
      list,
    };
  }

  recordBounty(key, amount = 1) {
    if (this.roundOver) return;
    if (this.phase === 'prep') return;
    if (!(amount > 0)) return;
    for (const b of this.bounties) {
      if (b.done || b.key !== key) continue;
      b.progress = Math.min(b.target, b.progress + amount);
      if (b.progress >= b.target) this.completeBounty(b);
    }
  }

  completeBounty(b) {
    if (b.done) return;
    b.done = true;
    b.progress = b.target;
    this.stats.bountiesCompleted = (this.stats.bountiesCompleted || 0) + 1;
    const reward = b.reward || { points: 0, scrap: 0 };
    const luckyScrapMul = Math.max(
      1,
      ...(this.players || []).map((pl) => (pl?.mult?.scrapMul && pl.mult.scrapMul > 0 ? pl.mult.scrapMul : 1)),
      this.player?.mult?.scrapMul || 1
    );
    const scrapMul = this.getMutatorScarcityMul() * (this.perks?.scrapMul || 1) * luckyScrapMul;
    if (reward.scrap) reward.scrap = Math.max(1, Math.round(reward.scrap * scrapMul));
    if (reward.points) this.addPoints(reward.points, undefined, undefined, true);
    if (reward.scrap) {
      if (this.players && this.players.length) {
        for (const pl of this.players) pl.scrap = (pl.scrap || 0) + reward.scrap;
      }
      this.stats.bountyScrap = (this.stats.bountyScrap || 0) + reward.scrap;
    }
    this.audio.buy?.();
    this.hooks.notify?.(`Bounty complete: ${b.name} · +${reward.points} points, +${reward.scrap} scrap`, 'gold');
    this.hooks.banner?.('BOUNTY COMPLETE', `${b.name} · +${reward.points} points · +${reward.scrap} scrap`, 'clear');
    this.pushFeedEvent(`Bounty complete: ${b.name}`, 'bounty');
  }

  // ---------- Squad orders ----------
  cycleSquadOrder() {
    if (this.mode !== 'survivor' || this.roundOver) return;
    const orderList = ['follow', 'hold', 'guard'];
    const idx = orderList.indexOf(this.squadOrder);
    const next = orderList[(idx + 1) % orderList.length];
    this.setSquadOrder(next);
  }

  setSquadOrder(order) {
    if (this.mode !== 'survivor') return;
    if (!['follow', 'hold', 'guard'].includes(order)) order = 'follow';
    this.squadOrder = order;
    this._guardSlotSig = null;
    for (const h of this.humans) {
      if (h.isPlayer) continue;
      h.guardSlotId = null;
      h.guardX = undefined;
      h.guardY = undefined;
      if (order === 'hold') {
        h.holdX = h.x;
        h.holdY = h.y;
        h.homeX = h.x;
        h.homeY = h.y;
      } else if (order === 'follow') {
        h.homeX = h.x;
        h.homeY = h.y;
      } else if (order === 'guard') {
        h.guardHoldX = undefined;
        h.guardHoldY = undefined;
      }
    }
    this.squadOrderNoDoorway = false;
    if (order === 'guard') this.updateSquadOrderState();
    const info = this.getSquadOrderInfo();
    this.hooks.notify?.(`Squad order: ${info.label}${info.noDoorway ? ' — no doorway nearby' : ''}`, info.noDoorway ? 'red' : 'gold');
    this.audio.uiClick?.();
  }

  getSquadOrderInfo() {
    const order = this.squadOrder || 'follow';
    if (order === 'guard') {
      if (this.squadOrderNoDoorway) {
        return { id: 'guard', label: 'Guard Doorway', display: 'Guard · No doorway', noDoorway: true };
      }
      return { id: 'guard', label: 'Guard Doorway', display: 'Guard Doorway', noDoorway: false };
    }
    if (order === 'hold') return { id: 'hold', label: 'Hold Position', display: 'Hold Position', noDoorway: false };
    return { id: 'follow', label: 'Follow', display: 'Follow', noDoorway: false };
  }

  getGuardStandPoint(slot, bot) {
    const dirs = slot.orient === 'h' ? [[0, -1], [0, 1], [-1, 0], [1, 0]] : [[-1, 0], [1, 0], [0, -1], [0, 1]];
    let best = null;
    let bestD = Infinity;
    for (const [dx, dy] of dirs) {
      for (const off of [38, 30, 48]) {
        const x = slot.x + dx * off;
        const y = slot.y + dy * off;
        if (x < bot.radius + 4 || y < bot.radius + 4 || x > this.map.pxW - bot.radius - 4 || y > this.map.pxH - bot.radius - 4) continue;
        if (this.circleHitsSolid(x, y, bot.radius + 2)) continue;
        const d = dist2(bot.x, bot.y, x, y);
        if (d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    return best || { x: slot.x, y: slot.y };
  }

  updateSquadOrderState() {
    if (this.mode !== 'survivor') return;
    if (this.squadOrder !== 'guard') {
      this.squadOrderNoDoorway = false;
      this._guardSlotSig = null;
      return;
    }
    const alivePlayers = this.players.filter((pl) => pl.alive);
    const candidates = [];
    if (alivePlayers.length) {
      for (const slot of this.map.slots) {
        for (const pl of alivePlayers) {
          if (dist2(pl.x, pl.y, slot.x, slot.y) <= GUARD_NEARBY_RADIUS * GUARD_NEARBY_RADIUS) {
            candidates.push(slot);
            break;
          }
        }
      }
    }
    const bots = [];
    for (const h of this.humans) {
      if (!h.isPlayer) bots.push(h);
    }
    if (!candidates.length) {
      if (!this.squadOrderNoDoorway) {
        this.squadOrderNoDoorway = true;
        for (const b of bots) {
          b.guardSlotId = null;
          b.guardX = undefined;
          b.guardY = undefined;
          b.guardHoldX = b.x;
          b.guardHoldY = b.y;
        }
      } else {
        for (const b of bots) {
          if (b.guardHoldX === undefined) {
            b.guardHoldX = b.x;
            b.guardHoldY = b.y;
          }
        }
      }
      this._guardSlotSig = '';
      return;
    }
    this.squadOrderNoDoorway = false;
    const sig = candidates.map((sl) => sl.id).join(',');
    let needsAssign = sig !== this._guardSlotSig;
    if (!needsAssign) {
      for (const b of bots) {
        if (b.guardSlotId === undefined || b.guardSlotId === null || b.guardX === undefined || !candidates.some((sl) => sl.id === b.guardSlotId)) {
          needsAssign = true;
          break;
        }
      }
    }
    if (!needsAssign) return;
    this._guardSlotSig = sig;
    const used = new Set();
    for (const b of bots) {
      let best = null;
      let bestD = Infinity;
      for (const slot of candidates) {
        if (used.has(slot.id)) continue;
        const d = dist2(b.x, b.y, slot.x, slot.y);
        if (d < bestD) {
          bestD = d;
          best = slot;
        }
      }
      if (!best) {
        for (const slot of candidates) {
          const d = dist2(b.x, b.y, slot.x, slot.y);
          if (d < bestD) {
            bestD = d;
            best = slot;
          }
        }
      }
      if (best) {
        used.add(best.id);
        b.guardSlotId = best.id;
        const p = this.getGuardStandPoint(best, b);
        b.guardX = p.x;
        b.guardY = p.y;
      } else {
        b.guardSlotId = null;
      }
    }
  }

  applySquadOrderAnchor(bot) {
    if (this.mode !== 'survivor') return;
    if (this.squadOrder === 'follow') {
      const alive = this.players.filter((pl) => pl.alive);
      if (!alive.length) return;
      let pl = alive[0];
      let bestD = Infinity;
      for (const p of alive) {
        const d = dist2(bot.x, bot.y, p.x, p.y);
        if (d < bestD) {
          bestD = d;
          pl = p;
        }
      }
      const idx = bot.botIndex || 0;
      const radius = 44 + idx * 10;
      const dx = bot.x - pl.x;
      const dy = bot.y - pl.y;
      const d = Math.hypot(dx, dy);
      const ang = d > 4 ? Math.atan2(dy, dx) : Math.PI + idx * 2.1;
      let tx = pl.x + Math.cos(ang) * radius;
      let ty = pl.y + Math.sin(ang) * radius;
      if (this.circleHitsSolid(tx, ty, bot.radius + 2)) {
        for (const off of [0.9, -0.9, 1.8, -1.8, Math.PI]) {
          const a2 = ang + off;
          const nx = pl.x + Math.cos(a2) * radius;
          const ny = pl.y + Math.sin(a2) * radius;
          if (!this.circleHitsSolid(nx, ny, bot.radius + 2)) {
            tx = nx;
            ty = ny;
            break;
          }
        }
      }
      bot.homeX = tx;
      bot.homeY = ty;
    } else if (this.squadOrder === 'hold') {
      if (bot.holdX === undefined) {
        bot.holdX = bot.x;
        bot.holdY = bot.y;
      }
      bot.homeX = bot.holdX;
      bot.homeY = bot.holdY;
    } else if (this.squadOrder === 'guard') {
      if (this.squadOrderNoDoorway || bot.guardSlotId === undefined || bot.guardSlotId === null) {
        if (bot.guardHoldX === undefined) {
          bot.guardHoldX = bot.x;
          bot.guardHoldY = bot.y;
        }
        bot.homeX = bot.guardHoldX;
        bot.homeY = bot.guardHoldY;
      } else {
        bot.homeX = bot.guardX;
        bot.homeY = bot.guardY;
      }
    }
  }

  // ---------- Bots ----------
  findBotTarget(bot, meleeOnly) {
    // 1. Direct line of sight (barricades are see-through gaps, walls are not).
    let bestZ = null;
    let bestD = 420 * 420;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d2 = dist2(bot.x, bot.y, z.x, z.y);
      if (d2 >= bestD) continue;
      if (!this.hasLineOfSight(bot.x, bot.y, z.x, z.y, true)) continue;
      bestD = d2;
      bestZ = z;
    }
    if (bestZ) return { target: bestZ, slot: null };
    if (meleeOnly) return null;
    // 2. Cover a doorway: shoot zombies that are busy clawing at a nearby door.
    let bestSlot = null;
    let coverZ = null;
    let bestSlotD = 330 * 330;
    for (const slot of this.map.slots) {
      const sd = dist2(bot.x, bot.y, slot.x, slot.y);
      if (sd >= bestSlotD) continue;
      if (!this.hasLineOfSight(bot.x, bot.y, slot.x, slot.y, true)) continue;
      let zn = null;
      let znD = 95 * 95;
      for (const z of this.zombies) {
        if (z.dead) continue;
        const zd = dist2(z.x, z.y, slot.x, slot.y);
        if (zd >= znD) continue;
        if (!this.hasLineOfSight(slot.x, slot.y, z.x, z.y, true)) continue;
        znD = zd;
        zn = z;
      }
      if (zn) {
        bestSlotD = sd;
        bestSlot = slot;
        coverZ = zn;
      }
    }
    if (coverZ) return { target: coverZ, slot: bestSlot };
    return null;
  }

  updateBot(bot, dt) {
    const endlessSpd = this.endless ? this.getEndlessSpeedMul() : 1;
    if (!bot.alive) {
      if (bot.status === 'down') {
        bot.turnTimer -= dt;
        if (bot.turnTimer <= 0) {
          bot.status = 'dead';
          this.spawnTurnedHumanZombie(bot);
        }
      }
      return;
    }
    const hailMul = this.hailSlowFactor(bot);
    bot.attackCd -= dt;
    bot.slowTimer = Math.max(0, bot.slowTimer - dt);
    if (bot.swingAnim > 0) bot.swingAnim = Math.max(0, bot.swingAnim - dt);
    if (this.mode === 'zombie') {
      bot.hurtTimer = (bot.hurtTimer || 0) + dt;
      if (bot.hurtTimer > 3 && bot.hp < bot.hpMax) {
        bot.hp = Math.min(bot.hpMax, bot.hp + 2.5 * dt);
      }
    }

    this.applySquadOrderAnchor(bot);

    // Find a target: nearest zombie in sight, or one clawing at a nearby doorway we can cover.
    const allowCombat = this.mode === 'survivor' || this.phase === 'wave';
    const meleeBot = bot.botWeapon.class === 'melee';
    const found = allowCombat ? this.findBotTarget(bot, meleeBot) : null;
    let target = found ? found.target : null;
    let alignSlot = found ? found.slot : null;
    let best = target ? dist2(bot.x, bot.y, target.x, target.y) : Infinity;

    let moving = false;
    if (target) {
      const d = Math.sqrt(best);
      const directLOS = this.hasLineOfSight(bot.x, bot.y, target.x, target.y, true);
      const wep = bot.botWeapon;
      if (wep.class === 'melee') {
        bot.aimAngle = Math.atan2(target.y - bot.y, target.x - bot.x);
        if (d <= wep.range + target.radius + bot.radius && directLOS) {
          if (bot.attackCd <= 0) {
            bot.attackCd = bot.attackDelay;
            bot.swingAnim = 0.2;
            bot.swingDur = 0.2;
            this.damageZombie(target, wep.dmg * (this.mode === 'zombie' ? this.survivorDmgMul : 1), {
              source: 'bot',
              knock: 130,
              angle: bot.aimAngle,
              showNumber: false,
            });
            this.spawnBlood(target.x, target.y, 4, bot.aimAngle);
            this.audio.melee('light');
          }
        } else if (d > 44 && d < 150) {
          const homeDist = Math.hypot(bot.x - bot.homeX, bot.y - bot.homeY);
          if (homeDist < 95) {
            const speed = 138 * endlessSpd * hailMul;
            const dx = Math.cos(bot.aimAngle) * speed * dt;
            const dy = Math.sin(bot.aimAngle) * speed * dt;
            this.moveCircle(bot, dx, dy, bot.radius);
            moving = true;
          } else {
            const hx = bot.homeX - bot.x;
            const hy = bot.homeY - bot.y;
            const hd = Math.hypot(hx, hy) || 1;
            this.moveCircle(bot, (hx / hd) * 130 * endlessSpd * hailMul * dt, (hy / hd) * 130 * endlessSpd * hailMul * dt, bot.radius);
            moving = true;
          }
        }
      } else {
        if (!directLOS && alignSlot) {
          // Step into line with the doorway so we have a clean firing lane through the boards.
          const towardBotX = bot.x - alignSlot.x;
          const towardBotY = bot.y - alignSlot.y;
          const len = Math.hypot(towardBotX, towardBotY) || 1;
          const px = alignSlot.x + (towardBotX / len) * 30;
          const py = alignSlot.y + (towardBotY / len) * 30;
          const dx = px - bot.x;
          const dy = py - bot.y;
          const distP = Math.hypot(dx, dy);
          if (distP > 4) {
            const speed = 128 * endlessSpd * hailMul;
            this.moveCircle(bot, (dx / distP) * speed * dt, (dy / distP) * speed * dt, bot.radius);
            moving = true;
          }
          bot.aimAngle = approachAngle(bot.aimAngle, Math.atan2(target.y - bot.y, target.x - bot.x), dt * 10);
        } else {
          bot.aimAngle = approachAngle(bot.aimAngle, Math.atan2(target.y - bot.y, target.x - bot.x), dt * 12);
          if (d < wep.range && directLOS) {
            if (bot.attackCd <= 0) {
              bot.attackCd = bot.attackDelay;
              bot.swingAnim = 0.13;
              bot.swingDur = 0.13;
              const pellets = wep.pellets || 1;
              for (let i = 0; i < pellets; i++) {
                const spreadRad = ((wep.spread || 2) * Math.PI) / 180;
                const a = bot.aimAngle + (Math.random() - 0.5) * 2 * spreadRad;
                this.spawnBullet({
                  x: bot.x + Math.cos(bot.aimAngle) * 15,
                  y: bot.y + Math.sin(bot.aimAngle) * 15,
                  angle: a,
                  speed: wep.speed || 880,
                  dmg: wep.dmg * (this.mode === 'zombie' ? this.survivorDmgMul : 1),
                  range: wep.range,
                  source: 'bot',
                  knock: wep.knock || 35,
                  color: 'rgba(160,235,220,0.9)',
                });
              }
              this.spawnMuzzle(bot.x + Math.cos(bot.aimAngle) * 15, bot.y + Math.sin(bot.aimAngle) * 15, bot.aimAngle, wep);
              this.lights.push({ x: bot.x, y: bot.y, r: 110, color: '#cfeee7', life: 0.08, maxLife: 0.08 });
              if (this.time - (this._lastBotShot || 0) > 0.12) {
                this._lastBotShot = this.time;
                this.audio.shoot(wep.sfx || 'pistol');
              }
            }
          }
        }
      }
    } else {
      // Move back to post and repair nearby barricades
      const dx = bot.homeX - bot.x;
      const dy = bot.homeY - bot.y;
      const d = Math.hypot(dx, dy);
      if (d > 18) {
        const ang = Math.atan2(dy, dx);
        const speed = (this.mode === 'survivor' && this.squadOrder === 'follow' ? 204 : 118) * endlessSpd * hailMul;
        this.moveCircle(bot, Math.cos(ang) * speed * dt, Math.sin(ang) * speed * dt, bot.radius);
        bot.aimAngle = approachAngle(bot.aimAngle, ang, dt * 8);
        moving = true;
      } else {
        const face = this.players.find((q) => q.alive);
        if (face) bot.aimAngle = approachAngle(bot.aimAngle, Math.atan2(face.y - bot.y, face.x - bot.x), dt * 4);
      }
      // repair damaged barricade within reach if no zombie is right next to it
      let repairSlot = null;
      let bestSlot = 105 * 105;
      for (const slot of this.map.slots) {
        if (!slot.boards.length) continue;
        const top = slot.boards[slot.boards.length - 1];
        if (top.hp >= top.max - 0.5) continue;
        const d2 = dist2(bot.x, bot.y, slot.x, slot.y);
        if (d2 < bestSlot) {
          bestSlot = d2;
          repairSlot = slot;
        }
      }
      if (repairSlot) {
        const top = repairSlot.boards[repairSlot.boards.length - 1];
        top.hp = Math.min(top.max, top.hp + 15 * dt);
        bot.aimAngle = Math.atan2(repairSlot.y - bot.y, repairSlot.x - bot.x);
        if (Math.random() < dt * 3) this.spawnWood(repairSlot.x, repairSlot.y, 1, Math.random() * 6, true);
      }
    }
    bot.moving = moving;
    if (moving) bot.walkPhase += dt * 12;
  }

  spawnTurnedHumanZombie(human) {
    const def = {
      ...ZOMBIES.fresh,
      id: 'turned',
      name: 'Turned Survivor',
      hp: 155,
      speed: 88,
      dmg: 15,
      attackDelay: 0.9,
      killPoints: 4,
      color: human.jacketColor || '#8a9a6a',
      dark: '#4a3a32',
      eye: '#ff6b5a',
    };
    const z = this.spawnZombieFromDef(def, human.x, human.y, {
      hpMul: 1,
      name: human.isPlayer ? 'Turned Survivor' : `${human.name} (Turned)`,
    });
    if (z) {
      this.spawnMist(human.x, human.y, 16);
    }
  }

  // ---------- Damage & death ----------
  damageHuman(h, amount, source, opts = {}) {
    if (!h.alive || this.roundOver) return;
    if (this.mode === 'zombie' && this.phase !== 'wave') return;
    if (h.isPlayer && h.invuln > 0) return;
    let dmg = amount;
    if (this.hasMutator('glass_cannon')) dmg *= this.getMutatorDamageMul();
    if (h.isPlayer) dmg *= h.mult.dmgTakenMul;
    const byPlayerZombie = source === 'zombiePlayer' || (source && source.isPlayerZombie);
    if (this.mode === 'zombie' && byPlayerZombie && !h.isPlayer) {
      const applied = Math.min(amount, Math.max(0, h.hp));
      this.stats.damageToSurvivors += applied;
      this.awardZombieDamagePoints(applied, h.x, h.y);
      this.recordBounty('zDamage', applied);
    }
    h.hp -= dmg;
    if (source === 'skylight') {
      this.stats.skylightDamage = true;
      this.stats.skylightHits = (this.stats.skylightHits || 0) + 1;
    }
    if (h.isPlayer && dmg > 0) this.resetCombo();
    if (opts.knock) {
      const k = h.isPlayer ? 0.85 : 1;
      h.knockVx = (h.knockVx || 0) + Math.cos(opts.angle || 0) * opts.knock * k;
      h.knockVy = (h.knockVy || 0) + Math.sin(opts.angle || 0) * opts.knock * k;
    }
    if (this.mode === 'survivor' && dmg > 0) this.waveDamage = (this.waveDamage || 0) + dmg;
    h.hurtTimer = 0;
    if (h.isPlayer) {
      this.hurtFlash = 1;
      this.shake = Math.min(14, this.shake + 3);
      this.audio.hurt();
      if (opts.slow) {
        h.slowTimer = Math.max(h.slowTimer, opts.slow);
      }
      if (h.hp <= 0) {
        this.humanDown(h, source);
      }
    } else {
      this.spawnBlood(h.x, h.y, 5, opts.angle || Math.random() * 6);
      if (h.hp <= 0) this.humanDown(h, source);
    }
  }

  humanDown(h, source) {
    if (!h.alive) return;
    h.alive = false;
    h.hp = 0;
    this.spawnBlood(h.x, h.y, 14, Math.random() * Math.PI * 2);
    this.renderer.stampBlood(h.x, h.y, 16, '#7a121c');
    if (h.isPlayer) {
      h.healChannel = null;
      h.boardChannel = null;
      h.reviveChannel = null;
      h.prompt = null;
      h.highlightSlot = null;
      h.nearSupply = null;
      h.progressUI = null;
      this.stats.timesTurned++;
      if (this.hasMutator('hardcore')) {
        h.status = 'turned';
        this.audio.zombieDie('classic');
        this.hooks.notify?.('Hardcore — you were turned. The run is over.', 'red');
        this.shake = Math.min(18, this.shake + 9);
        this.endRound(false);
        return;
      }
      if (this.coop && this.mode === 'survivor') {
        this.beginCoopBleedOut(h);
        return;
      }
      h.status = 'turned';
      this.audio.zombieDie('classic');
      const msg = h.playerIndex === 1 ? 'Player 2 was turned! Your squad fights on.' : 'You were turned! Spectating your squad...';
      this.hooks.notify?.(msg, 'red');
      this.spawnTurnedHumanZombie(h);
      this.shake = Math.min(18, this.shake + 9);
    } else {
      h.status = 'down';
      h.turnTimer = 1.35;
      this.stats.botsTurned++;
      if (this.mode === 'zombie') {
        const byPlayer = source === 'zombiePlayer' || (source && source.isPlayerZombie);
        if (byPlayer) this.stats.playerInfections++;
        this.stats.survivorsInfected = (this.stats.survivorsInfected || 0) + 1;
        this.recordBounty('zInfections', 1);
        const mult = 1 + (this.zombieUpgrades.virulence || 0) * 0.25;
        const bonus = Math.round(ZOMBIE_INFECT_POINTS * mult);
        this.addPoints(bonus, h.x, h.y - 18, false);
        this.addFloating(h.x, h.y - 40, 'INFECTED!', '#ff6a55', true);
        this.audio.hurt();
        this.audio.zombieGroan('fast', 0.9);
        this.hooks.notify?.(`${h.name} was turned! +${bonus} points`, 'gold');
      } else {
        this.audio.hurt();
        this.hooks.notify?.(`${h.name} was overwhelmed!`, 'red');
      }
    }
  }

  getWeaponKillId(opts = {}) {
    if (typeof opts.weaponId === 'string' && WEAPONS[opts.weaponId]) return opts.weaponId;
    if (opts.source !== 'player') return null;
    const owner = opts.owner && opts.owner.weapons ? opts.owner : this.player && this.player.weapons ? this.player : null;
    if (!owner || !owner.weapons) return null;
    if (opts.melee) {
      const meleeId = owner.weapons.melee || owner.melee?.id;
      return WEAPONS[meleeId] ? meleeId : null;
    }
    if (owner.activeSlot === 'gun' && owner.gun?.def?.id && WEAPONS[owner.gun.def.id]) return owner.gun.def.id;
    const meleeId = owner.weapons.melee || owner.melee?.id;
    if (WEAPONS[meleeId]) return meleeId;
    const gunId = owner.weapons.gun && WEAPONS[owner.weapons.gun] ? owner.weapons.gun : owner.gun?.def?.id;
    return gunId && WEAPONS[gunId] ? gunId : null;
  }

  damageZombie(z, dmg, opts = {}) {
    if (!z || z.dead) return;
    if (this.roundOver) return;
    const survivorHit = opts.source === 'player' || opts.source === 'bot' || opts.source === 'turret';
    if (survivorHit && this.hasMutator('glass_cannon')) dmg *= this.getMutatorDamageMul();
    if (survivorHit && z.isPlayerZombie && this.perks?.dmgTakenMul && this.perks.dmgTakenMul !== 1) dmg *= this.perks.dmgTakenMul;
    if (this.endless && (opts.source === 'player' || opts.source === 'bot' || opts.source === 'turret')) {
      dmg *= this.getEndlessDamageMul();
    }
    if (z.eliteDamageTakenMul && z.eliteDamageTakenMul !== 1) dmg *= z.eliteDamageTakenMul;
    z.hp -= dmg;
    z.hitFlash = 0.1;
    if (z.isPlayerZombie) {
      this.hurtFlash = Math.max(this.hurtFlash, 0.8);
      this.shake = Math.min(12, this.shake + 2);
      if (this.time - (this._lastZombieHurt || 0) > 0.18) {
        this._lastZombieHurt = this.time;
        this.audio.hurt();
      }
    }
    if (opts.knock) {
      const k = z.isPlayerZombie ? 0.45 : z.isBoss ? 0.18 : z.def.id === 'bloated' ? 0.55 : 1;
      z.knockVx += Math.cos(opts.angle || 0) * opts.knock * k;
      z.knockVy += Math.sin(opts.angle || 0) * opts.knock * k;
    }
    if (z.def.toxic && opts.source === 'player') {
      // ghoul toxic blood splashes; keep it visual only
    }
    const credits = opts.source === 'player' || opts.source === 'turret';
    if (credits) {
      this.stats.damageDealt += dmg;
      this.awardDamagePoints(dmg, z.x, z.y - z.radius, opts.owner);
    }
    if (opts.showNumber) {
      const show = this.floatingTexts.length < MAX_FLOATING;
      if (show) {
        this.addFloating(
          z.x + rand(-8, 8),
          z.y - z.radius - 6,
          `${Math.round(dmg)}`,
          opts.isCrit ? '#ffb347' : '#ffefc9',
          false
        );
      }
    }
    if (z.hp <= 0) {
      this.killZombie(z, opts);
    }
  }

  killZombie(z, opts = {}) {
    if (z.dead) return;
    z.dead = true;
    if (z.def?.screamer && this.screamerAlert && this.screamerAlert.zombieId === z.id && this.screamerAlert.phase !== 'active') {
      this.screamerAlert = null;
      this.hooks.updateHud?.(this);
    }
    const credits = opts.source === 'player' || opts.source === 'turret';
    this.audio.zombieDie(z.def.id);
    this.renderer.stampBlood(z.x, z.y, z.isBoss ? 26 : z.def.small ? 7 : 12, '#7a121c', Math.random() * 6);
    const gibCount = z.isBoss ? 26 : z.def.small ? 5 : 11;
    this.spawnBlood(z.x, z.y, gibCount, Math.random() * Math.PI * 2, z.isBoss ? 8 : 4);
    if (z.def.id === 'headcrab') this.spawnGore(z.x, z.y, '#b07a4c', 6);
    if (z.isBoss && !z.isPlayerZombie) {
      this.whiteFlash = 0.7;
      this.shake = Math.min(20, this.shake + 15);
      this.spawnExplosionFx(z.x, z.y, 90, '#ffb060', true);
      this.audio.explosion(true);
    }
    if (z.isPlayerZombie) {
      this.stats.zombieDeaths++;
      if (this.zombiePlayer === z) this.zombiePlayer = null;
      this.playerZombieDead = true;
      this.respawnTimer = ZOMBIE_RESPAWN_TIME;
      this.spawnMist(z.x, z.y, z.radius + 8);
      this.shake = Math.min(16, this.shake + 5);
      this.hooks.notify?.('You were destroyed — re-forming...', 'red');
      if (z.def.explosive && !z.playerDetonated) {
        this.pendingExplosions.push({
          x: z.x,
          y: z.y,
          radius: 88,
          dmg: 22 * this.humanDamageMul(),
          zombieDmg: this.mode === 'zombie' ? 0 : 26 * this.humanDamageMul(),
          source: 'bloated',
          color: '#b9f24d',
          bile: true,
          damageHumans: true,
          damageBarricades: false,
          timer: 0.07,
          big: false,
        });
      }
      if (z.def.spawnsCrab && this.zombies.length < 70) {
        this.delayedSpawns.push({
          timer: 0.12,
          fn: () => {
            if (!this.roundOver) this.spawnZombieFromDef(ZOMBIES.headcrab, z.x + rand(-10, 10), z.y + rand(-10, 10), {});
          },
        });
      }
      return;
    }
    const enemyId = z.def?.id;
    if (enemyId && (ZOMBIES[enemyId] || BOSSES[enemyId])) {
      unlockFieldGuide(this.profile, 'enemies', enemyId);
    }
    if (z.isBoss) {
      this.pushFeedEvent(`Boss slain: ${z.name}`, 'boss-kill');
    } else if (z.isElite) {
      this.pushFeedEvent(`Elite slain: ${z.name}`, 'elite');
    } else {
      this.pushFeedEvent(`Killed ${z.name}`, 'kill');
    }
    if (credits) {
      this.stats.kills++;
      const typeId = z.def?.id || 'unknown';
      this.stats.killsByType[typeId] = (this.stats.killsByType[typeId] || 0) + 1;
      const weaponId = this.getWeaponKillId(opts);
      if (weaponId) {
        if (!this.stats.killsByWeapon) this.stats.killsByWeapon = {};
        this.stats.killsByWeapon[weaponId] = (this.stats.killsByWeapon[weaponId] || 0) + 1;
      }
      if (z.isElite && z.eliteAffix) {
        this.stats.eliteKills = (this.stats.eliteKills || 0) + 1;
        if (!this.stats.eliteKillsByAffix) this.stats.eliteKillsByAffix = {};
        this.stats.eliteKillsByAffix[z.eliteAffix] = (this.stats.eliteKillsByAffix[z.eliteAffix] || 0) + 1;
      }
      if (opts.source === 'player' && opts.melee) {
        this.stats.meleeKills = (this.stats.meleeKills || 0) + 1;
        this.recordBounty('meleeKills', 1);
      }
      if (this.weatherId === 'storm' && (this.lightningFlash || 0) > 0) {
        this.recordBounty('stormRevealKills', 1);
      }
      if (this.weatherId === 'snow' && this.blizzard && this.blizzard.state === 'active') {
        this.recordBounty('snowBlizzardKills', 1);
      }
      const pts = Math.max(1, z.killPoints || z.def.killPoints || 1);
      const comboMul = this.getComboPointsMul();
      const rewardOwner = opts.owner && opts.owner.mult ? opts.owner : this.player || (this.players && this.players[0]) || null;
      const luckyKillMul = rewardOwner?.mult?.killPointsMul || 1;
      const awardMul = comboMul * luckyKillMul;
      const award = awardMul !== 1 ? Math.max(1, Math.ceil(pts * awardMul - 1e-9)) : pts;
      this.addPoints(award, z.x, z.y - z.radius - 12, false);
      if (luckyKillMul > 1) this.maybeLuckySparkle(z.x, z.y - z.radius, rewardOwner);
      this.registerComboKill();
    }
    if (z.isBoss) {
      this.stats.bossKills++;
      const bossId = z.def?.id || z.bossType;
      if (bossId && BOSSES[bossId]) {
        this.stats.bossKillsByBoss[bossId] = (this.stats.bossKillsByBoss[bossId] || 0) + 1;
      }
      this.recordBounty('bossKills', 1);
      if (!credits) {
        const pts = Math.max(1, z.killPoints || 60);
        const luckyKillMul = this.player?.mult?.killPointsMul || 1;
        const award = luckyKillMul !== 1 ? Math.max(1, Math.ceil(pts * luckyKillMul - 1e-9)) : pts;
        this.addPoints(award, z.x, z.y - z.radius - 12, false);
      }
    }
    if (this.activeBoss === z) {
      this.activeBoss = null;
      this.hooks.banner?.(`${z.name} SLAIN`, `+${z.killPoints} points`, 'boss');
      this.audio.waveCleared();
    }
    // Drops
    if (this.mode === 'survivor') this.dropLoot(z);
    // Bloated explosion
    if (z.def.explosive) {
      this.pendingExplosions.push({
        x: z.x,
        y: z.y,
        radius: 88,
        dmg: 22 * this.humanDamageMul(),
        zombieDmg: this.mode === 'zombie' ? 0 : 26 * this.humanDamageMul(),
        source: 'bloated',
        color: '#b9f24d',
        bile: true,
        damageHumans: true,
        damageBarricades: false,
        timer: 0.07,
        big: false,
      });
    }
    // Volatile elite burst
    if (z.eliteAffix === 'volatile' && z.eliteDef) {
      const vol = z.eliteDef;
      this.pendingExplosions.push({
        x: z.x,
        y: z.y,
        radius: vol.explosionRadius || 92,
        dmg: (vol.explosionDamage || 26) * this.humanDamageMul(),
        zombieDmg: this.mode === 'zombie' ? 0 : (vol.explosionZombieDamage || 20) * this.humanDamageMul(),
        source: 'volatile',
        color: vol.color || '#ffd35c',
        bile: false,
        damageHumans: true,
        damageBarricades: false,
        timer: 0.08,
        big: false,
        humanKnock: 150,
      });
    }
    // Lacerator drops a headcrab
    if (z.def.spawnsCrab && this.zombies.length < 70) {
      this.delayedSpawns.push({
        timer: 0.12,
        fn: () => {
          if (!this.roundOver) this.spawnZombieFromDef(ZOMBIES.headcrab, z.x + rand(-10, 10), z.y + rand(-10, 10), {});
        },
      });
    }
  }

  dropLoot(z) {
    if (z.def?.supplyRunner) {
      this.dropSupplyRunnerBundle(z);
      return;
    }
    if (z.isBoss) {
      this.spawnPickup(z.x - 14, z.y, 'health');
      this.spawnPickup(z.x + 14, z.y, 'ammo');
      this.spawnPickup(z.x, z.y + 16, 'points');
      this.spawnComponentPickup(z.x, z.y - 16);
      return;
    }
    const roll = Math.random();
    const lootMul = this.getMutatorScarcityMul();
    if (roll < 0.1 * lootMul) this.spawnPickup(z.x, z.y, 'ammo');
    else if (roll < 0.16 * lootMul) this.spawnPickup(z.x, z.y, 'health');
    else if (roll < 0.19 * lootMul) this.spawnPickup(z.x, z.y, 'points');
    else if (roll < 0.27 * lootMul) this.spawnComponentPickup(z.x, z.y);
  }

  dropSupplyRunnerBundle(z) {
    const pk = this.spawnPickup(z.x, z.y, 'supply_pack');
    if (pk) {
      pk.life = SUPPLY_BUNDLE_PICKUP_LIFE;
      pk.maxLife = SUPPLY_BUNDLE_PICKUP_LIFE;
    }
    this.addFloating(z.x, z.y - z.radius - 16, 'SUPPLY DROP!', '#ffd678', true);
    this.hooks.notify?.(`${z.name} dropped a supply bundle — grab it for the squad!`, 'gold');
  }

  collectSupplyRunnerBundle(x, y, p = this.player || (this.players && this.players[0])) {
    const scarceMul = this.getMutatorScarcityMul();
    const luckyMul = p?.mult?.cachePointsMul || 1;
    const points = Math.max(1, Math.round(SUPPLY_RUNNER_POINTS * scarceMul * luckyMul));
    const boards = Math.max(1, Math.round(SUPPLY_RUNNER_BOARDS * scarceMul));
    const compId = pick(COMPONENT_ORDER);
    const comp = COMPONENTS[compId];
    this.addPoints(points, x, y - 28, false);
    for (const pl of this.players) {
      if (!pl.alive) continue;
      pl.boards = (pl.boards || 0) + boards;
      for (const type of Object.keys(pl.ammoReserves || {})) {
        const cap = this.maxReserve(type, pl);
        if (cap <= 0) continue;
        const add = Math.max(1, Math.round(cap * SUPPLY_RUNNER_AMMO_FRAC * scarceMul));
        pl.ammoReserves[type] = Math.min(cap, (pl.ammoReserves[type] || 0) + add);
      }
      if (!pl.components) pl.components = {};
      pl.components[compId] = (pl.components[compId] || 0) + 1;
    }
    this.addFloating(x, y - 38, 'SUPPLY BUNDLE', '#ffd678', true);
    this.hooks.notify?.(
      `Supply bundle collected: +${points} points, +${boards} boards, ammo and a ${comp?.name || 'weapon component'}!`,
      'gold'
    );
    return true;
  }

  spawnComponentPickup(x, y, componentId) {
    const id = componentId && COMPONENTS[componentId] ? componentId : pick(COMPONENT_ORDER);
    this.spawnPickup(x + rand(-6, 6), y + rand(-6, 6), 'comp_' + id);
  }

  // ---------- Workbench: crafting, scrapping & scrap discounts ----------
  getScrapDiscount(cost, p = this.player) {
    const scrap = p?.scrap || 0;
    const baseCost = Math.max(0, Number(cost) || 0);
    const voucherDiscount = p?.shopVoucher ? Math.floor(baseCost * 0.25) : 0;
    const afterVoucher = Math.max(0, baseCost - voucherDiscount);
    const discount = Math.min(scrap, Math.floor(afterVoucher * 0.5));
    return { finalCost: Math.max(0, afterVoucher - discount), discount, voucherDiscount };
  }

  getScrapValue(def, p = this.player) {
    if (!def) return 0;
    const base = def.isVariant ? Math.max(6, Math.round((def.price || 40) / 4)) : Math.max(3, Math.round((def.price || def.worth || 15) / 5));
    const mul = this.getMutatorScarcityMul() * (this.perks?.scrapMul || 1) * (p?.mult?.scrapMul || 1);
    return mul === 1 ? base : Math.max(1, Math.round(base * mul));
  }

  craftVariant(variantId, playerIndex = 0) {
    const deny = (msg) => {
      this.audio.deny();
      return { ok: false, msg };
    };
    const p = this.players[playerIndex] || (playerIndex === 0 ? this.player : null);
    if (this.mode !== 'survivor' || !p) return deny('Workbench unavailable');
    const def = WEAPONS[variantId];
    if (!def || !def.isVariant) return deny('Unknown assembly recipe');
    const comp = COMPONENTS[def.component];
    const have = p.components?.[def.component] || 0;
    if (have <= 0) return deny(`Need ${comp?.name || 'a component'}`);
    const baseDef = WEAPONS[def.variantOf];
    if (def.class === 'gun') {
      if (!p.gun || p.gun.def.id !== def.variantOf) return deny(`Equip ${baseDef.name} first`);
      p.components[def.component] = have - 1;
      p.weapons.gun = variantId;
      p.gun = { def, clip: def.clip };
      p.activeSlot = 'gun';
      p.reloading = false;
      p.attackCd = 0.15;
    } else {
      if (p.weapons.melee !== def.variantOf) return deny(`Equip ${baseDef.name} first`);
      p.components[def.component] = have - 1;
      p.weapons.melee = variantId;
      p.melee = def;
      p.activeSlot = 'melee';
      p.reloading = false;
      p.attackCd = 0.15;
    }
    this.profile.craftedVariants = this.profile.craftedVariants || {};
    const isNew = !this.profile.craftedVariants[variantId];
    this.profile.craftedVariants[variantId] = true;
    unlockFieldGuide(this.profile, 'weapons', variantId);
    saveProfile(this.profile);
    this.audio.build();
    this.audio.buy();
    this.hooks.notify?.(`Assembled ${def.name}!${isNew ? ' Variant catalogued in your profile.' : ''}`, 'gold');
    this.addFloating(p.x, p.y - 26, 'ASSEMBLED', '#ffd98a', true);
    return { ok: true, msg: `Assembled ${def.name}` };
  }

  scrapWeapon(slot, playerIndex = 0) {
    const deny = (msg) => {
      this.audio.deny();
      return { ok: false, msg };
    };
    const p = this.players[playerIndex] || (playerIndex === 0 ? this.player : null);
    if (this.mode !== 'survivor' || !p) return deny('Workbench unavailable');
    let def = null;
    if (slot === 'gun') {
      if (!p.gun) return deny('No firearm equipped');
      def = p.gun.def;
      p.gun = null;
      p.weapons.gun = null;
      p.reloading = false;
      p.activeSlot = 'melee';
      p.attackCd = 0.15;
    } else {
      if (!p.weapons.melee || p.weapons.melee === 'fists') return deny('No melee weapon to dismantle');
      def = p.melee || WEAPONS[p.weapons.melee];
      p.weapons.melee = 'fists';
      p.melee = WEAPONS.fists;
      p.activeSlot = 'melee';
      p.reloading = false;
      p.attackCd = 0.15;
    }
    const value = this.getScrapValue(def, p);
    p.scrap = (p.scrap || 0) + value;
    this.audio.build();
    this.hooks.notify?.(`Dismantled ${def.name} into ${value} scrap`, 'teal');
    this.addFloating(p.x, p.y - 26, `+${value} SCRAP`, '#9fe4ea', false);
    return { ok: true, msg: `Dismantled ${def.name} for ${value} scrap` };
  }

  // ---------- Points / shop ----------
  addPoints(amount, x, y, silent = false) {
    let scaled = this.endless ? amount * this.getEndlessPointsMul() : amount;
    scaled *= this.getMutatorPointsMul();
    const whole = Math.max(0, Math.round(scaled));
    if (whole <= 0) return;
    this.points += whole;
    this.stats.pointsEarned += whole;
    if (!silent && x !== undefined) {
      this.addFloating(x, y, `+${whole}`, '#f0c040', false);
    }
  }

  awardDamagePoints(dmg, x, y, p = this.player) {
    const gain = dmg * POINTS_PER_DAMAGE * (p?.mult?.pointsMul || 1);
    this.pointsRemainder += gain;
    const whole = Math.floor(this.pointsRemainder);
    if (whole > 0) {
      this.pointsRemainder -= whole;
      this.addPoints(whole, undefined, undefined, true);
    }
  }

  canOpenShopFor(i = 0) {
    if (this.mode !== 'survivor' || this.roundOver) return false;
    const p = this.players[i] || (i === 0 ? this.player : null);
    if (!p || !p.alive) return false;
    const c = this.map.crate;
    return dist2(p.x, p.y, c.x, c.y) <= SHOP_RADIUS * SHOP_RADIUS;
  }

  canOpenShop() {
    return this.canOpenShopFor(0);
  }

  buyItem(id, playerIndex = 0) {
    const p = this.players[playerIndex] || (playerIndex === 0 ? this.player : null);
    if (!p) return { ok: false, msg: 'Shop unavailable' };
    if (!p.alive) return { ok: false, msg: 'You are not alive' };
    const deny = (msg) => {
      this.audio.deny();
      return { ok: false, msg };
    };
    const charge = (baseCost) => {
      const { finalCost, discount, voucherDiscount } = this.getScrapDiscount(baseCost, p);
      if (this.points < finalCost) return null;
      this.points -= finalCost;
      this.stats.pointsSpent += finalCost;
      if (voucherDiscount > 0) p.shopVoucher = false;
      if (discount > 0) p.scrap = Math.max(0, (p.scrap || 0) - discount);
      return { paid: finalCost, discount, voucherDiscount };
    };
    const done = (msg, info) => {
      this.audio.buy();
      const notes = [];
      if (info && info.voucherDiscount > 0) notes.push(`−${info.voucherDiscount} voucher`);
      if (info && info.discount > 0) notes.push(`−${info.discount} scrap`);
      return {
        ok: true,
        msg: notes.length ? `${msg} (${notes.join(', ')})` : msg,
      };
    };
    // Weapons
    const weapon = WEAPONS[id];
    if (weapon && weapon.price !== null && weapon.price !== undefined && weapon.price > 0) {
      if (weapon.class === 'melee') {
        if (p.weapons.melee === id) return deny('Already equipped');
        const info = charge(weapon.price);
        if (!info) return deny('Not enough points');
        p.weapons.melee = id;
        p.melee = weapon;
        p.activeSlot = 'melee';
        p.reloading = false;
        p.attackCd = 0.15;
        unlockFieldGuide(this.profile, 'weapons', id);
        return done(`Equipped ${weapon.name}`, info);
      }
      if (weapon.class === 'gun') {
        if (p.gun && p.gun.def.id === id && p.gun.clip >= weapon.clip) {
          // allow buying for a refill + reserve top-up
          const info = charge(weapon.price);
          if (!info) return deny('Not enough points');
          p.gun.clip = weapon.clip;
          const cap = this.maxReserve(weapon.ammo, p);
          p.ammoReserves[weapon.ammo] = Math.min(cap, p.ammoReserves[weapon.ammo] + Math.round(cap * 0.5));
          return done(`Refilled ${weapon.name}`, info);
        }
        const info = charge(weapon.price);
        if (!info) return deny('Not enough points');
        p.weapons.gun = id;
        p.gun = { def: weapon, clip: weapon.clip };
        const cap = this.maxReserve(weapon.ammo, p);
        p.ammoReserves[weapon.ammo] = Math.min(cap, p.ammoReserves[weapon.ammo] + Math.round(cap * 0.5));
        p.activeSlot = 'gun';
        p.reloading = false;
        p.attackCd = 0.18;
        unlockFieldGuide(this.profile, 'weapons', id);
        return done(`Equipped ${weapon.name}`, info);
      }
    }
    // Ammo
    const ammoItem = SHOP_AMMO.find((a) => a.id === id);
    if (ammoItem) {
      const cap = this.maxReserve(ammoItem.ammo, p);
      if (p.ammoReserves[ammoItem.ammo] >= cap) return deny('Ammo already full');
      const info = charge(ammoItem.cost);
      if (!info) return deny('Not enough points');
      p.ammoReserves[ammoItem.ammo] = Math.min(cap, p.ammoReserves[ammoItem.ammo] + ammoItem.amount);
      return done(`Bought ${ammoItem.name}`, info);
    }
    // Supplies
    const supply = SHOP_SUPPLIES.find((s) => s.id === id);
    if (supply) {
      const cost = this.getAdjustedItemCost(id, supply.cost, p);
      const info = charge(cost);
      if (!info) return deny('Not enough points');
      if (id === 'supply_boards') p.boards += 4;
      else if (id === 'supply_medkit') p.medCharges += 2;
      else if (id === 'supply_rations') p.rations += 2;
      else if (id === 'supply_grenade') p.grenades += 1;
      else if (id === 'supply_molotov') p.molotovs = (p.molotovs || 0) + 1;
      else if (id === 'supply_trap') p.traps = (p.traps || 0) + 1;
      else if (id === 'supply_turret') p.turretKits += 1;
      return done(`Bought ${supply.name}`, info);
    }
    // Trinkets
    const trinket = TRINKETS[id];
    if (trinket) {
      if (p.trinkets.includes(id)) return deny('Already own this trinket');
      if (p.trinkets.length >= MAX_TRINKETS_IN_RUN) return deny('Trinket slots full (3 max)');
      const info = charge(trinket.price);
      if (!info) return deny('Not enough points');
      p.trinkets.push(id);
      unlockFieldGuide(this.profile, 'trinkets', id);
      this.recomputeMultipliers(false, p);
      return done(`Installed ${trinket.name}`, info);
    }
    return deny('Unknown item');
  }

  // ---------- Zombies ----------
  spawnBoss(bossId, modifierId = null, opts = {}) {
    const def = BOSSES[bossId];
    if (!def) return null;
    const mod = BOSS_RUSH_MODIFIERS[modifierId] || null;
    const spawn = this.pickSpawnPoint(true);
    const hp = Math.round(def.hp * this.difficulty.hp * (mod?.hpMul || 1));
    const z = this.createZombie(def, spawn.x, spawn.y, hp, {
      isBoss: true,
      name: def.name,
      scaleDiff: this.difficulty.hp,
    });
    if (mod?.speedMul) z.speed *= mod.speedMul;
    if (mod?.attackDelayMul) z.attackDelayMul = mod.attackDelayMul;
    z.bossModifier = mod?.id || null;
    z.bossModifierName = mod?.name || null;
    z.killPoints = def.killPoints;
    this.activeBoss = z;
    this.zombies.push(z);
    this.pushFeedEvent(`Boss incoming: ${def.name}`, 'boss');
    this.audio.bossRoar();
    this.audio.setIntensity(1);
    this.shake = Math.min(18, this.shake + 10);
    if (!opts.quiet) {
      this.hooks.banner?.(`${def.name.toUpperCase()} APPROACHES`, `${def.title} · ${def.desc}`, 'boss');
      this.hooks.notify?.(`${def.name} has entered the map!`, 'red');
    }
    this.spawnMist(spawn.x, spawn.y, 30);
    return z;
  }

  pickSpawnPoint(boss = false) {
    const humans = this.getAliveHumans();
    if (!humans.length) return pick(this.map.spawns);
    let best = null;
    let bestScore = -1;
    for (let attempt = 0; attempt < 8; attempt++) {
      const sp = pick(this.map.spawns);
      let minD = Infinity;
      for (const h of humans) minD = Math.min(minD, dist(sp.x, sp.y, h.x, h.y));
      const jitter = Math.random();
      const score = minD + jitter * 120 + (boss ? jitter * 140 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = sp;
      }
    }
    return best || pick(this.map.spawns);
  }

  spawnZombie(defId) {
    const def = ZOMBIES[defId];
    if (!def) return null;
    const sp = this.pickSpawnPoint(false);
    const diffHp = this.mode === 'zombie' ? 1 : this.difficulty.hp;
    const waveHpMul = def.waveHpGrowth ? 1 + Math.max(0, this.wave - def.minWave) * def.waveHpGrowth : 1;
    const hp = Math.round(def.hp * diffHp * waveHpMul);
    const z = this.createZombie(def, sp.x + rand(-6, 6), sp.y + rand(-6, 6), hp, {});
    this.zombies.push(z);
    if (this.canSpawnElite(def) && Math.random() < ELITE_SPAWN_CHANCE) {
      this.makeElite(z, pick(ELITE_AFFIX_ORDER));
    }
    this.spawnMist(sp.x, sp.y, def.small ? 8 : 13);
    if (def.screamer) {
      this.screamerAlert = {
        phase: 'spotted',
        timer: SCREAMER_SPAWN_ALERT_TIME,
        max: SCREAMER_SPAWN_ALERT_TIME,
        x: z.x,
        y: z.y,
        radius: 0,
        buffed: 0,
        zombieId: z.id,
        speedPct: Math.round((SCREAMER_SPEED_MUL - 1) * 100),
      };
      this.pushFeedEvent('Screamer spotted in the horde', 'boss');
      this.hooks.notify?.('Screamer spotted — silence it before it shrieks!', 'red');
      this.hooks.updateHud?.(this);
    }
    return z;
  }

  canSpawnElite(def) {
    return this.mode === 'survivor' && !this.bossRush && !!def && !def.isBoss && !def.supplyRunner && !def.screamer && !def.brute;
  }

  makeElite(z, affixId) {
    if (!z || z.isBoss || z.isPlayerZombie || this.mode === 'zombie' || this.bossRush) return z;
    if (z.def?.supplyRunner || z.def?.screamer || z.def?.brute) return z;
    const affix = ELITE_AFFIXES[affixId];
    if (!affix) return z;
    z.isElite = true;
    z.eliteAffix = affix.id;
    z.eliteDef = affix;
    z.name = `${affix.name} ${z.def.name}`;
    z.killPoints = Math.max(1, (z.def.killPoints || z.killPoints || 2) + ELITE_KILL_POINT_BONUS);
    if (affix.damageResist) z.eliteDamageTakenMul = Math.max(0.05, 1 - affix.damageResist);
    if (affix.speedMul && affix.speedMul !== 1) z.speed *= affix.speedMul;
    if (affix.attackDelayMul && affix.attackDelayMul !== 1) {
      z.attackDelayMul = (z.attackDelayMul || 1) * affix.attackDelayMul;
    }
    return z;
  }

  spawnZombieFromDef(def, x, y, opts = {}) {
    const baseHp = def.hp || 100;
    const hp = Math.round(baseHp * (opts.hpMul || 1) * (def.id === 'turned' || this.mode === 'zombie' ? 1 : this.difficulty.hp));
    const z = this.createZombie(def, x, y, hp, opts);
    z.killPoints = def.killPoints || 2;
    this.zombies.push(z);
    return z;
  }

  createZombie(def, x, y, hp, opts = {}) {
    const edge = Math.max(14, this.player?.radius || 14, def.radius || 0);
    const safeX = clamp(x, edge + 4, this.map.pxW - edge - 4);
    const safeY = clamp(y, edge + 4, this.map.pxH - edge - 4);
    return {
      id: (this._zombieId = (this._zombieId || 0) + 1),
      def,
      x: safeX,
      y: safeY,
      radius: def.radius,
      hp,
      hpMax: hp,
      speed: def.speed * (0.94 + Math.random() * 0.12) * this.getMutatorZombieSpeedMul(),
      angle: Math.random() * Math.PI * 2,
      attackCd: 0.2 + Math.random() * 0.5,
      hitFlash: 0,
      knockVx: 0,
      knockVy: 0,
      seed: Math.random() * 12,
      isBoss: !!opts.isBoss,
      name: opts.name || def.name,
      killPoints: def.killPoints || 2,
      dead: false,
      slowTimer: 0,
      rootTimer: 0,
      lungeCd: 1.2 + Math.random() * 2,
      lungeTimer: 0,
      specialCd: 2.2 + Math.random() * 1.5,
      summonCd: 3.5,
      screamBuffTimer: 0,
      screamFx: 0,
      screamFxRadius: 0,
      burnTimer: 0,
      burnTick: 0,
      burnTickInterval: 0.35,
      burnDamage: 3,
      burnOwner: null,
      burnWeaponId: null,
      burnSource: 'player',
      windup: 0,
      windupType: null,
      telegraph: 0,
      telegraphMax: 0,
      telegraphR: 0,
      moving: false,
      walkPhase: 0,
      groans: 0,
      spawnT: 0,
      bossType: opts.isBoss ? def.id : null,
    };
  }

  updateScreamerAlert(dt) {
    if (!this.screamerAlert) return;
    if (this.roundOver) {
      this.screamerAlert = null;
      this.hooks.updateHud?.(this);
      return;
    }
    this.screamerAlert.timer -= dt;
    if (this.screamerAlert.timer <= 0) {
      this.screamerAlert = null;
      this.hooks.updateHud?.(this);
    }
  }

  updateZombies(dt) {
    const humans = this.getAliveHumans();
    if (!humans.length) return;
    const flow = this.flow;
    const cols = this.map.cols;
    const rows = this.map.rows;

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (z.dead) continue;
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      z.attackCd -= dt;
      z.lungeCd -= dt;
      z.specialCd -= dt;
      z.summonCd -= dt;
      z.slowTimer = Math.max(0, z.slowTimer - dt);
      z.rootTimer = Math.max(0, (z.rootTimer || 0) - dt);
      z.screamBuffTimer = Math.max(0, (z.screamBuffTimer || 0) - dt);
      z.screamFx = Math.max(0, (z.screamFx || 0) - dt);
      if (z.telegraph > 0) z.telegraph -= dt;
      if ((z.burnTimer || 0) > 0) {
        z.burnTimer = Math.max(0, z.burnTimer - dt);
        z.burnTick = (z.burnTick || 0) - dt;
        if (z.burnTimer > 0 && z.burnTick <= 0.0001) {
          z.burnTick = z.burnTickInterval || 0.35;
          this.damageZombie(z, z.burnDamage || 3, {
            source: z.burnSource || 'player',
            owner: z.burnOwner || null,
            weaponId: z.burnWeaponId || null,
            knock: 0,
            showNumber: false,
          });
          if (z.dead) continue;
        }
      }

      // Knockback motion (a rooted zombie stays put)
      if ((z.rootTimer || 0) <= 0) {
        if (Math.abs(z.knockVx) + Math.abs(z.knockVy) > 1) {
          this.moveCircle(z, z.knockVx * dt, z.knockVy * dt, z.radius);
          const f = Math.exp(-7 * dt);
          z.knockVx *= f;
          z.knockVy *= f;
        }
      } else {
        z.knockVx = 0;
        z.knockVy = 0;
      }

      // Find nearest alive human
      let target = null;
      let targetD = Infinity;
      for (const h of humans) {
        const d = dist(z.x, z.y, h.x, h.y);
        if (d < targetD) {
          targetD = d;
          target = h;
        }
      }
      if (!target) continue;

      if (z.isPlayerZombie) {
        this.controlPlayerZombie(z, dt, humans);
        continue;
      }

      // Boss windup resolution
      if (z.windup > 0) {
        z.windup -= dt;
        if (z.windup <= 0) {
          this.resolveZombieWindup(z, target);
        }
        continue;
      }

      const def = z.def;
      // Screamer windup: winds up in place before shrieking
      if (def.screamer && z.specialCd <= 0) {
        z.windup = SCREAMER_WINDUP_TIME;
        z.windupType = 'shriek';
        z.telegraph = SCREAMER_WINDUP_TIME;
        z.telegraphMax = SCREAMER_WINDUP_TIME;
        z.telegraphR = SCREAMER_SHRIEK_RADIUS;
        z.angle = Math.atan2(target.y - z.y, target.x - z.x);
        this.audio.screamerWindup?.();
        this.screamerAlert = {
          phase: 'warn',
          timer: SCREAMER_WINDUP_TIME,
          max: SCREAMER_WINDUP_TIME,
          x: z.x,
          y: z.y,
          radius: SCREAMER_SHRIEK_RADIUS,
          buffed: 0,
          zombieId: z.id,
          speedPct: Math.round((SCREAMER_SPEED_MUL - 1) * 100),
        };
        this.hooks.notify?.('Screamer is winding up a shriek!', 'red');
        this.hooks.updateHud?.(this);
        continue;
      }
      // Spitter lob: corrosive glob that leaves a damaging pool
      if (def.spitter && targetD > 85 && targetD < 360 && z.specialCd <= 0 && this.hasLineOfSight(z.x, z.y, target.x, target.y)) {
        z.specialCd = 3.0 + Math.random() * 0.7;
        z.angle = Math.atan2(target.y - z.y, target.x - z.x);
        this.projectiles.push({
          type: 'glob',
          x: z.x + Math.cos(z.angle) * 14,
          y: z.y + Math.sin(z.angle) * 14,
          vx: Math.cos(z.angle) * 235,
          vy: Math.sin(z.angle) * 235,
          dmg: def.dmg * this.humanDamageMul(),
          life: 1.8,
          seed: Math.random() * 8,
          radius: 6,
          corrosive: true,
        });
        this.audio.zombieGroan('bloated', 0.7);
        this.spawnMist(z.x + Math.cos(z.angle) * 14, z.y + Math.sin(z.angle) * 14, 5);
        continue;
      }
      // Special ranged spit
      if (def.ranged && targetD > 85 && targetD < 360 && z.specialCd <= 0 && this.hasLineOfSight(z.x, z.y, target.x, target.y)) {
        z.specialCd = 2.7 + Math.random() * 0.8;
        z.angle = Math.atan2(target.y - z.y, target.x - z.x);
        this.projectiles.push({
          type: 'glob',
          x: z.x + Math.cos(z.angle) * 14,
          y: z.y + Math.sin(z.angle) * 14,
          vx: Math.cos(z.angle) * 235,
          vy: Math.sin(z.angle) * 235,
          dmg: 12 * this.humanDamageMul(),
          life: 1.8,
          seed: Math.random() * 8,
          radius: 6,
        });
        this.audio.zombieGroan('bloated', 0.7);
        this.spawnMist(z.x + Math.cos(z.angle) * 14, z.y + Math.sin(z.angle) * 14, 5);
        continue;
      }

      // Boss abilities
      if (z.isBoss) {
        const bossType = z.bossType;
        if (bossType === 'butcher') {
          if (z.specialCd <= 0 && (targetD < 96 || this.nearBarricade(z.x, z.y, 72))) {
            z.specialCd = 4.6;
            z.windup = 0.55;
            z.windupType = 'slam';
            z.telegraph = 0.55;
            z.telegraphMax = 0.55;
            z.telegraphR = 96;
            z.angle = Math.atan2(target.y - z.y, target.x - z.x);
            this.audio.growlBoss();
            continue;
          }
        } else if (bossType === 'nightmare') {
          if ((z.rootTimer || 0) <= 0 && z.specialCd <= 0 && targetD > 120 && targetD < 420) {
            z.specialCd = 5.5;
            const ang = Math.atan2(target.y - z.y, target.x - z.x);
            const bx = target.x - Math.cos(ang) * 88;
            const by = target.y - Math.sin(ang) * 88;
            if (!this.circleHitsSolid(bx, by, z.radius)) {
              this.spawnMist(z.x, z.y, 22);
              z.x = bx;
              z.y = by;
              this.spawnMist(z.x, z.y, 22);
              this.audio.zombieGroan('lurker', 1);
              this.audio.shoot('crossbow');
              z.windup = 0.22;
              z.windupType = 'blinkStrike';
              z.angle = ang;
              continue;
            }
          }
        } else if (bossType === 'bonemesh') {
          if (z.specialCd <= 0 && targetD < 520 && this.hasLineOfSight(z.x, z.y, target.x, target.y)) {
            z.specialCd = 4.2;
            const baseAng = Math.atan2(target.y - z.y, target.x - z.x);
            for (let k = -2; k <= 2; k++) {
              const a = baseAng + k * 0.2;
              this.projectiles.push({
                type: 'bone',
                x: z.x + Math.cos(a) * 16,
                y: z.y + Math.sin(a) * 16,
                vx: Math.cos(a) * 300,
                vy: Math.sin(a) * 300,
                dmg: 12 * this.humanDamageMul(),
                life: 2.2,
                radius: 5,
              });
            }
            this.audio.melee('heavy');
            z.telegraph = 0.3;
            z.telegraphMax = 0.3;
            z.telegraphR = 26;
            this.spawnMist(z.x, z.y, 12);
          }
          if (z.summonCd <= 0) {
            z.summonCd = 11;
            const spots = this.map.spawns;
            const count = this.difficultyId === 'standard' ? 2 : 3;
            for (let k = 0; k < count; k++) {
              const sp = pick(spots);
              const add = this.createZombie(ZOMBIES[Math.random() < 0.5 ? 'fresh' : 'classic'], sp.x, sp.y, Math.round(ZOMBIES.classic.hp * (this.mode === 'zombie' ? 1 : this.difficulty.hp)), {});
              this.zombies.push(add);
              this.spawnMist(sp.x, sp.y, 12);
            }
            this.hooks.notify?.('Bonemesh calls the horde to its side!', 'red');
            this.audio.growlBoss();
          }
        }
        // boss slam handled via windup below
      }

      // Lunge for fast zombies
      if (def.lunge) {
        if (z.lungeTimer > 0) z.lungeTimer -= dt;
        else if ((z.rootTimer || 0) <= 0 && z.lungeCd <= 0 && targetD > 70 && targetD < 175 && this.hasLineOfSight(z.x, z.y, target.x, target.y)) {
          z.lungeCd = 3.3;
          z.lungeTimer = 0.34;
          z.angle = Math.atan2(target.y - z.y, target.x - z.x);
        }
      }

      // Direct attack on a human
      const reach = z.radius + target.radius + 9 + (def.meleeReach || 0);
      if (targetD <= reach && z.attackCd <= 0) {
        z.angle = Math.atan2(target.y - z.y, target.x - z.x);
        z.attackCd = def.attackDelay * (z.attackDelayMul || 1) * (0.9 + Math.random() * 0.2);
        this.damageHuman(target, def.dmg * this.humanDamageMul(), z, {
          slow: def.toxic ? 1.4 : 0,
          angle: z.angle,
          knock: def.brute ? BRUTE_KNOCKBACK : 0,
        });
        if (def.brute) {
          this.shake = Math.min(18, this.shake + (target.isPlayer ? 7 : 3));
        }
        this.spawnBlood(target.x - Math.cos(z.angle) * 8, target.y - Math.sin(z.angle) * 8, 4, z.angle + Math.PI);
        if (target.isPlayer) this.audio.hitFlesh();
        continue;
      }

      // Determine movement
      let moveX = 0;
      let moveY = 0;
      let speed = z.speed;
      if (z.lungeTimer > 0) speed *= 1.85;
      if (z.slowTimer > 0) speed *= 0.6;
      if ((z.screamBuffTimer || 0) > 0) speed *= SCREAMER_SPEED_MUL;
      if (this.weather?.zombieSpeedMul != null) speed *= this.weather.zombieSpeedMul;

      const directLOS = targetD < 280 && this.hasLineOfSight(z.x, z.y, target.x, target.y);
      const masked = this.weather?.maskedFootsteps || 0;
      if (masked && !directLOS && targetD > 180) speed *= 1 - masked;
      let blockedSlot = null;
      const noise = this.airdropNoise;
      const lured =
        noise && noise.timer > 0 && dist2(z.x, z.y, noise.x, noise.y) < noise.radius * noise.radius;

      if (lured) {
        const dNoise = dist(z.x, z.y, noise.x, noise.y);
        let tx = noise.x;
        let ty = noise.y;
        if (dNoise < 34) {
          const orbit = this.time * 1.35 + z.seed * 2.1;
          tx = noise.x + Math.cos(orbit) * 28;
          ty = noise.y + Math.sin(orbit) * 28;
        }
        const ang = Math.atan2(ty - z.y, tx - z.x);
        moveX = Math.cos(ang);
        moveY = Math.sin(ang);
        z.angle = approachAngle(z.angle, ang, 6 * dt + 0.1);
      } else if (directLOS && targetD > reach * 0.75) {
        const ang = Math.atan2(target.y - z.y, target.x - z.x);
        moveX = Math.cos(ang);
        moveY = Math.sin(ang);
        z.angle = approachAngle(z.angle, ang, 6 * dt + 0.1);
      } else if (!directLOS) {
        const gx = Math.floor(z.x / TILE);
        const gy = Math.floor(z.y / TILE);
        const idx = gy * cols + gx;
        const curDist = flow ? flow[idx] : Infinity;
        let bestDist = curDist;
        let bestCell = null;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (!ox && !oy) continue;
            const nx = gx + ox;
            const ny = gy + oy;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
            const nIdx = ny * cols + nx;
            if (this.map.solid[nIdx]) continue;
            if (ox !== 0 && oy !== 0) {
              // prevent cutting corners
              if (this.map.solid[gy * cols + nx] || this.map.solid[ny * cols + gx]) continue;
              const slotA = this.slotByTile.get(gy * cols + nx);
              const slotB = this.slotByTile.get(ny * cols + gx);
              if ((slotA && slotA.boards.length) || (slotB && slotB.boards.length)) continue;
            }
            const d = flow ? flow[nIdx] : Infinity;
            if (d < bestDist - 0.0001) {
              bestDist = d;
              bestCell = { gx: nx, gy: ny, idx: nIdx, dist: d };
            }
          }
        }
        if (bestCell) {
          const slot = this.slotByTile.get(bestCell.idx);
          if (slot && slot.boards.length) {
            blockedSlot = slot;
            const ang = Math.atan2(slot.y - z.y, slot.x - z.x);
            moveX = Math.cos(ang);
            moveY = Math.sin(ang);
            z.angle = approachAngle(z.angle, ang, 8 * dt + 0.12);
          } else {
            const cx = bestCell.gx * TILE + TILE / 2;
            const cy = bestCell.gy * TILE + TILE / 2;
            const ang = Math.atan2(cy - z.y, cx - z.x);
            moveX = Math.cos(ang);
            moveY = Math.sin(ang);
            z.angle = approachAngle(z.angle, ang, 6 * dt + 0.1);
          }
        } else {
          // No path: steer directly
          const ang = Math.atan2(target.y - z.y, target.x - z.x);
          moveX = Math.cos(ang);
          moveY = Math.sin(ang);
        }
      } else {
        // Close but not attacking (attack cooldown) - hold position, face target
        z.angle = approachAngle(z.angle, Math.atan2(target.y - z.y, target.x - z.x), 6 * dt);
      }

      // Rooted zombies cannot move while the trap holds them
      if ((z.rootTimer || 0) > 0) {
        moveX = 0;
        moveY = 0;
      }

      // Attack a barricade if it blocks the way
      if (blockedSlot) {
        const dSlot = dist(z.x, z.y, blockedSlot.x, blockedSlot.y);
        const stopD = z.radius + 26;
        if (dSlot <= stopD) {
          moveX = 0;
          moveY = 0;
          if (z.attackCd <= 0) {
            z.attackCd = def.attackDelay * (z.attackDelayMul || 1) * 1.05;
            this.zombieHitBarricade(z, blockedSlot);
          }
        }
      }
      // Also if adjacent to a barricade that is between it and target (for directLOS false case when tile itself overlaps)
      if (!blockedSlot && z.attackCd <= 0) {
        const nearSlot = this.findBlockingBarricade(z, target);
        if (nearSlot && dist(z.x, z.y, nearSlot.x, nearSlot.y) < z.radius + 34) {
          z.attackCd = def.attackDelay * (z.attackDelayMul || 1) * 1.05;
          this.zombieHitBarricade(z, nearSlot);
        }
      }

      if (moveX !== 0 || moveY !== 0) {
        // add a little wobble to prevent conga lines
        const wobble = Math.sin(this.time * 2 + z.seed) * 0.12;
        const ca = Math.cos(wobble);
        const sa = Math.sin(wobble);
        const wx = moveX * ca - moveY * sa;
        const wy = moveX * sa + moveY * ca;
        this.moveCircle(z, wx * speed * dt, wy * speed * dt, z.radius);
        z.moving = true;
        z.walkPhase += dt * 8;
      } else {
        z.moving = false;
      }
    }

    // Separation among zombies
    const zs = this.zombies;
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i];
      if (a.dead) continue;
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = a.radius + b.radius - 2;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.001 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          const wa = b.isBoss ? 1 : a.isBoss ? 0 : 1;
          const wb = a.isBoss ? 1 : b.isBoss ? 0 : 1;
          this.moveCircle(a, -nx * push * wa * 0.5, -ny * push * wa * 0.5, a.radius);
          this.moveCircle(b, nx * push * wb * 0.5, ny * push * wb * 0.5, b.radius);
        }
      }
    }
    // Keep zombies from sitting inside humans
    for (const z of zs) {
      if (z.dead) continue;
      for (const h of humans) {
        const dx = z.x - h.x;
        const dy = z.y - h.y;
        const minD = z.radius + h.radius - 3;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.001 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = minD - d;
          this.moveCircle(z, (dx / d) * push, (dy / d) * push, z.radius);
        }
      }
    }

    // Occasional ambient groans
    if (this.zombies.length && this.time - (this._lastGroan || 0) > 0.45) {
      this._lastGroan = this.time;
      if (Math.random() < 0.55) {
        const z = pick(this.zombies);
        if (z && !z.isBoss) this.audio.zombieGroan(z.def.id, 0.55);
      }
    }
  }

  resolveZombieWindup(z, target) {
    if (z.windupType === 'slam') {
      this.telegraphRing(z.x, z.y, 96);
      this.shake = Math.min(18, this.shake + 9);
      this.audio.explosion(false);
      this.spawnExplosionFx(z.x, z.y, 70, '#ffb060', false);
      for (const h of this.getAliveHumans()) {
        const d = dist(z.x, z.y, h.x, h.y);
        if (d < 96 + h.radius) {
          this.damageHuman(h, 20 * this.humanDamageMul(), z, { angle: Math.atan2(h.y - z.y, h.x - z.x) });
        }
      }
      for (const slot of this.map.slots) {
        if (!slot.boards.length) continue;
        const d = dist(z.x, z.y, slot.x, slot.y);
        if (d < 112) {
          this.damageBarricade(slot, 95);
        }
      }
    } else if (z.windupType === 'blinkStrike') {
      const h = target || this.getAliveHumans()[0];
      if (h && dist(z.x, z.y, h.x, h.y) < 60) {
        this.damageHuman(h, 18 * this.humanDamageMul(), z, { angle: Math.atan2(h.y - z.y, h.x - z.x) });
        this.spawnBlood(h.x, h.y, 6, z.angle);
      }
    } else if (z.windupType === 'shriek') {
      const radius = SCREAMER_SHRIEK_RADIUS;
      let buffed = 0;
      for (const other of this.zombies) {
        if (other.dead || other === z) continue;
        if (dist(z.x, z.y, other.x, other.y) > radius) continue;
        other.screamBuffTimer = Math.max(other.screamBuffTimer || 0, SCREAMER_BUFF_TIME);
        buffed++;
      }
      z.specialCd = rand(SCREAMER_COOLDOWN_MIN, SCREAMER_COOLDOWN_MAX);
      z.screamFx = 0.5;
      z.screamFxRadius = radius;
      this.audio.screamerShriek?.();
      this.hooks.banner?.('SCREAMER SHRIEK', 'Nearby zombies are surging — silence the Screamer or back away', 'boss');
      this.hooks.notify?.('Screamer shriek! Nearby zombies speed up!', 'red');
      this.pushFeedEvent('Screamer shrieked', 'boss');
      this.screamerAlert = {
        phase: 'active',
        timer: SCREAMER_BUFF_TIME,
        max: SCREAMER_BUFF_TIME,
        x: z.x,
        y: z.y,
        radius,
        buffed,
        zombieId: z.id,
        speedPct: Math.round((SCREAMER_SPEED_MUL - 1) * 100),
      };
      this.lights.push({ x: z.x, y: z.y, r: 260, color: '#ff9b8a', life: 0.22, maxLife: 0.22 });
      this.shake = Math.min(14, this.shake + 4);
      this.hooks.updateHud?.(this);
    }
    z.windupType = null;
    z.windup = 0;
  }

  nearBarricade(x, y, r) {
    for (const slot of this.map.slots) {
      if (!slot.boards.length) continue;
      if (dist2(x, y, slot.x, slot.y) < (r + 40) * (r + 40)) return true;
    }
    return false;
  }

  findBlockingBarricade(z, target) {
    for (const slot of this.map.slots) {
      if (!slot.boards.length) continue;
      if (dist2(z.x, z.y, slot.x, slot.y) > 58 * 58) continue;
      // Is the barricade roughly between the zombie and its target?
      const toT = Math.atan2(target.y - z.y, target.x - z.x);
      const toS = Math.atan2(slot.y - z.y, slot.x - z.x);
      if (Math.abs(angleDiff(toT, toS)) < 1.1) return slot;
    }
    return null;
  }

  zombieHitBarricade(z, slot) {
    if (!slot.boards.length) return;
    let dmg = z.isBoss ? 56 : z.def.dmg * 2.35 + 6;
    if (z.def?.brute) dmg *= BRUTE_BARRICADE_DAMAGE_MUL;
    if (this.time - (this._lastBoardHitSound || 0) > 0.13) {
      this._lastBoardHitSound = this.time;
      this.audio.build();
    }
    this.spawnWood(slot.x, slot.y, 4, Math.atan2(slot.y - z.y, slot.x - z.x));
    this.damageBarricade(slot, dmg);
  }

  damageBarricade(slot, dmg) {
    if (!slot.boards.length) return;
    const top = slot.boards[slot.boards.length - 1];
    top.hp -= dmg;
    this.spawnWood(slot.x, slot.y, 3, Math.random() * 6);
    if (top.hp <= 0) {
      slot.boards.pop();
      this.audio.boardBreak();
      this.spawnWoodBurst(slot.x, slot.y, 16);
      this.addFloating(slot.x, slot.y - 18, 'BREACHED', '#ff8a5c', true);
      if (!slot.boards.length) {
        this.stats.barricadesLost = (this.stats.barricadesLost || 0) + 1;
        this.hooks.notify?.('A barricade was smashed open!', 'red');
        this.shake = Math.min(12, this.shake + 5);
      } else {
        this.hooks.notify?.(`Barricade damaged (${slot.boards.length} layer${slot.boards.length > 1 ? 's' : ''} left)`, 'red');
      }
      this.flowDirty = true;
    } else if (this.time - (this._lastTearNotify || 0) > 5) {
      this._lastTearNotify = this.time;
      this.hooks.notify?.('Zombies are tearing at a barricade!', 'red');
    }
  }

  // ---------- Turrets, bullets, projectiles ----------
  updateTurrets(dt) {
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      t.fireCd -= dt;
      if (t.life <= 0 || t.ammo <= 0) {
        this.spawnMist(t.x, t.y, 10);
        this.addParticle({ kind: 'smoke', x: t.x, y: t.y, vx: 0, vy: -10, life: 0.6, maxLife: 0.6, size: 8, color: 'rgba(120,140,150,0.4)', drag: 1 });
        this.turrets.splice(i, 1);
        continue;
      }
      const target = this.findNearestZombie(t.x, t.y, 380);
      if (target && this.hasLineOfSight(t.x, t.y, target.x, target.y, true)) {
        const ang = Math.atan2(target.y - t.y, target.x - t.x);
        t.angle = approachAngle(t.angle, ang, dt * 9);
        if (t.fireCd <= 0 && Math.abs(angleDiff(t.angle, ang)) < 0.25) {
          t.fireCd = 0.27;
          t.ammo--;
          this.spawnBullet({
            x: t.x + Math.cos(t.angle) * 16,
            y: t.y + Math.sin(t.angle) * 16,
            angle: t.angle + rand(-0.04, 0.04),
            speed: 900,
            dmg: 11,
            range: 430,
            source: 'turret',
            owner: t.ownerPlayer || null,
            knock: 30,
            color: 'rgba(140,235,240,0.95)',
          });
          this.spawnMuzzle(t.x + Math.cos(t.angle) * 16, t.y + Math.sin(t.angle) * 16, t.angle, { sfx: 'pistol' });
          this.lights.push({ x: t.x, y: t.y, r: 100, color: '#9fe8ef', life: 0.07, maxLife: 0.07 });
          if (this.turretSoundCd <= 0) {
            this.turretSoundCd = 0.14;
            this.audio.shoot('pistol');
          }
        }
      }
    }
  }

  spawnBullet({ x, y, angle, speed, dmg, range, source, owner = null, weaponId = null, knock = 0, ricochet = false, color }) {
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    this.bullets.push({
      x,
      y,
      vx,
      vy,
      speed,
      angle,
      dmg,
      source,
      owner: source,
      ownerPlayer: owner,
      weaponId,
      knock,
      ricochet,
      bounces: 0,
      color,
      life: range / speed,
      maxLife: range / speed,
      radius: 2,
      hitSet: new Set(),
      dead: false,
      isProjectile: false,
      kind: source === 'enemy' ? 'enemy' : 'player',
    });
  }

  spawnBolt(x, y, angle, def, dmg, source, owner = null, weaponId = null) {
    const speed = def.speed || 760;
    this.projectiles.push({
      type: 'bolt',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed,
      dmg,
      source,
      ownerPlayer: owner,
      weaponId,
      pierce: def.pierce || 0,
      explosive: def.explosive || null,
      knock: def.knock || 80,
      life: (def.range || 720) / speed,
      radius: 4,
      hitSet: new Set(),
      dead: false,
    });
  }

  updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }
      const speed = Math.hypot(b.vx, b.vy);
      const moveDist = speed * dt;
      const steps = Math.max(1, Math.ceil(moveDist / 9));
      const stepDt = dt / steps;
      let removed = false;
      for (let s = 0; s < steps && !removed; s++) {
        const nx = b.x + b.vx * stepDt;
        const ny = b.y + b.vy * stepDt;
        // Wall / prop / barricade check
        if (this.pointBlockedWalls(nx, ny)) {
          // Try ricochet
          const blockedX = this.pointBlockedWalls(nx, b.y);
          const blockedY = this.pointBlockedWalls(b.x, ny);
          if (b.ricochet && b.bounces < 1) {
            b.bounces++;
            if (blockedX && !blockedY) b.vx *= -1;
            else if (blockedY && !blockedX) b.vy *= -1;
            else {
              b.vx *= -1;
              b.vy *= -1;
            }
            b.dmg *= 1.35;
            b.life = Math.max(b.life, 0.45);
            b.color = 'rgba(255,190,110,0.95)';
            this.spawnSparks(b.x, b.y, 4, '#ffd08a');
            this.audio.melee('light');
            continue;
          }
          this.spawnSparks(nx, ny, 4, '#ffd9a0');
          this.bullets.splice(i, 1);
          removed = true;
          break;
        }
        b.x = nx;
        b.y = ny;
        // Fuel barrel hits
        const barrel = this.findBarrelAt(b.x, b.y, b.radius);
        if (barrel) {
          this.igniteBarrel(barrel, b.source === 'player' ? 'player' : b.source || 'barrel', b.ownerPlayer || null);
          this.spawnSparks(b.x, b.y, 4, '#ffcf8a');
          this.bullets.splice(i, 1);
          removed = true;
          break;
        }
        // Zombie hits
        if (b.source !== 'enemy') {
          for (const z of this.zombies) {
            if (z.dead) continue;
            if (b.hitSet.has(z.id)) continue;
            const rr = z.radius + b.radius + 1;
            if (dist2(b.x, b.y, z.x, z.y) <= rr * rr) {
              b.hitSet.add(z.id);
              const hitAngle = Math.atan2(b.vy, b.vx);
              const isCrit = false;
              const wasAlive = !z.dead;
              this.damageZombie(z, b.dmg, {
                source: b.source,
                owner: b.ownerPlayer || null,
                weaponId: b.weaponId || null,
                knock: b.knock,
                angle: hitAngle,
                showNumber: b.source === 'player',
                isCrit,
              });
              if (b.source === 'player') {
                this.stats.bulletsHit++;
                if (wasAlive) this.spawnBlood(b.x, b.y, 4, hitAngle);
              }
              // muzzle flash light tiny on hit at night
              if (b.ricochet) {
                // no special behavior
              }
              this.bullets.splice(i, 1);
              removed = true;
              break;
            }
          }
        }
      }
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.type === 'grenade') {
        p.t += dt;
        const k = clamp(p.t / p.dur, 0, 1);
        p.x = p.sx + (p.tx - p.sx) * k;
        p.y = p.sy + (p.ty - p.sy) * k;
        if (k >= 1) {
          this.projectiles.splice(i, 1);
          this.explode({
            x: p.tx,
            y: p.ty,
            radius: 118,
            dmg: 100,
            source: 'player',
            owner: p.ownerPlayer || null,
            color: '#ffb257',
            shake: 12,
            big: true,
            damageBarricades: false,
            damageHumans: false,
          });
        }
        continue;
      }
      if (p.type === 'molotov') {
        p.spin += dt * 14;
        const speed = p.speed || MOLOTOV_SPEED;
        const moveDist = speed * dt;
        const steps = Math.max(1, Math.ceil(moveDist / 8));
        const sdt = dt / steps;
        let impact = false;
        const maxDist = p.maxDist || MOLOTOV_DEFAULT_RANGE;
        for (let s = 0; s < steps && !impact; s++) {
          let stepX = p.vx * sdt;
          let stepY = p.vy * sdt;
          const stepLen = speed * sdt;
          const remain = Math.max(0, maxDist - (p.traveled || 0));
          const landing = remain <= stepLen;
          if (landing) {
            const k = stepLen > 0 ? remain / stepLen : 0;
            stepX *= k;
            stepY *= k;
          }
          const nx = p.x + stepX;
          const ny = p.y + stepY;
          if (this.pointBlocked(nx, ny)) {
            impact = true;
            break;
          }
          p.x = nx;
          p.y = ny;
          p.traveled = (p.traveled || 0) + Math.hypot(stepX, stepY);
          if (landing) impact = true;
        }
        if (impact) {
          this.shatterMolotov(p);
          this.projectiles.splice(i, 1);
        }
        continue;
      }
      if (p.type === 'bile') {
        p.life -= dt;
        p.tick = (p.tick || 0) - dt;
        if (p.tick <= 0) {
          p.tick = 0.4;
          for (const h of this.getAliveHumans()) {
            if (dist2(h.x, h.y, p.x, p.y) < p.r * p.r) {
              this.damageHuman(h, p.dps * 0.4, 'bile', {});
            }
          }
        }
        if (p.life <= 0) this.projectiles.splice(i, 1);
        continue;
      }
      // Moving projectiles
      p.life -= dt;
      if (p.life <= 0) {
        if (p.type === 'glob') {
          if (p.corrosive) this.spawnCorrosivePool(p.x, p.y);
          else this.spawnToxicSplat(p.x, p.y);
        }
        this.projectiles.splice(i, 1);
        continue;
      }
      const speed = Math.hypot(p.vx, p.vy);
      const distStep = speed * dt;
      const steps = Math.max(1, Math.ceil(distStep / 8));
      const sdt = dt / steps;
      let remove = false;
      for (let s = 0; s < steps && !remove; s++) {
        const nx = p.x + p.vx * sdt;
        const ny = p.y + p.vy * sdt;
        if (this.pointBlocked(nx, ny)) {
          if (p.type === 'bolt' && p.explosive) {
            this.explodeBolt(p);
          } else if (p.type === 'glob') {
            if (p.corrosive) this.spawnCorrosivePool(p.x, p.y);
            else this.spawnToxicSplat(p.x, p.y);
          } else if (p.type === 'bone') {
            this.spawnSparks(nx, ny, 3, '#e8e0cb');
          } else {
            this.spawnSparks(nx, ny, 3, '#bff0e8');
          }
          this.projectiles.splice(i, 1);
          remove = true;
          break;
        }
        p.x = nx;
        p.y = ny;
        const barrel = this.findBarrelAt(p.x, p.y, p.radius);
        if (barrel) {
          const src = p.source || (p.owner === 'zombiePlayer' ? 'zombiePlayer' : 'barrel');
          this.igniteBarrel(barrel, src === 'player' ? 'player' : src, p.ownerPlayer || null);
          this.spawnSparks(p.x, p.y, 4, '#ffcf8a');
          this.projectiles.splice(i, 1);
          remove = true;
          break;
        }
        if (p.type === 'bolt') {
          for (const z of this.zombies) {
            if (z.dead || p.hitSet.has(z.id)) continue;
            const rr = z.radius + p.radius + 1;
            if (dist2(p.x, p.y, z.x, z.y) <= rr * rr) {
              p.hitSet.add(z.id);
              const ang = Math.atan2(p.vy, p.vx);
              this.damageZombie(z, p.dmg, {
                source: p.source,
                owner: p.ownerPlayer || null,
                weaponId: p.weaponId || null,
                knock: p.knock,
                angle: ang,
                showNumber: p.source === 'player',
              });
              this.spawnBlood(p.x, p.y, 6, ang);
              if (p.explosive) {
                this.explodeBolt(p);
                this.projectiles.splice(i, 1);
                remove = true;
                break;
              }
              if (p.pierce > 0) {
                p.pierce--;
                p.dmg *= 0.82;
                continue;
              }
              this.projectiles.splice(i, 1);
              remove = true;
              break;
            }
          }
        } else if (p.type === 'glob' || p.type === 'bone') {
          for (const h of this.getAliveHumans()) {
            const rr = h.radius + p.radius + 2;
            if (dist2(p.x, p.y, h.x, h.y) <= rr * rr) {
              const ang = Math.atan2(p.vy, p.vx);
              this.damageHuman(h, p.dmg, p.owner === 'zombiePlayer' ? 'zombiePlayer' : 'projectile', { angle: ang, slow: p.type === 'glob' && !p.corrosive ? 1.6 : 0 });
              this.spawnBlood(p.x, p.y, 3, ang);
              if (p.type === 'glob') {
                if (p.corrosive) this.spawnCorrosivePool(p.x, p.y);
                else this.spawnToxicSplat(p.x, p.y, true);
              }
              this.projectiles.splice(i, 1);
              remove = true;
              break;
            }
          }
        }
      }
    }
  }

  explodeBolt(p) {
    if (!p.explosive) return;
    this.explode({
      x: p.x,
      y: p.y,
      radius: p.explosive.radius,
      dmg: p.explosive.dmg,
      source: p.source,
      owner: p.ownerPlayer || null,
      weaponId: p.weaponId || null,
      color: '#ffb257',
      shake: 7,
      big: false,
      damageBarricades: false,
      damageHumans: false,
    });
  }

  explode(opts) {
    const {
      x,
      y,
      radius,
      dmg,
      source = 'player',
      owner = null,
      weaponId = null,
      color = '#ffb060',
      zombieDmg = null,
      damageHumans = false,
      damageBarricades = false,
      shake = 8,
      big = false,
      bile = false,
      humanKnock = 0,
      zombieKnock = null,
    } = opts;
    this.spawnExplosionFx(x, y, radius, color, big);
    this.renderer.stampScorch(x, y, radius * 0.7);
    this.lights.push({ x, y, r: radius * 2.6, color, life: 0.35, maxLife: 0.35 });
    this.audio.explosion(big);
    this.shake = Math.min(20, this.shake + shake);
    if (big) this.whiteFlash = Math.max(this.whiteFlash, 0.35);
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = dist(x, y, z.x, z.y);
      if (d > radius + z.radius) continue;
      if (zombieDmg === 0) continue;
      const falloff = 1 - clamp((d - z.radius) / radius, 0, 1) * 0.65;
      let dmgZ = dmg * falloff;
      if (zombieDmg !== null && zombieDmg !== undefined) dmgZ = zombieDmg * falloff;
      if (source === 'bloated' && z.isBoss) dmgZ *= 0.35;
      this.damageZombie(z, dmgZ, {
        source,
        owner,
        weaponId,
        knock: (zombieKnock ?? (big ? 280 : 180)) * falloff * (z.isBoss ? 0.2 : 1),
        angle: Math.atan2(z.y - y, z.x - x),
        showNumber: source === 'player' || source === 'turret',
      });
    }
    if (damageHumans) {
      for (const h of this.getAliveHumans()) {
        const d = dist(x, y, h.x, h.y);
        if (d < radius + h.radius) {
          const falloff = 1 - clamp(d / radius, 0, 1) * 0.6;
          this.damageHuman(h, dmg * falloff, source, {
            angle: Math.atan2(h.y - y, h.x - x),
            knock: humanKnock ? humanKnock * falloff : 0,
          });
        }
      }
    }
    if (damageBarricades) {
      for (const slot of this.map.slots) {
        if (!slot.boards.length) continue;
        if (dist(x, y, slot.x, slot.y) < radius + 20) {
          this.damageBarricade(slot, dmg * 0.8);
        }
      }
    }
    if (bile) {
      this.projectiles.push({
        type: 'bile',
        x,
        y,
        radius: 60,
        r: 60,
        life: 2.2,
        maxLife: 2.2,
        dps: 6 * this.humanDamageMul(),
        tick: 0.4,
      });
    }
  }

  markServiceRoomUsed() {
    if (!this.map?.serviceRoom || this.usedServiceRoom) return;
    this.usedServiceRoom = true;
    this.hooks.notify?.('Service room entered — no-service-room medals are locked for this run.', 'teal');
  }

  updateTrain(dt) {
    const cfg = this.map.train;
    const tr = this.train;
    if (!cfg || !tr) return;
    const warnTime = cfg.warn || TRAIN_WARN_FALLBACK;
    const passTime = cfg.pass || TRAIN_PASS_FALLBACK;
    const interval = cfg.interval || TRAIN_INTERVAL_FALLBACK;
    tr.timer -= dt;
    if (tr.state === 'idle') {
      if (tr.timer <= 0) {
        tr.state = 'warn';
        tr.timer = warnTime;
        this.hooks.banner?.('TRAIN INCOMING', 'Clear the tracks — the express is passing through', 'boss');
        this.hooks.notify?.('Train approaching — stay off the tracks!', 'red');
        this.audio.trainHorn?.();
      }
      return;
    }
    if (tr.state === 'warn') {
      if (tr.timer <= 0) {
        tr.state = 'pass';
        tr.timer = passTime;
        tr.hitHumans.clear();
        tr.hitZombies.clear();
        tr.len = (cfg.len || 10) * TILE;
        tr.y0 = cfg.y * TILE;
        tr.y1 = (cfg.y + cfg.h) * TILE;
        tr.x = -tr.len - 20;
        this.audio.trainPass?.();
        this.shake = Math.min(18, this.shake + 4);
        this.hooks.notify?.('The express is passing — get off the tracks!', 'red');
      }
      return;
    }
    if (tr.state === 'pass') {
      const len = tr.len || (cfg.len || 10) * TILE;
      const startX = -len - 20;
      const endX = this.map.pxW + 20;
      const k = clamp(1 - tr.timer / passTime, 0, 1);
      tr.x = startX + (endX - startX) * k;
      const x0 = tr.x;
      const x1 = tr.x + len;
      const y0 = tr.y0;
      const y1 = tr.y1;
      const midY = (y0 + y1) / 2;
      this.lights.push({ x: x1 - 10, y: midY, r: 270, color: '#ffe2a8', life: 0.07, maxLife: 0.07 });
      this.lights.push({ x: x0 + len * 0.5, y: midY, r: 230, color: '#cfe8fa', life: 0.07, maxLife: 0.07 });
      for (const h of this.humans) {
        if (!h.alive || tr.hitHumans.has(h)) continue;
        if (h.x < x0 - h.radius || h.x > x1 + h.radius) continue;
        if (h.y < y0 || h.y > y1) continue;
        tr.hitHumans.add(h);
        const dmg = (cfg.damage || 55) * this.humanDamageMul();
        this.damageHuman(h, dmg, 'train', { angle: 0 });
        if (h.isPlayer) {
          this.hurtFlash = Math.max(this.hurtFlash, 0.9);
          this.shake = Math.min(22, this.shake + 9);
          this.addFloating(h.x, h.y - 26, 'TRAIN!', '#ff6a55', true);
        }
      }
      for (const z of this.zombies) {
        if (z.dead || tr.hitZombies.has(z)) continue;
        if (z.x < x0 - z.radius || z.x > x1 + z.radius) continue;
        if (z.y < y0 || z.y > y1) continue;
        tr.hitZombies.add(z);
        const dmg = (cfg.damage || 55) * 1.15;
        this.damageZombie(z, dmg, { source: 'train', knock: 300, angle: 0, showNumber: false, owner: null });
        this.spawnBlood(z.x, z.y, 5, 0);
      }
      if (tr.timer <= 0) {
        tr.state = 'idle';
        tr.timer = Math.max(5, interval - warnTime - passTime);
        tr.x = -9999;
      }
      return;
    }
  }

  updateCrane(dt) {
    const cfg = this.map.crane;
    const cr = this.crane;
    if (!cfg || !cr) return;
    const warnTime = cfg.warn || CRANE_WARN_FALLBACK;
    const swingTime = cfg.swing || CRANE_SWING_FALLBACK;
    const interval = cfg.interval || CRANE_INTERVAL_FALLBACK;
    const startY = (cfg.startY ?? 8) * TILE;
    const endY = (cfg.endY ?? 16) * TILE;
    cr.timer -= dt;
    if (cr.state === 'idle') {
      if (cr.timer <= 0) {
        cr.state = 'warn';
        cr.timer = warnTime;
        cr.fromY = cr.dir > 0 ? startY : endY;
        cr.toY = cr.dir > 0 ? endY : startY;
        cr.y = cr.fromY;
        this.hooks.banner?.('CRANE IN MOTION', 'Clear the marked lane — a container is swinging across', 'boss');
        this.hooks.notify?.('Crane alarm — get out of the marked lane!', 'red');
        this.audio.craneHorn?.();
      }
      return;
    }
    if (cr.state === 'warn') {
      if (cr.timer <= 0) {
        cr.state = 'swing';
        cr.timer = swingTime;
        cr.hitHumans.clear();
        cr.hitZombies.clear();
        this.audio.craneSwing?.();
        this.shake = Math.min(18, this.shake + 3);
        this.hooks.notify?.('Container swinging across — stay clear!', 'red');
      }
      return;
    }
    if (cr.state === 'swing') {
      const k = clamp(1 - cr.timer / swingTime, 0, 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      cr.y = cr.fromY + (cr.toY - cr.fromY) * e;
      const x0 = cfg.x * TILE;
      const x1 = (cfg.x + cfg.w) * TILE;
      const y0 = cr.y;
      const y1 = cr.y + (cfg.h || 2) * TILE;
      const midX = (x0 + x1) / 2;
      const midY = (y0 + y1) / 2;
      this.lights.push({ x: midX, y: midY, r: 215, color: '#ffcf8a', life: 0.07, maxLife: 0.07 });
      for (const h of this.humans) {
        if (!h.alive || cr.hitHumans.has(h)) continue;
        if (h.x < x0 - h.radius || h.x > x1 + h.radius) continue;
        if (h.y < y0 - h.radius * 0.5 || h.y > y1 + h.radius * 0.5) continue;
        cr.hitHumans.add(h);
        const dmg = (cfg.damage || 55) * this.humanDamageMul();
        this.damageHuman(h, dmg, 'crane', { angle: Math.PI / 2 });
        if (h.isPlayer) {
          this.hurtFlash = Math.max(this.hurtFlash, 0.9);
          this.shake = Math.min(22, this.shake + 9);
          this.addFloating(h.x, h.y - 26, 'CRUSHED!', '#ffb055', true);
        }
      }
      for (const z of this.zombies) {
        if (z.dead || cr.hitZombies.has(z)) continue;
        if (z.x < x0 - z.radius || z.x > x1 + z.radius) continue;
        if (z.y < y0 || z.y > y1) continue;
        cr.hitZombies.add(z);
        const dmg = (cfg.damage || 55) * 1.15;
        this.damageZombie(z, dmg, { source: 'crane', knock: 240, angle: Math.PI / 2, showNumber: false, owner: null });
        this.spawnBlood(z.x, z.y, 5, 0);
      }
      if (cr.timer <= 0) {
        cr.state = 'idle';
        cr.timer = Math.max(5, interval - warnTime - swingTime);
        cr.y = cr.toY;
        cr.dir *= -1;
      }
      return;
    }
  }

  updateHook(dt) {
    const cfg = this.map.hook || this.map.cargoHook;
    const hk = this.hook;
    if (!cfg || !hk) return;
    const warnTime = cfg.warn || HOOK_WARN_FALLBACK;
    const swingTime = cfg.swing || HOOK_SWING_FALLBACK;
    const interval = cfg.interval || HOOK_INTERVAL_FALLBACK;
    const startY = (cfg.startY ?? 5) * TILE;
    const endY = (cfg.endY ?? 19) * TILE;
    hk.timer -= dt;
    if (hk.state === 'idle') {
      if (hk.timer <= 0) {
        hk.state = 'warn';
        hk.timer = warnTime;
        hk.fromY = hk.dir > 0 ? startY : endY;
        hk.toY = hk.dir > 0 ? endY : startY;
        hk.y = hk.fromY;
        this.hooks.banner?.('CARGO HOOK SWINGING', 'Clear the marked hook lane — a cargo hook is swinging across', 'boss');
        this.hooks.notify?.('Cargo hook alarm — get out of the marked lane!', 'red');
        this.audio.hookHorn?.();
      }
      return;
    }
    if (hk.state === 'warn') {
      if (hk.timer <= 0) {
        hk.state = 'swing';
        hk.timer = swingTime;
        hk.hitHumans.clear();
        hk.hitZombies.clear();
        this.audio.hookSwing?.();
        this.shake = Math.min(18, this.shake + 3);
        this.hooks.notify?.('Cargo hook swinging across — stay clear!', 'red');
      }
      return;
    }
    if (hk.state === 'swing') {
      const k = clamp(1 - hk.timer / swingTime, 0, 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      hk.y = hk.fromY + (hk.toY - hk.fromY) * e;
      const x0 = cfg.x * TILE;
      const x1 = (cfg.x + cfg.w) * TILE;
      const y0 = hk.y;
      const y1 = hk.y + (cfg.h || 2) * TILE;
      const midX = (x0 + x1) / 2;
      const midY = (y0 + y1) / 2;
      this.lights.push({ x: midX, y: midY, r: 205, color: '#ffd08a', life: 0.07, maxLife: 0.07 });
      for (const h of this.humans) {
        if (!h.alive || hk.hitHumans.has(h)) continue;
        if (h.x < x0 - h.radius || h.x > x1 + h.radius) continue;
        if (h.y < y0 - h.radius * 0.5 || h.y > y1 + h.radius * 0.5) continue;
        hk.hitHumans.add(h);
        const dmg = (cfg.damage || 60) * this.humanDamageMul();
        this.damageHuman(h, dmg, 'hook', { angle: Math.PI / 2 });
        if (h.isPlayer) {
          this.hurtFlash = Math.max(this.hurtFlash, 0.9);
          this.shake = Math.min(22, this.shake + 9);
          this.addFloating(h.x, h.y - 26, 'HOOKED!', '#ffb055', true);
        }
      }
      for (const z of this.zombies) {
        if (z.dead || hk.hitZombies.has(z)) continue;
        if (z.x < x0 - z.radius || z.x > x1 + z.radius) continue;
        if (z.y < y0 || z.y > y1) continue;
        hk.hitZombies.add(z);
        const dmg = (cfg.damage || 60) * 1.15;
        this.damageZombie(z, dmg, { source: 'hook', knock: 240, angle: Math.PI / 2, showNumber: false, owner: null });
        this.spawnBlood(z.x, z.y, 5, 0);
      }
      if (hk.timer <= 0) {
        hk.state = 'idle';
        hk.timer = Math.max(5, interval - warnTime - swingTime);
        hk.y = hk.toY;
        hk.dir *= -1;
      }
      return;
    }
  }

  updateBrownout(dt) {
    const cfg = this.map.brownout || this.map.generatorBrownout;
    const br = this.brownout;
    if (!cfg || !br) return;
    const warnTime = cfg.warn || BROWNOUT_WARN_FALLBACK;
    const duration = cfg.duration || BROWNOUT_DURATION_FALLBACK;
    const interval = cfg.interval || BROWNOUT_INTERVAL_FALLBACK;
    br.timer -= dt;
    if (br.state === 'idle') {
      if (br.timer <= 0) {
        br.state = 'warn';
        br.timer = warnTime;
        this.hooks.banner?.('GENERATOR STRAIN', 'Power unstable — a brownout is building', 'boss');
        this.hooks.notify?.('Generator warning hum — hall lights are about to brown out!', 'red');
        this.audio.generatorHum?.();
      }
      return;
    }
    if (br.state === 'warn') {
      if (br.timer <= 0) {
        br.state = 'brownout';
        br.timer = duration;
        this.audio.generatorPowerDown?.();
        this.hooks.notify?.('Brownout — hall lights flickering!', 'red');
      }
      return;
    }
    if (br.state === 'brownout') {
      if (br.timer <= 0) {
        br.state = 'idle';
        br.timer = Math.max(5, interval - warnTime - duration);
        this.audio.generatorPowerUp?.();
        this.hooks.notify?.('Generator power restored — hall lights steady.', 'teal');
      }
    }
  }

  coasterPoint(distance) {
    const co = this.coaster;
    if (!co || !co.segments.length) return null;
    const d = clamp(distance, 0, co.length);
    let seg = co.segments[co.segments.length - 1];
    for (const s of co.segments) {
      if (d <= s.start + s.len) {
        seg = s;
        break;
      }
    }
    const k = seg.len > 0 ? clamp((d - seg.start) / seg.len, 0, 1) : 0;
    return {
      x: seg.a.x + (seg.b.x - seg.a.x) * k,
      y: seg.a.y + (seg.b.y - seg.a.y) * k,
      angle: Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x),
    };
  }

  updateCoaster(dt) {
    const cfg = this.map.coaster || this.map.coasterTrack;
    const co = this.coaster;
    if (!cfg || !co || !co.segments.length) return;
    const warnTime = cfg.warn || COASTER_WARN_FALLBACK;
    const speed = cfg.speed || COASTER_SPEED_FALLBACK;
    const interval = cfg.interval || COASTER_INTERVAL_FALLBACK;
    co.timer -= dt;
    if (co.state === 'idle') {
      if (co.timer <= 0) {
        co.state = 'warn';
        co.timer = warnTime;
        co.dist = 0;
        this.hooks.banner?.('COASTER CAR RUNAWAY', 'Warning bells ringing — clear the marked coaster track', 'boss');
        this.hooks.notify?.('Coaster warning bells — get off the marked track!', 'red');
        this.audio.coasterBell?.();
      }
      return;
    }
    if (co.state === 'warn') {
      if (co.timer <= 0) {
        co.state = 'run';
        co.runMax = Math.max(1.2, co.length / speed);
        co.timer = co.runMax;
        co.dist = 0;
        co.hitHumans.clear();
        co.hitZombies.clear();
        this.audio.coasterRun?.();
        this.shake = Math.min(18, this.shake + 3);
        this.hooks.notify?.('Coaster car loose — stay off the marked track!', 'red');
      }
      return;
    }
    if (co.state === 'run') {
      const k = clamp(1 - co.timer / co.runMax, 0, 1);
      co.dist = k * co.length;
      const pos = this.coasterPoint(co.dist);
      if (pos) {
        const hitR = cfg.radius || 22;
        this.lights.push({ x: pos.x, y: pos.y, r: 230, color: '#ffe0a8', life: 0.07, maxLife: 0.07 });
        for (const h of this.humans) {
          if (!h.alive || co.hitHumans.has(h)) continue;
          if (dist(h.x, h.y, pos.x, pos.y) > hitR + h.radius) continue;
          co.hitHumans.add(h);
          const dmg = (cfg.damage || COASTER_DAMAGE_FALLBACK) * this.humanDamageMul();
          this.damageHuman(h, dmg, 'coaster', { angle: pos.angle, knock: 240 });
          if (h.isPlayer) {
            this.hurtFlash = Math.max(this.hurtFlash, 0.9);
            this.shake = Math.min(22, this.shake + 9);
            this.addFloating(h.x, h.y - 26, 'COASTER!', '#ffb055', true);
          }
        }
        for (const z of this.zombies) {
          if (z.dead || co.hitZombies.has(z)) continue;
          if (dist(z.x, z.y, pos.x, pos.y) > hitR + z.radius) continue;
          co.hitZombies.add(z);
          const dmg = (cfg.damage || COASTER_DAMAGE_FALLBACK) * 1.15;
          this.damageZombie(z, dmg, { source: 'coaster', knock: 280, angle: pos.angle, showNumber: false, owner: null });
          this.spawnBlood(z.x, z.y, 5, 0);
        }
      }
      if (co.timer <= 0) {
        co.state = 'idle';
        co.timer = Math.max(5, interval - warnTime - co.runMax);
        co.dist = 0;
      }
    }
  }

  updateSkylight(dt) {
    const cfg = this.map.skylight;
    const sk = this.skylight;
    if (!cfg || !sk) return;
    const zones = cfg.zones || [];
    if (!zones.length) return;
    const warnTime = cfg.warn || SKYLIGHT_WARN_FALLBACK;
    const collapseTime = cfg.collapse || SKYLIGHT_COLLAPSE_FALLBACK;
    const interval = cfg.interval || SKYLIGHT_INTERVAL_FALLBACK;
    sk.timer -= dt;
    if (sk.state === 'idle') {
      if (sk.timer <= 0) {
        sk.zoneIndex = (sk.zoneIndex + 1) % zones.length;
        sk.zone = zones[sk.zoneIndex];
        sk.state = 'warn';
        sk.timer = warnTime;
        sk.warnMax = warnTime;
        sk.hitHumans.clear();
        sk.hitZombies.clear();
        sk.hitSlots.clear();
        this.hooks.banner?.('SKYLIGHT COLLAPSING', 'Clear the marked zone — the glass is giving way', 'boss');
        this.hooks.notify?.('Warning lights flashing — get out of the skylight zone!', 'red');
        this.audio.skylightWarn?.();
      }
      return;
    }
    const zone = sk.zone || zones[sk.zoneIndex >= 0 ? sk.zoneIndex % zones.length : 0];
    if (!zone) return;
    if (sk.state === 'warn') {
      if (sk.timer <= 0) {
        sk.state = 'collapse';
        sk.timer = collapseTime;
        sk.collapseMax = collapseTime;
        sk.hitHumans.clear();
        sk.hitZombies.clear();
        sk.hitSlots.clear();
        const cx = (zone.x + zone.w / 2) * TILE;
        const cy = (zone.y + zone.h / 2) * TILE;
        this.audio.skylightShatter?.();
        this.shake = Math.min(18, this.shake + 4);
        this.lights.push({
          x: cx,
          y: cy,
          r: Math.max(zone.w, zone.h) * TILE * 1.9,
          color: '#cfe8ff',
          life: 0.5,
          maxLife: 0.5,
        });
        const x0 = zone.x * TILE;
        const y0 = zone.y * TILE;
        const zw = zone.w * TILE;
        const zh = zone.h * TILE;
        for (let i = 0; i < 28; i++) {
          this.addParticle({
            kind: 'rect',
            x: x0 + Math.random() * zw,
            y: y0 + Math.random() * zh,
            vx: rand(-55, 55),
            vy: rand(35, 130),
            life: rand(0.35, 0.85),
            maxLife: 0.85,
            size: rand(1.6, 4.2),
            color: i % 3 === 0 ? '#e4f3ff' : '#9fd0ff',
            drag: 1.3,
          });
        }
        this.hooks.notify?.('The skylight shatters — glass is falling!', 'red');
        this.damageSkylightZone(zone);
      }
      return;
    }
    if (sk.state === 'collapse') {
      this.damageSkylightZone(zone);
      if (sk.timer <= 0) {
        sk.state = 'idle';
        sk.timer = Math.max(5, interval - warnTime - collapseTime);
      }
    }
  }

  damageSkylightZone(zone) {
    const cfg = this.map.skylight;
    const sk = this.skylight;
    if (!cfg || !sk || !zone) return false;
    const x0 = zone.x * TILE;
    const y0 = zone.y * TILE;
    const x1 = (zone.x + zone.w) * TILE;
    const y1 = (zone.y + zone.h) * TILE;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const inside = (x, y, r = 0) => x + r >= x0 && x - r <= x1 && y + r >= y0 && y - r <= y1;
    const baseDamage = cfg.damage || SKYLIGHT_DAMAGE_FALLBACK;
    let hit = false;
    for (const h of this.humans) {
      if (!h.alive || sk.hitHumans.has(h)) continue;
      if (!inside(h.x, h.y, h.radius || 0)) continue;
      sk.hitHumans.add(h);
      hit = true;
      this.damageHuman(h, baseDamage * this.humanDamageMul(), 'skylight', {
        angle: Math.atan2(h.y - cy, h.x - cx),
        knock: 90,
      });
      if (h.isPlayer) {
        this.hurtFlash = Math.max(this.hurtFlash, 0.9);
        this.shake = Math.min(22, this.shake + 7);
        this.addFloating(h.x, h.y - 26, 'GLASS!', '#a9dcff', true);
      }
    }
    for (const z of this.zombies) {
      if (z.dead || sk.hitZombies.has(z)) continue;
      if (!inside(z.x, z.y, z.radius || 0)) continue;
      sk.hitZombies.add(z);
      hit = true;
      this.damageZombie(z, baseDamage * 1.15, {
        source: 'skylight',
        owner: null,
        knock: 140,
        angle: Math.atan2(z.y - cy, z.x - cx),
        showNumber: false,
      });
      this.spawnBlood(z.x, z.y, 4, 0);
    }
    const slotDmg = cfg.barricadeDamage || SKYLIGHT_BARRICADE_DAMAGE_FALLBACK;
    const slotBonus = cfg.barricadeBonus || SKYLIGHT_BARRICADE_BONUS_FALLBACK;
    for (const slot of this.map.slots) {
      if (!slot.boards.length || sk.hitSlots.has(slot)) continue;
      if (slot.x < x0 || slot.x > x1 || slot.y < y0 || slot.y > y1) continue;
      sk.hitSlots.add(slot);
      hit = true;
      const damaged = slot.boards.some((b) => b.hp < b.max - 0.01);
      this.damageBarricade(slot, slotDmg + (damaged ? slotBonus : 0));
    }
    return hit;
  }

  updatePickups(dt) {
    if (!this.players.length) return;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.bob += dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      let taker = null;
      for (const p of this.players) {
        if (!p.alive) continue;
        if (dist2(p.x, p.y, pk.x, pk.y) >= 24 * 24) continue;
        if (pk.type === 'health' && p.hp >= p.hpMax - 0.5) continue;
        taker = p;
        break;
      }
      if (!taker) continue;
      const p = taker;
      const scarceMul = this.getMutatorScarcityMul();
      if (pk.type === 'ammo') {
        let added = 0;
        for (const type of Object.keys(p.ammoReserves)) {
          const cap = this.maxReserve(type, p);
          const add = Math.max(1, Math.round(cap * 0.16 * scarceMul));
          const before = p.ammoReserves[type];
          p.ammoReserves[type] = Math.min(cap, before + add);
          added += p.ammoReserves[type] - before;
        }
        if (added <= 0) continue;
        this.addFloating(p.x, p.y - 24, '+Ammo', '#d7c37a', false);
        this.hooks.notify?.(`Picked up ammunition (+${added})`, 'gold');
      } else if (pk.type === 'health') {
        const before = p.hp;
        p.hp = Math.min(p.hpMax, p.hp + 20 * p.mult.healMul * scarceMul);
        const gained = Math.round(p.hp - before);
        this.addFloating(p.x, p.y - 24, `+${gained}`, '#6de39c', true);
      } else if (pk.type === 'points') {
        const pts = Math.max(1, Math.round(12 * scarceMul * (p.mult.cachePointsMul || 1)));
        this.addPoints(pts, p.x, p.y - 24, false);
        this.hooks.notify?.(`Found a cache of points! +${pts}`, 'gold');
      } else if (pk.type === 'supply_pack') {
        this.collectSupplyRunnerBundle(pk.x, pk.y, p);
      } else if (pk.type.startsWith('comp_')) {
        const cid = pk.type.slice(5);
        const comp = COMPONENTS[cid];
        if (!comp) continue;
        if (!p.components) p.components = {};
        p.components[cid] = (p.components[cid] || 0) + 1;
        this.addFloating(p.x, p.y - 24, comp.name, '#9fe4ea', false);
        this.hooks.notify?.(`Salvaged component: ${comp.name}`, 'teal');
      } else if (pk.type.startsWith('trinket_')) {
        const tid = pk.type.slice(8);
        const tr = TRINKETS[tid];
        if (!tr) continue;
        if (!p.trinkets.includes(tid) && p.trinkets.length < MAX_TRINKETS_IN_RUN) {
          p.trinkets.push(tid);
          unlockFieldGuide(this.profile, 'trinkets', tid);
          this.recomputeMultipliers(false, p);
          this.addFloating(p.x, p.y - 24, tr.name, '#ffd678', true);
          this.hooks.notify?.(`Installed trinket: ${tr.name}`, 'gold');
          if (tid === 'lucky_coin') this.spawnLuckyCoinSparkle(p.x, p.y - 12);
        } else {
          this.addPoints(25, p.x, p.y - 24, false);
          this.hooks.notify?.('Duplicate trinket converted into +25 points', 'gold');
        }
      }
      this.maybeLuckySparkle(p.x, p.y - 12, p);
      this.audio.pickup();
      this.pickups.splice(i, 1);
    }
  }

  // ---------- Explosive fuel barrels ----------
  findBarrelAt(x, y, radius = 0) {
    for (const b of this.barrels || []) {
      if (b.state !== 'live') continue;
      const rr = b.radius + radius;
      if (dist2(x, y, b.x, b.y) <= rr * rr) return b;
    }
    return null;
  }

  igniteBarrel(barrel, source = 'barrel', owner = null) {
    if (!barrel || barrel.state !== 'live') return false;
    const playerTriggered = source === 'player';
    barrel.state = 'fusing';
    barrel.fuse = BARREL_FUSE_TIME;
    barrel.fuseMax = BARREL_FUSE_TIME;
    barrel.playerTriggered = playerTriggered;
    barrel.triggerSource = playerTriggered ? 'player' : 'barrel';
    barrel.owner = playerTriggered ? owner || this.player || null : null;
    barrel.sparkTimer = 0;
    this.spawnSparks(barrel.x, barrel.y - 8, 5, '#ffd08a');
    this.lights.push({ x: barrel.x, y: barrel.y, r: 80, color: '#ffb257', life: 0.2, maxLife: 0.2 });
    return true;
  }

  updateBarrels(dt) {
    const fusing = (this.barrels || []).filter((b) => b.state === 'fusing');
    for (const b of fusing) {
      b.fuse -= dt;
      b.sparkTimer -= dt;
      if (b.sparkTimer <= 0) {
        b.sparkTimer = 0.055;
        this.spawnSparks(b.x + rand(-7, 7), b.y - 8 + rand(-5, 5), 2, '#ffd08a');
      }
      if (b.fuse <= 0) this.detonateBarrel(b);
    }
  }

  detonateBarrel(b) {
    if (!b || b.state === 'spent') return;
    b.state = 'spent';
    b.fuse = 0;
    const source = b.playerTriggered ? 'player' : 'barrel';
    const owner = b.playerTriggered ? b.owner || this.player || null : null;
    this.renderer.stampScorch(b.x, b.y, 52);
    this.explode({
      x: b.x,
      y: b.y,
      radius: BARREL_BLAST_RADIUS,
      dmg: BARREL_DAMAGE,
      source,
      owner,
      color: '#ff9a4a',
      shake: 15,
      big: true,
      damageHumans: true,
      damageBarricades: false,
      humanKnock: BARREL_HUMAN_KNOCKBACK,
      zombieKnock: BARREL_ZOMBIE_KNOCKBACK,
    });
    for (const other of this.barrels || []) {
      if (other === b || other.state !== 'live') continue;
      if (dist(b.x, b.y, other.x, other.y) <= BARREL_BLAST_RADIUS + other.radius) {
        this.igniteBarrel(other, source, owner);
      }
    }
  }

  updateHumanKnockback(dt) {
    for (const h of this.humans) {
      if (!h.alive) {
        h.knockVx = 0;
        h.knockVy = 0;
        continue;
      }
      const kx = h.knockVx || 0;
      const ky = h.knockVy || 0;
      if (Math.abs(kx) + Math.abs(ky) <= 1) {
        h.knockVx = 0;
        h.knockVy = 0;
        continue;
      }
      this.moveCircle(h, kx * dt, ky * dt, h.radius);
      const f = Math.exp(-7 * dt);
      h.knockVx = kx * f;
      h.knockVy = ky * f;
    }
  }

  spawnPickup(x, y, type) {
    const pickup = { x, y, type, life: 26, maxLife: 26, seed: Math.random() * 10, bob: 0 };
    this.pickups.push(pickup);
    return pickup;
  }

  // ---------- Flow field ----------
  computeFlowField() {
    const { cols, rows, solid } = this.map;
    const size = cols * rows;
    const distArr = new Float32Array(size);
    distArr.fill(Infinity);
    const heap = new MinHeap();
    for (const h of this.humans) {
      if (!h.alive) continue;
      const gx = clamp(Math.floor(h.x / TILE), 0, cols - 1);
      const gy = clamp(Math.floor(h.y / TILE), 0, rows - 1);
      const idx = gy * cols + gx;
      if (distArr[idx] > 0) {
        distArr[idx] = 0;
        heap.push({ idx, d: 0 });
      }
    }
    if (!heap.size) {
      this.flow = distArr;
      return;
    }
    const barricadeSet = this.flowBarricadeSet || (this.flowBarricadeSet = new Uint8Array(size));
    barricadeSet.fill(0);
    for (const slot of this.map.slots) {
      if (slot.boards.length) barricadeSet[slot.gy * cols + slot.gx] = 1;
    }
    while (heap.size) {
      const node = heap.pop();
      const { idx, d } = node;
      if (d > distArr[idx] + 0.0001) continue;
      const x = idx % cols;
      const y = (idx / cols) | 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue;
          const nx = x + ox;
          const ny = y + oy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const nIdx = ny * cols + nx;
          if (solid[nIdx]) continue;
          if (ox !== 0 && oy !== 0) {
            if (solid[y * cols + nx] || solid[ny * cols + x]) continue;
            if (barricadeSet[y * cols + nx] || barricadeSet[ny * cols + x]) continue;
          }
          let cost = ox !== 0 && oy !== 0 ? 1.414 : 1;
          if (barricadeSet[nIdx]) cost += 15;
          const nd = d + cost;
          if (nd < distArr[nIdx]) {
            distArr[nIdx] = nd;
            heap.push({ idx: nIdx, d: nd });
          }
        }
      }
    }
    this.flow = distArr;
  }

  // ---------- Collision & LOS ----------
  isSolidAtTile(gx, gy) {
    if (gx < 0 || gy < 0 || gx >= this.map.cols || gy >= this.map.rows) return true;
    const idx = gy * this.map.cols + gx;
    if (this.map.solid[idx]) return true;
    const slot = this.slotByTile.get(idx);
    return !!(slot && slot.boards.length);
  }

  pointBlocked(x, y, ignoreBarricades = false) {
    const gx = Math.floor(x / TILE);
    const gy = Math.floor(y / TILE);
    if (gx < 0 || gy < 0 || gx >= this.map.cols || gy >= this.map.rows) return true;
    const idx = gy * this.map.cols + gx;
    if (this.map.solid[idx]) return true;
    if (ignoreBarricades) return false;
    const slot = this.slotByTile.get(idx);
    return !!(slot && slot.boards.length);
  }

  pointBlockedWalls(x, y) {
    return this.pointBlocked(x, y, true);
  }

  circleHitsSolid(x, y, r) {
    const cols = this.map.cols;
    const rows = this.map.rows;
    const minX = Math.floor((x - r) / TILE);
    const maxX = Math.floor((x + r) / TILE);
    const minY = Math.floor((y - r) / TILE);
    const maxY = Math.floor((y + r) / TILE);
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        if (!this.isSolidAtTile(gx, gy)) continue;
        const rx = gx * TILE;
        const ry = gy * TILE;
        const nx = clamp(x, rx, rx + TILE);
        const ny = clamp(y, ry, ry + TILE);
        const dx = x - nx;
        const dy = y - ny;
        if (dx * dx + dy * dy < r * r) return true;
      }
    }
    return false;
  }

  moveCircle(ent, dx, dy, radius) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 12));
    const sx = dx / steps;
    const sy = dy / steps;
    const stuck = this.circleHitsSolid(ent.x, ent.y, radius);
    for (let i = 0; i < steps; i++) {
      if (stuck) {
        ent.x += sx;
        ent.y += sy;
        continue;
      }
      if (sx !== 0 && !this.circleHitsSolid(ent.x + sx, ent.y, radius)) ent.x += sx;
      if (sy !== 0 && !this.circleHitsSolid(ent.x, ent.y + sy, radius)) ent.y += sy;
    }
    ent.x = clamp(ent.x, radius, this.map.pxW - radius);
    ent.y = clamp(ent.y, radius, this.map.pxH - radius);
  }

  hasLineOfSight(x1, y1, x2, y2, ignoreBarricades = false) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const d = Math.hypot(dx, dy);
    if (d < 1) return true;
    const steps = Math.ceil(d / 12);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      const gx = Math.floor(px / TILE);
      const gy = Math.floor(py / TILE);
      if (gx < 0 || gy < 0 || gx >= this.map.cols || gy >= this.map.rows) return false;
      const idx = gy * this.map.cols + gx;
      if (this.map.solid[idx]) return false;
      if (!ignoreBarricades) {
        const slot = this.slotByTile.get(idx);
        if (slot && slot.boards.length) return false;
      }
    }
    return true;
  }

  getAliveHumans() {
    return this.humans.filter((h) => h.alive);
  }

  getCameraTarget() {
    if (this.mode === 'zombie') {
      const zp = this.zombiePlayer;
      if (zp && !zp.dead) return zp;
      let best = null;
      let bd = Infinity;
      for (const h of this.humans) {
        if (!h.alive) continue;
        const d = dist2(h.x, h.y, this.camera.x, this.camera.y);
        if (d < bd) {
          bd = d;
          best = h;
        }
      }
      if (best) return best;
      return { x: this.camera.x, y: this.camera.y, alive: false, aimAngle: 0, isPlayer: false, name: '' };
    }
    const alivePlayers = this.players.filter((pl) => pl.alive);
    if (this.coop && alivePlayers.length) {
      if (alivePlayers.length === 1) return alivePlayers[0];
      const a = alivePlayers[0];
      const b = alivePlayers[1];
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        alive: true,
        isPlayer: false,
        coopMid: true,
        name: '',
      };
    }
    const p = this.player;
    if (p && p.alive) return p;
    const aliveBot = this.humans.find((h) => !h.isPlayer && h.alive);
    if (aliveBot) return aliveBot;
    return { x: this.camera.x, y: this.camera.y, alive: false, aimAngle: 0, isPlayer: false, name: '' };
  }

  updateCamera(dt) {
    const target = this.getCameraTarget();
    const z = this.renderer.zoom;
    const halfW = this.renderer.cssW / 2 / z;
    const halfH = this.renderer.cssH / 2 / z;
    let desiredX = target.x;
    let desiredY = target.y;
    // slight look-ahead
    if ((target.alive || (target.isPlayerZombie && !target.dead)) && target.aimAngle !== undefined) {
      desiredX += Math.cos(target.aimAngle) * 34;
      desiredY += Math.sin(target.aimAngle) * 34;
    }
    // clamp (zombie mode lets the camera overshoot the edges so the player zombie stays clear of HUD)
    const overshoot = this.mode === 'zombie' ? 0.55 : 0;
    const marginX = halfW * overshoot;
    const marginY = halfH * overshoot;
    if (this.map.pxW > halfW * 2) desiredX = clamp(desiredX, halfW - marginX, this.map.pxW - halfW + marginX);
    else desiredX = this.map.pxW / 2;
    if (this.map.pxH > halfH * 2) desiredY = clamp(desiredY, halfH - marginY, this.map.pxH - halfH + marginY);
    else desiredY = this.map.pxH / 2;
    const k = 1 - Math.exp(-7.5 * dt);
    this.camera.x += (desiredX - this.camera.x) * k;
    this.camera.y += (desiredY - this.camera.y) * k;
    if (this.camera.x < 0) this.camera.x = 0;
    if (this.camera.y < 0) this.camera.y = 0;
  }

  checkTeamWipe() {
    if (this.roundOver) return;
    if (this.phase === 'victory' || this.phase === 'defeat') return;
    const standing = this.humans.some((h) => h.alive || h.status === 'bleeding');
    if (!standing) {
      this.endRound(this.mode === 'zombie');
    }
  }

  endRound(victory) {
    if (this.roundOver) return;
    this.roundOver = true;
    this.screamerAlert = null;
    if (this.bossRush && this.phase === 'wave') this.logBossRushRound(false);
    this.endVictory = victory;
    this.phase = victory ? 'victory' : 'defeat';
    this.endTimer = 2.4;
    this.endSlowTimer = 1.1;
    this.input.setEnabled(false);
    for (const pl of this.players) {
      pl.boardChannel = null;
      pl.healChannel = null;
      pl.reviveChannel = null;
      pl.prompt = null;
      pl.highlightSlot = null;
      pl.nearSupply = null;
      pl.progressUI = null;
    }
    this.boardChannel = null;
    this.healChannel = null;
    this.prompt = null;
    this.highlightSlot = null;
    this.airdropNoise = null;
    this.stormStrikeWarnings = [];
    this.stormStrikeFlashes = [];
    if (this.extraction) {
      this.extraction.available = false;
      if (this.extracted) this.extraction.wave = this.wave;
    }
    if (this.train) {
      this.train.state = 'idle';
      this.train.timer = this.map.train?.interval || TRAIN_INTERVAL_FALLBACK;
      this.train.x = -9999;
    }
    if (this.crane) {
      const cfg = this.map.crane;
      this.crane.state = 'idle';
      this.crane.timer = cfg?.interval || CRANE_INTERVAL_FALLBACK;
      this.crane.dir = 1;
      this.crane.y = (cfg?.startY ?? 8) * TILE;
      this.crane.fromY = this.crane.y;
      this.crane.toY = this.crane.y;
    }
    if (this.hook) {
      const hookCfg = this.map.hook || this.map.cargoHook;
      this.hook.state = 'idle';
      this.hook.timer = hookCfg?.interval || HOOK_INTERVAL_FALLBACK;
      this.hook.dir = 1;
      this.hook.y = (hookCfg?.startY ?? 5) * TILE;
      this.hook.fromY = this.hook.y;
      this.hook.toY = this.hook.y;
      this.hook.hitHumans.clear();
      this.hook.hitZombies.clear();
    }
    if (this.brownout) {
      const brownCfg = this.map.brownout || this.map.generatorBrownout;
      this.brownout.state = 'idle';
      this.brownout.timer = brownCfg?.interval || BROWNOUT_INTERVAL_FALLBACK;
    }
    if (this.coaster) {
      const coasterCfg = this.map.coaster || this.map.coasterTrack;
      this.coaster.state = 'idle';
      this.coaster.timer = coasterCfg?.interval || COASTER_INTERVAL_FALLBACK;
      this.coaster.dist = 0;
      this.coaster.runMax = 0;
      this.coaster.hitHumans.clear();
      this.coaster.hitZombies.clear();
    }
    if (this.skylight) {
      this.skylight.state = 'idle';
      this.skylight.timer = this.map.skylight?.interval || SKYLIGHT_INTERVAL_FALLBACK;
      this.skylight.zoneIndex = -1;
      this.skylight.zone = null;
      this.skylight.hitHumans.clear();
      this.skylight.hitZombies.clear();
      this.skylight.hitSlots.clear();
    }
    if (this.mode === 'zombie') {
      if (victory) {
        this.audio.victory();
        this.hooks.banner?.('OUTBREAK COMPLETE', `All survivors were turned by wave ${Math.max(1, this.wave)}`, 'victory');
      } else {
        this.audio.defeat();
        this.hooks.banner?.('SURVIVORS HOLD', `The survivors lasted until extraction on wave ${Math.max(1, this.wave)}`, 'defeat');
      }
    } else if (this.bossRush) {
      const cleared = this.bossRushRoundLog.filter((r) => r.cleared).length;
      if (victory) {
        this.audio.victory();
        this.hooks.banner?.('BOSS RUSH CLEARED', `All ${BOSS_RUSH_ROUNDS.length} boss rounds cleared in ${Math.round(this.time)}s`, 'victory');
      } else {
        this.audio.defeat();
        this.hooks.banner?.('BOSS RUSH FAILED', `Fell on round ${Math.max(1, this.wave)} with ${cleared}/${BOSS_RUSH_ROUNDS.length} rounds cleared`, 'defeat');
      }
    } else if (this.extracted) {
      this.audio.victory();
      this.hooks.banner?.('EXTRACTION COMPLETE', `Squad lifted out after wave ${Math.max(1, this.wave)} · +20% XP`, 'victory');
    } else if (victory) {
      this.audio.victory();
      this.hooks.banner?.('SURVIVORS WIN', `You held out through all ${NUMBER_OF_WAVES} waves`, 'victory');
    } else {
      this.audio.defeat();
      this.hooks.banner?.('THE HORDE PREVAILS', `The squad fell on wave ${Math.max(1, this.wave)}`, 'defeat');
    }
    this.audio.setIntensity(0.15);
  }

  buildResult() {
    const victory = this.endVictory;
    const s = this.stats;
    if (this.bossRush) {
      const accuracy = s.bulletsFired > 0 ? Math.min(1, s.bulletsHit / s.bulletsFired) : 0;
      const rounds = this.bossRushRoundLog.map((r) => ({ ...r }));
      const roundsCleared = rounds.filter((r) => r.cleared).length;
      const medals = [];
      if (s.kills >= 25) medals.push({ id: 'butcher', ...MEDALS.butcher });
      if (s.boardsBuilt + s.repairs >= 10) medals.push({ id: 'architect', ...MEDALS.architect });
      if (s.bossKills >= 1) medals.push({ id: 'boss_slayer', ...MEDALS.boss_slayer });
      if (accuracy >= 0.45 && s.bulletsFired >= 30) medals.push({ id: 'sharpshooter', ...MEDALS.sharpshooter });
      if (victory && s.timesTurned === 0) medals.push({ id: 'untouchable', ...MEDALS.untouchable });
      if (victory && s.botsTurned === 0) medals.push({ id: 'party_saver', ...MEDALS.party_saver });
      const baseXP =
        s.kills * 2 +
        roundsCleared * 40 +
        (victory ? 180 : 0) +
        s.bossKills * 60 +
        Math.floor(s.pointsEarned * 0.12);
      const xp = Math.max(10, Math.round(baseXP * this.difficulty.xp * this.mutatorXpMul));
      return {
        mode: 'bossrush',
        victory,
        mapId: this.map.id,
        mapName: this.map.name,
        difficulty: this.difficultyId,
        difficultyName: this.difficulty.name,
        weather: this.weatherId,
        weatherName: this.weather.name,
        weatherEffect: this.weather.effectDesc,
        roundsCleared,
        roundsTotal: BOSS_RUSH_ROUNDS.length,
        rounds,
        wavesSurvived: s.wavesSurvived || 0,
        kills: s.kills,
        killsByType: { ...s.killsByType },
        killsByWeapon: { ...(s.killsByWeapon || {}) },
        eliteKills: s.eliteKills || 0,
        eliteKillsByAffix: { ...(s.eliteKillsByAffix || {}) },
        bossKills: s.bossKills,
        bossKillsByBoss: { ...(s.bossKillsByBoss || {}) },
      meleeKills: s.meleeKills || 0,
      coopRevives: s.coopRevives || 0,
      coop: !!this.coop,
      barricadesLost: s.barricadesLost || 0,
        damageDealt: Math.round(s.damageDealt),
        pointsEarned: s.pointsEarned,
        pointsSpent: s.pointsSpent,
        boardsBuilt: s.boardsBuilt,
        repairs: s.repairs,
        accuracy,
        bulletsFired: s.bulletsFired,
        bulletsHit: s.bulletsHit,
        timesTurned: s.timesTurned,
        botsTurned: s.botsTurned,
        time: this.time,
        role: this.role,
        dailyDate: this.dailyDate,
        mutators: [...this.mutators],
        mutatorXpMul: this.mutatorXpMul,
        medals,
        bounties: this.getBountySummary(),
        xp,
      };
    }
    if (this.endless) {
      const accuracy = s.bulletsFired > 0 ? Math.min(1, s.bulletsHit / s.bulletsFired) : 0;
      const weatherFronts = this.endlessWeatherFrontSummary();
      const medals = [];
      if (s.kills >= 25) medals.push({ id: 'butcher', ...MEDALS.butcher });
      if (s.boardsBuilt + s.repairs >= 10) medals.push({ id: 'architect', ...MEDALS.architect });
      if (s.bossKills >= 1) medals.push({ id: 'boss_slayer', ...MEDALS.boss_slayer });
      if (accuracy >= 0.45 && s.bulletsFired >= 30) medals.push({ id: 'sharpshooter', ...MEDALS.sharpshooter });
      if (s.wavesSurvived >= 10) medals.push({ id: 'outlast', ...MEDALS.outlast });
      if (WEATHER_ORDER.every((id) => weatherFronts.some((front) => front.id === id && front.waves > 0))) {
        medals.push({ id: 'all_fronts', ...MEDALS.all_fronts });
      }
      if (this.map.id === 'subway' && s.wavesSurvived >= 10 && !this.usedServiceRoom) {
        medals.push({ id: 'night_line', ...MEDALS.night_line });
      }
      if (this.map.id === 'rooftopmall' && s.wavesSurvived >= 10) {
        medals.push({ id: 'night_shift', ...MEDALS.night_shift });
      }
      if (this.map.id === 'harbor' && s.wavesSurvived >= 10) {
        medals.push({ id: 'night_pier', ...MEDALS.night_pier });
      }
      if (this.map.id === 'oldhouse' && s.wavesSurvived >= 10) {
        medals.push({ id: 'porch_light', ...MEDALS.porch_light });
      }
      if (this.map.id === 'deadmall' && s.wavesSurvived >= 10) {
        medals.push({ id: 'after_hours', ...MEDALS.after_hours });
      }
      if (this.coop && (s.coopRevives || 0) > 0) {
        medals.push({ id: 'guardian_angel', ...MEDALS.guardian_angel });
      }
      const baseXP =
        s.kills * 2 +
        s.wavesSurvived * 26 +
        s.bossKills * 45 +
        Math.floor(s.pointsEarned * 0.12);
      const baseXpFinal = Math.max(10, Math.round(baseXP * this.difficulty.xp * this.mutatorXpMul));
      const extracted = !!this.extracted;
      const xp = extracted ? Math.max(10, Math.round(baseXpFinal * (1 + EXTRACTION_XP_BONUS))) : baseXpFinal;
      const extractionXpBonus = extracted ? Math.max(0, xp - baseXpFinal) : 0;
      return {
        mode: 'endless',
        victory: extracted,
        extracted,
        extractionWave: extracted ? this.wave : null,
        extractionXpBonus,
        extractionXpPct: extracted ? Math.round(EXTRACTION_XP_BONUS * 100) : 0,
        mapId: this.map.id,
        mapName: this.map.name,
        difficulty: this.difficultyId,
        difficultyName: this.difficulty.name,
        weather: this.weatherId,
        weatherName: this.weather.name,
        weatherEffect: this.weather.effectDesc,
        weatherFronts,
        waveMilestones: this.waveMilestones.map((entry) => ({ ...entry })),
        waveReached: this.wave,
        wavesSurvived: s.wavesSurvived,
        kills: s.kills,
        killsByType: { ...s.killsByType },
        killsByWeapon: { ...(s.killsByWeapon || {}) },
        eliteKills: s.eliteKills || 0,
        eliteKillsByAffix: { ...(s.eliteKillsByAffix || {}) },
        bossKills: s.bossKills,
        bossKillsByBoss: { ...(s.bossKillsByBoss || {}) },
      meleeKills: s.meleeKills || 0,
      coopRevives: s.coopRevives || 0,
      coop: !!this.coop,
      barricadesLost: s.barricadesLost || 0,
        damageDealt: Math.round(s.damageDealt),
        pointsEarned: s.pointsEarned,
        pointsSpent: s.pointsSpent,
        boardsBuilt: s.boardsBuilt,
        repairs: s.repairs,
        accuracy,
        bulletsFired: s.bulletsFired,
        bulletsHit: s.bulletsHit,
        timesTurned: s.timesTurned,
        botsTurned: s.botsTurned,
        time: this.time,
        perks: { ...this.endlessPerks },
        airdropsOpened: s.airdropsOpened || 0,
        airdrops: this.airdropLog.map((entry) => ({ ...entry })),
        role: this.role,
        dailyDate: this.dailyDate,
        mutators: [...this.mutators],
        mutatorXpMul: this.mutatorXpMul,
        medals,
        bounties: this.getBountySummary(),
        xp,
      };
    }
    if (this.mode === 'zombie') {
      const infected = s.survivorsInfected || 0;
      const medals = [];
      if (victory) medals.push({ id: 'outbreak', ...MEDALS.outbreak });
      if ((s.playerInfections || 0) >= 3) medals.push({ id: 'predator', ...MEDALS.predator });
      if (victory && (s.zombieDeaths || 0) === 0) medals.push({ id: 'relentless', ...MEDALS.relentless });
      const baseXP = infected * 70 + (victory ? 180 : 0) + Math.floor((s.damageToSurvivors || 0) * 0.1) + (s.evolutionsBought || 0) * 15;
      const xp = Math.max(10, Math.round(baseXP * this.difficulty.xp));
      return {
        mode: 'zombie',
        victory,
        mapId: this.map.id,
        mapName: this.map.name,
        difficulty: this.difficultyId,
        difficultyName: this.difficulty.name,
        weather: this.weatherId,
        weatherName: this.weather.name,
        weatherEffect: this.weather.effectDesc,
        waveReached: this.wave,
        wavesSurvived: s.wavesSurvived,
        survivorsInfected: infected,
        playerInfections: s.playerInfections || 0,
        damageToSurvivors: Math.round(s.damageToSurvivors || 0),
        pointsEarned: s.pointsEarned,
        pointsSpent: s.pointsSpent,
        killsByType: { ...s.killsByType },
        killsByWeapon: { ...(s.killsByWeapon || {}) },
        eliteKills: s.eliteKills || 0,
        eliteKillsByAffix: { ...(s.eliteKillsByAffix || {}) },
        bossKills: s.bossKills,
        bossKillsByBoss: { ...(s.bossKillsByBoss || {}) },
        evolutionsBought: s.evolutionsBought || 0,
        meleeKills: s.meleeKills || 0,
        coopRevives: s.coopRevives || 0,
        coop: !!this.coop,
        barricadesLost: s.barricadesLost || 0,
        zombieDeaths: s.zombieDeaths || 0,
        time: this.time,
        role: null,
        dailyDate: this.dailyDate,
        mutators: [],
        mutatorXpMul: 1,
        medals,
        bounties: this.getBountySummary(),
        xp,
      };
    }
    const accuracy = s.bulletsFired > 0 ? Math.min(1, s.bulletsHit / s.bulletsFired) : 0;
    const aliveBots = this.humans.filter((h) => !h.isPlayer && h.alive).length;
    const medals = [];
    if (victory) medals.push({ id: 'survivor', ...MEDALS.survivor });
    if (victory && this.players.some((pl) => pl.alive) && aliveBots === 0) medals.push({ id: 'last_human', ...MEDALS.last_human });
    if (s.kills >= 25) medals.push({ id: 'butcher', ...MEDALS.butcher });
    if (s.boardsBuilt + s.repairs >= 10) medals.push({ id: 'architect', ...MEDALS.architect });
    if (s.bossKills >= 1) medals.push({ id: 'boss_slayer', ...MEDALS.boss_slayer });
    if (accuracy >= 0.45 && s.bulletsFired >= 30) medals.push({ id: 'sharpshooter', ...MEDALS.sharpshooter });
    if (victory && s.timesTurned === 0) medals.push({ id: 'untouchable', ...MEDALS.untouchable });
    if (victory && s.botsTurned === 0) medals.push({ id: 'party_saver', ...MEDALS.party_saver });
    if (this.coop && (s.coopRevives || 0) > 0) medals.push({ id: 'guardian_angel', ...MEDALS.guardian_angel });
    if (victory && this.map.id === 'subway' && !this.usedServiceRoom) {
      medals.push({ id: 'service_denied', ...MEDALS.service_denied });
    }
    if (victory && this.map.id === 'rooftopmall' && !s.skylightDamage && !(s.skylightHits > 0)) {
      medals.push({ id: 'glass_ceiling', ...MEDALS.glass_ceiling });
    }
    if (victory && this.map.id === 'harbor') {
      medals.push({ id: 'dockworker', ...MEDALS.dockworker });
    }
    if (victory && this.map.id === 'oldhouse') {
      medals.push({ id: 'home_guard', ...MEDALS.home_guard });
    }
    if (victory && this.map.id === 'deadmall') {
      medals.push({ id: 'closing_time', ...MEDALS.closing_time });
    }
    if (victory && this.weatherId === 'fog') medals.push({ id: 'mist_walker', ...MEDALS.mist_walker });
    if (victory && this.weatherId === 'storm') medals.push({ id: 'storm_chaser', ...MEDALS.storm_chaser });
    if (victory && this.weatherId === 'bloodmoon') medals.push({ id: 'blood_moon_survivor', ...MEDALS.blood_moon_survivor });
    const baseXP =
      s.kills * 2 +
      s.wavesSurvived * 26 +
      (victory ? 160 : 0) +
      s.bossKills * 45 +
      Math.floor(s.pointsEarned * 0.12);
    const xp = Math.max(10, Math.round(baseXP * this.difficulty.xp * this.mutatorXpMul));
    return {
      victory,
      mapId: this.map.id,
      mapName: this.map.name,
      difficulty: this.difficultyId,
      difficultyName: this.difficulty.name,
      weather: this.weatherId,
      weatherName: this.weather.name,
      weatherEffect: this.weather.effectDesc,
      waveReached: this.wave,
      wavesSurvived: s.wavesSurvived,
      kills: s.kills,
      killsByType: { ...s.killsByType },
      killsByWeapon: { ...(s.killsByWeapon || {}) },
      eliteKills: s.eliteKills || 0,
      eliteKillsByAffix: { ...(s.eliteKillsByAffix || {}) },
      bossKills: s.bossKills,
      bossKillsByBoss: { ...(s.bossKillsByBoss || {}) },
      meleeKills: s.meleeKills || 0,
      coopRevives: s.coopRevives || 0,
      coop: !!this.coop,
      barricadesLost: s.barricadesLost || 0,
      damageDealt: Math.round(s.damageDealt),
      pointsEarned: s.pointsEarned,
      pointsSpent: s.pointsSpent,
      boardsBuilt: s.boardsBuilt,
      repairs: s.repairs,
      accuracy,
      bulletsFired: s.bulletsFired,
      bulletsHit: s.bulletsHit,
      timesTurned: s.timesTurned,
      botsTurned: s.botsTurned,
      time: this.time,
      role: this.role,
      dailyDate: this.dailyDate,
      mutators: [...this.mutators],
      mutatorXpMul: this.mutatorXpMul,
      airdropsOpened: s.airdropsOpened || 0,
      airdrops: this.airdropLog.map((entry) => ({ ...entry })),
      medals,
      bounties: this.getBountySummary(),
      xp,
    };
  }

  finishRound() {
    if (this.resultSent) return;
    this.resultSent = true;
    const result = this.buildResult();
    this.input.setEnabled(false);
    this.hooks.onEnd?.(result);
  }

  // ---------- Combat feed ----------
  pushFeedEvent(text, tone = 'kill') {
    if (!text) return null;
    const ev = { id: (this._feedId = (this._feedId || 0) + 1), text: String(text), tone: tone || 'kill', at: this.time || 0 };
    this.feedEvents = this.feedEvents || [];
    this.feedEvents.push(ev);
    if (this.feedEvents.length > 24) this.feedEvents.shift();
    return ev;
  }

  // ---------- FX helpers ----------
  addFloating(x, y, text, color, bold) {
    if (this.floatingTexts.length >= MAX_FLOATING + 16) return;
    this.floatingTexts.push({
      x,
      y,
      vy: -34,
      text,
      color,
      bold: !!bold,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  addParticle(p) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  spawnBlood(x, y, count, angle, power = 3) {
    for (let i = 0; i < count; i++) {
      const a = angle + rand(-0.9, 0.9);
      const sp = rand(30, 120) * (power / 3);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.25, 0.6),
        maxLife: 0.6,
        size: rand(1.8, 4.4),
        color: Math.random() < 0.75 ? '#951722' : '#c22a2f',
        drag: 4,
      });
    }
  }

  spawnGore(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(40, 170);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.35, 0.7),
        maxLife: 0.7,
        size: rand(2, 5),
        color,
        drag: 3,
      });
    }
  }

  spawnWood(x, y, count, angle, tiny = false) {
    for (let i = 0; i < count; i++) {
      const a = angle + rand(-0.8, 0.8);
      const sp = tiny ? rand(15, 50) : rand(45, 150);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.25, 0.55),
        maxLife: 0.55,
        size: rand(1.5, 3.6),
        color: Math.random() < 0.5 ? '#a97c49' : '#d1a165',
        drag: 3.5,
      });
    }
  }

  spawnWoodBurst(x, y, count) {
    this.spawnWood(x, y, count, 0, false);
    for (let i = 0; i < 4; i++) {
      this.addParticle({ kind: 'smoke', x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-14, 14), vy: rand(-18, 4), life: 0.6, maxLife: 0.6, size: 8, color: 'rgba(170,140,100,0.35)', drag: 1.5 });
    }
    this.audio.boardBreak();
  }

  spawnDust(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.addParticle({
        kind: 'smoke',
        x,
        y,
        vx: Math.cos(a) * rand(10, 40),
        vy: Math.sin(a) * rand(10, 40),
        life: rand(0.3, 0.55),
        maxLife: 0.55,
        size: rand(4, 8),
        color: 'rgba(170,165,150,0.28)',
        drag: 2.5,
      });
    }
  }

  spawnMist(x, y, radius) {
    const n = Math.max(3, Math.round(radius * 0.45));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius;
      this.addParticle({
        kind: 'smoke',
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        vx: Math.cos(a) * rand(8, 26),
        vy: Math.sin(a) * rand(8, 26) - 6,
        life: rand(0.35, 0.65),
        maxLife: 0.65,
        size: rand(5, 11),
        color: Math.random() < 0.3 ? 'rgba(180,50,45,0.25)' : 'rgba(70,70,85,0.32)',
        drag: 2,
      });
    }
  }

  spawnHealSparkles(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      this.addParticle({
        kind: 'rect',
        x: x + Math.cos(a) * rand(4, 16),
        y: y + Math.sin(a) * rand(4, 16),
        vx: 0,
        vy: rand(-34, -14),
        life: rand(0.35, 0.65),
        maxLife: 0.65,
        size: rand(1.8, 3),
        color: '#7fe6a8',
        drag: 1,
      });
    }
  }

  spawnSparks(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(30, 120);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.12, 0.3),
        maxLife: 0.3,
        size: 1.6,
        color,
        drag: 3,
      });
    }
  }

  spawnMuzzle(x, y, angle, def) {
    const big = def.sfx === 'shotgun' || def.sfx === 'heavyPistol';
    const n = big ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const a = angle + rand(-0.35, 0.35);
      const sp = rand(80, big ? 320 : 220);
      this.addParticle({
        kind: 'line',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.05, 0.11),
        maxLife: 0.11,
        size: big ? 2.4 : 1.6,
        color: '#ffe6a8',
        drag: 2,
      });
    }
    if (def.sfx !== 'smg') {
      this.addParticle({ kind: 'smoke', x: x + Math.cos(angle) * 8, y: y + Math.sin(angle) * 8, vx: Math.cos(angle) * 22, vy: Math.sin(angle) * 22 - 4, life: 0.4, maxLife: 0.4, size: big ? 8 : 5, color: 'rgba(190,190,190,0.3)', drag: 2 });
    }
  }

  spawnExplosionFx(x, y, radius, color, big) {
    this.addParticle({ kind: 'ring', x, y, r: radius, vx: 0, vy: 0, life: 0.32, maxLife: 0.32, size: big ? 6 : 4, color: 'rgba(255,210,140,0.7)', drag: 0 });
    const count = big ? 26 : 16;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(40, radius * 2.4);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.25, 0.55),
        maxLife: 0.55,
        size: rand(2, 5),
        color: i % 2 ? '#ffd27a' : '#ff8b42',
        drag: 3.5,
      });
    }
    for (let i = 0; i < (big ? 10 : 6); i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius * 0.45;
      this.addParticle({
        kind: 'smoke',
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        vx: Math.cos(a) * rand(8, 26),
        vy: Math.sin(a) * rand(8, 26) - 12,
        life: rand(0.5, 1.0),
        maxLife: 1.0,
        size: rand(8, 15),
        color: color === '#b9f24d' ? 'rgba(150,200,70,0.35)' : 'rgba(70,65,65,0.4)',
        drag: 1.2,
      });
    }
  }

  spawnCorrosivePool(x, y) {
    this.corrosivePuddles.push({
      x,
      y,
      radius: SPITTER_PUDDLE_RADIUS,
      life: SPITTER_PUDDLE_LIFE,
      maxLife: SPITTER_PUDDLE_LIFE,
      tick: SPITTER_PUDDLE_TICK_INTERVAL,
      seed: Math.random() * 10,
    });
    if (this.corrosivePuddles.length > 48) this.corrosivePuddles.shift();
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(18, 70);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.2, 0.45),
        maxLife: 0.45,
        size: rand(2, 3.6),
        color: '#d6ff55',
        drag: 3,
      });
    }
    this.addParticle({ kind: 'smoke', x, y, vx: 0, vy: -6, life: 0.4, maxLife: 0.4, size: 9, color: 'rgba(210,245,90,0.35)', drag: 1.5 });
  }

  spawnToxicSplat(x, y, onHuman = false) {
    const count = onHuman ? 5 : 8;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(20, 90);
      this.addParticle({
        kind: 'rect',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.2, 0.5),
        maxLife: 0.5,
        size: rand(2, 4),
        color: '#b9f24d',
        drag: 3,
      });
    }
    this.addParticle({ kind: 'smoke', x, y, vx: 0, vy: -8, life: 0.45, maxLife: 0.45, size: 10, color: 'rgba(160,210,80,0.35)', drag: 1.5 });
  }

  hasLuckyCoin(p = this.player || (this.players && this.players[0])) {
    return !!(p && Array.isArray(p.trinkets) && p.trinkets.includes('lucky_coin'));
  }

  maybeLuckySparkle(x, y, p = this.player || (this.players && this.players[0]), chance = LUCKY_COIN_SPARKLE_CHANCE) {
    if (!this.hasLuckyCoin(p)) return false;
    if (Math.random() > chance) return false;
    this.spawnLuckyCoinSparkle(x, y);
    return true;
  }

  spawnLuckyCoinSparkle(x, y) {
    this.addParticle({ kind: 'ring', x, y, r: 16, vx: 0, vy: 0, life: 0.3, maxLife: 0.3, size: 2.4, color: 'rgba(255,214,120,0.8)', drag: 0 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rand(-0.3, 0.3);
      const sp = rand(25, 70);
      this.addParticle({
        kind: 'sparkle',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        life: rand(0.35, 0.6),
        maxLife: 0.6,
        size: rand(3, 5.5),
        color: '#ffe9a6',
        drag: 2.4,
      });
    }
    this.addParticle({
      kind: 'coin',
      x,
      y: y - 6,
      vx: rand(-12, 12),
      vy: rand(-54, -36),
      life: 0.65,
      maxLife: 0.65,
      size: 8,
      color: '#ffd678',
      drag: 1.2,
    });
    if (Array.isArray(this.lights)) {
      this.lights.push({ x, y, r: 46, color: '#ffd678', life: 0.22, maxLife: 0.22 });
    }
  }

  telegraphRing(x, y, radius) {
    this.addParticle({ kind: 'ring', x, y, r: radius, vx: 0, vy: 0, life: 0.3, maxLife: 0.3, size: 5, color: 'rgba(255,120,90,0.8)', drag: 0 });
  }
}
