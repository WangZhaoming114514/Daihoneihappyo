import { createInitialFigures, createInitialTheaters } from '../data/historicalOOB';
import { SUPPLY_ROUTES } from '../data/pacificMapData';
import {
  AustraliaStage,
  BattleOutcome,
  CommuniqueDraft,
  FigureId,
  GameState,
  HistoricalFigure,
  LossBreakdown,
  PublishedArchiveEntry,
  PublishedClaims,
  RealTurnReport,
  RouteTelemetry,
  SealType,
  SupplyNetworkState,
  SupplyRoute,
  TheaterId,
  TheaterState,
  TurnHalf,
  TurningPointEvent,
} from '../types/game';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function seededNoise(turn: number, salt: number): number {
  const x = Math.sin(turn * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function turnToCalendar(turn: number): { year: number; month: number; half: TurnHalf; dateLabel: string } {
  const baseIdx = 1941 * 24 + 22 + (turn - 1);
  const year = Math.floor(baseIdx / 24);
  const rem = baseIdx % 24;
  const month = Math.floor(rem / 2) + 1;
  const half: TurnHalf = rem % 2 === 0 ? '上旬' : '下旬';
  const showa = year - 1925;
  return {
    year,
    month,
    half,
    dateLabel: `昭和${showa}年(${year})${month}月${half}`,
  };
}

/**
 * Continuous operational fuel efficiency curve (0.42 - 1.00).
 * No sudden step cliff: depleting reserves from 4300 -> 2000 -> 800 -> 200 continuously degrades sortie capability.
 */
export function computeOilEfficiency(oilStockpile: number): number {
  const norm = clamp(oilStockpile / 3400, 0, 1);
  return Math.round(clamp(0.42 + 0.58 * Math.pow(norm, 0.72), 0.42, 1.0) * 100) / 100;
}

function sumLosses(battles: BattleOutcome[], side: 'ijn' | 'allied'): LossBreakdown {
  return battles.reduce<LossBreakdown>(
    (acc, b) => {
      const src = side === 'ijn' ? b.ijnLosses : b.alliedLosses;
      return {
        carriers: acc.carriers + src.carriers,
        battleships: acc.battleships + src.battleships,
        escorts: acc.escorts + src.escorts,
        aircraft: acc.aircraft + src.aircraft,
      };
    },
    { carriers: 0, battleships: 0, escorts: 0, aircraft: 0 }
  );
}

interface DirectedEdge {
  route: SupplyRoute;
  from: TheaterId;
  to: TheaterId;
}

function buildDirectedEdges(flags: GameState['flags']): DirectedEdge[] {
  const edges: DirectedEdge[] = [];
  for (const r of SUPPLY_ROUTES) {
    let routeCopy = r;
    // If Australia escalates to landing/occupation, rabaul->australia acts as an amphibious sea corridor
    if (
      r.id === 'r_rab_aus' &&
      (flags.australiaStage === 'LANDING_ASSAULT' || flags.australiaStage === 'OCCUPIED')
    ) {
      routeCopy = {
        ...r,
        kind: 'SEA',
        capacityKt: 54,
        baseRisk: 0.44,
        note: '新几内亚—北澳两栖登陆兵站航道',
      };
    }
    edges.push({ route: routeCopy, from: r.from, to: r.to });
    if (routeCopy.bidirectional) {
      edges.push({ route: routeCopy, from: r.to, to: r.from });
    }
  }
  return edges;
}

interface TracedLogisticsPath {
  connected: boolean;
  path: TheaterId[];
  routeIds: string[];
  seaHops: number;
  airHops: number;
  landOnly: boolean;
  bottleneckCapKt: number;
}

function findBestDirectedPath(
  targetId: TheaterId,
  theaters: Record<TheaterId, TheaterState>,
  adjacency: Record<TheaterId, DirectedEdge[]>,
  routeEffectiveCap: Record<string, number>
): TracedLogisticsPath {
  if (targetId === 'homeland' || targetId === 'manchuria') {
    const ok = theaters[targetId].axisControl >= 40;
    return {
      connected: ok,
      path: [targetId],
      routeIds: [],
      seaHops: 0,
      airHops: 0,
      landOnly: true,
      bottleneckCapKt: theaters[targetId].hubCapacityKt,
    };
  }

  const target = theaters[targetId];
  if (target.axisControl < 14 && !(targetId === 'australia' && target.australiaStage === 'AIR_RAID')) {
    return { connected: false, path: [], routeIds: [], seaHops: 0, airHops: 0, landOnly: false, bottleneckCapKt: 0 };
  }

  interface QueueNode {
    id: TheaterId;
    path: TheaterId[];
    routeIds: string[];
    seaHops: number;
    airHops: number;
    minCap: number;
  }

  const queue: QueueNode[] = [];
  const bestCapAt: Partial<Record<TheaterId, number>> = {};

  if (theaters.homeland.axisControl >= 40) {
    queue.push({
      id: 'homeland',
      path: ['homeland'],
      routeIds: [],
      seaHops: 0,
      airHops: 0,
      minCap: theaters.homeland.hubCapacityKt,
    });
    bestCapAt.homeland = theaters.homeland.hubCapacityKt;
  }
  if (theaters.manchuria.axisControl >= 40) {
    queue.push({
      id: 'manchuria',
      path: ['manchuria'],
      routeIds: [],
      seaHops: 0,
      airHops: 0,
      minCap: theaters.manchuria.hubCapacityKt,
    });
    bestCapAt.manchuria = theaters.manchuria.hubCapacityKt;
  }

  let bestResult: TracedLogisticsPath | null = null;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const outEdges = adjacency[cur.id] ?? [];

    for (const edge of outEdges) {
      const nextId = edge.to;
      if (cur.path.includes(nextId)) continue;
      const nextNode = theaters[nextId];
      if (!nextNode) continue;

      const edgeCap = routeEffectiveCap[edge.route.id] ?? 0;
      if (edgeCap <= 0) continue;

      const nextMinCap = Math.min(cur.minCap, edgeCap, nextNode.hubCapacityKt);
      const nextSea = cur.seaHops + (edge.route.kind === 'SEA' ? 1 : 0);
      const nextAir = cur.airHops + (edge.route.kind === 'AIR' ? 1 : 0);
      const nextPath = [...cur.path, nextId];
      const nextRouteIds = [...cur.routeIds, edge.route.id];

      if (nextId === targetId) {
        if (!bestResult || nextMinCap > bestResult.bottleneckCapKt) {
          bestResult = {
            connected: true,
            path: nextPath,
            routeIds: nextRouteIds,
            seaHops: nextSea,
            airHops: nextAir,
            landOnly: nextSea === 0 && nextAir === 0,
            bottleneckCapKt: nextMinCap,
          };
        }
        continue;
      }

      // Intermediate relay hubs require solid control >= 38 to forward convoys
      if (nextNode.axisControl >= 38) {
        if ((bestCapAt[nextId] ?? -1) < nextMinCap) {
          bestCapAt[nextId] = nextMinCap;
          queue.push({
            id: nextId,
            path: nextPath,
            routeIds: nextRouteIds,
            seaHops: nextSea,
            airHops: nextAir,
            minCap: nextMinCap,
          });
        }
      }
    }
  }

  return (
    bestResult ?? {
      connected: false,
      path: [],
      routeIds: [],
      seaHops: 0,
      airHops: 0,
      landOnly: false,
      bottleneckCapKt: 0,
    }
  );
}

function recalculateSupplyNetwork(
  theaters: Record<TheaterId, TheaterState>,
  prevSupply: SupplyNetworkState,
  flags: GameState['flags'],
  turn: number,
  extraBattleMerchantLossKt: number,
  interserviceTrust: number,
  credibility: number
): {
  theaters: Record<TheaterId, TheaterState>;
  supply: SupplyNetworkState;
  merchantBuiltKt: number;
  convoyLossKt: number;
  oilDelta: number;
  isolatedTheaters: string[];
} {
  const nextTheaters: Record<TheaterId, TheaterState> = JSON.parse(JSON.stringify(theaters));
  const edges = buildDirectedEdges(flags);
  const adjacency = {} as Record<TheaterId, DirectedEdge[]>;
  for (const e of edges) {
    if (!adjacency[e.from]) adjacency[e.from] = [];
    adjacency[e.from].push(e);
  }

  const oilEff = computeOilEfficiency(prevSupply.oilStockpile);
  const thaiCoop = clamp(
    Math.round(68 + (credibility - 50) * 0.25 + (interserviceTrust - 50) * 0.2 - Math.max(0, turn - 60) * 0.35),
    25,
    95
  );

  // 1. Compute per-route enemy interdiction, convoy sinkings, and effective capacity
  const routeEffectiveCap: Record<string, number> = {};
  const routeUsedKt: Record<string, number> = {};
  const routeInterceptedKt: Record<string, number> = {};
  const uniqueRoutes: Record<string, SupplyRoute> = {};

  const warSubPressure = Math.min(1.65, 0.28 + Math.max(0, turn - 4) * 0.019);
  const escortMitigation = clamp(1.38 - prevSupply.escortReadiness / 108, 0.42, 1.32);

  for (const e of edges) {
    const r = e.route;
    uniqueRoutes[r.id] = r;
    if (routeEffectiveCap[r.id] !== undefined) continue;

    const fromT = nextTheaters[r.from];
    const toT = nextTheaters[r.to];

    // Thai alliance cooperation modulates Siam->Burma overland rail capacity
    let modCap = r.capacityKt;
    if (r.id === 'r_siam_bur') {
      modCap = Math.round(r.capacityKt * (0.65 + (thaiCoop / 100) * 0.45));
    }

    // Nearby contested/allied nodes raise risk on sea routes
    const threatBoost = (fromT.axisControl < 55 || toT.axisControl < 55 ? 0.25 : 0);
    const effectiveRisk = clamp(r.baseRisk * warSubPressure * escortMitigation + threatBoost, 0.02, 0.88);

    const intercepted =
      r.kind === 'LAND'
        ? Math.round(modCap * effectiveRisk * 0.35)
        : Math.round(modCap * effectiveRisk * 0.52);

    const effCap = Math.max(4, Math.round((modCap - intercepted) * (r.kind === 'SEA' ? 0.72 + 0.28 * oilEff : 1.0)));

    routeEffectiveCap[r.id] = effCap;
    routeInterceptedKt[r.id] = r.kind === 'SEA' ? Math.max(0, Math.round(intercepted * 0.28)) : 0;
    routeUsedKt[r.id] = 0;
  }

  // 2. Find directed supply path for each theater
  const tracedMap = {} as Record<TheaterId, TracedLogisticsPath>;
  (Object.keys(nextTheaters) as TheaterId[]).forEach((tid) => {
    const t = nextTheaters[tid];
    // Update theater supply demand dynamically from garrison size, combat, & perimeter tightening
    const baseDemand =
      tid === 'homeland'
        ? 110
        : Math.round((16 + (t.axisPower * 0.36)) * (t.activeFront ? 1.32 : 0.92) * (flags.perimeterTightened && t.priorityTier >= 3 ? 0.75 : 1.0));
    t.supplyDemandKt = clamp(baseDemand, 12, 140);
    tracedMap[tid] = findBestDirectedPath(tid, nextTheaters, adjacency, routeEffectiveCap);
  });

  // 3. Allocate global merchant shipping capacity & route capacities in priority order (Tier 1 -> Tier 4)
  const orderedIds = (Object.keys(nextTheaters) as TheaterId[]).sort((a, b) => {
    const ta = nextTheaters[a];
    const tb = nextTheaters[b];
    if (ta.priorityTier !== tb.priorityTier) return ta.priorityTier - tb.priorityTier;
    if (ta.activeFront !== tb.activeFront) return ta.activeFront ? -1 : 1;
    return b.localeCompare(a);
  });

  // Global merchant lift per half-month (in 千吨 units across fleet)
  let remainingSeaLiftKt = Math.round(prevSupply.merchantFleetTons * 0.92 * (0.65 + 0.35 * oilEff));
  let totalSeaDemandKt = 0;
  let routeConvoySunkKt = extraBattleMerchantLossKt;

  const isolatedTheaters: string[] = [];

  for (const tid of orderedIds) {
    const t = nextTheaters[tid];
    const traced = tracedMap[tid];

    if (tid === 'homeland' || tid === 'manchuria') {
      t.isolated = false;
      t.supplyPath = traced.path;
      t.supplyDeliveredKt = Math.min(t.supplyDemandKt, t.hubCapacityKt);
      t.supplyLevel = clamp(
        Math.round((t.supplyDeliveredKt / t.supplyDemandKt) * 100 - (flags.homelandBombing ? 12 : 0)),
        52,
        100
      );
      t.supplyNote =
        tid === 'homeland'
          ? flags.homelandBombing
            ? '本土港口与铁路网遭B-29持续空袭，港口吞吐受损'
            : '帝国工业与船团母港枢纽（直供）'
          : '经南满铁路与关釜航线稳定保障，吞吐充足';
      continue;
    }

    if (!traced.connected) {
      t.isolated = true;
      t.supplyPath = [];
      t.supplyDeliveredKt = t.axisControl >= 25 ? Math.round(t.supplyDemandKt * 0.16) : 0;
      t.supplyLevel = t.axisControl >= 25 ? clamp(Math.round((t.supplyDeliveredKt / t.supplyDemandKt) * 100), 10, 26) : 8;
      t.supplyNote =
        tid === 'vladivostok' && t.axisControl < 15
          ? '苏联远东军港（日苏中立条约对峙区，非皇军兵站网）'
          : t.axisControl < 15
          ? '盟军掌控该战区，皇军无有效有向补给线'
          : '前向补给节点控制不足或航线中断，守军断补孤立！';
      if (t.axisControl >= 22 && tid !== 'australia') {
        isolatedTheaters.push(t.name.split('（')[0].split(' · ')[0]);
      }
      continue;
    }

    t.isolated = false;
    t.supplyPath = traced.path;

    // Check residual capacity along each route leg
    let minLegAvail = t.hubCapacityKt;
    for (const rid of traced.routeIds) {
      const avail = Math.max(0, routeEffectiveCap[rid] - routeUsedKt[rid]);
      minLegAvail = Math.min(minLegAvail, avail);
    }

    let delivered = 0;
    if (traced.landOnly) {
      delivered = Math.min(t.supplyDemandKt, minLegAvail);
      t.supplyNote = `纯陆路运输（需${t.supplyDemandKt}千吨 / 达${delivered}千吨），不受潜艇封锁`;
    } else {
      totalSeaDemandKt += t.supplyDemandKt;
      delivered = Math.min(t.supplyDemandKt, minLegAvail, remainingSeaLiftKt);
      remainingSeaLiftKt = Math.max(0, remainingSeaLiftKt - delivered);

      // Accumulate convoy sinkings specifically on active utilized sea legs
      for (const rid of traced.routeIds) {
        routeUsedKt[rid] += delivered;
        if (uniqueRoutes[rid].kind === 'SEA' && delivered > 0) {
          routeConvoySunkKt += Math.max(1, Math.round(routeInterceptedKt[rid] * 0.25));
        }
      }

      if (traced.airHops > 0) {
        t.supplyNote = `末端空运/高速渗透（海${traced.seaHops}段·空${traced.airHops}段，运抵 ${delivered}/${t.supplyDemandKt} 千吨）`;
      } else {
        const bottleneckNote = minLegAvail < t.supplyDemandKt ? ' · 航线吞吐或港口受限' : '';
        t.supplyNote = `海运需 ${t.supplyDemandKt} 千吨 · 实达 ${delivered} 千吨${bottleneckNote}`;
      }
    }

    if (traced.landOnly) {
      for (const rid of traced.routeIds) {
        routeUsedKt[rid] += delivered;
      }
    }

    t.supplyDeliveredKt = delivered;
    t.supplyLevel = clamp(Math.round((delivered / Math.max(1, t.supplyDemandKt)) * 100), 12, 100);
  }

  // 4. Route telemetry snapshot
  const routeTelemetry: RouteTelemetry[] = Object.values(uniqueRoutes).map((r) => {
    const eff = routeEffectiveCap[r.id] ?? 0;
    const used = routeUsedKt[r.id] ?? 0;
    const fromOk = nextTheaters[r.from].axisControl >= 38;
    const toOk = nextTheaters[r.to].axisControl >= 14;
    return {
      routeId: r.id,
      from: r.from,
      to: r.to,
      kind: r.kind,
      active: fromOk && toOk && used > 0,
      capacityKt: r.capacityKt,
      effectiveCapacityKt: eff,
      interceptedKt: routeInterceptedKt[r.id] ?? 0,
      utilizationPct: eff > 0 ? clamp(Math.round((used / eff) * 100), 0, 100) : 0,
    };
  });

  // 5. Merchant shipping balance (万吨) & required tonnage
  const homelandFactor = flags.homelandBombing ? 0.55 : 1.0;
  const merchantBuiltKt = Math.round((20 + Math.min(24, Math.floor(turn * 0.5))) * homelandFactor * (0.65 + 0.35 * oilEff));
  const merchantFleetTons = clamp(
    Math.round((prevSupply.merchantFleetTons + (merchantBuiltKt - routeConvoySunkKt) / 10) * 10) / 10,
    55,
    720
  );

  const requiredTonnage = clamp(Math.round(totalSeaDemandKt * 1.15 + 85), 180, 640);
  const ratioEff = Math.round((merchantFleetTons / Math.max(180, requiredTonnage)) * 100);
  const supplyEfficiency = clamp(Math.round(ratioEff * (0.75 + 0.25 * oilEff)), 14, 100);

  // 6. Check DEI -> Homeland Return Tanker Link (strictly requires malaya/philippines -> taiwan -> okinawa -> homeland)
  const deiReturnLink =
    nextTheaters.dei.axisControl >= 58 &&
    nextTheaters.taiwan.axisControl >= 45 &&
    nextTheaters.okinawa.axisControl >= 45 &&
    nextTheaters.homeland.axisControl >= 45 &&
    (nextTheaters.malaya.axisControl >= 42 || nextTheaters.philippines.axisControl >= 42);

  const returnBottleneckCap = deiReturnLink
    ? Math.min(
        routeEffectiveCap.r_mal_dei || routeEffectiveCap.r_ph_dei || 0,
        routeEffectiveCap.r_tw_hk || routeEffectiveCap.r_tw_ph || 45,
        routeEffectiveCap.r_oki_tw || 50,
        routeEffectiveCap.r_hl_oki || 50
      )
    : 0;

  const deiOilPumped = deiReturnLink
    ? Math.round(140 * clamp(returnBottleneckCap / 70, 0.25, 1.15) * (supplyEfficiency / 100))
    : 0;
  const domesticSynthetic = flags.homelandBombing ? 12 : 24;
  const fleetFuelBurn =
    56 +
    Math.round(prevSupply.axisCarriersActive * 2.5 + prevSupply.axisBattleshipsActive * 2.0) +
    Math.round(totalSeaDemandKt * 0.08);
  const oilDelta = Math.round(domesticSynthetic + deiOilPumped - fleetFuelBurn);
  const oilStockpile = clamp(prevSupply.oilStockpile + oilDelta, 0, 5200);
  const nextOilEff = computeOilEfficiency(oilStockpile);

  return {
    theaters: nextTheaters,
    supply: {
      merchantFleetTons,
      requiredTonnage,
      supplyEfficiency,
      escortReadiness: prevSupply.escortReadiness,
      oilStockpile,
      oilEfficiency: nextOilEff,
      oilDeltaLastTurn: oilDelta,
      deiConnected: deiReturnLink,
      thaiCooperation: thaiCoop,
      axisCarriersActive: prevSupply.axisCarriersActive,
      axisBattleshipsActive: prevSupply.axisBattleshipsActive,
      alliedCarriersActive: prevSupply.alliedCarriersActive,
      routeTelemetry,
    },
    merchantBuiltKt,
    convoyLossKt: routeConvoySunkKt,
    oilDelta,
    isolatedTheaters,
  };
}

function createTurn1Report(): RealTurnReport {
  const battles: BattleOutcome[] = [
    {
      theaterId: 'hawaii',
      theaterName: '夏威夷（珍珠港）',
      intensity: 'DECISIVE',
      attacker: 'AXIS',
      ijaCasualties: 64,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 5, aircraft: 29 },
      ijnMerchantTonsLost: 0,
      alliedLosses: { carriers: 0, battleships: 4, escorts: 3, aircraft: 188 },
      alliedCasualties: 2403,
      controlDelta: 6,
      summary: '机动部队350余架舰载机奇袭珍珠港，击沉及重创亚利桑那号等战列舰4艘、击毁美机188架；然美航母全部在外未遭击伤，我损舰载机29架。',
    },
    {
      theaterId: 'malaya',
      theaterName: '马来亚 · 新加坡（昭南）',
      intensity: 'DECISIVE',
      attacker: 'AXIS',
      ijaCasualties: 780,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 12 },
      ijnMerchantTonsLost: 8,
      alliedLosses: { carriers: 0, battleships: 2, escorts: 1, aircraft: 48 },
      alliedCasualties: 1950,
      controlDelta: 14,
      summary: '第25军强渡宋卡登陆，第22航空战队于关丹外海击沉英战列舰威尔士亲王号与战巡反击号，击落英机48架。',
    },
    {
      theaterId: 'hongkong',
      theaterName: '香港（九龙·维多利亚港）',
      intensity: 'CAMPAIGN',
      attacker: 'AXIS',
      ijaCasualties: 640,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 6 },
      ijnMerchantTonsLost: 2,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 2, aircraft: 10 },
      alliedCasualties: 1180,
      controlDelta: 22,
      summary: '第23军第38师团突入九龙半岛，攻破醉酒湾英军防线并炮击维多利亚港船坞，准备强渡登陆香港岛。',
    },
    {
      theaterId: 'philippines',
      theaterName: '菲律宾（马尼拉·巴丹）',
      intensity: 'CAMPAIGN',
      attacker: 'AXIS',
      ijaCasualties: 520,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 1, aircraft: 18 },
      ijnMerchantTonsLost: 3,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 2, aircraft: 92 },
      alliedCasualties: 1450,
      controlDelta: 12,
      summary: '台南航空队空袭克拉克机场摧毁大量美远东军B-17轰炸机，第14军在吕宋北岸展开先遣登陆。',
    },
    {
      theaterId: 'wake',
      theaterName: '威克岛（大鸟岛）',
      intensity: 'CAMPAIGN',
      attacker: 'AXIS',
      ijaCasualties: 420,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 2, aircraft: 14 },
      ijnMerchantTonsLost: 4,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 12 },
      alliedCasualties: 140,
      controlDelta: 8,
      summary: '第6水雷战队首波强攻威克岛遭美海兵岸炮反击，驱逐舰疾风、如月沉没，正调遣航母分遣队增援登岛。',
    },
  ];
  return {
    turn: 1,
    dateLabel: '昭和16年(1941)12月上旬',
    historicalContextNote: '史实开战节点：1941年12月7/8日珍珠港奇袭与马来登陆同时打响',
    battles,
    totalIjaCasualties: 2424,
    totalIjnLosses: sumLosses(battles, 'ijn'),
    totalMerchantLost: 17,
    merchantBuilt: 20,
    oilDelta: -48,
    isolatedTheaters: ['拉包尔', '所罗门', '中途岛', '夏威夷'],
    totalAlliedLosses: sumLosses(battles, 'allied'),
    totalAlliedCasualties: 7123,
    strategicSummary: '太平洋战争全面爆发。海空奇袭重创美英战列舰6艘、击毁敌机350架，然南洋油田尚未夺占，帝国重油储备正净消耗中。',
  };
}

