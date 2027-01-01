// Procedural WebAudio sound effects and a small adaptive dark ambient score.
// No external audio assets are needed.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.sfxVol = 0.75;
    this.musicVol = 0.45;
    this.musicRunning = false;
    this.intensity = 0;
    this.nextNoteTime = 0;
    this.step = 0;
    this.musicTimer = null;
    this.droneNodes = null;
    this.lastGrowl = 0;
    this.weather = 'clear';
    this.weatherNodes = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (err) {
      this.ctx = null;
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol;
    this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVol * 0.55;
    this.musicGain.connect(this.master);
    // White noise buffer used by most effects.
    const len = Math.floor(this.ctx.sampleRate * 1.5);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
    this.startDrone();
    this.startMusic();
    this.startWeatherAmbient();
    this.applyWeather(this.weather);
  }

  ensure() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setVolumes(sfx, music) {
    this.sfxVol = sfx;
    this.musicVol = music;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(sfx, t, 0.05);
    this.musicGain.gain.setTargetAtTime(music * 0.55, t, 0.1);
  }

  setIntensity(level) {
    this.intensity = level;
  }

  // Weather ambient noise bed ------------------------------------------------
  startWeatherAmbient() {
    if (!this.ctx || this.weatherNodes) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 0.6;
    filt.frequency.value = 1200;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    src.start();
    this.weatherNodes = { src, filt, gain };
  }

  weatherPreset(id) {
    switch (id) {
      case 'rain':
        return { type: 'bandpass', freq: 1850, q: 0.45, gain: 0.055 };
      case 'fog':
        return { type: 'lowpass', freq: 390, q: 0.5, gain: 0.03 };
      case 'ash':
        return { type: 'bandpass', freq: 640, q: 0.85, gain: 0.028 };
      case 'storm':
        return { type: 'lowpass', freq: 1150, q: 0.5, gain: 0.075 };
      case 'snow':
        return { type: 'lowpass', freq: 480, q: 0.35, gain: 0.02 };
      case 'bloodmoon':
        return { type: 'lowpass', freq: 210, q: 0.7, gain: 0.04 };
      case 'sandstorm':
        return { type: 'lowpass', freq: 330, q: 0.55, gain: 0.032 };
      case 'hailstorm':
        return { type: 'lowpass', freq: 270, q: 0.6, gain: 0.028 };
      case 'clear':
      default:
        return { type: 'lowpass', freq: 300, q: 0.4, gain: 0.011 };
    }
  }

  applyWeather(id) {
    if (!this.ctx || !this.weatherNodes) return;
    const preset = this.weatherPreset(id);
    const n = this.weatherNodes;
    const t = this.ctx.currentTime;
    n.filt.type = preset.type;
    n.filt.frequency.value = preset.freq;
    n.filt.Q.value = preset.q;
    n.gain.gain.setTargetAtTime(preset.gain, t, 0.25);
  }

  setWeather(id) {
    const next = id && typeof id === 'string' ? id : 'clear';
    this.weather = next;
    if (!this.ctx) return;
    this.startWeatherAmbient();
    this.applyWeather(next);
  }

  thunder(power = 0.6) {
    if (!this.ctx) return;
    const p = Math.max(0.2, Math.min(1, power));
    this.noise(0.9 + p * 0.9, 0.42 + p * 0.34, 'lowpass', 340 + p * 280, 70, 0.8, 0.05);
    this.tone('sine', 74, 34, 1.35 + p * 0.55, 0.32 + p * 0.22, 0.08);
    this.noise(0.14, 0.25 + p * 0.25, 'highpass', 2500, 800, 0.7, 0.02);
    this.noise(0.55, 0.18, 'lowpass', 520, 120, 0.9, 0.34);
  }

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  // Low-level synth helpers -------------------------------------------------
  noise(dur, vol, filterType = 'lowpass', freq = 1200, freqEnd = null, q = 0.8, delay = 0, dest = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(freq, t0);
    if (freqEnd) filt.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(dest || this.sfxGain);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.05);
  }

  tone(type, freq, freqEnd, dur, vol, delay = 0, dest = null, attack = 0.005) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd && freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(15, freqEnd), t0 + dur);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  // Sound effects ------------------------------------------------------------
  shoot(kind) {
    if (!this.ctx) return;
    const p = 0.94 + Math.random() * 0.12;
    if (kind === 'shotgun') {
      this.noise(0.32, 0.85, 'lowpass', 2600 * p, 240, 0.5);
      this.tone('sine', 150 * p, 42, 0.22, 0.7);
      this.noise(0.08, 0.4, 'highpass', 1800, 500, 0.4);
    } else if (kind === 'smg') {
      this.noise(0.075, 0.42, 'bandpass', 1900 * p, 700, 0.9);
      this.tone('square', 210 * p, 90, 0.055, 0.18);
    } else if (kind === 'rifle') {
      this.noise(0.11, 0.55, 'bandpass', 1600 * p, 500, 0.8);
      this.tone('sawtooth', 190 * p, 75, 0.075, 0.22);
      this.noise(0.18, 0.16, 'lowpass', 700, 220, 0.5);
    } else if (kind === 'heavyPistol') {
      this.noise(0.2, 0.7, 'bandpass', 1100 * p, 260, 0.9);
      this.tone('triangle', 170 * p, 50, 0.16, 0.5);
    } else if (kind === 'crossbow') {
      this.tone('triangle', 720 * p, 180, 0.13, 0.35);
      this.noise(0.07, 0.28, 'highpass', 2200, 900, 0.6);
      this.tone('sine', 120, 70, 0.09, 0.3);
    } else if (kind === 'flame') {
      this.noise(0.11, 0.32, 'bandpass', 760 * p, 280, 0.8);
      this.noise(0.07, 0.18, 'highpass', 2500, 1100, 0.5);
    } else {
      this.noise(0.11, 0.52, 'bandpass', 2000 * p, 600, 0.9);
      this.tone('triangle', 230 * p, 85, 0.07, 0.26);
    }
  }

  reload() {
    this.tone('square', 420, 280, 0.045, 0.12);
    this.noise(0.05, 0.18, 'highpass', 2500, 1400, 1);
    this.tone('square', 320, 520, 0.05, 0.1, 0.14);
  }

  empty() {
    this.tone('square', 560, 380, 0.04, 0.1);
  }

  melee(type) {
    this.noise(0.18, 0.32, 'bandpass', type === 'heavy' ? 420 : 900, 180, 1.1);
    this.tone('sine', type === 'heavy' ? 120 : 170, 55, 0.12, 0.22);
  }

  meleeHit() {
    this.noise(0.16, 0.5, 'lowpass', 850, 140, 0.8);
    this.tone('sine', 110, 45, 0.14, 0.5);
    this.noise(0.07, 0.25, 'bandpass', 1700, 600, 1.4);
  }

  chainsaw() {
    if (!this.ctx) return;
    const p = 0.94 + Math.random() * 0.12;
    this.tone('sawtooth', 96 * p, 82 * p, 0.11, 0.22);
    this.noise(0.12, 0.4, 'bandpass', 1180 * p, 520, 1.8);
  }

  chainsawStall() {
    if (!this.ctx) return;
    this.tone('sawtooth', 74, 30, 0.38, 0.26);
    this.noise(0.2, 0.24, 'lowpass', 560, 160, 0.8);
  }

  hitFlesh() {
    this.noise(0.08, 0.25, 'bandpass', 1100, 450, 1.2, 0, this.sfxGain);
  }

  zombieGroan(type = 'classic', volMul = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t - this.lastGrowl < 0.14) return;
    this.lastGrowl = t;
    const base = type === 'headcrab' ? 420 : type === 'fast' ? 240 : type === 'bloated' ? 82 : 118;
    const pitch = base * (0.8 + Math.random() * 0.5);
    const dur = type === 'headcrab' ? 0.22 : 0.45 + Math.random() * 0.3;
    const osc = this.ctx.createOscillator();
    osc.type = type === 'headcrab' ? 'square' : 'sawtooth';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(pitch * (0.62 + Math.random() * 0.25), t + dur);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 9 + Math.random() * 9;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = pitch * 0.07;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 650 + Math.random() * 400;
    filt.Q.value = 2.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.1 * volMul, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.03);
    lfo.stop(t + dur + 0.03);
  }

  screamerWindup() {
    if (!this.ctx) return;
    // Sharp inhale rising into a shriek
    this.tone('triangle', 210, 640, 0.85, 0.16, 0, null, 0.35);
    this.tone('sine', 315, 980, 0.85, 0.07, 0.04, null, 0.35);
    this.noise(0.9, 0.16, 'bandpass', 620, 1900, 1.5, 0.02);
  }

  screamerShriek() {
    if (!this.ctx) return;
    // Piercing two-tone shriek with rattling overtones
    this.tone('sawtooth', 1180, 1640, 0.55, 0.2, 0, null, 0.01);
    this.tone('sawtooth', 1180, 1640, 0.35, 0.12, 0.12, null, 0.01);
    this.tone('triangle', 1760, 980, 0.9, 0.14, 0.02, null, 0.01);
    this.tone('square', 620, 420, 0.7, 0.08, 0.05, null, 0.02);
    this.noise(0.85, 0.2, 'bandpass', 2600, 900, 1.8, 0.03);
    this.noise(0.24, 0.12, 'highpass', 3000, 1600, 1.2, 0.26);
  }

  zombieDie(type = 'classic') {
    this.tone('sawtooth', type === 'headcrab' ? 380 : 150, 48, 0.24, 0.22);
    this.noise(0.18, 0.24, 'lowpass', 700, 180, 0.9);
  }

  growlBoss() {
    if (!this.ctx) return;
    this.tone('sawtooth', 70, 38, 1.1, 0.5);
    this.tone('square', 46, 28, 1.3, 0.36, 0.05);
    this.noise(1.0, 0.4, 'lowpass', 420, 110, 1.4);
  }

  explosion(big = false) {
    const d = big ? 0.75 : 0.5;
    this.noise(d, big ? 0.95 : 0.75, 'lowpass', big ? 1600 : 2000, 90, 0.7);
    this.tone('sine', big ? 95 : 120, 28, d * 0.75, big ? 0.85 : 0.65);
    this.noise(0.12, 0.35, 'highpass', 2200, 900, 0.6);
  }

  build() {
    this.noise(0.06, 0.28, 'bandpass', 1400, 700, 1.6);
    this.tone('triangle', 240, 170, 0.08, 0.2);
    this.noise(0.05, 0.22, 'bandpass', 1100, 600, 1.6, 0.13);
    this.tone('triangle', 200, 150, 0.08, 0.18, 0.13);
  }

  repairTick() {
    this.noise(0.045, 0.16, 'bandpass', 1600, 900, 1.8);
    this.tone('triangle', 300, 240, 0.05, 0.1);
  }

  boardBreak() {
    this.noise(0.24, 0.55, 'bandpass', 1300, 350, 0.8);
    this.tone('triangle', 190, 70, 0.18, 0.3);
    this.noise(0.18, 0.25, 'bandpass', 2400, 800, 1.4, 0.03);
  }

  buy() {
    this.tone('sine', 620, 780, 0.12, 0.2);
    this.tone('sine', 780, 1040, 0.16, 0.2, 0.09);
  }

  deny() {
    this.tone('square', 190, 140, 0.12, 0.16);
    this.tone('square', 160, 120, 0.14, 0.14, 0.11);
  }

  pickup() {
    this.tone('triangle', 520, 860, 0.09, 0.2);
    this.tone('sine', 840, 1180, 0.1, 0.16, 0.06);
  }

  heal() {
    this.tone('sine', 420, 660, 0.25, 0.18);
    this.tone('sine', 660, 880, 0.3, 0.14, 0.14);
  }

  hurt() {
    this.noise(0.14, 0.34, 'lowpass', 700, 180, 1);
    this.tone('sawtooth', 160, 70, 0.15, 0.28);
  }

  dash() {
    this.noise(0.2, 0.3, 'bandpass', 650, 1800, 1.2);
  }

  shove() {
    this.noise(0.14, 0.28, 'bandpass', 500, 220, 1.1);
    this.tone('sine', 150, 70, 0.1, 0.24);
  }

  uiClick() {
    this.tone('triangle', 620, 540, 0.05, 0.12);
  }

  trainHorn() {
    if (!this.ctx) return;
    this.tone('sawtooth', 233, 220, 0.9, 0.22, 0, null, 0.08);
    this.tone('sawtooth', 293, 278, 0.9, 0.18, 0, null, 0.08);
    this.tone('triangle', 466, 446, 0.75, 0.11, 0.02, null, 0.1);
    this.noise(0.9, 0.12, 'bandpass', 480, 320, 1.2);
    this.tone('sawtooth', 233, 220, 0.62, 0.14, 1.15, null, 0.1);
    this.tone('sawtooth', 293, 278, 0.62, 0.11, 1.15, null, 0.1);
  }

  trainPass() {
    if (!this.ctx) return;
    this.noise(2.2, 0.5, 'lowpass', 420, 140, 0.9);
    this.noise(1.8, 0.22, 'bandpass', 1100, 400, 1.0);
    this.tone('sawtooth', 62, 46, 1.8, 0.26, 0, null, 0.2);
    for (let i = 0; i < 6; i++) {
      this.noise(0.09, 0.2, 'bandpass', 1800, 900, 1.4, 0.25 + i * 0.28);
      this.noise(0.07, 0.14, 'bandpass', 1400, 800, 1.4, 0.38 + i * 0.28);
    }
  }

  craneHorn() {
    if (!this.ctx) return;
    // Deep two-note dockside warning horn followed by a short blast
    this.tone('sawtooth', 98, 92, 1.1, 0.26, 0, null, 0.12);
    this.tone('sawtooth', 131, 123, 1.1, 0.18, 0, null, 0.12);
    this.tone('triangle', 196, 190, 0.85, 0.1, 0.02, null, 0.16);
    this.noise(0.95, 0.1, 'lowpass', 520, 260, 0.9);
    this.tone('sawtooth', 98, 92, 0.55, 0.18, 1.35, null, 0.12);
    this.tone('sawtooth', 131, 123, 0.55, 0.13, 1.35, null, 0.12);
  }

  craneSwing() {
    if (!this.ctx) return;
    this.tone('sawtooth', 74, 52, 1.7, 0.22, 0, null, 0.3);
    this.noise(1.9, 0.34, 'lowpass', 360, 120, 0.9);
    this.noise(0.32, 0.16, 'bandpass', 1500, 700, 1.4, 0.15);
    this.noise(0.4, 0.14, 'bandpass', 1150, 600, 1.4, 0.55);
  }

  hookHorn() {
    if (!this.ctx) return;
    // Storm-ship horn: low dissonant blast and answering echo
    this.tone('sawtooth', 82, 76, 1.3, 0.28, 0, null, 0.15);
    this.tone('sawtooth', 110, 102, 1.3, 0.2, 0.02, null, 0.15);
    this.tone('triangle', 164, 156, 0.95, 0.1, 0.04, null, 0.18);
    this.noise(1.15, 0.12, 'lowpass', 420, 200, 0.9);
    this.tone('sawtooth', 82, 76, 0.65, 0.18, 1.55, null, 0.15);
    this.tone('sawtooth', 110, 102, 0.65, 0.14, 1.55, null, 0.15);
  }

  cargoHookHorn() {
    return this.hookHorn();
  }

  coasterBell() {
    if (!this.ctx) return;
    // Fairground warning bell clanging in a repeating pattern
    for (let i = 0; i < 4; i++) {
      const d = i * 0.42;
      this.tone('triangle', 880, 860, 0.28, 0.16, d, null, 0.02);
      this.tone('sine', 1320, 1300, 0.24, 0.08, d + 0.01, null, 0.03);
      this.tone('triangle', 660, 650, 0.3, 0.1, d + 0.02, null, 0.04);
    }
    this.noise(0.18, 0.08, 'bandpass', 2600, 1600, 2.4, 0.04);
  }

  coasterRun() {
    if (!this.ctx) return;
    // Runaway car launching: wooden clatter and a rumbling roll
    this.tone('sawtooth', 88, 54, 1.4, 0.2, 0, null, 0.3);
    this.noise(1.7, 0.3, 'lowpass', 380, 140, 0.9);
    for (let i = 0; i < 6; i++) {
      const d = 0.08 + i * 0.19;
      this.noise(0.11, 0.14, 'bandpass', 1500 - i * 100, 800, 1.5, d);
      this.tone('triangle', 190 - i * 12, 140, 0.09, 0.08, d + 0.02, null, 0.09);
    }
  }

  hookSwing() {
    if (!this.ctx) return;
    // Heavy chain rattle and a rushing hook overhead
    this.tone('sawtooth', 68, 46, 1.6, 0.24, 0, null, 0.3);
    this.noise(1.8, 0.36, 'lowpass', 330, 110, 0.9);
    for (let i = 0; i < 5; i++) {
      this.noise(0.14, 0.15, 'bandpass', 1900 - i * 140, 900, 1.5, 0.12 + i * 0.22);
    }
    this.tone('triangle', 260, 150, 0.8, 0.12, 0.1, null, 0.3);
  }

  generatorHum() {
    if (!this.ctx) return;
    // Low failing-generator hum swelling into a warning drone
    this.tone('sawtooth', 54, 58, 1.45, 0.2, 0, null, 0.4);
    this.tone('triangle', 108, 114, 1.45, 0.12, 0.04, null, 0.42);
    this.noise(1.3, 0.08, 'bandpass', 220, 320, 1.1, 0.08);
    this.tone('sine', 318, 280, 0.24, 0.08, 1.2, null, 0.08);
  }

  brownoutHum() {
    return this.generatorHum();
  }

  generatorPowerDown() {
    if (!this.ctx) return;
    // Power winding down with an electrical thunk
    this.tone('sawtooth', 96, 38, 1.1, 0.24, 0, null, 0.25);
    this.tone('triangle', 190, 74, 0.85, 0.12, 0.05, null, 0.25);
    this.noise(0.7, 0.16, 'lowpass', 420, 140, 1.0, 0.05);
    this.tone('sine', 58, 40, 0.45, 0.22, 0.9, null, 0.08);
  }

  generatorPowerUp() {
    if (!this.ctx) return;
    // Fluorescent tubes and generator winding back up
    this.tone('triangle', 72, 128, 0.75, 0.12, 0, null, 0.2);
    this.tone('sawtooth', 52, 56, 1.1, 0.14, 0, null, 0.35);
    this.noise(0.5, 0.08, 'bandpass', 900, 1600, 1.3, 0.12);
    this.tone('sine', 420, 470, 0.16, 0.06, 0.58, null, 0.04);
  }

  skylightWarn() {
    if (!this.ctx) return;
    // Stressed glass creaks while the warning klaxon chirps.
    this.noise(0.9, 0.16, 'bandpass', 1800, 3200, 1.5);
    this.tone('triangle', 740, 720, 0.16, 0.16, 0, null, 0.02);
    this.tone('triangle', 740, 720, 0.16, 0.16, 0.38, null, 0.02);
    this.tone('triangle', 740, 720, 0.16, 0.16, 0.76, null, 0.02);
    this.tone('sine', 1480, 1420, 0.3, 0.08, 1.02, null, 0.04);
  }

  skylightShatter() {
    if (!this.ctx) return;
    // Sharp crack followed by a shower of falling glass.
    this.noise(0.22, 0.55, 'highpass', 2400, 900, 0.7);
    this.tone('sine', 96, 42, 0.55, 0.3);
    this.noise(1.25, 0.4, 'bandpass', 3200, 1400, 1.6, 0.05);
    for (let i = 0; i < 7; i++) {
      const d = 0.12 + i * 0.11;
      this.noise(0.12, 0.16, 'bandpass', 4200 - i * 180, 1800, 2.2, d);
      this.tone('triangle', 1600 - i * 90, 800, 0.09, 0.06, d + 0.02);
    }
  }

  waveStart() {
    if (!this.ctx) return;
    this.tone('sawtooth', 98, 98, 0.9, 0.24);
    this.tone('sawtooth', 147, 147, 0.9, 0.18, 0.05);
    this.noise(0.9, 0.22, 'lowpass', 900, 250, 0.9);
    this.tone('triangle', 392, 392, 0.5, 0.12, 0.55);
  }

  waveCleared() {
    this.tone('triangle', 392, 392, 0.22, 0.18);
    this.tone('triangle', 523, 523, 0.24, 0.18, 0.14);
    this.tone('triangle', 659, 659, 0.4, 0.18, 0.28);
  }

  bossRoar() {
    if (!this.ctx) return;
    this.growlBoss();
    this.tone('sawtooth', 130, 55, 0.8, 0.32, 0.08);
  }

  victory() {
    const notes = [392, 494, 587, 784];
    notes.forEach((f, i) => {
      this.tone('triangle', f, f, 0.6, 0.2, i * 0.17);
      this.tone('sine', f * 2, f * 2, 0.45, 0.07, i * 0.17);
    });
  }

  defeat() {
    const notes = [330, 294, 247, 196];
    notes.forEach((f, i) => {
      this.tone('sawtooth', f, f * 0.94, 0.6, 0.16, i * 0.24);
      this.tone('sine', f / 2, f / 2, 0.7, 0.18, i * 0.24);
    });
  }

  // Music --------------------------------------------------------------------
  startDrone() {
    if (!this.ctx || this.droneNodes) return;
    const t = this.ctx.currentTime;
    const out = this.ctx.createGain();
    out.gain.value = 0.16;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 320;
    filt.Q.value = 1.2;
    const o1 = this.ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 55;
    const o2 = this.ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.value = 55.6;
    const o3 = this.ctx.createOscillator();
    o3.type = 'sine';
    o3.frequency.value = 110.4;
    const g3 = this.ctx.createGain();
    g3.gain.value = 0.35;
    o1.connect(filt);
    o2.connect(filt);
    o3.connect(g3);
    g3.connect(filt);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filt.frequency);
    filt.connect(out);
    out.connect(this.musicGain);
    [o1, o2, o3, lfo].forEach((o) => o.start(t));
    this.droneNodes = { out, o1, o2, o3, lfo };
  }

  startMusic() {
    if (this.musicRunning || !this.ctx) return;
    this.musicRunning = true;
    this.nextNoteTime = this.ctx.currentTime + 0.2;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 120);
  }

  scheduleMusic() {
    if (!this.ctx || !this.musicRunning) return;
    const spb = 60 / (92 + this.intensity * 12);
    const stepDur = spb / 2;
    const bassLine = [55, 55, 65.41, 55, 49, 49, 58.27, 49];
    while (this.nextNoteTime < this.ctx.currentTime + 0.8) {
      const t = this.nextNoteTime;
      const delay = Math.max(0, t - this.ctx.currentTime);
      if (this.intensity > 0.05) {
        // Pulsing low bass on beats.
        if (this.step % 4 === 0) {
          const f = bassLine[(Math.floor(this.step / 8)) % bassLine.length];
          this.musicTone('sawtooth', f, 0.34, 0.2 * this.intensity + 0.07, delay, 160);
          this.musicTone('sine', f * 2, 0.3, 0.08 * this.intensity, delay, 300);
        }
        // Metallic tick pattern at higher intensity.
        if (this.intensity > 0.4 && this.step % 2 === 1) {
          const g = this.ctx.createGain();
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const filt = this.ctx.createBiquadFilter();
          filt.type = 'highpass';
          filt.frequency.value = 4800;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.028 * this.intensity, t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
          src.connect(filt);
          filt.connect(g);
          g.connect(this.musicGain);
          src.start(t, Math.random());
          src.stop(t + 0.08);
        }
      }
      if (this.step % 32 === 0) {
        // Occasional sparse pad chord.
        const chord = this.intensity > 0.6 ? [220, 261.63, 329.63] : [196, 233.08, 293.66];
        chord.forEach((f, i) => this.musicTone('triangle', f, 3.2, 0.035, delay, 700, 0.6 + i * 0.01));
      }
      this.step++;
      this.nextNoteTime += stepDur;
    }
  }

  musicTone(type, freq, dur, vol, delay, filterFreq = 600, attack = 0.02) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}
