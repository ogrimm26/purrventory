"""Synthesise Purrventory's sound effects (original, no samples) into assets/sfx/*.wav.

Usage: python3 scripts/make_sfx.py      (needs numpy)
One small warm world: felt, paws, wood, jars and two cats. All sounds are short,
soft, mono 16-bit, and the same bytes on every run. Loudness is baked in, since
iPhone browsers ignore volume: every file is meant to be played at volume 1.
"""
import os
import wave
import zlib

import numpy as np

SR = 44100  # everything is made at this rate, then saved at the lowest one that loses nothing
OUT = "assets/sfx"
A4, D5 = 440.0, 587.33  # the two felt notes; everything tuned sits near them
rng = np.random.default_rng(7)


def t_axis(dur):
    return np.arange(int(SR * dur)) / SR


# ---------------------------------------------------------------- filters
def biquad(b, a, x):
    """One second-order filter, sample by sample."""
    b0, b1, b2 = (float(v) for v in b)
    a0, a1, a2 = (float(v) for v in a)
    y, z1, z2 = [0.0] * len(x), 0.0, 0.0
    for i, v in enumerate(x.tolist()):
        o = (b0 * v + z1) / a0
        z1 = b1 * v - a1 * o + z2
        z2 = b2 * v - a2 * o
        y[i] = o
    return np.array(y)


def rbj(kind, x, f, q):
    w = 2 * np.pi * f / SR
    s, c = np.sin(w) / (2 * q), np.cos(w)
    b = {"band": (s, 0, -s), "low": ((1 - c) / 2, 1 - c, (1 - c) / 2), "high": ((1 + c) / 2, -1 - c, (1 + c) / 2)}[kind]
    return biquad(b, (1 + s, -2 * c, 1 - s), x)


def bandpass(x, f, q):
    return rbj("band", x, f, q)


def lowpass(x, f, q=0.7):
    return rbj("low", x, f, q)


def highpass(x, f, q=0.7):
    return rbj("high", x, f, q)


# ---------------------------------------------------------------- building blocks
def noise(n):
    return rng.standard_normal(n)


def attack(n, ms):
    """Rounded start: felt and fur never arrive all at once."""
    a = max(2, int(SR * ms / 1000))
    e = np.ones(n)
    e[:a] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a + 1)[1:])
    return e


