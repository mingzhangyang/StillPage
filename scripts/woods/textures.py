"""
Makes the pictures in public/woods/ from textures of Poly Haven (CC0).

    python3 scripts/woods/textures.py <folder>

The folder holds the maps under the names <asset>__<map>_<size>.<ext>, as listed in
README.md beside this file. Needs numpy and Pillow.
"""
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'public' / 'woods'
OUT.mkdir(parents=True, exist_ok=True)


def find(name: str) -> Image.Image:
    return Image.open(next(SRC.glob(name + '.*')))


def fill(rgb: np.ndarray, a: np.ndarray) -> np.ndarray:
    """Carry the colours at the edge of a cut-out outwards, so that no other colour bleeds in when it is made smaller."""
    levels = [(rgb * a[..., None], a)]
    while min(levels[-1][1].shape) > 1:
        c, w = levels[-1]
        h, k = w.shape[0] // 2 * 2, w.shape[1] // 2 * 2
        c, w = c[:h, :k], w[:h, :k]
        levels.append((sum(c[i::2, j::2] for i in (0, 1) for j in (0, 1)) / 4, sum(w[i::2, j::2] for i in (0, 1) for j in (0, 1)) / 4))
    out = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)[..., None]
    for c, w in reversed(levels[:-1]):
        big = out.repeat(2, 0).repeat(2, 1)
        big = np.pad(big, ((0, w.shape[0] - big.shape[0]), (0, w.shape[1] - big.shape[1]), (0, 0)), mode='edge') if big.shape[:2] != w.shape else big
        out = c + big * (1 - np.minimum(w, 1))[..., None]
    return out


# ---------- What grows: one sheet of cut-outs, each standing on the middle of its lower edge ----------

SHEET = 2048
sheet = Image.new('RGBA', (SHEET, SHEET))


def cut(name: str, alpha: str, seeds, box, turn=0.0) -> Image.Image:
    """The piece of a texture in `box` that hangs together with one of `seeds` (all in 2048ths)."""
    colour, mask = find(name).convert('RGB'), find(alpha).convert('L')
    k = colour.width / 2048
    box = [int(v * k) for v in box]
    colour, mask = colour.crop(box), mask.crop(box)
    solid = mask.point(lambda v: 255 if v > 60 else 0).filter(ImageFilter.MaxFilter(3))
    for x, y in seeds:
        ImageDraw.floodfill(solid, (int(x * k) - box[0], int(y * k) - box[1]), 128)
    keep = solid.point(lambda v: 255 if v == 128 else 0)
    mask = Image.fromarray(np.minimum(np.asarray(mask), np.asarray(keep)))
    piece = colour.convert('RGBA')
    piece.putalpha(mask)
    if turn:
        piece = piece.rotate(turn, Image.Resampling.BICUBIC, expand=True)
    return piece.crop(piece.getchannel('A').getbbox())


def fit(piece: Image.Image, w: int, h: int, foot=None) -> Image.Image:
    """Make it as large as the cell allows, with its foot (a fraction of its width) in the middle below."""
    foot = 0.5 if foot is None else foot
    wide = max(foot, 1 - foot) * 2 * piece.width
    s = min((w - 12) / wide, (h - 8) / piece.height)
    piece = piece.resize((max(1, round(piece.width * s)), max(1, round(piece.height * s))), Image.Resampling.LANCZOS)
    cell = Image.new('RGBA', (w, h))
    cell.paste(piece, (round(w / 2 - foot * piece.width), h - piece.height - 2))
    return cell


def foot_of(piece: Image.Image) -> float:
    a = np.asarray(piece.getchannel('A'))[int(piece.height * 0.97):]
    xs = np.nonzero(a > 100)[1]
    return float(xs.mean() / piece.width) if len(xs) else 0.5


def place(piece: Image.Image, x: int, y: int, w: int, h: int, foot=True) -> None:
    sheet.paste(fit(piece, w, h, foot_of(piece) if foot else None), (x, y))


q = 2048 / 632
FIR = ('fir_tree_01__twig_diff_2k', 'fir_tree_01__twig_alpha_2k')
for i, (seed, box) in enumerate([
    ((305, 470), (190, 250, 408, 494)), ((499, 505), (398, 282, 606, 528)),
    ((512, 215), (410, 22, 596, 238)), ((193, 180), (116, 26, 274, 200)),
]):
    place(cut(*FIR, [(seed[0] * q, seed[1] * q)], [v * q for v in box]), i * 512, 0, 512, 512)
