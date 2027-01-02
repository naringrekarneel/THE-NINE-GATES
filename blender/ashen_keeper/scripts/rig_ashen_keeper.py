"""
THE NINE GATES — Blender 5.3.1 Rigging Pipeline: Demon I (The Ashen Keeper)
Step 2: Builds the complete IK & Secondary-Physics Armature (`AshenKeeper_Armature`),
assigns smooth deformation weight groups to limbs/claw/robes/tabard/sleeves,
and links head/halo/bells/chain/lantern/flames/GreasePencil cleanly to control bones.
Reads:  blender/ashen_keeper/ashen_keeper_model.blend
Saves:  blender/ashen_keeper/ashen_keeper_rigged.blend
"""

import math
from pathlib import Path
import bpy
from mathutils import Vector, Matrix

BASE_DIR = Path(__file__).resolve().parent.parent
BLEND_IN = BASE_DIR / "ashen_keeper_model.blend"
BLEND_OUT = BASE_DIR / "ashen_keeper_rigged.blend"


def set_chain_weights(obj_name: str, bone_segments: list[tuple[str, Vector, Vector]], arm_obj) -> None:
    """
    Assigns smooth distance-interpolated vertex weights along multi-bone chains
    so knees, elbows, wrists, claws, robes, tabard, and sleeves deform naturally.
    """
    obj = bpy.data.objects.get(obj_name)
    if obj is None or obj.type != "MESH":
        return

    obj.parent = arm_obj
    mod = obj.modifiers.get("Armature") or obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    # Place Armature modifier BEFORE Solidify ink outline so outlines deform with the mesh!
    if "InkOutline" in obj.modifiers:
        idx = list(obj.modifiers).index(obj.modifiers["InkOutline"])
        if idx == 0:
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_move_up(modifier="Armature")

    obj.vertex_groups.clear()
    vgroups = {bname: obj.vertex_groups.new(name=bname) for bname, _, _ in bone_segments}

    for v in obj.data.vertices:
        co = obj.matrix_world @ v.co
        # Compute inverse-distance weight to each bone segment
        raw_weights = []
        for bname, p0, p1 in bone_segments:
            seg = p1 - p0
            seg_len2 = seg.length_squared
            if seg_len2 < 1e-8:
                d = (co - p0).length
            else:
                t = max(0.0, min(1.0, (co - p0).dot(seg) / seg_len2))
                proj = p0 + seg * t
                d = (co - proj).length
            raw_weights.append((bname, 1.0 / ((d + 0.035) ** 2.6)))

        total = sum(w for _, w in raw_weights) or 1.0
        for bname, w in raw_weights:
            norm_w = w / total
            if norm_w > 0.01:
                vgroups[bname].add([v.index], norm_w, "REPLACE")


def set_single_bone_deform(obj_name: str, bone_name: str, arm_obj) -> None:
    """Attaches a mesh or Grease Pencil object cleanly to a single control bone."""
    obj = bpy.data.objects.get(obj_name)
    if obj is None:
        return
    if obj.type == "MESH":
        obj.parent = arm_obj
        mod = obj.modifiers.get("Armature") or obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        if "InkOutline" in obj.modifiers:
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_move_up(modifier="Armature")
        obj.vertex_groups.clear()
        vg = obj.vertex_groups.new(name=bone_name)
        vg.add([v.index for v in obj.data.vertices], 1.0, "REPLACE")
    else:
        # Grease Pencil / Empty / Curve: flush view layer before computing BoneFollow inverse matrix
        bpy.context.view_layer.update()
        con = obj.constraints.get("BoneFollow") or obj.constraints.new("CHILD_OF")
        con.name = "BoneFollow"
        con.target = arm_obj
        con.subtarget = bone_name
        arm_pb = arm_obj.pose.bones[bone_name]
        bone_world = arm_obj.matrix_world @ arm_pb.matrix
        con.inverse_matrix = bone_world.inverted()


