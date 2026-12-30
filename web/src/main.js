// Application entry point: wires menus, renderer, input, audio and game sessions.

import { Renderer, drawMenuBackdrop } from './render.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { $id, loadProfile, saveProfile, addXP, loadLoadout, saveLoadout, normalizeCareer, normalizeRunHistory, unlockFieldGuide } from './utils.js';
import { MAP_LIST } from './maps.js';
import { DIFFICULTIES, MUTATOR_ORDER, ROLES, BOSS_RUSH_ROUNDS, BOSSES, WEAPONS, WEATHERS, getPerkEffects } from './config.js';
import { isDateKey, getDailyChallenge, dailyWeatherForChallenge, DAILY_LOADOUT, evaluateDailyResult, evaluateDailyBonusObjective, dailyResultSummary, syncDailyStreak, syncDailyRewardTrack, syncDailyWeeklyCrates, applyDailyStreakRewards, dailyStreakRewardLabel, getNewDailyMedals } from './daily.js';
import { getScrapRunBonuses, consumeScrapPacks } from './scrapExchange.js';

class App {
  constructor() {
    this.profile = loadProfile();
    this.loadout = loadLoadout();
    this.audio = new AudioEngine();
    this.audio.sfxVol = this.profile.settings.sfx ?? 0.75;
    this.audio.musicVol = this.profile.settings.music ?? 0.45;
    this.renderer = new Renderer($id('game-canvas'));
    this.renderer.brightness = this.profile.settings.brightness ?? 1;
    this.input = new Input();
    this.input.setEnabled(false);
    this.game = null;
    this.lastRun = null;
    this.menuCanvas = $id('menu-canvas');
    this.menuCtx = this.menuCanvas.getContext('2d');
    this.ui = new UI(this);
    this.menuTime = 0;
    this.lastMenuTs = 0;
    this.initMenuBackdrop();
    this.initAudioUnlock();
  }

  initAudioUnlock() {
    const unlock = () => {
      this.audio.ensure();
      this.audio.setVolumes(this.profile.settings.sfx ?? 0.75, this.profile.settings.music ?? 0.45);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
  }

  initMenuBackdrop() {
    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const scale = Math.min(1.25, window.devicePixelRatio || 1);
      this.menuCanvas.width = Math.round(w * scale);
      this.menuCanvas.height = Math.round(h * scale);
      this.menuScale = scale;
    };
    resize();
    window.addEventListener('resize', resize);
    const loop = (ts) => {
      requestAnimationFrame(loop);
      if (document.hidden) return;
      const playing = document.body.classList.contains('playing');
      if (playing) {
        this.lastMenuTs = 0;
        return;
      }
      const rawDt = this.lastMenuTs ? Math.min(0.05, (ts - this.lastMenuTs) / 1000) : 0.016;
      this.lastMenuTs = ts;
      this.menuTime += rawDt;
      const ctx = this.menuCtx;
      const scale = this.menuScale || 1;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawMenuBackdrop(ctx, window.innerWidth, window.innerHeight, this.menuTime);
    };
    requestAnimationFrame(loop);
  }

