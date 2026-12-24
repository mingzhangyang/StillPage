"""Makes the sounds of the summit in public/sound, all of them without a recording.

    python3 scripts/summit/sound.py

Needs ffmpeg and numpy. src/sound.ts knows how long the loops are; this prints it.
"""
import subprocess
from pathlib import Path

import numpy as np

OUT = Path(__file__).parents[2] / 'public/sound'
RATE = 44100
LEAD = 0.2  # a loop is played from here on, clear of what encoders add at the ends
chance = np.random.default_rng(31)


def write(name, sound, rate):
    raw = np.clip(sound, -1, 1).astype(np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, OUT / name], input=raw.tobytes(), check=True)


def level(sound, db):
    return sound * 10 ** (db / 20) / np.sqrt((sound ** 2).mean())


def loop(name, body, rate):
    print(f'{name}: {len(body) / RATE:.4f} s, peak {np.abs(body).max():.2f}')
    write(name, np.concatenate([body, body[:int(RATE * (LEAD + 0.3))]]), rate)


def noise(seconds, shape):
    """Two different ears full of noise that goes round without a seam; `shape` says how loud each frequency is."""
    n = int(seconds * RATE)
    f = np.fft.rfftfreq(n, 1 / RATE)
    both = np.stack([np.fft.irfft(np.fft.rfft(chance.standard_normal(n)) * shape(np.maximum(f, 1)), n) for _ in range(2)], 1)
    return both / np.sqrt((both ** 2).mean())


def hill(f, middle, wide):
    return np.exp(-(np.log2(f / middle) / wide) ** 2)


def gusts(seconds, waves, bias, sharp):
    """How hard it blows, 0 to 1, over a loop: waves that fit into it a whole number of times."""
    t = np.arange(int(seconds * RATE)) / RATE
    x = sum(a * np.sin(2 * np.pi * (k * t / seconds + p)) for k, p, a in waves)
    return np.clip((x + bias) / (2 * bias), 0.03, 1) ** sharp


# Wind over a bare height: a deep breath that never quite stops, air along the rock, and now and
# then a note where it finds an edge, higher the harder it blows.
SECONDS = 46
blow = gusts(SECONDS, [(1, 0.2, 0.35), (2, 0.55, 0.45), (3, 0.1, 0.4), (5, 0.7, 0.3), (9, 0.35, 0.16), (14, 0.8, 0.1)], 1.2, 1.5)
later = np.roll(blow, int(0.5 * RATE))
deep = noise(SECONDS, lambda f: hill(f, 150, 1.1) / f ** 0.5)
air = noise(SECONDS, lambda f: hill(f, 520, 1.2) / f ** 0.25)
high = noise(SECONDS, lambda f: hill(f, 2600, 1.1))
n = int(SECONDS * RATE)
slow = noise(SECONDS, lambda f: f < 3)
wail = np.zeros((n, 2))
for middle, side in [(410, 0.35), (565, -0.4), (820, 0.1)]:
    # A narrow band of noise carried up and down by the wind; it has to come round to where it began.
    way = middle * (0.86 + 0.3 * later) * (1 + 0.012 * slow[:, 0])
    phase = np.cumsum(way) / RATE
    phase *= np.round(phase[-1]) / phase[-1]
    hiss = noise(SECONDS, lambda f: np.exp(-(f / 16) ** 2))
    voice = hiss[:, 0] * np.cos(2 * np.pi * phase) + hiss[:, 1] * np.sin(2 * np.pi * phase)
    wail += voice[:, None] * (later[:, None] ** 2.2) * [1 - max(side, 0), 1 + min(side, 0)] * (410 / middle) ** 1.2
wind = deep * (0.3 + 0.7 * blow[:, None]) + 0.55 * air * blow[:, None] + 0.1 * high * later[:, None] ** 1.4 + 0.1 * wail
loop('wind.mp3', level(wind, -30), '64k')


def ring(parts, seconds, hit=0.0006):
    """Metal that has been struck: each part its frequency, how loud, and how long it takes to die away."""
    t = np.arange(int(seconds * RATE)) / RATE
    out = np.zeros((len(t), 2))
    for f, loud, long in parts:
        # Nothing cast is quite round: every note is two, close together, that beat against each other.
        for g, much in [(f, 0.6), (f * (1 + chance.uniform(0.0006, 0.0022)), 0.4)]:
            p = chance.uniform(0, 2 * np.pi, 2)
            out += much * loud * np.exp(-t / long)[:, None] * np.stack([np.sin(2 * np.pi * g * t + p[0]), np.sin(2 * np.pi * g * t + p[0] + 0.5)], 1)
    return out * np.minimum(1, t / hit)[:, None]


