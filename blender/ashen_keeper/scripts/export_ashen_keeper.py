"""
THE NINE GATES — Blender 5.3.1 Orthographic Sprite Exporter & Atlas Builder
Step 4:
  1. Opens master `blender/ashen_keeper/ashen_keeper.blend`.
  2. Renders every canonical pose & animation action via `OrthoCam_2D` (transparent PNGs).
  3. Extracts exact ground-pivot offsets, per-frame 2D projected bone segments,
     world-space casting/lantern socket coordinates, and collision boxes from Blender's Armature.
  4. Renders modular separate accessory/FX layers (`halo_bells`, `lantern_chain`, `back_flames`).
  5. Packs all frames cleanly with Pillow (run outside Blender via post-process step or inline)
     into transparent PNG sprite sheets & texture atlases + JSON metadata.
"""

import json
import math
from pathlib import Path
import bpy
from mathutils import Vector

BASE_DIR = Path(__file__).resolve().parent.parent
BLEND_IN = BASE_DIR / "ashen_keeper.blend"
RAW_DIR = BASE_DIR / "renders" / "raw_frames"
LAYERS_RAW_DIR = BASE_DIR / "renders" / "raw_layers"
EXPORT_SETTINGS_PATH = BASE_DIR / "export_settings.json"
RAW_META_PATH = BASE_DIR / "renders" / "raw_metadata.json"

RES = 512
CAM_X = 0.0
CAM_Z = 1.46
ORTHO_SCALE = 3.45

# (key, blender_action_name, frame_indices, fps, loop)
ANIM_SPECS = [
    ("pose_front", "Pose_Front", [1], 12, False),
    ("pose_side", "Pose_Side", [1], 12, False),
    ("pose_back", "Pose_Back", [1], 12, False),
    ("pose_combat", "Pose_Combat", [1], 12, False),
    ("idle", "Idle", [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23], 12, True),
    ("hover", "Hover", [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23], 12, True),
    ("walk", "Walk", [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23], 14, True),
    ("run", "Run", [1, 2, 3, 4, 6, 8, 9, 10, 12, 14, 15, 16], 18, True),
    ("turn", "Turn", [1, 2, 4, 6, 8, 9, 11, 12], 18, False),
    ("attack", "Attack", [1, 3, 5, 7, 8, 9, 10, 11, 12, 14, 16, 18], 20, False),
    ("block", "Block", [1, 3, 5, 7, 9, 11, 13, 15], 12, True),
    ("dodge", "Dodge", [1, 2, 4, 6, 7, 8, 10, 12, 13, 14], 20, False),
    ("hit", "Hit", [1, 2, 4, 6, 7, 8, 10, 12, 13, 14], 20, False),
    ("fall", "Fall", [1, 2, 4, 6, 8, 10, 11, 12], 16, False),
    ("death", "Death", [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 24], 14, False),
    ("cast_fireball", "CastFireball", [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 24, 27, 30], 14, False),
    ("final_flame", "FinalFlame", [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23], 14, True),
]

BONE_DISPLAY_LINKS = [
    ("Pelvis", "Spine"),
    ("Spine", "Chest"),
    ("Chest", "Neck"),
    ("Neck", "Head"),
    ("Pelvis", "Thigh_L"),
    ("Thigh_L", "Shin_L"),
    ("Shin_L", "Foot_L"),
    ("Pelvis", "Thigh_R"),
    ("Thigh_R", "Shin_R"),
    ("Shin_R", "Foot_R"),
    ("Chest", "UpperArm_Cast"),
    ("UpperArm_Cast", "Forearm_Cast"),
    ("Forearm_Cast", "Hand_Cast"),
    ("Chest", "UpperArm_Lant"),
    ("UpperArm_Lant", "Forearm_Lant"),
    ("Forearm_Lant", "Hand_Lant"),
    ("Hand_Lant", "Lantern_Ctrl"),
    ("Chest", "Halo_Ctrl"),
]


def project_ortho(pt: Vector) -> tuple[float, float]:
    """Projects world-space point `(x, y, z)` to orthographic pixel coordinates `(px, py)` in RES x RES."""
    u = 0.5 + (pt.x - CAM_X) / ORTHO_SCALE
    v_top = 0.5 - (pt.z - CAM_Z) / ORTHO_SCALE
    return (u * RES, v_top * RES)