  startRun({ mapId, difficultyId, items, mode, coop, mutators, role, weather, dailyDate }) {
    const dailyKey = isDateKey(dailyDate) ? dailyDate : null;
    const daily = dailyKey ? getDailyChallenge(dailyKey) : null;
    if (daily) {
      mapId = daily.mapId;
      difficultyId = daily.difficultyId;
      mode = daily.mode;
      items = [...DAILY_LOADOUT];
      coop = false;
      mutators = daily.mutatorId ? [daily.mutatorId] : [];
      role = daily.role || null;
      weather = dailyWeatherForChallenge(daily).id;
    }
    if (!MAP_LIST.some((m) => m.id === mapId)) mapId = 'oldhouse';
    if (!DIFFICULTIES[difficultyId]) difficultyId = 'standard';
    unlockFieldGuide(this.profile, 'maps', mapId);
    const savedWeather = this.profile.mapWeather?.[mapId];
    const cleanWeather = WEATHERS[weather] ? weather : WEATHERS[savedWeather] ? savedWeather : 'clear';
    const cleanMode = mode === 'zombie' ? 'zombie' : mode === 'endless' ? 'endless' : mode === 'bossrush' ? 'bossrush' : 'survivor';
    const cleanItems = Array.isArray(items) ? [...items] : [];
    const cleanCoop = cleanMode !== 'zombie' && cleanMode !== 'bossrush' && !!coop;
    const cleanMutators = cleanMode !== 'zombie' && !cleanCoop && Array.isArray(mutators) ? MUTATOR_ORDER.filter((id) => mutators.includes(id)) : [];
    const selectedRole = ROLES[role] ? role : null;
    const cleanRole = cleanMode !== 'zombie' && !cleanCoop ? selectedRole : null;
    const startingScrap = cleanMode === 'zombie' ? 0 : Math.max(0, Math.floor(Number(this.profile.scrap) || 0));
    if (startingScrap > 0) {
      this.profile.scrap = 0;
      saveProfile(this.profile);
    }
    const suppliesEligible = !!dailyKey || cleanMode === 'survivor' || cleanMode === 'endless';
    const packBonuses = suppliesEligible
      ? consumeScrapPacks(this.profile)
      : { extraBoard: 0, extraMed: 0, extraGrenade: 0, fullAmmo: false, consumed: false };
    if (packBonuses.consumed) saveProfile(this.profile);
    const baseScrapBonuses = suppliesEligible
      ? getScrapRunBonuses(this.profile)
      : { extraBoard: 0, extraMed: 0, extraGrenade: 0, shopVoucher: false };
    const scrapBonuses = {
      extraBoard: baseScrapBonuses.extraBoard + packBonuses.extraBoard,
      extraMed: baseScrapBonuses.extraMed + packBonuses.extraMed,
      extraGrenade: baseScrapBonuses.extraGrenade + packBonuses.extraGrenade,
      shopVoucher: baseScrapBonuses.shopVoucher,
      fullAmmo: packBonuses.fullAmmo,
    };
    if (!daily) {
      this.loadout = { map: mapId, difficulty: difficultyId, items: cleanItems, mode: cleanMode, coop: cleanCoop, mutators: cleanMutators, role: selectedRole, weather: cleanWeather };
      saveLoadout(this.loadout);
    }
    this.lastRun = { mapId, difficultyId, items: cleanItems, mode: cleanMode, coop: cleanCoop, mutators: cleanMutators, role: cleanRole, weather: cleanWeather };
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
    this.audio.ensure();
    this.audio.setVolumes(this.profile.settings.sfx ?? 0.75, this.profile.settings.music ?? 0.45);
    const game = new Game({
      renderer: this.renderer,
      input: this.input,
      audio: this.audio,
      mapId,
      difficultyId,
      mode: cleanMode === 'zombie' ? 'zombie' : 'survivor',
      endless: cleanMode === 'endless',
      bossRush: cleanMode === 'bossrush',
      weather: cleanWeather,
      coop: cleanCoop,
      mutators: cleanMutators,
      role: cleanRole,
      dailyDate: dailyKey,
      dailyCondition: daily?.zombieCondition || null,
      dailyBonusObjective: daily?.bonusObjective || null,
      startingScrap,
      scrapBonuses,
      loadout: { items: cleanItems },
      profile: this.profile,
      hooks: {
        updateHud: (g) => this.ui.updateHud(g),
        notify: (text, tone) => this.ui.notify(text, tone),
        banner: (title, sub, tone) => this.ui.showBanner(title, sub, tone),
        openShop: (g, idx) => this.ui.openShop(g, idx),
        openEvolve: (g) => this.ui.openEvolve(g),
        openClassPicker: (g) => this.ui.openClassPicker(g),
        openPerkDraft: (g) => this.ui.openPerkDraft(g),
        onEnd: (result) => this.onGameEnd(result),
      },
    });
    this.game = game;
    this.input.resetTouch();
    this.input.setCoop(cleanCoop);
    this.input.setEnabled(true);
    this.input.endFrame();
    document.body.classList.add('playing');
    document.body.classList.remove('menu-open');
    this.ui.bindGame(game);
    this.audio.setIntensity(0.18);
    game.start();
  }

