"""Makes public/summit/range*.webp: the mountains seen from the summit, all round.

    python3 scripts/summit/range.py <folder>

The folder holds N29E101, N29E102, N30E101 and N30E102 (.hgt.gz): the heights the Space Shuttle
measured in February 2000 (SRTM, NASA and USGS, public domain), from the Terrain Tiles on AWS:
    https://s3.amazonaws.com/elevation-tiles-prod/skadi/N29/N29E101.hgt.gz
Needs numpy, Pillow and g++, and takes about two minutes.
"""
import gzip
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1])
HERE = Path(__file__).parent
OUT = HERE.parents[1] / 'public/summit'
OUT.mkdir(parents=True, exist_ok=True)

# A summit east of Gongga Shan, across the valley of the Yanzigou, and the way the reader looks from there.
LAT, LON, EYE = 29.674, 102.149, 3440.0
AHEAD = np.radians(-95)
STRETCH = 1.2  # heights are drawn a little greater, as they are remembered
CELL, SIZE = 15.0, 8200


def tile(lat, lon):
    return np.frombuffer(gzip.open(SRC / f'N{lat}E{lon}.hgt.gz').read(), '>i2').reshape(3601, 3601).astype(np.float32)


def survey():
    north = np.concatenate([tile(30, 101)[:, :-1], tile(30, 102)], 1)
    south = np.concatenate([tile(29, 101)[:, :-1], tile(29, 102)], 1)
    return np.concatenate([north[:-1], south], 0)


def cubic(t):
    """Weights of the four neighbours: smooth, without the facets that straight lines between them would leave."""
    return ((1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6, t ** 3 / 6)


def round_the_eye(z):
    """The heights above the eye on a grid turned the way the reader looks."""
    # The curve does not go through the points; sharpen them first, so that peaks keep their height.
    soft = z.copy()
    for axis in (0, 1):
        soft = (np.roll(soft, 1, axis) + 4 * soft + np.roll(soft, -1, axis)) / 6
    z = z + 1.15 * (z - soft)
    side = (np.arange(SIZE) - SIZE / 2) * CELL
    out = np.empty((SIZE, SIZE), np.float32)
    wide = 111320 * np.cos(np.radians(LAT))
    for j, back in enumerate(side):
        # Right hand and straight on, as east and north.
        east = side * np.cos(AHEAD) - back * np.sin(AHEAD)
        north = -side * np.sin(AHEAD) - back * np.cos(AHEAD)
        r = np.clip((31 - LAT - north / 111132) * 3600, 1, z.shape[0] - 3.001)
        c = np.clip((LON - 101 + east / wide) * 3600, 1, z.shape[1] - 3.001)
        i, k = r.astype(int), c.astype(int)
        rows, cols = cubic(r - i), cubic(c - k)
        out[j] = sum(rows[a] * cols[b] * z[i + a - 1, k + b - 1] for a in range(4) for b in range(4))
    far = np.hypot(side[None, :], side[:, None])
    # The reader's own mountain is built by hand; here it is out of the way.
    out -= EYE + 900 * np.clip((3000 - far) / 1300, 0, 1)
    return out * STRETCH


def spread(a, known):
    """Carry what is known into the empty parts, so that it stays clean at the edges."""
    levels = [(a * known[..., None], known)]
    while min(levels[-1][1].shape) > 1:
        c, w = levels[-1]
        c, w = c[:c.shape[0] // 2 * 2, :c.shape[1] // 2 * 2], w[:w.shape[0] // 2 * 2, :w.shape[1] // 2 * 2]
        levels.append((sum(c[i::2, j::2] for i in (0, 1) for j in (0, 1)) / 4, sum(w[i::2, j::2] for i in (0, 1) for j in (0, 1)) / 4))
    out = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)[..., None]
    for c, w in reversed(levels[:-1]):
        big = out.repeat(2, 0).repeat(2, 1)
        big = np.pad(big, ((0, w.shape[0] - big.shape[0]), (0, w.shape[1] - big.shape[1]), (0, 0)), mode='edge')
        full = np.minimum(w, 1)[..., None]
        out = np.where(full > 0.999, c, c / np.maximum(full, 1e-6) * full + big * (1 - full))
    return out


KINDS = ['side', 'up', 'far', 'cover', 'snow', 'rise', 'set', 'open']
with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    round_the_eye(survey()).tofile(tmp / 'heights.raw')
    subprocess.run(['g++', '-O3', '-march=native', '-ffast-math', '-pthread', '-o', tmp / 'range', HERE / 'range.cpp'], check=True)
    subprocess.run([tmp / 'range', tmp / 'heights.raw', str(SIZE), str(CELL), tmp, str(STRETCH), str(EYE)], check=True)
    sea = np.fromfile(tmp / 'sea.raw', np.float32).reshape(256, 512, 3)
    parts = [np.fromfile(tmp / f'{name}.raw', np.float32).reshape(-1, 4096, len(KINDS)) for name in ('ahead', 'behind')]

sheets = []
for part in parts:
    seen = part[..., 3].copy()
    part[..., 2] = np.log(np.maximum(part[..., 2], 1800) / 1800) / np.log(61000 / 1800)
    part[..., 0:2] = part[..., 0:2] * 0.5 + 0.5
    filled = spread(part, (seen > 0).astype(np.float32))
    filled[..., 3] = seen
    sheets.append(filled)
all_round = np.clip(np.concatenate(sheets, 0), 0, 1)
pick = {name: all_round[..., i] for i, name in enumerate(KINDS)}


def calm(a):
    """Take the specks out of the hours: each dot goes by the middle one of its neighbours."""
    near = np.stack([np.roll(a, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    a = np.median(near, 0)
    return (a * 4 + sum(np.roll(a, s, x) * 1.0 for s in (-1, 1) for x in (0, 1))) / 8


for name in ('rise', 'set'):
    pick[name] = calm(calm(pick[name]))


def save(name, planes, half=False, **options):
    im = Image.fromarray((np.dstack(planes) * 255 + 0.5).astype(np.uint8), 'RGBA' if len(planes) == 4 else 'RGB')
    if half:
        im = im.resize((im.width // 2, im.height // 2), Image.Resampling.BOX)
    im.save(OUT / name, method=6, **options)
    print(name, im.size, (OUT / name).stat().st_size)


save('range-sea.webp', [calm(sea[..., 0]), sea[..., 1], calm(sea[..., 2])], quality=90)
save('range.webp', [pick['side'], pick['up'], pick['snow']], quality=84)
save('range-hours.webp', [pick['rise'], pick['open'], pick['set']], half=True, quality=86)
save('range-far.webp', [pick['far']] * 3 + [pick['cover']], quality=88, alpha_quality=90, exact=True)
