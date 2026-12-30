import React, { useEffect, useRef, useState } from 'react';

interface CutscenePlayerProps {
  src: string;
  title?: string;
  subtitle?: string;
  skipLabel?: string;
  muted: boolean;
  onToggleMute: () => void;
  onComplete: () => void;
}

export const CutscenePlayer: React.FC<CutscenePlayerProps> = ({
  src,
  title = 'The Courtyard Before Dawn',
  subtitle = 'The Nine Gates · Chapter I',
  skipLabel = 'Skip to Fight →',
  muted,
  onToggleMute,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const [needsClickToPlay, setNeedsClickToPlay] = useState(false);
  const finishingRef = useRef(false);

  const finishCutscene = () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 520);
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
  }, [muted]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback if browser blocks autoplay with audio
        setNeedsClickToPlay(true);
      });
    }
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (needsClickToPlay) {
      setNeedsClickToPlay(false);
      void v.play();
      setPaused(false);
      return;
    }
    if (v.paused) {
      void v.play();
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        finishCutscene();
      } else if (e.key === 'm' || e.key === 'M') {
        onToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#040509] transition-opacity duration-500 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="auto"
        onClick={togglePlay}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
        }}
        onEnded={finishCutscene}
        onError={() => {
          // Gracefully proceed if video cannot load
          finishCutscene();
        }}
        className="h-full w-full cursor-pointer object-contain [@media(min-aspect-ratio:5/4)]:object-cover"
      />

      {/* Minimal top overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-[#040509]/80 via-[#040509]/30 to-transparent px-6 py-5">
        <div>
          <span className="font-display text-[10px] uppercase tracking-[0.34em] text-[#f5d076]/80">
            {subtitle}
          </span>
          <p className="font-display text-sm tracking-[0.18em] text-[#efe8d8]/90">
            {title}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="border border-[#f5d076]/35 bg-[#090b10]/70 px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.2em] text-[#d5cbb8] backdrop-blur-[2px] transition hover:border-[#f5d076]/80 hover:text-[#f5d076]"
          >
            {muted ? 'Unmute (M)' : 'Mute (M)'}
          </button>

          <button
            type="button"
            onClick={finishCutscene}
            className="border border-[#f5d076]/65 bg-[#131826]/80 px-4 py-1.5 font-display text-[10px] uppercase tracking-[0.24em] text-[#f5d076] backdrop-blur-[2px] transition hover:bg-[#f5d076]/20"
          >
            {skipLabel}
          </button>
        </div>
      </div>

      {/* Centered resume / autoplay fallback prompt */}
      {(paused || needsClickToPlay) && (
        <button
          type="button"
          onClick={togglePlay}
          className="absolute flex flex-col items-center gap-2 border border-[#f5d076]/65 bg-[#090b10]/85 px-8 py-4 text-[#f5d076] shadow-[0_0_32px_rgba(245,208,118,0.22)] backdrop-blur-[2px] transition hover:bg-[#f5d076]/15"
        >
          <span className="font-display text-sm uppercase tracking-[0.3em]">
            {needsClickToPlay ? '▶ Play Cutscene' : 'Paused · Click to Resume'}
          </span>
        </button>
      )}

      {/* Subtle golden hairline progress bar along bottom edge */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[#1b2232]/75">
        <div
          className="h-full transition-[width] duration-150"
          style={{
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #ff7b39 0%, #f5d076 80%, #fff6dc 100%)',
          }}
        />
      </div>
    </div>
  );
};
