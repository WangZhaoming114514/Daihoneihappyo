import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, X, ZoomIn } from 'lucide-react';
import {
  CARTOGRAPHIC_KANJI_LABELS,
  LAT_MAX,
  LAT_MIN,
  LON_MIN,
  MAP_GRID_H,
  MAP_GRID_W,
  PIXEL_MAP_GRID,
  SUPPLY_ROUTES,
  lonLatToGrid,
} from '../data/pacificMapData';
import { BattleOutcome, RouteTelemetry, TheaterId, TheaterState } from '../types/game';
import { retroAudio } from '../audio/retroAudio';

interface PacificSandTableProps {
  theaters: Record<TheaterId, TheaterState>;
  battles: BattleOutcome[];
  routeTelemetry?: RouteTelemetry[];
  selectedTheaterId: TheaterId;
  turn: number;
  dateLabel: string;
  onSelectTheater: (id: TheaterId) => void;
  previewMode?: boolean;
}

const CANVAS_W = MAP_GRID_W * 2; // 440
const CANVAS_H = MAP_GRID_H * 2; // 272

// Pure Japanese Kanji Region·City labels & non-overlapping flag offsets for all 28 theaters (1 flag per theater)
const KANJI_LABELS: Record<
  TheaterId,
  { text: string; dx: number; dy: number; fx: number; fy: number }
> = {
  homeland: { text: '本土・東京', dx: 31, dy: 2, fx: -7, fy: -18 },
  korea: { text: '朝鮮・京城', dx: 0, dy: -11, fx: 9, fy: -6 },
  manchuria: { text: '満洲・新京', dx: -31, dy: 3, fx: -7, fy: -18 },
  vladivostok: { text: '蘇領・浦塩斯徳', dx: 39, dy: 3, fx: -7, fy: -18 },
  beiping: { text: '華北・北平', dx: -31, dy: 3, fx: 9, fy: -6 },
  nanjing: { text: '華中・南京', dx: 31, dy: 3, fx: -7, fy: -18 },
  wuhan: { text: '江漢・武漢', dx: -16, dy: -11, fx: -7, fy: 11 },
  guangzhou: { text: '華南・広州', dx: -31, dy: 3, fx: -23, fy: 9 },
  chongqing: { text: '四川・重慶', dx: -31, dy: 3, fx: -23, fy: -16 },
  taiwan: { text: '臺灣・臺北', dx: 31, dy: 10, fx: -7, fy: -18 },
  hongkong: { text: '香港・九龍', dx: -18, dy: 19, fx: 9, fy: 8 },
  indochina: { text: '仏印・西貢', dx: 31, dy: 3, fx: -7, fy: 11 },
  siam: { text: '暹羅・盤谷', dx: -31, dy: 3, fx: -7, fy: 11 },
  burma: { text: '緬甸・仰光', dx: 10, dy: -10, fx: -24, fy: -6 },
  calcutta: { text: '東印・甲谷陀', dx: 8, dy: -10, fx: -14, fy: 11 },
  malaya: { text: '馬来・昭南', dx: -31, dy: 3, fx: 9, fy: -11 },
  dei: { text: '蘭印・咬留吧', dx: 0, dy: 19, fx: 9, fy: -11 },
  philippines: { text: '比島・馬尼拉', dx: 35, dy: 3, fx: -7, fy: 11 },
  okinawa: { text: '沖縄・那覇', dx: 0, dy: -10, fx: 9, fy: -6 },
  iwo_jima: { text: '小笠原・硫黄島', dx: 39, dy: 3, fx: -7, fy: -18 },
  marianas: { text: '馬里亜納・塞班', dx: 39, dy: 3, fx: -7, fy: -18 },
  truk: { text: '加羅林・特魯克', dx: 39, dy: 3, fx: -7, fy: -18 },
  rabaul: { text: '南洋・拉包爾', dx: -35, dy: 3, fx: -7, fy: -18 },
  solomons: { text: '所羅門・瓜島', dx: 35, dy: 3, fx: -7, fy: -18 },
  australia: { text: '濠洲・達爾文港', dx: 0, dy: -10, fx: -24, fy: -6 },
  wake: { text: '大鳥島・威克', dx: 0, dy: -10, fx: 9, fy: -6 },
  midway: { text: '中太・中途島', dx: 0, dy: -10, fx: 9, fy: -6 },
  hawaii: { text: '布哇・真珠湾', dx: 0, dy: -10, fx: -24, fy: -6 },
};

type FlagKind =
  | 'RISING_SUN'
  | 'USA'
  | 'UK'
  | 'NETHERLANDS'
  | 'AUSTRALIA'
  | 'ROC'
  | 'THAI'
  | 'USSR';

