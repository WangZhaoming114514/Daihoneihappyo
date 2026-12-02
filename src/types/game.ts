export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type TurnHalf = '上旬' | '下旬';

export type StartYearId = 1941 | 1942 | 1943 | 1944 | 1945;

export type TheaterId =
  | 'homeland'
  | 'korea'
  | 'manchuria'
  | 'vladivostok'
  | 'beiping'
  | 'nanjing'
  | 'wuhan'
  | 'guangzhou'
  | 'chongqing'
  | 'taiwan'
  | 'hongkong'
  | 'indochina'
  | 'siam'
  | 'burma'
  | 'calcutta'
  | 'malaya'
  | 'dei'
  | 'philippines'
  | 'okinawa'
  | 'iwo_jima'
  | 'marianas'
  | 'truk'
  | 'rabaul'
  | 'solomons'
  | 'australia'
  | 'wake'
  | 'midway'
  | 'hawaii';

export type FactionCode = 'IJA' | 'IJN' | 'THAI' | 'ALLIES';

export type AustraliaStage = 'NONE' | 'AIR_RAID' | 'SEA_BLOCKADE' | 'LANDING_ASSAULT' | 'OCCUPIED';

export interface UnitFormation {
  id: string;
  name: string;
  faction: FactionCode;
  unitType: 'FLEET' | 'ARMY' | 'AIR';
  commander: string;
  strength: number;
  maxStrength: number;
  notes: string;
}

export interface TheaterState {
  id: TheaterId;
  name: string;
  japaneseName: string;
  lon: number;
  lat: number;
  axisControl: number;
  supplyLevel: number; // 0-100 computed via directed capacity logistics network
  isolated: boolean; // True if no unbroken directed path from homeland/manchuria
  supplyPath: TheaterId[]; // Traced directed path from supply source
  supplyNote: string;
  hubCapacityKt: number; // Port / rail / airfield throughput ceiling (千吨/半月)
  supplyDemandKt: number; // Garrison + combat consumption (千吨/半月)
  supplyDeliveredKt: number; // Actual cargo delivered (千吨/半月)
  priorityTier: 1 | 2 | 3 | 4; // Logistics allocation priority (1=highest)
  axisPower: number;
  alliedPower: number;
  activeFront: boolean;
  australiaStage?: AustraliaStage;
  units: UnitFormation[];
}

export interface SupplyRoute {
  id: string;
  from: TheaterId;
  to: TheaterId;
  kind: 'SEA' | 'LAND' | 'AIR';
  bidirectional: boolean;
  capacityKt: number;
  baseRisk: number;
  note: string;
}

export interface RouteTelemetry {
  routeId: string;
  from: TheaterId;
  to: TheaterId;
  kind: 'SEA' | 'LAND' | 'AIR';
  active: boolean;
  capacityKt: number;
  effectiveCapacityKt: number;
  interceptedKt: number;
  utilizationPct: number;
}

export interface SupplyNetworkState {
  merchantFleetTons: number; // 万吨 (10k GRT), starts 630
  requiredTonnage: number; // 万吨 needed to supply all active fronts
  supplyEfficiency: number; // % 0-100
  escortReadiness: number; // % 0-100 ASW & convoy escort priority
  oilStockpile: number; // 万桶, starts 4300
  oilEfficiency: number; // continuous 0.42 - 1.00 operational fuel modifier
  oilDeltaLastTurn: number; // net oil change per turn
  deiConnected: boolean; // True if DEI oilfields have valid return tanker route to Homeland
  thaiCooperation: number; // 0-100 Thai-Japanese joint war cooperation
  axisCarriersActive: number;
  axisBattleshipsActive: number;
  alliedCarriersActive: number;
  routeTelemetry: RouteTelemetry[];
}

export interface LossBreakdown {
  carriers: number;
  battleships: number;
  escorts: number;
  aircraft: number;
}

export interface BattleOutcome {
  theaterId: TheaterId;
  theaterName: string;
  intensity: 'SKIRMISH' | 'CAMPAIGN' | 'DECISIVE';
  attacker: 'AXIS' | 'ALLIES';
  ijaCasualties: number;
  ijnLosses: LossBreakdown;
  ijnMerchantTonsLost: number; // in 千吨
  alliedLosses: LossBreakdown;
  alliedCasualties: number;
  controlDelta: number;
  summary: string;
}