# Four small bells under the corners of the roof, each with its own note. In a gust their tongues
# knock against them once, twice, or more; between the gusts it is still.
SECONDS = 58
n = int(SECONDS * RATE)
chimes = np.zeros((n, 2))
NOTES = [(1568, -0.55), (1760, 0.5), (2093, -0.15), (2349, 0.75)]
at = 1.4
while at < SECONDS - 0.5:
    count = 1 + chance.poisson(2.1)
    for _ in range(count):
        f, side = NOTES[chance.integers(4)]
        loud = chance.uniform(0.25, 1) ** 1.4
        note = ring([(f, 1, 1.5), (f * 2.41, 0.42 * loud, 0.75), (f * 3.93, 0.3 * loud, 0.35), (f * 5.6, 0.2 * loud, 0.14)], 6)
        where = (int((at + chance.uniform(0, 1.9)) * RATE) + np.arange(len(note))) % n
        chimes[where] += note * loud * [1 - max(side, 0) * 0.7, 1 + min(side, 0) * 0.7]
    at += chance.uniform(2.6, 8.5)
# From some steps away, in the open air: duller, and with a little of the pavilion around them.
f = np.fft.rfftfreq(n, 1 / RATE)
spread = np.fft.rfft(chimes, axis=0) * np.exp(-(f / 9000) ** 2)[:, None]
near = sum(a * np.exp(-2j * np.pi * f * d) for d, a in [(0, 1), (0.011, 0.25), (0.019, -0.18), (0.034, 0.1)])
chimes = np.fft.irfft(spread * near[:, None], n, axis=0)
chimes *= 0.16 / np.abs(chimes).max()
loop('chimes.mp3', chimes, '64k')

# The bell. It hums an octave below its note, and the mountains give it back: first the near ridge,
# later the far ones, each time from another side, duller and more blurred.
LONG = 15.5
n = int(LONG * RATE)
f = np.fft.rfftfreq(n, 1 / RATE)
NOTE = 196.0
body = ring([(NOTE / 2, 0.55, 5.2), (NOTE, 1, 3.6), (NOTE * 1.19, 0.5, 2.7), (NOTE * 1.5, 0.3, 1.7), (NOTE * 2, 0.6, 2.0), (NOTE * 2.52, 0.24, 1.0), (NOTE * 2.99, 0.3, 0.9), (NOTE * 4.1, 0.2, 0.5), (NOTE * 5.35, 0.13, 0.28), (NOTE * 6.8, 0.08, 0.15)], LONG, 0.003)
t = np.arange(n) / RATE
wood = (np.sin(2 * np.pi * 118 * t) * np.exp(-t / 0.035) + 0.25 * chance.standard_normal(n) * np.exp(-t / 0.006))[:, None] * np.minimum(1, t / 0.0015)[:, None]
dry = body + 0.8 * wood
spread = np.fft.rfft(dry, axis=0)
bell = dry.copy()
for delay, loud, side, dull, blur in [(0.9, 0.17, -0.7, 1900, 0.05), (1.75, 0.15, 0.6, 1400, 0.09), (2.9, 0.12, -0.3, 1050, 0.14), (4.4, 0.09, 0.8, 800, 0.2), (6.3, 0.055, -0.6, 620, 0.3)]:
    # A slope is not a wall: what it gives back arrives over a while.
    cloud = np.zeros(n)
    start, many = int(delay * RATE), int(blur * 5 * RATE)
    s = np.arange(many) / RATE
    cloud[start:start + many] = chance.standard_normal(many) * np.exp(-s / blur) * np.minimum(1, s / (blur * 0.4))
    cloud /= np.sqrt((cloud ** 2).sum())
    echo = np.fft.irfft(spread * (np.fft.rfft(cloud) * np.exp(-(f / dull) ** 2))[:, None], n, axis=0)
    bell += echo * loud * 1.6 * [1 - max(side, 0) * 0.8, 1 + min(side, 0) * 0.8]
bell *= np.minimum(1, (LONG - t) / 3.0)[:, None] ** 1.5
bell *= 0.42 / np.abs(bell).max()
print(f'bell.mp3: [0, {LONG}], peak {np.abs(bell).max():.2f}')
write('bell.mp3', np.concatenate([bell, np.zeros((int(0.2 * RATE), 2))]), '80k')