function drawPixelFlag(ctx: CanvasRenderingContext2D, x: number, y: number, kind: FlagKind): void {
  const w = 13;
  const h = 9;
  // Clamp flag strictly inside canvas bounds
  const px = Math.max(2, Math.min(CANVAS_W - w - 2, x));
  const py = Math.max(2, Math.min(CANVAS_H - h - 4, y));

  // Crisp dark border + tiny flagpole
  ctx.fillStyle = '#221D18';
  ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
  ctx.fillRect(px - 1, py + h, 1, 3);

  if (kind === 'RISING_SUN') {
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px, py, w, h);
    ctx.fillStyle = '#B8231D';
    const cx = px + 5;
    const cy = py + 4;
    ctx.fillRect(cx - 2, cy - 2, 5, 5);
    ctx.fillRect(px, cy, w, 1);
    ctx.fillRect(cx, py, 1, h);
    ctx.fillRect(px, py, 2, 1);
    ctx.fillRect(px + w - 2, py, 2, 1);
    ctx.fillRect(px, py + h - 1, 2, 1);
    ctx.fillRect(px + w - 2, py + h - 1, 2, 1);
    ctx.fillRect(px + 2, py + 1, 1, 1);
    ctx.fillRect(px + 9, py + 1, 1, 1);
    ctx.fillRect(px + 2, py + 7, 1, 1);
    ctx.fillRect(px + 9, py + 7, 1, 1);
  } else if (kind === 'USA') {
    for (let r = 0; r < h; r++) {
      ctx.fillStyle = r % 2 === 0 ? '#B8231D' : '#FAF4E4';
      ctx.fillRect(px, py + r, w, 1);
    }
    ctx.fillStyle = '#1C3B6E';
    ctx.fillRect(px, py, 6, 5);
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px + 1, py + 1, 1, 1);
    ctx.fillRect(px + 3, py + 1, 1, 1);
    ctx.fillRect(px + 2, py + 2, 1, 1);
    ctx.fillRect(px + 1, py + 3, 1, 1);
    ctx.fillRect(px + 3, py + 3, 1, 1);
  } else if (kind === 'UK') {
    ctx.fillStyle = '#1B3A70';
    ctx.fillRect(px, py, w, h);
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px + 5, py, 3, h);
    ctx.fillRect(px, py + 3, w, 3);
    ctx.fillRect(px + 1, py + 1, 2, 1);
    ctx.fillRect(px + 10, py + 1, 2, 1);
    ctx.fillRect(px + 1, py + 7, 2, 1);
    ctx.fillRect(px + 10, py + 7, 2, 1);
    ctx.fillStyle = '#B8231D';
    ctx.fillRect(px + 6, py, 1, h);
    ctx.fillRect(px, py + 4, w, 1);
  } else if (kind === 'NETHERLANDS') {
    // Dutch horizontal tricolour: Red / White / Cobalt Blue
    ctx.fillStyle = '#AE1C28';
    ctx.fillRect(px, py, w, 3);
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px, py + 3, w, 3);
    ctx.fillStyle = '#21468B';
    ctx.fillRect(px, py + 6, w, 3);
  } else if (kind === 'AUSTRALIA') {
    // Australian Blue Ensign: Union Jack canton + Commonwealth Star + Southern Cross
    ctx.fillStyle = '#112C68';
    ctx.fillRect(px, py, w, h);
    // Miniature Union Jack in canton (6x5)
    ctx.fillStyle = '#1B3A70';
    ctx.fillRect(px, py, 6, 5);
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px + 2, py, 2, 5);
    ctx.fillRect(px, py + 2, 6, 1);
    ctx.fillStyle = '#B8231D';
    ctx.fillRect(px + 2, py, 1, 5);
    ctx.fillRect(px, py + 2, 6, 1);
    // Commonwealth Star beneath canton
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px + 2, py + 6, 2, 2);
    // Southern Cross stars on right fly
    ctx.fillRect(px + 9, py + 1, 1, 1);
    ctx.fillRect(px + 11, py + 3, 1, 1);
    ctx.fillRect(px + 8, py + 4, 1, 1);
    ctx.fillRect(px + 10, py + 6, 1, 1);
    ctx.fillRect(px + 11, py + 5, 1, 1);
  } else if (kind === 'ROC') {
    ctx.fillStyle = '#B8231D';
    ctx.fillRect(px, py, w, h);
    ctx.fillStyle = '#15346B';
    ctx.fillRect(px, py, 6, 5);
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px + 2, py + 1, 2, 3);
    ctx.fillRect(px + 1, py + 2, 4, 1);
  } else if (kind === 'THAI') {
    ctx.fillStyle = '#B8231D';
    ctx.fillRect(px, py, w, 2);
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px, py + 2, w, 1);
    ctx.fillStyle = '#1D2F5E';
    ctx.fillRect(px, py + 3, w, 3);
    ctx.fillStyle = '#FAF4E4';
    ctx.fillRect(px, py + 6, w, 1);
    ctx.fillStyle = '#B8231D';
    ctx.fillRect(px, py + 7, w, 2);
  } else if (kind === 'USSR') {
    ctx.fillStyle = '#B8231D';
    ctx.fillRect(px, py, w, h);
    ctx.fillStyle = '#E6B83A';
    ctx.fillRect(px + 2, py + 2, 2, 2);
    ctx.fillRect(px + 1, py + 3, 1, 1);
  }
}

