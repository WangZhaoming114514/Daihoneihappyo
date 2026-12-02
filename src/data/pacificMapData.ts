import { SupplyRoute, TheaterId } from '../types/game';

export const MAP_GRID_W = 220;
export const MAP_GRID_H = 136;

export const LON_MIN = 83; // 83°E (Eastern India / Bay of Bengal)
export const LON_MAX = 208; // 152°W (East of Hawaii)
export const LAT_MAX = 51; // 51°N (Manchuria / Primorsky / Kurils)
export const LAT_MIN = -16; // 16°S (Northern Australia / Coral Sea)

export function lonLatToGrid(lon: number, lat: number): { x: number; y: number } {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * (MAP_GRID_W - 1);
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (MAP_GRID_H - 1);
  return { x, y };
}

type Polygon = Array<[number, number]>;

// Solid continuous continental Eurasia polygon so there are never interior sea gaps
const CONTINENTAL_ASIA_POLY: Polygon = [
  [83.0, 51.0],
  [136.5, 51.0],
  [135.4, 44.2],
  [132.0, 43.0],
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
  [88.8, 21.8],
  [86.5, 20.3],
  [84.4, 18.8],
  [83.0, 17.5],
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
  if (lat >= 42.2 && lon >= 130.4) return 'vladivostok';
  if (lon >= 124.3 && lon <= 130.6 && lat >= 34.5 && lat <= 41.2) return 'korea';
  if (lat >= 39.8 && lon >= 117.5) return 'manchuria';
  if (lon < 92.2 && lat <= 27.5) return 'calcutta';
  if (lat <= 7.5 && lon >= 98.0 && lon <= 105.0) return 'malaya';
  if (lat >= 10.0 && lat <= 22.5 && lon >= 92.2 && lon <= 98.2) return 'burma';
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
  { id: 'r_hl_kor', from: 'homeland', to: 'korea', kind: 'SEA', bidirectional: true, capacityKt: 165, baseRisk: 0.03, note: '关釜联络线（下关—釜山跨海干线）' },
  { id: 'r_kor_man', from: 'korea', to: 'manchuria', kind: 'LAND', bidirectional: true, capacityKt: 155, baseRisk: 0.02, note: '京义线—安奉线朝鲜满洲大陆铁路' },
  { id: 'r_man_chn', from: 'manchuria', to: 'china', kind: 'LAND', bidirectional: true, capacityKt: 125, baseRisk: 0.03, note: '南满与华北铁路干线' },
  { id: 'r_hl_chn', from: 'homeland', to: 'china', kind: 'SEA', bidirectional: true, capacityKt: 95, baseRisk: 0.11, note: '东海上海—青岛航路' },
  { id: 'r_hl_oki', from: 'homeland', to: 'okinawa', kind: 'SEA', bidirectional: true, capacityKt: 115, baseRisk: 0.16, note: '鹿儿岛—那霸西南诸岛航线' },
  { id: 'r_oki_tw', from: 'okinawa', to: 'taiwan', kind: 'SEA', bidirectional: true, capacityKt: 110, baseRisk: 0.19, note: '东海南部船团干线' },
  { id: 'r_tw_hk', from: 'taiwan', to: 'hongkong', kind: 'SEA', bidirectional: true, capacityKt: 82, baseRisk: 0.16, note: '高雄—九龙珠江口航线' },
  { id: 'r_hk_ic', from: 'hongkong', to: 'indochina', kind: 'SEA', bidirectional: true, capacityKt: 88, baseRisk: 0.22, note: '南中国海沿岸中继线' },
  { id: 'r_tw_ph', from: 'taiwan', to: 'philippines', kind: 'SEA', bidirectional: true, capacityKt: 96, baseRisk: 0.28, note: '巴士海峡跨海补给线' },
  { id: 'r_ic_siam', from: 'indochina', to: 'siam', kind: 'LAND', bidirectional: true, capacityKt: 76, baseRisk: 0.04, note: '西贡—曼谷陆路兵站线' },
  { id: 'r_siam_bur', from: 'siam', to: 'burma', kind: 'LAND', bidirectional: false, capacityKt: 48, baseRisk: 0.09, note: '泰缅铁路与边防山道（单向入缅）' },
  { id: 'r_bur_cal', from: 'burma', to: 'calcutta', kind: 'LAND', bidirectional: false, capacityKt: 34, baseRisk: 0.14, note: '印缅边境英帕尔—阿萨姆进击线（单向）' },
  { id: 'r_siam_mal', from: 'siam', to: 'malaya', kind: 'LAND', bidirectional: true, capacityKt: 68, baseRisk: 0.06, note: '克拉地峡铁路公路' },
  { id: 'r_ic_mal', from: 'indochina', to: 'malaya', kind: 'SEA', bidirectional: true, capacityKt: 90, baseRisk: 0.24, note: '金兰湾—昭南海上运输线' },
  { id: 'r_mal_dei', from: 'malaya', to: 'dei', kind: 'SEA', bidirectional: true, capacityKt: 110, baseRisk: 0.30, note: '马六甲—巨港油轮双向干线' },
  { id: 'r_ph_dei', from: 'philippines', to: 'dei', kind: 'SEA', bidirectional: true, capacityKt: 75, baseRisk: 0.34, note: '吕宋—婆罗洲巴厘巴板油田线' },
  { id: 'r_dei_aus', from: 'dei', to: 'australia', kind: 'AIR', bidirectional: false, capacityKt: 18, baseRisk: 0.52, note: '帝汶—达尔文单向航空袭击线' },
  { id: 'r_rab_aus', from: 'rabaul', to: 'australia', kind: 'AIR', bidirectional: false, capacityKt: 24, baseRisk: 0.56, note: '新几内亚—北澳单向封锁与登陆走廊' },
  { id: 'r_hl_iwo', from: 'homeland', to: 'iwo_jima', kind: 'SEA', bidirectional: false, capacityKt: 68, baseRisk: 0.22, note: '横须贺—小笠原直航线（单向）' },
  { id: 'r_iwo_mar', from: 'iwo_jima', to: 'marianas', kind: 'SEA', bidirectional: false, capacityKt: 72, baseRisk: 0.28, note: '小笠原—塞班岛内南洋航线（单向）' },
  { id: 'r_mar_truk', from: 'marianas', to: 'truk', kind: 'SEA', bidirectional: false, capacityKt: 66, baseRisk: 0.36, note: '马里亚纳—特鲁克泊地航线（单向）' },
  { id: 'r_truk_rab', from: 'truk', to: 'rabaul', kind: 'SEA', bidirectional: false, capacityKt: 52, baseRisk: 0.44, note: '加罗林—拉包尔外南洋航线（单向）' },
  { id: 'r_rab_sol', from: 'rabaul', to: 'solomons', kind: 'SEA', bidirectional: false, capacityKt: 30, baseRisk: 0.58, note: '肖特兰—所罗门高速鼠输送线（单向）' },
  { id: 'r_truk_wake', from: 'truk', to: 'wake', kind: 'AIR', bidirectional: false, capacityKt: 20, baseRisk: 0.45, note: '马绍尔—大鸟岛单向哨戒航线' },
  { id: 'r_wake_mid', from: 'wake', to: 'midway', kind: 'AIR', bidirectional: false, capacityKt: 14, baseRisk: 0.65, note: '中太平洋越洋单向攻击航线' },
  { id: 'r_mid_hi', from: 'midway', to: 'hawaii', kind: 'AIR', bidirectional: false, capacityKt: 12, baseRisk: 0.78, note: '机动部队夏威夷奇袭单向航迹' },
];

export const CARTOGRAPHIC_KANJI_LABELS: Array<{ label: string; lon: number; lat: number }> = [
  { label: '日本海', lon: 134.8, lat: 39.2 },
  { label: '東支那海', lon: 124.2, lat: 29.0 },
  { label: '南支那海', lon: 114.4, lat: 14.2 },
  { label: 'ベンガル湾', lon: 89.2, lat: 13.5 },
  { label: '婆羅洲', lon: 114.6, lat: 1.5 },
  { label: '蘇門答臘', lon: 100.8, lat: -0.5 },
  { label: '珊瑚海', lon: 155.5, lat: -13.5 },
  { label: '太平洋', lon: 175.0, lat: 12.0 },
  { label: '千島列島', lon: 152.0, lat: 46.5 },
];
