/**
 * THE NINE GATES — UNIFIED CHARACTER ARCHITECTURE REGISTRY
 * Central schema describing visual assets, skeletal geometry proportions,
 * secondary physics chains, locomotion cadences, and VFX emitters for all cast members.
 */

export type FactionId = 'human' | 'demon' | 'gatekeeper';

export interface CharacterSchemaDef {
  id: string;
  displayName: string;
  faction: FactionId;
  referenceSheet: string;
  /** Head-to-body ratio (~7.0 - 7.5 for semi-realistic dark fantasy) */
  headsProportion: number;
  torsoHeightPx: number;
  legTotalPx: number;
  materialTextures: Array<'cloth' | 'metal' | 'leather' | 'bone'>;
  secondaryPhysics: string[];
  vfxChannels: string[];
  locomotionStyle: string;
}

export const CHARACTER_ROSTER_REGISTRY: CharacterSchemaDef[] = [
  {
    id: 'protagonist',
    displayName: 'Tether (Protagonist)',
    faction: 'human',
    referenceSheet: 'charactersdesign/protagonist.png',
    headsProportion: 7.2,
    torsoHeightPx: 64,
    legTotalPx: 84,
    materialTextures: ['cloth', 'leather', 'metal'],
    secondaryPhysics: ['Verlet cloth scarf tail', 'Sword swing follow-through spring'],
    vfxChannels: ['Sword Clash Flare', 'Shield Block Sparks', 'Footstep Dust'],
    locomotionStyle: 'Tense, defensive guard stance; hesitant step recovery',
  },
  {
    id: 'trainer',
    displayName: 'Veteran Trainer',
    faction: 'human',
    referenceSheet: 'charactersdesign/trainer.png',
    headsProportion: 7.3,
    torsoHeightPx: 68,
    legTotalPx: 90,
    materialTextures: ['cloth', 'metal', 'leather'],
    secondaryPhysics: ['Headwrap ribbon tail', 'Disciplined blade wrist damping'],
    vfxChannels: ['Weapon Clash Sparks', 'Shield-wall Impact Dust'],
    locomotionStyle: 'Measured, upright veteran posture with poised blade balance',
  },
  {
    id: 'recruit_a',
    displayName: 'Recruit A (Spear Vanguard)',
    faction: 'human',
    referenceSheet: 'charactersdesign/recruit_A.png',
    headsProportion: 7.2,
    torsoHeightPx: 64,
    legTotalPx: 86,
    materialTextures: ['cloth', 'leather'],
    secondaryPhysics: ['Spear shaft recoil spring'],
    vfxChannels: ['Spear Thrust Trail', 'Shield Impact Debris'],
    locomotionStyle: 'Nimble forward-leaning spearman footwork',
  },
  {
    id: 'recruit_b',
    displayName: 'Recruit B (Siege Hammer)',
    faction: 'human',
    referenceSheet: 'charactersdesign/recruit_B.png',
    headsProportion: 7.0,
    torsoHeightPx: 68,
    legTotalPx: 86,
    materialTextures: ['metal', 'leather'],
    secondaryPhysics: ['Back shield bob spring', 'Hammer momentum follow-through'],
    vfxChannels: ['Hammer Shockwave', 'Ground Crack', 'Stone Debris'],
    locomotionStyle: 'Heavy, grounded wide-stance strides',
  },
  {
    id: 'demon_scout',
    displayName: 'Demon Scout',
    faction: 'demon',
    referenceSheet: 'charactersdesign/demon_soldiers.jpg',
    headsProportion: 6.4,
    torsoHeightPx: 52,
    legTotalPx: 78,
    materialTextures: ['bone', 'leather'],
    secondaryPhysics: ['Verlet barbed tail', 'Rag loincloth spring'],
    vfxChannels: ['Blood Impact Splash', 'Claw Dagger Trails', 'Ash Embers'],
    locomotionStyle: 'Hunched feral predator sprint and aggressive lunges',
  },
  {
    id: 'demon_spearman',
    displayName: 'Demon Spearman',
    faction: 'demon',
    referenceSheet: 'charactersdesign/demon_soldiers.jpg',
    headsProportion: 7.2,
    torsoHeightPx: 62,
    legTotalPx: 90,
    materialTextures: ['metal', 'leather', 'bone'],
    secondaryPhysics: ['Spear banner Verlet cloth', 'Loincloth sway spring'],
    vfxChannels: ['Spear Thrust Flare', 'Shield Block Sparks'],
    locomotionStyle: 'Disciplined infantry march with braced shield transitions',
  },
  {
    id: 'demon_archer',
    displayName: 'Demon Fire-Archer',
    faction: 'demon',
    referenceSheet: 'charactersdesign/demon_soldiers.jpg',
    headsProportion: 7.1,
    torsoHeightPx: 58,
    legTotalPx: 86,
    materialTextures: ['cloth', 'leather'],
    secondaryPhysics: ['Verlet tattered cloak', 'Bowstring draw-hand IK target'],
    vfxChannels: ['WebGL2 Fire Plume (quiver/ankles)', 'Flaming Arrow Trail'],
    locomotionStyle: 'Crouched agile strafing and rapid evasive hops',
  },
  {
    id: 'demon_guard',
    displayName: 'Demon Guard',
    faction: 'demon',
    referenceSheet: 'charactersdesign/demon_soldiers.jpg',
    headsProportion: 7.6,
    torsoHeightPx: 74,
    legTotalPx: 96,
    materialTextures: ['bone', 'metal', 'leather'],
    secondaryPhysics: ['Heavy morningstar swing damping', 'Hip skull ornament sway'],
    vfxChannels: ['WebGL2 Fire Plume (mace)', 'Ground Slam Shockwave', 'Ground Cracks'],
    locomotionStyle: 'Slow, massive weighted steps with high knockback resistance',
  },
  {
    id: 'ashen_keeper',
    displayName: 'Demon I — The Ashen Keeper',
    faction: 'gatekeeper',
    referenceSheet: 'charactersdesign/ashen_keeper.jpg',
    headsProportion: 7.4,
    torsoHeightPx: 86,
    legTotalPx: 112,
    materialTextures: ['cloth', 'metal', 'bone'],
    secondaryPhysics: [
      '5-link Verlet bronze lantern chain',
      '2 Verlet tattered cloak ribbons',
      'SpringValue temple bells (x2) & halo rotation damping',
    ],
    vfxChannels: [
      'WebGL2 GLSL 5-Octave FBM Back/Halo Flames',
      'WebGL2 Lantern Cage Flames',
      'Casting Magic Tendrils',
      'Molten Meteoroid Fireball & Persistent Lava Crater',
    ],
    locomotionStyle: 'Supernatural slow levitating hover with robe & flame drag',
  },
];
