import gsap from 'gsap';
import React, { useEffect, useRef, useState } from 'react';
import { soundSynth } from '../game/soundSynth';
import {
  AshenKeeperController,
  AshenKeeperLocomotion,
  AshenKeeperPoseMode,
  AshenKeeperState,
} from './ashenKeeperRig';
import { drawMeteorFireball, drawMoltenCrater } from './courtyardRigs';

interface LabSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface LabSmoke {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface LabShockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface LabFireball {
  active: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  angle: number;
  t: number;
}

interface Telemetry {
  state: AshenKeeperState;
  pose: string;
  locomotion: AshenKeeperLocomotion;
  facing: 1 | -1;
  vx: number;
  castX: number;
  castY: number;
  finalFlame: boolean;
  fps: number;
}

const LOGICAL_W = 1280;
const LOGICAL_H = 680;
const GROUND_Y = 550;
const CENTER_X = 640;

export const AshenKeeperTestLab: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const initialView = params.get('view') === 'sheet' ? 'sheet' : 'single';
  const initialBg = params.get('bg') === 'courtyard' ? 'courtyard' : 'sheet';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const actionsRef = useRef({
    setPose: (_p: AshenKeeperPoseMode) => {},
    toggleLocomotion: () => {},
    toggleSheetView: () => {},
    toggleBackdrop: () => {},
    cast: () => {},
    attack: () => {},
    toggleBlock: () => {},
    dodge: () => {},
    turn: () => {},
    hit: () => {},
    fall: () => {},
    death: () => {},
    toggleRun: () => {},
    toggleFinalFlame: () => {},
    togglePatrol: () => {},
    toggleBones: () => {},
    toggleZoom: () => {},
    reset: () => {},
  });

  const [poseMode, setPoseMode] = useState<AshenKeeperPoseMode>('AUTO');
  const [locomotion, setLocomotion] = useState<AshenKeeperLocomotion>('GROUND_WALK');
  const [viewMode, setViewMode] = useState<'single' | 'sheet'>(initialView);
  const [backdrop, setBackdrop] = useState<'sheet' | 'courtyard'>(initialBg);
  const [showBones, setShowBones] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [patrol, setPatrol] = useState(false);
  const [running, setRunning] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [showRef, setShowRef] = useState(false);
  const [finalFlame, setFinalFlame] = useState(false);
  const [telemetry, setTelemetry] = useState<Telemetry>({
    state: 'IDLE',
    pose: 'COMBAT',
    locomotion: 'GROUND_WALK',
    facing: 1,
    vx: 0,
    castX: 0,
    castY: 0,
    finalFlame: false,
    fps: 60,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const arenaBg = new Image();
    arenaBg.src = './assets/training-arena.webp';

    // Single interactive playable Ashen Keeper
    const keeper = new AshenKeeperController(CENTER_X, GROUND_Y, 1.38, 1);
    keeper.locomotion = 'GROUND_WALK';
    keeper.poseMode = 'AUTO';

    // Live 4-Pose Sheet Showcase (exact Front · Side · Back · Combat Pose side-by-side)
    const sheetKeepers: Array<{
      rig: AshenKeeperController;
      label: string;
      pose: AshenKeeperPoseMode;
      x: number;
    }> = [
      { rig: new AshenKeeperController(215, 512, 1.18, 1), label: 'Front', pose: 'FRONT', x: 215 },
      { rig: new AshenKeeperController(495, 512, 1.18, 1), label: 'Side', pose: 'SIDE', x: 495 },
      { rig: new AshenKeeperController(775, 512, 1.18, 1), label: 'Back', pose: 'BACK', x: 775 },
      { rig: new AshenKeeperController(1055, 512, 1.18, 1), label: 'Combat Pose', pose: 'COMBAT', x: 1055 },
    ];
    sheetKeepers.forEach((sk) => {
      sk.rig.poseMode = sk.pose;
      sk.rig.locomotion = 'GROUND_WALK';
    });

    const stateRef = {
      viewMode: initialView as 'single' | 'sheet',
      backdrop: initialBg as 'sheet' | 'courtyard',
      showBones: false,
      zoomed: false,
      zoomCur: 1.0,
      patrol: false,
      running: false,
      patrolDir: 1 as 1 | -1,
      shakeTime: 0,
      shakeMag: 0,
      flashAlpha: 0,
      craterActive: false,
      craterX: 300,
      craterAge: 0,
    };

    const keys = new Set<string>();
    const sparks: LabSpark[] = [];
    const smokes: LabSmoke[] = [];
    const waves: LabShockwave[] = [];
    const fb: LabFireball = {
      active: false,
      startX: 0,
      startY: 0,
      targetX: 0,
      targetY: 0,
      x: 0,
      y: 0,
      angle: 0,
      t: 0,
    };

    const addSparks = (x: number, y: number, count: number, color: string, speed: number, lift = 180) => {
      for (let i = 0; i < count; i++) {
        if (sparks.length > 260) break;
        const a = Math.random() * Math.PI * 2;
        const sp = (0.35 + Math.random() * 0.65) * speed;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - lift,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.55,
          size: 1.8 + Math.random() * 3.4,
          color,
        });
      }
    };

