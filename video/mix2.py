"""HUSH video v2 soundtrack: 120 BPM synthesized pulse + real ggwave scream + AI voice.
No third-party music. Output soundtrack2.wav (48 kHz stereo). Timings match comp2.html."""
import subprocess, wave
import numpy as np

SR = 48000
DUR = 68.0
N = int(SR * DUR)
rng = np.random.default_rng(3)
music = np.zeros(N); fx = np.zeros(N); vo = np.zeros(N)


def add(buf, sig, t, g=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if 0 <= i < N: buf[i:j] += sig[: j - i] * g


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def kick():
    n = int(SR * .32); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (48 + 90 * np.exp(-t * 30)) * t) * np.exp(-t * 9)


def tick():
    n = int(SR * .05); return rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 120) * .5


def boom():
    n = int(SR * 2.2); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * (36 + 60 * np.exp(-t * 6)) * t) * np.exp(-t * 2.2)
    s += .35 * rng.standard_normal(n) * np.exp(-t * 8)
    return s


def sub(f, d):
    n = int(SR * d); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * 2 * f * t)
    return s * np.minimum(1, t * 60) * np.exp(-t * 6)


# --- 120 BPM pulse, with a break for the heartbeat and an outro ---
beat = 0.5
def in_break(t): return 42.8 <= t < 45.1 or t >= 66.0
t = 1.9; k = 0
notes = [55, 55, 65.4, 49]  # A, A, C, G (bars)
while t < DUR:
    if not in_break(t):
        energy = 0.55 if t < 12.5 else 1.0
        add(music, kick(), t, .9 * energy)
        add(music, tick(), t + beat / 2, .35 * energy)
        f = notes[(k // 8) % 4]
        add(music, sub(f, .24), t, .55 * energy); add(music, sub(f, .24), t + beat / 2, .4 * energy)
        if t >= 12.5 and k % 2 == 1: add(music, tick(), t + beat * .75, .2)
    t += beat; k += 1

# --- booms on the title, the reveal and the end ---
for tb in [12.55, 45.1, 65.0]:
    add(fx, boom(), tb, 1.0)

# --- whoosh risers into big moments ---
def riser(d):
    n = int(SR * d); w = rng.standard_normal(n)
    kk = int(SR * .0015); w = np.convolve(w, np.ones(kk) / kk, mode='same')
    return w * np.linspace(0, 1, n) ** 2
for tr in [12.55, 28.5, 45.1, 59.5]:
    r = riser(1.0); add(fx, r, tr - 1.0, .35)

# --- real ggwave scream (the game's own engine) ---
scream = np.fromfile('sfx_scream.f32', dtype=np.float32).astype(np.float64)
scream /= np.abs(scream).max() + 1e-9
add(fx, scream[: int(SR * 2.0)] * np.linspace(1, .6, int(SR * 2.0)), 0.0, .6)
add(fx, scream[: int(SR * 2.0)], 29.8, .3)
chirp = np.fromfile('sfx_chirp.f32', dtype=np.float32).astype(np.float64); chirp /= np.abs(chirp).max() + 1e-9
for i in range(5): add(fx, chirp[: int(SR * .35)], 15.1 + 1.4 + i * .5, .12)

# --- seal taps, heartbeat, card slams ---
def knock(f):
    n = int(SR * .16); t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 30) + .4 * rng.standard_normal(n) * np.exp(-t * 90)
for i, tt in enumerate([20.4, 20.9, 21.4]): add(fx, knock(200 + i * 20), tt, .7)
def thump():
    n = int(SR * .25); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (62 - 25 * t) * t) * np.exp(-t * 15)
tb = 42.9
while tb < 45.0:
    add(fx, thump(), tb, 1.0); add(fx, thump(), tb + .2, .65); tb += .62

# --- voice-over (pauses already trimmed) ---
VO = {'a1': 1.6, 'a2': 6.15, 'a3': 9.95, 'a4': 12.55, 'a5': 15.15, 'a6': 19.45, 'a6b': 21.7, 'a7': 24.4,
      'a8': 28.55, 'a8b': 32.8, 'a9': 37.5, 'a10': 39.55, 'a10b': 45.3, 'a11': 47.9, 'a12': 51.1, 'a13': 59.7, 'a13b': 65.1}
for key, t0 in VO.items():
    v = load(f'vo2t/{key}.wav'); v /= np.abs(v).max() + 1e-9
    add(vo, v, t0, 1.0)

# --- duck music under the voice ---
env = np.abs(vo)
w = int(SR * .12); env = np.convolve(env, np.ones(w) / w, mode='same')
duck = 1 - .55 * np.clip(env * 6, 0, 1)
mixm = music * duck * .32 + fx * .45 + vo * .85
mixm = np.tanh(mixm * 1.2)
stereo = np.stack([mixm + .08 * np.roll(music * duck * .32, 300), mixm - .08 * np.roll(music * duck * .32, 300)], 1)
stereo = np.clip(stereo / (np.abs(stereo).max() + 1e-9) * .95, -1, 1)
with wave.open('soundtrack2.wav', 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((stereo * 32767).astype(np.int16).tobytes())
print('soundtrack2.wav', DUR)