def build_armature() -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("AshenKeeper_Armature")
    arm_data.display_type = "STICK"
    arm_obj = bpy.data.objects.new("AshenKeeper_Armature", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(
        name: str,
        head: tuple[float, float, float],
        tail: tuple[float, float, float],
        parent_name: str | None = None,
        connected: bool = False,
        use_deform: bool = True,
        roll: float = 0.0,
    ):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.use_deform = use_deform
        b.roll = roll
        if parent_name:
            b.parent = eb[parent_name]
            b.use_connect = connected
        return b

    # 1. Core Spine & Head Controls
    add_bone("CTRL_Root", (0.0, 0.0, 0.0), (0.0, 0.35, 0.0), None, False, False)
    add_bone("Pelvis", (0.0, 0.0, 1.04), (0.0, 0.0, 1.18), "CTRL_Root", False, True)
    add_bone("Spine", (0.0, 0.0, 1.18), (0.0, 0.0, 1.38), "Pelvis", True, True)
    add_bone("Chest", (0.0, 0.0, 1.38), (0.0, 0.0, 1.62), "Spine", True, True)
    add_bone("Neck", (0.0, 0.02, 1.62), (0.0, 0.02, 1.80), "Chest", True, True)
    add_bone("Head", (0.0, 0.0, 1.80), (0.0, 0.0, 2.18), "Neck", True, True)
    add_bone("Cowl_Ctrl", (0.0, -0.02, 1.56), (0.0, -0.02, 1.44), "Chest", False, True)

    # 2. 2-Bone IK Legs (slight -Y knee bend for reliable IK plane!)
    add_bone("Thigh_L", (0.08, 0.0, 1.08), (0.13, -0.015, 0.54), "Pelvis", False, True)
    add_bone("Shin_L", (0.13, -0.015, 0.54), (0.20, 0.0, 0.03), "Thigh_L", True, True)
    add_bone("Foot_L", (0.20, 0.0, 0.03), (0.31, 0.0, 0.02), "Shin_L", True, True)
    add_bone("IK_Foot_L", (0.20, 0.0, 0.03), (0.32, 0.0, 0.03), "CTRL_Root", False, False)
    add_bone("Pole_Knee_L", (0.16, -0.55, 0.54), (0.16, -0.70, 0.54), "CTRL_Root", False, False)

    add_bone("Thigh_R", (-0.08, 0.0, 1.08), (-0.13, -0.015, 0.54), "Pelvis", False, True)
    add_bone("Shin_R", (-0.13, -0.015, 0.54), (-0.20, 0.0, 0.03), "Thigh_R", True, True)
    add_bone("Foot_R", (-0.20, 0.0, 0.03), (-0.31, 0.0, 0.02), "Shin_R", True, True)
    add_bone("IK_Foot_R", (-0.20, 0.0, 0.03), (-0.32, 0.0, 0.03), "CTRL_Root", False, False)
    add_bone("Pole_Knee_R", (-0.16, -0.55, 0.54), (-0.16, -0.70, 0.54), "CTRL_Root", False, False)

    # 3. 2-Bone IK Casting Arm + Claw Controls (viewer-left `-X`)
    add_bone("Shoulder_Cast", (-0.04, 0.0, 1.55), (-0.13, -0.01, 1.56), "Chest", False, True)
    add_bone("UpperArm_Cast", (-0.13, -0.01, 1.56), (-0.30, 0.02, 1.28), "Shoulder_Cast", True, True)
    add_bone("Forearm_Cast", (-0.30, 0.02, 1.28), (-0.42, -0.03, 1.00), "UpperArm_Cast", True, True)
    add_bone("Hand_Cast", (-0.42, -0.03, 1.00), (-0.48, -0.04, 0.86), "Forearm_Cast", True, True)
    add_bone("Claw_Tips", (-0.47, -0.035, 0.90), (-0.56, -0.04, 0.72), "Hand_Cast", False, True)
    add_bone("IK_Hand_Cast", (-0.42, -0.03, 1.00), (-0.54, -0.03, 1.00), "CTRL_Root", False, False)
    add_bone("Pole_Elbow_Cast", (-0.18, 0.58, 1.32), (-0.18, 0.72, 1.32), "CTRL_Root", False, False)

    # 4. 2-Bone IK Lantern Arm (viewer-right `+X`)
    add_bone("Shoulder_Lant", (0.04, 0.0, 1.55), (0.13, -0.01, 1.56), "Chest", False, True)
    add_bone("UpperArm_Lant", (0.13, -0.01, 1.56), (0.28, 0.02, 1.24), "Shoulder_Lant", True, True)
    add_bone("Forearm_Lant", (0.28, 0.02, 1.24), (0.43, -0.04, 1.32), "UpperArm_Lant", True, True)
    add_bone("Hand_Lant", (0.43, -0.04, 1.32), (0.49, -0.04, 1.29), "Forearm_Lant", True, True)
    add_bone("IK_Hand_Lant", (0.43, -0.04, 1.32), (0.55, -0.04, 1.32), "CTRL_Root", False, False)
    add_bone("Pole_Elbow_Lant", (0.30, 0.48, 1.18), (0.30, 0.64, 1.18), "CTRL_Root", False, False)

    # 5. Clothing & Sleeve Secondary Deformation Chains
    add_bone("Skirt_L1", (-0.13, -0.03, 1.06), (-0.21, -0.03, 0.72), "Pelvis", False, True)
    add_bone("Skirt_L2", (-0.21, -0.03, 0.72), (-0.28, -0.03, 0.36), "Skirt_L1", True, True)
    add_bone("Skirt_R1", (0.13, -0.03, 1.06), (0.21, -0.03, 0.72), "Pelvis", False, True)
    add_bone("Skirt_R2", (0.21, -0.03, 0.72), (0.28, -0.03, 0.36), "Skirt_R1", True, True)
    add_bone("Skirt_Back1", (0.0, 0.05, 1.08), (0.0, 0.05, 0.72), "Pelvis", False, True)
    add_bone("Skirt_Back2", (0.0, 0.05, 0.72), (0.0, 0.05, 0.34), "Skirt_Back1", True, True)
    add_bone("Tabard_1", (0.0, -0.07, 1.03), (0.0, -0.07, 0.70), "Pelvis", False, True)
    add_bone("Tabard_2", (0.0, -0.07, 0.70), (0.0, -0.07, 0.38), "Tabard_1", True, True)
    add_bone("Sleeve_1", (-0.18, -0.04, 1.52), (-0.28, -0.04, 1.30), "UpperArm_Cast", False, True)
    add_bone("Sleeve_2", (-0.28, -0.04, 1.30), (-0.38, -0.04, 1.05), "Sleeve_1", True, True)

    # 6. Broken Temple-Wheel Halo & 4 Hanging Temple Bells
    add_bone("Halo_Ctrl", (0.0, 0.21, 2.10), (0.0, 0.21, 2.46), "Chest", False, True)
    add_bone("Bell_Outer_L", (-0.74, 0.21, 2.08), (-0.74, 0.21, 1.72), "Halo_Ctrl", False, True)
    add_bone("Bell_Inner_L", (-0.43, 0.21, 2.08), (-0.43, 0.21, 1.84), "Halo_Ctrl", False, True)
    add_bone("Bell_Inner_R", (0.43, 0.21, 2.08), (0.43, 0.21, 1.84), "Halo_Ctrl", False, True)
    add_bone("Bell_Outer_R", (0.74, 0.21, 2.08), (0.74, 0.21, 1.72), "Halo_Ctrl", False, True)

    # 7. Chained Lantern Pendulum Chain (Chain_0..3 -> Lantern_Ctrl)
    # use_inherit_rotation = False on Chain_0 keeps the lantern hanging naturally downward under gravity!
    b_ch0 = add_bone("Chain_0", (0.48, -0.04, 1.29), (0.48, -0.04, 1.225), "Hand_Lant", False, True)
    b_ch0.use_inherit_rotation = False
    add_bone("Chain_1", (0.48, -0.04, 1.225), (0.48, -0.04, 1.160), "Chain_0", True, True)
    add_bone("Chain_2", (0.48, -0.04, 1.160), (0.48, -0.04, 1.095), "Chain_1", True, True)
    add_bone("Chain_3", (0.48, -0.04, 1.095), (0.48, -0.04, 1.020), "Chain_2", True, True)
    add_bone("Lantern_Ctrl", (0.48, -0.04, 1.020), (0.48, -0.04, 0.620), "Chain_3", True, True)

    # 8. Flame & Facial Expression Controls
    add_bone("Flame_Crown_Ctrl", (0.06, 0.01, 2.08), (0.06, 0.01, 2.48), "Head", False, True)
    add_bone("Flame_Back_L_Ctrl", (-0.34, 0.30, 1.56), (-0.42, 0.30, 2.25), "Chest", False, True)
    add_bone("Flame_Back_R_Ctrl", (0.34, 0.30, 1.56), (0.42, 0.30, 2.25), "Chest", False, True)
    add_bone("Flame_Halo_Ctrl", (0.0, 0.34, 1.98), (0.0, 0.34, 2.85), "Halo_Ctrl", False, True)
    add_bone("Fireball_Orb_Ctrl", (-0.54, -0.05, 0.82), (-0.54, -0.05, 0.98), "Hand_Cast", False, True)
    add_bone("Mouth_Final_Ctrl", (0.0, -0.165, 1.845), (0.0, -0.165, 1.885), "Head", False, True)
    add_bone("Mouth_Calm_Ctrl", (0.0, -0.165, 1.855), (0.0, -0.165, 1.885), "Head", False, True)

    # Compute exact zero-twist IK pole angles from rest EditBone orientation vs pole target!
    def calc_pole_angle(upper_name: str, lower_name: str, pole_name: str) -> float:
        ub = eb[upper_name]
        lb = eb[lower_name]
        pl = eb[pole_name]
        # Axis from upper head -> lower tail projected onto plane orthogonal to pole
        axis = (lb.tail - ub.head).normalized()
        pole_dir = (pl.head - ub.head)
        pole_proj = (pole_dir - axis * pole_dir.dot(axis)).normalized()
        bone_x = ub.x_axis.normalized()
        bone_x_proj = (bone_x - axis * bone_x.dot(axis)).normalized()
        ang = bone_x_proj.angle(pole_proj, 0.0)
        if bone_x_proj.cross(pole_proj).dot(axis) < 0:
            ang = -ang
        return ang

    pole_ang_leg_l = calc_pole_angle("Thigh_L", "Shin_L", "Pole_Knee_L")
    pole_ang_leg_r = calc_pole_angle("Thigh_R", "Shin_R", "Pole_Knee_R")
    pole_ang_cast = calc_pole_angle("UpperArm_Cast", "Forearm_Cast", "Pole_Elbow_Cast")
    pole_ang_lant = calc_pole_angle("UpperArm_Lant", "Forearm_Lant", "Pole_Elbow_Lant")

    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones

    # Configure 2-Bone IK Constraints with zero rest-pose twist
    def add_ik(bone_name: str, target_name: str, pole_name: str, pole_ang_rad: float, chain_len: int = 2):
        con = pb[bone_name].constraints.new("IK")
        con.target = arm_obj
        con.subtarget = target_name
        con.pole_target = arm_obj
        con.pole_subtarget = pole_name
        con.pole_angle = pole_ang_rad
        con.chain_count = chain_len

    add_ik("Shin_L", "IK_Foot_L", "Pole_Knee_L", pole_ang_leg_l, 2)
    add_ik("Shin_R", "IK_Foot_R", "Pole_Knee_R", pole_ang_leg_r, 2)
    add_ik("Forearm_Cast", "IK_Hand_Cast", "Pole_Elbow_Cast", pole_ang_cast, 2)
    add_ik("Forearm_Lant", "IK_Hand_Lant", "Pole_Elbow_Lant", pole_ang_lant, 2)

    # Feet maintain clean ground orientation from IK_Foot targets
    for side in ("L", "R"):
        c_rot = pb[f"Foot_{side}"].constraints.new("COPY_ROTATION")
        c_rot.target = arm_obj
        c_rot.subtarget = f"IK_Foot_{side}"
        c_rot.mix_mode = "REPLACE"

    # Keep Lantern & Chain hanging softly downward unless animated to swing!
    for pbone_name in ("Chain_0", "Lantern_Ctrl"):
        pbone = pb[pbone_name]
        pbone.rotation_mode = "XYZ"

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def bind_meshes_to_armature(arm_obj: bpy.types.Object) -> None:
    # Skull & face parts -> Head bone
    for obj_name in (
        "AK_SkullMask",
        "AK_EyeSocket_L",
        "AK_EyeSocket_R",
        "AK_EyeGlow_L",
        "AK_EyeGlow_R",
        "AK_ForeheadSigil",
        "AK_InkDetails_GP",
    ):
        set_single_bone_deform(obj_name, "Head", arm_obj)

    set_single_bone_deform("AK_MouthCalm", "Mouth_Calm_Ctrl", arm_obj)
    set_single_bone_deform("AK_MouthFinalFlame", "Mouth_Final_Ctrl", arm_obj)
    set_single_bone_deform("AK_Neck", "Neck", arm_obj)

    # Torso & Chest cloth
    set_chain_weights(
        "AK_TorsoTunic",
        [
            ("Pelvis", Vector((0, 0, 1.04)), Vector((0, 0, 1.18))),
            ("Spine", Vector((0, 0, 1.18)), Vector((0, 0, 1.38))),
            ("Chest", Vector((0, 0, 1.38)), Vector((0, 0, 1.62))),
        ],
        arm_obj,
    )
    for xw in ("AK_XWrap_1", "AK_XWrap_2"):
        set_chain_weights(
            xw,
            [
                ("Pelvis", Vector((0, 0, 1.06)), Vector((0, 0, 1.18))),
                ("Spine", Vector((0, 0, 1.18)), Vector((0, 0, 1.38))),
                ("Chest", Vector((0, 0, 1.38)), Vector((0, 0, 1.60))),
            ],
            arm_obj,
        )
    set_single_bone_deform("AK_ShoulderCowl", "Cowl_Ctrl", arm_obj)
    set_single_bone_deform("AK_Belt", "Pelvis", arm_obj)
    set_single_bone_deform("AK_BeltBuckle", "Pelvis", arm_obj)
    set_single_bone_deform("AK_ShoulderTatter_R", "Shoulder_Lant", arm_obj)
    set_single_bone_deform("AK_RobeInk_GP", "Pelvis", arm_obj)

    # Legs & Feet (smooth multi-bone weights across Hip -> Knee -> Ankle -> Foot)
    set_chain_weights(
        "AK_Leg_L",
        [
            ("Thigh_L", Vector((0.08, 0, 1.08)), Vector((0.13, 0, 0.54))),
            ("Shin_L", Vector((0.13, 0, 0.54)), Vector((0.20, 0, 0.03))),
        ],
        arm_obj,
    )
    set_chain_weights(
        "AK_Leg_R",
        [
            ("Thigh_R", Vector((-0.08, 0, 1.08)), Vector((-0.13, 0, 0.54))),
            ("Shin_R", Vector((-0.13, 0, 0.54)), Vector((-0.20, 0, 0.03))),
        ],
        arm_obj,
    )
    set_single_bone_deform("AK_Foot_L", "Foot_L", arm_obj)
    set_single_bone_deform("AK_Foot_R", "Foot_R", arm_obj)

    # Arms & Claws
    set_chain_weights(
        "AK_Arm_Cast",
        [
            ("UpperArm_Cast", Vector((-0.13, -0.01, 1.56)), Vector((-0.30, 0, 1.28))),
            ("Forearm_Cast", Vector((-0.30, 0, 1.28)), Vector((-0.42, -0.03, 1.00))),
        ],
        arm_obj,
    )
    set_chain_weights(
        "AK_Claw_Cast",
        [
            ("Hand_Cast", Vector((-0.42, -0.03, 1.00)), Vector((-0.46, -0.035, 0.92))),
            ("Claw_Tips", Vector((-0.46, -0.035, 0.92)), Vector((-0.58, -0.04, 0.70))),
        ],
        arm_obj,
    )
    set_chain_weights(
        "AK_Arm_Lantern",
        [
            ("UpperArm_Lant", Vector((0.13, -0.01, 1.56)), Vector((0.28, 0, 1.24))),
            ("Forearm_Lant", Vector((0.28, 0, 1.24)), Vector((0.43, -0.04, 1.32))),
        ],
        arm_obj,
    )
    set_single_bone_deform("AK_Claw_Lantern", "Hand_Lant", arm_obj)

    # Secondary Robes, Tabard & Torn Sleeve
    set_chain_weights(
        "AK_Skirt_L",
        [
            ("Pelvis", Vector((-0.10, -0.03, 1.06)), Vector((-0.13, -0.03, 1.06))),
            ("Skirt_L1", Vector((-0.13, -0.03, 1.06)), Vector((-0.21, -0.03, 0.72))),
            ("Skirt_L2", Vector((-0.21, -0.03, 0.72)), Vector((-0.28, -0.03, 0.36))),
        ],
        arm_obj,
    )
    set_chain_weights(
        "AK_Skirt_R",
        [
            ("Pelvis", Vector((0.10, -0.03, 1.06)), Vector((0.13, -0.03, 1.06))),
            ("Skirt_R1", Vector((0.13, -0.03, 1.06)), Vector((0.21, -0.03, 0.72))),
            ("Skirt_R2", Vector((0.21, -0.03, 0.72)), Vector((0.28, -0.03, 0.36))),
        ],
        arm_obj,
    )
    set_chain_weights(
        "AK_Skirt_Back",
        [
            ("Pelvis", Vector((0, 0.05, 1.08)), Vector((0, 0.05, 1.08))),
            ("Skirt_Back1", Vector((0, 0.05, 1.08)), Vector((0, 0.05, 0.72))),
            ("Skirt_Back2", Vector((0, 0.05, 0.72)), Vector((0, 0.05, 0.34))),
        ],
        arm_obj,
    )
    set_chain_weights(
        "AK_CrimsonTabard",
        [
            ("Pelvis", Vector((0, -0.07, 1.03)), Vector((0, -0.07, 1.03))),
            ("Tabard_1", Vector((0, -0.07, 1.03)), Vector((0, -0.07, 0.70))),
            ("Tabard_2", Vector((0, -0.07, 0.70)), Vector((0, -0.07, 0.38))),
        ],
        arm_obj,
    )
    set_chain_weights(
        "AK_TornSleeve",
        [
            ("UpperArm_Cast", Vector((-0.13, -0.04, 1.56)), Vector((-0.24, -0.04, 1.38))),
            ("Sleeve_1", Vector((-0.18, -0.04, 1.52)), Vector((-0.28, -0.04, 1.30))),
            ("Sleeve_2", Vector((-0.28, -0.04, 1.30)), Vector((-0.38, -0.04, 1.05))),
        ],
        arm_obj,
    )

    # Halo & 4 Bells
    set_single_bone_deform("AK_BrokenHalo", "Halo_Ctrl", arm_obj)
    for bname in ("Bell_Outer_L", "Bell_Inner_L", "Bell_Inner_R", "Bell_Outer_R"):
        set_single_bone_deform(f"AK_{bname}", bname, arm_obj)

    # Lantern Chain & Lantern Body + Internal/External Lantern Flames
    for idx in range(4):
        set_single_bone_deform(f"AK_LanternChain_{idx}", f"Chain_{idx}", arm_obj)
    for lpart in (
        "AK_LanternCage",
        "AK_LanternGlass",
        "AK_LanternFlameCore",
        "AK_LanternFlameExt_L",
        "AK_LanternFlameExt_R",
        "AK_LanternSparks",
    ):
        set_single_bone_deform(lpart, "Lantern_Ctrl", arm_obj)

    # Flames & Cast Orb (reset scale to 1.0 + attach hide_render driver so scale < 0.05 cleanly hides Solidify outlines!)
    def add_bone_vis_driver(obj: bpy.types.Object, bone_name: str) -> None:
        for prop in ("hide_render", "hide_viewport"):
            fcurve = obj.driver_add(prop)
            drv = fcurve.driver
            drv.type = "SCRIPTED"
            var = drv.variables.new()
            var.name = "sz"
            var.type = "TRANSFORMS"
            tgt = var.targets[0]
            tgt.id = arm_obj
            tgt.bone_target = bone_name
            tgt.transform_type = "SCALE_Z"
            tgt.transform_space = "LOCAL_SPACE"
            drv.expression = "sz < 0.05"

    bone_fx_map = {
        "AK_Flame_Crown_Outer": "Flame_Crown_Ctrl",
        "AK_Flame_Crown_Inner": "Flame_Crown_Ctrl",
        "AK_Flame_Back_L_Out": "Flame_Back_L_Ctrl",
        "AK_Flame_Back_L_In": "Flame_Back_L_Ctrl",
        "AK_Flame_Back_R_Out": "Flame_Back_R_Ctrl",
        "AK_Flame_Back_R_In": "Flame_Back_R_Ctrl",
        "AK_Flame_Halo_Top": "Flame_Halo_Ctrl",
        "AK_Flame_Cast_Orb": "Fireball_Orb_Ctrl",
    }
    for obj_name, bname in bone_fx_map.items():
        obj = bpy.data.objects.get(obj_name)
        if obj is not None:
            obj.scale = (1.0, 1.0, 1.0)
            set_single_bone_deform(obj_name, bname, arm_obj)
            add_bone_vis_driver(obj, bname)

    # Reset AK_MouthFinalFlame & AK_MouthCalm with bone visibility drivers
    mf = bpy.data.objects.get("AK_MouthFinalFlame")
    if mf is not None:
        mf.scale = (1.0, 1.0, 1.0)
        add_bone_vis_driver(mf, "Mouth_Final_Ctrl")
    mc = bpy.data.objects.get("AK_MouthCalm")
    if mc is not None:
        add_bone_vis_driver(mc, "Mouth_Calm_Ctrl")


def main() -> None:
    bpy.ops.wm.open_mainfile(filepath=str(BLEND_IN))
    arm_obj = build_armature()
    bind_meshes_to_armature(arm_obj)

    # Verify rest-pose hides non-Front flames/cast orb/final mouth via pose bone scales
    pb = arm_obj.pose.bones
    for bname in ("Flame_Crown_Ctrl", "Flame_Back_L_Ctrl", "Flame_Back_R_Ctrl", "Flame_Halo_Ctrl", "Fireball_Orb_Ctrl", "Mouth_Final_Ctrl"):
        pb[bname].scale = (0.001, 0.001, 0.001)

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    print(f"Saved rigged blend to {BLEND_OUT}")


if __name__ == "__main__":
    main()
