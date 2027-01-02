import React, { useEffect, useRef, useState } from 'react';
import { DemonCharacterRig } from '../rig/DemonArmyRigs';
import { HumanCharacterRig } from '../rig/HumanCastRigs';
import { RigAction } from '../rig/Skeleton2D';
import { AshenKeeperController } from './ashenKeeperRig';

export type RosterCharId =
  | 'keeper'
  | 'protagonist'
  | 'trainer'
  | 'recruit_a'
  | 'recruit_b'
  | 'scout'
  | 'spearman'
  | 'archer'
  | 'guard';

const CHAR_LABELS: Array<{ id: RosterCharId; label: string; tag: string }> = [
  { id: 'keeper', label: 'Ashen Keeper', tag: 'Demon I · Background Commander' },
  { id: 'protagonist', label: 'Tether', tag: 'Protagonist · Unworthy Warrior' },
  { id: 'trainer', label: 'Veteran Trainer', tag: 'Mentor · Quarterstaff' },
  { id: 'recruit_a', label: 'Recruit A', tag: 'Spearman · Agile Infantry' },
  { id: 'recruit_b', label: 'Recruit B', tag: 'Heavy Fighter · Warhammer' },
  { id: 'scout', label: 'Demon Scout', tag: 'Light Skirmisher · Twin Daggers' },
  { id: 'spearman', label: 'Demon Spearman', tag: 'Front Line · Spear & Shield' },
  { id: 'archer', label: 'Demon Archer', tag: 'Ranged · Bone Bow & Flame Arrows' },
  { id: 'guard', label: 'Demon Guard', tag: 'Heavy Brute · Flaming Morningstar' },
];

