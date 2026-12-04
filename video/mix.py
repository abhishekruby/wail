"""Builds the HUSH video soundtrack: synthesized bed + real ggwave scream + AI voice-over.

All sound is made here or by the game's own modem (no third-party music).
Output: soundtrack.wav (48 kHz stereo). Timings match comp.html scenes.
"""
import subprocess, json
import numpy as np

SR = 48000
DUR = 179.0
N = int(SR * DUR)
mix = np.zeros(N, dtype=np.float64)
rng = np.random.default_rng(7)


def add(sig, t, gain=1.0):
    i = int(t * SR)
    j = min(N, i + len(sig))
    if i < N:
        mix[i:j] += sig[: j - i] * gain


def env(n, a=0.01, r=0.2):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return e


def load_mp3(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


# --- drone bed: two low sines with slow beating + filtered noise breath ---
t = np.arange(N) / SR
bed = 0.5 * np.sin(2 * np.pi * 55 * t) + 0.35 * np.sin(2 * np.pi * 82.6 * t + np.sin(2 * np.pi * .07 * t))
bed += 0.25 * np.sin(2 * np.pi * 110.3 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * .05 * t))
noise = rng.standard_normal(N)
k = int(SR * .004); noise = np.convolve(noise, np.ones(k) / k, mode='same')  # crude low-pass
bed += 0.6 * noise * (0.5 + 0.5 * np.sin(2 * np.pi * .11 * t))
level = np.full(N, 0.035)
def ramp(a, b, v0, v1):
    i, j = int(a * SR), int(b * SR); level[i:j] = np.linspace(v0, v1, j - i)
ramp(0, 3.4, 0.0, 0.0)            # silence under the opening scream
ramp(3.4, 6, 0.0, 0.035)
ramp(28.5, 31, 0.035, 0.07)       # swell for the title
ramp(31, 34, 0.07, 0.035)
ramp(117.4, 120.0, 0.035, 0.0)    # drop out for the reveal
ramp(120.0, 124.0, 0.0, 0.035)
ramp(174.0, 179.0, 0.035, 0.0)
mix += bed * level

# --- real ggwave modem scream (the game's own engine) ---
scream = np.fromfile('sfx_scream.f32', dtype=np.float32).astype(np.float64)
scream = scream / (np.abs(scream).max() + 1e-9)
chirp = np.fromfile('sfx_chirp.f32', dtype=np.float32).astype(np.float64)
chirp = chirp / (np.abs(chirp).max() + 1e-9)
add(scream * env(len(scream), .02, .3), 0.15, 0.55)      # hook
add(scream * env(len(scream), .05, .4), 88.8, 0.22)      # the hush (under the VO)
for i in range(5):                                       # joining chirps as candles light
    add(chirp[: int(SR * .6)] * env(int(SR * .6), .01, .2), 44.0 + 2.2 + i * 1.4, 0.12)

# --- seal taps and crack ---
def knock(f=170, d=.18):
    n = int(SR * d); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * tt) * np.exp(-tt * 28) + 0.4 * rng.standard_normal(n) * np.exp(-tt * 90))
for i, tt0 in enumerate([58.5, 59.25, 60.0]):
    add(knock(190 + i * 15), tt0, 0.5)
crack = rng.standard_normal(int(SR * .35)) * np.exp(-np.arange(int(SR * .35)) / SR * 18)
add(crack, 61.5, 0.25)

# --- heartbeat before the reveal, then a sting ---
def thump():
    n = int(SR * .25); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * (60 - 25 * tt) * tt) * np.exp(-tt * 16)
bt = 117.6
for i in range(6):
    add(thump(), bt, 0.9); add(thump(), bt + .22, 0.6)
    bt += 0.62 - i * 0.05
n = int(SR * 2.4); tt = np.arange(n) / SR
sting = (np.sin(2 * np.pi * 73.4 * tt) + .6 * np.sin(2 * np.pi * 77.8 * tt) + .4 * np.sin(2 * np.pi * 146.8 * tt)) * np.exp(-tt * 1.6)
add(sting * env(n, .005, .5), 120.0, 0.35)

# --- whooshes on big transitions ---
def whoosh(d=.9):
    n = int(SR * d); w = rng.standard_normal(n)
    kk = int(SR * .002); w = np.convolve(w, np.ones(kk) / kk, mode='same')
    return w * np.sin(np.linspace(0, np.pi, n)) ** 2
for tw in [14.3, 28.7, 43.8, 54.1, 66.9, 84.0, 101.2, 107.7, 123.2, 131.7, 146.7, 164.2]:
    add(whoosh(), tw, 0.18)

# --- voice-over ---
VO = {'s01': 3.2, 's01b': 5.4, 's02': 15.0, 's03': 29.4, 's04': 44.3, 's05': 54.7, 's05b': 57.9, 's05c': 61.4,
      's06': 67.5, 's07': 84.6, 's07b': 96.2, 's08': 101.8, 's09': 108.3, 's09b': 120.3, 's10': 124.0,
      's11': 132.4, 's12': 147.2, 's13': 164.9, 's13b': 175.6}
for k, t0 in VO.items():
    v = load_mp3(f'vo/{k}.mp3')
    v = v / (np.abs(v).max() + 1e-9)
    add(v, t0, 0.8 if not k.endswith('b') or k in ('s01b',) else 0.85)

# --- master: soft limiter, slight stereo widening of the bed ---
mix = np.tanh(mix * 1.1) * 0.92
left = mix + 0.15 * np.roll(bed * level, 240)
right = mix - 0.15 * np.roll(bed * level, 240)
st = np.stack([left, right], axis=1)
st = np.clip(st / (np.abs(st).max() + 1e-9) * 0.95, -1, 1)
pcm = (st * 32767).astype(np.int16)
import wave
with wave.open('soundtrack.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('soundtrack.wav', DUR, 's')
