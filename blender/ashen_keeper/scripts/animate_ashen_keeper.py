"""
THE NINE GATES — Blender 5.3.1 Animation Suite: Demon I (The Ashen Keeper)
Step 3: Creates all canonical reference poses (`Pose_Front`, `Pose_Side`, `Pose_Back`, `Pose_Combat`)
and all 13 game actions (`Idle`, `Hover`, `Walk`, `Run`, `Turn`, `Attack`, `Block`, `Dodge`,
`Hit`, `Fall`, `Death`, `CastFireball`, `FinalFlame`) on `AshenKeeper_Armature`.
Uses exact character-space coordinate transformation (`set_bone_char`) so every bone motion
maps deterministically to 2D (+X right, +Y depth, +Z up) regardless of edit-bone rest roll.
Reads:  blender/ashen_keeper/ashen_keeper_rigged.blend
Saves:  blender/ashen_keeper/ashen_keeper.blend (master source file)
"""

import math
from pathlib import Path
import bpy
from mathutils import Euler, Vector

BASE_DIR = Path(__file__).resolve().parent.parent
BLEND_IN = BASE_DIR / "ashen_keeper_rigged.blend"
BLEND_OUT = BASE_DIR / "ashen_keeper.blend"


def reset_pose(arm_obj) -> None:
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)

    for bname in (
        "Flame_Crown_Ctrl",
        "Flame_Back_L_Ctrl",
        "Flame_Back_R_Ctrl",
        "Flame_Halo_Ctrl",
        "Fireball_Orb_Ctrl",
        "Mouth_Final_Ctrl",
    ):
        arm_obj.pose.bones[bname].scale = (0.001, 0.001, 0.001)


def set_bone_char(arm_obj, name: str, offset=None, rot_deg=None, scale=None) -> None:
    """
    Sets bone offset and rotation defined in clean character rest axes (+X=Right, +Y=Depth, +Z=Up):
      - rot_deg=(rx, ry, rz):
          ry > 0 leans/tilts right (+X) in 2D screen plane!
          rx > 0 pitches forward/back in depth
          rz > 0 spins yaw counter-clockwise around vertical Z (faces -Y -> +X)!
    """
    pb = arm_obj.pose.bones[name]
    pb.rotation_mode = "XYZ"
    m_edit = pb.bone.matrix_local.to_3x3()
    m_inv = m_edit.inverted()

    if offset is not None:
        pb.location = m_inv @ Vector(offset)
    if rot_deg is not None:
        r_char = Euler(
            (math.radians(rot_deg[0]), math.radians(rot_deg[1]), math.radians(rot_deg[2])),
            "XYZ",
        ).to_matrix()
        pb.rotation_euler = (m_inv @ r_char @ m_edit).to_euler("XYZ")
    if scale is not None:
        pb.scale = Vector(scale)


def key_all_bones(arm_obj, frame: int) -> None:
    for pb in arm_obj.pose.bones:
        pb.keyframe_insert(data_path="location", frame=frame)
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        pb.keyframe_insert(data_path="scale", frame=frame)


def create_action(arm_obj, name: str, frame_start: int, frame_end: int):
    act = bpy.data.actions.get(name)
    if act:
        bpy.data.actions.remove(act)
    act = bpy.data.actions.new(name=name)
    act.use_fake_user = True
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act
    bpy.context.scene.frame_start = frame_start
    bpy.context.scene.frame_end = frame_end
    return act


