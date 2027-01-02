"""
Generates custom-painted dark-fantasy textures for Blender's Ashen Keeper materials.
Matches the exact palette, cracks, sigils, soot weathering, and bronze patina
from charactersdesign/ashen_keeper.jpg.
"""

from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = Path(__file__).resolve().parent.parent / "textures"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def make_skull_texture() -> None:
    size = 1024
    # Planar/front-projected skull UV: u in [0,1] -> X, v in [0,1] -> Z (bottom to top)
    y_idx, x_idx = np.mgrid[0:size, 0:size]
    nx = (x_idx / (size - 1)) * 2.0 - 1.0
    ny = 1.0 - (y_idx / (size - 1)) * 2.0  # +1 top, -1 bottom
    r = np.sqrt(nx * nx + ny * ny)

    # Crisp pale parchment-ivory skull mask matching ashen_keeper.jpg (bright center, warm taupe rim shade)
    base_r = np.clip(246 - 34 * (r ** 1.75) - 10 * np.maximum(0.0, -ny), 168, 248)
    base_g = np.clip(236 - 44 * (r ** 1.75) - 14 * np.maximum(0.0, -ny), 146, 240)
    base_b = np.clip(226 - 50 * (r ** 1.75) - 16 * np.maximum(0.0, -ny), 134, 232)

    # Subtle paper/ivory texture grain
    rng = np.random.default_rng(42)
    grain = rng.normal(0.0, 2.2, (size, size))
    arr = np.stack([
        np.clip(base_r + grain, 0, 255),
        np.clip(base_g + grain * 0.95, 0, 255),
        np.clip(base_b + grain * 0.9, 0, 255),
        np.full((size, size), 255.0),
    ], axis=-1).astype(np.uint8)

    img = Image.fromarray(arr, mode="RGBA")

    # Very subtle warm soot vignette near far edges only (keeps face ivory-clean!)
    soot = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(soot, "RGBA")
    sd.ellipse([10, 120, 190, 440], fill=(92, 42, 34, 34))
    sd.ellipse([834, 150, 1014, 460], fill=(92, 42, 34, 32))
    sd.ellipse([260, 780, 760, 1010], fill=(82, 40, 34, 36))
    soot = soot.filter(ImageFilter.GaussianBlur(42))
    img = Image.alpha_composite(img, soot)
    draw = ImageDraw.Draw(img, "RGBA")

    # Hairline brow & cheek cracks (exact ashen_keeper.jpg Front/Combat Pose!)
    draw.line([(365, 115), (402, 235), (358, 305), (382, 355)], fill=(42, 20, 16, 205), width=7)
    draw.line([(650, 145), (620, 220), (655, 275)], fill=(48, 24, 19, 145), width=5)
    draw.line([(720, 690), (665, 740)], fill=(44, 21, 18, 165), width=5)
    draw.line([(290, 670), (335, 718)], fill=(44, 21, 18, 140), width=4)

    img.save(OUT_DIR / "skull_mask_albedo.png")


def make_robe_texture() -> None:
    size = 1024
    rng = np.random.default_rng(77)
    y_idx, x_idx = np.mgrid[0:size, 0:size]

    # Smooth matte weathered burnt-taupe cloth (#6e4738 top -> #4a2d24 mid -> #2d1815 scorched hem)
    v = y_idx / (size - 1)  # 0 top, 1 bottom
    weave_x = np.sin(x_idx * 0.75) * 2.2
    weave_y = np.sin(y_idx * 0.85) * 1.8
    soft_grad = np.sin(x_idx * 0.012 + y_idx * 0.008) * 5.0
    noise = rng.normal(0.0, 3.6, (size, size))

    r = np.clip(116 - 48 * (v ** 1.3) + soft_grad + weave_x + noise, 36, 152)
    g = np.clip(76 - 34 * (v ** 1.3) + soft_grad * 0.7 + weave_y + noise * 0.85, 22, 108)
    b = np.clip(62 - 28 * (v ** 1.3) + soft_grad * 0.55 + noise * 0.75, 18, 92)

    # Subtle warm ember bounce at very bottom frayed tips
    ember_edge = np.clip((v - 0.88) / 0.12, 0.0, 1.0)
    r = np.clip(r + ember_edge * 34, 0, 255)
    g = np.clip(g + ember_edge * 8, 0, 255)

    arr = np.stack([r, g, b, np.full((size, size), 255.0)], axis=-1).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGBA")
    draw = ImageDraw.Draw(img, "RGBA")

    # Fine subtle dark-fantasy ink hatch along lower shadows only
    for x in range(-size, size * 2, 22):
        draw.line([(x, int(size * 0.58)), (x + 120, size)], fill=(16, 8, 8, 36), width=2)
    img.save(OUT_DIR / "robe_fabric_albedo.png")