export const CharacterRosterLab: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const initialChar = (params.get('char') as RosterCharId) || 'keeper';
  const initialView = params.get('view') === 'lineup' ? 'lineup' : 'focus';
  const initialAnim = (params.get('anim')?.toUpperCase() as RigAction) || 'IDLE';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewMode, setViewMode] = useState<'lineup' | 'focus'>(initialView);
  const [selectedChar, setSelectedChar] = useState<RosterCharId>(initialChar);
  const [selectedAnim, setSelectedAnim] = useState<RigAction>(initialAnim);
  const [showBones, setShowBones] = useState(params.get('bones') === '1');
  const [slowMo, setSlowMo] = useState(false);
  const [finalFlame, setFinalFlame] = useState(params.get('flame') === '1');
  const [patrol, setPatrol] = useState(true);

  const cfgRef = useRef({
    viewMode: initialView,
    selectedChar: initialChar,
    selectedAnim: initialAnim,
    showBones: params.get('bones') === '1',
    slowMo: false,
    finalFlame: params.get('flame') === '1',
    patrol: true,
    facing: (initialChar === 'keeper' || initialChar === 'scout' || initialChar === 'spearman' || initialChar === 'archer' || initialChar === 'guard'
      ? -1
      : 1) as 1 | -1,
    actionTimer: 0,
  });

  useEffect(() => {
    cfgRef.current.viewMode = viewMode;
  }, [viewMode]);
  useEffect(() => {
    cfgRef.current.selectedChar = selectedChar;
    cfgRef.current.actionTimer = 0;
  }, [selectedChar]);
  useEffect(() => {
    cfgRef.current.selectedAnim = selectedAnim;
    cfgRef.current.actionTimer = 0;
  }, [selectedAnim]);
  useEffect(() => {
    cfgRef.current.showBones = showBones;
  }, [showBones]);
  useEffect(() => {
    cfgRef.current.slowMo = slowMo;
  }, [slowMo]);
  useEffect(() => {
    cfgRef.current.finalFlame = finalFlame;
  }, [finalFlame]);
  useEffect(() => {
    cfgRef.current.patrol = patrol;
  }, [patrol]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const arenaBg = new Image();
    arenaBg.src = './assets/training-arena.webp';

    const keeper = new AshenKeeperController(640, 520, 1.12, -1);
    const humans: Record<'protagonist' | 'trainer' | 'recruit_a' | 'recruit_b', HumanCharacterRig> = {
      protagonist: new HumanCharacterRig('protagonist', 1.05),
      trainer: new HumanCharacterRig('trainer', 1.08),
      recruit_a: new HumanCharacterRig('recruit_a', 1.05),
      recruit_b: new HumanCharacterRig('recruit_b', 1.08),
    };
    const demons: Record<'scout' | 'spearman' | 'archer' | 'guard', DemonCharacterRig> = {
      scout: new DemonCharacterRig('scout', 1.05),
      spearman: new DemonCharacterRig('spearman', 1.08),
      archer: new DemonCharacterRig('archer', 1.06),
      guard: new DemonCharacterRig('guard', 1.16),
    };

    let focusX = 640;
    let dpr = 1;
    let viewW = 1280;
    let viewH = 720;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = Math.max(1, Math.round(rect.width));
      viewH = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const FLOOR_Y = 560;
    const LOGICAL_W = 1280;
    const LOGICAL_H = 680;

    const tick = (ts: number) => {
      const rawDt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const dt = rawDt * (cfgRef.current.slowMo ? 0.35 : 1);
      elapsed += dt;
      cfgRef.current.actionTimer += dt;

      const cfg = cfgRef.current;

      if (cfg.viewMode === 'lineup') {
        keeper.locomotion = 'HOVER';
        keeper.setRunning(false);
        keeper.setBlocking(false);
        keeper.setFinalFlame(cfg.finalFlame);
        if (keeper.state === 'DEAD') keeper.reset(635, 430, -1);
        keeper.update(dt, elapsed, 0, 90, false);

        const posMap: Record<string, number> = {
          protagonist: 120,
          trainer: 245,
          recruit_a: 370,
          recruit_b: 500,
          scout: 745,
          spearman: 875,
          archer: 1005,
          guard: 1145,
        };
        Object.entries(humans).forEach(([k, rig]) => {
          const x = posMap[k];
          rig.update(dt, elapsed, x, FLOOR_Y, cfg.selectedAnim === 'WALK' || cfg.selectedAnim === 'RUN' ? 140 : 0, 1, cfg.selectedAnim);
        });
        Object.entries(demons).forEach(([k, rig]) => {
          const x = posMap[k];
          rig.update(dt, elapsed, x, FLOOR_Y, cfg.selectedAnim === 'WALK' || cfg.selectedAnim === 'RUN' ? -140 : 0, -1, cfg.selectedAnim);
        });
      } else {
        const isMoving = cfg.selectedAnim === 'WALK' || cfg.selectedAnim === 'RUN';
        const spd = cfg.selectedAnim === 'RUN' ? 230 : 120;
        if (isMoving && cfg.patrol) {
          if (focusX > 920 && cfg.facing > 0) cfg.facing = -1;
          else if (focusX < 360 && cfg.facing < 0) cfg.facing = 1;
          focusX += cfg.facing * spd * dt;
        } else {
          focusX += (640 - focusX) * Math.min(1, dt * 6);
        }

        const vx = isMoving && cfg.patrol ? cfg.facing * spd : 0;
        if (cfg.selectedChar === 'keeper') {
          keeper.setFinalFlame(cfg.finalFlame);
          keeper.x = focusX;
          keeper.y = FLOOR_Y;
          keeper.scale = 1.38;
          keeper.locomotion = 'GROUND_WALK';
          keeper.setRunning(cfg.selectedAnim === 'RUN');
          keeper.setBlocking(cfg.selectedAnim === 'BLOCK');
          if (cfg.selectedAnim === 'DEAD') {
            if (keeper.state !== 'DEAD') keeper.triggerDeath();
          } else if (keeper.state === 'DEAD') {
            keeper.reset(focusX, FLOOR_Y, cfg.facing);
          }
          if (keeper.facing !== cfg.facing && !(isMoving && cfg.patrol) && keeper.state !== 'DEAD') {
            keeper.triggerTurn();
            keeper.facing = cfg.facing;
          }
          keeper.update(dt, elapsed, isMoving && cfg.patrol ? cfg.facing : 0, spd, true);
          if (cfg.selectedAnim === 'ATTACK' && keeper.state !== 'ATTACK') {
            keeper.triggerAttack();
          } else if (cfg.selectedAnim === 'AIM' && keeper.state !== 'CAST_FIREBALL') {
            keeper.triggerCastFireball();
          } else if (cfg.selectedAnim === 'SLAM' && keeper.state !== 'FALL') {
            keeper.triggerFall();
          } else if (cfg.selectedAnim === 'DODGE' && keeper.state !== 'DODGE') {
            keeper.triggerDodge(-cfg.facing);
          } else if (cfg.selectedAnim === 'HURT' && keeper.state !== 'HIT') {
            keeper.triggerHit(cfg.facing);
          }
        } else if (cfg.selectedChar in humans) {
          const h = humans[cfg.selectedChar as keyof typeof humans];
          h.scale = 1.52;
          h.update(dt, elapsed, focusX, FLOOR_Y, vx, cfg.facing, cfg.selectedAnim);
        } else {
          const d = demons[cfg.selectedChar as keyof typeof demons];
          d.scale = cfg.selectedChar === 'guard' ? 1.56 : 1.52;
          d.update(dt, elapsed, focusX, FLOOR_Y, vx, cfg.facing, cfg.selectedAnim);
        }
      }

      // ===== RENDER =====
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 0, viewW, viewH);

      const scale = Math.min(viewW / LOGICAL_W, viewH / LOGICAL_H);
      const ox = (viewW - LOGICAL_W * scale) * 0.5;
      const oy = (viewH - LOGICAL_H * scale) * 0.5;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);

      if (arenaBg.complete && arenaBg.naturalWidth > 0) {
        ctx.drawImage(arenaBg, 0, 0, LOGICAL_W, LOGICAL_H);
      }
      ctx.fillStyle = 'rgba(10, 10, 16, 0.56)';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Subtle floor reference line
      ctx.strokeStyle = 'rgba(245, 208, 118, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(40, FLOOR_Y);
      ctx.lineTo(LOGICAL_W - 40, FLOOR_Y);
      ctx.stroke();

      const actionDur =
        cfg.selectedAnim === 'DEAD'
          ? 0.9
          : cfg.selectedAnim === 'AIM' || cfg.selectedAnim === 'SLAM'
          ? 0.95
          : 0.65;
      const prog =
        cfg.selectedAnim === 'DEAD'
          ? Math.min(1, cfg.actionTimer / actionDur)
          : (cfg.actionTimer % actionDur) / actionDur;

      if (cfg.viewMode === 'lineup') {
        keeper.scale = 1.05;
        keeper.x = 635;
        keeper.y = 430;
        keeper.render({ ctx, groundY: 434, time: elapsed, showBones: cfg.showBones });

        const list: Array<{ name: string; x: number; draw: () => void }> = [
          {
            name: 'Tether',
            x: 120,
            draw: () => {
              humans.protagonist.scale = 1.05;
              humans.protagonist.render({
                ctx,
                time: elapsed,
                action: cfg.selectedAnim,
                actionProg: prog,
                facing: 1,
                showBones: cfg.showBones,
              });
            },
          },
          {
            name: 'Trainer',
            x: 245,
            draw: () => {
              humans.trainer.scale = 1.08;
              humans.trainer.render({
                ctx,
                time: elapsed,
                action: cfg.selectedAnim,
                actionProg: prog,
                facing: 1,
                showBones: cfg.showBones,
              });
            },
          },
          {
            name: 'Recruit A',
            x: 370,
            draw: () => {
              humans.recruit_a.scale = 1.05;
              humans.recruit_a.render({
                ctx,
                time: elapsed,
                action: cfg.selectedAnim,
                actionProg: prog,
                facing: 1,
                showBones: cfg.showBones,
              });
            },
          },
          {
            name: 'Recruit B',
            x: 500,
            draw: () => {
              humans.recruit_b.scale = 1.08;
              humans.recruit_b.render({
                ctx,
                time: elapsed,
                action: cfg.selectedAnim,
                actionProg: prog,
                facing: 1,
                showBones: cfg.showBones,
              });
            },
          },
          {
            name: 'Scout',
            x: 745,
            draw: () => {
              demons.scout.scale = 1.05;
              demons.scout.render({
                ctx,
                time: elapsed,
                action: cfg.selectedAnim,
                actionProg: prog,
                facing: -1,
                showBones: cfg.showBones,
              });
            },
          },
          {
            name: 'Spearman',
            x: 875,
            draw: () => {
              demons.spearman.scale = 1.08;
              demons.spearman.render({
                ctx,
                time: elapsed,
                action: cfg.selectedAnim,
                actionProg: prog,
                facing: -1,
                showBones: cfg.showBones,
              });
            },
          },
          {
            name: 'Archer',
            x: 1005,
            draw: () => {
              demons.archer.scale = 1.06;
              demons.archer.render({
                ctx,
                time: elapsed,
                action: cfg.selectedAnim,
                actionProg: prog,
                facing: -1,
                showBones: cfg.showBones,
              });
            },
          },
          {
            name: 'Guard',
            x: 1145,
            draw: () => {
              demons.guard.scale = 1.15;
              demons.guard.render({
                ctx,
                time: elapsed,
                action: cfg.selectedAnim,
                actionProg: prog,
                facing: -1,
                showBones: cfg.showBones,
              });
            },
          },
        ];

        ctx.font = '600 12px "Cinzel", Georgia, serif';
        ctx.textAlign = 'center';
        list.forEach((item) => {
          item.draw();
          ctx.fillStyle = '#fde68a';
          ctx.fillText(item.name, item.x, FLOOR_Y + 26);
        });
      } else {
        if (cfg.selectedChar === 'keeper') {
          keeper.render({ ctx, groundY: FLOOR_Y, time: elapsed, showBones: cfg.showBones });
        } else if (cfg.selectedChar in humans) {
          humans[cfg.selectedChar as keyof typeof humans].render({
            ctx,
            time: elapsed,
            action: cfg.selectedAnim,
            actionProg: prog,
            facing: cfg.facing,
            isBlocking: cfg.selectedAnim === 'BLOCK',
            isParry: cfg.selectedAnim === 'PARRY',
            showBones: cfg.showBones,
          });
        } else {
          demons[cfg.selectedChar as keyof typeof demons].render({
            ctx,
            time: elapsed,
            action: cfg.selectedAnim,
            actionProg: prog,
            facing: cfg.facing,
            showBones: cfg.showBones,
          });
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const ACTIONS: Array<{ id: RigAction; label: string }> = [
    { id: 'IDLE', label: 'Idle' },
    { id: 'WALK', label: 'Walk' },
    { id: 'RUN', label: 'Run' },
    { id: 'ATTACK', label: 'Attack' },
    { id: 'AIM', label: 'Aim (Archer)' },
    { id: 'SLAM', label: 'Slam (Guard)' },
    { id: 'BLOCK', label: 'Block' },
    { id: 'DODGE', label: 'Dodge' },
    { id: 'HURT', label: 'Hurt' },
    { id: 'DEAD', label: 'Fall / Dead' },
  ];

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#090b10] text-amber-50 select-none">
      <canvas ref={canvasRef} className="block h-full w-full" />

      <header className="fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-[#090b10]/95 via-[#090b10]/65 to-transparent px-4 py-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-amber-400/90">
            The Nine Gates · Skeletal Cast Verification
          </div>
          <h1 className="text-lg font-bold text-amber-50">
            {viewMode === 'lineup'
              ? 'Full 9-Character Lineup'
              : CHAR_LABELS.find((c) => c.id === selectedChar)?.label}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => setViewMode(viewMode === 'lineup' ? 'focus' : 'lineup')}
            className="rounded border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-100"
          >
            View: {viewMode === 'lineup' ? '9-Cast Lineup' : 'Single Focus'}
          </button>
          <button
            onClick={() => {
              const next = cfgRef.current.facing === 1 ? -1 : 1;
              cfgRef.current.facing = next as 1 | -1;
            }}
            className="rounded border border-amber-500/35 bg-[#121622] px-2.5 py-1 font-semibold text-amber-100"
          >
            Turn
          </button>
          <button
            onClick={() => setShowBones((v) => !v)}
            className={`rounded border px-2.5 py-1 font-semibold ${
              showBones ? 'border-cyan-400 bg-cyan-500/30 text-cyan-100' : 'border-amber-500/35 bg-[#121622] text-amber-100'
            }`}
          >
            IK Bones
          </button>
          <button
            onClick={() => setSlowMo((v) => !v)}
            className={`rounded border px-2.5 py-1 font-semibold ${
              slowMo ? 'border-purple-400 bg-purple-500/30 text-purple-100' : 'border-amber-500/35 bg-[#121622] text-amber-100'
            }`}
          >
            {slowMo ? '0.35× Slow' : '1× Speed'}
          </button>
          <button
            onClick={() => setFinalFlame((v) => !v)}
            className={`rounded border px-2.5 py-1 font-semibold ${
              finalFlame ? 'border-orange-400 bg-orange-500/35 text-orange-100' : 'border-amber-500/35 bg-[#121622] text-amber-100'
            }`}
          >
            Keeper Final Flame
          </button>
          <a
            href="./?lab=courtyard"
            className="rounded border border-amber-500/45 bg-[#121622] px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/20"
          >
            Courtyard Battle →
          </a>
        </div>
      </header>

      <footer className="fixed inset-x-0 bottom-0 z-20 flex flex-col gap-2 bg-gradient-to-t from-[#090b10]/95 via-[#090b10]/80 to-transparent px-4 pb-3 pt-5">
        <div className="flex flex-wrap justify-center gap-1.5">
          {CHAR_LABELS.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setViewMode('focus');
                setSelectedChar(c.id);
              }}
              className={`rounded border px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'focus' && selectedChar === c.id
                  ? 'border-amber-400 bg-amber-500/30 text-amber-50'
                  : 'border-slate-700 bg-[#121622]/90 text-slate-300 hover:border-amber-500/50'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-1.5">
          {ACTIONS.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                cfgRef.current.actionTimer = 0;
                setSelectedAnim(a.id);
              }}
              className={`rounded border px-2.5 py-1 text-xs font-semibold transition ${
                selectedAnim === a.id
                  ? 'border-orange-400 bg-orange-500/30 text-orange-100'
                  : 'border-slate-700 bg-[#121622]/90 text-slate-300 hover:border-orange-500/50'
              }`}
            >
              {a.label}
            </button>
          ))}
          <button
            onClick={() => setPatrol((v) => !v)}
            className={`rounded border px-2.5 py-1 text-xs font-semibold ${
              patrol ? 'border-sky-400 bg-sky-500/25 text-sky-100' : 'border-slate-700 bg-[#121622] text-slate-300'
            }`}
          >
            Patrol: {patrol ? 'ON' : 'OFF'}
          </button>
        </div>
      </footer>
    </div>
  );
};