def pose_combat_base(arm_obj, t: float = 0.0, crown_flame: bool = True, crouch: float = 0.0) -> None:
    """
    Canonical 3/4-to-side Combat Pose facing +X (Right) matching `Combat Pose` on ashen_keeper.jpg!
    """
    reset_pose(arm_obj)
    set_bone_char(arm_obj, "CTRL_Root", offset=(0.0, 0.0, -crouch), rot_deg=(0.0, 0.0, 30.0))
    set_bone_char(arm_obj, "Pelvis", offset=(0.0, 0.0, -0.10), rot_deg=(0.0, 12.0, 0.0))
    set_bone_char(arm_obj, "Spine", rot_deg=(0.0, 8.0, 0.0))
    set_bone_char(arm_obj, "Chest", rot_deg=(0.0, 8.0, -8.0))
    set_bone_char(arm_obj, "Head", rot_deg=(0.0, -10.0, -12.0))

    # Wide grounded martial Combat stance
    set_bone_char(arm_obj, "IK_Foot_L", offset=(0.18, -0.06, 0.0), rot_deg=(0.0, 0.0, -14.0))
    set_bone_char(arm_obj, "IK_Foot_R", offset=(-0.22, 0.08, 0.0), rot_deg=(0.0, 0.0, -18.0))
    set_bone_char(arm_obj, "Pole_Knee_L", offset=(0.24, -0.35, 0.06))
    set_bone_char(arm_obj, "Pole_Knee_R", offset=(-0.22, -0.35, 0.04))

    # Casting Claw swept backward/downward (`Combat Pose` silhouette!)
    set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.18, 0.06, 0.10))
    set_bone_char(arm_obj, "Hand_Cast", rot_deg=(0.0, -18.0, 0.0))
    set_bone_char(arm_obj, "Claw_Tips", rot_deg=(0.0, -12.0, 0.0))

    # Lantern Hand held forward cleanly in front of chest
    set_bone_char(arm_obj, "IK_Hand_Lant", offset=(0.10, -0.10, 0.08))

    # Swept tattered coat & sleeve
    sw = math.sin(t * math.pi * 2.0) * 4.5
    set_bone_char(arm_obj, "Skirt_L1", rot_deg=(0.0, -18.0 + sw, 0.0))
    set_bone_char(arm_obj, "Skirt_L2", rot_deg=(0.0, -12.0 + sw, 0.0))
    set_bone_char(arm_obj, "Skirt_R1", rot_deg=(0.0, -14.0 + sw, 0.0))
    set_bone_char(arm_obj, "Skirt_R2", rot_deg=(0.0, -10.0 + sw, 0.0))
    set_bone_char(arm_obj, "Skirt_Back1", rot_deg=(12.0, -14.0 + sw, 0.0))
    set_bone_char(arm_obj, "Skirt_Back2", rot_deg=(8.0, -10.0 + sw, 0.0))
    set_bone_char(arm_obj, "Tabard_1", rot_deg=(0.0, -10.0 + sw * 0.7, 0.0))
    set_bone_char(arm_obj, "Tabard_2", rot_deg=(0.0, -8.0 + sw, 0.0))
    set_bone_char(arm_obj, "Sleeve_1", rot_deg=(0.0, -22.0 + sw, 0.0))
    set_bone_char(arm_obj, "Sleeve_2", rot_deg=(0.0, -14.0 + sw, 0.0))

    # Keep Broken Halo open toward camera so all 4 bells & spikes read clearly!
    set_bone_char(arm_obj, "Halo_Ctrl", rot_deg=(0.0, -8.0, -20.0))
    bell_sw = math.sin(t * math.pi * 2.0 + 0.6) * 5.0
    for b in ("Bell_Outer_L", "Bell_Inner_L", "Bell_Inner_R", "Bell_Outer_R"):
        set_bone_char(arm_obj, b, rot_deg=(0.0, -6.0 + bell_sw, 0.0))

    # Lantern hanging vertically with slight pendulum motion
    l_sw = math.sin(t * math.pi * 2.0 + 0.3) * 4.0
    set_bone_char(arm_obj, "Chain_0", rot_deg=(0.0, -4.0 + l_sw * 0.5, 0.0))
    set_bone_char(arm_obj, "Lantern_Ctrl", rot_deg=(0.0, -4.0 + l_sw, 0.0))

    if crown_flame:
        flicker = 1.0 + math.sin(t * math.pi * 4.0) * 0.08
        set_bone_char(
            arm_obj,
            "Flame_Crown_Ctrl",
            offset=(-0.02, 0.0, 0.0),
            rot_deg=(0.0, -14.0 + math.sin(t * math.pi * 2.0) * 5.0, 0.0),
            scale=(1.0, 1.0, 1.02 * flicker),
        )


