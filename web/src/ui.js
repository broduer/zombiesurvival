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
  TIPS,
  WAVE_LENGTHS,
  PREP_TIME,
  INTERMISSION_TIME,
  NUMBER_OF_WAVES,
  MAX_TRINKETS_IN_RUN,
} from './config.js';
import { MAP_LIST, getMap } from './maps.js';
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
  prefersTouch,
} from './utils.js';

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
    case 'turret':
      return base + '<path d="M4 14h11v4H4zM12 9l8-3 1 3-8 3zM7 18h2v3H7zM14 18h2v3h-2z"/></svg>';
    case 'ammo':
      return base + '<path d="M5 8h3v11H5zM10 8h3v11h-3zM15 8h3v11h-3zM5 4h3v3H5zM10 4h3v3h-3zM15 4h3v3h-3z"/></svg>';
    case 'trinket':
      return base + '<path d="M12 3l7 5-7 13L5 8zM12 6l-4 3 4 8 4-8z"/></svg>';
    case 'none':
      return base + '<path d="M5 12h14v2H5z"/></svg>';
    default:
      return base + '<circle cx="12" cy="12" r="8"/></svg>';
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
    return `DMG ${w.dmg} · RANGE ${w.range} · SWING ${w.delay}s`;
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
      items: Array.isArray(app.loadout.items) ? [...app.loadout.items] : ['crowbar', 'battleaxe_pistol', 'tool_barricade'],
    };
    if (!DIFFICULTIES[this.deploy.difficultyId]) this.deploy.difficultyId = 'standard';
    if (!MAP_LIST.some((m) => m.id === this.deploy.mapId)) this.deploy.mapId = 'oldhouse';
    this.currentTab = 'guns';
    this.shopOpen = false;
    this.pauseOpen = false;
    this.modalHelpOpen = false;
    this.squadRows = [];
    this.shopToastTimer = null;
    this.bannerTimer = null;
    this.invChips = {};
    this.slotChips = {};
    this.lastPromptKey = '';
    this.touchModeEnabled = false;
    this.init();
  }

  // ================= Initialization =================
  init() {
    this.initScreens();
    this.initHelp();
    this.initSettings();
    this.initDeployScreen();
    this.initShop();
    this.initPause();
    this.initResult();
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
    this.deploy = { mapId: 'oldhouse', difficultyId: 'standard', items: ['crowbar', 'battleaxe_pistol', 'tool_barricade'] };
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

  // ================= Deploy / loadout =================
  initDeployScreen() {
    $id('btn-deploy').addEventListener('click', () => this.deployNow());
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.applyPreset(btn.dataset.preset);
        this.app.audio.uiClick();
      });
    });
  }

  openDeploy() {
    this.renderDeploy();
    this.showScreen('deploy');
  }

  renderDeploy() {
    // Map cards
    const mapCards = $id('map-cards');
    mapCards.innerHTML = MAP_LIST.map((m) => {
      const rec = this.profile.bestWave?.[m.id];
      const bestTxt = rec ? (rec.victory ? 'SURVIVED' : `WAVE ${rec.wave}`) : 'NO RECORD';
      const stars = '☠'.repeat(m.threat);
      return `<button class="map-card ${this.deploy.mapId === m.id ? 'selected' : ''}" data-map="${m.id}" type="button">
        <div class="map-name">${esc(m.name)}</div>
        <div class="map-sub">${esc(m.subtitle)}</div>
        <div class="map-blurb">${esc(m.blurb)}</div>
        <div class="map-meta"><span class="threat">Threat ${stars}</span><span>Best: ${bestTxt}</span></div>
      </button>`;
    }).join('');
    mapCards.querySelectorAll('.map-card').forEach((card) => {
      card.addEventListener('click', () => {
        this.deploy.mapId = card.dataset.map;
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
        this.deploy.difficultyId = btn.dataset.diff;
        this.app.audio.uiClick();
        this.renderDeploy();
      });
    });
    // brief
    const mapDef = getMap(this.deploy.mapId);
    const diff = DIFFICULTIES[this.deploy.difficultyId];
    const slotCount = mapDef.slots.length;
    const spawnCount = mapDef.spawns.length;
    $id('map-brief').innerHTML = `<b>${esc(mapDef.name)}</b> has ${slotCount} barricade doorways, ${spawnCount} zombie entry points and ${mapDef.supplies.length} supply caches. Difficulty <b>${esc(diff.name)}</b>: enemy damage ×${diff.dmg}, health ×${diff.hp}, spawn pressure ×${diff.spawn}, XP ×${diff.xp}.`;
    this.renderLoadout();
  }

  renderLoadout() {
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
        items: Object.values(WEAPONS).filter((w) => w.class === 'melee' && w.id !== 'fists' && (w.worth > 0 || w.price !== null)),
      },
      { name: 'Firearms', items: Object.values(WEAPONS).filter((w) => w.class === 'gun') },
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
    $id('deploy-summary').innerHTML = `Deploying to <b>${esc(mapName)}</b> on <b>${esc(diff.name)}</b> · ${NUMBER_OF_WAVES} waves · Worth <b>${used}/${budget}</b>${used > budget ? ' <span style="color:var(--red-bright)">(over budget)</span>' : ''}`;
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
    this.deploy.items = items;
    this.app.audio.uiClick();
    saveLoadout({ map: this.deploy.mapId, difficulty: this.deploy.difficultyId, items });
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
      this.deploy.items = [];
      this.renderLoadout();
      return;
    }
    const candidates = sets[name] || [];
    for (const cand of candidates) {
      const valid = trySet(cand);
      if (valid) {
        this.deploy.items = valid;
        this.renderLoadout();
        saveLoadout({ map: this.deploy.mapId, difficulty: this.deploy.difficultyId, items: valid });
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
    if (!Number.isFinite(items.reduce((s, id) => s + itemWorth(id), 0)) || items.reduce((s, id) => s + itemWorth(id), 0) > budget) {
      this.app.audio.deny();
      this.toast('Loadout is over budget', 'bad');
      return;
    }
    saveLoadout({ map: this.deploy.mapId, difficulty: this.deploy.difficultyId, items });
    this.app.audio.ensure();
    this.app.audio.uiClick();
    this.app.startRun({ mapId: this.deploy.mapId, difficultyId: this.deploy.difficultyId, items });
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
    const setupJoystick = (zoneId, knobId, onChange, onStart, onEnd) => {
      const zone = $id(zoneId);
      const knob = $id(knobId);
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

    setupJoystick(
      'joy-move',
      'joy-move-knob',
      (nx, ny) => {
        input.touch.moveX = nx;
        input.touch.moveY = ny;
      },
      () => {},
      () => {
        input.touch.moveX = 0;
        input.touch.moveY = 0;
      }
    );
    setupJoystick(
      'joy-aim',
      'joy-aim-knob',
      (nx, ny) => {
        input.touch.aimX = nx;
        input.touch.aimY = ny;
        input.touch.firing = true;
      },
      () => {
        input.touch.aimActive = true;
        input.touch.firing = true;
      },
      () => {
        input.touch.aimActive = false;
        input.touch.firing = false;
        input.touch.aimX = 0;
        input.touch.aimY = 0;
      }
    );

    const bindButton = (id, opts) => {
      const el = $id(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.add('down');
        if (opts.onDown) opts.onDown();
        else if (opts.action) input.press(opts.action);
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
    bindButton('tbtn-use', {
      onDown: () => {
        const g = this.activeGame;
        if (g && g.canOpenShop()) {
          input.press('shop');
          return;
        }
        input.touch.useHeld = true;
        input.press('interact');
      },
      onUp: () => {
        input.touch.useHeld = false;
      },
    });
    bindButton('tbtn-swap', { action: 'swap' });
    bindButton('tbtn-reload', { action: 'reload' });
    bindButton('tbtn-dash', { action: 'dash' });
    bindButton('tbtn-shove', {
      onDown: () => {
        input.touch.shoveHeld = true;
        input.press('shove');
      },
      onUp: () => {
        input.touch.shoveHeld = false;
      },
    });
    bindButton('tbtn-heal', { action: 'heal' });
    bindButton('tbtn-grenade', { action: 'throw' });
    bindButton('tbtn-turret', { action: 'turret' });
    bindButton('tbtn-shop', {
      onDown: () => {
        if (this.activeGame && this.activeGame.canOpenShop()) this.openShop(this.activeGame);
      },
    });
  }

  initKeyboard() {
    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (this.modalHelpOpen) {
        if (e.code === 'Escape' || e.code === 'Enter') {
          e.preventDefault();
          this.closeModalHelp();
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
    this.modalHelpOpen = false;
    $id('shop-overlay').classList.add('hidden');
    $id('pause-overlay').classList.add('hidden');
    $id('modal-help').classList.add('hidden');
    document.body.classList.add('playing');
    document.body.classList.remove('menu-open');
    $id('game-layer').classList.remove('hidden');
    $id('game-layer').setAttribute('aria-hidden', 'false');
    $id('toasts').innerHTML = '';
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
    this._chipSig = null;
    this.lastHpPct = null;
    this.lastHpText = null;
    $id('prompt').classList.add('hidden');
    $id('progress-channel').classList.add('hidden');
    $id('spectate-note').classList.add('hidden');
    this.buildSquad(game);
    this.buildChips();
    // touch button visibility
    $id('tbtn-turret').classList.toggle('hidden', !game.player.turretKits);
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
      const roleTxt = h.isPlayer ? 'YOU' : h.role === 'pistol' ? 'GUNNER' : h.role === 'shotgun' ? 'BREACHER' : 'BRUISER';
      row.innerHTML = `<span class="sq-name ${h.isPlayer ? 'you' : ''}">${esc(h.name)}</span><span class="sq-status">${esc(roleTxt)}</span><div class="squad-track"><div class="squad-fill"></div></div>`;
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
    $id('game-layer').classList.add('hidden');
    $id('game-layer').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('playing');
    document.body.classList.add('menu-open');
  }

  updateHud(game) {
    if (!this.activeGame || this.activeGame !== game) return;
    const p = game.player;
    const touch = this.touchModeEnabled;

    // Wave header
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
      titleTxt = `Wave ${game.wave} cleared`;
      totalT = INTERMISSION_TIME;
      fillCls = 'inter';
    } else if (game.phase === 'victory' || game.phase === 'defeat') {
      stateTxt = game.phase === 'victory' ? 'VICTORY' : 'OVERRUN';
      titleTxt = game.phase === 'victory' ? 'Survivors win' : 'The horde prevails';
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
      if (game.activeBoss) threatTxt += ' · BOSS';
      else if (n > 28) threatTxt = `Undead: ${n} · OVERRUN`;
      else if (n > 14) threatTxt = `Undead: ${n} · HEAVY`;
      else if (n > 6) threatTxt = `Undead: ${n} · RISING`;
    } else if (isPrep) threatTxt = 'Board up & buy';
    else if (isInter) threatTxt = 'Re-arm & repair';
    $id('wave-enemies').textContent = threatTxt;
    const skipBtn = $id('skip-phase-btn');
    if ((isPrep || isInter) && game.phaseTime > 0.6 && !game.roundOver) {
      skipBtn.classList.remove('hidden');
      skipBtn.innerHTML = `${isPrep ? 'START WAVE' : 'NEXT WAVE'} ${touch ? '' : '<kbd>Enter</kbd>'}`;
    } else {
      skipBtn.classList.add('hidden');
    }

    // Boss bar
    const boss = game.activeBoss;
    if (boss && !boss.dead) {
      $id('boss-hud').classList.remove('hidden');
      $id('boss-name').textContent = boss.name;
      $id('boss-hp-text').textContent = `${Math.ceil(boss.hp)} / ${boss.hpMax}`;
      $id('boss-hp-fill').style.width = `${clamp(boss.hp / boss.hpMax, 0, 100) * 100}%`;
    } else {
      $id('boss-hud').classList.add('hidden');
    }

    // Squad
    for (let i = 0; i < game.humans.length; i++) {
      const h = game.humans[i];
      const r = this.squadRows[i];
      if (!r) continue;
      r.fill.style.width = `${clamp(h.hp / h.hpMax, 0, 1) * 100}%`;
      r.row.classList.toggle('down', !h.alive);
      if (h.alive) r.status.textContent = r.roleTxt;
      else if (h.status === 'down') r.status.textContent = 'DOWN';
      else r.status.textContent = 'TURNED';
    }

    // Vitals
    if (this.lastHpPct !== Math.round((p.hp / p.hpMax) * 100) || this.lastHpText !== `${Math.ceil(p.hp)} / ${p.hpMax}`) {
      this.lastHpPct = Math.round((p.hp / p.hpMax) * 100);
      this.lastHpText = `${Math.ceil(p.hp)} / ${p.hpMax}`;
      $id('hp-numbers').textContent = p.alive ? this.lastHpText : 'TURNED';
      const hpFill = $id('hp-fill');
      hpFill.style.width = `${clamp(p.hp / p.hpMax, 0, 1) * 100}%`;
      hpFill.classList.toggle('low', this.lastHpPct <= 30);
      hpFill.classList.toggle('mid', this.lastHpPct > 30 && this.lastHpPct <= 60);
    }
    // status chips signature
    const chips = [];
    if (!p.alive) chips.push(['TURNED', 'bad']);
    if (p.slowTimer > 0) chips.push(['SLOWED', 'bad']);
    if (game.healChannel) chips.push(['HEALING', 'warn']);
    if (p.invuln > 0) chips.push(['GHOSTED', '']);
    if (p.mult.regen > 0 && p.hurtTimer > 4 && p.hp < p.hpMax) chips.push(['REGEN', '']);
    const chipSig = chips.map((c) => c[0] + c[1]).join('|');
    if (chipSig !== this._chipSig) {
      this._chipSig = chipSig;
      $id('status-chips').innerHTML = chips.map(([label, cls]) => `<span class="status-chip ${cls}">${label}</span>`).join('');
    }
    // inventory chips values
    const invVals = {
      boards: p.boards,
      med: p.medCharges,
      ration: p.rations,
      grenade: p.grenades,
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
      if (p.weapons.gun && p.gun) ammoReserve = `gun: ${p.gun.clip} / ${p.ammoReserves[p.gun.def.ammo] || 0}`;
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
    if (p.reloading && p.gun) {
      reloadTrack.classList.remove('hidden');
      $id('reload-fill').style.width = `${clamp(1 - p.reloadTimer / p.reloadTotal, 0, 1) * 100}%`;
    } else {
      reloadTrack.classList.add('hidden');
    }
    const pts = game.points;
    if (pts !== this._pts) {
      this._pts = pts;
      $id('points-value').textContent = pts;
    }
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
    shopHint.classList.toggle('hidden', !(game.canOpenShop() && !game.roundOver));

    // Prompt
    const promptEl = $id('prompt');
    if (game.prompt && p.alive && !game.roundOver) {
      promptEl.classList.remove('hidden');
      promptEl.className = `tone-${game.prompt.tone || 'gold'}`;
      let key = game.prompt.key;
      if (touch) key = key.replace('E', 'USE').replace('B', 'SHOP');
      if (key !== this.lastPromptKey) {
        this.lastPromptKey = key;
        $id('prompt-key').textContent = key;
      }
      if (this._promptText !== game.prompt.text) {
        this._promptText = game.prompt.text;
        $id('prompt-text').textContent = game.prompt.text;
      }
      if (this._promptSub !== game.prompt.sub) {
        this._promptSub = game.prompt.sub;
        $id('prompt-sub').textContent = game.prompt.sub;
      }
      const pt = $id('prompt-track');
      if (game.prompt.progress !== undefined && game.prompt.progress !== null) {
        pt.classList.remove('hidden');
        $id('prompt-fill').style.width = `${clamp(game.prompt.progress, 0, 1) * 100}%`;
      } else {
        pt.classList.add('hidden');
      }
    } else {
      promptEl.classList.add('hidden');
      this._promptText = null;
      this._promptSub = null;
    }

    // progress channel
    const pc = $id('progress-channel');
    if (game.progressUI) {
      pc.classList.remove('hidden');
      const label = game.progressUI.label;
      if (this._progLabel !== label) {
        this._progLabel = label;
        $id('progress-label').textContent = label;
      }
      $id('progress-fill').style.width = `${clamp(game.progressUI.progress, 0, 1) * 100}%`;
    } else {
      pc.classList.add('hidden');
    }

    // Spectate note
    const spec = $id('spectate-note');
    if (!p.alive && !game.roundOver) {
      spec.classList.remove('hidden');
      const aliveBots = game.humans.filter((h) => !h.isPlayer && h.alive).length;
      $id('spectate-text').textContent = aliveBots
        ? `Spectating your squad (${aliveBots} still standing) — you'll be patched up next wave.`
        : 'You were the last one standing...';
    } else {
      spec.classList.add('hidden');
    }

    // Touch buttons visibility/labels
    if (touch) {
      $id('tbtn-turret').classList.toggle('hidden', p.turretKits <= 0);
      const useBtn = $id('tbtn-use');
      const useLabel = game.prompt && game.prompt.key !== 'OK' && game.prompt.key !== '!' ? (game.prompt.text === 'Search supply cache' ? 'SEARCH' : game.prompt.text.startsWith('Board') ? 'BOARD' : game.prompt.text.startsWith('Repair') ? 'REPAIR' : game.prompt.text === 'Arsenal Crate' ? 'SHOP' : 'USE') : 'USE';
      if (this._useLabel !== useLabel) {
        this._useLabel = useLabel;
        useBtn.querySelector('span').textContent = useLabel;
      }
    }

    // Minimap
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
    if (!this.activeGame || this.activeGame.roundOver || this.shopOpen) return;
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
  }

  openShop(game) {
    if (!game || !game.canOpenShop() || game.roundOver) return;
    this.shopOpen = true;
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
    return [
      ['guns', 'Firearms'],
      ['melee', 'Melee'],
      ['ammo', 'Ammo'],
      ['supplies', 'Supplies'],
      ['trinkets', `Trinkets ${this.activeGame ? this.activeGame.player.trinkets.length : 0}/${MAX_TRINKETS_IN_RUN}`],
    ];
  }

  renderShop() {
    const game = this.activeGame;
    if (!game) return;
    const p = game.player;
    $id('shop-points-value').textContent = game.points;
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

    const items = [];
    const mkCard = (opts) => {
      const canBuy = opts.canBuy && game.points >= (opts.cost || 0);
      const btnLabel = opts.owned ? opts.ownedLabel || 'EQUIPPED' : `BUY · ◆ ${opts.cost}`;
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
        .filter((w) => w.class === 'gun')
        .sort((a, b) => a.price - b.price);
      for (const w of sorted) {
        const owned = p.gun && p.gun.def.id === w.id;
        items.push(
          mkCard({
            id: w.id,
            icon: w.icon,
            name: w.name,
            meta: `${weaponStatsLine(w)} · ${AMMO[w.ammo].name}`,
            desc: w.desc,
            cost: w.price,
            canBuy: true,
            owned,
            ownedLabel: owned ? `REFILL+AMMO · ◆ ${w.price}` : 'EQUIPPED',
          })
        );
      }
    } else if (this.currentTab === 'melee') {
      const sorted = Object.values(WEAPONS)
        .filter((w) => w.class === 'melee' && w.price !== null && w.price !== undefined && w.price > 0)
        .sort((a, b) => a.price - b.price);
      for (const w of sorted) {
        const owned = p.weapons.melee === w.id;
        items.push(
          mkCard({
            id: w.id,
            icon: w.icon,
            name: w.name,
            meta: weaponStatsLine(w),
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
        const max = game.maxReserve(a.ammo);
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
        supply_boards: [`Boards: ${p.boards}`, p.boards],
        supply_medkit: [`Medical charges: ${p.medCharges}`, p.medCharges],
        supply_rations: [`Rations: ${p.rations}`, p.rations],
        supply_grenade: [`Grenades: ${p.grenades}`, p.grenades],
        supply_turret: [`Turret kits: ${p.turretKits}`, p.turretKits],
      };
      for (const s of SHOP_SUPPLIES) {
        items.push(
          mkCard({
            id: s.id,
            icon: s.icon,
            name: s.name,
            meta: counts[s.id]?.[0] || '',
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
            ownedLabel: full && !owned ? 'SLOTS FULL' : 'INSTALLED',
          })
        );
      }
    }
    const grid = $id('shop-grid');
    grid.innerHTML = items.join('') || '<p class="muted">Nothing here.</p>';
    grid.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buy;
        const res = game.buyItem(id);
        this.toast(res.msg, res.ok ? '' : 'bad');
        this.renderShop();
        this.updateHud(game);
      });
    });

    // current kit
    const kitRows = [
      ['Melee', p.melee?.name || 'Bare Fists'],
      ['Firearm', p.gun ? `${p.gun.def.name} (${p.gun.clip}/${p.ammoReserves[p.gun.def.ammo] || 0})` : 'None'],
      ['Boards', p.boards],
      ['Medical charges', p.medCharges],
      ['Rations', p.rations],
      ['Grenades', p.grenades],
      ['Turret kits', p.turretKits],
      ['Trinkets', p.trinkets.length ? p.trinkets.map((t) => TRINKETS[t]?.name || t).join(', ') : 'None'],
    ];
    $id('shop-current').innerHTML = kitRows.map(([k, v]) => `<div class="shop-current-row"><span>${esc(k)}</span><span>${esc(String(v))}</span></div>`).join('');
  }

  // ================= Results =================
  showResult(result, xpInfo) {
    this.unbindGame();
    this.showScreen('result');
    const title = $id('result-title');
    title.textContent = result.victory ? 'SURVIVORS WIN' : 'OVERRUN';
    title.classList.toggle('defeat', !result.victory);
    $id('result-kicker').textContent = result.victory ? 'AFTER ACTION REPORT · EXTRACTION COMPLETE' : 'AFTER ACTION REPORT · SIGNAL LOST';
    $id('result-sub').textContent = result.victory
      ? `You held ${result.mapName} for all six waves on ${result.difficultyName}. The horde falls back into the dark.`
      : `The squad fell on wave ${result.waveReached} at ${result.mapName} (${result.difficultyName}). The dead keep what they take.`;
    const stats = [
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
    ];
    $id('result-stats').innerHTML = stats.map(([label, val]) => `<div class="stat-row"><span>${esc(String(val))}</span><small>${esc(label)}</small></div>`).join('');
    const medalsEl = $id('result-medals');
    if (result.medals.length) {
      medalsEl.innerHTML = result.medals
        .map((m) => `<div class="medal"><div class="medal-icon">★</div><div><b>${esc(m.name)}</b><small>${esc(m.desc)}</small></div></div>`)
        .join('');
    } else {
      medalsEl.innerHTML = '<p class="muted tiny">No medals this run. Survive longer, build more, or drop a boss to earn one.</p>';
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
