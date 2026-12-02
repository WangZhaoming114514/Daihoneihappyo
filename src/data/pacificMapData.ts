import { SupplyRoute, TheaterId } from '../types/game';

export const MAP_GRID_W = 220;
export const MAP_GRID_H = 136;

export const LON_MIN = 88; // 88°E (Bay of Bengal / Eastern India)
export const LON_MAX = 208; // 152°W (East of Hawaii)
export const LAT_MAX = 50; // 50°N (Manchuria / Kurils)
export const LAT_MIN = -16; // 16°S (Northern Australia / Coral Sea)

export function lonLatToGrid(lon: number, lat: number): { x: number; y: number } {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * (MAP_GRID_W - 1);
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (MAP_GRID_H - 1);
  return { x, y };
}

type Polygon = Array<[number, number]>;

// Solid continuous continental Eurasia polygon so there are never interior sea gaps
const CONTINENTAL_ASIA_POLY: Polygon = [
  [88.0, 50.0],
  [135.5, 50.0],
  [135.2, 44.0],
  [130.5, 42.5],
  [129.0, 40.0],
  [129.4, 35.2],
  [126.5, 34.8],
  [126.2, 37.8],
  [124.2, 39.8],
  [121.6, 38.9],
  [122.2, 40.5],
  [119.5, 40.0],
  [117.8, 39.0],
  [120.5, 37.6],
  [122.5, 37.2],
  [119.5, 35.0],
  [120.3, 33.4],
  [121.9, 31.3],
  [121.4, 29.5],
  [120.7, 27.5],
  [119.6, 25.5],
  [117.5, 23.5],
  [114.2, 22.3],
  [110.5, 21.4],
  [108.5, 21.5],
  [106.7, 20.8],
  [109.2, 13.0],
  [107.2, 10.4],
  [104.8, 8.6],
  [104.5, 10.5],
  [102.5, 12.6],
  [100.5, 13.6],
  [99.8, 12.5],
  [100.2, 9.6],
  [102.2, 6.2],
  [104.3, 1.3],
  [103.5, 1.2],
  [101.2, 3.2],
  [99.8, 6.5],
  [98.4, 8.2],
  [98.6, 12.0],
  [97.4, 16.5],
  [95.2, 15.8],
  [94.3, 17.5],
  [92.5, 20.5],
  [91.4, 22.4],
  [89.0, 21.8],
  [88.0, 21.6],
];

