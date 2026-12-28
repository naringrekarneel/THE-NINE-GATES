import React, { useEffect, useRef, useState } from 'react';
import { soundSynth } from '../game/soundSynth';
import {
  ActionState,
  FramePhase,
  POSES,
  RigPose,
  WarriorMode,
  lerpPose,
  renderCombatRig,
  sampleDodgePose,
  sampleJumpPose,
  sampleRunPose,
} from './combatRig';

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
  pose: RigPose;
  alpha: number;
}

const CANVAS_W = 1280;
const CANVAS_H = 620;
const FLOOR_Y = 510;

export const CombatActionLab: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<WarriorMode>('mortal');
  const [speedScale, setSpeedScale] = useState<number>(1);
  const [showHitboxes, setShowHitboxes] = useState<boolean>(false);
  const [autoDummy, setAutoDummy] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [hudState, setHudState] = useState<{
    action: ActionState;
    phase: FramePhase;
    combo: number;
    stamina: number;
    parries: number;
    blocks: number;
    dodges: number;
    hits: number;
    dummyState: 'IDLE' | 'TELEGRAPH' | 'SWING';
  }>({
    action: 'IDLE',
    phase: 'NEUTRAL',
    combo: 0,
    stamina: 100,
    parries: 0,
    blocks: 0,
    dodges: 0,
    hits: 0,
    dummyState: 'IDLE',
  });

  // Live simulation refs (60 FPS zero-React-re-render loop!)
  const optsRef = useRef({ mode, speedScale, showHitboxes, autoDummy });
  useEffect(() => {
    optsRef.current = { mode, speedScale, showHitboxes, autoDummy };
  }, [mode, speedScale, showHitboxes, autoDummy]);

  useEffect(() => {
    soundSynth.setMuted(muted);
  }, [muted]);

  const triggerSwingRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Load exact illustrated Stickman heads
    const mortalHead = new Image();
    mortalHead.src = './assets/sprites/protagonist_head.webp';
    const awakenedHead = new Image();
    awakenedHead.src = './assets/sprites/awakened_head.webp';

    // Simulation state
    let px = 440;
    let py = FLOOR_Y;
    let vx = 0;
    let vy = 0;
    let facing: 1 | -1 = 1;
    let grounded = true;
    let stamina = 100;

    let action: ActionState = 'IDLE';
    let phase: FramePhase = 'NEUTRAL';
    let actionTimer = 0;
    let actionDuration = 0;
    let actionHitDone = false;
    let queuedCombo = false;
    let blockStartTime = 0;
    let isBlocking = false;
    let dodgeCooldown = 0;
    let hurtInvuln = 0;
    let hitStop = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let slashTrailAlpha = 0;
    let slashTrailKind: 'atk1' | 'atk2' | 'atk3' = 'atk1';

    let combo = 0;
    let comboResetTimer = 0;
    let stats = { parries: 0, blocks: 0, dodges: 0, hits: 0 };

    // Interactive Sparring Dummy on the right side
    const dummyX = 835;
    let dummySway = 0;
    let dummySwayVel = 0;
    let dummyHitFlash = 0;
    let dummyState: 'IDLE' | 'TELEGRAPH' | 'SWING' = 'IDLE';
    let dummyTimer = 2.1;
    let dummySwingHit = false;

    const sparks: Spark[] = [];
    const texts: FloatText[] = [];
    const ghosts: Ghost[] = [];
    let ghostSpawnTimer = 0;

    // Input tracking
    const keys = new Set<string>();
    const justPressed = new Set<string>();
    let mouseAttack = false;
    let mouseBlock = false;

    const addSparks = (x: number, y: number, count: number, color: string) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 290;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 80,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.28,
          color,
          size: 2.2 + Math.random() * 3.4,
        });
      }
    };

    const addFloatText = (x: number, y: number, text: string, color: string) => {
      texts.push({ x, y, text, color, life: 0, maxLife: 0.72 });
    };

    const startAttack = (kind: 'ATTACK_1' | 'ATTACK_2' | 'ATTACK_3') => {
      action = kind;
      actionTimer = 0;
      actionHitDone = false;
      queuedCombo = false;
      isBlocking = false;
      slashTrailAlpha = 1;
      slashTrailKind = kind === 'ATTACK_1' ? 'atk1' : kind === 'ATTACK_2' ? 'atk2' : 'atk3';
      actionDuration = kind === 'ATTACK_3' ? 0.56 : 0.40;
      vx = facing * (kind === 'ATTACK_3' ? 210 : 145);
      soundSynth.playSlash();
    };

    const startDodge = () => {
      if (dodgeCooldown > 0 || stamina < 18) return;
      action = 'DODGE';
      phase = 'IFRAME';
      actionTimer = 0;
      actionDuration = 0.30;
      dodgeCooldown = 0.52;
      stamina = Math.max(0, stamina - 18);
      isBlocking = false;
      queuedCombo = false;
      const moveDir = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      const dir = moveDir !== 0 ? (moveDir as 1 | -1) : facing;
      facing = dir;
      vx = dir * 610;
      stats.dodges += 1;
      addSparks(px, FLOOR_Y - 6, 8, '#d8c3a5');
      soundSynth.playDash();
    };

    const triggerDummySwing = () => {
      if (dummyState !== 'IDLE') return;
      dummyState = 'TELEGRAPH';
      dummyTimer = 0.68;
      dummySwingHit = false;
      soundSynth.playBossTelegraph();
    };
    triggerSwingRef.current = triggerDummySwing;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setMode((m) => (m === 'mortal' ? 'awakened' : 'mortal'));
        return;
      }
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

    let rafId = 0;
    let last = performance.now();
    let hudEmitAccum = 0;
    let elapsed = 0;

    const getCurrentPose = (): RigPose => {
      if (action === 'DODGE') {
        return sampleDodgePose(Math.min(1, actionTimer / actionDuration));
      }
      if (action === 'HURT') return POSES.hurt;
      if (action === 'PARRY') return POSES.parry;
      if (action === 'BLOCK') return POSES.block;
      if (action === 'ATTACK_1' || action === 'ATTACK_2' || action === 'ATTACK_3') {
        const p = Math.min(1, actionTimer / actionDuration);
        const [wind, active] =
          action === 'ATTACK_1'
            ? [POSES.atk1Wind, POSES.atk1Active]
            : action === 'ATTACK_2'
            ? [POSES.atk2Wind, POSES.atk2Active]
            : [POSES.atk3Wind, POSES.atk3Active];
        if (p < 0.28) return lerpPose(POSES.idle, wind, p / 0.28);
        if (p < 0.56) return lerpPose(wind, active, (p - 0.28) / 0.28);
        return lerpPose(active, POSES.idle, (p - 0.56) / 0.44);
      }
      if (!grounded) return sampleJumpPose(vy);
      if (Math.abs(vx) > 25) return sampleRunPose(elapsed);
      // Breathing idle
      const br = Math.sin(elapsed * 2.8) * 0.022;
      return { ...POSES.idle, scaleY: 1 + br, squashX: 1 - br * 0.45 };
    };

    const drawSlashSmear = (pose: RigPose) => {
      if (slashTrailAlpha <= 0.02) return;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(facing, 1);
      const isAwk = optsRef.current.mode === 'awakened';
      const col = isAwk ? '#ff9a3c' : '#e2e8f0';
      const edge = isAwk ? '#fff3b8' : '#ffffff';
      ctx.globalAlpha = slashTrailAlpha;
      ctx.shadowColor = isAwk ? '#ff7b39' : '#cbd5e1';
      ctx.shadowBlur = isAwk ? 20 : 10;

      ctx.strokeStyle = col;
      ctx.lineWidth = slashTrailKind === 'atk3' ? 18 : 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (slashTrailKind === 'atk1') {
        ctx.arc(16, -92, 112, -1.05, 0.35);
      } else if (slashTrailKind === 'atk2') {
        ctx.arc(18, -94, 114, 0.85, -1.25, true);
      } else {
        ctx.arc(24, -92, 128, -1.85, 0.55);
      }
      ctx.stroke();

      ctx.strokeStyle = edge;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
      void pose;
    };

    const drawDummy = () => {
      ctx.save();
      ctx.translate(dummyX, FLOOR_Y);

      // Base shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 58, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ground stand
      ctx.fillStyle = '#3d2c1e';
      ctx.strokeStyle = '#140f0c';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-38, -14, 76, 14);
      ctx.strokeRect(-38, -14, 76, 14);

      // Rocking body
      ctx.rotate(dummySway);
      ctx.fillStyle = dummyHitFlash > 0 ? '#a8845a' : '#5e432d';
      ctx.fillRect(-9, -152, 18, 140);
      ctx.strokeRect(-9, -152, 18, 140);

      // Crossbeam shoulders
      ctx.fillRect(-46, -124, 92, 16);
      ctx.strokeRect(-46, -124, 92, 16);

      // Burlap torso
      ctx.fillStyle = dummyHitFlash > 0 ? '#d8b482' : '#8c6e4e';
      ctx.fillRect(-26, -130, 52, 68);
      ctx.strokeRect(-26, -130, 52, 68);

      // Head target
      ctx.beginPath();
      ctx.arc(0, -158, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Straw ring markings
      ctx.strokeStyle = '#c93a2b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -96, 14, 0, Math.PI * 2);
      ctx.stroke();

      // Incoming swinging arm (for testing Block / Parry / Dodge!)
      let armAngle = 0.35;
      if (dummyState === 'TELEGRAPH') {
        armAngle = -2.2 + Math.sin(elapsed * 28) * 0.08;
        ctx.save();
        ctx.shadowColor = '#ff5a36';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#ff6b3d';
        ctx.beginPath();
        ctx.arc(-62, -162, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (dummyState === 'SWING') {
        armAngle = 1.48;
      }

      ctx.save();
      ctx.translate(-32, -116);
      ctx.rotate(armAngle);
      ctx.fillStyle = '#473628';
      ctx.strokeStyle = '#18120d';
      ctx.lineWidth = 2;
      ctx.fillRect(-7, -142, 14, 152);
      ctx.strokeRect(-7, -142, 14, 152);
      // Heavy iron tip
      ctx.fillStyle = dummyState === 'TELEGRAPH' ? '#ff6b3d' : '#6f7885';
      ctx.fillRect(-14, -152, 28, 22);
      ctx.strokeRect(-14, -152, 28, 22);
      ctx.restore();

      ctx.restore();
    };

    const tick = (now: number) => {
      const rawDt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const dt = rawDt * optsRef.current.speedScale;
      elapsed += dt;

      if (hitStop > 0) {
        hitStop -= rawDt;
      } else {
        // Decay timers
        dodgeCooldown = Math.max(0, dodgeCooldown - dt);
        hurtInvuln = Math.max(0, hurtInvuln - dt);
        slashTrailAlpha = Math.max(0, slashTrailAlpha - dt * 4.4);
        dummyHitFlash = Math.max(0, dummyHitFlash - dt);
        shakeTime = Math.max(0, shakeTime - rawDt);

        if (comboResetTimer > 0) {
          comboResetTimer -= dt;
          if (comboResetTimer <= 0) combo = 0;
        }

        // Exact requested controls: A=Left, D=Right, Space=Jump, LMB=Attack, RMB=Block, Left Shift=Dodge
        const moveDir = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
        const wantAttack = mouseAttack;
        const wantDodge = justPressed.has('ShiftLeft');
        const wantJump = justPressed.has('Space');
        const wantBlock = mouseBlock;

        mouseAttack = false;
        justPressed.clear();

        if (action === 'IDLE' || action === 'RUN' || action === 'JUMP' || action === 'BLOCK') {
          if (wantDodge) {
            startDodge();
          } else if (wantAttack) {
            startAttack('ATTACK_1');
          } else if (wantBlock && grounded && stamina > 5) {
            if (!isBlocking) {
              blockStartTime = elapsed;
            }
            isBlocking = true;
            action = 'BLOCK';
            phase = 'GUARD';
            vx *= 0.72;
            stamina = Math.min(100, stamina + 10 * dt);
          } else {
            isBlocking = false;
            if (moveDir !== 0) facing = moveDir as 1 | -1;
            vx = moveDir * 330;
            stamina = Math.min(100, stamina + 38 * dt);
            if (wantJump && grounded) {
              vy = -660;
              grounded = false;
            }
            action = !grounded ? 'JUMP' : moveDir !== 0 ? 'RUN' : 'IDLE';
            phase = 'NEUTRAL';
          }
        } else {
          // Active action state machine
          actionTimer += dt;
          if (action === 'ATTACK_1' || action === 'ATTACK_2' || action === 'ATTACK_3') {
            const p = actionTimer / actionDuration;
            if (wantAttack && p > 0.34 && action !== 'ATTACK_3') queuedCombo = true;
            if (wantDodge && p > 0.62) {
              startDodge();
            } else {
              phase = p < 0.28 ? 'WINDUP' : p < 0.56 ? 'ACTIVE' : 'RECOVERY';
              vx *= 0.9;

              // Check hit against sparring dummy during ACTIVE frames
              if (phase === 'ACTIVE' && !actionHitDone) {
                const reachX = px + facing * 105;
                if (Math.abs(reachX - dummyX) < 118 && Math.abs(py - FLOOR_Y) < 90) {
                  actionHitDone = true;
                  combo += 1;
                  comboResetTimer = 1.6;
                  stats.hits += 1;
                  const dmg =
                    (optsRef.current.mode === 'awakened' ? 38 : 22) +
                    (action === 'ATTACK_3' ? 16 : 0);
                  dummySwayVel += facing * (action === 'ATTACK_3' ? 3.2 : 2.1);
                  dummyHitFlash = 0.14;
                  hitStop = action === 'ATTACK_3' ? 0.055 : 0.036;
                  shakeTime = 0.12;
                  shakeMag = action === 'ATTACK_3' ? 9 : 4.5;
                  const sparkCol =
                    optsRef.current.mode === 'awakened' ? '#ff9e42' : '#f5d076';
                  addSparks(dummyX - facing * 18, FLOOR_Y - 102, 16, sparkCol);
                  addFloatText(
                    dummyX,
                    FLOOR_Y - 180,
                    action === 'ATTACK_3' ? `-${dmg}!` : `-${dmg}`,
                    optsRef.current.mode === 'awakened' ? '#ffb347' : '#fff3d4'
                  );
                  soundSynth.playHit(action === 'ATTACK_3');
                }
              }

              if (actionTimer >= actionDuration) {
                if (queuedCombo && action === 'ATTACK_1') startAttack('ATTACK_2');
                else if (queuedCombo && action === 'ATTACK_2') startAttack('ATTACK_3');
                else {
                  action = 'IDLE';
                  phase = 'NEUTRAL';
                }
              }
            }
          } else if (action === 'DODGE') {
            phase = 'IFRAME';
            ghostSpawnTimer -= dt;
            if (ghostSpawnTimer <= 0) {
              ghosts.push({
                x: px,
                y: py,
                facing,
                pose: sampleDodgePose(actionTimer / actionDuration),
                alpha: 0.42,
              });
              ghostSpawnTimer = 0.045;
            }
            if (actionTimer >= actionDuration) {
              action = 'IDLE';
              phase = 'NEUTRAL';
              vx *= 0.45;
            }
          } else if (action === 'PARRY' || action === 'HURT') {
            vx *= 0.88;
            if (actionTimer >= actionDuration) {
              action = 'IDLE';
              phase = 'NEUTRAL';
            }
          }
        }

        // Player movement & floor collision
        px = Math.max(90, Math.min(CANVAS_W - 90, px + vx * dt));
        if (!grounded) {
          vy += 1780 * dt;
          py += vy * dt;
          if (py >= FLOOR_Y) {
            py = FLOOR_Y;
            vy = 0;
            grounded = true;
            addSparks(px, FLOOR_Y, 6, '#94a3b8');
          }
        }

        // Dummy spring physics
        dummySwayVel += (-dummySway * 46 - dummySwayVel * 5.2) * dt;
        dummySway += dummySwayVel * dt;

        // Dummy incoming attack telegraph (tests Block, Parry & Dodge!)
        if (dummyState === 'IDLE') {
          if (optsRef.current.autoDummy) {
            dummyTimer -= dt;
            if (dummyTimer <= 0) triggerDummySwing();
          }
        } else if (dummyState === 'TELEGRAPH') {
          dummyTimer -= dt;
          if (dummyTimer <= 0) {
            dummyState = 'SWING';
            dummyTimer = 0.24;
            soundSynth.playSlash();
          }
        } else if (dummyState === 'SWING') {
          const swingX = dummyX - 108;
          if (!dummySwingHit && Math.abs(px - swingX) < 125 && py > FLOOR_Y - 70) {
            dummySwingHit = true;
            if (action === 'DODGE') {
              stats.dodges += 1;
              addFloatText(px, py - 148, 'EVADED!', '#7dd3fc');
              addSparks(px, py - 70, 12, '#7dd3fc');
            } else if (isBlocking) {
              const perfect = elapsed - blockStartTime <= 0.24;
              if (perfect) {
                stats.parries += 1;
                action = 'PARRY';
                phase = 'GUARD';
                actionTimer = 0;
                actionDuration = 0.30;
                dummySwayVel += 2.6;
                hitStop = 0.065;
                shakeTime = 0.16;
                shakeMag = 8;
                addSparks(px + facing * 34, py - 88, 24, '#fff2b5');
                addFloatText(px, py - 156, 'PERFECT PARRY!', '#ffe07d');
                soundSynth.playHealComplete();
              } else {
                stats.blocks += 1;
                stamina = Math.max(0, stamina - 16);
                vx = -facing * 220;
                hitStop = 0.036;
                shakeTime = 0.10;
                shakeMag = 4;
                addSparks(px + facing * 30, py - 86, 14, '#f5d076');
                addFloatText(px, py - 148, 'BLOCKED', '#f5d076');
                soundSynth.playShieldBlock();
              }
            } else if (hurtInvuln <= 0) {
              action = 'HURT';
              phase = 'RECOVERY';
              actionTimer = 0;
              actionDuration = 0.28;
              hurtInvuln = 0.5;
              vx = -facing * 260;
              hitStop = 0.045;
              shakeTime = 0.14;
              shakeMag = 7;
              addSparks(px, py - 84, 16, '#ff6b3d');
              addFloatText(px, py - 148, 'HIT!', '#ff6b3d');
              soundSynth.playStaffHit();
            }
          }
          dummyTimer -= dt;
          if (dummyTimer <= 0) {
            dummyState = 'IDLE';
            dummyTimer = 2.4;
          }
        }

        // Update particles, ghosts, and floating labels
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          sp.vy += 680 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.life >= sp.maxLife) sparks.splice(i, 1);
        }
        for (let i = ghosts.length - 1; i >= 0; i--) {
          ghosts[i].alpha -= dt * 1.9;
          if (ghosts[i].alpha <= 0) ghosts.splice(i, 1);
        }
        for (let i = texts.length - 1; i >= 0; i--) {
          texts[i].life += dt;
          texts[i].y -= 52 * dt;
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

      // Atmospheric dark-fantasy training slab backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bg.addColorStop(0, '#0e131f');
      bg.addColorStop(0.75, '#171f30');
      bg.addColorStop(1, '#0b0e16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle architectural grid & distant temple arch lines
      ctx.strokeStyle = 'rgba(245, 208, 118, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < CANVAS_W; gx += 80) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, FLOOR_Y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(130, 152, 196, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(CANVAS_W / 2, FLOOR_Y, 340, Math.PI, 0);
      ctx.stroke();

      // Solid floor
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
      ctx.strokeStyle = 'rgba(245, 208, 118, 0.36)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y);
      ctx.lineTo(CANVAS_W, FLOOR_Y);
      ctx.stroke();

      // Player ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      const shScale = Math.max(0.45, 1 - (FLOOR_Y - py) / 260);
      ctx.beginPath();
      ctx.ellipse(px, FLOOR_Y + 4, 48 * shScale, 10 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      drawDummy();

      // Dodge afterimage ghosts
      const activeHead = optsRef.current.mode === 'awakened' ? awakenedHead : mortalHead;
      for (const gh of ghosts) {
        renderCombatRig({
          ctx,
          x: gh.x,
          y: gh.y,
          facing: gh.facing,
          pose: gh.pose,
          mode: optsRef.current.mode,
          headImg: activeHead,
          time: elapsed,
          alpha: gh.alpha,
          ghostMode: true,
        });
      }

      // Main articulated protagonist rig
      const pose = getCurrentPose();
      renderCombatRig({
        ctx,
        x: px,
        y: py,
        facing,
        pose,
        mode: optsRef.current.mode,
        headImg: activeHead,
        time: elapsed,
        isBlocking,
        isParry: action === 'PARRY',
        isIframe: action === 'DODGE',
      });

      drawSlashSmear(pose);

      // Optional hitbox & i-frame debug overlay
      if (optsRef.current.showHitboxes) {
        ctx.save();
        ctx.strokeStyle = action === 'DODGE' ? '#38bdf8' : '#22c55e';
        ctx.lineWidth = 2;
        ctx.strokeRect(px - 24, py - 148, 48, 148);
        if (phase === 'ACTIVE') {
          ctx.strokeStyle = '#f59e0b';
          ctx.fillStyle = 'rgba(245,158,11,0.16)';
          const hx = facing === 1 ? px + 18 : px - 146;
          ctx.fillRect(hx, py - 134, 128, 118);
          ctx.strokeRect(hx, py - 134, 128, 118);
        }
        ctx.strokeStyle = dummyState === 'SWING' ? '#ef4444' : 'rgba(239,68,68,0.45)';
        ctx.strokeRect(dummyX - 38, FLOOR_Y - 178, 76, 178);
        ctx.restore();
      }

      // Sparks
      for (const sp of sparks) {
        const a = 1 - sp.life / sp.maxLife;
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating combat feedback text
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

      // Throttle React HUD sync (~15Hz)
      hudEmitAccum += rawDt;
      if (hudEmitAccum > 0.06) {
        hudEmitAccum = 0;
        setHudState({
          action,
          phase,
          combo,
          stamina: Math.round(stamina),
          parries: stats.parries,
          blocks: stats.blocks,
          dodges: stats.dodges,
          hits: stats.hits,
          dummyState,
        });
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
          <span className="font-display text-[10px] uppercase tracking-[0.34em] text-[#f5d076]/85">
            Isolated Sandbox Tab · Main Game Untouched
          </span>
          <h1 className="font-display text-xl tracking-[0.18em] text-[#f3ede0]">
            Protagonist Combat Actions Lab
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
            href="./?lab=trainer"
            className="border border-[#7ea2cf]/60 bg-[#131826] px-3 py-1.5 font-display text-[10px] uppercase tracking-[0.18em] text-[#b9d4f5] transition hover:bg-[#1b2940]"
          >
            Trainer Lab
          </a>

          <button
            type="button"
            onClick={() => setMode((m) => (m === 'mortal' ? 'awakened' : 'mortal'))}
            className="border border-[#f5d076]/60 bg-[#131826] px-3 py-1.5 font-display text-[11px] uppercase tracking-[0.18em] text-[#f5d076] transition hover:bg-[#f5d076]/15"
          >
            Form: {mode === 'mortal' ? 'Mortal (Ch. I)' : 'Awakened Warrior'}
          </button>

          <button
            type="button"
            onClick={() => triggerSwingRef.current()}
            className="border border-[#ff7b39]/70 bg-[#2a1813] px-3 py-1.5 font-display text-[11px] uppercase tracking-[0.18em] text-[#ffbe98] transition hover:bg-[#3d2119]"
          >
            Test Dummy Swing
          </button>

          <button
            type="button"
            onClick={() => setAutoDummy((a) => !a)}
            className={`border px-3 py-1.5 font-display text-[11px] uppercase tracking-[0.18em] transition ${
              autoDummy
                ? 'border-[#f5d076]/55 bg-[#1b2235] text-[#f5d076]'
                : 'border-[#33405b] bg-[#0f1420] text-[#8f9cb8]'
            }`}
          >
            Auto Swing: {autoDummy ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => setShowHitboxes((h) => !h)}
            className={`border px-3 py-1.5 font-display text-[11px] uppercase tracking-[0.18em] transition ${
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
                className={`px-2.5 py-1.5 font-display text-[10px] tracking-wider transition ${
                  speedScale === sp
                    ? 'bg-[#f5d076] text-[#090b10] font-semibold'
                    : 'bg-[#0f1420] text-[#9aa6be] hover:text-[#f5d076]'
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

      {/* Interactive Combat Canvas */}
      <div className="relative my-2 flex w-full max-w-[1280px] flex-1 items-center justify-center overflow-hidden border border-[#28344e] bg-[#090b10] shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="max-h-full max-w-full cursor-crosshair object-contain"
        />

        {/* Compact Telemetry Overlay */}
        <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1.5 border border-[#28344e]/90 bg-[#090b10]/80 px-3.5 py-2.5 font-display text-[10px] uppercase tracking-[0.2em]">
          <div className="flex items-center gap-2.5">
            <span className="text-[#8a96b0]">State:</span>
            <span className="text-[#f5d076]">{hudState.action}</span>
            <span className="border border-[#3a4866] px-1.5 py-0.5 text-[9px] text-[#7dd3fc]">
              {hudState.phase}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[#b9c2d6]">
            <span>Hits {hudState.hits}</span>
            <span>Blocks {hudState.blocks}</span>
            <span>Parries {hudState.parries}</span>
            <span>Dodges {hudState.dodges}</span>
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <span className="text-[#8a96b0]">Stamina</span>
            <div className="h-1.5 w-24 bg-[#1a2234]">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${hudState.stamina}%`,
                  backgroundColor: hudState.stamina > 25 ? '#f5d076' : '#ff7b39',
                }}
              />
            </div>
          </div>
        </div>

        {hudState.dummyState === 'TELEGRAPH' && (
          <div className="pointer-events-none absolute right-6 top-5 animate-pulse font-display text-xs uppercase tracking-[0.28em] text-[#ff8a4c]">
            Incoming Swing! Block (Right Click) or Dodge (Left Shift)
          </div>
        )}
        {hudState.combo > 1 && (
          <div className="pointer-events-none absolute right-6 bottom-5 font-display text-2xl tracking-[0.18em] text-[#f5d076] text-gold-glow">
            {hudState.combo} HIT COMBO
          </div>
        )}
      </div>

      {/* Controls Strip */}
      <div className="flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-2 pt-1 font-display text-[11px] uppercase tracking-[0.18em] text-[#a7b2c7]">
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <span><strong className="text-[#f5d076]">A</strong> Left</span>
          <span><strong className="text-[#f5d076]">D</strong> Right</span>
          <span><strong className="text-[#f5d076]">Space</strong> Jump</span>
          <span><strong className="text-[#f5d076]">Left Click</strong> Attack (3-Hit Combo)</span>
          <span><strong className="text-[#f5d076]">Right Click</strong> Block / Parry</span>
          <span><strong className="text-[#f5d076]">Left Shift</strong> Dodge</span>
          <span><strong className="text-[#f5d076]">Tab</strong> Toggle Form</span>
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
