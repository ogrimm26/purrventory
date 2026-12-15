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


# ---------------------------------------------------------------- kitten voice
# Additive "source–filter" model: a breathy glottal buzz (harmonics of a moving
# pitch f0) whose harmonics are weighted by a moving vocal-tract envelope
# (formants). A meow is mostly the mouth opening and closing: "m-ee-ow".
# Kittens are small, so pitch ~500–1000 Hz and formants sit high.
def formant_gain(freq, formants):
    g = np.zeros_like(freq)
    for fc, bw, amp in formants:
        g += amp / (1 + ((freq - fc) / (bw / 2)) ** 2)
    return g


def voice(dur, f0_pts, form_pts, amp_pts, breath=0.06, vibrato=0.012, roll=None):
    """f0_pts: [(t, Hz)], form_pts: [(t, [(F, BW, A)...])], amp_pts: [(t, a)], times in 0..1 of dur."""
    t = t_axis(dur)
    k = t / dur
    f0 = np.interp(k, *zip(*f0_pts)) * (1 + vibrato * np.sin(2 * np.pi * 7.5 * t + 0.3) + 0.004 * rng.standard_normal(len(t)).cumsum() / np.sqrt(len(t)))
    phase = 2 * np.pi * np.cumsum(f0) / SR
    # formant tracks: interpolate each (F, BW, A) over time
    ft = np.array([p[0] for p in form_pts])
    fv = np.array([p[1] for p in form_pts])  # (keys, n_formants, 3)
    track = np.stack([np.stack([np.interp(k, ft, fv[:, i, j]) for j in range(3)]) for i in range(fv.shape[1])])
    y = np.zeros(len(t))
    for h in range(1, 18):
        fh = h * f0
        alive = fh < SR / 2 - 500
        g = sum(track[i, 2] / (1 + ((fh - track[i, 0]) / (track[i, 1] / 2)) ** 2) for i in range(track.shape[0]))
        y += alive * g * h ** -0.9 * np.sin(h * phase)
    air = bandpass(rng.standard_normal(len(t)), 3000, 0.9) * breath
    a = np.interp(k, *zip(*amp_pts))
    if roll:  # rolled "rrr" of a trill: fast amplitude flutter
        a = a * (0.55 + 0.45 * np.sin(2 * np.pi * roll * t) ** 2)
    y = (y + air * np.abs(y).mean() * 6) * a
    return lowpass(y, 6500)


M = [(700, 500, 0.4), (1500, 800, 0.15), (3600, 1200, 0.1)]  # nasal "m": mouth closed
EE = [(650, 300, 1.0), (2400, 500, 0.8), (4200, 900, 0.35)]  # "ee/eh"
AH = [(1100, 400, 1.0), (1900, 500, 0.6), (4000, 900, 0.3)]  # "ah": mouth wide open
OW = [(800, 300, 1.0), (1250, 400, 0.5), (3600, 900, 0.15)]  # "ow": lips rounding


def meow(dur, f0_pts, shape, amp_pts=None, **kw):
    amp_pts = amp_pts or [(0, 0), (0.08, 0.5), (0.3, 1), (0.75, 0.85), (1, 0)]
    return voice(dur, f0_pts, shape, amp_pts, **kw)


# tap — a soft paw pat: a muffled thump with a hint of fur
d = 0.06
t = t_axis(d)
thump = np.sin(2 * np.pi * np.geomspace(260, 140, len(t)) * t) * env(len(t), 0.002, curve=7)
fur = lowpass(rng.standard_normal(len(t)), 1800) * env(len(t), 0.001, curve=14) * 0.35
report.append(save("tap", thump + fur, 0.4))

# tick — slider step: a tiny claw "tk" on wood
d = 0.018
t = t_axis(d)
report.append(save("tick", bandpass(rng.standard_normal(len(t)), 2600, 4) * env(len(t), 0.0008, curve=10), 0.2))

# pop — "added": a bright little kitten chirp "mrp!"
report.append(save("pop", meow(0.16, [(0, 640), (0.5, 980), (1, 900)], [(0, M), (0.3, EE), (1, AH)], [(0, 0), (0.15, 0.9), (0.6, 1), (1, 0)]), 0.5))

# chime — "all gone!": a happy two-part mew, rising: "mew-mew!"
m1 = meow(0.2, [(0, 620), (0.6, 860), (1, 820)], [(0, M), (0.35, EE), (1, OW)])
m2 = meow(0.3, [(0, 700), (0.5, 1020), (1, 880)], [(0, M), (0.3, EE), (0.65, AH), (1, OW)])
report.append(save("chime", mix((0, m1), (int(SR * 0.23), m2)), 0.5))

# sad — "threw it out": a long, falling, complaining meeeow
report.append(save("sad", meow(0.75, [(0, 720), (0.25, 760), (0.7, 520), (1, 430)], [(0, M), (0.2, EE), (0.55, AH), (1, OW)], [(0, 0), (0.1, 0.7), (0.4, 1), (0.85, 0.6), (1, 0)], vibrato=0.025), 0.45))

# purr — rumble pitched where phone speakers can play it (~120-500 Hz), breathing in and out
d = 1.3
t = t_axis(d)
noise = bandpass(rng.standard_normal(len(t)), 260, 0.8)
rumble = 0.6 * np.sin(2 * np.pi * 122 * t) + 0.35 * np.sin(2 * np.pi * 244 * t) + 0.15 * np.sin(2 * np.pi * 366 * t)
am = 0.45 + 0.55 * np.sin(2 * np.pi * 24 * t) ** 2
breath_env = np.interp(t / d, [0, 0.1, 0.42, 0.5, 0.58, 0.92, 1], [0, 0.9, 1, 0.55, 0.8, 0.9, 0])  # in, tiny pause, out
report.append(save("purr", lowpass((noise * 0.8 + rumble) * am * breath_env, 1400), 0.45))

# mrrp — a greeting trill: rolled "mrrrp?" rising at the end
report.append(save("mrrp", meow(0.34, [(0, 430), (0.55, 560), (1, 820)], [(0, M), (0.25, OW), (1, EE)], [(0, 0), (0.1, 0.8), (0.8, 1), (1, 0)], roll=26, vibrato=0.0), 0.5))

# whoosh — a tail swish: soft band of noise sliding up then away
d = 0.2
t = t_axis(d)
n = rng.standard_normal(len(t))
k = t / d
y = (1 - k) * bandpass(n, 600, 1.0) + k * bandpass(n, 1800, 1.0)
report.append(save("whoosh", lowpass(y, 3000) * np.sin(np.pi * k) ** 2, 0.22))

print("\n".join(report))