function buildRecommendedClaims(
  report: RealTurnReport,
  source: 'NAVY' | 'ARMY' | 'CABINET'
): PublishedClaims {
  const rA = report.totalAlliedLosses;
  const rO = report.totalIjnLosses;

  if (source === 'NAVY') {
    return {
      alliedCarriers: clamp(rA.carriers > 0 ? rA.carriers + 1 : report.turn === 1 ? 0 : 1, 0, 6),
      alliedBattleships: clamp(Math.round(rA.battleships * 1.4) + (report.turn === 1 ? 1 : 0), 0, 8),
      alliedEscorts: clamp(Math.round(Math.max(2, rA.escorts) * 2.1), 0, 20),
      alliedAircraft: clamp(Math.round((Math.max(40, rA.aircraft) * 1.65) / 10) * 10, 0, 600),
      ownCarriers: 0,
      ownBattleships: 0,
      ownEscorts: clamp(Math.floor(rO.escorts * 0.2), 0, 15),
      ownAircraft: clamp(Math.round((rO.aircraft * 0.35) / 5) * 5, 0, 350),
    };
  }
  if (source === 'ARMY') {
    return {
      alliedCarriers: clamp(rA.carriers, 0, 6),
      alliedBattleships: clamp(rA.battleships, 0, 8),
      alliedEscorts: clamp(Math.round(rA.escorts * 1.4), 0, 20),
      alliedAircraft: clamp(Math.round((Math.max(30, rA.aircraft) * 1.35) / 10) * 10, 0, 600),
      ownCarriers: clamp(rO.carriers, 0, 6),
      ownBattleships: clamp(rO.battleships, 0, 6),
      ownEscorts: clamp(Math.round(rO.escorts * 0.4), 0, 15),
      ownAircraft: clamp(Math.round((rO.aircraft * 0.45) / 5) * 5, 0, 350),
    };
  }
  return {
    alliedCarriers: clamp(rA.carriers, 0, 6),
    alliedBattleships: clamp(rA.battleships, 0, 8),
    alliedEscorts: clamp(rA.escorts + (rA.escorts > 0 ? 1 : 0), 0, 20),
    alliedAircraft: clamp(Math.round((rA.aircraft * 1.1) / 10) * 10, 0, 600),
    ownCarriers: clamp(rO.carriers, 0, 6),
    ownBattleships: clamp(rO.battleships, 0, 6),
    ownEscorts: clamp(Math.max(0, Math.round(rO.escorts * 0.8)), 0, 15),
    ownAircraft: clamp(Math.round((rO.aircraft * 0.8) / 5) * 5, 0, 350),
  };
}

function generateDraftsForReport(report: RealTurnReport): CommuniqueDraft[] {
  const topBattle = [...report.battles].sort(
    (a, b) =>
      b.alliedLosses.carriers * 10 +
      b.alliedLosses.battleships * 6 +
      b.alliedLosses.escorts +
      b.alliedCasualties / 500 -
      (a.alliedLosses.carriers * 10 + a.alliedLosses.battleships * 6 + a.alliedLosses.escorts + a.alliedCasualties / 500)
  )[0];
  const groundBattle =
    report.battles.find(
      (b) => b.theaterId !== 'hawaii' && b.theaterId !== 'midway' && b.theaterId !== 'wake'
    ) ?? topBattle;
  const theaterTitle = topBattle ? topBattle.theaterName : '太平洋广域战线';
  const armyTheaterTitle = groundBattle ? groundBattle.theaterName : theaterTitle;
  const axisAdvancing = report.battles.reduce((acc, b) => acc + b.controlDelta, 0) >= 0;

  const navyClaims = buildRecommendedClaims(report, 'NAVY');
  const armyClaims = buildRecommendedClaims(report, 'ARMY');
  const cabinetClaims = buildRecommendedClaims(report, 'CABINET');

  const navyDraft: CommuniqueDraft = {
    id: `navy_${report.turn}`,
    source: 'NAVY',
    sourceLabel: '大本营海军部报道班',
    headline:
      report.turn === 1
        ? '帝国海军奇袭珍珠港与马来海域，击沉击破美英主力舰队'
        : `联合舰队于${theaterTitle}激战，击沉敌航母{{alliedCarriers}}艘、战列舰{{alliedBattleships}}艘`,
    bodyTemplate:
      `无敌联合舰队挟雷霆万钧之威，于${theaterTitle}海空域击沉敌航空母舰{{alliedCarriers}}艘、战列舰{{alliedBattleships}}艘、巡洋及驱逐舰{{alliedEscorts}}艘，击落击毁敌机{{alliedAircraft}}架；我方仅损失航母{{ownCarriers}}艘、战列舰{{ownBattleships}}艘、辅助舰艇{{ownEscorts}}艘及航空机{{ownAircraft}}架。`,
    recommendedClaims: navyClaims,
    armyBias: -4,
    navyBias: 7,
    cabinetBias: -4,
    toneNote: '着重夸大击沉敌大型航母、战列舰与敌机数，极力隐匿我方航母损失与商船破交威胁。',
  };

  const armyDraft: CommuniqueDraft = {
    id: `army_${report.turn}`,
    source: 'ARMY',
    sourceLabel: '大本营陆军部报道班',
    headline: axisAdvancing
      ? `皇军锐师猛进${armyTheaterTitle}，击破敌海陆防线并击毁敌机{{alliedAircraft}}架`
      : `皇军于${armyTheaterTitle}实施战略转进，予敌陆空兵团以痛击`,
    bodyTemplate:
      `帝国陆军精锐部队发扬忠勇武德，在${armyTheaterTitle}连克要隘并协力击沉敌舰{{alliedTotalShips}}艘（含航母{{alliedCarriers}}、战列舰{{alliedBattleships}}）、击落敌机{{alliedAircraft}}架；我军损失舰艇{{ownTotalShips}}艘、航空机{{ownAircraft}}架，官兵士气如虹。`,
    recommendedClaims: armyClaims,
    armyBias: 6,
    navyBias: -4,
    cabinetBias: -2,
    toneNote: '偏向陆军地面战果与航空队击落战绩，对海军海上战损采低调处理。',
  };

  const cabinetDraft: CommuniqueDraft = {
    id: `cabinet_${report.turn}`,
    source: 'CABINET',
    sourceLabel: '内阁情报局 · 稳健统筹稿',
    headline: axisAdvancing
      ? `${report.dateLabel}战况公报：${theaterTitle}战果显著，举国仍需致力船团护卫与增产`
      : `紧急战局公报：${theaterTitle}苦战持续，举国全力巩固海上运输与海空军备`,
    bodyTemplate:
      `陆海两军密切协同，于${theaterTitle}共击沉敌航母{{alliedCarriers}}艘、战列舰{{alliedBattleships}}艘、其余舰艇{{alliedEscorts}}艘，击毁敌机{{alliedAircraft}}架；然美英战力尚强，我军亦损航母{{ownCarriers}}艘、战列舰{{ownBattleships}}艘、护卫舰艇{{ownEscorts}}艘及飞机{{ownAircraft}}架，望国民全力充实护航船团与航空增产。`,
    recommendedClaims: cabinetClaims,
    armyBias: 1,
    navyBias: 1,
    cabinetBias: 6,
    toneNote: '战损贴近内参实数，可保公信力并提升反潜护航戒备度、延缓商船队枯竭。',
  };

  return [navyDraft, armyDraft, cabinetDraft];
}

