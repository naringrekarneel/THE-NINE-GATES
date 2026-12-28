export type ControlAction =
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'attack'
  | 'block'
  | 'dodge'
  | 'restart';

export type KeyBindings = Record<ControlAction, string>;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  jump: 'Space',
  attack: 'MouseLeft',
  block: 'MouseRight',
  dodge: 'ShiftLeft',
  restart: 'KeyR',
};

export const ACTION_META: Array<{ id: ControlAction; label: string; short: string }> = [
  { id: 'moveLeft', label: 'Move Left', short: 'Left' },
  { id: 'moveRight', label: 'Move Right', short: 'Right' },
  { id: 'jump', label: 'Jump (Low Sweep)', short: 'Jump' },
  { id: 'attack', label: 'Attack (3-Hit Combo)', short: 'Attack' },
  { id: 'block', label: 'Block / Perfect Parry', short: 'Block' },
  { id: 'dodge', label: 'Dodge Roll (I-Frames)', short: 'Dodge' },
  { id: 'restart', label: 'Restart Duel', short: 'Restart' },
];

const STORAGE_KEY = 'the_nine_gates_controls_v1';
export const BINDINGS_CHANGED_EVENT = 'tng-bindings-changed';

export function loadKeyBindings(): KeyBindings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEY_BINDINGS };
    const parsed = JSON.parse(raw) as Partial<KeyBindings>;
    return {
      moveLeft: typeof parsed.moveLeft === 'string' ? parsed.moveLeft : DEFAULT_KEY_BINDINGS.moveLeft,
      moveRight: typeof parsed.moveRight === 'string' ? parsed.moveRight : DEFAULT_KEY_BINDINGS.moveRight,
      jump: typeof parsed.jump === 'string' ? parsed.jump : DEFAULT_KEY_BINDINGS.jump,
      attack: typeof parsed.attack === 'string' ? parsed.attack : DEFAULT_KEY_BINDINGS.attack,
      block: typeof parsed.block === 'string' ? parsed.block : DEFAULT_KEY_BINDINGS.block,
      dodge: typeof parsed.dodge === 'string' ? parsed.dodge : DEFAULT_KEY_BINDINGS.dodge,
      restart: typeof parsed.restart === 'string' ? parsed.restart : DEFAULT_KEY_BINDINGS.restart,
    };
  } catch {
    return { ...DEFAULT_KEY_BINDINGS };
  }
}

export function saveKeyBindings(bindings: KeyBindings): KeyBindings {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(BINDINGS_CHANGED_EVENT));
  return bindings;
}

export function resetKeyBindings(): KeyBindings {
  return saveKeyBindings({ ...DEFAULT_KEY_BINDINGS });
}

/** Assigns newCode to action; if another action already uses it, swaps them cleanly. */
export function assignBinding(
  current: KeyBindings,
  action: ControlAction,
  newCode: string
): { next: KeyBindings; swappedWith?: ControlAction } {
  const previousCode = current[action];
  if (previousCode === newCode) {
    return { next: current };
  }
  const next: KeyBindings = { ...current, [action]: newCode };
  let swappedWith: ControlAction | undefined;
  for (const meta of ACTION_META) {
    if (meta.id !== action && current[meta.id] === newCode) {
      next[meta.id] = previousCode;
      swappedWith = meta.id;
      break;
    }
  }
  saveKeyBindings(next);
  return { next, swappedWith };
}

export function mouseButtonToCode(button: number): string | null {
  if (button === 0) return 'MouseLeft';
  if (button === 1) return 'MouseMiddle';
  if (button === 2) return 'MouseRight';
  return null;
}

export function isMouseBinding(code: string): boolean {
  return code === 'MouseLeft' || code === 'MouseMiddle' || code === 'MouseRight';
}

export function formatBinding(code: string, compact = false): string {
  if (code === 'MouseLeft') return compact ? 'LMB' : 'Left Click';
  if (code === 'MouseRight') return compact ? 'RMB' : 'Right Click';
  if (code === 'MouseMiddle') return compact ? 'MMB' : 'Middle Click';
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft') return compact ? 'Shift' : 'Left Shift';
  if (code === 'ShiftRight') return compact ? 'R-Shift' : 'Right Shift';
  if (code === 'ControlLeft') return compact ? 'Ctrl' : 'Left Ctrl';
  if (code === 'ControlRight') return compact ? 'R-Ctrl' : 'Right Ctrl';
  if (code === 'AltLeft') return compact ? 'Alt' : 'Left Alt';
  if (code === 'AltRight') return compact ? 'R-Alt' : 'Right Alt';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export function isBindingHeld(
  code: string,
  keys: Set<string>,
  mouseButtons: Set<string>
): boolean {
  return isMouseBinding(code) ? mouseButtons.has(code) : keys.has(code);
}

export function isBindingJustPressed(
  code: string,
  justPressedKeys: Set<string>,
  justPressedMouse: Set<string>
): boolean {
  return isMouseBinding(code)
    ? justPressedMouse.has(code)
    : justPressedKeys.has(code);
}