def make_tabard_texture() -> None:
    w, h = 512, 1024
    rng = np.random.default_rng(101)
    y_idx, x_idx = np.mgrid[0:h, 0:w]
    v = y_idx / (h - 1)
    u = np.abs((x_idx / (w - 1)) * 2.0 - 1.0)

    # Rich crimson-rust central cloth (#ae3524 -> #6a1c15)
    noise = rng.normal(0.0, 3.8, (h, w))
    r = np.clip(178 - 54 * v - 22 * u + noise, 68, 218)
    g = np.clip(58 - 24 * v - 12 * u + noise * 0.6, 18, 88)
    b = np.clip(40 - 16 * v - 10 * u + noise * 0.5, 14, 68)

    arr = np.stack([r, g, b, np.full((h, w), 255.0)], axis=-1).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGBA")
    draw = ImageDraw.Draw(img, "RGBA")

    # Glowing orange-amber hollow flame diamond sigil in lower half (Torn Cloth & Sigil detail box!)
    cx, cy = 256, 540
    outer = [(cx, cy - 135), (cx + 76, cy + 5), (cx, cy + 122), (cx - 76, cy + 5)]
    inner = [(cx, cy - 68), (cx + 38, cy + 5), (cx, cy + 68), (cx - 38, cy + 5)]
    draw.polygon(outer, fill=(255, 118, 38, 255), outline=(255, 206, 110, 255))
    draw.polygon(inner, fill=(138, 34, 24, 255))
    # Flame tail tip above diamond
    draw.polygon([(cx - 18, cy - 110), (cx, cy - 175), (cx + 18, cy - 110)], fill=(255, 118, 38, 255))

    # Emissive mask for shader
    em = Image.new("RGBA", (w, h), (0, 0, 0, 255))
    ed = ImageDraw.Draw(em, "RGBA")
    ed.polygon(outer, fill=(255, 128, 42, 255))
    ed.polygon([(cx - 18, cy - 110), (cx, cy - 175), (cx + 18, cy - 110)], fill=(255, 128, 42, 255))
    ed.polygon(inner, fill=(28, 6, 4, 255))
    em = em.filter(ImageFilter.GaussianBlur(2))

    img.save(OUT_DIR / "tabard_sigil_albedo.png")
    em.save(OUT_DIR / "tabard_sigil_emissive.png")


def make_bronze_texture() -> None:
    size = 1024
    rng = np.random.default_rng(202)
    y_idx, x_idx = np.mgrid[0:size, 0:size]
    patina = (
        np.sin(x_idx * 0.035) * np.cos(y_idx * 0.035) * 14.0
        + np.sin((x_idx + y_idx) * 0.08) * 6.0
        + rng.normal(0.0, 5.5, (size, size))
    )
    # Warm weathered temple bronze (#bf8957 base with dark antique scratches)
    r = np.clip(186 + patina, 78, 232)
    g = np.clip(134 + patina * 0.78, 52, 182)
    b = np.clip(86 + patina * 0.56, 32, 128)
    arr = np.stack([r, g, b, np.full((size, size), 255.0)], axis=-1).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGBA")
    draw = ImageDraw.Draw(img, "RGBA")
    for _ in range(180):
        x0 = int(rng.integers(0, size))
        y0 = int(rng.integers(0, size))
        dx = int(rng.integers(-60, 60))
        dy = int(rng.integers(-28, 28))
        draw.line([(x0, y0), (x0 + dx, y0 + dy)], fill=(44, 24, 16, 110), width=2)
    img.save(OUT_DIR / "bronze_halo_albedo.png")


def make_lantern_texture() -> None:
    size = 512
    y_idx, x_idx = np.mgrid[0:size, 0:size]
    nx = (x_idx / (size - 1)) * 2.0 - 1.0
    ny = 1.0 - (y_idx / (size - 1)) * 2.0  # +1 top, -1 bottom
    # Intense incandescent hearth flame inside amber glass pane
    core = np.exp(-((nx * 1.45) ** 2 + ((ny + 0.12) * 1.15) ** 2) * 2.1)
    tongue = np.exp(-((nx - 0.12 * np.sin(ny * 4.5)) * 2.4) ** 2 - ((ny - 0.15) * 1.05) ** 2 * 1.8)
    heat = np.clip(core * 0.75 + tongue * 0.7, 0.0, 1.0)

    r = np.clip(180 + heat * 75, 0, 255)
    g = np.clip(45 + (heat ** 1.1) * 208, 0, 255)
    b = np.clip(14 + (heat ** 2.6) * 210, 0, 255)
    arr = np.stack([r, g, b, np.full((size, size), 255.0)], axis=-1).astype(np.uint8)
    Image.fromarray(arr, mode="RGBA").save(OUT_DIR / "lantern_glass_emissive.png")


if __name__ == "__main__":
    make_skull_texture()
    make_robe_texture()
    make_tabard_texture()
    make_bronze_texture()
    make_lantern_texture()
    print(f"Generated textures in {OUT_DIR}")