export function initializeNewGame(): GameState {
  const rawTheaters = createInitialTheaters();
  const figures = createInitialFigures();
  const initialFlags: GameState['flags'] = {
    hongkongFallen: false,
    singaporeFallen: false,
    deiCaptured: false,
    doolittleRaided: false,
    midwayAlerted: false,
    midwayFought: false,
    guadalcanalStarted: false,
    guadalcanalEvacuated: false,
    yamamotoSurvived: null,
    perimeterTightened: false,
    tojoResigned: false,
    homelandBombing: false,
    peaceChannelOpen: false,
    australiaStage: 'AIR_RAID',
    oob1942Reorg: false,
    oob1944Reorg: false,
  };
  const initialSupply: SupplyNetworkState = {
    merchantFleetTons: 630,
    requiredTonnage: 455,
    supplyEfficiency: 100,
    escortReadiness: 46,
    oilStockpile: 4300,
    oilEfficiency: computeOilEfficiency(4300),
    oilDeltaLastTurn: -48,
    deiConnected: false,
    thaiCooperation: 74,
    axisCarriersActive: 10,
    axisBattleshipsActive: 10,
    alliedCarriersActive: 3,
    routeTelemetry: [],
  };

  const net = recalculateSupplyNetwork(rawTheaters, initialSupply, initialFlags, 1, 17, 64, 84);
  const turn1Report = createTurn1Report();
  turn1Report.merchantBuilt = net.merchantBuiltKt;
  turn1Report.oilDelta = net.oilDelta;
  turn1Report.isolatedTheaters = net.isolatedTheaters;
  const drafts = generateDraftsForReport(turn1Report);

  return {
    phase: 'TITLE_MENU',
    turn: 1,
    year: 1941,
    month: 12,
    half: '上旬',
    dateLabel: '昭和16年(1941)12月上旬',
    morale: 76,
    credibility: 84,
    interserviceTrust: 64,
    cabinetRealism: 42,
    supply: net.supply,
    flags: initialFlags,
    theaters: net.theaters,
    figures,
    currentReport: turn1Report,
    currentDrafts: drafts,
    pendingTurningPoint: null,
    archive: [],
    ending: null,
    lastHeadline: '帝国正式对美英宣战，大本营报道部全员进入战时管制体制。',
    lastPublicReaction: '东京街头号外飞舞，国民静候大本营第一份正式战果发表。',
  };
}

export function getRealClaimsBaseline(report: RealTurnReport): PublishedClaims {
  return {
    alliedCarriers: report.totalAlliedLosses.carriers,
    alliedBattleships: report.totalAlliedLosses.battleships,
    alliedEscorts: report.totalAlliedLosses.escorts,
    alliedAircraft: report.totalAlliedLosses.aircraft,
    ownCarriers: report.totalIjnLosses.carriers,
    ownBattleships: report.totalIjnLosses.battleships,
    ownEscorts: report.totalIjnLosses.escorts,
    ownAircraft: report.totalIjnLosses.aircraft,
  };
}

export function renderCommuniqueText(
  report: RealTurnReport,
  draft: CommuniqueDraft,
  claims: PublishedClaims
): {
  headline: string;
  body: string;
  admittedOwnCasualties: number;
  discrepancyScore: number;
} {
  const rA = report.totalAlliedLosses;
  const rO = report.totalIjnLosses;

  const alliedTotalShips = claims.alliedCarriers + claims.alliedBattleships + claims.alliedEscorts;
  const ownTotalShips = claims.ownCarriers + claims.ownBattleships + claims.ownEscorts;

  const alliedExaggeration =
    Math.max(0, claims.alliedCarriers - rA.carriers) * 16 +
    Math.max(0, claims.alliedBattleships - rA.battleships) * 12 +
    Math.max(0, claims.alliedEscorts - rA.escorts) * 3.5 +
    Math.max(0, claims.alliedAircraft - rA.aircraft) * 0.12;

  const ownConcealment =
    Math.max(0, rO.carriers - claims.ownCarriers) * 18 +
    Math.max(0, rO.battleships - claims.ownBattleships) * 14 +
    Math.max(0, rO.escorts - claims.ownEscorts) * 4 +
    Math.max(0, rO.aircraft - claims.ownAircraft) * 0.14;

  const ownRatio =
    rO.carriers + rO.battleships + rO.escorts + rO.aircraft > 0
      ? (ownTotalShips * 20 + claims.ownAircraft) /
        Math.max(1, (rO.carriers + rO.battleships + rO.escorts) * 20 + rO.aircraft)
      : 1;
  const admittedOwnCasualties = Math.round(report.totalIjaCasualties * clamp(ownRatio, 0.08, 1.1));
  const discrepancyScore = Math.round(clamp(alliedExaggeration + ownConcealment, 0, 100));

  const replaceTokens = (str: string) =>
    str
      .replaceAll('{{alliedCarriers}}', String(claims.alliedCarriers))
      .replaceAll('{{alliedBattleships}}', String(claims.alliedBattleships))
      .replaceAll('{{alliedEscorts}}', String(claims.alliedEscorts))
      .replaceAll('{{alliedTotalShips}}', String(alliedTotalShips))
      .replaceAll('{{alliedAircraft}}', String(claims.alliedAircraft))
      .replaceAll('{{ownCarriers}}', String(claims.ownCarriers))
      .replaceAll('{{ownBattleships}}', String(claims.ownBattleships))
      .replaceAll('{{ownEscorts}}', String(claims.ownEscorts))
      .replaceAll('{{ownTotalShips}}', String(ownTotalShips))
      .replaceAll('{{ownAircraft}}', String(claims.ownAircraft));

  return {
    headline: replaceTokens(draft.headline),
    body: replaceTokens(draft.bodyTemplate),
    admittedOwnCasualties,
    discrepancyScore,
  };
}

function applyDynamicHistoricalReorgs(
  theaters: Record<TheaterId, TheaterState>,
  flags: GameState['flags'],
  nextTurn: number
): void {
  // May-Aug 1942 historical formation of 8th Fleet, 17th Army, and 1st Marine Division
  if (nextTurn >= 11 && !flags.oob1942Reorg) {
    flags.oob1942Reorg = true;
    theaters.solomons.japaneseName = '外南洋部队 · 第8舰队战区';
    theaters.solomons.units = [
      {
        id: 'sol_8f',
        name: '外南洋部队（第8舰队 · 第17军）',
        faction: 'IJN',
        unitType: 'FLEET',
        commander: '三川军一 中将 / 百武晴吉 中将',
        strength: 76,
        maxStrength: 100,
        notes: '1942年夏新编第8舰队与第17军进驻拉包尔—肖特兰，争夺所罗门控制权',
      },
      {
        id: 'sol_sopac',
        name: '美南太平洋战区 · 海军陆战第1师',
        faction: 'ALLIES',
        unitType: 'FLEET',
        commander: '戈姆利 / 范德格里夫特',
        strength: 74,
        maxStrength: 100,
        notes: '集结新西兰与斐济筹备反攻所罗门群岛',
      },
    ];
    theaters.rabaul.units[0] = {
      ...theaters.rabaul.units[0],
      name: '第17军 · 东南方面舰队（拉包尔要塞）',
      commander: '百武晴吉 / 草鹿任一 中将',
      notes: '1942年夏整编为西南太平洋攻击核心',
    };
  }

  // Early-Mid 1944 historical formation of 31st Army (Marianas), 32nd Army (Okinawa), and 109th Division (Iwo Jima)
  if (nextTurn >= 54 && !flags.oob1944Reorg) {
    flags.oob1944Reorg = true;
    theaters.marianas.japaneseName = '绝对国防圈中枢 · 第31军';
    theaters.marianas.units[0] = {
      id: 'mar_31a',
      name: '中部太平洋方面舰队 · 第31军',
      faction: 'IJA',
      unitType: 'ARMY',
      commander: '小畑英良 中将 / 南云忠一 中将',
      strength: 82,
      maxStrength: 100,
      notes: '1944年2月紧急编成第31军强化塞班、关岛要塞群',
    };
    theaters.okinawa.japaneseName = '西南诸岛防线 · 第32军';
    theaters.okinawa.units = [
      {
        id: 'oki_32a',
        name: '第32军（第9·第24·第62师团）',
        faction: 'IJA',
        unitType: 'ARMY',
        commander: '牛岛满 中将 / 长勇 少将',
        strength: 86,
        maxStrength: 100,
        notes: '1944年3月整编成立第32军，构筑冲绳南部纵深坑道防线',
      },
      {
        id: 'oki_us',
        name: '美第58快速航母特混舰队',
        faction: 'ALLIES',
        unitType: 'FLEET',
        commander: '米切尔 中将 / 斯普鲁恩斯',
        strength: 88,
        maxStrength: 100,
        notes: '挟庞大埃塞克斯级航母群直逼西南诸岛',
      },
    ];
    theaters.iwo_jima.japaneseName = '小笠原兵团 · 第109师团';
    theaters.iwo_jima.units[0] = {
      id: 'iwo_109d',
      name: '小笠原兵团 · 第109师团（栗林兵团）',
      faction: 'IJA',
      unitType: 'ARMY',
      commander: '栗林忠道 中将',
      strength: 88,
      maxStrength: 100,
      notes: '1944年5月整编组建第109师团，依托折钵山构筑地下坑道要塞',
    };
  }
}

function updateAustraliaTheaterStage(
  theaters: Record<TheaterId, TheaterState>,
  flags: GameState['flags'],
  supplyEfficiency: number,
  nextTurn: number
): void {
  const aus = theaters.australia;
  let stage: AustraliaStage = flags.australiaStage;

  if (nextTurn >= 6 && nextTurn <= 16) {
    // Possible escalation window in early/mid 1942
    if (
      theaters.dei.axisControl >= 72 &&
      theaters.rabaul.axisControl >= 65 &&
      supplyEfficiency >= 72 &&
      flags.midwayAlerted
    ) {
      stage = stage === 'AIR_RAID' ? 'SEA_BLOCKADE' : stage === 'SEA_BLOCKADE' ? 'LANDING_ASSAULT' : stage;
    } else if (stage === 'AIR_RAID' && theaters.dei.axisControl >= 65 && supplyEfficiency >= 66) {
      stage = 'SEA_BLOCKADE';
    }
  } else if (nextTurn >= 20 && aus.axisControl < 45 && stage !== 'OCCUPIED') {
    stage = nextTurn >= 36 ? 'NONE' : 'AIR_RAID';
  }

  if (aus.axisControl >= 60) {
    stage = 'OCCUPIED';
  }

  flags.australiaStage = stage;
  aus.australiaStage = stage;

  const stageTitleMap: Record<AustraliaStage, string> = {
    NONE: '澳洲后方基地（美澳反攻总枢纽）',
    AIR_RAID: '澳洲北岸空袭与封锁阶段',
    SEA_BLOCKADE: '达尔文海域海上封锁阶段',
    LANDING_ASSAULT: '北澳两栖登陆强攻阶段',
    OCCUPIED: '北澳达尔文占领防区（架空展开）',
  };
  aus.japaneseName = stageTitleMap[stage];
  aus.activeFront = stage === 'SEA_BLOCKADE' || stage === 'LANDING_ASSAULT' || (stage === 'AIR_RAID' && nextTurn === 6);
}

