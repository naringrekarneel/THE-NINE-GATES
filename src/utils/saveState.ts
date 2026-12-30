export interface DuelMissionProgress {
  cleanHits: number;
  parries: number;
  sweepJumps: number;
  thrustDodges: number;
  fullCombo: number;
}

export const DUEL_MISSION_GOALS: DuelMissionProgress = {
  cleanHits: 6,
  parries: 2,
  sweepJumps: 2,
  thrustDodges: 2,
  fullCombo: 1,
};

export const DEFAULT_DUEL_MISSIONS: DuelMissionProgress = {
  cleanHits: 0,
  parries: 0,
  sweepJumps: 0,
  thrustDodges: 0,
  fullCombo: 0,
};

export interface SaveData {
  prologueCompleted: boolean;
  bossDefeated: boolean;
  deaths: number;
  bestBossPercentRemaining: number; // 100 = untouched, 0 = defeated
  duelMissions: DuelMissionProgress;
  lastSavedAt: string;
  muted: boolean;
}

const STORAGE_KEY = 'the_nine_gates_save_v1';

const DEFAULT_SAVE: SaveData = {
  prologueCompleted: false,
  bossDefeated: false,
  deaths: 0,
  bestBossPercentRemaining: 100,
  duelMissions: { ...DEFAULT_DUEL_MISSIONS },
  lastSavedAt: '',
  muted: false,
};

function clampMission(value: unknown, goal: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? value >= goal
      ? goal
      : 0
    : 0;
}

/**
 * Keeps only completed trials locked at their goal value; resets incomplete counters to 0.
 */
export function keepCompletedDuelMissions(
  raw?: Partial<DuelMissionProgress> | null
): DuelMissionProgress {
  return {
    cleanHits: clampMission(raw?.cleanHits, DUEL_MISSION_GOALS.cleanHits),
    parries: clampMission(raw?.parries, DUEL_MISSION_GOALS.parries),
    sweepJumps: clampMission(raw?.sweepJumps, DUEL_MISSION_GOALS.sweepJumps),
    thrustDodges: clampMission(raw?.thrustDodges, DUEL_MISSION_GOALS.thrustDodges),
    fullCombo: clampMission(raw?.fullCombo, DUEL_MISSION_GOALS.fullCombo),
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, duelMissions: { ...DEFAULT_DUEL_MISSIONS } };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      prologueCompleted: Boolean(parsed.prologueCompleted),
      bossDefeated: Boolean(parsed.bossDefeated),
      deaths: typeof parsed.deaths === 'number' ? parsed.deaths : 0,
      bestBossPercentRemaining:
        typeof parsed.bestBossPercentRemaining === 'number'
          ? Math.max(0, Math.min(100, parsed.bestBossPercentRemaining))
          : 100,
      duelMissions: keepCompletedDuelMissions(parsed.duelMissions),
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : '',
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE, duelMissions: { ...DEFAULT_DUEL_MISSIONS } };
  }
}

export function updateSave(patch: Partial<SaveData>): SaveData {
  const current = loadSave();
  const next: SaveData = {
    ...current,
    ...patch,
    duelMissions: patch.duelMissions
      ? keepCompletedDuelMissions(patch.duelMissions)
      : current.duelMissions,
    lastSavedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
  return next;
}

export function resetSave(): SaveData {
  const fresh: SaveData = {
    ...DEFAULT_SAVE,
    duelMissions: { ...DEFAULT_DUEL_MISSIONS },
  };
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return fresh;
}