def sample_frame_metadata(arm_obj) -> dict:
    bpy.context.view_layer.update()
    mw = arm_obj.matrix_world
    root_px, root_py = project_ortho(Vector((0.0, 0.0, 0.0)))

    # Socket positions relative to ground root (in raw 512px camera space)
    cast_tail = mw @ arm_obj.pose.bones["Hand_Cast"].tail
    lant_tail = mw @ arm_obj.pose.bones["Lantern_Ctrl"].head
    cx, cy = project_ortho(cast_tail)
    lx, ly = project_ortho(lant_tail)

    bones_2d = []
    for b0, b1 in BONE_DISPLAY_LINKS:
        p0 = project_ortho(mw @ arm_obj.pose.bones[b0].head)
        p1 = project_ortho(mw @ arm_obj.pose.bones[b1].head)
        bones_2d.append([round(p0[0] - root_px, 1), round(p0[1] - root_py, 1), round(p1[0] - root_px, 1), round(p1[1] - root_py, 1)])

    # Head & pelvis bounds for game collider
    head_px, head_py = project_ortho(mw @ arm_obj.pose.bones["Head"].tail)
    pelv_px, pelv_py = project_ortho(mw @ arm_obj.pose.bones["Pelvis"].head)

    return {
        "rootPx": [round(root_px, 2), round(root_py, 2)],
        "castSocket": [round(cx - root_px, 2), round(cy - root_py, 2)],
        "lanternSocket": [round(lx - root_px, 2), round(ly - root_py, 2)],
        "headTopOffset": [round(head_px - root_px, 2), round(head_py - root_py, 2)],
        "pelvisOffset": [round(pelv_px - root_px, 2), round(pelv_py - root_py, 2)],
        "bones": bones_2d,
    }


def render_modular_layers(arm_obj) -> None:
    """Exports separate transparent accessory/FX layers (`halo_bells`, `lantern_chain`, `back_flames`)."""
    LAYERS_RAW_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    layer_cols = {
        "body_robes": {"AshenKeeper_Body", "AshenKeeper_Robes"},
        "halo_bells": {"AshenKeeper_HaloBells"},
        "lantern_chain": {"AshenKeeper_Lantern"},
        "back_flames": {"AshenKeeper_FireFX"},
    }
    all_cols = ["AshenKeeper_Body", "AshenKeeper_Robes", "AshenKeeper_HaloBells", "AshenKeeper_Lantern", "AshenKeeper_FireFX"]

    arm_obj.animation_data.action = bpy.data.actions["FinalFlame"]
    scene.frame_set(8)

    for layer_name, active_set in layer_cols.items():
        for cname in all_cols:
            col = bpy.data.collections.get(cname)
            if col:
                col.hide_render = cname not in active_set
        out_path = LAYERS_RAW_DIR / f"layer_{layer_name}.png"
        scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)

    # Restore all collections visible for full composite export
    for cname in all_cols:
        col = bpy.data.collections.get(cname)
        if col:
            col.hide_render = False


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(BLEND_IN))
    scene = bpy.context.scene
    scene.render.resolution_x = RES
    scene.render.resolution_y = RES
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"

    arm_obj = bpy.data.objects["AshenKeeper_Armature"]
    export_meta = {
        "renderResolution": [RES, RES],
        "orthoScaleMeters": ORTHO_SCALE,
        "cameraLocation": [CAM_X, -6.5, CAM_Z],
        "pixelsPerMeter": round(RES / ORTHO_SCALE, 4),
        "animations": {},
    }

    for anim_key, action_name, frames, fps, loop in ANIM_SPECS:
        act = bpy.data.actions.get(action_name)
        if act is None:
            raise RuntimeError(f"Missing Blender action {action_name}")
        arm_obj.animation_data.action = act

        anim_frames = []
        for idx, f_num in enumerate(frames):
            scene.frame_set(f_num)
            frame_file = f"{anim_key}_{idx:02d}.png"
            scene.render.filepath = str(RAW_DIR / frame_file)
            bpy.ops.render.render(write_still=True)

            f_meta = sample_frame_metadata(arm_obj)
            f_meta["rawFile"] = frame_file
            f_meta["sourceFrame"] = f_num
            anim_frames.append(f_meta)

        export_meta["animations"][anim_key] = {
            "actionName": action_name,
            "fps": fps,
            "loop": loop,
            "frames": anim_frames,
        }

    # Export separate modular layers as well
    render_modular_layers(arm_obj)

    RAW_META_PATH.write_text(json.dumps(export_meta, indent=2), encoding="utf-8")
    EXPORT_SETTINGS_PATH.write_text(
        json.dumps(
            {
                "blenderVersion": bpy.app.version_string,
                "engine": scene.render.engine,
                "cameraType": "ORTHO",
                "orthoScale": ORTHO_SCALE,
                "cameraLocation": [CAM_X, -6.5, CAM_Z],
                "resolution": [RES, RES],
                "colorMode": "RGBA",
                "viewTransform": scene.view_settings.view_transform,
                "actionsExported": [spec[0] for spec in ANIM_SPECS],
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Rendered {sum(len(s[2]) for s in ANIM_SPECS)} orthographic frames + modular layers.")


if __name__ == "__main__":
    main()