def line(k, pts, smooth=0):
    """Through the points [(0..1, value)], corners rounded over `smooth` seconds."""
    y = np.interp(k, *zip(*pts))
    n = int(SR * smooth) // 2 * 2 + 1
    if n > 1:
        w = np.hanning(n + 2)[1:-1]
        y = np.convolve(np.pad(y, n // 2, "edge"), w / w.sum(), "valid")
    return y


def drift(n, hz, depth):
    """Slow aimless wander: what keeps a voice or a cloth from sounding like a machine."""
    m = int(n / SR * hz) + 3
    return depth * np.interp(np.linspace(0, m - 1, n), np.arange(m), rng.uniform(-1, 1, m))


def struck(dur, modes, soft=1.5, thud=0.0, thud_f=500):
    """Something set down: its modes [(Hz, level, decay s)] ring out over a muffled bump."""
    t = t_axis(dur)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in modes)
    if thud:
        x = x + thud * lowpass(noise(len(t)), thud_f) * np.exp(-t / 0.012) * 4
    return x * attack(len(t), soft)


def felt(freq, dur, decay=0.09, bump=0.12):
    """A note on felt-covered wood: nearly a pure tone, with the hammer's little bump."""
    return struck(dur, [(freq, 1, decay), (freq * 2.01, 0.2, decay * 0.5), (freq * 3.03, 0.05, decay * 0.25)], 5, bump, 900)


def mix(*parts):
    """[(seconds, sound)] laid over each other."""
    n = max(int(SR * at) + len(p) for at, p in parts)
    y = np.zeros(n)
    for at, p in parts:
        i = int(SR * at)
        y[i : i + len(p)] += p
    return y


def kitchen(x, wet=1.0):
    """The same small room round every sound: three soft early echoes off wood."""
    y = x.copy()
    dull = lowpass(x, 1600) * wet
    for ms, a in ((7.3, 0.16), (12.1, -0.11), (19.7, 0.08)):
        i = int(SR * ms / 1000)
        y[i:] += a * dull[:-i]
    return y


# ---------------------------------------------------------------- loudness and files
def k_weighted(x):
    """ITU-R BS.1770 K-weighting: hears the way ears do."""
    k = np.tan(np.pi * 1681.974450955533 / SR)
    vh, q = 10 ** (3.999843853973347 / 20), 0.7071752369554196
    vb = vh**0.4996667741545416
    x = biquad((vh + vb * k / q + k * k, 2 * (k * k - vh), vh - vb * k / q + k * k), (1 + k / q + k * k, 2 * (k * k - 1), 1 - k / q + k * k), x)
    k, q = np.tan(np.pi * 38.13547087602444 / SR), 0.5003270373238773
    a0 = 1 + k / q + k * k
    return biquad((1, -2, 1), (1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0), x)


def phone(x):
    """A phone's speaker: next to nothing below 300 Hz."""
    return highpass(highpass(x, 300, 0.541), 300, 1.307)


def loudness(x):
    """Loudest 125 ms, in LUFS. Anything shorter counts as quieter, as it does to the ear."""
    n = int(SR * 0.125)
    c = np.concatenate([np.zeros(n + 1), np.cumsum(k_weighted(np.pad(x, (0, n))) ** 2)])
    return -0.691 + 10 * np.log10((c[n:] - c[:-n]).max() / n)


def resample(x, rate):
    pad = 4410
    n = (len(x) + 2 * pad) // 4410 * 4410 + 4410
    y = np.pad(x, (pad, n - pad - len(x)))
    m = n * rate // SR
    y = np.fft.irfft(np.fft.rfft(y)[: m // 2 + 1], m) * rate / SR
    i = pad * rate // SR
    return y[i : i + len(x) * rate // SR]


def save(name, x, loud, rate=22050, fade=0.012):
    """loud: LUFS, halfway between what good headphones and a phone's speaker give."""
    x = highpass(x, 140)
    x = x * 10 ** ((loud - (loudness(x) + loudness(phone(x))) / 2) / 20)
    x = resample(x, rate)
    f = int(rate * fade)
    x[-f:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, f))
    x[:8] *= np.linspace(0, 1, 8)
    peak = 20 * np.log10(np.max(np.abs(x)))
    assert peak <= -6, f"{name} peaks at {peak:.1f} dB"
    pcm = np.round(x * 32767).astype("<i2")
    os.makedirs(OUT, exist_ok=True)
    with wave.open(f"{OUT}/{name}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm.tobytes())
    print(f"{name}: {len(x) / rate * 1000:.0f} ms, {loud} LUFS, peak {peak:.1f} dB")


def begin(name):
    """Each sound has its own dice, so changing one never changes another."""
    global rng
    rng = np.random.default_rng(zlib.crc32(name.encode()))


# ---------------------------------------------------------------- cat voices
# "Source-filter" model: a buzz (harmonics of a moving pitch f0) and a little
# breath, both coloured by a moving mouth (formants). A meow is mostly the mouth
# opening and closing: "m-ee-ow". The louder a cat calls, the brighter the buzz.
# Mouth shapes are [(Hz, width, level)]. Real cats have a strong band at 3 to 5 kHz;
# it is kept low here, because that is the part that tires ears.
M = [(480, 240, 0.5), (1250, 500, 0.10), (2300, 800, 0.03)]  # lips shut: hummed through the nose
EE = [(820, 320, 0.8), (2150, 420, 0.75), (3700, 800, 0.24)]  # small smile
AH = [(1180, 420, 1.0), (1950, 460, 0.8), (3500, 800, 0.17)]  # mouth open
OW = [(800, 320, 0.95), (1300, 420, 0.5), (2800, 800, 0.08)]  # lips rounding


def voice(dur, pitch, mouth, amp, size=1.0, breath=0.05, roll=None):
    """pitch [(t, Hz)], mouth [(t, shape)], amp [(t, level)], t in 0..1 of dur.
    size: a bigger cat has a longer throat, so lower formants. roll: (Hz, depth, end) of a trill's "rrr"."""
    t = t_axis(dur)
    n, k = len(t), t / dur
    a = line(k, amp, 0.012) * (1 + drift(n, 45, 0.06))
    f0 = line(k, pitch, 0.05) * (1 + drift(n, 12, 0.012) + drift(n, 90, 0.004))
    if roll:
        # a cat rolls its r in the throat: each flutter dips the pitch as well as the level
        hz, depth, until = roll
        beat = (0.5 - 0.5 * np.cos(2 * np.pi * np.cumsum(hz * (1 + drift(n, 8, 0.1))) / SR)) ** 1.5
        d = depth * np.clip((until - k) / 0.15, 0, 1)
        a = a * (1 - d * beat)
        f0 = f0 * (1 - 0.07 * d * beat)
    phase = 2 * np.pi * np.cumsum(f0) / SR
    keys = [p for p, _ in mouth]
    shape = np.array([s for _, s in mouth])  # (keys, formants, 3)
    track = [[line(k, list(zip(keys, shape[:, i, j])), 0.03) for j in range(3)] for i in range(3)]
    effort = np.clip(a, 0, 1)
    y = np.zeros(n)
    for h in range(1, 24):
        f = h * f0
        gain = sum(lv / np.sqrt(1 + ((f - fc / size) / (bw / 2)) ** 2) ** 1.3 for fc, bw, lv in track)
        y += np.clip((9000 - f) / 1500, 0, 1) * gain * h ** -(1.5 - 0.7 * effort) * np.sin(h * phase + 0.35 * h * h)
    air = np.zeros(n)
    raw = noise(n)
    for i in range(2):
        for j, at in enumerate(keys):
            near = np.interp(k, keys, np.eye(len(keys))[j])  # how much this mouth shape counts now
            air += near * shape[j, i, 2] * bandpass(raw, shape[j, i, 0] / size, 2.5)
    air = lowpass(air, 4500) * (1 + 0.6 * np.sin(phase))  # breath comes in puffs, in step with the buzz
    return (y + air * breath * 6) * a


# ================================================================ the sounds
# tap — a soft paw pad on wood: a rounded bump and the board's two dull notes
begin("tap")
save("tap", struck(0.066, [(360, 1, 0.011), (560, 0.55, 0.008), (905, 0.2, 0.005)], 1.8, 0.3, 700), -33, 32000)

# tick — a choice, a slider step: one toe on the same board
begin("tick")
save("tick", struck(0.032, [(820, 1, 0.005), (1290, 0.45, 0.0035)], 1.0, 0.12, 1500), -39, 32000, 0.008)

# save — two felt notes going up a fourth
begin("save")
save("save", kitchen(mix((0, felt(A4, 0.2, 0.05)), (0.075, felt(D5, 0.143, 0.055)))), -28, fade=0.03)

# undo — the same two notes going back down, each breathing in instead of being struck
begin("undo")


def swell(freq, dur):
    k = t_axis(dur) / dur
    body = line(k, [(0, 0.12), (0.62, 1), (1, 0)], 0.03)
    return felt(freq, dur, 9, 0) * body


save("undo", kitchen(mix((0, swell(D5, 0.13)), (0.1, 0.9 * swell(A4, 0.145)))), -28)

# basket — ticked off the list: one round marimba plip. The bar's overtone (4x) is brief and faint,
# so the player can raise the pitch step by step without it turning sharp
begin("basket")
save("basket", kitchen(struck(0.255, [(D5, 1, 0.062), (D5 * 3.93, 0.09, 0.012), (D5 * 2.0, 0.05, 0.04)], 2.2, 0.16, 800)), -27, 32000)


def jar(dur=0.2, pitch=1.0):
    """A full jar meeting a shelf: mostly wood, with the food keeping the glass from ringing."""
    wood = [(330, 1, 0.03), (515, 0.8, 0.024), (780, 0.35, 0.014)]
    glass = [(1140 * pitch, 0.24, 0.035), (1790 * pitch, 0.12, 0.022), (2390 * pitch, 0.04, 0.012)]
    return struck(dur, wood + glass, 2.5, 0.2, 700)


def lid(level):
    return level * struck(0.07, [(980, 1, 0.016), (1530, 0.45, 0.012), (2260, 0.1, 0.006)], 1.5, 0.1, 1400)


# add — a jar set down on the shelf, then its lid settles in three quicker, quieter touches
begin("add")
save("add", kitchen(mix((0, jar(0.33)), (0.118, lid(0.85)), (0.183, lid(0.55)), (0.226, lid(0.34)))), -25, 32000)

# open — a sheet slides up: a cloth drawn over a table edge
begin("open")
t = t_axis(0.175)
k = t / t[-1]
weave = 0.7 + drift(len(t), 70, 0.3)
cloth = (1 - k) * bandpass(noise(len(t)), 480, 1) + k * bandpass(noise(len(t)), 1300, 1)
save("open", lowpass(cloth, 1900) * weave * line(k, [(0, 0.15), (0.4, 1), (1, 0)], 0.03), -34)

# error — two low muted knocks, the second lower: a "no" with a cushion on it
begin("error")


def knock(f):
    return struck(0.125, [(f, 1, 0.03), (f * 1.52, 0.5, 0.02), (f * 2.4, 0.16, 0.01)], 3, 0.3, 600)


save("error", kitchen(mix((0, knock(392)), (0.13, 1.2 * knock(330)))), -25)

# away — the whole shop put away: jar, tin, box, jar, then the cat hums about it
begin("away")
tin = struck(0.12, [(430, 0.8, 0.02), (690, 0.6, 0.02), (1320, 0.22, 0.018)], 1.4, 0.3, 800)
box = struck(0.12, [(300, 1, 0.016), (460, 0.6, 0.012), (700, 0.2, 0.008)], 2.5, 0.8, 900)
hum = voice(0.56, [(0, 400), (0.3, 500), (0.6, 520), (1, 410)], [(0, M), (0.45, OW), (1, M)], [(0, 0), (0.12, 0.6), (0.5, 0.9), (0.8, 0.5), (1, 0)], 1.05, 0.05, (25, 0.45, 0.6))
hum *= 0.7 / np.abs(hum).max()
save("away", kitchen(mix((0, 0.9 * jar()), (0.125, 0.95 * tin), (0.235, 0.85 * box), (0.36, 0.85 * jar(pitch=1.12)), (0.52, hum))), -23)

# finish — all eaten: a happy "me-ew!", the second half higher
begin("finish")
save(
    "finish",
    kitchen(
        voice(
            0.5,
            [(0, 560), (0.2, 720), (0.36, 660), (0.62, 930), (0.8, 860), (1, 640)],
            [(0, M), (0.08, M), (0.18, EE), (0.27, EE), (0.36, OW), (0.42, OW), (0.53, EE), (0.72, AH), (1, OW)],
            [(0, 0.05), (0.03, 0.35), (0.1, 0.45), (0.16, 0.85), (0.27, 0.75), (0.36, 0.3), (0.43, 0.4), (0.51, 1), (0.75, 0.85), (1, 0)],
        )
    ),
    -24,
)

# toss — thrown out: paper crumples, then a small low "mrow" that has seen worse
begin("toss")
n = int(SR * 0.27)
crumple = np.zeros(n)
for i in np.sort(rng.integers(0, n - 900, 90)):  # many tiny creases, thinning out
    m = int(rng.integers(150, 800))
    crumple[i : i + m] += rng.uniform(0.2, 1) * (1 - 0.75 * i / n) * noise(m) * np.exp(-np.arange(m) / (m / 5))
crumple[:900] += 0.7 * noise(900) * np.exp(-np.arange(900) / 250)
paper = 0.6 * bandpass(crumple, 1500, 0.8) + 0.9 * bandpass(crumple, 700, 0.9)
paper = lowpass(paper, 2300)
mrow = voice(0.45, [(0, 390), (0.3, 445), (0.65, 385), (1, 310)], [(0, M), (0.4, OW), (0.6, OW), (1, M)], [(0, 0), (0.1, 0.5), (0.4, 0.9), (0.75, 0.5), (1, 0)], 1.12, 0.06, (24, 0.4, 0.4))
save("toss", kitchen(mix((0, 1.35 * paper / np.abs(paper).max()), (0.24, mrow / np.abs(mrow).max()))), -24)

# hello — two cats greet: a bigger one low, a smaller one answers higher
begin("hello")
low = voice(0.35, [(0, 400), (0.45, 470), (1, 640)], [(0, M), (0.5, OW), (0.85, EE), (1, OW)], [(0, 0.05), (0.05, 0.7), (0.75, 0.9), (1, 0)], 1.15, 0.05, (25, 0.55, 0.7))
high = voice(0.38, [(0, 590), (0.4, 700), (0.8, 930), (1, 850)], [(0, M), (0.45, EE), (0.8, EE), (1, OW)], [(0, 0.05), (0.05, 0.65), (0.7, 0.9), (1, 0)], 0.95, 0.05, (28, 0.5, 0.55))
save("hello", kitchen(mix((0, low / np.abs(low).max()), (0.46, 0.9 * high / np.abs(high).max()))), -21)

# mrrp1..3 — three trills: a question, a "here I am", and a sleepy one
begin("mrrp1")
save("mrrp1", kitchen(voice(0.34, [(0, 440), (0.5, 540), (1, 800)], [(0, M), (0.4, OW), (0.75, EE), (1, EE)], [(0, 0.05), (0.05, 0.75), (0.5, 0.75), (0.7, 0.9), (1, 0)], 1, 0.05, (26, 0.6, 0.75))), -21)
begin("mrrp2")
save("mrrp2", kitchen(voice(0.27, [(0, 520), (0.45, 690), (0.7, 700), (1, 560)], [(0, M), (0.5, EE), (1, OW)], [(0, 0.05), (0.06, 0.75), (0.6, 0.9), (1, 0)], 1, 0.05, (30, 0.55, 0.6))), -21)
begin("mrrp3")
save("mrrp3", kitchen(voice(0.37, [(0, 470), (0.35, 510), (1, 400)], [(0, M), (0.45, OW), (1, M)], [(0, 0.05), (0.06, 0.7), (0.45, 0.9), (0.75, 0.6), (1, 0)], 1.05, 0.06, (23, 0.6, 0.9))), -22)

# meow — sound turned on: one proper kitten "m-ee-ow"
begin("meow")
save("meow", kitchen(voice(0.54, [(0, 600), (0.25, 820), (0.5, 850), (1, 580)], [(0, M), (0.1, M), (0.22, EE), (0.5, AH), (1, OW)], [(0, 0.05), (0.03, 0.35), (0.11, 0.45), (0.2, 0.95), (0.62, 0.9), (1, 0)], 0.95, 0.06)), -21)

# purr — about 25 soft throat pulses a second, each one shaking the chest; out, in, and out again.
# The chest itself is too low for a phone, so the pulses are tuned to what a phone can play (300 to 900 Hz)
begin("purr")
d = 2.1
n = int(SR * d)
beats = np.zeros(n)
i = 60.0
while i < n - 1:
    inhale = 0.8 < i / SR < 1.36
    beats[int(i)] = (0.78 if inhale else 1.0) * rng.uniform(0.8, 1.15)
    i += SR / (23.5 if inhale else 26) * rng.uniform(0.965, 1.035)
grain_t = t_axis(0.09)
grain = sum(a * np.sin(2 * np.pi * f * grain_t) * np.exp(-grain_t / q) for f, a, q in ((190, 0.7, 0.02), (345, 1, 0.017), (520, 0.65, 0.014), (810, 0.3, 0.009)))
grain *= attack(len(grain), 9)
size = 1 << 18
chest = np.fft.irfft(np.fft.rfft(beats, size) * np.fft.rfft(grain, size), size)[:n]
flutter = np.fft.irfft(np.fft.rfft(beats, size) * np.fft.rfft(np.exp(-grain_t / 0.018) * attack(len(grain), 10), size), size)[:n]
fur = lowpass(bandpass(noise(n), 620, 0.6), 1500)
breath = line(t_axis(d) / d, [(0, 0.35), (0.09, 1), (0.32, 0.85), (0.385, 0.25), (0.44, 0.75), (0.6, 0.7), (0.65, 0.22), (0.71, 0.8), (0.8, 0.6), (1, 0)], 0.05)
save("purr", (chest + 1.6 * fur * (0.2 + flutter)) * breath, -24)
