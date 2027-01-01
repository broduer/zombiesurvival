// Canvas renderer: pre-rendered maps, atmospheric lighting, characters and effects.

import { TILE, COMPONENTS, WEATHERS } from './config.js';
import { clamp, seededRng, hashString, formatTime } from './utils.js';

const MAP_SCALE = 2.5;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cssW = window.innerWidth;
    this.cssH = window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.zoom = 1;
    this.coopMode = false;
    this.map = null;
    this.mapCanvas = null;
    this.decalCanvas = null;
    this.decalCtx = null;
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
    this.miniBase = null;
    this.weatherSeed = 0;
    this.brightness = 1;
    this.shakeEnabled = true;
    this.buildShadowSprite();
    this.buildGrainTile();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  buildShadowSprite() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 3, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.62)');
    grd.addColorStop(0.45, 'rgba(0,0,0,0.38)');
    grd.addColorStop(0.8, 'rgba(0,0,0,0.1)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(32, 32, 32, 0, Math.PI * 2);
    g.fill();
    this.shadowSprite = c;
  }

  buildGrainTile() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const img = g.createImageData(128, 128);
    let seed = 1337;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 26;
    }
    g.putImageData(img, 0, 0);
    this.grainTile = c;
  }

  resize() {
    this.cssW = Math.max(280, window.innerWidth);
    this.cssH = Math.max(240, window.innerHeight);
    this.dpr = Math.min(window.innerWidth < 900 ? 2 : 2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.lightScale = 0.75;
    this.lightCanvas.width = Math.max(1, Math.round(this.cssW * this.lightScale));
    this.lightCanvas.height = Math.max(1, Math.round(this.cssH * this.lightScale));
    this.buildVignette();
    this.updateZoom();
  }

  buildVignette() {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(this.cssW));
    c.height = Math.max(1, Math.round(this.cssH));
    const ctx = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    this.vignetteCanvas = c;
  }

  setCoopMode(on) {
    const next = !!on;
    if (this.coopMode === next) return;
    this.coopMode = next;
    this.updateZoom();
  }

  updateZoom() {
    const w = this.cssW;
    const h = this.cssH;
    let z = Math.min(w / 1080, h / 640);
    if (h > w * 1.15) z = Math.min(w / 620, 0.85);
    if (this.coopMode) z *= 0.82;
    this.zoom = clamp(z, 0.46, 1.12);
  }

  worldFromScreen(sx, sy, cam) {
    const z = this.zoom;
    return {
      x: (sx - this.cssW / 2) / z + cam.x,
      y: (sy - this.cssH / 2) / z + cam.y,
    };
  }

  screenFromWorld(wx, wy, cam) {
    const z = this.zoom;
    return {
      x: (wx - cam.x) * z + this.cssW / 2,
      y: (wy - cam.y) * z + this.cssH / 2,
    };
  }

  setMap(map) {
    this.map = map;
    this.weatherSeed = hashString(map.id);
    this.buildMapCanvas();
    this.buildDecalCanvas();
    this.buildMiniBase();
  }

  clearDecals() {
    if (this.decalCtx && this.map) {
      this.decalCtx.clearRect(0, 0, this.map.pxW, this.map.pxH);
    }
  }

  buildDecalCanvas() {
    const c = document.createElement('canvas');
    c.width = this.map.pxW;
    c.height = this.map.pxH;
    this.decalCanvas = c;
    this.decalCtx = c.getContext('2d');
  }

  buildMiniBase() {
    const map = this.map;
    const scale = 4;
    const c = document.createElement('canvas');
    c.width = map.cols * scale;
    c.height = map.rows * scale;
    const ctx = c.getContext('2d');
    const th = map.theme;
    ctx.fillStyle = th.minimapFloor;
    ctx.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        const i = y * map.cols + x;
        const ch = map.tiles[i];
        if (ch === '#') {
          const outsideHull =
            map.hull && (x < map.hull.x || x >= map.hull.x + map.hull.w || y < map.hull.y || y >= map.hull.y + map.hull.h);
          ctx.fillStyle = th.style === 'cargo' && outsideHull ? '#102632' : th.minimapWall;
          ctx.fillRect(x * scale, y * scale, scale, scale);
        } else if (map.floorKind[i] === '.') {
          ctx.fillStyle = 'rgba(255,255,255,0.045)';
          ctx.fillRect(x * scale, y * scale, scale, scale);
        }
      }
    }
    if (map.train) {
      const tr = map.train;
      ctx.fillStyle = 'rgba(8, 11, 14, 0.62)';
      ctx.fillRect(tr.x * scale, tr.y * scale, tr.w * scale, tr.h * scale);
      ctx.fillStyle = 'rgba(160, 180, 190, 0.5)';
      ctx.fillRect(tr.x * scale, (tr.y + tr.h * 0.3) * scale, tr.w * scale, 1);
      ctx.fillRect(tr.x * scale, (tr.y + tr.h * 0.7) * scale, tr.w * scale, 1);
    }
    if (map.serviceRoom) {
      const sr = map.serviceRoom.tiles;
      ctx.fillStyle = 'rgba(90, 210, 216, 0.18)';
      ctx.fillRect(sr.x * scale, sr.y * scale, sr.w * scale, sr.h * scale);
    }
    if (map.water) {
      const wt = map.water;
      ctx.fillStyle = '#123240';
      ctx.fillRect(wt.x * scale, wt.y * scale, wt.w * scale, wt.h * scale);
      if (map.trawler) {
        const tv = map.trawler;
        ctx.fillStyle = '#7d4a35';
        ctx.fillRect(tv.x * scale, (tv.y + 0.25) * scale, tv.w * scale, (tv.h - 0.5) * scale);
        ctx.fillStyle = '#c9b78f';
        ctx.fillRect((tv.x + tv.w * 0.62) * scale, (tv.y + 0.4) * scale, tv.w * 0.22 * scale, (tv.h - 0.8) * scale);
      }
    }
    if (map.lane) {
      const ln = map.lane;
      ctx.fillStyle = 'rgba(240, 181, 65, 0.22)';
      ctx.fillRect(ln.x * scale, ln.y * scale, ln.w * scale, ln.h * scale);
      const cr = map.crane;
      if (cr) {
        ctx.fillStyle = 'rgba(240, 181, 65, 0.28)';
        ctx.fillRect(cr.x * scale, ln.y * scale, cr.w * scale, ln.h * scale);
      }
    }
    if (map.skylight?.zones?.length) {
      ctx.fillStyle = 'rgba(160, 215, 250, 0.18)';
      for (const z of map.skylight.zones) {
        ctx.fillRect(z.x * scale, z.y * scale, z.w * scale, z.h * scale);
      }
    }
    if (map.catwalks?.length) {
      ctx.fillStyle = 'rgba(185, 205, 218, 0.22)';
      for (const cw of map.catwalks) ctx.fillRect(cw.x * scale, cw.y * scale, cw.w * scale, cw.h * scale);
    }
    const miniHook = map.hook || map.cargoHook;
    if (miniHook) {
      ctx.fillStyle = 'rgba(255, 150, 65, 0.26)';
      ctx.fillRect(
        miniHook.x * scale,
        Math.min(miniHook.startY, miniHook.endY) * scale,
        miniHook.w * scale,
        (Math.abs(miniHook.endY - miniHook.startY) + (miniHook.h || 2)) * scale
      );
    }
    if (map.wardCorridors?.length) {
      ctx.fillStyle = 'rgba(143, 227, 208, 0.1)';
      for (const wc of map.wardCorridors) ctx.fillRect(wc.x * scale, wc.y * scale, wc.w * scale, wc.h * scale);
    }
    if (map.reception) {
      const rc = map.reception;
      ctx.fillStyle = 'rgba(143, 227, 208, 0.18)';
      ctx.fillRect(rc.x * scale, rc.y * scale, rc.w * scale, rc.h * scale);
    }
    if (map.generatorRoom) {
      const gr = map.generatorRoom;
      ctx.fillStyle = 'rgba(255, 180, 90, 0.22)';
      ctx.fillRect(gr.x * scale, gr.y * scale, gr.w * scale, gr.h * scale);
    }
    if (map.plaza) {
      const pl = map.plaza;
      ctx.fillStyle = 'rgba(240, 181, 65, 0.14)';
      ctx.fillRect(pl.x * scale, pl.y * scale, pl.w * scale, pl.h * scale);
    }
    if (map.queueLines?.length) {
      ctx.fillStyle = 'rgba(226, 83, 138, 0.2)';
      for (const ql of map.queueLines) ctx.fillRect(ql.x * scale, ql.y * scale, ql.w * scale, ql.h * scale);
    }
    if (map.maintenanceShed) {
      const ms = map.maintenanceShed;
      ctx.fillStyle = 'rgba(255, 180, 90, 0.22)';
      ctx.fillRect(ms.x * scale, ms.y * scale, ms.w * scale, ms.h * scale);
    }
    const miniCoaster = map.coaster || map.coasterTrack;
    if (miniCoaster?.path?.length > 1) {
      ctx.strokeStyle = 'rgba(240, 181, 65, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      miniCoaster.path.forEach(([x, y], i) => {
        const mx = (x + 0.5) * scale;
        const my = (y + 0.5) * scale;
        if (i) ctx.lineTo(mx, my);
        else ctx.moveTo(mx, my);
      });
      ctx.stroke();
    }
    this.miniBase = c;
  }

  buildMapCanvas() {
    const map = this.map;
    const theme = map.theme;
    const c = document.createElement('canvas');
    c.width = map.pxW * MAP_SCALE;
    c.height = map.pxH * MAP_SCALE;
    const ctx = c.getContext('2d');
    ctx.scale(MAP_SCALE, MAP_SCALE);
    const rng = seededRng(hashString(map.id + 'decor'));
    const T = TILE;

    // 0. Storm sea around the cargo ship hull
    if (theme.style === 'cargo' && map.hull) {
      const sea = ctx.createLinearGradient(0, 0, map.pxW, map.pxH);
      sea.addColorStop(0, '#102c3c');
      sea.addColorStop(0.45, '#0b1f2c');
      sea.addColorStop(1, '#07141e');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, map.pxW, map.pxH);
      const seaRng = seededRng(hashString(map.id + 'sea'));
      for (let i = 0; i < 260; i++) {
        const wx = seaRng() * map.pxW;
        const wy = seaRng() * map.pxH;
        const len = 16 + seaRng() * 46;
        ctx.strokeStyle = seaRng() < 0.25 ? 'rgba(190,225,240,0.16)' : 'rgba(120,170,195,0.09)';
        ctx.lineWidth = seaRng() < 0.25 ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + len * 0.5, wy - 4 + seaRng() * 8, wx + len, wy);
        ctx.stroke();
      }
      const hull = map.hull;
      const hx0 = hull.x * T;
      const hy0 = hull.y * T;
      const hx1 = (hull.x + hull.w) * T;
      const hy1 = (hull.y + hull.h) * T;
      ctx.strokeStyle = 'rgba(175, 215, 230, 0.18)';
      ctx.lineWidth = 4;
      ctx.setLineDash([22, 14]);
      ctx.strokeRect(hx0 - 8, hy0 - 8, hx1 - hx0 + 16, hy1 - hy0 + 16);
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(180, 215, 235, 0.07)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 120; i++) {
        const rx = seaRng() * map.pxW;
        const ry = seaRng() * map.pxH;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 5, ry + 12);
        ctx.stroke();
      }
    }

    // 1. Floors
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        const i = y * map.cols + x;
        const ch = map.tiles[i];
        if (ch === '#') continue;
        const indoor = map.floorKind[i] === '.';
        const px = x * T;
        const py = y * T;
        const alt = (x + y) % 2 === 0;
        let base = indoor ? (alt ? theme.floorIndoor : theme.floorIndoorAlt) : alt ? theme.floorOutdoor : theme.floorOutdoorAlt;
        ctx.fillStyle = base;
        ctx.fillRect(px, py, T + 0.5, T + 0.5);
        // subtle noise patch
        const n = rng();
        if (n < 0.3) {
          ctx.fillStyle = `rgba(255,255,255,${0.015 + n * 0.03})`;
          ctx.fillRect(px + rng() * 14, py + rng() * 14, 10 + rng() * 18, 8 + rng() * 16);
        } else if (n > 0.82) {
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.beginPath();
          ctx.ellipse(px + rng() * T, py + rng() * T, 4 + rng() * 10, 3 + rng() * 7, rng() * 3, 0, Math.PI * 2);
          ctx.fill();
        }

        if (theme.style === 'house' || (theme.style === 'town' && indoor)) {
          if (indoor) {
            // wooden planks
            ctx.strokeStyle = 'rgba(0,0,0,0.15)';
            ctx.lineWidth = 1;
            for (let l = 0; l < T; l += 10) {
              ctx.beginPath();
              ctx.moveTo(px, py + l + 0.5);
              ctx.lineTo(px + T, py + l + 0.5);
              ctx.stroke();
            }
            if (rng() < 0.35) {
              ctx.fillStyle = 'rgba(0,0,0,0.16)';
              ctx.fillRect(px + rng() * 26, py + 4 + rng() * 28, 2 + rng() * 4, 5 + rng() * 7);
            }
          } else {
            // grass tufts
            ctx.strokeStyle = theme.style === 'town' ? 'rgba(255,255,255,0.05)' : 'rgba(120,160,105,0.18)';
            ctx.lineWidth = 1;
            for (let k = 0; k < 2; k++) {
              if (rng() < 0.3) {
                const gx = px + 4 + rng() * (T - 8);
                const gy = py + 6 + rng() * (T - 10);
                ctx.beginPath();
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx - 2, gy - 5);
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx + 1, gy - 6);
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx + 3, gy - 4);
                ctx.stroke();
              }
            }
          }
        } else if (theme.style === 'mall') {
          if (indoor) {
            ctx.strokeStyle = 'rgba(255,255,255,0.055)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            ctx.beginPath();
            ctx.moveTo(px + T / 2, py);
            ctx.lineTo(px + T / 2, py + T);
            ctx.moveTo(px, py + T / 2);
            ctx.lineTo(px + T, py + T / 2);
            ctx.stroke();
            if (alt && (x % 5 === 0 || y % 5 === 0)) {
              ctx.fillStyle = 'rgba(120,200,220,0.05)';
              ctx.fillRect(px, py, T, T);
            }
          } else {
            // parking bay markings
            ctx.strokeStyle = 'rgba(220,220,190,0.1)';
            ctx.lineWidth = 2;
            if ((y <= 3 || y >= 24) && x % 3 === 1) {
              ctx.beginPath();
              ctx.moveTo(px + 6, py);
              ctx.lineTo(px + 6, py + T);
              ctx.stroke();
            }
          }
        } else if (theme.style === 'asylum') {
          if (indoor) {
            ctx.strokeStyle = 'rgba(0,0,0,0.22)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            ctx.beginPath();
            ctx.moveTo(px + T / 2, py);
            ctx.lineTo(px + T / 2, py + T);
            ctx.moveTo(px, py + T / 2);
            ctx.lineTo(px + T, py + T / 2);
            ctx.stroke();
            if (rng() < 0.14) {
              ctx.fillStyle = 'rgba(95,130,80,0.16)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 6 + rng() * 12, 4 + rng() * 8, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (theme.style === 'town') {
          // wet asphalt sheen & cracks
          if (rng() < 0.16) {
            ctx.fillStyle = 'rgba(120,160,190,0.06)';
            ctx.beginPath();
            ctx.ellipse(px + rng() * T, py + rng() * T, 8 + rng() * 12, 4 + rng() * 6, rng() * 3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 1;
          if (rng() < 0.08) {
            const cx = px + rng() * T;
            const cy = py + rng() * T;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + rng() * 16 - 8, cy + rng() * 16 - 8);
            ctx.lineTo(cx + rng() * 22 - 11, cy + rng() * 22 - 11);
            ctx.stroke();
          }
        } else if (theme.style === 'subway') {
          // worn concrete slabs
          ctx.strokeStyle = 'rgba(255,255,255,0.05)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
          ctx.beginPath();
          ctx.moveTo(px, py + T / 2);
          ctx.lineTo(px + T, py + T / 2);
          ctx.stroke();
          if (rng() < 0.14) {
            ctx.fillStyle = 'rgba(0,0,0,0.16)';
            ctx.beginPath();
            ctx.ellipse(px + rng() * T, py + rng() * T, 4 + rng() * 10, 2 + rng() * 5, rng() * 3, 0, Math.PI * 2);
            ctx.fill();
          }
          if (rng() < 0.05) {
            ctx.fillStyle = 'rgba(200,190,150,0.1)';
            ctx.fillRect(px + rng() * T, py + rng() * T, 5 + rng() * 8, 3 + rng() * 4);
          }
        } else if (theme.style === 'harbor') {
          if (indoor) {
            // warehouse slab joints and oil stains
            ctx.strokeStyle = 'rgba(255,255,255,0.05)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            if (rng() < 0.12) {
              ctx.fillStyle = 'rgba(0,0,0,0.16)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 5 + rng() * 10, 3 + rng() * 6, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // wet dock concrete: expansion joints, puddles and rust flecks
            ctx.strokeStyle = 'rgba(255,255,255,0.045)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, py + T + 0.5);
            ctx.lineTo(px + T, py + T + 0.5);
            ctx.moveTo(px + T + 0.5, py);
            ctx.lineTo(px + T + 0.5, py + T);
            ctx.stroke();
            if (rng() < 0.14) {
              ctx.fillStyle = 'rgba(110,150,170,0.07)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 7 + rng() * 12, 4 + rng() * 7, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
            if (rng() < 0.06) {
              ctx.fillStyle = 'rgba(160,100,55,0.12)';
              ctx.fillRect(px + rng() * T, py + rng() * T, 4 + rng() * 8, 3 + rng() * 5);
            }
          }
        } else if (theme.style === 'rooftop') {
          if (indoor) {
            // cracked mall tiles with broken skylight glints
            ctx.strokeStyle = 'rgba(255,255,255,0.055)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            if ((x + y) % 2 === 0) {
              ctx.fillStyle = 'rgba(140, 205, 240, 0.03)';
              ctx.fillRect(px, py, T, T);
            }
            if (rng() < 0.14) {
              const cx0 = px + rng() * T;
              const cy0 = py + rng() * T;
              ctx.strokeStyle = 'rgba(0,0,0,0.2)';
              ctx.beginPath();
              ctx.moveTo(cx0, cy0);
              ctx.lineTo(cx0 + rng() * 14 - 7, cy0 + rng() * 14 - 7);
              ctx.lineTo(cx0 + rng() * 20 - 10, cy0 + rng() * 20 - 10);
              ctx.stroke();
            }
            if (rng() < 0.06) {
              ctx.fillStyle = 'rgba(180, 226, 255, 0.16)';
              ctx.beginPath();
              ctx.moveTo(px + rng() * T, py + rng() * T);
              ctx.lineTo(px + rng() * T, py + rng() * T);
              ctx.lineTo(px + rng() * T, py + rng() * T);
              ctx.closePath();
              ctx.fill();
            }
          } else {
            // wet rooftop concrete: expansion joints, tar patches and puddles
            ctx.strokeStyle = 'rgba(255,255,255,0.045)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, py + T + 0.5);
            ctx.lineTo(px + T, py + T + 0.5);
            ctx.moveTo(px + T + 0.5, py);
            ctx.lineTo(px + T + 0.5, py + T);
            ctx.stroke();
            if (rng() < 0.18) {
              ctx.fillStyle = 'rgba(0,0,0,0.14)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 6 + rng() * 11, 4 + rng() * 6, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
            if (rng() < 0.1) {
              ctx.fillStyle = 'rgba(120,170,200,0.07)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 6 + rng() * 10, 3 + rng() * 5, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
            if (rng() < 0.08) {
              ctx.fillStyle = 'rgba(170,175,175,0.12)';
              ctx.fillRect(px + rng() * T, py + rng() * T, 2 + rng() * 3, 2 + rng() * 2);
            }
          }
        } else if (theme.style === 'hospital') {
          if (indoor) {
            // scuffed pale-green hospital lino tiles with grout, stains and missing tiles
            if ((x + y) % 2 === 0) {
              ctx.fillStyle = 'rgba(143, 227, 208, 0.025)';
              ctx.fillRect(px, py, T, T);
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.055)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            ctx.beginPath();
            ctx.moveTo(px + T / 2, py);
            ctx.lineTo(px + T / 2, py + T);
            ctx.moveTo(px, py + T / 2);
            ctx.lineTo(px + T, py + T / 2);
            ctx.stroke();
            if (rng() < 0.14) {
              ctx.fillStyle = 'rgba(0,0,0,0.18)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 5 + rng() * 10, 3 + rng() * 6, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
            if (rng() < 0.06) {
              ctx.fillStyle = 'rgba(12, 20, 20, 0.35)';
              ctx.fillRect(px + rng() * (T - 14), py + rng() * (T - 14), 10 + rng() * 8, 10 + rng() * 8);
            }
            if (rng() < 0.05) {
              ctx.fillStyle = 'rgba(120, 50, 45, 0.12)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 4 + rng() * 7, 2 + rng() * 5, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            ctx.strokeStyle = 'rgba(255,255,255,0.045)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            if (rng() < 0.15) {
              ctx.fillStyle = 'rgba(110,150,160,0.07)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 6 + rng() * 10, 3 + rng() * 6, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (theme.style === 'cargo') {
          if (indoor) {
            // engine room checker plate, oil grime and rust
            ctx.strokeStyle = 'rgba(255,255,255,0.055)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            ctx.beginPath();
            ctx.moveTo(px, py + T / 2);
            ctx.lineTo(px + T, py + T / 2);
            ctx.moveTo(px + T / 2, py);
            ctx.lineTo(px + T / 2, py + T);
            ctx.stroke();
            if (rng() < 0.2) {
              ctx.fillStyle = 'rgba(0,0,0,0.2)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 5 + rng() * 10, 3 + rng() * 5, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
            if (rng() < 0.08) {
              ctx.fillStyle = 'rgba(160,100,55,0.14)';
              ctx.fillRect(px + rng() * T, py + rng() * T, 3 + rng() * 6, 2 + rng() * 4);
            }
          } else {
            // storm-wet steel deck plates with weld seams and runoff
            ctx.strokeStyle = 'rgba(255,255,255,0.045)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            ctx.beginPath();
            ctx.moveTo(px, py + T - 0.5);
            ctx.lineTo(px + T, py + T - 0.5);
            ctx.moveTo(px + T - 0.5, py);
            ctx.lineTo(px + T - 0.5, py + T);
            ctx.stroke();
            if (rng() < 0.16) {
              ctx.fillStyle = 'rgba(110,155,180,0.08)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 6 + rng() * 12, 3 + rng() * 6, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
            if (rng() < 0.07) {
              ctx.fillStyle = 'rgba(165,105,60,0.12)';
              ctx.fillRect(px + rng() * T, py + rng() * T, 4 + rng() * 7, 3 + rng() * 4);
            }
          }
        } else if (theme.style === 'amusement') {
          if (indoor) {
            // maintenance shed concrete with joints, oil grime and tool scuffs
            ctx.strokeStyle = 'rgba(255,255,255,0.05)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
            if (rng() < 0.18) {
              ctx.fillStyle = 'rgba(0,0,0,0.2)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 5 + rng() * 10, 3 + rng() * 6, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
            if (rng() < 0.08) {
              ctx.fillStyle = 'rgba(160,110,60,0.14)';
              ctx.fillRect(px + rng() * T, py + rng() * T, 3 + rng() * 6, 2 + rng() * 4);
            }
          } else {
            // cracked fairground asphalt with faded paint flecks and patch repairs
            ctx.strokeStyle = 'rgba(255,255,255,0.04)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            if (rng() < 0.35) {
              ctx.moveTo(px + rng() * T, py + rng() * T);
              ctx.lineTo(px + rng() * T, py + rng() * T);
              ctx.lineTo(px + rng() * T, py + rng() * T);
              ctx.stroke();
            }
            if (rng() < 0.12) {
              ctx.fillStyle = rng() < 0.5 ? 'rgba(226,83,138,0.1)' : 'rgba(240,181,65,0.1)';
              ctx.fillRect(px + rng() * T, py + rng() * T, 3 + rng() * 5, 2 + rng() * 3);
            }
            if (rng() < 0.09) {
              ctx.fillStyle = 'rgba(0,0,0,0.16)';
              ctx.beginPath();
              ctx.ellipse(px + rng() * T, py + rng() * T, 6 + rng() * 11, 4 + rng() * 5, rng() * 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        // universal micro-texture: hairline cracks, dust flecks and sheen
        if (rng() < 0.1) {
          const cx0 = px + rng() * T;
          const cy0 = py + rng() * T;
          ctx.strokeStyle = 'rgba(0,0,0,0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx0, cy0);
          ctx.lineTo(cx0 + rng() * 12 - 6, cy0 + rng() * 10 - 5);
          ctx.lineTo(cx0 + rng() * 18 - 9, cy0 + rng() * 16 - 8);
          ctx.stroke();
        }
        if (rng() < 0.14) {
          ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
          ctx.fillRect(px + rng() * T, py + rng() * T, 1 + rng() * 3, 1 + rng() * 2);
        }
      }
    }

    // 1b. Subway tracks and central service room markings
    if (theme.style === 'subway' && map.train) {
      const tr = map.train;
      const tx0 = tr.x * T;
      const tw = tr.w * T;
      const ty0 = tr.y * T;
      const th = tr.h * T;
      ctx.save();
      ctx.fillStyle = '#15191d';
      ctx.fillRect(tx0, ty0, tw, th);
      for (let i = 0; i < 460; i++) {
        const bx = tx0 + rng() * tw;
        const by = ty0 + 4 + rng() * (th - 8);
        ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.28)';
        ctx.fillRect(bx, by, 1 + rng() * 2.5, 1 + rng() * 2);
      }
      // sleepers
      for (let x = tx0; x < tx0 + tw; x += 20) {
        ctx.fillStyle = '#29231d';
        ctx.fillRect(x, ty0 + 8, 9, th - 16);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(x + 7, ty0 + 8, 2, th - 16);
      }
      // running rails
      const railY1 = ty0 + th * 0.3;
      const railY2 = ty0 + th * 0.7;
      for (const ry of [railY1, railY2]) {
        ctx.fillStyle = '#333d43';
        ctx.fillRect(tx0, ry - 2, tw, 7);
        ctx.fillStyle = '#8b979d';
        ctx.fillRect(tx0, ry, tw, 2);
      }
      // platform tactile edge strips
      for (const ey of [ty0 - 10, ty0 + th + 6]) {
        ctx.fillStyle = 'rgba(240,181,65,0.55)';
        ctx.fillRect(tx0, ey, tw, 4);
        ctx.fillStyle = 'rgba(255,215,120,0.85)';
        for (let x = tx0 + 8; x < tx0 + tw; x += 28) ctx.fillRect(x, ey, 13, 4);
      }
      ctx.restore();
    }
    if (theme.style === 'subway' && map.serviceRoom) {
      const sr = map.serviceRoom.tiles;
      const sx = sr.x * T;
      const sy = sr.y * T;
      const sw = sr.w * T;
      const sh = sr.h * T;
      ctx.save();
      ctx.fillStyle = 'rgba(90,210,216,0.08)';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = 'rgba(90,210,216,0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(sx + 4, sy + 4, sw - 8, sh - 8);
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#9fe8ef';
      ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SERVICE', sx + sw / 2, sy + sh / 2 + 7);
      ctx.restore();
    }

    if (theme.style === 'harbor') {
      // 1c. Timber pier deck along the quay
      if (map.pier) {
        const pr = map.pier;
        const px0 = pr.x * T;
        const py0 = pr.y * T;
        const pw = pr.w * T;
        const ph = pr.h * T;
        ctx.save();
        ctx.fillStyle = '#43362a';
        ctx.fillRect(px0, py0, pw, ph);
        for (let py = py0; py < py0 + ph; py += 15) {
          const row = Math.floor((py - py0) / 15);
          ctx.fillStyle = row % 2 === 0 ? '#4d3d2d' : '#453628';
          ctx.fillRect(px0, py + 0.5, pw, 14);
          ctx.strokeStyle = 'rgba(0,0,0,0.38)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px0, py + 15.5);
          ctx.lineTo(px0 + pw, py + 15.5);
          ctx.stroke();
          // plank end joints and nail heads
          for (let x = px0 + ((row * 97) % 170); x < px0 + pw; x += 170) {
            ctx.strokeStyle = 'rgba(0,0,0,0.32)';
            ctx.beginPath();
            ctx.moveTo(x, py + 1);
            ctx.lineTo(x, py + 14);
            ctx.stroke();
            ctx.fillStyle = 'rgba(190,180,150,0.2)';
            ctx.fillRect(x - 9, py + 4, 2, 2);
            ctx.fillRect(x - 9, py + 10, 2, 2);
          }
        }
        // weathered edge trim and faded safety line
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(px0, py0, pw, 2);
        ctx.fillStyle = 'rgba(240,181,65,0.34)';
        ctx.fillRect(px0, py0 + ph - 7, pw, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.fillRect(px0, py0 + ph - 3, pw, 3);
        ctx.restore();
      }
      // 1d. Marked central crane lane
      if (map.lane) {
        const ln = map.lane;
        const lx = ln.x * T;
        const ly = ln.y * T;
        const lw = ln.w * T;
        const lh = ln.h * T;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 14, 18, 0.32)';
        ctx.fillRect(lx, ly, lw, lh);
        // lane edge lines
        ctx.fillStyle = 'rgba(240,181,65,0.5)';
        ctx.fillRect(lx, ly + 4, lw, 3);
        ctx.fillRect(lx, ly + lh - 7, lw, 3);
        // dashed centreline
        ctx.fillStyle = 'rgba(235,215,150,0.32)';
        for (let x = lx + 10; x < lx + lw; x += 64) ctx.fillRect(x, ly + lh / 2 - 2, 30, 4);
        // warning chevrons along the lane shoulders
        ctx.fillStyle = 'rgba(240,181,65,0.28)';
        for (let x = lx + 16; x < lx + lw - 18; x += 58) {
          ctx.beginPath();
          ctx.moveTo(x, ly + 16);
          ctx.lineTo(x + 9, ly + 16);
          ctx.lineTo(x + 18, ly + 30);
          ctx.lineTo(x + 9, ly + 30);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x + 18, ly + lh - 16);
          ctx.lineTo(x + 9, ly + lh - 16);
          ctx.lineTo(x, ly + lh - 30);
          ctx.lineTo(x + 9, ly + lh - 30);
          ctx.closePath();
          ctx.fill();
        }
        // crane crossing hazard box across the lane
        if (map.crane) {
          const cr = map.crane;
          const hx = cr.x * T;
          const hw = cr.w * T;
          ctx.save();
          ctx.beginPath();
          ctx.rect(hx, ly, hw, lh);
          ctx.clip();
          ctx.fillStyle = 'rgba(16, 19, 22, 0.82)';
          ctx.fillRect(hx, ly, hw, lh);
          const stripe = 22;
          for (let i = -lh; i < lh + lh + hw; i += stripe) {
            ctx.fillStyle = 'rgba(240,181,65,0.82)';
            ctx.beginPath();
            ctx.moveTo(hx + i, ly + lh);
            ctx.lineTo(hx + i + stripe * 0.5, ly + lh);
            ctx.lineTo(hx + i + stripe * 0.5 + lh, ly);
            ctx.lineTo(hx + i + lh, ly);
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(12, 16, 19, 0.5)';
          ctx.fillRect(hx, ly, hw, lh);
          ctx.restore();
          // crossing outline and stencilled text
          ctx.strokeStyle = 'rgba(255, 200, 105, 0.75)';
          ctx.lineWidth = 3;
          ctx.strokeRect(hx + 1.5, ly + 1.5, hw - 3, lh - 3);
          ctx.save();
          ctx.globalAlpha = 0.5;
          ctx.fillStyle = '#ffe3a6';
          ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('CRANE CROSSING', hx + hw / 2, ly + lh / 2);
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // 2. Door thresholds
    for (const slot of map.slots) {
      const px = slot.x;
      const py = slot.y;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      if (slot.orient === 'h') {
        ctx.fillRect(px - T / 2, py - 5, T, 10);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(px - T / 2, py - 5, T, 2);
      } else {
        ctx.fillRect(px - 5, py - T / 2, 10, T);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(px - 5, py - T / 2, 2, T);
      }
      if (theme.style === 'subway') {
        // ticket-gate posts and warning threshold
        ctx.save();
        ctx.fillStyle = '#5b6770';
        if (slot.orient === 'h') {
          ctx.fillRect(px - T / 2 - 2, py - 10, 6, 20);
          ctx.fillRect(px + T / 2 - 4, py - 10, 6, 20);
        } else {
          ctx.fillRect(px - 10, py - T / 2 - 2, 20, 6);
          ctx.fillRect(px - 10, py + T / 2 - 4, 20, 6);
        }
        ctx.fillStyle = 'rgba(240,181,65,0.5)';
        if (slot.orient === 'h') {
          ctx.fillRect(px - T / 2 + 4, py - 7, T - 8, 2);
          ctx.fillRect(px - T / 2 + 4, py + 5, T - 8, 2);
        } else {
          ctx.fillRect(px - 7, py - T / 2 + 4, 2, T - 8);
          ctx.fillRect(px + 5, py - T / 2 + 4, 2, T - 8);
        }
        ctx.restore();
      }
    }

    // 3. Wall drop shadows on adjacent floor
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        const i = y * map.cols + x;
        if (map.tiles[i] !== '#') continue;
        const px = x * T;
        const py = y * T;
        if (y + 1 < map.rows && map.tiles[i + map.cols] !== '#') {
          const g = ctx.createLinearGradient(0, py + T, 0, py + T + 16);
          g.addColorStop(0, 'rgba(0,0,0,0.52)');
          g.addColorStop(0.35, 'rgba(0,0,0,0.3)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(px, py + T, T, 16);
        }
        if (x + 1 < map.cols && map.tiles[i + 1] !== '#') {
          const g = ctx.createLinearGradient(px + T, 0, px + T + 10, 0);
          g.addColorStop(0, 'rgba(0,0,0,0.36)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(px + T, py, 10, T);
        }
        if (y > 0 && map.tiles[i - map.cols] !== '#') {
          const g = ctx.createLinearGradient(0, py, 0, py - 8);
          g.addColorStop(0, 'rgba(0,0,0,0.22)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(px, py - 8, T, 8);
        }
        if (x > 0 && map.tiles[i - 1] !== '#') {
          const g = ctx.createLinearGradient(px, 0, px - 8, 0);
          g.addColorStop(0, 'rgba(0,0,0,0.2)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(px - 8, py, 8, T);
        }
      }
    }

    // 4. Walls
    const inWater = (tx, ty) => {
      if (map.water && tx >= map.water.x && tx < map.water.x + map.water.w && ty >= map.water.y && ty < map.water.y + map.water.h) return true;
      if (map.hull && (tx < map.hull.x || tx >= map.hull.x + map.hull.w || ty < map.hull.y || ty >= map.hull.y + map.hull.h)) return true;
      return false;
    };
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        const i = y * map.cols + x;
        if (map.tiles[i] !== '#') continue;
        if (inWater(x, y)) continue;
        const px = x * T;
        const py = y * T;
        ctx.fillStyle = theme.wallSide;
        ctx.fillRect(px, py, T, T);
        if (theme.style === 'house' || (theme.style === 'town' && y > 0)) {
          // brick/plank wall detail
          ctx.strokeStyle = 'rgba(0,0,0,0.16)';
          ctx.lineWidth = 1;
          for (let row = 0; row < T; row += 10) {
            ctx.beginPath();
            ctx.moveTo(px, py + row + 0.5);
            ctx.lineTo(px + T, py + row + 0.5);
            ctx.stroke();
            const off = (row / 10) % 2 === 0 ? 0 : 10;
            for (let col = off; col < T; col += 20) {
              ctx.beginPath();
              ctx.moveTo(px + col + 0.5, py + row);
              ctx.lineTo(px + col + 0.5, py + row + 10);
              ctx.stroke();
            }
          }
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.045)';
          ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
        }
        ctx.fillStyle = theme.wall;
        const upWall = y > 0 && map.tiles[(y - 1) * map.cols + x] === '#';
        const leftWall = x > 0 && map.tiles[y * map.cols + x - 1] === '#';
        const rightWall = x < map.cols - 1 && map.tiles[y * map.cols + x + 1] === '#';
        const downWall = y < map.rows - 1 && map.tiles[(y + 1) * map.cols + x] === '#';
        ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
        if (!upWall) {
          ctx.fillStyle = theme.wallTop;
          ctx.fillRect(px, py, T, 5);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(px, py, T, 1.5);
        }
        if (!leftWall) {
          ctx.fillStyle = theme.wallTop;
          ctx.fillRect(px, py, 3, T);
        }
        if (!rightWall) {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(px + T - 3, py, 3, T);
        }
        if (!downWall) {
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(px, py + T - 4, T, 4);
        }
        // sculpted wall relief: vertical bevel, panel seams, rivets and drips
        const wallFace = ctx.createLinearGradient(px, py, px, py + T);
        wallFace.addColorStop(0, 'rgba(255,255,255,0.1)');
        wallFace.addColorStop(0.28, 'rgba(255,255,255,0.02)');
        wallFace.addColorStop(0.68, 'rgba(0,0,0,0.06)');
        wallFace.addColorStop(1, 'rgba(0,0,0,0.34)');
        ctx.fillStyle = wallFace;
        ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
        const wallSide = ctx.createLinearGradient(px, py, px + T, py);
        wallSide.addColorStop(0, 'rgba(255,255,255,0.06)');
        wallSide.addColorStop(0.5, 'rgba(255,255,255,0)');
        wallSide.addColorStop(1, 'rgba(0,0,0,0.16)');
        ctx.fillStyle = wallSide;
        ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
        if (theme.style === 'subway' || theme.style === 'harbor' || theme.style === 'asylum' || theme.style === 'mall' || theme.style === 'rooftop' || theme.style === 'cargo' || theme.style === 'hospital' || theme.style === 'amusement') {
          ctx.strokeStyle = 'rgba(255,255,255,0.055)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + T / 2, py + 5);
          ctx.lineTo(px + T / 2, py + T - 5);
          ctx.moveTo(px + 4, py + T / 2);
          ctx.lineTo(px + T - 4, py + T / 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(px + 4, py + 4, 2, 2);
          ctx.fillRect(px + T - 6, py + 4, 2, 2);
          ctx.fillRect(px + 4, py + T - 6, 2, 2);
          ctx.fillRect(px + T - 6, py + T - 6, 2, 2);
        }
        if (theme.style === 'house' || theme.style === 'town') {
          // pale mortar catch-light on brick edges
          ctx.strokeStyle = 'rgba(255,255,255,0.045)';
          ctx.lineWidth = 1;
          for (let row = 10; row < T; row += 10) {
            ctx.beginPath();
            ctx.moveTo(px, py + row + 1.5);
            ctx.lineTo(px + T, py + row + 1.5);
            ctx.stroke();
          }
        }
        // grime, soot streaks and damp patches
        if (rng() < 0.35) {
          const gx = px + rng() * T;
          const streak = ctx.createLinearGradient(0, py + 2, 0, py + T - 2);
          streak.addColorStop(0, 'rgba(0,0,0,0.2)');
          streak.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = streak;
          ctx.fillRect(gx, py + 2, 2 + rng() * 3, T - 4);
        }
        if (rng() < 0.2) {
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath();
          ctx.ellipse(px + rng() * T, py + rng() * T, 5 + rng() * 9, 3 + rng() * 5, rng() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
        if (rng() < 0.08) {
          ctx.fillStyle = 'rgba(190,205,195,0.08)';
          ctx.beginPath();
          ctx.ellipse(px + rng() * T, py + rng() * T, 3 + rng() * 5, 2 + rng() * 3, rng() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 4b. Harbor water, moored trawler and mooring lines
    if (theme.style === 'harbor' && map.water) {
      const wt = map.water;
      const wx = wt.x * T;
      const wy = wt.y * T;
      const ww = wt.w * T;
      const wh = wt.h * T;
      ctx.save();
      const sea = ctx.createLinearGradient(0, wy, 0, wy + wh);
      sea.addColorStop(0, '#16323d');
      sea.addColorStop(0.4, '#102834');
      sea.addColorStop(1, '#0a1b25');
      ctx.fillStyle = sea;
      ctx.fillRect(wx, wy, ww, wh);
      // broken dock-edge foam
      ctx.fillStyle = 'rgba(175, 215, 230, 0.16)';
      for (let x = wx; x < wx + ww; x += 26) {
        const fw = 12 + ((x * 7) % 14);
        ctx.fillRect(x, wy + 2 + ((x * 5) % 3), fw, 2);
      }
      // ripple bands and glints
      for (let k = 0; k < 70; k++) {
        const rx = wx + rng() * ww;
        const ry = wy + 10 + rng() * (wh - 16);
        ctx.strokeStyle = rng() < 0.5 ? 'rgba(160,205,220,0.12)' : 'rgba(10,25,35,0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 14 + rng() * 26, ry);
        ctx.stroke();
      }
      // warm quay lamp reflections on the water
      for (const [rx, col] of [
        [wx + ww * 0.16, 'rgba(255,190,110,0.18)'],
        [wx + ww * 0.47, 'rgba(140,220,235,0.16)'],
        [wx + ww * 0.82, 'rgba(255,190,110,0.18)'],
      ]) {
        ctx.fillStyle = col;
        ctx.fillRect(rx - 14, wy + 6, 28, wh - 20);
      }
      ctx.restore();

      // fishing trawler moored beside the pier
      if (map.trawler) {
        const tv = map.trawler;
        const bx = tv.x * T;
        const by = tv.y * T;
        const bw = tv.w * T;
        const bh = tv.h * T;
        const hullY = by + 8;
        const hullH = bh - 18;
        const cy = hullY + hullH / 2;
        ctx.save();
        // hull shadow & wake
        ctx.fillStyle = 'rgba(4, 12, 18, 0.45)';
        ctx.beginPath();
        ctx.ellipse(bx + bw * 0.48, hullY + hullH / 2 + 10, bw * 0.46, hullH * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        // hull outline: rounded stern left, pointed bow right
        ctx.beginPath();
        ctx.moveTo(bx + 10, hullY + 4);
        ctx.lineTo(bx + bw * 0.68, hullY + 4);
        ctx.quadraticCurveTo(bx + bw * 0.92, hullY + 4, bx + bw - 6, cy);
        ctx.quadraticCurveTo(bx + bw * 0.92, hullY + hullH - 4, bx + bw * 0.68, hullY + hullH - 4);
        ctx.lineTo(bx + 10, hullY + hullH - 4);
        ctx.quadraticCurveTo(bx + 2, hullY + hullH - 4, bx + 2, cy);
        ctx.quadraticCurveTo(bx + 2, hullY + 4, bx + 10, hullY + 4);
        ctx.closePath();
        ctx.fillStyle = '#7c3f32';
        ctx.fill();
        ctx.strokeStyle = '#2a1813';
        ctx.lineWidth = 3;
        ctx.stroke();
        // deck
        ctx.beginPath();
        ctx.moveTo(bx + 14, hullY + 9);
        ctx.lineTo(bx + bw * 0.65, hullY + 9);
        ctx.quadraticCurveTo(bx + bw * 0.86, hullY + 9, bx + bw - 15, cy);
        ctx.quadraticCurveTo(bx + bw * 0.86, hullY + hullH - 9, bx + bw * 0.65, hullY + hullH - 9);
        ctx.lineTo(bx + 14, hullY + hullH - 9);
        ctx.quadraticCurveTo(bx + 9, hullY + hullH - 9, bx + 9, cy);
        ctx.quadraticCurveTo(bx + 9, hullY + 9, bx + 14, hullY + 9);
        ctx.closePath();
        ctx.fillStyle = '#6b5c47';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // deck planks
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1;
        for (let py = hullY + 15; py < hullY + hullH - 12; py += 9) {
          ctx.beginPath();
          ctx.moveTo(bx + 14, py);
          ctx.lineTo(bx + bw * 0.7, py);
          ctx.stroke();
        }
        // wheelhouse toward the stern
        const cabX = bx + 34;
        const cabW = 58;
        const cabH = hullH - 22;
        ctx.fillStyle = '#8b918d';
        this.roundRect(ctx, cabX, cy - cabH / 2, cabW, cabH, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#1f313c';
        ctx.fillRect(cabX + 8, cy - cabH / 2 + 5, cabW - 16, 8);
        ctx.fillStyle = 'rgba(140,225,240,0.35)';
        ctx.fillRect(cabX + 10, cy - cabH / 2 + 6, cabW - 20, 3);
        ctx.fillStyle = 'rgba(255,205,130,0.45)';
        ctx.beginPath();
        ctx.arc(cabX + cabW - 6, cy, 6, 0, Math.PI * 2);
        ctx.fill();
        // mast, boom and net drum amidships
        const midX = bx + 138;
        ctx.strokeStyle = '#3c3a35';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(midX, cy);
        ctx.lineTo(midX + 68, cy - 8);
        ctx.stroke();
        ctx.strokeStyle = '#6c6659';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(midX, cy);
        ctx.lineTo(midX + 68, cy - 8);
        ctx.stroke();
        // rigging
        ctx.strokeStyle = 'rgba(210,200,170,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(midX, cy);
        ctx.lineTo(bx + bw - 22, cy);
        ctx.moveTo(midX, cy);
        ctx.lineTo(midX + 24, cy + 20);
        ctx.moveTo(midX, cy);
        ctx.lineTo(midX + 24, cy - 20);
        ctx.stroke();
        // hatch covers and fish crates on deck
        ctx.fillStyle = '#4a4133';
        this.roundRect(ctx, bx + 104, cy - 15, 24, 30, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        for (let c = 0; c < 3; c++) {
          ctx.fillStyle = c % 2 ? '#3d6f7a' : '#a4643c';
          ctx.fillRect(bx + 146 + c * 18, cy - 12, 14, 12);
          ctx.fillRect(bx + 146 + c * 18, cy + 2, 14, 12);
        }
        // tire fenders along the pier side
        ctx.fillStyle = '#15191c';
        for (let fx = bx + 26; fx < bx + bw - 34; fx += 32) {
          ctx.beginPath();
          ctx.ellipse(fx, hullY - 2, 8, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // hull trim stripe and name board
        ctx.fillStyle = 'rgba(235, 225, 200, 0.3)';
        ctx.fillRect(bx + 14, hullY + 5, bw * 0.56, 2);
        ctx.fillStyle = 'rgba(20, 22, 24, 0.65)';
        ctx.fillRect(bx + 104, hullY + 4, 68, 8);
        ctx.fillStyle = 'rgba(240, 220, 170, 0.75)';
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('M/V DOCKWATER', bx + 138, hullY + 8);
        // foam line against the hull
        ctx.strokeStyle = 'rgba(175, 215, 230, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 8, hullY - 6);
        ctx.lineTo(bx + bw - 8, hullY - 6);
        ctx.stroke();
        ctx.restore();
      }
      // mooring ropes from the pier bollards to the trawler
      if (map.trawler) {
        const tv = map.trawler;
        const ropeY = (tv.y + 0.1) * T;
        const sternX = tv.x * T + 16;
        const bowX = (tv.x + tv.w) * T - 22;
        ctx.save();
        ctx.strokeStyle = 'rgba(214, 190, 140, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sternX, ropeY);
        ctx.quadraticCurveTo((sternX + (21.5 * T)) / 2, ropeY - 22, 21.5 * T, 23.3 * T);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bowX, ropeY);
        ctx.quadraticCurveTo((bowX + 32.5 * T) / 2, ropeY - 18, 32.5 * T, 23.3 * T);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4c. Rooftop mall collapsed skylight floor markings and service corridor
    if (theme.style === 'rooftop') {
      if (map.skylight?.zones?.length) {
        for (const z of map.skylight.zones) {
          const zx = z.x * T;
          const zy = z.y * T;
          const zw = z.w * T;
          const zh = z.h * T;
          ctx.save();
          ctx.beginPath();
          for (let yy = z.y; yy < z.y + z.h; yy++) {
            for (let xx = z.x; xx < z.x + z.w; xx++) {
              if (map.tiles[yy * map.cols + xx] !== '#') {
                ctx.rect(xx * T, yy * T, T, T);
              }
            }
          }
          ctx.clip();
          ctx.fillStyle = 'rgba(170, 220, 250, 0.05)';
          ctx.fillRect(zx, zy, zw, zh);
          // faint broken-glass lattice
          ctx.strokeStyle = 'rgba(190, 230, 255, 0.14)';
          ctx.lineWidth = 1;
          for (let gx = zx; gx < zx + zw; gx += 22) {
            ctx.beginPath();
            ctx.moveTo(gx, zy);
            ctx.lineTo(gx + 14, zy + zh);
            ctx.stroke();
          }
          for (let gy = zy; gy < zy + zh; gy += 22) {
            ctx.beginPath();
            ctx.moveTo(zx, gy);
            ctx.lineTo(zx + zw, gy + 12);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(185, 225, 250, 0.34)';
          ctx.lineWidth = 2;
          ctx.setLineDash([11, 8]);
          ctx.strokeRect(zx + 3, zy + 3, zw - 6, zh - 6);
          ctx.setLineDash([]);
          // skylight stencil on wide atrium zones
          if (z.w >= 4 && z.h >= 4) {
            ctx.globalAlpha = 0.22;
            ctx.fillStyle = '#bfe4ff';
            ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('SKYLIGHT', zx + zw / 2, zy + zh / 2);
          }
          ctx.restore();
        }
      }
      if (map.serviceCorridor) {
        const sc = map.serviceCorridor;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 181, 71, 0.1)';
        ctx.fillRect(sc.x * T, (sc.y + sc.h - 0.42) * T, sc.w * T, 4);
        ctx.fillStyle = 'rgba(8, 12, 18, 0.5)';
        const labelY = (sc.y + sc.h - 0.82) * T;
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(190, 225, 250, 0.26)';
        ctx.fillText('ROOFTOP SERVICE CORRIDOR', 21 * T, labelY);
        ctx.restore();
      }
    }

    // 4d. Cargo ship catwalks, engine room markings and hook hazard lane
    if (theme.style === 'cargo') {
      if (map.catwalks?.length) {
        for (const cw of map.catwalks) {
          const cx0 = cw.x * T;
          const cy0 = cw.y * T;
          const cwW = cw.w * T;
          const cwH = cw.h * T;
          const horizontal = cw.w >= cw.h;
          ctx.save();
          ctx.fillStyle = '#2d3a43';
          ctx.fillRect(cx0, cy0, cwW, cwH);
          ctx.strokeStyle = 'rgba(180,205,218,0.16)';
          ctx.lineWidth = 1;
          if (horizontal) {
            for (let gx = cx0; gx < cx0 + cwW; gx += 10) {
              ctx.beginPath();
              ctx.moveTo(gx, cy0);
              ctx.lineTo(gx + cwH * 0.55, cy0 + cwH);
              ctx.stroke();
            }
            for (let gy = cy0 + 8; gy < cy0 + cwH; gy += 8) {
              ctx.beginPath();
              ctx.moveTo(cx0, gy);
              ctx.lineTo(cx0 + cwW, gy);
              ctx.stroke();
            }
          } else {
            for (let gy = cy0; gy < cy0 + cwH; gy += 10) {
              ctx.beginPath();
              ctx.moveTo(cx0, gy);
              ctx.lineTo(cx0 + cwW, gy + cwW * 0.55);
              ctx.stroke();
            }
            for (let gx = cx0 + 8; gx < cx0 + cwW; gx += 8) {
              ctx.beginPath();
              ctx.moveTo(gx, cy0);
              ctx.lineTo(gx, cy0 + cwH);
              ctx.stroke();
            }
          }
          ctx.fillStyle = 'rgba(240,181,65,0.55)';
          if (horizontal) {
            const stripY = cw.y < map.rows / 2 ? cy0 + cwH - 5 : cy0;
            ctx.fillRect(cx0, stripY, cwW, 3);
            for (let px2 = cx0 + 12; px2 < cx0 + cwW; px2 += 52) {
              ctx.fillStyle = '#1a232a';
              ctx.fillRect(px2, cy0 + 1, 4, cwH - 2);
              ctx.fillStyle = 'rgba(255,205,120,0.75)';
              ctx.fillRect(px2 + 1, cy0 + 2, 2, 2);
            }
          } else {
            ctx.fillRect(cx0, cy0, 3, cwH);
            for (let py2 = cy0 + 12; py2 < cy0 + cwH; py2 += 52) {
              ctx.fillStyle = '#1a232a';
              ctx.fillRect(cx0 + 1, py2, cwW - 2, 4);
              ctx.fillStyle = 'rgba(255,205,120,0.75)';
              ctx.fillRect(cx0 + 2, py2 + 1, 2, 2);
            }
          }
          ctx.restore();
        }
      }
      if (map.engineRoom) {
        const er = map.engineRoom;
        const ex0 = er.x * T;
        const ey0 = er.y * T;
        const ew = er.w * T;
        const eh = er.h * T;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 180, 90, 0.28)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 7]);
        ctx.strokeRect(ex0 + 5, ey0 + 5, ew - 10, eh - 10);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 205, 120, 0.13)';
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ENGINE ROOM', ex0 + ew / 2, ey0 + eh - 18);
        ctx.restore();
      }
      const cHook = map.hook || map.cargoHook;
      if (map.lane) {
        const ln = map.lane;
        const lx = ln.x * T;
        const ly = ln.y * T;
        const lw = ln.w * T;
        const lh = ln.h * T;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 14, 18, 0.28)';
        ctx.fillRect(lx, ly, lw, lh);
        ctx.fillStyle = 'rgba(240,181,65,0.42)';
        ctx.fillRect(lx, ly + 3, lw, 3);
        ctx.fillRect(lx, ly + lh - 6, lw, 3);
        ctx.fillStyle = 'rgba(235,215,150,0.28)';
        for (let x = lx + 12; x < lx + lw; x += 64) ctx.fillRect(x, ly + lh / 2 - 2, 28, 4);
        ctx.restore();
      }
      if (cHook) {
        const hx = cHook.x * T;
        const hw = cHook.w * T;
        const hy0 = Math.min(cHook.startY, cHook.endY) * T;
        const hy1 = (Math.max(cHook.startY, cHook.endY) + (cHook.h || 2)) * T;
        const hh = hy1 - hy0;
        ctx.save();
        ctx.beginPath();
        ctx.rect(hx, hy0, hw, hh);
        ctx.clip();
        ctx.fillStyle = 'rgba(255, 140, 60, 0.08)';
        ctx.fillRect(hx, hy0, hw, hh);
        ctx.strokeStyle = 'rgba(255, 175, 85, 0.22)';
        ctx.lineWidth = 4;
        for (let i = -hh; i < hw + hh; i += 24) {
          ctx.beginPath();
          ctx.moveTo(hx + i, hy1);
          ctx.lineTo(hx + i + hh, hy0);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = 'rgba(255, 190, 95, 0.62)';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.strokeRect(hx + 2, hy0 + 2, hw - 4, hh - 4);
        ctx.setLineDash([]);
        ctx.save();
        ctx.fillStyle = 'rgba(255, 220, 140, 0.42)';
        ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CARGO HOOK', hx + hw / 2, hy0 + 22);
        ctx.restore();
      }
    }

    // 4e. Hospital ward corridors, reception choke point and basement generator room
    if (theme.style === 'hospital') {
      if (map.wardCorridors?.length) {
        for (const c of map.wardCorridors) {
          const cx0 = c.x * T;
          const cy0 = c.y * T;
          const cw = c.w * T;
          const ch = c.h * T;
          ctx.save();
          ctx.strokeStyle = 'rgba(143,227,208,0.18)';
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 10]);
          ctx.beginPath();
          ctx.moveTo(cx0 + 14, cy0 + ch / 2);
          ctx.lineTo(cx0 + cw - 14, cy0 + ch / 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(143,227,208,0.15)';
          for (let ax = cx0 + 80; ax < cx0 + cw - 60; ax += 190) {
            ctx.beginPath();
            ctx.moveTo(ax, cy0 + ch / 2 - 7);
            ctx.lineTo(ax + 11, cy0 + ch / 2);
            ctx.lineTo(ax, cy0 + ch / 2 + 7);
            ctx.lineTo(ax + 3, cy0 + ch / 2);
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(185,239,226,0.2)';
          ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(c.y < 14 ? 'WARD CORRIDOR · NORTH' : 'WARD CORRIDOR · SOUTH', cx0 + 14, cy0 + 12);
          ctx.restore();
        }
      }
      if (map.reception) {
        const rc = map.reception;
        const rx = rc.x * T;
        const ry = rc.y * T;
        const rw = rc.w * T;
        const rh = rc.h * T;
        ctx.save();
        ctx.strokeStyle = 'rgba(143,227,208,0.32)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(143,227,208,0.14)';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('RECEPTION', rx + 5.5 * T, ry + rh - 9);
        for (const cx2 of [rx + 1.6 * T, rx + rw - 1.6 * T]) {
          ctx.fillStyle = 'rgba(143,227,208,0.16)';
          ctx.fillRect(cx2 - 9, ry + rh / 2 - 3, 18, 6);
          ctx.fillRect(cx2 - 3, ry + rh / 2 - 9, 6, 18);
        }
        ctx.restore();
      }
      if (map.generatorRoom) {
        const gr = map.generatorRoom;
        const gx0 = gr.x * T;
        const gy0 = gr.y * T;
        const gw = gr.w * T;
        const gh = gr.h * T;
        ctx.save();
        ctx.save();
        ctx.beginPath();
        ctx.rect(gx0 + 2, gy0 + 2, gw - 4, gh - 4);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,180,90,0.18)';
        ctx.lineWidth = 4;
        for (let i = -gh; i < gw + gh; i += 22) {
          ctx.beginPath();
          ctx.moveTo(gx0 + i, gy0 + gh);
          ctx.lineTo(gx0 + i + gh, gy0);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,190,95,0.48)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 7]);
        ctx.strokeRect(gx0 + 5, gy0 + 5, gw - 10, gh - 10);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,205,130,0.22)';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BASEMENT GENERATOR', gx0 + gw / 2, gy0 + gh - 14);
        const gen = map.props?.find((p) => p.type === 'generator');
        if (gen) {
          const gx = gen.px + gen.pw / 2;
          const gy = gen.py + gen.ph / 2;
          ctx.strokeStyle = 'rgba(20,28,30,0.65)';
          ctx.lineWidth = 3;
          for (const [tx2, ty2] of [
            [gx0 + 10, gy0 + 10],
            [gx0 + gw - 10, gy0 + 10],
            [gx0 + gw - 10, gy0 + gh - 10],
          ]) {
            ctx.beginPath();
            ctx.moveTo(gx, gy);
            ctx.quadraticCurveTo((gx + tx2) / 2, gy - 14, tx2, ty2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // 4f. Amusement park plaza, ride queue chokepoints, maintenance shed and coaster track
    if (theme.style === 'amusement') {
      if (map.plaza) {
        const pl = map.plaza;
        const px0 = pl.x * T;
        const py0 = pl.y * T;
        const pw = pl.w * T;
        const ph = pl.h * T;
        const pcx = px0 + pw / 2;
        const pcy = py0 + ph / 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 181, 65, 0.16)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(px0 + 6, py0 + 6, pw - 12, ph - 12);
        ctx.setLineDash([]);
        // faded concentric plaza paving rings
        for (let rr = 90; rr < Math.max(pw, ph) * 0.5; rr += 80) {
          ctx.strokeStyle = 'rgba(226, 83, 138, 0.09)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pcx, pcy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        // painted star markers at the plaza edges
        ctx.fillStyle = 'rgba(240, 181, 65, 0.16)';
        for (const [sx2, sy2] of [
          [px0 + 34, pcy],
          [px0 + pw - 34, pcy],
          [pcx, py0 + 34],
          [pcx, py0 + ph - 34],
        ]) {
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rr = k % 2 === 0 ? 10 : 4;
            const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
            const xx = sx2 + Math.cos(a) * rr;
            const yy = sy2 + Math.sin(a) * rr;
            if (k === 0) ctx.moveTo(xx, yy);
            else ctx.lineTo(xx, yy);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255, 205, 130, 0.22)';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('FAIRGROUND PLAZA', pcx, py0 + ph - 14);
        ctx.restore();
      }
      if (map.queueLines?.length) {
        for (const ql of map.queueLines) {
          const qx0 = ql.x * T;
          const qy0 = ql.y * T;
          const qw = ql.w * T;
          const qh = ql.h * T;
          ctx.save();
          ctx.strokeStyle = 'rgba(226, 83, 138, 0.24)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.strokeRect(qx0 + 5, qy0 + 5, qw - 10, qh - 10);
          ctx.setLineDash([]);
          // stanchion posts along the queue lane
          for (let sx2 = qx0 + 20; sx2 < qx0 + qw - 12; sx2 += 46) {
            ctx.fillStyle = 'rgba(60, 48, 68, 0.75)';
            ctx.beginPath();
            ctx.arc(sx2, qy0 + qh / 2, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(240, 181, 65, 0.35)';
            ctx.beginPath();
            ctx.arc(sx2, qy0 + qh / 2, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(255, 190, 220, 0.24)';
          ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(ql.y < 4 ? 'COASTER QUEUE' : 'RIDE QUEUE', qx0 + 12, qy0 + 11);
          ctx.restore();
        }
      }
      if (map.maintenanceShed) {
        const ms = map.maintenanceShed;
        const sx0 = ms.x * T;
        const sy0 = ms.y * T;
        const sw = ms.w * T;
        const sh = ms.h * T;
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 181, 65, 0.36)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 7]);
        ctx.strokeRect(sx0 + 5, sy0 + 5, sw - 10, sh - 10);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 205, 130, 0.24)';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('MAINTENANCE SHED', sx0 + sw / 2, sy0 + sh - T - 14);
        ctx.restore();
      }
      const coaster = map.coaster || map.coasterTrack;
      if (coaster?.path?.length > 1) {
        ctx.save();
        // ballast joints at the corners
        ctx.fillStyle = 'rgba(16, 16, 22, 0.55)';
        for (const [cx0, cy0] of coaster.path) {
          ctx.fillRect((cx0 + 0.5) * T - 15, (cy0 + 0.5) * T - 15, 30, 30);
        }
        for (let i = 0; i < coaster.path.length - 1; i++) {
          const [ax0, ay0] = coaster.path[i];
          const [bx0, by0] = coaster.path[i + 1];
          const ax = (ax0 + 0.5) * T;
          const ay = (ay0 + 0.5) * T;
          const bx = (bx0 + 0.5) * T;
          const by = (by0 + 0.5) * T;
          const len = Math.hypot(bx - ax, by - ay);
          if (len <= 0) continue;
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(Math.atan2(by - ay, bx - ax));
          // wooden ballast bed
          ctx.fillStyle = 'rgba(30, 26, 36, 0.72)';
          ctx.fillRect(-4, -15, len + 8, 30);
          // cross ties
          ctx.fillStyle = 'rgba(104, 78, 58, 0.72)';
          for (let tt = 0; tt < len; tt += 18) ctx.fillRect(tt - 2, -13, 5, 26);
          // twin steel rails
          ctx.fillStyle = 'rgba(196, 212, 226, 0.58)';
          ctx.fillRect(-4, -10, len + 8, 2.5);
          ctx.fillRect(-4, 7.5, len + 8, 2.5);
          // amber hazard chevrons
          ctx.fillStyle = 'rgba(240, 181, 65, 0.34)';
          for (let tt = 16; tt < len - 16; tt += 74) {
            ctx.beginPath();
            ctx.moveTo(tt, -8);
            ctx.lineTo(tt + 9, 0);
            ctx.lineTo(tt, 8);
            ctx.lineTo(tt + 4, 8);
            ctx.lineTo(tt + 13, 0);
            ctx.lineTo(tt + 4, -8);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(255, 205, 130, 0.28)';
        ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('COASTER TRACK', 22 * T, 6 * T - 10);
        ctx.restore();
      }
    }

    // 5. Props (represented as painted top-down objects)
    for (const p of map.props) this.drawProp(ctx, p, rng);

    // 6. Scattered ground decor (leaves, papers, debris)
    for (let k = 0; k < 110; k++) {
      const tx = Math.floor(rng() * map.cols);
      const ty = Math.floor(rng() * map.rows);
      const idx = ty * map.cols + tx;
      if (map.tiles[idx] === '#' || map.solid[idx]) continue;
      const px = tx * T + rng() * T;
      const py = ty * T + rng() * T;
      if (theme.style === 'mall' || theme.style === 'asylum' || theme.style === 'rooftop') {
        ctx.fillStyle = theme.style === 'rooftop' ? 'rgba(185, 226, 255, 0.13)' : 'rgba(225,220,200,0.1)';
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rng() * 3);
        ctx.fillRect(-3, -2, 5 + rng() * 3, 4);
        ctx.restore();
      } else if (theme.style === 'cargo') {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(175, 210, 230, 0.1)' : 'rgba(160, 100, 55, 0.12)';
        ctx.fillRect(px, py, 2 + rng() * 4, 2 + rng() * 2);
      } else if (theme.style === 'amusement') {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(226, 83, 138, 0.14)' : 'rgba(240, 181, 65, 0.14)';
        ctx.fillRect(px, py, 3 + rng() * 3, 2 + rng() * 2);
      } else if (theme.style === 'house') {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(130,95,45,0.2)' : 'rgba(180,120,50,0.14)';
        ctx.beginPath();
        ctx.ellipse(px, py, 3, 1.5, rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(px, py, 2 + rng() * 3, 2 + rng() * 3);
      }
    }

    // 7. Vignette baked into map edges? handled by screen overlay instead.
    this.mapCanvas = c;
  }

  drawProp(ctx, p, rng) {
    const { px, py, pw, ph, type } = p;
    const cx = px + pw / 2;
    const cy = py + ph / 2;
    ctx.save();
    // ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(cx + 5, cy + 8, pw * 0.52, ph * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    if (type === 'car') {
      const vertical = ph > pw;
      const w = vertical ? 28 : pw - 14;
      const h = vertical ? ph - 14 : 28;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = p.color || '#5b5f66';
      this.roundRect(ctx, -w / 2, -h / 2, w, h, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // roof & windows
      ctx.fillStyle = 'rgba(10,16,22,0.72)';
      if (vertical) {
        this.roundRect(ctx, -w / 2 + 4, -h / 2 + 8, w - 8, h * 0.24, 4);
        ctx.fill();
        this.roundRect(ctx, -w / 2 + 4, h / 2 - 8 - h * 0.2, w - 8, h * 0.2, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(-w / 2 + 3, -h / 2 + 3, 3, h - 6);
      } else {
        this.roundRect(ctx, -w / 2 + 8, -h / 2 + 4, w * 0.24, h - 8, 4);
        ctx.fill();
        this.roundRect(ctx, w / 2 - 8 - w * 0.2, -h / 2 + 4, w * 0.2, h - 8, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, 3);
      }
      // wheels / lamps
      ctx.fillStyle = '#111417';
      if (vertical) {
        ctx.fillRect(-w / 2 - 4, -h / 2 + 12, 4, 10);
        ctx.fillRect(w / 2, -h / 2 + 12, 4, 10);
        ctx.fillRect(-w / 2 - 4, h / 2 - 22, 4, 10);
        ctx.fillRect(w / 2, h / 2 - 22, 4, 10);
      } else {
        ctx.fillRect(-w / 2 + 12, -h / 2 - 4, 10, 4);
        ctx.fillRect(-w / 2 + 12, h / 2, 10, 4);
        ctx.fillRect(w / 2 - 22, -h / 2 - 4, 10, 4);
        ctx.fillRect(w / 2 - 22, h / 2, 10, 4);
      }
      ctx.restore();
    } else if (type === 'tree') {
      ctx.fillStyle = 'rgba(20,24,18,0.9)';
      for (let k = 0; k < 4; k++) {
        const ox = (rng() - 0.5) * 16;
        const oy = (rng() - 0.5) * 16;
        ctx.beginPath();
        ctx.fillStyle = k % 2 ? '#2a3d27' : '#223321';
        ctx.arc(cx + ox, cy + oy, 18 + rng() * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(120,150,100,0.25)';
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b2c20';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'woodpile') {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#6b4a2b' : '#7a5734';
        this.roundRect(ctx, px + 4, py + 7 + i * 9, pw - 8, 7, 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.stroke();
      }
    } else if (type === 'fountain') {
      ctx.fillStyle = '#3a4350';
      this.roundRect(ctx, px + 2, py + 4, pw - 4, ph - 8, 10);
      ctx.fill();
      ctx.strokeStyle = '#596677';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#1d5b6b';
      this.roundRect(ctx, px + 9, py + 11, pw - 18, ph - 22, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(140,220,235,0.35)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(cx + (rng() - 0.5) * 30, cy + (rng() - 0.5) * 14, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#4b596a';
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(160,230,240,0.5)';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'kiosk') {
      ctx.fillStyle = '#2c3140';
      this.roundRect(ctx, px + 6, py + 6, pw - 12, ph - 12, 5);
      ctx.fill();
      const col = p.color || '#e0b541';
      ctx.fillStyle = col;
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(px + 8 + i * 5, py + 8, 3, 10);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(px + 9, py + 22, pw - 18, 6);
    } else if (type === 'shelf') {
      ctx.fillStyle = '#2a2e38';
      this.roundRect(ctx, px + 7, py + 8, pw - 14, ph - 16, 3);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#b55a4d', '#5a9a96', '#b79a4c'][Math.floor(rng() * 3)];
        ctx.fillRect(px + 10 + i * 6, py + 11 + rng() * 4, 4, ph - 28);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(px + 7, py + 8, pw - 14, 2);
    } else if (type === 'bed') {
      ctx.fillStyle = '#6b737d';
      this.roundRect(ctx, px + 4, py + 5, pw - 8, ph - 10, 4);
      ctx.fill();
      ctx.fillStyle = '#b7b3a4';
      this.roundRect(ctx, px + 7, py + 8, pw - 14, ph - 16, 3);
      ctx.fill();
      ctx.fillStyle = '#d9d3c2';
      ctx.fillRect(px + 9, py + 10, pw - 18, 10);
      ctx.fillStyle = 'rgba(120,40,35,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx + rng() * 8 - 4, cy + 6, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'pillar') {
      ctx.fillStyle = '#3b4751';
      this.roundRect(ctx, px + 6, py + 6, pw - 12, ph - 12, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#66747f';
      this.roundRect(ctx, px + 9, py + 9, pw - 18, ph - 18, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(px + 10, py + 10, 4, ph - 22);
      ctx.fillStyle = '#f0b541';
      ctx.fillRect(px + 8, py + ph - 16, pw - 16, 4);
      ctx.fillStyle = '#1a1f23';
      for (let i = 0; i < 3; i++) ctx.fillRect(px + 11 + i * 7, py + ph - 16, 3, 4);
    } else if (type === 'bench') {
      ctx.fillStyle = '#434e57';
      this.roundRect(ctx, px + 4, py + 7, pw - 8, ph - 14, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#7a8791';
      const slats = 3;
      for (let i = 0; i < slats; i++) {
        ctx.fillRect(px + 7, py + 10 + i * ((ph - 22) / slats), pw - 14, 3);
      }
      ctx.fillStyle = '#5d6b75';
      ctx.fillRect(px + 5, py + 4, pw - 10, 3);
      ctx.fillStyle = '#2b343a';
      ctx.fillRect(px + 8, py + ph - 12, 4, 8);
      ctx.fillRect(px + pw - 12, py + ph - 12, 4, 8);
    } else if (type === 'vending') {
      ctx.fillStyle = '#1e252b';
      this.roundRect(ctx, px + 6, py + 4, pw - 12, ph - 8, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const col = p.color || '#5ad2d8';
      ctx.fillStyle = col;
      this.roundRect(ctx, px + 9, py + 7, pw - 18, ph * 0.4, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(px + 11, py + 9, pw - 22, 3);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#e2533c', '#f0b541', '#62d68f'][i];
        ctx.fillRect(px + 10 + i * 6, py + ph - 14, 4, 4);
      }
      ctx.fillStyle = '#0f1418';
      ctx.fillRect(px + 29, py + ph - 16, 4, 9);
    } else if (type === 'trash') {
      ctx.fillStyle = '#323d45';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(pw, ph) * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c2328';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#151b1f';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(pw, ph) * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(cx - 5, cy - 7, 2, 7);
    } else if (type === 'signal') {
      ctx.fillStyle = '#252d33';
      this.roundRect(ctx, px + 10, py + 8, pw - 20, ph - 16, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#10161a';
      ctx.fillRect(px + 12, py + 10, pw - 24, 5);
      ctx.fillStyle = '#ff5a40';
      ctx.beginPath();
      ctx.arc(cx, py + 14, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,90,64,0.22)';
      ctx.beginPath();
      ctx.arc(cx, py + 14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#89949b';
      ctx.fillRect(cx - 2, py + 19, 4, ph - 28);
    } else if (type === 'carousel') {
      // striped fairground carousel canopy with centre finial and ride cars
      const rad = Math.min(pw, ph) * 0.42;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(20, 16, 26, 0.55)';
      ctx.beginPath();
      ctx.arc(4, 6, rad + 4, 0, Math.PI * 2);
      ctx.fill();
      const wedges = 12;
      for (let i = 0; i < wedges; i++) {
        const a0 = (i / wedges) * Math.PI * 2;
        const a1 = ((i + 1) / wedges) * Math.PI * 2;
        ctx.fillStyle = i % 2 === 0 ? '#c8344a' : '#f2e2bd';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, rad, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(24, 16, 24, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#3a3040';
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0b541';
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.11, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const rx = Math.cos(a) * rad * 0.78;
        const ry = Math.sin(a) * rad * 0.78;
        ctx.fillStyle = i % 2 ? '#5ad2d8' : '#f0b541';
        ctx.beginPath();
        ctx.arc(rx, ry, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    } else if (type === 'reception') {
      // curved reception counter with triage monitor and medical cross
      ctx.fillStyle = '#22343a';
      this.roundRect(ctx, px + 3, py + 6, pw - 6, ph - 11, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.68)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#365158';
      this.roundRect(ctx, px + 7, py + 9, pw - 14, 8, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(px + 9, py + 10, pw - 18, 2);
      ctx.fillStyle = '#8fe3d0';
      ctx.fillRect(px + 7, py + ph - 10, pw - 14, 3);
      // case notes, monitor and cross emblem
      ctx.fillStyle = '#d9e9e2';
      ctx.fillRect(px + 12, py + 20, 12, 8);
      ctx.fillStyle = '#7fd3c4';
      ctx.fillRect(px + 28, py + 18, 10, 8);
      ctx.fillStyle = '#132226';
      ctx.fillRect(px + 30, py + 20, 6, 4);
      ctx.fillStyle = 'rgba(226, 83, 60, 0.85)';
      const crossX = px + pw - 24;
      const crossY = py + 15;
      ctx.fillRect(crossX - 7, crossY - 2, 14, 4);
      ctx.fillRect(crossX - 2, crossY - 7, 4, 14);
      ctx.fillStyle = '#1d2e33';
      ctx.beginPath();
      ctx.arc(px + 12, py + 16, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'generator') {
      // industrial backup generator with vents, warning beacon and cables
      ctx.fillStyle = '#1b2529';
      this.roundRect(ctx, px + 3, py + 4, pw - 6, ph - 8, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#31454b';
      this.roundRect(ctx, px + 7, py + 8, pw - 14, ph * 0.5, 3);
      ctx.fill();
      // cooling fins
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1.4;
      for (let fy = py + 11; fy < py + 8 + ph * 0.5; fy += 5) {
        ctx.beginPath();
        ctx.moveTo(px + 10, fy);
        ctx.lineTo(px + pw - 10, fy);
        ctx.stroke();
      }
      // copper windings / exhaust pipe
      ctx.fillStyle = '#b0743a';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(px + 11 + i * 10, py + 10 + ph * 0.5, 5, ph * 0.26);
      }
      ctx.strokeStyle = '#6e8088';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px + pw - 10, py + 12);
      ctx.lineTo(px + pw - 3, py + 12);
      ctx.lineTo(px + pw - 3, py + ph - 8);
      ctx.stroke();
      // hazard strip and status beacon
      ctx.fillStyle = '#e8b54a';
      ctx.fillRect(px + 5, py + ph - 12, pw - 10, 3);
      ctx.fillStyle = '#151c20';
      for (let i = px + 5; i < px + pw - 7; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, py + ph - 9);
        ctx.lineTo(i + 5, py + ph - 9);
        ctx.lineTo(i + 8, py + ph - 12);
        ctx.lineTo(i + 3, py + ph - 12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ff6a4a';
      ctx.beginPath();
      ctx.arc(px + pw - 13, py + 14, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,106,74,0.3)';
      ctx.beginPath();
      ctx.arc(px + pw - 13, py + 14, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'engine') {
      // marine diesel engine block
      ctx.fillStyle = '#1a2228';
      this.roundRect(ctx, px + 3, py + 5, pw - 6, ph - 10, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.68)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#2d3a42';
      this.roundRect(ctx, px + 7, py + 9, pw - 14, ph - 20, 3);
      ctx.fill();
      const cyCount = 3;
      for (let i = 0; i < cyCount; i++) {
        const bx = px + 10 + i * ((pw - 20) / cyCount);
        const bw2 = Math.max(8, (pw - 24) / cyCount - 3);
        ctx.fillStyle = '#42545f';
        this.roundRect(ctx, bx, py + 12, bw2, ph - 28, 2);
        ctx.fill();
        ctx.fillStyle = '#11181d';
        ctx.fillRect(bx + 2, py + 15, bw2 - 4, 4);
        ctx.fillStyle = '#d8a32c';
        ctx.beginPath();
        ctx.arc(bx + bw2 / 2, py + ph - 18, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#6e7d87';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px + 8, py + 10);
      ctx.lineTo(px + pw - 8, py + 10);
      ctx.stroke();
      ctx.fillStyle = '#e8b54a';
      ctx.fillRect(px + 5, py + ph - 11, pw - 10, 3);
      ctx.fillStyle = '#151c21';
      for (let i = px + 5; i < px + pw - 7; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, py + ph - 8);
        ctx.lineTo(i + 5, py + ph - 8);
        ctx.lineTo(i + 8, py + ph - 11);
        ctx.lineTo(i + 3, py + ph - 11);
        ctx.closePath();
        ctx.fill();
      }
    } else if (type === 'tank') {
      // cylindrical fuel tank with bands and valve gauge
      ctx.fillStyle = '#354650';
      this.roundRect(ctx, px + 4, py + 4, pw - 8, ph - 8, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      this.roundRect(ctx, px + 8, py + 6, pw - 16, 6, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(10,15,19,0.75)';
      ctx.lineWidth = 2;
      for (let i = 1; i <= 2; i++) {
        const bx = px + 4 + ((pw - 8) * i) / 3;
        ctx.beginPath();
        ctx.moveTo(bx, py + 5);
        ctx.lineTo(bx, py + ph - 5);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10161b';
      ctx.beginPath();
      ctx.arc(cx, cy, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7d4a3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + pw - 8, cy);
      ctx.lineTo(px + pw - 2, cy);
      ctx.stroke();
    } else if (type === 'container') {
      const stack = Math.max(1, p.stack || 1);
      const drawBox = (bx, by, bw, bh, fill, detailed) => {
        ctx.fillStyle = fill;
        this.roundRect(ctx, bx, by, bw, bh, 1.5);
        ctx.fill();
        const shade = ctx.createLinearGradient(0, by, 0, by + bh);
        shade.addColorStop(0, 'rgba(255,255,255,0.16)');
        shade.addColorStop(0.3, 'rgba(255,255,255,0)');
        shade.addColorStop(0.7, 'rgba(0,0,0,0.08)');
        shade.addColorStop(1, 'rgba(0,0,0,0.48)');
        ctx.fillStyle = shade;
        this.roundRect(ctx, bx, by, bw, bh, 1.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        const horizontal = bw >= bh;
        const rib = detailed ? 'rgba(0,0,0,0.24)' : 'rgba(0,0,0,0.18)';
        if (horizontal) {
          const step = Math.max(5, Math.round(bw / 26));
          for (let rx = bx + 5; rx < bx + bw - 4; rx += step) {
            ctx.strokeStyle = rib;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(rx, by + 3);
            ctx.lineTo(rx, by + bh - 3);
            ctx.stroke();
            if (detailed) {
              ctx.strokeStyle = 'rgba(255,255,255,0.07)';
              ctx.beginPath();
              ctx.moveTo(rx + 1.5, by + 3);
              ctx.lineTo(rx + 1.5, by + bh - 3);
              ctx.stroke();
            }
          }
        } else {
          const step = Math.max(5, Math.round(bh / 26));
          for (let ry = by + 5; ry < by + bh - 4; ry += step) {
            ctx.strokeStyle = rib;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(bx + 3, ry);
            ctx.lineTo(bx + bw - 3, ry);
            ctx.stroke();
          }
        }
        if (!detailed) return;
        // corner castings, door locking bars and a stencilled line
        ctx.fillStyle = '#1c2429';
        const cs = 5;
        ctx.fillRect(bx + 1, by + 1, cs, cs);
        ctx.fillRect(bx + bw - cs - 1, by + 1, cs, cs);
        ctx.fillRect(bx + 1, by + bh - cs - 1, cs, cs);
        ctx.fillRect(bx + bw - cs - 1, by + bh - cs - 1, cs, cs);
        if (horizontal) {
          ctx.fillStyle = 'rgba(0,0,0,0.36)';
          ctx.fillRect(bx + bw - 11, by + 3, 2, bh - 6);
          ctx.fillRect(bx + bw - 7, by + 3, 2, bh - 6);
          ctx.fillStyle = 'rgba(240,235,220,0.22)';
          ctx.fillRect(bx + 8, by + 4, Math.min(bw * 0.32, 44), 2);
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.36)';
          ctx.fillRect(bx + 3, by + bh - 11, bw - 6, 2);
          ctx.fillRect(bx + 3, by + bh - 7, bw - 6, 2);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(bx + 3, by + 2, bw - 6, 1.5);
        // rust patches
        for (let r = 0; r < 2; r++) {
          if (rng() < 0.5) {
            ctx.fillStyle = 'rgba(90, 45, 20, 0.22)';
            ctx.beginPath();
            ctx.ellipse(bx + rng() * bw, by + rng() * bh, 4 + rng() * 8, 2 + rng() * 4, rng() * 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };
      for (let s = stack - 1; s >= 1; s--) {
        const off = s * 6;
        ctx.fillStyle = 'rgba(0,0,0,0.36)';
        this.roundRect(ctx, px + 3 + off, py + 5 + off, pw - 6, ph - 8, 2);
        ctx.fill();
        drawBox(px + 2 + off, py + 2 + off, pw - 4, ph - 4, '#242c31', false);
      }
      drawBox(px + 1, py + 1, pw - 2, ph - 2, p.color || '#3f6b7d', true);
    } else if (type === 'bollard') {
      const r = Math.min(pw, ph) * 0.2;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy + 4, r * 1.8, r * 1.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b3338';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#586670';
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8b54a';
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 2, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(214,190,140,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx + 1, cy + 1, r * 1.7, 0.4, 2.5);
      ctx.stroke();
    } else if (type === 'crane') {
      ctx.fillStyle = '#1b2227';
      this.roundRect(ctx, px + 3, py + 3, pw - 6, ph - 6, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // hazard stripes on the machinery house skirt
      ctx.save();
      this.roundRect(ctx, px + 5, py + ph - 14, pw - 10, 9, 2);
      ctx.clip();
      ctx.fillStyle = '#d8a32c';
      ctx.fillRect(px + 4, py + ph - 14, pw - 8, 9);
      ctx.fillStyle = '#1a1d1f';
      for (let s = px - 12; s < px + pw + 12; s += 12) {
        ctx.beginPath();
        ctx.moveTo(s, py + ph - 5);
        ctx.lineTo(s + 6, py + ph - 5);
        ctx.lineTo(s + 12, py + ph - 14);
        ctx.lineTo(s + 6, py + ph - 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // turntable, cab and beacon
      ctx.fillStyle = '#3c4850';
      ctx.beginPath();
      ctx.arc(cx, cy - 3, Math.min(pw, ph) * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7b8b94';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#111820';
      this.roundRect(ctx, cx - 15, cy - 12, 30, 15, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(127,227,245,0.55)';
      ctx.fillRect(cx - 11, cy - 9, 22, 4);
      ctx.fillStyle = '#ff6a4a';
      ctx.beginPath();
      ctx.arc(cx + 26, cy - 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,106,74,0.28)';
      ctx.beginPath();
      ctx.arc(cx + 26, cy - 10, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'escalator') {
      const vertical = ph >= pw;
      ctx.save();
      ctx.translate(cx, cy);
      if (!vertical) ctx.rotate(Math.PI / 2);
      const sw = Math.min(pw, ph) - 6;
      const sh = Math.max(pw, ph) - 4;
      // brushed metal bed with side balustrades
      ctx.fillStyle = '#181d22';
      this.roundRect(ctx, -sw / 2, -sh / 2, sw, sh, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#2a3238';
      this.roundRect(ctx, -sw / 2 + 7, -sh / 2 + 4, sw - 14, sh - 8, 2);
      ctx.fill();
      // steps
      const stepH = 9;
      for (let sy = -sh / 2 + 8; sy < sh / 2 - 8; sy += stepH) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(-sw / 2 + 8, sy + stepH - 2, sw - 16, 2);
        ctx.fillStyle = 'rgba(255,255,255,0.075)';
        ctx.fillRect(-sw / 2 + 9, sy, sw - 18, 2);
      }
      // yellow tread edges at both landings
      ctx.fillStyle = '#e8b54a';
      ctx.fillRect(-sw / 2 + 8, -sh / 2 + 4, sw - 16, 3);
      ctx.fillRect(-sw / 2 + 8, sh / 2 - 7, sw - 16, 3);
      // handrails and balustrade posts
      ctx.fillStyle = '#3f4d57';
      ctx.fillRect(-sw / 2, -sh / 2 + 2, 4, sh - 4);
      ctx.fillRect(sw / 2 - 4, -sh / 2 + 2, 4, sh - 4);
      ctx.fillStyle = 'rgba(160, 225, 250, 0.45)';
      ctx.fillRect(-sw / 2, -sh / 2 + 2, 4, sh - 4);
      ctx.fillRect(sw / 2 - 4, -sh / 2 + 2, 1.5, sh - 4);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      for (let py2 = -sh / 2 + 12; py2 < sh / 2 - 8; py2 += 20) {
        ctx.beginPath();
        ctx.moveTo(-sw / 2 + 4, py2);
        ctx.lineTo(sw / 2 - 4, py2);
        ctx.stroke();
      }
      // arrow stencil pointing down the stalled stairs
      ctx.fillStyle = 'rgba(210, 240, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, sh / 2 - 18);
      ctx.lineTo(-7, sh / 2 - 28);
      ctx.lineTo(-2, sh / 2 - 28);
      ctx.lineTo(-2, sh / 2 - 38);
      ctx.lineTo(2, sh / 2 - 38);
      ctx.lineTo(2, sh / 2 - 28);
      ctx.lineTo(7, sh / 2 - 28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (type === 'rubble') {
      // collapsed concrete slab with exposed rebar and broken glass
      ctx.fillStyle = '#3a3f44';
      ctx.beginPath();
      ctx.moveTo(px + 2, py + ph * 0.78);
      ctx.lineTo(px + pw * 0.28, py + 3);
      ctx.lineTo(px + pw * 0.72, py + 5);
      ctx.lineTo(px + pw - 2, py + ph * 0.42);
      ctx.lineTo(px + pw * 0.82, py + ph - 3);
      ctx.lineTo(px + pw * 0.2, py + ph - 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // cracked inner slabs
      ctx.fillStyle = '#4b5157';
      ctx.beginPath();
      ctx.moveTo(px + pw * 0.25, py + ph * 0.55);
      ctx.lineTo(px + pw * 0.46, py + ph * 0.2);
      ctx.lineTo(px + pw * 0.74, py + ph * 0.3);
      ctx.lineTo(px + pw * 0.6, py + ph * 0.76);
      ctx.lineTo(px + pw * 0.3, py + ph * 0.82);
      ctx.closePath();
      ctx.fill();
      // rebar and glass shards
      ctx.strokeStyle = 'rgba(150, 100, 65, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px + pw * 0.2, py + ph * 0.4);
      ctx.lineTo(px + pw * 0.56, py + ph * 0.62);
      ctx.moveTo(px + pw * 0.46, py + ph * 0.66);
      ctx.lineTo(px + pw * 0.78, py + ph * 0.5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(190, 232, 255, 0.55)';
      for (let i = 0; i < 4; i++) {
        const gx = px + 4 + ((i * 37 + 11) % Math.max(8, pw - 8));
        const gy = py + 4 + ((i * 53 + 7) % Math.max(8, ph - 8));
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 5, gy + 2);
        ctx.lineTo(gx + 2, gy + 6);
        ctx.closePath();
        ctx.fill();
      }
    } else if (type === 'hvac') {
      // rooftop air handler: louvers, fan housing and conduit
      ctx.fillStyle = '#2c343a';
      this.roundRect(ctx, px + 3, py + 3, pw - 6, ph - 6, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#3f4a52';
      this.roundRect(ctx, px + 6, py + 6, pw - 12, ph * 0.45, 2);
      ctx.fill();
      // louver slats
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 1.2;
      for (let ly = py + 9; ly < py + 6 + ph * 0.45; ly += 4) {
        ctx.beginPath();
        ctx.moveTo(px + 8, ly);
        ctx.lineTo(px + pw - 8, ly);
        ctx.stroke();
      }
      // fan grille
      const fy = py + ph * 0.72;
      ctx.fillStyle = '#1c2328';
      ctx.beginPath();
      ctx.arc(cx, fy, Math.min(pw, ph) * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6c7b84';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 6, fy);
      ctx.lineTo(cx + 6, fy);
      ctx.moveTo(cx, fy - 6);
      ctx.lineTo(cx, fy + 6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 181, 71, 0.4)';
      ctx.fillRect(px + 4, py + 4, pw - 8, 2);
    } else {
      ctx.fillStyle = '#4b4438';
      this.roundRect(ctx, px + 6, py + 6, pw - 12, ph - 12, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  stampBlood(x, y, size, color = '#7c1620', dir = 0, splatter = true) {
    if (!this.decalCtx) return;
    const ctx = this.decalCtx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.8, size * 0.55, dir, 0, Math.PI * 2);
    ctx.fill();
    if (splatter) {
      const count = 3 + Math.floor(size / 6);
      for (let i = 0; i < count; i++) {
        const a = dir + (Math.random() - 0.5) * 2.4;
        const d = size * (0.7 + Math.random() * 1.4);
        ctx.globalAlpha = 0.35 + Math.random() * 0.25;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, 1 + Math.random() * size * 0.22, 1 + Math.random() * size * 0.14, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  stampScorch(x, y, r) {
    if (!this.decalCtx) return;
    const ctx = this.decalCtx;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(8,8,10,0.8)');
    g.addColorStop(0.55, 'rgba(15,12,10,0.5)');
    g.addColorStop(1, 'rgba(20,16,12,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  render(game, dt) {
    this.updateZoom();
    this.brightness = game.settings.brightness;
    this.shakeEnabled = game.settings.shake;
    const ctx = this.ctx;
    const w = this.cssW;
    const h = this.cssH;
    const dpr = this.dpr;
    const z = this.zoom;
    const cam = game.camera;
    let sx = 0;
    let sy = 0;
    if (this.shakeEnabled && game.shake > 0.05) {
      sx = (Math.random() - 0.5) * 2 * game.shake;
      sy = (Math.random() - 0.5) * 2 * game.shake;
    }
    const camX = cam.x + sx / z;
    const camY = cam.y + sy / z;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = '#06080c';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // World transform
    const tx = dpr * (w / 2 - camX * z);
    const ty = dpr * (h / 2 - camY * z);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, tx, ty);

    // View bounds for culling
    const halfW = w / 2 / z;
    const halfH = h / 2 / z;
    const view = {
      x0: camX - halfW - 60,
      x1: camX + halfW + 60,
      y0: camY - halfH - 60,
      y1: camY + halfH + 60,
      camX,
      camY,
    };
    this.view = view;

    // Static world layers (draw only the visible crop for speed)
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const cropX = clamp(view.x0, 0, this.map.pxW);
    const cropY = clamp(view.y0, 0, this.map.pxH);
    const cropW = clamp(view.x1, 0, this.map.pxW) - cropX;
    const cropH = clamp(view.y1, 0, this.map.pxH) - cropY;
    if (cropW > 0 && cropH > 0) {
      if (this.mapCanvas) {
        ctx.drawImage(
          this.mapCanvas,
          cropX * MAP_SCALE,
          cropY * MAP_SCALE,
          cropW * MAP_SCALE,
          cropH * MAP_SCALE,
          cropX,
          cropY,
          cropW,
          cropH
        );
      }
      if (this.decalCanvas) {
        ctx.drawImage(this.decalCanvas, cropX, cropY, cropW, cropH, cropX, cropY, cropW, cropH);
      }
    }

    // Floor interactables
    this.drawCrate(ctx, game);
    this.drawSupplies(ctx, game);
    this.drawPickups(ctx, game);
    this.drawAirdrop(ctx, game);
    this.drawTraps(ctx, game);
    this.drawBarrels(ctx, game);
    this.drawFirePatches(ctx, game);
    this.drawCorrosivePuddles(ctx, game);
    this.drawStormWarnings(ctx, game);
    this.drawExtractionZone(ctx, game);

    // Barricades
    this.drawBarricades(ctx, game);

    // Highlight nearest barricade slot (per player)
    if (game.players && game.players.length) {
      for (const pl of game.players) {
        if (pl.highlightSlot) this.drawSlotHighlight(ctx, pl.highlightSlot, game.time, pl.playerIndex === 1 ? '#7fe3f5' : '#ffd678');
      }
    } else if (game.highlightSlot) {
      this.drawSlotHighlight(ctx, game.highlightSlot, game.time);
    }

    // Boss / heavy attack telegraph rings
    for (const z0 of game.zombies) {
      if (z0.telegraph > 0 && z0.telegraphMax > 0) {
        const p = 1 - clamp(z0.telegraph / z0.telegraphMax, 0, 1);
        ctx.save();
        ctx.strokeStyle = `rgba(255,95,75,${0.35 + p * 0.5})`;
        ctx.fillStyle = `rgba(255,70,50,${0.06 + p * 0.1})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(z0.x, z0.y, (z0.telegraphR || 80) * (0.55 + p * 0.45), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Shadows layer for entities (soft cached gradient sprites)
    const drawShadow = (x, y, rx, ry) => {
      if (x < view.x0 || x > view.x1 || y < view.y0 || y > view.y1) return;
      if (this.shadowSprite) {
        const sw = rx * 3.5;
        const sh = ry * 3.6;
        ctx.drawImage(this.shadowSprite, x - sw / 2 + 2, y - sh / 2 + 5, sw, sh);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(x + 2, y + 5, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    for (const z0 of game.zombies) drawShadow(z0.x, z0.y, z0.radius * 1.18, z0.radius * 0.78);
    for (const human of game.humans) {
      if (human.alive || human.status === 'bleeding') drawShadow(human.x, human.y, 14, 9);
    }
    for (const t of game.turrets) drawShadow(t.x, t.y, 12, 8);

    // Sort entities by y for a hint of depth
    const drawables = [];
    for (const hmn of game.humans) {
      if (hmn.alive) drawables.push({ y: hmn.y, fn: () => this.drawHuman(ctx, hmn, game) });
      else if (hmn.status === 'bleeding') drawables.push({ y: hmn.y, fn: () => this.drawDownedHuman(ctx, hmn, game) });
    }
    for (const z0 of game.zombies) {
      if (z0.x < view.x0 - 80 || z0.x > view.x1 + 80 || z0.y < view.y0 - 80 || z0.y > view.y1 + 80) continue;
      drawables.push({ y: z0.y, fn: () => this.drawZombie(ctx, z0, game) });
    }
    for (const t of game.turrets) drawables.push({ y: t.y, fn: () => this.drawTurret(ctx, t, game) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();

    // Projectiles & particles
    this.drawBullets(ctx, game);
    this.drawProjectiles(ctx, game);
    this.drawParticles(ctx, game);
    this.drawFlameCones(ctx, game);

    // Subway express train and track warnings
    this.drawTrain(ctx, game);

    // Harbor gantry crane, hanging container and lane warnings
    this.drawCrane(ctx, game);

    // Cargo ship swinging hook hazard
    this.drawCargoHook(ctx, game);

    // Rooftop Mall skylight collapse warnings and glass fall
    this.drawSkylightHazard(ctx, game);

    // Hospital generator brownout beacon and electrical arcs
    this.drawBrownout(ctx, game);

    // Amusement park runaway coaster car and track warning bells
    this.drawCoasterHazard(ctx, game);

    // Storm lightning strike bolts and impact flashes
    this.drawStormStrikes(ctx, game);

    // Interaction prompt halo on the floor? floor ring done below
    this.drawFloatingTexts(ctx, game);

    // ---- Lighting overlay ----
    this.renderLighting(ctx, game, camX, camY, sx, sy);

    // ---- Screen-space additive glows + weather + reticle ----
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawGlows(ctx, game, camX, camY, sx, sy);
    this.drawWeather(ctx, game, dt);
    this.drawLowHealth(ctx, game);
    this.drawScreenEffects(ctx, game);
    this.drawReviveMarkers(ctx, game, camX, camY, sx, sy);
    this.drawReticle(ctx, game, camX, camY, sx, sy);
    this.drawBossArrow(ctx, game, camX, camY);
  }

  renderLighting(ctx, game, camX, camY, sx, sy) {
    const lc = this.lightCtx;
    const w = this.cssW;
    const h = this.cssH;
    const z = this.zoom;
    const LS = this.lightScale || 0.5;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, this.lightCanvas.width, this.lightCanvas.height);
    lc.setTransform(LS, 0, 0, LS, 0, 0);
    const theme = this.map.theme;
    const b = this.brightness || 1;
    const weather = game.weather || null;
    const blackout = game.isBlackoutActive ? game.isBlackoutActive() : false;
    let alpha = clamp((theme.darkness * (weather?.darknessMul ?? 1)) / b, 0.12, 0.96);
    if (blackout) alpha = clamp(alpha + 0.14, 0.12, 0.96);
    if (weather?.fogDensity) alpha = clamp(alpha + weather.fogDensity * 0.07, 0.12, 0.96);
    const lightning = clamp(game.lightningFlash || 0, 0, 1);
    if (lightning > 0) alpha *= 1 - 0.86 * lightning;
    const gust = this.blizzardIntensity(game);
    if (gust > 0) alpha = clamp(alpha + gust * 0.07, 0.12, 0.96);
    const dustWall = this.dustWallIntensity(game);
    if (dustWall > 0) alpha = clamp(alpha + dustWall * 0.16, 0.12, 0.96);
    const hailBurst = this.hailBurstIntensity(game);
    if (hailBurst > 0) alpha = clamp(alpha + hailBurst * 0.18, 0.12, 0.96);
    if (theme.flicker) {
      alpha *= 0.94 + 0.06 * (0.5 + 0.5 * Math.sin(game.time * 6.3 + Math.sin(game.time * 1.7) * 2));
    }
    const brownoutState = game.brownout || game.generatorBrownout;
    const brownoutCfg = this.map.brownout || this.map.generatorBrownout;
    if (brownoutState && brownoutState.state === 'brownout') {
      const dk = brownoutCfg?.darkness ?? 0.22;
      const flick = Math.sin(game.time * 21) * 0.015 + Math.sin(game.time * 3.7) * 0.01;
      alpha = clamp(alpha + dk + flick, 0.12, 0.97);
    } else if (brownoutState && brownoutState.state === 'warn') {
      alpha = clamp(alpha + 0.02 + 0.02 * Math.abs(Math.sin(game.time * 14)), 0.12, 0.96);
    }
    lc.fillStyle = `rgba(${theme.darkColor[0]},${theme.darkColor[1]},${theme.darkColor[2]},${alpha})`;
    lc.fillRect(0, 0, w, h);
    lc.globalCompositeOperation = 'destination-out';
    const toScreen = (wx, wy) => ({
      x: (wx - camX) * z + w / 2,
      y: (wy - camY) * z + h / 2,
    });
    const cutLight = (wx, wy, rWorld, strength = 1) => {
      const p = toScreen(wx, wy);
      const r = rWorld * z;
      if (p.x + r < 0 || p.x - r > w || p.y + r < 0 || p.y - r > h) return;
      const g = lc.createRadialGradient(p.x, p.y, r * 0.08, p.x, p.y, r);
      g.addColorStop(0, `rgba(0,0,0,${1 * strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${0.72 * strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(p.x, p.y, r, 0, Math.PI * 2);
      lc.fill();
    };

    // Lamps (static lights, with platform/emergency tube flicker)
    if (!blackout) {
      for (const lamp of this.map.lamps) {
        const lr = this.weatherLampRadius(lamp, game);
        if (Math.abs(lamp.x - camX) > w / z + lr || Math.abs(lamp.y - camY) > h / z + lr) continue;
        const bf = this.brownoutLampFactor(game, lamp);
        if (bf <= 0.03) continue;
        const pulse = this.lampPulse(lamp, game.time) * (0.55 + 0.45 * bf);
        if (lamp.flicker) {
          cutLight(
            lamp.x,
            lamp.y,
            lr * (0.78 + pulse * 0.28) * (0.7 + 0.3 * bf),
            (0.32 + pulse * 0.68) * (0.35 + 0.65 * bf)
          );
        } else {
          cutLight(lamp.x, lamp.y, lr * pulse * (0.72 + 0.28 * bf), 0.9 * (0.35 + 0.65 * bf));
        }
      }
    }
    if (brownoutState && brownoutState.state !== 'idle') {
      const gen = game.map.props?.find((p) => p.type === 'generator');
      if (gen) {
        const bp = 0.35 + 0.65 * Math.abs(Math.sin(game.time * (brownoutState.state === 'warn' ? 11 : 21)));
        cutLight(gen.px + gen.pw / 2, gen.py + gen.ph / 2, 160, 0.35 + 0.55 * bp);
      }
    }

    // Players & survivors
    const focus = game.getCameraTarget();
    for (const hmn of game.humans) {
      if (!hmn.alive) {
        if (hmn.status === 'bleeding') cutLight(hmn.x, hmn.y, 135, 0.55);
        continue;
      }
      if (hmn.isPlayer) {
        cutLight(hmn.x, hmn.y, 265, 1);
        // flashlight cone cut
        const p = toScreen(hmn.x, hmn.y);
        const r = 520 * z;
        const ang = hmn.aimAngle;
        const spread = 0.42;
        const grad = lc.createRadialGradient(p.x, p.y, 20 * z, p.x, p.y, r);
        grad.addColorStop(0, 'rgba(0,0,0,0.85)');
        grad.addColorStop(0.6, 'rgba(0,0,0,0.4)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        lc.fillStyle = grad;
        lc.beginPath();
        lc.moveTo(p.x, p.y);
        lc.arc(p.x, p.y, r, ang - spread, ang + spread);
        lc.closePath();
        lc.fill();
      } else {
        cutLight(hmn.x, hmn.y, 130, 0.55);
      }
    }
    const pz = game.zombiePlayer;
    if (pz && !pz.dead) {
      cutLight(pz.x, pz.y, 265, 1);
      const p = toScreen(pz.x, pz.y);
      const r = 520 * z;
      const ang = pz.angle || 0;
      const spread = 0.42;
      const grad = lc.createRadialGradient(p.x, p.y, 20 * z, p.x, p.y, r);
      grad.addColorStop(0, 'rgba(0,0,0,0.85)');
      grad.addColorStop(0.6, 'rgba(0,0,0,0.4)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = grad;
      lc.beginPath();
      lc.moveTo(p.x, p.y);
      lc.arc(p.x, p.y, r, ang - spread, ang + spread);
      lc.closePath();
      lc.fill();
    }
    // Turret small light
    for (const t of game.turrets) cutLight(t.x, t.y, 90, 0.4);
    // Armed bear traps glint faintly in the dark
    for (const tr of game.traps || []) {
      cutLight(tr.x, tr.y, tr.armed ? 68 : 42, tr.armed ? 0.32 : 0.16);
    }
    // Supply Runner backpack lights up the ground faintly
    for (const sr of game.zombies) {
      if (sr.dead || !sr.def?.supplyRunner) continue;
      const srPulse = 0.5 + 0.5 * Math.sin(game.time * 5 + sr.seed);
      cutLight(sr.x, sr.y, 96, 0.34 + srPulse * 0.28);
    }
    // Screamers pulse rose in the dark, brighter while winding up a shriek
    for (const sc of game.zombies) {
      if (sc.dead || !sc.def?.screamer) continue;
      const scPulse = 0.5 + 0.5 * Math.sin(game.time * 6 + sc.seed);
      const charging = sc.windup > 0 && sc.windupType === 'shriek';
      cutLight(sc.x, sc.y, charging ? 165 : 92, (charging ? 0.55 : 0.3) + scPulse * 0.25);
    }
    // Brutes loom with a faint ember glow
    for (const bz of game.zombies) {
      if (bz.dead || !bz.def?.brute) continue;
      const bPulse = 0.5 + 0.5 * Math.sin(game.time * 4 + bz.seed);
      cutLight(bz.x, bz.y, 78, 0.2 + bPulse * 0.16);
    }
    // Elite affix auras glow faintly in the dark
    for (const ez of game.zombies) {
      if (ez.dead || !ez.eliteDef) continue;
      const ezPulse = 0.5 + 0.5 * Math.sin(game.time * 4.6 + ez.seed);
      cutLight(ez.x, ez.y, 86, 0.25 + ezPulse * 0.2);
    }
    // Dropped supply bundles glow in the dark
    for (const pk of game.pickups || []) {
      if (pk.type === 'supply_pack') cutLight(pk.x, pk.y, 128, 0.85);
    }
    // Extraction zone beacon during Endless intermissions
    if (game.extraction?.available && game.phase === 'intermission' && !game.roundOver) {
      const ez = game.extraction.zone || game.map.playerSpawn;
      const ep = 0.5 + 0.5 * Math.sin(game.time * 5);
      cutLight(ez.x, ez.y, 175, 0.42 + ep * 0.3);
    }
    // Lit fuel barrel fuses flash in the dark
    for (const b of game.barrels || []) {
      if (b.state !== 'fusing') continue;
      cutLight(b.x, b.y, 108, 0.6 + 0.35 * Math.abs(Math.sin(game.time * 30)));
    }
    // Burning Molotov fire patches light the ground
    for (const fp of game.firePatches || []) {
      const k = clamp(fp.life / Math.max(0.1, fp.maxLife || 4.5), 0, 1);
      const flick = 0.72 + 0.28 * Math.sin(game.time * 11 + fp.seed);
      cutLight(fp.x, fp.y, fp.radius * 3 * (0.72 + 0.28 * k), 0.28 + 0.62 * flick * k);
    }
    // Flamethrower cones light the corridor ahead
    for (const fc of game.flameCones || []) {
      cutLight(
        fc.x + Math.cos(fc.angle) * fc.range * 0.45,
        fc.y + Math.sin(fc.angle) * fc.range * 0.45,
        fc.range * 0.9,
        0.7
      );
    }
    // Storm strike warning circles and impact flashes
    for (const w of game.stormStrikeWarnings || []) {
      const delay = Math.max(0.05, w.delay || 1.7);
      const progress = clamp(1 - (w.time || 0) / delay, 0, 1);
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(game.time * (9 + progress * 14) + (w.seed || 0)));
      cutLight(w.x, w.y, w.radius * 2.2 * (0.8 + 0.25 * pulse), 0.25 + 0.5 * pulse + progress * 0.15);
    }
    for (const fx of game.stormStrikeFlashes || []) {
      const k = clamp(fx.life / Math.max(0.05, fx.maxLife || 0.44), 0, 1);
      cutLight(fx.x, fx.y, fx.radius * 4.8 * (0.6 + 0.4 * k), 0.9 * k);
    }
    // Crate glow
    cutLight(game.map.crate.x, game.map.crate.y, 120, 0.5);
    // Emergency airdrop glow
    if (game.airdrop && game.airdrop.zone && game.airdrop.state !== 'idle') {
      const ad = game.airdrop;
      const adPulse = 0.65 + 0.35 * Math.abs(Math.sin(game.time * 5.5));
      cutLight(ad.zone.x, ad.zone.y, ad.state === 'landed' ? 185 : 165, ad.state === 'landed' ? 0.85 : adPulse * 0.75);
    }

    // Dynamic lights (muzzle flashes, explosions, fire)
    for (const l of game.lights) {
      const k = clamp(l.life / l.maxLife, 0, 1);
      cutLight(l.x, l.y, l.r * (0.6 + 0.4 * k), k);
    }
    // Bullet tracers barely cut darkness
    for (const b of game.bullets) {
      if (b.isProjectile) continue;
      cutLight(b.x, b.y, 36, 0.5);
    }

    // Harbor crane warning strobes cut the dark while the alarm is active
    const craneCfg = game.map.crane;
    const craneState = game.crane;
    if (craneCfg && craneState && craneState.state !== 'idle') {
      const lane = game.map.lane;
      const syA = lane ? lane.y * TILE - 8 : craneCfg.startY * TILE;
      const syB = lane ? (lane.y + lane.h) * TILE + 8 : (craneCfg.endY + (craneCfg.h || 2)) * TILE;
      const sxL = craneCfg.x * TILE - 18;
      const sxR = (craneCfg.x + craneCfg.w) * TILE + 18;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(game.time * (craneState.state === 'warn' ? 13 : 18)));
      cutLight(sxL, syA, 200, pulse);
      cutLight(sxR, syB, 200, pulse);
      cutLight(sxR, syA, 200, 1 - pulse * 0.6);
      cutLight(sxL, syB, 200, 1 - pulse * 0.6);
      if (craneState.state === 'swing') {
        cutLight(
          (craneCfg.x + craneCfg.w / 2) * TILE,
          craneState.y + ((craneCfg.h || 2) * TILE) / 2,
          185,
          0.85
        );
      }
    }

    // Cargo ship hook warning lights cut the dark while the alarm is active
    const hookCfg = game.map.hook || game.map.cargoHook;
    const hookState = game.hook || game.cargoHook;
    if (hookCfg && hookState && hookState.state !== 'idle') {
      const lane = game.map.lane;
      const syA = lane ? lane.y * TILE - 8 : Math.min(hookCfg.startY, hookCfg.endY) * TILE;
      const syB = lane ? (lane.y + lane.h) * TILE + 8 : (Math.max(hookCfg.startY, hookCfg.endY) + (hookCfg.h || 2)) * TILE;
      const sxL = hookCfg.x * TILE - 18;
      const sxR = (hookCfg.x + hookCfg.w) * TILE + 18;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(game.time * (hookState.state === 'warn' ? 13 : 18)));
      cutLight(sxL, syA, 200, pulse);
      cutLight(sxR, syB, 200, pulse);
      cutLight(sxR, syA, 200, 1 - pulse * 0.6);
      cutLight(sxL, syB, 200, 1 - pulse * 0.6);
      if (hookState.state === 'swing') {
        cutLight(
          (hookCfg.x + hookCfg.w / 2) * TILE,
          hookState.y + ((hookCfg.h || 2) * TILE) / 2,
          185,
          0.85
        );
      }
    }

    // Amusement park coaster warning bells and runaway car headlights
    const coasterCfg = game.map.coaster || game.map.coasterTrack;
    const coasterState = game.coaster || game.coasterTrack;
    if (coasterCfg && coasterState && coasterState.state !== 'idle') {
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(game.time * (coasterState.state === 'warn' ? 13 : 18)));
      const pts = (coasterState.path || []).slice(0, -1);
      for (const p of pts) cutLight(p.x, p.y, 175, pulse * 0.85);
      if (coasterState.state === 'run' && game.coasterPoint) {
        const pos = game.coasterPoint(coasterState.dist);
        if (pos) cutLight(pos.x, pos.y, 210, 0.95);
      }
    }

    // Rooftop skylight warning lamps flicker around the marked fall zone
    const skylightCfg = game.map.skylight;
    const skylightState = game.skylight;
    if (skylightCfg && skylightState && skylightState.state !== 'idle') {
      const zone = skylightState.zone || skylightCfg.zones?.[(skylightState.zoneIndex >= 0 ? skylightState.zoneIndex : 0) % skylightCfg.zones.length];
      if (zone) {
        const zx0 = zone.x * TILE;
        const zy0 = zone.y * TILE;
        const zx1 = (zone.x + zone.w) * TILE;
        const zy1 = (zone.y + zone.h) * TILE;
        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(game.time * (skylightState.state === 'warn' ? 13 : 20)));
        cutLight(zx0 + 8, zy0 + 8, 195, pulse);
        cutLight(zx1 - 8, zy0 + 8, 195, 1 - pulse * 0.6);
        cutLight(zx0 + 8, zy1 - 8, 195, 1 - pulse * 0.6);
        cutLight(zx1 - 8, zy1 - 8, 195, pulse);
        cutLight((zx0 + zx1) / 2, (zy0 + zy1) / 2, Math.max(190, Math.max(zx1 - zx0, zy1 - zy0) * 1.05), skylightState.state === 'collapse' ? 0.95 : 0.55);
      }
    }

    // Composite lighting on top
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.lightCanvas, 0, 0, this.canvas.width, this.canvas.height);
  }

  drawGlows(ctx, game, camX, camY, sx, sy) {
    const w = this.cssW;
    const h = this.cssH;
    const z = this.zoom;
    const toScreen = (wx, wy) => ({ x: (wx - camX) * z + w / 2, y: (wy - camY) * z + h / 2 });
    const blackout = game.isBlackoutActive ? game.isBlackoutActive() : false;
    const weather = game.weather || null;
    const wet = clamp(weather?.wet || 0, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const lamp of this.map.lamps) {
      if (blackout) continue;
      const lr = this.weatherLampRadius(lamp, game);
      if (Math.abs(lamp.x - camX) > w / z + lr || Math.abs(lamp.y - camY) > h / z + lr) continue;
      const bf = this.brownoutLampFactor(game, lamp);
      if (bf <= 0.03) continue;
      const pulse = this.lampPulse(lamp, game.time);
      const strength = (lamp.flicker ? 0.2 + pulse * 0.95 : 0.9) * (0.35 + 0.65 * bf);
      const p = toScreen(lamp.x, lamp.y);
      const r = lr * z * 0.82 * (lamp.flicker ? 0.84 + pulse * 0.2 : 1) * (0.68 + 0.32 * bf);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, this.rgba(lamp.color, 0.16 * strength));
      g.addColorStop(0.5, this.rgba(lamp.color, 0.05 * strength));
      g.addColorStop(1, this.rgba(lamp.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const brownoutGlow = game.brownout || game.generatorBrownout;
    if (brownoutGlow && brownoutGlow.state !== 'idle') {
      const gen = game.map.props?.find((p) => p.type === 'generator');
      if (gen) {
        const bp = 0.3 + 0.7 * Math.abs(Math.sin(game.time * (brownoutGlow.state === 'warn' ? 11 : 21)));
        const p = toScreen(gen.px + gen.pw / 2, gen.py + gen.ph / 2);
        const rr = 70 + bp * 80;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g.addColorStop(0, `rgba(255, 180, 90, ${0.5 * bp})`);
        g.addColorStop(0.5, `rgba(255, 140, 70, ${0.18 * bp})`);
        g.addColorStop(1, 'rgba(255, 130, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const coasterGlowCfg = game.map.coaster || game.map.coasterTrack;
    const coasterGlow = game.coaster || game.coasterTrack;
    if (coasterGlowCfg && coasterGlow && coasterGlow.state !== 'idle') {
      const pulseSpeed = coasterGlow.state === 'warn' ? 13 : 18;
      const pts = (coasterGlow.path || []).slice(0, -1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p0 of pts) {
        const pulse = 0.28 + 0.72 * Math.abs(Math.sin(game.time * pulseSpeed));
        const p = toScreen(p0.x, p0.y);
        if (p.x < -90 || p.x > w + 90 || p.y < -90 || p.y > h + 90) continue;
        const rr = 46 + pulse * 48;
        const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g2.addColorStop(0, `rgba(255, 190, 90, ${0.62 * pulse})`);
        g2.addColorStop(0.45, `rgba(255, 130, 55, ${0.24 * pulse})`);
        g2.addColorStop(1, 'rgba(255, 115, 45, 0)');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
      }
      if (coasterGlow.state === 'run' && game.coasterPoint) {
        const pos = game.coasterPoint(coasterGlow.dist);
        if (pos) {
          const p = toScreen(pos.x, pos.y);
          const rr = 130 * z;
          const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
          g2.addColorStop(0, 'rgba(255, 225, 170, 0.32)');
          g2.addColorStop(0.5, 'rgba(255, 185, 105, 0.12)');
          g2.addColorStop(1, 'rgba(255, 170, 80, 0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    if (wet > 0 && !blackout) {
      for (const lamp of this.map.lamps) {
        const lr = this.weatherLampRadius(lamp, game);
        if (Math.abs(lamp.x - camX) > w / z + lr || Math.abs(lamp.y - camY) > h / z + lr) continue;
        const pulse = this.lampPulse(lamp, game.time);
        const p = toScreen(lamp.x, lamp.y);
        const rx = lr * z * 0.3;
        const ryRadius = lr * z * 0.52;
        const cy = p.y + lr * z * 0.22;
        const g = ctx.createRadialGradient(p.x, cy, 0, p.x, cy, Math.max(rx, ryRadius));
        g.addColorStop(0, this.rgba(lamp.color, 0.1 * wet * (lamp.flicker ? 0.3 + pulse * 0.7 : 1)));
        g.addColorStop(1, this.rgba(lamp.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(p.x, cy, rx, ryRadius, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const l of game.lights) {
      const k = clamp(l.life / l.maxLife, 0, 1);
      const p = toScreen(l.x, l.y);
      const r = l.r * z * (0.6 + 0.4 * k);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, this.rgba(l.color || '#ffd080', 0.55 * k));
      g.addColorStop(0.4, this.rgba(l.color || '#ffd080', 0.2 * k));
      g.addColorStop(1, this.rgba(l.color || '#ffd080', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const b of game.barrels || []) {
      if (b.state !== 'fusing') continue;
      const p = toScreen(b.x, b.y);
      const blink = 0.45 + 0.55 * Math.abs(Math.sin(game.time * 32));
      const progress = clamp(1 - b.fuse / (b.fuseMax || 1), 0, 1);
      const rr = (40 + progress * 26) * z;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, `rgba(255,190,110,${0.55 * blink})`);
      g.addColorStop(0.5, `rgba(255,130,55,${0.22 * blink})`);
      g.addColorStop(1, 'rgba(255,120,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const fp of game.firePatches || []) {
      const fade = clamp(fp.life / 0.8, 0, 1);
      const p = toScreen(fp.x, fp.y);
      const flick = 0.7 + 0.3 * Math.sin(game.time * 11 + fp.seed);
      const rr = fp.radius * 2.2 * z;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, `rgba(255,150,60,${0.32 * flick * fade})`);
      g.addColorStop(0.5, `rgba(255,100,35,${0.12 * flick * fade})`);
      g.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const sr of game.zombies) {
      if (sr.dead || !sr.def?.supplyRunner) continue;
      const p = toScreen(sr.x, sr.y);
      if (p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80) continue;
      const pulse = 0.65 + 0.35 * Math.sin(game.time * 5 + sr.seed);
      const rr = (38 + pulse * 8) * z;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, `rgba(255,220,115,${0.3 * pulse})`);
      g.addColorStop(0.5, `rgba(255,180,70,${0.12 * pulse})`);
      g.addColorStop(1, 'rgba(255,165,55,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const ez of game.zombies) {
      if (ez.dead || !ez.eliteDef) continue;
      const p = toScreen(ez.x, ez.y);
      if (p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80) continue;
      const pulse = 0.6 + 0.4 * Math.sin(game.time * 4.6 + ez.seed);
      const rr = (36 + pulse * 9) * z;
      const col = ez.eliteDef.color || '#f0b541';
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, this.rgba(col, 0.26 * pulse));
      g.addColorStop(0.5, this.rgba(col, 0.12 * pulse));
      g.addColorStop(1, this.rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pk of game.pickups || []) {
      if (pk.type !== 'supply_pack') continue;
      const p = toScreen(pk.x, pk.y);
      if (p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80) continue;
      const pulse = 0.65 + 0.35 * Math.sin(game.time * 5 + pk.seed);
      const rr = (42 + pulse * 8) * z;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, `rgba(255,225,125,${0.42 * pulse})`);
      g.addColorStop(0.5, `rgba(255,185,75,${0.16 * pulse})`);
      g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    if (game.extraction?.available && game.phase === 'intermission' && !game.roundOver) {
      const ez = game.extraction.zone || game.map.playerSpawn;
      const p = toScreen(ez.x, ez.y);
      if (p.x > -120 && p.x < w + 120 && p.y > -120 && p.y < h + 120) {
        const pulse = 0.55 + 0.45 * Math.sin(game.time * 5);
        const rr = (112 + pulse * 12) * z;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g.addColorStop(0, `rgba(150,255,190,${0.2 * pulse})`);
        g.addColorStop(0.45, `rgba(255,214,120,${0.14 * pulse})`);
        g.addColorStop(1, 'rgba(120,255,170,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const w of game.stormStrikeWarnings || []) {
      const delay = Math.max(0.05, w.delay || 1.7);
      const progress = clamp(1 - (w.time || 0) / delay, 0, 1);
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(game.time * (9 + progress * 14) + (w.seed || 0)));
      const p = toScreen(w.x, w.y);
      const rr = w.radius * 2.1 * z;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, `rgba(150,205,255,${(0.12 + 0.14 * pulse + 0.08 * progress)})`);
      g.addColorStop(0.55, `rgba(100,160,255,${0.06 + 0.1 * pulse})`);
      g.addColorStop(1, 'rgba(80,130,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const fx of game.stormStrikeFlashes || []) {
      const k = clamp(fx.life / Math.max(0.05, fx.maxLife || 0.44), 0, 1);
      const p = toScreen(fx.x, fx.y);
      const rr = fx.radius * 3.4 * z;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      g.addColorStop(0, `rgba(225,242,255,${0.55 * k})`);
      g.addColorStop(0.45, `rgba(150,205,255,${0.24 * k})`);
      g.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subway train warning strobes
    const tcfg = game.map.train;
    const tstate = game.train;
    if (tcfg && tstate && (tstate.state === 'warn' || tstate.state === 'pass')) {
      const ty0 = tcfg.y * TILE;
      const ty1 = (tcfg.y + tcfg.h) * TILE;
      const midY = (ty0 + ty1) / 2;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(game.time * (tstate.state === 'warn' ? 12 : 17)));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let wx = 40; wx < game.map.pxW; wx += 120) {
        for (const wy of [ty0 - 10, ty1 + 10]) {
          const p = toScreen(wx, wy);
          if (p.x < -50 || p.x > w + 50 || p.y < -50 || p.y > h + 50) continue;
          const rr = 24 + pulse * 20;
          const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
          g2.addColorStop(0, `rgba(255,110,70,${0.5 * pulse})`);
          g2.addColorStop(0.5, `rgba(255,160,60,${0.2 * pulse})`);
          g2.addColorStop(1, 'rgba(255,120,50,0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (const bx of [44, game.map.pxW - 44]) {
        const p = toScreen(bx, midY);
        const rr = 34 + pulse * 28;
        const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g2.addColorStop(0, `rgba(255,70,50,${0.78 * pulse})`);
        g2.addColorStop(1, 'rgba(255,70,50,0)');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Harbor gantry crane warning strobes and work light
    const craneCfg = game.map.crane;
    const craneState = game.crane;
    if (craneCfg && craneState) {
      const lane = game.map.lane;
      const laneTop = (lane ? lane.y : craneCfg.startY) * TILE;
      const laneBot = (lane ? lane.y + lane.h : craneCfg.endY + (craneCfg.h || 2)) * TILE;
      const leftX = craneCfg.x * TILE - 18;
      const rightX = (craneCfg.x + craneCfg.w) * TILE + 18;
      const active = craneState.state === 'warn' || craneState.state === 'swing';
      if (active) {
        const pulseSpeed = craneState.state === 'warn' ? 13 : 18;
        const spots = [
          { x: leftX, y: laneTop - 10, phase: 0 },
          { x: rightX, y: laneTop - 10, phase: Math.PI },
          { x: leftX, y: laneBot + 10, phase: Math.PI },
          { x: rightX, y: laneBot + 10, phase: 0 },
        ];
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of spots) {
          const pulse = 0.28 + 0.72 * Math.abs(Math.sin(game.time * pulseSpeed + s.phase));
          const p = toScreen(s.x, s.y);
          if (p.x < -90 || p.x > w + 90 || p.y < -90 || p.y > h + 90) continue;
          const rr = 46 + pulse * 48;
          const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
          g2.addColorStop(0, `rgba(255, 190, 90, ${0.62 * pulse})`);
          g2.addColorStop(0.45, `rgba(255, 130, 55, ${0.24 * pulse})`);
          g2.addColorStop(1, 'rgba(255, 115, 45, 0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
        }
        // sweeping amber warning beams across the lane
        const sweep = Math.abs(Math.sin(game.time * (pulseSpeed * 0.5)));
        const midY = (laneTop + laneBot) / 2;
        for (const [bx, dir] of [
          [leftX, 1],
          [rightX, -1],
        ]) {
          const p = toScreen(bx, midY);
          const beamR = (laneBot - laneTop) * 0.9 * z;
          const g2 = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, beamR + 60);
          g2.addColorStop(0, `rgba(255, 170, 80, ${0.16 + sweep * 0.16})`);
          g2.addColorStop(1, 'rgba(255, 150, 60, 0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.arc(p.x, p.y, beamR + 60, dir > 0 ? -0.5 : Math.PI - 0.5, dir > 0 ? 0.5 : Math.PI + 0.5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      if (craneState.state === 'swing') {
        const p = toScreen(
          (craneCfg.x + craneCfg.w / 2) * TILE,
          craneState.y + ((craneCfg.h || 2) * TILE) / 2
        );
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rr = 130 * z;
        const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g2.addColorStop(0, 'rgba(255, 215, 150, 0.28)');
        g2.addColorStop(0.5, 'rgba(255, 180, 100, 0.1)');
        g2.addColorStop(1, 'rgba(255, 170, 80, 0)');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Cargo ship hook warning strobes and work light
    const hookCfg2 = game.map.hook || game.map.cargoHook;
    const hookState2 = game.hook || game.cargoHook;
    if (hookCfg2 && hookState2) {
      const lane = game.map.lane;
      const laneTop = (lane ? lane.y : Math.min(hookCfg2.startY, hookCfg2.endY)) * TILE;
      const laneBot = (lane ? lane.y + lane.h : Math.max(hookCfg2.startY, hookCfg2.endY) + (hookCfg2.h || 2)) * TILE;
      const leftX = hookCfg2.x * TILE - 18;
      const rightX = (hookCfg2.x + hookCfg2.w) * TILE + 18;
      const active = hookState2.state === 'warn' || hookState2.state === 'swing';
      if (active) {
        const pulseSpeed = hookState2.state === 'warn' ? 13 : 18;
        const spots = [
          { x: leftX, y: laneTop - 10, phase: 0 },
          { x: rightX, y: laneTop - 10, phase: Math.PI },
          { x: leftX, y: laneBot + 10, phase: Math.PI },
          { x: rightX, y: laneBot + 10, phase: 0 },
        ];
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sp of spots) {
          const pulse = 0.28 + 0.72 * Math.abs(Math.sin(game.time * pulseSpeed + sp.phase));
          const p = toScreen(sp.x, sp.y);
          if (p.x < -90 || p.x > w + 90 || p.y < -90 || p.y > h + 90) continue;
          const rr = 46 + pulse * 48;
          const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
          g2.addColorStop(0, `rgba(255, 190, 90, ${0.62 * pulse})`);
          g2.addColorStop(0.45, `rgba(255, 130, 55, ${0.24 * pulse})`);
          g2.addColorStop(1, 'rgba(255, 115, 45, 0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (hookState2.state === 'swing') {
        const p = toScreen((hookCfg2.x + hookCfg2.w / 2) * TILE, hookState2.y + ((hookCfg2.h || 2) * TILE) / 2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rr = 130 * z;
        const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g2.addColorStop(0, 'rgba(255, 215, 150, 0.28)');
        g2.addColorStop(0.5, 'rgba(255, 180, 100, 0.1)');
        g2.addColorStop(1, 'rgba(255, 170, 80, 0)');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Rooftop skylight warning beacons and collapse flash
    const skylightCfg = game.map.skylight;
    const skylightState = game.skylight;
    if (skylightCfg && skylightState && skylightState.state !== 'idle') {
      const zone = skylightState.zone || skylightCfg.zones?.[(skylightState.zoneIndex >= 0 ? skylightState.zoneIndex : 0) % skylightCfg.zones.length];
      if (zone) {
        const zx0 = zone.x * TILE;
        const zy0 = zone.y * TILE;
        const zx1 = (zone.x + zone.w) * TILE;
        const zy1 = (zone.y + zone.h) * TILE;
        const pulseSpeed = skylightState.state === 'warn' ? 13 : 20;
        const spots = [
          { x: zx0 + 8, y: zy0 + 8, phase: 0 },
          { x: zx1 - 8, y: zy0 + 8, phase: Math.PI },
          { x: zx0 + 8, y: zy1 - 8, phase: Math.PI },
          { x: zx1 - 8, y: zy1 - 8, phase: 0 },
        ];
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of spots) {
          const pulse = 0.28 + 0.72 * Math.abs(Math.sin(game.time * pulseSpeed + s.phase));
          const p = toScreen(s.x, s.y);
          if (p.x < -90 || p.x > w + 90 || p.y < -90 || p.y > h + 90) continue;
          const rr = 44 + pulse * 46;
          const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
          g2.addColorStop(0, `rgba(255, 198, 105, ${0.62 * pulse})`);
          g2.addColorStop(0.45, `rgba(255, 150, 70, ${0.24 * pulse})`);
          g2.addColorStop(1, 'rgba(255, 140, 60, 0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
        }
        if (skylightState.state === 'collapse') {
          const p = toScreen((zx0 + zx1) / 2, (zy0 + zy1) / 2);
          const rr = Math.max(zx1 - zx0, zy1 - zy0) * 0.9 * z;
          const g2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
          g2.addColorStop(0, 'rgba(230, 246, 255, 0.42)');
          g2.addColorStop(0.55, 'rgba(160, 215, 255, 0.16)');
          g2.addColorStop(1, 'rgba(130, 195, 255, 0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Player flashlight subtle additive cones
    const isZombieMode = game.mode === 'zombie';
    const cones = [];
    if (isZombieMode) {
      const target = game.getCameraTarget();
      if (target && target.isPlayerZombie && !target.dead) {
        cones.push({ x: target.x, y: target.y, ang: target.angle || 0, tint: '255,226,180' });
      }
    } else {
      for (const pl of game.players || (game.player ? [game.player] : [])) {
        if (!pl.alive) continue;
        cones.push({ x: pl.x, y: pl.y, ang: pl.aimAngle, tint: pl.playerIndex === 1 ? '170,232,250' : '255,226,180' });
      }
    }
    for (const cone of cones) {
      const p = toScreen(cone.x, cone.y);
      const ang = cone.ang;
      const r = 430 * z;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(p.x, p.y, 10 * z, p.x, p.y, r);
      g.addColorStop(0, `rgba(${cone.tint},0.08)`);
      g.addColorStop(0.6, `rgba(${cone.tint},0.035)`);
      g.addColorStop(1, `rgba(${cone.tint},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.arc(p.x, p.y, r, ang - 0.4, ang + 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  rgba(hex, a) {
    if (!hex) return `rgba(255,255,255,${a})`;
    if (hex[0] !== '#') return hex;
    let h = hex.slice(1);
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  drawWeather(ctx, game, dt) {
    const weather = game.weather || WEATHERS.clear;
    const kind = weather.id || 'clear';
    const w = this.cssW;
    const h = this.cssH;
    const t = game.time;
    const fogDensity = clamp(weather.fogDensity || 0, 0, 1);
    const rain = Math.max(0, weather.rain || 0);
    const ash = Math.max(0, weather.ash || 0);
    const wet = clamp(weather.wet || 0, 0, 1);
    const snow = Math.max(0, weather.snow || 0);
    const frost = clamp(weather.frost || 0, 0, 1);
    const bloodMoon = clamp(weather.bloodMoon || 0, 0, 1);
    const sand = clamp(weather.sand || 0, 0, 1);
    const hail = clamp(weather.hail || 0, 0, 1);
    const flash = clamp(game.lightningFlash || 0, 0, 1);
    const gust = this.blizzardIntensity(game);
    const blizzard = game.blizzard || null;
    const bTime = blizzard && blizzard.visualTime != null ? blizzard.visualTime : t;
    const bDir = blizzard && blizzard.dir ? blizzard.dir : 1;
    const bSeed = blizzard && blizzard.seed != null ? blizzard.seed : 0;
    const dustWall = this.dustWallIntensity(game);
    const wallState = game.dustWall || null;
    const dTime = wallState && wallState.visualTime != null ? wallState.visualTime : t;
    const dDir = wallState && wallState.dir ? wallState.dir : 1;
    const dSeed = wallState && wallState.seed != null ? wallState.seed : 0;
    const hailBurst = this.hailBurstIntensity(game);
    const hailState = game.hailBurst || null;
    const hTime = hailState && hailState.visualTime != null ? hailState.visualTime : t;
    const hDir = hailState && hailState.dir ? hailState.dir : 1;
    const hSeed = hailState && hailState.seed != null ? hailState.seed : 0;
    const trRaw = game.weatherTransition;
    const transition = trRaw && (trRaw.time == null || Number(trRaw.time) > 0) ? trRaw : null;
    if (!fogDensity && !ash && !rain && !wet && !snow && !frost && !bloodMoon && !sand && !dustWall && !hail && !hailBurst && !gust && !(kind === 'storm' && flash > 0) && !transition) return;
    ctx.save();

    // Blood moon: crimson sky wash and drifting red embers
    if (bloodMoon > 0) {
      const sky = ctx.createRadialGradient(w * 0.5, h * 0.16, Math.min(w, h) * 0.08, w * 0.5, h * 0.46, Math.max(w, h) * 0.78);
      sky.addColorStop(0, `rgba(205, 38, 34, ${0.24 * bloodMoon})`);
      sky.addColorStop(0.55, `rgba(155, 22, 30, ${0.15 * bloodMoon})`);
      sky.addColorStop(1, `rgba(64, 8, 18, ${0.22 * bloodMoon})`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      const pulse = 0.75 + 0.25 * Math.sin(t * 0.8);
      const edge = ctx.createLinearGradient(0, 0, 0, h);
      edge.addColorStop(0, `rgba(210, 30, 34, ${0.16 * bloodMoon * pulse})`);
      edge.addColorStop(0.5, 'rgba(210, 30, 34, 0)');
      edge.addColorStop(1, `rgba(88, 10, 20, ${0.16 * bloodMoon})`);
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const count = Math.round(64 * bloodMoon);
      for (let i = 0; i < count; i++) {
        const rise = 18 + (i % 5) * 9;
        const sway = Math.sin(t * 0.7 + i * 1.7) * 24 + Math.sin(t * 0.23 + i * 0.6) * 12;
        const x = ((i * 73.1 + sway + t * (10 + (i % 4) * 5)) % (w + 80) + (w + 80)) % (w + 80) - 40;
        const y = (((i * 109.3 - t * rise + (i % 11) * 31) % (h + 60)) + (h + 60)) % (h + 60) - 30;
        const flicker = 0.55 + 0.45 * Math.sin(t * (2.1 + (i % 3) * 0.4) + i * 2.3);
        const radius = 1 + (i % 4) * 0.7;
        const g = ctx.createRadialGradient(x, y, 0, x, y, radius * 4.5);
        g.addColorStop(0, `rgba(255, 96, 62, ${(0.32 + 0.3 * flicker) * bloodMoon})`);
        g.addColorStop(0.45, `rgba(255, 48, 36, ${(0.14 + 0.12 * flicker) * bloodMoon})`);
        g.addColorStop(1, 'rgba(255, 40, 30, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, radius * 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 150, 110, ${(0.5 + 0.4 * flicker) * bloodMoon})`;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Fog density: rolling fog banks that thicken with density
    if (fogDensity > 0) {
      const bands = 4 + Math.round(fogDensity * 4);
      for (let i = 0; i < bands; i++) {
        const cy = ((i + 0.5) / bands) * h + Math.sin(t * 0.11 + i * 2.3) * 26;
        const drift = Math.sin(t * 0.07 + i * 1.7) * w * 0.16;
        const g = ctx.createLinearGradient(0, cy - 82, 0, cy + 82);
        g.addColorStop(0, 'rgba(150,180,195,0)');
        g.addColorStop(0.5, `rgba(150,180,195,${0.035 + fogDensity * 0.08})`);
        g.addColorStop(1, 'rgba(150,180,195,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-w * 0.2 + drift, cy - 82, w * 1.4, 164);
      }
      if (kind === 'fog') {
        const count = 16 + Math.round(fogDensity * 14);
        for (let i = 0; i < count; i++) {
          const x = ((i * 91.7 + t * (10 + (i % 3) * 4)) % (w + 120) + (w + 120)) % (w + 120) - 60;
          const y = ((i * 57.3 + Math.sin(t * 0.25 + i) * 26) % (h + 60) + (h + 60)) % (h + 60) - 30;
          ctx.fillStyle = `rgba(190,210,220,${0.04 + fogDensity * 0.04})`;
          ctx.beginPath();
          ctx.arc(x, y, 24 + (i % 3) * 10, 0, Math.PI * 2);
          ctx.fill();
        }
        const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.72);
        edge.addColorStop(0, 'rgba(170,190,200,0)');
        edge.addColorStop(1, `rgba(170,190,200,${0.14 + fogDensity * 0.12})`);
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // Ash streaks and drifting embers
    if (ash > 0) {
      const count = Math.round(52 * ash);
      for (let i = 0; i < count; i++) {
        const x = ((i * 71.3 + Math.sin(t * 0.4 + i) * 30 + t * (14 + (i % 3) * 7)) % w + w) % w;
        const y = ((i * 113.7 + t * (24 + (i % 4) * 9)) % h + h) % h;
        if (i % 5 === 0) {
          ctx.strokeStyle = 'rgba(210,210,204,0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 5, y + 13);
          ctx.stroke();
        } else {
          ctx.fillStyle = i % 4 === 0 ? 'rgba(255,170,90,0.4)' : 'rgba(205,205,200,0.18)';
          ctx.beginPath();
          ctx.arc(x, y, 1 + (i % 3) * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Rain streaks
    if (rain > 0) {
      const count = Math.round(96 * rain);
      ctx.strokeStyle = kind === 'storm' ? 'rgba(185,205,235,0.2)' : 'rgba(175,200,220,0.15)';
      ctx.lineWidth = 1;
      for (let i = 0; i < count; i++) {
        const seed = (i * 97.13) % 1;
        const x = ((seed * w + t * 190 + i * 53) % (w + 90)) - 45;
        const y = ((i * 137.5 + t * (520 + (i % 5) * 34) + (i % 7) * 21) % (h + 90)) - 45;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 7 - rain * 2, y + 18 + (i % 4) * 6);
        ctx.stroke();
      }
    }

    // Wet floor sheen and shimmering puddles
    if (wet > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const bands = 4;
      for (let i = 0; i < bands; i++) {
        const y = ((i + 0.5) / bands) * h + Math.sin(t * 0.35 + i * 1.9) * 18;
        const g = ctx.createLinearGradient(0, y - 72, 0, y + 72);
        g.addColorStop(0, 'rgba(140,180,220,0)');
        g.addColorStop(0.5, `rgba(140,180,220,${0.035 + wet * 0.05})`);
        g.addColorStop(1, 'rgba(140,180,220,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, y - 72, w, 144);
      }
      const glints = Math.round(16 + wet * 10);
      for (let i = 0; i < glints; i++) {
        const gx = ((i * 173.3 + t * (22 + (i % 3) * 10)) % (w + 80)) - 40;
        const gy = ((i * 97.7) % (h * 0.86)) + h * 0.07;
        const shimmer = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7);
        ctx.fillStyle = `rgba(170,210,240,${(0.07 + wet * 0.06) * shimmer})`;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 22 + (i % 4) * 8, 2.5 + (i % 3), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Frosty ground sheen
    if (frost > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const wash = ctx.createLinearGradient(0, 0, 0, h);
      wash.addColorStop(0, `rgba(185, 220, 250, ${0.022 + frost * 0.026})`);
      wash.addColorStop(0.55, `rgba(190, 225, 255, ${0.014 + frost * 0.02})`);
      wash.addColorStop(1, `rgba(180, 220, 250, ${0.065 + frost * 0.05})`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      const patches = Math.round(18 + frost * 12);
      for (let i = 0; i < patches; i++) {
        const gx = ((i * 173.3 + Math.sin(t * 0.12 + i * 1.3) * 22) % (w + 80) + (w + 80)) % (w + 80) - 40;
        const gy = ((i * 97.7) % (h * 0.88)) + h * 0.08;
        const shimmer = 0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.7);
        ctx.fillStyle = `rgba(205, 232, 255, ${(0.055 + frost * 0.07) * shimmer})`;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 22 + (i % 5) * 9, 2.4 + (i % 3) * 1.1, 0.16 * Math.sin(i * 2.1), 0, Math.PI * 2);
        ctx.fill();
      }
      const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.26, w / 2, h / 2, Math.max(w, h) * 0.72);
      edge.addColorStop(0, 'rgba(185, 220, 250, 0)');
      edge.addColorStop(1, `rgba(185, 220, 250, ${0.1 * frost})`);
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Sandstorm: dusty ochre tint and wind-blown grit
    if (sand > 0) {
      const tint = ctx.createLinearGradient(0, 0, w, h);
      tint.addColorStop(0, `rgba(208, 158, 82, ${0.12 * sand})`);
      tint.addColorStop(0.45, `rgba(176, 122, 58, ${0.08 * sand})`);
      tint.addColorStop(1, `rgba(92, 58, 24, ${0.16 * sand})`);
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, h);
      const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.24, w / 2, h / 2, Math.max(w, h) * 0.74);
      edge.addColorStop(0, 'rgba(190, 135, 66, 0)');
      edge.addColorStop(1, `rgba(140, 92, 38, ${0.16 * sand})`);
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      // low drifting dust haze bands
      for (let i = 0; i < 4; i++) {
        const cy = ((i + 0.5) / 4) * h + Math.sin(t * 0.21 + i * 1.7) * 30;
        const drift = ((t * (26 + i * 9) + i * 190) % (w + 320)) - 160;
        const g = ctx.createLinearGradient(drift, cy - 70, drift + 320, cy + 70);
        g.addColorStop(0, 'rgba(206, 156, 84, 0)');
        g.addColorStop(0.5, `rgba(206, 156, 84, ${0.035 + sand * 0.05})`);
        g.addColorStop(1, 'rgba(206, 156, 84, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(drift, cy - 70, 320, 140);
      }
      // wind-blown grit particles and streaks
      const count = Math.round(90 * sand);
      for (let i = 0; i < count; i++) {
        const speed = 150 + (i % 5) * 46;
        const lane = ((i * 47.3 + (i % 7) * 19) % (h + 40)) - 20;
        const wave = Math.sin(t * 1.3 + i * 0.7 + lane * 0.02) * 18;
        const x = ((i * 79.1 + t * speed + wave) % (w + 90) + (w + 90)) % (w + 90) - 45;
        const y = lane + Math.cos(t * 0.9 + i * 1.1) * 10;
        if (i % 4 === 0) {
          const len = 8 + (i % 5) * 4;
          ctx.strokeStyle = 'rgba(232, 194, 126, 0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - len, y + 2 + (i % 2));
          ctx.stroke();
        } else {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(244, 210, 148, 0.34)' : 'rgba(196, 150, 88, 0.26)';
          ctx.beginPath();
          ctx.arc(x, y, 0.8 + (i % 4) * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Sandstorm dust wall: heavy ochre curtain sweeping across and cutting visibility
    if (sand > 0 && dustWall > 0) {
      ctx.save();
      const veils = ctx.createLinearGradient(dDir > 0 ? 0 : w, 0, dDir > 0 ? w : 0, h);
      veils.addColorStop(0, `rgba(214, 165, 92, ${0.34 * dustWall})`);
      veils.addColorStop(0.45, `rgba(188, 136, 68, ${0.52 * dustWall})`);
      veils.addColorStop(1, `rgba(206, 156, 86, ${0.36 * dustWall})`);
      ctx.fillStyle = veils;
      ctx.fillRect(0, 0, w, h);
      const whiteout = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.08, w / 2, h / 2, Math.max(w, h) * 0.72);
      whiteout.addColorStop(0, `rgba(214, 166, 96, ${0.46 * dustWall})`);
      whiteout.addColorStop(0.6, `rgba(196, 144, 76, ${0.34 * dustWall})`);
      whiteout.addColorStop(1, `rgba(160, 110, 52, ${0.42 * dustWall})`);
      ctx.fillStyle = whiteout;
      ctx.fillRect(0, 0, w, h);
      // sweeping dust curtains
      for (let i = 0; i < 8; i++) {
        const phase = i * 1.7 + dSeed;
        const cx = ((i + 0.5) / 8) * w + Math.sin(dTime * 0.8 + phase) * w * 0.14 * dDir;
        const cy = ((i * 0.31 + 0.14) % 1) * h + Math.sin(dTime * 1.1 + phase * 1.3) * h * 0.16;
        const rx = 170 + (i % 4) * 64;
        const ry = 62 + (i % 3) * 26;
        const rot = (dDir > 0 ? 0.2 : -0.2) + Math.sin(dTime * 0.7 + phase) * 0.3;
        const shimmer = 0.72 + 0.28 * Math.sin(dTime * 1.9 + phase);
        ctx.fillStyle = `rgba(206, 156, 86, ${(0.16 + dustWall * 0.16) * shimmer})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(244, 208, 146, ${(0.16 + dustWall * 0.14) * shimmer})`;
        ctx.lineWidth = 16 + (i % 3) * 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 1.5);
        ctx.stroke();
      }
      // dense horizontal grit streaks blowing through the wall
      const gritCount = Math.round(150 * dustWall);
      for (let i = 0; i < gritCount; i++) {
        const lane = ((i * 41.7 + dSeed * 3.1) % (h + 100)) - 50;
        const wave = Math.sin(lane * 0.014 + dTime * 2.2 * dDir + i * 0.23) * 32;
        const flow = dTime * (300 + (i % 5) * 40) * dDir;
        const x = ((i * 83.7 + flow + wave) % (w + 160) + (w + 160)) % (w + 160) - 80;
        const y = lane + Math.cos(dTime * 1.2 + i * 0.6) * 12;
        const len = 14 + (i % 5) * 7 + dustWall * 16;
        ctx.strokeStyle = i % 4 === 0 ? `rgba(250, 224, 170, ${0.28 + dustWall * 0.28})` : `rgba(224, 178, 108, ${0.16 + dustWall * 0.24})`;
        ctx.lineWidth = i % 7 === 0 ? 2.2 : 1.15;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - dDir * len, y + Math.sin(i * 0.9 + dTime * 2.2) * 6 + 2 * dDir);
        ctx.stroke();
        if (i % 5 === 0) {
          ctx.fillStyle = `rgba(246, 214, 154, ${0.35 + 0.3 * dustWall})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.3 + (i % 3) * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Hailstorm: icy skies, icy glint bands and rattling hail pellets
    if (hail > 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, `rgba(150, 202, 242, ${0.18 * hail})`);
      sky.addColorStop(0.45, `rgba(108, 156, 196, ${0.09 * hail})`);
      sky.addColorStop(1, `rgba(52, 88, 122, ${0.16 * hail})`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      const icyEdge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.74);
      icyEdge.addColorStop(0, 'rgba(190, 228, 255, 0)');
      icyEdge.addColorStop(1, `rgba(164, 210, 246, ${0.2 * hail})`);
      ctx.fillStyle = icyEdge;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 5; i++) {
        const cy = ((i + 0.5) / 5) * h + Math.sin(t * 0.27 + i * 1.4) * 24;
        const g = ctx.createLinearGradient(0, cy - 48, 0, cy + 48);
        g.addColorStop(0, 'rgba(196, 228, 255, 0)');
        g.addColorStop(0.5, `rgba(196, 228, 255, ${0.025 + hail * 0.035})`);
        g.addColorStop(1, 'rgba(196, 228, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, cy - 48, w, 96);
      }
      // fast rattling hail pellets with bouncing ticks and rebounds
      const count = Math.round(112 * hail);
      for (let i = 0; i < count; i++) {
        const speed = 380 + (i % 5) * 78;
        const xBase = ((i * 89.7 + t * speed * 0.32 + Math.sin(t * 2.3 + i * 0.9) * 18) % (w + 100) + (w + 100)) % (w + 100) - 50;
        const fallRaw = (i * 53.3 + t * speed) % (h + 90);
        const bounce = Math.abs(Math.sin(t * (7.2 + (i % 4) * 1.5) + i * 1.7)) * 7;
        const y = fallRaw - 45 - bounce;
        const x = xBase - (h + 90 - fallRaw) * 0.08;
        if (i % 3 === 0) {
          ctx.strokeStyle = i % 6 === 0 ? 'rgba(232, 246, 255, 0.36)' : 'rgba(190, 222, 248, 0.24)';
          ctx.lineWidth = 1.1 + (i % 2) * 0.5;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 4, y + 12 + (i % 3) * 4);
          ctx.stroke();
        } else {
          ctx.fillStyle = i % 4 === 0 ? 'rgba(244, 252, 255, 0.78)' : 'rgba(206, 232, 252, 0.52)';
          ctx.beginPath();
          ctx.arc(x, y, 1.1 + (i % 4) * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        if (i % 7 === 0) {
          ctx.strokeStyle = 'rgba(214, 238, 255, 0.34)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x + 2, y + 4, 2.2 + (i % 2), -Math.PI * 0.15, Math.PI * 1.05);
          ctx.stroke();
        }
      }
      const rattleCount = Math.round(38 * hail);
      for (let i = 0; i < rattleCount; i++) {
        const rx = (((i * 127.3 + Math.sin(t * 1.2 + i) * 34 + t * 18) % (w + 60)) + (w + 60)) % (w + 60) - 30;
        const ry = (((i * 74.1 + Math.cos(t * 0.9 + i * 1.3) * 28) % (h + 60)) + (h + 60)) % (h + 60) - 30;
        const tick = Math.abs(Math.sin(t * (9 + (i % 4) * 2.2) + i * 2.3));
        if (tick > 0.52) {
          ctx.strokeStyle = `rgba(226, 244, 255, ${0.16 + 0.34 * (tick - 0.52)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(rx - 3, ry - 2);
          ctx.lineTo(rx, ry + 2);
          ctx.lineTo(rx + 3, ry - 2);
          ctx.stroke();
        }
      }
    }

    // Hailstorm burst: dense icy veil, hail curtains and fast rattling pellets
    if (hail > 0 && hailBurst > 0) {
      ctx.save();
      const veil = ctx.createLinearGradient(0, 0, w, h);
      veil.addColorStop(0, `rgba(170, 210, 244, ${0.34 * hailBurst})`);
      veil.addColorStop(0.45, `rgba(134, 178, 214, ${0.5 * hailBurst})`);
      veil.addColorStop(1, `rgba(90, 132, 170, ${0.38 * hailBurst})`);
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
      const whiteout = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.08, w / 2, h / 2, Math.max(w, h) * 0.72);
      whiteout.addColorStop(0, `rgba(206, 232, 255, ${0.44 * hailBurst})`);
      whiteout.addColorStop(0.6, `rgba(176, 212, 244, ${0.34 * hailBurst})`);
      whiteout.addColorStop(1, `rgba(130, 170, 206, ${0.42 * hailBurst})`);
      ctx.fillStyle = whiteout;
      ctx.fillRect(0, 0, w, h);
      // broad hail curtains sweeping with the wind
      for (let i = 0; i < 8; i++) {
        const phase = i * 1.6 + hSeed;
        const cx = ((i + 0.5) / 8) * w + Math.sin(hTime * 0.8 + phase) * w * 0.14 * hDir;
        const cy = ((i * 0.36 + 0.14) % 1) * h + Math.sin(hTime * 1.1 + phase * 1.2) * h * 0.16;
        const rx = 165 + (i % 4) * 58;
        const ry = 58 + (i % 3) * 24;
        const rot = (hDir > 0 ? 0.22 : -0.22) + Math.sin(hTime * 0.7 + phase) * 0.3;
        const shimmer = 0.72 + 0.28 * Math.sin(hTime * 2.0 + phase);
        ctx.fillStyle = `rgba(186, 220, 250, ${(0.15 + hailBurst * 0.16) * shimmer})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(226, 244, 255, ${(0.16 + hailBurst * 0.14) * shimmer})`;
        ctx.lineWidth = 15 + (i % 3) * 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 1.5);
        ctx.stroke();
      }
      // dense rattling hail streaks and pellets tearing across the screen
      const burstCount = Math.round(190 * hailBurst);
      for (let i = 0; i < burstCount; i++) {
        const lane = ((i * 43.7 + hSeed * 3.1) % (h + 140)) - 70;
        const speed = 520 + (i % 5) * 80;
        const x = ((i * 91.3 + hTime * speed * hDir + Math.sin(hTime * 3.1 + i * 0.7) * 26) % (w + 180) + (w + 180)) % (w + 180) - 90;
        const bounce = Math.abs(Math.sin(hTime * (8 + (i % 3) * 1.7) + i * 1.4)) * 8;
        const y = lane + bounce - 4;
        const len = 14 + (i % 5) * 8 + hailBurst * 20;
        if (i % 4 === 0) {
          ctx.strokeStyle = i % 8 === 0 ? `rgba(246, 253, 255, ${0.42 + 0.24 * hailBurst})` : `rgba(206, 236, 255, ${0.26 + 0.24 * hailBurst})`;
          ctx.lineWidth = i % 9 === 0 ? 2.3 : 1.3;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - hDir * len, y + 18 + (i % 4) * 6);
          ctx.stroke();
        }
        ctx.fillStyle = i % 3 === 0 ? `rgba(248, 253, 255, ${0.55 + 0.35 * hailBurst})` : `rgba(214, 238, 255, ${0.42 + 0.32 * hailBurst})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.4 + (i % 4) * 0.75, 0, Math.PI * 2);
        ctx.fill();
        if (i % 6 === 0) {
          ctx.strokeStyle = `rgba(230, 246, 255, ${0.36 + 0.3 * hailBurst})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(x + 2, y + 5, 2.8 + (i % 2), -Math.PI * 0.2, Math.PI * 1.05);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Blizzard gust whiteout veil and broad swirling snow curtains
    if (gust > 0) {
      ctx.save();
      const veil = ctx.createLinearGradient(0, 0, w, h);
      veil.addColorStop(0, `rgba(205, 228, 250, ${0.1 * gust})`);
      veil.addColorStop(0.45, `rgba(188, 216, 244, ${0.18 * gust})`);
      veil.addColorStop(1, `rgba(216, 237, 255, ${0.12 * gust})`);
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
      const whiteout = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.16, w / 2, h / 2, Math.max(w, h) * 0.72);
      whiteout.addColorStop(0, `rgba(210, 233, 254, ${0.02 * gust})`);
      whiteout.addColorStop(0.6, `rgba(200, 226, 250, ${0.1 * gust})`);
      whiteout.addColorStop(1, `rgba(205, 230, 252, ${0.26 * gust})`);
      ctx.fillStyle = whiteout;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'screen';
      const swirls = 7;
      for (let i = 0; i < swirls; i++) {
        const phase = i * 1.7 + bSeed;
        const cx = ((i + 0.5) / swirls) * w + Math.sin(bTime * 0.55 + phase) * w * 0.12 * bDir;
        const cy = ((i * 0.37 + 0.16) % 1) * h + Math.sin(bTime * 0.9 + phase * 1.3) * h * 0.18;
        const rx = 130 + (i % 4) * 55;
        const ry = 48 + (i % 3) * 22;
        const rot = (bDir > 0 ? 0.25 : -0.25) + Math.sin(bTime * 0.6 + phase) * 0.4;
        const shimmer = 0.7 + 0.3 * Math.sin(bTime * 1.7 + phase);
        ctx.strokeStyle = `rgba(225, 241, 255, ${(0.075 + gust * 0.075) * shimmer})`;
        ctx.lineWidth = 22 + (i % 3) * 16;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 1.55);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Slow falling snow
    if (snow > 0) {
      const count = Math.round(96 * snow);
      for (let i = 0; i < count; i++) {
        const fall = 16 + (i % 5) * 7;
        const sway = Math.sin(t * 0.5 + i * 1.9) * 16 + Math.sin(t * 0.17 + i * 0.7) * 9;
        const x = ((i * 83.3 + sway + t * (4 + (i % 4) * 2)) % (w + 70) + (w + 70)) % (w + 70) - 35;
        const y = ((i * 131.7 + t * fall + (i % 9) * 21) % (h + 50) + (h + 50)) % (h + 50) - 25;
        const radius = 1.2 + (i % 4) * 0.75;
        ctx.fillStyle = i % 6 === 0 ? 'rgba(232, 244, 255, 0.58)' : 'rgba(208, 228, 248, 0.36)';
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Blizzard gust: dense blowing snow and swirling curtain streaks across the screen
    if (snow > 0 && gust > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const flakeCount = Math.round(96 * snow * (1 + gust * 1.25));
      for (let i = 0; i < flakeCount; i++) {
        const lane = ((i * 53.7 + bSeed * 3.1) % (h + 120)) - 60;
        const wave = Math.sin(lane * 0.015 + bTime * 2.4 * bDir + i * 0.23) * 46 + Math.sin(lane * 0.031 - bTime * 1.7 + i) * 18;
        const flow = bTime * (220 + (i % 5) * 30) * bDir;
        const x = ((i * 97.3 + flow + wave) % (w + 140) + (w + 140)) % (w + 140) - 70;
        const y = lane + Math.cos(bTime * 1.1 + i * 0.6) * 18;
        const len = 11 + (i % 5) * 5 + gust * 12;
        ctx.strokeStyle = i % 4 === 0 ? `rgba(240, 250, 255, ${0.32 + gust * 0.26})` : `rgba(208, 232, 252, ${0.16 + gust * 0.22})`;
        ctx.lineWidth = i % 7 === 0 ? 2.2 : 1.15;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - bDir * len, y + Math.sin(i * 0.9 + bTime * 2.2) * 8 + 3 * bDir);
        ctx.stroke();
        if (i % 4 === 0) {
          ctx.fillStyle = `rgba(235, 247, 255, ${0.38 + 0.3 * gust})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.4 + (i % 3) * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // low curling snow curtain bands sweeping across
      for (let i = 0; i < 5; i++) {
        const sway = Math.sin(bTime * (1.8 + i * 0.2) + i * 1.3) * h * 0.08;
        const y0 = ((i + 0.5) / 5) * h + sway;
        const shift = ((bTime * (130 + i * 28) * bDir) % (w + 120) + (w + 120)) % (w + 120) - 60;
        ctx.strokeStyle = `rgba(228, 243, 255, ${0.1 + 0.1 * gust})`;
        ctx.lineWidth = 18 + (i % 2) * 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = -60; x <= w + 60; x += 64) {
          const y = y0 + Math.sin((x + shift) * 0.012 + bTime * 2.1 * bDir + i) * 24;
          if (x === -60) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Storm lightning: flash and jagged bolt reveal the map
    if (kind === 'storm') {
      const flash = clamp(game.lightningFlash || 0, 0, 1);
      if (flash > 0) {
        const flicker = 0.72 + 0.28 * Math.sin(t * 62);
        ctx.fillStyle = `rgba(190,215,255,${flash * flicker * 0.24})`;
        ctx.fillRect(0, 0, w, h);
        const bolt = game.lightningBolt;
        if (bolt) {
          const pts = [];
          let x = bolt.x * w;
          let y = 0;
          const segs = 7;
          const seeded = (n) => {
            const v = Math.sin((bolt.seed + n * 17.3) * 12.9898) * 43758.5453;
            return v - Math.floor(v);
          };
          for (let i = 0; i <= segs; i++) {
            pts.push({ x, y });
            x += (seeded(i * 2) - 0.5) * 76;
            y += (h * 0.42) / segs;
          }
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(215,230,255,${0.78 * flash})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
          ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${0.5 * flash})`;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    if (transition) this.drawWeatherTransition(ctx, game, transition);
    ctx.restore();
  }

  drawWeatherTransition(ctx, game, transition) {
    if (!transition) return;
    const w = this.cssW;
    const h = this.cssH;
    const duration = Math.max(0.05, Number(transition.duration) || 1);
    const remaining = transition.time == null ? duration : Math.max(0, Number(transition.time) || 0);
    const p = clamp(1 - remaining / duration, 0, 1);
    const fade = Math.max(0, Math.sin(Math.PI * clamp(p, 0, 1)));
    const requested = transition.weatherId || transition.id;
    const id = WEATHERS[requested] ? requested : 'clear';
    const t = Number(game.time) || 0;
    const seed = Number(transition.seed) || 0;
    ctx.save();
    ctx.lineCap = 'round';
    if (id === 'rain') {
      const wash = ctx.createLinearGradient(0, 0, w, h);
      wash.addColorStop(0, `rgba(96, 148, 196, ${0.16 * fade})`);
      wash.addColorStop(0.5, `rgba(130, 180, 220, ${0.1 * fade})`);
      wash.addColorStop(1, `rgba(60, 92, 130, ${0.18 * fade})`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 34; i++) {
        const lane = ((i * 53.7 + seed * 19.1) % (h + 160)) - 80;
        const speed = 0.65 + (i % 4) * 0.13;
        const x = ((i * 0.173 + seed * 0.031 + p * speed) % 1) * (w + 280) - 140;
        const len = 90 + (i % 5) * 46;
        const bend = 16 + (i % 3) * 9;
        ctx.strokeStyle = i % 4 === 0 ? `rgba(220, 240, 255, ${0.34 * fade})` : `rgba(170, 205, 235, ${0.24 * fade})`;
        ctx.lineWidth = 1 + (i % 3) * 0.8;
        ctx.beginPath();
        ctx.moveTo(x, lane);
        ctx.lineTo(x + len * 0.55, lane + bend);
        ctx.lineTo(x + len, lane + bend * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    } else if (id === 'snow') {
      const wash = ctx.createLinearGradient(w, 0, 0, h);
      wash.addColorStop(0, `rgba(190, 222, 245, ${0.15 * fade})`);
      wash.addColorStop(0.5, `rgba(225, 240, 255, ${0.11 * fade})`);
      wash.addColorStop(1, `rgba(150, 190, 220, ${0.16 * fade})`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 30; i++) {
        const lane = ((i * 61.3 + seed * 17.7) % (h + 140)) - 70;
        const speed = 0.75 + (i % 5) * 0.11;
        const x = ((i * 0.137 + seed * 0.011 + p * speed) % 1) * (w + 260) - 130;
        const len = 110 + (i % 4) * 52;
        const wave = Math.sin(t * 2.2 + i * 1.7 + p * 5) * 22;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(245, 252, 255, ${0.4 * fade})` : `rgba(212, 235, 255, ${0.28 * fade})`;
        ctx.lineWidth = 1.5 + (i % 3) * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, lane + wave * 0.4);
        ctx.lineTo(x + len * 0.34, lane + wave);
        ctx.lineTo(x + len * 0.67, lane + wave * 0.35);
        ctx.lineTo(x + len, lane + wave * 0.85);
        ctx.stroke();
      }
      for (let i = 0; i < 46; i++) {
        const fx = ((i * 0.271 + seed * 0.013 + p * (0.55 + (i % 4) * 0.12)) % 1) * (w + 120) - 60;
        const fy = ((i * 67.9 + seed * 7.3 + p * 90) % (h + 80)) - 40;
        ctx.fillStyle = `rgba(238, 249, 255, ${(0.35 + (i % 3) * 0.15) * fade})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.2 + (i % 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (id === 'ash') {
      const wash = ctx.createLinearGradient(0, 0, 0, h);
      wash.addColorStop(0, `rgba(120, 78, 46, ${0.16 * fade})`);
      wash.addColorStop(0.55, `rgba(70, 52, 40, ${0.12 * fade})`);
      wash.addColorStop(1, `rgba(30, 22, 18, ${0.2 * fade})`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      this.drawWeatherTransitionEmbers(ctx, w, h, p, t, seed, fade, false);
    } else if (id === 'bloodmoon') {
      const sky = ctx.createRadialGradient(w * 0.5, h * 0.18, Math.min(w, h) * 0.05, w * 0.5, h * 0.45, Math.max(w, h) * 0.8);
      sky.addColorStop(0, `rgba(220, 46, 38, ${0.26 * fade})`);
      sky.addColorStop(0.55, `rgba(160, 22, 30, ${0.18 * fade})`);
      sky.addColorStop(1, `rgba(60, 6, 16, ${0.26 * fade})`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      const edge = ctx.createLinearGradient(0, 0, 0, h);
      edge.addColorStop(0, `rgba(230, 42, 40, ${0.16 * fade})`);
      edge.addColorStop(0.5, 'rgba(230, 42, 40, 0)');
      edge.addColorStop(1, `rgba(96, 10, 20, ${0.2 * fade})`);
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      this.drawWeatherTransitionEmbers(ctx, w, h, p, t, seed, fade, true);
    } else if (id === 'storm') {
      const pulse = Math.abs(Math.sin(p * Math.PI * 3.2 + 0.6));
      const a = fade * (0.45 + 0.55 * pulse);
      ctx.fillStyle = `rgba(196, 216, 255, ${0.2 * a})`;
      ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.2, Math.min(w, h) * 0.05, w * 0.5, h * 0.35, Math.max(w, h) * 0.75);
      glow.addColorStop(0, `rgba(225, 238, 255, ${0.28 * a})`);
      glow.addColorStop(0.45, `rgba(150, 180, 255, ${0.12 * a})`);
      glow.addColorStop(1, 'rgba(80, 110, 220, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const seeded = (n) => {
        const v = Math.sin((seed + n * 17.3) * 12.9898) * 43758.5453;
        return v - Math.floor(v);
      };
      const boltX = w * (0.22 + ((seed * 0.137) % 1) * 0.56);
      const pts = [];
      let bx = boltX;
      let by = 0;
      const segs = 8;
      for (let i = 0; i <= segs; i++) {
        pts.push({ x: bx, y: by });
        bx += (seeded(i * 2) - 0.5) * 110;
        by += (h * 0.62) / segs;
      }
      ctx.strokeStyle = `rgba(190, 215, 255, ${0.5 * a})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.strokeStyle = `rgba(250, 252, 255, ${0.85 * a})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (pts.length > 3) {
        const mid = pts[3];
        const dir = seeded(9) < 0.5 ? -1 : 1;
        const forkX = mid.x + dir * (40 + seeded(4) * 60);
        ctx.strokeStyle = `rgba(220, 235, 255, ${0.55 * a})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mid.x, mid.y);
        ctx.lineTo(mid.x + (forkX - mid.x) * 0.5 + (seeded(5) - 0.5) * 30, mid.y + h * 0.12);
        ctx.lineTo(forkX, mid.y + h * 0.22);
        ctx.stroke();
      }
      ctx.restore();
    } else if (id === 'sandstorm') {
      const wash = ctx.createLinearGradient(0, 0, w, h);
      wash.addColorStop(0, `rgba(210, 160, 88, ${0.18 * fade})`);
      wash.addColorStop(0.5, `rgba(182, 130, 64, ${0.14 * fade})`);
      wash.addColorStop(1, `rgba(104, 66, 30, ${0.2 * fade})`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 32; i++) {
        const lane = ((i * 47.9 + seed * 15.3) % (h + 140)) - 70;
        const speed = 0.7 + (i % 5) * 0.12;
        const x = ((i * 0.163 + seed * 0.017 + p * speed) % 1) * (w + 300) - 150;
        const len = 120 + (i % 5) * 58;
        const wave = Math.sin(t * 2.0 + i * 1.6 + p * 5) * 20;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(250, 222, 164, ${0.38 * fade})` : `rgba(224, 178, 106, ${0.26 * fade})`;
        ctx.lineWidth = 1.4 + (i % 3) * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, lane + wave * 0.4);
        ctx.lineTo(x + len * 0.35, lane + wave);
        ctx.lineTo(x + len * 0.7, lane + wave * 0.3);
        ctx.lineTo(x + len, lane + wave * 0.8);
        ctx.stroke();
      }
      for (let i = 0; i < 52; i++) {
        const gx = ((i * 0.241 + seed * 0.013 + p * (0.6 + (i % 4) * 0.12)) % 1) * (w + 140) - 70;
        const gy = ((i * 61.7 + seed * 6.1 + p * 60) % (h + 80)) - 40;
        ctx.fillStyle = `rgba(244, 210, 148, ${(0.32 + (i % 3) * 0.14) * fade})`;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.1 + (i % 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (id === 'hailstorm') {
      const wash = ctx.createLinearGradient(0, 0, 0, h);
      wash.addColorStop(0, `rgba(168, 208, 244, ${0.18 * fade})`);
      wash.addColorStop(0.5, `rgba(132, 176, 212, ${0.13 * fade})`);
      wash.addColorStop(1, `rgba(74, 112, 148, ${0.2 * fade})`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 34; i++) {
        const lane = ((i * 51.7 + seed * 13.1) % (h + 160)) - 80;
        const speed = 0.8 + (i % 5) * 0.12;
        const x = ((i * 0.177 + seed * 0.015 + p * speed) % 1) * (w + 260) - 130;
        const len = 95 + (i % 5) * 44;
        const y = lane + Math.sin(t * 2.6 + i * 1.7 + p * 5) * 16;
        ctx.strokeStyle = i % 3 === 0 ? `rgba(240, 252, 255, ${0.4 * fade})` : `rgba(200, 232, 255, ${0.28 * fade})`;
        ctx.lineWidth = 1.4 + (i % 3) * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.35, y + 26);
        ctx.lineTo(x - len * 0.7, y + 42);
        ctx.stroke();
      }
      for (let i = 0; i < 46; i++) {
        const gx = ((i * 0.241 + seed * 0.013 + p * (0.6 + (i % 4) * 0.12)) % 1) * (w + 140) - 70;
        const gy = ((i * 67.7 + seed * 6.1 + p * 90) % (h + 90)) - 45;
        ctx.fillStyle = `rgba(244, 252, 255, ${(0.36 + (i % 3) * 0.14) * fade})`;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.2 + (i % 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (id === 'fog') {
      const wash = ctx.createLinearGradient(0, 0, w, h);
      wash.addColorStop(0, `rgba(198, 214, 224, ${0.12 * fade})`);
      wash.addColorStop(1, `rgba(150, 175, 190, ${0.16 * fade})`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 5; i++) {
        const cy = ((i + 0.5) / 5) * h + Math.sin(t * 0.9 + i * 1.8) * 26;
        const cx = ((i * 0.283 + seed * 0.019 + p * 0.55) % 1) * (w + w * 0.9) - w * 0.45;
        const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.42);
        g.addColorStop(0, `rgba(205, 222, 232, ${0.16 * fade})`);
        g.addColorStop(0.5, `rgba(180, 200, 214, ${0.09 * fade})`);
        g.addColorStop(1, 'rgba(160, 185, 200, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, w * 0.5, h * 0.22 + (i % 2) * 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.08, Math.min(w, h) * 0.05, w * 0.5, h * 0.4, Math.max(w, h) * 0.8);
      g.addColorStop(0, `rgba(215, 235, 250, ${0.18 * fade})`);
      g.addColorStop(0.55, `rgba(170, 205, 230, ${0.1 * fade})`);
      g.addColorStop(1, 'rgba(90, 120, 150, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 12; i++) {
        const y = ((i * 41.3 + seed * 11.1) % (h + 80)) - 40;
        const x = ((i * 0.127 + seed * 0.013 + p * (0.4 + (i % 3) * 0.1)) % 1) * (w + 220) - 110;
        const len = 100 + (i % 4) * 48;
        ctx.strokeStyle = `rgba(225, 240, 250, ${0.22 * fade})`;
        ctx.lineWidth = 1 + (i % 3) * 0.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y - 8);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  drawWeatherTransitionEmbers(ctx, w, h, p, t, seed, fade, blood) {
    const count = blood ? 58 : 46;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const speed = 0.55 + (i % 5) * 0.14;
      const rise = ((i * 0.179 + seed * 0.017 + p * speed) % 1) * (h + 100) - 50;
      const y = h - rise;
      const drift = Math.sin(t * 1.4 + i * 1.9 + p * 4) * 26 + (i % 7) * 5;
      const x = ((i * 79.3 + seed * 13.7 + p * (blood ? 80 : 45) + drift) % (w + 80) + (w + 80)) % (w + 80) - 40;
      const radius = blood ? 1.4 + (i % 4) * 0.85 : 1.2 + (i % 4) * 0.7;
      const flicker = 0.6 + 0.4 * Math.sin(t * 5.2 + i * 2.3 + p * 9);
      ctx.fillStyle = blood
        ? `rgba(255, ${70 + (i % 3) * 20}, 50, ${(0.16 + 0.14 * flicker) * fade})`
        : `rgba(255, ${150 + (i % 3) * 25}, 80, ${(0.14 + 0.12 * flicker) * fade})`;
      ctx.beginPath();
      ctx.arc(x, y, radius * 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = blood
        ? `rgba(255, 150, 120, ${(0.5 + 0.35 * flicker) * fade})`
        : `rgba(255, 216, 160, ${(0.45 + 0.3 * flicker) * fade})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawLowHealth(ctx, game) {
    const isZombieMode = game.mode === 'zombie';
    let ratio = 1;
    if (isZombieMode) {
      const p = game.zombiePlayer;
      if (!p || p.dead) return;
      ratio = p.hp / p.hpMax;
    } else {
      let found = false;
      for (const pl of game.players || (game.player ? [game.player] : [])) {
        if (!pl.alive) continue;
        found = true;
        ratio = Math.min(ratio, pl.hp / pl.hpMax);
      }
      if (!found) return;
    }
    if (ratio > 0.36) return;
    const pulse = 0.55 + Math.sin(game.time * 5) * 0.18;
    const w = this.cssW;
    const h = this.cssH;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(150,10,15,0)');
    g.addColorStop(1, `rgba(150,10,15,${(0.55 - ratio) * 1.05 * pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  drawScreenEffects(ctx, game) {
    const w = this.cssW;
    const h = this.cssH;
    // cinematic warm/cool colour grade
    const grade = ctx.createLinearGradient(0, 0, 0, h);
    grade.addColorStop(0, 'rgba(255, 168, 88, 0.04)');
    grade.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    grade.addColorStop(1, 'rgba(18, 66, 108, 0.055)');
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    if (game.hurtFlash > 0) {
      ctx.fillStyle = `rgba(190,25,25,${game.hurtFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (game.whiteFlash > 0) {
      ctx.fillStyle = `rgba(255,250,235,${game.whiteFlash * 0.3})`;
      ctx.fillRect(0, 0, w, h);
    }
    // soft vignette (cached)
    if (this.vignetteCanvas) ctx.drawImage(this.vignetteCanvas, 0, 0, w, h);
    // fine film grain for a richer, less digital surface
    if (this.grainTile) {
      if (!this._grainPattern) this._grainPattern = ctx.createPattern(this.grainTile, 'repeat');
      if (this._grainPattern) {
        const size = 128;
        const ox = Math.floor((game.realTime * 61) % size);
        const oy = Math.floor((game.realTime * 37) % size);
        ctx.save();
        ctx.globalAlpha = 0.32;
        ctx.translate(-ox, -oy);
        ctx.fillStyle = this._grainPattern;
        ctx.fillRect(0, 0, w + size, h + size);
        ctx.restore();
      }
    }
  }

  drawReticle(ctx, game, camX, camY, sx, sy) {
    const isZombieMode = game.mode === 'zombie';
    const z = this.zoom;
    if (isZombieMode) {
      if (game.input.touchMode) {
        const p = game.zombiePlayer;
        if (!p || p.dead) return;
        this.drawReticleAt(ctx, game, p, camX, camY, game.aimTarget, p.angle || 0, '#ff5d4d', 'rgba(255,255,255,0.45)', 0);
        return;
      }
      const m = game.input.mouse;
      this.drawCrosshair(ctx, m.x, m.y, game.reticleHot);
      return;
    }
    const players = game.players || (game.player ? [game.player] : []);
    if (game.input.touchMode) {
      for (const p of players) {
        if (!p.alive) continue;
        const hot = p.playerIndex === 1 ? '#7fe3f5' : '#ff5d4d';
        const idle = p.playerIndex === 1 ? 'rgba(127,227,245,0.55)' : 'rgba(255,255,255,0.45)';
        this.drawReticleAt(ctx, game, p, camX, camY, p.aimTarget, p.aimAngle, hot, idle, p.playerIndex);
      }
      return;
    }
    // Player 1 uses the mouse crosshair unless a gamepad has taken over.
    const m = game.input.mouse;
    const p1 = players[0];
    if (p1 && p1.alive) {
      if (!game.input.usesGamepad?.(0)) {
        this.drawCrosshair(ctx, m.x, m.y, !!p1.reticleHot);
      } else {
        const hot = p1.reticleHot ? '#ff5d4d' : 'rgba(255,255,255,0.82)';
        this.drawAimCursor(ctx, game, p1, camX, camY, z, hot, p1.aimAngle);
      }
    }
    // Player 2 gets a screen-space aim cursor (gamepad stick or auto-aim).
    if (game.coop && players[1] && players[1].alive) {
      const p2 = players[1];
      const hot = p2.aimTarget ? '#7fe3f5' : 'rgba(127,227,245,0.62)';
      this.drawAimCursor(ctx, game, p2, camX, camY, z, hot, p2.aimAngle, p2.aimTarget);
    }
  }

  drawReticleAt(ctx, game, p, camX, camY, target, aimAngle, hotColor, idleColor, playerIndex) {
    const z = this.zoom;
    const px = (p.x - camX) * z + this.cssW / 2;
    const py = (p.y - camY) * z + this.cssH / 2;
    let rx;
    let ry;
    if (target) {
      rx = (target.x - camX) * z + this.cssW / 2;
      ry = (target.y - camY) * z + this.cssH / 2;
    } else {
      const d = 130 * z;
      rx = px + Math.cos(aimAngle) * d;
      ry = py + Math.sin(aimAngle) * d;
    }
    ctx.save();
    ctx.strokeStyle = target ? hotColor : idleColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rx, ry, 9, 0, Math.PI * 2);
    ctx.moveTo(rx - 14, ry);
    ctx.lineTo(rx - 6, ry);
    ctx.moveTo(rx + 6, ry);
    ctx.lineTo(rx + 14, ry);
    ctx.stroke();
    if (playerIndex === 1) {
      ctx.fillStyle = hotColor;
      ctx.font = 'bold 8px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('P2', rx, ry - 14);
    }
    ctx.restore();
  }

  drawAimCursor(ctx, game, p, camX, camY, z, color, aimAngle, target) {
    let x;
    let y;
    if (target) {
      x = (target.x - camX) * z + this.cssW / 2;
      y = (target.y - camY) * z + this.cssH / 2;
    } else {
      const d = 150 * z;
      x = (p.x - camX) * z + this.cssW / 2 + Math.cos(aimAngle) * d;
      y = (p.y - camY) * z + this.cssH / 2 + Math.sin(aimAngle) * d;
    }
    this.drawCrosshair(ctx, x, y, false, color, p.playerIndex === 1 ? 'P2' : null);
  }

  drawCrosshair(ctx, x, y, hot, colorOverride, label) {
    const hotOn = !!hot;
    const color = colorOverride || (hotOn ? '#ff5d4d' : 'rgba(255,255,255,0.82)');
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, hotOn ? 8 : 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 13, y);
    ctx.lineTo(x - (hotOn ? 5 : 8), y);
    ctx.moveTo(x + (hotOn ? 5 : 8), y);
    ctx.lineTo(x + 13, y);
    ctx.moveTo(x, y - 13);
    ctx.lineTo(x, y - (hotOn ? 5 : 8));
    ctx.moveTo(x, y + (hotOn ? 5 : 8));
    ctx.lineTo(x, y + 13);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
    if (label) {
      ctx.font = 'bold 8px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y - 15);
    }
    ctx.restore();
  }

  drawBossArrow(ctx, game) {
    const boss = game.activeBoss;
    if (!boss || boss.dead) return;
    const sx = (boss.x - game.camera.x) * this.zoom + this.cssW / 2;
    const sy = (boss.y - game.camera.y) * this.zoom + this.cssH / 2;
    const pad = 34;
    if (sx > pad && sx < this.cssW - pad && sy > pad && sy < this.cssH - pad) return;
    const cx = this.cssW / 2;
    const cy = this.cssH / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const rx = this.cssW / 2 - pad;
    const ry = this.cssH / 2 - pad;
    const k = Math.min(rx / Math.max(0.001, Math.abs(Math.cos(ang))), ry / Math.max(0.001, Math.abs(Math.sin(ang))));
    const x = cx + Math.cos(ang) * k;
    const y = cy + Math.sin(ang) * k;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255,70,60,0.9)';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawFloatingTexts(ctx, game) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of game.floatingTexts) {
      const a = clamp(f.life / f.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = f.bold ? 'bold 16px "Trebuchet MS", sans-serif' : 'bold 13px "Trebuchet MS", sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  blizzardIntensity(game) {
    if (!game) return 0;
    if (game.phase === 'intermission' || game.roundOver) return 0;
    const b = game.blizzard;
    if (!b) return 0;
    if (b.state && b.state !== 'active') return 0;
    if (game.weatherId && game.weatherId !== 'snow') return 0;
    if (game.weather && game.weather.snow != null && !(game.weather.snow > 0)) return 0;
    return clamp(b.intensity || 0, 0, 1);
  }

  dustWallIntensity(game) {
    if (!game) return 0;
    if (game.phase === 'intermission' || game.roundOver) return 0;
    const w = game.dustWall;
    if (!w) return 0;
    if (w.state && w.state !== 'active') return 0;
    if (game.weatherId && game.weatherId !== 'sandstorm') return 0;
    if (game.weather && game.weather.sand != null && !(game.weather.sand > 0)) return 0;
    return clamp(w.intensity || 0, 0, 1);
  }

  hailBurstIntensity(game) {
    if (!game) return 0;
    if (game.phase === 'intermission' || game.roundOver) return 0;
    const hb = game.hailBurst;
    if (!hb) return 0;
    if (hb.state && hb.state !== 'active') return 0;
    if (game.weatherId && game.weatherId !== 'hailstorm') return 0;
    if (game.weather && game.weather.hail != null && !(game.weather.hail > 0)) return 0;
    return clamp(hb.intensity || 0, 0, 1);
  }

  weatherLampRadius(lamp, game) {
    const mul = game?.weather?.lampMul ?? 1;
    const gust = this.blizzardIntensity(game);
    return lamp.r * mul * (1 - gust * 0.38);
  }

  lampPulse(lamp, t) {
    const phase = (lamp.x * 0.011 + lamp.y * 0.017) % 6.283;
    if (!lamp.flicker) {
      return 0.94 + Math.sin(t * 9 + lamp.x * 0.13) * 0.04 + Math.sin(t * 23 + lamp.y) * 0.02;
    }
    const slow = Math.sin(t * 1.9 + phase);
    const fast = Math.sin(t * 27 + phase * 3.1) * 0.5 + Math.sin(t * 43 + phase * 7.7) * 0.5;
    const drop = slow > 0.55 || Math.sin(t * 7.1 + phase) > 0.84;
    if (drop && fast > -0.25) return 0.05 + Math.max(0, fast) * 0.16;
    return 0.78 + fast * 0.18;
  }

  brownoutLampFactor(game, lamp) {
    const br = game.brownout || game.generatorBrownout;
    if (!br || br.state === 'idle') return 1;
    if (br.state === 'warn') {
      const n = Math.abs(Math.sin(game.time * 15 + lamp.x * 0.08 + lamp.y * 0.11));
      return 0.82 + 0.18 * n;
    }
    if (br.state === 'brownout') {
      const fast = Math.abs(Math.sin(game.time * 19 + lamp.x * 0.08 + lamp.y * 0.13));
      const dip = Math.sin(game.time * 5.2 + lamp.x * 0.05 + lamp.y * 0.07);
      if (dip < -0.35) return 0.05 + fast * 0.12;
      return 0.32 + fast * 0.55;
    }
    return 1;
  }

  drawTrain(ctx, game) {
    const cfg = game.map.train;
    const tr = game.train;
    if (!cfg || !tr) return;
    const T = TILE;
    const y0 = cfg.y * T;
    const y1 = (cfg.y + cfg.h) * T;
    const midY = (y0 + y1) / 2;
    if (tr.state === 'warn' || tr.state === 'pass') {
      const pulse = 0.5 + 0.5 * Math.sin(game.time * (tr.state === 'warn' ? 12 : 17));
      const view = this.view;
      const xMin = view ? view.x0 : 0;
      const xMax = view ? view.x1 : game.map.pxW;
      ctx.save();
      // pulsing hazard strips on both platform edges
      ctx.globalAlpha = 0.3 + pulse * 0.5;
      ctx.fillStyle = '#ff5a3c';
      for (let x = 0; x < game.map.pxW; x += 52) {
        if (x < xMin - 60 || x > xMax + 60) continue;
        ctx.fillRect(x + 12, y0 - 10, 22, 4);
        ctx.fillRect(x + 12, y1 + 6, 22, 4);
      }
      // tunnel mouth strobe bars
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(255,95,65,${0.3 + pulse * 0.65})`;
      if (xMin < 90) ctx.fillRect(38, y0 + 6, 6, y1 - y0 - 12);
      if (xMax > game.map.pxW - 90) ctx.fillRect(game.map.pxW - 44, y0 + 6, 6, y1 - y0 - 12);
      ctx.restore();
    }
    if (tr.state !== 'pass') return;
    const len = tr.len || (cfg.len || 10) * T;
    const x0 = tr.x;
    const x1 = x0 + len;
    const view = this.view;
    if (!view || x1 < view.x0 - 100 || x0 > view.x1 + 100) return;
    const top = y0 + 10;
    const h = y1 - y0 - 20;
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    this.roundRect(ctx, x0 + 8, top + 10, len, h, 14);
    ctx.fill();
    // headlight beam
    const hx = x1 - 4;
    const beam = ctx.createLinearGradient(hx, 0, hx + 200, 0);
    beam.addColorStop(0, 'rgba(255,240,190,0.34)');
    beam.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(hx, midY - 18);
    ctx.lineTo(hx + 200, midY - 68);
    ctx.lineTo(hx + 200, midY + 68);
    ctx.lineTo(hx, midY + 18);
    ctx.closePath();
    ctx.fill();
    const carCount = 2;
    const gap = 8;
    const carLen = (len - gap * (carCount - 1)) / carCount;
    for (let c = 0; c < carCount; c++) {
      const cx0 = x0 + c * (carLen + gap);
      const front = c === carCount - 1;
      const g = ctx.createLinearGradient(0, top, 0, top + h);
      g.addColorStop(0, '#8a99a2');
      g.addColorStop(0.35, '#6a7a84');
      g.addColorStop(0.72, '#4d5a63');
      g.addColorStop(1, '#2e383f');
      ctx.fillStyle = g;
      this.roundRect(ctx, cx0, top, carLen, h, 11);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(cx0 + 10, top + 5, carLen - 20, 3);
      ctx.fillStyle = '#d99a2b';
      ctx.fillRect(cx0 + 4, top + h * 0.5 - 4, carLen - 8, 4);
      ctx.fillStyle = 'rgba(240,181,65,0.25)';
      ctx.fillRect(cx0 + 4, top + h * 0.5 + 1, carLen - 8, 2);
      const winY = top + 16;
      const winH = h * 0.26;
      const slots = 4;
      for (let sl = 0; sl < slots; sl++) {
        const sx = cx0 + 12 + sl * ((carLen - 24) / slots);
        const sw = (carLen - 24) / slots - 7;
        if (sl === 1 || sl === 3) {
          ctx.fillStyle = '#2b353c';
          this.roundRect(ctx, sx, top + 8, sw, h - 16, 3);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#9fb4c1';
          ctx.fillRect(sx + sw / 2 - 1, top + 12, 2, h - 24);
        } else {
          ctx.fillStyle = '#16242e';
          this.roundRect(ctx, sx, winY, sw, winH, 3);
          ctx.fill();
          ctx.fillStyle = 'rgba(150,220,240,0.18)';
          ctx.fillRect(sx + 2, winY + 2, sw - 4, 3);
          ctx.fillStyle = 'rgba(255,220,160,0.2)';
          ctx.fillRect(sx + 3, winY + winH - 4, sw - 6, 2);
        }
      }
      ctx.fillStyle = '#13171a';
      ctx.fillRect(cx0 + carLen * 0.18, top + h - 5, carLen * 0.16, 8);
      ctx.fillRect(cx0 + carLen * 0.66, top + h - 5, carLen * 0.16, 8);
      ctx.fillRect(cx0 + carLen * 0.18, top - 3, carLen * 0.16, 8);
      ctx.fillRect(cx0 + carLen * 0.66, top - 3, carLen * 0.16, 8);
      ctx.fillStyle = 'rgba(20,26,30,0.55)';
      for (let v = 0; v < 3; v++) ctx.fillRect(cx0 + carLen * 0.28 + v * carLen * 0.18, top + 10, carLen * 0.1, 4);
      if (front) {
        ctx.fillStyle = '#101a20';
        this.roundRect(ctx, cx0 + carLen - 14, top + 22, 9, h - 44, 3);
        ctx.fill();
        ctx.fillStyle = '#ffe8a6';
        ctx.beginPath();
        ctx.arc(cx0 + carLen - 8, top + 28, 4, 0, Math.PI * 2);
        ctx.arc(cx0 + carLen - 8, top + h - 28, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ff4030';
        ctx.beginPath();
        ctx.arc(cx0 + 5, top + 24, 3, 0, Math.PI * 2);
        ctx.arc(cx0 + 5, top + h - 24, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(200,225,240,0.13)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const yy = top + 12 + i * ((h - 24) / 4);
      ctx.beginPath();
      ctx.moveTo(x0 - 40 - i * 14, yy);
      ctx.lineTo(x0 - 4, yy);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCrane(ctx, game) {
    const cfg = game.map.crane;
    const cr = game.crane;
    if (!cfg || !cr) return;
    const T = TILE;
    const t = game.time;
    const px = (cfg.pivotX ?? cfg.x + cfg.w / 2) * T;
    const py = (cfg.pivotY ?? 2.5) * T;
    const w = cfg.w * T;
    const h = (cfg.h || 2) * T;
    const x0 = cfg.x * T;
    const jibEnd = (Math.max(cfg.startY, cfg.endY) + (cfg.h || 2) + 1.2) * T;
    const view = this.view;
    const minX = Math.min(px, x0) - 110;
    const maxX = Math.max(px, x0 + w) + 110;
    if (view && (maxX < view.x0 || minX > view.x1 || jibEnd + 70 < view.y0 || py - 50 > view.y1)) return;
    const active = cr.state === 'warn' || cr.state === 'swing';
    const pulseSpeed = cr.state === 'warn' ? 13 : 18;
    const lane = game.map.lane;
    const laneTop = (lane ? lane.y : cfg.startY) * T;
    const laneBot = (lane ? lane.y + lane.h : cfg.endY + (cfg.h || 2)) * T;
    const y = cr.y;
    const cx = x0 + w / 2;
    const cy = y + h / 2;

    ctx.save();

    // Ground warning glow over the marked lane crossing
    if (active) {
      const pulse = 0.3 + 0.7 * Math.abs(Math.sin(t * pulseSpeed));
      ctx.save();
      ctx.fillStyle = `rgba(255, 140, 60, ${0.06 + pulse * 0.13})`;
      ctx.fillRect(x0, laneTop, w, laneBot - laneTop);
      ctx.strokeStyle = `rgba(255, 185, 95, ${0.4 + pulse * 0.45})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.strokeRect(x0, laneTop, w, laneBot - laneTop);
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Ground strobe posts around the lane crossing
    const strobes = [
      { x: x0 - 18, y: laneTop - 10, phase: 0 },
      { x: x0 + w + 18, y: laneTop - 10, phase: Math.PI },
      { x: x0 - 18, y: laneBot + 10, phase: Math.PI },
      { x: x0 + w + 18, y: laneBot + 10, phase: 0 },
    ];
    for (const s of strobes) {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(s.x + 2, s.y + 4, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a2228';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 125, 135, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const pulse = active ? 0.25 + 0.75 * Math.abs(Math.sin(t * pulseSpeed + s.phase)) : 0.12;
      ctx.fillStyle = active ? `rgba(255, 196, 88, ${0.35 + pulse * 0.65})` : 'rgba(170, 110, 50, 0.5)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      if (active) {
        ctx.fillStyle = `rgba(255, 244, 210, ${pulse * 0.9})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crane jib truss running south from the machinery house over the bay
    const drawLine = (x1, y1, x2, y2, width, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    drawLine(px + 6, py + 7, px + 6, jibEnd + 7, 9, 'rgba(0,0,0,0.4)');
    drawLine(px, py, px, jibEnd, 8, '#39454e');
    drawLine(px - 2, py, px - 2, jibEnd, 2.5, '#6d7f8a');
    drawLine(px + 2.5, py, px + 2.5, jibEnd, 1.6, 'rgba(0,0,0,0.45)');
    ctx.strokeStyle = 'rgba(120, 140, 152, 0.5)';
    ctx.lineWidth = 1.4;
    for (let yy = py + 18; yy < jibEnd - 12; yy += 28) {
      ctx.beginPath();
      ctx.moveTo(px - 9, yy);
      ctx.lineTo(px + 9, yy + 14);
      ctx.moveTo(px + 9, yy);
      ctx.lineTo(px - 9, yy + 14);
      ctx.stroke();
    }
    // pivot hub and counterweight
    ctx.fillStyle = '#202a30';
    ctx.beginPath();
    ctx.arc(px, py, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#66777f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#10161a';
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8a32c';
    ctx.fillRect(px - 18, py - 34, 36, 12);
    ctx.fillStyle = '#181c1f';
    for (let s = -18; s < 16; s += 10) {
      ctx.beginPath();
      ctx.moveTo(px + s, py - 22);
      ctx.lineTo(px + s + 5, py - 22);
      ctx.lineTo(px + s + 11, py - 34);
      ctx.lineTo(px + s + 6, py - 34);
      ctx.closePath();
      ctx.fill();
    }

    // Hanging container with a gentle pendulum sway
    const swingSway = cr.state === 'swing' ? 5 : 1.6;
    const sway = Math.sin(t * (cr.state === 'swing' ? 4.6 : 1.9)) * swingSway;
    const tilt = Math.sin(t * (cr.state === 'swing' ? 4.6 : 1.9)) * (cr.state === 'swing' ? 0.04 : 0.008);
    const cxOff = cx + sway;
    const cyOff = cy + (cr.state === 'swing' ? 2 : 0);
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    // shadow lifted away from the container
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    this.roundRect(ctx, cxOff - w / 2 + 9, cyOff - h / 2 + 16, w, h, 4);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cxOff, cyOff);
    ctx.rotate(tilt);
    // container body
    ctx.fillStyle = '#a86a2c';
    this.roundRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.fill();
    const bodyShade = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    bodyShade.addColorStop(0, 'rgba(255,255,255,0.16)');
    bodyShade.addColorStop(0.32, 'rgba(255,255,255,0)');
    bodyShade.addColorStop(0.72, 'rgba(0,0,0,0.1)');
    bodyShade.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = bodyShade;
    this.roundRect(ctx, -w / 2, -h / 2, w, h, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 16, 18, 0.75)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    // corrugated roof ribs
    for (let rx = -w / 2 + 8; rx < w / 2 - 8; rx += 8) {
      ctx.strokeStyle = 'rgba(0,0,0,0.24)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rx, -h / 2 + 4);
      ctx.lineTo(rx, h / 2 - 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.moveTo(rx + 1.8, -h / 2 + 4);
      ctx.lineTo(rx + 1.8, h / 2 - 4);
      ctx.stroke();
    }
    // hazard bands on both ends
    ctx.save();
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, 13, h);
    ctx.rect(w / 2 - 13, -h / 2, 13, h);
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 22, 24, 0.75)';
    ctx.fillRect(-w / 2, -h / 2, 13, h);
    ctx.fillRect(w / 2 - 13, -h / 2, 13, h);
    ctx.fillStyle = 'rgba(240, 181, 65, 0.85)';
    for (let by = -h / 2 - 10; by < h / 2 + 10; by += 12) {
      ctx.beginPath();
      ctx.moveTo(-w / 2, by);
      ctx.lineTo(-w / 2 + 13, by);
      ctx.lineTo(-w / 2 + 13, by + 6);
      ctx.lineTo(-w / 2, by + 6);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w / 2 - 13, by + 5);
      ctx.lineTo(w / 2, by + 5);
      ctx.lineTo(w / 2, by + 11);
      ctx.lineTo(w / 2 - 13, by + 11);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // corner castings and stencil
    ctx.fillStyle = '#1b2327';
    ctx.fillRect(-w / 2 + 1, -h / 2 + 1, 6, 6);
    ctx.fillRect(w / 2 - 7, -h / 2 + 1, 6, 6);
    ctx.fillRect(-w / 2 + 1, h / 2 - 7, 6, 6);
    ctx.fillRect(w / 2 - 7, h / 2 - 7, 6, 6);
    ctx.fillStyle = 'rgba(245, 240, 225, 0.55)';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HBRU 4471', 0, -h / 2 + 16);
    // spreader frame clamped across the roof
    ctx.fillStyle = '#3e4a52';
    ctx.fillRect(-w / 2 - 4, -h / 2 - 5, w + 8, 6);
    ctx.fillRect(-w / 2 - 4, h / 2 - 1, w + 8, 6);
    ctx.fillStyle = '#d8a32c';
    ctx.fillRect(-w / 2 - 4, -h / 2 - 5, 10, 6);
    ctx.fillRect(w / 2 - 6, h / 2 - 1, 10, 6);
    ctx.restore();

    // suspension cables from the trolley to the spreader corners
    const corners = [
      [-w / 2 + 8, -h / 2 - 2],
      [w / 2 - 8, -h / 2 - 2],
      [-w / 2 + 8, h / 2 + 2],
      [w / 2 - 8, h / 2 + 2],
    ];
    for (const [ox, oy] of corners) {
      const tx = cxOff + ox * cos - oy * sin;
      const ty = cyOff + ox * sin + oy * cos;
      ctx.strokeStyle = 'rgba(12, 17, 21, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px, cy + 2);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(170, 190, 200, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px - 1, cy + 2);
      ctx.lineTo(tx - 1, ty);
      ctx.stroke();
    }

    // trolley riding the jib above the container
    ctx.fillStyle = '#232d33';
    this.roundRect(ctx, px - 15, cy - 11, 30, 22, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d8a32c';
    ctx.fillRect(px - 11, cy - 2, 22, 4);
    ctx.fillStyle = '#11171b';
    ctx.beginPath();
    ctx.arc(px - 8, cy + 14, 3.5, 0, Math.PI * 2);
    ctx.arc(px + 8, cy + 14, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // trolley beacon
    const bPulse = active ? 0.35 + 0.65 * Math.abs(Math.sin(t * pulseSpeed)) : 0.25;
    ctx.fillStyle = `rgba(255, 120, 70, ${0.35 + bPulse * 0.65})`;
    ctx.beginPath();
    ctx.arc(px, cy - 15, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 235, 190, ${bPulse * 0.85})`;
    ctx.beginPath();
    ctx.arc(px, cy - 15, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawBrownout(ctx, game) {
    const br = game.brownout || game.generatorBrownout;
    if (!br || br.state === 'idle') return;
    const gen = game.map.props?.find((p) => p.type === 'generator');
    if (!gen) return;
    const gx = gen.px + gen.pw / 2;
    const gy = gen.py + gen.ph / 2;
    const t = game.time;
    const warn = br.state === 'warn';
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(t * (warn ? 11 : 21)));
    ctx.save();
    ctx.strokeStyle = `rgba(255, 180, 90, ${0.25 + pulse * 0.55})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(gx, gy, (warn ? 28 : 34) + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 196, 104, ${0.35 + pulse * 0.55})`;
    ctx.beginPath();
    ctx.arc(gx, gy, 4 + pulse * 2, 0, Math.PI * 2);
    ctx.fill();
    if (!warn) {
      const seed = Math.sin(t * 7.3) * 0.5 + 0.5;
      if (seed > 0.35) {
        ctx.strokeStyle = `rgba(200, 240, 255, ${0.35 + seed * 0.45})`;
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 3; i++) {
          const a = t * 4.1 + i * 2.1;
          const r1 = 18 + i * 7;
          const r2 = r1 + 16 + (i % 2) * 8;
          ctx.beginPath();
          ctx.moveTo(gx + Math.cos(a) * 8, gy + Math.sin(a) * 8);
          ctx.lineTo(gx + Math.cos(a + 0.25) * r1, gy + Math.sin(a + 0.25) * r1);
          ctx.lineTo(gx + Math.cos(a - 0.2) * r2, gy + Math.sin(a - 0.2) * r2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  drawCoasterHazard(ctx, game) {
    const cfg = game.map.coaster || game.map.coasterTrack;
    const co = game.coaster || game.coasterTrack;
    if (!cfg || !co || !co.segments?.length) return;
    const t = game.time;
    const pts = co.path || [];
    const corners = pts.slice(0, -1);
    const view = this.view;
    if (view && pts.length) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of pts) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      if (maxX + 90 < view.x0 || minX - 90 > view.x1 || maxY + 90 < view.y0 || minY - 90 > view.y1) return;
    }
    const active = co.state === 'warn' || co.state === 'run';
    const pulseSpeed = co.state === 'warn' ? 13 : 18;
    ctx.save();
    if (active) {
      const pulse = 0.3 + 0.7 * Math.abs(Math.sin(t * pulseSpeed));
      ctx.strokeStyle = `rgba(255, 170, 80, ${0.26 + pulse * 0.4})`;
      ctx.lineWidth = 20;
      ctx.lineJoin = 'round';
      ctx.setLineDash([18, 14]);
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Warning bells on posts at each track corner
    for (const p of corners) {
      const pulse = active ? 0.25 + 0.75 * Math.abs(Math.sin(t * pulseSpeed)) : 0.12;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 5, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a2030';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 100, 130, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = active ? `rgba(255, 196, 104, ${0.35 + pulse * 0.65})` : 'rgba(150, 110, 65, 0.55)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      if (active) {
        ctx.fillStyle = `rgba(255, 244, 210, ${pulse * 0.9})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Runaway car (parked at the station while the bells warn)
    let carPos = null;
    if (co.state === 'run') {
      carPos = game.coasterPoint ? game.coasterPoint(co.dist) : null;
    } else if (co.state === 'warn' && pts.length > 1) {
      const a = pts[0];
      const b = pts[1];
      carPos = { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    if (carPos) {
      const shake = co.state === 'warn' ? Math.sin(t * 38) * 1.2 : 0;
      ctx.save();
      ctx.translate(carPos.x + shake, carPos.y);
      ctx.rotate(carPos.angle);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-3, 6, 26, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // headlight cone ahead of the car
      ctx.fillStyle = 'rgba(255, 232, 170, 0.12)';
      ctx.beginPath();
      ctx.moveTo(23, -8);
      ctx.lineTo(64, -16);
      ctx.lineTo(64, 16);
      ctx.lineTo(23, 8);
      ctx.closePath();
      ctx.fill();
      // car body
      ctx.fillStyle = '#c8342f';
      this.roundRect(ctx, -23, -13, 46, 26, 6);
      ctx.fill();
      ctx.strokeStyle = '#2a0f12';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f0b541';
      ctx.beginPath();
      ctx.moveTo(-11, -8);
      ctx.lineTo(0, 0);
      ctx.lineTo(-11, 8);
      ctx.lineTo(-4, 8);
      ctx.lineTo(7, 0);
      ctx.lineTo(-4, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(14, 20, 28, 0.85)';
      this.roundRect(ctx, -6, -9, 16, 18, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(160, 215, 240, 0.35)';
      ctx.fillRect(-4, -7, 12, 4);
      // headlights
      ctx.fillStyle = co.state === 'warn' ? '#ffe9b0' : '#fff4d0';
      ctx.beginPath();
      ctx.arc(20, -7, 3, 0, Math.PI * 2);
      ctx.arc(20, 7, 3, 0, Math.PI * 2);
      ctx.fill();
      // wheel sparks on the rails
      ctx.fillStyle = 'rgba(255, 220, 140, 0.7)';
      ctx.fillRect(-22, -13, 5, 3);
      ctx.fillRect(-22, 10, 5, 3);
      ctx.restore();
      if (co.state === 'run') {
        const backX = carPos.x - Math.cos(carPos.angle) * 30;
        const backY = carPos.y - Math.sin(carPos.angle) * 30;
        ctx.fillStyle = 'rgba(255, 232, 180, 0.55)';
        ctx.beginPath();
        ctx.arc(backX, backY, 4 + Math.abs(Math.sin(t * 20)) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawCargoHook(ctx, game) {
    const cfg = game.map.hook || game.map.cargoHook;
    const hk = game.hook || game.cargoHook;
    if (!cfg || !hk) return;
    const T = TILE;
    const t = game.time;
    const x0 = cfg.x * T;
    const x1 = (cfg.x + cfg.w) * T;
    const w = x1 - x0;
    const h = (cfg.h || 2) * T;
    const yMin = Math.min(cfg.startY, cfg.endY) * T;
    const yMax = (Math.max(cfg.startY, cfg.endY) + (cfg.h || 2)) * T;
    const px = (cfg.pivotX ?? cfg.x + cfg.w / 2) * T;
    const py = (cfg.pivotY ?? 2.2) * T;
    const view = this.view;
    if (view && (x1 + 100 < view.x0 || x0 - 100 > view.x1 || yMax + 80 < view.y0 || py - 90 > view.y1)) return;
    const active = hk.state === 'warn' || hk.state === 'swing';
    const pulseSpeed = hk.state === 'warn' ? 13 : 18;
    const lane = game.map.lane;
    const laneTop = (lane ? lane.y : Math.min(cfg.startY, cfg.endY)) * T;
    const laneBot = (lane ? lane.y + lane.h : Math.max(cfg.startY, cfg.endY) + (cfg.h || 2)) * T;
    const cx = x0 + w / 2;
    const cy = hk.y + h / 2;
    ctx.save();

    // Ground hazard corridor glow while warning or swinging
    if (active) {
      const pulse = 0.3 + 0.7 * Math.abs(Math.sin(t * pulseSpeed));
      ctx.save();
      ctx.fillStyle = `rgba(255, 140, 60, ${0.05 + pulse * 0.12})`;
      ctx.fillRect(x0, yMin, w, yMax - yMin);
      ctx.strokeStyle = `rgba(255, 190, 100, ${0.36 + pulse * 0.42})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 9]);
      ctx.strokeRect(x0, yMin, w, yMax - yMin);
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Warning light fixtures at the corners of the lane crossing
    const strobes = [
      { x: x0 - 18, y: laneTop - 10, phase: 0 },
      { x: x1 + 18, y: laneTop - 10, phase: Math.PI },
      { x: x0 - 18, y: laneBot + 10, phase: Math.PI },
      { x: x1 + 18, y: laneBot + 10, phase: 0 },
    ];
    for (const s of strobes) {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(s.x + 2, s.y + 4, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a2228';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 125, 135, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const pulse = active ? 0.25 + 0.75 * Math.abs(Math.sin(t * pulseSpeed + s.phase)) : 0.12;
      ctx.fillStyle = active ? `rgba(255, 182, 82, ${0.35 + pulse * 0.65})` : 'rgba(160, 100, 45, 0.5)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      if (active) {
        ctx.fillStyle = `rgba(255, 244, 210, ${pulse * 0.9})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Overhead gantry beam and winch at the pivot
    ctx.fillStyle = '#202a31';
    this.roundRect(ctx, px - 64, py - 12, 128, 20, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(115,135,148,0.55)';
    ctx.lineWidth = 1.4;
    for (let i = -52; i < 52; i += 16) {
      ctx.beginPath();
      ctx.moveTo(px + i, py - 7);
      ctx.lineTo(px + i + 8, py + 3);
      ctx.lineTo(px + i + 16, py - 7);
      ctx.stroke();
    }
    ctx.fillStyle = '#37454f';
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f161b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#d8a32c';
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Cable from winch to hook block
    const swingSway = hk.state === 'warn' ? Math.sin(t * 9) * 3 : 0;
    const hookX = cx + swingSway;
    const hookY = cy;
    const topY = py + 8;
    const blockY = hookY - 10;
    ctx.strokeStyle = '#0d1216';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(px, topY);
    ctx.lineTo(hookX, blockY - 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,205,215,0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px - 1, topY);
    ctx.lineTo(hookX - 1, blockY - 8);
    ctx.stroke();

    // Hook block and curved claw
    ctx.save();
    ctx.translate(hookX, hookY);
    const tilt = hk.state === 'warn' ? Math.sin(t * 9) * 0.06 : hk.state === 'swing' ? Math.sin(t * 15) * 0.08 : 0;
    ctx.rotate(tilt);
    ctx.fillStyle = '#28343c';
    this.roundRect(ctx, -27, -26, 54, 26, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e8b54a';
    ctx.fillRect(-23, -13, 46, 4);
    ctx.fillStyle = '#141b20';
    for (let i = -21; i < 21; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, -17);
      ctx.lineTo(i + 5, -17);
      ctx.lineTo(i + 9, -13);
      ctx.lineTo(i + 4, -13);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#10161b';
    ctx.beginPath();
    ctx.arc(-12, -20, 4.5, 0, Math.PI * 2);
    ctx.arc(12, -20, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c1114';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(2, 5, 18, -0.25 * Math.PI, 0.95 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = '#7e8d97';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(2, 5, 18, -0.25 * Math.PI, 0.95 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#9fb0ba';
    ctx.beginPath();
    ctx.moveTo(-12, 15);
    ctx.lineTo(-22, 22);
    ctx.lineTo(-7, 22);
    ctx.closePath();
    ctx.fill();
    const bPulse = active ? 0.4 + 0.6 * Math.abs(Math.sin(t * pulseSpeed)) : 0.22;
    ctx.fillStyle = `rgba(255, 128, 78, ${0.35 + bPulse * 0.65})`;
    ctx.beginPath();
    ctx.arc(0, -29, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 236, 195, ${bPulse * 0.85})`;
    ctx.beginPath();
    ctx.arc(0, -29, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Swing motion streaks while moving
    if (hk.state === 'swing') {
      ctx.strokeStyle = 'rgba(255, 205, 130, 0.35)';
      ctx.lineWidth = 2;
      const dir = hk.toY >= hk.fromY ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        const yy = cy - dir * (18 + i * 14);
        ctx.beginPath();
        ctx.moveTo(cx - 34 - i * 6, yy);
        ctx.lineTo(cx + 34 + i * 6, yy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawSkylightHazard(ctx, game) {
    const cfg = game.map.skylight;
    const sk = game.skylight;
    if (!cfg || !sk || sk.state === 'idle') return;
    const zones = cfg.zones || [];
    const zone = sk.zone || zones[sk.zoneIndex >= 0 ? sk.zoneIndex % zones.length : 0];
    if (!zone) return;
    const T = TILE;
    const x = zone.x * T;
    const y = zone.y * T;
    const w = zone.w * T;
    const h = zone.h * T;
    const t = game.time;
    const warn = sk.state === 'warn';
    const pulse = 0.3 + 0.7 * Math.abs(Math.sin(t * (warn ? 11 : 19)));
    ctx.save();
    // marked ground zone fill
    ctx.fillStyle = warn ? `rgba(255, 185, 85, ${0.1 + pulse * 0.14})` : `rgba(210, 238, 255, ${0.24 + pulse * 0.16})`;
    ctx.fillRect(x, y, w, h);
    // hazard hatching
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 3, y + 3, w - 6, h - 6);
    ctx.clip();
    ctx.strokeStyle = warn ? `rgba(255, 205, 110, ${0.2 + pulse * 0.26})` : 'rgba(220, 242, 255, 0.48)';
    ctx.lineWidth = 5;
    for (let i = -h; i < w + h; i += 26) {
      ctx.beginPath();
      ctx.moveTo(x + i, y + h);
      ctx.lineTo(x + i + h, y);
      ctx.stroke();
    }
    ctx.restore();
    // pulsing dashed border
    ctx.strokeStyle = warn ? `rgba(255, 210, 120, ${0.5 + pulse * 0.5})` : `rgba(235, 248, 255, 0.9)`;
    ctx.lineWidth = 3.5;
    ctx.setLineDash(warn ? [12, 8] : [6, 5]);
    ctx.lineDashOffset = warn ? -t * 26 : 0;
    ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    ctx.setLineDash([]);
    // flickering corner warning lamps
    const lamps = [
      [x + 8, y + 8, 0],
      [x + w - 8, y + 8, Math.PI],
      [x + 8, y + h - 8, Math.PI],
      [x + w - 8, y + h - 8, 0],
    ];
    for (const [lx, ly, phase] of lamps) {
      const lp = 0.25 + 0.75 * Math.abs(Math.sin(t * (warn ? 13 : 20) + phase));
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.arc(lx + 1.5, ly + 2.5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d242b';
      ctx.beginPath();
      ctx.arc(lx, ly, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 130, 145, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = warn ? `rgba(255, 194, 92, ${0.35 + lp * 0.65})` : `rgba(220, 245, 255, ${0.5 + lp * 0.5})`;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 246, 214, ${lp * 0.9})`;
      ctx.beginPath();
      ctx.arc(lx, ly, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // shattering flash and falling shard streaks
    if (!warn) {
      const k = clamp((sk.timer || 0) / Math.max(0.01, sk.collapseMax || cfg.collapse || 1.6), 0, 1);
      const grad = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
      grad.addColorStop(0, `rgba(235, 248, 255, ${0.55 * k})`);
      grad.addColorStop(0.55, `rgba(160, 215, 255, ${0.26 * k})`);
      grad.addColorStop(1, 'rgba(120, 190, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 20, y - 20, w + 40, h + 40);
      ctx.strokeStyle = `rgba(230, 246, 255, ${0.6 * k})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 18; i++) {
        const sx = x + ((i * 73) % Math.max(1, w));
        const sy = y + ((i * 37) % Math.max(1, h));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 4, sy + 12);
        ctx.stroke();
      }
    }
    // warning stencil
    const label = warn ? 'SKYLIGHT FALLING' : 'GLASS!';
    const lx = x + w / 2;
    const ly = y + h / 2;
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
    this.roundRect(ctx, lx - tw / 2, ly - 11, tw, 22, 5);
    ctx.fill();
    ctx.fillStyle = warn ? `rgba(255, 221, 150, ${0.75 + pulse * 0.25})` : 'rgba(245, 252, 255, 0.95)';
    ctx.fillText(label, lx, ly + 1);
    ctx.restore();
  }

  drawCrate(ctx, game) {
    const c = game.map.crate;
    const t = game.time;
    const pulse = 0.5 + Math.sin(t * 2.4) * 0.5;
    // shop radius ring and ground glow
    ctx.save();
    const ringGrad = ctx.createRadialGradient(c.x, c.y, 20, c.x, c.y, 116);
    ringGrad.addColorStop(0, `rgba(90,210,216,${0.06 + pulse * 0.06})`);
    ringGrad.addColorStop(0.75, `rgba(90,210,216,${0.03 + pulse * 0.03})`);
    ringGrad.addColorStop(1, 'rgba(90,210,216,0)');
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 116, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(90,210,216,${0.16 + pulse * 0.14})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = -t * 10;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 108, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // crate body with beveled metal and warm lid highlights
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 9, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    const bodyGrad = ctx.createLinearGradient(0, -18, 0, 18);
    bodyGrad.addColorStop(0, '#5d6f5c');
    bodyGrad.addColorStop(0.35, '#425442');
    bodyGrad.addColorStop(1, '#26332a');
    ctx.fillStyle = bodyGrad;
    this.roundRect(ctx, -21, -17, 42, 34, 4.5);
    ctx.fill();
    ctx.strokeStyle = '#131c15';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // lid top
    const lidGrad = ctx.createLinearGradient(0, -15, 0, -5);
    lidGrad.addColorStop(0, '#7d9372');
    lidGrad.addColorStop(1, '#4a5e48');
    ctx.fillStyle = lidGrad;
    this.roundRect(ctx, -18, -14, 36, 10, 2.4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // corner brackets
    ctx.fillStyle = '#202922';
    this.roundRect(ctx, -21, -17, 7, 7, 1.5);
    ctx.fill();
    this.roundRect(ctx, 14, -17, 7, 7, 1.5);
    ctx.fill();
    this.roundRect(ctx, -21, 10, 7, 7, 1.5);
    ctx.fill();
    this.roundRect(ctx, 14, 10, 7, 7, 1.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (const [bx, by] of [
      [-18, -14],
      [17, -14],
      [-18, 13],
      [17, 13],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // center latch and hazard stripe
    ctx.fillStyle = '#2d382f';
    ctx.fillRect(-18, 2, 36, 3.5);
    ctx.fillStyle = 'rgba(240,181,65,0.65)';
    for (let i = -16; i < 15; i += 8) ctx.fillRect(i, 2.5, 4, 2.5);
    ctx.fillStyle = '#1b241d';
    this.roundRect(ctx, -4, -2, 8, 9, 1.6);
    ctx.fill();
    ctx.fillStyle = '#8b9a8e';
    ctx.beginPath();
    ctx.arc(0, 2.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // glowing emblem recess
    const emblemR = 10 + pulse * 1.2;
    const emblemGlow = ctx.createRadialGradient(0, 7, 1, 0, 7, emblemR * 1.9);
    emblemGlow.addColorStop(0, `rgba(90,210,216,${0.4 + pulse * 0.3})`);
    emblemGlow.addColorStop(1, 'rgba(90,210,216,0)');
    ctx.fillStyle = emblemGlow;
    ctx.beginPath();
    ctx.arc(0, 7, emblemR * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c2a2c';
    ctx.beginPath();
    ctx.arc(0, 7, 7.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(90,210,216,${0.75 + pulse * 0.25})`;
    ctx.beginPath();
    ctx.moveTo(0, 0.2);
    ctx.lineTo(6, 3.6);
    ctx.lineTo(6, 9);
    ctx.lineTo(0, 12.6);
    ctx.lineTo(-6, 9);
    ctx.lineTo(-6, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#082225';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 0, 7.4);
    // indicator lamps
    ctx.fillStyle = pulse > 0.5 ? '#7fe3f5' : '#2f6c72';
    ctx.beginPath();
    ctx.arc(-15, -9, 1.7, 0, Math.PI * 2);
    ctx.arc(15, -9, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSupplies(ctx, game) {
    for (const s of game.map.supplies) {
      const used = s.usedWave === game.wave;
      const t = game.time;
      const bob = Math.sin(t * 3 + s.x) * 1.5;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(2, 12, 15, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      const colors = {
        boards: ['#8a6035', '#d7b16a', '▤'],
        med: ['#d9d5c8', '#c53a3a', '+'],
        ammo: ['#4f5b3a', '#d7c37a', '•'],
        food: ['#9a5a2a', '#f0b541', '◆'],
      };
      const [base, accent, glyph] = colors[s.type] || colors.boards;
      ctx.globalAlpha = used ? 0.42 : 1;
      if (game.map.theme?.style === 'amusement') {
        // carnival supply crate with striped awning and gold trim
        ctx.fillStyle = '#f0e2c4';
        this.roundRect(ctx, -15, -13, 30, 26, 4);
        ctx.fill();
        ctx.strokeStyle = '#2a1d22';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#d6485c';
        for (let i = 0; i < 5; i++) {
          if (i % 2 === 0) ctx.fillRect(-13 + i * 5.6, -11, 5.6, 9);
        }
        ctx.fillStyle = '#f0b541';
        ctx.fillRect(-15, -2, 30, 5);
        ctx.fillStyle = '#4a2c38';
        ctx.fillRect(-15, -13, 5, 26);
        ctx.fillRect(10, -13, 5, 26);
        ctx.fillStyle = '#fff7e0';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, 8);
        if (!used) {
          ctx.strokeStyle = `rgba(255,205,130,${0.4 + Math.sin(t * 4 + s.x) * 0.22})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-18, -17, 36, 34);
        }
      } else if (game.map.theme?.style === 'hospital') {
        // emergency medical case: pale steel shell with teal bands and red cross
        ctx.fillStyle = '#d5e2dc';
        this.roundRect(ctx, -15, -13, 30, 26, 4);
        ctx.fill();
        ctx.strokeStyle = '#203136';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#7fd3c4';
        ctx.fillRect(-15, -4, 30, 8);
        ctx.fillStyle = '#31484d';
        ctx.fillRect(-15, -13, 5, 26);
        ctx.fillRect(10, -13, 5, 26);
        ctx.fillStyle = '#d94a3c';
        ctx.fillRect(-3, -10, 6, 16);
        ctx.fillRect(-8, -5, 16, 6);
        ctx.fillStyle = '#173035';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, 8);
        if (!used) {
          ctx.strokeStyle = `rgba(143,227,208,${0.4 + Math.sin(t * 4 + s.x) * 0.22})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-18, -17, 36, 34);
        }
      } else if (game.map.theme?.style === 'cargo') {
        // storm-lashed shipping crate with steel straps and hazard trim
        ctx.fillStyle = '#4b3b2d';
        this.roundRect(ctx, -15, -13, 30, 26, 3);
        ctx.fill();
        ctx.strokeStyle = '#171d21';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#d7b16a';
        ctx.fillRect(-13, -3, 26, 6);
        ctx.fillStyle = '#2f3a41';
        ctx.fillRect(-15, -13, 5, 26);
        ctx.fillRect(10, -13, 5, 26);
        ctx.fillStyle = '#ffb347';
        ctx.fillRect(-9, -10, 18, 3);
        ctx.fillRect(-9, 7, 18, 3);
        ctx.fillStyle = '#fff7e0';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, 1);
        if (!used) {
          ctx.strokeStyle = `rgba(255,180,80,${0.4 + Math.sin(t * 4 + s.x) * 0.22})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-18, -17, 36, 34);
        }
      } else if (game.map.theme?.style === 'harbor') {
        // salvaged dock chest: riveted green steel lashed with rope
        ctx.fillStyle = '#36453f';
        this.roundRect(ctx, -15, -13, 30, 26, 3);
        ctx.fill();
        ctx.strokeStyle = '#131a17';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#48594f';
        this.roundRect(ctx, -13, -11, 26, 10, 2);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.fillRect(-12, -2, 24, 6);
        // steel corner brackets
        ctx.fillStyle = '#1c2622';
        ctx.fillRect(-15, -13, 6, 6);
        ctx.fillRect(9, -13, 6, 6);
        ctx.fillRect(-15, 7, 6, 6);
        ctx.fillRect(9, 7, 6, 6);
        // rope lashing
        ctx.strokeStyle = 'rgba(214,190,140,0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-15, -6);
        ctx.lineTo(15, 8);
        ctx.moveTo(-15, 8);
        ctx.lineTo(15, -6);
        ctx.stroke();
        ctx.fillStyle = '#fff7e0';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, 1);
        if (!used) {
          ctx.strokeStyle = `rgba(255,179,71,${0.4 + Math.sin(t * 4 + s.x) * 0.22})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-18, -17, 36, 34);
        }
      } else if (game.map.theme?.style === 'subway') {
        // emergency station locker case with hazard trim
        ctx.fillStyle = '#333e45';
        this.roundRect(ctx, -15, -13, 30, 26, 4);
        ctx.fill();
        ctx.strokeStyle = '#11171b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.fillRect(-13, -4, 26, 8);
        ctx.fillStyle = '#f0b541';
        ctx.fillRect(-15, -13, 5, 4);
        ctx.fillRect(10, -13, 5, 4);
        ctx.fillRect(-15, 9, 5, 4);
        ctx.fillRect(10, 9, 5, 4);
        ctx.fillStyle = '#fff7e0';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, 0);
        if (!used) {
          ctx.strokeStyle = `rgba(127,227,245,${0.35 + Math.sin(t * 4 + s.x) * 0.2})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-18, -17, 36, 34);
        }
      } else if (game.map.theme?.style === 'rooftop') {
        // rooftop emergency cache: hazard-striped steel crate with skylight trim
        ctx.fillStyle = '#2f3942';
        this.roundRect(ctx, -15, -13, 30, 26, 4);
        ctx.fill();
        ctx.strokeStyle = '#10161c';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#e8b54a';
        ctx.fillRect(-13, -9, 26, 3);
        ctx.fillRect(-13, 6, 26, 3);
        ctx.fillStyle = '#1a2026';
        for (let i = -13; i < 13; i += 8) {
          ctx.beginPath();
          ctx.moveTo(i, -9);
          ctx.lineTo(i + 4, -9);
          ctx.lineTo(i + 8, -6);
          ctx.lineTo(i + 4, -6);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(i, 9);
          ctx.lineTo(i + 4, 9);
          ctx.lineTo(i + 8, 6);
          ctx.lineTo(i + 4, 6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = accent;
        ctx.fillRect(-12, -3, 24, 6);
        ctx.fillStyle = '#eaf6ff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, 1);
        if (!used) {
          ctx.strokeStyle = `rgba(160,215,250,${0.4 + Math.sin(t * 4 + s.x) * 0.22})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-18, -17, 36, 34);
        }
      } else {
        ctx.fillStyle = base;
        this.roundRect(ctx, -14, -12, 28, 24, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.fillRect(-14, -3, 28, 6);
        ctx.fillStyle = '#fff7e0';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, 0, 0);
        if (!used) {
          ctx.strokeStyle = `rgba(255,220,140,${0.35 + Math.sin(t * 4 + s.x) * 0.2})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-18, -16, 36, 32);
        }
      }
      ctx.restore();
    }
  }

  drawPickups(ctx, game) {
    const t = game.time;
    for (const p of game.pickups) {
      const bob = Math.sin(t * 5 + p.seed) * 2;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 10 - bob, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // soft pickup halo
      const haloCol =
        p.type === 'ammo'
          ? '235,210,120'
          : p.type === 'health'
            ? '110,235,165'
            : p.type === 'points'
              ? '255,210,95'
              : p.type === 'supply_pack'
                ? '255,220,120'
                : p.type.startsWith('trinket_')
                  ? '255,214,120'
                  : '145,220,232';
      const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 17);
      halo.addColorStop(0, `rgba(${haloCol},0.32)`);
      halo.addColorStop(0.55, `rgba(${haloCol},0.11)`);
      halo.addColorStop(1, `rgba(${haloCol},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      if (p.type === 'ammo') {
        const ag = ctx.createLinearGradient(0, -7, 0, 7);
        ag.addColorStop(0, '#6c7a4b');
        ag.addColorStop(1, '#3d472c');
        ctx.fillStyle = ag;
        this.roundRect(ctx, -9.5, -7.5, 19, 15, 3);
        ctx.fill();
        ctx.strokeStyle = '#1d2414';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(-7.5, -6, 15, 2);
        ctx.fillStyle = '#e8d27a';
        ctx.fillRect(-6, -3, 12, 2.6);
        ctx.fillRect(-6, 2, 12, 2);
        ctx.fillStyle = '#a8862f';
        ctx.fillRect(-6, -0.6, 12, 1.4);
        ctx.fillStyle = '#2a3020';
        ctx.fillRect(-2.4, -7.5, 4.8, 15);
      } else if (p.type === 'health') {
        const hg = ctx.createLinearGradient(0, -8, 0, 8);
        hg.addColorStop(0, '#f6f3e9');
        hg.addColorStop(1, '#c9c4b4');
        ctx.fillStyle = hg;
        this.roundRect(ctx, -8.5, -8.5, 17, 17, 3.4);
        ctx.fill();
        ctx.strokeStyle = '#6f6a5c';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(-6.6, -7, 13, 1.6);
        ctx.fillStyle = '#c53a3a';
        ctx.beginPath();
        this.roundRect(ctx, -2.2, -6, 4.4, 12, 1);
        ctx.fill();
        this.roundRect(ctx, -6, -2.2, 12, 4.4, 1);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillRect(-1.2, -5, 1.2, 10);
      } else if (p.type === 'supply_pack') {
        const pulse = 0.7 + 0.3 * Math.sin(t * 5 + p.seed);
        ctx.strokeStyle = `rgba(255,220,125,${0.38 + pulse * 0.45})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 14 + pulse * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        // pack body
        const bg = ctx.createLinearGradient(0, -9, 0, 9);
        bg.addColorStop(0, '#c4ae6a');
        bg.addColorStop(0.55, '#8b7844');
        bg.addColorStop(1, '#4b4026');
        ctx.fillStyle = bg;
        this.roundRect(ctx, -9.5, -8.5, 19, 17, 4);
        ctx.fill();
        ctx.strokeStyle = '#211b0e';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // shoulder straps and top handle
        ctx.fillStyle = '#302a1b';
        ctx.fillRect(-6, -8.5, 3, 4.4);
        ctx.fillRect(3, -8.5, 3, 4.4);
        ctx.strokeStyle = '#2a2314';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -9, 3.2, Math.PI, 0);
        ctx.stroke();
        // glowing core
        ctx.fillStyle = `rgba(255,232,140,${0.7 + pulse * 0.3})`;
        this.roundRect(ctx, -4.2, -4, 8.4, 9, 2);
        ctx.fill();
        ctx.fillStyle = '#fffbe2';
        ctx.fillRect(-1.2, -2.6, 2.4, 6);
        ctx.fillStyle = '#ffd678';
        ctx.fillRect(-7, 5, 14, 1.8);
      } else if (p.type.startsWith('comp_')) {
        const cid = p.type.slice(5);
        const comp = COMPONENTS[cid] || { color: '#9fe4ea' };
        const col = comp.color;
        ctx.strokeStyle = `rgba(255,255,255,${0.28 + Math.sin(t * 6 + p.seed) * 0.12})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.stroke();
        if (cid === 'barrel') {
          ctx.fillStyle = '#8a6a3c';
          this.roundRect(ctx, -8, -6, 16, 12, 3);
          ctx.fill();
          ctx.fillStyle = '#d2a760';
          ctx.fillRect(-6, -3, 12, 2);
          ctx.fillRect(-6, 2, 12, 2);
          ctx.strokeStyle = 'rgba(0,0,0,0.5)';
          ctx.lineWidth = 1.4;
          this.roundRect(ctx, -8, -6, 16, 12, 3);
          ctx.stroke();
        } else if (cid === 'sawblade') {
          ctx.fillStyle = '#b8c2cc';
          ctx.beginPath();
          for (let i = 0; i < 12; i++) {
            const rr = i % 2 === 0 ? 10 : 7.5;
            const a = (i / 12) * Math.PI * 2 + t * 0.6;
            const x = Math.cos(a) * rr;
            const y = Math.sin(a) * rr;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#3a4148';
          ctx.beginPath();
          ctx.arc(0, 0, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (cid === 'energy_core') {
          ctx.fillStyle = 'rgba(90,210,216,0.35)';
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5ad2d8';
          ctx.beginPath();
          ctx.arc(0, 0, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e7ffff';
          ctx.beginPath();
          ctx.arc(-1.5, -1.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#c0562c';
          this.roundRect(ctx, -6, -8, 12, 16, 4);
          ctx.fill();
          ctx.fillStyle = '#f59a55';
          ctx.fillRect(-6, -7, 12, 3);
          ctx.fillStyle = '#3a2a20';
          ctx.fillRect(-2, -11, 4, 4);
          ctx.strokeStyle = 'rgba(0,0,0,0.5)';
          ctx.lineWidth = 1.4;
          this.roundRect(ctx, -6, -8, 12, 16, 4);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (p.type.startsWith('trinket_')) {
        const tid = p.type.slice(8);
        const pulse = 0.72 + 0.28 * Math.sin(t * 5 + p.seed);
        ctx.strokeStyle = `rgba(255,214,120,${0.35 + pulse * 0.4})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
        ctx.stroke();
        if (tid === 'lucky_coin') {
          const cg = ctx.createRadialGradient(-2.5, -3, 1, 0, 0, 9);
          cg.addColorStop(0, '#fff4c4');
          cg.addColorStop(0.55, '#f0b541');
          cg.addColorStop(1, '#9a6a1e');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#6b4612';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(107,70,18,0.75)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
          ctx.stroke();
          if (Math.sin(t * 4 + p.seed) > 0.55) {
            ctx.strokeStyle = 'rgba(255,246,200,0.9)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(9, -10);
            ctx.lineTo(9, -4);
            ctx.moveTo(6, -7);
            ctx.lineTo(12, -7);
            ctx.stroke();
          }
        } else {
          // chain loop
          ctx.strokeStyle = '#c9a24e';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, -9.5, 3.2, Math.PI * 0.15, Math.PI * 0.85, true);
          ctx.stroke();
          // amulet body
          const tg = ctx.createLinearGradient(0, -9, 0, 9);
          tg.addColorStop(0, '#fff1bd');
          tg.addColorStop(0.55, '#f0b541');
          tg.addColorStop(1, '#9a6a1e');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.moveTo(0, -8.5);
          ctx.lineTo(8, 0);
          ctx.lineTo(0, 9.5);
          ctx.lineTo(-8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#6b4612';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          // gem centre
          ctx.fillStyle = '#e2533c';
          ctx.beginPath();
          ctx.arc(0, 0.4, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.arc(-0.8, -0.5, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const pg = ctx.createLinearGradient(-9, -9, 9, 9);
        pg.addColorStop(0, '#ffe28f');
        pg.addColorStop(0.5, '#f0b541');
        pg.addColorStop(1, '#b47a1f');
        ctx.fillStyle = pg;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? 9.5 : 4.2;
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2 + Math.sin(t * 2 + p.seed) * 0.08;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#7a5515';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(-2.4, -2.6, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawAirdropCrate(ctx, scale, pulse, landed) {
    ctx.save();
    ctx.scale(scale, scale);
    // drop shadow on the crate itself
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(2, 14, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // steel emergency crate body
    const body = ctx.createLinearGradient(0, -14, 0, 14);
    body.addColorStop(0, '#d8a13f');
    body.addColorStop(0.5, '#a96f24');
    body.addColorStop(1, '#6e4717');
    ctx.fillStyle = body;
    this.roundRect(ctx, -16, -14, 32, 28, 4);
    ctx.fill();
    ctx.strokeStyle = '#2a1c0b';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // lid band and hazard stripes
    ctx.fillStyle = 'rgba(255,235,180,0.28)';
    ctx.fillRect(-13, -11, 26, 3);
    ctx.fillStyle = '#2d2518';
    ctx.fillRect(-16, 2, 32, 4);
    ctx.fillStyle = '#ffcf6a';
    for (let i = -14; i < 13; i += 8) ctx.fillRect(i, 2.6, 4, 2.8);
    // corner brackets
    ctx.fillStyle = '#3a2a14';
    ctx.fillRect(-16, -14, 5, 5);
    ctx.fillRect(11, -14, 5, 5);
    ctx.fillRect(-16, 9, 5, 5);
    ctx.fillRect(11, 9, 5, 5);
    // emergency cross emblem
    ctx.fillStyle = '#fff3d0';
    ctx.fillRect(-2.2, -8.6, 4.4, 9.6);
    ctx.fillRect(-5, -5.8, 10, 4);
    // status lamp
    ctx.fillStyle = landed ? (pulse > 0.5 ? '#8dffb0' : '#3d8a57') : '#ff7a4a';
    ctx.beginPath();
    ctx.arc(0, 9.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawAirdrop(ctx, game) {
    const a = game.airdrop;
    if (!a || !a.zone || a.state === 'idle') return;
    const t = game.time;
    const zx = a.zone.x;
    const zy = a.zone.y;
    const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);
    ctx.save();
    if (a.state === 'incoming') {
      const progress = clamp(1 - a.telegraph / (a.totalTelegraph || 1), 0, 1);
      // landing zone telegraph ring
      ctx.strokeStyle = `rgba(255,150,70,${0.45 + pulse * 0.45})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -t * 22;
      ctx.beginPath();
      ctx.arc(zx, zy, 36 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // pulsing target cross
      const crossR = 12 + pulse * 4;
      ctx.strokeStyle = `rgba(255,205,130,${0.65 + pulse * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(zx - crossR, zy);
      ctx.lineTo(zx + crossR, zy);
      ctx.moveTo(zx, zy - crossR);
      ctx.lineTo(zx, zy + crossR);
      ctx.stroke();
      // smoke flare canister on the ground
      const flare = ctx.createRadialGradient(zx, zy, 1, zx, zy, 42 + pulse * 10);
      flare.addColorStop(0, `rgba(255,150,80,${0.45 + pulse * 0.25})`);
      flare.addColorStop(0.55, `rgba(255,95,55,${0.18 + pulse * 0.12})`);
      flare.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(zx, zy, 46 + pulse * 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6f3c';
      ctx.beginPath();
      ctx.arc(zx, zy, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd9a6';
      ctx.beginPath();
      ctx.arc(zx - 1, zy - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // descending crate + parachute
      const alt = (1 - progress) * 300;
      const cy = zy - alt;
      // ground shadow shrinks as crate gets higher
      ctx.fillStyle = `rgba(0,0,0,${0.18 + progress * 0.24})`;
      ctx.beginPath();
      ctx.ellipse(zx, zy + 4, 16 * (0.5 + progress * 0.5), 8 * (0.5 + progress * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();
      if (alt < 420) {
        const crateScale = 0.62 + progress * 0.38;
        // suspension lines
        ctx.strokeStyle = 'rgba(235,225,200,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(zx - 15, cy - 12);
        ctx.lineTo(zx - 24, cy - 43);
        ctx.moveTo(zx + 15, cy - 12);
        ctx.lineTo(zx + 24, cy - 43);
        ctx.moveTo(zx, cy - 14);
        ctx.lineTo(zx, cy - 45);
        ctx.stroke();
        // canopy
        const cw = 34 * crateScale;
        const ch = 19 * crateScale;
        const canopy = ctx.createLinearGradient(0, cy - 58, 0, cy - 34);
        canopy.addColorStop(0, '#f6ecd0');
        canopy.addColorStop(0.5, '#d8c59a');
        canopy.addColorStop(1, '#9b8557');
        ctx.fillStyle = canopy;
        ctx.beginPath();
        ctx.ellipse(zx, cy - 44, cw, ch, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(70,50,25,0.62)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(190,70,50,0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(zx - cw * 0.45, cy - 44);
        ctx.lineTo(zx - cw * 0.16, cy - 44 - ch * 0.75);
        ctx.moveTo(zx + cw * 0.45, cy - 44);
        ctx.lineTo(zx + cw * 0.16, cy - 44 - ch * 0.75);
        ctx.stroke();
      }
      ctx.restore();
      if (alt < 420) {
        // draw the descending crate at its actual position
        ctx.save();
        ctx.translate(zx, cy);
        this.drawAirdropCrate(ctx, 0.62 + progress * 0.38, pulse, false);
        ctx.restore();
      }
      return;
    }
    // landed crate
    const glow = ctx.createRadialGradient(zx, zy, 3, zx, zy, 62);
    glow.addColorStop(0, `rgba(255,190,90,${0.28 + pulse * 0.16})`);
    glow.addColorStop(0.55, `rgba(255,150,60,${0.12 + pulse * 0.08})`);
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(zx, zy, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,214,120,${0.42 + pulse * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(zx, zy, 30 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(zx, zy);
    this.drawAirdropCrate(ctx, 1, pulse, true);
    ctx.restore();
    // remaining-life bar
    const lifeRatio = clamp(a.crateLife / (a.crateMaxLife || 60), 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    this.roundRect(ctx, zx - 20, zy + 22, 40, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = lifeRatio > 0.3 ? '#ffd678' : '#e2533c';
    this.roundRect(ctx, zx - 19, zy + 23, Math.max(2, 38 * lifeRatio), 3, 1.5);
    ctx.fill();
    ctx.restore();
  }

  drawTraps(ctx, game) {
    const t = game.time;
    for (const tr of game.traps || []) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 6 + tr.seed);
      ctx.save();
      ctx.translate(tr.x, tr.y);
      // ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(2, 4, 17, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // steel base plate
      ctx.fillStyle = '#2c241b';
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#100d09';
      ctx.lineWidth = 2;
      ctx.stroke();
      // jagged jaw ring
      const teeth = 10;
      const inner = tr.armed ? 6.2 : 4.2;
      ctx.fillStyle = tr.armed ? '#bfc8cf' : '#7f878d';
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const a1 = ((i + 0.5) / teeth) * Math.PI * 2;
        const a2 = ((i + 1) / teeth) * Math.PI * 2;
        const x0 = Math.cos(a0) * 13;
        const y0 = Math.sin(a0) * 13;
        const x1 = Math.cos(a1) * inner;
        const y1 = Math.sin(a1) * inner;
        const x2 = Math.cos(a2) * 13;
        const y2 = Math.sin(a2) * 13;
        if (i === 0) ctx.moveTo(x0, y0);
        else ctx.lineTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,24,26,0.65)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // hinge bar and spring ends
      ctx.strokeStyle = '#59636b';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-13.5, 0);
      ctx.lineTo(13.5, 0);
      ctx.stroke();
      ctx.fillStyle = '#939da5';
      ctx.beginPath();
      ctx.arc(-14.5, 0, 2.2, 0, Math.PI * 2);
      ctx.arc(14.5, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // trigger plate and status lamp
      ctx.fillStyle = tr.armed ? '#6f5a3a' : '#4b4031';
      ctx.beginPath();
      ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1a140e';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = tr.armed ? (pulse > 0.5 ? '#ff9c52' : '#7a3a1c') : `rgba(255,190,110,${0.35 + pulse * 0.35})`;
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      if (!tr.armed) {
        // closed jaws during arming with a progress arc
        ctx.fillStyle = 'rgba(150,160,168,0.52)';
        ctx.beginPath();
        ctx.arc(0, 0, 10.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#343c42';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        const prog = clamp(1 - tr.armLeft / (tr.armTotal || 1), 0, 1);
        ctx.strokeStyle = 'rgba(255,190,110,0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffcf8a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        ctx.stroke();
      } else {
        ctx.strokeStyle = `rgba(255,170,90,${0.16 + pulse * 0.2})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 16 + pulse * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawBarrels(ctx, game) {
    const t = game.time;
    for (const b of game.barrels || []) {
      if (b.state === 'spent') continue;
      const fusing = b.state === 'fusing';
      const fuseProgress = fusing ? clamp(1 - b.fuse / (b.fuseMax || 0.45), 0, 1) : 0;
      const flicker = fusing ? (Math.sin(t * (34 + fuseProgress * 26)) > 0 ? 1 : 0.25) : 0;
      ctx.save();
      ctx.translate(b.x, b.y);
      // ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(2, 5, 17, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // red steel drum
      const grad = ctx.createLinearGradient(-13, -10, 13, 14);
      grad.addColorStop(0, '#d44732');
      grad.addColorStop(0.48, '#a52d23');
      grad.addColorStop(1, '#671b17');
      ctx.fillStyle = grad;
      this.roundRect(ctx, -12, -12, 24, 26, 4);
      ctx.fill();
      ctx.strokeStyle = '#2a1010';
      ctx.lineWidth = 2;
      ctx.stroke();
      // open top rim
      ctx.fillStyle = '#4d1714';
      ctx.beginPath();
      ctx.ellipse(0, -12, 11.5, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e06a4d';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#2a1010';
      ctx.beginPath();
      ctx.ellipse(0, -12, 7.5, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();
      // hazard band
      ctx.fillStyle = '#e8b53d';
      ctx.fillRect(-12, -1, 24, 6);
      ctx.fillStyle = '#2a1c0c';
      for (let i = -12; i < 11; i += 7) {
        ctx.beginPath();
        ctx.moveTo(i, -1);
        ctx.lineTo(i + 3.5, -1);
        ctx.lineTo(i + 6, 5);
        ctx.lineTo(i + 2.5, 5);
        ctx.closePath();
        ctx.fill();
      }
      // rolled steel ribs
      ctx.strokeStyle = 'rgba(40,12,10,0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-11.5, -7);
      ctx.lineTo(11.5, -7);
      ctx.moveTo(-11.5, 9);
      ctx.lineTo(11.5, 9);
      ctx.stroke();
      // fuel diamond emblem
      ctx.fillStyle = 'rgba(20,8,7,0.78)';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(2.4, 0);
      ctx.lineTo(0, 4);
      ctx.lineTo(-2.4, 0);
      ctx.closePath();
      ctx.fill();
      // paint highlight
      ctx.fillStyle = 'rgba(255,220,190,0.22)';
      ctx.fillRect(-9.5, -10, 2.4, 16);
      if (fusing) {
        const glowR = 28 + fuseProgress * 22;
        const gl = ctx.createRadialGradient(0, -6, 1, 0, -6, glowR);
        gl.addColorStop(0, `rgba(255,245,200,${0.6 + flicker * 0.35})`);
        gl.addColorStop(0.45, `rgba(255,150,60,${0.35 + flicker * 0.25})`);
        gl.addColorStop(1, 'rgba(255,90,30,0)');
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.arc(0, -6, glowR, 0, Math.PI * 2);
        ctx.fill();
        // sputtering fuse spark
        const sx = Math.sin(t * 42) * 2.4;
        const sy = -17 - Math.abs(Math.cos(t * 31)) * 3;
        ctx.strokeStyle = 'rgba(255,245,200,0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        ctx.fillStyle = flicker > 0.5 ? '#fff6cf' : '#ffb347';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2 + flicker * 1.4, 0, Math.PI * 2);
        ctx.fill();
        // pulsing warning ring
        ctx.strokeStyle = `rgba(255,150,70,${0.35 + flicker * 0.45})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -2, 20 + fuseProgress * 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawCorrosivePuddles(ctx, game) {
    const t = game.time;
    for (const pd of game.corrosivePuddles || []) {
      const fade = clamp(pd.life / 0.6, 0, 1);
      const pulse = 0.5 + 0.5 * Math.sin(t * 7 + pd.seed);
      const r = pd.radius;
      ctx.save();
      ctx.translate(pd.x, pd.y);
      ctx.globalAlpha = fade;
      const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
      grad.addColorStop(0, 'rgba(190,245,92,0.42)');
      grad.addColorStop(0.6, 'rgba(120,190,55,0.28)');
      grad.addColorStop(0.86, 'rgba(80,130,35,0.18)');
      grad.addColorStop(1, 'rgba(60,100,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.94 + pulse * 0.06), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(205,255,110,${0.28 + pulse * 0.2})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = -t * 9;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.9 + i * 0.31 + pd.seed) % 1;
        const a = i * 2.1 + pd.seed;
        const d = r * (0.18 + 0.5 * ((i * 3) % 4) / 4);
        ctx.fillStyle = `rgba(225,255,140,${(1 - ph) * 0.55})`;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 1.5 + ph * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawFlameCones(ctx, game) {
    const t = game.time;
    for (const fc of game.flameCones || []) {
      const k = clamp(fc.life / Math.max(0.001, fc.maxLife || 0.09), 0, 1);
      const reach = fc.range * (0.86 + 0.14 * k);
      const half = fc.halfAngle || 0.45;
      ctx.save();
      ctx.translate(fc.x, fc.y);
      ctx.rotate(fc.angle);
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, reach);
      grad.addColorStop(0, `rgba(255,232,156,${0.34 * k})`);
      grad.addColorStop(0.32, `rgba(255,162,62,${0.28 * k})`);
      grad.addColorStop(0.7, `rgba(238,92,32,${0.17 * k})`);
      grad.addColorStop(1, 'rgba(176,48,18,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, reach, -half, half);
      ctx.closePath();
      ctx.fill();
      const core = ctx.createRadialGradient(0, 0, 2, 0, 0, reach * 0.64);
      core.addColorStop(0, `rgba(255,246,204,${0.3 * k})`);
      core.addColorStop(0.5, `rgba(255,190,82,${0.16 * k})`);
      core.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, reach * 0.64, -half * 0.55, half * 0.55);
      ctx.closePath();
      ctx.fill();
      for (let i = -1; i <= 1; i++) {
        const a = i * half * 0.42 + Math.sin(t * 21 + fc.seed + i * 1.7) * 0.08;
        const len = reach * (0.72 + 0.12 * Math.sin(t * 17 + i + fc.seed));
        const tipX = Math.cos(a) * len;
        const tipY = Math.sin(a) * len;
        const w = 6 + 2 * Math.sin(t * 19 + i);
        const tongue = ctx.createLinearGradient(0, 0, tipX, tipY);
        tongue.addColorStop(0, `rgba(255,236,170,${0.32 * k})`);
        tongue.addColorStop(0.6, `rgba(255,140,52,${0.2 * k})`);
        tongue.addColorStop(1, 'rgba(200,60,20,0)');
        ctx.fillStyle = tongue;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tipX - Math.sin(a) * w, tipY + Math.cos(a) * w);
        ctx.lineTo(tipX + Math.sin(a) * w, tipY - Math.cos(a) * w);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawFirePatches(ctx, game) {
    const t = game.time;
    for (const fp of game.firePatches || []) {
      const fade = clamp(fp.life / 0.8, 0, 1);
      const r = fp.radius;
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.globalAlpha = fade;
      // scorched burning ground
      const base = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
      base.addColorStop(0, 'rgba(255,140,50,0.45)');
      base.addColorStop(0.55, 'rgba(190,60,20,0.26)');
      base.addColorStop(0.82, 'rgba(70,35,22,0.2)');
      base.addColorStop(1, 'rgba(40,24,18,0)');
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      // warning ring of embers
      const pulse = 0.5 + 0.5 * Math.sin(t * 8 + fp.seed);
      ctx.strokeStyle = `rgba(255,150,60,${0.22 + pulse * 0.18})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -t * 16;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // flickering flame tongues
      const count = 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + fp.seed + Math.sin(t * 1.7 + i) * 0.2;
        const d = r * (0.16 + 0.55 * (((i * 7 + Math.floor(fp.seed * 3)) % 5) / 5));
        const fx = Math.cos(a) * d;
        const fy = Math.sin(a) * d;
        const flick = 0.65 + 0.35 * Math.sin(t * 14 + i * 2.1);
        const h = 11 + 7 * Math.sin(t * 9 + i * 1.3);
        const fg = ctx.createLinearGradient(fx, fy + 4, fx, fy - h);
        fg.addColorStop(0, 'rgba(255,228,140,0.92)');
        fg.addColorStop(0.55, 'rgba(255,124,42,0.8)');
        fg.addColorStop(1, 'rgba(180,40,20,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(fx - 4.2, fy + 4);
        ctx.quadraticCurveTo(fx - 5 * flick, fy - h * 0.4, fx + Math.sin(t * 11 + i) * 2, fy - h);
        ctx.quadraticCurveTo(fx + 5 * flick, fy - h * 0.35, fx + 4.2, fy + 4);
        ctx.closePath();
        ctx.fill();
      }
      // drifting embers
      for (let i = 0; i < 8; i++) {
        const ph = (t * 1.8 + i * 0.37 + fp.seed) % 1;
        const a = i * 2.4 + fp.seed;
        const d = r * 0.65 * Math.abs(Math.sin(i * 3.1));
        const ex = Math.cos(a) * d + Math.sin(t * 3 + i) * 4;
        const ey = Math.sin(a) * d - ph * 38;
        ctx.globalAlpha = (1 - ph) * 0.9 * fade;
        ctx.fillStyle = i % 2 ? '#ffd27a' : '#ff7a3d';
        ctx.fillRect(ex - 1.2, ey - 1.2, 2.4, 2.4);
      }
      ctx.restore();
    }
  }

  drawStormWarnings(ctx, game) {
    const t = game.time;
    for (const w of game.stormStrikeWarnings || []) {
      const delay = Math.max(0.05, w.delay || 1.7);
      const progress = clamp(1 - (w.time || 0) / delay, 0, 1);
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * (9 + progress * 14) + (w.seed || 0)));
      ctx.save();
      ctx.translate(w.x, w.y);
      // ground glow
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, w.radius);
      glow.addColorStop(0, `rgba(160,210,255,${0.12 + progress * 0.16 + pulse * 0.1})`);
      glow.addColorStop(0.72, `rgba(95,155,255,${0.08 + pulse * 0.16})`);
      glow.addColorStop(1, 'rgba(70,120,220,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, w.radius, 0, Math.PI * 2);
      ctx.fill();
      // flashing outer warning circle
      ctx.strokeStyle = `rgba(210,234,255,${0.45 + 0.5 * pulse})`;
      ctx.lineWidth = 2.4 + progress * 1.6;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -t * 32;
      ctx.beginPath();
      ctx.arc(0, 0, w.radius * (0.82 + 0.14 * pulse), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // reticle and countdown arc
      ctx.strokeStyle = `rgba(235,246,255,${0.35 + 0.4 * pulse})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, w.radius * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-w.radius * 0.2, 0);
      ctx.lineTo(w.radius * 0.2, 0);
      ctx.moveTo(0, -w.radius * 0.2);
      ctx.lineTo(0, w.radius * 0.2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(170,215,255,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, w.radius * 0.94, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - progress));
      ctx.stroke();
      // small lightning glyph in the middle
      ctx.strokeStyle = `rgba(240,250,255,${0.6 + 0.4 * pulse})`;
      ctx.lineWidth = 1.9;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(2, -9);
      ctx.lineTo(-3, 0);
      ctx.lineTo(1, 0);
      ctx.lineTo(-2, 9);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawStormStrikes(ctx, game) {
    for (const fx of game.stormStrikeFlashes || []) {
      const a = clamp(fx.life / Math.max(0.01, fx.maxLife || 0.44), 0, 1);
      const seeded = (n) => {
        const v = Math.sin((fx.seed + n * 17.3) * 12.9898) * 43758.5453;
        return v - Math.floor(v);
      };
      ctx.save();
      ctx.translate(fx.x, fx.y);
      // impact glow
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, fx.radius * 1.65);
      glow.addColorStop(0, `rgba(228,242,255,${0.62 * a})`);
      glow.addColorStop(0.4, `rgba(150,205,255,${0.34 * a})`);
      glow.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius * 1.65, 0, Math.PI * 2);
      ctx.fill();
      // expanding impact ring
      ctx.strokeStyle = `rgba(224,240,255,${0.75 * a})`;
      ctx.lineWidth = 2.2 + 2 * a;
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius * (1 + (1 - a) * 0.28), 0, Math.PI * 2);
      ctx.stroke();
      // jagged lightning bolt from the sky
      ctx.globalCompositeOperation = 'lighter';
      const topY = -Math.max(380, fx.radius * 7);
      const segs = 9;
      const pts = [{ x: 0, y: topY }];
      for (let i = 1; i <= segs; i++) {
        const f = i / segs;
        const y = topY * (1 - f);
        const x = (seeded(i * 2) - 0.5) * 34 * (1 - f * 0.35);
        pts.push({ x, y });
      }
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(165,215,255,${0.65 * a})`;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.strokeStyle = `rgba(246,251,255,${0.95 * a})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      // fork branches
      for (let b = 0; b < 3; b++) {
        const base = pts[2 + b * 2] || pts[pts.length - 1];
        let bx = base.x;
        let by = base.y;
        const dir = (seeded(b * 5 + 3) - 0.5) * 2;
        ctx.strokeStyle = `rgba(190,225,255,${0.55 * a})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        for (let k = 1; k <= 3; k++) {
          bx += dir * 12 + (seeded(b * 7 + k) - 0.5) * 10;
          by += (fx.radius * 0.55) / 3;
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
      // ground sparks
      ctx.strokeStyle = `rgba(255,255,255,${0.55 * a})`;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + fx.seed;
        const r0 = fx.radius * 0.35;
        const r1 = fx.radius * (0.9 + seeded(i) * 0.45);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
        ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawExtractionZone(ctx, game) {
    const ex = game.extraction;
    if (!ex || !ex.available || game.phase !== 'intermission' || game.roundOver) return;
    const z = ex.zone || game.map.playerSpawn;
    if (!z) return;
    const t = game.time;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    const remaining = Math.max(0, game.phaseTime || 0);
    ctx.save();
    const glow = ctx.createRadialGradient(z.x, z.y, 8, z.x, z.y, 86);
    glow.addColorStop(0, `rgba(150,255,190,${0.12 + pulse * 0.08})`);
    glow.addColorStop(0.55, `rgba(255,214,120,${0.1 + pulse * 0.07})`);
    glow.addColorStop(1, 'rgba(120,255,170,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(z.x, z.y, 86, 0, Math.PI * 2);
    ctx.fill();
    // outer landing ring
    ctx.strokeStyle = `rgba(255,214,120,${0.65 + pulse * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(z.x, z.y, 58 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
    // rotating dashed inner ring
    ctx.strokeStyle = 'rgba(150,255,190,0.62)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    ctx.arc(z.x, z.y, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // helipad H
    ctx.strokeStyle = 'rgba(255,235,175,0.78)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(z.x - 11, z.y - 14);
    ctx.lineTo(z.x - 11, z.y + 14);
    ctx.moveTo(z.x + 11, z.y - 14);
    ctx.lineTo(z.x + 11, z.y + 14);
    ctx.moveTo(z.x - 11, z.y);
    ctx.lineTo(z.x + 11, z.y);
    ctx.stroke();
    // pulsing perimeter beacons
    for (let i = 0; i < 4; i++) {
      const a = t * 0.8 + (i * Math.PI) / 2;
      const bx = z.x + Math.cos(a) * 58;
      const by = z.y + Math.sin(a) * 58;
      const blink = 0.45 + 0.55 * Math.abs(Math.sin(t * 8 + i));
      ctx.fillStyle = `rgba(160,255,200,${blink})`;
      ctx.beginPath();
      ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,214,120,${0.5 * blink})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 8 + blink * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    // label and countdown
    ctx.font = 'bold 12px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.82)';
    ctx.fillStyle = '#ffe6a6';
    const label = `EXTRACTION  ${formatTime(remaining)}`;
    ctx.strokeText(label, z.x, z.y - 74);
    ctx.fillText(label, z.x, z.y - 74);
    ctx.restore();
  }

  drawBarricades(ctx, game) {
    const t = game.time;
    for (const slot of game.map.slots) {
      if (!slot.boards.length) continue;
      const px = slot.x;
      const py = slot.y;
      const n = slot.boards.length;
      ctx.save();
      ctx.translate(px, py);
      // dark backing
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      if (slot.orient === 'h') ctx.fillRect(-24, -5, 48, 10 + n * 6);
      else ctx.fillRect(-5, -24, 10 + n * 6, 48);
      for (let i = 0; i < n; i++) {
        const board = slot.boards[i];
        const ratio = board.hp / board.max;
        const top = i === n - 1;
        const dmg = 1 - ratio;
        const shake = top && dmg > 0.3 ? Math.sin(t * 38 + i) * (0.4 + dmg) * 1.2 : 0;
        ctx.save();
        if (slot.orient === 'h') {
          ctx.rotate((i - 1) * 0.03);
          ctx.translate(shake, 0);
          const bw = 48;
          const bh = 9;
          const bx = -bw / 2;
          const by = -13 - (i - 1) * 9 - (n - 1) * 4;
          ctx.fillStyle = top && dmg > 0.25 ? '#7a5a36' : i % 2 ? '#8b653d' : '#966f45';
          this.roundRect(ctx, bx, by, bw, bh, 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.5)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(40,25,10,0.4)';
          ctx.beginPath();
          ctx.moveTo(bx + 4, by + 3);
          ctx.lineTo(bx + bw - 5, by + 3 + (i % 2 ? 1 : -1));
          ctx.moveTo(bx + 6, by + 7);
          ctx.lineTo(bx + bw - 8, by + 7);
          ctx.stroke();
          ctx.fillStyle = '#2a2a2e';
          ctx.beginPath();
          ctx.arc(bx + 6, by + bh / 2, 1.4, 0, Math.PI * 2);
          ctx.arc(bx + bw - 6, by + bh / 2, 1.4, 0, Math.PI * 2);
          ctx.fill();
          if (dmg > 0.25) {
            ctx.strokeStyle = 'rgba(20,10,5,0.7)';
            ctx.beginPath();
            ctx.moveTo(bx + bw * 0.35, by + 1);
            ctx.lineTo(bx + bw * 0.4, by + bh - 1);
            ctx.moveTo(bx + bw * 0.65, by);
            ctx.lineTo(bx + bw * 0.58, by + bh);
            ctx.stroke();
          }
        } else {
          ctx.rotate((i - 1) * 0.03);
          ctx.translate(0, shake);
          const bw = 9;
          const bh = 48;
          const bx = -13 - (i - 1) * 9 - (n - 1) * 4;
          const by = -bh / 2;
          ctx.fillStyle = top && dmg > 0.25 ? '#7a5a36' : i % 2 ? '#8b653d' : '#966f45';
          this.roundRect(ctx, bx, by, bw, bh, 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.5)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(40,25,10,0.4)';
          ctx.beginPath();
          ctx.moveTo(bx + 3, by + 4);
          ctx.lineTo(bx + 3, by + bh - 5);
          ctx.moveTo(bx + 6, by + 6);
          ctx.lineTo(bx + 6, by + bh - 8);
          ctx.stroke();
          ctx.fillStyle = '#2a2a2e';
          ctx.beginPath();
          ctx.arc(bx + bw / 2, by + 6, 1.4, 0, Math.PI * 2);
          ctx.arc(bx + bw / 2, by + bh - 6, 1.4, 0, Math.PI * 2);
          ctx.fill();
          if (dmg > 0.25) {
            ctx.strokeStyle = 'rgba(20,10,5,0.7)';
            ctx.beginPath();
            ctx.moveTo(bx + 1, by + bh * 0.35);
            ctx.lineTo(bx + bw - 1, by + bh * 0.4);
            ctx.moveTo(bx, by + bh * 0.65);
            ctx.lineTo(bx + bw, by + bh * 0.58);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  drawSlotHighlight(ctx, slot, time, color) {
    const pulse = 0.55 + Math.sin(time * 6) * 0.25;
    const rgb = color === '#7fe3f5' ? '127,227,245' : '255,215,120';
    ctx.save();
    ctx.strokeStyle = `rgba(${rgb},${pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(slot.x, slot.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawDownedHuman(ctx, h, game) {
    const jacket = h.jacketColor || '#c9913f';
    const accent = h.playerIndex === 1 ? '#7fe3f5' : '#ffcf6b';
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 5 + h.playerIndex);
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(0.55);
    // blood pool
    ctx.fillStyle = `rgba(110, 14, 20, ${0.45 + pulse * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(0, 4, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // legs
    ctx.fillStyle = '#1b2129';
    this.roundRect(ctx, -21, -5, 15, 10, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // torso
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = accent;
    this.roundRect(ctx, -8, -1.5, 12, 3, 1.4);
    ctx.fill();
    // head
    ctx.fillStyle = '#e6bc94';
    ctx.beginPath();
    ctx.arc(13, -1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = h.hairColor || '#3b2c20';
    ctx.beginPath();
    ctx.arc(13.8, -3, 4.8, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fill();
    ctx.restore();
  }

  drawReviveMarkers(ctx, game, camX, camY, sx, sy) {
    if (!game.coop || game.mode !== 'survivor') return;
    const w = this.cssW;
    const h = this.cssH;
    const z = this.zoom;
    const t = game.time;
    for (const p of game.players || []) {
      if (!p || p.alive || p.status !== 'bleeding') continue;
      const px = (p.x - camX) * z + w / 2;
      const py = (p.y - camY) * z + h / 2;
      if (px < -80 || px > w + 80 || py < -80 || py > h + 80) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.5 + p.playerIndex);
      const frac = clamp(p.bleedTimer / Math.max(0.1, p.bleedMax || 1), 0, 1);
      const accent = p.playerIndex === 1 ? '#7fe3f5' : '#ffcf6b';
      ctx.save();
      // pulsing ground ring
      ctx.strokeStyle = `rgba(255, 96, 78, ${0.55 + pulse * 0.4})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 25 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 80, 60, ${0.08 + pulse * 0.06})`;
      ctx.fill();
      // bleed-out timer arc
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(px, py, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      // medical cross marker above the downed player
      const my = py - 52 - pulse * 3;
      ctx.fillStyle = 'rgba(30, 8, 10, 0.9)';
      this.roundRect(ctx, px - 11, my - 11, 22, 22, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 120, 100, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ff8f84';
      ctx.fillRect(px - 2, my - 7, 4, 14);
      ctx.fillRect(px - 7, my - 2, 14, 4);
      // label + countdown
      const label = p.playerIndex === 1 ? 'P2' : 'P1';
      const text = `${label} DOWN · ${Math.ceil(p.bleedTimer)}s`;
      ctx.font = '700 12px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.strokeText(text, px, my - 16);
      ctx.fillStyle = '#ffe0d2';
      ctx.fillText(text, px, my - 16);
      ctx.restore();
    }
  }

  drawHuman(ctx, h, game) {
    const t = game.time;
    const p = h.isPlayer;
    const isP2 = h.playerIndex === 1;
    const moving = h.moving;
    const walk = h.walkPhase || 0;
    const stride = moving ? Math.sin(walk) : 0;
    const bob = moving ? Math.abs(Math.sin(walk)) * -1.1 : Math.sin(t * 2 + (h.seed || 0)) * 0.5;
    const swing = h.swingAnim > 0 ? Math.sin((1 - h.swingAnim / h.swingDur) * Math.PI) : 0;
    const jacket = h.jacketColor || '#c9913f';
    const skin = '#e6bc94';
    const accent = isP2 ? '#7fe3f5' : '#ffcf6b';
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.aimAngle);

    // Legs: striding trousers and boots
    ctx.save();
    ctx.translate(-2.2, 0);
    for (const side of [-1, 1]) {
      const step = stride * side * 3.4;
      ctx.save();
      ctx.translate(-0.5 + step * 0.55, side * 5.6);
      ctx.rotate(side * 0.07 + stride * side * 0.15);
      ctx.fillStyle = '#1b2129';
      this.roundRect(ctx, -8.2, -3.4, 13, 6.8, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#13171c';
      this.roundRect(ctx, 2, -3.2, 7.6, 6.4, 2.6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      this.roundRect(ctx, 3.8, -2.5, 4.8, 1.9, 1);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      this.roundRect(ctx, -6.5, -2.6, 9.5, 1.7, 0.8);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Backpack / field rig behind the torso
    ctx.fillStyle = '#262c2b';
    this.roundRect(ctx, -16.2, -7.6, 9, 15.2, 3.6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.58)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    this.roundRect(ctx, -15, -5.8, 3.2, 11.6, 1.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    this.roundRect(ctx, -12.2, -5.2, 3.6, 10.4, 1.6);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-12.6, -1.5, 4, 3);

    // Torso: tailored jacket with radial highlight, vest and belt
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.ellipse(0, bob * 0.16, 12.8, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const torsoGrad = ctx.createLinearGradient(-12, -11, 12, 11);
    torsoGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
    torsoGrad.addColorStop(0.34, 'rgba(255,255,255,0.05)');
    torsoGrad.addColorStop(0.7, 'rgba(0,0,0,0.12)');
    torsoGrad.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.ellipse(0, bob * 0.16, 12.8, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    // seam stitching and shoulder light
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 10.4, -2.75, -1.95);
    ctx.stroke();
    // tactical vest
    ctx.fillStyle = 'rgba(26, 31, 33, 0.82)';
    this.roundRect(ctx, -5.6, -7.4, 9.8, 14.8, 2.6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    for (let i = 0; i < 3; i++) ctx.fillRect(-4.4, -5.6 + i * 4.1, 7.4, 1.5);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-5.6, -1.6, 9.8, 1.6);
    // player accent stripe
    if (p) {
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = accent;
      this.roundRect(ctx, -1.1, -10.3, 4.2, 20.6, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      this.roundRect(ctx, -0.2, -9.2, 1.4, 18.4, 0.7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // belt and pouches
    ctx.fillStyle = '#1f2428';
    this.roundRect(ctx, -8.4, -9.4, 4.2, 18.8, 1.9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.stroke();
    ctx.fillStyle = '#5c4a2f';
    this.roundRect(ctx, -7.8, -5.6, 3, 3.8, 1);
    ctx.fill();
    this.roundRect(ctx, -7.8, 1.8, 3, 3.8, 1);
    ctx.fill();

    // Rear support arm
    const weapon = p ? (h.activeSlot === 'gun' ? h.gun?.def || { class: 'melee' } : h.melee) : h.weaponVisual;
    const isGun = weapon && weapon.class === 'gun';
    ctx.save();
    ctx.translate(1.4, 6.2);
    ctx.rotate(0.42 + swing * 0.18 - (isGun ? 0.28 : swing * 0.5));
    ctx.strokeStyle = '#1f242a';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(8.8, -0.6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0.5, -1.5);
    ctx.lineTo(8.2, -2);
    ctx.stroke();
    ctx.fillStyle = '#2b2f34';
    ctx.beginPath();
    ctx.arc(10.4, -0.6, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(10.9, -1.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Front arm, glove and weapon
    ctx.save();
    ctx.translate(1.8, -6.2);
    ctx.rotate(-0.28 - swing * 1.35);
    ctx.strokeStyle = p ? jacket : '#2a3036';
    ctx.lineWidth = 4.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(8.7, 0.4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(0.5, -1.7);
    ctx.lineTo(8.2, -1.2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0.5, 1.8);
    ctx.lineTo(8.4, 2.2);
    ctx.stroke();
    // glove
    ctx.fillStyle = '#282d32';
    ctx.beginPath();
    ctx.arc(10.4, 0.6, 3.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(9.5, 0.1, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(9.6, 0.5);
    this.drawHeldWeapon(ctx, weapon, h, swing, t);
    ctx.restore();
    ctx.restore();

    // Neck shadow and head with face shading, hair/cap and headset
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(1.6, 0, 6, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const headGrad = ctx.createRadialGradient(0.6, -2.3, 1.2, 1.6, 0, 8.6);
    headGrad.addColorStop(0, '#f7ddbe');
    headGrad.addColorStop(0.5, skin);
    headGrad.addColorStop(1, '#b2855c');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(1.6 + bob * 0.1, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // ear / cheek contour
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(1.4, 5.5, 1.8, 2.4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // hair / cap
    const hair = p ? '#2c231c' : h.hairColor || '#2b2520';
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0.8 + bob * 0.1, 0, 6.6, Math.PI * 0.52, Math.PI * 1.48);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(0.2, -2.6, 3.2, Math.PI * 0.9, Math.PI * 1.42);
    ctx.fill();
    if (p) {
      // cap visor and accent band
      ctx.fillStyle = '#171b20';
      ctx.beginPath();
      ctx.ellipse(4.7, 0, 3.1, 5.5, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = accent;
      this.roundRect(ctx, 2, -5.7, 4.4, 11.4, 1.8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(2.8, -4.8, 1.5, 9.6);
      // comms headset
      ctx.fillStyle = '#22272c';
      ctx.beginPath();
      ctx.arc(-0.6, 5.8, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-0.6, 5.8, 1.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.arc(0.4, 0, 5.5, Math.PI * 0.7, Math.PI * 1.3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.arc(0, -2.6, 2.6, Math.PI * 0.9, Math.PI * 1.4);
      ctx.fill();
    }
    ctx.restore();

    if (!p) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 10.5px "Trebuchet MS", sans-serif';
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.strokeText(h.name, h.x, h.y - 28);
      ctx.fillStyle = '#d8f0e0';
      ctx.fillText(h.name, h.x, h.y - 28);
      if (h.hp < h.hpMax) {
        const w = 30;
        const by = h.y - 23;
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        this.roundRect(ctx, h.x - w / 2 - 1, by - 1, w + 2, 5, 2.5);
        ctx.fill();
        const ratio = clamp(h.hp / h.hpMax, 0, 1);
        const hpCol = ratio > 0.4 ? '#55d6a0' : '#e2533c';
        ctx.fillStyle = hpCol;
        this.roundRect(ctx, h.x - w / 2, by, Math.max(2, w * ratio), 3, 1.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(h.x - w / 2 + 1, by + 0.6, Math.max(0, w * ratio - 2), 1);
      }
      ctx.restore();
    }
    if (p) {
      const glow = isP2 ? '127,227,245' : '255,205,110';
      ctx.save();
      const pulse = 0.5 + Math.sin(t * 3) * 0.18;
      const grad = ctx.createRadialGradient(h.x, h.y + 3, 6, h.x, h.y + 3, 22);
      grad.addColorStop(0, `rgba(${glow},${0.1 + pulse * 0.06})`);
      grad.addColorStop(0.72, `rgba(${glow},0.05)`);
      grad.addColorStop(1, `rgba(${glow},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(h.x, h.y + 3, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${glow},${0.42 + pulse * 0.3})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(h.x, h.y + 3, 18.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(${glow},0.18)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(h.x, h.y + 3, 15.2, 0, Math.PI * 2);
      ctx.stroke();
      if (game.coop) {
        ctx.textAlign = 'center';
        ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.strokeText(isP2 ? 'P2' : 'P1', h.x, h.y - 32);
        ctx.fillStyle = isP2 ? '#a9effc' : '#ffe3a3';
        ctx.fillText(isP2 ? 'P2' : 'P1', h.x, h.y - 32);
      }
      ctx.restore();
    }
  }

  drawHeldWeapon(ctx, weapon, h, swing, t) {
    if (!weapon) return;
    if (weapon.class === 'melee') {
      const id = weapon.id;
      if (id === 'fists') {
        ctx.fillStyle = '#2b3035';
        ctx.beginPath();
        ctx.arc(1.5, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.arc(0.8, -0.8, 1.3, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      if (id === 'chainsaw') {
        const rev = (h.chainsawRev || 0) > 0 || (h.swingAnim || 0) > 0;
        ctx.translate(0, rev ? Math.sin(t * 70) * 0.35 : 0);
        // motor housing
        const body = ctx.createLinearGradient(0, -4.4, 0, 4.4);
        body.addColorStop(0, '#e39a42');
        body.addColorStop(0.5, '#b85e22');
        body.addColorStop(1, '#6e3414');
        ctx.fillStyle = body;
        this.roundRect(ctx, 1.5, -4.4, 13, 8.8, 2.2);
        ctx.fill();
        ctx.strokeStyle = '#1b1f23';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // top handle
        ctx.strokeStyle = '#242a2f';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(4, -4.2);
        ctx.quadraticCurveTo(8, -7.8, 12, -4.6);
        ctx.stroke();
        // guide bar and chain teeth
        const bar = ctx.createLinearGradient(14, -2.4, 31, 2.4);
        bar.addColorStop(0, '#8b959c');
        bar.addColorStop(0.6, '#c4ccd1');
        bar.addColorStop(1, '#eef2f4');
        ctx.fillStyle = bar;
        this.roundRect(ctx, 14, -2.4, 21, 4.8, 1.9);
        ctx.fill();
        ctx.strokeStyle = '#252c31';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.strokeStyle = rev ? '#f7fbff' : '#b9c1c7';
        ctx.lineWidth = 1.2;
        const toothShift = rev ? Math.floor((t * 32) % 2) : 0;
        for (let i = 0; i < 7; i++) {
          const tx = 15.5 + ((i + toothShift * 0.5) / 7) * 18.5;
          const edge = i % 2 === 0 ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(tx, edge * 2.3);
          ctx.lineTo(tx + 1.1, edge * 3.7);
          ctx.stroke();
        }
        if (rev) {
          ctx.fillStyle = `rgba(255,${120 + 70 * Math.sin(t * 28)},55,0.6)`;
          ctx.beginPath();
          ctx.arc(29.2, 0, 2 + Math.sin(t * 30) * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }
      // grip
      ctx.fillStyle = '#3a2a1d';
      this.roundRect(ctx, -1.5, -1.7, 11, 3.4, 1.6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(0, -1.4, 7, 1);
      if (id === 'crowbar') {
        ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.lineWidth = 4.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(23, 0);
        ctx.stroke();
        ctx.strokeStyle = '#b94233';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(23, 0);
        ctx.stroke();
        ctx.strokeStyle = '#ef7a64';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(9, -0.9);
        ctx.lineTo(22, -0.9);
        ctx.stroke();
        // curved hook end
        ctx.strokeStyle = '#b94233';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(23, 0);
        ctx.quadraticCurveTo(28.5, 0, 27.5, -5.2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(24, 1.4);
        ctx.quadraticCurveTo(27.8, 0.6, 27.5, -4.8);
        ctx.stroke();
      } else if (id === 'sledgehammer') {
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(27, 0);
        ctx.stroke();
        ctx.strokeStyle = '#6c4c2e';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(27, 0);
        ctx.stroke();
        ctx.fillStyle = '#4f5a62';
        this.roundRect(ctx, 23, -8.5, 10, 17, 2.5);
        ctx.fill();
        ctx.strokeStyle = '#151a1e';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        this.roundRect(ctx, 24.4, -7.2, 2.4, 14.4, 1.2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(29.5, -7.4, 1.6, 14.8);
      } else if (id === 'axe' || id === 'executioner') {
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 4.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(25, 0);
        ctx.stroke();
        ctx.strokeStyle = id === 'executioner' ? '#8a4230' : '#b05a35';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(25, 0);
        ctx.stroke();
        // axe head
        ctx.fillStyle = '#9aa5ac';
        ctx.beginPath();
        ctx.moveTo(17, -2);
        ctx.quadraticCurveTo(23, -11, 30, -9);
        ctx.quadraticCurveTo(27, -3, 31, 1);
        ctx.lineTo(23, 3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#20272c';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(24, -9.4);
        ctx.quadraticCurveTo(27.5, -5.2, 29, -1.4);
        ctx.stroke();
        ctx.fillStyle = id === 'executioner' ? 'rgba(140,25,25,0.5)' : 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.ellipse(24, -4, 3.4, 2.2, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'longsword') {
        ctx.fillStyle = '#aab3b8';
        ctx.beginPath();
        ctx.moveTo(8, -1.8);
        ctx.lineTo(38, -1.2);
        ctx.lineTo(42, 0);
        ctx.lineTo(38, 1.2);
        ctx.lineTo(8, 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1f262b';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(10, -0.8);
        ctx.lineTo(36, -0.5);
        ctx.stroke();
        ctx.fillStyle = '#c9a24a';
        ctx.fillRect(5.5, -5.5, 3.4, 11);
        ctx.fillStyle = '#43301e';
        this.roundRect(ctx, -1.5, -1.7, 8, 3.4, 1.5);
        ctx.fill();
      } else if (id === 'carpenter_hammer') {
        ctx.strokeStyle = '#6c4c2e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(23, 0);
        ctx.stroke();
        ctx.fillStyle = '#7f8b92';
        this.roundRect(ctx, 20, -5.6, 7, 11.2, 1.6);
        ctx.fill();
        ctx.strokeStyle = '#1b2226';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = '#7f8b92';
        ctx.beginPath();
        ctx.moveTo(20, -4.6);
        ctx.lineTo(15.5, -6.5);
        ctx.lineTo(15, -4.4);
        ctx.lineTo(20, -2.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(24, -5.2, 1.4, 10.4);
      } else if (id === 'fryingpan') {
        ctx.strokeStyle = '#2d3238';
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(19, 0);
        ctx.stroke();
        ctx.fillStyle = '#3a4047';
        ctx.beginPath();
        ctx.arc(25, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14191d';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#4d555e';
        ctx.beginPath();
        ctx.arc(25, 0, 6.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.ellipse(23, -2.4, 4, 2.2, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // pipe / machete fallback
        ctx.fillStyle = '#7d868d';
        this.roundRect(ctx, 8, -1.8, 20, 3.6, 1.5);
        ctx.fill();
        ctx.strokeStyle = '#151a1e';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(10, -1.1, 15, 1);
      }
      return;
    }
    // firearms and crossbow
    const icon = weapon.icon || 'pistol';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.2;
    if (icon === 'pistol') {
      const metal = ctx.createLinearGradient(0, -3, 0, 3);
      metal.addColorStop(0, '#66727d');
      metal.addColorStop(0.44, '#3f4851');
      metal.addColorStop(1, '#1f262c');
      ctx.translate(1.5, 0.5);
      // grip
      ctx.fillStyle = '#262b30';
      ctx.save();
      ctx.rotate(0.38);
      this.roundRect(ctx, 0, 0, 6.4, 8.4, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // slide
      ctx.fillStyle = metal;
      this.roundRect(ctx, -1, -3.2, 17, 6.4, 1.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1a2025';
      ctx.fillRect(15, -2.2, 4.6, 4.4);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(1, -2.7, 12, 1.1);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      for (let i = 0; i < 3; i++) ctx.fillRect(1.4 + i * 2.2, 1.1, 1.4, 1.6);
      // trigger guard & sight
      ctx.strokeStyle = '#20272c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(4, 3.6, 3, 0.15, Math.PI - 0.1);
      ctx.stroke();
      ctx.fillStyle = '#11161a';
      ctx.fillRect(11, -3.9, 2.2, 1);
    } else if (icon === 'crossbow') {
      // stock
      ctx.fillStyle = '#5a4028';
      this.roundRect(ctx, -1.5, -2.6, 28, 5.6, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(1, -2, 22, 1.2);
      // limbs
      ctx.strokeStyle = '#7e878d';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(20, -12);
      ctx.quadraticCurveTo(28, -2, 20, 9);
      ctx.stroke();
      ctx.strokeStyle = '#b6bfc4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(20, -11.2);
      ctx.quadraticCurveTo(27, -2, 20, 8.2);
      ctx.stroke();
      // string and bolt
      ctx.strokeStyle = 'rgba(230,225,200,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(20, -12);
      ctx.lineTo(8, 0);
      ctx.lineTo(20, 9);
      ctx.stroke();
      ctx.strokeStyle = '#d9e2e6';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(28, 0);
      ctx.stroke();
      ctx.fillStyle = '#9fe4ea';
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.lineTo(25.5, -2.4);
      ctx.lineTo(25.5, 2.4);
      ctx.closePath();
      ctx.fill();
    } else if (icon === 'flamethrower') {
      ctx.translate(0, 0.6);
      // paired fuel cylinders strapped to the back of the gun
      const tank = ctx.createLinearGradient(0, -5, 0, 5);
      tank.addColorStop(0, '#a84a2c');
      tank.addColorStop(0.5, '#7c3520');
      tank.addColorStop(1, '#4a1f16');
      ctx.fillStyle = tank;
      this.roundRect(ctx, -8, -5, 15, 3.8, 1.7);
      ctx.fill();
      ctx.stroke();
      this.roundRect(ctx, -8, 1.2, 15, 3.8, 1.7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(-6, -4.2, 10, 1);
      ctx.fillRect(-6, 2, 10, 1);
      // hose loop
      ctx.strokeStyle = '#23282e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, 5);
      ctx.quadraticCurveTo(-6, 8.4, -1, 9.2);
      ctx.stroke();
      // receiver and nozzle
      const metal = ctx.createLinearGradient(0, -3.4, 0, 3.4);
      metal.addColorStop(0, '#6d7a86');
      metal.addColorStop(0.4, '#414a53');
      metal.addColorStop(1, '#1e252b');
      ctx.fillStyle = metal;
      this.roundRect(ctx, 5, -3.2, 12, 6.4, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#242c33';
      this.roundRect(ctx, 16, -2.4, 13, 4.8, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(17, -1.9, 10, 1);
      // pilot light at the nozzle
      ctx.fillStyle = 'rgba(255,190,90,0.9)';
      ctx.beginPath();
      ctx.ellipse(31, 0, 2.6, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // shotgun / rifle / smg
      const longGun = icon === 'shotgun' || icon === 'rifle';
      const len = icon === 'shotgun' ? 27 : icon === 'rifle' ? 30 : 20;
      const metal = ctx.createLinearGradient(0, -3.4, 0, 3.4);
      metal.addColorStop(0, '#6d7a86');
      metal.addColorStop(0.4, '#414a53');
      metal.addColorStop(1, '#1e252b');
      ctx.translate(0, 0.6);
      // stock
      ctx.fillStyle = '#4a3828';
      ctx.beginPath();
      ctx.moveTo(-1, -2.6);
      ctx.lineTo(-9, -4.4);
      ctx.lineTo(-9.5, 4.4);
      ctx.lineTo(-1, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(-8, -2.2, 6.5, 1.2);
      // receiver
      ctx.fillStyle = metal;
      this.roundRect(ctx, 0, -3.6, len * 0.52, 7.2, 2);
      ctx.fill();
      ctx.stroke();
      // barrel / shroud
      ctx.fillStyle = '#242c33';
      this.roundRect(ctx, len * 0.48, -2.5, len * 0.54, 5, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(len * 0.48, -2, len * 0.5, 1);
      if (icon === 'shotgun') {
        ctx.fillStyle = '#3b2d20';
        this.roundRect(ctx, 8, 2, 10, 4.2, 1.6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(9, 2.5, 8, 1);
        ctx.fillStyle = '#242c33';
        ctx.fillRect(len - 2, -3.1, 4.5, 6.2);
      } else if (icon === 'rifle') {
        ctx.fillStyle = '#2c343b';
        this.roundRect(ctx, 8, 2.4, 9, 4.6, 1.4);
        ctx.fill();
        // scope
        ctx.fillStyle = '#171d22';
        this.roundRect(ctx, 6, -6.6, 15, 3.4, 1.6);
        ctx.fill();
        ctx.fillStyle = 'rgba(140,220,240,0.35)';
        ctx.fillRect(18, -6, 3, 2.2);
        ctx.strokeStyle = '#0f1418';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        // smg magazine and foregrip
        ctx.save();
        ctx.translate(7.5, 4.6);
        ctx.rotate(0.14);
        ctx.fillStyle = '#20272d';
        this.roundRect(ctx, -1.8, -1, 4.4, 11, 1.4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#2b333a';
        this.roundRect(ctx, 13.5, 2.2, 5, 5, 1.4);
        ctx.fill();
      }
      // top highlight, ejection port and sights
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(2, -3, Math.max(6, len * 0.36), 1.1);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(8, -1.4, 4.5, 2.2);
      ctx.fillStyle = '#10161a';
      ctx.fillRect(len - 5, -3.9, 2.2, 1.4);
      ctx.fillRect(4, -4.2, 2, 1.2);
    }
  }

  drawZombie(ctx, z, game) {
    const def = z.def;
    const t = game.time;
    const r = z.radius;
    const flash = z.hitFlash > 0;
    const skin = flash ? '#fff6ec' : def.color;
    const dark = flash ? '#eadfd2' : def.dark;
    const eye = def.eye || '#ffb347';
    const shape = def.shape;
    const bob = Math.sin(t * (def.small ? 10 : 5) + z.seed) * (def.small ? 1.2 : 2);
    const walk = Math.sin(t * (def.small ? 12 : 5.2) + z.seed);

    // ground aura under special undead
    if (shape === 'bloated' || shape === 'poison') {
      const pulse = 0.5 + Math.sin(t * 4 + z.seed) * 0.2;
      ctx.save();
      const aura = ctx.createRadialGradient(z.x, z.y + 2, r * 0.4, z.x, z.y + 2, r * 2.2);
      aura.addColorStop(0, shape === 'poison' ? `rgba(170,255,90,${0.22 * pulse})` : `rgba(210,255,110,${0.16 * pulse})`);
      aura.addColorStop(1, 'rgba(120,180,40,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (shape === 'nightmare' || shape === 'lurker') {
      const pulse = 0.55 + Math.sin(t * 2.6 + z.seed) * 0.25;
      ctx.save();
      const aura = ctx.createRadialGradient(z.x, z.y, r * 0.3, z.x, z.y, r * 2.4);
      aura.addColorStop(0, shape === 'nightmare' ? `rgba(90,40,150,${0.3 * pulse})` : `rgba(25,20,45,${0.45 * pulse})`);
      aura.addColorStop(1, 'rgba(15,8,30,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (def.supplyRunner) {
      const pulse = 0.55 + Math.sin(t * 4.2 + z.seed) * 0.2;
      ctx.save();
      const aura = ctx.createRadialGradient(z.x, z.y + 2, r * 0.4, z.x, z.y + 2, r * 2.3);
      aura.addColorStop(0, `rgba(255,205,95,${0.2 * pulse})`);
      aura.addColorStop(0.6, `rgba(255,175,65,${0.08 * pulse})`);
      aura.addColorStop(1, 'rgba(255,160,55,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (def.screamer) {
      const pulse = 0.55 + Math.sin(t * 5.2 + z.seed) * 0.2;
      const charging = z.windup > 0 && z.windupType === 'shriek';
      const ar = r * (charging ? 2.7 : 2.2);
      ctx.save();
      const aura = ctx.createRadialGradient(z.x, z.y + 2, r * 0.35, z.x, z.y + 2, ar);
      aura.addColorStop(0, `rgba(255,120,140,${(charging ? 0.34 : 0.2) * pulse})`);
      aura.addColorStop(0.55, `rgba(255,80,115,${(charging ? 0.16 : 0.07) * pulse})`);
      aura.addColorStop(1, 'rgba(255,70,100,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, ar, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (shape === 'brute') {
      const pulse = 0.55 + Math.sin(t * 3.4 + z.seed) * 0.2;
      ctx.save();
      const aura = ctx.createRadialGradient(z.x, z.y + 2, r * 0.35, z.x, z.y + 2, r * 2.3);
      aura.addColorStop(0, `rgba(255,150,95,${0.17 * pulse})`);
      aura.addColorStop(0.55, `rgba(215,100,60,${0.08 * pulse})`);
      aura.addColorStop(1, 'rgba(200,85,50,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (shape === 'spitter') {
      const pulse = 0.55 + Math.sin(t * 4.6 + z.seed) * 0.2;
      ctx.save();
      const aura = ctx.createRadialGradient(z.x, z.y + 2, r * 0.35, z.x, z.y + 2, r * 2.2);
      aura.addColorStop(0, `rgba(206,250,96,${0.2 * pulse})`);
      aura.addColorStop(0.55, `rgba(150,200,60,${0.08 * pulse})`);
      aura.addColorStop(1, 'rgba(130,180,50,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Elite affix aura and ring
    if (z.eliteDef) {
      const pulse = 0.55 + Math.sin(t * 4.6 + z.seed) * 0.25;
      const col = z.eliteDef.color || '#f0b541';
      ctx.save();
      const aura = ctx.createRadialGradient(z.x, z.y + 2, r * 0.35, z.x, z.y + 2, r * 2.6);
      aura.addColorStop(0, this.rgba(col, 0.3 * pulse));
      aura.addColorStop(0.55, this.rgba(col, 0.14 * pulse));
      aura.addColorStop(1, this.rgba(col, 0));
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = this.rgba(col, 0.5 + pulse * 0.35);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = this.rgba(col, 0.24);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 1.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(z.x, z.y);

    if (shape === 'headcrab') {
      ctx.rotate(z.angle);
      // skittering legs with joints
      for (let i = 0; i < 4; i++) {
        const side = i < 2 ? -1 : 1;
        const base = (i % 2 ? 1 : -1) * r * 0.35;
        const twitch = Math.sin(t * 16 + i * 1.8 + z.seed) * 2.2;
        ctx.strokeStyle = dark;
        ctx.lineWidth = Math.max(1.8, r * 0.22);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(base, side * r * 0.35);
        ctx.lineTo(base + r * 0.45 + twitch * 0.3, side * r * 0.95);
        ctx.lineTo(base + r * 0.1 + twitch, side * r * 1.5);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(base, side * r * 0.45);
        ctx.lineTo(base + r * 0.35 + twitch * 0.3, side * r * 0.9);
        ctx.stroke();
      }
      // abdomen / shell
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, 0, r * 0.85, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(r * 0.18, 0, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.62)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // carapace ridge & highlight
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.ellipse(r * 0.2, -r * 0.3, r * 0.55, r * 0.24, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = Math.max(1.4, r * 0.14);
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, 0);
      ctx.lineTo(r * 0.2, 0);
      ctx.stroke();
      // mandibles / pincers
      ctx.strokeStyle = dark;
      ctx.lineWidth = Math.max(1.6, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(r * 0.9, -r * 0.32);
      ctx.quadraticCurveTo(r * 1.5, -r * 0.55, r * 1.28, -r * 0.06);
      ctx.moveTo(r * 0.9, r * 0.32);
      ctx.quadraticCurveTo(r * 1.5, r * 0.55, r * 1.28, r * 0.06);
      ctx.stroke();
      // eyes with bloom
      ctx.fillStyle = this.rgba(eye, 0.28);
      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.34, r * 0.34, 0, Math.PI * 2);
      ctx.arc(r * 0.62, r * 0.34, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : eye;
      ctx.beginPath();
      ctx.arc(r * 0.66, -r * 0.34, r * 0.16, 0, Math.PI * 2);
      ctx.arc(r * 0.66, r * 0.34, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this.drawZombieOverlays(ctx, z, game, r, def);
      return;
    }

    ctx.rotate(z.angle);

    // Nightmare cloak tendrils behind body
    if (shape === 'nightmare') {
      ctx.fillStyle = 'rgba(14, 8, 24, 0.86)';
      for (let i = 0; i < 5; i++) {
        const side = (i - 2) * 0.34;
        const len = r * (1.7 + (i % 2) * 0.5);
        const sway = Math.sin(t * 3.2 + i * 1.3 + z.seed) * 4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, side * r * 0.7);
        ctx.quadraticCurveTo(-r * 1.2, side * r * 1.2 + sway, -len, side * r * 1.9 + sway);
        ctx.quadraticCurveTo(-r * 1.1, side * r * 0.6, -r * 0.4, side * r * 0.25);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Legs: torn trousers/shins with shuffle
    const legWobble = walk * (def.small ? 2.6 : 2.2);
    if (shape === 'nightmare') {
      ctx.fillStyle = 'rgba(12, 7, 20, 0.9)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.65, -r * 0.45 + legWobble, r * 0.55, r * 0.24, -0.2, 0, Math.PI * 2);
      ctx.ellipse(-r * 0.65, r * 0.45 - legWobble, r * 0.55, r * 0.24, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const pants = shape === 'butcher' ? '#3d2c28' : shape === 'bonemesh' ? '#6a6252' : '#272b31';
      ctx.fillStyle = pants;
      this.roundRect(ctx, -r * 1.08, -r * 0.66 + legWobble * 0.5, r * 0.86, r * 0.52, r * 0.24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      this.roundRect(ctx, -r * 1.08, r * 0.14 - legWobble * 0.5, r * 0.86, r * 0.52, r * 0.24);
      ctx.fill();
      ctx.stroke();
      // bare ankles / ragged cuffs
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.ellipse(-r * 1.14, -r * 0.5 + legWobble * 0.5, r * 0.28, r * 0.18, 0, 0, Math.PI * 2);
      ctx.ellipse(-r * 1.14, r * 0.5 - legWobble * 0.5, r * 0.28, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Torso base with shading
    const bw = shape === 'bloated' || shape === 'poison' ? 1.14 : shape === 'brute' ? 1.24 : shape === 'butcher' || shape === 'bonemesh' ? 1.12 : shape === 'fast' ? 0.92 : 1.04;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(-1.6, bob * 0.15 + 1.5, r * bw * 0.98, r * 0.92 * bw, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, bob * 0.15, r * bw, r * 0.92 * bw, 0, 0, Math.PI * 2);
    ctx.fill();
    // rim highlight and deep shadow
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.ellipse(r * 0.28, bob * 0.15 - r * 0.24, r * 0.54, r * 0.34, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, bob * 0.15 + r * 0.36, r * 0.56, r * 0.44, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.68)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, bob * 0.15, r * bw, r * 0.92 * bw, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Class body details
    if (shape === 'bloated' || shape === 'poison') {
      // swollen bile sacs with glossy highlights
      const sacCol = shape === 'poison' ? 'rgba(170,255,90,0.72)' : 'rgba(205,255,110,0.6)';
      for (let i = 0; i < 5; i++) {
        const a = i * 1.55 + z.seed;
        const rr = r * (0.24 + (i % 2) * 0.09) * (1 + Math.sin(t * 4 + i + z.seed) * 0.07);
        const sx = Math.cos(a) * r * 0.52;
        const sy = Math.sin(a) * r * 0.46;
        ctx.fillStyle = sacCol;
        ctx.beginPath();
        ctx.arc(sx, sy, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(30, 50, 12, 0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(sx - rr * 0.28, sy - rr * 0.3, rr * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // split vest straining over the belly
      ctx.strokeStyle = 'rgba(40, 35, 25, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.82);
      ctx.quadraticCurveTo(r * 0.25, 0, -r * 0.1, r * 0.82);
      ctx.stroke();
    } else if (shape === 'fast') {
      // bony spine ridge and torn shirt
      ctx.fillStyle = 'rgba(25, 18, 16, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.45, 0, r * 0.46, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(238, 228, 204, 0.5)';
      ctx.lineWidth = Math.max(1.2, r * 0.1);
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, i * r * 0.32);
        ctx.lineTo(-r * 0.28, i * r * 0.38);
        ctx.stroke();
      }
      // lacerator blade-like rib spikes
      if (def.id === 'lacerator') {
        ctx.fillStyle = '#e3d6c4';
        for (let i = 0; i < 3; i++) {
          const sy = (i - 1) * r * 0.42;
          ctx.beginPath();
          ctx.moveTo(-r * 0.4, sy - r * 0.16);
          ctx.lineTo(-r * 1.15, sy);
          ctx.lineTo(-r * 0.4, sy + r * 0.16);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (shape === 'lurker') {
      // clinging shadows and sinewy torso
      ctx.fillStyle = 'rgba(10, 10, 22, 0.6)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, 0, r * 0.86, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150, 145, 210, 0.23)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, (i - 1) * r * 0.34);
        ctx.quadraticCurveTo(-r * 0.2, (i - 1) * r * 0.42 + Math.sin(t * 5 + i) * 2, r * 0.4, (i - 1) * r * 0.3);
        ctx.stroke();
      }
    } else if (shape === 'butcher') {
      // bloodied leather apron and heavy straps
      ctx.fillStyle = 'rgba(66, 46, 38, 0.92)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.15, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.92, -r * 0.55, r * 0.82, 0);
      ctx.quadraticCurveTo(r * 0.92, r * 0.55, -r * 0.15, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 14, 12, 0.7)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = 'rgba(135, 30, 28, 0.55)';
      ctx.beginPath();
      ctx.ellipse(r * 0.42, r * 0.22, r * 0.3, r * 0.26, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r * 0.2, -r * 0.28, r * 0.2, r * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2f211a';
      ctx.fillRect(-r * 0.45, -r * 0.84, r * 0.26, r * 1.68);
    } else if (shape === 'bonemesh') {
      // bone armor ribs and shoulder spikes
      ctx.strokeStyle = '#e9e2d0';
      ctx.lineWidth = Math.max(1.8, r * 0.15);
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const sy = (i - 1.5) * r * 0.36;
        ctx.beginPath();
        ctx.moveTo(-r * 0.66, sy * 0.8);
        ctx.quadraticCurveTo(-r * 0.1, sy * 1.02, r * 0.6, sy * 0.72);
        ctx.stroke();
      }
      ctx.fillStyle = '#e9e2d0';
      for (let i = 0; i < 5; i++) {
        const a = i * 1.28 + 0.3;
        const len = r * (1.25 + (i % 2) * 0.28);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.66);
        ctx.lineTo(Math.cos(a + 0.14) * len, Math.sin(a + 0.14) * len);
        ctx.lineTo(Math.cos(a + 0.28) * r * 0.74, Math.sin(a + 0.28) * r * 0.66);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(90, 170, 160, 0.38)';
      ctx.beginPath();
      ctx.ellipse(r * 0.3, 0, r * 0.36, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'nightmare') {
      // horned ribs and violet inner glow
      ctx.fillStyle = 'rgba(90, 40, 150, 0.35)';
      ctx.beginPath();
      ctx.ellipse(r * 0.25, 0, r * 0.3, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(185, 150, 255, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(r * 0.1, 0, r * 0.56, r * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#d8d0e8';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(r * 0.22, side * r * 0.52);
        ctx.quadraticCurveTo(r * 0.9, side * r * 0.9, r * 0.55, side * r * 1.28);
        ctx.quadraticCurveTo(r * 0.55, side * r * 0.8, r * 0.1, side * r * 0.55);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'spitter') {
      // acid sacs along the back and stained chest
      ctx.fillStyle = 'rgba(176, 232, 86, 0.55)';
      for (let i = 0; i < 3; i++) {
        const a = i * 1.1 + 2.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.6, r * (0.22 + (i % 2) * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(120, 160, 50, 0.35)';
      ctx.beginPath();
      ctx.ellipse(r * 0.24, r * 0.18, r * 0.34, r * 0.24, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'brute') {
      // heavy harness straps and scarred chest
      ctx.strokeStyle = 'rgba(44, 30, 22, 0.85)';
      ctx.lineWidth = Math.max(2.6, r * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.68, -r * 0.56);
      ctx.lineTo(r * 0.56, r * 0.48);
      ctx.moveTo(-r * 0.68, r * 0.56);
      ctx.lineTo(r * 0.56, -r * 0.48);
      ctx.stroke();
      ctx.fillStyle = 'rgba(110, 24, 22, 0.4)';
      ctx.beginPath();
      ctx.ellipse(r * 0.12, r * 0.26, r * 0.34, r * 0.2, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // torn shirt / exposed ribs on default undead
      ctx.fillStyle = 'rgba(20, 24, 22, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.46, -r * 0.3, r * 0.42, r * 0.36, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230, 222, 202, 0.34)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.moveTo(r * 0.02, (i - 0.5) * r * 0.44);
        ctx.lineTo(r * 0.58, (i - 0.5) * r * 0.4);
        ctx.stroke();
      }
    }

    // Glowing supply backpack strapped to the runner's back
    if (def.supplyRunner) {
      const packPulse = 0.62 + 0.38 * Math.sin(t * 5.2 + z.seed);
      ctx.save();
      ctx.translate(0, bob * 0.15);
      const glow = ctx.createRadialGradient(-r * 0.98, 0, r * 0.08, -r * 0.98, 0, r * 1.9);
      glow.addColorStop(0, `rgba(255,225,120,${0.46 * packPulse})`);
      glow.addColorStop(0.5, `rgba(255,185,70,${0.18 * packPulse})`);
      glow.addColorStop(1, 'rgba(255,165,55,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(-r * 0.98, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();
      // Straps over the shoulders
      ctx.strokeStyle = 'rgba(38, 31, 18, 0.85)';
      ctx.lineWidth = Math.max(1.6, r * 0.15);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, -r * 0.5);
      ctx.lineTo(r * 0.24, -r * 0.64);
      ctx.moveTo(-r * 0.78, r * 0.5);
      ctx.lineTo(r * 0.24, r * 0.64);
      ctx.stroke();
      // Pack body
      const packGrad = ctx.createLinearGradient(-r * 1.46, -r * 0.6, -r * 0.66, r * 0.6);
      packGrad.addColorStop(0, '#8a7745');
      packGrad.addColorStop(0.55, '#5e5130');
      packGrad.addColorStop(1, '#37301d');
      ctx.fillStyle = packGrad;
      this.roundRect(ctx, -r * 1.44, -r * 0.58, r * 0.78, r * 1.16, r * 0.2);
      ctx.fill();
      ctx.strokeStyle = '#1c170d';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // Side canisters and top handle
      ctx.fillStyle = '#4b452f';
      this.roundRect(ctx, -r * 1.32, -r * 0.78, r * 0.3, r * 0.2, r * 0.08);
      ctx.fill();
      this.roundRect(ctx, -r * 1.32, r * 0.58, r * 0.3, r * 0.2, r * 0.08);
      ctx.fill();
      // Glowing supply core
      ctx.fillStyle = `rgba(255,228,125,${0.72 + packPulse * 0.28})`;
      this.roundRect(ctx, -r * 1.28, -r * 0.32, r * 0.46, r * 0.64, r * 0.12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90, 64, 18, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#fffbe2';
      ctx.fillRect(-r * 1.14, -r * 0.22, r * 0.14, r * 0.44);
      ctx.fillStyle = '#ffe6a0';
      ctx.fillRect(-r * 1.28, -r * 0.08, r * 0.46, r * 0.16);
      ctx.restore();
      if (flash) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        this.roundRect(ctx, -r * 1.44, -r * 0.58, r * 0.78, r * 1.16, r * 0.2);
        ctx.fill();
      }
    }

    // Reaching arms with elbows, hands and claws
    const armSwing = Math.sin(t * 4.5 + z.seed) * (def.small ? 1.5 : 2.6);
    const armLen = r * (shape === 'fast' || shape === 'lurker' ? 1.52 : shape === 'brute' ? 1.42 : 1.34);
    const armThick = Math.max(3.2, r * (shape === 'brute' ? 0.42 : 0.32));
    for (const side of [-1, 1]) {
      const shoulderY = side * r * 0.62;
      const elbowX = r * 0.62;
      const elbowY = side * r * 0.94 + side * armSwing * 0.36;
      const handX = armLen + armSwing * side * 0.55;
      const handY = side * r * 0.9 + side * armSwing * 0.2;
      ctx.strokeStyle = dark;
      ctx.lineWidth = armThick;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.18, shoulderY);
      ctx.quadraticCurveTo(elbowX, elbowY, handX, handY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = Math.max(1.2, armThick * 0.28);
      ctx.beginPath();
      ctx.moveTo(r * 0.24, shoulderY - side * 1.2);
      ctx.quadraticCurveTo(elbowX, elbowY - side * 1.2, handX - 2, handY - side * 1.4);
      ctx.stroke();
      // forearm wrap / gore
      ctx.strokeStyle = 'rgba(110, 18, 22, 0.4)';
      ctx.lineWidth = Math.max(1.4, armThick * 0.36);
      ctx.beginPath();
      ctx.moveTo(elbowX + (handX - elbowX) * 0.35, elbowY + (handY - elbowY) * 0.35);
      ctx.lineTo(handX - 2, handY);
      ctx.stroke();
      // hand + claws
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(handX, handY, r * (shape === 'brute' ? 0.32 : 0.24), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.strokeStyle = flash ? '#fff' : dark;
      ctx.lineWidth = Math.max(1.4, r * 0.13);
      ctx.lineCap = 'round';
      const clawLen = r * (shape === 'brute' ? 0.18 : shape === 'fast' || shape === 'lurker' || shape === 'butcher' ? 0.55 : 0.34);
      for (let c = -1; c <= 1; c++) {
        ctx.beginPath();
        ctx.moveTo(handX + r * 0.12, handY + c * r * 0.12);
        ctx.lineTo(handX + r * 0.2 + clawLen, handY + c * r * 0.2 + Math.sin(t * 7 + c + z.seed) * 0.8);
        ctx.stroke();
      }
      if (def.toxic) {
        ctx.fillStyle = 'rgba(180, 255, 90, 0.65)';
        ctx.beginPath();
        ctx.arc(handX + r * 0.14, handY + side * r * 0.06, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Butcher's cleaver
    if (shape === 'butcher') {
      ctx.save();
      ctx.translate(r * 1.28, -r * 1.05);
      ctx.rotate(-0.36 + Math.sin(t * 6 + z.seed) * 0.14);
      ctx.fillStyle = '#3a2a1c';
      this.roundRect(ctx, -8, -2, 10, 4, 1.6);
      ctx.fill();
      const blade = ctx.createLinearGradient(0, -8, 0, 8);
      blade.addColorStop(0, '#e6ecef');
      blade.addColorStop(0.45, '#aab6bd');
      blade.addColorStop(1, '#6f7b83');
      ctx.fillStyle = blade;
      this.roundRect(ctx, 0, -7.5, 20, 15, 2.2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 20, 24, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(2, -6.4, 16, 1.4);
      ctx.fillStyle = 'rgba(120, 18, 20, 0.45)';
      ctx.beginPath();
      ctx.ellipse(11, 2.4, 5.4, 2.8, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e2428';
      ctx.beginPath();
      ctx.arc(4, 0, 1.7, 0, Math.PI * 2);
      ctx.arc(14, 0, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Head with jaw, teeth and luminous eyes
    const headX = r * 0.54;
    const headR = r * (shape === 'bloated' ? 0.5 : shape === 'bonemesh' ? 0.56 : shape === 'brute' ? 0.46 : 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(headX - r * 0.08, r * 0.08, headR * 1.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(headX, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(headX + r * 0.06, -r * 0.04, headR * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(headX + r * 0.16, -r * 0.2, headR * 0.32, 0, Math.PI * 2);
    ctx.fill();
    // jaws and teeth
    ctx.fillStyle = 'rgba(30, 10, 10, 0.82)';
    ctx.beginPath();
    ctx.ellipse(headX + headR * 0.62, 0, headR * 0.34, headR * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e0c8';
    const jawOpen = 0.22 + Math.abs(Math.sin(t * 5 + z.seed)) * 0.12;
    for (let i = -1; i <= 1; i++) {
      ctx.fillRect(headX + headR * 0.62, i * headR * 0.24 - 0.8, headR * 0.26, 1.8);
    }
    if (def.screamer) {
      const screaming = z.windup > 0 && z.windupType === 'shriek';
      const mouthR = headR * (screaming ? 0.56 : 0.4);
      ctx.fillStyle = 'rgba(18, 6, 10, 0.94)';
      ctx.beginPath();
      ctx.ellipse(headX + headR * 0.64, 0, headR * 0.22, mouthR, 0, 0, Math.PI * 2);
      ctx.fill();
      if (screaming) {
        ctx.strokeStyle = 'rgba(255, 170, 180, 0.65)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
    if (def.spitter) {
      const gulp = 0.5 + 0.5 * Math.sin(t * 4 + z.seed);
      ctx.fillStyle = 'rgba(184, 236, 84, 0.88)';
      ctx.beginPath();
      ctx.arc(headX + headR * 0.72, 0, headR * 0.34 * (0.85 + gulp * 0.25), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(42, 62, 20, 0.72)';
      ctx.beginPath();
      ctx.arc(headX + headR * 0.78, 0, headR * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    if (shape === 'bonemesh') {
      // skull-like face plate
      ctx.fillStyle = '#f0ead8';
      ctx.beginPath();
      ctx.ellipse(headX + r * 0.16, 0, headR * 0.62, headR * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b2226';
      ctx.beginPath();
      ctx.arc(headX + r * 0.3, -r * 0.22, r * 0.11, 0, Math.PI * 2);
      ctx.arc(headX + r * 0.3, r * 0.22, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'nightmare') {
      // crown of horns
      ctx.fillStyle = '#e2d8f4';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(headX + r * 0.1, side * r * 0.36);
        ctx.quadraticCurveTo(headX + r * 0.62, side * r * 0.62, headX + r * 0.5, side * r * 0.96);
        ctx.quadraticCurveTo(headX + r * 0.24, side * r * 0.5, headX - r * 0.06, side * r * 0.36);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'lurker') {
      ctx.fillStyle = 'rgba(8, 8, 16, 0.72)';
      ctx.beginPath();
      ctx.arc(headX - r * 0.05, 0, headR * 1.02, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'fast') {
      ctx.fillStyle = 'rgba(120, 24, 22, 0.45)';
      ctx.beginPath();
      ctx.ellipse(headX + r * 0.12, r * 0.22, headR * 0.42, headR * 0.28, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'butcher') {
      // stitched leather mask
      ctx.fillStyle = 'rgba(52, 36, 30, 0.85)';
      ctx.beginPath();
      ctx.ellipse(headX + r * 0.2, 0, headR * 0.66, headR * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(210, 200, 180, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(headX + r * 0.42, -r * 0.3);
      ctx.lineTo(headX + r * 0.42, r * 0.1);
      ctx.stroke();
    } else if (shape === 'brute') {
      // heavy brow ridge
      ctx.strokeStyle = 'rgba(32, 16, 12, 0.78)';
      ctx.lineWidth = Math.max(1.8, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(headX + r * 0.02, -r * 0.24);
      ctx.lineTo(headX + r * 0.4, -r * 0.14);
      ctx.moveTo(headX + r * 0.02, r * 0.24);
      ctx.lineTo(headX + r * 0.4, r * 0.14);
      ctx.stroke();
    }
    // eyes
    const eyeX = headX + r * (shape === 'bonemesh' ? 0.32 : 0.3);
    const eyeY = r * 0.2;
    const eyeR = Math.max(1.4, r * 0.115);
    const eyeGlow = this.rgba(eye, 0.34);
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(eyeX, -eyeY, eyeR * 2.5, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, eyeR * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : eye;
    ctx.beginPath();
    ctx.arc(eyeX, -eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(eyeX - eyeR * 0.25, -eyeY - eyeR * 0.25, eyeR * 0.35, 0, Math.PI * 2);
    ctx.arc(eyeX - eyeR * 0.25, eyeY - eyeR * 0.25, eyeR * 0.35, 0, Math.PI * 2);
    ctx.fill();

    if (flash) {
      ctx.strokeStyle = 'rgba(255, 250, 235, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    this.drawZombieOverlays(ctx, z, game, r, def);
  }

  drawZombieOverlays(ctx, z, game, r, def) {
    const t = game.time;
    if ((z.rootTimer || 0) > 0) {
      const rootPulse = 0.5 + 0.5 * Math.sin(t * 14);
      ctx.save();
      ctx.strokeStyle = `rgba(255,160,80,${0.55 + rootPulse * 0.35})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 1.14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(225,232,238,0.65)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (z.slowed > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(130,220,255,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r * 1.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (z.isPlayerZombie) {
      ctx.save();
      const pulse = 0.48 + Math.sin(t * 4) * 0.16;
      const grad = ctx.createRadialGradient(z.x, z.y + 2, r * 0.4, z.x, z.y + 2, r + 12);
      grad.addColorStop(0, `rgba(255,205,110,${0.1 + pulse * 0.08})`);
      grad.addColorStop(0.7, 'rgba(255,205,110,0.05)');
      grad.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r + 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,205,110,${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,205,110,0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r + 13.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if ((z.screamBuffTimer || 0) > 0) {
      const bp = 0.55 + 0.45 * Math.abs(Math.sin(t * 11 + z.seed));
      ctx.save();
      ctx.strokeStyle = `rgba(255, 125, 135, ${0.4 + bp * 0.35})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(z.x, z.y + 2, r * 1.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if ((z.burnTimer || 0) > 0) {
      const flick = 0.62 + 0.38 * Math.sin(t * 18 + z.seed);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const ang = t * 5 + i * 2.1 + z.seed;
        const fx = z.x + Math.cos(ang) * r * 0.5;
        const fy = z.y + Math.sin(ang) * r * 0.35 - r * 0.45;
        const flameH = r * (0.7 + 0.25 * Math.sin(t * 17 + i + z.seed));
        const g = ctx.createLinearGradient(fx, fy + 4, fx, fy - flameH);
        g.addColorStop(0, `rgba(255,220,130,${0.78 * flick})`);
        g.addColorStop(0.55, `rgba(255,120,40,${0.62 * flick})`);
        g.addColorStop(1, 'rgba(180,40,20,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(fx - 3, fy + 3);
        ctx.quadraticCurveTo(fx - 4, fy - flameH * 0.4, fx + Math.sin(t * 13 + i) * 1.5, fy - flameH);
        ctx.quadraticCurveTo(fx + 4, fy - flameH * 0.35, fx + 3, fy + 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    if (def?.screamer) {
      if (z.windup > 0 && z.windupType === 'shriek') {
        const maxW = Math.max(0.01, z.telegraphMax || z.windup || 1);
        const k = clamp(1 - z.windup / maxW, 0, 1);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 150, 170, ${0.35 + k * 0.5})`;
        ctx.lineWidth = 1.8;
        for (let i = 0; i < 3; i++) {
          const rr = r * (1.45 + i * 0.5 + k * 0.55);
          ctx.beginPath();
          ctx.arc(z.x, z.y, rr, -0.7 + i * 0.2, 0.7 + i * 0.2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(z.x, z.y, rr, Math.PI - 0.7 + i * 0.2, Math.PI + 0.7 + i * 0.2);
          ctx.stroke();
        }
        ctx.restore();
      }
      if ((z.screamFx || 0) > 0) {
        const k = clamp(z.screamFx / 0.5, 0, 1);
        const R = z.screamFxRadius || 210;
        const rr = R * (0.2 + (1 - k) * 0.8);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 145, 165, ${k * 0.65})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(z.x, z.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 210, 220, ${k * 0.35})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, rr * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (!z.hideHealthBar && (z.hp < z.hpMax || z.isBoss || def.radius > 15)) {
      const bw = z.isBoss ? 62 : r * 2.6;
      const bh = z.isBoss ? 5 : 4;
      const bx = z.x - bw / 2;
      const by = z.y - r - (z.isBoss ? 23 : 14);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      this.roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, (bh + 2) / 2);
      ctx.fill();
      const ratio = clamp(z.hp / z.hpMax, 0, 1);
      ctx.fillStyle = z.isBoss ? '#ff5b45' : ratio > 0.45 ? '#e2533c' : '#ffb541';
      this.roundRect(ctx, bx, by, Math.max(2, bw * ratio), bh, bh / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(bx + 1, by + 0.7, Math.max(0, bw * ratio - 2), 1);
    }
    if (z.eliteDef && !z.hideEliteLabel) {
      const col = z.eliteDef.color || '#f0b541';
      const label = (z.eliteDef.name || z.eliteAffix || 'Elite').toUpperCase();
      const ty = z.y - r - 29;
      ctx.save();
      ctx.font = 'bold 8px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = Math.max(34, ctx.measureText(label).width + 10);
      ctx.fillStyle = 'rgba(8, 9, 12, 0.84)';
      this.roundRect(ctx, z.x - tw / 2, ty - 6.5, tw, 13, 4);
      ctx.fill();
      ctx.strokeStyle = this.rgba(col, 0.85);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.fillText(label, z.x, ty + 0.3);
      ctx.restore();
    }
  }

  drawTurret(ctx, t, game) {
    const pulse = 0.5 + Math.sin(game.time * 4) * 0.3;
    ctx.save();
    ctx.translate(t.x, t.y);
    // deployed tripod feet
    ctx.strokeStyle = '#1a2025';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
      ctx.stroke();
    }
    // base plate
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(1.5, 2.5, 12, 0, Math.PI * 2);
    ctx.fill();
    const baseGrad = ctx.createRadialGradient(-3, -4, 2, 0, 0, 13);
    baseGrad.addColorStop(0, '#5a6570');
    baseGrad.addColorStop(0.55, '#3a424a');
    baseGrad.addColorStop(1, '#20262b');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#12171b';
    ctx.lineWidth = 2;
    ctx.stroke();
    // armor collar ring
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 9.4, -2.6, -0.9);
    ctx.stroke();
    ctx.fillStyle = '#252c32';
    ctx.beginPath();
    ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
    ctx.fill();
    // ammo box
    ctx.fillStyle = '#3a4636';
    this.roundRect(ctx, -12, -4, 7, 9, 1.5);
    ctx.fill();
    ctx.strokeStyle = '#141a13';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(-11, -3, 5, 1.2);
    ctx.rotate(t.angle);
    // twin barrel housing with cooling vents
    const gunGrad = ctx.createLinearGradient(0, -4, 0, 4);
    gunGrad.addColorStop(0, '#7f8c97');
    gunGrad.addColorStop(0.45, '#4d5862');
    gunGrad.addColorStop(1, '#252c32');
    ctx.fillStyle = gunGrad;
    this.roundRect(ctx, 0, -4, 20, 8, 2.4);
    ctx.fill();
    ctx.strokeStyle = '#11161a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#20272d';
    this.roundRect(ctx, 16, -3.4, 10, 6.8, 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.fillRect(2, -3.2, 18, 1.3);
    // cooling vents
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 0; i < 4; i++) ctx.fillRect(5 + i * 3.2, -1.6, 1.6, 3.2);
    // muzzle brake
    ctx.fillStyle = '#141a1e';
    ctx.fillRect(25, -2.6, 3, 5.2);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(25.5, -2.2, 2, 1);
    // sensor eye and status lamp
    ctx.fillStyle = `rgba(143,216,222,${0.35 + pulse * 0.45})`;
    ctx.beginPath();
    ctx.arc(-3.4, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bff5fa';
    ctx.beginPath();
    ctx.arc(-3.8, -0.6, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pulse > 0.6 ? '#ff6a4a' : '#5a2a20';
    ctx.beginPath();
    ctx.arc(2.4, -3.2, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // lifespan bar
    const ratio = clamp(t.life / t.maxLife, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    this.roundRect(ctx, t.x - 14, t.y - 21, 28, 4.4, 2.2);
    ctx.fill();
    ctx.fillStyle = ratio > 0.3 ? '#8fd8de' : '#e2533c';
    this.roundRect(ctx, t.x - 13, t.y - 20, Math.max(2, 26 * ratio), 2.4, 1.2);
    ctx.fill();
  }

  drawBullets(ctx, game) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const b of game.bullets) {
      if (b.isProjectile) {
        // rendered in drawProjectiles
        continue;
      }
      const len = b.kind === 'enemy' ? 0 : 14;
      const nx = b.vx / (Math.hypot(b.vx, b.vy) || 1);
      const ny = b.vy / (Math.hypot(b.vx, b.vy) || 1);
      ctx.strokeStyle = b.color || 'rgba(255,230,160,0.9)';
      ctx.lineWidth = b.kind === 'enemy' ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(b.x - nx * len, b.y - ny * len);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      if (b.kind !== 'enemy') {
        ctx.fillStyle = 'rgba(255,250,220,0.95)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawProjectiles(ctx, game) {
    const t = game.time;
    for (const p of game.projectiles) {
      if (p.type === 'bolt') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.strokeStyle = '#d9e6ea';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.fillStyle = p.explosive ? '#ff9c4a' : '#9fe4ea';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(8, -4);
        ctx.lineTo(8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.type === 'glob') {
        ctx.save();
        ctx.fillStyle = p.corrosive ? 'rgba(214,255,90,0.3)' : 'rgba(160,220,70,0.28)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10 + Math.sin(t * 18 + p.seed) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.corrosive ? '#d8ff55' : '#b9f24d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.corrosive ? '#5a7a1e' : '#4c7a1e';
        ctx.beginPath();
        ctx.arc(p.x - 1.5, p.y - 1.5, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.type === 'bone') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.strokeStyle = '#e8e0cb';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();
        ctx.restore();
      } else if (p.type === 'molotov') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = '#ff9a4a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-p.vx * 0.028, -p.vy * 0.028);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.rotate(p.spin || 0);
        // glass bottle
        const bottle = ctx.createLinearGradient(-4, 0, 4, 0);
        bottle.addColorStop(0, '#8d6032');
        bottle.addColorStop(0.5, '#6a4522');
        bottle.addColorStop(1, '#3e2714');
        ctx.fillStyle = bottle;
        this.roundRect(ctx, -4, -7, 8, 14, 3);
        ctx.fill();
        ctx.strokeStyle = '#24150b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#9a7040';
        this.roundRect(ctx, -2, -11, 4, 5, 1.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(-2.6, -5, 1.4, 8);
        // burning rag wick
        ctx.strokeStyle = 'rgba(233,222,190,0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(2 + Math.sin(t * 17) * 1.2, -15);
        ctx.stroke();
        const fl = ctx.createRadialGradient(2, -17, 0, 2, -17, 7.5);
        fl.addColorStop(0, 'rgba(255,246,196,0.95)');
        fl.addColorStop(0.5, 'rgba(255,140,50,0.82)');
        fl.addColorStop(1, 'rgba(255,90,30,0)');
        ctx.fillStyle = fl;
        ctx.beginPath();
        ctx.arc(2 + Math.sin(t * 20) * 1.2, -17, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.type === 'grenade') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = '#3e4a3a';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1a2018';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = Math.sin(t * 22) > 0 ? '#ff5645' : '#5a1a14';
        ctx.beginPath();
        ctx.arc(0, -1, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.type === 'bile') {
        ctx.save();
        ctx.fillStyle = 'rgba(150,220,70,0.35)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 + Math.sin(t * 10) * 0.06), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(180,255,90,0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  drawParticles(ctx, game) {
    for (const p of game.particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = p.alpha !== undefined ? p.alpha * a : a;
      if (p.kind === 'smoke') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'line') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1.15 - a), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'sparkle') {
        const s = p.size * (0.7 + a * 0.5);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * 0.28);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - s, p.y);
        ctx.lineTo(p.x + s, p.y);
        ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(p.x, p.y + s);
        ctx.moveTo(p.x - s * 0.45, p.y - s * 0.45);
        ctx.lineTo(p.x + s * 0.45, p.y + s * 0.45);
        ctx.moveTo(p.x - s * 0.45, p.y + s * 0.45);
        ctx.lineTo(p.x + s * 0.45, p.y - s * 0.45);
        ctx.stroke();
      } else if (p.kind === 'coin') {
        const r = p.size * (0.75 + a * 0.25);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8a5c16';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(p.x - r * 0.28, p.y - r * 0.28, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawMinimap(canvas, game) {
    if (!this.miniBase) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.miniBase, 0, 0, w, h);
    const sx = w / game.map.cols;
    const sy = h / game.map.rows;
    // Barricades
    for (const slot of game.map.slots) {
      if (!slot.boards.length) continue;
      ctx.fillStyle = '#f0b541';
      ctx.fillRect(slot.gx * sx + sx * 0.2, slot.gy * sy + sy * 0.2, sx * 0.6, sy * 0.6);
    }
    // crate
    const c = game.map.crate;
    ctx.fillStyle = '#5ad2d8';
    ctx.fillRect((c.gx + 0.15) * sx, (c.gy + 0.15) * sy, sx * 0.7, sy * 0.7);
    // supplies
    for (const s of game.map.supplies) {
      if (s.usedWave === game.wave) continue;
      ctx.fillStyle = '#e8d27a';
      ctx.fillRect((s.gx + 0.3) * sx, (s.gy + 0.3) * sy, sx * 0.4, sy * 0.4);
    }
    // emergency airdrop ping
    if (game.airdrop && game.airdrop.zone && game.airdrop.state !== 'idle') {
      const az = game.airdrop.zone;
      const mx = (az.x / TILE) * sx;
      const my = (az.y / TILE) * sy;
      if (game.airdrop.state === 'incoming') {
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 9);
        ctx.strokeStyle = `rgba(255,150,70,${0.45 + pulse * 0.5})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(mx, my, 2.4 + pulse * 2.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffb066';
        ctx.beginPath();
        ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffd678';
        ctx.fillRect(mx - 2.3, my - 2.3, 4.6, 4.6);
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(mx - 2.3, my - 2.3, 4.6, 4.6);
      }
    }
    // zombies
    for (const z of game.zombies) {
      const mx = (z.x / TILE) * sx;
      const my = (z.y / TILE) * sy;
      if (z.def?.supplyRunner) {
        const pulse = 0.55 + 0.45 * Math.abs(Math.sin(game.time * 6 + z.seed));
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = `rgba(255,214,120,${0.6 + pulse * 0.35})`;
        ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
        ctx.strokeStyle = '#fff0bc';
        ctx.lineWidth = 1;
        ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
        ctx.fillStyle = '#5ad2d8';
        ctx.fillRect(-1.4, -1.4, 2.8, 2.8);
        ctx.restore();
        ctx.strokeStyle = `rgba(255,220,130,${pulse})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mx, my, 4.6 + pulse * 1.6, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = z.isBoss ? '#ff4030' : 'rgba(235,70,60,0.9)';
      const rr = z.isBoss ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(mx, my, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    // humans
    for (const hmn of game.humans) {
      if (!hmn.alive) continue;
      ctx.fillStyle = hmn.isPlayer ? (hmn.playerIndex === 1 ? '#7fe3f5' : '#ffffff') : '#5addb4';
      const rr = hmn.isPlayer ? 2.5 : 1.9;
      ctx.beginPath();
      ctx.arc((hmn.x / TILE) * sx, (hmn.y / TILE) * sy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    // downed co-op players bleeding out
    for (const hmn of game.humans) {
      if (hmn.alive || hmn.status !== 'bleeding') continue;
      const mx = (hmn.x / TILE) * sx;
      const my = (hmn.y / TILE) * sy;
      const blink = 0.55 + 0.45 * Math.abs(Math.sin(game.time * 8));
      ctx.fillStyle = `rgba(255, 170, 90, ${blink})`;
      ctx.strokeStyle = '#ff6a55';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mx, my, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (game.mode === 'zombie' && game.zombiePlayer && !game.zombiePlayer.dead) {
      const pz = game.zombiePlayer;
      ctx.fillStyle = '#ffd678';
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc((pz.x / TILE) * sx, (pz.y / TILE) * sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // subway train hazard indicator
    if (game.map.train && game.train && game.train.state !== 'idle') {
      const cfg = game.map.train;
      const tr = game.train;
      if (tr.state === 'warn') {
        const flash = 0.28 + 0.3 * Math.abs(Math.sin(game.time * 12));
        ctx.fillStyle = `rgba(255,95,65,${flash})`;
        ctx.fillRect(cfg.x * sx, cfg.y * sy, cfg.w * sx, cfg.h * sy);
      } else if (tr.state === 'pass') {
        ctx.fillStyle = 'rgba(255,170,80,0.55)';
        ctx.fillRect(cfg.x * sx, cfg.y * sy, cfg.w * sx, cfg.h * sy);
        const len = cfg.len || 10;
        ctx.fillStyle = '#ffe1a6';
        ctx.fillRect((tr.x / TILE) * sx, (cfg.y + 0.4) * sy, len * sx, (cfg.h - 0.8) * sy);
      }
    }
    // harbor crane hazard indicator
    if (game.map.crane && game.crane) {
      const cfg = game.map.crane;
      const cr = game.crane;
      const lane = game.map.lane;
      const laneY = lane ? lane.y : Math.min(cfg.startY, cfg.endY);
      const laneH = lane ? lane.h : Math.abs(cfg.endY - cfg.startY) + (cfg.h || 2);
      if (cr.state === 'warn') {
        const flash = 0.26 + 0.32 * Math.abs(Math.sin(game.time * 12));
        ctx.fillStyle = `rgba(255,150,60,${flash})`;
        ctx.fillRect(cfg.x * sx, laneY * sy, cfg.w * sx, laneH * sy);
      } else if (cr.state === 'swing') {
        ctx.fillStyle = 'rgba(255,170,80,0.4)';
        ctx.fillRect(cfg.x * sx, laneY * sy, cfg.w * sx, laneH * sy);
        ctx.fillStyle = '#ffe1a6';
        ctx.fillRect(cfg.x * sx, (cr.y / TILE) * sy, cfg.w * sx, (cfg.h || 2) * sy);
      }
    }
    // cargo ship hook hazard indicator
    if ((game.map.hook || game.map.cargoHook) && (game.hook || game.cargoHook)) {
      const cfg = game.map.hook || game.map.cargoHook;
      const hk = game.hook || game.cargoHook;
      const y0 = Math.min(cfg.startY, cfg.endY) * sy;
      const hh = (Math.abs(cfg.endY - cfg.startY) + (cfg.h || 2)) * sy;
      if (hk.state === 'warn') {
        const flash = 0.26 + 0.32 * Math.abs(Math.sin(game.time * 12));
        ctx.fillStyle = `rgba(255,150,60,${flash})`;
        ctx.fillRect(cfg.x * sx, y0, cfg.w * sx, hh);
      } else if (hk.state === 'swing') {
        ctx.fillStyle = 'rgba(255,170,80,0.4)';
        ctx.fillRect(cfg.x * sx, y0, cfg.w * sx, hh);
        ctx.fillStyle = '#ffe1a6';
        ctx.fillRect(cfg.x * sx, (hk.y / TILE) * sy, cfg.w * sx, (cfg.h || 2) * sy);
      }
    }
    // rooftop skylight hazard indicator
    if (game.map.skylight && game.skylight && game.skylight.state !== 'idle') {
      const cfg = game.map.skylight;
      const sk = game.skylight;
      const z = sk.zone || cfg.zones?.[(sk.zoneIndex >= 0 ? sk.zoneIndex : 0) % cfg.zones.length];
      if (z) {
        if (sk.state === 'warn') {
          const flash = 0.26 + 0.34 * Math.abs(Math.sin(game.time * 11));
          ctx.fillStyle = `rgba(255, 190, 90, ${flash})`;
          ctx.fillRect(z.x * sx, z.y * sy, z.w * sx, z.h * sy);
        } else {
          ctx.fillStyle = 'rgba(210, 238, 255, 0.72)';
          ctx.fillRect(z.x * sx, z.y * sy, z.w * sx, z.h * sy);
        }
      }
    }
    // hospital generator brownout indicator
    const miniBrown = game.brownout || game.generatorBrownout;
    if (miniBrown && miniBrown.state !== 'idle' && game.map.generatorRoom) {
      const gr = game.map.generatorRoom;
      const flash = 0.24 + 0.34 * Math.abs(Math.sin(game.time * (miniBrown.state === 'warn' ? 12 : 20)));
      ctx.fillStyle = miniBrown.state === 'brownout' ? `rgba(90, 210, 220, ${flash * 0.55})` : `rgba(255, 180, 90, ${flash})`;
      ctx.fillRect(gr.x * sx, gr.y * sy, gr.w * sx, gr.h * sy);
    }
    // amusement park coaster hazard indicator
    const miniCoasterCfg = game.map.coaster || game.map.coasterTrack;
    const miniCoaster = game.coaster || game.coasterTrack;
    if (miniCoasterCfg?.path?.length > 1 && miniCoaster && miniCoaster.state !== 'idle') {
      const flash = 0.24 + 0.34 * Math.abs(Math.sin(game.time * (miniCoaster.state === 'warn' ? 12 : 18)));
      ctx.save();
      ctx.strokeStyle = `rgba(255, 170, 80, ${0.3 + flash})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      miniCoasterCfg.path.forEach(([x, y], i) => {
        const mx = (x + 0.5) * sx;
        const my = (y + 0.5) * sy;
        if (i) ctx.lineTo(mx, my);
        else ctx.moveTo(mx, my);
      });
      ctx.stroke();
      ctx.restore();
      if (miniCoaster.state === 'run' && game.coasterPoint) {
        const pos = game.coasterPoint(miniCoaster.dist);
        if (pos) {
          const mx = (pos.x / TILE) * sx;
          const my = (pos.y / TILE) * sy;
          ctx.fillStyle = '#ffe1a6';
          ctx.beginPath();
          ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // viewport box
    const viewW = (this.cssW / this.zoom / TILE) * sx;
    const viewH = (this.cssH / this.zoom / TILE) * sy;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect((game.camera.x / TILE) * sx - viewW / 2, (game.camera.y / TILE) * sy - viewH / 2, viewW, viewH);
  }
}

// Animated title/menu backdrop: blood-red sky, skyline, shambling silhouettes, embers.
export function drawMenuBackdrop(ctx, w, h, t) {
  ctx.save();
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#090a10');
  sky.addColorStop(0.48, '#2a1218');
  sky.addColorStop(0.72, '#5c1f1c');
  sky.addColorStop(1, '#100c0e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // blood moon / sun
  const moonX = w * 0.72;
  const moonY = h * 0.34;
  const moonR = Math.min(w, h) * 0.23;
  const glow = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 2.4);
  glow.addColorStop(0, 'rgba(210,55,40,0.55)');
  glow.addColorStop(0.4, 'rgba(150,30,28,0.22)');
  glow.addColorStop(1, 'rgba(90,15,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#b3282c';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(40,8,12,0.35)';
  ctx.beginPath();
  ctx.arc(moonX - moonR * 0.2, moonY + moonR * 0.1, moonR * 0.4, 0, Math.PI * 2);
  ctx.arc(moonX + moonR * 0.3, moonY - moonR * 0.25, moonR * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // distant skyline
  const horizon = h * 0.68;
  ctx.fillStyle = '#110d12';
  let bx = 0;
  let seed = 1;
  while (bx < w) {
    const bw = 26 + ((seed * 37) % 54);
    const bh = 30 + ((seed * 71) % Math.max(40, h * 0.17));
    ctx.fillRect(bx, horizon - bh, bw, bh + 10);
    // windows
    ctx.fillStyle = 'rgba(240,150,80,0.35)';
    for (let i = 0; i < 4; i++) {
      if ((seed * (i + 3)) % 7 === 0) ctx.fillRect(bx + 6 + i * 9, horizon - bh + 8 + ((seed + i * 5) % 3) * 10, 3, 4);
    }
    ctx.fillStyle = '#110d12';
    bx += bw + 4;
    seed++;
  }
  // fog band
  const fog = ctx.createLinearGradient(0, horizon - 60, 0, horizon + 100);
  fog.addColorStop(0, 'rgba(120,35,30,0)');
  fog.addColorStop(0.5, 'rgba(120,35,30,0.22)');
  fog.addColorStop(1, 'rgba(20,10,12,0)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, horizon - 60, w, 160);

  // ground
  const ground = ctx.createLinearGradient(0, horizon, 0, h);
  ground.addColorStop(0, '#120d10');
  ground.addColorStop(1, '#070608');
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, w, h - horizon);

  // shambling silhouettes
  const count = Math.min(26, Math.max(12, Math.floor(w / 70)));
  for (let i = 0; i < count; i++) {
    const depth = (i % 3) / 2; // 0 far .. 1 near
    const speed = 8 + depth * 16;
    const dir = i % 2 === 0 ? 1 : -1;
    const x = (((i * 173 + t * speed * dir) % (w + 160)) + w + 160) % (w + 160) - 80;
    const baseY = horizon + 14 + depth * (h - horizon) * 0.42;
    const scale = 0.5 + depth * 0.85;
    const bob = Math.sin(t * (2.5 + depth * 1.2) + i * 1.7) * 2.5 * scale;
    drawSilhouette(ctx, x, baseY + bob, scale, dir, i);
  }

  // embers
  for (let i = 0; i < 46; i++) {
    const x = ((i * 137.3 + Math.sin(t * 0.4 + i) * 40 + t * (10 + (i % 5) * 8)) % w + w) % w;
    const y = ((i * 97.1 - t * (16 + (i % 4) * 10)) % h + h) % h;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,160,80,0.5)' : 'rgba(230,90,60,0.3)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.65)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawSilhouette(ctx, x, y, s, dir, seed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * s, s);
  ctx.fillStyle = 'rgba(4,4,6,0.92)';
  const sway = Math.sin(seed * 2.3) * 0.15;
  // legs
  ctx.save();
  ctx.rotate(sway * 0.3);
  ctx.beginPath();
  ctx.ellipse(0, -14, 6, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // torso
  ctx.beginPath();
  ctx.ellipse(2, -34, 10, 16, -0.18, 0, Math.PI * 2);
  ctx.fill();
  // head
  ctx.beginPath();
  ctx.arc(8, -53, 7, 0, Math.PI * 2);
  ctx.fill();
  // reaching arms
  ctx.strokeStyle = 'rgba(4,4,6,0.92)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -40);
  ctx.lineTo(24 + Math.sin(seed) * 5, -46 + Math.cos(seed * 1.3) * 4);
  ctx.moveTo(4, -36);
  ctx.lineTo(20, -30 + Math.sin(seed * 2) * 4);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