export interface RealTurnReport {
  turn: number;
  dateLabel: string;
  historicalContextNote?: string;
  battles: BattleOutcome[];
  totalIjaCasualties: number;
  totalIjnLosses: LossBreakdown;
  totalMerchantLost: number; // 千吨
  merchantBuilt: number; // 千吨
  oilDelta: number; // 万桶
  isolatedTheaters: string[];
  totalAlliedLosses: LossBreakdown;
  totalAlliedCasualties: number;
  strategicSummary: string;
}

export interface PublishedClaims {
  alliedCarriers: number;
  alliedBattleships: number;
  alliedEscorts: number;
  alliedAircraft: number;
  ownCarriers: number;
  ownBattleships: number;
  ownEscorts: number;
  ownAircraft: number;
}

export type DraftSource = 'ARMY' | 'NAVY' | 'CABINET';
export type SealType = 'STANDARD' | 'TOP_SECRET' | 'SUPPRESSED';

export interface CommuniqueDraft {
  id: string;
  source: DraftSource;
  sourceLabel: string;
  headline: string;
  bodyTemplate: string;
  recommendedClaims: PublishedClaims;
  armyBias: number;
  navyBias: number;
  cabinetBias: number;
  toneNote: string;
}

export type FigureId =
  | 'tojo'
  | 'sugiyama'
  | 'terauchi'
  | 'yamashita'
  | 'umezu'
  | 'anami'
  | 'yamamoto'
  | 'nagano'
  | 'shimada'
  | 'koga'
  | 'ozawa'
  | 'yonai'
  | 'kido'
  | 'shigemitsu';

export type FigureStance = '主战' | '慎重' | '焦虑' | '主和' | '阵亡' | '下野';

export interface HistoricalFigure {
  id: FigureId;
  name: string;
  title: string;
  faction: 'ARMY' | 'NAVY' | 'CABINET';
  trust: number;
  stance: FigureStance;
  alive: boolean;
  inOffice: boolean;
  lastComment: string;
}

export interface TurningPointChoice {
  id: string;
  label: string;
  description: string;
  sealTag: string;
}

export interface TurningPointEvent {
  id: string;
  dateLabel: string;
  historicalDateNote: string;
  title: string;
  category: 'MANDATORY' | 'DIVERGENCE';
  diverged: boolean;
  summary: string;
  politicalCause: string;
  choices: TurningPointChoice[];
}

export interface PublishedArchiveEntry {
  turn: number;
  dateLabel: string;
  headline: string;
  sourceLabel: string;
  sealType: SealType;
  realReport: RealTurnReport;
  claims: PublishedClaims;
  admittedOwnCasualties: number;
  discrepancyScore: number;
  publicReaction: string;
  moraleAfter: number;
  credibilityAfter: number;
}

export interface GameState {
  phase: GamePhase;
  turn: number;
  year: number;
  month: number;
  half: TurnHalf;
  dateLabel: string;
  morale: number;
  credibility: number;
  interserviceTrust: number;
  cabinetRealism: number;
  supply: SupplyNetworkState;
  flags: {
    hongkongFallen: boolean;
    singaporeFallen: boolean;
    deiCaptured: boolean;
    doolittleRaided: boolean;
    midwayAlerted: boolean;
    midwayFought: boolean;
    guadalcanalStarted: boolean;
    guadalcanalEvacuated: boolean;
    yamamotoSurvived: boolean | null;
    perimeterTightened: boolean;
    tojoResigned: boolean;
    homelandBombing: boolean;
    peaceChannelOpen: boolean;
    australiaStage: AustraliaStage;
    oob1942Reorg: boolean;
    oob1944Reorg: boolean;
  };
  theaters: Record<TheaterId, TheaterState>;
  figures: Record<FigureId, HistoricalFigure>;
  currentReport: RealTurnReport;
  currentDrafts: CommuniqueDraft[];
  pendingTurningPoint: TurningPointEvent | null;
  archive: PublishedArchiveEntry[];
  ending: {
    id: string;
    title: string;
    subtitle: string;
    verdict: string;
    historicalComparison: string;
  } | null;
  lastHeadline: string;
  lastPublicReaction: string;
}
