// Map definitions and parser. Maps are built on a 42x28 tile grid (40px tiles).
// Legend: # wall, . indoor floor, , outdoor ground, D barricade doorway,
//         S zombie spawn, B player spawn, C arsenal crate.

import { TILE } from './config.js';

const COLS = 42;
const ROWS = 28;

function makeGrid() {
  const tiles = new Array(COLS * ROWS).fill('#');
  const floorKind = new Array(COLS * ROWS).fill('#');
  const set = (x, y, ch) => {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
    tiles[y * COLS + x] = ch;
    if (ch === '.' || ch === ',') floorKind[y * COLS + x] = ch;
  };
  const get = (x, y) => {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
    return tiles[y * COLS + x];
  };
  return {
    cols: COLS,
    rows: ROWS,
    tiles,
    floorKind,
    set,
    get,
    fill(x, y, w, h, ch) {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, ch);
    },
    marker(x, y, ch) {
      // Preserve visual floor kind from neighbors (indoor if any neighbor is indoor floor).
      let kind = ',';
      const around = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ];
      for (const [ax, ay] of around) {
        if (ax < 0 || ay < 0 || ax >= COLS || ay >= ROWS) continue;
        const k = floorKind[ay * COLS + ax];
        if (k === '.') {
          kind = '.';
          break;
        }
      }
      if (floorKind[y * COLS + x] === '.') kind = '.';
      tiles[y * COLS + x] = ch;
      floorKind[y * COLS + x] = kind;
    },
  };
}

const houseTheme = {
  style: 'house',
  darkness: 0.74,
  darkColor: [5, 9, 14],
  weather: 'ash',
  floorIndoor: '#2f2b27',
  floorIndoorAlt: '#282521',
  floorOutdoor: '#1c2721',
  floorOutdoorAlt: '#18211c',
  wall: '#3d4647',
  wallTop: '#566362',
  wallSide: '#232a2b',
  accent: '#f0b541',
  accent2: '#e2533c',
  minimapWall: '#5a6a69',
  minimapFloor: '#1f2b25',
  ambient: 'rgba(6, 10, 16, 0.82)',
};

const mallTheme = {
  style: 'mall',
  darkness: 0.66,
  darkColor: [6, 8, 18],
  weather: 'dust',
  floorIndoor: '#2b2d3a',
  floorIndoorAlt: '#252735',
  floorOutdoor: '#1e2029',
  floorOutdoorAlt: '#191b22',
  wall: '#434a63',
  wallTop: '#606a8c',
  wallSide: '#262b3c',
  accent: '#5ad2d8',
  accent2: '#e85a8a',
  minimapWall: '#68739a',
  minimapFloor: '#242737',
  ambient: 'rgba(7, 8, 20, 0.74)',
};

const asylumTheme = {
  style: 'asylum',
  darkness: 0.78,
  darkColor: [6, 11, 10],
  weather: 'dust',
  floorIndoor: '#262d2a',
  floorIndoorAlt: '#202724',
  floorOutdoor: '#1d2523',
  floorOutdoorAlt: '#19201e',
  wall: '#3b4a43',
  wallTop: '#56695f',
  wallSide: '#212b26',
  accent: '#a7e05a',
  accent2: '#e05a5a',
  minimapWall: '#61796b',
  minimapFloor: '#1e2724',
  ambient: 'rgba(5, 13, 12, 0.86)',
};

const townTheme = {
  style: 'town',
  darkness: 0.72,
  darkColor: [10, 7, 9],
  weather: 'rain',
  floorIndoor: '#2f2925',
  floorIndoorAlt: '#28221f',
  floorOutdoor: '#202226',
  floorOutdoorAlt: '#1b1d20',
  wall: '#464043',
  wallTop: '#665b5c',
  wallSide: '#292325',
  accent: '#ff9d4a',
  accent2: '#e24b45',
  minimapWall: '#78696b',
  minimapFloor: '#22252a',
  ambient: 'rgba(12, 7, 10, 0.78)',
};

const subwayTheme = {
  style: 'subway',
  darkness: 0.8,
  darkColor: [4, 7, 12],
  weather: 'dust',
  floorIndoor: '#2b3036',
  floorIndoorAlt: '#252a2f',
  floorOutdoor: '#1c2025',
  floorOutdoorAlt: '#181c20',
  wall: '#3d4852',
  wallTop: '#5d6d79',
  wallSide: '#1d242b',
  accent: '#f0b541',
  accent2: '#e2533c',
  minimapWall: '#5b6c79',
  minimapFloor: '#20262c',
  ambient: 'rgba(4, 8, 13, 0.88)',
  flicker: true,
};

