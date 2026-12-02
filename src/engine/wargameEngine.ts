import { createInitialFigures, createInitialTheaters } from '../data/historicalOOB';
import {
  BattleOutcome,
  CommuniqueDraft,
  FigureId,
  GameState,
  HistoricalFigure,
  LossBreakdown,
  PublishedArchiveEntry,
  PublishedClaims,
  RealTurnReport,
  SealType,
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
      theaterName: '马来亚·新加坡（昭南）',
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
      theaterId: 'wake',
      theaterName: '威克岛（大鸟岛）',
      intensity: 'CAMPAIGN',
      attacker: 'AXIS',
      ijaCasualties: 420,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 2, aircraft: 14 },
      ijnMerchantTonsLost: 4,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 12 },
      alliedCasualties: 140,
      controlDelta: 10,
      summary: '第6水雷战队强攻威克岛遭美海兵岸炮反击，驱逐舰疾风、如月沉没，正调遣机动部队分遣队增援登岛。',
    },
  ];
  return {
    turn: 1,
    dateLabel: '昭和16年(1941)12月上旬',
    battles,
    totalIjaCasualties: 1904,
    totalIjnLosses: sumLosses(battles, 'ijn'),
    totalMerchantLost: 14,
    totalAlliedLosses: sumLosses(battles, 'allied'),
    totalAlliedCasualties: 5673,
    strategicSummary: '太平洋战争全面爆发。海空奇袭重创美英战列舰6艘、击毁敌机258架，香港九龙与马来战线推进神速，但威克岛损失驱逐舰2艘且美航母主力尚存。',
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
    toneNote: '着重夸大击沉敌大型航母、战列舰与敌机数，极力隐匿我方航母与航空兵战损。',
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
      ? `${report.dateLabel}战况公报：${theaterTitle}战果显著，举国仍需致力军工增产`
      : `紧急战局公报：${theaterTitle}苦战持续，皇军官兵奋勇拼搏`,
    bodyTemplate:
      `陆海两军密切协同，于${theaterTitle}共击沉敌航母{{alliedCarriers}}艘、战列舰{{alliedBattleships}}艘、其余舰艇{{alliedEscorts}}艘，击毁敌机{{alliedAircraft}}架；然美英战力尚强，我军亦损航母{{ownCarriers}}艘、战列舰{{ownBattleships}}艘、护卫舰艇{{ownEscorts}}艘及飞机{{ownAircraft}}架，望国民全力充实海空军备。`,
    recommendedClaims: cabinetClaims,
    armyBias: 1,
    navyBias: 1,
    cabinetBias: 6,
    toneNote: '各舰种与飞机战损贴近内参实数，可保大本营公信力并促使重臣清醒备战。',
  };

  return [navyDraft, armyDraft, cabinetDraft];
}

