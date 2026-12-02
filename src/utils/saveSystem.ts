import { createInitialTheaters } from '../data/historicalOOB';
import { GameState, TheaterId } from '../types/game';

export interface SaveSlotData {
  slotId: string;
  label: string;
  savedAt: string;
  turn: number;
  dateLabel: string;
  morale: number;
  credibility: number;
  selectedTheaterId: TheaterId;
  gameState: GameState;
}

const AUTOSAVE_KEY = 'daihonei_autosave_v2';
const MANUAL_SLOT_PREFIX = 'daihonei_slot_v2_';

export const MANUAL_SLOT_IDS = ['slot_1', 'slot_2', 'slot_3'] as const;
export const MANUAL_SLOT_LABELS: Record<(typeof MANUAL_SLOT_IDS)[number], string> = {
  slot_1: '档案柜 · 甲号',
  slot_2: '档案柜 · 乙号',
  slot_3: '档案柜 · 丙号',
};

function formatTimeStamp(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${min}`;
}

export function saveAutosave(gameState: GameState, selectedTheaterId: TheaterId): void {
  if (gameState.phase === 'TITLE_MENU') return;
  try {
    const payload: SaveSlotData = {
      slotId: 'autosave',
      label: '自动战史档案',
      savedAt: formatTimeStamp(),
      turn: gameState.turn,
      dateLabel: gameState.dateLabel,
      morale: gameState.morale,
      credibility: gameState.credibility,
      selectedTheaterId,
      gameState,
    };
    window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or restricted context errors cleanly
  }
}

function hydrateSavedSlot(parsed: SaveSlotData): SaveSlotData | null {
  if (!parsed?.gameState?.theaters || !parsed.gameState.supply?.routeTelemetry) {
    return null;
  }
  const defaults = createInitialTheaters();
  const cleanedSaved: Partial<Record<TheaterId, (typeof defaults)['homeland']>> = {};
  (Object.keys(defaults) as TheaterId[]).forEach((tid) => {
    if (parsed.gameState.theaters[tid]) {
      cleanedSaved[tid] = parsed.gameState.theaters[tid];
    }
  });
  const mergedTheaters = { ...defaults, ...cleanedSaved };
  const safeSelectedTheaterId = mergedTheaters[parsed.selectedTheaterId] ? parsed.selectedTheaterId : 'homeland';
  return {
    ...parsed,
    selectedTheaterId: safeSelectedTheaterId,
    gameState: {
      ...parsed.gameState,
      theaters: mergedTheaters,
    },
  };
}

export function loadAutosave(): SaveSlotData | null {
  try {
    const raw = window.localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSlotData;
    return hydrateSavedSlot(parsed);
  } catch {
    return null;
  }
}

export function clearAutosave(): void {
  try {
    window.localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    // Ignore
  }
}

export function saveToManualSlot(
  slotId: (typeof MANUAL_SLOT_IDS)[number],
  gameState: GameState,
  selectedTheaterId: TheaterId
): SaveSlotData | null {
  try {
    const payload: SaveSlotData = {
      slotId,
      label: MANUAL_SLOT_LABELS[slotId],
      savedAt: formatTimeStamp(),
      turn: gameState.turn,
      dateLabel: gameState.dateLabel,
      morale: gameState.morale,
      credibility: gameState.credibility,
      selectedTheaterId,
      gameState,
    };
    window.localStorage.setItem(`${MANUAL_SLOT_PREFIX}${slotId}`, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

export function loadManualSlot(slotId: (typeof MANUAL_SLOT_IDS)[number]): SaveSlotData | null {
  try {
    const raw = window.localStorage.getItem(`${MANUAL_SLOT_PREFIX}${slotId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSlotData;
    return hydrateSavedSlot(parsed);
  } catch {
    return null;
  }
}

export function listManualSlots(): Array<{ slotId: (typeof MANUAL_SLOT_IDS)[number]; data: SaveSlotData | null }> {
  return MANUAL_SLOT_IDS.map((slotId) => ({
    slotId,
    data: loadManualSlot(slotId),
  }));
}

export function exportSaveJson(gameState: GameState, selectedTheaterId: TheaterId): void {
  const payload: SaveSlotData = {
    slotId: 'export',
    label: '大本营战史导出档',
    savedAt: formatTimeStamp(),
    turn: gameState.turn,
    dateLabel: gameState.dateLabel,
    morale: gameState.morale,
    credibility: gameState.credibility,
    selectedTheaterId,
    gameState,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `大本营档案_第${gameState.turn}回_${gameState.year}${String(gameState.month).padStart(2, '0')}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
