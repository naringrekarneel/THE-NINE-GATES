import React, { useEffect, useRef } from 'react';

interface EmberSpark {
  kind: 'warrior' | 'sword' | 'brazierFg' | 'brazierGL' | 'brazierGR' | 'gate';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  tone: 'gold' | 'ember' | 'crimson' | 'white';
}

const VIRTUAL_W = 1920;
const VIRTUAL_H = 1080;

function spawnSpark(kind: EmberSpark['kind']): EmberSpark {
  if (kind === 'sword') {
    const t = Math.random();
    const x = 1325 - t * 149 + (Math.random() - 0.5) * 18;
    const y = 725 + t * 143 + (Math.random() - 0.5) * 16;
    return {
      kind,
      x,
      y,
      vx: (Math.random() - 0.5) * 24,
      vy: -28 - Math.random() * 52,
      life: 0,
      maxLife: 0.9 + Math.random() * 1.15,
      size: 1.3 + Math.random() * 2.5,
      tone: Math.random() < 0.3 ? 'white' : Math.random() < 0.72 ? 'gold' : 'ember',
    };
  }

  if (kind === 'warrior') {
    const side = Math.random() < 0.5 ? -1 : 1;
    return {
      kind,
      x: 1432 + side * (72 + Math.random() * 52),
      y: 445 + Math.random() * 380,
      vx: side * (6 + Math.random() * 16),
      vy: -24 - Math.random() * 44,
      life: 0,
      maxLife: 1.1 + Math.random() * 1.35,
      size: 1.4 + Math.random() * 2.4,
      tone: Math.random() < 0.55 ? 'gold' : 'ember',
    };
  }

  if (kind === 'brazierFg') {
    return {
      kind,
      x: 1156 + (Math.random() - 0.5) * 48,
      y: 748 + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 24,
      vy: -44 - Math.random() * 72,
      life: 0,
      maxLife: 0.9 + Math.random() * 1.2,
      size: 1.4 + Math.random() * 2.8,
      tone: Math.random() < 0.5 ? 'gold' : 'ember',
    };
  }

  if (kind === 'brazierGL' || kind === 'brazierGR') {
    const bx = kind === 'brazierGL' ? 735 : 1062;
    return {
      kind,
      x: bx + (Math.random() - 0.5) * 26,
      y: 505 + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 18,
      vy: -32 - Math.random() * 52,
      life: 0,
      maxLife: 0.85 + Math.random() * 1.1,
      size: 1.2 + Math.random() * 2.1,
      tone: Math.random() < 0.45 ? 'gold' : 'ember',
    };
  }

  // Demon Gate portal rising embers
  return {
    kind,
    x: 842 + Math.random() * 88,
    y: 440 + Math.random() * 145,
    vx: (Math.random() - 0.5) * 20,
    vy: -24 - Math.random() * 44,
    life: 0,
    maxLife: 1.1 + Math.random() * 1.4,
    size: 1.2 + Math.random() * 2.3,
    tone: Math.random() < 0.55 ? 'crimson' : 'ember',
  };
}

/**
 * Pixel-locked animated aura overlay for menu-stickman.webp (1920x1080):
 * - Awakened Warrior golden-orange body aura & sparks
 * - Ornate spiraling-flame sword glow, sweeping glint & wisps
 * - Foreground brazier & twin Demon Gate brazier fire flickers
 * - Demon Gate hellfire maw & glowing red eyes
 */
