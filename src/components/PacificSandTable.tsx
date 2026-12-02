import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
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

// Authentic Japanese Kanji labels & dedicated non-overlapping flag offsets for all 24 clickable theaters
const KANJI_LABELS: Record<
  TheaterId,
  { text: string; dx: number; dy: number; fx: number; fy: number }
> = {
  homeland: { text: '日本本土', dx: 30, dy: 2, fx: -8, fy: -19 },
  korea: { text: '朝鮮', dx: -21, dy: 3, fx: 9, fy: -11 },
  manchuria: { text: '満洲', dx: -22, dy: 3, fx: -7, fy: -18 },
  vladivostok: { text: '浦塩斯徳', dx: 30, dy: 3, fx: -7, fy: -18 },
  china: { text: '支那', dx: 0, dy: -10, fx: -24, fy: -6 },
  taiwan: { text: '台湾', dx: 0, dy: 18, fx: -7, fy: -18 },
  hongkong: { text: '香港', dx: -21, dy: 3, fx: -7, fy: 11 },
  indochina: { text: '仏印', dx: 21, dy: 3, fx: -7, fy: 11 },
  siam: { text: '暹羅', dx: -21, dy: 3, fx: -7, fy: 11 },
  burma: { text: '緬甸', dx: 0, dy: -10, fx: 9, fy: -6 },
  calcutta: { text: '加爾各答', dx: 8, dy: -10, fx: -14, fy: 10 },
  malaya: { text: '昭南', dx: -21, dy: 3, fx: 9, fy: -11 },
  dei: { text: '蘭印', dx: 0, dy: 18, fx: 9, fy: -11 },
  philippines: { text: '比律賓', dx: 25, dy: 3, fx: -7, fy: 11 },
  okinawa: { text: '沖縄', dx: 0, dy: 18, fx: -7, fy: -18 },
  iwo_jima: { text: '硫黄島', dx: 25, dy: 3, fx: -7, fy: -18 },
  marianas: { text: '馬里亜納', dx: 30, dy: 3, fx: -7, fy: -18 },
  truk: { text: '特魯克', dx: 25, dy: 3, fx: -7, fy: -18 },
  rabaul: { text: '拉包爾', dx: -25, dy: 3, fx: -7, fy: -18 },
  solomons: { text: '所羅門', dx: 25, dy: 3, fx: -7, fy: -18 },
  australia: { text: '濠太剌利', dx: 0, dy: -10, fx: -24, fy: -6 },
  wake: { text: '大鳥島', dx: 0, dy: -10, fx: 9, fy: -6 },
  midway: { text: '中途島', dx: 0, dy: -10, fx: 9, fy: -6 },
  hawaii: { text: '真珠湾', dx: 0, dy: -10, fx: -24, fy: -6 },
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
  if (t.id === 'siam') return 'THAI';
  if (t.id === 'vladivostok') {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'USSR';
  }
  if (t.id === 'homeland' || t.id === 'korea' || t.id === 'taiwan' || t.id === 'indochina') {
    return t.axisControl >= 45 ? 'RISING_SUN' : 'USA';
  }
  if (t.id === 'manchuria') {
    return t.axisControl >= 45 ? 'RISING_SUN' : 'USSR';
  }
  if (t.id === 'china') {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'ROC';
  }
  if (t.id === 'dei') {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'NETHERLANDS';
  }
  if (t.id === 'australia') {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'AUSTRALIA';
  }
  if (
    t.id === 'hongkong' ||
    t.id === 'malaya' ||
    t.id === 'burma' ||
    t.id === 'calcutta' ||
    t.id === 'rabaul'
  ) {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'UK';
  }
  if (t.id === 'solomons' && turn < 14) {
    return t.axisControl >= 52 ? 'RISING_SUN' : 'UK';
  }
  return t.axisControl >= 52 ? 'RISING_SUN' : 'USA';
}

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
  const [hoveredId, setHoveredId] = useState<TheaterId | null>(null);
  const [replayProgress, setReplayProgress] = useState<number>(1);
  const [isReplaying, setIsReplaying] = useState<boolean>(false);

  useEffect(() => {
    if (previewMode) return;
    setIsReplaying(true);
    setReplayProgress(0);
    retroAudio.playBattlePulse();
  }, [turn, previewMode]);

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
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let tick = 0;

    const render = () => {
      tick += 1;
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
      } = stateRef.current;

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

            const rightKind = gx + 1 < MAP_GRID_W ? PIXEL_MAP_GRID[gy * MAP_GRID_W + (gx + 1)].kind : 0;
            const downKind = gy + 1 < MAP_GRID_H ? PIXEL_MAP_GRID[(gy + 1) * MAP_GRID_W + gx].kind : 0;
            ctx.fillStyle = '#6E604A';
            if (rightKind !== 2) ctx.fillRect(px + 1, py, 1, 2);
            if (downKind !== 2) ctx.fillRect(px, py + 1, 2, 1);
          }
        }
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

      // 4. Directed Supply lines (with utilization & interdiction risk visualization)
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

      // 6. Theater markers & force comparison bars (drawn before flags & labels so flags/labels stay sharp)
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

      // 7. Regional Pixel Flags (positioned strictly clear of all Kanji labels)
      if (!isPreview) {
        // Chongqing / Western China Nationalist ROC rear flag
        const rocGp = lonLatToGrid(103.5, 29.5);
        drawPixelFlag(ctx, Math.round(rocGp.x * 2), Math.round(rocGp.y * 2) - 4, 'ROC');

        // Per-theater sovereign/occupier flags using explicit non-overlapping fx/fy offsets
        (Object.values(curTheaters) as TheaterState[]).forEach((t) => {
          const gp = lonLatToGrid(t.lon, t.lat);
          const cfg = KANJI_LABELS[t.id];
          const cx = Math.round(gp.x * 2);
          const cy = Math.round(gp.y * 2);
          const flag = getTheaterFlag(t, curTurn);
          drawPixelFlag(ctx, cx + cfg.fx, cy + cfg.fy, flag);
        });
      }

      // 8. Authentic Japanese Kanji theater labels
      if (!isPreview) {
        ctx.font = 'bold 9px "Noto Serif SC", "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        (Object.values(curTheaters) as TheaterState[]).forEach((t) => {
          const gp = lonLatToGrid(t.lon, t.lat);
          const cfg = KANJI_LABELS[t.id];
          const cx = Math.round(gp.x * 2 + (cfg.dx ?? 0));
          const cy = Math.round(gp.y * 2 + (cfg.dy ?? -10));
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

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const findTheaterAtEvent = (e: React.MouseEvent<HTMLCanvasElement>): TheaterId | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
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

  return (
    <div className="flex flex-col border-2 border-[#221D18] bg-[#EFE5CA]">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#221D18]/30 bg-[#E5D8B4] text-xs">
        <div className="flex items-center gap-3">
          <span className="font-serif-archive font-bold text-[#221D18]">
            大東亜・太平洋戦域兵棋図
          </span>
          <span className="text-[#564C40] font-mono-tabular">
            {LON_MIN}°E–152°W · {Math.abs(LAT_MIN)}°S–{LAT_MAX}°N
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5 text-[11px] text-[#564C40]">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 bg-[#AD261F] border border-[#221D18]" />
              旭日旗(皇軍)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 bg-[#1C3B6E] border border-[#221D18]" />
              美·英·荷·澳·苏·中旗
            </span>
          </div>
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

      <div className="relative w-full aspect-[440/272] bg-[#DDD4B8]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onMouseMove={(e) => setHoveredId(findTheaterAtEvent(e))}
          onMouseLeave={() => setHoveredId(null)}
          onClick={(e) => {
            const hit = findTheaterAtEvent(e);
            if (hit) {
              retroAudio.playTelegraphTick(680);
              onSelectTheater(hit);
            }
          }}
          className={`w-full h-full block pixelated ${hoveredId ? 'cursor-pointer' : 'cursor-crosshair'}`}
        />

        <div className="pointer-events-none absolute left-2.5 bottom-2 px-2 py-0.5 bg-[#F7F0DC]/90 border border-[#221D18]/40 text-[11px] font-mono-tabular text-[#221D18]">
          {dateLabel} · 要衝 24 箇所 · 交戦 {battles.length} 処
        </div>
      </div>
    </div>
  );
};
