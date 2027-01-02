import gsap from 'gsap';
import React, { useEffect, useRef, useState } from 'react';
import { KeyBindingsEditor } from '../components/KeyBindingsEditor';
import { battleAudio } from '../game/battleAudio';
import { soundSynth } from '../game/soundSynth';
import { CourtyardPhysicsWorld } from './courtyardPhysics';
import {
  BINDINGS_CHANGED_EVENT,
  KeyBindings,
  formatBinding,
  isBindingHeld,
  isBindingJustPressed,
  loadKeyBindings,
  mouseButtonToCode,
} from '../utils/keyBindings';
import { DemonCharacterRig } from '../rig/DemonArmyRigs';
import { HumanCharacterRig } from '../rig/HumanCastRigs';
import { RigAction } from '../rig/Skeleton2D';
import { drawSwordClashFlare } from '../vfx/CombatEffects';
import { AshenKeeperController } from './ashenKeeperRig';
import {
  DemonUnitType,
  drawMeteorFireball,
  drawMoltenCrater,
  drawSunOvalShield,
} from './courtyardRigs';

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
  gravity: number;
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

interface BloodMark {
  x: number;
  rx: number;
  ry: number;
  alpha: number;
}

interface GroundCrack {
  x: number;
  life: number;
  maxLife: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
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
  hit: boolean;
  life: number;
  maxLife: number;
  isVolley: boolean;
}

interface DefenseWaveUnit {
  type: DemonUnitType;
  label: string;
  x: number;
  vx: number;
  speed: number;
  dmg: number;
  mass: number;
  rangeMin: number;
  rangeMax: number;
  resolved: boolean;
  dead: boolean;
  deathProg: number;
  deadTimer: number;
  flash: number;
  outcome: 'none' | 'perfect' | 'partial' | 'wallhit';
}

interface EncounterDef {
  id: number;
  type: DemonUnitType;
  name: string;
  subtitle: string;
  maxHp: number;
  speed: number;
  mass: number; // higher = less knockback & higher poise!
  blockChance: number;
  dodgeChance: number;
  armorMult: number;
  entryLine?: DialogueLine;
}

const CANVAS_W = 1280;
const CANVAS_H = 680;
const FLOOR_Y = 580;
const LEFT_WALL = 86;
const RIGHT_WALL = 1194;
const WALL_X = 486;

// The Ashen Keeper stands MASSIVE & towering on the elevated fortress balcony behind his demon army!
const KEEPER_X = 955;
const KEEPER_Y = 434;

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
    text: 'They... they are falling back! We actually survived!',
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
    maxHp: 135,
    speed: 270,
    mass: 1.0,
    blockChance: 0.2,
    dodgeChance: 0.3,
    armorMult: 1.0,
    entryLine: {
      speaker: 'protagonist',
      name: 'Tether',
      text: 'One broke off! Watch his claws — block and wait for an opening!',
    },
  },
  {
    id: 1,
    type: 'spearman',
    name: 'Demon Spearman',
    subtitle: 'Encounter 2 of 5 · Front Line Infantry',
    maxHp: 195,
    speed: 205,
    mass: 1.5,
    blockChance: 0.38,
    dodgeChance: 0.14,
    armorMult: 0.84,
  },
  {
    id: 2,
    type: 'archer',
    name: 'Demon Archer',
    subtitle: 'Encounter 3 of 5 · Ranged Vanguard',
    maxHp: 155,
    speed: 255,
    mass: 1.05,
    blockChance: 0.18,
    dodgeChance: 0.42,
    armorMult: 0.96,
  },
  {
    id: 3,
    type: 'guard',
    name: 'Demon Guard',
    subtitle: 'Encounter 4 of 5 · Heavy Brute',
    maxHp: 285,
    speed: 156,
    mass: 2.35,
    blockChance: 0.28,
    dodgeChance: 0.06,
    armorMult: 0.72,
    entryLine: {
      speaker: 'recruitB',
      name: 'Recruit B',
      text: 'Hold on! That brute hits like a boulder — I will flank him when he lowers his guard!',
    },
  },
  {
    id: 4,
    type: 'alpha_scout',
    name: 'Veteran Demon Scout',
    subtitle: 'Encounter 5 of 5 · Fast Pack Alpha',
    maxHp: 185,
    speed: 305,
    mass: 1.15,
    blockChance: 0.28,
    dodgeChance: 0.36,
    armorMult: 0.9,
  },
];

const DEFENSE_WAVE_ORDER: Array<{
  type: DemonUnitType;
  label: string;
  speed: number;
  dmg: number;
  mass: number;
}> = [
  { type: 'scout', label: 'Wave 1 · Demon Scout', speed: 245, dmg: 14, mass: 1.0 },
  { type: 'scout', label: 'Wave 1 · Demon Scout', speed: 270, dmg: 14, mass: 1.0 },
  { type: 'spearman', label: 'Wave 2 · Demon Spearman', speed: 205, dmg: 18, mass: 1.5 },
  { type: 'spearman', label: 'Wave 2 · Demon Spearman', speed: 215, dmg: 18, mass: 1.5 },
  { type: 'guard', label: 'Wave 3 · Demon Guard', speed: 162, dmg: 24, mass: 2.3 },
  { type: 'archer', label: 'Wave 4 · Demon Archer', speed: 225, dmg: 14, mass: 1.1 },
  { type: 'archer', label: 'Wave 4 · Demon Archer', speed: 245, dmg: 14, mass: 1.1 },
];

export interface CourtyardBattleDemoProps {
  embedded?: boolean;
  onVictoryContinue?: () => void;
  onBackToMenu?: () => void;
}

