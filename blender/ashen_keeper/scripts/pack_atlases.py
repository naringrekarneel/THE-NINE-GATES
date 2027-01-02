"""
THE NINE GATES — Transparent PNG Sprite Sheet & Texture Atlas Packer (Ashen Keeper)
Reads raw orthographic renders + `raw_metadata.json`, trims transparent margins cleanly while
preserving exact ground-root pivots, builds per-animation PNG sprite strips, packs game-ready
texture atlases into `public/assets/characters/ashen_keeper/`, and writes `animations.json`.
"""

import json
import shutil
from pathlib import Path
from PIL import Image, ImageDraw

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "renders" / "raw_frames"
LAYERS_RAW_DIR = BASE_DIR / "renders" / "raw_layers"
RAW_META_PATH = BASE_DIR / "renders" / "raw_metadata.json"

EXPORT_DIR = BASE_DIR / "exports"
SHEETS_DIR = EXPORT_DIR / "sheets"
GAME_OUT_DIR = BASE_DIR.parent.parent / "public" / "assets" / "characters" / "ashen_keeper"
GAME_LAYERS_DIR = GAME_OUT_DIR / "layers"

ATLAS_MAX = 2048
PAD = 2

# Scale multiplier so Blender 512px orthographic render (~326.5px skull top) matches
# the game's canonical 240px Ashen Keeper standing height at scale = 1.0!
GAME_BASE_SCALE = 240.0 / 326.5


def pack_into_atlases(items: list[dict]) -> list[tuple[str, Image.Image]]:
    """Simple skyline/shelf bin packer into 2048x2048 RGBA PNG atlases."""
    # Sort tallest first for compact shelf packing
    sorted_items = sorted(items, key=lambda it: it["crop"].height, reverse=True)
    atlases: list[dict] = []

    def new_atlas(idx: int) -> dict:
        return {
            "name": f"atlas_{idx}.png",
            "img": Image.new("RGBA", (ATLAS_MAX, ATLAS_MAX), (0, 0, 0, 0)),
            "x": PAD,
            "y": PAD,
            "row_h": 0,
        }

    cur = new_atlas(0)
    atlases.append(cur)

    for it in sorted_items:
        w, h = it["crop"].size
        if cur["x"] + w + PAD > ATLAS_MAX:
            cur["x"] = PAD
            cur["y"] += cur["row_h"] + PAD
            cur["row_h"] = 0
        if cur["y"] + h + PAD > ATLAS_MAX:
            cur = new_atlas(len(atlases))
            atlases.append(cur)

        cur["img"].paste(it["crop"], (cur["x"], cur["y"]))
        it["packed"] = {
            "atlas": cur["name"],
            "x": cur["x"],
            "y": cur["y"],
            "w": w,
            "h": h,
        }
        cur["x"] += w + PAD
        cur["row_h"] = max(cur["row_h"], h)

    # Trim final height of each atlas to tight power-friendly bounding height
    result: list[tuple[str, Image.Image]] = []
    for a in atlases:
        used_h = min(ATLAS_MAX, max(64, a["y"] + a["row_h"] + PAD))
        trimmed = a["img"].crop((0, 0, ATLAS_MAX, used_h))
        result.append((a["name"], trimmed))
    return result


