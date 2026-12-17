"""Original background music for together.dday reels (made from scratch, no samples, free to use).

usage: python3 make_music.py <style> <seconds> <out.wav> [seed]
styles: sweet (warm piano pop), xmas (bells, sleigh), lofi (slow, soft), bright (upbeat pluck)
"""
import sys, wave
import numpy as np

SR = 44100
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}

def hz(name, octave):
    return 440.0 * 2 ** ((NOTE[name] + 12 * (octave + 1) - 69) / 12)

def env(n, a=0.005, d=0.4, s=0.0):
    t = np.arange(n) / SR
    e = np.minimum(t / a, 1.0) * (s + (1 - s) * np.exp(-t / d))
    rel = min(n, int(0.03 * SR))
    e[-rel:] *= np.linspace(1, 0, rel)
    return e

def tone(f, n, kind):
    t = np.arange(n) / SR
    if kind == 'piano':   # soft electric piano
        w = np.sin(2*np.pi*f*t) + 0.35*np.sin(4*np.pi*f*t)*np.exp(-t*3) + 0.12*np.sin(6*np.pi*f*t)*np.exp(-t*6)
        return w * env(n, 0.004, 0.9, 0.08)
    if kind == 'bell':
        w = np.sin(2*np.pi*f*t) + 0.5*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*4) + 0.25*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*8)
        return w * env(n, 0.002, 0.6)
    if kind == 'pluck':
        w = np.sign(np.sin(2*np.pi*f*t)) * 0.3 + np.sin(2*np.pi*f*t)
        return w * env(n, 0.002, 0.18)
    if kind == 'bass':
        w = np.sin(2*np.pi*f*t) + 0.2*np.sin(4*np.pi*f*t)
        return w * env(n, 0.01, 0.5, 0.3)
    if kind == 'pad':
        w = sum(np.sin(2*np.pi*f*(1+dt)*t) for dt in (-0.004, 0, 0.004)) / 3
        return w * env(n, 0.3, 2.0, 0.6)
    raise ValueError(kind)

def noise_hit(n, decay, hp=True, rng=None):
    x = rng.standard_normal(n)
    if hp:
        x = np.diff(x, prepend=0)
    return x * np.exp(-np.arange(n) / SR / decay)

def kick(n):
    t = np.arange(n) / SR
    f = 50 + 90 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)

STYLES = {
    #        bpm  chords (root, quality)                                      lead      drums
    'sweet':  (92, [('C','M'),('G','M'),('A','m'),('F','M')],                 'piano', 'soft'),
    'xmas':   (104, [('F','M'),('D','m'),('A#','M'),('C','M')],               'bell',  'sleigh'),
    'lofi':   (78, [('D','m7'),('G','7'),('C','M7'),('A','m7')],              'piano', 'lofi'),
    'bright': (116, [('G','M'),('D','M'),('E','m'),('C','M')],                'pluck', 'pop'),
}
QUAL = {'M': [0, 4, 7], 'm': [0, 3, 7], 'm7': [0, 3, 7, 10], '7': [0, 4, 7, 10], 'M7': [0, 4, 7, 11]}
NAMES = list(NOTE)

def make(style, seconds, seed=1):
    rng = np.random.default_rng(seed)
    bpm, chords, lead, drums = STYLES[style]
    beat = 60 / bpm
    total = int((seconds + 1.5) * SR)
    L = np.zeros(total); R = np.zeros(total)

    def add(sig, start, pan=0.0, gain=1.0):
        i = int(start * SR)
        if i >= total: return
        sig = sig[:total - i] * gain
        L[i:i+len(sig)] += sig * (1 - pan) ** 0.5
        R[i:i+len(sig)] += sig * (1 + pan) ** 0.5

    bar = 4 * beat
    nbars = int(np.ceil(seconds / bar)) + 1
    scale = [0, 2, 4, 7, 9]  # major pentatonic for the melody
    for b in range(nbars):
        root, q = chords[b % len(chords)]
        r = NOTE[root]
        t0 = b * bar
        # chord pad + comp
        for k, iv in enumerate(QUAL[q]):
            name = NAMES[(r + iv) % 12]; octv = 4 if (r + iv) < 12 else 5
            add(tone(hz(name, octv), int(bar * SR), 'pad'), t0, pan=(k - 1.5) * 0.3, gain=0.06)
            for hit in (0, 1.5, 2, 3.5) if style != 'lofi' else (0, 2.5):
                add(tone(hz(name, octv), int(beat * SR), 'piano'), t0 + hit * beat + k * 0.008, pan=(k - 1.5) * 0.2, gain=0.05)
        # bass
        for hit in (0, 2, 2.5) if style in ('bright', 'xmas') else (0, 2):
            add(tone(hz(root, 2), int(beat * 1.4 * SR), 'bass'), t0 + hit * beat, gain=0.14)
        # melody: 8th notes on the pentatonic, chord tone on downbeats
        tonic = NOTE[chords[0][0]]
        for s in range(8):
            if rng.random() < (0.35 if style == 'lofi' else 0.25): continue
            if s % 4 == 0:
                semi = r + QUAL[q][rng.integers(len(QUAL[q]))]
            else:
                semi = tonic + scale[rng.integers(len(scale))]
            name = NAMES[semi % 12]
            add(tone(hz(name, 5 + (semi >= 12)), int(beat * 0.9 * SR), lead), t0 + s * beat / 2,
                pan=0.25 * np.sin(s), gain=0.12 if lead != 'pluck' else 0.08)
        # drums
        for q4 in range(4):
            t = t0 + q4 * beat
            if drums == 'lofi':
                if q4 in (0, 2): add(kick(int(0.4 * SR)), t, gain=0.25)
                if q4 in (1, 3): add(noise_hit(int(0.25 * SR), 0.05, hp=False, rng=rng), t + 0.02, gain=0.02)
            else:
                if q4 in (0, 2) or (drums == 'pop' and q4 == 3 and b % 2): add(kick(int(0.4 * SR)), t, gain=0.28)
                if q4 in (1, 3): add(noise_hit(int(0.3 * SR), 0.06, hp=False, rng=rng), t, gain=0.035)
            for h in range(2):
                g = 0.006 if drums != 'sleigh' else 0.014
                d = 0.03 if drums != 'sleigh' else 0.09
                add(noise_hit(int(0.12 * SR), d, rng=rng), t + h * beat / 2, pan=0.3, gain=g)

    mix = np.stack([L, R], 1)[: int(seconds * SR)]
    # gentle "room": a couple of short delays
    for dly, g in ((0.031, 0.18), (0.047, 0.12)):
        d = int(dly * SR); mix[d:] += mix[:-d][:, ::-1] * g
    n = len(mix)
    fade_in, fade_out = int(0.3 * SR), int(1.2 * SR)
    mix[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    mix[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None]
    mix /= np.max(np.abs(mix)) + 1e-9
    mix = np.tanh(mix * 1.2) * 0.8
    return mix

def save(mix, path):
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())

if __name__ == '__main__':
    style, secs, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
    seed = int(sys.argv[4]) if len(sys.argv) > 4 else 1
    save(make(style, secs, seed), out)
    print('wrote', out)
