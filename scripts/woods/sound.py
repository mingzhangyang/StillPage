"""Makes the sounds of the woods in public/sound, from recordings that are free of rights (CC0) where there are any.

    python3 scripts/woods/sound.py <folder>

The folder holds what public/sound/README.txt names:
    park_ambience_river.wav  birds-isaiah658_0.ogg  birdchirping071414.wav
Needs ffmpeg and numpy. src/sound.ts knows how long the loops are and where each call begins; this prints both.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

SRC = Path(sys.argv[1])
OUT = Path(__file__).parents[2] / 'public/sound'
RATE = 44100
LEAD = 0.2  # a loop is played from here on, clear of what encoders add at the ends
chance = np.random.default_rng(23)


def read(name, tone='anull', start=0, long=600):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(long), '-i', SRC / name, '-af', tone, '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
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
    print(f'{name}: {len(body) / RATE:.4f} s, peak {np.abs(body).max():.2f}')
    write(name, np.concatenate([body, body[:int(RATE * (LEAD + 0.3))]]), rate)


def noise(seconds, shape):
    """Two different ears full of noise; `shape` says how loud each frequency is."""
    n = int(seconds * RATE)
    f = np.fft.rfftfreq(n, 1 / RATE)
    both = np.stack([np.fft.irfft(np.fft.rfft(chance.standard_normal(n)) * shape(np.maximum(f, 1)), n) for _ in range(2)], 1)
    return both / np.sqrt((both ** 2).mean())


def bell(f, middle, wide):
    return np.exp(-(np.log2(f / middle) / wide) ** 2)


def bubbles(seconds, each, pitch, long=0.05):
    """Water that gurgles: bubbles that ring as they close, each a little higher at its end. They go round the loop."""
    n = int(seconds * RATE)
    sound = np.zeros((n, 2))
    for _ in range(int(seconds * each)):
        at = chance.uniform(0, seconds)
        f = pitch(at) * 2 ** chance.normal(0, 0.55)
        life = long * chance.uniform(0.4, 1.4) * (600 / f) ** 0.5
        t = np.arange(int(min(life * 6, 0.6) * RATE)) / RATE
        ring = np.sin(2 * np.pi * f * (t + chance.uniform(0.6, 2.4) * t * t)) * np.exp(-t / life) * np.minimum(1, t / 0.0025)
        loud, side = chance.pareto(2.6) * 0.3 + 0.1, chance.uniform(-0.8, 0.8)
        where = (int(at * RATE) + np.arange(len(ring))) % n
        sound[where] += ring[:, None] * min(loud, 2.2) * [1 - max(side, 0), 1 + min(side, 0)]
    return sound


def echo(sound, back=((0.09, 0.16), (0.17, 0.15), (0.29, 0.12), (0.46, 0.09), (0.7, 0.06), (1.0, 0.035))):
    """Trunks all round give a voice back, later and later, and duller."""
    n = len(sound) + int(1.3 * RATE)
    f = np.fft.rfftfreq(n, 1 / RATE)
    whole = np.zeros((n, 2))
    whole[:len(sound)] = sound
    spread = np.fft.rfft(whole, axis=0)
    out = whole.copy()
    for i, (delay, loud) in enumerate(back):
        dull = np.exp(-(f / (5200 - 500 * i)) ** 2) * np.exp(-2j * np.pi * f * (delay + 0.004 * i))
        turned = spread[:, ::-1] if i % 2 else spread
        out += np.fft.irfft(turned * dull[:, None], n, axis=0) * loud
    return out


# The brook: the recorded water from further off, and near the ear the gurgling between the stones.
stream = endless(read('park_ambience_river.wav', 'highpass=f=160,lowpass=f=7500', 4, 37.5))
SECONDS = len(stream) / RATE
gurgle = bubbles(SECONDS, 46, lambda at: 560 + 170 * np.sin(2 * np.pi * at / SECONDS * 3))
loop('brook.mp3', level(stream, -33) + level(gurgle, -34), '64k')

# Wind in the crowns: needles sigh, birch leaves rustle a moment later.
SECONDS = 38
t = np.arange(int(SECONDS * RATE)) / RATE
gusts = sum(np.sin(2 * np.pi * (k * t / SECONDS + p)) * a for k, p, a in [(2, 0.1, 0.5), (3, 0.62, 0.4), (5, 0.25, 0.32), (8, 0.8, 0.2), (13, 0.4, 0.12)])
gusts = np.clip((gusts + 1.15) / 2.3, 0.04, 1) ** 1.7
later = np.roll(gusts, int(0.7 * RATE)) ** 1.5
flutter = 1 + 0.35 * noise(SECONDS, lambda f: bell(f, 9, 0.9))
sigh = noise(SECONDS, lambda f: bell(f, 420, 1.5) / f ** 0.35)
rustle = noise(SECONDS, lambda f: bell(f, 3900, 0.9)) * flutter
loop('leaves.mp3', level(sigh * gusts[:, None] + 0.34 * rustle * later[:, None], -31), '64k')

# Birds by day, each phrase by itself; and at night an owl, who is made without a recording.
wood = read('birds-isaiah658_0.ogg', 'highpass=f=1900,afftdn=nf=-38')
yard = read('birdchirping071414.wav', 'highpass=f=1700,afftdn=nf=-36')


def owl(notes):
    n = int((notes[-1][0] + notes[-1][1] + 0.1) * RATE)
    out = np.zeros(n)
    for at, long, f, tremble in notes:
        s = np.arange(int(long * RATE)) / RATE
        x = s / long
        bend = f * (1 + 0.035 * np.sin(np.pi * x) - 0.05 * x)
        voice = np.sin(2 * np.pi * np.cumsum(bend) / RATE)
        voice += 0.09 * np.sin(4 * np.pi * np.cumsum(bend) / RATE)
        swell = np.minimum(1, x / 0.16) * np.minimum(1, (1 - x) / 0.3) * (1 - tremble * (0.5 + 0.5 * np.sin(2 * np.pi * 13 * s)))
        breath = np.convolve(chance.standard_normal(len(s)), np.ones(30) / 30, 'same') * 0.16
        out[int(at * RATE):int(at * RATE) + len(s)] += (voice + breath) * swell
    return np.stack([out, out], 1)


calls, at = [], 0.0
for name, sound, loud in [
    ('warble', wood[int(0.6 * RATE):int(4.75 * RATE)], 0.3), ('trill', wood[int(8.2 * RATE):int(9.6 * RATE)], 0.26),
    ('phrase', wood[int(9.8 * RATE):int(13.2 * RATE)], 0.3), ('ladder', wood[int(24.6 * RATE):int(28.1 * RATE)], 0.3),
    ('two notes', yard[int(0.7 * RATE):int(1.42 * RATE)], 0.26), ('two more', yard[int(1.98 * RATE):int(2.95 * RATE)], 0.26),
    ('owl', owl([(0, 0.85, 392, 0), (3.0, 0.22, 375, 0), (3.35, 1.9, 398, 0.55)]), 0.2), ('owl afar', owl([(0, 0.9, 385, 0)]), 0.13),
]:
    call = sound.copy()
    edge = int(0.05 * RATE)
    call[:edge] *= np.linspace(0, 1, edge)[:, None]
    call[-edge:] *= np.linspace(1, 0, edge)[:, None]
    call = echo(call * loud / np.abs(call).max())
    print(f'birds.mp3: [{at:.2f}, {len(call) / RATE:.2f}] {name}')
    calls.append(np.concatenate([call, np.zeros((int(0.2 * RATE), 2))]))
    at += len(calls[-1]) / RATE
write('birds.mp3', np.concatenate(calls), '64k')


# Tea: a cup filled, its note rising with what is in it; and a cup put back on wood after a sip.
def clink(notes, long, loud):
    s = np.arange(int(long * RATE)) / RATE
    ring = sum(a * np.sin(2 * np.pi * f * s + p) * np.exp(-s / d) for f, a, d, p in notes)
    thud = np.sin(2 * np.pi * 190 * s) * np.exp(-s / 0.022) + 0.5 * chance.standard_normal(len(s)) * np.exp(-s / 0.004)
    return np.stack([ring + 0.7 * thud] * 2, 1) * loud * np.minimum(1, s / 0.0008)[:, None]


CUP = [(2310, 0.5, 0.05, 0), (3870, 0.32, 0.034, 1), (5480, 0.2, 0.022, 2), (1240, 0.35, 0.03, 0.4)]
POT = [(1420, 0.45, 0.028, 0), (2650, 0.3, 0.02, 1), (840, 0.5, 0.03, 0.4)]


def put(sound, part, at):
    a = int(at * RATE)
    part = part[:len(sound) - a]
    sound[a:a + len(part)] += part


pour = np.zeros((int(5.0 * RATE), 2))
s = np.arange(int(1.95 * RATE)) / RATE
env = np.interp(s, [0, 0.12, 1.55, 1.95], [0, 1, 0.8, 0])[:, None]
flow = level(bubbles(1.95, 230, lambda at: 620 + 620 * (at / 1.95) ** 1.6, 0.03), -25) + level(noise(1.95, lambda f: bell(f, 2600, 1.2)), -39)
put(pour, flow * env, 1.55)
put(pour, clink(POT, 0.3, 0.05), 0.02)
put(pour, clink(POT, 0.3, 0.09), 4.55)
sip = np.zeros((int(3.6 * RATE), 2))
s = np.arange(int(0.55 * RATE)) / RATE
draw = noise(0.55, lambda f: bell(f, 2900, 0.7)) * (np.sin(np.pi * s / 0.55) ** 2 * (0.75 + 0.25 * np.sin(2 * np.pi * 27 * s)))[:, None]
put(sip, level(draw, -43), 1.3)
put(sip, clink(CUP, 0.4, 0.1), 3.12)
tea, at = [], 0.0
for name, sound in [('sip', sip), ('pour', pour)]:
    print(f'tea.mp3: [{at:.2f}, {len(sound) / RATE:.2f}] {name}, peak {np.abs(sound).max():.2f}')
    tea.append(np.concatenate([sound, np.zeros((int(0.2 * RATE), 2))]))
    at += len(tea[-1]) / RATE
write('tea.mp3', np.concatenate(tea), '64k')