PINE = ('pine_tree_01__twig_diff_2k', 'pine_tree_01__twig_alpha_2k')
place(cut(*PINE, [(86 * q, 200 * q)], [v * q for v in (18, 26, 140, 282)]), 0, 512, 256, 512)
place(cut(*PINE, [(470 * q, 281 * q)], [v * q for v in (408, 212, 594, 330)], 72), 256, 512, 256, 512)

# Sprays of birch, put together from single leaves.
g = 2048 / 492
LEAF = ('shrub_03__Diffuse_2k', 'shrub_03__Alpha_2k')
leaves = [cut(*LEAF, [(x * g, y * g)], [v * g for v in box]) for (x, y), box in [
    ((200, 120), (152, 54, 256, 184)), ((258, 240), (222, 182, 296, 288)), ((82, 240), (10, 148, 158, 322)),
    ((300, 380), (232, 292, 372, 466)), ((80, 80), (24, 16, 134, 150)), ((172, 345), (142, 300, 204, 382)),
]]
dice = random.Random(5)


def spray(big: float) -> Image.Image:
    size = 1024
    im = Image.new('RGBA', (size, size))
    pen = ImageDraw.Draw(im)
    parts = []

    def twig(x, y, a, length, width, depth):
        steps = int(length / 14)
        bend = dice.uniform(-0.012, 0.012)
        for s in range(steps):
            nx, ny = x + math.sin(a) * 14, y - math.cos(a) * 14
            pen.line((x, y, nx, ny), fill=(74, 46, 34, 255), width=max(3, round(width * (1 - s / steps * 0.6))))
            x, y, a = nx, ny, a + bend + dice.uniform(-0.05, 0.05)
            if s > 2 and s % (5 if depth else 4) == 0:
                side = 1 if (s // 4) % 2 else -1
                if depth == 0 and s % 8 == 0 and s < steps * 0.8:
                    twig(x, y, a + side * dice.uniform(0.6, 0.9), length * dice.uniform(0.3, 0.45), width * 0.6, 1)
                else:
                    parts.append((x, y, a + side * dice.uniform(0.7, 1.3), dice.uniform(0.75, 1.1)))
        parts.append((x, y, a, 1.0))

    twig(size / 2, size - 4, dice.uniform(-0.1, 0.1), size * 0.86, 8, 0)
    dice.shuffle(parts)
    for x, y, a, s in parts:
        # Green, with one here and there that has begun to turn.
        leaf = leaves[dice.choice([0, 1, 2, 3, 0, 1, 2, 3, 4, 5])]
        h = round(150 * s * big)
        leaf = leaf.resize((round(leaf.width * h / leaf.height * 0.86), h), Image.Resampling.LANCZOS)
        shade = dice.uniform(0.72, 1.08)
        r, gr, b, al = leaf.split()
        leaf = Image.merge('RGBA', (r.point(lambda v: min(255, int(v * shade * 0.9))), gr.point(lambda v: min(255, int(v * shade))), b.point(lambda v: min(255, int(v * shade * 0.8))), al))
        # Turn it about the end of its stalk.
        pad = Image.new('RGBA', (h * 2, h * 2))
        pad.paste(leaf, (h - leaf.width // 2, 0))
        pad = pad.rotate(-math.degrees(a), Image.Resampling.BICUBIC, center=(h, h))
        im.alpha_composite(pad, (max(0, min(size - h * 2, round(x - h))), max(0, min(size - h * 2, round(y - h)))))
    return im.crop(im.getchannel('A').getbbox())


for i in range(3):
    place(spray((0.92, 0.8, 1.0)[i]), 512 + i * 512, 512, 512, 512)

FERN = ('fern_02__Diffuse_2k', 'fern_02__Alpha_2k')
for i, (seed, box) in enumerate([
    ((102, 560), (46, 64, 152, 604)), ((240, 440), (194, 10, 296, 486)), ((492, 300), (446, 62, 536, 568)),
    ((365, 560), (322, 316, 406, 614)), ((380, 200), (340, 10, 418, 318)),
]):
    place(cut(*FERN, [(seed[0] * q, seed[1] * q)], [v * q for v in box]), i * 192, 1024, 192, 1024)
GRASS = ('grass_medium_01__Diffuse_2k', 'grass_medium_01__Alpha_2k')
for i, (seed, box) in enumerate([
    ((160, 425), (92, 364, 250, 445)), ((335, 410), (284, 366, 404, 424)), ((180, 470), (112, 430, 246, 491)), ((332, 470), (280, 420, 392, 491)),
]):
    place(cut(*GRASS, [(seed[0] * g, seed[1] * g)], [v * g for v in box]), 960 + (i % 2) * 384, 1024 + (i // 2) * 256, 384, 256, False)
SORREL = ('shrub_sorrel_01__Diffuse_2k', 'shrub_sorrel_01__Alpha_2k')
for i, (seed, box) in enumerate([((95, 90), (0, 0, 196, 182)), ((320, 90), (220, 0, 428, 194)), ((108, 300), (4, 204, 214, 396))]):
    place(cut(*SORREL, [(seed[0] * g, seed[1] * g)], [v * g for v in box]), 1728, 1024 + i * 256, 256, 256, False)
BLOOM = ('celandine_01__Diffuse_2k', 'celandine_01__Alpha_2k')
place(cut(*BLOOM, [(169 * g, 396 * g)], [v * g for v in (134, 360, 204, 430)]), 960, 1536, 256, 256, False)
MOSS = ('moss_01__Diffuse_2k', 'moss_01__Alpha_2k')
for i, (seed, box) in enumerate([((350, 120), (300, 74, 390, 232)), ((166, 370), (128, 314, 212, 442)), ((386, 370), (340, 310, 430, 440))]):
    place(cut(*MOSS, [(seed[0] * g, seed[1] * g)], [v * g for v in box]), 1216 + i * 170, 1536, 170, 256)
for i, leaf in enumerate((leaves[0], leaves[4], leaves[5])):
    place(leaf, 960 + i * 256, 1792, 256, 256, False)
# A windflower, white with a yellow heart.
petals = Image.new('RGBA', (512, 512))
for k in range(7):
    p = Image.new('RGBA', (512, 512))
    d = ImageDraw.Draw(p)
    d.ellipse((206, 20, 306, 262), fill=(244, 244, 238, 255))
    for v in range(-3, 4):
        d.line((256 + v * 4, 250, 256 + v * 12, 60), fill=(222, 224, 216, 255), width=3)
    petals.alpha_composite(p.rotate(k * 360 / 7 + dice.uniform(-5, 5), Image.Resampling.BICUBIC))
d = ImageDraw.Draw(petals)
d.ellipse((226, 226, 286, 286), fill=(150, 172, 60, 255))
for k in range(40):
    a, r = dice.uniform(0, 7), dice.uniform(26, 52)
    x, y = 256 + math.cos(a) * r, 256 + math.sin(a) * r
    d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(232, 196, 70, 255))
place(petals, 1728, 1792, 256, 256, False)

a = np.asarray(sheet).astype(np.float32) / 255
colour = fill(a[..., :3], a[..., 3])
packed = np.dstack([colour, a[..., 3:]])
Image.fromarray((np.clip(packed, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(OUT / 'growth.webp', quality=78, alpha_quality=80, method=6, exact=True)


# ---------- Ground and bark: layers one above the other, and their relief (slope in red and green, height in blue) ----------

def relief(name: str, w: int, h: int, steep: float) -> Image.Image:
    n = np.asarray(find(f'{name}__nor_gl_1k').convert('RGB').resize((w, h), Image.Resampling.LANCZOS)).astype(np.float32)
    try:
        d = np.asarray(find(f'{name}__Displacement_1k').convert('L').resize((w, h), Image.Resampling.LANCZOS)).astype(np.float32)
        lo, hi = np.percentile(d, 1), np.percentile(d, 99)
        d = np.clip((d - lo) / (hi - lo), 0, 1) * 255
    except StopIteration:
        lum = np.asarray(find(f'{name}__Diffuse_1k').convert('L').resize((w, h), Image.Resampling.LANCZOS)).astype(np.float32)
        d = np.clip((lum - np.percentile(lum, 2)) / (np.percentile(lum, 98) - np.percentile(lum, 2)), 0, 1) * 255
    xy = np.clip((n[..., :2] - 127.5) * steep + 127.5, 0, 255)
    return Image.fromarray(np.dstack([xy, d]).astype(np.uint8))


def tuned(name: str, w: int, h: int, mean, contrast=1.0, saturation=1.0) -> Image.Image:
    """The colours of a texture about a given average (sRGB, 0–255)."""
    c = np.asarray(find(name).convert('RGB').resize((w, h), Image.Resampling.LANCZOS)).astype(np.float32)
    c = c - c.mean((0, 1))
    grey = c.mean(2, keepdims=True)
    c = (grey + (c - grey) * saturation) * contrast + np.asarray(mean, np.float32)
    return Image.fromarray(np.clip(c, 0, 255).astype(np.uint8))


def stack(parts, name, quality):
    out = Image.new('RGB', (parts[0].width, sum(p.height for p in parts)))
    y = 0
    for p in parts:
        out.paste(p, (0, y))
        y += p.height
    out.save(OUT / name, quality=quality, method=6)


# Moss and roots, needles and dead leaves, the trodden path, the bed of the brook.
GROUND = [('forrest_ground_01', (84, 88, 48), 0.95, 1.0), ('forest_leaves_04', (104, 78, 56), 0.95, 0.9), ('stony_dirt_path', (98, 80, 62), 0.85, 0.9), ('rocky_trail', (112, 104, 92), 1.0, 0.8)]
stack([tuned(f'{n}__Diffuse_1k', 1024, 1024, *rest) for n, *rest in GROUND], 'ground.webp', 72)
stack([relief(n, 512, 512, 1.0) for n, *_ in GROUND], 'ground-relief.webp', 82)


def birch(w: int, h: int):
    """White bark with dark scars that run round the trunk."""
    rng = np.random.default_rng(11)

    def noise(nx, ny):
        n = rng.random((ny, nx))
        n = np.concatenate([n, n[:1]], 0)
        n = np.concatenate([n, n[:, :1]], 1)
        im = Image.fromarray((n * 255).astype(np.uint8)).resize((w + w // nx, h + h // ny), Image.Resampling.BICUBIC)
        return np.asarray(im).astype(np.float32)[:h, :w] / 255 - 0.5

    base = noise(4, 40) * 0.5 + noise(8, 128) * 0.35 + noise(64, 256) * 0.15
    tone = noise(3, 6)
    c = np.stack([228 + base * 46 + tone * 20, 220 + base * 46 + tone * 26, 205 + base * 44 + tone * 36], 2)
    height = 0.6 + base * 0.3
    scars = Image.new('L', (w * 3, h * 3))
    pen = ImageDraw.Draw(scars)
    dice = random.Random(3)

    def scar(x, y, half, thick):
        for ox in (-w, 0, w):
            for oy in (-h, 0, h):
                cx, cy = (x + ox + w) * 1.0, (y + oy + h) * 1.0
                points = []
                n = 9
                for k in range(n):
                    t = k / (n - 1) * 2 - 1
                    points.append((cx + t * half, cy - thick * (1 - t * t) * r1[k] + t * t * lift))
                for k in reversed(range(n)):
                    t = k / (n - 1) * 2 - 1
                    points.append((cx + t * half, cy + thick * (1 - t * t) * r2[k] + t * t * lift))
                pen.polygon(points, fill=255)

    for _ in range(150):
        r1 = [dice.uniform(0.5, 1.2) for _ in range(9)]
        r2 = [dice.uniform(0.5, 1.2) for _ in range(9)]
        lift = dice.uniform(-2, 2)
        scar(dice.uniform(0, w), dice.uniform(0, h), dice.uniform(6, 34), dice.uniform(1.2, 2.6))
    for _ in range(9):
        r1 = [dice.uniform(0.4, 1.6) for _ in range(9)]
        r2 = [dice.uniform(0.4, 1.6) for _ in range(9)]
        lift = dice.uniform(14, 34)
        scar(dice.uniform(0, w), dice.uniform(0, h), dice.uniform(34, 80), dice.uniform(8, 20))
    dark = np.asarray(scars.crop((w, h, 2 * w, 2 * h)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)[..., None] / 255
    c = c * (1 - dark) + np.array([44, 38, 34]) * dark
    height = height - dark[..., 0] * 0.35
    dy, dx = np.gradient(height)
    slope = np.dstack([127.5 - dx * 900, 127.5 + dy * 900, np.clip(height, 0, 1) * 255])
    return Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)), Image.fromarray(np.clip(slope, 0, 255).astype(np.uint8))


for old, new in (('bark_diff', 'Diffuse'), ('bark_nor_gl', 'nor_gl')):
    link = SRC / f'fir_bark__{new}_1k.jpg'
    if not link.exists():
        link.write_bytes((SRC / f'fir_tree_01__{old}_1k.jpg').read_bytes())
white, scarred = birch(512, 1024)
stack([tuned('fir_bark__Diffuse_1k', 512, 1024, (92, 80, 68), 1.0, 0.85), tuned('pine_bark__Diffuse_1k', 512, 1024, (112, 82, 64), 0.9, 0.9), white], 'bark.webp', 72)
stack([relief('fir_bark', 512, 1024, 1.0), relief('pine_bark', 512, 1024, 1.0), scarred], 'bark-relief.webp', 82)
tuned('mossy_rock__Diffuse_1k', 1024, 1024, (112, 110, 100), 0.95, 0.55).save(OUT / 'rock.webp', quality=74, method=6)
relief('mossy_rock', 512, 512, 1.0).save(OUT / 'rock-relief.webp', quality=82, method=6)