function simulateTurnBattles(
  state: GameState,
  nextTurn: number
): {
  theaters: Record<TheaterId, TheaterState>;
  supply: SupplyNetworkState;
  report: RealTurnReport;
  flags: GameState['flags'];
} {
  const cal = turnToCalendar(nextTurn);
  const theaters: Record<TheaterId, TheaterState> = JSON.parse(JSON.stringify(state.theaters));
  const flags = { ...state.flags };
  const battles: BattleOutcome[] = [];

  const interservicePenalty = state.interserviceTrust < 40 ? 0.16 : state.interserviceTrust > 68 ? -0.06 : 0;
  const yamamotoBonus = flags.yamamotoSurvived === true ? 0.12 : flags.yamamotoSurvived === false ? -0.08 : 0;

  // Dynamic historical formation reorganizations (fixes 1941 anachronisms)
  applyDynamicHistoricalReorgs(theaters, flags, nextTurn);

  // Allied industrial carrier & fleet growth curve
  let alliedCarriersActive = state.supply.alliedCarriersActive;
  let axisCarriersActive = state.supply.axisCarriersActive;
  let axisBattleshipsActive = state.supply.axisBattleshipsActive;

  if (nextTurn === 8) alliedCarriersActive += 1;
  if (nextTurn === 14) axisBattleshipsActive = Math.min(12, axisBattleshipsActive + 1); // Musashi enters service
  if (nextTurn >= 30 && nextTurn % 4 === 0) alliedCarriersActive = Math.min(30, alliedCarriersActive + 2); // Essex/Independence wave
  if (nextTurn >= 45 && nextTurn % 6 === 0) axisCarriersActive = Math.min(14, axisCarriersActive + 1); // Taiho/Unryu

  const alliedIndustrialSurge = 1 + Math.max(0, nextTurn - 8) / 55;

  // Deterministic historical front activations
  if (nextTurn === 2 && !flags.hongkongFallen) {
    flags.hongkongFallen = true;
    theaters.hongkong.axisControl = 95;
    theaters.hongkong.activeFront = false;
  }
  if (nextTurn >= 3 && !flags.deiCaptured) theaters.dei.activeFront = true;
  if (nextTurn >= 4 && nextTurn <= 20) theaters.burma.activeFront = true;
  if (nextTurn >= 6) {
    theaters.wake.axisControl = 88;
    theaters.wake.activeFront = false;
  }
  if (nextTurn >= 5 && nextTurn <= 9) {
    theaters.rabaul.activeFront = true;
    theaters.hawaii.activeFront = false;
  }
  if (nextTurn === 7 && !flags.deiCaptured) {
    flags.deiCaptured = true;
    theaters.dei.axisControl = 90;
    theaters.dei.activeFront = false;
  }
  if (nextTurn >= 10 && nextTurn <= 12) theaters.rabaul.activeFront = true; // Coral Sea window
  if (nextTurn >= 11 && nextTurn <= 14) theaters.midway.activeFront = true; // Midway window
  if (nextTurn === 15) theaters.midway.activeFront = false;
  if (nextTurn >= 18 && nextTurn <= 28 && !flags.guadalcanalEvacuated) theaters.solomons.activeFront = true;
  if (nextTurn >= 28 && flags.guadalcanalEvacuated) theaters.solomons.activeFront = false;
  if (nextTurn >= 48) theaters.truk.activeFront = true;
  if (nextTurn >= 52) theaters.marianas.activeFront = true;
  if (nextTurn >= 54) theaters.burma.activeFront = true; // Imphal / Burma counteroffensive
  if (nextTurn >= 66) theaters.philippines.activeFront = true;
  if (nextTurn >= 74) theaters.iwo_jima.activeFront = true;
  if (nextTurn >= 78) theaters.okinawa.activeFront = true;
  if (nextTurn >= 89) {
    // August 1945 Soviet Operation August Storm if war still continues
    theaters.vladivostok.activeFront = true;
    theaters.manchuria.activeFront = true;
  }

  // Update Australia multi-stage readiness
  updateAustraliaTheaterStage(theaters, flags, state.supply.supplyEfficiency, nextTurn);

  // Pre-battle directed capacity logistics pass
  const preNet = recalculateSupplyNetwork(
    theaters,
    {
      ...state.supply,
      axisCarriersActive,
      axisBattleshipsActive,
      alliedCarriersActive,
    },
    flags,
    nextTurn,
    0,
    state.interserviceTrust,
    state.credibility
  );
  const suppliedTheaters = preNet.theaters;
  const oilEff = preNet.supply.oilEfficiency;

  let extraBattleMerchantLossKt = 0;

  // Deterministic active-front & campaign combat resolution (zero random non-front skirmishes)
  (Object.keys(suppliedTheaters) as TheaterId[]).forEach((tid, idx) => {
    const t = suppliedTheaters[tid];
    const noise = seededNoise(nextTurn, idx + 11);

    const axisPhaseBoost = nextTurn <= 11 ? 1.16 : nextTurn <= 22 ? 0.96 : 0.82;
    const supplyMod = t.isolated ? 0.34 : 0.38 + (t.supplyLevel / 100) * 0.66;

    if (tid !== 'homeland' && tid !== 'manchuria' && tid !== 'korea' && tid !== 'vladivostok') {
      t.alliedPower = clamp(
        Math.round(t.alliedPower + (nextTurn > 10 ? 1.15 * alliedIndustrialSurge * (0.65 + noise * 0.45) : -0.4)),
        12,
        118
      );
      t.axisPower = clamp(
        Math.round(
          t.axisPower *
            (t.isolated ? 0.90 : 0.986 + (supplyMod - 0.9) * 0.05) *
            (0.92 + 0.08 * oilEff) *
            (1 + yamamotoBonus * 0.04 - interservicePenalty * 0.04)
        ),
        8,
        100
      );
    }

    // Strict active-front gating (plus steady China frontline attrition every 2 turns)
    const isActiveCampaign =
      t.activeFront ||
      (tid === 'china' && nextTurn % 2 === 0);

    if (!isActiveCampaign) return;

    const isNavalTheater =
      tid !== 'china' &&
      tid !== 'burma' &&
      tid !== 'calcutta' &&
      tid !== 'manchuria' &&
      tid !== 'korea' &&
      tid !== 'vladivostok' &&
      tid !== 'siam';
    const fleetFuelFactor = isNavalTheater ? oilEff : 0.72 + 0.28 * oilEff;

    const effAxis = t.axisPower * supplyMod * fleetFuelFactor * axisPhaseBoost * (1 + yamamotoBonus - interservicePenalty);
    const effAllied = t.alliedPower * (nextTurn <= 10 ? 0.72 : 1.0) * (isNavalTheater ? 0.82 + alliedCarriersActive * 0.025 : 1.0);
    const ratio = effAxis / Math.max(15, effAllied);

    const attacker: 'AXIS' | 'ALLIES' = ratio >= 1.0 ? 'AXIS' : 'ALLIES';
    let controlDelta = clamp(Math.round((ratio - 1.0) * 15 + (noise - 0.5) * 3), -14, 15);
    let intensity: BattleOutcome['intensity'] = Math.abs(controlDelta) >= 8 ? 'CAMPAIGN' : 'SKIRMISH';
    let ijaCasualties = Math.round((460 + effAllied * 22) * (t.isolated ? 1.25 : 1.0) * (0.88 + noise * 0.28));
    let alliedCasualties = Math.round((520 + effAxis * 24) * (0.88 + noise * 0.26));
    const ijnMerchantTonsLost = isNavalTheater
      ? Math.round((4 + Math.max(0, nextTurn - 6) * 0.28) * (1.42 - state.supply.escortReadiness / 115))
      : 0;
    extraBattleMerchantLossKt += ijnMerchantTonsLost;

    // Capital ship loss driven deterministically by real active fleet presence, battle intensity & force ratio
    const canLoseAxisCV = isNavalTheater && axisCarriersActive > 0 && (tid === 'midway' || tid === 'solomons' || tid === 'marianas' || tid === 'philippines' || tid === 'rabaul' || tid === 'truk');
    const canLoseAxisBB = isNavalTheater && axisBattleshipsActive > 0 && ratio < 0.72 && intensity === 'CAMPAIGN' && nextTurn >= 18;
    const canLoseAlliedCV = isNavalTheater && alliedCarriersActive > 0 && ratio >= 1.08 && intensity === 'CAMPAIGN' && nextTurn >= 10;

    let ijnLosses: LossBreakdown = {
      carriers: canLoseAxisCV && ratio < 0.68 && intensity === 'CAMPAIGN' ? 1 : 0,
      battleships: canLoseAxisBB ? 1 : 0,
      escorts: isNavalTheater ? (ratio < 0.92 ? 2 : 1) : 0,
      aircraft: Math.round((14 + effAllied * 0.62) * (1.08 - 0.14 * oilEff)),
    };

    let alliedLosses: LossBreakdown = {
      carriers: canLoseAlliedCV ? 1 : 0,
      battleships: isNavalTheater && ratio > 1.22 && intensity === 'CAMPAIGN' && nextTurn >= 16 ? 1 : 0,
      escorts: isNavalTheater ? (ratio > 1.05 ? 2 : 1) : 0,
      aircraft: Math.round((15 + effAxis * 0.65) * (0.85 + noise * 0.3)),
    };

    // Scripted iconic historical turning-point engagements
    if (tid === 'australia' && nextTurn === 6) {
      intensity = 'CAMPAIGN';
      alliedLosses = { carriers: 0, battleships: 0, escorts: 4, aircraft: 32 };
      ijnLosses = { carriers: 0, battleships: 0, escorts: 0, aircraft: 4 };
      alliedCasualties = 580;
      ijaCasualties = 12;
      controlDelta = 2;
    }

    if (tid === 'malaya' && nextTurn === 6 && !flags.singaporeFallen) {
      flags.singaporeFallen = true;
      t.axisControl = 98;
      controlDelta = 18;
      intensity = 'DECISIVE';
      alliedCasualties = 12800;
      ijaCasualties = 1750;
      alliedLosses = { carriers: 0, battleships: 0, escorts: 3, aircraft: 64 };
      ijnLosses = { carriers: 0, battleships: 0, escorts: 1, aircraft: 18 };
      t.activeFront = false;
    }

    if (tid === 'dei' && nextTurn === 7) {
      intensity = 'DECISIVE';
      alliedLosses = { carriers: 0, battleships: 0, escorts: 5, aircraft: 44 };
      ijnLosses = { carriers: 0, battleships: 0, escorts: 1, aircraft: 16 };
      alliedCasualties = 3400;
      ijaCasualties = 880;
      controlDelta = 12;
      t.axisControl = 90;
    }

    if (tid === 'rabaul' && nextTurn === 11) {
      intensity = 'DECISIVE';
      alliedLosses = { carriers: 1, battleships: 0, escorts: 2, aircraft: 69 };
      ijnLosses = { carriers: 1, battleships: 0, escorts: 1, aircraft: 92 };
      alliedCasualties = 656;
      ijaCasualties = 966;
      controlDelta = 0;
    }

    if (tid === 'midway' && nextTurn === 13 && !flags.midwayFought) {
      flags.midwayFought = true;
      intensity = 'DECISIVE';
      if (flags.midwayAlerted) {
        ijnLosses = { carriers: 1, battleships: 0, escorts: 2, aircraft: 95 };
        alliedLosses = { carriers: 1, battleships: 0, escorts: 2, aircraft: 112 };
        controlDelta = 4;
        ijaCasualties = 1100;
        alliedCasualties = 950;
      } else {
        ijnLosses = { carriers: 4, battleships: 0, escorts: 2, aircraft: 248 };
        alliedLosses = { carriers: 1, battleships: 0, escorts: 1, aircraft: 150 };
        controlDelta = -12;
        ijaCasualties = 3057;
        alliedCasualties = 307;
        t.axisPower = Math.max(25, t.axisPower - 22);
      }
      t.activeFront = false;
    }

    if (tid === 'solomons' && nextTurn === 18 && !flags.guadalcanalStarted) {
      flags.guadalcanalStarted = true;
      intensity = 'DECISIVE';
      controlDelta = -10;
    }

    if (tid === 'marianas' && nextTurn === 62) {
      intensity = 'DECISIVE';
      if (flags.yamamotoSurvived) {
        ijnLosses = { carriers: Math.min(axisCarriersActive, 1), battleships: 0, escorts: 3, aircraft: 180 };
        alliedLosses = { carriers: 1, battleships: 0, escorts: 3, aircraft: 145 };
        controlDelta = -9;
      } else {
        ijnLosses = { carriers: Math.min(axisCarriersActive, 3), battleships: 0, escorts: 4, aircraft: 315 };
        alliedLosses = { carriers: 0, battleships: 0, escorts: 2, aircraft: 90 };
        controlDelta = -18;
      }
    }

    // Deduct sunk capital ships from active pools
    axisCarriersActive = Math.max(0, axisCarriersActive - ijnLosses.carriers);
    axisBattleshipsActive = Math.max(0, axisBattleshipsActive - ijnLosses.battleships);
    alliedCarriersActive = Math.max(1, alliedCarriersActive - alliedLosses.carriers);

    t.axisControl = clamp(t.axisControl + controlDelta, 0, 100);
    t.units.forEach((u) => {
      if (u.faction === 'ALLIES') {
        u.strength = clamp(Math.round(u.strength - alliedCasualties / 900 + alliedIndustrialSurge * 1.1), 15, 100);
      } else {
        u.strength = clamp(
          Math.round(
            u.strength -
              ijaCasualties / 750 -
              ijnLosses.carriers * 14 -
              (t.isolated ? 3.5 : 0) +
              (t.supplyLevel > 75 ? 0.8 : -1.2)
          ),
          10,
          100
        );
      }
    });

    const summary =
      tid === 'australia' && nextTurn === 6
        ? '南云机动部队空袭澳大利亚达尔文港，击沉盟军舰船及运输船4艘、摧毁敌机32架，停留在空袭封锁阶段。'
        : tid === 'malaya' && nextTurn === 6
        ? '山下奉文第25军攻克新加坡要塞，英军帕西瓦尔率部投降，帝国改称昭南岛。'
        : tid === 'dei' && nextTurn === 7
        ? '爪哇海海战击溃盟军ABDA联合舰队，第16军占领爪哇并接管巨港、巴厘巴板油田，返程运油线打通！'
        : tid === 'rabaul' && nextTurn === 11
        ? '珊瑚海爆发航母视距外海战：祥凤沉没、翔鹤重伤，美航母列克星敦号亦遭击沉。'
        : tid === 'midway' && nextTurn === 13
        ? flags.midwayAlerted
          ? '因事前侦察戒备严密，南云机动部队仅损航母1艘、飞机95架，重创美约克城号后有序撤离。'
          : '机动部队换弹瞬间遭美机突袭，赤城、加贺、苍龙、飞龙四艘航母及248架舰载机沉毁！'
        : t.isolated
        ? `${t.name}有向补给线已断绝，守军在断粮缺弹困境下苦苦支撑！`
        : controlDelta >= 4
        ? `${t.name}我军推进顺利，击毁敌机${alliedLosses.aircraft}架，吞吐保障率 ${t.supplyLevel}%。`
        : controlDelta <= -4
        ? `${t.name}遭盟军猛烈反扑，我军损失舰艇${ijnLosses.carriers + ijnLosses.battleships + ijnLosses.escorts}艘、航空机${ijnLosses.aircraft}架。`
        : `${t.name}双方陷入海空拉锯消耗战，燃油效率(${Math.round(oilEff * 100)}%)与航道争夺激烈。`;

    battles.push({
      theaterId: tid,
      theaterName: t.name,
      intensity,
      attacker,
      ijaCasualties,
      ijnLosses,
      ijnMerchantTonsLost,
      alliedLosses,
      alliedCasualties,
      controlDelta,
      summary,
    });
  });

  if (nextTurn === 10 && !flags.doolittleRaided) {
    flags.doolittleRaided = true;
    battles.unshift({
      theaterId: 'homeland',
      theaterName: '日本本土（东京·横滨）',
      intensity: 'CAMPAIGN',
      attacker: 'ALLIES',
      ijaCasualties: 363,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 4 },
      ijnMerchantTonsLost: 0,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 16 },
      alliedCasualties: 80,
      controlDelta: 0,
      summary: '美军16架B-25轰炸机奇袭东京与横滨！帝都防空神话说破。',
    });
  } else if (nextTurn >= 72 && nextTurn % 2 === 0) {
    flags.homelandBombing = true;
    extraBattleMerchantLossKt += 26;
    battles.unshift({
      theaterId: 'homeland',
      theaterName: '日本本土（东京·大阪）',
      intensity: 'CAMPAIGN',
      attacker: 'ALLIES',
      ijaCasualties: 4200 + (nextTurn - 72) * 320,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 1, aircraft: 38 },
      ijnMerchantTonsLost: 26,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 14 },
      alliedCasualties: 110,
      controlDelta: 0,
      summary: '美军B-29轰炸机群大举空袭东京与阪神工业区，造船厂与炼油吞吐受损严重。',
    });
  }

  if (battles.length === 0) {
    battles.push({
      theaterId: 'china',
      theaterName: '中国战区（南京·汉口）',
      intensity: 'SKIRMISH',
      attacker: 'AXIS',
      ijaCasualties: 780,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 5 },
      ijnMerchantTonsLost: 0,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 7 },
      alliedCasualties: 1050,
      controlDelta: 1,
      summary: '华中与华北派遣军依托南满铁路维持整备与治安扫荡，战线总体维持胶着。',
    });
  }

  // Final post-battle logistics pass incorporating sunken hulls, active fleet burn, and updated control
  const postNet = recalculateSupplyNetwork(
    suppliedTheaters,
    {
      ...state.supply,
      axisCarriersActive,
      axisBattleshipsActive,
      alliedCarriersActive,
    },
    flags,
    nextTurn,
    extraBattleMerchantLossKt,
    state.interserviceTrust,
    state.credibility
  );

  const totalIjaCasualties = battles.reduce((s, b) => s + b.ijaCasualties, 0);
  const totalIjnLosses = sumLosses(battles, 'ijn');
  const totalMerchantLost = postNet.convoyLossKt;
  const totalAlliedLosses = sumLosses(battles, 'allied');
  const totalAlliedCasualties = battles.reduce((s, b) => s + b.alliedCasualties, 0);

  const strategicSummary =
    totalIjnLosses.carriers >= 2
      ? `本半月发生决定性海空悲剧：联合舰队损失主力航母 ${totalIjnLosses.carriers} 艘、航空机 ${totalIjnLosses.aircraft} 架，主力机动力量遭不可逆重创。`
      : postNet.supply.oilEfficiency < 0.72
      ? `帝国重油库存降至 ${postNet.supply.oilStockpile} 万桶（燃油战备效率 ${Math.round(postNet.supply.oilEfficiency * 100)}%），舰队出击与远洋护航全面受掣！`
      : totalMerchantLost >= 38
      ? `各海运航道破交恶化，半月损失商船约 ${totalMerchantLost} 千吨（新造 ${postNet.merchantBuiltKt} 千吨），海运保障率 ${postNet.supply.supplyEfficiency}%。`
      : battles[0].summary;

  return {
    theaters: postNet.theaters,
    supply: postNet.supply,
    flags,
    report: {
      turn: nextTurn,
      dateLabel: cal.dateLabel,
      battles, // Full un-truncated list so UI totals and theater breakdown match 100%
      totalIjaCasualties,
      totalIjnLosses,
      totalMerchantLost,
      merchantBuilt: postNet.merchantBuiltKt,
      oilDelta: postNet.oilDelta,
      isolatedTheaters: postNet.isolatedTheaters,
      totalAlliedLosses,
      totalAlliedCasualties,
      strategicSummary,
    },
  };
}