function getTheaterFlag(t: TheaterState, turn: number): FlagKind {
  if (t.id === 'siam') {
    return t.axisControl >= 45 ? 'THAI' : 'UK';
  }
  if (t.id === 'vladivostok') {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'USSR';
  }
  if (t.id === 'manchuria') {
    return t.axisControl >= 48 ? 'RISING_SUN' : 'USSR';
  }
  if (t.id === 'korea') {
    if (t.axisControl >= 48) return 'RISING_SUN';
    return turn >= 89 ? 'USSR' : 'USA';
  }
  if (t.id === 'taiwan') {
    return t.axisControl >= 48 ? 'RISING_SUN' : 'ROC';
  }
  if (t.id === 'indochina') {
    return t.axisControl >= 45 ? 'RISING_SUN' : 'UK';
  }
  if (t.id === 'homeland') {
    return t.axisControl >= 45 ? 'RISING_SUN' : 'USA';
  }
  if (
    t.id === 'beiping' ||
    t.id === 'nanjing' ||
    t.id === 'wuhan' ||
    t.id === 'guangzhou' ||
    t.id === 'chongqing'
  ) {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'ROC';
  }
  if (t.id === 'dei') {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'NETHERLANDS';
  }
  if (t.id === 'australia' || t.id === 'rabaul') {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'AUSTRALIA';
  }
  if (t.id === 'hongkong' || t.id === 'malaya' || t.id === 'burma' || t.id === 'calcutta') {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'UK';
  }
  if (t.id === 'solomons') {
    if (t.axisControl >= 52) return 'RISING_SUN';
    return turn >= 17 ? 'USA' : 'UK';
  }
  return t.axisControl >= 52 ? 'RISING_SUN' : 'USA';
}

interface RenderParams {
  theaters: Record<TheaterId, TheaterState>;
  battles: BattleOutcome[];
  routeTelemetry: RouteTelemetry[];
  selectedTheaterId: TheaterId;
  hoveredId: TheaterId | null;
  replayProgress: number;
  isReplaying: boolean;
  previewMode: boolean;
  turn: number;
  tick: number;
}

