import React, { useEffect, useState } from 'react';
import {
  ACTION_META,
  BINDINGS_CHANGED_EVENT,
  ControlAction,
  KeyBindings,
  assignBinding,
  formatBinding,
  loadKeyBindings,
  mouseButtonToCode,
  resetKeyBindings,
} from '../utils/keyBindings';

interface KeyBindingsEditorProps {
  compact?: boolean;
}

export const KeyBindingsEditor: React.FC<KeyBindingsEditorProps> = ({ compact = false }) => {
  const [bindings, setBindings] = useState<KeyBindings>(() => loadKeyBindings());
  const [listening, setListening] = useState<ControlAction | null>(null);
  const [notice, setNotice] = useState<string>('');

  useEffect(() => {
    const sync = () => setBindings(loadKeyBindings());
    window.addEventListener(BINDINGS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(BINDINGS_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!listening) return;

    const applyCode = (code: string) => {
      const { next, swappedWith } = assignBinding(bindings, listening, code);
      setBindings(next);
      if (swappedWith) {
        const other = ACTION_META.find((m) => m.id === swappedWith)?.label ?? swappedWith;
        setNotice(`Bound ${formatBinding(code)} (swapped with ${other})`);
      } else {
        setNotice(`Bound ${formatBinding(code)}`);
      }
      setListening(null);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListening(null);
        setNotice('Rebind cancelled');
        return;
      }
      // Ignore Meta / OS keys
      if (e.code === 'MetaLeft' || e.code === 'MetaRight') return;
      applyCode(e.code);
    };

    const onMouseDown = (e: MouseEvent) => {
      const code = mouseButtonToCode(e.button);
      if (!code) return;
      e.preventDefault();
      e.stopPropagation();
      applyCode(code);
    };

    const onCtx = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    // Defer attaching mouse listener by 1 tick so the click that started listening doesn't immediately bind MouseLeft
    const timer = window.setTimeout(() => {
      window.addEventListener('mousedown', onMouseDown, true);
      window.addEventListener('contextmenu', onCtx, true);
    }, 0);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousedown', onMouseDown, true);
      window.removeEventListener('contextmenu', onCtx, true);
    };
  }, [listening, bindings]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(t);
  }, [notice]);

  const handleReset = () => {
    setListening(null);
    setBindings(resetKeyBindings());
    setNotice('Restored default controls');
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="font-display text-xs uppercase tracking-[0.22em] text-[#e6e1d6]">
          Key Mapping
        </p>
        <div className="flex items-center gap-2">
          {notice && (
            <span className="font-body text-xs italic text-[#f5d076]">{notice}</span>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="border border-[#3a4866] px-2.5 py-0.5 font-display text-[9px] uppercase tracking-[0.18em] text-[#a7b2c7] transition hover:border-[#f5d076]/70 hover:text-[#f5d076]"
          >
            Reset Defaults
          </button>
        </div>
      </div>

      <div className={`grid gap-1.5 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {ACTION_META.map((meta) => {
          const isListening = listening === meta.id;
          return (
            <div
              key={meta.id}
              className="flex items-center justify-between gap-2 border border-[#222c42] bg-[#0e131f]/85 px-2.5 py-1.5"
            >
              <span className="font-body text-[14px] text-[#cfd6e5]">{meta.label}</span>
              <button
                type="button"
                onClick={() => {
                  setNotice('');
                  setListening(isListening ? null : meta.id);
                }}
                className={`min-w-[92px] border px-2.5 py-1 font-display text-[10px] uppercase tracking-[0.14em] transition ${
                  isListening
                    ? 'animate-pulse border-[#f5d076] bg-[#f5d076]/22 text-[#fff6dc] shadow-[0_0_12px_rgba(245,208,118,0.4)]'
                    : 'border-[#3a4866] bg-[#161e30] text-[#f5d076] hover:border-[#f5d076]/80 hover:bg-[#1f2940]'
                }`}
              >
                {isListening ? 'Press key…' : formatBinding(bindings[meta.id])}
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-2 font-body text-xs italic text-[#7e8ca6]">
        Click any key box, then press a keyboard key or mouse button (Left / Middle / Right). Duplicate keys swap automatically.
      </p>
    </div>
  );
};