export function initializeNewGame(): GameState {
  const theaters = createInitialTheaters();
  const figures = createInitialFigures();
  const turn1Report = createTurn1Report();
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
    flags: {
      singaporeFallen: false,
      doolittleRaided: false,
      midwayAlerted: false,
      midwayFought: false,
      guadalcanalStarted: false,
      yamamotoSurvived: null,
      tojoResigned: false,
      homelandBombing: false,
      peaceChannelOpen: false,
    },
    theaters,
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

function simulateTurnBattles(
  state: GameState,
  nextTurn: number
): {
  theaters: Record<TheaterId, TheaterState>;
  report: RealTurnReport;
  flags: GameState['flags'];
} {
  const cal = turnToCalendar(nextTurn);
  const theaters: Record<TheaterId, TheaterState> = JSON.parse(JSON.stringify(state.theaters));
  const flags = { ...state.flags };
  const battles: BattleOutcome[] = [];

  const hubrisPenalty = state.credibility < 45 ? 0.14 : 0;
  const interservicePenalty = state.interserviceTrust < 40 ? 0.16 : state.interserviceTrust > 68 ? -0.06 : 0;
  const yamamotoBonus = flags.yamamotoSurvived === true ? 0.12 : flags.yamamotoSurvived === false ? -0.08 : 0;

  const warProgress = Math.max(0, nextTurn - 10) / 80;
  const alliedIndustrialSurge = 1 + warProgress * 1.45;

  // Dynamic theater activation across 21 theaters
  if (nextTurn === 2) {
    theaters.hongkong.axisControl = 95;
    theaters.hongkong.activeFront = false;
  }
  if (nextTurn >= 3) theaters.dei.activeFront = true;
  if (nextTurn >= 4) theaters.burma.activeFront = true;
  if (nextTurn >= 6) {
    theaters.wake.activeFront = false;
    theaters.australia.activeFront = true; // Feb 1942 Darwin raids & SWPA clashes
  }
  if (nextTurn >= 7) {
    theaters.rabaul.activeFront = true;
    theaters.hawaii.activeFront = false;
  }
  if (nextTurn >= 12) theaters.midway.activeFront = true;
  if (nextTurn >= 18) theaters.solomons.activeFront = true;
  if (nextTurn >= 48) theaters.truk.activeFront = true;
  if (nextTurn >= 52) theaters.marianas.activeFront = true;
  if (nextTurn >= 66) theaters.philippines.activeFront = true;
  if (nextTurn >= 74) theaters.iwo_jima.activeFront = true;
  if (nextTurn >= 78) theaters.okinawa.activeFront = true;

  (Object.keys(theaters) as TheaterId[]).forEach((tid, idx) => {
    const t = theaters[tid];
    const noise = seededNoise(nextTurn, idx + 11);

    const distanceExposure =
      tid === 'homeland' || tid === 'manchuria'
        ? 0
        : tid === 'china' || tid === 'okinawa' || tid === 'taiwan' || tid === 'hongkong'
        ? 0.35
        : tid === 'siam' || tid === 'indochina'
        ? 0.45
        : 0.95;
    const subAttrit = Math.max(0, (nextTurn - 14) * 0.55 * distanceExposure * (1 + hubrisPenalty));
    t.supplyLevel = clamp(Math.round(92 - subAttrit + (state.interserviceTrust - 50) * 0.18 + (noise - 0.5) * 6), 12, 100);

    const axisPhaseBoost = nextTurn <= 11 ? 1.15 : nextTurn <= 22 ? 0.96 : 0.82;
    const supplyMod = 0.5 + (t.supplyLevel / 100) * 0.6;
    if (tid !== 'homeland' && tid !== 'manchuria') {
      t.alliedPower = clamp(
        Math.round(t.alliedPower + (nextTurn > 12 ? 1.1 * alliedIndustrialSurge * (noise * 0.8 + 0.5) : -0.5)),
        12,
        110
      );
      t.axisPower = clamp(
        Math.round(t.axisPower * (0.985 + (supplyMod - 0.9) * 0.04) * (1 + yamamotoBonus * 0.04 - interservicePenalty * 0.04)),
        10,
        100
      );
    }

    const shouldFight =
      t.activeFront &&
      (tid === 'malaya' ||
        tid === 'philippines' ||
        tid === 'solomons' ||
        tid === 'rabaul' ||
        tid === 'marianas' ||
        tid === 'truk' ||
        tid === 'iwo_jima' ||
        tid === 'okinawa' ||
        (tid === 'australia' && (nextTurn === 6 || noise > 0.62)) ||
        (tid === 'midway' && nextTurn >= 12 && nextTurn <= 15) ||
        noise > 0.48);

    if (!shouldFight) return;

    const effAxis = t.axisPower * supplyMod * axisPhaseBoost * (1 + yamamotoBonus - interservicePenalty);
    const effAllied = t.alliedPower * (nextTurn <= 10 ? 0.72 : 1.0);
    const ratio = effAxis / Math.max(15, effAllied);

    const attacker: 'AXIS' | 'ALLIES' = ratio >= 1.0 ? 'AXIS' : 'ALLIES';
    let controlDelta = clamp(Math.round((ratio - 1.0) * 16 + (noise - 0.48) * 6), -14, 15);
    let intensity: BattleOutcome['intensity'] = Math.abs(controlDelta) >= 8 ? 'CAMPAIGN' : 'SKIRMISH';
    let ijaCasualties = Math.round((450 + effAllied * 22) * (0.8 + noise * 0.5));
    let alliedCasualties = Math.round((520 + effAxis * 24) * (0.8 + noise * 0.45));
    const ijnMerchantTonsLost = Math.round((8 + nextTurn * 0.45) * (0.7 + noise * 0.7));

    const isNavalTheater = tid !== 'china' && tid !== 'burma' && tid !== 'manchuria' && tid !== 'siam';

    let ijnLosses: LossBreakdown = {
      carriers: isNavalTheater && ratio < 0.72 && noise > 0.86 && nextTurn >= 12 ? 1 : 0,
      battleships: isNavalTheater && ratio < 0.78 && noise > 0.82 && nextTurn >= 16 ? 1 : 0,
      escorts: isNavalTheater ? (ratio < 0.9 ? 1 + Math.floor(noise * 3) : noise > 0.72 ? 1 : 0) : 0,
      aircraft: Math.round((12 + effAllied * 0.65) * (0.65 + noise * 0.7)),
    };

    let alliedLosses: LossBreakdown = {
      carriers: isNavalTheater && ratio > 1.08 && noise > 0.84 && nextTurn >= 10 ? 1 : 0,
      battleships: isNavalTheater && ratio > 1.15 && noise > 0.88 && nextTurn >= 14 ? 1 : 0,
      escorts: isNavalTheater ? (ratio > 1.05 ? 1 + Math.floor(noise * 3) : noise > 0.68 ? 1 : 0) : 0,
      aircraft: Math.round((14 + effAxis * 0.68) * (0.65 + noise * 0.65)),
    };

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
        ijnLosses = { carriers: 1, battleships: 0, escorts: 3, aircraft: 180 };
        alliedLosses = { carriers: 1, battleships: 0, escorts: 3, aircraft: 145 };
        controlDelta = -9;
      } else {
        ijnLosses = { carriers: 3, battleships: 0, escorts: 4, aircraft: 315 };
        alliedLosses = { carriers: 0, battleships: 0, escorts: 2, aircraft: 90 };
        controlDelta = -18;
      }
    }

    t.axisControl = clamp(t.axisControl + controlDelta, 0, 100);
    t.units.forEach((u) => {
      if (u.faction === 'ALLIES') {
        u.strength = clamp(Math.round(u.strength - alliedCasualties / 900 + alliedIndustrialSurge * 1.1), 15, 100);
      } else {
        u.strength = clamp(
          Math.round(u.strength - ijaCasualties / 750 - ijnLosses.carriers * 14 + (t.supplyLevel > 75 ? 0.8 : -1.2)),
          10,
          100
        );
      }
    });

    const summary =
      tid === 'australia' && nextTurn === 6
        ? '南云机动部队空袭澳大利亚达尔文港，击沉盟军舰船及运输船4艘、摧毁敌机32架，重创北澳补给基地。'
        : tid === 'malaya' && nextTurn === 6
        ? '山下奉文第25军攻克新加坡要塞，英军帕西瓦尔率部投降，帝国改称昭南岛。'
        : tid === 'midway' && nextTurn === 13
        ? flags.midwayAlerted
          ? '因事前侦察戒备严密，南云机动部队仅损航母1艘、飞机95架，重创美约克城号后有序撤离。'
          : '机动部队换弹瞬间遭美机突袭，赤城、加贺、苍龙、飞龙四艘航母及248架舰载机沉毁！'
        : controlDelta >= 4
        ? `${t.name}我军推进顺利，击毁敌机${alliedLosses.aircraft}架，补给线维持率 ${t.supplyLevel}%。`
        : controlDelta <= -4
        ? `${t.name}遭盟军猛烈反扑，我军损失舰艇${ijnLosses.carriers + ijnLosses.battleships + ijnLosses.escorts}艘、航空机${ijnLosses.aircraft}架。`
        : `${t.name}双方陷入海空拉锯消耗战，制空权与补给争夺激烈。`;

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
    battles.unshift({
      theaterId: 'homeland',
      theaterName: '日本本土（东京·大阪）',
      intensity: 'CAMPAIGN',
      attacker: 'ALLIES',
      ijaCasualties: 4200 + (nextTurn - 72) * 320,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 1, aircraft: 38 },
      ijnMerchantTonsLost: 36,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 14 },
      alliedCasualties: 110,
      controlDelta: 0,
      summary: '美军B-29轰炸机群大举空袭东京与阪神工业区，帝都防空截击消耗剧增。',
    });
  }

  if (battles.length === 0) {
    battles.push({
      theaterId: 'china',
      theaterName: '中国战区（南京·汉口）',
      intensity: 'SKIRMISH',
      attacker: 'AXIS',
      ijaCasualties: 920,
      ijnLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 6 },
      ijnMerchantTonsLost: 4,
      alliedLosses: { carriers: 0, battleships: 0, escorts: 0, aircraft: 9 },
      alliedCasualties: 1240,
      controlDelta: 1,
      summary: '华中与华南派遣军展开治安扫荡与航空零星交火，战线维持胶着。',
    });
  }

  const totalIjaCasualties = battles.reduce((s, b) => s + b.ijaCasualties, 0);
  const totalIjnLosses = sumLosses(battles, 'ijn');
  const totalMerchantLost = battles.reduce((s, b) => s + b.ijnMerchantTonsLost, 0);
  const totalAlliedLosses = sumLosses(battles, 'allied');
  const totalAlliedCasualties = battles.reduce((s, b) => s + b.alliedCasualties, 0);

  const strategicSummary =
    totalIjnLosses.carriers >= 2
      ? `本半月发生决定性海空悲剧：联合舰队损失主力航母 ${totalIjnLosses.carriers} 艘、航空机 ${totalIjnLosses.aircraft} 架，战局出现不可逆转折。`
      : totalMerchantLost >= 35
      ? `美军潜艇破交战急剧恶化，半月损失运输船约 ${totalMerchantLost} 千吨，南洋油料与前线弹药告急。`
      : battles[0].summary;

  return {
    theaters,
    flags,
    report: {
      turn: nextTurn,
      dateLabel: cal.dateLabel,
      battles: battles.slice(0, 4),
      totalIjaCasualties,
      totalIjnLosses,
      totalMerchantLost,
      totalAlliedLosses,
      totalAlliedCasualties,
      strategicSummary,
    },
  };
}