def build_canonical_poses(arm_obj) -> None:
    # 1. Pose_Front
    create_action(arm_obj, "Pose_Front", 1, 2)
    reset_pose(arm_obj)
    key_all_bones(arm_obj, 1)
    key_all_bones(arm_obj, 2)

    # 2. Pose_Side (profile facing +X with skull crown flame)
    create_action(arm_obj, "Pose_Side", 1, 2)
    reset_pose(arm_obj)
    set_bone_char(arm_obj, "CTRL_Root", rot_deg=(0.0, 0.0, 74.0))
    set_bone_char(arm_obj, "Pelvis", offset=(0.0, 0.0, -0.02), rot_deg=(0.0, 6.0, 0.0))
    set_bone_char(arm_obj, "Chest", rot_deg=(0.0, 6.0, 0.0))
    set_bone_char(arm_obj, "Head", rot_deg=(0.0, -6.0, 0.0))
    set_bone_char(arm_obj, "IK_Foot_L", offset=(0.0, -0.14, 0.0))
    set_bone_char(arm_obj, "IK_Foot_R", offset=(0.04, 0.14, 0.0))
    set_bone_char(arm_obj, "IK_Hand_Cast", offset=(0.02, 0.08, -0.04))
    set_bone_char(arm_obj, "IK_Hand_Lant", offset=(0.02, -0.10, 0.0))
    set_bone_char(arm_obj, "Halo_Ctrl", rot_deg=(0.0, -6.0, -26.0))
    set_bone_char(arm_obj, "Skirt_Back1", rot_deg=(16.0, -10.0, 0.0))
    set_bone_char(arm_obj, "Skirt_L1", rot_deg=(12.0, -10.0, 0.0))
    set_bone_char(arm_obj, "Skirt_R1", rot_deg=(12.0, -10.0, 0.0))
    set_bone_char(arm_obj, "Flame_Crown_Ctrl", offset=(-0.03, 0.02, 0.02), rot_deg=(0.0, -18.0, 0.0), scale=(1.0, 1.0, 1.05))
    key_all_bones(arm_obj, 1)
    key_all_bones(arm_obj, 2)

    # 3. Pose_Back (180 deg Z rotation: dark back skull IN FRONT of halo, full bells, jagged back coat!)
    create_action(arm_obj, "Pose_Back", 1, 2)
    reset_pose(arm_obj)
    set_bone_char(arm_obj, "CTRL_Root", rot_deg=(0.0, 0.0, 180.0))
    set_bone_char(arm_obj, "Halo_Ctrl", offset=(0.0, -0.44, 0.0))
    key_all_bones(arm_obj, 1)
    key_all_bones(arm_obj, 2)

    # 4. Pose_Combat
    create_action(arm_obj, "Pose_Combat", 1, 2)
    pose_combat_base(arm_obj, 0.0, crown_flame=True, crouch=0.02)
    key_all_bones(arm_obj, 1)
    key_all_bones(arm_obj, 2)