function evaluateTurningPoint(state: GameState, publishedTurn: number): TurningPointEvent | null {
  if (publishedTurn === 2) {
    return {
      id: 'tp_hongkong',
      dateLabel: '昭和16年(1941)12月下旬',
      historicalDateNote: '史实发生：1941年12月25日（黑色圣诞节）',
      title: '必然节点 · 香港“黑色圣诞”陷落',
      category: 'MANDATORY',
      diverged: false,
      summary: '驻港英军及加拿大援军在孤立无援下向第23军酒井隆中将投降。帝国夺占维多利亚港船坞与华南出海口。',
      politicalCause: '开战首月华南速决战告捷，南中国海运输枢纽初步打通。',
      choices: [
        {
          id: 'hk_triumph',
          label: '宣称“东亚百年英帝殖民威信一夕扫地”',
          description: '民间士气提升(+6)，但内阁轻视华南港口修船与防空整备(务实-3)。',
          sealTag: '祝捷号外',
        },
        {
          id: 'hk_logistics',
          label: '祝捷同时强调“整修九龙船坞、充实南方船团中继”',
          description: '提升护航与海运戒备度(+4)及内阁务实度(+4)，士气稳增(+2)。',
          sealTag: '兵站优先',
        },
      ],
    };
  }

  if (publishedTurn === 5) {
    return {
      id: 'tp_singapore',
      dateLabel: '昭和17年(1942)2月下旬',
      historicalDateNote: '史实发生：1942年2月15日（新加坡英军投降）',
      title: '必然节点 · 新加坡（昭南）陷落与战局亢奋',
      category: 'MANDATORY',
      diverged: false,
      summary: '马来战役大获全胜，十余万英澳守军投降。大本营与宫廷陷入空前乐观，军部考虑趁势扩充南太平洋战线。',
      politicalCause: '开战初期南方攻略顺利推进，陆军声望达到顶峰。',
      choices: [
        {
          id: 'singapore_triumph',
          label: '大肆宣扬“东亚百年决胜已定”',
          description: '国民士气暴涨(+10)，但内阁与海军产生轻敌傲慢(务实-8, 护航戒备-4)。',
          sealTag: '全土祝捷',
        },
        {
          id: 'singapore_sober',
          label: '祝捷之余提示“长期持久战与护航保交方始”',
          description: '士气稳步上升(+5)，保留内阁务实度(+6)、公信力(+4)与护航戒备(+4)。',
          sealTag: '慎重戒备',
        },
      ],
    };
  }

  if (publishedTurn === 7) {
    return {
      id: 'tp_dei_oil',
      dateLabel: '昭和17年(1942)3月下旬',
      historicalDateNote: '史实发生：1942年2月27日—3月9日（爪哇海海战及荷印投降）',
      title: '必然节点 · 爪哇海海战与南洋油田接管',
      category: 'MANDATORY',
      diverged: false,
      summary: '盟军ABDA舰队在爪哇海覆灭，兰印总督投降。巨港与巴厘巴板炼油设施（石油+320万桶前景）落入帝国手中，但美军潜艇已开始在马六甲与南海伏击油轮。',
      politicalCause: '帝国开战核心目标“南方资源圈”基本夺占，海上运输战随之揭幕。',
      choices: [
        {
          id: 'dei_complacent',
          label: '高奏凯歌宣布“帝国大东亚石油资源从此自给无忧”',
          description: '士气(+8)大振，但全民与海军轻视油轮防潜护卫(护航戒备-6, 务实-6)。',
          sealTag: '资源凯歌',
        },
        {
          id: 'dei_escort_focus',
          label: '附注内参警示“南洋油路万里，急需扩编海防舰护航”',
          description: '石油抢修加紧(+280万桶)且护航戒备大增(+8)，内阁务实度(+6)。',
          sealTag: '护航油路',
        },
      ],
    };
  }

  if (publishedTurn === 10) {
    return {
      id: 'tp_doolittle',
      dateLabel: '昭和17年(1942)4月下旬',
      historicalDateNote: '史实发生：1942年4月18日（杜立特空袭东京）',
      title: '必然节点 · 杜立特B-25机群奇袭东京',
      category: 'MANDATORY',
      diverged: false,
      summary: '美军航母大黄蜂号逼近本土外海起飞轰炸机空袭东京、横滨。伤亡虽不大，却令军部颜面尽失，并急于向中太平洋推进以消除本土威胁。',
      politicalCause: '帝都首次遭敌机轰炸，打破“绝对不败”本土防空神话。',
      choices: [
        {
          id: 'doolittle_deny',
          label: '严格淡化空袭实情，称“敌机仓皇窜逃并遭击落九架”',
          description: '暂压恐慌，但坊间目击者众多导致公信力(-4)与内阁务实(-3)受损。',
          sealTag: '淡化处理',
        },
        {
          id: 'doolittle_alert',
          label: '承认帝都遭轻度空袭，借机敦促全国加强防空与海军警戒',
          description: '士气微跌(-4)，但换得护航与防空戒备(+5)及内阁务实度(+5)。',
          sealTag: '警钟长鸣',
        },
      ],
    };
  }

  if (publishedTurn === 11) {
    return {
      id: 'tp_coral_sea',
      dateLabel: '昭和17年(1942)5月上旬',
      historicalDateNote: '史实发生：1942年5月4日—8日（珊瑚海海战）',
      title: '必然节点 · 珊瑚海海战与首艘航母沉没',
      category: 'MANDATORY',
      diverged: false,
      summary: '轻航母祥凤号沉没、翔鹤号重伤、瑞鹤号航空队残缺，美军亦损列克星敦号。莫尔兹比港海上攻略被迫取消，这是皇军开战以来首次海上受挫。',
      politicalCause: '南太平洋制空圈扩张触及美澳反击铁壁。',
      choices: [
        {
          id: 'coral_hype',
          label: '全力夸大为“击沉美萨拉托加级航母二艘、战舰一艘”大捷',
          description: '维持战前狂热(士气+6)，却直接误导后续中途岛战前敌情判断(务实-6, 公信-6)。',
          sealTag: '粉饰首挫',
        },
        {
          id: 'coral_sober',
          label: '宣布攻略战暂缓并承认我方航母受创',
          description: '公信力(+4)、内阁务实(+5)与陆海互信(+3)显著提升，为中途岛预警蓄力！',
          sealTag: '审慎实报',
        },
      ],
    };
  }

  if (publishedTurn === 12) {
    const canAlert = state.cabinetRealism >= 44 && state.interserviceTrust >= 52;
    return {
      id: 'tp_midway_prep',
      dateLabel: '昭和17年(1942)5月下旬',
      historicalDateNote: '史实发生：1942年6月4日—7日（中途岛海战前夕决策窗口）',
      title: canAlert ? '历史分歧 · 中途岛作战密电警报采纳' : '历史轨迹 · 联合舰队盲目轻进中途岛',
      category: 'DIVERGENCE',
      diverged: canAlert,
      summary: canAlert
        ? '因前期报道部未过度粉饰珊瑚海损耗，军令部与联合舰队参谋正视“美军尚有航母活动及密码疑虑”，临时加派重巡水上机双层侦察并保持甲板直卫战斗机。'
        : '连月“无敌大捷”的舆论狂热麻痹了军部与机动部队幕僚。军令部断定美航母已在珊瑚海全灭，南云舰队轻装直扑中途岛。',
      politicalCause: canAlert
        ? `内阁务实度(${state.cabinetRealism})与陆海军互信(${state.interserviceTrust})达标，戒备建议得以传入大本营御前检讨会。`
        : `内阁务实度(${state.cabinetRealism})或陆海互信(${state.interserviceTrust})不足，理性预警被“必胜信念”压倒。`,
      choices: [
        {
          id: 'midway_ack',
          label: canAlert ? '下达“严密索敌、戒骄戒躁”内训通令' : '配合海军部发表“西太平洋已无美舰”壮行辞',
          description: canAlert
            ? '下一回合中途岛海战中，日军将大幅避免四航母全灭之灾难。'
            : '历史将按原轨推进：南云舰队将在毫无防备下迎战美军埋伏。',
          sealTag: canAlert ? '历史改写' : '按史演进',
        },
      ],
    };
  }

  if (publishedTurn === 18) {
    return {
      id: 'tp_guadalcanal_landing',
      dateLabel: '昭和17年(1942)8月下旬',
      historicalDateNote: '史实发生：1942年8月7日（美军登陆瓜达尔卡纳尔）',
      title: '必然节点 · 瓜岛美军登陆与“鼠输送”困局',
      category: 'MANDATORY',
      diverged: false,
      summary: '美海军陆战第1师突袭夺取瓜达尔卡纳尔岛机场。日军白天丧失制空权，被迫动用驱逐舰实施夜间“东京快车”补给，商船与护卫舰损耗陡增。',
      politicalCause: '西南太平洋由进攻转为惨烈的海空补给消耗战。',
      choices: [
        {
          id: 'guad_conceal',
          label: '严格封锁瓜岛失利消息，称“南太平洋战略态势稳固”',
          description: '暂保士气(+3)，但海军驱逐舰大量改作运输，护航戒备度再遭削弱(-5, 公信-5)。',
          sealTag: '隐匿消耗',
        },
        {
          id: 'guad_warn',
          label: '通告内阁与军部“外南洋兵站吃紧，须统筹商船征用”',
          description: '内阁务实度(+6)与护航戒备度(+5)抬升，为后续提前撤退创造政治条件。',
          sealTag: '兵站示警',
        },
      ],
    };
  }

  if (publishedTurn === 24) {
    const canEvacuate = state.interserviceTrust >= 50 && state.cabinetRealism >= 48;
    return {
      id: 'tp_guadalcanal_evac',
      dateLabel: '昭和17年(1942)11月下旬',
      historicalDateNote: '史实对照：1942年11月船团争执（史实拖延至1943年2月方撤退）',
      title: canEvacuate ? '历史分歧 · 陆海协同决定果断撤出瓜岛' : '历史消耗 · 陆海军互怼抢船，强行增援瓜岛',
      category: 'DIVERGENCE',
      diverged: canEvacuate,
      summary: canEvacuate
        ? '在相对清醒的内阁与陆海协作下，参谋本部比史实提前两月放弃瓜岛无底洞！第17军残部有序撤回拉包尔，帝国宝贵的远洋货轮与石油免遭血腥屠戮。'
        : '陆军指责海军无法护航，海军指责陆军盲目增兵，双方为“征发民间商船万吨数”爆发激烈冲突。大批运输船在铁底湾化为焦炭（商船-35万吨）。',
      politicalCause: canEvacuate
        ? `陆海互信(${state.interserviceTrust})与内阁务实(${state.cabinetRealism})促成御前及时止损。`
        : '陆海裂痕与虚报风气令撤退提案被斥为“畏敌”，继续投入船舶填坑。',
      choices: [
        {
          id: 'guad_evac_ack',
          label: canEvacuate ? '以“达成消耗敌军目标，战略转进新防线”定调撤离' : '配合“决战所罗门”口径强征民间船团',
          description: canEvacuate
            ? '保存商船队(+35万吨)与护航戒备(+6)，拉包尔补给压力大减！'
            : '商船队锐减(-35万吨)，护航戒备下降(-4)，外南洋陷入补给枯竭。',
          sealTag: canEvacuate ? '及时止损' : '船团惨损',
        },
      ],
    };
  }

  if (publishedTurn === 33) {
    const survives = state.credibility >= 52 && state.interserviceTrust >= 48 && state.cabinetRealism >= 48;
    return {
      id: 'tp_yamamoto',
      dateLabel: '昭和18年(1943)4月下旬',
      historicalDateNote: '史实发生：1943年4月18日（海军甲事件·布干维尔上空）',
      title: survives ? '关键转折 · 海军甲事件警报：山本长官取消前线视察' : '历史悲剧 · 布干维尔上空“海军甲事件”',
      category: 'DIVERGENCE',
      diverged: survives,
      summary: survives
        ? '由于大本营报道长期保持基本信度且陆海军协作尚稳，联合舰队通讯保安官的密电疑虑获海军大臣岛田重视！参谋长宇垣缠紧急劝阻成功，山本五十六改留特鲁克统筹全局，躲过美军P-38猎杀伏击。'
        : '长期虚假宣传制造了“所罗门美航空队已瘫痪”的致命幻觉。山本五十六坚持按明码电报日程乘一式陆攻赴布干维尔前线视察，于巴拉勒上空遭美军第339战斗机中队伏击坠毁身亡！',
      politicalCause: survives
        ? `公信力(${state.credibility})、陆海互信(${state.interserviceTrust})与内阁务实(${state.cabinetRealism})均达安全线，制止了盲目冒险。`
        : `长期虚报导致决策层与基层对敌航空战力误判（公信力${state.credibility} / 互信${state.interserviceTrust} / 务实${state.cabinetRealism}）。`,
      choices: survives
        ? [
            {
              id: 'yamamoto_alive_quiet',
              label: '严格封锁未遂伏击消息，发布联合舰队整训公报',
              description: '山本五十六继续统帅联合舰队，后续马里亚纳与莱特湾战局指挥效率显著提升。',
              sealTag: '转折存续',
            },
          ]
        : [
            {
              id: 'yamamoto_hide',
              label: '暂缓发丧一月，秘而不宣直至遗骨归国',
              description: '暂时稳住本月士气，但海军基层愤怒积压，公信力将大幅受挫(-10)。',
              sealTag: '秘丧延期',
            },
            {
              id: 'yamamoto_state_funeral',
              label: '即刻发表“山本元帅壮烈战死”国葬公报',
              description: '震动朝野，民间士气受挫(-9)，但坦诚哀兵之态赢得海军重臣尊重(互信+6, 务实+8)。',
              sealTag: '国葬实报',
            },
          ],
    };
  }

  if (publishedTurn === 40) {
    return {
      id: 'tp_attu_gyokusai',
      dateLabel: '昭和18年(1943)8月上旬',
      historicalDateNote: '史实对照：1943年5月29日阿图岛战败发表（首次正式使用“玉碎”）',
      title: '必然节点 · 阿图岛“玉碎”报道定调',
      category: 'MANDATORY',
      diverged: false,
      summary: '北太平洋阿图岛守军2600余名在断绝补给后全员战死。报道部面临选择：启用悲壮的“玉碎”辞藻掩盖绝望，还是坦承断补危机。',
      politicalCause: '海外孤岛首次整建制覆灭，“转进”已难圆其说。',
      choices: [
        {
          id: 'attu_gyokusai_word',
          label: '首创“山崎部队全员玉碎”大本营发表词，感召一亿国民',
          description: '激发出狂热悲情士气(+5)，但“玉碎美学”进一步削弱内阁务实判断(-5)。',
          sealTag: '玉碎悲歌',
        },
        {
          id: 'attu_honest_loss',
          label: '使用“孤立断补、全员战死”写实通报，呼吁警惕跳岛战术',
          description: '士气波动(-4)，换取公信力(+5)与内阁对孤岛补给危机的清醒(+6)。',
          sealTag: '警醒实录',
        },
      ],
    };
  }

  if (publishedTurn === 48) {
    const canTighten = state.cabinetRealism >= 50 || state.supply.escortReadiness >= 55;
    return {
      id: 'tp_absolute_perimeter',
      dateLabel: '昭和18年(1943)12月上旬',
      historicalDateNote: '史实对照：1943年9月30日御前会议“绝对国防圈”与11月海上护卫总司令部设制',
      title: canTighten ? '历史分歧 · 果断收缩绝对国防圈、保卫船团' : '战略僵化 · 执意死守外南洋各孤岛',
      category: 'DIVERGENCE',
      diverged: canTighten,
      summary: canTighten
        ? '鉴于美潜艇破交日趋致命，大本营决定从所罗门、新几内亚前端有计划收缩至“马里亚纳—加罗林—西爪哇”核心圈，大幅裁撤远洋冗余航线并新设海上护卫总司令部！'
        : '面对重臣缩减防线吁请，强硬派高呼“寸土不让”，大批守备师团与油轮继续耗死在漫长外围航线上。',
      politicalCause: canTighten
        ? `内阁务实(${state.cabinetRealism})与护航戒备(${state.supply.escortReadiness}%)足以压倒面子主义。`
        : '军政高层害怕“收缩防线”戳破既往大捷谎言，坐视船团持续流血。',
      choices: [
        {
          id: 'perimeter_ack',
          label: canTighten ? '发表“重点巩固内南洋要塞圈”整备公报' : '继续高呼“南洋前哨寸步不退”',
          description: canTighten
            ? '大幅降低海外船团吨位需求，提升护航戒备(+8)并加强马里亚纳与特鲁克防御！'
            : '护航戒备(-5)与陆海互信(-5)继续下滑，运输船队面临崩溃。',
          sealTag: canTighten ? '防线收缩' : '兵力分散',
        },
      ],
    };
  }

  if (publishedTurn === 53) {
    return {
      id: 'tp_truk_hailstone',
      dateLabel: '昭和19年(1944)2月下旬',
      historicalDateNote: '史实发生：1944年2月17日—18日（冰雹行动空袭特鲁克）',
      title: '必然节点 · 特鲁克“冰雹行动”泊地惨案',
      category: 'MANDATORY',
      diverged: false,
      summary: '美军第58特混舰队突袭“东方直布罗陀”特鲁克环礁！逾30艘商船与急需的舰队油轮被击沉（商船-25万吨，石油-240万桶），联合舰队丧失前哨锚地。',
      politicalCause: '美军快速航母群已具备纵深猎杀内南洋基地的实力。',
      choices: [
        {
          id: 'truk_blackout',
          label: '严格封锁特鲁克泊地遭袭实况，称“敌特混部队遭击退”',
          description: '公信力(-6)与务实(-4)受挫，前线油料短缺却无人过问。',
          sealTag: '严密封锁',
        },
        {
          id: 'truk_escort_emergency',
          label: '向枢密院与各军紧急示警“内南洋海运危殆”，全速扩建海防舰',
          description: '士气受惊(-4)，但换来护航戒备(+9)与内阁务实(+6)的宝贵跃升！',
          sealTag: '紧急护航',
        },
      ],
    };
  }

  if (publishedTurn === 58) {
    return {
      id: 'tp_ichigo_imphal',
      dateLabel: '昭和19年(1944)5月上旬',
      historicalDateNote: '史实对照：1944年3月—7月（一号作战开启与英帕尔惨败并发）',
      title: '必然节点 · 大陆打通（一号作战）与英帕尔惨败',
      category: 'MANDATORY',
      diverged: false,
      summary: '支那派遣军在华中击退国军推进平汉粤汉线，但同期缅甸第15军牟田口部在英帕尔因彻底断粮暴雨惨败，“白骨街道”惨不忍睹。',
      politicalCause: '帝国陆军在东亚大陆与印缅边境呈现截然相反的战果与后勤灾难。',
      choices: [
        {
          id: 'ichigo_mask',
          label: '通篇渲染“大陆交通线打通大捷”，对英帕尔只字不提',
          description: '拉升士气(+5)，但抹杀缅甸惨痛教训（公信-5, 陆海互信-4）。',
          sealTag: '掩过饰非',
        },
        {
          id: 'ichigo_balance',
          label: '报导大陆推进的同时承认印缅战线受阻、兵站断绝',
          description: '公信力(+4)、互信(+4)与内阁务实(+5)同步回暖。',
          sealTag: '兼报实情',
        },
      ],
    };
  }

  if (publishedTurn === 63) {
    const peacefulShift = state.cabinetRealism >= 56;
    return {
      id: 'tp_tojo_crisis',
      dateLabel: '昭和19年(1944)7月下旬',
      historicalDateNote: '史实发生：1944年7月18日—22日（塞班失守与东条内阁总辞职）',
      title: peacefulShift ? '关键转折 · 东条内阁总辞职与重臣主和台头' : '政局紧缩 · 东条强权改组与“一亿玉碎”总动员',
      category: 'DIVERGENCE',
      diverged: peacefulShift,
      summary: peacefulShift
        ? '绝对国防圈塞班岛失守后，内大臣木户幸一与米内光政、重光葵依托真实内参迫使东条英机内阁总辞职！小矶—米内联合内阁上台，开始秘密试探外交停战渠道。'
        : '面对马里亚纳危机，东条英机强行兼任参谋总长并压制重臣异议，宣布全面实施本土决战与国民义勇动员体制。',
      politicalCause: peacefulShift
        ? `内阁务实度(${state.cabinetRealism})足够高，主和派掌握了东条战报欺瞒的实据。`
        : `内阁务实度(${state.cabinetRealism})偏低，主战强硬派仍牢牢绑架国政。`,
      choices: [
        {
          id: peacefulShift ? 'cabinet_peace_probe' : 'cabinet_total_war',
          label: peacefulShift ? '配合新内阁逐步降调狂热宣传，释放现实信号' : '全版刊发“一亿玉碎、决战本土”动员号外',
          description: peacefulShift
            ? '开启“早期有条件终战谈判”路线可能。'
            : '短期强拉士气(+7)，但公信力与帝国体面进一步滑向无底深渊。',
          sealTag: peacefulShift ? '倒阁成功' : '决战动员',
        },
      ],
    };
  }

  if (publishedTurn === 70) {
    return {
      id: 'tp_leyte_gulf',
      dateLabel: '昭和19年(1944)11月上旬',
      historicalDateNote: '史实发生：1944年10月12日—26日（台湾冲航空战虚报与莱特湾海战）',
      title: '必然节点 · 莱特湾大海战与“神风特攻”初现',
      category: 'MANDATORY',
      diverged: false,
      summary: '联合舰队在莱特湾几近全军覆没，南洋至本土的最后一条油路濒临彻底断绝（石油-220万桶）；同期神风特别攻击队首次出击，军部正狂热炒作“台湾冲航空战十一艘美航母沉没”。',
      politicalCause: '海上决战主力丧失，南洋石油运输进入垂死挣扎。',
      choices: [
        {
          id: 'leyte_taiwan_lie',
          label: '照登海军部“台湾冲大捷击沉敌航母十一艘、神风必胜”号外',
          description: '令东京街头最后一次狂欢(士气+8)，然虚假战果彻底窒息冷静评估(公信-12, 务实-8)。',
          sealTag: '台湾冲神话',
        },
        {
          id: 'leyte_sober_crisis',
          label: '压低台湾冲虚报数字，强调菲岛决战与油路危殆之严重性',
          description: '沉重打击民间乐观幻想(士气-6)，但守住公信底线(+7)与内阁清醒(+8)。',
          sealTag: '直面危局',
        },
      ],
    };
  }

  if (publishedTurn === 76) {
    const canHeed = state.cabinetRealism >= 62 && state.credibility >= 40;
    return {
      id: 'tp_konoe_memorial',
      dateLabel: '昭和20年(1945)2月上旬',
      historicalDateNote: '史实发生：1945年2月14日（近卫文麿呈递《近卫上奏文》）',
      title: canHeed ? '历史分歧 · 近卫上奏获重臣联署，秘密停战试探加速' : '强硬封杀 · 近卫上奏遭陆军宪兵严密监控',
      category: 'DIVERGENCE',
      diverged: canHeed,
      summary: canHeed
        ? '硫磺岛血战与B-29夜袭之际，前首相近卫文麿呈递《近卫上奏文》直言败局已定。因内阁重臣手握真实档案，木户与米内成功开启外交试探窗口！'
        : '近卫文麿奏言战争已败且须防赤化，却被军部主战派斥为“败战主义”，本土决战宣传机器继续全速空转。',
      politicalCause: canHeed
        ? `内阁务实(${state.cabinetRealism})与公信基础(${state.credibility})支撑重臣在宫中形成停战共识。`
        : '主战派对真实战损仍维持舆论遮蔽，和平声音无法上达天听。',
      choices: [
        {
          id: 'konoe_ack',
          label: canHeed ? '配合宫廷审慎口径，逐步停止虚妄“大捷”宣传' : '继续刊印“本土决战必胜”动员社论',
          description: canHeed
            ? '正式开启外交密约渠道(务实+8)，若稳住西南诸岛防线有望避免终极惨剧。'
            : '短期强保士气(+4)，公信与理性持续枯竭(-6)。',
          sealTag: canHeed ? '上奏生机' : '玉碎滑坡',
        },
      ],
    };
  }

  return null;
}

