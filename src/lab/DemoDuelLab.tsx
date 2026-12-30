import React, { useEffect, useRef, useState } from 'react';
import { KeyBindingsEditor } from '../components/KeyBindingsEditor';
import { soundSynth } from '../game/soundSynth';
import {
  DEFAULT_DUEL_MISSIONS,
  DUEL_MISSION_GOALS,
  DuelMissionProgress,
  keepCompletedDuelMissions,
  loadSave,
  updateSave,
} from '../utils/saveState';
import {
  BINDINGS_CHANGED_EVENT,
  KeyBindings,
  formatBinding,
  isBindingHeld,
  isBindingJustPressed,
  loadKeyBindings,
  mouseButtonToCode,
} from '../utils/keyBindings';
import {
  ActionState,
  POSES,
  RigPose,
  lerpPose,
  renderCombatRig,
  sampleDodgePose,
  sampleJumpPose,
  sampleRunPose,
} from './combatRig';
import {
  TRAINER_POSES,
  TrainerAction,
  TrainerPose,
  getTrainerStaffSegment,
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
  who: 'player' | 'trainer';
  x: number;
  y: number;
  facing: 1 | -1;
  pPose?: RigPose;
  tPose?: TrainerPose;
  alpha: number;
}

type MissionProgress = DuelMissionProgress;
type MissionKey = keyof MissionProgress;

interface RoundDef {
  number: number;
  key: MissionKey;
  title: string;
  task: string;
  hint: string;
  color: string;
  goal: number;
}

const GOALS: MissionProgress = DUEL_MISSION_GOALS;

const ROUNDS: RoundDef[] = [
  {
    number: 1,
    key: 'cleanHits',
    title: 'First Blood',
    task: 'Land Clean Strikes',
    hint: 'Strike when he recovers or after a parry.',
    color: '#f5d076',
    goal: GOALS.cleanHits,
  },
  {
    number: 2,
    key: 'parries',
    title: 'Iron Timing',
    task: 'Perfect Parry High Swings',
    hint: 'Tap Block as the golden ring closes.',
    color: '#ffe285',
    goal: GOALS.parries,
  },
  {
    number: 3,
    key: 'sweepJumps',
    title: 'Light Footing',
    task: 'Jump Over Low Sweeps',
    hint: 'When red (!) flashes, jump over the staff.',
    color: '#ff8a6b',
    goal: GOALS.sweepJumps,
  },
  {
    number: 4,
    key: 'thrustDodges',
    title: 'Slip The Point',
    task: 'Dodge Through Thrusts',
    hint: 'When the blue lane appears, dodge through.',
    color: '#7dd3fc',
    goal: GOALS.thrustDodges,
  },
  {
    number: 5,
    key: 'fullCombo',
    title: 'Complete Form',
    task: 'Connect Full 3-Hit Combo',
    hint: 'Chain all 3 strikes on an opening.',
    color: '#f5d076',
    goal: GOALS.fullCombo,
  },
];

function countCompletedMissions(m: MissionProgress): number {
  return ROUNDS.filter((r) => m[r.key] >= r.goal).length;
}

function getActiveRoundIndex(m: MissionProgress): number {
  const idx = ROUNDS.findIndex((r) => m[r.key] < r.goal);
  return idx === -1 ? ROUNDS.length - 1 : idx;
}

function loadInitialMissions(): MissionProgress {
  const saved = keepCompletedDuelMissions(loadSave().duelMissions);
  if (countCompletedMissions(saved) === ROUNDS.length) {
    return { ...DEFAULT_DUEL_MISSIONS };
  }
  return saved;
}

const CANVAS_W = 1280;
const CANVAS_H = 680;
const FLOOR_Y = 580;
const LEFT_WALL = 160;
const RIGHT_WALL = 1120;

interface DemoDuelLabProps {
  embedded?: boolean;
  onVictoryContinue?: () => void;
  onBackToMenu?: () => void;
  onReplayCutscene?: () => void;
}

