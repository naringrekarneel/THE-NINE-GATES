# THE NINE GATES — 2D Dark-Fantasy Character & VFX Pipeline

This document details how characters, textures, skeletal animation, secondary physics, and WebGL shaders are structured so future Gatekeepers (Demons II–IX), human allies, and enemies can be added using the same unified pipeline.

## 1. Folder Layout

- `charactersdesign/` — Official artist character sheets (`ashen_keeper.jpg`, `protagonist.png`, `trainer.png`, `recruit_A.png`, `recruit_B.png`, `demon_soldiers.jpg`).
- `scripts/build_painterly_textures.py` — Offline Python (Pillow) script generating tileable PBR-inspired surface grain PNGs.
- `public/assets/textures/` — Pre-baked 128×128 seamless textures (`cloth_weave.png`, `metal_patina.png`, `leather_scuff.png`, `bone_grain.png`).
- `src/rig/Skeleton2D.ts` — Core 2-bone IK solver (`solveTwoBoneIK`), ground-locked foot stepping (`FootLockSolver`), spring pendulums (`SpringValue`), `VerletChain` rope/cloth solver, and textured limb/hand/boot primitives.
- `src/rig/PartAtlas.ts` — 2× supersampled offscreen torso, armor, and broken temple-wheel halo caches with cross-hatch pen shading (`inkHatch`).
- `src/rig/HumanCastRigs.ts` — Articulated human cast (`protagonist`, `trainer`, `recruit_a`, `recruit_b`, `soldier`) with ~7.2-head proportions, sculpted sclera/iris faces, trousers/sleeves, and weapon rigs.
- `src/rig/DemonArmyRigs.ts` — Articulated demon units (`scout`, `alpha_scout`, `spearman`, `archer`, `guard`) with crescent horns, bone patina, knee poleyns, bow/spear/morningstar attachments, and mass-scaled physics.
- `src/lab/ashenKeeperRig.ts` — Demon I (*The Ashen Keeper*) complete controller with hovering IK, fractured halo, swinging bells, Verlet lantern chain, and multi-layered WebGL2 back flames.
- `src/vfx/WebGLFireShader.ts` — Hardware-accelerated WebGL2 GLSL 5-octave FBM volumetric fire shader cached onto the 2D battlefield canvas.
- `src/vfx/CombatEffects.ts` — Starlight parry/clash flares (`drawSwordClashFlare`) and converging casting tendrils (`drawCastingMagicTendrils`).
- `src/rig/characterDefinitions.ts` — Data schema cataloging proportions, textures, secondary chains, and VFX channels per unit.

## 2. How to Add a New Character or Gatekeeper

1. **Bake or Reuse Surface Textures:** Run `python scripts/build_painterly_textures.py` (or add a new generator in that script for chitin/scales/silk) so `getMaterialPattern(ctx, kind)` in `Skeleton2D.ts` picks up the seamless texture automatically.
2. **Cache the Chest / Armor Part (`PartAtlas.ts`):** Author a `get<Name>ChestPart()` function using `createHiDPICache` at 2× pixel ratio with linear gradients, material overlay, and `inkHatch()` strokes so joints never show flat seams.
3. **Define Proportions & Locomotion (`HumanCastRigs.ts` / `DemonArmyRigs.ts` / `src/rig/characterDefinitions.ts`):**
   - Set ~7-head warrior proportions (`upperLegLen`, `lowerLegLen`, `torsoLen`, `upperArmLen`, `lowerArmLen`).
   - Tune limb thicknesses (`thighW`, `calfW`, `bicepW`, `forearmW`), `textureKind`, knee/bracer plates, and custom `LocomotionProfile` stride speed/bounce.
4. **Attach Weapons & Secondary Chains:**
   - Pass exact hand joint coordinates (`rArmIK.end`, `lArmIK.end`) into weapon draw helpers so weapons always rotate with the wrist/forearm socket.
   - Attach `VerletChain` objects in `update()` for dangling banners, chains, capes, or tails.
5. **Attach Volumetric Fire / VFX:**
   - Invoke `webglFire.drawFirePlume(ctx, x, y, width, height, time, wind, intensity, seed, angle)` directly inside render space for flames reacting to wind and velocity.
6. **Verify in Roster Lab (`?lab=roster`) & Keeper Test (`?lab=keeper`):** Check all 8+ states (`IDLE`, `WALK`, `RUN`, `ATTACK`, `BLOCK`, `DODGE`, `HURT`, `DEAD`) at 60 FPS and confirm `npm run typecheck` and `npm run build` succeed cleanly.