function buildOldHouse() {
  const b = makeGrid();
  // Yard
  b.fill(1, 1, 40, 26, ',');
  // House shell and rooms
  b.fill(11, 5, 20, 16, '#');
  b.fill(12, 6, 18, 14, '.');
  b.fill(20, 6, 1, 14, '#');
  b.fill(21, 12, 9, 1, '#');
  // Doors
  [
    [20, 10],
    [20, 15],
    [25, 12],
    [11, 12],
    [16, 20],
    [25, 5],
    [25, 20],
    [30, 15],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  b.marker(15, 13, 'B');
  b.marker(15, 11, 'C');
  // Spawns
  [
    [2, 2],
    [39, 2],
    [2, 25],
    [39, 25],
    [21, 2],
    [21, 26],
    [5, 14],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  return {
    id: 'oldhouse',
    name: 'Old House',
    subtitle: 'zs_oldhouse',
    blurb: 'A creaking farmhouse in a black yard. Two ways in, two ways out, and a porch that needs boards.',
    threat: 1,
    theme: houseTheme,
    grid: b,
    props: [
      { x: 4, y: 9, w: 4, h: 2, type: 'car', color: '#5a4a3c' },
      { x: 3, y: 4, w: 1, h: 1, type: 'tree' },
      { x: 37, y: 7, w: 1, h: 1, type: 'tree' },
      { x: 8, y: 24, w: 1, h: 1, type: 'tree' },
      { x: 34, y: 25, w: 1, h: 1, type: 'tree' },
      { x: 36, y: 15, w: 1, h: 1, type: 'tree' },
      { x: 33, y: 21, w: 2, h: 1, type: 'woodpile' },
      { x: 34, y: 2, w: 2, h: 1, type: 'woodpile' },
    ],
    supplies: [
      { x: 23, y: 7, type: 'boards' },
      { x: 27, y: 17, type: 'med' },
      { x: 7, y: 6, type: 'food' },
    ],
    barrels: [
      { x: 8, y: 20 },
      { x: 33, y: 12 },
      { x: 17, y: 7 },
    ],
    lamps: [
      { x: 15.5, y: 12.5, r: 205, color: '#ffbe6b' },
      { x: 25.5, y: 8.5, r: 170, color: '#ffbe6b' },
      { x: 26.5, y: 16.5, r: 170, color: '#ffbe6b' },
      { x: 16, y: 21.5, r: 150, color: '#ffb057' },
      { x: 5, y: 5, r: 130, color: '#ffc97a' },
      { x: 36, y: 23, r: 130, color: '#ffc97a' },
    ],
  };
}

function buildMall() {
  const b = makeGrid();
  b.fill(1, 1, 40, 26, ',');
  b.fill(5, 4, 32, 20, '#');
  // Concourse and stores
  b.fill(15, 5, 11, 18, '.');
  b.fill(6, 5, 8, 5, '.');
  b.fill(6, 11, 8, 5, '.');
  b.fill(6, 17, 8, 6, '.');
  b.fill(27, 5, 9, 5, '.');
  b.fill(27, 11, 9, 5, '.');
  b.fill(27, 17, 9, 6, '.');
  // Entrances
  [
    [20, 4],
    [20, 23],
    [5, 13],
    [36, 13],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Storefront doors
  [
    [14, 7],
    [14, 13],
    [14, 20],
    [26, 7],
    [26, 13],
    [26, 20],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  b.marker(20, 18, 'B');
  b.marker(20, 17, 'C');
  [
    [2, 2],
    [39, 2],
    [2, 25],
    [39, 25],
    [21, 2],
    [21, 25],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  return {
    id: 'deadmall',
    name: 'Dead Mall',
    subtitle: 'zs_mall_v2',
    blurb: 'A dead shopping centre with four entrances, six storefronts and too many ways to be surrounded.',
    threat: 2,
    theme: mallTheme,
    grid: b,
    props: [
      { x: 19, y: 9, w: 3, h: 2, type: 'fountain' },
      { x: 16, y: 14, w: 1, h: 1, type: 'kiosk', color: '#5ad2d8' },
      { x: 24, y: 7, w: 1, h: 1, type: 'kiosk', color: '#e85a8a' },
      { x: 16, y: 21, w: 1, h: 1, type: 'kiosk', color: '#f0b541' },
      { x: 7, y: 5, w: 1, h: 1, type: 'shelf' },
      { x: 12, y: 8, w: 1, h: 1, type: 'shelf' },
      { x: 7, y: 12, w: 1, h: 1, type: 'shelf' },
      { x: 12, y: 14, w: 1, h: 1, type: 'shelf' },
      { x: 7, y: 18, w: 1, h: 1, type: 'shelf' },
      { x: 12, y: 21, w: 1, h: 1, type: 'shelf' },
      { x: 34, y: 5, w: 1, h: 1, type: 'shelf' },
      { x: 28, y: 8, w: 1, h: 1, type: 'shelf' },
      { x: 34, y: 12, w: 1, h: 1, type: 'shelf' },
      { x: 28, y: 14, w: 1, h: 1, type: 'shelf' },
      { x: 34, y: 18, w: 1, h: 1, type: 'shelf' },
      { x: 28, y: 21, w: 1, h: 1, type: 'shelf' },
      { x: 8, y: 1, w: 4, h: 2, type: 'car', color: '#475a70' },
      { x: 28, y: 1, w: 4, h: 2, type: 'car', color: '#704a4a' },
      { x: 8, y: 25, w: 4, h: 2, type: 'car', color: '#5d6650' },
      { x: 28, y: 25, w: 4, h: 2, type: 'car', color: '#6a5a7a' },
      { x: 1, y: 8, w: 2, h: 4, type: 'car', color: '#6d623f' },
      { x: 39, y: 16, w: 2, h: 4, type: 'car', color: '#4a6a63' },
    ],
    supplies: [
      { x: 7, y: 7, type: 'boards' },
      { x: 30, y: 21, type: 'med' },
      { x: 9, y: 20, type: 'ammo' },
    ],
    barrels: [
      { x: 13, y: 2 },
      { x: 10, y: 24 },
      { x: 22, y: 13 },
    ],
    lamps: [
      { x: 17, y: 7, r: 200, color: '#7fe3ea' },
      { x: 24, y: 7, r: 200, color: '#7fe3ea' },
      { x: 17, y: 14, r: 190, color: '#7fe3ea' },
      { x: 24, y: 14, r: 190, color: '#7fe3ea' },
      { x: 17, y: 21, r: 200, color: '#7fe3ea' },
      { x: 24, y: 21, r: 200, color: '#7fe3ea' },
      { x: 9, y: 7, r: 150, color: '#ffd58a' },
      { x: 31, y: 7, r: 150, color: '#ffd58a' },
      { x: 9, y: 20, r: 150, color: '#ffd58a' },
      { x: 31, y: 20, r: 150, color: '#ffd58a' },
      { x: 3, y: 3, r: 150, color: '#ffc26e' },
      { x: 38, y: 24, r: 150, color: '#ffc26e' },
    ],
  };
}

function buildAsylum() {
  const b = makeGrid();
  // Main corridors
  b.fill(1, 12, 40, 4, '.');
  b.fill(19, 1, 4, 26, '.');
  // Central ward (safe room)
  b.fill(16, 9, 10, 10, '#');
  b.fill(17, 10, 8, 8, '.');
  // Hub doors
  b.marker(20, 9, 'D');
  b.marker(21, 18, 'D');
  b.marker(16, 13, 'D');
  b.marker(25, 14, 'D');
  // NW wing
  b.fill(1, 1, 8, 10, '.');
  b.fill(10, 1, 8, 10, '.');
  b.marker(9, 5, 'D');
  b.marker(18, 5, 'D');
  b.marker(6, 11, 'D');
  b.marker(14, 11, 'D');
  // NE wing
  b.fill(24, 1, 8, 10, '.');
  b.fill(33, 1, 8, 10, '.');
  b.marker(32, 5, 'D');
  b.marker(23, 5, 'D');
  b.marker(36, 11, 'D');
  // SW wing
  b.fill(1, 17, 8, 10, '.');
  b.fill(10, 17, 8, 10, '.');
  b.marker(9, 21, 'D');
  b.marker(6, 16, 'D');
  b.marker(14, 16, 'D');
  b.marker(18, 21, 'D');
  // SE wing
  b.fill(24, 17, 8, 10, '.');
  b.fill(33, 17, 8, 10, '.');
  b.marker(32, 21, 'D');
  b.marker(23, 21, 'D');
  b.marker(36, 16, 'D');
  b.marker(20, 13, 'B');
  b.marker(20, 12, 'C');
  [
    [2, 2],
    [15, 2],
    [39, 2],
    [26, 2],
    [2, 25],
    [15, 25],
    [39, 25],
    [27, 25],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  return {
    id: 'asylum',
    name: 'Asylum',
    subtitle: 'zs_asylum_v6',
    blurb: 'A maze of wards around a barricaded nurse station. The dead start inside with you. Board the hub doors.',
    threat: 3,
    theme: asylumTheme,
    grid: b,
    props: [
      { x: 3, y: 8, w: 1, h: 1, type: 'bed' },
      { x: 11, y: 2, w: 2, h: 1, type: 'bed' },
      { x: 29, y: 2, w: 1, h: 1, type: 'bed' },
      { x: 39, y: 8, w: 1, h: 1, type: 'bed' },
      { x: 3, y: 18, w: 1, h: 1, type: 'bed' },
      { x: 15, y: 18, w: 1, h: 1, type: 'bed' },
      { x: 25, y: 18, w: 1, h: 1, type: 'bed' },
      { x: 39, y: 18, w: 1, h: 1, type: 'bed' },
      { x: 2, y: 9, w: 1, h: 1, type: 'shelf' },
      { x: 38, y: 24, w: 1, h: 1, type: 'shelf' },
    ],
    supplies: [
      { x: 5, y: 4, type: 'boards' },
      { x: 27, y: 8, type: 'ammo' },
      { x: 5, y: 22, type: 'med' },
      { x: 36, y: 22, type: 'food' },
    ],
    barrels: [
      { x: 4, y: 14 },
      { x: 33, y: 13 },
      { x: 21, y: 3 },
    ],
    lamps: [
      { x: 20.5, y: 13, r: 200, color: '#b9f08a' },
      { x: 10, y: 13.5, r: 170, color: '#9ad673' },
      { x: 31, y: 13.5, r: 170, color: '#9ad673' },
      { x: 20.5, y: 5, r: 170, color: '#9ad673' },
      { x: 20.5, y: 22, r: 170, color: '#9ad673' },
      { x: 6, y: 5, r: 120, color: '#ffcf7a' },
      { x: 36, y: 6, r: 120, color: '#ffcf7a' },
      { x: 6, y: 22, r: 120, color: '#ffcf7a' },
      { x: 36, y: 22, r: 120, color: '#ffcf7a' },
    ],
  };
}

function buildRavenholm() {
  const b = makeGrid();
  b.fill(1, 1, 40, 26, ',');
  // Base warehouse
  b.fill(15, 10, 12, 9, '#');
  b.fill(16, 11, 10, 7, '.');
  b.marker(20, 18, 'D');
  b.marker(21, 10, 'D');
  b.marker(15, 14, 'D');
  b.marker(20, 14, 'B');
  b.marker(20, 13, 'C');
  // NW house
  b.fill(4, 4, 8, 7, '#');
  b.fill(5, 5, 6, 5, '.');
  b.marker(8, 10, 'D');
  // NE house
  b.fill(30, 4, 8, 8, '#');
  b.fill(31, 5, 6, 6, '.');
  b.marker(33, 11, 'D');
  // SW collapsed house
  b.fill(4, 18, 7, 7, '#');
  // SE house
  b.fill(31, 18, 7, 7, '#');
  b.fill(32, 19, 5, 5, '.');
  b.marker(34, 18, 'D');
  [
    [2, 2],
    [39, 2],
    [2, 25],
    [39, 25],
    [20, 2],
    [20, 25],
    [2, 14],
    [39, 14],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  return {
    id: 'ravenholm',
    name: 'Ravenholm',
    subtitle: 'zs_ravenholm_v3',
    blurb: 'Rain-slick streets and three houses around a fortified warehouse. The horde has eight spawns and nowhere to be.',
    threat: 3,
    theme: townTheme,
    grid: b,
    props: [
      { x: 7, y: 14, w: 4, h: 2, type: 'car', color: '#6a3c3c' },
      { x: 16, y: 2, w: 4, h: 2, type: 'car', color: '#43596d' },
      { x: 27, y: 6, w: 2, h: 4, type: 'car', color: '#5a5142' },
      { x: 26, y: 23, w: 4, h: 2, type: 'car', color: '#4c5a4a' },
      { x: 3, y: 2, w: 1, h: 1, type: 'tree' },
      { x: 38, y: 2, w: 1, h: 1, type: 'tree' },
      { x: 3, y: 25, w: 1, h: 1, type: 'tree' },
      { x: 38, y: 25, w: 1, h: 1, type: 'tree' },
      { x: 13, y: 2, w: 1, h: 1, type: 'tree' },
      { x: 28, y: 2, w: 1, h: 1, type: 'tree' },
      { x: 13, y: 26, w: 1, h: 1, type: 'tree' },
      { x: 28, y: 26, w: 1, h: 1, type: 'tree' },
    ],
    supplies: [
      { x: 6, y: 7, type: 'boards' },
      { x: 34, y: 7, type: 'food' },
      { x: 35, y: 21, type: 'ammo' },
    ],
    barrels: [
      { x: 13, y: 18 },
      { x: 29, y: 14 },
      { x: 12, y: 22 },
    ],
    lamps: [
      { x: 13, y: 8, r: 150, color: '#ffb868' },
      { x: 28.5, y: 8, r: 150, color: '#ffb868' },
      { x: 13, y: 20, r: 150, color: '#ffb868' },
      { x: 28.5, y: 20, r: 150, color: '#ffb868' },
      { x: 20, y: 14, r: 210, color: '#ffbe6b' },
      { x: 35, y: 22, r: 120, color: '#ffcf8a' },
    ],
  };
}

function buildSubway() {
  const b = makeGrid();
  // Maintenance tunnel ring around the station shell
  b.fill(1, 1, 40, 2, '.');
  b.fill(1, 25, 40, 2, '.');
  b.fill(1, 3, 2, 22, '.');
  b.fill(39, 3, 2, 22, '.');
  // Station interior: concourse, platforms, tracks and south concourse
  b.fill(4, 4, 34, 4, '.');
  b.fill(4, 9, 34, 3, '.');
  b.fill(1, 12, 40, 4, '.');
  b.fill(4, 16, 34, 3, '.');
  b.fill(4, 20, 34, 4, '.');
  // Central service room walls (interior x18..23, y20..22)
  b.fill(17, 20, 1, 4, '#');
  b.fill(24, 20, 1, 4, '#');
  b.fill(17, 23, 8, 1, '#');
  // Ticket gates: north concourse -> north platform
  [
    [9, 8],
    [15, 8],
    [26, 8],
    [32, 8],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Ticket gates: south platform -> south concourse + service room door
  [
    [8, 19],
    [15, 19],
    [20, 19],
    [26, 19],
    [33, 19],
    [17, 21],
    [24, 21],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Maintenance tunnel doors
  [
    [10, 3],
    [31, 3],
    [10, 24],
    [31, 24],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Player spawn on the north platform, Arsenal Crate inside the service room
  b.marker(20, 10, 'B');
  b.marker(20, 21, 'C');
  // Spawns in the maintenance tunnels and at both track ends
  [
    [2, 2],
    [39, 2],
    [2, 25],
    [39, 25],
    [20, 1],
    [20, 26],
    [1, 13],
    [40, 13],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  return {
    id: 'subway',
    name: 'Subway Station',
    subtitle: 'zs_subway_v1',
    blurb: 'A derelict underground station: platform halls either side of the tracks, maintenance tunnels, ticket-gate chokepoints and a central service room holding the Arsenal Crate. Mind the express.',
    threat: 3,
    theme: subwayTheme,
    grid: b,
    train: { x: 0, y: 12, w: 42, h: 4, len: 10, interval: 24, warn: 3.2, pass: 2.6, damage: 55 },
    serviceRoom: { x: 18, y: 20, w: 6, h: 3 },
    props: [
      { x: 7, y: 10, w: 1, h: 1, type: 'pillar' },
      { x: 13, y: 10, w: 1, h: 1, type: 'pillar' },
      { x: 27, y: 10, w: 1, h: 1, type: 'pillar' },
      { x: 33, y: 10, w: 1, h: 1, type: 'pillar' },
      { x: 12, y: 17, w: 1, h: 1, type: 'pillar' },
      { x: 18, y: 17, w: 1, h: 1, type: 'pillar' },
      { x: 25, y: 17, w: 1, h: 1, type: 'pillar' },
      { x: 31, y: 17, w: 1, h: 1, type: 'pillar' },
      { x: 11, y: 9, w: 2, h: 1, type: 'bench' },
      { x: 22, y: 9, w: 2, h: 1, type: 'bench' },
      { x: 12, y: 18, w: 2, h: 1, type: 'bench' },
      { x: 22, y: 18, w: 2, h: 1, type: 'bench' },
      { x: 6, y: 5, w: 1, h: 1, type: 'vending', color: '#5ad2d8' },
      { x: 35, y: 5, w: 1, h: 1, type: 'vending', color: '#e85a8a' },
      { x: 6, y: 7, w: 1, h: 1, type: 'trash' },
      { x: 35, y: 7, w: 1, h: 1, type: 'trash' },
      { x: 7, y: 22, w: 1, h: 1, type: 'trash' },
      { x: 34, y: 22, w: 1, h: 1, type: 'trash' },
      { x: 4, y: 11, w: 1, h: 1, type: 'signal' },
      { x: 37, y: 16, w: 1, h: 1, type: 'signal' },
    ],
    supplies: [
      { x: 5, y: 4, type: 'boards' },
      { x: 36, y: 4, type: 'food' },
      { x: 5, y: 17, type: 'med' },
      { x: 36, y: 17, type: 'ammo' },
      { x: 20, y: 25, type: 'food' },
    ],
    barrels: [
      { x: 11, y: 6 },
      { x: 30, y: 6 },
      { x: 30, y: 21 },
    ],
    lamps: [
      { x: 7, y: 10.2, r: 165, color: '#8fe3ef', flicker: true },
      { x: 13, y: 10.2, r: 165, color: '#8fe3ef', flicker: true },
      { x: 20, y: 10.2, r: 175, color: '#8fe3ef', flicker: true },
      { x: 27, y: 10.2, r: 165, color: '#8fe3ef', flicker: true },
      { x: 33, y: 10.2, r: 165, color: '#8fe3ef', flicker: true },
      { x: 8, y: 17.2, r: 165, color: '#8fe3ef', flicker: true },
      { x: 15, y: 17.2, r: 165, color: '#8fe3ef', flicker: true },
      { x: 22, y: 17.2, r: 175, color: '#8fe3ef', flicker: true },
      { x: 29, y: 17.2, r: 165, color: '#8fe3ef', flicker: true },
      { x: 36, y: 17.2, r: 165, color: '#8fe3ef', flicker: true },
      { x: 9.5, y: 5.5, r: 185, color: '#ffd08a' },
      { x: 20.5, y: 5.5, r: 190, color: '#ffd08a' },
      { x: 31.5, y: 5.5, r: 185, color: '#ffd08a' },
      { x: 20.5, y: 21.4, r: 195, color: '#ffc26e' },
      { x: 2, y: 2, r: 105, color: '#ff9d5a', flicker: true },
      { x: 39, y: 2, r: 105, color: '#ff9d5a', flicker: true },
      { x: 2, y: 25, r: 105, color: '#ff9d5a', flicker: true },
      { x: 39, y: 25, r: 105, color: '#ff9d5a', flicker: true },
      { x: 20, y: 25.5, r: 110, color: '#ff9d5a', flicker: true },
    ],
  };
}

const harborTheme = {
  style: 'harbor',
  darkness: 0.74,
  darkColor: [7, 12, 20],
  weather: 'fog',
  floorIndoor: '#2d3134',
  floorIndoorAlt: '#272b2e',
  floorOutdoor: '#232b30',
  floorOutdoorAlt: '#1e252a',
  wall: '#414d55',
  wallTop: '#63727c',
  wallSide: '#232b31',
  accent: '#ffb347',
  accent2: '#e2533c',
  minimapWall: '#647580',
  minimapFloor: '#20282e',
  ambient: 'rgba(6, 11, 18, 0.8)',
};

const HARBOR_BLURB =
  'A container port at dusk: stacked shipping containers make a maze of chokepoints, a long pier runs beside a moored trawler, and the Arsenal Crate sits inside the dock warehouse. Mind the crane.';

function buildHarbor() {
  const b = makeGrid();
  // Dockside concrete apron across the whole port
  b.fill(1, 1, 40, 26, ',');
  // Open water along the south quay (solid tiles, painted as sea by the harbor theme)
  b.fill(0, 24, 42, 4, '#');
  // Warehouse shell (upper west) with its concrete interior
  b.fill(2, 3, 14, 8, '#');
  b.fill(3, 4, 12, 6, '.');
  // Warehouse doors: two loading-bay doors east, one south onto the lane, one west
  b.marker(15, 5, 'D');
  b.marker(15, 8, 'D');
  b.marker(8, 10, 'D');
  b.marker(2, 6, 'D');
  // Player spawn and Arsenal Crate inside the warehouse
  b.marker(6, 6, 'B');
  b.marker(9, 6, 'C');
  // Spawns: quay corners, the container yard and the far end of the pier
  [
    [1, 1],
    [40, 1],
    [1, 23],
    [40, 23],
    [23, 1],
    [40, 11],
    [16, 11],
    [25, 23],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  return {
    id: 'harbor',
    name: 'Harbor Docks',
    subtitle: 'zs_harbor_v1',
    blurb: HARBOR_BLURB,
    threat: 4,
    theme: harborTheme,
    grid: b,
    water: { x: 0, y: 24, w: 42, h: 4 },
    pier: { x: 1, y: 21, w: 40, h: 3 },
    lane: { x: 1, y: 12, w: 40, h: 3 },
    trawler: { x: 23, y: 24, w: 9, h: 3 },
    // Gantry crane: a hanging container swings north-south across the central lane.
    crane: {
      x: 22,
      w: 4,
      h: 2,
      startY: 8,
      endY: 16,
      pivotX: 24,
      pivotY: 2.5,
      interval: 24,
      warn: 3.2,
      swing: 2.4,
      damage: 55,
    },
    props: [
      { x: 23, y: 2, w: 2, h: 1, type: 'crane' },
      // Container yard, west stacks
      { x: 16, y: 3, w: 4, h: 1, type: 'container', color: '#8a4b3a', stack: 2 },
      { x: 18, y: 6, w: 4, h: 2, type: 'container', color: '#3f6b7d', stack: 2 },
      { x: 16, y: 9, w: 4, h: 2, type: 'container', color: '#b07a2e', stack: 1 },
      // Container yard, east stacks
      { x: 26, y: 3, w: 4, h: 1, type: 'container', color: '#4d5c6b', stack: 1 },
      { x: 32, y: 3, w: 4, h: 1, type: 'container', color: '#7a3d4a', stack: 2 },
      { x: 38, y: 3, w: 3, h: 1, type: 'container', color: '#5d7042', stack: 1 },
      { x: 28, y: 6, w: 4, h: 2, type: 'container', color: '#8b4a42', stack: 2 },
      { x: 35, y: 6, w: 4, h: 2, type: 'container', color: '#355a70', stack: 1 },
      { x: 26, y: 9, w: 4, h: 2, type: 'container', color: '#b07a2e', stack: 1 },
      { x: 32, y: 9, w: 4, h: 2, type: 'container', color: '#4d5c6b', stack: 2 },
      { x: 38, y: 9, w: 3, h: 2, type: 'container', color: '#7a3d4a', stack: 1 },
      // Quay apron stacks either side of the crane bay
      { x: 5, y: 17, w: 4, h: 1, type: 'container', color: '#5d7042', stack: 1 },
      { x: 5, y: 18, w: 4, h: 1, type: 'container', color: '#3f6b7d', stack: 1 },
      { x: 32, y: 17, w: 4, h: 2, type: 'container', color: '#8a4b3a', stack: 2 },
      // Pier bollards
      { x: 6, y: 23, w: 1, h: 1, type: 'bollard' },
      { x: 14, y: 23, w: 1, h: 1, type: 'bollard' },
      { x: 21, y: 23, w: 1, h: 1, type: 'bollard' },
      { x: 32, y: 23, w: 1, h: 1, type: 'bollard' },
      { x: 39, y: 23, w: 1, h: 1, type: 'bollard' },
      // Warehouse shelving
      { x: 3, y: 4, w: 1, h: 1, type: 'shelf' },
      { x: 14, y: 4, w: 1, h: 1, type: 'shelf' },
      { x: 3, y: 9, w: 1, h: 1, type: 'shelf' },
      { x: 14, y: 9, w: 1, h: 1, type: 'shelf' },
    ],
    supplies: [
      { x: 5, y: 5, type: 'boards' },
      { x: 12, y: 8, type: 'med' },
      { x: 30, y: 8, type: 'ammo' },
      { x: 34, y: 16, type: 'boards' },
      { x: 39, y: 22, type: 'food' },
    ],
    barrels: [
      { x: 7, y: 13 },
      { x: 20, y: 20 },
      { x: 37, y: 13 },
    ],
    lamps: [
      { x: 6, y: 5.4, r: 190, color: '#ffd08a' },
      { x: 11.5, y: 5.4, r: 190, color: '#ffd08a' },
      { x: 8.5, y: 8.2, r: 170, color: '#ffc77a' },
      { x: 19.5, y: 4.2, r: 210, color: '#ffd18a' },
      { x: 30, y: 4.2, r: 215, color: '#ffd18a' },
      { x: 19.5, y: 8.4, r: 175, color: '#ffc478' },
      { x: 36, y: 8.4, r: 180, color: '#ffc478' },
      { x: 20, y: 10.8, r: 170, color: '#ffc478' },
      { x: 7, y: 13.5, r: 195, color: '#ffbe6b' },
      { x: 15, y: 13.5, r: 175, color: '#ffbe6b' },
      { x: 33, y: 13.5, r: 195, color: '#ffbe6b' },
      { x: 24, y: 11.6, r: 185, color: '#ffb35e', flicker: true },
      { x: 8, y: 16.6, r: 165, color: '#ffc97a' },
      { x: 34, y: 20.2, r: 165, color: '#ffc97a' },
      { x: 6, y: 22.2, r: 175, color: '#8fe3ef', flicker: true },
      { x: 19, y: 22.2, r: 175, color: '#8fe3ef', flicker: true },
      { x: 34, y: 22.2, r: 175, color: '#8fe3ef', flicker: true },
      { x: 26.5, y: 25.4, r: 220, color: '#6fd0e8' },
      { x: 30, y: 25.6, r: 120, color: '#ffd08a' },
      { x: 2, y: 2, r: 110, color: '#ff9d5a', flicker: true },
      { x: 39, y: 2, r: 110, color: '#ff9d5a', flicker: true },
      { x: 2, y: 20.5, r: 110, color: '#ff9d5a', flicker: true },
    ],
  };
}

const rooftopTheme = {
  style: 'rooftop',
  darkness: 0.78,
  darkColor: [6, 11, 19],
  weather: 'rain',
  floorIndoor: '#2c3138',
  floorIndoorAlt: '#262b32',
  floorOutdoor: '#242a30',
  floorOutdoorAlt: '#1f252b',
  wall: '#414c58',
  wallTop: '#647585',
  wallSide: '#222a32',
  accent: '#ffb347',
  accent2: '#ff6250',
  minimapWall: '#657583',
  minimapFloor: '#20262d',
  ambient: 'rgba(5, 10, 18, 0.84)',
  flicker: true,
};

const ROOFTOP_BLURB =
  'A gutted shopping centre under a shattered skylight: a collapsed atrium ringed by stalled escalators, storefront chokepoints and a rooftop service corridor holding the Arsenal Crate. Mind the glass.';

function buildRooftopMall() {
  const b = makeGrid();
  // Open rooftop deck around the mall
  b.fill(1, 1, 40, 26, ',');
  // Rooftop service corridor along the north edge
  b.fill(1, 1, 40, 6, '#');
  b.fill(2, 2, 38, 4, '.');
  // Service corridor doors down onto the roof
  [
    [9, 6],
    [20, 6],
    [33, 6],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Player spawn and Arsenal Crate inside the service corridor
  b.marker(8, 3, 'B');
  b.marker(21, 3, 'C');
  // Mall shell and interior
  b.fill(4, 8, 34, 17, '#');
  b.fill(5, 9, 32, 15, '.');
  // Storefront walls and store partitions
  b.fill(11, 9, 1, 15, '#');
  b.fill(30, 9, 1, 15, '#');
  b.fill(5, 13, 6, 1, '#');
  b.fill(5, 18, 6, 1, '#');
  b.fill(31, 13, 6, 1, '#');
  b.fill(31, 18, 6, 1, '#');
  // Storefront doors: three west, three east
  [
    [11, 11],
    [11, 16],
    [11, 21],
    [30, 11],
    [30, 16],
    [30, 21],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Mall entrances: north and south pairs
  [
    [14, 8],
    [27, 8],
    [14, 24],
    [27, 24],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Zombie spawns around the rooftop deck
  [
    [2, 7],
    [39, 7],
    [2, 15],
    [39, 15],
    [2, 25],
    [39, 25],
    [9, 25],
    [32, 25],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  return {
    id: 'rooftopmall',
    name: 'Rooftop Mall',
    subtitle: 'zs_rooftopmall_v1',
    blurb: ROOFTOP_BLURB,
    threat: 4,
    theme: rooftopTheme,
    grid: b,
    serviceCorridor: { x: 2, y: 2, w: 38, h: 4 },
    skylight: {
      zones: [
        { x: 19, y: 10, w: 4, h: 4 },
        { x: 19, y: 17, w: 4, h: 4 },
        { x: 7, y: 14, w: 9, h: 3 },
      ],
      interval: 22,
      warn: 3.4,
      collapse: 1.6,
      damage: 55,
      barricadeDamage: 80,
      barricadeBonus: 200,
    },
    props: [
      // Stalled escalators in the collapsed atrium
      { x: 16, y: 11, w: 2, h: 4, type: 'escalator' },
      { x: 24, y: 15, w: 2, h: 4, type: 'escalator' },
      // Collapsed slab and glass debris
      { x: 13, y: 11, w: 2, h: 2, type: 'rubble' },
      { x: 26, y: 20, w: 2, h: 2, type: 'rubble' },
      { x: 20, y: 14, w: 2, h: 1, type: 'rubble' },
      // Rooftop HVAC units
      { x: 1, y: 8, w: 2, h: 2, type: 'hvac' },
      { x: 39, y: 22, w: 2, h: 2, type: 'hvac' },
      // Store shelving
      { x: 6, y: 10, w: 1, h: 1, type: 'shelf' },
      { x: 9, y: 9, w: 1, h: 1, type: 'shelf' },
      { x: 6, y: 21, w: 1, h: 1, type: 'shelf' },
      { x: 32, y: 10, w: 1, h: 1, type: 'shelf' },
      { x: 35, y: 9, w: 1, h: 1, type: 'shelf' },
      { x: 35, y: 21, w: 1, h: 1, type: 'shelf' },
    ],
    supplies: [
      { x: 8, y: 10, type: 'boards' },
      { x: 33, y: 10, type: 'food' },
      { x: 8, y: 22, type: 'med' },
      { x: 33, y: 22, type: 'ammo' },
      { x: 36, y: 4, type: 'boards' },
    ],
    barrels: [
      { x: 27, y: 13 },
      { x: 3, y: 22 },
      { x: 38, y: 18 },
    ],
    lamps: [
      { x: 6, y: 3.4, r: 170, color: '#ffd08a' },
      { x: 21, y: 3.4, r: 185, color: '#ffd08a' },
      { x: 36, y: 3.4, r: 170, color: '#ffd08a' },
      { x: 20.5, y: 11.6, r: 215, color: '#a9d7ff', flicker: true },
      { x: 20.5, y: 19.2, r: 215, color: '#a9d7ff', flicker: true },
      { x: 13.6, y: 16.5, r: 175, color: '#8fc7f0', flicker: true },
      { x: 27.6, y: 12.2, r: 175, color: '#ffd18a' },
      { x: 16.2, y: 21.4, r: 165, color: '#ffc77a' },
      { x: 26.4, y: 21.4, r: 165, color: '#ffc77a' },
      { x: 7.5, y: 10.5, r: 145, color: '#ffd18a' },
      { x: 7.5, y: 21.4, r: 145, color: '#ffcf7a' },
      { x: 33.5, y: 10.5, r: 145, color: '#ffd18a' },
      { x: 33.5, y: 21.4, r: 145, color: '#ffcf7a' },
      { x: 2, y: 7, r: 115, color: '#ff9d5a', flicker: true },
      { x: 39, y: 7, r: 115, color: '#ff9d5a', flicker: true },
      { x: 2, y: 25, r: 115, color: '#ff9d5a', flicker: true },
      { x: 39, y: 25, r: 115, color: '#ff9d5a', flicker: true },
      { x: 14, y: 7.4, r: 125, color: '#ffc478' },
      { x: 27, y: 7.4, r: 125, color: '#ffc478' },
      { x: 20.5, y: 7.4, r: 140, color: '#ffc478' },
    ],
  };
}

const cargoTheme = {
  style: 'cargo',
  darkness: 0.82,
  darkColor: [5, 9, 16],
  weather: 'storm',
  floorIndoor: '#2a3137',
  floorIndoorAlt: '#242b31',
  floorOutdoor: '#232b31',
  floorOutdoorAlt: '#1d242a',
  wall: '#3d4a56',
  wallTop: '#5f7180',
  wallSide: '#1f2730',
  accent: '#ffb347',
  accent2: '#e2533c',
  minimapWall: '#5c6e7d',
  minimapFloor: '#1f2830',
  ambient: 'rgba(5, 9, 18, 0.86)',
};

const CARGO_BLURB =
  'A storm-battered container ship: stacked freight boxes crowd the steel deck, narrow catwalks run the hull, and the engine room holds the Arsenal Crate. Mind the swinging cargo hook.';

function buildCargoShip() {
  const b = makeGrid();
  // Steel weather deck inside the hull
  b.fill(2, 4, 38, 20, ',');
  // Engine room shell (aft/west) with its interior
  b.fill(2, 7, 12, 13, '#');
  b.fill(3, 8, 10, 11, '.');
  // Engine room barricade doors: two onto the container deck, north and south
  [
    [13, 10],
    [13, 15],
    [7, 7],
    [7, 19],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Player spawn and Arsenal Crate inside the engine room
  b.marker(5, 13, 'B');
  b.marker(9, 13, 'C');
  // Zombie spawns on the deck corners, catwalks and hook lane approaches
  [
    [2, 4],
    [39, 4],
    [2, 23],
    [39, 23],
    [22, 4],
    [30, 4],
    [22, 23],
    [30, 23],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  const hookCfg = {
    x: 24,
    w: 4,
    h: 2,
    startY: 5,
    endY: 19,
    pivotX: 26,
    pivotY: 2.2,
    interval: 22,
    warn: 3.1,
    swing: 2.2,
    damage: 60,
  };
  return {
    id: 'cargoship',
    name: 'Cargo Ship',
    subtitle: 'zs_cargoship_v1',
    blurb: CARGO_BLURB,
    threat: 5,
    theme: cargoTheme,
    grid: b,
    hull: { x: 1, y: 3, w: 40, h: 22 },
    engineRoom: { x: 3, y: 8, w: 10, h: 11 },
    catwalks: [
      { x: 2, y: 4, w: 38, h: 1 },
      { x: 2, y: 23, w: 38, h: 1 },
      { x: 39, y: 4, w: 1, h: 20 },
    ],
    lane: { x: 14, y: 12, w: 26, h: 3 },
    hook: hookCfg,
    cargoHook: hookCfg,
    props: [
      // Engine room machinery
      { x: 3, y: 9, w: 3, h: 3, type: 'engine' },
      { x: 10, y: 9, w: 2, h: 2, type: 'tank' },
      // Container bays north of the hook lane
      { x: 15, y: 5, w: 4, h: 2, type: 'container', color: '#8a4b3a', stack: 2 },
      { x: 19, y: 8, w: 4, h: 2, type: 'container', color: '#3f6b7d', stack: 1 },
      { x: 29, y: 5, w: 4, h: 2, type: 'container', color: '#b07a2e', stack: 2 },
      { x: 34, y: 5, w: 4, h: 2, type: 'container', color: '#4d5c6b', stack: 1 },
      { x: 28, y: 9, w: 4, h: 2, type: 'container', color: '#7a3d4a', stack: 2 },
      { x: 34, y: 9, w: 4, h: 2, type: 'container', color: '#5d7042', stack: 1 },
      { x: 15, y: 9, w: 3, h: 2, type: 'container', color: '#355a70', stack: 1 },
      // Container bays south of the hook lane
      { x: 15, y: 15, w: 4, h: 2, type: 'container', color: '#4d5c6b', stack: 2 },
      { x: 19, y: 16, w: 4, h: 2, type: 'container', color: '#b07a2e', stack: 1 },
      { x: 29, y: 15, w: 4, h: 2, type: 'container', color: '#8a4b3a', stack: 1 },
      { x: 34, y: 15, w: 4, h: 2, type: 'container', color: '#3f6b7d', stack: 2 },
      { x: 28, y: 18, w: 4, h: 2, type: 'container', color: '#5d7042', stack: 1 },
      { x: 34, y: 18, w: 4, h: 2, type: 'container', color: '#7a3d4a', stack: 1 },
      { x: 15, y: 19, w: 4, h: 2, type: 'container', color: '#355a70', stack: 1 },
    ],
    supplies: [
      { x: 4, y: 16, type: 'boards' },
      { x: 11, y: 16, type: 'med' },
      { x: 18, y: 11, type: 'ammo' },
      { x: 33, y: 12, type: 'food' },
      { x: 21, y: 21, type: 'boards' },
    ],
    barrels: [
      { x: 6, y: 10 },
      { x: 21, y: 12 },
      { x: 35, y: 21 },
    ],
    lamps: [
      { x: 4.5, y: 8.5, r: 170, color: '#ffd08a' },
      { x: 10.5, y: 8.5, r: 170, color: '#ffd08a' },
      { x: 8, y: 13.4, r: 190, color: '#ffc77a' },
      { x: 4.5, y: 17.4, r: 160, color: '#ffc77a' },
      { x: 10.8, y: 17.4, r: 160, color: '#ffc77a', flicker: true },
      { x: 15.5, y: 4.4, r: 185, color: '#ffd08a' },
      { x: 27.8, y: 4.4, r: 205, color: '#ffd18a' },
      { x: 38.4, y: 6.4, r: 195, color: '#b9dcf2' },
      { x: 16.5, y: 12.6, r: 185, color: '#ffc478' },
      { x: 23.2, y: 12.6, r: 175, color: '#ffbe6b' },
      { x: 32.4, y: 12.6, r: 185, color: '#ffc478' },
      { x: 27.4, y: 14.2, r: 175, color: '#ffb35e', flicker: true },
      { x: 18.5, y: 21.4, r: 175, color: '#ffc97a' },
      { x: 27.6, y: 21.4, r: 180, color: '#ffc97a' },
      { x: 38.4, y: 19.4, r: 180, color: '#b9dcf2' },
      { x: 2.4, y: 4.4, r: 115, color: '#ff9d5a', flicker: true },
      { x: 39.4, y: 4.4, r: 115, color: '#ff9d5a', flicker: true },
      { x: 2.4, y: 23.4, r: 115, color: '#ff9d5a', flicker: true },
      { x: 39.4, y: 23.4, r: 115, color: '#ff9d5a', flicker: true },
    ],
  };
}

const hospitalTheme = {
  style: 'hospital',
  darkness: 0.86,
  darkColor: [4, 10, 13],
  weather: 'rain',
  floorIndoor: '#263638',
  floorIndoorAlt: '#213032',
  floorOutdoor: '#1c292c',
  floorOutdoorAlt: '#182426',
  wall: '#3f5557',
  wallTop: '#668081',
  wallSide: '#1e2b2d',
  accent: '#8fe3d0',
  accent2: '#e2533c',
  minimapWall: '#607d7e',
  minimapFloor: '#1e2d2f',
  ambient: 'rgba(4, 11, 13, 0.88)',
};

const HOSPITAL_BLURB =
  'An abandoned hospital: long ward corridors flank a central reception choke point, and the basement generator room holds the Arsenal Crate. When the warning hum rises, the halls are about to go dark.';

function buildHospital() {
  const b = makeGrid();
  // Interior floor across the hospital block
  b.fill(1, 1, 40, 26, '.');
  // North ward wall row and room partitions
  b.fill(1, 9, 40, 1, '#');
  [11, 20, 29].forEach((x) => b.fill(x, 1, 1, 8, '#'));
  // North ward doors onto the upper ward corridor
  [
    [5, 9],
    [15, 9],
    [24, 9],
    [35, 9],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Central reception room with a choke point of four barricade doors
  b.fill(14, 12, 14, 5, '#');
  b.fill(15, 13, 12, 3, '.');
  [
    [18, 12],
    [23, 12],
    [18, 16],
    [23, 16],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // South wall row: reception/wards to the lower corridor
  b.fill(1, 19, 40, 1, '#');
  [
    [7, 19],
    [21, 19],
    [34, 19],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Basement generator room walls and south ward partitions
  b.fill(14, 20, 1, 7, '#');
  b.fill(27, 20, 1, 7, '#');
  b.marker(14, 23, 'D');
  // Player spawn and Arsenal Crate inside the basement generator room
  b.marker(3, 24, 'B');
  b.marker(8, 24, 'C');
  // Zombie spawns in the wards and side corridors
  [
    [2, 2],
    [39, 2],
    [16, 2],
    [31, 2],
    [2, 13],
    [39, 13],
    [16, 25],
    [39, 25],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  const brownoutCfg = { interval: 26, warn: 3.4, duration: 6.5, darkness: 0.22 };
  return {
    id: 'hospital',
    name: 'Hospital',
    subtitle: 'zs_hospital_v1',
    blurb: HOSPITAL_BLURB,
    threat: 5,
    theme: hospitalTheme,
    grid: b,
    reception: { x: 14, y: 12, w: 14, h: 5 },
    generatorRoom: { x: 1, y: 20, w: 13, h: 7 },
    wardCorridors: [
      { x: 1, y: 10, w: 40, h: 2 },
      { x: 1, y: 17, w: 40, h: 2 },
    ],
    brownout: brownoutCfg,
    generatorBrownout: brownoutCfg,
    props: [
      // Reception desk across the middle of the reception room
      { x: 17, y: 14, w: 6, h: 1, type: 'reception' },
      // Basement generator machinery
      { x: 3, y: 21, w: 3, h: 2, type: 'generator' },
      { x: 10, y: 21, w: 2, h: 2, type: 'tank' },
      // North ward beds
      { x: 2, y: 3, w: 1, h: 1, type: 'bed' },
      { x: 8, y: 3, w: 1, h: 1, type: 'bed' },
      { x: 2, y: 6, w: 1, h: 1, type: 'bed' },
      { x: 8, y: 6, w: 1, h: 1, type: 'bed' },
      { x: 13, y: 3, w: 1, h: 1, type: 'bed' },
      { x: 18, y: 3, w: 1, h: 1, type: 'bed' },
      { x: 13, y: 6, w: 1, h: 1, type: 'bed' },
      { x: 18, y: 6, w: 1, h: 1, type: 'bed' },
      { x: 22, y: 3, w: 1, h: 1, type: 'bed' },
      { x: 27, y: 3, w: 1, h: 1, type: 'bed' },
      { x: 22, y: 6, w: 1, h: 1, type: 'bed' },
      { x: 27, y: 6, w: 1, h: 1, type: 'bed' },
      { x: 32, y: 3, w: 1, h: 1, type: 'bed' },
      { x: 36, y: 3, w: 1, h: 1, type: 'bed' },
      { x: 32, y: 6, w: 1, h: 1, type: 'bed' },
      { x: 36, y: 6, w: 1, h: 1, type: 'bed' },
      // Side waiting areas
      { x: 4, y: 13, w: 2, h: 1, type: 'bench' },
      { x: 35, y: 12, w: 2, h: 1, type: 'bench' },
      { x: 11, y: 12, w: 1, h: 1, type: 'vending', color: '#8fe3d0' },
      { x: 30, y: 16, w: 1, h: 1, type: 'trash' },
      // South ward beds
      { x: 16, y: 21, w: 1, h: 1, type: 'bed' },
      { x: 25, y: 21, w: 1, h: 1, type: 'bed' },
      { x: 16, y: 24, w: 1, h: 1, type: 'bed' },
      { x: 25, y: 24, w: 1, h: 1, type: 'bed' },
      { x: 29, y: 21, w: 1, h: 1, type: 'bed' },
      { x: 33, y: 21, w: 1, h: 1, type: 'bed' },
      { x: 39, y: 21, w: 1, h: 1, type: 'bed' },
      { x: 29, y: 24, w: 1, h: 1, type: 'bed' },
      { x: 33, y: 25, w: 1, h: 1, type: 'bed' },
    ],
    supplies: [
      { x: 2, y: 25, type: 'boards' },
      { x: 11, y: 25, type: 'med' },
      { x: 4, y: 4, type: 'med' },
      { x: 26, y: 4, type: 'ammo' },
      { x: 36, y: 23, type: 'food' },
    ],
    barrels: [
      { x: 6, y: 23 },
      { x: 5, y: 14 },
      { x: 35, y: 14 },
    ],
    lamps: [
      { x: 6, y: 10.5, r: 180, color: '#b9efe2', flicker: true },
      { x: 14, y: 10.5, r: 180, color: '#b9efe2' },
      { x: 21, y: 10.5, r: 185, color: '#b9efe2', flicker: true },
      { x: 28, y: 10.5, r: 180, color: '#b9efe2' },
      { x: 36, y: 10.5, r: 180, color: '#b9efe2', flicker: true },
      { x: 6, y: 17.5, r: 180, color: '#b9efe2' },
      { x: 14, y: 17.5, r: 180, color: '#b9efe2', flicker: true },
      { x: 21, y: 17.5, r: 185, color: '#b9efe2' },
      { x: 28, y: 17.5, r: 180, color: '#b9efe2', flicker: true },
      { x: 36, y: 17.5, r: 180, color: '#b9efe2' },
      { x: 20.5, y: 13.2, r: 185, color: '#d6f2e8' },
      { x: 5.5, y: 5, r: 120, color: '#9ad9cc' },
      { x: 15.5, y: 5, r: 120, color: '#9ad9cc', flicker: true },
      { x: 24.5, y: 5, r: 120, color: '#9ad9cc' },
      { x: 35.5, y: 5, r: 120, color: '#9ad9cc', flicker: true },
      { x: 21, y: 23, r: 140, color: '#9ad9cc' },
      { x: 34, y: 23, r: 140, color: '#9ad9cc', flicker: true },
      { x: 4, y: 24.5, r: 150, color: '#ffd08a', flicker: true },
      { x: 12.5, y: 20.5, r: 105, color: '#ff7a5a', flicker: true },
      { x: 3, y: 14.5, r: 130, color: '#a7d9cf', flicker: true },
      { x: 38, y: 14.5, r: 130, color: '#a7d9cf' },
    ],
  };
}

const amusementTheme = {
  style: 'amusement',
  darkness: 0.84,
  darkColor: [9, 7, 16],
  weather: 'dust',
  floorIndoor: '#2b2b31',
  floorIndoorAlt: '#25252b',
  floorOutdoor: '#1e2128',
  floorOutdoorAlt: '#191b22',
  wall: '#4a4350',
  wallTop: '#6e637a',
  wallSide: '#26222c',
  accent: '#f0b541',
  accent2: '#e2538a',
  minimapWall: '#776b85',
  minimapFloor: '#212430',
  ambient: 'rgba(10, 7, 18, 0.86)',
};

const AMUSEMENT_BLURB =
  'A derelict amusement park: a fairground plaza sits inside a coaster loop, ride queue chokepoints wind toward the rides, and the maintenance shed holds the Arsenal Crate. When the coaster bells ring, clear the track.';

function buildAmusementPark() {
  const b = makeGrid();
  // Fairground grounds across the park
  b.fill(1, 1, 40, 26, ',');
  // Maintenance shed shell (south-west) and interior
  b.fill(1, 17, 12, 10, '#');
  b.fill(2, 18, 10, 8, '.');
  [
    [4, 17],
    [8, 17],
    [12, 22],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Ride queue switchback walls (north-east and east) with barricade gates
  b.fill(31, 4, 10, 1, '#');
  b.fill(36, 1, 1, 3, '#');
  b.fill(33, 8, 8, 1, '#');
  b.fill(37, 5, 1, 3, '#');
  [
    [33, 4],
    [38, 4],
    [36, 2],
    [35, 8],
    [39, 8],
    [37, 6],
  ].forEach(([x, y]) => b.marker(x, y, 'D'));
  // Player spawn and Arsenal Crate inside the maintenance shed
  b.marker(4, 23, 'B');
  b.marker(8, 23, 'C');
  // Zombie spawns around the fairground perimeter and ride queues
  [
    [2, 2],
    [30, 2],
    [2, 12],
    [30, 12],
    [16, 24],
    [30, 24],
    [39, 22],
    [39, 11],
  ].forEach(([x, y]) => b.marker(x, y, 'S'));
  const coasterCfg = {
    path: [
      [13, 6],
      [31, 6],
      [31, 19],
      [13, 19],
      [13, 6],
    ],
    interval: 24,
    warn: 3.2,
    speed: 430,
    damage: 60,
  };
  return {
    id: 'amusement',
    name: 'Amusement Park',
    subtitle: 'zs_amusement_v1',
    blurb: AMUSEMENT_BLURB,
    threat: 5,
    theme: amusementTheme,
    grid: b,
    maintenanceShed: { x: 1, y: 17, w: 12, h: 10 },
    plaza: { x: 14, y: 8, w: 16, h: 10 },
    queueLines: [
      { x: 31, y: 1, w: 10, h: 3 },
      { x: 31, y: 5, w: 10, h: 3 },
    ],
    coaster: coasterCfg,
    coasterTrack: coasterCfg,
    props: [
      // Fairground plaza rides and stalls
      { x: 21, y: 11, w: 4, h: 4, type: 'carousel' },
      { x: 16, y: 10, w: 2, h: 2, type: 'kiosk', color: '#e2538a' },
      { x: 26, y: 10, w: 2, h: 2, type: 'kiosk', color: '#f0b541' },
      { x: 15, y: 16, w: 2, h: 1, type: 'bench' },
      { x: 27, y: 16, w: 2, h: 1, type: 'bench' },
      { x: 20, y: 9, w: 1, h: 1, type: 'trash' },
      { x: 28, y: 9, w: 1, h: 1, type: 'trash' },
      // Maintenance shed fixtures
      { x: 2, y: 18, w: 2, h: 2, type: 'shelf' },
      { x: 9, y: 18, w: 2, h: 1, type: 'woodpile' },
      // Park stalls, trees and benches
      { x: 4, y: 6, w: 2, h: 2, type: 'kiosk', color: '#e2538a' },
      { x: 16, y: 3, w: 2, h: 2, type: 'kiosk', color: '#f0b541' },
      { x: 2, y: 10, w: 2, h: 2, type: 'kiosk', color: '#5ad2d8' },
      { x: 7, y: 12, w: 2, h: 1, type: 'bench' },
      { x: 10, y: 12, w: 1, h: 1, type: 'trash' },
      { x: 3, y: 3, w: 1, h: 1, type: 'tree' },
      { x: 8, y: 2, w: 1, h: 1, type: 'tree' },
      { x: 2, y: 15, w: 1, h: 1, type: 'tree' },
      { x: 15, y: 25, w: 1, h: 1, type: 'tree' },
      { x: 34, y: 22, w: 2, h: 1, type: 'bench' },
      { x: 35, y: 24, w: 2, h: 2, type: 'kiosk', color: '#e2538a' },
      { x: 33, y: 12, w: 1, h: 1, type: 'trash' },
      { x: 38, y: 25, w: 1, h: 1, type: 'tree' },
    ],
    supplies: [
      { x: 10, y: 20, type: 'boards' },
      { x: 18, y: 7, type: 'food' },
      { x: 36, y: 15, type: 'ammo' },
      { x: 4, y: 14, type: 'med' },
      { x: 30, y: 15, type: 'boards' },
    ],
    barrels: [
      { x: 18, y: 18 },
      { x: 34, y: 11 },
      { x: 6, y: 16 },
    ],
    lamps: [
      { x: 15.5, y: 8.5, r: 170, color: '#ffd08a' },
      { x: 28.5, y: 8.5, r: 170, color: '#ffd08a' },
      { x: 15.5, y: 16.5, r: 170, color: '#ffc77a', flicker: true },
      { x: 28.5, y: 16.5, r: 170, color: '#ffc77a' },
      { x: 23, y: 13, r: 205, color: '#ff9fd0' },
      { x: 21, y: 11, r: 120, color: '#ffe2a8' },
      { x: 25, y: 11, r: 120, color: '#ffe2a8' },
      { x: 21, y: 15, r: 120, color: '#ffe2a8' },
      { x: 25, y: 15, r: 120, color: '#ffe2a8' },
      { x: 13, y: 6, r: 160, color: '#ff9d5a', flicker: true },
      { x: 31, y: 6, r: 160, color: '#ff9d5a', flicker: true },
      { x: 31, y: 19, r: 160, color: '#ff9d5a', flicker: true },
      { x: 13, y: 19, r: 160, color: '#ff9d5a', flicker: true },
      { x: 34, y: 2.5, r: 150, color: '#ffd08a', flicker: true },
      { x: 39, y: 2.5, r: 150, color: '#ffd08a' },
      { x: 34, y: 6.5, r: 150, color: '#ffc77a' },
      { x: 39, y: 6.5, r: 150, color: '#ffc77a', flicker: true },
      { x: 4, y: 19.5, r: 140, color: '#ffc478' },
      { x: 9, y: 24.5, r: 150, color: '#ffd08a', flicker: true },
      { x: 12, y: 22.5, r: 120, color: '#ffb066', flicker: true },
      { x: 4, y: 4, r: 130, color: '#ffc97a' },
      { x: 9, y: 10, r: 130, color: '#ffcf8a' },
      { x: 4, y: 15, r: 130, color: '#ffc478' },
      { x: 20, y: 4.5, r: 140, color: '#ffd08a' },
      { x: 30, y: 4.5, r: 140, color: '#ffd08a' },
      { x: 36, y: 13, r: 140, color: '#ffc77a' },
      { x: 22, y: 22, r: 150, color: '#ffd08a' },
      { x: 34, y: 23, r: 140, color: '#ffb066', flicker: true },
    ],
  };
}

const BUILDERS = {
  oldhouse: buildOldHouse,
  deadmall: buildMall,
  asylum: buildAsylum,
  ravenholm: buildRavenholm,
  subway: buildSubway,
  harbor: buildHarbor,
  rooftopmall: buildRooftopMall,
  cargoship: buildCargoShip,
  hospital: buildHospital,
  amusement: buildAmusementPark,
};

export const MAP_LIST = [
  { id: 'oldhouse', name: 'Old House', subtitle: 'zs_oldhouse', threat: 1, blurb: 'A creaking farmhouse in a black yard. Two ways in, two ways out, and a porch that needs boards.' },
  { id: 'deadmall', name: 'Dead Mall', subtitle: 'zs_mall_v2', threat: 2, blurb: 'A dead shopping centre with four entrances, six storefronts and too many ways to be surrounded.' },
  { id: 'asylum', name: 'Asylum', subtitle: 'zs_asylum_v6', threat: 3, blurb: 'A maze of wards around a barricaded nurse station. The dead start inside with you. Board the hub doors.' },
  { id: 'ravenholm', name: 'Ravenholm', subtitle: 'zs_ravenholm_v3', threat: 3, blurb: 'Rain-slick streets and three houses around a fortified warehouse. The horde has eight spawns and nowhere to be.' },
  { id: 'subway', name: 'Subway Station', subtitle: 'zs_subway_v1', threat: 3, blurb: 'A derelict underground station: platform halls either side of the tracks, maintenance tunnels, ticket-gate chokepoints and a central service room holding the Arsenal Crate. Mind the express.' },
  { id: 'harbor', name: 'Harbor Docks', subtitle: 'zs_harbor_v1', threat: 4, blurb: HARBOR_BLURB },
  { id: 'rooftopmall', name: 'Rooftop Mall', subtitle: 'zs_rooftopmall_v1', threat: 4, blurb: ROOFTOP_BLURB },
  { id: 'cargoship', name: 'Cargo Ship', subtitle: 'zs_cargoship_v1', threat: 5, blurb: CARGO_BLURB },
  { id: 'hospital', name: 'Hospital', subtitle: 'zs_hospital_v1', threat: 5, blurb: HOSPITAL_BLURB },
  { id: 'amusement', name: 'Amusement Park', subtitle: 'zs_amusement_v1', threat: 5, blurb: AMUSEMENT_BLURB },
];

const cache = new Map();

export function getMap(id) {
  if (cache.has(id)) return cache.get(id);
  const builder = BUILDERS[id] || BUILDERS.oldhouse;
  const def = builder();
  const parsed = parseMap(def);
  cache.set(def.id, parsed);
  return parsed;
}

export function parseMap(def) {
  const { cols, rows } = def.grid;
  const tiles = def.grid.tiles.slice();
  const floorKind = def.grid.floorKind.slice();
  const solid = new Uint8Array(cols * rows);
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === '#') solid[i] = 1;
  }
  const props = [];
  for (const p of def.props || []) {
    const prop = { ...p, px: p.x * TILE, py: p.y * TILE, pw: p.w * TILE, ph: p.h * TILE };
    props.push(prop);
    for (let yy = p.y; yy < p.y + p.h; yy++) {
      for (let xx = p.x; xx < p.x + p.w; xx++) {
        if (xx >= 0 && yy >= 0 && xx < cols && yy < rows) {
          solid[yy * cols + xx] = 1;
          // A prop over a floor keeps its floor visual, but if it covered a marker we overwrite markers later.
        }
      }
    }
  }

  const slots = [];
  const spawns = [];
  let playerSpawn = null;
  let crate = null;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = tiles[y * cols + x];
      const idx = y * cols + x;
      if (ch === 'D') {
        const leftWall = x > 0 && tiles[y * cols + x - 1] === '#';
        const rightWall = x < cols - 1 && tiles[y * cols + x + 1] === '#';
        const upWall = y > 0 && tiles[(y - 1) * cols + x] === '#';
        const downWall = y < rows - 1 && tiles[(y + 1) * cols + x] === '#';
        let orient;
        if (leftWall && rightWall) orient = 'h';
        else if (upWall && downWall) orient = 'v';
        else if (leftWall || rightWall) orient = 'v';
        else orient = 'h';
        slots.push({
          id: slots.length,
          gx: x,
          gy: y,
          x: x * TILE + TILE / 2,
          y: y * TILE + TILE / 2,
          orient,
          boards: [],
        });
        solid[idx] = 0;
      } else if (ch === 'S') {
        spawns.push({ gx: x, gy: y, x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });
      } else if (ch === 'B') {
        playerSpawn = { gx: x, gy: y, x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 };
      } else if (ch === 'C') {
        crate = { gx: x, gy: y, x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 };
      }
    }
  }

  const supplies = (def.supplies || []).map((s, i) => ({
    id: i,
    gx: s.x,
    gy: s.y,
    tx: s.x,
    ty: s.y,
    x: s.x * TILE + TILE / 2,
    y: s.y * TILE + TILE / 2,
    type: s.type,
    usedWave: -1,
  }));

  const barrels = (def.barrels || []).map((b, i) => ({
    id: i,
    gx: b.x,
    gy: b.y,
    tx: b.x,
    ty: b.y,
    x: b.x * TILE + TILE / 2,
    y: b.y * TILE + TILE / 2,
    radius: 13,
  }));

  const lamps = (def.lamps || []).map((l) => ({
    x: l.x * TILE,
    y: l.y * TILE,
    r: l.r,
    color: l.color,
    flicker: !!l.flicker,
  }));

  const serviceRoom = def.serviceRoom
    ? {
        x: def.serviceRoom.x * TILE,
        y: def.serviceRoom.y * TILE,
        w: def.serviceRoom.w * TILE,
        h: def.serviceRoom.h * TILE,
        tiles: { ...def.serviceRoom },
      }
    : null;

  return {
    ...def,
    serviceRoom,
    cols,
    rows,
    tiles,
    floorKind,
    solid,
    props,
    slots,
    spawns,
    playerSpawn: playerSpawn || { gx: 1, gy: 1, x: TILE * 1.5, y: TILE * 1.5 },
    crate: crate || { gx: 1, gy: 1, x: TILE * 1.5, y: TILE * 1.5 },
    supplies,
    barrels,
    lamps,
    pxW: cols * TILE,
    pxH: rows * TILE,
    tileAt(x, y) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return '#';
      return tiles[y * cols + x];
    },
    isSolidTile(gx, gy) {
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return true;
      return solid[gy * cols + gx] === 1;
    },
  };
}

// Used by the build test and by getMap safety checks.
export function validateMap(def) {
  const errors = [];
  const { cols, rows } = def.grid;
  const tiles = def.grid.tiles;
  const solid = new Uint8Array(cols * rows);
  const walkable = new Uint8Array(cols * rows);
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === '#') solid[i] = 1;
  }
  for (const p of def.props || []) {
    for (let yy = p.y; yy < p.y + p.h; yy++) {
      for (let xx = p.x; xx < p.x + p.w; xx++) {
        if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) {
          errors.push(`prop ${p.type} out of bounds at ${xx},${yy}`);
          continue;
        }
        const ch = tiles[yy * cols + xx];
        if (ch === '#' || ch === 'D' || ch === 'S' || ch === 'B' || ch === 'C') {
          errors.push(`prop ${p.type} at ${p.x},${p.y} overlaps special tile ${ch} at ${xx},${yy}`);
        }
        solid[yy * cols + xx] = 1;
      }
    }
  }
  let playerSpawn = null;
  let crate = null;
  const spawns = [];
  const doors = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = tiles[y * cols + x];
      if (ch === 'S') spawns.push([x, y]);
      else if (ch === 'B') playerSpawn = [x, y];
      else if (ch === 'C') crate = [x, y];
      else if (ch === 'D') {
        doors.push([x, y]);
        const l = x > 0 && tiles[y * cols + x - 1] === '#';
        const r = x < cols - 1 && tiles[y * cols + x + 1] === '#';
        const u = y > 0 && tiles[(y - 1) * cols + x] === '#';
        const d = y < rows - 1 && tiles[(y + 1) * cols + x] === '#';
        if (!((l && r) || (u && d))) errors.push(`door ${x},${y} is not framed by opposite walls`);
      }
      if (ch !== '#' && !(solid[y * cols + x] === 1 && ch === '.')) {
        // floor tiles blocked by props are not walkable for spawn checks
      }
    }
  }
  if (!playerSpawn) errors.push('missing player spawn B');
  if (!crate) errors.push('missing crate C');
  if (spawns.length === 0) errors.push('no zombie spawns');
  const start = playerSpawn || crate || [1, 1];
  // BFS over non-solid, non-wall tiles (doors count as open).
  const q = [start];
  const seen = new Uint8Array(cols * rows);
  seen[start[1] * cols + start[0]] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const idx = ny * cols + nx;
      if (seen[idx] || solid[idx]) continue;
      const ch = tiles[idx];
      if (ch === '#') continue;
      seen[idx] = 1;
      q.push([nx, ny]);
    }
  }
  const checkReach = (pt, label) => {
    if (!pt) return;
    if (!seen[pt[1] * cols + pt[0]]) errors.push(`${label} ${pt[0]},${pt[1]} is unreachable from base`);
    if (solid[pt[1] * cols + pt[0]]) errors.push(`${label} ${pt[0]},${pt[1]} is inside a solid prop`);
  };
  spawns.forEach((s, i) => checkReach(s, `spawn ${i}`));
  doors.forEach((d, i) => checkReach(d, `door ${i}`));
  (def.supplies || []).forEach((s, i) => {
    const sx = s.tx !== undefined ? s.tx : s.x;
    const sy = s.ty !== undefined ? s.ty : s.y;
    checkReach([sx, sy], `supply ${i}`);
    if (tiles[sy * cols + sx] === '#' || solid[sy * cols + sx]) {
      errors.push(`supply ${i} at ${sx},${sy} is on solid/wall`);
    }
  });
  checkReach(crate, 'crate');
  const clearPoints = [['crate', ...crate]];
  if (spawns.length) spawns.forEach((sp, i) => clearPoints.push([`spawn ${i}`, ...sp]));
  (def.supplies || []).forEach((sp, i) => {
    const sx = sp.tx !== undefined ? sp.tx : sp.x;
    const sy = sp.ty !== undefined ? sp.ty : sp.y;
    clearPoints.push([`supply ${i}`, sx, sy]);
  });
  doors.forEach((d, i) => clearPoints.push([`door ${i}`, ...d]));
  (def.barrels || []).forEach((b, i) => {
    const bx = b.tx !== undefined ? b.tx : b.x;
    const by = b.ty !== undefined ? b.ty : b.y;
    checkReach([bx, by], `barrel ${i}`);
    if (tiles[by * cols + bx] === '#' || solid[by * cols + bx]) {
      errors.push(`barrel ${i} at ${bx},${by} is on solid/wall`);
    }
    for (const [label, px, py] of clearPoints) {
      if (Math.hypot(bx - px, by - py) < 2) errors.push(`barrel ${i} at ${bx},${by} is too close to ${label}`);
    }
  });
  if (def.skylight) {
    const sk = def.skylight;
    const zones = sk.zones || [];
    if (!zones.length) errors.push('skylight hazard has no zones');
    zones.forEach((z, i) => {
      if (!(z.w > 0) || !(z.h > 0)) errors.push(`skylight zone ${i} has invalid size`);
      if (z.x < 0 || z.y < 0 || z.x + z.w > cols || z.y + z.h > rows) {
        errors.push(`skylight zone ${i} out of bounds`);
        return;
      }
      for (const p of def.props || []) {
        if (p.x < z.x + z.w && p.x + p.w > z.x && p.y < z.y + z.h && p.y + p.h > z.y) {
          errors.push(`skylight zone ${i} overlaps prop ${p.type} at ${p.x},${p.y}`);
        }
      }
      if (playerSpawn && playerSpawn[0] >= z.x && playerSpawn[0] < z.x + z.w && playerSpawn[1] >= z.y && playerSpawn[1] < z.y + z.h) {
        errors.push(`skylight zone ${i} covers player spawn`);
      }
      if (crate && crate[0] >= z.x && crate[0] < z.x + z.w && crate[1] >= z.y && crate[1] < z.y + z.h) {
        errors.push(`skylight zone ${i} covers crate`);
      }
    });
  }
  if (def.serviceRoom) {
    const sr = def.serviceRoom.tiles || def.serviceRoom;
    if (sr.x < 0 || sr.y < 0 || sr.x + sr.w > cols || sr.y + sr.h > rows) errors.push('service room out of bounds');
    if (crate && (crate[0] < sr.x || crate[0] >= sr.x + sr.w || crate[1] < sr.y || crate[1] >= sr.y + sr.h)) {
      errors.push('crate is outside the service room');
    }
  }
  if (def.train) {
    const tr = def.train;
    if (tr.x < 0 || tr.y < 0 || tr.x + tr.w > cols || tr.y + tr.h > rows) errors.push('train track band out of bounds');
  }
  if (def.crane) {
    const cr = def.crane;
    const x0 = cr.x;
    const x1 = cr.x + cr.w;
    const yMin = Math.min(cr.startY, cr.endY);
    const yMax = Math.max(cr.startY, cr.endY) + (cr.h || 2);
    if (x0 < 0 || x1 > cols || yMin < 0 || yMax > rows) {
      errors.push('crane swing path out of bounds');
    } else {
      let blocked = null;
      for (let yy = yMin; yy < yMax && !blocked; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          if (tiles[yy * cols + xx] === '#' || solid[yy * cols + xx]) {
            blocked = [xx, yy];
            break;
          }
        }
      }
      if (blocked) errors.push(`crane swing path is blocked at ${blocked[0]},${blocked[1]}`);
    }
  }
  const hk = def.hook || def.cargoHook;
  if (hk) {
    const x0 = hk.x;
    const x1 = hk.x + hk.w;
    const yMin = Math.min(hk.startY, hk.endY);
    const yMax = Math.max(hk.startY, hk.endY) + (hk.h || 2);
    if (x0 < 0 || x1 > cols || yMin < 0 || yMax > rows) {
      errors.push('cargo hook swing path out of bounds');
    } else {
      let blocked = null;
      for (let yy = yMin; yy < yMax && !blocked; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          if (tiles[yy * cols + xx] === '#' || solid[yy * cols + xx]) {
            blocked = [xx, yy];
            break;
          }
        }
      }
      if (blocked) errors.push(`cargo hook swing path is blocked at ${blocked[0]},${blocked[1]}`);
    }
  }
  const coaster = def.coaster || def.coasterTrack;
  if (coaster) {
    const path = coaster.path || [];
    if (path.length < 2) {
      errors.push('coaster track needs at least two points');
    } else {
      let bad = null;
      for (let i = 0; i < path.length && !bad; i++) {
        const pt = path[i];
        if (!Array.isArray(pt) || pt.length < 2 || pt[0] < 0 || pt[1] < 0 || pt[0] >= cols || pt[1] >= rows) {
          bad = `point ${i}`;
        }
      }
      for (let i = 0; i < path.length - 1 && !bad; i++) {
        const [x0, y0] = path[i];
        const [x1, y1] = path[i + 1];
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 4));
        for (let s = 0; s <= steps && !bad; s++) {
          const t = s / steps;
          const xx = Math.round(x0 + (x1 - x0) * t);
          const yy = Math.round(y0 + (y1 - y0) * t);
          if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) {
            bad = `tile ${xx},${yy}`;
          } else if (tiles[yy * cols + xx] === '#' || solid[yy * cols + xx]) {
            bad = `tile ${xx},${yy}`;
          }
        }
      }
      if (bad) errors.push(`coaster track is blocked at ${bad}`);
    }
  }
  for (const [key, label] of [
    ['engineRoom', 'engine room'],
    ['generatorRoom', 'generator room'],
    ['maintenanceShed', 'maintenance shed'],
  ]) {
    const room = def[key];
    if (!room) continue;
    if (room.x < 0 || room.y < 0 || room.x + room.w > cols || room.y + room.h > rows) errors.push(`${label} out of bounds`);
    if (crate && (crate[0] < room.x || crate[0] >= room.x + room.w || crate[1] < room.y || crate[1] >= room.y + room.h)) {
      errors.push(`crate is outside the ${label}`);
    }
  }
  return errors;
}

export const ALL_MAP_IDS = Object.keys(BUILDERS);

export function getMapDef(id) {
  return (BUILDERS[id] || BUILDERS.oldhouse)();
}
