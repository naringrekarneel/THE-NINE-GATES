import React, { useEffect, useMemo, useState } from 'react';
import { SaveData } from '../utils/saveState';
import { AshParticles } from './AshParticles';
import { ChapterSelectModal } from './ChapterSelectModal';
import { ExtrasModal } from './ExtrasModal';
import { MenuAuraOverlay } from './MenuAuraOverlay';
import { OptionsModal } from './OptionsModal';

const MOTHER_TEACHING =
  'Stand again, even when the world wants you on your knees.';

interface TitleScreenProps {
  save: SaveData;
  onStartNewGame: () => void;
  onStartDuel: () => void;
  onStartPart2: () => void;
  onStartCourtyard: () => void;
  onStartCh2: () => void;
  onResetSave: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

type MenuActionId =
  | 'continue'
  | 'new-game'
  | 'chapter-select'
  | 'training-grounds'
  | 'settings'
  | 'credits'
  | 'quit';

interface MenuItem {
  id: MenuActionId;
  label: string;
  topPct: number;
  disabled?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  onStartNewGame,
  onStartDuel,
  onStartPart2,
  onStartCourtyard,
  onStartCh2,
  onResetSave,
  muted,
  onToggleMute,
}) => {
  const [modal, setModal] = useState<
    'none' | 'chapters' | 'options' | 'extras' | 'quit' | 'farewell'
  >('none');

  const canContinue = save.prologueCompleted;

  // Exact Y positions aligned pixel-for-pixel onto the 7 carved stone frames in menu-stickman.webp
  const menuItems: MenuItem[] = useMemo(
    () => [
      { id: 'continue', label: 'CONTINUE', topPct: 43.3, disabled: !canContinue },
      { id: 'new-game', label: 'NEW GAME', topPct: 49.9 },
      { id: 'chapter-select', label: 'CHAPTER SELECT', topPct: 56.5 },
      { id: 'training-grounds', label: 'TRAINING GROUNDS', topPct: 63.1 },
      { id: 'settings', label: 'SETTINGS', topPct: 69.7 },
      { id: 'credits', label: 'CREDITS', topPct: 76.2 },
      { id: 'quit', label: 'QUIT', topPct: 82.8 },
    ],
    [canContinue]
  );

  const [activeIndex, setActiveIndex] = useState<number>(() => (canContinue ? 0 : 1));
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1920,
    vh: typeof window !== 'undefined' ? window.innerHeight : 1080,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const aspect = viewport.vw / Math.max(1, viewport.vh);
  const isPortraitLayout = aspect < 1.18;

  // Compute full-bleed responsive 16:9 stage geometry for landscape devices (zero black bars, zero clipped buttons)
  const coverW = Math.max(viewport.vw, viewport.vh * (16 / 9));
  const coverH = coverW * (9 / 16);
  let stageW = coverW;
  let stageH = coverH;
  let stageLeft = 0;
  let stageTop = 0;
  let maskEdges = false;

  if (coverH > viewport.vh) {
    // Wider than 16:9 (ultrawide): limit vertical zoom so title & QUIT button stay unclipped
    stageH = Math.min(coverH, viewport.vh * 1.1);
    stageW = stageH * (16 / 9);
    stageLeft = (viewport.vw - stageW) * 0.5;
    stageTop = (viewport.vh - stageH) * 0.45;
    maskEdges = stageW < viewport.vw - 2;
  } else if (coverW > viewport.vw) {
    // Narrower than 16:9 (16:10, 3:2, 4:3): keep left carved stone menu buttons comfortably inside frame
    const cropLeft = Math.min((stageW - viewport.vw) * 0.25, stageW * 0.045);
    stageLeft = -cropLeft;
    stageTop = 0;
  }

  useEffect(() => {
    setActiveIndex(canContinue ? 0 : 1);
  }, [canContinue]);

  const activateItem = (item: MenuItem) => {
    if (item.disabled) return;
    switch (item.id) {
      case 'continue':
        onStartCourtyard();
        break;
      case 'new-game':
        onStartNewGame();
        break;
      case 'training-grounds':
        onStartDuel();
        break;
      case 'chapter-select':
        setModal('chapters');
        break;
      case 'settings':
        setModal('options');
        break;
      case 'credits':
        setModal('extras');
        break;
      case 'quit':
        setModal('quit');
        break;
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modal !== 'none') {
        if (e.key === 'Escape') {
          setModal('none');
        }
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setActiveIndex((prev) => {
          let next = (prev + 1) % menuItems.length;
          if (menuItems[next].disabled) next = (next + 1) % menuItems.length;
          return next;
        });
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setActiveIndex((prev) => {
          let next = (prev - 1 + menuItems.length) % menuItems.length;
          if (menuItems[next].disabled) next = (next - 1 + menuItems.length) % menuItems.length;
          return next;
        });
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const item = menuItems[activeIndex];
        if (item) activateItem(item);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (modal === 'farewell') {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center bg-[#06080d] px-6 text-center text-[#e6e1d6] animate-fade-in-slow">
        <AshParticles count={18} emberRatio={0.22} />
        <p className="font-display text-xs uppercase tracking-[0.38em] text-[#f5d076]/70">
          Chapter I Complete
        </p>
        <p className="mt-4 max-w-md font-body text-2xl italic text-[#cfd6e5]">
          &ldquo;{MOTHER_TEACHING}&rdquo;
        </p>
        <button
          type="button"
          onClick={() => setModal('none')}
          className="mt-8 border border-[#f5d076]/55 bg-[#131826]/80 px-7 py-2.5 font-display text-xs uppercase tracking-[0.26em] text-[#f5d076] transition hover:bg-[#f5d076]/15"
        >
          Return to Menu
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#06080d] text-[#e6e1d6]">
      {/* Seamless full-bleed cavern backdrop for extreme ultrawide / portrait screens */}
      <img
        src="./assets/menu-stickman.webp"
        alt=""
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover ${
          isPortraitLayout
            ? 'object-[70%_40%] opacity-90'
            : 'scale-110 opacity-45 blur-xl'
        }`}
        draggable={false}
      />

      {isPortraitLayout ? (
        /* Portrait / narrow mobile & tablet full-bleed layout */
        <div className="relative flex h-full w-full flex-col items-center justify-between px-6 py-10">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#06080d]/85 via-[#06080d]/35 to-[#06080d]/92" />
          <AshParticles count={18} emberRatio={0.42} />

          <div className="relative z-10 mt-4 text-center">
            <p className="font-display text-[10px] uppercase tracking-[0.42em] text-[#f5d076]/80">
              Stickman Edition · Prototype
            </p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-[0.18em] text-[#f3ede0] text-gold-glow sm:text-5xl">
              THE NINE GATES
            </h1>
          </div>

          <nav
            aria-label="Main Menu"
            className="relative z-10 flex w-full max-w-xs flex-col gap-2.5 pb-4"
          >
            {menuItems.map((item, idx) => {
              const isActive = activeIndex === idx && !item.disabled;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onMouseEnter={() => {
                    if (!item.disabled) setActiveIndex(idx);
                  }}
                  onClick={() => activateItem(item)}
                  className={`relative flex w-full items-center justify-center border px-4 py-2.5 font-display text-xs font-semibold tracking-[0.16em] backdrop-blur-[3px] transition-all duration-200 focus:outline-none ${
                    item.disabled
                      ? 'cursor-not-allowed border-[#2c3442]/70 bg-[#0d111a]/65 text-[#6f747d]/70'
                      : isActive
                      ? 'border-[#ffb347]/95 bg-gradient-to-r from-[#5a3118]/85 via-[#703d1d]/80 to-[#5a3118]/85 text-[#fff5dc] shadow-[0_0_22px_rgba(255,148,42,0.45)]'
                      : 'border-[#5a4a3a]/70 bg-[#0d111a]/78 text-[#e3dac7] hover:border-[#f5d076]/75 hover:text-[#fff5dc]'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      ) : (
        /* Full-bleed edge-to-edge responsive 16:9 stage for landscape devices */
        <div
          className="absolute overflow-hidden"
          style={{
            width: `${stageW}px`,
            height: `${stageH}px`,
            left: `${stageLeft}px`,
            top: `${stageTop}px`,
            ...(maskEdges
              ? {
                  WebkitMaskImage:
                    'linear-gradient(to right, transparent 0%, black 7%, black 93%, transparent 100%)',
                  maskImage:
                    'linear-gradient(to right, transparent 0%, black 7%, black 93%, transparent 100%)',
                }
              : {}),
          }}
        >
          <img
            src="./assets/menu-stickman.webp"
            alt="The Nine Gates — Stickman Edition Menu"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
            draggable={false}
          />

          {/* Animated auras on Awakened Warrior, ornate flaming sword, braziers & Demon Gate */}
          <MenuAuraOverlay />

          {/* Subtle drifting cavern ash */}
          <AshParticles count={18} emberRatio={0.42} />

          {/* 7 Real Interactive Stone Buttons locked cleanly onto the carved plates */}
          <nav aria-label="Main Menu">
            {menuItems.map((item, idx) => {
              const isActive = activeIndex === idx && !item.disabled;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onMouseEnter={() => {
                    if (!item.disabled) setActiveIndex(idx);
                  }}
                  onClick={() => activateItem(item)}
                  className={`group absolute flex items-center justify-center font-display font-semibold tracking-[0.09em] transition-all duration-200 focus:outline-none ${
                    item.disabled
                      ? 'cursor-not-allowed text-[#6f747d]/65'
                      : isActive
                      ? 'border border-[#ffb347]/95 bg-gradient-to-r from-[#5a3118]/78 via-[#703d1d]/72 to-[#5a3118]/78 text-[#fff5dc] shadow-[0_0_22px_rgba(255,148,42,0.52),inset_0_0_16px_rgba(255,178,72,0.28)]'
                      : 'text-[#e3dac7] hover:text-[#fff5dc]'
                  }`}
                  style={{
                    left: '7.9%',
                    width: '18.0%',
                    top: `${item.topPct}%`,
                    height: '4.9%',
                    fontSize: 'clamp(0.68rem, 1.2vw, 1.2rem)',
                    textShadow: isActive
                      ? '0 0 12px rgba(255, 196, 88, 0.72), 0 1px 4px rgba(0, 0, 0, 0.95)'
                      : '0 1px 4px rgba(0, 0, 0, 0.92)',
                  }}
                >
                  {isActive && (
                    <svg
                      viewBox="0 0 64 20"
                      className="pointer-events-none absolute -left-[22%] h-[68%] w-auto drop-shadow-[0_0_8px_rgba(255,176,62,0.95)] animate-subtle-pulse"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="selSword" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#d97724" />
                          <stop offset="55%" stopColor="#f5d076" />
                          <stop offset="100%" stopColor="#fffdf2" />
                        </linearGradient>
                      </defs>
                      <rect x="2" y="8" width="12" height="4" rx="1" fill="#c47a26" />
                      <circle cx="3" cy="10" r="2.6" fill="#f5d076" />
                      <rect x="14" y="3" width="3.5" height="14" rx="1" fill="#f5d076" />
                      <polygon points="17.5,6.5 52,6.5 63,10 52,13.5 17.5,13.5" fill="url(#selSword)" />
                    </svg>
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Audio toggle anchored cleanly to viewport corner */}
      <button
        type="button"
        onClick={onToggleMute}
        className="absolute right-6 top-5 z-20 border border-[#f5d076]/30 bg-[#090b10]/70 px-3 py-1 font-display text-[10px] uppercase tracking-[0.24em] text-[#d5cbb8] backdrop-blur-[2px] transition hover:border-[#f5d076]/75 hover:text-[#f5d076]"
      >
        {muted ? 'Audio: Off' : 'Audio: On'}
      </button>

      {/* Modals */}
      {modal === 'chapters' && (
        <ChapterSelectModal
          onSelectPart1={() => {
            setModal('none');
            onStartNewGame();
          }}
          onSelectDuel={() => {
            setModal('none');
            onStartDuel();
          }}
          onSelectPart2={() => {
            setModal('none');
            onStartPart2();
          }}
          onSelectCourtyard={() => {
            setModal('none');
            onStartCourtyard();
          }}
          onSelectCh2={() => {
            setModal('none');
            onStartCh2();
          }}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'options' && (
        <OptionsModal
          muted={muted}
          save={save}
          onToggleMute={onToggleMute}
          onStartPart1={() => {
            setModal('none');
            onStartNewGame();
          }}
          onStartDuel={() => {
            setModal('none');
            onStartDuel();
          }}
          onStartPart2={() => {
            setModal('none');
            onStartPart2();
          }}
          onStartCh2={() => {
            setModal('none');
            onStartCh2();
          }}
          onResetSave={onResetSave}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'extras' && <ExtrasModal onClose={() => setModal('none')} />}

      {modal === 'quit' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#05060a]/82 px-4 backdrop-blur-[3px] animate-fade-in-slow"
          onClick={() => setModal('none')}
        >
          <div
            className="w-full max-w-sm border border-[#f5d076]/35 bg-[#0b0e16]/95 p-7 text-center shadow-[0_24px_70px_rgba(0,0,0,0.88)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-2xl tracking-[0.2em] text-[#f3ede0]">
              Leave the Gate?
            </h2>
            <p className="mt-3 font-body text-lg italic text-[#b9c2d6]">
              Your progress is saved automatically.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setModal('none')}
                className="min-w-[112px] border border-[#f5d076]/70 bg-[#f5d076]/15 px-5 py-2 font-display text-xs uppercase tracking-[0.22em] text-[#f5d076] transition hover:bg-[#f5d076]/25"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => setModal('farewell')}
                className="min-w-[112px] border border-[#3a4866] bg-[#131826] px-5 py-2 font-display text-xs uppercase tracking-[0.22em] text-[#b8c2d6] transition hover:border-[#ff7b39]/70 hover:text-[#f5d076]"
              >
                Quit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
