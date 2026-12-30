import React, { useEffect, useRef, useState } from 'react';
import { KeyBindingsEditor } from '../components/KeyBindingsEditor';
import { soundSynth } from '../game/soundSynth';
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
  DemonPoseKind,
  DemonUnitType,
  drawSunOvalShield,
  renderAllySoldier,
  renderAshenKeeper,
  renderDemonUnit,
} from './courtyardRigs';
import { TRAINER_POSES, renderTrainerRig } from './trainerRig';

type ScenePhase =
  | 'INTRO'
  | 'DEFENSE'
  | 'FIREBALL'
  | 'COMBAT'
  | 'OUTRO'
  | 'DEFEAT_DEFENSE'
  | 'DEFEAT_COMBAT';

type DialogueSpeaker = 'trainer' | 'protagonist' | 'recruitA' | 'recruitB';

interface DialogueLine {
  speaker: DialogueSpeaker;
  name: string;
  text: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity?: number;
}

interface Debris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  w: number;
  h: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ArrowProj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  warnTimer: number;
  warnMax: number;
  launched: boolean;
  hit: boolean;
}

interface DefenseWaveUnit {
  type: DemonUnitType;
  label: string;
  x: number;
  speed: number;
  dmg: number;
  rangeMin: number; // ideal green start
  rangeMax: number; // too late after this
  resolved: boolean;
}

interface EncounterDef {
  id: number;
  type: DemonUnitType;
  name: string;
  subtitle: string;
  maxHp: number;
  speed: number;
  entryLine?: DialogueLine;
}

const CANVAS_W = 1280;
const CANVAS_H = 680;
const FLOOR_Y = 580;
const LEFT_WALL = 90;
const RIGHT_WALL = 1190;
const WALL_X = 460;

// The Ashen Keeper ALWAYS remains far behind his army on the upper fortress wall
const KEEPER_X = 1042;
const KEEPER_Y = 398;

const PORTRAITS: Record<DialogueSpeaker, string> = {
  trainer: './assets/portraits/trainer.webp',
  protagonist: './assets/portraits/protagonist.webp',
  recruitA: './assets/portraits/recruit_a.webp',
  recruitB: './assets/portraits/recruit_b.webp',
};

const INTRO_LINES: DialogueLine[] = [
  {
    speaker: 'trainer',
    name: 'Veteran Trainer',
    text: 'Shield-wall! Everyone, get into position!',
  },
  {
    speaker: 'trainer',
    name: 'Veteran Trainer',
    text: 'Lock your shields! Spears ready! Do not let them through!',
  },
  {
    speaker: 'protagonist',
    name: 'Tether',
    text: '...Steady. Stay in the line. Do not freeze...',
  },
];

const OUTRO_LINES: DialogueLine[] = [
  {
    speaker: 'recruitA',
    name: 'Recruit A',
    text: 'They... they are pulling back! We actually held!',
  },
  {
    speaker: 'trainer',
    name: 'Veteran Trainer',
    text: 'Catch your breath. You stood when the wall fell. That matters.',
  },
];

const ENCOUNTERS: EncounterDef[] = [
  {
    id: 0,
    type: 'scout',
    name: 'Demon Scout',
    subtitle: 'Encounter 1 of 5 · Light Skirmisher',
    maxHp: 115,
    speed: 255,
    entryLine: {
      speaker: 'protagonist',
      name: 'Tether',
      text: 'One broke off from the pack! Keep your shield up...',
    },
  },
  {
    id: 1,
    type: 'spearman',
    name: 'Demon Spearman',
    subtitle: 'Encounter 2 of 5 · Front Line Infantry',
    maxHp: 160,
    speed: 195,
  },
  {
    id: 2,
    type: 'archer',
    name: 'Demon Archer',
    subtitle: 'Encounter 3 of 5 · Ranged Vanguard',
    maxHp: 130,
    speed: 175,
  },
  {
    id: 3,
    type: 'guard',
    name: 'Demon Guard',
    subtitle: 'Encounter 4 of 5 · Heavy Brute',
    maxHp: 235,
    speed: 150,
    entryLine: {
      speaker: 'recruitB',
      name: 'Recruit B',
      text: 'That brute is massive! Hold on — I will flank him when I see an opening!',
    },
  },
  {
    id: 4,
    type: 'alpha_scout',
    name: 'Veteran Demon Scout',
    subtitle: 'Encounter 5 of 5 · Fast Pack Alpha',
    maxHp: 150,
    speed: 295,
  },
];

const DEFENSE_WAVE_ORDER: Array<{ type: DemonUnitType; label: string; speed: number; dmg: number }> = [
  { type: 'scout', label: 'Wave 1 · Demon Scout', speed: 245, dmg: 14 },
  { type: 'scout', label: 'Wave 1 · Demon Scout', speed: 270, dmg: 14 },
  { type: 'spearman', label: 'Wave 2 · Demon Spearman', speed: 205, dmg: 18 },
  { type: 'spearman', label: 'Wave 2 · Demon Spearman', speed: 215, dmg: 18 },
  { type: 'guard', label: 'Wave 3 · Demon Guard', speed: 165, dmg: 24 },
  { type: 'archer', label: 'Wave 4 · Demon Archer (Volley)', speed: 225, dmg: 14 },
  { type: 'archer', label: 'Wave 4 · Demon Archer (Volley)', speed: 245, dmg: 14 },
];

