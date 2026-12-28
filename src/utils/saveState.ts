export interface SaveData {
  prologueCompleted: boolean;
  bossDefeated: boolean;
  deaths: number;
  bestBossPercentRemaining: number; // 100 = untouched, 0 = defeated
  lastSavedAt: string;
  muted: boolean;
}

const STORAGE_KEY = 'the_nine_gates_save_v1';

const DEFAULT_SAVE: SaveData = {
  prologueCompleted: false,
  bossDefeated: false,
  deaths: 0,
  bestBossPercentRemaining: 100,
  lastSavedAt: '',
  muted: false,
};

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      prologueCompleted: Boolean(parsed.prologueCompleted),
      bossDefeated: Boolean(parsed.bossDefeated),
      deaths: typeof parsed.deaths === 'number' ? parsed.deaths : 0,
      bestBossPercentRemaining:
        typeof parsed.bestBossPercentRemaining === 'number'
          ? Math.max(0, Math.min(100, parsed.bestBossPercentRemaining))
          : 100,
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : '',
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function updateSave(patch: Partial<SaveData>): SaveData {
  const next: SaveData = {
    ...loadSave(),
    ...patch,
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
  const fresh = { ...DEFAULT_SAVE };
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return fresh;
}