function drawSandTableCanvas(ctx: CanvasRenderingContext2D, params: RenderParams): void {
  const {
    theaters: curTheaters,
    battles: curBattles,
    routeTelemetry: curRoutes,
    selectedTheaterId: selId,
    hoveredId: hovId,
    replayProgress: repProg,
    isReplaying: replaying,
    previewMode: isPreview,
    turn: curTurn,
    tick,
  } = params;

  ctx.imageSmoothingEnabled = false;

  // 1. Ocean & Land pixel raster
  for (let gy = 0; gy < MAP_GRID_H; gy++) {
    for (let gx = 0; gx < MAP_GRID_W; gx++) {
      const cell = PIXEL_MAP_GRID[gy * MAP_GRID_W + gx];
      const px = gx * 2;
      const py = gy * 2;
      if (cell.kind === 0) {
        const dither = ((gx + gy) & 3) === 0;
        ctx.fillStyle = dither ? '#D5CCB0' : '#DDD4B8';
        ctx.fillRect(px, py, 2, 2);
      } else if (cell.kind === 1) {
        ctx.fillStyle = '#C9C4A7';
        ctx.fillRect(px, py, 2, 2);
      } else {
        const z = cell.zone ? curTheaters[cell.zone] : undefined;
        const axisCtrl = z ? z.axisControl : 60;
        const dither = ((gx ^ gy) & 1) === 0;
        if (axisCtrl >= 65) {
          ctx.fillStyle = dither ? '#C4AF80' : '#BDA676';
        } else if (axisCtrl <= 35) {
          ctx.fillStyle = dither ? '#AEAE94' : '#A4A488';
        } else {
          ctx.fillStyle = dither ? '#C5B893' : '#BAB08B';
        }
        ctx.fillRect(px, py, 2, 2);

        const rightCell = gx + 1 < MAP_GRID_W ? PIXEL_MAP_GRID[gy * MAP_GRID_W + (gx + 1)] : undefined;
        const downCell = gy + 1 < MAP_GRID_H ? PIXEL_MAP_GRID[(gy + 1) * MAP_GRID_W + gx] : undefined;
        const rightKind = rightCell ? rightCell.kind : 0;
        const downKind = downCell ? downCell.kind : 0;
        ctx.fillStyle = '#6E604A';
        if (rightKind !== 2) ctx.fillRect(px + 1, py, 1, 2);
        if (downKind !== 2) ctx.fillRect(px, py + 1, 2, 1);

        // Dotted archival theater border lines across continental Asia
        if (cell.zone && ((gx + gy) & 1) === 0) {
          ctx.fillStyle = 'rgba(72, 58, 38, 0.34)';
          if (rightKind === 2 && rightCell?.zone && rightCell.zone !== cell.zone) {
            ctx.fillRect(px + 1, py, 1, 2);
          }
          if (downKind === 2 && downCell?.zone && downCell.zone !== cell.zone) {
            ctx.fillRect(px, py + 1, 2, 1);
          }
        }
      }
    }
  }

  // 1b. Continental archival rivers (Yangtze & Yellow River) & Himalayan ridge hatching
  const drawPolyTrace = (pts: Array<[number, number]>, color: string, stepPx = 2) => {
    ctx.fillStyle = color;
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = lonLatToGrid(pts[i][0], pts[i][1]);
      const p2 = lonLatToGrid(pts[i + 1][0], pts[i + 1][1]);
      const x1 = p1.x * 2;
      const y1 = p1.y * 2;
      const x2 = p2.x * 2;
      const y2 = p2.y * 2;
      const len = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
      for (let s = 0; s <= len; s += stepPx) {
        const rx = Math.round(x1 + ((x2 - x1) * s) / len);
        const ry = Math.round(y1 + ((y2 - y1) * s) / len);
        ctx.fillRect(rx, ry, 1, 1);
      }
    }
  };
  drawPolyTrace(
    [[98.0, 32.0], [103.5, 29.0], [106.8, 29.6], [111.5, 30.6], [114.3, 30.6], [117.5, 31.2], [119.2, 32.0], [121.6, 31.4]],
    'rgba(86, 108, 118, 0.48)',
    1
  );
  drawPolyTrace(
    [[102.0, 36.2], [106.5, 38.8], [110.8, 34.6], [114.5, 34.8], [118.4, 37.5]],
    'rgba(86, 108, 118, 0.42)',
    1
  );
  const ridgePts: Array<[number, number]> = [
    [81.0, 29.5], [84.5, 28.4], [88.0, 27.8], [91.5, 28.0], [95.0, 29.0],
    [85.0, 35.5], [90.0, 36.0], [95.0, 35.8], [97.0, 42.5], [104.0, 42.2],
  ];
  ctx.fillStyle = 'rgba(72, 58, 38, 0.28)';
  for (const [rlon, rlat] of ridgePts) {
    const gp = lonLatToGrid(rlon, rlat);
    const rx = Math.round(gp.x * 2);
    const ry = Math.round(gp.y * 2);
    ctx.fillRect(rx - 2, ry + 1, 2, 1);
    ctx.fillRect(rx, ry - 1, 1, 2);
    ctx.fillRect(rx + 1, ry + 1, 2, 1);
  }

  // 2. Cartographic pixel graticule
  ctx.fillStyle = 'rgba(72, 58, 38, 0.16)';
  for (let lon = 100; lon <= 200; lon += 20) {
    const { x } = lonLatToGrid(lon, 0);
    const px = Math.round(x * 2);
    for (let y = 0; y < CANVAS_H; y += 4) {
      ctx.fillRect(px, y, 1, 2);
    }
  }
  for (let lat = -10; lat <= 45; lat += 15) {
    const { y } = lonLatToGrid(120, lat);
    const py = Math.round(y * 2);
    for (let x = 0; x < CANVAS_W; x += 4) {
      ctx.fillRect(x, py, 2, 1);
    }
  }

  // 3. Background Japanese Kanji Sea & Region Cartographic Labels
  ctx.font = '9px "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(74, 58, 38, 0.56)';
  for (const cLabel of CARTOGRAPHIC_KANJI_LABELS) {
    const gp = lonLatToGrid(cLabel.lon, cLabel.lat);
    ctx.fillText(cLabel.label, Math.round(gp.x * 2), Math.round(gp.y * 2));
  }

  // 4. Directed Supply lines
  const dashOffset = Math.floor(tick / 10) % 6;
  for (const route of SUPPLY_ROUTES) {
    const fromT = curTheaters[route.from];
    const toT = curTheaters[route.to];
    if (!fromT || !toT) continue;
    const p1 = lonLatToGrid(fromT.lon, fromT.lat);
    const p2 = lonLatToGrid(toT.lon, toT.lat);
    const x1 = Math.round(p1.x * 2);
    const y1 = Math.round(p1.y * 2);
    const x2 = Math.round(p2.x * 2);
    const y2 = Math.round(p2.y * 2);

    const tel = curRoutes.find((r) => r.routeId === route.id);
    const minSupply = Math.min(fromT.supplyLevel, toT.supplyLevel);
    const routeBroken =
      fromT.isolated ||
      toT.isolated ||
      fromT.axisControl < 38 ||
      toT.axisControl < 14;
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));

    let color = route.kind === 'LAND' ? 'rgba(84, 70, 44, 0.72)' : 'rgba(77, 92, 55, 0.58)';
    if (routeBroken) {
      color = 'rgba(30, 58, 82, 0.28)';
    } else if (minSupply < 42 || (tel && tel.utilizationPct >= 95)) {
      color = 'rgba(173, 38, 31, 0.78)';
    } else if (minSupply < 68) {
      color = 'rgba(161, 92, 19, 0.7)';
    }

    ctx.fillStyle = color;
    for (let i = 0; i <= steps; i += 2) {
      const phase = routeBroken ? i % 8 : (i - dashOffset + 600) % 6;
      if (phase < 3) {
        const t = steps === 0 ? 0 : i / steps;
        const px = Math.round(x1 + (x2 - x1) * t);
        const py = Math.round(y1 + (y2 - y1) * t);
        ctx.fillRect(px, py, 2, 2);
      }
    }

    if (!isPreview && routeBroken && (fromT.axisControl >= 22 || toT.axisControl >= 22)) {
      const mx = Math.round((x1 + x2) / 2);
      const my = Math.round((y1 + y2) / 2);
      ctx.fillStyle = '#AD261F';
      ctx.fillRect(mx - 2, my - 2, 2, 2);
      ctx.fillRect(mx + 1, my - 2, 2, 2);
      ctx.fillRect(mx, my, 2, 2);
      ctx.fillRect(mx - 2, my + 1, 2, 2);
      ctx.fillRect(mx + 1, my + 1, 2, 2);
    }
  }

  // 5. Battle arrows & sparks
  for (const battle of curBattles) {
    const bt = curTheaters[battle.theaterId];
    if (!bt) continue;
    const gp = lonLatToGrid(bt.lon, bt.lat);
    const cx = Math.round(gp.x * 2);
    const cy = Math.round(gp.y * 2);

    const arrowColor = battle.attacker === 'AXIS' ? '#AD261F' : '#1E3A52';
    const dirX = battle.attacker === 'AXIS' ? 1 : -1;
    const dirY = battle.attacker === 'AXIS' ? 0.5 : -0.5;
    const prog = replaying ? repProg : Math.sin(tick * 0.08) * 0.25 + 0.75;
    const dist = 9 + Math.round(prog * 9);
    const sx = cx - Math.round(dirX * dist);
    const sy = cy - Math.round(dirY * dist);

    ctx.fillStyle = arrowColor;
    const lineSteps = 10;
    for (let s = 0; s <= lineSteps; s++) {
      const lx = Math.round(sx + ((cx - sx) * s) / lineSteps);
      const ly = Math.round(sy + ((cy - sy) * s) / lineSteps);
      ctx.fillRect(lx - 1, ly - 1, 2, 2);
    }

    const sparkOn = (Math.floor(tick / 12) + cx) % 2 === 0 || replaying;
    if (sparkOn) {
      const r = replaying ? Math.round(3 + Math.sin(repProg * Math.PI) * 5) : 4;
      ctx.fillStyle = battle.intensity === 'DECISIVE' ? '#AD261F' : '#A15C13';
      ctx.fillRect(cx - r, cy, 2, 2);
      ctx.fillRect(cx + r - 2, cy, 2, 2);
      ctx.fillRect(cx, cy - r, 2, 2);
      ctx.fillRect(cx, cy + r - 2, 2, 2);
    }
  }

  // 6. Theater markers & force comparison bars
  (Object.values(curTheaters) as TheaterState[]).forEach((t) => {
    const gp = lonLatToGrid(t.lon, t.lat);
    const cx = Math.round(gp.x * 2);
    const cy = Math.round(gp.y * 2);
    const isSelected = !isPreview && t.id === selId;
    const isHovered = !isPreview && t.id === hovId;
    const hasBattle = curBattles.some((b) => b.theaterId === t.id);

    if (isSelected) {
      ctx.fillStyle = '#AD261F';
      ctx.fillRect(cx - 7, cy - 7, 14, 2);
      ctx.fillRect(cx - 7, cy + 5, 14, 2);
      ctx.fillRect(cx - 7, cy - 7, 2, 14);
      ctx.fillRect(cx + 5, cy - 7, 2, 14);
    } else if (isHovered) {
      ctx.fillStyle = '#221D18';
      ctx.fillRect(cx - 6, cy - 6, 12, 1);
      ctx.fillRect(cx - 6, cy + 5, 12, 1);
      ctx.fillRect(cx - 6, cy - 6, 1, 12);
      ctx.fillRect(cx + 5, cy - 6, 1, 12);
    }

    ctx.fillStyle = '#221D18';
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    if (t.axisControl >= 60) {
      ctx.fillStyle = '#AD261F';
    } else if (t.axisControl <= 35) {
      ctx.fillStyle = '#1E3A52';
    } else {
      ctx.fillStyle = '#A15C13';
    }
    ctx.fillRect(cx - 3, cy - 3, 6, 6);

    if (t.axisControl >= 60 || hasBattle) {
      ctx.fillStyle = '#F7F0DC';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    }

    if (!isPreview) {
      const barW = 16;
      const totalP = Math.max(1, t.axisPower + t.alliedPower);
      const axisW = Math.round((t.axisPower / totalP) * barW);
      const bx = cx - 8;
      const by = cy + 6;
      ctx.fillStyle = '#221D18';
      ctx.fillRect(bx - 1, by - 1, barW + 2, 3);
      ctx.fillStyle = '#AD261F';
      ctx.fillRect(bx, by, axisW, 1);
      ctx.fillStyle = '#1E3A52';
      ctx.fillRect(bx + axisW, by, barW - axisW, 1);
    }
  });

  // 7. Regional Pixel Flags (dynamically driven by axisControl & wartime phase)
  if (!isPreview) {
    (Object.values(curTheaters) as TheaterState[]).forEach((t) => {
      const gp = lonLatToGrid(t.lon, t.lat);
      const cfg = KANJI_LABELS[t.id];
      if (!cfg) return;
      const cx = Math.round(gp.x * 2);
      const cy = Math.round(gp.y * 2);
      const flag = getTheaterFlag(t, curTurn);
      drawPixelFlag(ctx, cx + cfg.fx, cy + cfg.fy, flag);
    });
  }

  // 8. Authentic Japanese Kanji theater labels
  if (!isPreview) {
    ctx.font = 'bold 8px "Noto Serif SC", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    (Object.values(curTheaters) as TheaterState[]).forEach((t) => {
      const gp = lonLatToGrid(t.lon, t.lat);
      const cfg = KANJI_LABELS[t.id];
      if (!cfg) return;
      const cx = Math.round(gp.x * 2 + cfg.dx);
      const cy = Math.round(gp.y * 2 + cfg.dy);
      const metrics = ctx.measureText(cfg.text);
      const padW = Math.ceil(metrics.width) + 4;
      ctx.fillStyle =
        t.id === selId
          ? '#221D18'
          : t.isolated && t.axisControl >= 20
          ? 'rgba(247, 224, 216, 0.92)'
          : 'rgba(247, 240, 220, 0.88)';
      ctx.fillRect(Math.round(cx - padW / 2), cy - 8, padW, 10);
      ctx.fillStyle = t.id === selId ? '#F7F0DC' : t.isolated && t.axisControl >= 20 ? '#AD261F' : '#221D18';
      ctx.fillText(cfg.text, cx, cy);
    });
  }
}

