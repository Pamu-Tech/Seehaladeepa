"""Makes the two test sounds: a forest background and a wordless stand-in for the guide's voice.

Usage: python build_audio.py OUT_DIR   (needs numpy and ffmpeg)
No recording is used. The voice track carries no words: real Sinhala speech waits for a reviewed script.
"""
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

R = 32000
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(3)


def save(name, x, rate):
    x = np.atleast_2d(x.T).T
    raw = out / f"{name}.wav"
    with wave.open(str(raw), "wb") as w:
        w.setnchannels(x.shape[1])
        w.setsampwidth(2)
        w.setframerate(R)
        w.writeframes((np.clip(x, -1, 1) * 32000).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-c:a", "aac", "-b:a", rate, "-movflags", "+faststart", out / f"{name}.m4a"], check=True)
    raw.unlink()


def band(n, lo, hi):
    f = np.fft.rfft(rng.normal(size=n))
    k = np.fft.rfftfreq(n, 1 / R)
    f[(k < lo) | (k > hi)] = 0
    x = np.fft.irfft(f, n)
    return x / np.abs(x).max()


N = 24 * R
t = np.arange(N) / R
turn = 2 * np.pi * t / 24  # whole cycles in 24 s, so the loop has no seam
bed = np.stack([band(N, 120, 900) * 0.10 * (1 + 0.4 * np.sin(turn * 2 + p)) for p in (0, 1.3)], 1)
bed += np.stack([band(N, 4200, 6800) * 0.05 * (0.6 + 0.4 * np.sin(turn * 144 + p)) * (0.6 + 0.4 * np.sin(turn * 3 + p)) for p in (0, 2)], 1)
for _ in range(16):
    at, length, base, pan = rng.uniform(0, 22), rng.uniform(0.12, 0.3), rng.uniform(1500, 3200), rng.uniform(0.15, 0.85)
    for k in range(rng.integers(2, 5)):
        s = int((at + k * length * 1.4) * R)
        m = int(length * R)
        if s + m > N:
            break
        u = np.arange(m) / m
        call = np.sin(2 * np.pi * np.cumsum(base * (1 + 0.25 * np.sin(np.pi * u))) / R) * np.sin(np.pi * u) ** 2 * 0.06
        bed[s : s + m] += call[:, None] * [1 - pan, pan]
save("forest", bed, "64k")

M = 14 * R
v = np.zeros(M)
for a, b in ((0.2, 3.6), (4.2, 9.2), (9.8, 13.6)):
    s = a
    while s < b:
        d = rng.uniform(0.11, 0.24)
        m = int(d * R)
        i = int(s * R)
        u = np.arange(m) / m
        f0 = 118 * rng.uniform(0.92, 1.12)
        v[i : i + m] += sum(np.sin(2 * np.pi * f0 * h * np.arange(m) / R) / h**1.4 for h in range(1, 7)) * np.sin(np.pi * u) * 0.16
        s += d + rng.uniform(0.01, 0.06)
save("guide-placeholder", v, "48k")