const ISLAND_POLYGONS: Array<{ name: string; pts: Polygon; ownerZone?: TheaterId }> = [
  {
    name: 'Hokkaido',
    ownerZone: 'homeland',
    pts: [
      [140.1, 41.5], [141.6, 45.4], [145.6, 43.3], [143.3, 41.9], [141.2, 42.3],
    ],
  },
  {
    name: 'JapanMain',
    ownerZone: 'homeland',
    pts: [
      [141.3, 41.2], [142.0, 39.5], [140.9, 36.2], [139.8, 35.1], [138.2, 34.6],
      [135.8, 33.4], [133.5, 32.8], [131.3, 31.3], [130.4, 31.1], [129.6, 33.3],
      [130.9, 34.1], [133.2, 35.5], [136.6, 37.3], [138.9, 37.9], [140.1, 40.9],
    ],
  },
  {
    name: 'Sakhalin',
    ownerZone: 'homeland',
    pts: [
      [141.8, 49.8], [143.9, 49.8], [143.5, 46.1], [142.0, 46.0],
    ],
  },
  {
    name: 'Kurils',
    ownerZone: 'homeland',
    pts: [
      [149.2, 46.6], [151.6, 48.2], [152.2, 47.4], [149.8, 45.9],
    ],
  },
  {
    name: 'Taiwan',
    ownerZone: 'taiwan',
    pts: [
      [121.5, 25.2], [122.0, 24.4], [120.8, 21.9], [120.0, 23.0], [120.5, 24.6],
    ],
  },
  {
    name: 'Hainan',
    ownerZone: 'china',
    pts: [
      [109.2, 19.9], [110.9, 19.8], [110.4, 18.2], [108.7, 18.5],
    ],
  },
  {
    name: 'Luzon',
    ownerZone: 'philippines',
    pts: [
      [120.7, 18.5], [122.3, 17.8], [122.4, 15.0], [123.9, 13.3], [122.3, 12.6],
      [120.7, 13.7], [119.8, 15.4], [120.2, 17.3],
    ],
  },
  {
    name: 'Mindanao',
    ownerZone: 'philippines',
    pts: [
      [122.0, 11.4], [125.1, 11.8], [126.5, 8.8], [125.6, 5.8], [123.5, 6.8],
      [121.9, 6.9], [122.9, 8.7], [122.0, 10.2],
    ],
  },
  {
    name: 'Sumatra',
    ownerZone: 'dei',
    pts: [
      [95.3, 5.5], [98.5, 3.8], [102.5, 1.5], [105.9, -5.8], [104.2, -5.9],
      [100.2, -1.2], [96.5, 3.2],
    ],
  },
  {
    name: 'Java',
    ownerZone: 'dei',
    pts: [
      [105.4, -6.2], [114.4, -7.8], [114.2, -8.7], [106.2, -7.3],
    ],
  },
  {
    name: 'Borneo',
    ownerZone: 'dei',
    pts: [
      [115.3, 6.8], [118.9, 5.3], [117.8, 1.0], [116.1, -3.7], [111.5, -3.3],
      [109.1, 1.4], [111.5, 3.2], [114.0, 4.9],
    ],
  },
  {
    name: 'Sulawesi',
    ownerZone: 'dei',
    pts: [
      [120.5, 1.2], [125.1, 1.6], [124.2, -0.5], [122.9, -4.6], [119.5, -5.5],
      [119.0, -2.5], [120.1, -0.5],
    ],
  },
  {
    name: 'NewGuinea',
    ownerZone: 'rabaul',
    pts: [
      [131.0, -1.5], [136.5, -2.2], [141.0, -2.6], [147.8, -6.6], [150.6, -10.3],
      [147.0, -9.8], [142.8, -9.0], [138.2, -8.3], [133.8, -4.5],
    ],
  },
  {
    name: 'NorthAustralia',
    ownerZone: 'australia',
    pts: [
      [122.2, -16], [129.0, -14.8], [131.2, -11.6], [136.8, -11.9], [136.0, -15.5],
      [140.8, -16], [142.5, -10.8], [145.6, -16], [122.2, -16],
    ],
  },
  {
    name: 'NewBritain',
    ownerZone: 'rabaul',
    pts: [
      [148.4, -5.6], [152.6, -4.0], [152.3, -5.2], [149.2, -6.2],
    ],
  },
  {
    name: 'Solomons',
    ownerZone: 'solomons',
    pts: [
      [154.5, -5.4], [161.2, -9.8], [160.2, -10.3], [154.1, -6.1],
    ],
  },
  {
    name: 'Okinawa',
    ownerZone: 'okinawa',
    pts: [
      [127.4, 26.9], [128.5, 26.8], [128.2, 25.9], [127.2, 26.0],
    ],
  },
  {
    name: 'Marianas',
    ownerZone: 'marianas',
    pts: [
      [145.2, 15.8], [146.2, 15.8], [145.5, 13.0], [144.4, 13.1],
    ],
  },
  {
    name: 'Truk',
    ownerZone: 'truk',
    pts: [
      [151.2, 8.0], [152.5, 8.0], [152.5, 6.8], [151.2, 6.8],
    ],
  },
  {
    name: 'IwoJima',
    ownerZone: 'iwo_jima',
    pts: [
      [140.8, 25.2], [141.9, 25.2], [141.9, 24.3], [140.8, 24.3],
    ],
  },
  {
    name: 'Wake',
    ownerZone: 'wake',
    pts: [
      [166.1, 19.8], [167.2, 19.8], [167.2, 18.8], [166.1, 18.8],
    ],
  },
  {
    name: 'Midway',
    ownerZone: 'midway',
    pts: [
      [182.1, 28.7], [183.2, 28.7], [183.2, 27.7], [182.1, 27.7],
    ],
  },
  {
    name: 'Hawaii',
    ownerZone: 'hawaii',
    pts: [
      [201.6, 21.8], [202.8, 21.6], [205.2, 19.6], [204.2, 18.9], [201.4, 21.1],
    ],
  },
];