function checkEndingCondition(state: GameState): GameState['ending'] | null {
  if (state.credibility <= 10 && state.turn >= 20) {
    return {
      id: 'ending_credibility_collapse',
      title: '档案终局 · 谎言破产与少壮派兵变',
      subtitle: `${state.dateLabel} · 大本营发表全面失信`,
      verdict: '连篇累牍的“转进”与虚妄击沉航母战舰数终于在空袭警报与阵亡通知书的夹击下彻底崩塌。民众在街头撕毁报纸，陆军少壮派军官借“清君侧”之名查封报道部，帝国舆论机器在战败前夜先行解体。',
      historicalComparison: '史实中大本营发表一直维持至1945年8月，但您在执掌期间过度透支公信力，使政权合法性提前崩溃。',
    };
  }

  if (
    state.turn >= 74 &&
    state.flags.tojoResigned &&
    state.cabinetRealism >= 68 &&
    state.credibility >= 45 &&
    (state.flags.yamamotoSurvived || state.theaters.okinawa.axisControl >= 45)
  ) {
    return {
      id: 'ending_early_peace',
      title: '历史分歧 · 停战密约与体面终局',
      subtitle: `${state.dateLabel} · 经由瑞士与中立国渠道达成停战`,
      verdict: '由于您在大本营报道部长期克制盲目粉饰，保留了内阁重臣（木户、米内、重光）对真实战局与海上补给崩溃的清醒判断。在东条下野、本土日渐濒临毁灭之前，政府成功通过外交渠道接受波茨坦调整条件，避免了冲绳惨烈玉碎与原爆悲剧。',
      historicalComparison: '与史实1945年8月惨烈终战相比，帝国提前数月以相对克制的代价停止了无谓消耗。',
    };
  }

  if (state.turn >= 90 || (state.theaters.okinawa.axisControl <= 5 && state.turn >= 84)) {
    if (state.flags.yamamotoSurvived) {
      return {
        id: 'ending_yamamoto_stalemate',
        title: '历史分歧 · 耗尽血脉后的有条件终战',
        subtitle: `${state.dateLabel} · 联合舰队残部保全与帝国降伏`,
        verdict: '山本五十六在1943年侥幸存活，使联合舰队在马里亚纳与西南诸岛保留了更严谨的战术克制，拖延了美军推进节奏。但南洋油路断绝与商船队枯竭终究无法仅靠战术或宣传弥补，帝国最终仍在绝对物资枯竭中走向终战。',
        historicalComparison: '关键人物山本五十六幸存延缓了海军崩盘，但战局底线仍由太平洋工业产能与海运补给决定。',
      };
    }
    return {
      id: 'ending_historical_surrender',
      title: '史实终局 · 玉音放送与大本营解散',
      subtitle: `${state.dateLabel} · 太平洋战争落幕`,
      verdict: '从珍珠港的狂热号外到本土焦土上的终战诏书，大本营发表记录了帝国从巅峰幻梦坠入残酷现实的全过程。高层早已在机密电文中知晓南洋油路与船团覆灭的结局，唯有千万国民在最后一日才知“转进”二字的真正分量。',
      historicalComparison: '整体战局与史实基本吻合，您的每半月战报深刻塑造了战时民众记忆与军政裂痕。',
    };
  }

  return null;
}

