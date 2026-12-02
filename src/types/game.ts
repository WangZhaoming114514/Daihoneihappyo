export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type TurnHalf = '上旬' | '下旬';

export type TheaterId =
  | 'homeland'
  | 'manchuria'
  | 'china'
  | 'taiwan'
  | 'hongkong'
  | 'indochina'
  | 'siam'
  | 'burma'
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

export type FactionCode = 'IJA' | 'IJN' | 'ALLIES';

export interface UnitFormation {
  id: string;
  name: string;
  faction: FactionCode;
  unitType: 'FLEET' | 'ARMY' | 'AIR';
  commander: string;
  strength: number; // 0-100
  maxStrength: number;
  notes: string;
}

export interface TheaterState {
  id: TheaterId;
  name: string;
  japaneseName: string;
  lon: number; // 94..208 (east-continuous)
  lat: number; // -16..50
  axisControl: number; // 0 = full Allied, 100 = full Axis
  supplyLevel: number; // 0-100 Japanese supply integrity
  axisPower: number; // Abstract combat power
  alliedPower: number;
  activeFront: boolean;
  units: UnitFormation[];
}

export interface SupplyRoute {
  from: TheaterId;
  to: TheaterId;
  kind: 'SEA' | 'LAND' | 'AIR';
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
  ijnMerchantTonsLost: number;
  alliedLosses: LossBreakdown;
  alliedCasualties: number;
  controlDelta: number;
  summary: string;
}

export interface RealTurnReport {
  turn: number;
  dateLabel: string;
  battles: BattleOutcome[];
  totalIjaCasualties: number;
  totalIjnLosses: LossBreakdown;
  totalMerchantLost: number;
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
  flags: {
    singaporeFallen: boolean;
    doolittleRaided: boolean;
    midwayAlerted: boolean;
    midwayFought: boolean;
    guadalcanalStarted: boolean;
    yamamotoSurvived: boolean | null;
    tojoResigned: boolean;
    homelandBombing: boolean;
    peaceChannelOpen: boolean;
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