export const CourtyardBattleDemo: React.FC<CourtyardBattleDemoProps> = ({
  embedded = false,
  onVictoryContinue,
  onBackToMenu,
}) => {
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
    archerWarning: string;
    formationHp: number;
    waveIdx: number;
    waveTotal: number;
    waveLabel: string;
    timingZone: 'none' | 'red' | 'yellow' | 'green';
    timingNorm: number;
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
    archerWarning: '',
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
    battleAudio.setMuted(muted);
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

    let viewW = Math.max(1, container.clientWidth || window.innerWidth);
    let viewH = Math.max(1, container.clientHeight || window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(1, rect.width || window.innerWidth);
      viewH = Math.max(1, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

    // Load exact illustrated arena backdrop & pre-bake tinted 1280x680 bitmap ONCE
    const arenaBg = new Image();
    let tintedBg: HTMLCanvasElement | null = null;
    arenaBg.onload = () => {
      const c = document.createElement('canvas');
      c.width = CANVAS_W;
      c.height = CANVAS_H;
      const bctx = c.getContext('2d');
      if (bctx) {
        bctx.drawImage(arenaBg, 0, 0, CANVAS_W, CANVAS_H);
        bctx.fillStyle = 'rgba(42, 14, 10, 0.24)';
        bctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        tintedBg = c;
      }
    };
    arenaBg.src = './assets/training-arena.webp';

    // All 9 reconstructed living 2D skeletal rigs (ZERO flat photo cutouts!)
    const playerRig = new HumanCharacterRig('protagonist', 1.0);
    const trainerRig = new HumanCharacterRig('trainer', 1.02);
    const recruitARig = new HumanCharacterRig('recruit_a', 1.0);
    const recruitBRig = new HumanCharacterRig('recruit_b', 1.04);
    const soldierRigA = new HumanCharacterRig('soldier', 1.0);
    const soldierRigB = new HumanCharacterRig('soldier', 1.0);

    const farUnits: Array<{ type: DemonUnitType; x: number; y: number; phaseOffset: number }> = [
      { type: 'spearman', x: 840, y: 518, phaseOffset: 0.4 },
      { type: 'scout', x: 902, y: 526, phaseOffset: 1.9 },
      { type: 'archer', x: 966, y: 516, phaseOffset: 3.1 },
      { type: 'guard', x: 1034, y: 528, phaseOffset: 0.9 },
      { type: 'spearman', x: 1106, y: 518, phaseOffset: 2.6 },
      { type: 'scout', x: 1168, y: 526, phaseOffset: 4.0 },
    ];
    const farDemonRigs = farUnits.map((fu) => new DemonCharacterRig(fu.type, 0.84));
    const farArmyCanvas = document.createElement('canvas');
    farArmyCanvas.width = 580;
    farArmyCanvas.height = 360;
    const farArmyCtx = farArmyCanvas.getContext('2d');
    let farArmyTimer = 99;
    let waveRig: DemonCharacterRig | null = null;
    let combatEnemyRig: DemonCharacterRig | null = null;

    // ===== SCENE STATE =====
    let phase: ScenePhase = 'INTRO';
    let introIdx = 0;
    let outroIdx = 0;
    let activeDialogue: DialogueLine | null = INTRO_LINES[0];
    let dialogueTimer = 0;
    let objective = 'Form the shield-wall';
    let banner = 'SCENE 1 · THE ASHEN KEEPER ARRIVES';
    let bannerTimer = 2.6;
    let archerWarning = '';
    let archerWarningTimer = 0;
    let elapsed = 0;
    let hitStop = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let flashAlpha = 0;
    let camPanX = 0;

    // ===== ACTIVE FIELD ALLIES (Recruit A & Recruit B remain ON THE BATTLEFIELD throughout combat!) =====
    const allyA = { x: 145, vx: 0, lunge: 0, recoil: 0 };
    const allyB = { x: 102, vx: 0, lunge: 0, recoil: 0 };
    const camState = { panX: 0 };
    let enemyRecoil = 0;
    let enemyRecoilVel = 0;
    let guardStepCd = 0;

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

    // ===== METEOR FIREBALL & PERSISTENT MOLTEN CRATER STATE =====
    const keeper = new AshenKeeperController(KEEPER_X - 18, KEEPER_Y + 6, 0.9, -1);
    let fbTimer = 0;
    let fbFlightTimer = 0;
    let fbStartX = KEEPER_X - 45;
    let fbStartY = KEEPER_Y - 220;
    let fbCastCharge = 0;
    let fbActive = false;
    let fbX = KEEPER_X;
    let fbY = KEEPER_Y - 110;
    let fbAngle = 2.5;
    let fbImpacted = false;

    keeper.setCallbacks({
      onFireballLaunch: (hx, hy) => {
        if (phase !== 'FIREBALL' || fbImpacted) return;
        fbActive = true;
        fbFlightTimer = 0;
        fbStartX = hx;
        fbStartY = hy;
        fbX = hx;
        fbY = hy;
        soundSynth.playBossSlam();
      },
    });
    let wallBroken = false;
    let crater = { active: false, x: WALL_X + 60, age: 0 };
    let droppedSpear = { active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0 };
    let fireZones: Array<{ x: number; w: number }> = [];
    let wallSoldiersFallen = false;

    // ===== PLAYER STATE (Weak mortal Tether — depends on block & dodge!) =====
    let px = 250;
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
    let pAction:
      | 'IDLE'
      | 'RUN'
      | 'JUMP'
      | 'ATTACK_1'
      | 'ATTACK_2'
      | 'ATTACK_3'
      | 'BLOCK'
      | 'PARRY'
      | 'DODGE'
      | 'HURT' = 'IDLE';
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

    // ===== INDIVIDUAL COMBAT ENEMY (Strictly 1 active enemy with smart AI!) =====
    let encounterIdx = 0;
    let clearedCount = 0;
    let transitionTimer = 0;
    let enemy: {
      def: EncounterDef;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      hp: number;
      maxHp: number;
      state:
        | 'ENTER'
        | 'IDLE'
        | 'CHASE'
        | 'WINDUP'
        | 'ATTACK'
        | 'BLOCK'
        | 'DODGE'
        | 'COUNTER'
        | 'RECOVER'
        | 'HURT'
        | 'STAGGER'
        | 'AIM'
        | 'DEAD';
      timer: number;
      dur: number;
      deathProg: number;
      hitDone: boolean;
      attackKind: '' | 'SLASH' | 'THRUST' | 'ARROW' | 'VOLLEY' | 'SLAM';
      nextArcherVolley: boolean;
      decisionCd: number;
      flash: number;
      assistTriggered: boolean;
      counterQueued: boolean;
      blockCd: number;
      dodgeCd: number;
    } | null = null;

    // Scripted Recruit B warhammer flank assist during Fight 4 (Demon Guard)
    let assistState: {
      active: boolean;
      x: number;
      phase: 'IN' | 'STRIKE' | 'OUT';
      timer: number;
      hitDone: boolean;
    } = { active: false, x: -90, phase: 'IN', timer: 0, hitDone: false };

    let outroTimer = 0;
    let retreatShift = 0;

    // Effects
    const physics = new CourtyardPhysicsWorld(FLOOR_Y, LEFT_WALL, RIGHT_WALL);
    const sparks: Spark[] = [];
    const debris: Debris[] = [];
    const bloodMarks: BloodMark[] = [];
    const groundCracks: GroundCrack[] = [];
    const shockwaves: Shockwave[] = [];
    const clashFlares: Array<{ x: number; y: number; life: number; maxLife: number; scale: number }> = [];
    const texts: FloatText[] = [];
    const arrows: ArrowProj[] = [];

    const keys = new Set<string>();
    const justPressed = new Set<string>();
    const mouseButtons = new Set<string>();
    const justPressedMouse = new Set<string>();

    const addSparks = (x: number, y: number, count: number, color: string, speed = 260, gravity = 560) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * speed;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 90,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.34,
          color,
          size: 2 + Math.random() * 3.6,
          gravity,
        });
      }
    };

    /** Directional stylized crimson blood splash matching impact point & direction! */
    const addBloodSplash = (x: number, y: number, dir: number, intensity = 1) => {
      const count = Math.round(9 * intensity);
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.1;
        const spd = (110 + Math.random() * 260) * Math.min(1.4, intensity);
        sparks.push({
          x,
          y,
          vx: dir * Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd - 110 - Math.random() * 90,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.28,
          color: i % 3 === 0 ? '#dc2626' : '#7f1d1d',
          size: (2.2 + Math.random() * 3.2) * Math.min(1.3, intensity),
          gravity: 880,
        });
      }
      // Subtle ground blood mark right beneath impact!
      if (bloodMarks.length < 18) {
        bloodMarks.push({
          x: x + dir * (10 + Math.random() * 22),
          rx: 14 + Math.random() * 14 * intensity,
          ry: 3.5 + Math.random() * 2.5,
          alpha: 0.72,
        });
      }
    };

    const addSmoke = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        sparks.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 60,
          vy: -40 - Math.random() * 80,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.65,
          color: 'rgba(38, 28, 24, 0.75)',
          size: 8 + Math.random() * 14,
          gravity: -40,
        });
      }
    };

    const addWoodDebris = (x: number, y: number, count: number, stone = false) => {
      physics.spawnDebrisBurst(x, y, count, stone ? 'stone' : 'wood');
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
      waveRig = new DemonCharacterRig(spec.type, 1.02);
      waveUnit = {
        type: spec.type,
        label: spec.label,
        x: 1120,
        vx: 0,
        speed: spec.speed,
        dmg: spec.dmg,
        mass: spec.mass,
        rangeMin: 565,
        rangeMax: 690,
        resolved: false,
        dead: false,
        deathProg: 0,
        deadTimer: 0,
        flash: 0,
        outcome: 'none',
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
      crater.active = false;
      crater.age = 0;
      fireZones = [];
      droppedSpear.active = false;
      physics.clear();
      arrows.length = 0;
      bloodMarks.length = 0;
      groundCracks.length = 0;
      shockwaves.length = 0;
      camPanX = 0;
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
      fbFlightTimer = 0;
      fbCastCharge = 0;
      fbActive = false;
      fbX = KEEPER_X - 50;
      fbY = KEEPER_Y - 125;
      fbImpacted = false;
      keeper.reset(KEEPER_X, KEEPER_Y, -1);
      keeper.triggerCastFireball();
      showDialogue(
        {
          speaker: 'trainer',
          name: 'Veteran Trainer',
          text: "LOOK OUT! He's gathering fire!",
        },
        3.2
      );
      setBanner('SCENE 3 · THE ASHEN KEEPER STRIKES', 2.4);
      soundSynth.playBossTelegraph();
    };

    const spawnEncounter = (idx: number) => {
      const def = ENCOUNTERS[idx];
      if (!def) return;
      combatEnemyRig = new DemonCharacterRig(def.type, def.type === 'guard' ? 1.15 : 1.04);
      enemy = {
        def,
        x: 1090,
        y: FLOOR_Y,
        vx: 0,
        vy: 0,
        facing: -1,
        hp: def.maxHp,
        maxHp: def.maxHp,
        state: 'ENTER',
        timer: 0,
        dur: 0.6,
        deathProg: 0,
        hitDone: false,
        attackKind: '',
        nextArcherVolley: false,
        decisionCd: 0.52,
        flash: 0,
        assistTriggered: false,
        counterQueued: false,
        blockCd: 0,
        dodgeCd: 0,
      };
      assistState.active = false;
      arrows.length = 0;
      archerWarning = '';
      archerWarningTimer = 0;
      objective = `Defeat ${def.name} (${idx + 1}/5)`;
      setBanner(`FIGHT ${idx + 1} · ${def.name.toUpperCase()}`, 2.0);
      if (def.entryLine) showDialogue(def.entryLine, 3.6);
      soundSynth.playBossTelegraph();
    };

    const startCombatPhase = (startIdx = 0) => {
      phase = 'COMBAT';
      wallBroken = true;
      wallSoldiersFallen = true;
      if (!crater.active) {
        crater = { active: true, x: WALL_X + 75, age: 4 };
      }
      if (fireZones.length === 0) {
        fireZones = [
          { x: WALL_X + 20, w: 96 },
          { x: WALL_X + 150, w: 68 },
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
      enemyRecoil = 0;
      enemyRecoilVel = 0;
      allyA.x = 165;
      allyA.vx = 0;
      allyB.x = 108;
      allyB.vx = 0;
      transitionTimer = 0;
      camPanX = 0;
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
      archerWarning = '';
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
      archerWarning = '';
      formationHp = 100;
      waveIdx = 0;
      waveUnit = null;
      wallBroken = false;
      wallSoldiersFallen = false;
      crater.active = false;
      crater.age = 0;
      fireZones = [];
      droppedSpear.active = false;
      enemy = null;
      clearedCount = 0;
      encounterIdx = 0;
      physics.clear();
      sparks.length = 0;
      debris.length = 0;
      bloodMarks.length = 0;
      groundCracks.length = 0;
      shockwaves.length = 0;
      texts.length = 0;
      arrows.length = 0;
      flashAlpha = 0;
      camPanX = 0;
      keeper.reset(KEEPER_X, KEEPER_Y, -1);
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
      pvx = pFacing * (kind === 'ATTACK_3' ? 160 : 105);
      soundSynth.playSlash();

      // Intelligent Enemy AI reacts when player swings inside threat range!
      if (enemy && enemy.state !== 'DEAD' && enemy.state !== 'WINDUP' && enemy.state !== 'ATTACK' && enemy.state !== 'STAGGER' && enemy.state !== 'HURT') {
        const dist = Math.abs(enemy.x - px);
        if (dist < (enemy.def.type === 'guard' ? 210 : 190)) {
          if (enemy.dodgeCd <= 0 && Math.random() < enemy.def.dodgeChance) {
            enemy.state = 'DODGE';
            enemy.timer = 0;
            enemy.dur = 0.34;
            enemy.dodgeCd = 2.4;
            enemy.vx = -enemy.facing * (enemy.def.type === 'scout' || enemy.def.type === 'alpha_scout' ? 370 : 290);
            addText(enemy.x, enemy.y - 178, 'EVADED!', '#7dd3fc');
          } else if (enemy.blockCd <= 0 && Math.random() < enemy.def.blockChance) {
            enemy.state = 'BLOCK';
            enemy.timer = 0;
            enemy.dur = 0.42;
            enemy.blockCd = 1.9;
            enemy.counterQueued = Math.random() < 0.65;
          }
        }
      }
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
      pvx = pFacing * 600;
      addSparks(px, FLOOR_Y - 6, 8, '#d8c3a5', 160);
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
      pvy = -195;
      pGrounded = false;
      playerRig.impulse(-knockDir * 1.4);
      hitStop = 0.052;
      shakeTime = 0.2;
      shakeMag = 10.5;
      addBloodSplash(px, py - 84, knockDir, dmg >= 2 ? 1.3 : 0.9);
      addText(px, py - 152, label, '#ff6b3d');
      soundSynth.playStaffHit();

      if (pHp <= 0) {
        phase = 'DEFEAT_COMBAT';
        setBanner('STAND AGAIN — RETRY THIS FIGHT', 999);
        soundSynth.playTempleBell();
      }
    };

    /**
     * Realistic spear-wall thrust hit!
     * ZERO sliding across the courtyard: enemies take a small physical impulse, directional blood splash,
     * buckle/stagger, and collapse DEAD right near the actual impact location!
     */
    const handleSpearWallInput = () => {
      if (phase !== 'DEFENSE' || !waveUnit || waveUnit.resolved || waveUnit.dead) return;
      spearThrustAnim = 1;
      soundSynth.playSlash();

      const contactX = WALL_X + 120;
      if (waveUnit.x >= waveUnit.rangeMin && waveUnit.x <= waveUnit.rangeMax) {
        // GREEN — Perfect spear thrust! Impales & collapses enemy right where struck!
        waveUnit.resolved = true;
        waveUnit.dead = true;
        waveUnit.outcome = 'perfect';
        waveUnit.deathProg = 0;
        waveUnit.deadTimer = 0;
        waveUnit.flash = 0.22;
        waveUnit.vx = 55 / waveUnit.mass; // Tiny realistic recoil impulse ONLY — NO sliding!
        formationHp = Math.min(100, formationHp + 5);
        hitStop = 0.058;
        shakeTime = 0.14;
        shakeMag = 7;
        addBloodSplash(Math.min(waveUnit.x, contactX + 35), FLOOR_Y - 84, 1, waveUnit.type === 'guard' ? 1.4 : 1.0);
        addSparks(Math.min(waveUnit.x, contactX + 25), FLOOR_Y - 84, 16, '#f5d076', 240);
        addText(waveUnit.x, FLOOR_Y - 178, 'PERFECT THRUST!', '#86efac');
        soundSynth.playHit(true);
        waveIdx += 1;
        waveCd = 0.9;
      } else if (waveUnit.x > waveUnit.rangeMax && waveUnit.x <= waveUnit.rangeMax + 115) {
        // YELLOW — Acceptable hit: collapses with smaller bonus
        waveUnit.resolved = true;
        waveUnit.dead = true;
        waveUnit.outcome = 'partial';
        waveUnit.deathProg = 0;
        waveUnit.deadTimer = 0;
        waveUnit.flash = 0.14;
        waveUnit.vx = 35 / waveUnit.mass;
        formationHp = Math.max(0, formationHp - 3);
        shieldBraceAnim = 0.8;
        shakeTime = 0.09;
        shakeMag = 4.5;
        addBloodSplash(waveUnit.x - 10, FLOOR_Y - 80, 1, 0.72);
        addSparks(waveUnit.x - 12, FLOOR_Y - 80, 10, '#fde047', 180);
        addText(waveUnit.x, FLOOR_Y - 178, 'SOLID THRUST', '#fde047');
        soundSynth.playShieldBlock();
        waveIdx += 1;
        waveCd = 0.9;
      } else {
        // RED — Too early!
        formationHp = Math.max(0, formationHp - 5);
        wallStagger = 0.42;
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

    const toRigAction = (act: typeof pAction): RigAction =>
      act === 'ATTACK_1' ? 'ATTACK' : act;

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
      if (archerWarningTimer > 0) {
        archerWarningTimer -= dt;
        if (archerWarningTimer <= 0) archerWarning = '';
      }
      if (dialogueTimer > 0 && phase !== 'INTRO' && phase !== 'OUTRO') {
        dialogueTimer -= dt;
        if (dialogueTimer <= 0) activeDialogue = null;
      }

      flashAlpha = Math.max(0, flashAlpha - rawDt * 2.0);
      shakeTime = Math.max(0, shakeTime - rawDt);
      spearThrustAnim = Math.max(0, spearThrustAnim - dt * 4.2);
      shieldBraceAnim = Math.max(0, shieldBraceAnim - dt * 3.0);
      wallStagger = Math.max(0, wallStagger - dt * 2.8);
      pSlashAlpha = Math.max(0, pSlashAlpha - dt * 4.5);
      if (phase !== 'FIREBALL') {
        camPanX = camState.panX;
      }
      // Update reconstructed Ashen Keeper on the elevated balcony (stays strictly behind his army!)
      const keeperTargetX = phase === 'FIREBALL' ? KEEPER_X : KEEPER_X + Math.sin(elapsed * 0.45) * 26;
      const keeperMove =
        phase === 'FIREBALL'
          ? 0
          : Math.max(-0.55, Math.min(0.55, (keeperTargetX - keeper.x) / 42));
      keeper.update(dt, elapsed, Math.abs(keeperMove) > 0.04 ? keeperMove : 0, 88, false);
      if (waveUnit && waveRig) {
        waveRig.update(
          dt,
          elapsed,
          waveUnit.x,
          FLOOR_Y,
          waveUnit.dead ? 0 : -waveUnit.speed,
          -1,
          waveUnit.dead ? 'DEAD' : 'RUN'
        );
      }
      farArmyTimer += dt;
      if (farArmyTimer >= 0.065 || phase === 'OUTRO') {
        const farDt = Math.max(dt, farArmyTimer);
        farArmyTimer = 0;
        farUnits.forEach((fu, i) => {
          const speed = fu.type === 'guard' ? 28 : 42;
          const patrolVel = phase === 'OUTRO' ? 68 : Math.cos(elapsed * 0.7 + fu.phaseOffset) * speed;
          const patrolPos = fu.x + Math.sin(elapsed * 0.7 + fu.phaseOffset) * 18;
          farDemonRigs[i].update(
            farDt,
            elapsed + i * 0.6,
            patrolPos,
            fu.y,
            phase === 'OUTRO' ? 68 : patrolVel,
            phase === 'OUTRO' ? 1 : -1,
            Math.abs(patrolVel) > 10 ? 'WALK' : 'IDLE'
          );
        });
        if (farArmyCtx) {
          farArmyCtx.clearRect(0, 0, 580, 360);
          farArmyCtx.save();
          farArmyCtx.translate(-720, -220);
          farUnits.forEach((fu, i) => {
            const patrolVel = phase === 'OUTRO' ? 68 : Math.cos(elapsed * 0.7 + fu.phaseOffset) * 35;
            farDemonRigs[i].render({
              ctx: farArmyCtx,
              time: elapsed + i * 0.9,
              action: Math.abs(patrolVel) > 10 ? 'WALK' : 'IDLE',
              facing: phase === 'OUTRO' ? 1 : -1,
              alpha: 1,
              fast: true,
            });
          });
          farArmyCtx.restore();
        }
      }

      if (crater.active) {
        crater.age += dt;
        if (Math.random() < 0.14) {
          sparks.push({
            x: crater.x + (Math.random() - 0.5) * 110,
            y: FLOOR_Y - 4,
            vx: (Math.random() - 0.5) * 35,
            vy: -45 - Math.random() * 85,
            life: 0,
            maxLife: 0.7 + Math.random() * 0.6,
            color: Math.random() < 0.5 ? '#ff9836' : '#ffe082',
            size: 1.8 + Math.random() * 2.4,
            gravity: -20,
          });
        }
      }

      physics.step(dt);
      if (hitStop > 0) {
        hitStop -= rawDt;
      } else if (dt > 0) {
        // Spring-damper hit recoil on enemy & active field allies!
        const rSpring = -160 * enemyRecoil - 16 * enemyRecoilVel;
        enemyRecoilVel += rSpring * dt;
        enemyRecoil += enemyRecoilVel * dt;
        allyA.lunge = Math.max(0, allyA.lunge - dt * 3.5);
        allyA.recoil = Math.max(0, allyA.recoil - dt * 3.5);
        allyB.lunge = Math.max(0, allyB.lunge - dt * 3.5);
        allyB.recoil = Math.max(0, allyB.recoil - dt * 3.5);

        // Recruit A & Recruit B dynamic flank positioning during COMBAT!
        if (phase === 'COMBAT') {
          const desiredA = Math.max(122, Math.min(265, px - 108));
          const desiredB = Math.max(76, Math.min(205, px - 168));
          const forceA = enemy && Math.abs(enemy.x - allyA.x) < 120 ? -90 : 0;
          const forceB = enemy && Math.abs(enemy.x - allyB.x) < 120 ? -90 : 0;
          allyA.vx += ((desiredA + forceA - allyA.x) * 8.5 - allyA.vx * 5.2) * dt;
          allyA.x = Math.max(64, Math.min(340, allyA.x + allyA.vx * dt));
          if (!assistState.active) {
            allyB.vx += ((desiredB + forceB - allyB.x) * 7.2 - allyB.vx * 5.0) * dt;
            allyB.x = Math.max(46, Math.min(300, allyB.x + allyB.vx * dt));
          }
          // Heavy Demon Guard footstep dust puffs!
          if (enemy && enemy.def.type === 'guard' && (enemy.state === 'CHASE' || enemy.state === 'ENTER')) {
            guardStepCd -= dt;
            if (guardStepCd <= 0) {
              guardStepCd = 0.42;
              addSparks(enemy.x, FLOOR_Y, 5, '#b89f82', 90, 220);
            }
          }
        }
        // Particles / debris / shockwaves / cracks / texts
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          sp.vy += sp.gravity * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.y >= FLOOR_Y + 4 && sp.gravity > 0) {
            sp.y = FLOOR_Y + 4;
            sp.vy *= -0.18;
            sp.vx *= 0.5;
          }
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
            db.vy *= -0.3;
            db.vx *= 0.6;
            db.vrot *= 0.45;
          }
          if (db.life >= db.maxLife) debris.splice(i, 1);
        }
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.life += dt;
          sw.r = sw.maxR * (1 - Math.pow(1 - sw.life / sw.maxLife, 3));
          if (sw.life >= sw.maxLife) shockwaves.splice(i, 1);
        }
        for (let i = groundCracks.length - 1; i >= 0; i--) {
          groundCracks[i].life += dt;
          if (groundCracks[i].life >= groundCracks[i].maxLife) groundCracks.splice(i, 1);
        }
        for (let i = texts.length - 1; i >= 0; i--) {
          texts[i].life += dt;
          texts[i].y -= 42 * dt;
          if (texts[i].life >= texts[i].maxLife) texts.splice(i, 1);
        }
        if (droppedSpear.active) {
          droppedSpear.vy += 1200 * dt;
          droppedSpear.x += droppedSpear.vx * dt;
          droppedSpear.y += droppedSpear.vy * dt;
          droppedSpear.rot += droppedSpear.vrot * dt;
          if (droppedSpear.y >= FLOOR_Y - 4) {
            droppedSpear.y = FLOOR_Y - 4;
            droppedSpear.vy *= -0.22;
            droppedSpear.vx *= 0.52;
            droppedSpear.vrot *= 0.35;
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
            waveUnit.flash = Math.max(0, waveUnit.flash - dt);
            if (!waveUnit.resolved) {
              waveUnit.x -= waveUnit.speed * dt;
              timingNorm = Math.max(0, Math.min(1, (1080 - waveUnit.x) / (1080 - WALL_X - 65)));
              if (waveUnit.x >= waveUnit.rangeMin && waveUnit.x <= waveUnit.rangeMax) {
                timingZone = 'green';
              } else if (waveUnit.x > waveUnit.rangeMax && waveUnit.x <= waveUnit.rangeMax + 115) {
                timingZone = 'yellow';
              } else {
                timingZone = 'red';
              }

              // Demon hits shield wall!
              if (waveUnit.x <= WALL_X + 74) {
                waveUnit.resolved = true;
                waveUnit.dead = true;
                waveUnit.outcome = 'wallhit';
                waveUnit.vx = 48 / waveUnit.mass; // Small bounce off shield — NOT flying off screen!
                const bracing = isBindingHeld(b.block, keys, mouseButtons);
                const actualDmg = bracing ? Math.round(waveUnit.dmg * 0.55) : waveUnit.dmg;
                formationHp = Math.max(0, formationHp - actualDmg);
                wallStagger = bracing ? 0.55 : 1.0;
                shakeTime = 0.22;
                shakeMag = bracing ? 6.5 : 12;
                addSparks(WALL_X + 68, FLOOR_Y - 76, 18, bracing ? '#93c5fd' : '#ff6b3d');
                addWoodDebris(WALL_X + 60, FLOOR_Y - 72, 6);
                addText(
                  WALL_X + 45,
                  FLOOR_Y - 178,
                  bracing ? `BRACED! -${actualDmg}%` : `WALL HIT! -${actualDmg}%`,
                  bracing ? '#93c5fd' : '#ff5a36'
                );
                soundSynth.playStaffHit();
                waveIdx += 1;
                waveCd = 0.85;

                if (formationHp <= 0) {
                  phase = 'DEFEAT_DEFENSE';
                  setBanner('THE WALL BROKE — STAND AGAIN', 999);
                  soundSynth.playTempleBell();
                }
              }
            } else {
              // Realistic collapse & friction right at impact position (ZERO sliding across courtyard!)
              waveUnit.x += waveUnit.vx * dt;
              waveUnit.vx *= Math.pow(0.06, dt); // Heavy ground friction!
              waveUnit.deathProg = Math.min(1, waveUnit.deathProg + dt * (waveUnit.type === 'guard' ? 2.2 : 3.2));
              waveUnit.deadTimer += dt;
              timingZone = 'none';
              if (waveUnit.deadTimer > 0.95) {
                waveUnit = null;
              }
            }
          }
        }

        // ===== SCENE 3: METEOR-LIKE FIREBALL & MOLTEN CRATER =====
        if (phase === 'FIREBALL') {
          fbTimer += dt;
          fbCastCharge = keeper.getCastCharge();
          if (!fbActive && !fbImpacted) {
            camPanX = -58 * fbCastCharge;
            if (fbCastCharge > 0.08 && Math.random() < 0.72) {
              addSparks(keeper.castHandWorld.x, keeper.castHandWorld.y, 2, '#ff9836', 140, -70);
              addSmoke(keeper.castHandWorld.x, keeper.castHandWorld.y, 1);
            }
          } else if (fbActive && !fbImpacted) {
            fbFlightTimer += dt;
            const t = Math.min(1, fbFlightTimer / 0.72);
            const endX = WALL_X + 75;
            const endY = FLOOR_Y - 26;
            const prevX = fbX;
            const prevY = fbY;
            fbX = fbStartX + (endX - fbStartX) * t;
            fbY = fbStartY + (endY - fbStartY) * t - Math.sin(t * Math.PI) * 105;
            fbAngle = Math.atan2(fbY - prevY, fbX - prevX);
            camPanX = (0.5 - t) * 76;

            addSparks(fbX + 18, fbY, 5, '#ff9a3c', 210, 120);
            addSmoke(fbX + 26, fbY - 6, 2);

            if (t >= 1) {
              fbImpacted = true;
              fbActive = false;
              fbCastCharge = 0;
              gsap.fromTo(camState, { panX: -28 }, { panX: 0, duration: 0.75, ease: 'elastic.out(1, 0.45)' });
              wallBroken = true;
              wallSoldiersFallen = true;
              crater = { active: true, x: endX, age: 0 };
              flashAlpha = 0.96;
              hitStop = 0.095;
              shakeTime = 0.85;
              shakeMag = 24;
              shockwaves.push({ x: endX, y: FLOOR_Y - 10, r: 10, maxR: 380, color: '#ffae42', life: 0, maxLife: 0.65 });
              shockwaves.push({ x: endX, y: FLOOR_Y - 10, r: 8, maxR: 260, color: '#fff4cc', life: 0, maxLife: 0.42 });
              addSparks(endX, FLOOR_Y - 40, 72, '#ff8a2e', 560, 480);
              addSparks(endX, FLOOR_Y - 40, 36, '#fff6d6', 410, 420);
              addSmoke(endX, FLOOR_Y - 60, 16);
              addWoodDebris(WALL_X + 20, FLOOR_Y - 76, 22, false);
              addWoodDebris(endX, FLOOR_Y - 30, 18, true);
              physics.spawnDroppedSpear(WALL_X - 18, FLOOR_Y - 96);
              physics.applyRadialBlast(endX, FLOOR_Y - 12, 340, 0.045);
              battleAudio.play('slam', endX);
              droppedSpear.active = false;
              fireZones = [
                { x: endX - 60, w: 120 },
                { x: endX + 95, w: 68 },
              ];
              showDialogue(
                {
                  speaker: 'trainer',
                  name: 'Veteran Trainer',
                  text: 'The formation is broken! Fall back! Fight in smaller groups!',
                },
                3.4
              );
              setBanner('FORMATION SHATTERED — FIGHT!', 2.2);
              soundSynth.playBossSlam();
            }
          } else if (fbTimer > 4.2) {
            startCombatPhase(0);
          }
        }

        // ===== INDIVIDUAL COMBAT (Strictly 1 intelligent enemy at a time!) =====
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
                pvx *= 0.88;
                if (p >= 0.28 && p < 0.56 && !pHitDone && enemy && enemy.state !== 'DEAD') {
                  const reachX = px + pFacing * 96;
                  const hitW = enemy.def.type === 'guard' ? 128 : 112;
                  if (Math.abs(reachX - enemy.x) < hitW && Math.abs(py - enemy.y) < 96) {
                    pHitDone = true;
                    if (enemy.state === 'DODGE') {
                      addText(enemy.x, enemy.y - 165, 'MISSED!', '#94a3b8');
                    } else if (enemy.state === 'BLOCK') {
                      // Enemy blocked Tether's attack! Reduced chip dmg + spark + counter opportunity
                      const chip = 5;
                      enemy.hp = Math.max(1, enemy.hp - chip);
                      enemy.vx = pFacing * (70 / enemy.def.mass);
                      pvx = -pFacing * 155;
                      hitStop = 0.04;
                      shakeTime = 0.09;
                      shakeMag = 4.5;
                      addSparks(enemy.x - enemy.facing * 24, enemy.y - 88, 16, '#93c5fd', 220);
                      clashFlares.push({ x: enemy.x - enemy.facing * 24, y: enemy.y - 88, life: 0, maxLife: 0.24, scale: 0.9 });
                      addText(enemy.x, enemy.y - 168, 'BLOCKED!', '#93c5fd');
                      soundSynth.playShieldBlock();
                    } else {
                      // Clean hit scaled by enemy armor & mass physics!
                      const baseDmg = pAction === 'ATTACK_3' ? 28 : 16;
                      const dmg = Math.max(9, Math.round(baseDmg * enemy.def.armorMult));
                      enemy.hp = Math.max(0, enemy.hp - dmg);
                      enemy.flash = 0.16;
                      combatEnemyRig?.impulse(pFacing * (pAction === 'ATTACK_3' ? 1.8 : 1.0));
                      enemyRecoilVel = pFacing * (pAction === 'ATTACK_3' ? 11 : 6.5) / enemy.def.mass;
                      const knock = (pAction === 'ATTACK_3' ? 190 : 105) / enemy.def.mass;
                      enemy.vx = pFacing * knock;
                      combo += 1;
                      comboTimer = 1.6;
                      hitStop = pAction === 'ATTACK_3' ? 0.05 : 0.032;
                      shakeTime = 0.1;
                      shakeMag = pAction === 'ATTACK_3' ? 8 : 4.2;
                      addBloodSplash(enemy.x, enemy.y - 88, pFacing, pAction === 'ATTACK_3' ? 1.25 : 0.85);
                      addSparks(enemy.x, enemy.y - 88, 10, '#f5d076', 200);
                      addText(enemy.x, enemy.y - 162, `-${dmg}`, pAction === 'ATTACK_3' ? '#ffe082' : '#fff3d4');
                      soundSynth.playHit(pAction === 'ATTACK_3');

                      // Only light/medium enemies interrupt on non-attack states; Guard resists weak hits!
                      if (
                        enemy.def.type !== 'guard' &&
                        enemy.state !== 'WINDUP' &&
                        enemy.state !== 'ATTACK' &&
                        enemy.state !== 'STAGGER'
                      ) {
                        enemy.state = 'HURT';
                        enemy.timer = 0;
                        enemy.dur = 0.22;
                      }

                      // Scripted Recruit B warhammer flank assist when Demon Guard <= 60% HP
                      if (
                        enemy.def.type === 'guard' &&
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
                            text: 'On your flank! Strike while he is staggered!',
                          },
                          2.8
                        );
                      }

                      if (enemy.hp <= 0) {
                        enemy.state = 'DEAD';
                        enemy.timer = 0;
                        enemy.deathProg = 0;
                        enemy.vx = pFacing * (70 / enemy.def.mass);
                        clearedCount = Math.max(clearedCount, encounterIdx + 1);
                        addBloodSplash(enemy.x, enemy.y - 72, pFacing, 1.6);
                        addText(enemy.x, enemy.y - 178, 'DEFEATED!', '#f5d076');
                        soundSynth.playAwakeningBurst();
                        pHp = Math.min(pMaxHp, pHp + 1);
                        defense = 100;
                        stamina = 100;
                        transitionTimer = 1.75;
                      }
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
              pvx *= Math.pow(0.08, dt);
              if (pTimer >= pDur) pAction = 'IDLE';
            }
          }

          // Recruit B scripted assist (uses exact recruit_b_sprite.webp!)
          if (assistState.active && enemy && enemy.state !== 'DEAD') {
            assistState.timer += dt;
            if (assistState.phase === 'IN') {
              const targetX = enemy.x - 118;
              assistState.x += Math.sign(targetX - assistState.x) * 520 * dt;
              if (Math.abs(targetX - assistState.x) < 30) {
                assistState.phase = 'STRIKE';
                assistState.timer = 0;
              }
            } else if (assistState.phase === 'STRIKE') {
              if (assistState.timer > 0.2 && !assistState.hitDone) {
                assistState.hitDone = true;
                enemy.hp = Math.max(18, enemy.hp - 40);
                enemy.state = 'STAGGER';
                enemy.timer = 0;
                enemy.dur = 1.35;
                enemy.vx = 110;
                enemy.flash = 0.28;
                hitStop = 0.065;
                shakeTime = 0.22;
                shakeMag = 12;
                shockwaves.push({ x: enemy.x - 20, y: FLOOR_Y - 12, r: 6, maxR: 130, color: '#f5d076', life: 0, maxLife: 0.35 });
                addBloodSplash(enemy.x - 16, enemy.y - 90, 1, 1.3);
                addText(enemy.x, enemy.y - 186, 'ASSIST! -40', '#fde047');
                soundSynth.playBossSlam();
              }
              if (assistState.timer > 0.62) {
                assistState.phase = 'OUT';
                assistState.timer = 0;
              }
            } else {
              assistState.x -= 480 * dt;
              if (assistState.x < -140) assistState.active = false;
            }
          }

          // Smart Enemy AI update
          if (enemy) {
            enemy.flash = Math.max(0, enemy.flash - dt);
            enemy.blockCd = Math.max(0, enemy.blockCd - dt);
            enemy.dodgeCd = Math.max(0, enemy.dodgeCd - dt);

            if (enemy.state === 'DEAD') {
              enemy.timer += dt;
              enemy.deathProg = Math.min(1, enemy.deathProg + dt * (enemy.def.type === 'guard' ? 2.1 : 3.0));
              enemy.vx *= Math.pow(0.05, dt);
              transitionTimer -= dt;
              if (transitionTimer <= 0) {
                if (encounterIdx + 1 >= ENCOUNTERS.length) startOutroPhase();
                else {
                  encounterIdx += 1;
                  spawnEncounter(encounterIdx);
                }
              }
            } else {
              const dist = px - enemy.x;
              const absDist = Math.abs(dist);

              if (enemy.state === 'ENTER') {
                enemy.facing = -1;
                enemy.vx = -225;
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur || enemy.x < 940) {
                  enemy.state = 'CHASE';
                }
              } else if (enemy.state === 'CHASE' || enemy.state === 'IDLE') {
                enemy.facing = dist >= 0 ? 1 : -1;
                enemy.decisionCd -= dt;
                const desiredDist =
                  enemy.def.type === 'archer'
                    ? 395
                    : enemy.def.type === 'spearman'
                    ? 162
                    : enemy.def.type === 'guard'
                    ? 138
                    : 96;

                if (enemy.def.type === 'archer' && absDist < 250) {
                  enemy.vx = -enemy.facing * 235;
                  enemy.state = 'CHASE';
                } else if (absDist > desiredDist + 16) {
                  enemy.vx = enemy.facing * enemy.def.speed;
                  enemy.state = 'CHASE';
                } else if (enemy.def.type === 'archer') {
                  // Agile Archer repositions subtly instead of standing frozen!
                  enemy.vx = Math.sin(elapsed * 3.8) * 110;
                  enemy.state = 'CHASE';
                } else {
                  enemy.vx *= 0.8;
                  enemy.state = 'IDLE';
                }

                if (enemy.decisionCd <= 0) {
                  if (enemy.def.type === 'archer') {
                    enemy.state = 'AIM';
                    enemy.timer = 0;
                    const isVolley = enemy.nextArcherVolley;
                    enemy.nextArcherVolley = !enemy.nextArcherVolley;
                    enemy.attackKind = isVolley ? 'VOLLEY' : 'ARROW';
                    enemy.dur = isVolley ? 0.82 : 0.48;
                    if (isVolley) {
                      archerWarning = 'WARNING — TRIPLE ARROW VOLLEY';
                      archerWarningTimer = 1.25;
                    }
                    soundSynth.playBossTelegraph();
                  } else if (enemy.def.type === 'guard' && absDist < 210) {
                    enemy.state = 'WINDUP';
                    enemy.timer = 0;
                    enemy.dur = 0.74;
                    enemy.hitDone = false;
                    enemy.attackKind = 'SLAM';
                    soundSynth.playBossTelegraph();
                  } else if (enemy.def.type === 'spearman' && absDist < 250) {
                    enemy.state = 'WINDUP';
                    enemy.timer = 0;
                    enemy.dur = 0.54;
                    enemy.hitDone = false;
                    enemy.attackKind = 'THRUST';
                    soundSynth.playBossTelegraph();
                  } else if ((enemy.def.type === 'scout' || enemy.def.type === 'alpha_scout') && absDist < 190) {
                    enemy.state = 'WINDUP';
                    enemy.timer = 0;
                    enemy.dur = enemy.def.type === 'alpha_scout' ? 0.36 : 0.44;
                    enemy.hitDone = false;
                    enemy.attackKind = 'SLASH';
                    soundSynth.playBossTelegraph();
                  }
                }
              } else if (enemy.state === 'AIM') {
                enemy.vx *= 0.82;
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur) {
                  const dir = enemy.facing;
                  const sock = combatEnemyRig?.getArrowSocketWorld();
                  const startX = sock && sock.x > 0 ? sock.x : enemy.x + dir * 32;
                  const startY = sock && sock.y > 0 ? sock.y : enemy.y - 108;
                  if (enemy.attackKind === 'VOLLEY') {
                    // Attack 2: Fast Triple Arrow Volley (straight, slightly up, slightly down!)
                    [-0.18, 0.0, 0.13].forEach((ang) => {
                      const spd = 760;
                      arrows.push({
                        x: startX,
                        y: startY,
                        vx: dir * Math.cos(ang) * spd,
                        vy: Math.sin(ang) * spd,
                        hit: false,
                        life: 0,
                        maxLife: 2.0,
                        isVolley: true,
                      });
                    });
                    addSparks(startX, startY, 14, '#ffae42', 190, 0);
                  } else {
                    // Attack 1: Fast Direct Single Arrow
                    arrows.push({
                      x: startX,
                      y: startY,
                      vx: dir * 820,
                      vy: 0,
                      hit: false,
                      life: 0,
                      maxLife: 1.8,
                      isVolley: false,
                    });
                  }
                  soundSynth.playSlash();
                  enemy.state = 'RECOVER';
                  enemy.timer = 0;
                  enemy.dur = enemy.attackKind === 'VOLLEY' ? 0.72 : 0.44;
                }
              } else if (enemy.state === 'BLOCK') {
                enemy.vx *= Math.pow(0.05, dt);
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur) {
                  if (enemy.counterQueued && absDist < 220) {
                    enemy.counterQueued = false;
                    enemy.state = 'WINDUP';
                    enemy.timer = 0;
                    enemy.dur = enemy.def.type === 'guard' ? 0.56 : 0.36;
                    enemy.hitDone = false;
                    enemy.attackKind = enemy.def.type === 'guard' ? 'SLAM' : enemy.def.type === 'spearman' ? 'THRUST' : 'SLASH';
                    addText(enemy.x, enemy.y - 178, 'COUNTER!', '#ff9d5c');
                  } else {
                    enemy.state = 'CHASE';
                    enemy.decisionCd = 0.25;
                  }
                }
              } else if (enemy.state === 'DODGE') {
                enemy.vx *= Math.pow(0.18, dt);
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur) {
                  enemy.state = 'CHASE';
                  enemy.decisionCd = 0.28;
                }
              } else if (enemy.state === 'WINDUP') {
                enemy.vx *= 0.8;
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur) {
                  enemy.state = 'ATTACK';
                  enemy.timer = 0;
                  enemy.dur = enemy.attackKind === 'SLAM' ? 0.38 : 0.28;
                  enemy.vx = enemy.facing * (enemy.attackKind === 'THRUST' ? 360 : enemy.attackKind === 'SLAM' ? 130 : 250);
                  soundSynth.playSlash();
                }
              } else if (enemy.state === 'ATTACK') {
                enemy.vx *= Math.pow(0.1, dt);
                enemy.timer += dt;
                const hitRange = enemy.attackKind === 'THRUST' ? 168 : enemy.attackKind === 'SLAM' ? 164 : 112;
                if (!enemy.hitDone && enemy.timer >= 0.06 && Math.abs(px - (enemy.x + enemy.facing * 45)) < hitRange && Math.abs(py - enemy.y) < 92) {
                  enemy.hitDone = true;
                  const isSlam = enemy.attackKind === 'SLAM';
                  if (isSlam) {
                    const sxPos = enemy.x + enemy.facing * 72;
                    groundCracks.push({ x: sxPos, life: 0, maxLife: 6.5 });
                    shockwaves.push({ x: sxPos, y: FLOOR_Y - 6, r: 8, maxR: 155, color: '#ff7b39', life: 0, maxLife: 0.38 });
                    physics.spawnDebrisBurst(sxPos, FLOOR_Y - 18, 8, 'stone');
                    physics.applyRadialBlast(sxPos, FLOOR_Y - 12, 220, 0.025);
                    gsap.fromTo(camState, { panX: -enemy.facing * 12 }, { panX: 0, duration: 0.45, ease: 'elastic.out(1, 0.5)' });
                    battleAudio.play('slam', sxPos);
                  }
                  if (pAction === 'DODGE') {
                    addText(px, py - 150, 'EVADED!', '#7dd3fc');
                    addSparks(px, py - 74, 12, '#7dd3fc', 180);
                  } else if (isBlocking) {
                    const perfect = !isSlam && elapsed - blockStart <= 0.24;
                    if (perfect) {
                      pAction = 'PARRY';
                      pTimer = 0;
                      pDur = 0.26;
                      enemy.state = 'STAGGER';
                      enemy.timer = 0;
                      enemy.dur = 1.25;
                      enemy.vx = -enemy.facing * (140 / enemy.def.mass);
                      defense = Math.min(100, defense + 30);
                      hitStop = 0.068;
                      shakeTime = 0.14;
                      shakeMag = 8;
                      addSparks(px + pFacing * 34, py - 88, 24, '#fff2b5', 240);
                      clashFlares.push({ x: px + pFacing * 34, y: py - 88, life: 0, maxLife: 0.3, scale: 1.25 });
                      addText(px, py - 160, 'PARRY!', '#ffe07d');
                      soundSynth.playHealComplete();
                    } else {
                      const drain = isSlam ? 60 : enemy.attackKind === 'THRUST' ? 38 : 28;
                      defense = Math.max(0, defense - drain);
                      if (defense <= 0) {
                        guardBrokenTimer = 0.85;
                        isBlocking = false;
                        defense = 100;
                        damagePlayer(isSlam ? 2 : 1, enemy.facing, isSlam ? 420 : 300, isSlam ? 'GUARD SHATTERED!' : 'GUARD BROKEN!');
                      } else {
                        pvx = enemy.facing * (isSlam ? 310 : 190);
                        addSparks(px + pFacing * 30, py - 84, 12, '#93c5fd', 180);
                        addText(px, py - 148, `BLOCKED -${drain}`, '#93c5fd');
                        soundSynth.playShieldBlock();
                      }
                    }
                  } else {
                    damagePlayer(isSlam ? 2 : 1, enemy.facing, isSlam ? 440 : 285, isSlam ? 'SLAMMED!' : 'HIT!');
                  }
                }
                if (enemy.timer >= enemy.dur) {
                  enemy.state = 'RECOVER';
                  enemy.timer = 0;
                  enemy.dur = enemy.attackKind === 'SLAM' ? 0.92 : enemy.def.type === 'spearman' ? 0.62 : 0.44;
                }
              } else if (enemy.state === 'RECOVER' || enemy.state === 'HURT' || enemy.state === 'STAGGER') {
                enemy.vx *= Math.pow(0.06, dt);
                enemy.timer += dt;
                if (enemy.timer >= enemy.dur) {
                  enemy.state = 'CHASE';
                  enemy.decisionCd = enemy.def.type === 'alpha_scout' ? 0.3 : 0.5;
                }
              }

              // Apply ground friction & bounds
              enemy.x = Math.max(LEFT_WALL + 40, Math.min(RIGHT_WALL - 20, enemy.x + enemy.vx * dt));

              if (combatEnemyRig) {
                const eAct: RigAction =
                  enemy.state === 'HURT'
                    ? 'HURT'
                    : enemy.state === 'STAGGER'
                    ? 'STAGGER'
                    : enemy.state === 'BLOCK'
                    ? 'BLOCK'
                    : enemy.state === 'DODGE'
                    ? 'DODGE'
                    : enemy.state === 'AIM'
                    ? 'AIM'
                    : enemy.state === 'WINDUP' || enemy.state === 'ATTACK'
                    ? enemy.attackKind === 'SLAM'
                      ? 'SLAM'
                      : 'ATTACK'
                    : enemy.state === 'ENTER' || enemy.state === 'CHASE'
                    ? 'RUN'
                    : 'IDLE';
                combatEnemyRig.update(dt, elapsed, enemy.x, enemy.y, enemy.vx, enemy.facing, eAct);
              }

              // Fighter-to-fighter body collision (no clipping straight through each other unless dodging!)
              if (pAction !== 'DODGE' && enemy.state !== 'DODGE') {
                const minSep = enemy.def.type === 'guard' ? 76 : 58;
                const delta = px - enemy.x;
                if (Math.abs(delta) < minSep && Math.abs(py - enemy.y) < 70) {
                  const push = (minSep - Math.abs(delta)) * 0.5 * (delta >= 0 ? 1 : -1);
                  px = Math.max(LEFT_WALL, Math.min(RIGHT_WALL - 30, px + push));
                  enemy.x = Math.max(LEFT_WALL + 40, Math.min(RIGHT_WALL - 20, enemy.x - push));
                }
              }
            }
          }

          // Arrow projectiles (both Single Arrow & Triple Arrow Volley with individual collision!)
          for (let i = arrows.length - 1; i >= 0; i--) {
            const ar = arrows[i];
            ar.life += dt;
            ar.x += ar.vx * dt;
            ar.y += ar.vy * dt;

            if (!ar.hit && Math.abs(ar.x - px) < 34 && Math.abs(ar.y - (py - 84)) < 54) {
              ar.hit = true;
              if (pAction === 'DODGE') {
                addText(px, py - 148, 'DODGED!', '#7dd3fc');
              } else if (isBlocking) {
                const drain = ar.isVolley ? 22 : 26;
                defense = Math.max(0, defense - drain);
                addSparks(px + pFacing * 24, ar.y, 12, '#93c5fd', 180);
                addText(px, py - 148, 'BLOCKED ARROW', '#93c5fd');
                soundSynth.playShieldBlock();
              } else {
                damagePlayer(1, ar.vx >= 0 ? 1 : -1, 220, 'ARROW HIT!');
              }
              addSparks(ar.x, ar.y, 14, '#ff8a4c', 220);
              arrows.splice(i, 1);
              continue;
            }
            if (ar.y >= FLOOR_Y || ar.x < LEFT_WALL - 40 || ar.x > RIGHT_WALL + 40 || ar.life >= ar.maxLife) {
              addSparks(ar.x, Math.min(FLOOR_Y, ar.y), 8, '#ff7b39', 140);
              arrows.splice(i, 1);
            }
          }

          // Update dead enemy collapse pose cleanly
          if (enemy && enemy.state === 'DEAD' && combatEnemyRig) {
            combatEnemyRig.update(dt, elapsed, enemy.x, enemy.y, enemy.vx, enemy.facing, 'DEAD');
          }

          // Player physics & skeletal updates
          px = Math.max(LEFT_WALL, Math.min(RIGHT_WALL - 30, px + pvx * dt));
          if (!pGrounded) {
            pvy += 1760 * dt;
            py += pvy * dt;
            if (py >= FLOOR_Y) {
              py = FLOOR_Y;
              pvy = 0;
              pGrounded = true;
              addSparks(px, FLOOR_Y, 6, '#d8c3a5', 110);
            }
          }
          playerRig.update(dt, elapsed, px, py, pvx, pFacing, toRigAction(pAction));
          recruitARig.update(dt, elapsed, allyA.x, FLOOR_Y, allyA.vx, 1, Math.abs(allyA.vx) > 25 ? 'RUN' : 'IDLE');
          if (assistState.active) {
            recruitBRig.update(
              dt,
              elapsed,
              assistState.x,
              FLOOR_Y,
              assistState.phase === 'IN' ? 480 : assistState.phase === 'OUT' ? -480 : 0,
              assistState.phase === 'OUT' ? -1 : 1,
              assistState.phase === 'STRIKE' ? 'ATTACK_3' : 'RUN'
            );
          } else {
            recruitBRig.update(dt, elapsed, allyB.x, FLOOR_Y, allyB.vx, 1, Math.abs(allyB.vx) > 25 ? 'WALK' : 'IDLE');
          }
        } else {
          // Keep wall/intro/fireball rigs updated cleanly
          const stagX = wallStagger * 10;
          if (!wallBroken) {
            trainerRig.update(dt, elapsed, 162, FLOOR_Y, 0, 1, 'IDLE');
            recruitBRig.update(dt, elapsed, 248 - stagX, FLOOR_Y, 0, 1, 'BLOCK');
            soldierRigA.update(dt, elapsed, 308 - stagX, FLOOR_Y, 0, 1, 'BLOCK');
            playerRig.update(dt, elapsed, 368 - stagX, FLOOR_Y, 0, 1, 'BLOCK');
            recruitARig.update(dt, elapsed, 428 - stagX, FLOOR_Y, 0, 1, 'BLOCK');
            soldierRigB.update(dt, elapsed, 482 - stagX, FLOOR_Y, 0, 1, 'BLOCK');
          } else if (phase === 'FIREBALL') {
            trainerRig.update(dt, elapsed, 145, FLOOR_Y, 0, 1, 'STAGGER');
            recruitBRig.update(dt, elapsed, 225, FLOOR_Y, 0, 1, 'HURT');
            playerRig.update(dt, elapsed, 270, FLOOR_Y, 0, 1, 'HURT');
            recruitARig.update(dt, elapsed, 320, FLOOR_Y, 0, 1, 'HURT');
          } else if (phase === 'OUTRO') {
            const rx = Math.min(340, 140 + outroTimer * 85);
            const mv = rx < 340 ? 85 : 0;
            trainerRig.update(dt, elapsed, rx - 160, FLOOR_Y, mv, 1, mv > 0 ? 'WALK' : 'IDLE');
            recruitBRig.update(dt, elapsed, rx - 70, FLOOR_Y, mv, 1, mv > 0 ? 'WALK' : 'IDLE');
            recruitARig.update(dt, elapsed, rx + 145, FLOOR_Y, mv, -1, mv > 0 ? 'WALK' : 'IDLE');
            playerRig.update(dt, elapsed, Math.max(360, px), FLOOR_Y, 0, 1, 'IDLE');
          }
        }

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

      if (
        arenaBg.complete &&
        arenaBg.naturalWidth > 0 &&
        (worldOffsetX > 1 || worldOffsetY > 1 || worldOffsetY + worldH < viewH - 1)
      ) {
        const bgAspect = arenaBg.naturalWidth / arenaBg.naturalHeight;
        let bgW = viewW;
        let bgH = viewW / bgAspect;
        if (bgH < viewH) {
          bgH = viewH;
          bgW = viewH * bgAspect;
        }
        ctx.drawImage(arenaBg, (viewW - bgW) * 0.5, (viewH - bgH) * 0.5, bgW, bgH);
        ctx.fillStyle = 'rgba(9, 11, 16, 0.55)';
        ctx.fillRect(0, 0, viewW, viewH);
      }

      ctx.save();
      ctx.translate(worldOffsetX + (sx + camPanX) * worldScale, worldOffsetY + sy * worldScale);
      ctx.scale(worldScale, worldScale);

      if (tintedBg) {
        ctx.drawImage(tintedBg, 0, 0);
      } else if (arenaBg.complete && arenaBg.naturalWidth > 0) {
        ctx.drawImage(arenaBg, 0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = 'rgba(42, 14, 10, 0.24)';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Distant siege haze behind the fortress balcony (clipped strictly to halo zone)
      const skyGlow = ctx.createRadialGradient(keeper.x, KEEPER_Y - 100, 30, keeper.x, KEEPER_Y - 70, 380);
      skyGlow.addColorStop(0, `rgba(255, 112, 38, ${0.24 + keeper.getCastCharge() * 0.45})`);
      skyGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = skyGlow;
      ctx.fillRect(keeper.x - 390, KEEPER_Y - 460, 780, 780);

      // ===== RECONSTRUCTED DEMON I — THE ASHEN KEEPER (full bone rig + secondary physics, NO boss bar!) =====
      keeper.render({ ctx, groundY: KEEPER_Y + 6, time: elapsed });

      // SOLID 100%-OPAQUE LIVING skeletal demon army in background courtyard (cached layer)!
      const armyShift = phase === 'OUTRO' ? retreatShift : 0;
      ctx.drawImage(farArmyCanvas, 720 + armyShift, 220);

      // Persistent ground blood marks
      for (const bm of bloodMarks) {
        ctx.fillStyle = `rgba(98, 16, 16, ${bm.alpha})`;
        ctx.beginPath();
        ctx.ellipse(bm.x, FLOOR_Y + 3, bm.rx, bm.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ground cracks from heavy Guard slams
      for (const gc of groundCracks) {
        const a = Math.max(0, 1 - gc.life / gc.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#1b110d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(gc.x - 52, FLOOR_Y + 4);
        ctx.lineTo(gc.x - 18, FLOOR_Y - 2);
        ctx.lineTo(gc.x + 4, FLOOR_Y + 6);
        ctx.lineTo(gc.x + 32, FLOOR_Y - 1);
        ctx.lineTo(gc.x + 56, FLOOR_Y + 5);
        ctx.stroke();
        ctx.restore();
      }

      // ===== PERSISTENT MOLTEN-LAVA CRATER (stays after fireball explosion!) =====
      if (crater.active) {
        drawMoltenCrater(ctx, crater.x, FLOOR_Y, crater.age, elapsed);
      }

      // Burning ground flames left after Scene 3
      for (const fz of fireZones) {
        for (let k = 0; k < 5; k++) {
          const fx = fz.x + (k / 4) * fz.w;
          const fh = 22 + Math.sin(elapsed * 12 + k * 2) * 9;
          const fg = ctx.createRadialGradient(fx, FLOOR_Y - fh * 0.35, 3, fx, FLOOR_Y - fh * 0.35, fh * 1.1);
          fg.addColorStop(0, 'rgba(255, 240, 160, 0.9)');
          fg.addColorStop(0.5, 'rgba(255, 118, 38, 0.65)');
          fg.addColorStop(1, 'rgba(180, 32, 18, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(fx, FLOOR_Y - fh * 0.35, fh * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ===== SCENE 1, 2 & PRE-IMPACT SCENE 3: SHIELD-WALL FORMATION =====
      if (!wallBroken) {
        // Veteran Trainer commanding from left flank behind the line
        trainerRig.render({
          ctx,
          time: elapsed,
          action: 'IDLE',
          facing: 1,
        });

        // Properly spaced shoulder-to-shoulder skeletal defenders: Recruit B, Royal Guard, Tether, Recruit A, Royal Guard
        recruitBRig.render({
          ctx,
          time: elapsed,
          action: 'BLOCK',
          facing: 1,
          wallMode: true,
          spearThrust: spearThrustAnim,
          shieldBrace: shieldBraceAnim,
        });
        soldierRigA.render({
          ctx,
          time: elapsed + 0.4,
          action: 'BLOCK',
          facing: 1,
          wallMode: true,
          spearThrust: spearThrustAnim,
          shieldBrace: shieldBraceAnim,
        });
        playerRig.render({
          ctx,
          time: elapsed,
          action: 'BLOCK',
          facing: 1,
          wallMode: true,
          spearThrust: spearThrustAnim,
          shieldBrace: shieldBraceAnim,
          isBlocking: shieldBraceAnim > 0.35,
        });
        recruitARig.render({
          ctx,
          time: elapsed + 0.2,
          action: 'BLOCK',
          facing: 1,
          wallMode: true,
          spearThrust: spearThrustAnim,
          shieldBrace: shieldBraceAnim,
        });
        soldierRigB.render({
          ctx,
          time: elapsed + 0.9,
          action: 'BLOCK',
          facing: 1,
          wallMode: true,
          spearThrust: spearThrustAnim,
          shieldBrace: shieldBraceAnim,
        });
      } else if (phase === 'FIREBALL') {
        drawSunOvalShield(ctx, WALL_X - 60, FLOOR_Y - 12, 0.7, 0, true, -0.4);
        drawSunOvalShield(ctx, WALL_X + 100, FLOOR_Y - 10, 0.65, 0, true, 0.65);
        recruitBRig.render({ ctx, time: elapsed, action: 'HURT', actionProg: 0.75, facing: 1 });
        recruitARig.render({ ctx, time: elapsed, action: 'HURT', actionProg: 0.7, facing: 1 });
        trainerRig.render({ ctx, time: elapsed, action: 'STAGGER', actionProg: 0.65, facing: 1 });
        playerRig.render({ ctx, time: elapsed, action: 'HURT', actionProg: 0.55, facing: 1 });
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

      // Approaching / collapsing skeletal defense wave enemy!
      if (phase === 'DEFENSE' && waveUnit && waveRig) {
        waveRig.render({
          ctx,
          time: elapsed,
          action: waveUnit.dead ? 'DEAD' : 'RUN',
          actionProg: waveUnit.dead ? waveUnit.deathProg : 0,
          facing: -1,
          telegraph: !waveUnit.dead && waveUnit.x < waveUnit.rangeMax + 80 ? 'SLASH' : '',
          flash: waveUnit.flash,
          alpha: 1,
        });

        if (!waveUnit.resolved) {
          ctx.save();
          ctx.strokeStyle =
            timingZone === 'green' ? '#4ade80' : timingZone === 'yellow' ? '#facc15' : 'rgba(248,113,113,0.65)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse((waveUnit.rangeMin + waveUnit.rangeMax) * 0.5, FLOOR_Y + 2, 62, 11, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Massive supernatural molten meteoroid!
      if (fbActive) {
        drawMeteorFireball(ctx, fbX, fbY, fbAngle, elapsed);
      }

      // ===== SCENE 4: INDIVIDUAL COMBAT & OUTRO =====
      if (phase === 'COMBAT' || phase === 'DEFEAT_COMBAT' || phase === 'OUTRO') {
        if (wallSoldiersFallen) {
          drawSunOvalShield(ctx, WALL_X - 95, FLOOR_Y - 10, 0.58, 0, true, -0.5);
        }

        if (phase === 'OUTRO') {
          const rx = Math.min(340, 140 + outroTimer * 85);
          trainerRig.render({ ctx, time: elapsed, action: rx < 340 ? 'WALK' : 'IDLE', facing: 1 });
          recruitBRig.render({ ctx, time: elapsed, action: rx < 340 ? 'WALK' : 'IDLE', facing: 1 });
          recruitARig.render({ ctx, time: elapsed, action: rx < 340 ? 'WALK' : 'IDLE', facing: -1 });
          playerRig.render({ ctx, time: elapsed, action: 'IDLE', facing: 1 });
        } else {
          // RECRUIT A & RECRUIT B ACTIVE ON THE BATTLEFIELD WITH FULL SKELETAL RIGS!
          recruitARig.render({
            ctx,
            time: elapsed,
            action: allyA.lunge > 0.1 ? 'ATTACK' : Math.abs(allyA.vx) > 25 ? 'RUN' : 'IDLE',
            actionProg: allyA.lunge,
            facing: 1,
          });
          if (!assistState.active) {
            recruitBRig.render({
              ctx,
              time: elapsed + 0.6,
              action: Math.abs(allyB.vx) > 25 ? 'WALK' : 'IDLE',
              facing: 1,
            });
          } else {
            recruitBRig.render({
              ctx,
              time: elapsed,
              action: assistState.phase === 'STRIKE' ? 'ATTACK_3' : 'RUN',
              actionProg: assistState.phase === 'STRIKE' ? Math.min(1, assistState.timer / 0.62) : 0,
              facing: assistState.phase === 'OUT' ? -1 : 1,
              flash: assistState.phase === 'STRIKE' ? 0.2 : 0,
            });
          }

          if (enemy && combatEnemyRig) {
            const dAct: RigAction =
              enemy.state === 'DEAD'
                ? 'DEAD'
                : enemy.state === 'HURT'
                ? 'HURT'
                : enemy.state === 'STAGGER'
                ? 'STAGGER'
                : enemy.state === 'BLOCK'
                ? 'BLOCK'
                : enemy.state === 'DODGE'
                ? 'DODGE'
                : enemy.state === 'AIM'
                ? 'AIM'
                : enemy.state === 'WINDUP' || enemy.state === 'ATTACK'
                ? enemy.attackKind === 'SLAM'
                  ? 'SLAM'
                  : 'ATTACK'
                : enemy.state === 'ENTER' || enemy.state === 'CHASE'
                ? 'RUN'
                : 'IDLE';

            const dur = Math.max(0.01, enemy.dur);
            let prog = Math.min(1, enemy.timer / dur);
            if (enemy.state === 'WINDUP') prog = prog * 0.45;
            else if (enemy.state === 'ATTACK') prog = 0.45 + prog * 0.55;
            else if (enemy.state === 'DEAD') prog = enemy.deathProg;

            combatEnemyRig.render({
              ctx,
              time: elapsed,
              action: dAct,
              actionProg: prog,
              facing: enemy.facing,
              telegraph:
                enemy.state === 'WINDUP' || enemy.state === 'AIM'
                  ? ((enemy.attackKind === 'VOLLEY' ? 'ARROW' : enemy.attackKind) as '' | 'SLASH' | 'THRUST' | 'ARROW' | 'SLAM')
                  : '',
              flash: enemy.flash,
              alpha: 1,
            });

            if (enemy.state === 'WINDUP' && enemy.attackKind === 'SLAM') {
              ctx.save();
              ctx.font = '700 15px "Cinzel", Georgia, serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#ff6b5c';
              ctx.fillText('! HEAVY SLAM — DODGE !', enemy.x, enemy.y - 235);
              ctx.restore();
            } else if (enemy.state === 'WINDUP' && enemy.attackKind === 'THRUST') {
              ctx.save();
              ctx.strokeStyle = 'rgba(125,211,252,0.75)';
              ctx.lineWidth = 3;
              ctx.setLineDash([12, 8]);
              ctx.beginPath();
              ctx.moveTo(enemy.x + enemy.facing * 30, enemy.y - 84);
              ctx.lineTo(enemy.x + enemy.facing * 210, enemy.y - 84);
              ctx.stroke();
              ctx.restore();
            } else if (enemy.state === 'AIM' && enemy.attackKind === 'VOLLEY') {
              ctx.save();
              ctx.strokeStyle = 'rgba(255, 138, 62, 0.52)';
              ctx.lineWidth = 2;
              ctx.setLineDash([8, 8]);
              [-0.19, 0, 0.14].forEach((ang) => {
                ctx.beginPath();
                ctx.moveTo(enemy!.x + enemy!.facing * 28, enemy!.y - 96);
                ctx.lineTo(enemy!.x + enemy!.facing * 360, enemy!.y - 96 + Math.tan(ang) * 340);
                ctx.stroke();
              });
              ctx.restore();
            }
          }

          // Active arrows (Single + Triple Volley)
          for (const ar of arrows) {
            ctx.save();
            ctx.translate(ar.x, ar.y);
            ctx.rotate(Math.atan2(ar.vy, ar.vx));
            ctx.strokeStyle = ar.isVolley ? '#ff9836' : '#ffd275';
            ctx.lineWidth = ar.isVolley ? 3.8 : 3.2;
            ctx.beginPath();
            ctx.moveTo(-28, 0);
            ctx.lineTo(14, 0);
            ctx.stroke();
            ctx.fillStyle = '#fff6d6';
            ctx.beginPath();
            ctx.moveTo(10, -5);
            ctx.lineTo(24, 0);
            ctx.lineTo(10, 5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // Playable Protagonist (Tether — always SOLID opaque articulated skeletal rig!)
          playerRig.render({
            ctx,
            time: elapsed,
            action: toRigAction(pAction),
            actionProg: Math.min(1, pTimer / Math.max(0.01, pDur)),
            vx: pvx,
            facing: pFacing,
            alpha: 1,
            isBlocking,
            isParry: pAction === 'PARRY' || (pInvuln > 0 && Math.sin(elapsed * 32) > 0),
            flash: pAction === 'HURT' ? 0.2 : 0,
          });

          if (pSlashAlpha > 0.04) {
            ctx.save();
            ctx.translate(px, py);
            ctx.scale(pFacing, 1);
            ctx.globalAlpha = pSlashAlpha;
            ctx.strokeStyle = '#f8fafc';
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

      // Render real Matter.js rigid-body debris & dropped spear
      physics.render(ctx);
      // Weapon clash flares (parry / deflect star flashes)
      for (let i = clashFlares.length - 1; i >= 0; i--) {
        const cf = clashFlares[i];
        cf.life += dt;
        const a = Math.max(0, 1 - cf.life / cf.maxLife);
        drawSwordClashFlare(ctx, cf.x, cf.y, a, cf.scale * (1 + cf.life * 1.4));
        if (cf.life >= cf.maxLife) clashFlares.splice(i, 1);
      }
      // Shockwaves, sparks, debris, floating combat text
      for (const sw of shockwaves) {
        const a = Math.max(0, 1 - sw.life / sw.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.8;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 6 * a + 2;
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y, sw.r, sw.r * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (const sp of sparks) {
        const a = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (sp.gravity < 0 ? 1 + (1 - a) * 0.8 : a), 0, Math.PI * 2);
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

      if (flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(255, 224, 155, ${flashAlpha})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      hudEmit += rawDt;
      if (hudEmit > 0.12) {
        hudEmit = 0;
        setUi({
          phase,
          introIdx,
          outroIdx,
          dialogue: activeDialogue,
          objective,
          banner,
          archerWarning,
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
          enemyName: enemy?.def.name ?? '',
          enemySubtitle: enemy?.def.subtitle ?? '',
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
      physics.destroy();
      gsap.killTweensOf(camState);
      gsap.killTweensOf(keeper);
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
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full cursor-crosshair" />

      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#06080d]/85 via-[#06080d]/35 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#06080d]/85 via-[#06080d]/30 to-transparent" />

      {/* Top Header */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
        <div className="min-w-0">
          <span className="block truncate font-display text-[9px] uppercase tracking-[0.3em] text-[#ff9d5c] sm:text-[10px]">
            Chapter 1 · The First Courtyard Battle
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
              className={`border px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] ${
                ui.phase === sc
                  ? 'border-[#f5d076] bg-[#f5d076]/20 text-[#fff6dc]'
                  : 'border-[#33405b] bg-[#090b10]/70 text-[#b9c2d6] hover:border-[#f5d076]/60'
              }`}
            >
              {sc === 'INTRO' ? '1·Intro' : sc === 'DEFENSE' ? '2·Wall' : sc === 'FIREBALL' ? '3·Meteor' : '4·Combat'}
            </button>
          ))}
          <a
            href="./?lab=roster"
            className="border border-amber-500/45 bg-[#0f1420]/80 px-2 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-[#fde68a] hover:border-amber-400"
          >
            Cast Lab
          </a>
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

      {/* Top-Left Player Vitality / Stamina / Guard */}
      <div className="pointer-events-none absolute left-3 top-[60px] z-10 flex flex-col gap-1 border border-[#2d3852]/85 bg-[#0a0808]/90 px-3 py-2 sm:left-5 sm:top-16">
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

      {/* Top-Right Current Objective */}
      <div className="pointer-events-none absolute right-3 top-[60px] z-10 w-56 border border-[#f5d076]/45 bg-[#0b090a]/90 px-3 py-2 sm:right-5 sm:top-16 sm:w-64">
        <span className="font-display text-[9px] uppercase tracking-[0.24em] text-[#f5d076]">Objective</span>
        <p className="mt-0.5 font-body text-sm font-semibold text-[#f3ede0] sm:text-base">{ui.objective}</p>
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

      {/* Formation Strength + Red/Yellow/Green Timing Meter */}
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
          <div className="mt-2.5 border border-[#f5d076]/50 bg-[#0b090a]/92 px-3 py-2 text-center">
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

      {/* Triple Arrow Volley Warning Banner */}
      {ui.archerWarning && ui.phase === 'COMBAT' && (
        <div className="pointer-events-none absolute inset-x-4 top-[18%] z-20 text-center font-display text-sm uppercase tracking-[0.28em] text-[#ff5a36] drop-shadow-[0_0_16px_rgba(255,68,28,0.85)] animate-pulse sm:text-lg">
          ⚠ {ui.archerWarning} ⚠
        </div>
      )}

      {/* Center Banner */}
      {ui.banner && ui.phase !== 'DEFENSE' && ui.phase !== 'DEFEAT_DEFENSE' && ui.phase !== 'DEFEAT_COMBAT' && (
        <div className="pointer-events-none absolute inset-x-4 top-[22%] z-10 text-center font-display text-base uppercase tracking-[0.24em] text-[#f5d076] text-gold-glow animate-fade-in-slow sm:text-xl">
          {ui.banner}
        </div>
      )}

      {/* Dialogue Box with Character Portrait */}
      {ui.dialogue && (
        <div
          className={`fixed bottom-12 left-1/2 z-20 flex w-[92%] max-w-2xl -translate-x-1/2 items-center gap-3 border border-[#f5d076]/55 bg-[#090b10]/94 px-3.5 py-2.5 shadow-[0_18px_60px_rgba(0,0,0,0.88)] sm:gap-4 sm:px-5 sm:py-3 ${
            ui.phase === 'INTRO' || ui.phase === 'OUTRO' ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <img
            src={PORTRAITS[ui.dialogue.speaker]}
            alt={ui.dialogue.name}
            className="h-12 w-12 shrink-0 rounded-full border-2 border-[#f5d076]/65 object-cover object-top sm:h-14 sm:w-14"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[10px] uppercase tracking-[0.24em] text-[#f5d076]">{ui.dialogue.name}</p>
            <p className="font-body text-base leading-snug text-[#f3ede0] sm:text-lg">&ldquo;{ui.dialogue.text}&rdquo;</p>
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

      {/* Individual Enemy Health Bar (NEVER for Ashen Keeper!) */}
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

      {/* Outro Completion */}
      {ui.phase === 'OUTRO' && ui.outroIdx >= OUTRO_LINES.length - 1 && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#06080d]/72 px-6 text-center backdrop-blur-[2px] animate-fade-in-slow">
          <span className="font-display text-xs uppercase tracking-[0.38em] text-[#f5d076]">
            Chapter 1 · Courtyard Battle Complete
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
            {onVictoryContinue && (
              <button
                type="button"
                onClick={onVictoryContinue}
                className="border border-[#f5d076] bg-[#f5d076]/25 px-7 py-2.5 font-display text-xs uppercase tracking-[0.26em] text-[#fff6dc] hover:bg-[#f5d076]/38"
              >
                Continue Story →
              </button>
            )}
            <button
              type="button"
              onClick={() => restartAllRef.current()}
              className="border border-[#f5d076] bg-[#f5d076]/20 px-7 py-2.5 font-display text-xs uppercase tracking-[0.26em] text-[#fff6dc] hover:bg-[#f5d076]/32"
            >
              Replay Battle
            </button>
            {embedded && onBackToMenu ? (
              <button
                type="button"
                onClick={onBackToMenu}
                className="border border-[#33405b] bg-[#090b10]/85 px-7 py-2.5 font-display text-xs uppercase tracking-[0.26em] text-[#b9c2d6] hover:border-[#f5d076]/60 hover:text-[#f5d076]"
              >
                ← Main Menu
              </button>
            ) : (
              <a
                href="./"
                className="border border-[#33405b] bg-[#090b10]/85 px-7 py-2.5 font-display text-xs uppercase tracking-[0.26em] text-[#b9c2d6] hover:border-[#f5d076]/60 hover:text-[#f5d076]"
              >
                ← Main Game
              </a>
            )}
          </div>
        </div>
      )}

      {/* Defeat Overlays */}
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
            onClick={() => (ui.phase === 'DEFEAT_DEFENSE' ? retryDefenseRef.current() : retryCombatRef.current())}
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
        {embedded && onBackToMenu ? (
          <button
            type="button"
            onClick={onBackToMenu}
            className="pointer-events-auto border border-[#33405b] bg-[#090b10]/75 px-2.5 py-0.5 text-[9px] text-[#b9c2d6] hover:border-[#f5d076]/60 hover:text-[#f5d076]"
          >
            ← Main Menu
          </button>
        ) : (
          <a
            href="./"
            className="pointer-events-auto border border-[#33405b] bg-[#090b10]/75 px-2.5 py-0.5 text-[9px] text-[#b9c2d6] hover:border-[#f5d076]/60 hover:text-[#f5d076]"
          >
            ← Main Game
          </a>
        )}
      </div>
    </div>
  );
};