export function applyTurningPointChoice(state: GameState, choiceId: string): GameState {
  const tp = state.pendingTurningPoint;
  if (!tp) return state;

  let morale = state.morale;
  let credibility = state.credibility;
  let interserviceTrust = state.interserviceTrust;
  let cabinetRealism = state.cabinetRealism;
  const flags = { ...state.flags };
  const supply = { ...state.supply };
  const figures: Record<FigureId, HistoricalFigure> = JSON.parse(JSON.stringify(state.figures));
  const theaters: Record<TheaterId, TheaterState> = JSON.parse(JSON.stringify(state.theaters));

  if (tp.id === 'tp_hongkong') {
    if (choiceId === 'hk_triumph') {
      morale = clamp(morale + 6, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 3, 0, 100);
      figures.tojo.lastComment = '“香港既下，英夷百年东方门户尽归皇军！”';
    } else {
      morale = clamp(morale + 2, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 4, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness + 4, 10, 100);
      figures.terauchi.lastComment = '“九龙船坞若能及时整修，南方船团补给中继便多一重保障。”';
    }
  } else if (tp.id === 'tp_singapore') {
    if (choiceId === 'singapore_triumph') {
      morale = clamp(morale + 10, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 8, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness - 4, 10, 100);
      figures.tojo.lastComment = '“皇威远播昭南，此乃大东亚千年基业之始！”';
      figures.yamashita.lastComment = '“攻克要塞实属险胜，东京如此欢呼，莫非已忘美英余力？”';
    } else {
      morale = clamp(morale + 5, 0, 100);
      credibility = clamp(credibility + 4, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 6, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness + 4, 10, 100);
      figures.yamamoto.lastComment = '“新加坡虽下，然前方万里海疆方才显出补给之艰，报道部能出此戒言，实属难得。”';
    }
  } else if (tp.id === 'tp_dei_oil') {
    if (choiceId === 'dei_complacent') {
      morale = clamp(morale + 8, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 6, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness - 6, 10, 100);
      supply.oilStockpile = clamp(supply.oilStockpile + 120, 0, 5200);
      figures.nagano.lastComment = '“南方油田既入掌中，联合舰队大可放手纵横太平洋！”';
    } else {
      supply.escortReadiness = clamp(supply.escortReadiness + 8, 10, 100);
      cabinetRealism = clamp(cabinetRealism + 6, 0, 100);
      supply.oilStockpile = clamp(supply.oilStockpile + 280, 0, 5200);
      figures.yonai.lastComment = '“夺油易，运油回东京湾难！报道部提醒扩编油轮护航总算切中要害。”';
    }
  } else if (tp.id === 'tp_doolittle') {
    if (choiceId === 'doolittle_deny') {
      morale = clamp(morale - 2, 0, 100);
      credibility = clamp(credibility - 4, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 3, 0, 100);
      figures.kido.lastComment = '“市民皆亲见美机掠过帝都上空，报纸却矢口淡化，宫中颇感不安。”';
    } else {
      morale = clamp(morale - 4, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 5, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness + 5, 10, 100);
      figures.anami.lastComment = '“本土防空警钟既敲，航空队务必日夜严阵以待。”';
    }
  } else if (tp.id === 'tp_coral_sea') {
    if (choiceId === 'coral_hype') {
      morale = clamp(morale + 6, 0, 100);
      credibility = clamp(credibility - 6, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 6, 0, 100);
      figures.yamamoto.lastComment = '“明明未竟全功且翔鹤负伤，报道部却大吹美航母全灭，军令部岂不更加昏头？”';
    } else {
      credibility = clamp(credibility + 4, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 5, 0, 100);
      interserviceTrust = clamp(interserviceTrust + 3, 0, 100);
      figures.koga.lastComment = '“如实说明翔鹤进坞整修、暂缓莫尔兹比攻略，方是负重致远之态。”';
    }
  } else if (tp.id === 'tp_midway_prep') {
    flags.midwayAlerted = tp.diverged;
    if (tp.diverged) {
      cabinetRealism = clamp(cabinetRealism + 5, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness + 4, 10, 100);
      figures.yamamoto.lastComment = '“总算有人听进联合舰队的索敌忧虑了。机动部队将严守无线电静默并加强双层巡逻。”';
    } else {
      morale = clamp(morale + 4, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 6, 0, 100);
      figures.nagano.lastComment = '“大本营上下同心，必将在中途岛一举迫使美太平洋舰队屈膝！”';
    }
  } else if (tp.id === 'tp_guadalcanal_landing') {
    if (choiceId === 'guad_conceal') {
      morale = clamp(morale + 3, 0, 100);
      credibility = clamp(credibility - 5, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness - 5, 10, 100);
      figures.ozawa.lastComment = '“驱逐舰天天夜里当运输船使唤，东京还在宣传南太平洋稳固……”';
    } else {
      cabinetRealism = clamp(cabinetRealism + 6, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness + 5, 10, 100);
      figures.terauchi.lastComment = '“报道部终于向内阁递了真话——所罗门正在抽干南方船团。”';
    }
  } else if (tp.id === 'tp_guadalcanal_evac') {
    flags.guadalcanalEvacuated = tp.diverged;
    if (tp.diverged) {
      theaters.solomons.activeFront = false;
      theaters.rabaul.axisControl = clamp(theaters.rabaul.axisControl + 12, 0, 100);
      supply.merchantFleetTons = clamp(supply.merchantFleetTons + 35, 55, 720);
      supply.escortReadiness = clamp(supply.escortReadiness + 6, 10, 100);
      cabinetRealism = clamp(cabinetRealism + 5, 0, 100);
      figures.yamashita.lastComment = '“及时从瓜岛抽身，总算保住了数万陆军精锐与宝贵船团。”';
    } else {
      supply.merchantFleetTons = clamp(supply.merchantFleetTons - 35, 55, 720);
      supply.escortReadiness = clamp(supply.escortReadiness - 4, 10, 100);
      interserviceTrust = clamp(interserviceTrust - 6, 0, 100);
      figures.sugiyama.lastComment = '“海军连个滩头都护不住，还怪陆军多要了几万吨征用船！”';
    }
  } else if (tp.id === 'tp_yamamoto') {
    flags.yamamotoSurvived = tp.diverged;
    if (tp.diverged) {
      interserviceTrust = clamp(interserviceTrust + 6, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 6, 0, 100);
      figures.yamamoto.trust = clamp(figures.yamamoto.trust + 18, 0, 100);
      figures.yamamoto.lastComment = '“宇垣君与报道部的清醒救了司令部一命。此后战局更需精打细算，绝不可再轻信虚假捷报。”';
      figures.koga.lastComment = '“幸得山本长官平安坐镇特鲁克，海军上下军心大定。”';
    } else {
      figures.yamamoto.alive = false;
      figures.yamamoto.stance = '阵亡';
      figures.yamamoto.lastComment = '（昭和18年4月18日 · 乘机赴布干维尔视察途中遭美军P-38机群伏击壮烈殉职）';
      figures.koga.title = '继任联合舰队司令长官';
      figures.koga.lastComment = '“骤然接任长官重担，外南洋消耗已近极限，切勿再以空头数字麻痹海军。”';
      if (choiceId === 'yamamoto_hide') {
        credibility = clamp(credibility - 10, 0, 100);
        interserviceTrust = clamp(interserviceTrust - 5, 0, 100);
        figures.shimada.lastComment = '“长官殉职竟要秘而不宣……海军官兵心中滋味，报道部可曾体察？”';
      } else {
        morale = clamp(morale - 9, 0, 100);
        interserviceTrust = clamp(interserviceTrust + 6, 0, 100);
        cabinetRealism = clamp(cabinetRealism + 8, 0, 100);
        figures.yonai.lastComment = '“山本君去了……大本营终于敢直面一次真正沉重的噩耗了。”';
      }
    }
  } else if (tp.id === 'tp_attu_gyokusai') {
    if (choiceId === 'attu_gyokusai_word') {
      morale = clamp(morale + 5, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 5, 0, 100);
      figures.shigemitsu.lastComment = '“‘玉碎’二字一经见报，便再难用理性语言向国民解释如何收拾残局了。”';
    } else {
      morale = clamp(morale - 4, 0, 100);
      credibility = clamp(credibility + 5, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 6, 0, 100);
      figures.kido.lastComment = '“直书孤岛断补战殁，虽令人悲恸，总比沉溺词藻麻醉强些。”';
    }
  } else if (tp.id === 'tp_absolute_perimeter') {
    flags.perimeterTightened = tp.diverged;
    if (tp.diverged) {
      supply.escortReadiness = clamp(supply.escortReadiness + 8, 10, 100);
      theaters.marianas.axisPower = clamp(theaters.marianas.axisPower + 10, 10, 100);
      theaters.truk.axisPower = clamp(theaters.truk.axisPower + 8, 10, 100);
      cabinetRealism = clamp(cabinetRealism + 5, 0, 100);
      figures.koga.lastComment = '“防线收束至马里亚纳与加罗林后，海军护航总司令部终于腾得出驱逐舰。”';
    } else {
      supply.escortReadiness = clamp(supply.escortReadiness - 5, 10, 100);
      interserviceTrust = clamp(interserviceTrust - 5, 0, 100);
      figures.terauchi.lastComment = '“外围防线到处伸手要船要弹，可货轮却一天少似一天！”';
    }
  } else if (tp.id === 'tp_truk_hailstone') {
    supply.merchantFleetTons = clamp(supply.merchantFleetTons - 25, 55, 720);
    supply.oilStockpile = clamp(supply.oilStockpile - 240, 0, 5200);
    theaters.truk.axisControl = clamp(theaters.truk.axisControl - 14, 0, 100);
    if (choiceId === 'truk_blackout') {
      credibility = clamp(credibility - 6, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 4, 0, 100);
    } else {
      morale = clamp(morale - 4, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness + 9, 10, 100);
      cabinetRealism = clamp(cabinetRealism + 6, 0, 100);
      figures.shimada.lastComment = '“特鲁克遇袭后，护卫总司令部总算获准统一调配反潜海防舰与护航航母。”';
    }
  } else if (tp.id === 'tp_ichigo_imphal') {
    if (choiceId === 'ichigo_mask') {
      morale = clamp(morale + 5, 0, 100);
      credibility = clamp(credibility - 5, 0, 100);
      interserviceTrust = clamp(interserviceTrust - 4, 0, 100);
      theaters.burma.axisControl = clamp(theaters.burma.axisControl - 10, 0, 100);
      figures.umezu.lastComment = '“缅甸第15军官兵饿毙山野，东京报纸却还在欢呼大陆打通……”';
    } else {
      credibility = clamp(credibility + 4, 0, 100);
      interserviceTrust = clamp(interserviceTrust + 4, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 5, 0, 100);
      theaters.burma.axisControl = clamp(theaters.burma.axisControl - 8, 0, 100);
    }
  } else if (tp.id === 'tp_tojo_crisis') {
    if (tp.diverged) {
      flags.tojoResigned = true;
      flags.peaceChannelOpen = true;
      figures.tojo.inOffice = false;
      figures.tojo.stance = '下野';
      figures.tojo.lastComment = '（昭和19年7月辞去首相兼陆相职务，退居预备役）';
      figures.yonai.stance = '主和';
      figures.yonai.lastComment = '“东条退场，重臣方能呼吸。报道部请配合外务省，切勿再以‘必胜’遮掩终战契机。”';
      figures.shigemitsu.stance = '主和';
      figures.umezu.title = '继任陆军参谋总长';
      cabinetRealism = clamp(cabinetRealism + 10, 0, 100);
    } else {
      morale = clamp(morale + 7, 0, 100);
      credibility = clamp(credibility - 8, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 8, 0, 100);
      figures.tojo.lastComment = '“值此皇国兴废之际，岂容懦夫议和？全体国民当以竹枪护国！”';
      figures.anami.lastComment = '“本土决战既定，航空部队唯有一死以报国。”';
    }
  } else if (tp.id === 'tp_leyte_gulf') {
    supply.oilStockpile = clamp(supply.oilStockpile - 220, 0, 5200);
    theaters.philippines.axisControl = clamp(theaters.philippines.axisControl - 18, 0, 100);
    if (choiceId === 'leyte_taiwan_lie') {
      morale = clamp(morale + 8, 0, 100);
      credibility = clamp(credibility - 12, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 8, 0, 100);
      figures.yonai.lastComment = '“把毁灭性的莱特湾惨败吹成台湾冲十一条美航母沉没，还有比这更荒唐的欺君之举吗！”';
    } else {
      morale = clamp(morale - 6, 0, 100);
      credibility = clamp(credibility + 7, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 8, 0, 100);
      supply.escortReadiness = clamp(supply.escortReadiness + 4, 10, 100);
      figures.ozawa.lastComment = '“机动部队诱敌几乎倾覆……幸而东京没有把悲壮的牺牲写成荒谬的儿戏。”';
    }
  } else if (tp.id === 'tp_konoe_memorial') {
    if (tp.diverged) {
      flags.peaceChannelOpen = true;
      cabinetRealism = clamp(cabinetRealism + 8, 0, 100);
      figures.kido.stance = '主和';
      figures.kido.lastComment = '“近卫公之上奏文已结合大本营实录档案呈报，当速谋外交体面终战。”';
    } else {
      morale = clamp(morale + 4, 0, 100);
      credibility = clamp(credibility - 6, 0, 100);
      figures.anami.lastComment = '“军心既未散，岂可自乱阵脚，当战至本土最后一兵！”';
    }
  }

  const net = recalculateSupplyNetwork(theaters, supply, flags, state.turn, 0, interserviceTrust, credibility);

  const nextState: GameState = {
    ...state,
    morale,
    credibility,
    interserviceTrust,
    cabinetRealism,
    supply: net.supply,
    theaters: net.theaters,
    flags,
    figures,
    pendingTurningPoint: null,
  };

  const ending = checkEndingCondition(nextState);
  if (ending) {
    return { ...nextState, phase: 'GAME_OVER', ending };
  }
  return nextState;
}

