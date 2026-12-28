import React, { useEffect, useRef, useState } from 'react';
import { soundSynth } from '../game/soundSynth';
import {
  TRAINER_POSES,
  TrainerAction,
  TrainerPhase,
  TrainerPose,
  lerpTrainerPose,
  renderTrainerRig,
  sampleTrainerWalk,
} from './trainerRig';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Ghost {
  x: number;
  y: number;
  facing: 1 | -1;
  pose: TrainerPose;
  alpha: number;
}

const CANVAS_W = 1280;
const CANVAS_H = 620;
const FLOOR_Y = 510;

export const TrainerActionLab: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [speedScale, setSpeedScale] = useState(1);
  const [showHitboxes, setShowHitboxes] = useState(false);
  const [autoSpar, setAutoSpar] = useState(false);
  const [muted, setMuted] = useState(false);

  const [hud, setHud] = useState<{
    action: TrainerAction;
    phase: TrainerPhase;
    hits: number;
    sweeps: number;
    deflects: number;
  }>({
    action: 'IDLE',
    phase: 'NEUTRAL',
    hits: 0,
    sweeps: 0,
    deflects: 0,
  });

  const optsRef = useRef({ speedScale, showHitboxes, autoSpar });
  useEffect(() => {
    optsRef.current = { speedScale, showHitboxes, autoSpar };
  }, [speedScale, showHitboxes, autoSpar]);

  useEffect(() => {
    soundSynth.setMuted(muted);
  }, [muted]);

  const triggerMoveRef = useRef<(act: TrainerAction) => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const trainerHead = new Image();
    trainerHead.src = './assets/sprites/trainer_head.webp';
    const targetHead = new Image();
    targetHead.src = './assets/sprites/protagonist_head.webp';

    let tx = 440;
    let ty = FLOOR_Y;
    let vx = 0;
    let vy = 0;
    let facing: 1 | -1 = 1;
    let grounded = true;

    let action: TrainerAction = 'IDLE';
    let phase: TrainerPhase = 'NEUTRAL';
    let actionTimer = 0;
    let actionDuration = 0;
    let actionHitDone = false;
    let backstepCd = 0;
    let autoTimer = 1.6;
    let hitStop = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let trailAlpha = 0;
    let trailKind: '' | 'HIGH' | 'LOW' | 'THRUST' = '';
    let elapsed = 0;

    let stats = { hits: 0, sweeps: 0, deflects: 0 };

    // Sparring dummy target (Protagonist stance silhouette on right)
    const dummyX = 835;
    let dummySway = 0;
    let dummySwayVel = 0;
    let dummyFallTimer = 0;

    const sparks: Spark[] = [];
    const texts: FloatText[] = [];
    const ghosts: Ghost[] = [];
    let ghostCd = 0;

    const keys = new Set<string>();
    const justPressed = new Set<string>();
    let mouseAttack = false;
    let mouseBlock = false;

    const addSparks = (x: number, y: number, count: number, color: string) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 280;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 70,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.28,
          color,
          size: 2.2 + Math.random() * 3.2,
        });
      }
    };

    const addText = (x: number, y: number, text: string, color: string) => {
      texts.push({ x, y, text, color, life: 0, maxLife: 0.78 });
    };

    const triggerMove = (kind: TrainerAction) => {
      if (kind === 'BACKSTEP' && backstepCd > 0) return;
      action = kind;
      actionTimer = 0;
      actionHitDone = false;

      if (kind === 'HIGH_SWING') {
        actionDuration = 0.72;
        trailKind = 'HIGH';
        trailAlpha = 0.9;
        soundSynth.playBossTelegraph();
      } else if (kind === 'LOW_SWEEP') {
        actionDuration = 0.78;
        trailKind = 'LOW';
        trailAlpha = 0.95;
        soundSynth.playBossTelegraph();
      } else if (kind === 'THRUST') {
        actionDuration = 0.62;
        trailKind = 'THRUST';
        trailAlpha = 0.92;
        soundSynth.playBossTelegraph();
      } else if (kind === 'DEFLECT') {
        actionDuration = 0.44;
        stats.deflects += 1;
        soundSynth.playShieldBlock();
        addSparks(tx + facing * 42, ty - 96, 16, '#f5d076');
        addText(tx, ty - 168, 'DEFLECT', '#f5d076');
      } else if (kind === 'BACKSTEP') {
        actionDuration = 0.34;
        backstepCd = 0.45;
        vx = -facing * 520;
        vy = -210;
        grounded = false;
        soundSynth.playDash();
        addSparks(tx, FLOOR_Y - 6, 8, '#cbd5e1');
      } else if (kind === 'STAGGER') {
        actionDuration = 0.42;
        vx = -facing * 220;
        soundSynth.playStaffHit();
        addSparks(tx, ty - 94, 10, '#ff8a4c');
        addText(tx, ty - 165, 'STAGGER', '#ff8a4c');
      }
    };
    triggerMoveRef.current = triggerMove;

    const onKeyDown = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (!keys.has(e.code)) justPressed.add(e.code);
      keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onMouseDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement)?.closest('button, a')) return;
      if (e.button === 0) mouseAttack = true;
      if (e.button === 2) mouseBlock = true;
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) mouseBlock = false;
    };
    const onCtx = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onCtx);

    const getCurrentPose = (): TrainerPose => {
      if (action === 'DEFLECT') return TRAINER_POSES.deflect;
      if (action === 'BACKSTEP') return TRAINER_POSES.backstep;
      if (action === 'STAGGER') return TRAINER_POSES.stagger;

      if (action === 'HIGH_SWING' || action === 'LOW_SWEEP' || action === 'THRUST') {
        const p = Math.min(1, actionTimer / actionDuration);
        const [wind, active] =
          action === 'HIGH_SWING'
            ? [TRAINER_POSES.highWind, TRAINER_POSES.highActive]
            : action === 'LOW_SWEEP'
            ? [TRAINER_POSES.lowWind, TRAINER_POSES.lowActive]
            : [TRAINER_POSES.thrustWind, TRAINER_POSES.thrustActive];
        if (p < 0.44) return lerpTrainerPose(TRAINER_POSES.idle, wind, Math.min(1, p / 0.34));
        if (p < 0.68) return lerpTrainerPose(wind, active, (p - 0.44) / 0.18);
        return lerpTrainerPose(active, TRAINER_POSES.idle, (p - 0.68) / 0.32);
      }

      if (Math.abs(vx) > 25 && grounded) return sampleTrainerWalk(elapsed);
      const br = Math.sin(elapsed * 2.2) * 0.018;
      return { ...TRAINER_POSES.idle, scaleY: 1 + br, squashX: 1 - br * 0.35 };
    };

    const drawTrail = () => {
      if (trailAlpha <= 0.03 || phase !== 'ACTIVE') return;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(facing, 1);
      ctx.globalAlpha = trailAlpha;
      ctx.lineCap = 'round';

      if (trailKind === 'HIGH') {
        ctx.strokeStyle = '#f5d076';
        ctx.shadowColor = '#f5d076';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(24, -104, 148, -1.75, 0.52);
        ctx.stroke();
      } else if (trailKind === 'LOW') {
        ctx.strokeStyle = '#ff7b39';
        ctx.shadowColor = '#ff7b39';
        ctx.shadowBlur = 20;
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.arc(26, -26, 152, -0.22, 0.48);
        ctx.stroke();
      } else if (trailKind === 'THRUST') {
        ctx.strokeStyle = '#e2e8f0';
        ctx.shadowColor = '#f5d076';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(46, -88);
        ctx.lineTo(228, -88);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawSparringTarget = () => {
      ctx.save();
      ctx.translate(dummyX, FLOOR_Y);

      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 48, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotate down if swept off feet!
      const fallRot = dummyFallTimer > 0 ? Math.min(1.2, dummyFallTimer * 4.5) : 0;
      ctx.rotate(dummySway + fallRot * 0.85);
      ctx.translate(0, -fallRot * 8);

      // Stick limbs silhouette
      ctx.strokeStyle = '#181c26';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -56);
      ctx.lineTo(-16, 0);
      ctx.moveTo(8, -56);
      ctx.lineTo(18, 0);
      ctx.moveTo(-14, -102);
      ctx.lineTo(-32, -62);
      ctx.moveTo(14, -102);
      ctx.lineTo(30, -68);
      ctx.stroke();

      // Rust-red tunic
      ctx.fillStyle = '#8b4337';
      ctx.strokeStyle = '#120f0d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-18, -108);
      ctx.lineTo(18, -108);
      ctx.lineTo(22, -48);
      ctx.lineTo(-22, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Protagonist head cutout on target dummy (flipped left toward Trainer!)
      if (targetHead.complete && targetHead.naturalWidth > 0) {
        const th = 68;
        const tw = (targetHead.naturalWidth / targetHead.naturalHeight) * th;
        ctx.save();
        ctx.translate(0, -112);
        ctx.scale(-1, 1);
        ctx.drawImage(targetHead, -tw * 0.5, -th * 0.9, tw, th);
        ctx.restore();
      }
      ctx.restore();
    };

    let rafId = 0;
    let last = performance.now();
    let hudEmit = 0;

    const tick = (now: number) => {
      const rawDt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const dt = rawDt * optsRef.current.speedScale;
      elapsed += dt;

      if (hitStop > 0) {
        hitStop -= rawDt;
      } else {
        backstepCd = Math.max(0, backstepCd - dt);
        shakeTime = Math.max(0, shakeTime - rawDt);
        trailAlpha = Math.max(0, trailAlpha - dt * 2.2);
        dummyFallTimer = Math.max(0, dummyFallTimer - dt);

        const moveDir = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
        const wantJump = justPressed.has('Space');
        const wantBackstep = justPressed.has('ShiftLeft');

        if (justPressed.has('Digit1') || mouseAttack) triggerMove('HIGH_SWING');
        else if (justPressed.has('Digit2')) triggerMove('LOW_SWEEP');
        else if (justPressed.has('Digit3')) triggerMove('THRUST');
        else if (justPressed.has('Digit4') || mouseBlock) triggerMove('DEFLECT');
        else if (justPressed.has('Digit5') || wantBackstep) triggerMove('BACKSTEP');
        else if (justPressed.has('Digit6')) triggerMove('STAGGER');

        mouseAttack = false;
        mouseBlock = false;
        justPressed.clear();

        if (action === 'IDLE' || action === 'WALK' || action === 'JUMP') {
          if (moveDir !== 0) facing = moveDir as 1 | -1;
          vx = moveDir * 240;
          if (wantJump && grounded) {
            vy = -610;
            grounded = false;
          }
          action = !grounded ? 'JUMP' : moveDir !== 0 ? 'WALK' : 'IDLE';
          phase = 'NEUTRAL';

          if (optsRef.current.autoSpar) {
            autoTimer -= dt;
            if (autoTimer <= 0) {
              const moves: TrainerAction[] = ['HIGH_SWING', 'LOW_SWEEP', 'THRUST', 'DEFLECT', 'BACKSTEP'];
              triggerMove(moves[Math.floor(Math.random() * moves.length)]);
              autoTimer = 1.35 + Math.random() * 0.9;
            }
          }
        } else {
          actionTimer += dt;
          if (action === 'HIGH_SWING' || action === 'LOW_SWEEP' || action === 'THRUST') {
            const p = actionTimer / actionDuration;
            phase = p < 0.44 ? 'TELEGRAPH' : p < 0.68 ? 'ACTIVE' : 'RECOVERY';

            if (action === 'THRUST' && phase === 'ACTIVE') {
              vx = facing * 340;
            } else {
              vx *= 0.86;
            }

            if (phase === 'ACTIVE' && !actionHitDone) {
              const reach = action === 'THRUST' ? 195 : 155;
              const hitPos = tx + facing * (reach * 0.68);
              if (Math.abs(hitPos - dummyX) < 118) {
                actionHitDone = true;
                stats.hits += 1;
                if (action === 'LOW_SWEEP') {
                  stats.sweeps += 1;
                  dummyFallTimer = 0.55;
                  addText(dummyX, FLOOR_Y - 165, 'SWEPT!', '#ff8a4c');
                  addSparks(dummyX, FLOOR_Y - 24, 18, '#ff7b39');
                } else {
                  addText(
                    dummyX,
                    FLOOR_Y - 175,
                    action === 'THRUST' ? 'THRUST!' : 'CRACK!',
                    '#f5d076'
                  );
                  addSparks(dummyX, FLOOR_Y - 96, 16, '#f5d076');
                }
                dummySwayVel += facing * (action === 'LOW_SWEEP' ? 3.8 : 2.8);
                hitStop = 0.042;
                shakeTime = 0.13;
                shakeMag = action === 'LOW_SWEEP' ? 8 : 6;
                soundSynth.playStaffHit();
              }
            }

            if (actionTimer >= actionDuration) {
              action = 'IDLE';
              phase = 'NEUTRAL';
              trailKind = '';
            }
          } else if (action === 'DEFLECT') {
            phase = 'GUARD';
            vx *= 0.8;
            if (actionTimer >= actionDuration) {
              action = 'IDLE';
              phase = 'NEUTRAL';
            }
          } else if (action === 'BACKSTEP') {
            phase = 'IFRAME';
            ghostCd -= dt;
            if (ghostCd <= 0) {
              ghosts.push({ x: tx, y: ty, facing, pose: TRAINER_POSES.backstep, alpha: 0.36 });
              ghostCd = 0.05;
            }
            if (actionTimer >= actionDuration) {
              action = 'IDLE';
              phase = 'NEUTRAL';
            }
          } else if (action === 'STAGGER') {
            phase = 'RECOVERY';
            vx *= 0.88;
            if (actionTimer >= actionDuration) {
              action = 'IDLE';
              phase = 'NEUTRAL';
            }
          }
        }

        tx = Math.max(95, Math.min(CANVAS_W - 95, tx + vx * dt));
        if (!grounded) {
          vy += 1720 * dt;
          ty += vy * dt;
          if (ty >= FLOOR_Y) {
            ty = FLOOR_Y;
            vy = 0;
            grounded = true;
          }
        }

        // Dummy recoil spring
        dummySwayVel += (-dummySway * 42 - dummySwayVel * 4.8) * dt;
        dummySway += dummySwayVel * dt;

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          sp.vy += 650 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.life >= sp.maxLife) sparks.splice(i, 1);
        }
        for (let i = ghosts.length - 1; i >= 0; i--) {
          ghosts[i].alpha -= dt * 1.8;
          if (ghosts[i].alpha <= 0) ghosts.splice(i, 1);
        }
        for (let i = texts.length - 1; i >= 0; i--) {
          texts[i].life += dt;
          texts[i].y -= 48 * dt;
          if (texts[i].life >= texts[i].maxLife) texts.splice(i, 1);
        }
      }

      // ===== RENDER =====
      ctx.save();
      if (shakeTime > 0) {
        ctx.translate(
          (Math.random() * 2 - 1) * shakeMag,
          (Math.random() * 2 - 1) * shakeMag
        );
      }

      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bg.addColorStop(0, '#101522');
      bg.addColorStop(0.75, '#192234');
      bg.addColorStop(1, '#0b0e15');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.strokeStyle = 'rgba(126, 162, 207, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < CANVAS_W; gx += 80) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, FLOOR_Y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(126, 162, 207, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(CANVAS_W / 2, FLOOR_Y, 340, Math.PI, 0);
      ctx.stroke();

      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
      ctx.strokeStyle = 'rgba(126, 162, 207, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y);
      ctx.lineTo(CANVAS_W, FLOOR_Y);
      ctx.stroke();

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      const sc = Math.max(0.45, 1 - (FLOOR_Y - ty) / 260);
      ctx.beginPath();
      ctx.ellipse(tx, FLOOR_Y + 4, 52 * sc, 11 * sc, 0, 0, Math.PI * 2);
      ctx.fill();

      drawSparringTarget();

      // Backstep ghosts
      for (const gh of ghosts) {
        renderTrainerRig({
          ctx,
          x: gh.x,
          y: gh.y,
          facing: gh.facing,
          pose: gh.pose,
          headImg: trainerHead,
          time: elapsed,
          alpha: gh.alpha,
        });
      }

      const telegraph: '' | 'HIGH' | 'LOW' | 'THRUST' =
        phase === 'TELEGRAPH'
          ? action === 'HIGH_SWING'
            ? 'HIGH'
            : action === 'LOW_SWEEP'
            ? 'LOW'
            : action === 'THRUST'
            ? 'THRUST'
            : ''
          : '';

      renderTrainerRig({
        ctx,
        x: tx,
        y: ty,
        facing,
        pose: getCurrentPose(),
        headImg: trainerHead,
        time: elapsed,
        telegraph,
        guarding: action === 'DEFLECT',
        iframe: action === 'BACKSTEP',
      });

      drawTrail();

      if (optsRef.current.showHitboxes) {
        ctx.save();
        ctx.strokeStyle = action === 'BACKSTEP' ? '#38bdf8' : '#22c55e';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx - 28, ty - 160, 56, 160);
        if (phase === 'ACTIVE') {
          ctx.strokeStyle = '#f59e0b';
          ctx.fillStyle = 'rgba(245,158,11,0.16)';
          const hy = action === 'LOW_SWEEP' ? ty - 54 : ty - 148;
          const hh = action === 'LOW_SWEEP' ? 54 : 126;
          const hw = action === 'THRUST' ? 186 : 148;
          const hx = facing === 1 ? tx + 16 : tx - 16 - hw;
          ctx.fillRect(hx, hy, hw, hh);
          ctx.strokeRect(hx, hy, hw, hh);
        }
        ctx.restore();
      }

      for (const sp of sparks) {
        const a = 1 - sp.life / sp.maxLife;
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.font = '700 20px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      for (const ft of texts) {
        const a = 1 - ft.life / ft.maxLife;
        ctx.globalAlpha = a;
        ctx.fillStyle = '#090b10';
        ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      hudEmit += rawDt;
      if (hudEmit > 0.06) {
        hudEmit = 0;
        setHud({ action, phase, ...stats });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onCtx);
    };
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-between bg-[#080a10] p-4 text-[#e6e1d6]">
      {/* Header Bar */}
      <div className="flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 border-b border-[#253047] pb-3">
        <div>
          <span className="font-display text-[10px] uppercase tracking-[0.34em] text-[#7ea2cf]">
            Isolated Sandbox Tab · Main Game Untouched
          </span>
          <h1 className="font-display text-xl tracking-[0.18em] text-[#f3ede0]">
            Veteran Trainer Actions Lab
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="./?lab=duel"
            className="border border-[#ff7b39]/70 bg-[#2a1813] px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.18em] text-[#ffc4a3] transition hover:bg-[#3d2119]"
          >
            Demo Duel
          </a>
          <a
            href="./?lab=combat"
            className="border border-[#f5d076]/45 bg-[#131826] px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.18em] text-[#f5d076] transition hover:bg-[#f5d076]/15"
          >
            Protagonist Lab
          </a>

          <button
            type="button"
            onClick={() => setAutoSpar((a) => !a)}
            className={`border px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.18em] transition ${
              autoSpar
                ? 'border-[#7ea2cf] bg-[#1b2940] text-[#b9d4f5]'
                : 'border-[#33405b] bg-[#0f1420] text-[#8f9cb8]'
            }`}
          >
            Auto Spar: {autoSpar ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => setShowHitboxes((h) => !h)}
            className={`border px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.18em] transition ${
              showHitboxes
                ? 'border-[#38bdf8]/70 bg-[#0f2438] text-[#7dd3fc]'
                : 'border-[#33405b] bg-[#0f1420] text-[#8f9cb8]'
            }`}
          >
            Hitboxes
          </button>

          <div className="flex overflow-hidden border border-[#33405b]">
            {[0.25, 0.5, 1].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeedScale(sp)}
                className={`px-2.5 py-1.5 font-display text-[10px] transition ${
                  speedScale === sp
                    ? 'bg-[#7ea2cf] text-[#090b10] font-semibold'
                    : 'bg-[#0f1420] text-[#9aa6be] hover:text-[#b9d4f5]'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="border border-[#33405b] bg-[#0f1420] px-2.5 py-1.5 font-display text-[10px] uppercase tracking-[0.16em] text-[#b9c2d6]"
          >
            {muted ? 'Muted' : 'Audio'}
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="relative my-2 flex w-full max-w-[1280px] flex-1 items-center justify-center overflow-hidden border border-[#28344e] bg-[#090b10] shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="max-h-full max-w-full cursor-crosshair object-contain"
        />

        {/* Telemetry */}
        <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1.5 border border-[#28344e]/90 bg-[#090b10]/80 px-3.5 py-2.5 font-display text-[10px] uppercase tracking-[0.2em]">
          <div className="flex items-center gap-2.5">
            <span className="text-[#8a96b0]">State:</span>
            <span className="text-[#7ea2cf]">{hud.action}</span>
            <span className="border border-[#3a4866] px-1.5 py-0.5 text-[9px] text-[#f5d076]">
              {hud.phase}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[#b9c2d6]">
            <span>Hits {hud.hits}</span>
            <span>Sweeps {hud.sweeps}</span>
            <span>Deflects {hud.deflects}</span>
          </div>
        </div>

        {/* One-Click Move Trigger Strip */}
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-wrap justify-center gap-2">
          {(
            [
              ['HIGH_SWING', '1 · High Swing'],
              ['LOW_SWEEP', '2 · Low Sweep'],
              ['THRUST', '3 · Thrust'],
              ['DEFLECT', '4 · Deflect'],
              ['BACKSTEP', '5 · Backstep'],
              ['STAGGER', '6 · Stagger'],
            ] as Array<[TrainerAction, string]>
          ).map(([act, label]) => (
            <button
              key={act}
              type="button"
              onClick={() => triggerMoveRef.current(act)}
              className={`border px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.16em] backdrop-blur-[2px] transition ${
                hud.action === act
                  ? 'border-[#f5d076] bg-[#f5d076]/20 text-[#fff3cc]'
                  : 'border-[#33405b] bg-[#0b0e16]/85 text-[#cfd6e5] hover:border-[#7ea2cf] hover:text-[#ffffff]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Controls Strip */}
      <div className="flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-2 pt-1 font-display text-[11px] uppercase tracking-[0.18em] text-[#a7b2c7]">
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <span><strong className="text-[#7ea2cf]">A</strong> Left</span>
          <span><strong className="text-[#7ea2cf]">D</strong> Right</span>
          <span><strong className="text-[#7ea2cf]">Space</strong> Jump</span>
          <span><strong className="text-[#7ea2cf]">Left Click / 1</strong> High Swing</span>
          <span><strong className="text-[#7ea2cf]">Right Click / 4</strong> Deflect</span>
          <span><strong className="text-[#7ea2cf]">Left Shift / 5</strong> Backstep</span>
          <span><strong className="text-[#7ea2cf]">2 / 3 / 6</strong> Sweep / Thrust / Stagger</span>
        </div>
        <a
          href="./"
          className="border border-[#33405b] px-3 py-1 text-[10px] text-[#b9c2d6] transition hover:border-[#f5d076]/60 hover:text-[#f5d076]"
        >
          ← Back to Main Game
        </a>
      </div>
    </div>
  );
};