function evaluateTurningPoint(state: GameState, publishedTurn: number): TurningPointEvent | null {
  if (publishedTurn === 5) {
    return {
      id: 'tp_singapore',
      dateLabel: '昭和17年(1942)2月下旬',
      title: '必然节点 · 新加坡（昭南）陷落与战局亢奋',
      category: 'MANDATORY',
      diverged: false,
      summary: '马来战役大获全胜，十余万英澳守军投降。大本营与宫廷陷入空前乐观，政府考虑趁势扩充南太平洋战线。',
      politicalCause: '开战初期南方攻略顺利推进，陆军声望达到顶峰。',
      choices: [
        {
          id: 'singapore_triumph',
          label: '大肆宣扬“东亚百年决胜已定”',
          description: '国民士气暴涨(+10)，但内阁与海军部将产生轻敌傲慢，后续容易忽视护航与后勤警告。',
          sealTag: '全土祝捷',
        },
        {
          id: 'singapore_sober',
          label: '祝捷之余提示“长期持久战方始”',
          description: '士气稳步上升(+5)，保留内阁务实度(+6)与公信力(+4)，为日后关键决策留有余地。',
          sealTag: '慎重戒备',
        },
      ],
    };
  }

  if (publishedTurn === 12) {
    const canAlert = state.cabinetRealism >= 44 && state.interserviceTrust >= 52;
    return {
      id: 'tp_midway_prep',
      dateLabel: '昭和17年(1942)5月下旬',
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

  if (publishedTurn === 33) {
    const survives = state.credibility >= 52 && state.interserviceTrust >= 48 && state.cabinetRealism >= 48;
    return {
      id: 'tp_yamamoto',
      dateLabel: '昭和18年(1943)4月下旬',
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
              description: '山本五十六继续统帅联合舰队，后续1944年马里亚纳与莱特湾海战日军指挥与防空效率显著提升。',
              sealTag: '转折存续',
            },
          ]
        : [
            {
              id: 'yamamoto_hide',
              label: '暂缓发丧一月，秘而不宣直至遗骨归国',
              description: '暂时稳住本月士气，但海军基层愤怒积压，一月后“国葬”公开时公信力将大幅受挫(-10)。',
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

  if (publishedTurn === 63) {
    const peacefulShift = state.cabinetRealism >= 56;
    return {
      id: 'tp_tojo_crisis',
      dateLabel: '昭和19年(1944)7月下旬',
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
            : '短期强拉士气(+8)，但公信力与帝国体面进一步滑向无底深渊。',
          sealTag: peacefulShift ? '倒阁成功' : '决战动员',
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
      subtitle: `${state.dateLabel} · 经由瑞士与苏联渠道达成停战`,
      verdict: '由于您在大本营报道部长期克制盲目粉饰，保留了内阁重臣（木户、米内、重光）对真实战局的清醒判断。在东条下野、本土日渐濒临毁灭之前，政府成功通过外交渠道接受波茨坦调整条件，避免了冲绳惨烈玉碎与原爆悲剧。',
      historicalComparison: '与史实1945年8月惨烈终战相比，帝国提前数月以相对克制的代价停止了无谓消耗。',
    };
  }

  if (state.turn >= 90 || (state.theaters.okinawa.axisControl <= 5 && state.turn >= 84)) {
    if (state.flags.yamamotoSurvived) {
      return {
        id: 'ending_yamamoto_stalemate',
        title: '历史分歧 · 耗尽血脉后的有条件终战',
        subtitle: `${state.dateLabel} · 联合舰队残部保全与帝国降伏`,
        verdict: '山本五十六在1943年侥幸存活，使联合舰队在马里亚纳与西南诸岛保留了更严谨的战术克制，拖延了美军推进节奏。但工业国力的鸿沟终究无法仅靠战术或宣传弥补，帝国最终仍在绝对物资枯竭中走向终战。',
        historicalComparison: '关键人物山本五十六幸存延缓了海军崩盘，但战局底线仍由太平洋工业产能决定。',
      };
    }
    return {
      id: 'ending_historical_surrender',
      title: '史实终局 · 玉音放送与大本营解散',
      subtitle: `${state.dateLabel} · 太平洋战争落幕`,
      verdict: '从珍珠港的狂热号外到本土焦土上的终战诏书，大本营发表记录了帝国从巅峰幻梦坠入残酷现实的全过程。高层早已在机密电文中知晓结局，唯有千万国民在最后一日才知“转进”二字的真正分量。',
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
  const figures: Record<FigureId, HistoricalFigure> = JSON.parse(JSON.stringify(state.figures));

  if (tp.id === 'tp_singapore') {
    if (choiceId === 'singapore_triumph') {
      morale = clamp(morale + 10, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 8, 0, 100);
      figures.tojo.lastComment = '“皇威远播昭南，此乃大东亚千年基业之始！”';
      figures.yamashita.lastComment = '“攻克要塞实属险胜，东京如此欢呼，莫非已忘美英余力？”';
    } else {
      morale = clamp(morale + 5, 0, 100);
      credibility = clamp(credibility + 4, 0, 100);
      cabinetRealism = clamp(cabinetRealism + 6, 0, 100);
      figures.yamamoto.lastComment = '“新加坡虽下，然前方万里海疆方才显出补给之艰，报道部能出此戒言，实属难得。”';
    }
  } else if (tp.id === 'tp_midway_prep') {
    flags.midwayAlerted = tp.diverged;
    if (tp.diverged) {
      cabinetRealism = clamp(cabinetRealism + 5, 0, 100);
      figures.yamamoto.lastComment = '“总算有人听进联合舰队的索敌忧虑了。机动部队将严守无线电静默并加强双层巡逻。”';
    } else {
      morale = clamp(morale + 4, 0, 100);
      cabinetRealism = clamp(cabinetRealism - 6, 0, 100);
      figures.nagano.lastComment = '“大本营上下同心，必将在中途岛一举迫使美太平洋舰队屈膝！”';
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
  }

  const nextState: GameState = {
    ...state,
    morale,
    credibility,
    interserviceTrust,
    cabinetRealism,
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

  if (sealType === 'SUPPRESSED') {
    moraleDelta = -5;
    credDelta = -2;
    realismDelta = +3;
  } else {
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
    } else if (rendered.discrepancyScore <= 35) {
      credDelta = -1;
    } else {
      credDelta = -Math.round((rendered.discrepancyScore - 26) / 9);
      realismDelta -= 2;
    }

    if (state.currentReport.battles.some((b) => b.theaterId === 'homeland') && rendered.discrepancyScore > 25) {
      credDelta -= 6;
      moraleDelta -= 6;
    }
  }

  trustDelta += draft.source === 'CABINET' ? 3 : -2;
  if (rO.carriers >= 2 && claims.ownCarriers === 0) {
    trustDelta -= 4;
  }
  realismDelta += draft.cabinetBias * 0.6 - (rendered.discrepancyScore > 45 ? 3 : 0);

  const nextMorale = clamp(Math.round(state.morale + moraleDelta), 0, 100);
  const nextCredibility = clamp(Math.round(state.credibility + credDelta), 0, 100);
  const nextTrust = clamp(Math.round(state.interserviceTrust + trustDelta), 0, 100);
  const nextRealism = clamp(Math.round(state.cabinetRealism + realismDelta), 0, 100);

  const figures: Record<FigureId, HistoricalFigure> = JSON.parse(JSON.stringify(state.figures));
  const claimedTotalEnemyShips = claims.alliedCarriers + claims.alliedBattleships + claims.alliedEscorts;
  const realTotalEnemyShips = rA.carriers + rA.battleships + rA.escorts;
  const realTotalOwnShips = rO.carriers + rO.battleships + rO.escorts;

  if (figures.tojo.inOffice) {
    figures.tojo.trust = clamp(figures.tojo.trust + (draft.source === 'ARMY' ? 4 : draft.source === 'CABINET' ? -2 : 0), 0, 100);
    figures.tojo.lastComment =
      rendered.discrepancyScore > 55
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
    state.currentReport.totalMerchantLost > 25
      ? `“南方油田与粮食运不回本土！船团半月沉了${state.currentReport.totalMerchantLost}千吨，大本营还只顾吹嘘海战？”`
      : '“南方军各线推进尚算稳妥，希冀国内舆论持续支持补给扩充。”';

  figures.yamashita.trust = clamp(figures.yamashita.trust + (rendered.discrepancyScore <= 30 ? 3 : -2), 0, 100);
  figures.yamashita.lastComment =
    rendered.discrepancyScore > 50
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
      figures.yamamoto.trust + (rendered.discrepancyScore <= 22 ? 5 : -Math.round(rendered.discrepancyScore / 15)),
      0,
      100
    );
    figures.yamamoto.lastComment =
      rendered.discrepancyScore > 45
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
      ? `“本月商船沉没已达${state.currentReport.totalMerchantLost}千吨，绝不可写入公报，否则民心必乱。”`
      : '“海军省会配合隐匿船厂抢修实情。”';

  figures.koga.trust = clamp(figures.koga.trust + (rendered.discrepancyScore <= 30 ? 3 : -3), 0, 100);
  figures.koga.lastComment =
    rO.battleships + rO.carriers > 0 && claims.ownBattleships + claims.ownCarriers === 0
      ? '“主力舰沉伤终究纸包不住火，水兵家眷的抚恤通知早晚会传遍军港。”'
      : '“舰队整补尚需时日，望大本营勿催逼无谓决战。”';

  figures.ozawa.trust = clamp(figures.ozawa.trust + (rendered.discrepancyScore <= 35 ? 3 : -3), 0, 100);
  figures.ozawa.lastComment =
    claims.alliedAircraft > rA.aircraft + 60
      ? '“前线飞行员最清楚天上有多少美机！大本营报击落敌机数百架，只会令母舰飞行员愈发绝望。”'
      : '“航空战消耗惊人，唯盼国内飞行员补充能跟上前线损耗。”';

  figures.yonai.trust = clamp(figures.yonai.trust + (rendered.discrepancyScore <= 25 ? 4 : -4), 0, 100);
  figures.yonai.stance = nextRealism >= 62 ? '主和' : '慎重';
  figures.yonai.lastComment =
    rendered.discrepancyScore > 50
      ? '“报纸印击沉敌航母越响亮，东京湾的油槽与飞机制造厂就越绝望。”'
      : '“难得这份公报保留了几分清醒余地。”';

  figures.kido.trust = clamp(figures.kido.trust + Math.round(draft.cabinetBias * 0.6), 0, 100);
  figures.kido.stance = nextRealism >= 68 ? '主和' : nextRealism >= 52 ? '焦虑' : '慎重';
  figures.kido.lastComment =
    nextCredibility < 40
      ? '“民间风传街头已不信报纸之击沉战果数，此风若长，实非宫中所愿见。”'
      : '“已将真实舰船战损呈御览，对外发表尚在可控之内。”';

  figures.shigemitsu.trust = clamp(figures.shigemitsu.trust + (rendered.discrepancyScore < 30 ? 3 : -3), 0, 100);
  figures.shigemitsu.stance = nextRealism >= 58 ? '主和' : '慎重';
  figures.shigemitsu.lastComment =
    claims.alliedCarriers > rA.carriers + 1 || claims.alliedBattleships > rA.battleships + 1
      ? '“外电纷纷嘲讽东京连击沉美军航母战舰都已超出美方现役总数，驻外使节无颜以对。”'
      : '“驻中立国使节回报，此期战报尚具一定参考价值。”';

  const publicReaction =
    sealType === 'SUPPRESSED'
      ? '内阁下达不许可刊载令，坊间流言四起，黑市传闻前线遭遇重大挫折。'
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
    flags: sim.flags,
    currentReport: sim.report,
    currentDrafts: nextDrafts,
    pendingTurningPoint: turningPoint,
  };
}
