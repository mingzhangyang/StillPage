"""Makes the sounds of the beach in public/sound from recordings that are free of rights (CC0).

    python3 scripts/shore/sound.py <folder>

The folder holds what public/sound/README.txt names:
    waves/wave_01..04.flac  gulls/Seagull_Ambient_*.wav  gulls/Seagull_Big_Ambient_2.wav  mild-wind.wav  crickets.mp3
Needs ffmpeg and numpy. src/sound.ts knows how long the loops are and where each wave and
each call begins; this prints both. For the sounds of the library see scripts/sound.py.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

SRC = Path(sys.argv[1])
OUT = Path(__file__).parents[2] / 'public/sound'
RATE = 44100
LEAD = 0.2  # a loop is played from here on, clear of what encoders add at the ends
chance = np.random.default_rng(11)


def read(name, tone='anull'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', SRC / name, '-af', tone, '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def write(name, sound, rate):
    raw = np.clip(sound, -1, 1).astype(np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, OUT / name], input=raw.tobytes(), check=True)


def level(sound, db):
    return sound * 10 ** (db / 20) / np.sqrt((sound ** 2).mean())


def endless(sound, seconds=1.5):
    """Fade the end into the beginning, so that it can go round without a seam."""
    n = int(seconds * RATE)
    t = np.linspace(0, np.pi / 2, n)[:, None]
    body = sound[:-n].copy()
    body[:n] = body[:n] * np.sin(t) + sound[-n:] * np.cos(t)
    return body


def loop(name, body, rate):
    print(f'{name}: {len(body) / RATE:.4f} s')
    write(name, np.concatenate([body, body[:int(RATE * (LEAD + 0.3))]]), rate)


def noise(seconds, shape):
    """Two different ears full of noise; `shape` says how loud each frequency is."""
    n = int(seconds * RATE)
    f = np.fft.rfftfreq(n, 1 / RATE)
    both = np.stack([np.fft.irfft(np.fft.rfft(chance.standard_normal(n)) * shape(np.maximum(f, 1)), n) for _ in range(2)], 1)
    return both / np.sqrt((both ** 2).mean())


def bell(f, middle, wide):
    return np.exp(-(np.log2(f / middle) / wide) ** 2)


# The sea far off: a murmur that swells and sinks a little, never twice alike.
SECONDS = 42
t = np.arange(int(SECONDS * RATE)) / RATE
murmur = noise(SECONDS, lambda f: bell(f, 170, 1.5) + 0.16 * bell(f, 900, 1.6))
swell = sum(np.sin(2 * np.pi * (k * t / SECONDS + p))[:, None] * a for k, p, a in [(3, 0.1, 0.2), (5, 0.45, 0.16), (7, 0.8, 0.12), (11, 0.3, 0.07)])
loop('sea.mp3', level(murmur * (1 + swell), -31), '64k')

# Waves: each recording gives the fall of the water; the wash that runs up the sand after it and the
# fizz of the foam that stays behind are added, for the recordings end too soon.
waves, at = [], 0.0
for i, (name, long) in enumerate([('01', 7.4), ('04', 7.0), ('02', 6.6), ('03', 6.4)]):
    fall = level(read(f'waves/wave_{name}.flac', 'highpass=f=45'), -20)
    n = int(long * RATE)
    s = np.arange(n) / RATE
    env = np.interp(s, [0, 0.5, 1.1, 1.9, 3.2, 5.0, long], [0, 0.10, 0.75, 1, 0.5, 0.17, 0])[:, None] ** 1.4
    wash = noise(long, lambda f: bell(f, 620, 1.9) + 0.35 * bell(f, 3200, 1.3)) * env
    fizz = noise(long, lambda f: bell(f, 6200, 0.8)) * np.interp(s, [0, 1.5, 2.8, 4.6, long], [0, 0, 0.32, 0.2, 0])[:, None] * (0.75 + 0.25 * np.sin(s * 23 + 4 * np.sin(s * 3.1)))[:, None]
    whole = 0.075 * wash + 0.05 * fizz
    m = min(len(fall), n)
    edge = np.minimum(1, np.minimum(np.arange(m) / (0.12 * RATE), (m - np.arange(m)) / (0.9 * RATE)))[:, None]
    start = int(0.35 * RATE)
    m = min(m, n - start)
    whole[start:start + m] += fall[:m] * edge[:m] * 0.8
    whole = np.tanh(whole / 0.5) * 0.5
    print(f'waves.mp3: [{at:.2f}, {long:.2f}] peak {np.abs(whole).max():.2f}')
    waves.append(np.concatenate([np.zeros((int(0.05 * RATE), 2)), whole, np.zeros((int(0.25 * RATE), 2))]))
    at += len(waves[-1]) / RATE
write('waves.mp3', np.concatenate(waves), '80k')

loop('breeze.mp3', level(endless(read('mild-wind.wav', 'highpass=f=70,lowpass=f=5200')[int(0.5 * RATE):int(38 * RATE)]), -31), '64k')
loop('crickets.mp3', level(endless(read('crickets.mp3', 'highpass=f=1200')[int(0.3 * RATE):int(11.2 * RATE)], 0.8), -36), '64k')

calls, at = [], 0.0
for name in ['Seagull_Ambient_1', 'Seagull_Big_Ambient_2', 'Seagull_Ambient_2', 'Seagull_Ambient_5', 'Seagull_Ambient_3']:
    call = read(f'gulls/{name}.wav', 'highpass=f=350,lowpass=f=6500')
    call *= 0.3 / np.abs(call).max()
    n = int(0.04 * RATE)
    call[-n:] *= np.linspace(1, 0, n)[:, None]
    # Far out over the water, their voices come back from the headland.
    wet = np.zeros((len(call) + int(1.6 * RATE), 2))
    wet[:len(call)] += call
    for delay, loud in [(0.19, 0.22), (0.31, 0.17), (0.47, 0.12), (0.71, 0.08), (1.02, 0.05)]:
        d = int(delay * RATE)
        wet[d:d + len(call)] += call[:, ::-1] * loud
    print(f'gulls.mp3: [{at:.2f}, {len(wet) / RATE:.2f}] {name}')
    calls.append(np.concatenate([wet, np.zeros((int(0.2 * RATE), 2))]))
    at += len(calls[-1]) / RATE
write('gulls.mp3', np.concatenate(calls), '64k')