type ZoomScale = 1.5 | 2 | 2.5 | 3;

const ZOOM_CLASS_MAP: Record<ZoomScale, string> = {
  1.5: 'w-[780px] h-[474px]',
  2: 'w-[1040px] h-[632px]',
  2.5: 'w-[1300px] h-[790px]',
  3: 'w-[1560px] h-[948px]',
};

export const PacificSandTable: React.FC<PacificSandTableProps> = ({
  theaters,
  battles,
  routeTelemetry = [],
  selectedTheaterId,
  turn,
  dateLabel,
  onSelectTheater,
  previewMode = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomViewportRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0, moved: false });

  const [hoveredId, setHoveredId] = useState<TheaterId | null>(null);
  const [replayProgress, setReplayProgress] = useState<number>(1);
  const [isReplaying, setIsReplaying] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [zoomScale, setZoomScale] = useState<ZoomScale>(2);

  useEffect(() => {
    if (previewMode) return;
    setIsReplaying(true);
    setReplayProgress(0);
    retroAudio.playBattlePulse();
  }, [turn, previewMode]);

  useEffect(() => {
    if (!isZoomed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setIsZoomed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isZoomed]);

  useEffect(() => {
    if (!isReplaying) return;
    let rafId = 0;
    let lastTime = performance.now();
    const durationMs = 1500;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      setReplayProgress((prev) => {
        const next = prev + (dt * 1000) / durationMs;
        if (next >= 1) {
          setIsReplaying(false);
          return 1;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isReplaying]);

  const stateRef = useRef({
    theaters,
    battles,
    routeTelemetry,
    selectedTheaterId,
    hoveredId,
    replayProgress,
    isReplaying,
    previewMode,
    turn,
    isZoomed,
  });
  stateRef.current = {
    theaters,
    battles,
    routeTelemetry,
    selectedTheaterId,
    hoveredId,
    replayProgress,
    isReplaying,
    previewMode,
    turn,
    isZoomed,
  };

  useEffect(() => {
    let rafId = 0;
    let tick = 0;

    const render = () => {
      tick += 1;
      const cur = stateRef.current;
      const params: RenderParams = {
        theaters: cur.theaters,
        battles: cur.battles,
        routeTelemetry: cur.routeTelemetry,
        selectedTheaterId: cur.selectedTheaterId,
        hoveredId: cur.hoveredId,
        replayProgress: cur.replayProgress,
        isReplaying: cur.isReplaying,
        previewMode: cur.previewMode,
        turn: cur.turn,
        tick,
      };

      const mainCtx = canvasRef.current?.getContext('2d');
      if (mainCtx) {
        drawSandTableCanvas(mainCtx, params);
      }
      if (cur.isZoomed) {
        const zoomCtx = zoomCanvasRef.current?.getContext('2d');
        if (zoomCtx) {
          drawSandTableCanvas(zoomCtx, params);
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const findTheaterAtEvent = (
    e: React.MouseEvent<HTMLCanvasElement>,
    targetCanvas: HTMLCanvasElement | null
  ): TheaterId | null => {
    if (!targetCanvas) return null;
    const rect = targetCanvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const clickY = ((e.clientY - rect.top) / rect.height) * CANVAS_H;

    let best: TheaterId | null = null;
    let bestDist = 18;
    (Object.values(theaters) as TheaterState[]).forEach((t) => {
      const gp = lonLatToGrid(t.lon, t.lat);
      const cx = gp.x * 2;
      const cy = gp.y * 2;
      const d = Math.hypot(clickX - cx, clickY - cy);
      if (d < bestDist) {
        bestDist = d;
        best = t.id;
      }
    });
    return best;
  };

  if (previewMode) {
    return (
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="w-full h-full object-cover pixelated opacity-80"
      />
    );
  }

  const activeTheater = theaters[selectedTheaterId];
  const activeBattle = battles.find((b) => b.theaterId === selectedTheaterId);

  return (
    <>
      <div className="flex flex-col border-2 border-[#221D18] bg-[#EFE5CA]">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#221D18]/30 bg-[#E5D8B4] text-xs">
          <div className="flex items-center gap-3">
            <span className="font-serif-archive font-bold text-[#221D18]">
              大東亜・太平洋戦域兵棋図
            </span>
            <span className="text-[#564C40] font-mono-tabular hidden sm:inline">
              {LON_MIN}°E–152°W · {Math.abs(LAT_MIN)}°S–{LAT_MAX}°N
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                retroAudio.playPaperRustle();
                setIsZoomed(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-[#221D18] bg-[#F7F0DC] hover:bg-[#EDE1C2] text-[#221D18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ZoomIn className="w-3 h-3" />
              <span>放大地图</span>
            </button>
            <button
              type="button"
              onClick={() => {
                retroAudio.playBattlePulse();
                setReplayProgress(0);
                setIsReplaying(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-[#221D18] bg-[#F7F0DC] hover:bg-[#EDE1C2] text-[#221D18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isReplaying ? <RotateCcw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
              <span>{isReplaying ? '推演中' : '重播推演'}</span>
            </button>
          </div>
        </div>

        <div className="relative w-full aspect-[520/316] bg-[#DDD4B8]">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onMouseMove={(e) => setHoveredId(findTheaterAtEvent(e, canvasRef.current))}
            onMouseLeave={() => setHoveredId(null)}
            onClick={(e) => {
              const hit = findTheaterAtEvent(e, canvasRef.current);
              if (hit) {
                retroAudio.playTelegraphTick(680);
                onSelectTheater(hit);
              }
            }}
            className={`w-full h-full block pixelated ${hoveredId ? 'cursor-pointer' : 'cursor-crosshair'}`}
          />

          <div className="pointer-events-none absolute left-2.5 bottom-2 px-2 py-0.5 bg-[#F7F0DC]/90 border border-[#221D18]/40 text-[11px] font-mono-tabular text-[#221D18]">
            {dateLabel} · 要衝 28 箇所 · 交戦 {battles.length} 処
          </div>
        </div>
      </div>

      {isZoomed && (
        <div
          className="fixed inset-0 z-50 bg-[#221D18]/80 flex items-center justify-center p-3 md:p-5"
          onClick={() => setIsZoomed(false)}
        >
          <div
            className="w-full max-w-[96vw] h-[92vh] paper-sheet border-2 border-[#221D18] shadow-[6px_6px_0_rgba(34,29,24,0.45)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b-2 border-[#221D18] bg-[#E5D8B4]">
              <div className="flex items-center gap-3">
                <span className="font-serif-archive font-black text-base text-[#221D18]">
                  大東亜・太平洋戦域兵棋拡大図
                </span>
                <span className="text-xs font-mono-tabular text-[#564C40]">
                  {dateLabel} · 拖拽平移 · 点击战区切换
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center border border-[#221D18] bg-[#F7F0DC]">
                  {([1.5, 2, 2.5, 3] as ZoomScale[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        retroAudio.playTelegraphTick(660);
                        setZoomScale(s);
                      }}
                      className={`px-2 py-1 text-xs font-mono-tabular cursor-pointer transition-colors ${
                        zoomScale === s
                          ? 'bg-[#221D18] text-[#F7F0DC] font-bold'
                          : 'text-[#221D18] hover:bg-[#EFE5CA]'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    retroAudio.playBattlePulse();
                    setReplayProgress(0);
                    setIsReplaying(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-[#221D18] bg-[#F7F0DC] hover:bg-[#EDE1C2] text-[#221D18] cursor-pointer"
                >
                  {isReplaying ? <RotateCcw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                  <span>{isReplaying ? '推演中' : '重播推演'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsZoomed(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold border border-[#221D18] bg-[#221D18] text-[#F7F0DC] hover:bg-[#3A322A] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>关闭</span>
                </button>
              </div>
            </div>

            <div
              ref={zoomViewportRef}
              onMouseDown={(e) => {
                const vp = zoomViewportRef.current;
                if (!vp) return;
                dragStateRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  scrollLeft: vp.scrollLeft,
                  scrollTop: vp.scrollTop,
                  moved: false,
                };
              }}
              onMouseMove={(e) => {
                const vp = zoomViewportRef.current;
                if (!vp || !dragStateRef.current.active) return;
                const dx = e.clientX - dragStateRef.current.startX;
                const dy = e.clientY - dragStateRef.current.startY;
                if (Math.hypot(dx, dy) > 5) {
                  dragStateRef.current.moved = true;
                }
                vp.scrollLeft = dragStateRef.current.scrollLeft - dx;
                vp.scrollTop = dragStateRef.current.scrollTop - dy;
              }}
              onMouseUp={() => {
                dragStateRef.current.active = false;
              }}
              onMouseLeave={() => {
                dragStateRef.current.active = false;
              }}
              className="flex-1 overflow-auto bg-[#C9BE9E] p-3 flex items-start justify-start cursor-grab active:cursor-grabbing select-none"
            >
              <div className="border-2 border-[#221D18] bg-[#DDD4B8] shrink-0 mx-auto my-auto">
                <canvas
                  ref={zoomCanvasRef}
                  width={CANVAS_W}
                  height={CANVAS_H}
                  onMouseMove={(e) => setHoveredId(findTheaterAtEvent(e, zoomCanvasRef.current))}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={(e) => {
                    if (dragStateRef.current.moved) return;
                    const hit = findTheaterAtEvent(e, zoomCanvasRef.current);
                    if (hit) {
                      retroAudio.playTelegraphTick(680);
                      onSelectTheater(hit);
                    }
                  }}
                  className={`${ZOOM_CLASS_MAP[zoomScale]} block pixelated ${
                    hoveredId ? 'cursor-pointer' : 'cursor-grab'
                  }`}
                />
              </div>
            </div>

            {activeTheater && (
              <div className="px-4 py-2 border-t-2 border-[#221D18] bg-[#F7F0DC] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-serif-archive font-bold text-[#221D18]">
                    当前战区：{activeTheater.name}
                  </span>
                  <span className="font-mono-tabular text-[#564C40]">
                    控制度 {activeTheater.axisControl}% · 补给 {activeTheater.supplyLevel}%
                    {activeTheater.isolated ? '（补给断绝）' : ''}
                  </span>
                </div>
                <span className="text-[#564C40] truncate max-w-2xl">
                  {activeBattle ? activeBattle.summary : activeTheater.supplyNote}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
