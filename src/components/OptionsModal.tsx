import React, { useState } from 'react';
import { SaveData } from '../utils/saveState';

interface OptionsModalProps {
  muted: boolean;
  save: SaveData;
  onToggleMute: () => void;
  onStartPart1: () => void;
  onStartDuel: () => void;
  onStartPart2: () => void;
  onResetSave: () => void;
  onClose: () => void;
}

export const OptionsModal: React.FC<OptionsModalProps> = ({
  muted,
  save,
  onToggleMute,
  onStartPart1,
  onStartDuel,
  onStartPart2,
  onResetSave,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#05060a]/80 px-4 backdrop-blur-[3px] animate-fade-in-slow"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg border border-[#f5d076]/35 bg-[#0b0e16]/95 p-7 shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-[#253047] pb-3">
          <div>
            <span className="font-display text-[10px] uppercase tracking-[0.36em] text-[#f5d076]/70">
              Sanctuary Settings
            </span>
            <h2 className="font-display text-2xl tracking-[0.22em] text-[#f3ede0]">
              Options
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="border border-[#2f3b54] px-2.5 py-1 font-display text-xs uppercase tracking-[0.18em] text-[#a7b2c7] transition hover:border-[#f5d076]/60 hover:text-[#f5d076]"
          >
            Esc
          </button>
        </div>

        {/* Audio Toggle */}
        <div className="flex items-center justify-between border-b border-[#1c2436] py-3.5">
          <div>
            <p className="font-display text-xs uppercase tracking-[0.22em] text-[#e6e1d6]">
              Audio
            </p>
            <p className="font-body text-sm text-[#8d9ab3]">
              Cutscene voiceover, blade impacts, and sparring chimes
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className={`min-w-[92px] border px-3 py-1.5 font-display text-[11px] uppercase tracking-[0.2em] transition ${
              !muted
                ? 'border-[#f5d076]/70 bg-[#f5d076]/15 text-[#f5d076]'
                : 'border-[#33405b] bg-[#131826] text-[#8d9ab3]'
            }`}
          >
            {muted ? 'Muted' : 'Active'}
          </button>
        </div>

        {/* Quick Navigation */}
        <div className="border-b border-[#1c2436] py-3.5">
          <p className="mb-2.5 font-display text-xs uppercase tracking-[0.22em] text-[#e6e1d6]">
            Scene Jump
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onStartPart1}
              className="border border-[#3a4866] bg-[#131826]/80 px-3.5 py-1.5 font-display text-[11px] uppercase tracking-[0.18em] text-[#cfd6e5] transition hover:border-[#f5d076]/70 hover:text-[#f5d076]"
            >
              Ch. I · Part I
            </button>
            <button
              type="button"
              onClick={onStartDuel}
              className="border border-[#3a4866] bg-[#131826]/80 px-3.5 py-1.5 font-display text-[11px] uppercase tracking-[0.18em] text-[#cfd6e5] transition hover:border-[#ff7b39]/70 hover:text-[#f5d076]"
            >
              Trainer Duel
            </button>
            <button
              type="button"
              onClick={onStartPart2}
              className="border border-[#3a4866] bg-[#131826]/80 px-3.5 py-1.5 font-display text-[11px] uppercase tracking-[0.18em] text-[#cfd6e5] transition hover:border-[#f5d076]/70 hover:text-[#f5d076]"
            >
              Ch. I · Part II
            </button>
          </div>
        </div>

        {/* Controls Summary */}
        <div className="border-b border-[#1c2436] py-3.5">
          <p className="mb-2 font-display text-xs uppercase tracking-[0.22em] text-[#e6e1d6]">
            Controls
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-body text-[15px] text-[#aeb9cf]">
            <span><strong className="text-[#f5d076]">A / D</strong> — Move Left / Right</span>
            <span><strong className="text-[#f5d076]">Space</strong> — Jump Low Sweep</span>
            <span><strong className="text-[#f5d076]">Left Click</strong> — Attack (3-Hit)</span>
            <span><strong className="text-[#f5d076]">Right Click</strong> — Block / Parry</span>
            <span><strong className="text-[#f5d076]">Left Shift</strong> — Dodge Roll</span>
            <span><strong className="text-[#f5d076]">R</strong> — Restart Duel</span>
          </div>
        </div>

        {/* Save Data Management */}
        <div className="flex items-center justify-between pt-4">
          <div className="font-body text-sm text-[#8d9ab3]">
            Chapter I Part II:{' '}
            <span className="text-[#f5d076]">
              {save.prologueCompleted ? 'Unlocked' : 'Locked'}
            </span>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="border border-[#5c2c2c] px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.2em] text-[#d98a7c] transition hover:border-[#ff7b39] hover:text-[#ffb4a2]"
            >
              Reset Save
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
                className="border border-[#ff5a3a] bg-[#ff5a3a]/20 px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.18em] text-[#ffd4cb]"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="border border-[#2f3b54] px-2.5 py-1.5 font-display text-[10px] uppercase tracking-[0.18em] text-[#9aa6be]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
