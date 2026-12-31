"""
Offline Painterly Surface Texture Generator for THE NINE GATES.
Generates seamless dark-fantasy hand-painted material tiles using Pillow + NumPy
so modular 2D character armor, clothing, leather, and bone components carry
authentic painterly brushwork, patina, weave, and grain rather than flat fills.

Output directory: public/assets/textures/
Usage: python scripts/build_painterly_textures.py
"""
import os
import random
from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "assets", "textures")
os.makedirs(OUT_DIR, exist_ok=True)


def make_cloth_weave(size=128):
    img = Image.new("RGBA", (size, size), (128, 128, 128, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(42)
    # Crossed linen warp & weft threads with subtle tonal irregularity
    for y in range(0, size, 4):
        shade = rng.randint(-28, 28)
        col = (128 + shade, 124 + shade, 120 + shade, 46)
        draw.line([(0, y), (size, y)], fill=col, width=2)
    for x in range(0, size, 4):
        shade = rng.randint(-28, 28)
        col = (128 + shade, 124 + shade, 120 + shade, 38)
        draw.line([(x, 0), (x, size)], fill=col, width=2)
    # Painterly diagonal ink hatching & mottled cloth wear
    for _ in range(90):
        x0 = rng.randint(0, size - 1)
        y0 = rng.randint(0, size - 1)
        ln = rng.randint(6, 16)
        col = (30, 22, 18, rng.randint(24, 52)) if rng.random() < 0.65 else (235, 220, 198, rng.randint(14, 30))
        draw.line([(x0, y0), (x0 + ln, y0 + ln // 2)], fill=col, width=1)
    img = img.filter(ImageFilter.GaussianBlur(0.5))
    img.save(os.path.join(OUT_DIR, "cloth_weave.png"))


def make_metal_patina(size=128):
    img = Image.new("RGBA", (size, size), (128, 128, 128, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(99)
    # Hammered steel dings & brushed metallic dabs
    for _ in range(140):
        cx = rng.randint(0, size - 1)
        cy = rng.randint(0, size - 1)
        rx = rng.randint(4, 14)
        ry = rng.randint(3, 10)
        bright = rng.random() < 0.45
        col = (242, 246, 255, rng.randint(16, 36)) if bright else (22, 24, 30, rng.randint(22, 48))
        draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=col)
    # Fine sword-scratch micro-gouges
    for _ in range(42):
        x0 = rng.randint(0, size - 1)
        y0 = rng.randint(0, size - 1)
        dx = rng.randint(-18, 18)
        dy = rng.randint(-8, 8)
        draw.line([(x0, y0), (x0 + dx, y0 + dy)], fill=(250, 252, 255, 55), width=1)
        draw.line([(x0, y0 + 1), (x0 + dx, y0 + dy + 1)], fill=(14, 16, 22, 55), width=1)
    img = img.filter(ImageFilter.GaussianBlur(0.45))
    img.save(os.path.join(OUT_DIR, "metal_patina.png"))


def make_leather_scuff(size=128):
    img = Image.new("RGBA", (size, size), (128, 128, 128, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(133)
    for _ in range(160):
        x0 = rng.randint(0, size - 1)
        y0 = rng.randint(0, size - 1)
        r = rng.randint(2, 8)
        col = (40, 22, 12, rng.randint(22, 44)) if rng.random() < 0.6 else (196, 152, 112, rng.randint(16, 32))
        draw.ellipse([x0 - r, y0 - r, x0 + r, y0 + r], fill=col)
    for _ in range(36):
        x0 = rng.randint(0, size - 1)
        y0 = rng.randint(0, size - 1)
        draw.line([(x0, y0), (x0 + rng.randint(-14, 14), y0 + rng.randint(-10, 10))], fill=(215, 175, 132, 44), width=1)
    img = img.filter(ImageFilter.GaussianBlur(0.5))
    img.save(os.path.join(OUT_DIR, "leather_scuff.png"))


def make_bone_grain(size=128):
    img = Image.new("RGBA", (size, size), (128, 128, 128, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(77)
    # Aged skull/horn pitting & mineral staining
    for _ in range(150):
        cx = rng.randint(0, size - 1)
        cy = rng.randint(0, size - 1)
        r = rng.randint(1, 5)
        col = (56, 40, 30, rng.randint(18, 42))
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)
    for _ in range(28):
        x0 = rng.randint(0, size - 1)
        y0 = rng.randint(0, size - 1)
        x1 = x0 + rng.randint(-12, 12)
        y1 = y0 + rng.randint(6, 18)
        draw.line([(x0, y0), (x1, y1)], fill=(45, 30, 22, 48), width=1)
    img = img.filter(ImageFilter.GaussianBlur(0.4))
    img.save(os.path.join(OUT_DIR, "bone_grain.png"))


if __name__ == "__main__":
    make_cloth_weave()
    make_metal_patina()
    make_leather_scuff()
    make_bone_grain()
    print("Generated 4 painterly textures in", OUT_DIR)