export const CourtyardBattleDemo: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const advanceIntroRef = useRef<() => void>(() => {});
  const advanceOutroRef = useRef<() => void>(() => {});
  const retryDefenseRef = useRef<() => void>(() => {});
  const retryCombatRef = useRef<() => void>(() => {});
  const restartAllRef = useRef<() => void>(() => {});
  const jumpToPhaseRef = useRef<(p: 'INTRO' | 'DEFENSE' | 'FIREBALL' | 'COMBAT') => void>(() => {});

  const [bindings, setBindings] = useState<KeyBindings>(() => loadKeyBindings());
  const bindingsRef = useRef<KeyBindings>(bindings);
  const [showKeys, setShowKeys] = useState(false);
  const showKeysRef = useRef(false);
  const [muted, setMuted] = useState(false);

  const [ui, setUi] = useState<{
    phase: ScenePhase;
    introIdx: number;
    outroIdx: number;
    dialogue: DialogueLine | null;
    objective: string;
    banner: string;
    formationHp: number;
    waveIdx: number;
    waveTotal: number;
    waveLabel: string;
    timingZone: 'none' | 'red' | 'yellow' | 'green';
    timingNorm: number; // 0..1 bar needle
    playerHp: number;
    playerMaxHp: number;
    stamina: number;
    defense: number;
    guardBroken: boolean;
    encounterIdx: number;
    enemyName: string;
    enemySubtitle: string;
    enemyHp: number;
    enemyMaxHp: number;
    enemyAlive: boolean;
    clearedCount: number;
  }>({
    phase: 'INTRO',
    introIdx: 0,
    outroIdx: 0,
    dialogue: INTRO_LINES[0],
    objective: 'Form the shield-wall',
    banner: '',
    formationHp: 100,
    waveIdx: 0,
    waveTotal: DEFENSE_WAVE_ORDER.length,
    waveLabel: DEFENSE_WAVE_ORDER[0].label,
    timingZone: 'none',
    timingNorm: 0,
    playerHp: 5,
    playerMaxHp: 5,
    stamina: 100,
    defense: 100,
    guardBroken: false,
    encounterIdx: 0,
    enemyName: '',
    enemySubtitle: '',
    enemyHp: 0,
    enemyMaxHp: 1,
    enemyAlive: false,
    clearedCount: 0,
  });

  useEffect(() => {
    showKeysRef.current = showKeys;
  }, [showKeys]);

  useEffect(() => {
    soundSynth.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const sync = () => {
      const next = loadKeyBindings();
      setBindings(next);
      bindingsRef.current = next;
    };
    window.addEventListener(BINDINGS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(BINDINGS_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Responsive HiDPI backing store
    let viewW = Math.max(1, container.clientWidth || window.innerWidth);
    let viewH = Math.max(1, container.clientHeight || window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(1, rect.width || window.innerWidth);
      viewH = Math.max(1, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.max(1, Math.round(viewW * dpr));
      const nh = Math.max(1, Math.round(viewH * dpr));
      if (canvas.width !== nw || canvas.height !== nh) {
        canvas.width = nw;
        canvas.height = nh;
      }
    };
    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(container);

    // Load exact illustrated courtyard arena & character head/portrait assets
    const arenaBg = new Image();
    arenaBg.src = './assets/training-arena.webp';
    const pHead = new Image();
    pHead.src = './assets/sprites/protagonist_head.webp';
    const tHead = new Image();
    tHead.src = './assets/sprites/trainer_head.webp';
    // Optional transparent-friendly fallbacks (we keep portrait cards in DOM HUD & inked heads on bodies so zero white-box artifacts!)

    // ===== SCENE STATE =====
    let phase: ScenePhase = 'INTRO';
    let introIdx = 0;
    let outroIdx = 0;
    let activeDialogue: DialogueLine | null = INTRO_LINES[0];
    let dialogueTimer = 0;
    let objective = 'Form the shield-wall';
    let banner = 'SCENE 1 · THE ASHEN KEEPER ARRIVES';
    let bannerTimer = 2.6;
    let elapsed = 0;
    let hitStop = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let flashAlpha = 0;

    // ===== DEFENSE STATE =====
    let formationHp = 100;
    let waveIdx = 0;
    let waveUnit: DefenseWaveUnit | null = null;
    let waveCd = 0.7;
    let spearThrustAnim = 0;
    let shieldBraceAnim = 0;
    let wallStagger = 0;
    let timingNorm = 0;
    let timingZone: 'none' | 'red' | 'yellow' | 'green' = 'none';

    // ===== FIREBALL EVENT STATE =====
    let fbTimer = 0;
    let fbCastCharge = 0;
    let fbActive = false;
    let fbX = KEEPER_X;
    let fbY = KEEPER_Y - 120;
    let fbImpacted = false;
    let wallBroken = false;
    let droppedSpear = { active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0 };
    let fireZones: Array<{ x: number; w: number }> = [];
    let wallSoldiersFallen = false;

    // ===== PLAYER COMBAT STATE (Mortal Tether — struggles, needs blocks/dodges!) =====
    let px = 260;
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
    let pSlashAlpha = 0;
    let pSlashKind: 'atk1' | 'atk2' | 'atk3' = 'atk1';

    // ===== INDIVIDUAL COMBAT ENCOUNTER STATE (Strictly 1 active enemy at a time!) =====
    let encounterIdx = 0;
    let clearedCount = 0;
    let transitionTimer = 0;
    let enemy: {
      type: DemonUnitType;
      name: string;
      subtitle: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      hp: number;
      maxHp: number;
      speed: number;
      state: 'ENTER' | 'IDLE' | 'CHASE' | 'WINDUP' | 'ATTACK' | 'RECOVER' | 'HURT' | 'STAGGER' | 'AIM' | 'DEAD';
      timer: number;
      dur: number;
      hitDone: boolean;
      attackKind: '' | 'SLASH' | 'THRUST' | 'ARROW' | 'SLAM';
      decisionCd: number;
      flash: number;
      assistTriggered: boolean;
    } | null = null;

    // Scripted Recruit B assist during Fight 4 (Demon Guard)
    let assistState: {
      active: boolean;
      x: number;
      phase: 'IN' | 'STRIKE' | 'OUT';
      timer: number;
      hitDone: boolean;
    } = { active: false, x: -80, phase: 'IN', timer: 0, hitDone: false };

    // Outro regrouping positions
    let outroTimer = 0;
    let retreatShift = 0;

    // Effects
    const sparks: Spark[] = [];
    const debris: Debris[] = [];
    const texts: FloatText[] = [];
    const arrows: ArrowProj[] = [];

    const keys = new Set<string>();
    const justPressed = new Set<string>();
    const mouseButtons = new Set<string>();
    const justPressedMouse = new Set<string>();

    const addSparks = (x: number, y: number, count: number, color: string, speed = 260) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * speed;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 90,
          life: 0,
          maxLife: 0.25 + Math.random() * 0.35,
          color,
          size: 2.2 + Math.random() * 3.8,
          gravity: 580,
        });
      }
    };

    const addWoodDebris = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        debris.push({
          x: x + (Math.random() - 0.5) * 90,
          y: y + (Math.random() - 0.5) * 70,
          vx: -180 - Math.random() * 440,
          vy: -240 - Math.random() * 360,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 14,
          w: 10 + Math.random() * 20,
          h: 4 + Math.random() * 8,
          color: Math.random() < 0.3 ? '#c49746' : '#6e4226',
          life: 0,
          maxLife: 1.0 + Math.random() * 0.8,
        });
      }
    };

    const addText = (x: number, y: number, text: string, color: string) => {
      texts.push({ x, y, text, color, life: 0, maxLife: 0.95 });
    };

    const setBanner = (msg: string, dur = 1.9) => {
      banner = msg;
      bannerTimer = dur;
    };

    const showDialogue = (line: DialogueLine | null, dur = 3.2) => {
      activeDialogue = line;
      dialogueTimer = dur;
    };

    const spawnWaveUnit = () => {
      if (waveIdx >= DEFENSE_WAVE_ORDER.length) return;
      const spec = DEFENSE_WAVE_ORDER[waveIdx];
      waveUnit = {
        type: spec.type,
        label: spec.label,
        x: 1120,
        speed: spec.speed,
        dmg: spec.dmg,
        rangeMin: 565,
        rangeMax: 685,
        resolved: false,
      };
    };

    const startDefensePhase = () => {
      phase = 'DEFENSE';
      objective = 'Hold the shield-wall';
      formationHp = 100;
      waveIdx = 0;
      waveUnit = null;
      waveCd = 0.65;
      spearThrustAnim = 0;
      shieldBraceAnim = 0;
      wallStagger = 0;
      wallBroken = false;
      wallSoldiersFallen = false;
      fireZones = [];
      droppedSpear.active = false;
      arrows.length = 0;
      showDialogue(
        {
          speaker: 'trainer',
          name: 'Veteran Trainer',
          text: 'Brace! Thrust your spears when the marker turns GREEN!',
        },
        3.4
      );
      setBanner('SCENE 2 · DEFEND THE SHIELD-WALL', 2.2);
      soundSynth.playTempleBell();
    };

    const startFireballPhase = () => {
      phase = 'FIREBALL';
      objective = 'Brace for impact!';
      waveUnit = null;
      timingZone = 'none';
      timingNorm = 0;
      fbTimer = 0;
      fbCastCharge = 0;
      fbActive = false;
      fbX = KEEPER_X + 35;
      fbY = KEEPER_Y - 125;
      fbImpacted = false;
      showDialogue(
        {
          speaker: 'trainer',
          name: 'Veteran Trainer',
          text: "LOOK OUT! He's gathering fire!",
        },
        3.0
      );
      setBanner('SCENE 3 · THE ASHEN KEEPER STRIKES', 2.4);
      soundSynth.playBossTelegraph();
    };

    const spawnEncounter = (idx: number) => {
      const def = ENCOUNTERS[idx];
      if (!def) return;
      enemy = {
        type: def.type,
        name: def.name,
        subtitle: def.subtitle,
        x: 1090,
        y: FLOOR_Y,
        vx: 0,
        vy: 0,
        facing: -1,
        hp: def.maxHp,
        maxHp: def.maxHp,
        speed: def.speed,
        state: 'ENTER',
        timer: 0,
        dur: 0.65,
        hitDone: false,
        attackKind: '',
        decisionCd: 0.55,
        flash: 0,
        assistTriggered: false,
      };
      assistState.active = false;
      arrows.length = 0;
      objective = `Defeat ${def.name} (${idx + 1}/5)`;
      setBanner(`FIGHT ${idx + 1} · ${def.name.toUpperCase()}`, 2.0);
      if (def.entryLine) showDialogue(def.entryLine, 3.6);
      soundSynth.playBossTelegraph();
    };

    const startCombatPhase = (startIdx = 0) => {
      phase = 'COMBAT';
      wallBroken = true;
      wallSoldiersFallen = true;
      if (fireZones.length === 0) {
        fireZones = [
          { x: 525, w: 96 },
          { x: 660, w: 68 },
        ];
      }
      encounterIdx = startIdx;
      clearedCount = startIdx;
      px = 230;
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
      pInvuln = 0.6;
      isBlocking = false;
      combo = 0;
      transitionTimer = 0;
      arrows.length = 0;
      spawnEncounter(startIdx);
      soundSynth.playTempleBell();
    };

    const startOutroPhase = () => {
      phase = 'OUTRO';
      enemy = null;
      arrows.length = 0;
      assistState.active = false;
      outroIdx = 0;
      outroTimer = 0;
      retreatShift = 0;
      objective = 'First assault survived';
      showDialogue(OUTRO_LINES[0], 999);
      setBanner('COURTYARD DEFENDED', 2.4);
      soundSynth.playAwakeningBurst();
    };

    const restartAll = () => {
      phase = 'INTRO';
      introIdx = 0;
      outroIdx = 0;
      activeDialogue = INTRO_LINES[0];
      dialogueTimer = 999;
      objective = 'Form the shield-wall';
      formationHp = 100;
      waveIdx = 0;
      waveUnit = null;
      wallBroken = false;
      wallSoldiersFallen = false;
      fireZones = [];
      droppedSpear.active = false;
      enemy = null;
      clearedCount = 0;
      encounterIdx = 0;
      sparks.length = 0;
      debris.length = 0;
      texts.length = 0;
      arrows.length = 0;
      flashAlpha = 0;
      setBanner('SCENE 1 · THE ASHEN KEEPER ARRIVES', 2.6);
      soundSynth.playTempleBell();
    };

    advanceIntroRef.current = () => {
      if (phase !== 'INTRO') return;
      if (introIdx < INTRO_LINES.length - 1) {
        introIdx += 1;
        activeDialogue = INTRO_LINES[introIdx];
      } else {
        startDefensePhase();
      }
    };

    advanceOutroRef.current = () => {
      if (phase !== 'OUTRO') return;
      if (outroIdx < OUTRO_LINES.length - 1) {
        outroIdx += 1;
        activeDialogue = OUTRO_LINES[outroIdx];
      }
    };

    retryDefenseRef.current = () => startDefensePhase();
    retryCombatRef.current = () => startCombatPhase(encounterIdx);
    restartAllRef.current = restartAll;
    jumpToPhaseRef.current = (target) => {
      if (target === 'INTRO') restartAll();
      else if (target === 'DEFENSE') startDefensePhase();
      else if (target === 'FIREBALL') startFireballPhase();
      else startCombatPhase(0);
    };

    const startPlayerAttack = (kind: 'ATTACK_1' | 'ATTACK_2' | 'ATTACK_3') => {
      pAction = kind;
      pTimer = 0;
      pDur = kind === 'ATTACK_3' ? 0.62 : 0.44;
      pHitDone = false;
      pQueued = false;
      isBlocking = false;
      pSlashAlpha = 1;
      pSlashKind = kind === 'ATTACK_1' ? 'atk1' : kind === 'ATTACK_2' ? 'atk2' : 'atk3';
      pvx = pFacing * (kind === 'ATTACK_3' ? 165 : 110);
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
      const dir =
        (isBindingHeld(b.moveRight, keys, mouseButtons) ? 1 : 0) -
        (isBindingHeld(b.moveLeft, keys, mouseButtons) ? 1 : 0);
      pFacing = (dir !== 0 ? dir : pFacing) as 1 | -1;
      pvx = pFacing * 610;
      addSparks(px, FLOOR_Y - 6, 8, '#d8c3a5', 180);
      soundSynth.playDash();
    };

    const damagePlayer = (dmg: number, knockDir: number, knockForce: number, label: string) => {
      if (pInvuln > 0 || phase !== 'COMBAT') return;
      pHp = Math.max(0, pHp - dmg);
      pInvuln = 0.78;
      pAction = 'HURT';
      pTimer = 0;
      pDur = 0.3;
      combo = 0;
      pvx = knockDir * knockForce;
      pvy = -190;
      pGrounded = false;
      hitStop = 0.05;
      shakeTime = 0.18;
      shakeMag = 10;
      addSparks(px, py - 84, 18, '#ff5a36');
      addText(px, py - 152, label, '#ff6b3d');
      soundSynth.playStaffHit();

      if (pHp <= 0) {
        phase = 'DEFEAT_COMBAT';
        setBanner('STAND AGAIN — RETRY THIS FIGHT', 999);
        soundSynth.playTempleBell();
      }
    };

    const handleSpearWallInput = () => {
      if (phase !== 'DEFENSE' || !waveUnit || waveUnit.resolved) return;
      spearThrustAnim = 1;
      soundSynth.playSlash();

      if (waveUnit.x >= waveUnit.rangeMin && waveUnit.x <= waveUnit.rangeMax) {
        // GREEN — Perfect thrust!
        waveUnit.resolved = true;
        formationHp = Math.min(100, formationHp + 5);
        hitStop = 0.05;
        shakeTime = 0.12;
        shakeMag = 6;
        addSparks(WALL_X + 128, FLOOR_Y - 82, 22, '#f5d076', 320);
        addText(waveUnit.x, FLOOR_Y - 178, 'PERFECT THRUST!', '#86efac');
        soundSynth.playHit(true);
        waveIdx += 1;
        waveCd = 0.72;
      } else if (waveUnit.x > waveUnit.rangeMax && waveUnit.x <= waveUnit.rangeMax + 110) {
        // YELLOW — Early / solid deflect!
        waveUnit.resolved = true;
        formationHp = Math.max(0, formationHp - 3);
        shieldBraceAnim = 0.85;
        shakeTime = 0.08;
        shakeMag = 4;
        addSparks(WALL_X + 90, FLOOR_Y - 82, 14, '#ffe285', 220);
        addText(waveUnit.x, FLOOR_Y - 178, 'PARTIAL HIT', '#fde047');
        soundSynth.playShieldBlock();
        waveIdx += 1;
        waveCd = 0.72;
      } else {
        // RED — Too early!
        formationHp = Math.max(0, formationHp - 5);
        wallStagger = 0.45;
        addText(WALL_X + 40, FLOOR_Y - 180, 'TOO EARLY!', '#ff6b5c');
        soundSynth.playShieldBlock();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (showKeysRef.current) {
        if (e.code === 'Escape') setShowKeys(false);
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (phase === 'INTRO' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        advanceIntroRef.current();
        return;
      }
      if (phase === 'OUTRO' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        advanceOutroRef.current();
        return;
      }
      if (phase === 'DEFEAT_DEFENSE' && e.code === bindingsRef.current.restart) {
        retryDefenseRef.current();
        return;
      }
      if (phase === 'DEFEAT_COMBAT' && e.code === bindingsRef.current.restart) {
        retryCombatRef.current();
        return;
      }
      if (phase === 'DEFENSE' && (e.code === bindingsRef.current.attack || e.code === 'KeyF' || e.code === 'Space')) {
        if (!keys.has(e.code)) handleSpearWallInput();
      }
      if (!keys.has(e.code)) justPressed.add(e.code);
      keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onMouseDown = (e: MouseEvent) => {
      if (showKeysRef.current) return;
      if ((e.target as HTMLElement)?.closest('button, a')) return;
      const code = mouseButtonToCode(e.button);
      if (!code) return;
      if (phase === 'DEFENSE' && code === bindingsRef.current.attack) {
        handleSpearWallInput();
      }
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
      if (pAction === 'DODGE') return sampleDodgePose(Math.min(1, pTimer / Math.max(0.01, pDur)));
      if (pAction === 'HURT') return POSES.hurt;
      if (pAction === 'PARRY') return POSES.parry;
      if (pAction === 'BLOCK') return POSES.block;
      if (pAction === 'ATTACK_1' || pAction === 'ATTACK_2' || pAction === 'ATTACK_3') {
        const p = Math.min(1, pTimer / Math.max(0.01, pDur));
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

    let rafId = 0;
    let last = performance.now();
    let hudEmit = 0;

    const tick = (now: number) => {
      const rawDt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const dt = showKeysRef.current ? 0 : rawDt;
      elapsed += dt;

      if (bannerTimer > 0 && phase !== 'DEFEAT_DEFENSE' && phase !== 'DEFEAT_COMBAT') {
        bannerTimer -= dt;
        if (bannerTimer <= 0) banner = '';
      }
      if (dialogueTimer > 0 && phase !== 'INTRO' && phase !== 'OUTRO') {
        dialogueTimer -= dt;
        if (dialogueTimer <= 0) activeDialogue = null;
      }

      flashAlpha = Math.max(0, flashAlpha - rawDt * 2.2);
      shakeTime = Math.max(0, shakeTime - rawDt);
      spearThrustAnim = Math.max(0, spearThrustAnim - dt * 4.2);
      shieldBraceAnim = Math.max(0, shieldBraceAnim - dt * 3.0);
      wallStagger = Math.max(0, wallStagger - dt * 2.8);
      pSlashAlpha = Math.max(0, pSlashAlpha - dt * 4.5);

      if (hitStop > 0) {
        hitStop -= rawDt;
      } else if (dt > 0) {
        // ===== UPDATE PARTICLES / DEBRIS / TEXTS =====
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          sp.vy += (sp.gravity ?? 560) * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.life >= sp.maxLife) sparks.splice(i, 1);
        }
        for (let i = debris.length - 1; i >= 0; i--) {
          const db = debris[i];
          db.life += dt;
          db.vy += 980 * dt;
          db.x += db.vx * dt;
          db.y += db.vy * dt;
          db.rot += db.vrot * dt;
          if (db.y >= FLOOR_Y) {
            db.y = FLOOR_Y;
            db.vy *= -0.35;
            db.vx *= 0.65;
            db.vrot *= 0.5;
          }
          if (db.life >= db.maxLife) debris.splice(i, 1);
        }
        for (let i = texts.length - 1; i >= 0; i--) {
          texts[i].life += dt;
          texts[i].y -= 44 * dt;
          if (texts[i].life >= texts[i].maxLife) texts.splice(i, 1);
        }
        if (droppedSpear.active) {
          droppedSpear.vy += 1200 * dt;
          droppedSpear.x += droppedSpear.vx * dt;
          droppedSpear.y += droppedSpear.vy * dt;
          droppedSpear.rot += droppedSpear.vrot * dt;
          if (droppedSpear.y >= FLOOR_Y - 4) {
            droppedSpear.y = FLOOR_Y - 4;
            droppedSpear.vy *= -0.25;
            droppedSpear.vx *= 0.55;
            droppedSpear.vrot *= 0.4;
          }
        }

        // ===== SCENE 2: SPEAR-WALL DEFENCE =====
        if (phase === 'DEFENSE') {
          const b = bindingsRef.current;
          if (isBindingHeld(b.block, keys, mouseButtons)) {
            shieldBraceAnim = Math.max(shieldBraceAnim, 0.72);
          }
          justPressed.clear();
          justPressedMouse.clear();

          if (!waveUnit) {
            if (waveIdx >= DEFENSE_WAVE_ORDER.length) {
              startFireballPhase();
            } else {
              waveCd -= dt;
              if (waveCd <= 0) spawnWaveUnit();
            }
          } else {
            if (!waveUnit.resolved) {
              waveUnit.x -= waveUnit.speed * dt;
              const distNorm = Math.max(0, Math.min(1, (1080 - waveUnit.x) / (1080 - WALL_X - 45)));
              timingNorm = distNorm;
              if (waveUnit.x >= waveUnit.rangeMin && waveUnit.x <= waveUnit.rangeMax) {
                timingZone = 'green';
              } else if (waveUnit.x > waveUnit.rangeMax && waveUnit.x <= waveUnit.rangeMax + 115) {
                timingZone = 'yellow';
              } else {
                timingZone = 'red';
              }

              // Demon hits the shield wall!
              if (waveUnit.x <= WALL_X + 68) {
                waveUnit.resolved = true;
                const bracing = isBindingHeld(b.block, keys, mouseButtons);
                const actualDmg = bracing ? Math.round(waveUnit.dmg * 0.55) : waveUnit.dmg;
                formationHp = Math.max(0, formationHp - actualDmg);
                wallStagger = bracing ? 0.55 : 1.0;
                shakeTime = 0.2;
                shakeMag = bracing ? 6 : 11;
                addSparks(WALL_X + 64, FLOOR_Y - 76, 18, bracing ? '#93c5fd' : '#ff6b3d');
                addWoodDebris(WALL_X + 60, FLOOR_Y - 70, 5);
                addText(
                  WALL_X + 40,
                  FLOOR_Y - 178,
                  bracing ? `BRACED! -${actualDmg}%` : `WALL HIT! -${actualDmg}%`,
                  bracing ? '#93c5fd' : '#ff5a36'
                );
                soundSynth.playStaffHit();
                waveIdx += 1;
                waveCd = 0.78;

                if (formationHp <= 0) {
                  phase = 'DEFEAT_DEFENSE';
                  setBanner('THE WALL BROKE — STAND AGAIN', 999);
                  soundSynth.playTempleBell();
                }
              }
            } else {
              // Brief knockback exit
              waveUnit.x += 480 * dt;
              timingZone = 'none';
              if (waveUnit.x > 1180) {
                waveUnit = null;
              }
            }
          }
        }

        // ===== SCENE 3: THE ASHEN KEEPER DESTROYS THE FORMATION =====
        if (phase === 'FIREBALL') {
          fbTimer += dt;
          if (fbTimer < 1.5) {
            fbCastCharge = Math.min(1, fbTimer / 1.45);
            if (Math.random() < 0.45) {
              addSparks(KEEPER_X + 42, KEEPER_Y - 120, 1, '#ff9836', 110);
            }
          } else if (!fbImpacted) {
            if (!fbActive) {
              fbActive = true;
              fbX = KEEPER_X + 20;
              fbY = KEEPER_Y - 126;
              soundSynth.playBossSlam();
            }
            const t = Math.min(1, (fbTimer - 1.5) / 0.72);
            fbX = (KEEPER_X + 20) + (WALL_X + 30 - (KEEPER_X + 20)) * t;
            fbY = (KEEPER_Y - 126) + (FLOOR_Y - 56 - (KEEPER_Y - 126)) * t - Math.sin(t * Math.PI) * 58;
            addSparks(fbX + 18, fbY, 3, '#ff7b39', 140);

            if (t >= 1) {
              fbImpacted = true;
              fbActive = false;
              fbCastCharge = 0;
              wallBroken = true;
              wallSoldiersFallen = true;
              flashAlpha = 0.92;
              hitStop = 0.08;
              shakeTime = 0.65;
              shakeMag = 20;
              addSparks(WALL_X + 20, FLOOR_Y - 60, 56, '#ff9a3c', 520);
              addSparks(WALL_X + 20, FLOOR_Y - 60, 32, '#fff5c8', 380);
              addWoodDebris(WALL_X + 20, FLOOR_Y - 82, 26);
              droppedSpear = {
                active: true,
                x: WALL_X - 18,
                y: FLOOR_Y - 96,
                vx: -230,
                vy: -360,
                rot: 0.4,
                vrot: -9.5,
              };
              fireZones = [
                { x: WALL_X + 15, w: 112 },
                { x: WALL_X + 155, w: 72 },
              ];
              showDialogue(
                {
                  speaker: 'trainer',
                  name: 'Veteran Trainer',
                  text: 'The formation is broken! Fall back! Fight in smaller groups!',
                },
                3.4
              );
              setBanner('FORMATION DESTROYED — FIGHT!', 2.2);
              soundSynth.playBossSlam();
            }
          } else if (fbTimer > 3.65) {
            startCombatPhase(0);
          }
        }

        // ===== INDIVIDUAL COMBAT (Strictly 1 active enemy at a time) =====
        if (phase === 'COMBAT') {
          dodgeCd = Math.max(0, dodgeCd - dt);
          pInvuln = Math.max(0, pInvuln - dt);
          guardBrokenTimer = Math.max(0, guardBrokenTimer - dt);
          if (comboTimer > 0) {
            comboTimer -= dt;
            if (comboTimer <= 0) combo = 0;
          }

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

          // Player update (weak, mortal fighter — chipped sword deals modest dmg, relies on guard/dodge!)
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
              pvx = moveDir * 320;
              stamina = Math.min(100, stamina + 38 * dt);
              defense = Math.min(100, defense + 16 * dt);
              if (wantJump && pGrounded) {
                pvy = -655;
                pGrounded = false;
              }
              pAction = !pGrounded ? 'JUMP' : moveDir !== 0 ? 'RUN' : 'IDLE';
            }
          } else {
            pTimer += dt;
            if (pAction === 'ATTACK_1' || pAction === 'ATTACK_2' || pAction === 'ATTACK_3') {
              const p = pTimer / Math.max(0.01, pDur);
              if (wantAttack && p > 0.3 && pAction !== 'ATTACK_3') pQueued = true;
              if (wantDodge && p > 0.56) {
                startPlayerDodge();
              } else {
                pvx *= 0.9;
                if (p >= 0.28 && p < 0.56 && !pHitDone && enemy && enemy.state !== 'DEAD') {
                  const reachX = px + pFacing * 96;
                  if (Math.abs(reachX - enemy.x) < (enemy.type === 'guard' ? 124 : 108) && Math.abs(py - enemy.y) < 95) {
                    pHitDone = true;
                    // Modest mortal sword damage (heavier armor on Guard/Spearman!)
                    const baseDmg = pAction === 'ATTACK_3' ? 28 : 16;
                    const armorMult = enemy.type === 'guard' ? 0.78 : enemy.type === 'spearman' ? 0.88 : 1.0;
                    const dmg = Math.max(10, Math.round(baseDmg * armorMult));
                    enemy.hp = Math.max(0, enemy.hp - dmg);
                    enemy.flash = 0.14;
                    enemy.vx = pFacing * (enemy.type === 'guard' ? 75 : 160);
                    combo += 1;
                    comboTimer = 1.6;
                    hitStop = pAction === 'ATTACK_3' ? 0.048 : 0.03;
                    shakeTime = 0.1;
                    shakeMag = pAction === 'ATTACK_3' ? 7.5 : 4;
                    addSparks(enemy.x, enemy.y - 88, 14, '#f5d076');
                    addText(enemy.x, enemy.y - 160, `-${dmg}`, pAction === 'ATTACK_3' ? '#ffe082' : '#fff3d4');
                    soundSynth.playHit(pAction === 'ATTACK_3');

                    if (enemy.state !== 'WINDUP' && enemy.state !== 'ATTACK' && enemy.type !== 'guard') {
                      enemy.state = 'HURT';
                      enemy.timer = 0;
                      enemy.dur = 0.22;
                    }

                    // Trigger scripted Recruit B assist once during Fight 4 (Demon Guard <= 60% HP)
                    if (
                      enemy.type === 'guard' &&
                      !enemy.assistTriggered &&
                      enemy.hp > 0 &&
                      enemy.hp <= enemy.maxHp * 0.6
                    ) {
                      enemy.assistTriggered = true;
                      assistState = { active: true, x: Math.max(LEFT_WALL, px - 220), phase: 'IN', timer: 0, hitDone: false };
                      showDialogue(
                        {
                          speaker: 'recruitB',
                          name: 'Recruit B',
                          text: 'On your flank! Hit him while he is staggered!',
                        },
                        2.8
                      );
                    }

                    if (enemy.hp <= 0) {
                      enemy.state = 'DEAD';
                      enemy.timer = 0;
                      clearedCount = Math.max(clearedCount, encounterIdx + 1);
                      addSparks(enemy.x, enemy.y - 76, 30, '#ff8a4c', 360);
                      addText(enemy.x, enemy.y - 172, 'DEFEATED!', '#f5d076');
                      soundSynth.playAwakeningBurst();
                      pHp = Math.min(pMaxHp, pHp + 1); // Small breather recovery between fights
                      defense = 100;
                      stamina = 100;
                      transitionTimer = 1.65;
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
              if (pTimer >= pDur) {
                pAction = 'IDLE';
                pvx *= 0.45;
              }
            } else if (pAction === 'PARRY' || pAction === 'HURT') {
              pvx *= 0.88;
              if (pTimer >= pDur) pAction = 'IDLE';
            }
          }

          // Recruit B scripted assist animation (never replaces protagonist!)
          if (assistState.active && enemy && enemy.state !== 'DEAD') {
            assistState.timer += dt;
            if (assistState.phase === 'IN') {
              const targetX = enemy.x - 115;
              assistState.x += Math.sign(targetX - assistState.x) * 520 * dt;
              if (Math.abs(targetX - assistState.x) < 28) {
                assistState.phase = 'STRIKE';
                assistState.timer = 0;
              }
            } else if (assistState.phase === 'STRIKE') {
              if (assistState.timer > 0.22 && !assistState.hitDone) {
                assistState.hitDone = true;
                enemy.hp = Math.max(15, enemy.hp - 36);
                enemy.state = 'STAGGER';
                enemy.timer = 0;
                enemy.dur = 1.35;
                enemy.vx = 180;
                enemy.flash = 0.25;
                hitStop = 0.06;
                shakeTime = 0.2;
                shakeMag = 11;
                addSparks(enemy.x - 20, enemy.y - 86, 26, '#f5d076', 360);
                addText(enemy.x, enemy.y - 180, 'ASSIST! -36', '#fde047');
                soundSynth.playBossSlam();
              }
              if (assistState.timer > 0.6) {
                assistState.phase = 'OUT';
                assistState.timer = 0;
              }
            } else {
              assistState.x -= 480 * dt;
              if (assistState.x < -120) assistState.active = false;
            }
          }

          // Active Enemy AI (strictly 1 enemy at a time)
          if (enemy) {
            enemy.flash = Math.max(0, enemy.flash - dt);
            if (enemy.state === 'DEAD') {
              enemy.timer += dt;
              transitionTimer -= dt;
              if (transitionTimer <= 0) {
                if (encounterIdx + 1 >= ENCOUNTERS.length) {
                  startOutroPhase();
                } else {
                  encounterIdx += 1;
                  spawnEncounter(encounterIdx);
                }
              }
            } else {
              const dist = px - enemy.x;
              const absDist = Math.abs(dist);

              if (enemy.state === 'ENTER') {
                enemy.facing = -1;
                enemy.vx = -220;
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur || enemy.x < 940) {
                  enemy.state = 'CHASE';
                }
              } else if (enemy.state === 'CHASE' || enemy.state === 'IDLE') {
                enemy.facing = dist >= 0 ? 1 : -1;
                enemy.decisionCd -= dt;
                const desiredDist =
                  enemy.type === 'archer' ? 370 : enemy.type === 'spearman' ? 165 : enemy.type === 'guard' ? 135 : 95;

                if (enemy.type === 'archer' && absDist < 220) {
                  enemy.vx = -enemy.facing * 145;
                  enemy.state = 'CHASE';
                } else if (absDist > desiredDist + 18) {
                  enemy.vx = enemy.facing * enemy.speed;
                  enemy.state = 'CHASE';
                } else {
                  enemy.vx *= 0.8;
                  enemy.state = 'IDLE';
                }

                if (enemy.decisionCd <= 0) {
                  if (enemy.type === 'archer') {
                    enemy.state = 'AIM';
                    enemy.timer = 0;
                    enemy.dur = 1.05;
                    enemy.attackKind = 'ARROW';
                    arrows.push({
                      x: enemy.x + enemy.facing * 24,
                      y: enemy.y - 98,
                      vx: 0,
                      vy: 0,
                      targetX: Math.max(LEFT_WALL + 40, Math.min(RIGHT_WALL - 40, px)),
                      warnTimer: 0,
                      warnMax: 0.95,
                      launched: false,
                      hit: false,
                    });
                    soundSynth.playBossTelegraph();
                  } else if (enemy.type === 'guard' && absDist < 200) {
                    enemy.state = 'WINDUP';
                    enemy.timer = 0;
                    enemy.dur = 0.72;
                    enemy.hitDone = false;
                    enemy.attackKind = 'SLAM';
                    soundSynth.playBossTelegraph();
                  } else if (enemy.type === 'spearman' && absDist < 245) {
                    enemy.state = 'WINDUP';
                    enemy.timer = 0;
                    enemy.dur = 0.56;
                    enemy.hitDone = false;
                    enemy.attackKind = 'THRUST';
                    soundSynth.playBossTelegraph();
                  } else if ((enemy.type === 'scout' || enemy.type === 'alpha_scout') && absDist < 180) {
                    enemy.state = 'WINDUP';
                    enemy.timer = 0;
                    enemy.dur = enemy.type === 'alpha_scout' ? 0.36 : 0.46;
                    enemy.hitDone = false;
                    enemy.attackKind = 'SLASH';
                    soundSynth.playBossTelegraph();
                  }
                }
              } else if (enemy.state === 'AIM') {
                enemy.vx *= 0.82;
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur) {
                  enemy.state = 'RECOVER';
                  enemy.timer = 0;
                  enemy.dur = 1.2;
                }
              } else if (enemy.state === 'WINDUP') {
                enemy.vx *= 0.8;
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur) {
                  enemy.state = 'ATTACK';
                  enemy.timer = 0;
                  enemy.dur = enemy.attackKind === 'SLAM' ? 0.38 : 0.28;
                  enemy.vx = enemy.facing * (enemy.attackKind === 'THRUST' ? 390 : enemy.attackKind === 'SLAM' ? 140 : 280);
                  soundSynth.playSlash();
                }
              } else if (enemy.state === 'ATTACK') {
                enemy.vx *= 0.88;
                enemy.timer += dt;
                const hitRange = enemy.attackKind === 'THRUST' ? 168 : enemy.attackKind === 'SLAM' ? 158 : 112;
                if (!enemy.hitDone && enemy.timer >= 0.06 && Math.abs(px - (enemy.x + enemy.facing * 45)) < hitRange && Math.abs(py - enemy.y) < 88) {
                  enemy.hitDone = true;
                  const isSlam = enemy.attackKind === 'SLAM';
                  if (pAction === 'DODGE') {
                    addText(px, py - 150, 'EVADED!', '#7dd3fc');
                    addSparks(px, py - 74, 12, '#7dd3fc');
                  } else if (isBlocking) {
                    const perfect = !isSlam && elapsed - blockStart <= 0.24;
                    if (perfect) {
                      pAction = 'PARRY';
                      pTimer = 0;
                      pDur = 0.26;
                      enemy.state = 'STAGGER';
                      enemy.timer = 0;
                      enemy.dur = 1.2;
                      enemy.vx = -enemy.facing * 200;
                      defense = Math.min(100, defense + 30);
                      hitStop = 0.065;
                      shakeTime = 0.14;
                      shakeMag = 8;
                      addSparks(px + pFacing * 34, py - 88, 24, '#fff2b5');
                      addText(px, py - 160, 'PARRY!', '#ffe07d');
                      soundSynth.playHealComplete();
                    } else {
                      const drain = isSlam ? 58 : enemy.attackKind === 'THRUST' ? 36 : 26;
                      defense = Math.max(0, defense - drain);
                      if (defense <= 0) {
                        guardBrokenTimer = 0.8;
                        isBlocking = false;
                        defense = 100;
                        damagePlayer(isSlam ? 2 : 1, enemy.facing, isSlam ? 420 : 310, isSlam ? 'GUARD SHATTERED!' : 'GUARD BROKEN!');
                      } else {
                        pvx = enemy.facing * (isSlam ? 310 : 190);
                        addSparks(px + pFacing * 30, py - 84, 12, '#93c5fd');
                        addText(px, py - 148, `BLOCKED -${drain}`, '#93c5fd');
                        soundSynth.playShieldBlock();
                      }
                    }
                  } else {
                    if (isSlam) {
                      addSparks(enemy.x + enemy.facing * 70, FLOOR_Y - 8, 28, '#ff7b39', 360);
                      soundSynth.playBossSlam();
                    }
                    damagePlayer(isSlam ? 2 : 1, enemy.facing, isSlam ? 440 : 290, isSlam ? 'SLAMMED!' : 'HIT!');
                  }
                }
                if (enemy.timer >= enemy.dur) {
                  enemy.state = 'RECOVER';
                  enemy.timer = 0;
                  enemy.dur = enemy.attackKind === 'SLAM' ? 0.95 : enemy.type === 'spearman' ? 0.65 : 0.48;
                }
              } else if (enemy.state === 'RECOVER' || enemy.state === 'HURT' || enemy.state === 'STAGGER') {
                enemy.vx *= 0.86;
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur) {
                  enemy.state = 'CHASE';
                  enemy.decisionCd = enemy.type === 'alpha_scout' ? 0.35 : 0.58;
                }
              }

              enemy.x = Math.max(LEFT_WALL + 40, Math.min(RIGHT_WALL - 20, enemy.x + enemy.vx * dt));
            }
          }

          // Flaming arrows with clear ground warning circle before landing!
          for (let i = arrows.length - 1; i >= 0; i--) {
            const ar = arrows[i];
            if (!ar.launched) {
              ar.warnTimer += dt;
              if (ar.warnTimer >= ar.warnMax) {
                ar.launched = true;
                ar.x = ar.targetX + 180;
                ar.y = -40;
                ar.vx = -290;
                ar.vy = 980;
                soundSynth.playSlash();
              }
            } else {
              ar.x += ar.vx * dt;
              ar.y += ar.vy * dt;
              if (!ar.hit && Math.abs(ar.x - px) < 42 && ar.y >= py - 115 && ar.y <= py + 10) {
                ar.hit = true;
                if (pAction === 'DODGE') {
                  addText(px, py - 148, 'DODGED ARROW!', '#7dd3fc');
                } else if (isBlocking) {
                  defense = Math.max(0, defense - 24);
                  addText(px, py - 148, 'BLOCKED ARROW', '#93c5fd');
                  soundSynth.playShieldBlock();
                } else {
                  damagePlayer(1, -1, 240, 'STRUCK!');
                }
                addSparks(ar.x, ar.y, 16, '#ff8a4c');
                arrows.splice(i, 1);
                continue;
              }
              if (ar.y >= FLOOR_Y) {
                addSparks(ar.x, FLOOR_Y, 14, '#ff7b39', 220);
                arrows.splice(i, 1);
              }
            }
          }

          // Player physics
          px = Math.max(LEFT_WALL, Math.min(RIGHT_WALL - 30, px + pvx * dt));
          if (!pGrounded) {
            pvy += 1760 * dt;
            py += pvy * dt;
            if (py >= FLOOR_Y) {
              py = FLOOR_Y;
              pvy = 0;
              pGrounded = true;
            }
          }
        }

        // ===== OUTRO =====
        if (phase === 'OUTRO') {
          outroTimer += dt;
          retreatShift = Math.min(260, outroTimer * 68);
        }
      }

      // ===== FULL-VIEWPORT RESPONSIVE RENDER =====
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 0, viewW, viewH);

      const coverScale = Math.max(viewW / CANVAS_W, viewH / CANVAS_H);
      const worldScale = Math.min(coverScale, viewW / 1080, viewH / 540);
      const worldW = CANVAS_W * worldScale;
      const worldH = CANVAS_H * worldScale;
      const floorRatio = viewW < viewH ? 0.73 : 0.855;
      const worldOffsetX = (viewW - worldW) * 0.5;
      const worldOffsetY =
        worldH >= viewH
          ? Math.min(0, Math.max(viewH - worldH, viewH * floorRatio - FLOOR_Y * worldScale))
          : viewH * floorRatio - FLOOR_Y * worldScale;

      const sx = shakeTime > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;
      const sy = shakeTime > 0 ? (Math.random() * 2 - 1) * shakeMag : 0;

      // Full-bleed backdrop for extreme aspect ratios
      if (arenaBg.complete && arenaBg.naturalWidth > 0) {
        const bgAspect = arenaBg.naturalWidth / arenaBg.naturalHeight;
        let bgW = viewW;
        let bgH = viewW / bgAspect;
        if (bgH < viewH) {
          bgH = viewH;
          bgW = viewH * bgAspect;
        }
        ctx.drawImage(arenaBg, (viewW - bgW) * 0.5, (viewH - bgH) * 0.5, bgW, bgH);
        if (worldOffsetX > 1 || worldOffsetY > 1 || worldOffsetY + worldH < viewH - 1) {
          ctx.fillStyle = 'rgba(9, 11, 16, 0.55)';
          ctx.fillRect(0, 0, viewW, viewH);
        }
      }

      ctx.save();
      ctx.translate(worldOffsetX + sx * worldScale, worldOffsetY + sy * worldScale);
      ctx.scale(worldScale, worldScale);

      // Arena artwork + warm-ember battle atmosphere tint
      if (arenaBg.complete && arenaBg.naturalWidth > 0) {
        ctx.drawImage(arenaBg, 0, 0, CANVAS_W, CANVAS_H);
      } else {
        ctx.fillStyle = '#1b1412';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
      ctx.fillStyle = 'rgba(42, 14, 10, 0.24)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Distant siege fire sky haze behind fortress wall
      const skyGlow = ctx.createRadialGradient(KEEPER_X, KEEPER_Y - 120, 40, KEEPER_X, KEEPER_Y - 80, 420);
      skyGlow.addColorStop(0, `rgba(255, 112, 38, ${0.26 + fbCastCharge * 0.42})`);
      skyGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = skyGlow;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Distant marching demon army silhouettes (retreat in Outro!)
      ctx.save();
      ctx.fillStyle = 'rgba(18, 12, 16, 0.72)';
      const armyShift = phase === 'OUTRO' ? retreatShift : Math.sin(elapsed * 2) * 3;
      for (let i = 0; i < 8; i++) {
        const ax = 820 + i * 54 + armyShift;
        const ay = 472 + (i % 2) * 6;
        ctx.beginPath();
        ctx.arc(ax, ay - 26, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(ax - 5, ay - 20, 10, 22);
        // Tiny spear silhouette
        ctx.fillRect(ax + 6, ay - 42, 2, 38);
      }
      ctx.restore();

      // ===== DEMON I — THE ASHEN KEEPER (STRICTLY BACKGROUND, NO BOSS BAR!) =====
      renderAshenKeeper({
        ctx,
        x: KEEPER_X,
        y: KEEPER_Y,
        scale: 0.72,
        time: elapsed,
        castCharge: fbCastCharge,
      });

      // Burning battlefield ground fires left after Scene 3 fireball!
      for (const fz of fireZones) {
        for (let k = 0; k < 5; k++) {
          const fx = fz.x + (k / 4) * fz.w;
          const fh = 22 + Math.sin(elapsed * 12 + k * 2) * 9;
          const fg = ctx.createRadialGradient(fx, FLOOR_Y - fh * 0.35, 3, fx, FLOOR_Y - fh * 0.35, fh * 1.1);
          fg.addColorStop(0, 'rgba(255, 240, 160, 0.9)');
          fg.addColorStop(0.5, 'rgba(255, 118, 38, 0.7)');
          fg.addColorStop(1, 'rgba(180, 32, 18, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(fx, FLOOR_Y - fh * 0.35, fh * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ===== SCENE 1, 2 & PRE-IMPACT SCENE 3: SHIELD-WALL FORMATION =====
      if (!wallBroken) {
        // Veteran Trainer commanding from left flank behind the wall
        renderTrainerRig({
          ctx,
          x: 205,
          y: FLOOR_Y,
          facing: 1,
          pose: TRAINER_POSES.idle,
          headImg: tHead,
          time: elapsed,
        });

        // 6 defenders shoulder-to-shoulder (Tether stands INSIDE the line, nervous!)
        const stag = wallStagger * 0.85;
        const slots: Array<{ x: number; kind: 'recruitB' | 'royal' | 'tether' | 'recruitA' }> = [
          { x: 292, kind: 'recruitB' },
          { x: 334, kind: 'royal' },
          { x: 376, kind: 'tether' },
          { x: 416, kind: 'recruitA' },
          { x: 454, kind: 'royal' },
        ];
        slots.forEach((s) => {
          if (s.kind === 'tether') {
            renderCombatRig({
              ctx,
              x: s.x - stag * 16,
              y: FLOOR_Y,
              facing: 1,
              pose: POSES.block,
              mode: 'mortal',
              headImg: pHead,
              time: elapsed,
              isBlocking: shieldBraceAnim > 0.35,
            });
            // Tether's wall spear & large sun-emblem shield integrated with the formation
            renderAllySoldier({
              ctx,
              x: s.x + 2 - stag * 16,
              y: FLOOR_Y,
              facing: 1,
              variant: 'royal',
              time: elapsed,
              spearMode: true,
              spearThrust: spearThrustAnim,
              shieldBrace: shieldBraceAnim,
              stagger: stag,
              alpha: 0.0, // Keep Tether visible cleanly, only draw shield overlay below
            });
            drawSunOvalShield(ctx, s.x + 24 - stag * 16, FLOOR_Y - 64, 0.96, shieldBraceAnim);
          } else {
            renderAllySoldier({
              ctx,
              x: s.x - stag * 16,
              y: FLOOR_Y,
              facing: 1,
              variant: s.kind,
              time: elapsed,
              spearMode: true,
              spearThrust: spearThrustAnim,
              shieldBrace: shieldBraceAnim,
              stagger: stag,
            });
          }
        });

        // Draw Tether's wall spear visibly extending through the overlapping shields!
        ctx.save();
        ctx.strokeStyle = '#6f4b2e';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(356 - stag * 16 + spearThrustAnim * 58, FLOOR_Y - 78);
        ctx.lineTo(486 - stag * 16 + spearThrustAnim * 58, FLOOR_Y - 78);
        ctx.stroke();
        ctx.fillStyle = spearThrustAnim > 0.25 ? '#fff7d6' : '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(486 - stag * 16 + spearThrustAnim * 58, FLOOR_Y - 85);
        ctx.lineTo(516 - stag * 16 + spearThrustAnim * 58, FLOOR_Y - 78);
        ctx.lineTo(486 - stag * 16 + spearThrustAnim * 58, FLOOR_Y - 71);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (phase === 'FIREBALL') {
        // Post-impact: broken shields & fallen soldiers + dropped spear tumbling!
        drawSunOvalShield(ctx, WALL_X - 42, FLOOR_Y - 12, 0.72, 0, true);
        drawSunOvalShield(ctx, WALL_X + 78, FLOOR_Y - 10, 0.65, 0, true);
        renderAllySoldier({
          ctx,
          x: 245,
          y: FLOOR_Y,
          facing: 1,
          variant: 'recruitB',
          time: elapsed,
          kneeling: true,
          showShield: false,
        });
        renderAllySoldier({
          ctx,
          x: 315,
          y: FLOOR_Y,
          facing: 1,
          variant: 'recruitA',
          time: elapsed,
          kneeling: true,
          showShield: false,
        });
        renderTrainerRig({
          ctx,
          x: 165,
          y: FLOOR_Y,
          facing: 1,
          pose: TRAINER_POSES.stagger,
          headImg: tHead,
          time: elapsed,
        });
        renderCombatRig({
          ctx,
          x: 280,
          y: FLOOR_Y,
          facing: 1,
          pose: POSES.hurt,
          mode: 'mortal',
          headImg: pHead,
          time: elapsed,
        });
      }

      if (droppedSpear.active) {
        ctx.save();
        ctx.translate(droppedSpear.x, droppedSpear.y);
        ctx.rotate(droppedSpear.rot);
        ctx.fillStyle = '#6f4b2e';
        ctx.fillRect(-58, -3, 116, 6);
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(58, -6);
        ctx.lineTo(80, 0);
        ctx.lineTo(58, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Approaching Defense Wave Unit + world timing marker
      if (phase === 'DEFENSE' && waveUnit) {
        renderDemonUnit({
          ctx,
          type: waveUnit.type,
          x: waveUnit.x,
          y: FLOOR_Y,
          facing: -1,
          pose: waveUnit.resolved ? 'hurt' : 'run',
          poseProg: 0,
          time: elapsed,
          telegraph: waveUnit.x < waveUnit.rangeMax + 80 ? 'SLASH' : '',
        });

        // Ground green zone highlight at ideal spear thrust range
        if (!waveUnit.resolved) {
          ctx.save();
          ctx.strokeStyle =
            timingZone === 'green'
              ? '#4ade80'
              : timingZone === 'yellow'
              ? '#facc15'
              : 'rgba(248,113,113,0.65)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse((waveUnit.rangeMin + waveUnit.rangeMax) * 0.5, FLOOR_Y + 2, 62, 11, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Traveling Ashen Keeper Fireball Projectile!
      if (fbActive) {
        ctx.save();
        ctx.shadowColor = '#ff5a24';
        ctx.shadowBlur = 46;
        const grad = ctx.createRadialGradient(fbX, fbY, 8, fbX, fbY, 64);
        grad.addColorStop(0, '#fffce0');
        grad.addColorStop(0.35, '#ffae3d');
        grad.addColorStop(0.72, '#ff481e');
        grad.addColorStop(1, 'rgba(180,20,10,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fbX, fbY, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ===== SCENE 4: INDIVIDUAL COMBAT & OUTRO =====
      if (phase === 'COMBAT' || phase === 'DEFEAT_COMBAT' || phase === 'OUTRO') {
        // Broken shield remnants on ground
        if (wallSoldiersFallen) {
          drawSunOvalShield(ctx, WALL_X - 58, FLOOR_Y - 12, 0.58, 0, true);
        }

        // Outro: Recruit A, Recruit B, and Trainer regroup cleanly with Tether
        if (phase === 'OUTRO') {
          const rx = Math.min(340, 140 + outroTimer * 85);
          renderTrainerRig({
            ctx,
            x: rx - 150,
            y: FLOOR_Y,
            facing: 1,
            pose: TRAINER_POSES.idle,
            headImg: tHead,
            time: elapsed,
          });
          renderAllySoldier({
            ctx,
            x: rx - 70,
            y: FLOOR_Y,
            facing: 1,
            variant: 'recruitB',
            time: elapsed,
            walk: rx < 340,
            showShield: true,
          });
          renderAllySoldier({
            ctx,
            x: rx + 120,
            y: FLOOR_Y,
            facing: -1,
            variant: 'recruitA',
            time: elapsed,
            walk: rx < 340,
            showShield: true,
          });
          renderCombatRig({
            ctx,
            x: Math.max(360, px),
            y: FLOOR_Y,
            facing: 1,
            pose: POSES.idle,
            mode: 'mortal',
            headImg: pHead,
            time: elapsed,
          });
        } else {
          // Recruit B scripted flank assist during Fight 4 (Demon Guard)
          if (assistState.active) {
            renderAllySoldier({
              ctx,
              x: assistState.x,
              y: FLOOR_Y,
              facing: assistState.phase === 'OUT' ? -1 : 1,
              variant: 'recruitB',
              time: elapsed,
              walk: assistState.phase !== 'STRIKE',
              hammerSwing: assistState.phase === 'STRIKE' ? Math.min(1, assistState.timer / 0.35) : 0,
              showShield: false,
            });
          }

          // Active single demon enemy
          if (enemy) {
            const dPose: DemonPoseKind =
              enemy.state === 'DEAD' || enemy.state === 'HURT'
                ? 'hurt'
                : enemy.state === 'STAGGER'
                ? 'stagger'
                : enemy.state === 'AIM'
                ? 'aim'
                : enemy.state === 'WINDUP'
                ? enemy.attackKind === 'SLAM'
                  ? 'slam_windup'
                  : 'windup'
                : enemy.state === 'ATTACK'
                ? enemy.attackKind === 'SLAM'
                  ? 'slam_active'
                  : 'attack'
                : enemy.state === 'ENTER' || enemy.state === 'CHASE'
                ? 'run'
                : 'idle';

            renderDemonUnit({
              ctx,
              type: enemy.type,
              x: enemy.x,
              y: enemy.y,
              facing: enemy.facing,
              pose: dPose,
              poseProg: Math.min(1, enemy.timer / Math.max(0.01, enemy.dur)),
              time: elapsed,
              alpha: enemy.state === 'DEAD' ? Math.max(0, 1 - enemy.timer / 1.1) : 1,
              telegraph:
                enemy.state === 'WINDUP' || enemy.state === 'AIM'
                  ? (enemy.attackKind as '' | 'SLASH' | 'THRUST' | 'ARROW' | 'SLAM')
                  : '',
              flash: enemy.flash,
            });

            // Diegetic telegraph cues
            if (enemy.state === 'WINDUP' && enemy.attackKind === 'SLAM') {
              ctx.save();
              ctx.font = '700 15px "Cinzel", Georgia, serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#ff6b5c';
              ctx.fillText('! HEAVY SLAM — DODGE !', enemy.x, enemy.y - 195);
              ctx.restore();
            } else if (enemy.state === 'WINDUP' && enemy.attackKind === 'THRUST') {
              ctx.save();
              ctx.strokeStyle = 'rgba(125,211,252,0.75)';
              ctx.lineWidth = 3;
              ctx.setLineDash([12, 8]);
              ctx.beginPath();
              ctx.moveTo(enemy.x + enemy.facing * 30, enemy.y - 82);
              ctx.lineTo(enemy.x + enemy.facing * 200, enemy.y - 82);
              ctx.stroke();
              ctx.restore();
            }
          }

          // Arrow warning ground circles & flying flaming arrows
          for (const ar of arrows) {
            if (!ar.launched) {
              const p = Math.min(1, ar.warnTimer / ar.warnMax);
              ctx.save();
              ctx.strokeStyle = `rgba(255, 78, 42, ${0.4 + p * 0.6})`;
              ctx.fillStyle = `rgba(255, 78, 42, ${0.08 + p * 0.22})`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(ar.targetX, FLOOR_Y + 2, 46, 11, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.font = '700 12px "Cinzel", Georgia, serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#ff9d7c';
              ctx.fillText('DODGE!', ar.targetX, FLOOR_Y - 18);
              ctx.restore();
            } else {
              ctx.save();
              ctx.translate(ar.x, ar.y);
              ctx.rotate(Math.atan2(ar.vy, ar.vx));
              ctx.shadowColor = '#ff7b39';
              ctx.shadowBlur = 16;
              ctx.strokeStyle = '#ffae3d';
              ctx.lineWidth = 3.5;
              ctx.beginPath();
              ctx.moveTo(-26, 0);
              ctx.lineTo(14, 0);
              ctx.stroke();
              ctx.fillStyle = '#fff5c8';
              ctx.beginPath();
              ctx.moveTo(10, -5);
              ctx.lineTo(24, 0);
              ctx.lineTo(10, 5);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }

          // Render playable Protagonist (Tether)
          renderCombatRig({
            ctx,
            x: px,
            y: py,
            facing: pFacing,
            pose: getPlayerPose(),
            mode: 'mortal',
            headImg: pHead,
            time: elapsed,
            alpha: pInvuln > 0 && Math.sin(elapsed * 40) < 0 ? 0.5 : 1,
            isBlocking,
            isParry: pAction === 'PARRY',
            isIframe: pAction === 'DODGE',
          });

          if (pSlashAlpha > 0.04) {
            ctx.save();
            ctx.translate(px, py);
            ctx.scale(pFacing, 1);
            ctx.globalAlpha = pSlashAlpha;
            ctx.strokeStyle = '#f8fafc';
            ctx.shadowColor = '#f5d076';
            ctx.shadowBlur = 12;
            ctx.lineWidth = pSlashKind === 'atk3' ? 16 : 11;
            ctx.lineCap = 'round';
            ctx.beginPath();
            if (pSlashKind === 'atk1') ctx.arc(16, -92, 104, -1.0, 0.35);
            else if (pSlashKind === 'atk2') ctx.arc(18, -94, 106, 0.85, -1.25, true);
            else ctx.arc(24, -90, 120, -1.8, 0.55);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Sparks, debris, floating combat text
      for (const sp of sparks) {
        const a = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const db of debris) {
        const a = Math.max(0, 1 - db.life / db.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(db.x, db.y);
        ctx.rotate(db.rot);
        ctx.fillStyle = db.color;
        ctx.fillRect(-db.w * 0.5, -db.h * 0.5, db.w, db.h);
        ctx.restore();
      }
      ctx.font = '700 20px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      for (const ft of texts) {
        const a = Math.max(0, 1 - ft.life / ft.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#090b10';
        ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // White-gold fireball explosion screen flash
      if (flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(255, 224, 155, ${flashAlpha})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      hudEmit += rawDt;
      if (hudEmit > 0.055) {
        hudEmit = 0;
        setUi({
          phase,
          introIdx,
          outroIdx,
          dialogue: activeDialogue,
          objective,
          banner,
          formationHp: Math.round(formationHp),
          waveIdx,
          waveTotal: DEFENSE_WAVE_ORDER.length,
          waveLabel: waveUnit?.label ?? DEFENSE_WAVE_ORDER[Math.min(waveIdx, DEFENSE_WAVE_ORDER.length - 1)].label,
          timingZone,
          timingNorm,
          playerHp: pHp,
          playerMaxHp: pMaxHp,
          stamina: Math.round(stamina),
          defense: Math.round(defense),
          guardBroken: guardBrokenTimer > 0,
          encounterIdx,
          enemyName: enemy?.name ?? '',
          enemySubtitle: enemy?.subtitle ?? '',
          enemyHp: enemy?.hp ?? 0,
          enemyMaxHp: enemy?.maxHp ?? 1,
          enemyAlive: Boolean(enemy && enemy.state !== 'DEAD'),
          clearedCount,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onCtx);
    };
  }, []);

  const showFormationBar = ui.phase === 'DEFENSE';
  const showEnemyBar = ui.phase === 'COMBAT' && ui.enemyAlive;

  return (
    <div
      ref={containerRef}
      className="relative h-[100dvh] w-screen overflow-hidden bg-[#090b10] text-[#e6e1d6]"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full cursor-crosshair"
      />

      {/* Subtle top/bottom vignette gradients */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#06080d]/85 via-[#06080d]/35 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#06080d]/85 via-[#06080d]/30 to-transparent" />

      {/* Top Header Bar (with Demo Quick-Jump Pills so reviewer can test every scene!) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
        <div className="min-w-0">
          <span className="block truncate font-display text-[9px] uppercase tracking-[0.3em] text-[#ff9d5c] sm:text-[10px]">
            Isolated Demo Tab · Chapter 1 Courtyard Battle
          </span>
          <h1 className="truncate font-display text-sm tracking-[0.14em] text-[#f3ede0] sm:text-lg">
            First Assault · Defend The Courtyard
          </h1>
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {(['INTRO', 'DEFENSE', 'FIREBALL', 'COMBAT'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => jumpToPhaseRef.current(sc)}
              className={`border px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] backdrop-blur-[2px] ${
                ui.phase === sc
                  ? 'border-[#f5d076] bg-[#f5d076]/20 text-[#fff6dc]'
                  : 'border-[#33405b] bg-[#090b10]/70 text-[#b9c2d6] hover:border-[#f5d076]/60'
              }`}
            >
              {sc === 'INTRO' ? '1·Intro' : sc === 'DEFENSE' ? '2·Wall' : sc === 'FIREBALL' ? '3·Fireball' : '4·Combat'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowKeys(true)}
            className="border border-[#38bdf8]/55 bg-[#091521]/80 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#7dd3fc]"
          >
            Keys
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="border border-[#33405b] bg-[#0f1420]/80 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#b9c2d6]"
          >
            {muted ? 'Muted' : 'Audio'}
          </button>
        </div>
      </div>

      {/* Top-Left Player Health / Stamina / Guard HUD */}
      <div className="pointer-events-none absolute left-3 top-[60px] z-10 flex flex-col gap-1 border border-[#2d3852]/85 bg-[#0a0808]/80 px-3 py-2 backdrop-blur-[2px] sm:left-5 sm:top-16">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: ui.playerMaxHp }, (_, i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rotate-45 border sm:h-4 sm:w-4 ${
                i < ui.playerHp
                  ? 'border-[#fff2cc] bg-[#f5d076] shadow-[0_0_8px_rgba(245,208,118,0.8)]'
                  : 'border-[#3a4763] bg-[#131826]/70'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-[8px] uppercase tracking-[0.18em] text-[#a7b2c7]">Stamina</span>
          <div className="h-1.5 w-20 bg-[#1d1917] sm:w-24">
            <div className="h-full bg-[#f5d076]" style={{ width: `${ui.stamina}%` }} />
          </div>
        </div>
        {ui.phase === 'COMBAT' && (
          <div className="flex items-center justify-between gap-2">
            <span className={`font-display text-[8px] uppercase tracking-[0.18em] ${ui.guardBroken ? 'animate-pulse text-[#ff5a36]' : 'text-[#8cb8e8]'}`}>
              {ui.guardBroken ? 'Broken!' : 'Guard'}
            </span>
            <div className="h-1.5 w-20 border border-[#2d3b52] bg-[#121620] sm:w-24">
              <div
                className="h-full"
                style={{
                  width: `${ui.defense}%`,
                  backgroundColor: ui.defense > 40 ? '#60a5fa' : ui.defense > 25 ? '#f59e0b' : '#ef4444',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Top-Right Current Objective Card */}
      <div className="pointer-events-none absolute right-3 top-[60px] z-10 w-56 border border-[#f5d076]/45 bg-[#0b090a]/82 px-3 py-2 backdrop-blur-[2px] sm:right-5 sm:top-16 sm:w-64">
        <span className="font-display text-[9px] uppercase tracking-[0.24em] text-[#f5d076]">
          Objective
        </span>
        <p className="mt-0.5 font-body text-sm font-semibold text-[#f3ede0] sm:text-base">
          {ui.objective}
        </p>
        {ui.phase === 'DEFENSE' && (
          <p className="mt-0.5 font-display text-[9px] uppercase tracking-[0.16em] text-[#ff9d5c]">
            {ui.waveLabel} ({Math.min(ui.waveIdx + 1, ui.waveTotal)}/{ui.waveTotal})
          </p>
        )}
        {ui.phase === 'COMBAT' && (
          <p className="mt-0.5 font-display text-[9px] uppercase tracking-[0.16em] text-[#f5d076]/80">
            Cleared: {ui.clearedCount} / 5
          </p>
        )}
      </div>

      {/* Formation Strength Bar + Red/Yellow/Green Timing Meter (ONLY during Defense!) */}
      {showFormationBar && (
        <div className="pointer-events-none absolute left-1/2 top-[68px] z-10 w-[82%] max-w-md -translate-x-1/2 sm:top-16">
          <div className="mb-1 flex items-center justify-between font-display text-[10px] uppercase tracking-[0.24em]">
            <span className="text-[#f5d076]">Formation Strength</span>
            <span className="text-[#fff6dc]">{ui.formationHp}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden border border-[#f5d076]/55 bg-[#090b10]/90">
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${ui.formationHp}%`,
                background:
                  ui.formationHp > 50
                    ? 'linear-gradient(90deg, #16a34a, #86efac)'
                    : ui.formationHp > 25
                    ? 'linear-gradient(90deg, #d97706, #fde047)'
                    : 'linear-gradient(90deg, #b91c1c, #f87171)',
              }}
            />
          </div>

          {/* Timing Bar: Red (early/late) -> Yellow (approaching) -> Green (perfect window!) */}
          <div className="mt-2.5 border border-[#f5d076]/50 bg-[#0b090a]/88 px-3 py-2 text-center backdrop-blur-[2px]">
            <p className="font-display text-[10px] uppercase tracking-[0.2em] text-[#f3ede0]">
              Press <span className="text-[#f5d076]">{formatBinding(bindings.attack, true)}</span> / <span className="text-[#f5d076]">F</span> when GREEN · Hold <span className="text-[#8cb8e8]">{formatBinding(bindings.block, true)}</span> to Brace
            </p>
            <div className="relative mt-1.5 flex h-3 w-full overflow-hidden border border-[#2c3442]">
              <div className="h-full w-[52%] bg-[#b91c1c]/85" />
              <div className="h-full w-[18%] bg-[#eab308]/90" />
              <div className="h-full w-[20%] bg-[#22c55e]/95" />
              <div className="h-full w-[10%] bg-[#b91c1c]/85" />
              <div
                className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow-[0_0_8px_#fff]"
                style={{ left: `${Math.max(2, Math.min(98, ui.timingNorm * 100))}%` }}
              />
            </div>
            <p
              className={`mt-1 font-display text-[9px] uppercase tracking-[0.22em] ${
                ui.timingZone === 'green'
                  ? 'text-[#4ade80]'
                  : ui.timingZone === 'yellow'
                  ? 'text-[#facc15]'
                  : 'text-[#f87171]'
              }`}
            >
              {ui.timingZone === 'green'
                ? '● GREEN — THRUST NOW!'
                : ui.timingZone === 'yellow'
                ? '● YELLOW — GET READY'
                : '● RED — WAIT / BRACE'}
            </p>
          </div>
        </div>
      )}

      {/* Center Banner */}
      {ui.banner && ui.phase !== 'DEFENSE' && ui.phase !== 'DEFEAT_DEFENSE' && ui.phase !== 'DEFEAT_COMBAT' && (
        <div className="pointer-events-none absolute inset-x-4 top-[22%] z-10 text-center font-display text-base uppercase tracking-[0.24em] text-[#f5d076] text-gold-glow animate-fade-in-slow sm:text-xl">
          {ui.banner}
        </div>
      )}

      {/* Dialogue Box with Real Character Portrait */}
      {ui.dialogue && (
        <div
          className={`fixed bottom-12 left-1/2 z-20 flex w-[92%] max-w-2xl -translate-x-1/2 items-center gap-3 border border-[#f5d076]/55 bg-[#090b10]/92 px-3.5 py-2.5 shadow-[0_18px_60px_rgba(0,0,0,0.88)] backdrop-blur-[3px] sm:gap-4 sm:px-5 sm:py-3 ${
            ui.phase === 'INTRO' || ui.phase === 'OUTRO' ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <img
            src={PORTRAITS[ui.dialogue.speaker]}
            alt={ui.dialogue.name}
            className="h-12 w-12 shrink-0 rounded-full border-2 border-[#f5d076]/65 object-cover object-top sm:h-14 sm:w-14"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[10px] uppercase tracking-[0.24em] text-[#f5d076]">
              {ui.dialogue.name}
            </p>
            <p className="font-body text-base leading-snug text-[#f3ede0] sm:text-lg">
              &ldquo;{ui.dialogue.text}&rdquo;
            </p>
          </div>
          {ui.phase === 'INTRO' && (
            <button
              type="button"
              onClick={() => advanceIntroRef.current()}
              className="shrink-0 border border-[#f5d076] bg-[#f5d076]/20 px-4 py-2 font-display text-[10px] uppercase tracking-[0.22em] text-[#fff6dc] hover:bg-[#f5d076]/32"
            >
              {ui.introIdx < INTRO_LINES.length - 1 ? 'Next →' : 'Defend! →'}
            </button>
          )}
          {ui.phase === 'OUTRO' && ui.outroIdx < OUTRO_LINES.length - 1 && (
            <button
              type="button"
              onClick={() => advanceOutroRef.current()}
              className="shrink-0 border border-[#f5d076] bg-[#f5d076]/20 px-4 py-2 font-display text-[10px] uppercase tracking-[0.22em] text-[#fff6dc] hover:bg-[#f5d076]/32"
            >
              Next →
            </button>
          )}
        </div>
      )}

      {/* Individual Enemy Health Bar (ONLY during Combat — NEVER for Ashen Keeper!) */}
      {showEnemyBar && (
        <div className="pointer-events-none absolute bottom-10 left-1/2 z-10 w-[76%] max-w-xl -translate-x-1/2 sm:bottom-11">
          <div className="mb-1 flex items-center justify-between font-display text-[10px] uppercase tracking-[0.22em]">
            <span className="text-[#f3ede0] drop-shadow">{ui.enemyName}</span>
            <span className="text-[#ff9d5c]">{ui.enemySubtitle}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden border border-[#ff7b39]/60 bg-[#090b10]/90">
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${Math.max(0, (ui.enemyHp / Math.max(1, ui.enemyMaxHp)) * 100)}%`,
                background: 'linear-gradient(90deg, #991b1b 0%, #ea580c 68%, #fde047 100%)',
              }}
            />
          </div>
        </div>
      )}

      {/* Final Completion Screen — Strictly stops here! */}
      {ui.phase === 'OUTRO' && ui.outroIdx >= OUTRO_LINES.length - 1 && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#06080d]/72 px-6 text-center backdrop-blur-[2px] animate-fade-in-slow">
          <span className="font-display text-xs uppercase tracking-[0.38em] text-[#f5d076]">
            Chapter 1 · Battle Demo Complete
          </span>
          <h2 className="mt-2 font-display text-3xl tracking-[0.2em] text-[#f3ede0] text-gold-glow sm:text-5xl">
            COURTYARD DEFENDED
          </h2>
          <p className="mt-2 font-display text-sm uppercase tracking-[0.28em] text-[#ff9d5c]">
            First Assault Survived
          </p>
          <p className="mt-4 max-w-md font-body text-xl italic text-[#cfd6e5]">
            &ldquo;The Ashen Keeper withdraws behind his broken gate... watching.&rdquo;
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => restartAllRef.current()}
              className="border border-[#f5d076] bg-[#f5d076]/20 px-7 py-2.5 font-display text-xs uppercase tracking-[0.26em] text-[#fff6dc] hover:bg-[#f5d076]/32"
            >
              Replay Demo
            </button>
            <a
              href="./"
              className="border border-[#33405b] bg-[#090b10]/85 px-7 py-2.5 font-display text-xs uppercase tracking-[0.26em] text-[#b9c2d6] hover:border-[#f5d076]/60 hover:text-[#f5d076]"
            >
              ← Main Game
            </a>
          </div>
        </div>
      )}

      {/* Defeat Overlays (Retry ONLY the failed section!) */}
      {(ui.phase === 'DEFEAT_DEFENSE' || ui.phase === 'DEFEAT_COMBAT') && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#06080d]/82 px-6 text-center backdrop-blur-[2px] animate-fade-in-slow">
          <span className="font-display text-xs uppercase tracking-[0.34em] text-[#ff9d5c]">
            {ui.phase === 'DEFEAT_DEFENSE' ? 'Shield-Wall Collapsed' : `Fight ${ui.encounterIdx + 1} · Fallen`}
          </span>
          <h2 className="mt-2 font-display text-4xl tracking-[0.24em] text-[#f3ede0] text-gold-glow">
            STAND AGAIN.
          </h2>
          <p className="mt-3 max-w-md font-body text-xl italic text-[#cfd6e5]">
            &ldquo;Stand again, even when the world wants you on your knees.&rdquo;
          </p>
          {ui.phase === 'DEFEAT_COMBAT' && ui.clearedCount > 0 && (
            <p className="mt-2 font-display text-[11px] uppercase tracking-[0.2em] text-[#f5d076]">
              {ui.clearedCount} previous {ui.clearedCount === 1 ? 'encounter' : 'encounters'} saved — retrying Fight {ui.encounterIdx + 1}
            </p>
          )}
          <button
            type="button"
            onClick={() =>
              ui.phase === 'DEFEAT_DEFENSE'
                ? retryDefenseRef.current()
                : retryCombatRef.current()
            }
            className="mt-7 border border-[#f5d076] bg-[#f5d076]/20 px-8 py-3 font-display text-xs uppercase tracking-[0.3em] text-[#fff6dc] hover:bg-[#f5d076]/32"
          >
            {ui.phase === 'DEFEAT_DEFENSE'
              ? `Retry Shield-Wall (${formatBinding(bindings.restart, true)})`
              : `Retry Fight ${ui.encounterIdx + 1} (${formatBinding(bindings.restart, true)})`}
          </button>
        </div>
      )}

      {/* Key Mapping Modal */}
      {showKeys && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05070c]/86 p-4 backdrop-blur-[3px]">
          <div className="w-full max-w-2xl border border-[#f5d076]/55 bg-[#0c0f18]/98 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#253047] pb-3">
              <h2 className="font-display text-2xl tracking-[0.2em] text-[#f3ede0]">Remap Controls</h2>
              <button
                type="button"
                onClick={() => setShowKeys(false)}
                className="border border-[#f5d076]/65 bg-[#f5d076]/15 px-4 py-1.5 font-display text-[10px] uppercase tracking-[0.22em] text-[#f5d076]"
              >
                Done
              </button>
            </div>
            <KeyBindingsEditor />
          </div>
        </div>
      )}

      {/* Bottom Controls Legend */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 font-display text-[9px] uppercase tracking-[0.16em] text-[#a7b2c7] sm:px-5 sm:text-[10px]">
        <div className="flex flex-wrap gap-x-4 gap-y-0.5">
          {ui.phase === 'DEFENSE' ? (
            <>
              <span><strong className="text-[#f5d076]">{formatBinding(bindings.attack)} / F</strong> Spear Thrust</span>
              <span><strong className="text-[#8cb8e8]">{formatBinding(bindings.block)}</strong> Brace Shields</span>
            </>
          ) : (
            <>
              <span><strong className="text-[#f5d076]">{formatBinding(bindings.moveLeft)}/{formatBinding(bindings.moveRight)}</strong> Move</span>
              <span><strong className="text-[#f5d076]">{formatBinding(bindings.jump)}</strong> Jump</span>
              <span><strong className="text-[#f5d076]">{formatBinding(bindings.attack)}</strong> Attack (3-Hit)</span>
              <span><strong className="text-[#f5d076]">{formatBinding(bindings.block)}</strong> Block/Parry</span>
              <span><strong className="text-[#f5d076]">{formatBinding(bindings.dodge)}</strong> Dodge</span>
            </>
          )}
        </div>
        <a
          href="./"
          className="pointer-events-auto border border-[#33405b] bg-[#090b10]/75 px-2.5 py-0.5 text-[9px] text-[#b9c2d6] hover:border-[#f5d076]/60 hover:text-[#f5d076]"
        >
          ← Main Game
        </a>
      </div>
    </div>
  );
};