export const DemoDuelLab: React.FC<DemoDuelLabProps> = ({
  embedded = false,
  onVictoryContinue,
  onBackToMenu,
  onReplayCutscene,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const restartRef = useRef<(fresh?: boolean) => void>(() => {});
  const [muted, setMuted] = useState(false);
  const [showTutorial, setShowTutorial] = useState(true);
  const [showKeys, setShowKeys] = useState(false);
  const showKeysRef = useRef(false);
  const [bindings, setBindings] = useState<KeyBindings>(() => loadKeyBindings());
  const bindingsRef = useRef<KeyBindings>(bindings);
  const tutorialOpenRef = useRef(true);
  const bellPlayedRef = useRef(false);

  const closeTutorial = () => {
    setShowTutorial(false);
    tutorialOpenRef.current = showKeysRef.current;
    if (!bellPlayedRef.current) {
      bellPlayedRef.current = true;
      soundSynth.playTempleBell();
    }
  };

  useEffect(() => {
    showKeysRef.current = showKeys;
    tutorialOpenRef.current = showTutorial || showKeys;
  }, [showTutorial, showKeys]);

  useEffect(() => {
    const sync = () => {
      const next = loadKeyBindings();
      setBindings(next);
      bindingsRef.current = next;
    };
    window.addEventListener(BINDINGS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(BINDINGS_CHANGED_EVENT, sync);
  }, []);

  const nextRoundRef = useRef<() => void>(() => {});
  const [hud, setHud] = useState<{
    playerHp: number;
    playerMaxHp: number;
    stamina: number;
    defense: number;
    guardBrokenFlash: boolean;
    trainerHp: number;
    trainerMaxHp: number;
    trainerState: TrainerAction;
    missions: MissionProgress;
    roundIndex: number;
    combo: number;
    outcome: 'PLAYING' | 'ROUND_CLEAR' | 'VICTORY' | 'DEFEAT';
    banner: string;
  }>(() => {
    const initialMissions = loadInitialMissions();
    return {
      playerHp: 5,
      playerMaxHp: 5,
      stamina: 100,
      trainerHp: 260,
      trainerMaxHp: 260,
      defense: 100,
      guardBrokenFlash: false,
      trainerState: 'IDLE',
      missions: initialMissions,
      roundIndex: getActiveRoundIndex(initialMissions),
      combo: 0,
      outcome: 'PLAYING',
      banner: '',
    };
  });

  useEffect(() => {
    soundSynth.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Responsive full-viewport canvas sizing (crisp HiDPI backing store)
    let viewW = Math.max(1, container.clientWidth || window.innerWidth);
    let viewH = Math.max(1, container.clientHeight || window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(1, rect.width || window.innerWidth);
      viewH = Math.max(1, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(viewW * dpr));
      const nextH = Math.max(1, Math.round(viewH * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };
    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(container);

    // Load exact illustrated arena backdrop & heads
    const arenaBg = new Image();
    arenaBg.src = './assets/training-arena.webp';
    const pHead = new Image();
    pHead.src = './assets/sprites/protagonist_head.webp';
    const tHead = new Image();
    tHead.src = './assets/sprites/trainer_head.webp';

    // Core simulation variables
    let px = 380;
    let py = FLOOR_Y;
    let pvx = 0;
    let pvy = 0;
    let pFacing: 1 | -1 = 1;
    let pGrounded = true;
    let pHp = 5;
    const pMaxHp = 5;
    let stamina = 100;
    let defense = 100;
    let guardBrokenTimer = 0;
    let pAction: ActionState = 'IDLE';
    let pTimer = 0;
    let pDur = 0;
    let pHitDone = false;
    let pQueued = false;
    let isBlocking = false;
    let blockStart = 0;
    let dodgeCd = 0;
    let pInvuln = 0;
    let combo = 0;
    let comboTimer = 0;

    let tx = 880;
    let ty = FLOOR_Y;
    let tvx = 0;
    let tvy = 0;
    let tFacing: 1 | -1 = -1;
    let tGrounded = true;
    let tHp = 260;
    const tMaxHp = 260;
    let tAction: TrainerAction = 'IDLE';
    let tTimer = 0;
    let tDur = 0;
    let tDecisionCd = 0.65;
    let tAttackHit = false;
    let tAttackCheckedMiss = false;
    let tLastMove: '' | 'HIGH_SWING' | 'LOW_SWEEP' | 'THRUST' = '';
    let tComboChain = 0; // Hard AI chains 2 attacks back-to-back!

    let missions: MissionProgress = loadInitialMissions();
    let roundIndex = getActiveRoundIndex(missions);

    const persistCompletedMissions = () => {
      updateSave({ duelMissions: keepCompletedDuelMissions(missions) });
    };

    let outcome: 'PLAYING' | 'ROUND_CLEAR' | 'VICTORY' | 'DEFEAT' = 'PLAYING';
    let banner = '';
    let bannerTimer = 0;
    let hitStop = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let pSlashAlpha = 0;
    let pSlashKind: 'atk1' | 'atk2' | 'atk3' = 'atk1';
    let tTrailAlpha = 0;
    let tTrailKind: '' | 'HIGH' | 'LOW' | 'THRUST' = '';
    let elapsed = 0;

    const sparks: Spark[] = [];
    const texts: FloatText[] = [];
    const ghosts: Ghost[] = [];
    let ghostCd = 0;

    const keys = new Set<string>();
    const justPressed = new Set<string>();
    const mouseButtons = new Set<string>();
    const justPressedMouse = new Set<string>();

    const addSparks = (x: number, y: number, count: number, color: string) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 120 + Math.random() * 310;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 85,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.28,
          color,
          size: 2.2 + Math.random() * 3.4,
        });
      }
    };

    const addText = (x: number, y: number, text: string, color: string) => {
      texts.push({ x, y, text, color, life: 0, maxLife: 0.85 });
    };

    const setBanner = (msg: string, dur = 1.4) => {
      banner = msg;
      bannerTimer = dur;
    };

    const completeActiveRound = () => {
      persistCompletedMissions();
      const finished = ROUNDS[roundIndex];
      if (countCompletedMissions(missions) >= ROUNDS.length) {
        outcome = 'VICTORY';
        setBanner('ALL 5 ROUNDS PASSED!', 999);
        soundSynth.playAwakeningBurst();
      } else {
        outcome = 'ROUND_CLEAR';
        setBanner(`ROUND ${finished.number} SAVED!`, 999);
        soundSynth.playAwakeningBurst();
      }
    };

    const resetRoundArena = () => {
      px = 380;
      py = FLOOR_Y;
      pvx = 0;
      pvy = 0;
      pFacing = 1;
      pGrounded = true;
      pHp = pMaxHp;
      stamina = 100;
      defense = 100;
      guardBrokenTimer = 0;
      pAction = 'IDLE';
      pTimer = 0;
      pDur = 0;
      pHitDone = false;
      pQueued = false;
      isBlocking = false;
      dodgeCd = 0;
      pInvuln = 0;
      combo = 0;
      comboTimer = 0;

      tx = 880;
      ty = FLOOR_Y;
      tvx = 0;
      tvy = 0;
      tFacing = -1;
      tGrounded = true;
      tHp = tMaxHp;
      tAction = 'IDLE';
      tTimer = 0;
      tDur = 0;
      tDecisionCd = 0.6;
      tAttackHit = false;
      tAttackCheckedMiss = false;
      tLastMove = '';
      tComboChain = 0;
      hitStop = 0;
      shakeTime = 0;
      sparks.length = 0;
      texts.length = 0;
      ghosts.length = 0;
    };

    const startNextRound = () => {
      missions = keepCompletedDuelMissions(missions);
      roundIndex = getActiveRoundIndex(missions);
      resetRoundArena();
      const r = ROUNDS[roundIndex];
      outcome = 'PLAYING';
      banner = `ROUND ${r.number} · ${r.task.toUpperCase()}`;
      bannerTimer = 2.0;
      soundSynth.playTempleBell();
    };
    nextRoundRef.current = startNextRound;

    const resetDuel = (fresh = false) => {
      resetRoundArena();
      if (fresh) {
        missions = { ...DEFAULT_DUEL_MISSIONS };
        updateSave({ duelMissions: { ...DEFAULT_DUEL_MISSIONS } });
      } else {
        missions = keepCompletedDuelMissions(missions);
        persistCompletedMissions();
      }
      roundIndex = getActiveRoundIndex(missions);
      const r = ROUNDS[roundIndex];
      outcome = 'PLAYING';
      banner = `ROUND ${r.number} · ${r.task.toUpperCase()}`;
      bannerTimer = 2.0;
      soundSynth.playTempleBell();
    };
    restartRef.current = resetDuel;

    const startPlayerAttack = (kind: 'ATTACK_1' | 'ATTACK_2' | 'ATTACK_3') => {
      pAction = kind;
      pTimer = 0;
      pDur = kind === 'ATTACK_3' ? 0.64 : 0.46;
      pHitDone = false;
      pQueued = false;
      isBlocking = false;
      pSlashAlpha = 1;
      pSlashKind = kind === 'ATTACK_1' ? 'atk1' : kind === 'ATTACK_2' ? 'atk2' : 'atk3';
      pvx = pFacing * (kind === 'ATTACK_3' ? 185 : 130);
      soundSynth.playSlash();
    };

    const startPlayerDodge = () => {
      if (dodgeCd > 0 || stamina < 18) return;
      pAction = 'DODGE';
      pTimer = 0;
      pDur = 0.28;
      dodgeCd = 0.48;
      stamina = Math.max(0, stamina - 18);
      isBlocking = false;
      pQueued = false;
      const b = bindingsRef.current;
      const moveDir =
        (isBindingHeld(b.moveRight, keys, mouseButtons) ? 1 : 0) -
        (isBindingHeld(b.moveLeft, keys, mouseButtons) ? 1 : 0);
      pFacing = (moveDir !== 0 ? moveDir : pFacing) as 1 | -1;
      pvx = pFacing * 640;
      addSparks(px, FLOOR_Y - 6, 8, '#d8c3a5');
      soundSynth.playDash();
    };

    const startTrainerMove = (kind: 'HIGH_SWING' | 'LOW_SWEEP' | 'THRUST' | 'BACKSTEP') => {
      tAction = kind;
      tTimer = 0;
      tAttackHit = false;
      tAttackCheckedMiss = false;
      tFacing = px >= tx ? 1 : -1;

      if (kind === 'HIGH_SWING') {
        tDur = 0.86;
        tTrailKind = 'HIGH';
        tTrailAlpha = 1;
        tLastMove = 'HIGH_SWING';
        soundSynth.playBossTelegraph();
      } else if (kind === 'LOW_SWEEP') {
        tDur = 0.94;
        tTrailKind = 'LOW';
        tTrailAlpha = 1;
        tLastMove = 'LOW_SWEEP';
        soundSynth.playBossTelegraph();
      } else if (kind === 'THRUST') {
        tDur = 0.78;
        tTrailKind = 'THRUST';
        tTrailAlpha = 1;
        tLastMove = 'THRUST';
        soundSynth.playBossTelegraph();
      } else {
        tDur = 0.30;
        tvx = -tFacing * 510;
        tvy = -190;
        tGrounded = false;
        soundSynth.playDash();
      }
    };

    const damagePlayer = (dmg: number, knockDir: number, reason: string) => {
      if (pInvuln > 0 || outcome !== 'PLAYING') return;
      pHp = Math.max(0, pHp - dmg);
      pInvuln = 0.78;
      pAction = 'HURT';
      pTimer = 0;
      pDur = 0.28;
      combo = 0;
      pvx = knockDir * 310;
      pvy = -180;
      pGrounded = false;
      hitStop = 0.048;
      shakeTime = 0.16;
      shakeMag = 9;
      addSparks(px, py - 84, 18, '#ff5a36');
      addText(px, py - 150, reason, '#ff6b3d');
      soundSynth.playStaffHit();

      if (pHp <= 0) {
        outcome = 'DEFEAT';
        const prevSave = loadSave();
        updateSave({
          deaths: prevSave.deaths + 1,
          duelMissions: keepCompletedDuelMissions(missions),
        });
        setBanner(`STAND AGAIN — PRESS ${formatBinding(bindingsRef.current.restart, true).toUpperCase()}`, 999);
        soundSynth.playTempleBell();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (tutorialOpenRef.current) {
        if (e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          if (showKeysRef.current) setShowKeys(false);
          else closeTutorial();
        }
        return;
      }
      if (outcome === 'ROUND_CLEAR') {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === bindingsRef.current.restart) {
          e.preventDefault();
          startNextRound();
        }
        return;
      }
      if (e.code === bindingsRef.current.restart && outcome !== 'PLAYING') {
        resetDuel(outcome === 'VICTORY');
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
      if (tutorialOpenRef.current) return;
      if ((e.target as HTMLElement)?.closest('button, a')) return;
      const code = mouseButtonToCode(e.button);
      if (!code) return;
      if (!mouseButtons.has(code)) justPressedMouse.add(code);
      mouseButtons.add(code);
    };
    const onMouseUp = (e: MouseEvent) => {
      const code = mouseButtonToCode(e.button);
      if (code) mouseButtons.delete(code);
    };
    const onCtx = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onCtx);

    const getPlayerPose = (): RigPose => {
      if (pAction === 'DODGE') return sampleDodgePose(Math.min(1, pTimer / pDur));
      if (pAction === 'HURT') return POSES.hurt;
      if (pAction === 'PARRY') return POSES.parry;
      if (pAction === 'BLOCK') return POSES.block;
      if (pAction === 'ATTACK_1' || pAction === 'ATTACK_2' || pAction === 'ATTACK_3') {
        const p = Math.min(1, pTimer / pDur);
        const [wind, active] =
          pAction === 'ATTACK_1'
            ? [POSES.atk1Wind, POSES.atk1Active]
            : pAction === 'ATTACK_2'
            ? [POSES.atk2Wind, POSES.atk2Active]
            : [POSES.atk3Wind, POSES.atk3Active];
        if (p < 0.28) return lerpPose(POSES.idle, wind, p / 0.28);
        if (p < 0.56) return lerpPose(wind, active, (p - 0.28) / 0.28);
        return lerpPose(active, POSES.idle, (p - 0.56) / 0.44);
      }
      if (!pGrounded) return sampleJumpPose(pvy);
      if (Math.abs(pvx) > 25) return sampleRunPose(elapsed);
      const br = Math.sin(elapsed * 2.8) * 0.02;
      return { ...POSES.idle, scaleY: 1 + br, squashX: 1 - br * 0.4 };
    };

    const getTrainerPose = (): TrainerPose => {
      if (tAction === 'DEFLECT') return TRAINER_POSES.deflect;
      if (tAction === 'BACKSTEP') return TRAINER_POSES.backstep;
      if (tAction === 'STAGGER') return TRAINER_POSES.stagger;
      if (tAction === 'HIGH_SWING' || tAction === 'LOW_SWEEP' || tAction === 'THRUST') {
        const p = Math.min(1, tTimer / tDur);
        const [wind, active] =
          tAction === 'HIGH_SWING'
            ? [TRAINER_POSES.highWind, TRAINER_POSES.highActive]
            : tAction === 'LOW_SWEEP'
            ? [TRAINER_POSES.lowWind, TRAINER_POSES.lowActive]
            : [TRAINER_POSES.thrustWind, TRAINER_POSES.thrustActive];
        if (p < 0.46) return lerpTrainerPose(TRAINER_POSES.idle, wind, Math.min(1, p / 0.34));
        if (p < 0.70) return lerpTrainerPose(wind, active, (p - 0.46) / 0.16);
        return lerpTrainerPose(active, TRAINER_POSES.idle, (p - 0.70) / 0.30);
      }
      if (Math.abs(tvx) > 25 && tGrounded) return sampleTrainerWalk(elapsed);
      const br = Math.sin(elapsed * 2.2 + 1) * 0.016;
      return { ...TRAINER_POSES.idle, scaleY: 1 + br, squashX: 1 - br * 0.35 };
    };

    let rafId = 0;
    let last = performance.now();
    let hudEmit = 0;

    const initialRound = ROUNDS[roundIndex];
    setBanner(`ROUND ${initialRound.number} · ${initialRound.task.toUpperCase()}`, 2.0);

    const tick = (now: number) => {
      const rawDt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const dt = rawDt;
      elapsed += dt;

      const isPaused = tutorialOpenRef.current;

      if (!isPaused && bannerTimer > 0 && outcome === 'PLAYING') {
        bannerTimer -= dt;
        if (bannerTimer <= 0) banner = '';
      }

      if (hitStop > 0) {
        hitStop -= rawDt;
      } else if (!isPaused && outcome === 'PLAYING') {
        dodgeCd = Math.max(0, dodgeCd - dt);
        pInvuln = Math.max(0, pInvuln - dt);
        guardBrokenTimer = Math.max(0, guardBrokenTimer - dt);
        shakeTime = Math.max(0, shakeTime - rawDt);
        pSlashAlpha = Math.max(0, pSlashAlpha - dt * 4.5);
        tTrailAlpha = Math.max(0, tTrailAlpha - dt * 2.4);

        if (comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) combo = 0;
        }

        // Dynamic user-remappable controls
        const b = bindingsRef.current;
        const moveDir =
          (isBindingHeld(b.moveRight, keys, mouseButtons) ? 1 : 0) -
          (isBindingHeld(b.moveLeft, keys, mouseButtons) ? 1 : 0);
        const wantAttack = isBindingJustPressed(b.attack, justPressed, justPressedMouse);
        const wantBlock = isBindingHeld(b.block, keys, mouseButtons);
        const wantDodge = isBindingJustPressed(b.dodge, justPressed, justPressedMouse);
        const wantJump = isBindingJustPressed(b.jump, justPressed, justPressedMouse);
        justPressed.clear();
        justPressedMouse.clear();

        // ===== PLAYER UPDATE =====
        if (pAction === 'IDLE' || pAction === 'RUN' || pAction === 'JUMP' || pAction === 'BLOCK') {
          if (wantDodge) {
            startPlayerDodge();
          } else if (wantAttack) {
            startPlayerAttack('ATTACK_1');
          } else if (wantBlock && pGrounded && stamina > 5) {
            if (!isBlocking) blockStart = elapsed;
            isBlocking = true;
            pAction = 'BLOCK';
            pvx *= 0.72;
            stamina = Math.min(100, stamina + 10 * dt);
          } else {
            isBlocking = false;
            if (moveDir !== 0) pFacing = moveDir as 1 | -1;
            pvx = moveDir * 335;
            stamina = Math.min(100, stamina + 38 * dt);
            // Defense bar regenerates steadily when not holding block
            defense = Math.min(100, defense + 16 * dt);
            if (wantJump && pGrounded) {
              pvy = -665;
              pGrounded = false;
            }
            pAction = !pGrounded ? 'JUMP' : moveDir !== 0 ? 'RUN' : 'IDLE';
          }
        } else {
          pTimer += dt;
          if (pAction === 'ATTACK_1' || pAction === 'ATTACK_2' || pAction === 'ATTACK_3') {
            const p = pTimer / pDur;
            if (wantAttack && p > 0.30 && pAction !== 'ATTACK_3') pQueued = true;
            if (wantDodge && p > 0.58) {
              startPlayerDodge();
            } else {
              pvx *= 0.9;
              if (p >= 0.28 && p < 0.56 && !pHitDone) {
                const reachX = px + pFacing * 98;
                if (Math.abs(reachX - tx) < 112 && Math.abs(py - ty) < 92) {
                  pHitDone = true;
                  // Hard AI: Trainer calmly deflects sloppy neutral attacks unless staggered or mid-recovery!
                  const trainerVulnerable =
                    tAction === 'STAGGER' ||
                    (tAction !== 'IDLE' && tAction !== 'WALK' && tTimer / Math.max(0.01, tDur) > 0.68);
                  const frontFacing = Math.sign(px - tx) === tFacing;
                  const canDeflect =
                    !trainerVulnerable && frontFacing && tAction !== 'BACKSTEP' && Math.random() < 0.44;

                  if (canDeflect) {
                    tAction = 'DEFLECT';
                    tTimer = 0;
                    tDur = 0.34;
                    pvx = -pFacing * 230;
                    combo = 0;
                    hitStop = 0.04;
                    shakeTime = 0.1;
                    shakeMag = 5;
                    addSparks(tx + tFacing * 34, ty - 98, 16, '#f5d076');
                    addText(tx, ty - 166, 'DEFLECTED!', '#7ea2cf');
                    soundSynth.playShieldBlock();
                  } else if (tAction !== 'BACKSTEP') {
                    // Clean strike landed!
                    const dmg = pAction === 'ATTACK_3' ? 32 : 18;
                    tHp = Math.max(0, tHp - dmg);
                    combo += 1;
                    comboTimer = 1.65;
                    const activeKey = ROUNDS[roundIndex].key;

                    if (activeKey === 'cleanHits') {
                      missions.cleanHits = Math.min(GOALS.cleanHits, missions.cleanHits + 1);
                      if (missions.cleanHits >= GOALS.cleanHits) {
                        completeActiveRound();
                      }
                    } else if (
                      activeKey === 'fullCombo' &&
                      pAction === 'ATTACK_3' &&
                      combo >= 3
                    ) {
                      missions.fullCombo = 1;
                      completeActiveRound();
                    }

                    // Keep Trainer standing until the current round's specific task is completed
                    if (tHp <= 0 && outcome === 'PLAYING') {
                      tHp = tMaxHp;
                      tAction = 'STAGGER';
                      tTimer = 0;
                      tDur = 0.7;
                      addText(tx, ty - 196, 'RALLIED!', '#7ea2cf');
                      setBanner(`FOCUS: ${ROUNDS[roundIndex].task.toUpperCase()}`, 1.4);
                    }

                    tvx = pFacing * (pAction === 'ATTACK_3' ? 210 : 120);
                    hitStop = pAction === 'ATTACK_3' ? 0.05 : 0.034;
                    shakeTime = 0.11;
                    shakeMag = pAction === 'ATTACK_3' ? 8 : 4.5;
                    addSparks(tx, ty - 96, 16, '#f5d076');
                    addText(
                      tx,
                      ty - 168,
                      pAction === 'ATTACK_3' ? `-${dmg}!` : `-${dmg}`,
                      pAction === 'ATTACK_3' ? '#ffe082' : '#fff3d4'
                    );
                    soundSynth.playHit(pAction === 'ATTACK_3');
                  }
                }
              }

              if (pTimer >= pDur) {
                if (pQueued && pAction === 'ATTACK_1') startPlayerAttack('ATTACK_2');
                else if (pQueued && pAction === 'ATTACK_2') startPlayerAttack('ATTACK_3');
                else pAction = 'IDLE';
              }
            }
          } else if (pAction === 'DODGE') {
            ghostCd -= dt;
            if (ghostCd <= 0) {
              ghosts.push({
                who: 'player',
                x: px,
                y: py,
                facing: pFacing,
                pPose: sampleDodgePose(pTimer / pDur),
                alpha: 0.42,
              });
              ghostCd = 0.045;
            }
            if (pTimer >= pDur) {
              pAction = 'IDLE';
              pvx *= 0.45;
            }
          } else if (pAction === 'PARRY' || pAction === 'HURT') {
            pvx *= 0.88;
            if (pTimer >= pDur) pAction = 'IDLE';
          }
        }

        // ===== HARD VETERAN TRAINER AI =====
        const dist = px - tx;
        const absDist = Math.abs(dist);

        if (tAction === 'IDLE' || tAction === 'WALK') {
          tFacing = dist >= 0 ? 1 : -1;
          tDecisionCd -= dt;

          if (absDist > 165) {
            tvx = tFacing * 205;
            tAction = 'WALK';
          } else {
            tvx *= 0.8;
            tAction = 'IDLE';
          }

          if (tDecisionCd <= 0) {
            const activeKey = ROUNDS[roundIndex].key;
            if (activeKey === 'thrustDodges' && Math.random() < 0.78) {
              startTrainerMove('THRUST');
              tComboChain = 0;
            } else if (activeKey === 'parries' && Math.random() < 0.78) {
              startTrainerMove('HIGH_SWING');
              tComboChain = 0;
            } else if (activeKey === 'sweepJumps' && Math.random() < 0.78) {
              startTrainerMove('LOW_SWEEP');
              tComboChain = 0;
            } else if (absDist > 265) {
              startTrainerMove('THRUST');
            } else if (absDist < 95 && Math.random() < 0.34) {
              startTrainerMove('BACKSTEP');
              tComboChain = 1; // Follow backstep directly with an attack!
            } else {
              // Smart mixup avoiding repeating the exact same attack 3x
              const pool: Array<'HIGH_SWING' | 'LOW_SWEEP' | 'THRUST'> = [
                'HIGH_SWING',
                'LOW_SWEEP',
                'THRUST',
              ].filter((m) => m !== tLastMove) as Array<'HIGH_SWING' | 'LOW_SWEEP' | 'THRUST'>;
              const pick = pool[Math.floor(Math.random() * pool.length)];
              startTrainerMove(pick);
              tComboChain = activeKey === 'fullCombo' ? 0 : Math.random() < 0.30 ? 1 : 0;
            }
          }
        } else {
          tTimer += dt;
          if (tAction === 'HIGH_SWING' || tAction === 'LOW_SWEEP' || tAction === 'THRUST') {
            const p = tTimer / tDur;
            if (tAction === 'THRUST' && p >= 0.46 && p < 0.70) {
              tvx = tFacing * 340;
            } else {
              tvx *= 0.85;
            }

            // Only check hit once the staff has actually swung forward into its strike zone!
            const activeStart = tAction === 'LOW_SWEEP' ? 0.57 : tAction === 'HIGH_SWING' ? 0.54 : 0.51;
            const activeEnd = 0.72;
            if (p >= activeStart && p < activeEnd && !tAttackHit) {
              const livePose = getTrainerPose();
              const seg = getTrainerStaffSegment(tx, ty, tFacing, livePose);
              const isLow = tAction === 'LOW_SWEEP';
              const isThrust = tAction === 'THRUST';

              // Tight horizontal overlap strictly with the ACTUAL rendered staff segment (base -> tip)
              const segMinX = Math.min(seg.baseX, seg.tipX);
              const segMaxX = Math.max(seg.baseX, seg.tipX);
              const segMinY = Math.min(seg.baseY, seg.tipY);
              const segMaxY = Math.max(seg.baseY, seg.tipY);

              // Protagonist's actual stick-body box (shin box for low sweep so jumping clears cleanly!)
              const pMinX = px - 20;
              const pMaxX = px + 20;
              const pMinY = py - (isLow ? 132 : 140);
              const pMaxY = py;

              const horizontalTouch = segMaxX >= pMinX && segMinX <= pMaxX;
              const verticalTouch = segMaxY >= pMinY - 12 && segMinY <= pMaxY + 6;
              const jumpedOver = isLow && py < segMinY - 8;

              if (isLow && horizontalTouch && jumpedOver && !tAttackCheckedMiss) {
                tAttackHit = true;
                tAttackCheckedMiss = true;
                addText(px, py - 150, 'JUMPED SWEEP!', '#7dd3fc');
                addSparks(px, FLOOR_Y - 12, 10, '#7dd3fc');
                if (ROUNDS[roundIndex].key === 'sweepJumps') {
                  missions.sweepJumps = Math.min(GOALS.sweepJumps, missions.sweepJumps + 1);
                  if (missions.sweepJumps >= GOALS.sweepJumps) {
                    completeActiveRound();
                  }
                }
              } else if (horizontalTouch && (verticalTouch || (isLow && py >= segMinY - 8))) {
                // Only count as contact when the physical staff segment overlaps the protagonist!
                if (pAction === 'DODGE') {
                  tAttackHit = true;
                  tAttackCheckedMiss = true;
                  if (isThrust) {
                    addText(px, py - 150, 'THRUST EVADED!', '#7dd3fc');
                    if (ROUNDS[roundIndex].key === 'thrustDodges') {
                      missions.thrustDodges = Math.min(
                        GOALS.thrustDodges,
                        missions.thrustDodges + 1
                      );
                      if (missions.thrustDodges >= GOALS.thrustDodges) {
                        completeActiveRound();
                      }
                    }
                  } else {
                    addText(px, py - 150, 'EVADED!', '#7dd3fc');
                  }
                  addSparks(px, py - 76, 12, '#7dd3fc');
                } else if (isBlocking) {
                  tAttackHit = true;
                  const perfect = !isLow && elapsed - blockStart <= 0.24;
                  if (perfect) {
                    // HUGE reward for Perfect Parry: restores Defense & staggers Trainer wide open!
                    pAction = 'PARRY';
                    pTimer = 0;
                    pDur = 0.26;
                    tAction = 'STAGGER';
                    tTimer = 0;
                    tDur = 1.25;
                    tComboChain = 0;
                    tvx = -tFacing * 240;
                    stamina = Math.min(100, stamina + 28);
                    defense = Math.min(100, defense + 30);
                    hitStop = 0.068;
                    shakeTime = 0.16;
                    shakeMag = 9;
                    addSparks(px + pFacing * 36, py - 90, 26, '#fff2b5');
                    addText(px, py - 160, 'PERFECT PARRY!', '#ffe07d');
                    soundSynth.playHealComplete();

                    if (tLastMove === 'HIGH_SWING' && ROUNDS[roundIndex].key === 'parries') {
                      missions.parries = Math.min(GOALS.parries, missions.parries + 1);
                      if (missions.parries >= GOALS.parries) {
                        completeActiveRound();
                      }
                    }
                  } else {
                    // Guard absorbs the hit and drains Defense; ONLY breaks when Defense hits 0!
                    const drain = isLow ? 50 : isThrust ? 34 : 28;
                    defense = Math.max(0, defense - drain);
                    stamina = Math.max(0, stamina - 16);

                    if (defense <= 0) {
                      guardBrokenTimer = 0.85;
                      isBlocking = false;
                      addSparks(px + pFacing * 30, py - 88, 28, '#ff4b2b');
                      damagePlayer(isLow ? 2 : 1, tFacing, isLow ? 'GUARD BROKEN! -2' : 'GUARD BROKEN!');
                      defense = 100; // Refills after guard break stagger so player can defend again
                    } else {
                      pvx = tFacing * (isLow ? 270 : 210);
                      hitStop = 0.038;
                      shakeTime = 0.11;
                      shakeMag = isLow ? 6.5 : 4.5;
                      addSparks(px + pFacing * 30, py - 88, isLow ? 16 : 12, isLow ? '#ff9d5c' : '#7dd3fc');
                      addText(
                        px,
                        py - 148,
                        isLow ? `BLOCKED -${drain} DEF` : `BLOCKED -${drain} DEF`,
                        isLow ? '#ffbe76' : '#93c5fd'
                      );
                      soundSynth.playShieldBlock();
                    }
                  }
                } else {
                  tAttackHit = true;
                  damagePlayer(1, tFacing, isLow ? 'SWEPT!' : 'HIT!');
                }
              }
            }

            void tAttackCheckedMiss;
            if (tTimer >= tDur) {
              if (tComboChain > 0 && absDist < 240) {
                tComboChain -= 1;
                startTrainerMove(tLastMove === 'HIGH_SWING' ? 'LOW_SWEEP' : 'HIGH_SWING');
              } else {
                tAction = 'IDLE';
                tDecisionCd = 0.78 + Math.random() * 0.50; // Fair breathing room between attacks
              }
            }
          } else if (tAction === 'BACKSTEP') {
            ghostCd -= dt;
            if (ghostCd <= 0) {
              ghosts.push({
                who: 'trainer',
                x: tx,
                y: ty,
                facing: tFacing,
                tPose: TRAINER_POSES.backstep,
                alpha: 0.34,
              });
              ghostCd = 0.05;
            }
            if (tTimer >= tDur) {
              tAction = 'IDLE';
              tDecisionCd = 0.34;
            }
          } else if (tAction === 'DEFLECT' || tAction === 'STAGGER') {
            tvx *= 0.88;
            if (tTimer >= tDur) {
              const wasStagger = tAction === 'STAGGER';
              tAction = 'IDLE';
              tDecisionCd = wasStagger ? 0.85 : 0.52;
            }
          }
        }

        // Physics bounds inside the painted circular sparring ring
        px = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, px + pvx * dt));
        tx = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, tx + tvx * dt));

        if (!pGrounded) {
          pvy += 1780 * dt;
          py += pvy * dt;
          if (py >= FLOOR_Y) {
            py = FLOOR_Y;
            pvy = 0;
            pGrounded = true;
            addSparks(px, FLOOR_Y, 6, '#d8c3a5');
          }
        }
        if (!tGrounded) {
          tvy += 1720 * dt;
          ty += tvy * dt;
          if (ty >= FLOOR_Y) {
            ty = FLOOR_Y;
            tvy = 0;
            tGrounded = true;
          }
        }

        // Update particles, ghosts, texts
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          sp.vy += 660 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.life >= sp.maxLife) sparks.splice(i, 1);
        }
        for (let i = ghosts.length - 1; i >= 0; i--) {
          ghosts[i].alpha -= dt * 2.0;
          if (ghosts[i].alpha <= 0) ghosts.splice(i, 1);
        }
        for (let i = texts.length - 1; i >= 0; i--) {
          texts[i].life += dt;
          texts[i].y -= 48 * dt;
          if (texts[i].life >= texts[i].maxLife) texts.splice(i, 1);
        }
      }

      // ===== RESPONSIVE FULL-VIEWPORT RENDER =====
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 0, viewW, viewH);

      // Compute uniform world scale so fighters/ring always fit without black bars
      const coverScale = Math.max(viewW / CANVAS_W, viewH / CANVAS_H);
      const maxScaleForWidth = viewW / 1040;
      const maxScaleForHeight = viewH / 520;
      const worldScale = Math.min(coverScale, maxScaleForWidth, maxScaleForHeight);
      const worldW = CANVAS_W * worldScale;
      const worldH = CANVAS_H * worldScale;
      const floorRatio = viewW < viewH ? 0.72 : 0.855;
      const worldOffsetX = (viewW - worldW) * 0.5;
      const worldOffsetY =
        worldH >= viewH
          ? Math.min(0, Math.max(viewH - worldH, viewH * floorRatio - FLOOR_Y * worldScale))
          : viewH * floorRatio - FLOOR_Y * worldScale;

      const shakeX = shakeTime > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;
      const shakeY = shakeTime > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;

      // Layer 1: Full-viewport cover backdrop so extreme ultrawide / portrait devices never show black gaps
      if (arenaBg.complete && arenaBg.naturalWidth > 0) {
        const bgAspect = arenaBg.naturalWidth / arenaBg.naturalHeight;
        let bgDrawW = viewW;
        let bgDrawH = viewW / bgAspect;
        if (bgDrawH < viewH) {
          bgDrawH = viewH;
          bgDrawW = viewH * bgAspect;
        }
        const bgX = (viewW - bgDrawW) * 0.5;
        const bgY = (viewH - bgDrawH) * 0.5;
        ctx.save();
        ctx.drawImage(arenaBg, bgX, bgY, bgDrawW, bgDrawH);
        // Subtle atmospheric darkening when extended outside the crisp arena frame
        if (worldOffsetX > 1 || worldOffsetY > 1 || worldOffsetY + worldH < viewH - 1) {
          ctx.fillStyle = 'rgba(9, 11, 16, 0.52)';
          ctx.fillRect(0, 0, viewW, viewH);
        }
        ctx.restore();
      }

      // Layer 2: Crisp logical world (1280x680) aligned smoothly to the viewport
      ctx.save();
      ctx.translate(worldOffsetX + shakeX * worldScale, worldOffsetY + shakeY * worldScale);
      ctx.scale(worldScale, worldScale);

      // Clean pre-dawn Indian fort sparring ring backdrop
      if (arenaBg.complete && arenaBg.naturalWidth > 0) {
        ctx.drawImage(arenaBg, 0, 0, CANVAS_W, CANVAS_H);
      } else {
        ctx.fillStyle = '#191410';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Flickering warm glow on both flanking arena braziers
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const flk = 0.25 + Math.sin(elapsed * 9) * 0.08;
      [0.176, 0.827].forEach((bx) => {
        const g = ctx.createRadialGradient(
          bx * CANVAS_W,
          0.674 * CANVAS_H,
          4,
          bx * CANVAS_W,
          0.674 * CANVAS_H,
          120
        );
        g.addColorStop(0, `rgba(255, 198, 92, ${flk})`);
        g.addColorStop(1, 'rgba(255, 92, 32, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx * CANVAS_W, 0.674 * CANVAS_H, 120, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Ground contact shadows
      ctx.fillStyle = 'rgba(18, 12, 8, 0.5)';
      const psc = Math.max(0.45, 1 - (FLOOR_Y - py) / 260);
      ctx.beginPath();
      ctx.ellipse(px, FLOOR_Y + 4, 48 * psc, 10 * psc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(tx, FLOOR_Y + 4, 54, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ghosts
      for (const gh of ghosts) {
        if (gh.who === 'player' && gh.pPose) {
          renderCombatRig({
            ctx,
            x: gh.x,
            y: gh.y,
            facing: gh.facing,
            pose: gh.pPose,
            mode: 'mortal',
            headImg: pHead,
            time: elapsed,
            alpha: gh.alpha,
            ghostMode: true,
          });
        } else if (gh.who === 'trainer' && gh.tPose) {
          renderTrainerRig({
            ctx,
            x: gh.x,
            y: gh.y,
            facing: gh.facing,
            pose: gh.tPose,
            headImg: tHead,
            time: elapsed,
            alpha: gh.alpha,
          });
        }
      }

      // Render Trainer
      const tProg = tTimer / Math.max(0.01, tDur);
      const tPhaseTele =
        (tAction === 'HIGH_SWING' || tAction === 'LOW_SWEEP' || tAction === 'THRUST') &&
        tProg < 0.46;
      const telegraph: '' | 'HIGH' | 'LOW' | 'THRUST' = tPhaseTele
        ? tAction === 'HIGH_SWING'
          ? 'HIGH'
          : tAction === 'LOW_SWEEP'
          ? 'LOW'
          : 'THRUST'
        : '';

      renderTrainerRig({
        ctx,
        x: tx,
        y: ty,
        facing: tFacing,
        pose: getTrainerPose(),
        headImg: tHead,
        time: elapsed,
        telegraph,
        guarding: tAction === 'DEFLECT',
        iframe: tAction === 'BACKSTEP',
      });

      // Diegetic attack-type signal above Trainer so parryable vs jump vs dodge reads instantly!
      if (tPhaseTele) {
        const teleNorm = tProg / 0.46; // 0 -> 1 approaching strike!
        const sx = tx + tFacing * (tAction === 'HIGH_SWING' ? 18 : 26);
        const sy =
          tAction === 'HIGH_SWING'
            ? ty - 196
            : tAction === 'LOW_SWEEP'
            ? ty - 168
            : ty - 178;

        ctx.save();
        if (tAction === 'HIGH_SWING') {
          // PARRYABLE: Converging golden timing ring + crisp 4-point star glint!
          const ringR = 52 * (1 - teleNorm * 0.72) + 8;
          const glintHot = teleNorm > 0.62;
          ctx.strokeStyle = glintHot ? '#fff8d6' : '#f5d076';
          ctx.lineWidth = glintHot ? 4 : 2.5;
          ctx.shadowColor = '#ffbe44';
          ctx.shadowBlur = glintHot ? 28 : 16;
          ctx.beginPath();
          ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
          ctx.stroke();

          // Bright 4-point parry star flare right when window opens
          const star = glintHot ? 22 + Math.sin(elapsed * 45) * 5 : 13;
          ctx.fillStyle = glintHot ? '#ffffff' : '#ffe285';
          ctx.beginPath();
          ctx.moveTo(sx, sy - star);
          ctx.lineTo(sx + star * 0.24, sy - star * 0.24);
          ctx.lineTo(sx + star, sy);
          ctx.lineTo(sx + star * 0.24, sy + star * 0.24);
          ctx.lineTo(sx, sy + star);
          ctx.lineTo(sx - star * 0.24, sy + star * 0.24);
          ctx.lineTo(sx - star, sy);
          ctx.lineTo(sx - star * 0.24, sy - star * 0.24);
          ctx.closePath();
          ctx.fill();

          const blockLbl = formatBinding(bindingsRef.current.block, true).toUpperCase();
          ctx.font = '700 13px "Cinzel", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#090b10';
          ctx.fillText(`PARRY · ${blockLbl}`, sx + 1, sy - 33);
          ctx.fillStyle = glintHot ? '#fff8d6' : '#f5d076';
          ctx.fillText(`PARRY · ${blockLbl}`, sx, sy - 34);
        } else if (tAction === 'LOW_SWEEP') {
          // UNBLOCKABLE: Crimson-orange diamond warning (breaks guard -> JUMP!)
          ctx.shadowColor = '#ff4b2b';
          ctx.shadowBlur = 22;
          ctx.fillStyle = teleNorm > 0.6 ? '#ff3b24' : '#ff7b39';
          ctx.beginPath();
          ctx.moveTo(sx, sy - 18);
          ctx.lineTo(sx + 16, sy);
          ctx.lineTo(sx, sy + 18);
          ctx.lineTo(sx - 16, sy);
          ctx.closePath();
          ctx.fill();

          ctx.font = '700 19px "Cinzel", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fff5ee';
          ctx.fillText('!', sx, sy + 6);

          const jumpLbl = formatBinding(bindingsRef.current.jump, true).toUpperCase();
          ctx.font = '700 13px "Cinzel", Georgia, serif';
          ctx.fillStyle = '#090b10';
          ctx.fillText(`JUMP · ${jumpLbl}`, sx + 1, sy - 27);
          ctx.fillStyle = '#ff8a5c';
          ctx.fillText(`JUMP · ${jumpLbl}`, sx, sy - 28);
        } else if (tAction === 'THRUST') {
          // THRUST: Ice-blue lane line + dodge chevron
          ctx.strokeStyle = `rgba(125, 211, 252, ${0.35 + teleNorm * 0.55})`;
          ctx.lineWidth = 3;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(tx + tFacing * 36, ty - 88);
          ctx.lineTo(tx + tFacing * 238, ty - 88);
          ctx.stroke();
          ctx.setLineDash([]);

          const dodgeLbl = formatBinding(bindingsRef.current.dodge, true).toUpperCase();
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 18;
          ctx.font = '700 13px "Cinzel", Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#090b10';
          ctx.fillText(`DODGE · ${dodgeLbl}`, sx + 1, sy - 14);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText(`DODGE · ${dodgeLbl}`, sx, sy - 15);
        }
        ctx.restore();
      }

      // Trainer attack trail — synced strictly to the active forward staff swing!
      const trailStart =
        tAction === 'LOW_SWEEP' ? 0.57 : tAction === 'HIGH_SWING' ? 0.54 : 0.51;
      if (
        tTrailAlpha > 0.04 &&
        (tAction === 'HIGH_SWING' || tAction === 'LOW_SWEEP' || tAction === 'THRUST') &&
        tProg >= trailStart &&
        tProg < 0.72
      ) {
        const seg = getTrainerStaffSegment(tx, ty, tFacing, getTrainerPose());
        ctx.save();
        ctx.globalAlpha = tTrailAlpha;
        ctx.lineCap = 'round';
        if (tTrailKind === 'HIGH') {
          ctx.strokeStyle = '#f5d076';
          ctx.shadowColor = '#f5d076';
          ctx.shadowBlur = 16;
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(seg.baseX, seg.baseY);
          ctx.lineTo(seg.tipX, seg.tipY);
          ctx.stroke();
        } else if (tTrailKind === 'LOW') {
          ctx.strokeStyle = '#ff7b39';
          ctx.shadowColor = '#ff7b39';
          ctx.shadowBlur = 18;
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(seg.baseX, seg.baseY);
          ctx.lineTo(seg.tipX, seg.tipY);
          ctx.stroke();
        } else if (tTrailKind === 'THRUST') {
          ctx.strokeStyle = '#e2e8f0';
          ctx.shadowColor = '#7dd3fc';
          ctx.shadowBlur = 16;
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(seg.baseX, seg.baseY);
          ctx.lineTo(seg.tipX, seg.tipY);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Render Protagonist
      renderCombatRig({
        ctx,
        x: px,
        y: py,
        facing: pFacing,
        pose: getPlayerPose(),
        mode: 'mortal',
        headImg: pHead,
        time: elapsed,
        alpha: pInvuln > 0 && Math.sin(elapsed * 42) < 0 ? 0.5 : 1,
        isBlocking,
        isParry: pAction === 'PARRY',
        isIframe: pAction === 'DODGE',
      });

      // Protagonist slash smear
      if (pSlashAlpha > 0.03) {
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(pFacing, 1);
        ctx.globalAlpha = pSlashAlpha;
        ctx.strokeStyle = '#e2e8f0';
        ctx.shadowColor = '#f5d076';
        ctx.shadowBlur = 12;
        ctx.lineWidth = pSlashKind === 'atk3' ? 17 : 12;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (pSlashKind === 'atk1') ctx.arc(16, -92, 110, -1.05, 0.35);
        else if (pSlashKind === 'atk2') ctx.arc(18, -94, 112, 0.85, -1.25, true);
        else ctx.arc(24, -92, 126, -1.85, 0.55);
        ctx.stroke();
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

      // Floating combat callouts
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

      // Seamless atmospheric vignette to blend extended edges cleanly into full viewport
      if (worldOffsetX > 1 || worldOffsetY > 1 || worldOffsetY + worldH < viewH - 1) {
        if (worldOffsetY > 1) {
          const topFade = ctx.createLinearGradient(0, Math.max(0, worldOffsetY - 40), 0, worldOffsetY + 90);
          topFade.addColorStop(0, 'rgba(18, 16, 22, 0.58)');
          topFade.addColorStop(1, 'rgba(18, 16, 22, 0)');
          ctx.fillStyle = topFade;
          ctx.fillRect(0, worldOffsetY - 40, viewW, 130);
        }
        const bottomEdge = worldOffsetY + worldH;
        if (bottomEdge < viewH - 1) {
          const botFade = ctx.createLinearGradient(0, bottomEdge - 85, 0, bottomEdge + 40);
          botFade.addColorStop(0, 'rgba(14, 11, 10, 0)');
          botFade.addColorStop(1, 'rgba(14, 11, 10, 0.72)');
          ctx.fillStyle = botFade;
          ctx.fillRect(0, bottomEdge - 85, viewW, 125);
        }
        if (worldOffsetX > 1) {
          const leftFade = ctx.createLinearGradient(worldOffsetX - 30, 0, worldOffsetX + 80, 0);
          leftFade.addColorStop(0, 'rgba(9, 11, 16, 0.62)');
          leftFade.addColorStop(1, 'rgba(9, 11, 16, 0)');
          ctx.fillStyle = leftFade;
          ctx.fillRect(worldOffsetX - 30, 0, 110, viewH);

          const rightEdge = worldOffsetX + worldW;
          const rightFade = ctx.createLinearGradient(rightEdge - 80, 0, rightEdge + 30, 0);
          rightFade.addColorStop(0, 'rgba(9, 11, 16, 0)');
          rightFade.addColorStop(1, 'rgba(9, 11, 16, 0.62)');
          ctx.fillStyle = rightFade;
          ctx.fillRect(rightEdge - 80, 0, 110, viewH);
        }
      }

      hudEmit += rawDt;
      if (hudEmit > 0.06) {
        hudEmit = 0;
        setHud({
          playerHp: pHp,
          playerMaxHp: pMaxHp,
          stamina: Math.round(stamina),
          defense: Math.round(defense),
          guardBrokenFlash: guardBrokenTimer > 0,
          trainerHp: tHp,
          trainerMaxHp: tMaxHp,
          trainerState: tAction,
          missions: { ...missions },
          roundIndex,
          combo,
          outcome,
          banner,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onCtx);
    };
  }, []);

  const doneCount = countCompletedMissions(hud.missions);
  const activeRound = ROUNDS[Math.min(ROUNDS.length - 1, hud.roundIndex)];
  const activeCur = Math.min(activeRound.goal, hud.missions[activeRound.key]);
  const nextRound = hud.roundIndex + 1 < ROUNDS.length ? ROUNDS[hud.roundIndex + 1] : null;

  return (
    <div
      ref={containerRef}
      className="relative h-[100dvh] w-screen overflow-hidden bg-[#090b10] text-[#e6e1d6]"
    >
      {/* Full-Viewport Responsive Arena Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full cursor-crosshair"
      />

      {/* Subtle top/bottom atmospheric gradients so floating HUD stays crisp */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#06080d]/85 via-[#06080d]/35 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#06080d]/85 via-[#06080d]/30 to-transparent" />

      {/* Floating Header */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-2.5">
        <div className="min-w-0">
          <span className="block truncate font-display text-[9px] uppercase tracking-[0.3em] text-[#ff9d5c] sm:text-[10px] sm:tracking-[0.34em]">
            {embedded ? 'Chapter I · The Courtyard Trial' : 'Hard Sparring Trial · Isolated Demo Tab'}
          </span>
          <h1 className="truncate font-display text-sm tracking-[0.14em] text-[#f3ede0] drop-shadow sm:text-lg sm:tracking-[0.18em]">
            Tether vs. The Veteran Trainer
          </h1>
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          {embedded && onReplayCutscene && (
            <button
              type="button"
              onClick={onReplayCutscene}
              className="border border-[#f5d076]/45 bg-[#090b10]/75 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#f5d076] backdrop-blur-[2px] hover:bg-[#f5d076]/15 sm:px-2.5 sm:text-[10px] sm:tracking-[0.16em]"
            >
              Replay Cutscene
            </button>
          )}
          {!embedded && (
            <>
              <a
                href="./?lab=combat"
                className="border border-[#f5d076]/45 bg-[#090b10]/75 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#f5d076] backdrop-blur-[2px] hover:bg-[#f5d076]/15 sm:px-2.5 sm:text-[10px]"
              >
                Prot Lab
              </a>
              <a
                href="./?lab=trainer"
                className="border border-[#7ea2cf]/45 bg-[#090b10]/75 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#b9d4f5] backdrop-blur-[2px] hover:bg-[#1b2940] sm:px-2.5 sm:text-[10px]"
              >
                Trainer Lab
              </a>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowKeys(true)}
            className="border border-[#38bdf8]/55 bg-[#091521]/80 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#7dd3fc] backdrop-blur-[2px] hover:bg-[#17283b] sm:px-2.5 sm:text-[10px]"
          >
            Keys
          </button>
          <button
            type="button"
            onClick={() => setShowTutorial(true)}
            className="border border-[#f5d076]/55 bg-[#090b10]/75 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#f5d076] backdrop-blur-[2px] hover:bg-[#f5d076]/15 sm:px-2.5 sm:text-[10px]"
          >
            ? Guide
          </button>
          <button
            type="button"
            onClick={() => restartRef.current(hud.outcome === 'VICTORY')}
            className="border border-[#ff7b39]/65 bg-[#2a1813]/85 px-2.5 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#ffc4a3] backdrop-blur-[2px] hover:bg-[#3d2119] sm:px-3 sm:text-[10px]"
          >
            {hud.outcome === 'VICTORY'
              ? `Replay (${formatBinding(bindings.restart, true)})`
              : `Retry (${formatBinding(bindings.restart, true)})`}
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="border border-[#33405b] bg-[#0f1420]/80 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#b9c2d6] backdrop-blur-[2px] sm:px-2.5 sm:text-[10px]"
          >
            {muted ? 'Muted' : 'Audio'}
          </button>
        </div>
      </div>

      {/* Top-Left Player Vitality & Stamina */}
      <div className="pointer-events-none absolute left-3 top-[58px] z-10 flex flex-col gap-1 border border-[#2d3852]/85 bg-[#0a0808]/78 px-2.5 py-2 backdrop-blur-[2px] sm:left-5 sm:top-16 sm:gap-1.5 sm:px-3.5 sm:py-2.5">
        <div className="flex items-center gap-1 sm:gap-1.5">
          {Array.from({ length: hud.playerMaxHp }, (_, i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rotate-45 border transition sm:h-4 sm:w-4 ${
                i < hud.playerHp
                  ? 'border-[#fff2cc] bg-[#f5d076] shadow-[0_0_8px_rgba(245,208,118,0.8)]'
                  : 'border-[#3a4763] bg-[#131826]/70'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-[8px] uppercase tracking-[0.18em] text-[#a7b2c7] sm:text-[9px] sm:tracking-[0.2em]">
            Stamina
          </span>
          <div className="h-1.5 w-20 bg-[#1d1917] sm:w-24">
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${hud.stamina}%`,
                backgroundColor: hud.stamina > 25 ? '#f5d076' : '#ff7b39',
              }}
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-display text-[8px] uppercase tracking-[0.18em] sm:text-[9px] sm:tracking-[0.2em] ${
              hud.guardBrokenFlash
                ? 'animate-pulse text-[#ff5a36]'
                : hud.defense <= 30
                ? 'text-[#ff9d5c]'
                : 'text-[#8cb8e8]'
            }`}
          >
            {hud.guardBrokenFlash ? 'Broken!' : 'Defense'}
          </span>
          <div className="h-1.5 w-20 overflow-hidden border border-[#2d3b52] bg-[#121620] sm:w-24">
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${hud.defense}%`,
                backgroundColor:
                  hud.defense > 40
                    ? '#60a5fa'
                    : hud.defense > 25
                    ? '#f59e0b'
                    : '#ef4444',
                boxShadow:
                  hud.defense > 40
                    ? '0 0 8px rgba(96,165,250,0.45)'
                    : hud.defense <= 25
                    ? '0 0 10px rgba(239,68,68,0.75)'
                    : 'none',
              }}
            />
          </div>
        </div>
      </div>

      {/* Top-Right Current Round Single Task Card (5 Separate Rounds, Saved Progress!) */}
      <div className="pointer-events-auto absolute right-3 top-[58px] z-10 w-56 border border-[#f5d076]/45 bg-[#0b090a]/84 p-2.5 backdrop-blur-[2px] sm:right-5 sm:top-16 sm:w-72 sm:p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#2c2520] pb-1">
          <span className="font-display text-[9px] uppercase tracking-[0.22em] text-[#f5d076] sm:text-[10px] sm:tracking-[0.26em]">
            Round {activeRound.number} / {ROUNDS.length} · {activeRound.title}
          </span>
          {doneCount > 0 && hud.outcome === 'PLAYING' && (
            <button
              type="button"
              onClick={() => restartRef.current(true)}
              className="font-display text-[8px] uppercase tracking-[0.14em] text-[#9aa6be] underline decoration-[#9aa6be]/40 underline-offset-2 transition hover:text-[#ff9d5c] sm:text-[9px]"
            >
              Reset
            </button>
          )}
        </div>

        {/* 5 Round Pips */}
        <div className="mb-2 flex items-center gap-1.5">
          {ROUNDS.map((r, i) => {
            const isSaved = hud.missions[r.key] >= r.goal;
            const isCurrent = i === hud.roundIndex && !isSaved;
            return (
              <div
                key={r.key}
                title={`Round ${r.number}: ${r.task}`}
                className={`h-1.5 flex-1 transition-all ${
                  isSaved
                    ? 'bg-[#f5d076] shadow-[0_0_8px_rgba(245,208,118,0.65)]'
                    : isCurrent
                    ? 'animate-pulse bg-[#ff9d5c]'
                    : 'bg-[#252c3d]'
                }`}
              />
            );
          })}
        </div>

        {/* Active Single Objective */}
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-body text-sm font-semibold text-[#f3ede0] sm:text-base">
            {activeRound.task}
          </span>
          <span
            className="shrink-0 font-display text-xs font-semibold tabular-nums sm:text-sm"
            style={{ color: activeRound.color }}
          >
            {activeCur}/{activeRound.goal}
          </span>
        </div>

        {/* Objective Progress Bar */}
        <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-[#1a2030]">
          <div
            className="h-full transition-[width] duration-150"
            style={{
              width: `${(activeCur / Math.max(1, activeRound.goal)) * 100}%`,
              backgroundColor: activeRound.color,
            }}
          />
        </div>

        <p className="mt-1.5 font-body text-[11px] italic leading-tight text-[#b6c0d4] sm:text-xs">
          {activeRound.hint}
        </p>
        <p className="mt-1 font-display text-[8px] uppercase tracking-[0.16em] text-[#f5d076]/75 sm:text-[9px]">
          Saved Rounds: {doneCount} / {ROUNDS.length}
        </p>
      </div>

      {/* Bottom-Center Trainer Health Bar */}
      <div className="pointer-events-none absolute bottom-10 left-1/2 z-10 w-[76%] max-w-2xl -translate-x-1/2 sm:bottom-11 sm:w-[54%]">
        <div className="mb-1 flex items-center justify-between font-display text-[9px] uppercase tracking-[0.22em] sm:text-[10px] sm:tracking-[0.26em]">
          <span className="text-[#e6e1d6] drop-shadow">The Veteran Trainer</span>
          <span className="text-[#7ea2cf]">
            {hud.trainerState === 'STAGGER' ? 'STAGGERED — PUNISH!' : ''}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden border border-[#7ea2cf]/55 bg-[#090b10]/90 sm:h-2.5">
          <div
            className="h-full transition-[width] duration-150"
            style={{
              width: `${Math.max(0, (hud.trainerHp / hud.trainerMaxHp) * 100)}%`,
              background: 'linear-gradient(90deg, #2b4d78 0%, #5e8ec7 68%, #d2e4fa 100%)',
            }}
          />
        </div>
      </div>

      {/* Center Banner */}
      {hud.banner && hud.outcome === 'PLAYING' && !showTutorial && (
        <div className="pointer-events-none absolute inset-x-4 top-[22%] z-10 text-center font-display text-base uppercase tracking-[0.24em] text-[#f5d076] text-gold-glow animate-fade-in-slow sm:top-[20%] sm:text-xl sm:tracking-[0.3em]">
          {hud.banner}
        </div>
      )}

        {/* Fight Tutorial Popup (pauses duel until dismissed!) */}
        {showTutorial && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05070c]/84 p-4 backdrop-blur-[3px] animate-fade-in-slow">
            <div className="relative max-h-[96%] w-full max-w-3xl overflow-y-auto border border-[#f5d076]/55 bg-[#0c0f18]/97 p-5 shadow-[0_28px_80px_rgba(0,0,0,0.95)] sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-4 border-b border-[#253047] pb-3">
                <div>
                  <span className="font-display text-[10px] uppercase tracking-[0.36em] text-[#ff9d5c]">
                    Courtyard Sparring Guide
                  </span>
                  <h2 className="font-display text-2xl tracking-[0.2em] text-[#f3ede0] text-gold-glow">
                    Tether vs. The Veteran Trainer
                  </h2>
                </div>
                <span className="shrink-0 border border-[#f5d076]/35 bg-[#131826] px-2.5 py-1 font-display text-[9px] uppercase tracking-[0.2em] text-[#f5d076]">
                  Paused
                </span>
              </div>

              {/* 3 Color-Coded Attack Signal Hints */}
              <div className="mb-4">
                <p className="mb-2 font-display text-[10px] uppercase tracking-[0.28em] text-[#9aa6be]">
                  Read the Signal Color
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {/* YELLOW / GOLD — PARRY */}
                  <div className="border border-[#f5d076]/60 bg-[#211b10]/85 p-3">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="inline-block h-3 w-3 rotate-45 bg-[#f5d076] shadow-[0_0_10px_#f5d076]" />
                      <span className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#ffe285]">
                        Yellow · Parry
                      </span>
                    </div>
                    <p className="font-body text-sm leading-snug text-[#efe6d1]">
                      <strong>High Swing.</strong> Tap <strong>{formatBinding(bindings.block)}</strong> as the golden ring closes to <strong>Perfect Parry</strong> — takes 0 damage, restores <strong>+30 Defense</strong>, and <strong>staggers</strong> the Trainer wide open.
                    </p>
                  </div>

                  {/* RED — JUMP */}
                  <div className="border border-[#ff5e3a]/65 bg-[#241312]/85 p-3">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="inline-block h-3 w-3 rotate-45 bg-[#ff4b2b] shadow-[0_0_10px_#ff4b2b]" />
                      <span className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#ff8a6b]">
                        Red · Jump
                      </span>
                    </div>
                    <p className="font-body text-sm leading-snug text-[#f2deda]">
                      <strong>Low Sweep (!).</strong> Hits your guard hardest (<strong>-50 Defense</strong>). Press <strong>{formatBinding(bindings.jump)}</strong> to leap cleanly over the staff and score a Sweep Jump trial.
                    </p>
                  </div>

                  {/* BLUE — DODGE */}
                  <div className="border border-[#38bdf8]/60 bg-[#101c2a]/85 p-3">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="inline-block h-3 w-3 rotate-45 bg-[#38bdf8] shadow-[0_0_10px_#38bdf8]" />
                      <span className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#7dd3fc]">
                        Blue · Dodge
                      </span>
                    </div>
                    <p className="font-body text-sm leading-snug text-[#dceef8]">
                      <strong>Piercing Thrust.</strong> Dashed blue lane marks his lunge. Press <strong>{formatBinding(bindings.dodge)}</strong> to Dodge Roll straight through with i-frames (blocking drains <strong>-34 Defense</strong>).
                    </p>
                  </div>
                </div>
              </div>

              {/* Health, Defense (Armor) & Block System */}
              <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="border border-[#2b3752] bg-[#101522]/90 p-3">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="inline-block h-3 w-3 rotate-45 border border-[#fff2cc] bg-[#f5d076]" />
                    <span className="font-display text-[11px] uppercase tracking-[0.2em] text-[#f5d076]">
                      Health (5 Diamonds)
                    </span>
                  </div>
                  <p className="font-body text-sm leading-snug text-[#cfd6e5]">
                    This trial is split into <strong>5 separate rounds</strong> (1 task per round). Once you clear a round it is <strong>saved permanently</strong> — if you fall, you only retry that round.
                  </p>
                </div>

                <div className="border border-[#2b3752] bg-[#101522]/90 p-3">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="inline-block h-2.5 w-6 bg-gradient-to-r from-[#60a5fa] via-[#f59e0b] to-[#ef4444]" />
                    <span className="font-display text-[11px] uppercase tracking-[0.2em] text-[#8cb8e8]">
                      Armor / Defense Bar (0–100)
                    </span>
                  </div>
                  <p className="font-body text-sm leading-snug text-[#cfd6e5]">
                    Holding <strong>{formatBinding(bindings.block)}</strong> blocks hits for <strong>0 Health damage</strong> and drains Defense instead (<strong>-28</strong> High · <strong>-34</strong> Thrust · <strong>-50</strong> Low). Guard <strong>only breaks at 0</strong> (<strong>-2 HP</strong> on Low, <strong>-1</strong> otherwise), then refills. Release block to recharge (<strong>+16/s</strong>).
                  </p>
                </div>
              </div>

              {/* Compact Controls Row */}
              <div className="mb-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border border-[#222c42] bg-[#090c14] px-3 py-2 font-display text-[10px] uppercase tracking-[0.18em] text-[#b9c2d6]">
                <span><strong className="text-[#f5d076]">{formatBinding(bindings.moveLeft)} / {formatBinding(bindings.moveRight)}</strong> Move</span>
                <span><strong className="text-[#f5d076]">{formatBinding(bindings.jump)}</strong> Jump</span>
                <span><strong className="text-[#f5d076]">{formatBinding(bindings.attack)}</strong> 3-Hit Combo</span>
                <span><strong className="text-[#f5d076]">{formatBinding(bindings.block)}</strong> Block / Parry</span>
                <span><strong className="text-[#f5d076]">{formatBinding(bindings.dodge)}</strong> Dodge</span>
                <span><strong className="text-[#f5d076]">{formatBinding(bindings.restart, true)}</strong> Restart</span>
              </div>

              {/* Start Button */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowTutorial(false);
                    setShowKeys(true);
                  }}
                  className="border border-[#38bdf8]/60 bg-[#101c2a] px-5 py-2.5 font-display text-xs uppercase tracking-[0.2em] text-[#7dd3fc] transition hover:bg-[#17283b]"
                >
                  Change Keys
                </button>
                <button
                  type="button"
                  onClick={closeTutorial}
                  className="min-w-[220px] border border-[#f5d076] bg-[#f5d076]/20 px-8 py-2.5 font-display text-xs font-semibold uppercase tracking-[0.3em] text-[#fff6dc] shadow-[0_0_24px_rgba(245,208,118,0.24)] transition hover:bg-[#f5d076]/32"
                >
                  {bellPlayedRef.current ? 'Resume Fight' : 'Begin Duel (Enter)'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* In-Duel Key Mapping Modal (pauses cleanly!) */}
        {showKeys && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05070c]/86 p-4 backdrop-blur-[3px] animate-fade-in-slow">
            <div className="w-full max-w-2xl border border-[#f5d076]/55 bg-[#0c0f18]/98 p-6 shadow-[0_28px_80px_rgba(0,0,0,0.95)]">
              <div className="mb-4 flex items-center justify-between border-b border-[#253047] pb-3">
                <div>
                  <span className="font-display text-[10px] uppercase tracking-[0.34em] text-[#38bdf8]">
                    Control Settings · Paused
                  </span>
                  <h2 className="font-display text-2xl tracking-[0.2em] text-[#f3ede0]">
                    Remap Controls
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowKeys(false)}
                  className="border border-[#f5d076]/65 bg-[#f5d076]/15 px-4 py-1.5 font-display text-[10px] uppercase tracking-[0.22em] text-[#f5d076] transition hover:bg-[#f5d076]/25"
                >
                  Done
                </button>
              </div>
              <KeyBindingsEditor />
            </div>
          </div>
        )}

        {/* Round Clear / Victory / Defeat Overlay */}
        {hud.outcome === 'ROUND_CLEAR' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#06080d]/82 px-6 text-center backdrop-blur-[2px] animate-fade-in-slow">
            <span className="font-display text-xs uppercase tracking-[0.36em] text-[#f5d076]">
              Round {activeRound.number} Complete · Saved
            </span>
            <h2 className="mt-2 font-display text-4xl tracking-[0.24em] text-[#f3ede0] text-gold-glow sm:text-5xl">
              {activeRound.title.toUpperCase()}
            </h2>
            <p className="mt-3 max-w-md font-body text-xl italic text-[#cfd6e5]">
              &ldquo;{activeRound.task}&rdquo; is saved.
            </p>
            {nextRound && (
              <div className="mt-5 border border-[#f5d076]/40 bg-[#101522]/85 px-5 py-3">
                <p className="font-display text-[10px] uppercase tracking-[0.28em] text-[#ff9d5c]">
                  Up Next · Round {nextRound.number} of {ROUNDS.length}
                </p>
                <p className="mt-1 font-display text-lg tracking-[0.12em] text-[#f3ede0]">
                  {nextRound.task} ({nextRound.goal})
                </p>
                <p className="mt-1 font-body text-sm italic text-[#b6c0d4]">
                  {nextRound.hint}
                </p>
              </div>
            )}
            <p className="mt-4 font-display text-[11px] uppercase tracking-[0.24em] text-[#f5d076]/85">
              Rounds Saved: {doneCount} / {ROUNDS.length}
            </p>
            <button
              type="button"
              onClick={() => nextRoundRef.current()}
              className="mt-6 border border-[#f5d076] bg-[#f5d076]/20 px-8 py-3 font-display text-xs uppercase tracking-[0.3em] text-[#fff6dc] shadow-[0_0_28px_rgba(245,208,118,0.28)] transition hover:bg-[#f5d076]/30"
            >
              {nextRound ? `Start Round ${nextRound.number} (Enter) →` : 'Continue'}
            </button>
          </div>
        )}

        {(hud.outcome === 'VICTORY' || hud.outcome === 'DEFEAT') && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#06080d]/82 px-6 text-center backdrop-blur-[2px] animate-fade-in-slow">
            <span className="font-display text-xs uppercase tracking-[0.36em] text-[#f5d076]/85">
              {hud.outcome === 'VICTORY'
                ? 'All 5 Rounds Cleared'
                : `Round ${activeRound.number} · Swept Into The Dirt`}
            </span>
            <h2 className="mt-2 font-display text-4xl tracking-[0.24em] text-[#f3ede0] text-gold-glow sm:text-5xl">
              {hud.outcome === 'VICTORY' ? 'TRIAL PASSED' : 'STAND AGAIN.'}
            </h2>
            <p className="mt-3 max-w-md font-body text-xl italic text-[#cfd6e5]">
              {hud.outcome === 'VICTORY'
                ? '"Closer. You actually read the man in front of you."'
                : '"Stand again, even when the world wants you on your knees."'}
            </p>
            <p className="mt-3 font-display text-[11px] uppercase tracking-[0.24em] text-[#ff9d5c]">
              Rounds Saved: {doneCount} / {ROUNDS.length}
            </p>
            {hud.outcome === 'DEFEAT' && (
              <p className="mt-1 font-body text-base text-[#f5d076]/90">
                {doneCount > 0
                  ? `Completed rounds stay saved — retry Round ${activeRound.number} (${activeRound.task}).`
                  : `Retry Round ${activeRound.number}: ${activeRound.task}.`}
              </p>
            )}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {hud.outcome === 'VICTORY' && onVictoryContinue && (
                <button
                  type="button"
                  onClick={() => {
                    updateSave({ duelMissions: { ...DEFAULT_DUEL_MISSIONS } });
                    onVictoryContinue();
                  }}
                  className="border border-[#f5d076] bg-[#f5d076]/20 px-8 py-3 font-display text-xs uppercase tracking-[0.3em] text-[#fff6dc] shadow-[0_0_28px_rgba(245,208,118,0.28)] transition hover:bg-[#f5d076]/30"
                >
                  Continue Cutscene →
                </button>
              )}
              <button
                type="button"
                onClick={() => restartRef.current(hud.outcome === 'VICTORY')}
                className="border border-[#f5d076]/75 bg-[#131826]/90 px-8 py-3 font-display text-xs uppercase tracking-[0.3em] text-[#f5d076] shadow-[0_0_24px_rgba(245,208,118,0.2)] transition hover:bg-[#f5d076]/20"
              >
                {hud.outcome === 'VICTORY'
                  ? `Replay From Round 1 (${formatBinding(bindings.restart, true)})`
                  : `Retry Round ${activeRound.number} (${formatBinding(bindings.restart, true)})`}
              </button>
            </div>
          </div>
        )}

      {/* Dynamic Controls Legend floating cleanly at bottom edge */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex w-full flex-wrap items-center justify-between gap-2 px-3 py-1.5 font-display text-[9px] uppercase tracking-[0.16em] text-[#a7b2c7] sm:px-5 sm:py-2 sm:text-[10px] sm:tracking-[0.18em]">
        <div className="flex flex-wrap gap-x-4 gap-y-0.5 sm:gap-x-5">
          <span><strong className="text-[#f5d076]">{formatBinding(bindings.moveLeft)}</strong> Left</span>
          <span><strong className="text-[#f5d076]">{formatBinding(bindings.moveRight)}</strong> Right</span>
          <span><strong className="text-[#f5d076]">{formatBinding(bindings.jump)}</strong> Jump Sweep</span>
          <span><strong className="text-[#f5d076]">{formatBinding(bindings.attack)}</strong> Attack (3-Hit)</span>
          <span><strong className="text-[#f5d076]">{formatBinding(bindings.block)}</strong> Block / Parry</span>
          <span><strong className="text-[#f5d076]">{formatBinding(bindings.dodge)}</strong> Dodge</span>
        </div>
        {embedded && onBackToMenu ? (
          <button
            type="button"
            onClick={onBackToMenu}
            className="pointer-events-auto border border-[#33405b] bg-[#090b10]/75 px-2.5 py-0.5 text-[9px] text-[#b9c2d6] backdrop-blur-[2px] hover:border-[#f5d076]/60 hover:text-[#f5d076] sm:py-1 sm:text-[10px]"
          >
            ← Main Menu
          </button>
        ) : (
          <a
            href="./"
            className="pointer-events-auto border border-[#33405b] bg-[#090b10]/75 px-2.5 py-0.5 text-[9px] text-[#b9c2d6] backdrop-blur-[2px] hover:border-[#f5d076]/60 hover:text-[#f5d076] sm:py-1 sm:text-[10px]"
          >
            ← Main Game
          </a>
        )}
      </div>
    </div>
  );
};