    const addSmoke = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        if (smokes.length > 90) break;
        smokes.push({
          x: x + (Math.random() - 0.5) * 32,
          y: y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 38,
          vy: -32 - Math.random() * 58,
          r: 14 + Math.random() * 20,
          life: 0,
          maxLife: 0.8 + Math.random() * 0.8,
        });
      }
    };

    keeper.setCallbacks({
      onFireballLaunch: (hx, hy) => {
        fb.active = true;
        fb.startX = hx;
        fb.startY = hy;
        fb.targetX = keeper.facing < 0 ? Math.max(150, keeper.x - 420) : Math.min(LOGICAL_W - 150, keeper.x + 420);
        fb.targetY = GROUND_Y - 12;
        fb.x = hx;
        fb.y = hy;
        fb.t = 0;
        soundSynth.playBossSlam();
      },
    });

    const ensureSingleView = () => {
      if (stateRef.viewMode === 'sheet') {
        stateRef.viewMode = 'single';
        setViewMode('single');
      }
    };

    const setPose = (p: AshenKeeperPoseMode) => {
      keeper.poseMode = p;
      setPoseMode(p);
      ensureSingleView();
    };

    const toggleLocomotion = () => {
      const next: AshenKeeperLocomotion = keeper.locomotion === 'GROUND_WALK' ? 'HOVER' : 'GROUND_WALK';
      keeper.locomotion = next;
      keeper.y = next === 'HOVER' ? GROUND_Y - 24 : GROUND_Y;
      setLocomotion(next);
    };

    const toggleSheetView = () => {
      const next = stateRef.viewMode === 'single' ? 'sheet' : 'single';
      stateRef.viewMode = next;
      setViewMode(next);
    };

    const toggleBackdrop = () => {
      const next = stateRef.backdrop === 'sheet' ? 'courtyard' : 'sheet';
      stateRef.backdrop = next;
      setBackdrop(next);
    };

    const triggerCast = () => {
      ensureSingleView();
      stateRef.patrol = false;
      setPatrol(false);
      setBlocking(false);
      keeper.setBlocking(false);
      keeper.triggerCastFireball();
      soundSynth.playBossTelegraph();
    };

    const triggerAttack = () => {
      ensureSingleView();
      setBlocking(false);
      keeper.setBlocking(false);
      keeper.y = GROUND_Y;
      keeper.triggerAttack();
      addSparks(keeper.x + keeper.facing * 45 * keeper.scale, keeper.y - 135 * keeper.scale, 14, '#ffb154', 220, 120);
      soundSynth.playHit(false);
    };

    const toggleBlock = () => {
      ensureSingleView();
      const next = keeper.state !== 'BLOCK';
      keeper.y = GROUND_Y;
      keeper.setBlocking(next);
      setBlocking(next);
    };

    const triggerDodge = () => {
      ensureSingleView();
      setBlocking(false);
      keeper.setBlocking(false);
      keeper.y = GROUND_Y;
      keeper.triggerDodge(keeper.facing > 0 ? -1 : 1);
    };

    const triggerTurn = () => {
      ensureSingleView();
      keeper.triggerTurn();
    };

    const triggerHit = () => {
      setBlocking(false);
      keeper.setBlocking(false);
      keeper.triggerHit(keeper.facing < 0 ? 1 : -1);
      sheetKeepers.forEach((sk) => sk.rig.triggerHit(1));
      addSparks(keeper.x, keeper.y - 165 * keeper.scale, 18, '#ffd478', 240, 110);
      stateRef.shakeTime = 0.22;
      stateRef.shakeMag = 7;
      soundSynth.playHit(true);
    };

    const triggerFall = () => {
      ensureSingleView();
      setBlocking(false);
      keeper.setBlocking(false);
      keeper.triggerFall();
    };

    const triggerDeath = () => {
      ensureSingleView();
      stateRef.patrol = false;
      setPatrol(false);
      setBlocking(false);
      keeper.setBlocking(false);
      keeper.y = GROUND_Y;
      keeper.triggerDeath();
      addSparks(keeper.x, keeper.y - 110 * keeper.scale, 28, '#ff7b39', 260, 160);
    };

    const toggleRun = () => {
      ensureSingleView();
      const next = !stateRef.running;
      stateRef.running = next;
      setRunning(next);
      keeper.setRunning(next);
      if (next) {
        keeper.locomotion = 'GROUND_WALK';
        keeper.y = GROUND_Y;
        setLocomotion('GROUND_WALK');
        if (!stateRef.patrol) {
          stateRef.patrol = true;
          setPatrol(true);
        }
      }
    };

    const toggleFinalFlame = () => {
      const next = !keeper.finalFlame;
      keeper.setFinalFlame(next);
      sheetKeepers.forEach((sk) => sk.rig.setFinalFlame(next));
      setFinalFlame(next);
      if (next) {
        addSparks(keeper.x, keeper.y - 180 * keeper.scale, 36, '#ff8f2e', 310, 180);
        waves.push({
          x: keeper.x,
          y: keeper.y - 180 * keeper.scale,
          r: 16,
          maxR: 250,
          life: 0,
          maxLife: 0.48,
          color: '#ff9632',
        });
        soundSynth.playTempleBell();
      }
    };

    const togglePatrol = () => {
      ensureSingleView();
      stateRef.patrol = !stateRef.patrol;
      setPatrol(stateRef.patrol);
    };

    const toggleBones = () => {
      stateRef.showBones = !stateRef.showBones;
      setShowBones(stateRef.showBones);
    };

    const toggleZoom = () => {
      stateRef.zoomed = !stateRef.zoomed;
      setZoomed(stateRef.zoomed);
    };

    const resetLab = () => {
      stateRef.patrol = false;
      stateRef.running = false;
      stateRef.craterActive = false;
      stateRef.craterAge = 0;
      stateRef.flashAlpha = 0;
      fb.active = false;
      sparks.length = 0;
      smokes.length = 0;
      waves.length = 0;
      keeper.setFinalFlame(false);
      keeper.setBlocking(false);
      keeper.setRunning(false);
      sheetKeepers.forEach((sk) => {
        sk.rig.setFinalFlame(false);
        sk.rig.reset(sk.x, 514, 1);
      });
      setFinalFlame(false);
      setPatrol(false);
      setRunning(false);
      setBlocking(false);
      keeper.poseMode = 'AUTO';
      setPoseMode('AUTO');
      keeper.locomotion = 'GROUND_WALK';
      setLocomotion('GROUND_WALK');
      keeper.reset(CENTER_X, GROUND_Y, 1);
    };

    actionsRef.current = {
      setPose,
      toggleLocomotion,
      toggleSheetView,
      toggleBackdrop,
      cast: triggerCast,
      attack: triggerAttack,
      toggleBlock,
      dodge: triggerDodge,
      turn: triggerTurn,
      hit: triggerHit,
      fall: triggerFall,
      death: triggerDeath,
      toggleRun,
      toggleFinalFlame,
      togglePatrol,
      toggleBones,
      toggleZoom,
      reset: resetLab,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
      keys.add(code);
      if (code === 'Digit1') setPose('FRONT');
      else if (code === 'Digit2') setPose('SIDE');
      else if (code === 'Digit3') setPose('BACK');
      else if (code === 'Digit4') setPose('COMBAT');
      else if (code === 'Digit0') setPose('AUTO');
      else if (code === 'KeyL') toggleLocomotion();
      else if (code === 'KeyV') toggleSheetView();
      else if (code === 'KeyG') toggleBackdrop();
      else if (code === 'KeyF' || code === 'Space') triggerCast();
      else if (code === 'KeyK') triggerAttack();
      else if (code === 'KeyX') toggleBlock();
      else if (code === 'KeyE') triggerDodge();
      else if (code === 'KeyU') triggerTurn();
      else if (code === 'KeyH') triggerHit();
      else if (code === 'KeyN') triggerFall();
      else if (code === 'KeyM') triggerDeath();
      else if (code === 'KeyT') toggleFinalFlame();
      else if (code === 'KeyP') togglePatrol();
      else if (code === 'KeyB') toggleBones();
      else if (code === 'KeyZ') toggleZoom();
      else if (code === 'KeyR') resetLab();
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let dpr = 1;
    let viewW = 1280;
    let viewH = 720;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
    let fpsAccum = 0;
    let fpsFrames = 0;
    let lastTelemetryTs = 0;
    let currentFps = 60;

    const tick = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      elapsed += dt;
      fpsAccum += dt;
      fpsFrames += 1;
      if (fpsAccum >= 0.4) {
        currentFps = Math.round(fpsFrames / fpsAccum);
        fpsAccum = 0;
        fpsFrames = 0;
      }

      const targetZoom = stateRef.zoomed && stateRef.viewMode === 'single' ? 1.42 : 1.0;
      stateRef.zoomCur += (targetZoom - stateRef.zoomCur) * Math.min(1, dt * 6);

      if (stateRef.viewMode === 'sheet') {
        sheetKeepers.forEach((sk) => sk.rig.update(dt, elapsed, 0, 0, false));
      } else {
        let moveInput = 0;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveInput -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveInput += 1;
        if (moveInput !== 0 && stateRef.patrol) {
          stateRef.patrol = false;
          setPatrol(false);
        } else if (stateRef.patrol && keeper.state !== 'CAST_FIREBALL') {
          if (keeper.x < 300) stateRef.patrolDir = 1;
          else if (keeper.x > LOGICAL_W - 300) stateRef.patrolDir = -1;
          moveInput = stateRef.patrolDir;
        }

        const isRunning = stateRef.running || keys.has('ShiftLeft') || keys.has('ShiftRight');
        keeper.setRunning(isRunning);
        const speed = keeper.locomotion === 'GROUND_WALK' ? (isRunning ? 295 : 175) : 225;
        keeper.update(dt, elapsed, moveInput, speed, true);
        keeper.x = Math.max(180, Math.min(LOGICAL_W - 180, keeper.x));
      }

      // Ambient sparks while charging fireball
      const charge = keeper.getCastCharge();
      if (charge > 0.08 && Math.random() < 0.72) {
        addSparks(keeper.castHandWorld.x, keeper.castHandWorld.y, 2, '#ffae42', 130, 80);
        addSmoke(keeper.castHandWorld.x, keeper.castHandWorld.y, 1);
      }

      // Meteor fireball flight
      if (fb.active) {
        fb.t = Math.min(1, fb.t + dt / 0.62);
        const prevX = fb.x;
        const prevY = fb.y;
        fb.x = fb.startX + (fb.targetX - fb.startX) * fb.t;
        fb.y = fb.startY + (fb.targetY - fb.startY) * fb.t - Math.sin(fb.t * Math.PI) * 90;
        fb.angle = Math.atan2(fb.y - prevY, fb.x - prevX);
        addSparks(fb.x, fb.y, 4, '#ff9836', 180, 90);
        addSmoke(fb.x, fb.y, 1);
        if (fb.t >= 1) {
          fb.active = false;
          stateRef.craterActive = true;
          stateRef.craterX = fb.targetX;
          stateRef.craterAge = 0;
          stateRef.flashAlpha = 0.78;
          stateRef.shakeTime = 0.55;
          stateRef.shakeMag = 18;
          waves.push({ x: fb.targetX, y: GROUND_Y - 6, r: 10, maxR: 280, life: 0, maxLife: 0.55, color: '#ffae42' });
          waves.push({ x: fb.targetX, y: GROUND_Y - 6, r: 8, maxR: 185, life: 0, maxLife: 0.36, color: '#fff3c8' });
          addSparks(fb.targetX, GROUND_Y - 18, 56, '#ff8a2e', 480, 320);
          addSparks(fb.targetX, GROUND_Y - 18, 28, '#fff6d6', 360, 260);
          addSmoke(fb.targetX, GROUND_Y - 36, 12);
          soundSynth.playBossSlam();
        }
      }

      if (stateRef.craterActive) {
        stateRef.craterAge += dt;
        if (Math.random() < 0.14) {
          addSparks(stateRef.craterX + (Math.random() - 0.5) * 90, GROUND_Y - 4, 1, '#ff9a32', 40, 110);
        }
      }

      stateRef.flashAlpha = Math.max(0, stateRef.flashAlpha - dt * 2.2);
      stateRef.shakeTime = Math.max(0, stateRef.shakeTime - dt);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 520 * dt;
        if (s.life >= s.maxLife) sparks.splice(i, 1);
      }
      for (let i = smokes.length - 1; i >= 0; i--) {
        const m = smokes[i];
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.r += dt * 24;
        if (m.life >= m.maxLife) smokes.splice(i, 1);
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i];
        w.life += dt;
        w.r = w.maxR * Math.pow(w.life / w.maxLife, 0.55);
        if (w.life >= w.maxLife) waves.splice(i, 1);
      }

      // ===== RENDER =====
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = stateRef.backdrop === 'sheet' ? '#0f090a' : '#090b10';
      ctx.fillRect(0, 0, viewW, viewH);

      const baseScale = Math.min(viewW / LOGICAL_W, viewH / LOGICAL_H);
      const scale = baseScale * stateRef.zoomCur;
      const sx = stateRef.shakeTime > 0 ? (Math.random() - 0.5) * stateRef.shakeMag * 2 : 0;
      const sy = stateRef.shakeTime > 0 ? (Math.random() - 0.5) * stateRef.shakeMag * 1.4 : 0;

      const focusX = stateRef.zoomed && stateRef.viewMode === 'single' ? keeper.x : LOGICAL_W * 0.5;
      const focusY = stateRef.zoomed && stateRef.viewMode === 'single' ? keeper.y - 160 * keeper.scale : LOGICAL_H * 0.5;
      ctx.translate(viewW * 0.5 - focusX * scale + sx, viewH * 0.5 - focusY * scale + sy);
      ctx.scale(scale, scale);

      if (stateRef.backdrop === 'courtyard' && arenaBg.complete && arenaBg.naturalWidth > 0) {
        ctx.drawImage(arenaBg, 0, 0, LOGICAL_W, LOGICAL_H);
        const dim = ctx.createRadialGradient(keeper.x, keeper.y - 170, 90, keeper.x, keeper.y - 140, 720);
        dim.addColorStop(0, 'rgba(28, 12, 10, 0.34)');
        dim.addColorStop(1, 'rgba(9, 10, 15, 0.72)');
        ctx.fillStyle = dim;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      } else {
        // Dark burgundy-charcoal character-sheet backdrop matching CHARACTER DESIGN (STICKMAN - GAME STYLE)
        const sbg = ctx.createRadialGradient(LOGICAL_W * 0.5, 310, 60, LOGICAL_W * 0.5, 340, 680);
        sbg.addColorStop(0, '#1e1112');
        sbg.addColorStop(0.6, '#130b0c');
        sbg.addColorStop(1, '#090607');
        ctx.fillStyle = sbg;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

        // Framed border matching official design panel
        ctx.strokeStyle = 'rgba(176, 122, 74, 0.38)';
        ctx.lineWidth = 2;
        ctx.strokeRect(36, 86, LOGICAL_W - 72, 488);
      }

      if (stateRef.viewMode === 'sheet') {
        // Subtle floor guide across 4-pose sheet panel
        ctx.strokeStyle = 'rgba(176, 122, 74, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(64, 514);
        ctx.lineTo(LOGICAL_W - 64, 514);
        ctx.stroke();

        sheetKeepers.forEach((sk) => {
          sk.rig.render({ ctx, groundY: 514, time: elapsed, showBones: stateRef.showBones });
          ctx.save();
          ctx.font = '600 18px "Cinzel", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#e7dac8';
          ctx.fillText(sk.label, sk.x, 550);
          ctx.restore();
        });
      } else {
        // Single interactive playable Keeper test stage
        ctx.strokeStyle = stateRef.showBones ? 'rgba(245, 208, 118, 0.45)' : 'rgba(176, 122, 74, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash(stateRef.showBones ? [8, 6] : []);
        ctx.beginPath();
        ctx.moveTo(70, GROUND_Y);
        ctx.lineTo(LOGICAL_W - 70, GROUND_Y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (stateRef.craterActive) {
          drawMoltenCrater(ctx, stateRef.craterX, GROUND_Y, stateRef.craterAge, elapsed);
        }

        keeper.render({ ctx, groundY: GROUND_Y, time: elapsed, showBones: stateRef.showBones });

        if (stateRef.showBones) {
          const col = keeper.getColliderBox();
          ctx.save();
          ctx.font = 'bold 11px monospace';
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(col.x - col.hw, col.y - col.hh, col.hw * 2, col.hh * 2);
          ctx.setLineDash([]);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText('COLLIDER', col.x - col.hw + 4, col.y - col.hh - 6);
          ctx.strokeStyle = '#ff7b39';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(keeper.castHandWorld.x, keeper.castHandWorld.y, 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffd2a6';
          ctx.fillText('CAST_SOCKET', keeper.castHandWorld.x - 36, keeper.castHandWorld.y - 15);
          ctx.strokeStyle = '#f5d076';
          ctx.beginPath();
          ctx.arc(keeper.lanternHandWorld.x, keeper.lanternHandWorld.y, 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#f5d076';
          ctx.fillText('LANTERN_ANCHOR', keeper.lanternHandWorld.x - 44, keeper.lanternHandWorld.y - 14);
          ctx.restore();
        }
      }

      // Smoke behind fireball
      for (const m of smokes) {
        const a = Math.max(0, (1 - m.life / m.maxLife) * 0.45);
        ctx.fillStyle = `rgba(38, 22, 18, ${a})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (fb.active) {
        drawMeteorFireball(ctx, fb.x, fb.y, fb.angle, elapsed);
      }

      for (const w of waves) {
        const a = Math.max(0, 1 - w.life / w.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 3 + a * 4;
        ctx.beginPath();
        ctx.ellipse(w.x, w.y, w.r, w.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const s of sparks) {
        const a = Math.max(0, 1 - s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (stateRef.flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(255, 222, 168, ${stateRef.flashAlpha * 0.42})`;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      ctx.restore();

      if (ts - lastTelemetryTs > 120) {
        lastTelemetryTs = ts;
        setTelemetry({
          state: keeper.state,
          pose: keeper.getResolvedPose(),
          locomotion: keeper.locomotion,
          facing: keeper.facing,
          vx: Math.round(keeper.vx),
          castX: Math.round(keeper.castHandWorld.x),
          castY: Math.round(keeper.castHandWorld.y),
          finalFlame: keeper.finalFlame,
          fps: currentFps,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      gsap.killTweensOf(keeper);
      sheetKeepers.forEach((sk) => gsap.killTweensOf(sk.rig));
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [initialBg, initialView]);

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#090b10] text-amber-50 select-none">
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top Header Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-[#090b10]/90 via-[#090b10]/55 to-transparent px-4 py-3">
        <div className="pointer-events-auto">
          <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-amber-400/90">
            Character Design (Stickman - Game Style) · Interactive Lab
          </div>
          <h1 className="text-lg font-bold tracking-wide text-amber-50 drop-shadow">
            Demon I — The Ashen Keeper
          </h1>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded border border-amber-500/30 bg-[#090b10]/75 px-2.5 py-1 font-mono text-amber-200/90">
            {telemetry.pose} · {telemetry.state} · {telemetry.fps} FPS
          </span>
          <button
            onClick={() => actionsRef.current.toggleSheetView()}
            className={`rounded border px-2.5 py-1 font-semibold transition ${
              viewMode === 'sheet'
                ? 'border-amber-400 bg-amber-500/30 text-amber-50'
                : 'border-amber-500/35 bg-[#090b10]/75 text-amber-200/90 hover:border-amber-400'
            }`}
          >
            {viewMode === 'sheet' ? 'View: 4-Pose Sheet (V)' : 'View: Playable (V)'}
          </button>
          <button
            onClick={() => actionsRef.current.toggleBackdrop()}
            className="rounded border border-amber-500/30 bg-[#090b10]/75 px-2.5 py-1 font-semibold text-amber-200/85 hover:border-amber-400/70"
          >
            BG: {backdrop === 'sheet' ? 'Sheet Dark' : 'Courtyard'} (G)
          </button>
          <button
            onClick={() => setShowRef((v) => !v)}
            className={`rounded border px-2.5 py-1 font-semibold transition ${
              showRef
                ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                : 'border-amber-500/30 bg-[#090b10]/75 text-amber-200/80 hover:border-amber-400/70'
            }`}
          >
            {showRef ? 'Hide Ref' : 'Compare Ref'}
          </button>
          <a
            href="./?lab=courtyard"
            className="rounded border border-amber-500/40 bg-[#090b10]/80 px-2.5 py-1 font-semibold text-amber-200 transition hover:bg-amber-500/20"
          >
            Courtyard →
          </a>
          <a
            href="./"
            className="rounded border border-slate-500/40 bg-[#090b10]/80 px-2.5 py-1 font-semibold text-slate-200 transition hover:bg-slate-500/20"
          >
            Main Game
          </a>
        </div>
      </header>

      {/* Optional Side-by-Side Official Reference Sheet */}
      {showRef && (
        <aside className="fixed right-3 top-16 z-20 w-[340px] max-w-[42vw] overflow-hidden rounded-lg border border-amber-500/45 bg-[#090b10]/94 shadow-2xl">
          <div className="flex items-center justify-between border-b border-amber-500/25 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <span>Official Ashen Keeper Sheet</span>
            <button onClick={() => setShowRef(false)} className="text-amber-200/70 hover:text-amber-100">
              ✕
            </button>
          </div>
          <img
            src="./assets/refs/ashen_keeper.jpg"
            alt="Official Ashen Keeper Character Sheet"
            className="block h-auto w-full object-contain"
          />
          <div className="px-3 py-1.5 text-[10px] text-amber-100/70">
            Front · Side · Back · Combat Pose · Toggle &ldquo;View: 4-Pose Sheet (V)&rdquo; for live side-by-side comparison.
          </div>
        </aside>
      )}

      {/* Bottom Interactive Controls Dock */}
      <footer className="fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 bg-gradient-to-t from-[#090b10]/95 via-[#090b10]/70 to-transparent px-4 pb-3 pt-5">
        {/* Canonical 4-Pose Selector + Auto */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {(
            [
              { id: 'FRONT', label: 'Front (1)' },
              { id: 'SIDE', label: 'Side (2)' },
              { id: 'BACK', label: 'Back (3)' },
              { id: 'COMBAT', label: 'Combat Pose (4)' },
              { id: 'AUTO', label: 'Auto Playable (0)' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              onClick={() => actionsRef.current.setPose(p.id)}
              className={`rounded border px-3 py-1 text-xs font-semibold transition ${
                poseMode === p.id && viewMode === 'single'
                  ? 'border-amber-400 bg-amber-500/35 text-amber-50'
                  : 'border-amber-500/30 bg-[#121622]/90 text-amber-200/80 hover:border-amber-400'
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            onClick={() => actionsRef.current.toggleLocomotion()}
            className="rounded border border-emerald-500/45 bg-emerald-950/50 px-3 py-1 text-xs font-semibold text-emerald-200 transition hover:border-emerald-400"
          >
            Move: {locomotion === 'GROUND_WALK' ? 'Ground Walk' : 'Hover'} (L)
          </button>
        </div>

        {/* Combat & Physics Actions */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            onClick={() => actionsRef.current.attack()}
            className="rounded border border-amber-500/55 bg-amber-700/25 px-2.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-600/35"
          >
            Attack (K)
          </button>
          <button
            onClick={() => actionsRef.current.cast()}
            className="rounded border border-orange-500/60 bg-orange-600/25 px-2.5 py-1.5 text-xs font-semibold text-orange-100 transition hover:bg-orange-500/40"
          >
            Cast Fireball (F)
          </button>
          <button
            onClick={() => actionsRef.current.toggleBlock()}
            className={`rounded border px-2.5 py-1.5 text-xs font-semibold transition ${
              blocking
                ? 'border-indigo-400 bg-indigo-500/35 text-indigo-100'
                : 'border-amber-500/35 bg-[#121622]/90 text-amber-100 hover:border-indigo-400'
            }`}
          >
            Block (X)
          </button>
          <button
            onClick={() => actionsRef.current.dodge()}
            className="rounded border border-amber-500/35 bg-[#121622]/90 px-2.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:border-amber-400"
          >
            Dodge (E)
          </button>
          <button
            onClick={() => actionsRef.current.turn()}
            className="rounded border border-amber-500/35 bg-[#121622]/90 px-2.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:border-amber-400"
          >
            Turn (U)
          </button>
          <button
            onClick={() => actionsRef.current.hit()}
            className="rounded border border-rose-500/50 bg-rose-600/20 px-2.5 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/35"
          >
            Hit (H)
          </button>
          <button
            onClick={() => actionsRef.current.fall()}
            className="rounded border border-amber-500/35 bg-[#121622]/90 px-2.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:border-amber-400"
          >
            Fall (N)
          </button>
          <button
            onClick={() => actionsRef.current.death()}
            className="rounded border border-red-500/50 bg-red-900/25 px-2.5 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-800/40"
          >
            Death (M)
          </button>
          <button
            onClick={() => actionsRef.current.toggleFinalFlame()}
            className={`rounded border px-2.5 py-1.5 text-xs font-semibold transition ${
              finalFlame
                ? 'border-orange-400 bg-orange-500/40 text-amber-50 shadow-[0_0_14px_rgba(255,123,57,0.5)]'
                : 'border-amber-500/35 bg-[#121622]/90 text-amber-100 hover:border-orange-400'
            }`}
          >
            Final Flame (T): {finalFlame ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => actionsRef.current.toggleRun()}
            className={`rounded border px-2.5 py-1.5 text-xs font-semibold transition ${
              running
                ? 'border-emerald-400 bg-emerald-500/30 text-emerald-100'
                : 'border-amber-500/35 bg-[#121622]/90 text-amber-100 hover:border-emerald-400'
            }`}
          >
            Run (Shift): {running ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => actionsRef.current.togglePatrol()}
            className={`rounded border px-2.5 py-1.5 text-xs font-semibold transition ${
              patrol
                ? 'border-sky-400 bg-sky-500/30 text-sky-100'
                : 'border-amber-500/35 bg-[#121622]/90 text-amber-100 hover:border-sky-400'
            }`}
          >
            Patrol (P): {patrol ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => actionsRef.current.toggleBones()}
            className={`rounded border px-2.5 py-1.5 text-xs font-semibold transition ${
              showBones
                ? 'border-cyan-400 bg-cyan-500/30 text-cyan-100'
                : 'border-amber-500/35 bg-[#121622]/90 text-amber-100 hover:border-cyan-400'
            }`}
          >
            Bones (B)
          </button>
          <button
            onClick={() => actionsRef.current.toggleZoom()}
            className={`rounded border px-2.5 py-1.5 text-xs font-semibold transition ${
              zoomed
                ? 'border-amber-400 bg-amber-500/30 text-amber-50'
                : 'border-amber-500/35 bg-[#121622]/90 text-amber-100 hover:border-amber-400'
            }`}
          >
            Zoom: {zoomed ? '1.42×' : '1×'} (Z)
          </button>
          <button
            onClick={() => actionsRef.current.reset()}
            className="rounded border border-slate-500/45 bg-[#121622]/90 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-600/30"
          >
            Reset (R)
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-amber-100/65">
          <span><strong className="text-amber-300">A / D</strong> Move (+ <strong className="text-amber-300">Shift</strong> Run)</span>
          <span><strong className="text-amber-300">1–4</strong> Poses · <strong className="text-amber-300">K</strong> Attack · <strong className="text-amber-300">F</strong> Fireball · <strong className="text-amber-300">X/E/U/N/M</strong> Guard/Dodge/Turn/Fall/Death</span>
          <span><strong className="text-amber-300">V</strong> 4-Pose Sheet Compare</span>
          <span className="font-mono text-amber-200/70">
            vx={telemetry.vx} · cast=({telemetry.castX}, {telemetry.castY})
          </span>
        </div>
      </footer>
    </div>
  );
};