function pointInPoly(px: number, py: number, poly: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function classifyMainlandZone(lon: number, lat: number): TheaterId {
  if (lat >= 39.8 && lon >= 117.5) return 'manchuria';
  if (lat <= 7.5 && lon >= 98.0 && lon <= 105.0) return 'malaya';
  if (lat >= 10.0 && lat <= 22.0 && lon >= 92.0 && lon <= 98.2) return 'burma';
  if (lat >= 8.0 && lat <= 20.5 && lon > 98.2 && lon <= 103.6) return 'siam';
  if (lat >= 8.0 && lat <= 22.0 && lon > 103.6 && lon <= 110.0) return 'indochina';
  if (lon >= 113.0 && lon <= 115.6 && lat >= 21.5 && lat <= 23.2) return 'hongkong';
  return 'china';
}

export interface MapGridCell {
  kind: 0 | 1 | 2;
  zone?: TheaterId;
}

export const PIXEL_MAP_GRID: MapGridCell[] = (() => {
  const cells: MapGridCell[] = new Array(MAP_GRID_W * MAP_GRID_H);
  for (let gy = 0; gy < MAP_GRID_H; gy++) {
    const lat = LAT_MAX - (gy / (MAP_GRID_H - 1)) * (LAT_MAX - LAT_MIN);
    for (let gx = 0; gx < MAP_GRID_W; gx++) {
      const lon = LON_MIN + (gx / (MAP_GRID_W - 1)) * (LON_MAX - LON_MIN);
      let hitZone: TheaterId | undefined;
      let isLand = false;

      if (pointInPoly(lon, lat, CONTINENTAL_ASIA_POLY)) {
        isLand = true;
        hitZone = classifyMainlandZone(lon, lat);
      } else {
        for (const poly of ISLAND_POLYGONS) {
          if (pointInPoly(lon, lat, poly.pts)) {
            isLand = true;
            hitZone = poly.ownerZone;
            break;
          }
        }
      }
      cells[gy * MAP_GRID_W + gx] = { kind: isLand ? 2 : 0, zone: hitZone };
    }
  }
  for (let gy = 0; gy < MAP_GRID_H; gy++) {
    for (let gx = 0; gx < MAP_GRID_W; gx++) {
      const idx = gy * MAP_GRID_W + gx;
      if (cells[idx].kind !== 0) continue;
      let nearLand = false;
      for (let dy = -2; dy <= 2 && !nearLand; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx >= 0 && nx < MAP_GRID_W && ny >= 0 && ny < MAP_GRID_H) {
            if (cells[ny * MAP_GRID_W + nx].kind === 2) {
              nearLand = true;
              break;
            }
          }
        }
      }
      if (nearLand) {
        cells[idx].kind = 1;
      }
    }
  }
  return cells;
})();

export const SUPPLY_ROUTES: SupplyRoute[] = [
  { from: 'homeland', to: 'manchuria', kind: 'SEA' },
  { from: 'manchuria', to: 'china', kind: 'LAND' },
  { from: 'homeland', to: 'china', kind: 'SEA' },
  { from: 'homeland', to: 'okinawa', kind: 'SEA' },
  { from: 'okinawa', to: 'taiwan', kind: 'SEA' },
  { from: 'taiwan', to: 'hongkong', kind: 'SEA' },
  { from: 'hongkong', to: 'indochina', kind: 'SEA' },
  { from: 'taiwan', to: 'philippines', kind: 'SEA' },
  { from: 'indochina', to: 'siam', kind: 'LAND' },
  { from: 'siam', to: 'burma', kind: 'LAND' },
  { from: 'siam', to: 'malaya', kind: 'LAND' },
  { from: 'indochina', to: 'malaya', kind: 'SEA' },
  { from: 'malaya', to: 'dei', kind: 'SEA' },
  { from: 'philippines', to: 'dei', kind: 'SEA' },
  { from: 'dei', to: 'australia', kind: 'AIR' },
  { from: 'rabaul', to: 'australia', kind: 'AIR' },
  { from: 'homeland', to: 'iwo_jima', kind: 'SEA' },
  { from: 'iwo_jima', to: 'marianas', kind: 'SEA' },
  { from: 'marianas', to: 'truk', kind: 'SEA' },
  { from: 'truk', to: 'rabaul', kind: 'SEA' },
  { from: 'rabaul', to: 'solomons', kind: 'SEA' },
  { from: 'truk', to: 'wake', kind: 'AIR' },
  { from: 'wake', to: 'midway', kind: 'AIR' },
  { from: 'midway', to: 'hawaii', kind: 'AIR' },
];

export const CARTOGRAPHIC_KANJI_LABELS: Array<{ label: string; lon: number; lat: number }> = [
  { label: '朝鮮', lon: 127.6, lat: 37.5 },
  { label: '日本海', lon: 133.5, lat: 39.2 },
  { label: '東支那海', lon: 124.2, lat: 29.0 },
  { label: '南支那海', lon: 114.4, lat: 14.2 },
  { label: 'ベンガル湾', lon: 90.5, lat: 13.5 },
  { label: '婆羅洲', lon: 114.6, lat: 1.5 },
  { label: '蘇門答臘', lon: 100.8, lat: -0.5 },
  { label: '珊瑚海', lon: 155.5, lat: -13.5 },
  { label: '太平洋', lon: 175.0, lat: 12.0 },
  { label: '千島列島', lon: 152.0, lat: 46.5 },
];
