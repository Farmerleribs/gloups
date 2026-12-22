#!/usr/bin/env python3
"""Fabrique les sons de l'alarme du repas : 4 sonneries x 5 volumes x départ doux ou non, dans ios/App/Sounds.
iOS ne laisse pas une app régler le volume d'une alarme : il y a donc un fichier par niveau. Limite d'Apple : moins de 30 secondes.
Mêmes notes que js/alarme.js. Sur Mac, conversion en CAF IMA4 par afconvert ; ailleurs, fichiers WAV pour écouter."""
import array, math, os, shutil, subprocess, sys, wave

RATE, SEC, TAIL = 22050, 28.5, 1.5
NOTES = [[523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99], [392, 523.25, 493.88, 392, 329.63, 392],
         [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 0, 0, 0], [880, 880, 880, 0]]
GAP, LEN = [.43, .9, .17, .24], [1.7, 2.6, 1.3, .13]
PART = [[(1, 1), (2.01, .25), (3.02, .1)], [(1, 1), (2.76, .3), (5.4, .1)], [(1, 1), (2, .25)], [(1, 1)]]
LEVEL = [.08, .17, .34, .62, .97]


def note(tone, f):
    n, out = int(LEN[tone] * RATE), None
    out = array.array("d", bytes(8 * n))
    for m, a in PART[tone]:
        w, dur = 2 * math.pi * f * m / RATE, LEN[tone] / math.sqrt(m)
        k = math.log(1e4) / (dur * RATE)
        for i in range(n):
            s = math.sin(w * i)
            if tone == 2:
                s = 2 / math.pi * math.asin(s)
            env = min(1, i / (.008 * RATE))
            env *= min(1, (n - i) / (.02 * RATE)) if tone == 3 else math.exp(-k * i)
            out[i] += s * a * env
    return out


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dest = os.path.join(root, "ios", "App", "Sounds")
    shutil.rmtree(dest, ignore_errors=True); os.makedirs(dest)
    mac = shutil.which("afconvert")
    for tone in range(4):
        bank = {f: note(tone, f) for f in set(NOTES[tone]) if f}
        for ramp in (0, 1):
            mix, t, i = array.array("d", bytes(8 * int(SEC * RATE))), 0.0, 0
            while t < SEC - max(TAIL, LEN[tone]):
                f = NOTES[tone][i % len(NOTES[tone])]
                g = min(1, .3 + t / 8) if ramp else 1
                if f:
                    p = int(t * RATE)
                    for j, v in enumerate(bank[f]):
                        mix[p + j] += v * g
                t += GAP[tone]; i += 1
            peak = max(max(mix), -min(mix))
            for v, lv in enumerate(LEVEL, 1):
                k = lv * 32767 / peak
                name = os.path.join(dest, "repas-%d-%d-%d" % (tone, v, ramp))
                pcm = array.array("h", (int(x * k) for x in mix))
                if sys.byteorder == "big":
                    pcm.byteswap()
                with wave.open(name + ".wav", "wb") as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(pcm.tobytes())
                if mac:
                    subprocess.run([mac, "-f", "caff", "-d", "ima4", name + ".wav", name + ".caf"], check=True); os.remove(name + ".wav")
    files = os.listdir(dest)
    print("Sons de l'alarme : %d fichiers, %.1f Mo" % (len(files), sum(os.path.getsize(os.path.join(dest, f)) for f in files) / 1e6))


main()