  restartRun() {
    if (this.lastRun) {
      this.startRun(this.lastRun);
    } else {
      this.quitToMenu();
    }
  }

  openDeployWith(run) {
    if (run) {
      const mode =
        run.mode === 'zombie' ? 'zombie' : run.mode === 'endless' ? 'endless' : run.mode === 'bossrush' ? 'bossrush' : 'survivor';
      const mapId = run.mapId || 'oldhouse';
      this.ui.deploy = {
        mapId,
        difficultyId: run.difficultyId || 'standard',
        mode,
        items: Array.isArray(run.items) ? [...run.items] : [],
        coop: mode !== 'zombie' && mode !== 'bossrush' && !!run.coop,
        mutators: Array.isArray(run.mutators) ? [...run.mutators] : [],
        role: ROLES[run.role] ? run.role : null,
        weather: WEATHERS[run.weather] ? run.weather : this.ui.weatherForMap(mapId),
      };
    }
    this.ui.openDeploy();
  }

  quitToMenu() {
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
    this.audio.setWeather?.('clear');
    this.input.setEnabled(false);
    this.input.endFrame();
    this.audio.setIntensity(0);
    this.ui.unbindGame();
    this.ui.showScreen('title');
  }

  onGameEnd(result) {
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
    this.input.setEnabled(false);
    this.audio.setWeather?.('clear');
    const profile = this.profile;
    profile.mapWeather = profile.mapWeather || {};
    if (result.weather && WEATHERS[result.weather]) profile.mapWeather[result.mapId] = result.weather;
    let dailyInfo = null;
    let dailyBonusXp = 0;
    if (isDateKey(result.dailyDate)) {
      const challenge = getDailyChallenge(result.dailyDate);
      const evaluation = evaluateDailyResult(challenge, result);
      profile.daily = profile.daily || { days: {}, streak: 0, bestStreak: 0 };
      profile.daily.days = profile.daily.days || {};
      const prev = profile.daily.days[result.dailyDate] || { attempted: true };
      const alreadyCompleted = !!prev.completed;
      const completed = !!evaluation.completed || alreadyCompleted;
      dailyBonusXp = evaluation.completed && !alreadyCompleted ? challenge.rewardXp : 0;
      const summary = dailyResultSummary(result);
      const dailyRunWeather = dailyWeatherForChallenge(challenge, result);
      const bonusObjective = evaluateDailyBonusObjective(challenge.bonusObjective, result, !!evaluation.completed);
      const prevBonusCompleted = !!(prev.bonusObjective && prev.bonusObjective.completed);
      const bonusCompleted = !!(bonusObjective && bonusObjective.completed);
      const bonusClaimedNow = bonusCompleted && !prevBonusCompleted;
      const bonusRewardXp = bonusClaimedNow ? bonusObjective.rewardXp ?? 100 : 0;
      const bonusRewardScrap = bonusClaimedNow ? bonusObjective.rewardScrap ?? 5 : 0;
      const finalBonusObjective = bonusObjective
        ? { ...bonusObjective, completed: bonusCompleted || prevBonusCompleted }
        : prev.bonusObjective || null;
      if (bonusRewardScrap > 0) profile.scrap = Math.max(0, Math.floor(Number(profile.scrap) || 0)) + bonusRewardScrap;
      profile.daily.days[result.dailyDate] = {
        ...prev,
        attempted: true,
        completed,
        rewardXp: (prev.rewardXp || 0) + dailyBonusXp,
        finishedAt: Date.now(),
        weather: dailyRunWeather.id,
        result: summary,
        best: summary,
        bonusObjective: finalBonusObjective,
        bonusObjectiveCompleted: !!(finalBonusObjective && finalBonusObjective.completed),
      };
      const rewardTrack = syncDailyRewardTrack(profile, result.dailyDate);
      const weeklyCrates = syncDailyWeeklyCrates(profile, result.dailyDate);
      const streakInfo = syncDailyStreak(profile, result.dailyDate);
      let streakRewardXp = 0;
      let streakRewards = [];
      if (rewardTrack.newlyClaimed.length) {
        streakRewardXp = applyDailyStreakRewards(profile, rewardTrack.newlyClaimed);
        streakRewards = rewardTrack.newlyClaimed.map((r) => ({
          day: r.day,
          xp: r.xp || 0,
          scrap: r.scrap || 0,
          perkPoints: r.perkPoints || 0,
          label: dailyStreakRewardLabel(r),
        }));
      }
      let weeklyCrateXp = 0;
      let weeklyCratesClaimed = [];
      if (weeklyCrates.newlyClaimed.length) {
        weeklyCrateXp = applyDailyStreakRewards(profile, weeklyCrates.newlyClaimed);
        weeklyCratesClaimed = weeklyCrates.newlyClaimed.map((c) => ({
          threshold: c.threshold,
          name: c.name,
          xp: c.xp || 0,
          scrap: c.scrap || 0,
          perkPoints: c.perkPoints || 0,
          label: dailyStreakRewardLabel(c),
        }));
      }
      const dailyMedals = getNewDailyMedals(profile, result.dailyDate);
      if (dailyMedals.length) {
        result.medals = Array.isArray(result.medals) ? result.medals : [];
        result.medals.push(...dailyMedals);
        profile.daily.days[result.dailyDate].medals = dailyMedals.map((m) => m.id);
      }
      dailyInfo = {
        dateKey: result.dailyDate,
        challenge,
        weather: dailyRunWeather.id,
        weatherName: dailyRunWeather.name,
        weatherDesc: dailyRunWeather.desc,
        weatherEffect: dailyRunWeather.effectDesc,
        completed,
        rewardXp: dailyBonusXp,
        totalRewardXp: profile.daily.days[result.dailyDate].rewardXp,
        streak: streakInfo.streak,
        bestStreak: streakInfo.bestStreak,
        streakRewards,
        streakRewardXp,
        weeklyCrates: weeklyCratesClaimed,
        weeklyCrateXp,
        weekly: { weekStart: weeklyCrates.weekStart, completed: weeklyCrates.completed, claimed: { ...weeklyCrates.claimed } },
        medals: dailyMedals,
        bonusObjective: finalBonusObjective,
        bonusObjectiveRewardXp: bonusRewardXp,
        bonusObjectiveRewardScrap: bonusRewardScrap,
        rewardTrack: { progress: rewardTrack.progress, cycleStart: rewardTrack.cycleStart, claimed: { ...rewardTrack.claimed } },
      };
    }
    const perkFx = getPerkEffects(profile);
    if (perkFx.xpMul !== 1) result.xp = Math.round(result.xp * perkFx.xpMul);
    result.daily = dailyInfo;
    result.xp +=
      dailyBonusXp +
      (dailyInfo?.streakRewardXp || 0) +
      (dailyInfo?.weeklyCrateXp || 0) +
      (dailyInfo?.bonusObjectiveRewardXp || 0);
    const xpInfo = addXP(profile, result.xp);
    profile.runs = (profile.runs || 0) + 1;
    if (result.victory) profile.wins = (profile.wins || 0) + 1;
    profile.totalKills = (profile.totalKills || 0) + (result.kills || 0);
    profile.totalPoints = (profile.totalPoints || 0) + result.pointsEarned;
    const activeMutators = Array.isArray(result.mutators) ? MUTATOR_ORDER.filter((id) => result.mutators.includes(id)) : [];
    const career = (profile.career = normalizeCareer(profile.career));
    const modeKey =
      result.mode === 'bossrush' || result.mode === 'endless' || result.mode === 'zombie' ? result.mode : 'survivor';
    career.runsByMode[modeKey] = (career.runsByMode[modeKey] || 0) + 1;
    if (result.victory) career.winsByMode[modeKey] = (career.winsByMode[modeKey] || 0) + 1;
    if (result.mapId) {
      career.runsByMap[result.mapId] = (career.runsByMap[result.mapId] || 0) + 1;
      if (result.victory) career.winsByMap[result.mapId] = (career.winsByMap[result.mapId] || 0) + 1;
    }
    if (result.difficulty) {
      career.runsByDifficulty[result.difficulty] = (career.runsByDifficulty[result.difficulty] || 0) + 1;
    }
    const wavesSurvived =
      result.wavesSurvived != null ? Number(result.wavesSurvived) || 0 : modeKey === 'bossrush' ? Number(result.roundsCleared) || 0 : 0;
    career.wavesSurvived += Math.max(0, wavesSurvived);
    career.bossKills += Math.max(0, Number(result.bossKills) || 0);
    const runBossKills = {};
    const collectBossKills = (raw) => {
      if (!raw || typeof raw !== 'object') return;
      for (const [bossId, count] of Object.entries(raw)) {
        if (!BOSSES[bossId]) continue;
        const n = Math.max(0, Math.floor(Number(count) || 0));
        if (n > 0) runBossKills[bossId] = (runBossKills[bossId] || 0) + n;
      }
    };
    collectBossKills(result.bossKillsByBoss);
    if (!Object.keys(runBossKills).length && modeKey === 'bossrush' && Array.isArray(result.rounds)) {
      const roundBossKills = {};
      for (const round of result.rounds) {
        if (!round || !round.cleared || !BOSSES[round.bossId]) continue;
        roundBossKills[round.bossId] = (roundBossKills[round.bossId] || 0) + 1;
      }
      collectBossKills(roundBossKills);
    }
    if (!Object.keys(runBossKills).length) collectBossKills(result.killsByType);
    for (const [bossId, count] of Object.entries(runBossKills)) {
      career.bossKillsByBoss[bossId] = (career.bossKillsByBoss[bossId] || 0) + count;
    }
    for (const [enemyId, count] of Object.entries(result.killsByType || {})) {
      const n = Math.max(0, Number(count) || 0);
      if (n > 0) career.killsByType[enemyId] = (career.killsByType[enemyId] || 0) + n;
    }
    for (const [weaponId, count] of Object.entries(result.killsByWeapon || {})) {
      if (!WEAPONS[weaponId]) continue;
      const n = Math.max(0, Number(count) || 0);
      if (n > 0) career.killsByWeapon[weaponId] = (career.killsByWeapon[weaponId] || 0) + n;
    }
    career.eliteKills += Math.max(0, Number(result.eliteKills) || 0);
    for (const [affixId, count] of Object.entries(result.eliteKillsByAffix || {})) {
      const n = Math.max(0, Number(count) || 0);
      if (n > 0) career.eliteKillsByAffix[affixId] = (career.eliteKillsByAffix[affixId] || 0) + n;
    }
    career.shotsFired += Math.max(0, Number(result.bulletsFired) || 0);
    career.shotsHit += Math.max(0, Number(result.bulletsHit) || 0);
    career.pointsEarned += Math.max(0, Number(result.pointsEarned) || 0);
    career.barricadesBuilt += Math.max(0, Number(result.boardsBuilt) || 0);
    career.timesTurned += Math.max(0, Number(result.timesTurned) || 0);
    if (result.role && ROLES[result.role]) {
      career.rolePlays[result.role] = (career.rolePlays[result.role] || 0) + 1;
    }
    for (const id of activeMutators) {
      career.mutatorRuns[id] = (career.mutatorRuns[id] || 0) + 1;
    }
    if (result.weather && WEATHERS[result.weather]) {
      career.weatherRuns[result.weather] = (career.weatherRuns[result.weather] || 0) + 1;
      if (result.victory) career.weatherWins[result.weather] = (career.weatherWins[result.weather] || 0) + 1;
    }
    if (modeKey === 'endless' && Array.isArray(result.weatherFronts)) {
      for (const front of result.weatherFronts) {
        if (!front || typeof front.id !== 'string' || !WEATHERS[front.id]) continue;
        const waves = Math.max(0, Math.round(Number(front.waves) || 0));
        if (waves > 0) career.weatherFrontWaves[front.id] = (career.weatherFrontWaves[front.id] || 0) + waves;
      }
    }
    career.playtime += Math.max(0, Number(result.time) || 0);
    if (result.coop) {
      career.coopRuns += 1;
      if (result.victory) career.coopWins += 1;
      const coopRevives = Math.max(0, Math.floor(Number(result.coopRevives) || 0));
      if (coopRevives > 0) career.coopRevives += coopRevives;
    }
    profile.medals = profile.medals || {};
    for (const m of result.medals || []) {
      if (m && m.id) profile.medals[m.id] = (profile.medals[m.id] || 0) + 1;
    }
    profile.bestWave = profile.bestWave || {};
    if (result.mode === 'bossrush') {
      profile.bossRushBest = profile.bossRushBest || {};
      const mapRec = profile.bossRushBest[result.mapId] || (profile.bossRushBest[result.mapId] = {});
      const prev = mapRec[result.difficulty] || null;
      const prevRounds = prev?.roundsCleared || 0;
      const prevTime = prev?.bestTime ?? null;
      const rounds = result.roundsCleared || 0;
      const t = Math.round((result.time || 0) * 10) / 10;
      const newRoundsRecord = rounds > prevRounds;
      const newTimeRecord = !!result.victory && (prevTime == null || t < prevTime);
      const improved = newRoundsRecord || newTimeRecord;
      let best = null;
      if (improved || prev) {
        best = {
          roundsCleared: Math.min(Math.max(prevRounds, rounds), BOSS_RUSH_ROUNDS.length),
          bestTime: newTimeRecord ? t : prevTime,
        };
        if (improved) mapRec[result.difficulty] = { ...best };
      }
      result.bossRushRecord = {
        newRecord: improved,
        newTimeRecord,
        newRoundsRecord,
        best: best ? { ...best } : null,
        previous: prev ? { ...prev } : null,
      };
    } else if (result.mode === 'endless') {
      profile.endlessBest = profile.endlessBest || {};
      profile.endlessBest[result.mapId] = profile.endlessBest[result.mapId] || {};
      const prev = profile.endlessBest[result.mapId][result.difficulty] || null;
      const waves = result.wavesSurvived || 0;
      const time = Math.round((result.time || 0) * 10) / 10;
      const isRecord = !prev || waves > (prev.waves || 0) || (waves === (prev.waves || 0) && time > (prev.time || 0));
      if (isRecord) {
        profile.endlessBest[result.mapId][result.difficulty] = { waves, time };
      }
      const best = profile.endlessBest[result.mapId][result.difficulty];
      result.endlessRecord = { newRecord: isRecord, best: { ...best }, previous: prev ? { ...prev } : null };
    } else if (result.mode !== 'zombie') {
      const rec = profile.bestWave[result.mapId];
      const diffOrder = { standard: 1, hard: 2, nightmare: 3 };
      const better =
        !rec ||
        (result.victory && !rec.victory) ||
        (result.victory === !!rec.victory && result.waveReached > (rec.wave || 0)) ||
        (result.victory && rec.victory && (diffOrder[result.difficulty] || 0) > (diffOrder[rec.difficulty] || 0));
      if (better) {
        profile.bestWave[result.mapId] = {
          wave: result.waveReached,
          victory: result.victory,
          difficulty: result.difficulty,
        };
      }
    } else {
      profile.zombieBest = profile.zombieBest || {};
      const zMap = profile.zombieBest[result.mapId] || (profile.zombieBest[result.mapId] = {});
      const prev = zMap[result.difficulty] || { wins: 0, bestWave: 0, bestInfections: 0, bestTime: null };
      const next = { ...prev };
      if (result.victory) {
        next.wins = (next.wins || 0) + 1;
        const t = Math.round((result.time || 0) * 10) / 10;
        if (next.bestTime == null || t < next.bestTime) next.bestTime = t;
      }
      next.bestWave = Math.max(next.bestWave || 0, result.waveReached || 0);
      next.bestInfections = Math.max(next.bestInfections || 0, result.survivorsInfected || 0);
      zMap[result.difficulty] = next;
    }
    if (result.weather && WEATHERS[result.weather] && (modeKey === 'survivor' || modeKey === 'endless')) {
      profile.weatherBest = profile.weatherBest && typeof profile.weatherBest === 'object' ? profile.weatherBest : {};
      const weatherRec =
        profile.weatherBest[result.weather] && typeof profile.weatherBest[result.weather] === 'object'
          ? profile.weatherBest[result.weather]
          : (profile.weatherBest[result.weather] = {});
      if (modeKey === 'survivor') {
        const prev = weatherRec.survivor && typeof weatherRec.survivor === 'object' ? weatherRec.survivor : null;
        const diffOrder = { standard: 1, hard: 2, nightmare: 3 };
        const wave = Math.max(0, Number(result.waveReached) || 0);
        const better =
          !prev ||
          (result.victory && !prev.victory) ||
          (!!result.victory === !!prev.victory && wave > (Number(prev.wave) || 0)) ||
          (result.victory && prev.victory && (diffOrder[result.difficulty] || 0) > (diffOrder[prev.difficulty] || 0));
        if (better) {
          weatherRec.survivor = {
            wave,
            victory: !!result.victory,
            difficulty: result.difficulty || 'standard',
          };
        }
      } else {
        const prev = weatherRec.endless && typeof weatherRec.endless === 'object' ? weatherRec.endless : null;
        const waves = Math.max(0, Number(result.wavesSurvived) || 0);
        const time = Math.round((Number(result.time) || 0) * 10) / 10;
        const better =
          !prev || waves > (Number(prev.waves) || 0) || (waves === (Number(prev.waves) || 0) && time > (Number(prev.time) || 0));
        if (better) {
          weatherRec.endless = {
            waves,
            time,
            difficulty: result.difficulty || 'standard',
          };
        }
      }
    }
    if (activeMutators.length && result.mode !== 'zombie' && result.mode !== 'bossrush') {
      profile.mutatorBest = profile.mutatorBest || {};
      const entry = profile.mutatorBest[result.mapId] || (profile.mutatorBest[result.mapId] = { wins: 0 });
      if (result.victory) entry.wins = (entry.wins || 0) + 1;
      if (result.mode === 'endless') {
        const waves = result.wavesSurvived || 0;
        const time = Math.round((result.time || 0) * 10) / 10;
        const prev = entry.endless;
        const better = !prev || waves > (prev.waves || 0) || (waves === (prev.waves || 0) && time > (prev.time || 0));
        if (better) entry.endless = { waves, time, difficulty: result.difficulty, mutators: activeMutators };
      } else {
        const prev = entry.survivor;
        const diffOrder = { standard: 1, hard: 2, nightmare: 3 };
        const better =
          !prev ||
          (result.victory && !prev.victory) ||
          (result.victory === !!prev.victory && (result.waveReached || 0) > (prev.wave || 0)) ||
          (result.victory && prev.victory && (diffOrder[result.difficulty] || 0) > (diffOrder[prev.difficulty] || 0));
        if (better) {
          entry.survivor = {
            wave: result.waveReached || 0,
            victory: !!result.victory,
            difficulty: result.difficulty,
            mutators: activeMutators,
          };
        }
      }
    }
    const runMapDef = MAP_LIST.find((m) => m.id === result.mapId);
    const bountySummary = result.bounties && typeof result.bounties === 'object' ? result.bounties : null;
    const completedBounties = Array.isArray(bountySummary?.list)
      ? bountySummary.list
          .filter((bounty) => bounty && bounty.done)
          .map((bounty) => ({
            id: typeof bounty.id === 'string' ? bounty.id : '',
            name: typeof bounty.name === 'string' ? bounty.name : 'Bounty',
            desc: typeof bounty.desc === 'string' ? bounty.desc : '',
            reward: {
              points: Math.max(0, Math.round(Number(bounty.reward?.points) || 0)),
              scrap: Math.max(0, Math.round(Number(bounty.reward?.scrap) || 0)),
            },
          }))
      : [];
    const airdrops = Array.isArray(result.airdrops)
      ? result.airdrops.map((entry) => ({
          wave: Math.max(1, Math.round(Number(entry?.wave) || 1)),
          points: Math.max(0, Math.round(Number(entry?.points) || 0)),
          boards: Math.max(0, Math.round(Number(entry?.boards) || 0)),
          trinket:
            typeof entry?.trinketName === 'string' && entry.trinketName
              ? entry.trinketName
              : typeof entry?.trinketId === 'string' && entry.trinketId
                ? entry.trinketId
                : 'Trinket',
        }))
      : [];
    const extraction =
      modeKey === 'endless' && result.extracted
        ? {
            wave: Math.max(0, Math.round(Number(result.extractionWave ?? result.wavesSurvived) || 0)),
            xpBonus: Math.max(0, Math.round(Number(result.extractionXpBonus) || 0)),
            xpPct: Math.max(0, Math.round(Number(result.extractionXpPct) || 20)),
          }
        : null;
    const weatherFronts =
      modeKey === 'endless' && Array.isArray(result.weatherFronts)
        ? result.weatherFronts
            .filter((entry) => entry && WEATHERS[entry.id] && Math.max(0, Math.round(Number(entry.waves) || 0)) > 0)
            .map((entry) => {
              const waves = Math.max(0, Math.round(Number(entry.waves) || 0));
              const shareRaw = Number(entry.share);
              return {
                id: entry.id,
                name: typeof entry.name === 'string' && entry.name ? entry.name : WEATHERS[entry.id].name,
                waves,
                share: Number.isFinite(shareRaw) ? Math.max(0, Math.min(1, shareRaw)) : 0,
              };
            })
        : [];
    const runHistoryEntry = {
      outcome: result.victory ? 'victory' : 'defeat',
      mode: modeKey,
      mapId: result.mapId || '',
      mapName: result.mapName || runMapDef?.name || result.mapId || '',
      difficulty: result.difficulty || 'standard',
      difficultyName: result.difficultyName || DIFFICULTIES[result.difficulty]?.name || '',
      wave: Math.max(
        0,
        Math.round(
          Number(
            modeKey === 'bossrush'
              ? result.roundsCleared
              : result.waveReached != null
                ? result.waveReached
                : result.wavesSurvived
          ) || 0
        )
      ),
      waves: Math.max(
        0,
        Math.round(Number(result.wavesSurvived != null ? result.wavesSurvived : modeKey === 'bossrush' ? result.roundsCleared : 0) || 0)
      ),
      kills: Math.max(0, Math.round(Number(result.kills) || 0)),
      points: Math.max(0, Math.round(Number(result.pointsEarned) || 0)),
      xp: Math.max(0, Math.round(Number(result.xp) || 0)),
      role: result.role && ROLES[result.role] ? result.role : null,
      mutators: activeMutators,
      weather: result.weather && WEATHERS[result.weather] ? result.weather : 'clear',
      duration: Math.max(0, Math.round(Number(result.time) || 0)),
      bounties: completedBounties,
      airdrops,
      extraction,
      weatherFronts,
      completedAt: Date.now(),
    };
    profile.runHistory = normalizeRunHistory([
      runHistoryEntry,
      ...(Array.isArray(profile.runHistory) ? profile.runHistory : []),
    ]);
    saveProfile(profile);
    this.audio.setIntensity(0.1);
    this.ui.showResult(result, xpInfo);
  }
}

function boot() {
  const app = new App();
  window.__zsApp = app;
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
else boot();