def build_game_animations(arm_obj) -> None:
    # 1. Idle (24f loop)
    create_action(arm_obj, "Idle", 1, 24)
    for f in range(1, 25):
        t = (f - 1) / 24.0
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=math.sin(t * math.pi * 2.0) * 0.015)
        set_bone_char(arm_obj, "IK_Hand_Lant", offset=(0.10, -0.10, 0.08 + math.sin(t * math.pi * 2.0) * 0.025))
        set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.18, 0.06, 0.10 + math.cos(t * math.pi * 2.0) * 0.025))
        key_all_bones(arm_obj, f)

    # 2. Hover (24f loop)
    create_action(arm_obj, "Hover", 1, 24)
    for f in range(1, 25):
        t = (f - 1) / 24.0
        lift = 0.18 + math.sin(t * math.pi * 2.0) * 0.045
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=-lift)
        set_bone_char(arm_obj, "IK_Foot_L", offset=(0.12, -0.06, -0.04), rot_deg=(0.0, 18.0, -14.0))
        set_bone_char(arm_obj, "IK_Foot_R", offset=(-0.14, 0.06, -0.02), rot_deg=(0.0, 22.0, -18.0))
        set_bone_char(arm_obj, "Skirt_L1", rot_deg=(0.0, -24.0 + math.sin(t * 6.283) * 8.0, 0.0))
        set_bone_char(arm_obj, "Skirt_R1", rot_deg=(0.0, -20.0 + math.cos(t * 6.283) * 8.0, 0.0))
        set_bone_char(arm_obj, "Tabard_1", rot_deg=(0.0, -18.0 + math.sin(t * 6.283) * 7.0, 0.0))
        key_all_bones(arm_obj, f)

    # 3. Walk (24f loop)
    create_action(arm_obj, "Walk", 1, 24)
    for f in range(1, 25):
        t = (f - 1) / 24.0
        ang = t * math.pi * 2.0
        s_l = math.sin(ang)
        s_r = math.sin(ang + math.pi)
        lift_l = max(0.0, math.cos(ang)) * 0.12
        lift_r = max(0.0, math.cos(ang + math.pi)) * 0.12
        bob = abs(math.cos(ang)) * 0.03

        reset_pose(arm_obj)
        set_bone_char(arm_obj, "CTRL_Root", offset=(0.0, 0.0, bob), rot_deg=(0.0, 0.0, 44.0))
        set_bone_char(arm_obj, "Pelvis", offset=(0.0, 0.0, -0.04), rot_deg=(0.0, 8.0, 0.0))
        set_bone_char(arm_obj, "Chest", rot_deg=(0.0, 8.0, -10.0))
        set_bone_char(arm_obj, "Head", rot_deg=(0.0, -8.0, -16.0))

        # World +X stride inside +44 deg rotated root
        set_bone_char(arm_obj, "IK_Foot_L", offset=(s_l * 0.16, -s_l * 0.14, lift_l), rot_deg=(0.0, -lift_l * 110.0, 0.0))
        set_bone_char(arm_obj, "IK_Foot_R", offset=(s_r * 0.16, -s_r * 0.14, lift_r), rot_deg=(0.0, -lift_r * 110.0, 0.0))

        set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.06 - s_l * 0.10, 0.06, 0.04))
        set_bone_char(arm_obj, "IK_Hand_Lant", offset=(0.06 - s_r * 0.08, -0.08, 0.02))
        set_bone_char(arm_obj, "Halo_Ctrl", rot_deg=(0.0, -4.0, -22.0))

        sw = math.sin(ang) * 7.0
        for b in ("Bell_Outer_L", "Bell_Inner_L", "Bell_Inner_R", "Bell_Outer_R"):
            set_bone_char(arm_obj, b, rot_deg=(0.0, -8.0 + sw, 0.0))
        set_bone_char(arm_obj, "Chain_0", rot_deg=(0.0, -10.0 - s_r * 8.0, 0.0))
        set_bone_char(arm_obj, "Lantern_Ctrl", rot_deg=(0.0, -12.0 - s_r * 10.0, 0.0))
        set_bone_char(arm_obj, "Skirt_L1", rot_deg=(0.0, -16.0 + sw, 0.0))
        set_bone_char(arm_obj, "Skirt_R1", rot_deg=(0.0, -16.0 - sw, 0.0))
        set_bone_char(arm_obj, "Skirt_Back1", rot_deg=(12.0, -14.0 + sw * 0.5, 0.0))
        set_bone_char(arm_obj, "Flame_Crown_Ctrl", offset=(-0.02, 0.01, 0.0), rot_deg=(0.0, -14.0, 0.0), scale=(0.95, 1.0, 1.0))
        key_all_bones(arm_obj, f)

    # 4. Run (16f loop)
    create_action(arm_obj, "Run", 1, 16)
    for f in range(1, 17):
        t = (f - 1) / 16.0
        ang = t * math.pi * 2.0
        s_l = math.sin(ang)
        s_r = math.sin(ang + math.pi)
        lift_l = max(0.0, math.cos(ang)) * 0.18
        lift_r = max(0.0, math.cos(ang + math.pi)) * 0.18
        bob = abs(math.cos(ang)) * 0.05

        reset_pose(arm_obj)
        set_bone_char(arm_obj, "CTRL_Root", offset=(0.0, 0.0, bob), rot_deg=(0.0, 0.0, 48.0))
        set_bone_char(arm_obj, "Pelvis", offset=(0.0, 0.0, -0.10), rot_deg=(0.0, 14.0, 0.0))
        set_bone_char(arm_obj, "Chest", rot_deg=(0.0, 14.0, -10.0))
        set_bone_char(arm_obj, "Head", rot_deg=(0.0, -16.0, -18.0))

        set_bone_char(arm_obj, "IK_Foot_L", offset=(s_l * 0.24, -s_l * 0.20, lift_l))
        set_bone_char(arm_obj, "IK_Foot_R", offset=(s_r * 0.24, -s_r * 0.20, lift_r))
        set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.20, 0.12, 0.16))
        set_bone_char(arm_obj, "IK_Hand_Lant", offset=(0.12, -0.12, 0.08))
        set_bone_char(arm_obj, "Halo_Ctrl", rot_deg=(0.0, -12.0, -24.0))

        sw = math.sin(ang) * 11.0
        for b in ("Bell_Outer_L", "Bell_Inner_L", "Bell_Inner_R", "Bell_Outer_R"):
            set_bone_char(arm_obj, b, rot_deg=(0.0, -22.0 + sw, 0.0))
        set_bone_char(arm_obj, "Chain_0", rot_deg=(0.0, -24.0 + sw * 0.6, 0.0))
        set_bone_char(arm_obj, "Lantern_Ctrl", rot_deg=(0.0, -26.0 + sw, 0.0))
        set_bone_char(arm_obj, "Skirt_Back1", rot_deg=(24.0, -24.0, 0.0))
        set_bone_char(arm_obj, "Skirt_L1", rot_deg=(12.0, -26.0 + sw, 0.0))
        set_bone_char(arm_obj, "Skirt_R1", rot_deg=(12.0, -26.0 - sw, 0.0))
        set_bone_char(arm_obj, "Sleeve_1", rot_deg=(0.0, -34.0, 0.0))
        set_bone_char(arm_obj, "Flame_Crown_Ctrl", offset=(-0.02, 0.02, 0.0), rot_deg=(0.0, -24.0, 0.0), scale=(1.05, 1.0, 1.15))
        key_all_bones(arm_obj, f)

    # 5. Turn (12f one-shot)
    create_action(arm_obj, "Turn", 1, 12)
    for f in range(1, 13):
        t = (f - 1) / 11.0
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=math.sin(t * math.pi) * 0.05)
        yaw = 30.0 - 60.0 * (t * t * (3.0 - 2.0 * t))
        lag = math.sin(t * math.pi)
        set_bone_char(arm_obj, "CTRL_Root", rot_deg=(0.0, 0.0, yaw))
        set_bone_char(arm_obj, "Halo_Ctrl", rot_deg=(0.0, 0.0, -20.0 + lag * 24.0))
        for b in ("Bell_Outer_L", "Bell_Inner_L", "Bell_Inner_R", "Bell_Outer_R"):
            set_bone_char(arm_obj, b, rot_deg=(0.0, -lag * 24.0, 0.0))
        set_bone_char(arm_obj, "Chain_0", rot_deg=(0.0, -lag * 22.0, 0.0))
        set_bone_char(arm_obj, "Lantern_Ctrl", rot_deg=(0.0, -lag * 26.0, 0.0))
        key_all_bones(arm_obj, f)

    # 6. Attack (18f one-shot: rear windup -> wide forward crimson claw slash -> recover)
    create_action(arm_obj, "Attack", 1, 18)
    for f in range(1, 19):
        t = (f - 1) / 17.0
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=0.04)
        if t < 0.36:
            u = t / 0.36
            set_bone_char(arm_obj, "Pelvis", offset=(-0.06 * u, 0.0, -0.08), rot_deg=(0.0, -14.0 * u, 0.0))
            set_bone_char(arm_obj, "Chest", rot_deg=(0.0, -16.0 * u, -8.0))
            set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.20 - 0.16 * u, 0.06, 0.12 + 0.36 * u))
            set_bone_char(arm_obj, "Claw_Tips", rot_deg=(0.0, -24.0 * u, 0.0))
        elif t < 0.68:
            u = (t - 0.36) / 0.32
            su = math.sin(u * math.pi * 0.5)
            set_bone_char(arm_obj, "CTRL_Root", offset=(0.0, 0.0, -0.04), rot_deg=(0.0, 0.0, 30.0 - 20.0 * su))
            set_bone_char(arm_obj, "Pelvis", offset=(0.14 * su, 0.0, -0.14), rot_deg=(0.0, 24.0 * su, 0.0))
            set_bone_char(arm_obj, "Chest", rot_deg=(0.0, 22.0 * su, 14.0 * su))
            set_bone_char(arm_obj, "Head", rot_deg=(0.0, -18.0, -12.0))
            # Sweep casting claw dramatically forward across +X clearly out beyond chest!
            set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.36 + 1.28 * su, -0.26 * su, 0.48 - 0.05 * su))
            set_bone_char(arm_obj, "Hand_Cast", rot_deg=(0.0, 32.0 * su, 0.0))
            set_bone_char(arm_obj, "Claw_Tips", rot_deg=(0.0, 18.0 * su, 0.0))
            set_bone_char(arm_obj, "IK_Hand_Lant", offset=(-0.06, 0.06, 0.02))
            set_bone_char(arm_obj, "Flame_Back_L_Ctrl", scale=(0.75 * su, 0.75 * su, 0.85 * su))
        else:
            u = (t - 0.68) / 0.32
            k = 1.0 - u
            set_bone_char(arm_obj, "Pelvis", offset=(0.14 * k, 0.0, -0.10), rot_deg=(0.0, 12.0 + 14.0 * k, 0.0))
            set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.18 + 0.88 * k, -0.18 * k, 0.10 + 0.22 * k))
            set_bone_char(arm_obj, "Hand_Cast", rot_deg=(0.0, 72.0 * k - 18.0 * u, 0.0))
        key_all_bones(arm_obj, f)

    # 7. Block (16f loop: braced guard behind raised forearm + tilted halo)
    create_action(arm_obj, "Block", 1, 16)
    for f in range(1, 17):
        t = (f - 1) / 16.0
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=0.10)
        set_bone_char(arm_obj, "Pelvis", offset=(-0.04, 0.0, -0.12), rot_deg=(0.0, -8.0, 0.0))
        set_bone_char(arm_obj, "Chest", rot_deg=(0.0, -8.0, -4.0))
        set_bone_char(arm_obj, "Head", rot_deg=(0.0, 4.0, -8.0))
        set_bone_char(arm_obj, "IK_Hand_Cast", offset=(0.48, -0.16, 0.44))
        set_bone_char(arm_obj, "Hand_Cast", rot_deg=(0.0, 56.0, 0.0))
        set_bone_char(arm_obj, "IK_Hand_Lant", offset=(0.20, -0.14, 0.14))
        set_bone_char(arm_obj, "Halo_Ctrl", rot_deg=(0.0, 10.0, -16.0))
        key_all_bones(arm_obj, f)

    # 8. Dodge (14f one-shot: fast backward spectral evade)
    create_action(arm_obj, "Dodge", 1, 14)
    for f in range(1, 15):
        t = (f - 1) / 13.0
        s = math.sin(t * math.pi)
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=0.14 * s)
        set_bone_char(arm_obj, "Pelvis", offset=(-0.18 * s, 0.0, -0.12 * s), rot_deg=(0.0, -24.0 * s, 0.0))
        set_bone_char(arm_obj, "Chest", rot_deg=(0.0, -18.0 * s, -6.0))
        set_bone_char(arm_obj, "IK_Foot_L", offset=(0.18 - 0.10 * s, -0.06, 0.10 * s))
        set_bone_char(arm_obj, "IK_Foot_R", offset=(-0.22 - 0.14 * s, 0.08, 0.06 * s))
        set_bone_char(arm_obj, "Chain_0", rot_deg=(0.0, 26.0 * s, 0.0))
        set_bone_char(arm_obj, "Lantern_Ctrl", rot_deg=(0.0, 32.0 * s, 0.0))
        set_bone_char(arm_obj, "Skirt_L1", rot_deg=(0.0, 24.0 * s, 0.0))
        set_bone_char(arm_obj, "Skirt_R1", rot_deg=(0.0, 24.0 * s, 0.0))
        key_all_bones(arm_obj, f)

    # 9. Hit (14f one-shot: recoil stagger backward + bell/lantern snap)
    create_action(arm_obj, "Hit", 1, 14)
    for f in range(1, 15):
        t = (f - 1) / 13.0
        k = math.sin(t * math.pi)
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=0.06 * k)
        set_bone_char(arm_obj, "Pelvis", offset=(-0.12 * k, 0.0, -0.10), rot_deg=(0.0, -22.0 * k, 0.0))
        set_bone_char(arm_obj, "Chest", rot_deg=(0.0, -20.0 * k, -8.0))
        set_bone_char(arm_obj, "Head", rot_deg=(0.0, -24.0 * k, -12.0))
        set_bone_char(arm_obj, "Halo_Ctrl", rot_deg=(0.0, -22.0 * k, -20.0))
        for idx, b in enumerate(("Bell_Outer_L", "Bell_Inner_L", "Bell_Inner_R", "Bell_Outer_R")):
            set_bone_char(arm_obj, b, rot_deg=(0.0, (-34.0 - idx * 4.0) * k, 0.0))
        set_bone_char(arm_obj, "Chain_0", rot_deg=(0.0, 24.0 * k, 0.0))
        set_bone_char(arm_obj, "Lantern_Ctrl", rot_deg=(0.0, 34.0 * k, 0.0))
        key_all_bones(arm_obj, f)

    # 10. Fall (12f one-shot)
    create_action(arm_obj, "Fall", 1, 12)
    for f in range(1, 13):
        t = (f - 1) / 11.0
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=0.40 * t)
        set_bone_char(arm_obj, "Pelvis", offset=(0.0, 0.0, -0.32 * t), rot_deg=(0.0, 14.0 * t, 0.0))
        set_bone_char(arm_obj, "IK_Foot_L", offset=(0.18, -0.06, 0.14 * t))
        set_bone_char(arm_obj, "IK_Foot_R", offset=(-0.22, 0.08, 0.08 * t))
        set_bone_char(arm_obj, "Skirt_L1", rot_deg=(0.0, -30.0 * t, 0.0))
        set_bone_char(arm_obj, "Skirt_R1", rot_deg=(0.0, 26.0 * t, 0.0))
        set_bone_char(arm_obj, "Sleeve_1", rot_deg=(0.0, 28.0 * t, 0.0))
        key_all_bones(arm_obj, f)

    # 11. Death (24f one-shot: physically believable knee-buckle -> collapse horizontally onto ground!)
    create_action(arm_obj, "Death", 1, 24)
    for f in range(1, 25):
        t = (f - 1) / 23.0
        knee = min(1.0, t * 2.1)
        fall = max(0.0, (t - 0.30) / 0.70)
        ease_f = fall * fall * (3.0 - 2.0 * fall)

        reset_pose(arm_obj)
        # Drop whole character onto floor centered inside frame (-X backward collapse!)
        set_bone_char(arm_obj, "CTRL_Root", offset=(0.35 * ease_f, 0.0, 0.0), rot_deg=(0.0, 0.0, 32.0))
        set_bone_char(
            arm_obj,
            "Pelvis",
            offset=(0.08 * ease_f, 0.0, -0.42 * knee - 0.44 * ease_f),
            rot_deg=(0.0, -76.0 * ease_f, 0.0),
        )
        set_bone_char(arm_obj, "Spine", rot_deg=(0.0, -6.0 * ease_f, 0.0))
        set_bone_char(arm_obj, "Chest", rot_deg=(0.0, -6.0 * ease_f, 0.0))
        set_bone_char(arm_obj, "Head", rot_deg=(0.0, 14.0 * ease_f, -12.0))
        set_bone_char(arm_obj, "Halo_Ctrl", rot_deg=(0.0, -10.0 * ease_f, -20.0))

        # Knees buckle down, feet stay near floor
        set_bone_char(arm_obj, "IK_Foot_L", offset=(0.16, -0.06, 0.04 * ease_f), rot_deg=(0.0, 35.0 * ease_f, -14.0))
        set_bone_char(arm_obj, "IK_Foot_R", offset=(-0.12, 0.06, 0.04 * ease_f), rot_deg=(0.0, 28.0 * ease_f, -18.0))
        set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.48 * ease_f - 0.14, 0.04, -0.68 * ease_f))
        set_bone_char(arm_obj, "IK_Hand_Lant", offset=(0.12 - 0.28 * ease_f, -0.08, -0.78 * ease_f))
        set_bone_char(arm_obj, "Chain_0", rot_deg=(0.0, 62.0 * ease_f, 0.0))
        set_bone_char(arm_obj, "Lantern_Ctrl", rot_deg=(0.0, 74.0 * ease_f, 0.0))

        if t < 0.72:
            f_fade = max(0.001, 1.0 - t / 0.72)
            set_bone_char(arm_obj, "Flame_Crown_Ctrl", scale=(f_fade, f_fade, f_fade))
        key_all_bones(arm_obj, f)

    # 12. CastFireball (30f one-shot: raise claw high -> charge blazing spiked fireball -> thrust release!)
    create_action(arm_obj, "CastFireball", 1, 30)
    for f in range(1, 31):
        t = (f - 1) / 29.0
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=0.04)
        if t < 0.22:
            u = t / 0.22
            set_bone_char(arm_obj, "Pelvis", offset=(-0.06 * u, 0.0, -0.08), rot_deg=(0.0, -14.0 * u, 0.0))
            set_bone_char(arm_obj, "Chest", rot_deg=(0.0, -12.0 * u, -8.0))
            set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.18 - 0.10 * u, 0.04, 0.10 + 0.62 * u))
            set_bone_char(arm_obj, "Fireball_Orb_Ctrl", scale=(0.4 * u, 0.4 * u, 0.4 * u))
            set_bone_char(arm_obj, "Flame_Back_L_Ctrl", scale=(0.5 * u, 0.5 * u, 0.55 * u))
            set_bone_char(arm_obj, "Flame_Back_R_Ctrl", scale=(0.5 * u, 0.5 * u, 0.55 * u))
        elif t < 0.62:
            u = (t - 0.22) / 0.40
            trem = math.sin(t * 48.0) * 0.02
            set_bone_char(arm_obj, "Pelvis", offset=(-0.06 + trem, 0.0, -0.06), rot_deg=(0.0, -14.0, 0.0))
            set_bone_char(arm_obj, "Chest", rot_deg=(0.0, -12.0, -8.0))
            set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.38 + trem, -0.04, 0.68 + trem))
            set_bone_char(arm_obj, "Hand_Cast", rot_deg=(0.0, -35.0, 0.0))
            orb_s = 0.4 + 0.85 * u + math.sin(t * 40.0) * 0.06
            set_bone_char(arm_obj, "Fireball_Orb_Ctrl", rot_deg=(0.0, t * 360.0, 0.0), scale=(orb_s, orb_s, orb_s))
            set_bone_char(arm_obj, "Flame_Back_L_Ctrl", scale=(0.5 + 0.45 * u, 0.8, 0.55 + 0.50 * u))
            set_bone_char(arm_obj, "Flame_Back_R_Ctrl", scale=(0.5 + 0.45 * u, 0.8, 0.55 + 0.50 * u))
            set_bone_char(arm_obj, "Flame_Halo_Ctrl", scale=(0.8 * u, 0.8 * u, 0.9 * u))
        elif t < 0.78:
            u = (t - 0.62) / 0.16
            su = math.sin(u * math.pi * 0.5)
            set_bone_char(arm_obj, "Pelvis", offset=(0.14 * su, 0.0, -0.12), rot_deg=(0.0, 22.0 * su, 0.0))
            set_bone_char(arm_obj, "Chest", rot_deg=(0.0, 22.0 * su, 8.0 * su))
            set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.28 + 1.06 * su, -0.16 * su, 0.72 - 0.28 * su))
            set_bone_char(arm_obj, "Hand_Cast", rot_deg=(0.0, 64.0 * su, 0.0))
            orb_f = max(0.001, 1.35 * (1.0 - u))
            set_bone_char(arm_obj, "Fireball_Orb_Ctrl", rot_deg=(0.0, t * 360.0, 0.0), scale=(orb_f, orb_f, orb_f))
            set_bone_char(arm_obj, "Flame_Back_L_Ctrl", scale=(0.95, 1.0, 1.05))
            set_bone_char(arm_obj, "Flame_Back_R_Ctrl", scale=(0.95, 1.0, 1.05))
            set_bone_char(arm_obj, "Flame_Halo_Ctrl", scale=(0.9, 0.9, 1.0))
        else:
            u = (t - 0.78) / 0.22
            k = 1.0 - u
            set_bone_char(arm_obj, "Pelvis", offset=(0.14 * k, 0.0, -0.10), rot_deg=(0.0, 12.0 + 10.0 * k, 0.0))
            set_bone_char(arm_obj, "IK_Hand_Cast", offset=(-0.18 + 0.96 * k, -0.16 * k, 0.10 + 0.34 * k))
            f_rem = max(0.001, k)
            set_bone_char(arm_obj, "Flame_Back_L_Ctrl", scale=(f_rem, f_rem, f_rem))
            set_bone_char(arm_obj, "Flame_Back_R_Ctrl", scale=(f_rem, f_rem, f_rem))
            set_bone_char(arm_obj, "Flame_Halo_Ctrl", scale=(f_rem, f_rem, f_rem))
        key_all_bones(arm_obj, f)

    # 13. FinalFlame (24f loop: Phase III Living Inferno!)
    create_action(arm_obj, "FinalFlame", 1, 24)
    for f in range(1, 25):
        t = (f - 1) / 24.0
        ang = t * math.pi * 2.0
        pose_combat_base(arm_obj, t, crown_flame=True, crouch=-0.10 + math.sin(ang) * 0.04)
        set_bone_char(arm_obj, "Mouth_Calm_Ctrl", scale=(0.001, 0.001, 0.001))
        set_bone_char(arm_obj, "Mouth_Final_Ctrl", scale=(1.0, 1.0, 1.0 + math.sin(ang * 2.0) * 0.12))
        set_bone_char(
            arm_obj,
            "Flame_Crown_Ctrl",
            offset=(-0.02, 0.0, 0.0),
            rot_deg=(0.0, -12.0 + math.sin(ang) * 8.0, 0.0),
            scale=(1.35, 1.2, 1.38 + math.cos(ang * 2.0) * 0.14),
        )
        set_bone_char(arm_obj, "Flame_Back_L_Ctrl", rot_deg=(0.0, -8.0 + math.sin(ang) * 6.0, 0.0), scale=(1.15, 1.0, 1.22 + math.sin(ang * 2.0) * 0.12))
        set_bone_char(arm_obj, "Flame_Back_R_Ctrl", rot_deg=(0.0, 8.0 - math.cos(ang) * 6.0, 0.0), scale=(1.15, 1.0, 1.22 + math.cos(ang * 2.0) * 0.12))
        set_bone_char(arm_obj, "Flame_Halo_Ctrl", rot_deg=(0.0, math.sin(ang) * 5.0, 0.0), scale=(1.2, 1.0, 1.28 + math.sin(ang * 3.0) * 0.1))

        storm = math.sin(ang) * 14.0
        set_bone_char(arm_obj, "Skirt_L1", rot_deg=(0.0, -28.0 + storm, 0.0))
        set_bone_char(arm_obj, "Skirt_R1", rot_deg=(0.0, -22.0 + storm, 0.0))
        set_bone_char(arm_obj, "Sleeve_1", rot_deg=(0.0, -32.0 + storm, 0.0))
        for idx, b in enumerate(("Bell_Outer_L", "Bell_Inner_L", "Bell_Inner_R", "Bell_Outer_R")):
            set_bone_char(arm_obj, b, rot_deg=(0.0, -12.0 + math.sin(ang + idx * 0.7) * 18.0, 0.0))
        key_all_bones(arm_obj, f)


def main() -> None:
    bpy.ops.wm.open_mainfile(filepath=str(BLEND_IN))
    arm_obj = bpy.data.objects["AshenKeeper_Armature"]
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")

    build_canonical_poses(arm_obj)
    build_game_animations(arm_obj)

    arm_obj.animation_data.action = bpy.data.actions["Pose_Combat"]
    bpy.context.scene.frame_set(1)
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print(f"Saved animated master blend to {BLEND_OUT} with {len(bpy.data.actions)} actions.")


if __name__ == "__main__":
    main()
