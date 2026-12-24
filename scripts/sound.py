"""Makes public/sound from recordings that are free of rights (CC0).

    python3 scripts/sound.py <folder>

The folder holds what public/sound/README.txt names, unpacked:
    rain/3.ogg  fire/fire.wav  fire/fire-1.wav  clock/ticking_clock.wav
    flips/book_flip.*.ogg  kenney/bookPlace*.ogg  kenney/bookFlip3.ogg
Needs ffmpeg and numpy. src/sound.ts knows how long the loops are and where each
sound of pages.mp3 begins; this prints both.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

SRC = Path(sys.argv[1])
OUT = Path(__file__).parent.parent / 'public/sound'
RATE = 44100
LEAD = 0.2  # a loop is played from here on, clear of what encoders add at the ends


def read(name, channels=1, tone='anull'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', SRC / name, '-af', tone, '-ac', str(channels), '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels).astype(float)


def write(name, sound, rate):
    raw = np.clip(sound, -1, 1).astype(np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', str(raw.shape[1]), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, OUT / name], input=raw.tobytes(), check=True)


def level(sound, db):
    return sound * 10 ** (db / 20) / np.sqrt((sound ** 2).mean())


def endless(sound, seconds=0.6):
    """Fade the end into the beginning, so that it can go round without a seam."""
    n = int(seconds * RATE)
    t = np.linspace(0, np.pi / 2, n)[:, None]
    body = sound[:-n].copy()
    body[:n] = body[:n] * np.sin(t) + sound[-n:] * np.cos(t)
    return body


def loop(name, body, rate):
    print(f'{name}: {len(body) / RATE:.4f} s')
    write(name, np.concatenate([body, body[:int(RATE * (LEAD + 0.3))]]), rate)


chance = np.random.default_rng(7)

loop('rain.mp3', level(endless(read('rain/3.ogg', 2, 'highpass=f=90')), -25), '80k')

# One recording has the glow of the fire, the other its crackle, which is strewn over the first.
fire = level(endless(read('fire/fire.wav', 1, 'highpass=f=55,highshelf=f=1500:g=9')), -29)
crackle = read('fire/fire-1.wav', 1, 'highpass=f=700')
crackle *= 0.3 / np.abs(crackle).max()
at = 0.0
while at < len(fire) / RATE - 0.5:
    a = int(chance.uniform(0, len(crackle) - 0.7 * RATE))
    n = int(chance.uniform(0.25, 0.7) * RATE)
    piece = crackle[a:a + n] * np.hanning(n)[:, None] ** 0.25 * chance.uniform(0.25, 1)
    np.add.at(fire, (int(at * RATE) + np.arange(n)) % len(fire), piece)
    at += chance.exponential(1.1) + 0.15
loop('fire.mp3', np.tanh(fire / 0.3) * 0.3, '64k')  # no snap may startle

# Eight ticks, a second apart; between them there is only the hum of the room it was recorded in.
clock = read('clock/ticking_clock.wav', 1, 'highpass=f=650:p=2')
loud = np.convolve(np.abs(clock[:, 0]), np.ones(400) / 400, 'same')
gate = np.convolve((loud > 0.06 * loud.max()).astype(float), np.ones(3000) / 3000, 'same')
clock *= np.clip(gate * 2.5, 0, 1)[:, None]
loop('clock.mp3', clock * 0.3 / np.abs(clock).max(), '48k')

pages = []
length = 0.0
for name, tone, peak in [
    *((f'flips/book_flip.{i}.ogg', 'highpass=f=80', 0.4) for i in (2, 3, 7, 9)),
    *((f'kenney/bookPlace{i}.ogg', 'lowpass=f=5000', 0.35) for i in (1, 2)),
    ('kenney/bookFlip3.ogg', 'highpass=f=80', 0.3),
]:
    sound = read(name, 1, tone)
    sound *= peak / np.abs(sound).max()
    n = int(0.012 * RATE)
    sound[-n:] *= np.linspace(1, 0, n)[:, None]
    print(f'pages.mp3: {name} [{length:.2f}, {len(sound) / RATE + 0.1:.2f}]')
    whole = np.ceil((len(sound) / RATE + 0.25) * 10) / 10
    pages.append(np.pad(sound, ((int(0.05 * RATE), int(round((whole - 0.05) * RATE)) - len(sound)), (0, 0))))
    length += whole
write('pages.mp3', np.concatenate(pages), '64k')
