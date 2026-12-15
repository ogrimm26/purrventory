"""Synthesise Purrventory's sound effects (original, no samples) into assets/sfx/*.wav.

Usage: python3 scripts/make_sfx.py      (needs numpy + scipy)
All sounds are short, soft and mono 22.05 kHz 16-bit, so they stay tiny.
"""
import os
import wave

import numpy as np
from scipy.signal import lfilter

SR = 22050
OUT = "assets/sfx"
rng = np.random.default_rng(7)


def t_axis(dur):
    return np.arange(int(SR * dur)) / SR


def env(n, attack=0.004, release=None, curve=6.0):
    """Fast attack, exponential decay."""
    a = max(1, int(SR * attack))
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a)
    k = np.linspace(0, 1, n - a)
    e[a:] = np.exp(-curve * k)
    if release:
        r = int(SR * release)
        e[-r:] *= np.linspace(1, 0, r)
    return e


def sweep(f0, f1, dur, shape="exp"):
    n = int(SR * dur)
    f = np.geomspace(f0, f1, n) if shape == "exp" else np.linspace(f0, f1, n)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def bandpass(x, f, q):
    w = 2 * np.pi * f / SR
    alpha = np.sin(w) / (2 * q)
    b = np.array([alpha, 0, -alpha])
    a = np.array([1 + alpha, -2 * np.cos(w), 1 - alpha])
    return lfilter(b / a[0], a / a[0], x)


def lowpass(x, f, q=0.7):
    w = 2 * np.pi * f / SR
    alpha = np.sin(w) / (2 * q)
    c = np.cos(w)
    b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2])
    a = np.array([1 + alpha, -2 * c, 1 - alpha])
    return lfilter(b / a[0], a / a[0], x)


def note(freq, dur, harmonics=((1, 1.0), (4, 0.25), (10, 0.05)), curve=7.0):
    t = t_axis(dur)
    x = sum(a * np.sin(2 * np.pi * freq * h * t) * np.exp(-curve * (1 + h * 0.3) * t / dur) for h, a in harmonics)
    return x * env(len(t), 0.003, curve=0.5)


def mix(*parts):
    n = max(off + len(p) for off, p in parts)
    y = np.zeros(n)
    for off, p in parts:
        y[off : off + len(p)] += p
    return y


def save(name, x, peak=0.55):
    x = x - np.mean(x)
    fade = min(len(x), int(SR * 0.004))
    x[-fade:] *= np.linspace(1, 0, fade)
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    pcm = (x * 32767).astype("<i2")
    os.makedirs(OUT, exist_ok=True)
    with wave.open(f"{OUT}/{name}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    return f"{name}: {len(x) / SR * 1000:.0f} ms"


report = []

# tap — a soft "bop"
d = 0.05
report.append(save("tap", sweep(950, 620, d) * env(int(SR * d), 0.002, curve=5) + 0.25 * sweep(1900, 1240, d) * env(int(SR * d), 0.002, curve=9), 0.35))

# tick — slider step
d = 0.022
report.append(save("tick", sweep(1700, 1500, d, "lin") * env(int(SR * d), 0.001, curve=9), 0.22))

# pop — bubble for "added"
d = 0.09
pop = sweep(320, 1300, d) * env(int(SR * d), 0.002, curve=4)
sparkle = note(2093, 0.18, ((1, 1.0), (2, 0.2)), curve=6) * 0.35
report.append(save("pop", mix((0, pop), (int(SR * 0.05), sparkle)), 0.5))

# chime — "all gone!" marimba arpeggio G5 B5 D6 G6
notes = [784, 988, 1175, 1568]
parts = [(int(SR * 0.085 * i), note(f, 0.42 if i == 3 else 0.28)) for i, f in enumerate(notes)]
report.append(save("chime", mix(*parts), 0.5))

# sad — soft descending "wah wah" (triangle wave, gentle vibrato)
def tri(freq_curve):
    ph = np.cumsum(freq_curve) / SR
    return 2 * np.abs(2 * (ph % 1) - 1) - 1

def wah(f0, f1, dur):
    t = t_axis(dur)
    f = np.linspace(f0, f1, len(t)) * (1 + 0.012 * np.sin(2 * np.pi * 6 * t))
    return lowpass(tri(f), 1800) * env(len(t), 0.03, curve=2.2)

report.append(save("sad", mix((0, wah(523, 494, 0.22)), (int(SR * 0.24), wah(440, 370, 0.42))), 0.4))

# purr — rumble pitched where phone speakers can play it (~120-500 Hz), modulated at ~25 Hz
d = 1.0
t = t_axis(d)
noise = bandpass(rng.standard_normal(len(t)), 260, 0.8)
rumble = 0.6 * np.sin(2 * np.pi * 122 * t) + 0.35 * np.sin(2 * np.pi * 244 * t) + 0.15 * np.sin(2 * np.pi * 366 * t)
am = 0.45 + 0.55 * np.sin(2 * np.pi * 25 * t) ** 2
breath = np.sin(np.pi * t / d) ** 0.8
report.append(save("purr", (noise * 0.8 + rumble) * am * breath, 0.5))

# mrrp — a little cat chirp: a sawtooth "voice" with a rising-then-settling pitch, through fixed formants
d = 0.34
t = t_axis(d)
contour = np.interp(t, [0, 0.08, 0.2, d], [430, 760, 650, 560]) * (1 + 0.02 * np.sin(2 * np.pi * 9 * t))
pulses = (np.cumsum(contour) / SR % 1) * 2 - 1
voice = 0.9 * bandpass(pulses, 900, 3) + 0.55 * bandpass(pulses, 1900, 5) + 0.2 * bandpass(pulses, 3200, 5)
amp = np.interp(t, [0, 0.03, 0.22, d], [0, 1, 0.8, 0])
breathy = bandpass(rng.standard_normal(len(t)), 2400, 1.2) * 0.05
report.append(save("mrrp", (voice + breathy) * amp, 0.5))

# whoosh — a sheet sliding up: low-band noise crossfading into high-band noise
d = 0.16
t = t_axis(d)
n = rng.standard_normal(len(t))
k = t / d
y = (1 - k) * bandpass(n, 700, 1.2) + k * bandpass(n, 2400, 1.2)
report.append(save("whoosh", y * np.sin(np.pi * k) ** 1.5, 0.3))

print("\n".join(report))