export const MenuAuraOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const particles: EmberSpark[] = [];
    const counts: Array<[EmberSpark['kind'], number]> = [
      ['sword', 24],
      ['warrior', 22],
      ['brazierFg', 20],
      ['brazierGL', 10],
      ['brazierGR', 10],
      ['gate', 18],
    ];
    counts.forEach(([kind, count]) => {
      for (let i = 0; i < count; i++) {
        const p = spawnSpark(kind);
        p.life = Math.random() * p.maxLife;
        particles.push(p);
      }
    });

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const t = now / 1000;

      ctx.clearRect(0, 0, VIRTUAL_W, VIRTUAL_H);
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles[i] = spawnSpark(p.kind);
          continue;
        }

        const prog = p.life / p.maxLife;
        const alpha =
          prog < 0.2 ? prog / 0.2 : Math.pow(1 - (prog - 0.2) / 0.8, 1.45);

        p.x += (p.vx + Math.sin(t * 2.7 + i) * 14) * dt;
        p.y += p.vy * dt;

        const r = p.size * (1 - prog * 0.42);
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
        if (p.tone === 'white') {
          grad.addColorStop(0, `rgba(255, 250, 232, ${alpha * 0.92})`);
          grad.addColorStop(0.45, `rgba(245, 208, 118, ${alpha * 0.48})`);
          grad.addColorStop(1, 'rgba(245, 208, 118, 0)');
        } else if (p.tone === 'gold') {
          grad.addColorStop(0, `rgba(255, 224, 130, ${alpha * 0.88})`);
          grad.addColorStop(0.45, `rgba(255, 138, 42, ${alpha * 0.42})`);
          grad.addColorStop(1, 'rgba(255, 123, 57, 0)');
        } else if (p.tone === 'ember') {
          grad.addColorStop(0, `rgba(255, 168, 72, ${alpha * 0.85})`);
          grad.addColorStop(0.45, `rgba(255, 86, 36, ${alpha * 0.4})`);
          grad.addColorStop(1, 'rgba(190, 32, 18, 0)');
        } else {
          grad.addColorStop(0, `rgba(255, 96, 62, ${alpha * 0.78})`);
          grad.addColorStop(0.5, `rgba(195, 24, 24, ${alpha * 0.34})`);
          grad.addColorStop(1, 'rgba(100, 8, 14, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg
        viewBox={`0 0 ${VIRTUAL_W} ${VIRTUAL_H}`}
        className="absolute inset-0 h-full w-full"
        style={{ mixBlendMode: 'screen' }}
      >
        <defs>
          <filter id="smAuraLg" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="24" />
          </filter>
          <filter id="smAuraMd" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="11" />
          </filter>
          <filter id="smAuraSm" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" />
          </filter>

          <radialGradient id="smGoldAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff2b8" stopOpacity="0.88" />
            <stop offset="44%" stopColor="#ff9a3c" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ff6a26" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="smGateAura" cx="50%" cy="58%" r="52%">
            <stop offset="0%" stopColor="#ff5e38" stopOpacity="0.82" />
            <stop offset="46%" stopColor="#bd1e1e" stopOpacity="0.44" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="smEyeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffd8c2" stopOpacity="1" />
            <stop offset="38%" stopColor="#ff3b2f" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ff2218" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* ===================== AWAKENED WARRIOR AURA ===================== */}
        <ellipse
          cx="1430"
          cy="625"
          rx="145"
          ry="248"
          fill="url(#smGoldAura)"
          filter="url(#smAuraLg)"
          className="aura-sword-breathe"
          style={{ transformOrigin: '1430px 625px' }}
          opacity="0.34"
        />

        {/* Swirling golden-flame aura wisps around warrior's torso */}
        <path
          d="M1352 678 C1328 600, 1344 510, 1396 426"
          fill="none"
          stroke="#ffaa42"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray="60 135"
          filter="url(#smAuraSm)"
          className="aura-wisp-flow"
          opacity="0.68"
        />
        <path
          d="M1516 704 C1546 622, 1528 528, 1482 438"
          fill="none"
          stroke="#ffd46e"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="52 145"
          filter="url(#smAuraSm)"
          className="aura-wisp-flow-slow"
          opacity="0.64"
        />

        {/* ===================== ORNATE FLAMING SWORD AURA ===================== */}
        <g className="aura-sword-breathe" style={{ transformOrigin: '1250px 796px' }}>
          <ellipse
            cx="1250"
            cy="796"
            rx="108"
            ry="32"
            transform="rotate(-44 1250 796)"
            fill="url(#smGoldAura)"
            filter="url(#smAuraLg)"
            opacity="0.58"
          />
          <path
            d="M1324 724 Q1248 796 1174 868"
            fill="none"
            stroke="#f5d076"
            strokeWidth="6"
            strokeLinecap="round"
            filter="url(#smAuraSm)"
            opacity="0.72"
          />
        </g>

        <path
          d="M1324 724 Q1248 796 1174 868"
          fill="none"
          stroke="#fffaf0"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray="34 190"
          filter="url(#smAuraSm)"
          className="aura-blade-sweep"
          opacity="0.88"
        />

        {/* ===================== BRAZIERS ===================== */}
        <ellipse
          cx="1156"
          cy="748"
          rx="62"
          ry="74"
          fill="url(#smGoldAura)"
          filter="url(#smAuraMd)"
          className="aura-fire-flicker"
          style={{ transformOrigin: '1156px 790px' }}
          opacity="0.68"
        />
        <ellipse
          cx="735"
          cy="506"
          rx="36"
          ry="46"
          fill="url(#smGoldAura)"
          filter="url(#smAuraMd)"
          className="aura-fire-flicker-alt"
          style={{ transformOrigin: '735px 530px' }}
          opacity="0.58"
        />
        <ellipse
          cx="1062"
          cy="506"
          rx="36"
          ry="46"
          fill="url(#smGoldAura)"
          filter="url(#smAuraMd)"
          className="aura-fire-flicker"
          style={{ transformOrigin: '1062px 530px' }}
          opacity="0.58"
        />

        {/* ===================== DEMON GATE AURA ===================== */}
        <ellipse
          cx="886"
          cy="495"
          rx="145"
          ry="165"
          fill="url(#smGateAura)"
          filter="url(#smAuraLg)"
          className="aura-gate-breathe"
          style={{ transformOrigin: '886px 495px' }}
          opacity="0.46"
        />
        <ellipse
          cx="886"
          cy="515"
          rx="58"
          ry="92"
          fill="url(#smGateAura)"
          filter="url(#smAuraMd)"
          className="aura-portal-churn"
          style={{ transformOrigin: '886px 515px' }}
        />
        <g className="aura-eye-flare">
          <circle cx="855" cy="326" r="22" fill="url(#smEyeGlow)" filter="url(#smAuraSm)" />
          <circle cx="919" cy="326" r="22" fill="url(#smEyeGlow)" filter="url(#smAuraSm)" />
        </g>
      </svg>

      {/* 60 FPS Canvas sparks around warrior, ornate blade, braziers & Demon Gate */}
      <canvas
        ref={canvasRef}
        width={VIRTUAL_W}
        height={VIRTUAL_H}
        className="absolute inset-0 h-full w-full"
      />
    </div>
  );
};