export function publishAndAdvanceTurn(
  state: GameState,
  draft: CommuniqueDraft,
  claims: PublishedClaims,
  sealType: SealType
): GameState {
  const rendered = renderCommuniqueText(state.currentReport, draft, claims);
  const rA = state.currentReport.totalAlliedLosses;
  const rO = state.currentReport.totalIjnLosses;

  let moraleDelta = 0;
  let credDelta = 0;
  let trustDelta = 0;
  let realismDelta = 0;
  let escortDelta = 0;

  if (sealType === 'SUPPRESSED') {
    moraleDelta = -5;
    credDelta = -2;
    realismDelta = +3;
    escortDelta = +1;
  } else if (sealType === 'TOP_SECRET') {
    // Distinct TOP_SECRET (极秘限阅) mechanics:
    // - Does NOT trigger street hype celebrations (only marginal morale trickle or -1 if major battle hidden)
    // - Public credibility protected from overseas/press discrepancy (55% reduced penalty)
    // - Circulates realistic operational data directly to Imperial Court & Cabinet (+4 realism, +2 interserviceTrust, +2 escortReadiness)
    const majorBattle = state.currentReport.battles.some((b) => b.intensity === 'DECISIVE');
    moraleDelta = majorBattle ? -1 : 0;

    if (rendered.discrepancyScore <= 32) {
      credDelta = +1;
    } else {
      credDelta = -Math.max(1, Math.round(((rendered.discrepancyScore - 32) / 14) * 0.55));
    }
    realismDelta += 4;
    trustDelta += 2;
    escortDelta += 2;
  } else {
    // STANDARD public broadcast
    const hypeBoost = Math.min(
      8,
      Math.round(
        claims.alliedCarriers * 2.2 +
          claims.alliedBattleships * 1.6 +
          claims.alliedEscorts * 0.3 +
          claims.alliedAircraft * 0.012
      )
    );
    const honestyDrag =
      claims.ownCarriers * 3.2 +
      claims.ownBattleships * 2.4 +
      claims.ownEscorts * 0.6 +
      (claims.ownAircraft > 60 ? 2 : 0);
    const credFactor = state.credibility < 35 ? 0.4 : 1.0;
    moraleDelta = Math.round((hypeBoost - honestyDrag) * credFactor);

    if (rendered.discrepancyScore <= 15) {
      credDelta = +3;
      realismDelta += 3;
      escortDelta += 3;
    } else if (rendered.discrepancyScore <= 35) {
      credDelta = -1;
    } else {
      credDelta = -Math.round((rendered.discrepancyScore - 26) / 9);
      realismDelta -= 2;
      escortDelta -= Math.round((rendered.discrepancyScore - 30) / 14);
    }

    if (state.currentReport.battles.some((b) => b.theaterId === 'homeland') && rendered.discrepancyScore > 25) {
      credDelta -= 6;
      moraleDelta -= 6;
    }
  }

  trustDelta += draft.source === 'CABINET' ? 3 : -2;
  if (draft.source === 'CABINET') escortDelta += 3;
  if (rO.carriers >= 2 && claims.ownCarriers === 0 && sealType === 'STANDARD') {
    trustDelta -= 4;
  }
  realismDelta += draft.cabinetBias * 0.6 - (rendered.discrepancyScore > 45 && sealType === 'STANDARD' ? 3 : 0);

  const nextMorale = clamp(Math.round(state.morale + moraleDelta), 0, 100);
  const nextCredibility = clamp(Math.round(state.credibility + credDelta), 0, 100);
  const nextTrust = clamp(Math.round(state.interserviceTrust + trustDelta), 0, 100);
  const nextRealism = clamp(Math.round(state.cabinetRealism + realismDelta), 0, 100);
  const nextEscortReadiness = clamp(Math.round(state.supply.escortReadiness + escortDelta), 10, 100);

  const figures: Record<FigureId, HistoricalFigure> = JSON.parse(JSON.stringify(state.figures));
  const claimedTotalEnemyShips = claims.alliedCarriers + claims.alliedBattleships + claims.alliedEscorts;
  const realTotalEnemyShips = rA.carriers + rA.battleships + rA.escorts;
  const realTotalOwnShips = rO.carriers + rO.battleships + rO.escorts;

  if (figures.tojo.inOffice) {
    figures.tojo.trust = clamp(figures.tojo.trust + (draft.source === 'ARMY' ? 4 : draft.source === 'CABINET' ? -2 : 0), 0, 100);
    figures.tojo.lastComment =
      sealType === 'TOP_SECRET'
        ? '“列为极秘限阅固然稳妥，然前线战果若长久不示于民，恐难激发枪后增产热情。”'
        : rendered.discrepancyScore > 55
        ? `“报道部报击沉敌舰${claimedTotalEnemyShips}艘、击落敌机${claims.alliedAircraft}架，内参实仅${realTotalEnemyShips}艘、${rA.aircraft}架！权且以此稳住枪后。”`
        : draft.source === 'ARMY'
        ? '“陆军各部功勋显赫，报道部此次措辞甚合陆军省之意。”'
        : '“战报虽平实，但不可动摇国民决战必胜之信念。”';
  }

  figures.sugiyama.trust = clamp(figures.sugiyama.trust + draft.armyBias, 0, 100);
  figures.sugiyama.lastComment =
    draft.source === 'NAVY'
      ? '“又是通篇吹嘘联合舰队战果！南方军在密林流血牺牲，报道部莫非眼盲？”'
      : `“本半月陆军阵亡实数 ${state.currentReport.totalIjaCasualties} 人，且对外只认损飞机${claims.ownAircraft}架，勉强维持后方征兵。”`;

  figures.terauchi.trust = clamp(figures.terauchi.trust + Math.round(draft.armyBias * 0.7), 0, 100);
  figures.terauchi.lastComment =
    state.currentReport.totalMerchantLost > 25 || state.supply.supplyEfficiency < 75
      ? `“南方油田与粮食运不回本土！半月沉船${state.currentReport.totalMerchantLost}千吨、海运效率跌至${state.supply.supplyEfficiency}%，大本营还只顾吹嘘海战？”`
      : '“南方军各线推进尚算稳妥，希冀国内舆论持续支持补给扩充。”';

  figures.yamashita.trust = clamp(figures.yamashita.trust + (rendered.discrepancyScore <= 30 ? 3 : -2), 0, 100);
  figures.yamashita.lastComment =
    state.currentReport.isolatedTheaters.length > 2
      ? `“${state.currentReport.isolatedTheaters.slice(0, 2).join('、')}等战区已断补孤立，东京报馆却还在画击沉美舰的饼！”`
      : rendered.discrepancyScore > 50
      ? '“东京报馆里的老爷们动动笔杆就击沉了美军整支舰队，可前线的粮食与炮弹却一箱没多。”'
      : '“一线部队只看重实打实的兵员与弹药补给。”';

  figures.umezu.trust = clamp(figures.umezu.trust + (rendered.discrepancyScore <= 25 ? 2 : -2), 0, 100);
  figures.umezu.stance = nextRealism >= 60 ? '慎重' : '慎重';
  figures.umezu.lastComment =
    nextTrust < 45
      ? '“陆海两军在东京互相攻讦，关东军驻守北疆亦感中央政令混乱。”'
      : '“北满对苏态势尚稳，希冀南方战线勿做无谓虚耗。”';

  figures.anami.trust = clamp(figures.anami.trust + Math.round(draft.armyBias * 0.6), 0, 100);
  figures.anami.lastComment =
    claims.ownAircraft < rO.aircraft * 0.4 && rO.aircraft > 40
      ? `“我航空队实损${rO.aircraft}架却只公布${claims.ownAircraft}架，后方飞机制造厂怎会明白前线缺口之急？”`
      : '“航空兵员补训乃帝国存亡关键，报道部当鼓舞国民增产。”';

  if (figures.yamamoto.alive) {
    figures.yamamoto.trust = clamp(
      figures.yamamoto.trust + (sealType === 'TOP_SECRET' || rendered.discrepancyScore <= 22 ? 5 : -Math.round(rendered.discrepancyScore / 15)),
      0,
      100
    );
    figures.yamamoto.lastComment =
      sealType === 'TOP_SECRET'
        ? '“将真实损耗列为极秘限阅呈送军政核心，好过用虚幻战果欺骗国民与联合舰队自身。”'
        : rendered.discrepancyScore > 45
        ? `“真是荒谬！我军实损航母${rO.carriers}艘、各舰${realTotalOwnShips}艘、战机${rO.aircraft}架却敢报零损，反把敌航母虚报${claims.alliedCarriers}艘！”`
        : '“尚算克制，未致令联合舰队陷入盲目傲慢。”';
  }

  figures.nagano.trust = clamp(figures.nagano.trust + draft.navyBias, 0, 100);
  figures.nagano.lastComment =
    draft.source === 'NAVY'
      ? '“善！大本营发表就当如是彰显联合舰队击沉敌主力舰之威名。”'
      : '“报道部近来压低海军击沉战果数字，令军令部幕僚颇为不满。”';

  figures.shimada.trust = clamp(figures.shimada.trust + Math.round(draft.navyBias * 0.7), 0, 100);
  figures.shimada.lastComment =
    state.currentReport.totalMerchantLost > 25
      ? `“本月商船沉没已达${state.currentReport.totalMerchantLost}千吨（现存${state.supply.merchantFleetTons}万吨），绝不可写入公报，否则民心必乱。”`
      : '“海军省会配合隐匿船厂抢修实情。”';

  figures.koga.trust = clamp(figures.koga.trust + (rendered.discrepancyScore <= 30 || sealType === 'TOP_SECRET' ? 3 : -3), 0, 100);
  figures.koga.lastComment =
    state.supply.oilStockpile < 1800
      ? `“全军石油储备降至${state.supply.oilStockpile}万桶（燃油效率${Math.round(state.supply.oilEfficiency * 100)}%），舰队出海演练燃油都要精打细算了。”`
      : rO.battleships + rO.carriers > 0 && claims.ownBattleships + claims.ownCarriers === 0
      ? '“主力舰沉伤终究纸包不住火，水兵家眷的抚恤通知早晚会传遍军港。”'
      : '“舰队整补尚需时日，望大本营勿催逼无谓决战。”';

  figures.ozawa.trust = clamp(figures.ozawa.trust + (rendered.discrepancyScore <= 35 ? 3 : -3), 0, 100);
  figures.ozawa.lastComment =
    claims.alliedAircraft > rA.aircraft + 60
      ? '“前线飞行员最清楚天上有多少美机！大本营报击落敌机数百架，只会令母舰飞行员愈发绝望。”'
      : '“航空战消耗惊人，唯盼国内飞行员补充能跟上前线损耗。”';

  figures.yonai.trust = clamp(figures.yonai.trust + (sealType === 'TOP_SECRET' || rendered.discrepancyScore <= 25 ? 4 : -4), 0, 100);
  figures.yonai.stance = nextRealism >= 62 ? '主和' : '慎重';
  figures.yonai.lastComment =
    sealType === 'TOP_SECRET'
      ? `“这份极秘限阅抄本令重臣看清了真实损耗与油槽(${state.supply.oilStockpile}万桶)困局，总算留住了一丝清醒。”`
      : rendered.discrepancyScore > 50
      ? `“报纸印击沉敌航母越响亮，东京湾的油槽（${state.supply.oilStockpile}万桶）与船坞就越绝望。”`
      : '“难得这份公报保留了几分清醒余地，护航戒备也能多添一分。”';

  figures.kido.trust = clamp(figures.kido.trust + Math.round(draft.cabinetBias * 0.6) + (sealType === 'TOP_SECRET' ? 3 : 0), 0, 100);
  figures.kido.stance = nextRealism >= 68 ? '主和' : nextRealism >= 52 ? '焦虑' : '慎重';
  figures.kido.lastComment =
    sealType === 'TOP_SECRET'
      ? '“极秘限阅档案已直呈御览，外电亦未获炒作把柄，宫中认为处置尚称稳健。”'
      : nextCredibility < 40
      ? '“民间风传街头已不信报纸之击沉战果数，此风若长，实非宫中所愿见。”'
      : '“已将真实舰船战损与油料台账呈御览，对外发表尚在可控之内。”';

  figures.shigemitsu.trust = clamp(figures.shigemitsu.trust + (rendered.discrepancyScore < 30 || sealType === 'TOP_SECRET' ? 3 : -3), 0, 100);
  figures.shigemitsu.stance = nextRealism >= 58 ? '主和' : '慎重';
  figures.shigemitsu.lastComment =
    sealType === 'TOP_SECRET'
      ? '“既列极秘限阅不公开发表，驻中立国使节倒免于被欧美电台当面拆穿战果之尴尬。”'
      : claims.alliedCarriers > rA.carriers + 1 || claims.alliedBattleships > rA.battleships + 1
      ? '“外电纷纷嘲讽东京连击沉美军航母战舰都已超出美方现役总数，驻外使节无颜以对。”'
      : '“驻中立国使节回报，此期战报尚具一定参考价值。”';

  const publicReaction =
    sealType === 'SUPPRESSED'
      ? '内阁下达不许可刊载令，坊间流言四起，黑市传闻前线遭遇重大挫折。'
      : sealType === 'TOP_SECRET'
      ? '本期战果列为【极秘限阅】仅呈御前与阁僚传阅，报纸仅刊常规训令，民间略显疑虑但未受虚报嘲讽。'
      : nextCredibility < 35 && rendered.discrepancyScore > 35
      ? '民众麻木地浏览着又一篇“击沉敌航母”号外，配给排队人群中暗讽“皇军又在往本土方向转进”。'
      : claims.alliedCarriers >= 2 || claims.alliedBattleships >= 2
      ? `全国广播奏响《军舰行进曲》，学生提灯游行欢呼“击沉敌航母${claims.alliedCarriers}艘、战列舰${claims.alliedBattleships}艘”！`
      : moraleDelta >= 0
      ? '各地报馆加印号外，市民纷纷向国防妇人会捐献慰问金。'
      : '公报承认的舰艇与航空机损失令街头气氛骤然凝重，防空演习警笛声此起彼伏。';

  const archiveEntry: PublishedArchiveEntry = {
    turn: state.turn,
    dateLabel: state.dateLabel,
    headline: rendered.headline,
    sourceLabel: draft.sourceLabel,
    sealType,
    realReport: state.currentReport,
    claims,
    admittedOwnCasualties: rendered.admittedOwnCasualties,
    discrepancyScore: rendered.discrepancyScore,
    publicReaction,
    moraleAfter: nextMorale,
    credibilityAfter: nextCredibility,
  };

  const nextTurn = state.turn + 1;
  const cal = turnToCalendar(nextTurn);

  const intermediateState: GameState = {
    ...state,
    morale: nextMorale,
    credibility: nextCredibility,
    interserviceTrust: nextTrust,
    cabinetRealism: nextRealism,
    supply: {
      ...state.supply,
      escortReadiness: nextEscortReadiness,
    },
    figures,
    archive: [archiveEntry, ...state.archive],
    lastHeadline: rendered.headline,
    lastPublicReaction: publicReaction,
  };

  const turningPoint = evaluateTurningPoint(intermediateState, state.turn);
  const ending = checkEndingCondition({ ...intermediateState, turn: nextTurn, dateLabel: cal.dateLabel });
  if (ending && !turningPoint) {
    return {
      ...intermediateState,
      turn: nextTurn,
      year: cal.year,
      month: cal.month,
      half: cal.half,
      dateLabel: cal.dateLabel,
      phase: 'GAME_OVER',
      ending,
    };
  }

  const sim = simulateTurnBattles(intermediateState, nextTurn);
  const nextDrafts = generateDraftsForReport(sim.report);

  return {
    ...intermediateState,
    turn: nextTurn,
    year: cal.year,
    month: cal.month,
    half: cal.half,
    dateLabel: cal.dateLabel,
    theaters: sim.theaters,
    supply: sim.supply,
    flags: sim.flags,
    currentReport: sim.report,
    currentDrafts: nextDrafts,
    pendingTurningPoint: turningPoint,
  };
}