def main() -> None:
    SHEETS_DIR.mkdir(parents=True, exist_ok=True)
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    GAME_OUT_DIR.mkdir(parents=True, exist_ok=True)
    GAME_LAYERS_DIR.mkdir(parents=True, exist_ok=True)

    raw_meta = json.loads(RAW_META_PATH.read_text(encoding="utf-8"))
    all_items: list[dict] = []

    for anim_key, anim_data in raw_meta["animations"].items():
        raw_imgs: list[Image.Image] = []
        for f_meta in anim_data["frames"]:
            im = Image.open(RAW_DIR / f_meta["rawFile"]).convert("RGBA")
            raw_imgs.append(im)

            bbox = im.getbbox()
            if bbox is None:
                bbox = (0, 0, 4, 4)
            else:
                # 2px safety margin around ink outlines
                bbox = (
                    max(0, bbox[0] - 2),
                    max(0, bbox[1] - 2),
                    min(im.width, bbox[2] + 2),
                    min(im.height, bbox[3] + 2),
                )

            crop = im.crop(bbox)
            root_px, root_py = f_meta["rootPx"]
            pivot_x = round(root_px - bbox[0], 2)
            pivot_y = round(root_py - bbox[1], 2)

            # Compute tight 2D collider centered near body relative to ground root
            cx = round((bbox[0] + bbox[2]) * 0.5 - root_px, 1)
            cy = round((bbox[1] + bbox[3]) * 0.5 - root_py, 1)
            hw = round((bbox[2] - bbox[0]) * 0.32, 1)
            hh = round((bbox[3] - bbox[1]) * 0.44, 1)

            all_items.append(
                {
                    "animKey": anim_key,
                    "crop": crop,
                    "pivotX": pivot_x,
                    "pivotY": pivot_y,
                    "castSocket": f_meta["castSocket"],
                    "lanternSocket": f_meta["lanternSocket"],
                    "headTopOffset": f_meta["headTopOffset"],
                    "pelvisOffset": f_meta["pelvisOffset"],
                    "bones": f_meta["bones"],
                    "collider": {"cx": cx, "cy": cy, "hw": hw, "hh": hh},
                    "sourceFrame": f_meta["sourceFrame"],
                }
            )

        # Save per-animation horizontal PNG sprite strip in blender/ashen_keeper/exports/sheets/
        if raw_imgs:
            fw, fh = raw_imgs[0].size
            strip = Image.new("RGBA", (fw * len(raw_imgs), fh), (0, 0, 0, 0))
            for i, rim in enumerate(raw_imgs):
                strip.paste(rim, (i * fw, 0))
            strip.save(SHEETS_DIR / f"sheet_{anim_key}.png")

    # Save 4-pose canonical comparison sheet (Front · Side · Back · Combat)
    pose_keys = ["pose_front", "pose_side", "pose_back", "pose_combat"]
    pose_imgs = [Image.open(RAW_DIR / f"{pk}_00.png").convert("RGBA") for pk in pose_keys]
    sheet_4 = Image.new("RGBA", (512 * 4, 512), (24, 14, 15, 255))
    for i, pim in enumerate(pose_imgs):
        sheet_4.alpha_composite(pim, (i * 512, 0))
    sheet_4.save(BASE_DIR / "renders" / "compare_4poses.png")
    sheet_4_trans = Image.new("RGBA", (512 * 4, 512), (0, 0, 0, 0))
    for i, pim in enumerate(pose_imgs):
        sheet_4_trans.paste(pim, (i * 512, 0))
    sheet_4_trans.save(SHEETS_DIR / "sheet_canonical_poses.png")

    # Pack all cropped frames into compact RGBA atlases
    atlases = pack_into_atlases(all_items)
    for atlas_name, atlas_img in atlases:
        atlas_img.save(EXPORT_DIR / atlas_name, optimize=True)
        atlas_img.save(GAME_OUT_DIR / atlas_name, optimize=True)

    # Copy modular accessory/FX layers
    if LAYERS_RAW_DIR.exists():
        for lp in LAYERS_RAW_DIR.glob("*.png"):
            shutil.copy2(lp, GAME_LAYERS_DIR / lp.name)
            shutil.copy2(lp, EXPORT_DIR / lp.name)

    # Build final animations.json indexed per animation
    final_anims: dict = {}
    item_iter = iter(all_items)
    for anim_key, anim_data in raw_meta["animations"].items():
        frames_out = []
        for _ in anim_data["frames"]:
            it = next(item_iter)
            p = it["packed"]
            frames_out.append(
                {
                    "atlas": p["atlas"],
                    "x": p["x"],
                    "y": p["y"],
                    "w": p["w"],
                    "h": p["h"],
                    "pivotX": it["pivotX"],
                    "pivotY": it["pivotY"],
                    "castSocket": it["castSocket"],
                    "lanternSocket": it["lanternSocket"],
                    "headTopOffset": it["headTopOffset"],
                    "pelvisOffset": it["pelvisOffset"],
                    "bones": it["bones"],
                    "collider": it["collider"],
                    "sourceFrame": it["sourceFrame"],
                }
            )
        final_anims[anim_key] = {
            "actionName": anim_data["actionName"],
            "fps": anim_data["fps"],
            "loop": anim_data["loop"],
            "frames": frames_out,
        }

    meta_out = {
        "characterId": "ashen_keeper",
        "sourceBlend": "blender/ashen_keeper/ashen_keeper.blend",
        "atlases": [name for name, _ in atlases],
        "baseDrawScale": round(GAME_BASE_SCALE, 5),
        "pixelsPerMeter": raw_meta["pixelsPerMeter"],
        "animations": final_anims,
    }
    meta_json = json.dumps(meta_out, indent=2)
    (EXPORT_DIR / "animations.json").write_text(meta_json, encoding="utf-8")
    (GAME_OUT_DIR / "animations.json").write_text(meta_json, encoding="utf-8")

    print(f"Packed {len(all_items)} frames across {len(atlases)} atlases into {GAME_OUT_DIR}")


if __name__ == "__main__":
    main()
