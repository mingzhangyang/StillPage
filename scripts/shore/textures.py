"""Makes the pictures in public/shore.

    python3 scripts/shore/textures.py <folder>

The folder holds, from https://polyhaven.com (all CC0):
    kloofendal_48d_partly_cloudy_puresky_4k.hdr
    <texture>_Diffuse.jpg, <texture>_nor_gl.jpg   for the textures named below, at 1k
Needs numpy, scipy and Pillow. Foam and shell-sand are drawn here from nothing.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = Path(sys.argv[1])
OUT = Path(__file__).parents[2] / 'public/shore'


def save(name, a, quality):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / name, quality=quality, method=6)
    print(name, (OUT / name).stat().st_size // 1024, 'KB')


# ---------- Clouds: what of a photographed sky is not blue ----------

def radiance(path):
    """A Radiance picture, run-length encoded, as linear RGB."""
    raw = path.read_bytes()
    at = raw.index(b'\n\n') + 2
    end = raw.index(b'\n', at)
    _, h, _, w = raw[at:end].split()
    h, w = int(h), int(w)
    d, i = np.frombuffer(raw, np.uint8), end + 1
    half = h // 2 + 8
    out = np.zeros((half, 4, w), np.uint8)
    for y in range(half):
        i += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[i])
                if n > 128:
                    out[y, c, x:x + n - 128] = d[i + 1]
                    i, x = i + 2, x + n - 128
                else:
                    out[y, c, x:x + n] = d[i + 1:i + 1 + n]
                    i, x = i + 1 + n, x + n
    return out[:, :3].transpose(0, 2, 1) * np.exp2(out[:, 3].astype(float) - 136)[..., None]


def clouds():
    sky = radiance(SRC / 'kloofendal_48d_partly_cloudy_puresky_4k.hdr')[:1024]
    sky = (sky[:, ::2] + sky[:, 1::2]) / 2  # 2048 round, 1024 from the zenith to the horizon
    h, w, _ = sky.shape
    red, green, blue = np.moveaxis(sky, 2, 0) + 1e-6
    ratio = red / blue
    # The bluest there is round about each point is clear sky.
    pad = w // 4
    wide = np.concatenate([ratio[:, -pad:], ratio, ratio[:, :pad]], 1)
    clear = nd.percentile_filter(wide[::8, ::4], 8, size=(9, 51), mode='nearest')
    clear = nd.gaussian_filter(clear, (3.5, 10), mode='nearest')
    clear = nd.zoom(clear, (8, 4), order=1)[:h, pad:pad + w]
    thick = np.clip((ratio - clear * 1.04) / np.maximum(0.98 - clear, 0.12), 0, 1)
    light = 0.2126 * red + 0.7152 * green + 0.0722 * blue
    usual = nd.gaussian_filter(light * thick, 60) / (nd.gaussian_filter(thick, 60) + 1e-3)
    shade = np.clip(light / (usual + 1e-6) * 0.5, 0, 1)
    # Where there is no cloud, go on with the shade of the nearest one.
    solid = thick > 0.12
    shade = shade[tuple(nd.distance_transform_edt(~solid, return_distances=False, return_indices=True))]
    shade = nd.gaussian_filter(shade, 1.2)
    thick = np.clip(thick * 1.35, 0, 1) ** 1.15
    # More room for what is low in the sky: rows go by the root of the height.
    rows = 640
    up = ((np.arange(rows) + 0.5) / rows) ** 2 * h  # 0 the horizon
    pick = lambda a: nd.map_coordinates(a, np.meshgrid(h - 1 - up, np.arange(w), indexing='ij'), order=1, mode='nearest')[::-1]
    save('clouds.webp', np.concatenate([pick(thick), pick(shade)]), 82)


# ---------- Foam: bubbles of all sizes, stretched and torn ----------

def cells(n, count, seed, warp):
    """Distance to the nearest and second nearest of `count` points on a tile of n pixels."""
    chance = np.random.default_rng(seed)
    points = chance.random((count, 2)) * n
    y, x = np.mgrid[0:n, 0:n].astype(float)
    x, y = x + warp[0], y + warp[1]
    from scipy.spatial import cKDTree
    d, _ = cKDTree(points, boxsize=n).query(np.stack([y % n, x % n], -1).reshape(-1, 2) % n, k=2, workers=-1)
    return d.reshape(n, n, 2)


def noise(n, scale, seed):
    chance = np.random.default_rng(seed)
    f = np.fft.fftfreq(n) * n
    r = np.hypot(*np.meshgrid(f, f))
    a = np.fft.ifft2(np.fft.fft2(chance.normal(size=(n, n))) * np.exp(-((r / scale) ** 2)) * (r > 0)).real
    return a / a.std()


def foam():
    n = 1024
    warp = [noise(n, 7, s) * 13 + noise(n, 22, s + 9) * 4 for s in (1, 2)]
    out = np.zeros((n, n))
    # Walls between bubbles, thin for the large ones: what remains of foam as it goes.
    for count, seed, weight, wall in ((150, 3, 1, 9), (620, 4, 0.82, 5.5), (2600, 5, 0.6, 3.4), (9000, 6, 0.42, 2)):
        d = cells(n, count, seed, warp)
        edge = np.exp(-((d[..., 1] - d[..., 0]) / wall) ** 1.3)
        out = np.maximum(out, edge * weight * (0.72 + 0.28 * np.clip(noise(n, 9, seed + 20) * 0.6 + 0.5, 0, 1)))
    out = out * 0.86 + 0.14 * np.clip(noise(n, 130, 31) * 0.3 + 0.5, 0, 1)
    out *= 0.8 + 0.2 * np.clip(noise(n, 4, 33) * 0.5 + 0.5, 0, 1)
    # Every height equally often, so that a threshold is a share of the surface.
    rank = np.empty(n * n)
    rank[np.argsort(out, None)] = np.linspace(0, 1, n * n)
    save('foam.webp', rank.reshape(n, n), 80)


def trodden():
    """Dry sand that has been walked over for days: soft hollows with low rims, one across the other."""
    n = 512
    chance = np.random.default_rng(12)
    y, x = np.mgrid[0:n, 0:n].astype(float)
    high = noise(n, 5, 3) * 1.6
    for _ in range(210):
        cx, cy, turn, deep = *chance.random(2) * n, chance.random() * 6.3, chance.uniform(0.35, 1)
        long, wide = chance.uniform(17, 27), chance.uniform(9, 14)
        dx, dy = (x - cx + n / 2) % n - n / 2, (y - cy + n / 2) % n - n / 2
        u, v = (dx * np.cos(turn) + dy * np.sin(turn)) / long, (dy * np.cos(turn) - dx * np.sin(turn)) / wide
        r = np.hypot(u, v)
        high = high * (1 - 0.45 * np.exp(-(r ** 4))) + deep * (-3.2 * np.exp(-((r / 0.72) ** 3)) + 1.5 * np.exp(-(((r - 1.12) / 0.3) ** 2)) * (0.7 + 0.5 * u))
    high = nd.gaussian_filter(high, 2.2, mode='wrap') + noise(n, 60, 5) * 0.12
    gx = (np.roll(high, -1, 1) - np.roll(high, 1, 1)) / 2
    gy = (np.roll(high, -1, 0) - np.roll(high, 1, 0)) / 2
    k = 1.9
    v = np.stack([-gx * k, gy * k, np.ones_like(gx)], -1)
    v /= np.linalg.norm(v, axis=-1, keepdims=True)
    save('trodden-normal.webp', v / 2 + 0.5, 80)


# ---------- Ground, wood and cloth ----------

def even(a, size):
    """Take out the slow changes that give a repeated picture away."""
    slow = np.stack([nd.gaussian_filter(a[..., c], size, mode='wrap') for c in range(3)], -1)
    return a / slow * a.mean((0, 1))


def load(name):
    return np.asarray(Image.open(SRC / name).convert('RGB')) / 255


def picture(name, out, size, quality, tone=None, flat=None):
    a = load(f'{name}_Diffuse.jpg')
    if flat:
        a = even(a, flat)
    if tone is not None:
        grey = a @ [0.3, 0.59, 0.11]
        a = grey[..., None] * (1 - tone[0]) + a * tone[0]
        a = a / a.mean((0, 1)) * np.array(tone[1])
    save(out, np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)) / 255, quality)


def relief(name, out, size, quality):
    a = Image.open(SRC / f'{name}_nor_gl.jpg').convert('RGB').resize((size, size), Image.LANCZOS)
    a.save(OUT / out, quality=quality, method=6)
    print(out, (OUT / out).stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    clouds()
    foam()
    trodden()
    picture('sandy_gravel', 'sand.webp', 1024, 74, flat=90)
    relief('sandy_gravel', 'sand-normal.webp', 1024, 78)
    relief('aerial_beach_01', 'ripple-normal.webp', 1024, 74)
    picture('teak_veneer', 'teak.webp', 1024, 80, tone=(0.62, (0.66, 0.55, 0.43)))
    relief('rough_linen', 'linen-normal.webp', 512, 80)
    picture('palm_tree_bark', 'palm.webp', 512, 80, flat=120)
    relief('palm_tree_bark', 'palm-normal.webp', 512, 80)
