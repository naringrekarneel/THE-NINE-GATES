import React from 'react';

interface ChapterSelectModalProps {
  onSelectPart1: () => void;
  onSelectDuel: () => void;
  onSelectPart2: () => void;
  onSelectCourtyard: () => void;
  onSelectCh2: () => void;
  onClose: () => void;
}

export const ChapterSelectModal: React.FC<ChapterSelectModalProps> = ({
  onSelectPart1,
  onSelectDuel,
  onSelectPart2,
  onSelectCourtyard,
  onSelectCh2,
  onClose,
}) => {
  const chapters = [
    {
      roman: 'I·1',
      title: 'The Courtyard Before Dawn',
      desc: 'Opening cutscene — the morning drill and the recruits’ mockery.',
      action: onSelectPart1,
      tag: 'Cutscene',
    },
    {
      roman: 'I·⚔1',
      title: 'Tether vs. The Veteran Trainer',
      desc: 'Hard sparring trial with 5 combat missions, parry signals & defense bar.',
      action: onSelectDuel,
      tag: 'Playable',
    },
    {
      roman: 'I·2',
      title: 'Home Threshold & Prayer',
      desc: 'Closing cutscene — Mother’s wisdom and Tether’s prayer.',
      action: onSelectPart2,
      tag: 'Cutscene',
    },
    {
      roman: 'I·⚔2',
      title: 'The First Courtyard Battle (Ashen Keeper Siege)',
      desc: 'Shield-wall defense, meteor crater, Recruit A & B, and 1v1 Demon Assault.',
      action: onSelectCourtyard,
      tag: 'Playable',
    },
    {
      roman: 'II',
      title: 'Before the Next Blow',
      desc: 'Chapter II cutscene (1080p) — following the First Courtyard Battle.',
      action: onSelectCh2,
      tag: 'Cutscene',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#05060a]/84 px-4 backdrop-blur-[3px] animate-fade-in-slow"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto border border-[#f5d076]/40 bg-[#0b0e16]/96 p-6 text-[#e6e1d6] shadow-[0_28px_80px_rgba(0,0,0,0.92)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-[#253047] pb-3">
          <div>
            <span className="font-display text-[10px] uppercase tracking-[0.36em] text-[#f5d076]/75">
              Chapter I · Complete
            </span>
            <h2 className="font-display text-2xl tracking-[0.22em] text-[#f3ede0]">
              Chapter Select
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#2f3b54] px-3 py-1 font-display text-xs uppercase tracking-[0.18em] text-[#a7b2c7] transition hover:border-[#f5d076]/60 hover:text-[#f5d076]"
          >
            Esc
          </button>
        </div>

        <div className="space-y-2.5">
          {chapters.map((ch) => (
            <button
              key={ch.roman}
              type="button"
              onClick={ch.action}
              className="group flex w-full items-center justify-between gap-4 border border-[#2a354d] bg-[#121724]/88 px-4 py-3 text-left transition hover:border-[#f5d076]/75 hover:bg-[#1b2235]"
            >
              <div className="flex items-center gap-4">
                <span className="flex h-9 w-12 shrink-0 items-center justify-center border border-[#f5d076]/40 font-display text-xs text-[#f5d076] group-hover:bg-[#f5d076]/15">
                  {ch.roman}
                </span>
                <div>
                  <h3 className="font-display text-sm tracking-[0.14em] text-[#f0e9da] group-hover:text-[#f5d076]">
                    {ch.title}
                  </h3>
                  <p className="font-body text-sm text-[#9aa6be]">{ch.desc}</p>
                </div>
              </div>
              <span className="shrink-0 font-display text-[10px] uppercase tracking-[0.2em] text-[#ff9d5c]">
                {ch.tag}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
