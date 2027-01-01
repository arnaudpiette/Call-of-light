# Fabrique tous les sons du site : électro japonaise (taiko, shakuhachi, koto, basse de synthé)
# et bruitages de cinéma (souffles, impacts graves). Les lames partent de vraies prises de métal, dans outils/prises. Pas de petites notes claires ni de mélodie sautillante : sombre, large, tenu.
# python3 outils/sons.py [noms...]   -> src/sons/*.mp3 (numpy, scipy, ffmpeg)
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, istft, lfilter, sosfilt, stft

SR = 44100
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '..', 'src', 'sons')
A = np.random.default_rng(7)
tps = lambda d: np.arange(int(d * SR)) / SR
dB = lambda v: 10 ** (v / 20)

# ───── outils
def taire(x): f = min(len(x) // 4, int(.06 * SR)); y = x.copy(); y[len(y) - f:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, f)); return y  # fin en douceur, jamais de clic
def graine(nom): global A; A = np.random.default_rng(sum(ord(c) * (i + 3) for i, c in enumerate(nom)))
def filtre(x, bas=None, haut=None, ordre=2):
    if bas: x = sosfilt(butter(ordre, bas, 'high', fs=SR, output='sos'), x)
    if haut: x = sosfilt(butter(ordre, haut, 'low', fs=SR, output='sos'), x)
    return x
def points(d, *p):  # courbe passant par (instant, valeur)
    x, y = zip(*p); return np.interp(tps(d), x, y)
def souffle(d, freq, volume, largeur=.7):  # air fendu : bruit dont la hauteur se déplace
    n = int(d * SR); f, t, Z = stft(A.standard_normal(n), SR, nperseg=1024, noverlap=768)
    fc = np.exp(np.interp(t, [p[0] for p in freq], [np.log(p[1]) for p in freq])); lf = np.log2(np.maximum(f, 20))[:, None]
    _, x = istft(Z * np.exp(-((lf - np.log2(fc)[None]) / largeur) ** 2), SR, nperseg=1024, noverlap=768)
    x = np.pad(x, (0, max(0, n - len(x))))[:n]; x /= np.sqrt(np.mean(x ** 2)) + 1e-9
    return .25 * x * points(d, *volume) ** 1.5
def metal(d, base, rapports, tenue, brillance=.75, attaque=.0008):
    t = tps(d); x = np.zeros_like(t)
    for i, r in enumerate(rapports):
        f = base * r
        if f > 15500: continue
        tau = tenue / (1 + .35 * i)
        for k in (-1, 1): x += brillance ** i * np.sin(2 * np.pi * (f + k * A.uniform(.4, 2.2)) * t + A.uniform(0, 6.28)) * np.exp(-t / tau) / 2
    return x * np.minimum(1, t / attaque)
def taiko(d=1.3, f=62, tenue=.34, peau=.5, force=1.6):
    t = tps(d); g = f * (1 + .62 * np.exp(-t / .028)); ph = 2 * np.pi * np.cumsum(g) / SR
    x = np.sin(ph) * np.exp(-t / tenue) + .42 * np.sin(1.59 * ph + .4) * np.exp(-t / (tenue * .42)) + .25 * np.sin(2.14 * ph) * np.exp(-t / (tenue * .3)) + .16 * np.sin(2.9 * ph) * np.exp(-t / (tenue * .2))
    x += .2 * np.sin(4.2 * ph + 1) * np.exp(-t / (tenue * .26)) + peau * 1.15 * filtre(A.standard_normal(len(t)), 240, 2600) * np.exp(-t / .022)  # ce qu'un téléphone peut rendre
    return np.tanh(x * force) / np.tanh(force) * np.minimum(1, t / .001)
def corde(f, d=2.2, tenue=1.1, ou=.13, dur=.9, pli=0.):  # corde pincée : koto, shamisen
    t = tps(d); x = np.zeros_like(t); glisse = 1 + pli * np.exp(-t / .07); ph = 2 * np.pi * f * np.cumsum(glisse) / SR
    for n in range(1, 34):
        fn = f * n * np.sqrt(1 + .00011 * n * n)
        if fn > 14000: break
        x += np.sin(np.pi * n * ou) / n ** dur * np.sin(ph * fn / f) * np.exp(-t * (1 + .16 * n + .012 * n * n) / tenue)
    x += .22 * filtre(A.standard_normal(len(t)), 1200, 6000) * np.exp(-t / .005)
    return x * np.minimum(1, t / .0008)
def cloche(f, d=5, tenue=2.6):
    t = tps(d); x = np.zeros_like(t)
    for r, a, k in ((.5, .5, 1.3), (1, 1, 1), (1.19, .35, .7), (2.02, .62, .55), (2.74, .4, .36), (3.43, .26, .27), (4.3, .2, .2), (5.45, .15, .13), (6.9, .1, .08)):
        for s in (-1, 1): x += a / 2 * np.sin(2 * np.pi * (f * r + s * .45 * r ** .3) * t + A.uniform(0, 6.28)) * np.exp(-t / (tenue * k))
    return x * np.minimum(1, t / .002) + .25 * filtre(A.standard_normal(len(t)), 200, 1800) * np.exp(-t / .012)
def crepite(d, densite, bas=1400, haut=9000, tenue=.003, boucle=False):  # braises, étincelles
    n = int(d * SR); x = np.zeros(n); k = A.poisson(densite * d)
    for p in A.integers(0, n, k):
        m = int(tenue * A.uniform(.5, 5) * SR); e = A.standard_normal(m) * np.exp(-np.arange(m) / (m * .25)) * min(A.pareto(2.2), 3) * .3; i = np.arange(p, p + m)
        if boucle: np.add.at(x, i % n, e)
        else: j = i < n; x[i[j]] += e[j]
    return filtre(x, bas, haut)
def mixer(*pistes):  # (instant, son, volume)
    n = max(int(t * SR) + len(s) for t, s, _ in pistes); y = np.zeros(n)
    for t, s, v in pistes: i = int(t * SR); y[i:i + len(s)] += v * taire(s)
    return y
unite = lambda x: x / (np.max(np.abs(x)) + 1e-9)

def salle(x, tenue=.9, melange=.25, clair=5200, avant=.012):  # petite pièce, en mono : sert à l'intérieur des sons
    x = taire(x); n = int(tenue * 2.2 * SR); h = filtre(A.standard_normal(n), 160, clair) * np.exp(-np.arange(n) / SR / (tenue / 3.2)); h /= np.sqrt(np.sum(h ** 2))
    y = np.zeros(len(x) + n); y[:len(x)] += x; r = fftconvolve(x, h) * melange; p = int(avant * SR); m = min(len(r), len(y) - p); y[p:p + m] += r[:m]; return y
def scene(x, tenue=1.8, melange=.35, clair=4200, avant=.022):  # la grande salle de cinéma : deux oreilles, deux échos différents
    x = unite(taire(x)); g = salle(x, tenue, melange, clair, avant); d = salle(x, tenue, melange, clair, avant * 1.5); return np.stack([g, d])
def echo(x, pas, fois=4, force=.5, haut=2600):  # répétitions de plus en plus lointaines
    return mixer(*[(i * pas, x if i == 0 else filtre(x, 180, haut * .8 ** i), force ** i) for i in range(fois + 1)])
def scie(f, d, desaccord=.004, voix=3):  # dents de scie désaccordées ; f : nombre ou courbe
    n = int(d * SR); f = np.broadcast_to(f, n); return sum(2 * ((np.cumsum(f * (1 + desaccord * (k - (voix - 1) / 2))) / SR + A.random()) % 1) - 1 for k in range(voix)) / voix
def ouvre(x, courbe, bas=260, haut=3200):  # filtre qui s'ouvre (0 fermé, 1 ouvert)
    f, t, Z = stft(x, SR, nperseg=1024, noverlap=768); c = np.interp(t, np.arange(len(courbe)) / SR, courbe); fc = bas * (haut / bas) ** c
    _, y = istft(Z / (1 + (f[:, None] / fc[None]) ** 4), SR, nperseg=1024, noverlap=768); return np.pad(y, (0, max(0, len(x) - len(y))))[:len(x)]
def chute_grave(d=1.6, f0=95, f1=34, vite=.11, tenue=.55):  # le coup au ventre des bandes-annonces, avec de quoi l'entendre sur un téléphone
    t = tps(d); x = np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / vite)) / SR) * np.exp(-t / tenue); return np.tanh(2.6 * x) * np.minimum(1, t / .002)
def cuivres(f=36.7, d=2.6, ouverture=1.):  # « braam » : mur de cuivres synthétiques
    t = tps(d); g = f * (1 - .03 * np.clip((t - d * .6) / d, 0, 1)); x = scie(g * 2, d, .006, 5) + .8 * scie(g, d, .005, 3) + .5 * scie(g * 3, d, .007, 3) + .3 * scie(g * 4, d, .006, 3)
    x = np.tanh(2.2 * unite(x)) * (1 + .22 * filtre(A.standard_normal(len(t)), None, 30) * 14); return ouvre(x, points(d, (0, .15), (.09, .95 * ouverture), (.6, .55 * ouverture), (d, 0)), 120, 2400) * points(d, (0, 0), (.045, 1), (.7, .72), (d, 0)) ** 1.3
def taikos(n=5, f=56, d=1.7, tenue=.4, force=1.9):  # plusieurs joueurs, jamais tout à fait ensemble
    return np.tanh(1.3 * unite(mixer(*[(0 if i == 0 else A.uniform(.002, .02), unite(taiko(d, f * A.uniform(.94, 1.1), tenue * A.uniform(.8, 1.15), .45, force)), A.uniform(.6, 1)) for i in range(n)], (0, unite(chute_grave(d, f * 1.9, f * .68, .05, tenue)), .8))))
def shaku(f, d=2.2, souffle_=.55, glisse=.05, chute_=0.):  # flûte de bambou : le souffle compte autant que la note
    t = tps(d); v = .011 * np.clip((t - .45) / .7, 0, 1) * np.sin(2 * np.pi * (4.6 + .5 * t / d) * t); g = f * (1 - glisse * np.exp(-t / .075) + v - chute_ * np.clip((t - d * .6) / (d * .4), 0, 1) ** 2); ph = 2 * np.pi * np.cumsum(g) / SR
    e = points(d, (0, 0), (.07, .8), (.3, .62), (d * .55, 1), (d * .8, .6), (d, 0)); b = A.standard_normal(len(t)); ton = np.sin(ph) + .34 * np.sin(2 * ph + .4) * e + .17 * np.sin(3 * ph) * e ** 2 + .05 * np.sin(4 * ph)
    air = unite(filtre(b, f * .85, f * 1.25)) * .55 + unite(filtre(b, f * 1.8, f * 3.4)) * .3 + unite(filtre(b, 2600, 7000)) * .1; return ton * e + souffle_ * air * (e + .9 * np.exp(-t / .07) * np.minimum(1, t / .01))
def boisclair(f=900, sec=.018):  # hyoshigi : deux blocs de bois, le signal du théâtre kabuki
    t = tps(.25); return unite((np.sin(2 * np.pi * f * t) + .6 * np.sin(2 * np.pi * f * 1.47 * t) + .35 * np.sin(2 * np.pi * f * 2.6 * t)) * np.exp(-t / sec) + 1.1 * filtre(A.standard_normal(len(t)), 600, 5200) * np.exp(-t / .006)) * np.minimum(1, t / .0005)
def acier(d=1.2, bas=1500, haut=9500, n=34, tenue=.3):  # métal dense, sans note reconnaissable
    t = tps(d); x = np.zeros_like(t)
    for f in np.exp(A.uniform(np.log(bas), np.log(haut), n)): x += A.uniform(.3, 1) * (bas / f) ** .35 * np.sin(2 * np.pi * f * (1 + .002 * np.exp(-t / .05)) * t + A.uniform(0, 6.28)) * np.exp(-t / (tenue * A.uniform(.35, 1.2) * (bas / f) ** .3))
    return unite(x) * np.minimum(1, t / .0012)
def craque(f=170, d=.3):  # bois qui cède : des fibres, pas une note
    t = tps(d); n = len(t); g = np.zeros(n)
    for p in np.sort(A.exponential(.022, 9)).cumsum() / 3: i = int(p * SR); g[i:] += np.exp(-np.arange(max(0, n - i)) / (.0045 * SR)) * A.uniform(.3, 1) if i < n else 0
    return unite(filtre(A.standard_normal(n), 350, 4200) * g + .9 * np.sin(2 * np.pi * f * (1 - .25 * t / d) * t) * np.exp(-t / .045) + .4 * filtre(A.standard_normal(n), 90, 380) * np.exp(-t / .06) * 3)

# ───── effets
RE, MIB, SOL, LA, SIB = 293.66, 311.13, 392., 440., 466.16  # mode in : le Japon des films de sabre
# les lames : de vraies prises (outils/prises), sans écho de salle. L'acier chante parce que le vrai frottement l'excite, pas parce qu'une note est jouée
def prise(nom, ton=1.):  # ton < 1 : plus lent et plus grave, donc une lame plus longue
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ICI, 'prises', nom + '.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True); x = np.frombuffer(r.stdout, np.float32).astype(float)
    x = x[np.argmax(np.abs(x) > .02 * np.abs(x).max()):]; n = int(len(x) / ton); return unite(np.interp(np.arange(n) * ton, np.arange(len(x)), x)) * np.minimum(1, np.arange(n) / 60)
MODES = (1, 1.37, 1.83, 2.21, 2.76, 3.13, 3.9, 4.42, 5.1, 5.87, 6.55, 7.4, 8.1, 9.3)  # flexion et torsion d'une barre d'acier : serrées, jamais un accord
def chante(x, base, tenue=1., centre=4600, d=1.4):  # la lame vibre sous l'excitation x : deux oreilles à peine différentes, le plus fort vers « centre » pour qu'aucune note ne ressorte
    e = np.concatenate([filtre(x, 900), np.zeros(int(d * SR))]); F = [(base * m * A.uniform(.985, 1.015), A.uniform(.55, 1), A.uniform(.7, 1.15)) for m in MODES]; voies = []
    for _ in (0, 1):
        y = np.zeros(len(e))
        for f0, v, l in F:
            if f0 > 14500: continue
            T = tenue * l * (3000 / max(f0, 3000)) ** .45; r = np.exp(-6.9 / (T * SR)); z = 0
            for s in (-1, 1): f = f0 * (1 + s * A.uniform(.0006, .003)); z = z + lfilter([np.sin(2 * np.pi * f / SR)], [1, -2 * r * np.cos(2 * np.pi * f / SR), r * r], e)
            y += v * np.exp(-(np.log2(f0 / centre) / 1.15) ** 2) * z / (np.abs(z).max() + 1e-9)
        voies.append(y)
    v = np.stack(voies); return v / (np.abs(v).max() + 1e-9)
def poser(*pistes):  # (instant, son en mono ou en stéréo, volume, côté)
    L = [(int(t * SR), np.atleast_2d(s), v, c) for t, s, v, c in pistes]; y = np.zeros((2, max(i + s.shape[1] for i, s, _, _ in L)))
    for i, s, v, c in L:
        for k, g in ((0, 1 - max(0, c)), (1, 1 + min(0, c))): y[k, i:i + s.shape[1]] += v * g * taire(s[min(k, len(s) - 1)])
    return y
def degaine():  # lame-1 : sortie du fourreau, le fil siffle, l'acier reste en l'air un instant
    f = prise('drawKnife2', .8); return poser((0, f, .8, -.15), (.03, prise('drawKnife1', .9), .4, .2), (.13, filtre(prise('air-1', .85), 250), .7, .1), (.02, chante(f, 1480, 1.15), .46, 0))
def fend():  # lame-2 : le grand coup, air lourd puis fil
    c = prise('knifeSlice', .74); return poser((.02, filtre(prise('air-2', .7), 140), .85, -.1), (.0, c, .75, .1), (.06, chante(c, 1180, .95, 4700), .36, 0))
def vif():  # lame-3 : coup sec et très clair
    c = prise('knifeSlice2', 1.02); f = prise('drawKnife3', .95); return poser((0, filtre(prise('air-3', .8), 180), .7, .1), (.02, c, .6, -.1), (.05, f, .55, .15), (.05, chante(f + .6 * np.pad(c, (0, max(0, len(f) - len(c))))[:len(f)], 1690, 1.05, 5600), .42, 0))
def impact(): return scene(mixer((0, taikos(5, 50, 1.9, .42), .9), (0, unite(chute_grave(2, 110, 31, .13, .6)), .75), (0, unite(filtre(A.standard_normal(int(.5 * SR)), 300, 5200) * np.exp(-tps(.5) / .045)), .4), (.05, unite(filtre(np.cumsum(A.standard_normal(int(1.4 * SR))) * .02, 60, 500)) * points(1.4, (0, 1), (1.4, 0)) ** 2, .35)), 2.4, .42, 2800)
def choc():  # deux sabres se heurtent, puis glissent l'un sur l'autre
    c = prise('metalLatch', .8); g = prise('drawKnife3', .62); e = np.concatenate([c, np.zeros(int(.1 * SR))]); return poser((0, c, .8, 0), (0, chante(e, 1060, 1.9, 3900, 2), .95, -.25), (.012, chante(prise('metalLatch', 1.05), 1510, 1.5, 5600, 2), .75, .25), (.05, g, .42, .1), (.06, chante(g, 1290, .9), .22, 0), (0, prise('chop', .6), .4, 0), (0, unite(chute_grave(.6, 120, 50, .05, .11)), .3, 0))
def papier():
    d = 1.; dech = souffle(d, ((0, 1200), (.5, 2400), (d, 3800)), ((0, 0), (.05, .5), (.5, .85), (.64, 1), (.76, .12), (d, 0)), 1.1); n = len(dech); grain = filtre(np.minimum(np.repeat(A.pareto(1.6, n // 230 + 1), 230)[:n], 3.2), None, 700)
    return scene(mixer((0, unite(dech * (.25 + np.abs(grain))), .8), (0, unite(souffle(1, ((0, 130), (.6, 700), (1, 260)), ((0, 0), (.55, 1), (1, 0)), .8)), .6), (.62, unite(chute_grave(1, 90, 38, .07, .25)), .5)), 1.3, .25)
def manette():  # la coque cède : verrous, courant qui s'échappe, coup grave
    t = tps(.75); arc_ = unite(filtre(np.sign(np.sin(2 * np.pi * np.cumsum(points(.75, (0, 74), (.3, 112), (.75, 41))) / SR)) * (A.random(len(t)) > .25), 180, 3600)) * points(.75, (0, .2), (.05, 1), (.2, .3), (.28, .9), (.75, 0))
    return scene(mixer((0, unite(chute_grave(1.5, 130, 34, .09, .42)), 1), (0, craque(210), .7), (.045, boisclair(520, .01), .4), (.12, craque(150), .5), (.03, arc_, .3), (.02, acier(.7, 900, 7000, 22, .12), .3), (.02, unite(crepite(1.1, 120) * points(1.1, (0, 1), (1.1, 0))), .28)), 1.7, .32, 4200)
def haie(k):
    p = [(0, unite(souffle(.55, ((0, 260), (.13, 2400), (.55, 500)), ((0, 0), (.11, 1), (.55, 0)), .8)), .6), (.05, unite(chute_grave(.7, 120, 46, .06, .17)), .55)]
    return scene(mixer(*p, *[(.06 + i * .05 + A.uniform(0, .025), craque(A.uniform(95, 230)), A.uniform(.4, .9)) for i in range(5)]), 1.5, .3, 3600)
def chute():
    p = [(0, unite(souffle(2, ((0, 900), (2, 380)), ((0, 0), (.3, .6), (.9, 1), (2, 0)), 1)), .4)]
    return scene(mixer(*p, *[(A.uniform(.1, 1.5), craque(A.uniform(70, 170), .4), A.uniform(.25, .7)) for _ in range(13)], *[(a, taikos(3, 46, 1.4, .25), v) for a, v in ((.62, .5), (.95, .85), (1.3, .5))]), 2.2, .36, 3000)
def feuilles(): return scene(unite(souffle(1.9, ((0, 900), (.9, 2300), (1.9, 1100)), ((0, 0), (.25, .45), (.5, .3), (.95, 1), (1.9, 0)), 1)), 1.4, .25)
def aspire(d=1.1, fin_=3600):  # souffle qui monte et coupe net
    return unite(souffle(d, ((0, 120), (d * .8, fin_ * .6), (d, fin_)), ((0, 0), (d * .6, .25), (d * .97, 1), (d, 0)), 1) + .5 * ouvre(scie(points(d, (0, 55), (d, 110)), d, .01, 5), points(d, (0, 0), (d, .9)), 150, 2600) * points(d, (0, 0), (d * .97, .25), (d, 0)))
def allume(): return scene(mixer((0, aspire(.8), .5), (.78, unite(chute_grave(1.8, 90, 36.7, .09, .6)), .9), (.78, unite(cuivres(36.7, 2.4, .55)), .35), (.8, unite(souffle(1.2, ((0, 700), (.2, 1500), (1.2, 260)), ((0, 0), (.08, 1), (1.2, 0)), 1)), .5), (.95, unite(shaku(RE, 2.4)), .42)), 2.8, .45, 3800)
def envers():
    x = salle(mixer((0, unite(chute_grave(2.2, 80, 36.7, .1, .9)), .6), (0, unite(cuivres(36.7, 2.4, .8)), .6), (.15, unite(shaku(MIB, 2, .8)), .4), (0, acier(2.2, 700, 6000, 30, .7), .3)), 1.8, .5)[:int(2.5 * SR)]
    x = x[::-1] * np.minimum(1, np.arange(len(x))[::-1] / (.012 * SR)) * np.minimum(1, np.arange(len(x)) / (.2 * SR)); return scene(x, 1.6, .3, 3200)
def titre(): return scene(mixer((0, aspire(.5, 2600), .35), (.48, taikos(7, 48, 2.2, .55), 1), (.48, unite(cuivres(36.7, 3.6)), .75), (.48, unite(chute_grave(2.6, 110, 30, .16, .9)), .8), (.5, acier(2.4, 500, 7000, 40, .6), .18), (1.25, unite(shaku(RE * 1.5, 2.8, .6)), .3)), 3.4, .48, 3400)
def grande_cloche(): return scene(mixer((0, unite(cloche(98, 6, 3)), .8), (0, unite(taiko(1.6, 50, .4, .2)), .5), (0, unite(chute_grave(2.4, 60, 36.7, .1, .9)), .35)), 3.2, .45, 2400)
def feu(): return scene(mixer((0, unite(souffle(1.3, ((0, 110), (.18, 620), (.6, 300), (1.3, 130)), ((0, 0), (.12, 1), (.4, .6), (1.3, 0)), 1.15)), 1), (.03, unite(souffle(.5, ((0, 300), (.14, 3000), (.5, 800)), ((0, 0), (.12, 1), (.5, 0)), .7)), .45), (.1, unite(chute_grave(1.2, 100, 38, .1, .35)), .75), (.08, unite(crepite(1.3, 90) * points(1.3, (0, 1), (1.3, 0))), .32), (.13, acier(.8, 1700, 7000, 22, .16), .14)), 1.8, .3, 3600)
def foudre():
    d = .9; n = int(d * SR); g = np.zeros(n); i = 0
    while i < n: m = int(SR / A.uniform(38, 130)); g[i:i + m // 2] = A.uniform(.2, 1); i += m
    arc_ = filtre(A.standard_normal(n) * g, 500, 7500) * points(d, (0, 1), (.08, .9), (.3, .25), (.37, .8), (d, 0)); bz = filtre(np.tanh(3 * scie(points(d, (0, 110), (.12, 55), (d, 41)), d, .02, 3)) * (.3 + g), 70, 2200) * points(d, (0, 1), (.2, .6), (d, 0)); ton = filtre(np.cumsum(A.standard_normal(int(2.4 * SR))) * .02, 45, 380) * points(2.4, (0, 0), (.06, 1), (.6, .5), (2.4, 0))
    return scene(mixer((0, unite(arc_), .55), (0, unite(bz), .5), (.02, unite(ton), .65), (.01, unite(chute_grave(1.4, 120, 34, .08, .4)), .75)), 2.4, .36, 4200)
def jade():
    d = 1.; tour = .5 + .5 * np.sin(2 * np.pi * np.cumsum(points(d, (0, 6), (.7, 17), (d, 10))) / SR); vol = unite(souffle(d, ((0, 280), (.55, 1700), (d, 500)), ((0, 0), (.15, .6), (.6, 1), (d, 0)), .8) * (.12 + tour)); ch = mixer(*[(.08 + i * .05, acier(.16, 1400, 6000, 14, .03), A.uniform(.15, .4)) for i in range(9)])
    return scene(mixer((0, vol, .95), (0, unite(ch), .25), (.56, taikos(3, 62, 1.1, .2), .7), (.56, acier(1.2, 900, 7000, 30, .28), .35)), 1.9, .32, 4200)
def arc():
    def tir(h): return mixer((0, unite(corde(73.4 * h, .7, .13, .3, .5, .2)), .8), (0, craque(190 * h, .12), .4), (.01, unite(souffle(.55, ((0, 700), (.08, 3600), (.55, 900)), ((0, .1), (.05, 1), (.55, 0)), .6)), .7))
    return scene(mixer((0, tir(1), .9), (.16, tir(1.08), .75), (.56, unite(taiko(.6, 74, .11, .9)), .7), (.71, unite(taiko(.6, 66, .11, .9)), .55)), 1.6, .28, 4000)
def marteau(): return scene(mixer((0, acier(1.4, 850, 8000, 26, .34), .75), (0, unite(taiko(.7, 88, .1, .9)), .65), (.01, unite(crepite(.7, 90) * points(.7, (0, 1), (.7, 0))), .2)), 1.7, .3)
def piece(): return scene(mixer(*[(a, acier(.22, 2300, 7800, 12, .035), v) for a, v in ((0, .5), (.045, .8), (.1, .6), (.13, .4), (.21, .5), (.3, .25))], (0, unite(filtre(A.standard_normal(int(.3 * SR)), 200, 1400) * np.exp(-tps(.3) / .05)), .3)), .9, .2, 3600)
# ───── mini-jeu
def tranche(k):  # mini-jeu : l'air, le fil, la chair ; très court pour que les coups s'enchaînent
    air, fil, h = (('air-3', 'knifeSlice', 1.), ('air-1', 'knifeSlice2', .88), ('air-4', 'drawKnife3', 1.1))[k]; c = prise(fil, h)
    return poser((0, filtre(prise(air, h * .85), 160), .7, (-.1, .1, 0)[k]), (.0, c, .7, 0), (.03, chante(c, 1560 * h, .5, 4600, .6), .3, 0), (.045, prise('chop', .78 * h), .6, 0), (.045, unite(chute_grave(.3, 140 * h, 56, .035, .06)), .36, 0))
def parfait():  # la garde claque contre le fourreau : le geste qui termine un duel de cinéma
    c = prise('metalClick', .95)[:int(.16 * SR)]; l = prise('metalLatch', 1.15); return poser((0, l, .7, 0), (0, c, .4, .1), (0, chante(l, 1950, 1.2, 5200), .6, 0), (0, unite(chute_grave(.3, 130, 60, .03, .05)), .2, 0))
def touche():
    d = .9; g = np.tanh(4 * scie(points(d, (0, 98), (d, 31)), d, .02, 3)) * np.exp(-tps(d) / .22); return scene(np.tanh(1.4 * mixer((0, taikos(4, 50, 1.1, .24), 1), (0, unite(filtre(g, 50, 900)), .6), (0, craque(120), .4))), 1.2, .22, 2200)
def refus(): return scene(mixer((0, acier(.4, 500, 3800, 18, .05), .6), (0, craque(160, .15), .5), (0, unite(taiko(.4, 92, .06, .8)), .5)), .8, .18, 3000)
def gronde(d, f, rage=1.):  # gorge d'une bête énorme
    t = tps(d); g = points(d, (0, f * .8), (d * .3, f * 1.3), (d, f * .68)) * (1 + .05 * filtre(A.standard_normal(len(t)), None, 9) * 40); s = scie(g, d, .03, 4); r = np.tanh(3 * s * (1 + rage * .9 * np.sin(2 * np.pi * np.cumsum(g * .5) / SR))) + .6 * A.standard_normal(len(t)) * (.5 + .5 * s)
    return unite(filtre(r, 60, 420) + 1.2 * filtre(r, 520, 900) + .55 * filtre(r, 1300, 2300)) * points(d, (0, 0), (d * .14, 1), (d * .55, .8), (d, 0)) ** 1.2
def panda(): return scene(mixer((0, gronde(1.05, 78), .9), (0, taikos(3, 54, 1.1, .22), .7)), 1.3, .26, 2800)
def depart(): return scene(mixer(*[(a, taikos(4, f, 1.2, .24), v) for a, f, v in ((0, 74, .45), (.18, 74, .55), (.36, 74, .7), (.54, 74, .8))], (.1, aspire(.66, 3000), .3), (.76, taikos(7, 48, 2, .5), 1), (.76, unite(cuivres(36.7, 2.2, .9)), .55), (.76, acier(1.4, 1500, 8500, 30, .3), .2)), 2.4, .4, 3400)
def niveau(): return scene(mixer((0, taikos(4, 70, 1.1, .22), .6), (.17, taikos(6, 50, 1.8, .42), 1), (.17, unite(cuivres(36.7, 1.9, .75)), .45), (.34, unite(shaku(LA, 1.7, .7)), .36)), 2.2, .38, 3400)
def geant(): return scene(mixer((0, gronde(2.1, 52, 1.3), 1), (0, taikos(6, 44, 2, .5), .8), (.1, unite(cuivres(34.6, 2.6, .7)), .45)), 2.8, .42, 2600)
def fin(): return scene(mixer((0, taikos(6, 46, 2.2, .55), 1), (0, unite(chute_grave(3, 90, 27, .5, 1.2)), .7), (.05, unite(cloche(73.4, 5, 2.4)), .35), (.55, unite(shaku(LA, 1.5, .7)), .3), (1.7, unite(shaku(RE, 2.6, .8, .06, .09)), .36)), 3.2, .46, 3000)
def record(): return scene(mixer(*[(i * .09, taikos(3, 72, .9, .16), .25 + i * .08) for i in range(7)], (.64, taikos(7, 48, 2.2, .55), 1), (.64, unite(cuivres(36.7, 3.2)), .6), (.7, unite(shaku(SOL, .75, .6)), .3), (1.25, unite(shaku(LA, .75, .6)), .32), (1.8, unite(shaku(RE * 2, 2.4, .55)), .36)), 3, .44, 3600)
def message(): return scene(mixer((0, boisclair(330, .022), .7), (0, unite(chute_grave(.35, 130, 73, .03, .07)), .6)), .7, .16, 2200)

EFFETS = {'lame-1': degaine, 'lame-2': fend, 'lame-3': vif, 'impact': impact, 'choc': choc, 'papier': papier, 'manette': manette,
  'haie-1': lambda: haie(0), 'haie-2': lambda: haie(1), 'chute': chute, 'feuilles': feuilles, 'allume': allume, 'envers': envers, 'titre': titre, 'cloche': grande_cloche,
  'feu': feu, 'foudre': foudre, 'jade': jade, 'arc': arc, 'marteau': marteau, 'piece': piece, 'tranche-1': lambda: tranche(0), 'tranche-2': lambda: tranche(1), 'tranche-3': lambda: tranche(2),
  'parfait': parfait, 'touche': touche, 'refus': refus, 'panda': panda, 'depart': depart, 'niveau': niveau, 'geant': geant, 'fin': fin, 'record': record, 'message': message}

# ───── ambiances : boucles sans couture (le bruit est calculé en rond, les sons qui dépassent reviennent au début)
MARGE = .12  # secondes répétées de chaque côté, le mp3 décale un peu le son ; src/son.js boucle à l'intérieur
def fond(d, *bandes):  # bruit en rond, chaque bande : (fréquence, largeur en octaves, volume)
    n = int(d * SR); f = np.fft.rfftfreq(n, 1 / SR); g = sum(v * np.exp(-((np.log2(np.maximum(f, 8)) - np.log2(c)) / l) ** 2) for c, l, v in bandes)
    x = np.fft.irfft(g * np.exp(2j * np.pi * A.random(len(f))), n); return x / np.sqrt(np.mean(x ** 2))
def houle(d, cycles, bas=.3):  # volume qui va et vient, en rond lui aussi
    t = tps(d); x = sum(np.sin(2 * np.pi * c * t / d + A.uniform(0, 6.28)) for c in cycles) / len(cycles); return bas + (1 - bas) * (.5 + .5 * x)
class Boucle:
    def __init__(s, d): s.d = d; s.n = int(d * SR); s.x = np.zeros((2, s.n))
    def mettre(s, son, v=1, pan=0, t=0):
        son = np.atleast_2d(son); i = (int(t * SR) + np.arange(son.shape[1])) % s.n
        for c, g in ((0, np.sqrt((1 - pan) / 2)), (1, np.sqrt((1 + pan) / 2))): np.add.at(s.x[c], i, son[min(c, len(son) - 1)] * v * g * 1.41)
        return s

def nappe(b, notes, v, haut=900, cycles=(1, 2, 3)):  # synthé tenu, en rond : chaque note fait un nombre entier d'ondes
    t = tps(b.d); L = []
    for c in (0, 1):
        x = np.zeros(b.n)
        for f in notes:
            for k in (-1, 0, 1):
                g = (round(f * b.d) + k) / b.d
                for h in range(1, int(haut / g) + 1): x += np.sin(2 * np.pi * g * h * t + A.uniform(0, 6.28)) / h / (1 + (g * h / haut * 1.6) ** 4)
        L.append(x / np.sqrt(np.mean(x ** 2)) * houle(b.d, cycles, .35))
    b.x += v * np.array(L); return b
def pompe(b, coups, creux=.8, tenue=.13):  # tout s'efface un instant sous la grosse caisse, puis revient : la respiration de l'électro
    t = tps(b.d); e = np.ones(b.n)
    for c in coups: e = np.minimum(e, 1 - creux * np.exp(-((t - c) % b.d) / tenue))
    b.x *= e; return b
def basse(f, d, clair=.5):  # basse de synthé qui gronde
    t = tps(d); x = np.tanh(2.4 * unite(scie(f, d, .012, 4) + .8 * np.sin(2 * np.pi * f / 1 * t))); return unite(ouvre(x, points(d, (0, clair), (d * .35, clair * .55), (d, clair * .2)), 110, 2600)) * np.minimum(1, t / .004) * points(d, (0, 1), (d * .85, .85), (d, 0))
charley = lambda d=.05: unite(filtre(acier(.16, 5200, 13000, 24, .05) + .5 * filtre(A.standard_normal(int(.16 * SR)), 6500), 5200) * np.exp(-tps(.16) / d))
def claque(): return unite(salle(mixer((0, boisclair(620, .016), .7), (.008, unite(filtre(A.standard_normal(int(.25 * SR)), 700, 5200) * np.exp(-tps(.25) / .05)), .7), (0, unite(taiko(.3, 170, .05, 1)), .5)), .9, .5, 4200)[:int(.55 * SR)])
def goutte(f, temps_, fois=5): return unite(echo(filtre(corde(f, 1.1, .42, .1, .75, .012), 110, 2600), temps_, fois, .55, 2200))  # koto pincé, noyé dans l'écho
def battre(bpm, mesures, grosse, mains, aigus, lignes, koto, flute, fort=1., taiko_=()):
    """Une mesure = 16 pas. grosse, mains, taiko_ : pas joués par mesure (motifs répétés). lignes : (pas, durée, note) de basse par mesure. koto : (mesure, pas, note). flute : (mesure, pas, note, temps)."""
    n = 60 / bpm; q = n / 4; b = Boucle(mesures * 4 * n); dessous = Boucle(mesures * 4 * n); pas = lambda m, s: (m * 16 + s + (.16 if s % 2 else 0)) * q; coups = []
    kick = unite(chute_grave(.9, 150, 41, .04, .3) + .25 * filtre(A.standard_normal(int(.9 * SR)), 900, 5000) * np.exp(-tps(.9) / .006)); mc = [claque() for _ in range(3)]; gros = [unite(salle(taikos(5, 52, 1.4, .34), 1.5, .35, 2600)) for _ in range(3)]; sec = [unite(taiko(.35, 118, .06, 1)) for _ in range(3)]
    for m in range(mesures):
        for s, v in grosse[m % len(grosse)]: b.mettre(kick, .52 * v, 0, pas(m, s)); coups.append(pas(m, s))
        for s, v in mains[m % len(mains)]: b.mettre(mc[m % 3], .25 * v, .08, pas(m, s))
        for s, v in aigus[m % len(aigus)]: b.mettre(charley(.05 if s % 4 == 2 else .024), .085 * v * A.uniform(.75, 1.1), .35 if s % 4 else -.3, pas(m, s))
        for s, v in taiko_[m % len(taiko_)] if taiko_ else (): b.mettre(gros[(m + s) % 3] if v > .5 else sec[s % 3], .36 * v, -.25 if s % 4 else .2, pas(m, s))
        for s, l, f in lignes[m % len(lignes)]: dessous.mettre(basse(f, l * q, .55), .3 * fort, 0, pas(m, s))
    nappe(dessous, (73.42, 110), .05, 700); pompe(dessous, coups); b.x += dessous.x
    for m, s, f in koto: b.mettre(goutte(f, 3 * q), .15, -.35 if s % 8 < 4 else .35, pas(m, s))
    for m, s, f, l in flute: b.mettre(scene(unite(shaku(f, l * n, .75)), 3, .6, 3200), .085, .15, pas(m, s))
    return b
D, EB, G_, A_, BB, C_ = 36.71, 38.89, 49., 55., 58.27, 32.7
def tambours(): return battre(92, 8, [[(0, 1), (7, .6), (10, .85)], [(0, 1), (3, .5), (10, .9), (14, .55)]], [[(8, 1)]], [[(s, 1 if s % 4 == 2 else .5) for s in range(0, 16, 2)], [(s, 1 if s % 4 == 2 else .5) for s in (0, 2, 4, 6, 8, 10, 11, 12, 13, 14, 15)]],
  [[(0, 6, D * 2), (10, 5, D * 2)], [(0, 6, D * 2), (10, 3, EB * 2), (14, 2, D * 2)], [(0, 6, BB), (10, 5, BB)], [(0, 6, A_), (10, 5, A_)]], [(0, 4, RE), (1, 6, MIB), (3, 4, LA / 2), (4, 4, RE), (5, 6, SOL), (7, 2, MIB)], [(2, 0, LA, 6), (6, 0, RE, 7)], 1, [[(0, 1)], [(12, .4), (13, .35), (14, .6), (15, .45)], [(0, .9), (6, .6)], [(8, .5), (10, .45), (12, .7), (13, .5), (14, .8), (15, .6)]])
def tambours_vifs(): return battre(126, 8, [[(0, 1), (4, .9), (8, 1), (12, .9)], [(0, 1), (4, .9), (8, 1), (12, .9), (15, .5)]], [[(4, .8), (12, 1)]], [[(s, 1 if s % 4 == 2 else .4) for s in range(16)]],
  [[(s, 1.7, D * 2) for s in (2, 3, 6, 7, 10, 11, 14, 15)], [(s, 1.7, f) for s, f in ((2, D * 2), (3, D * 2), (6, EB * 2), (7, EB * 2), (10, D * 2), (11, D * 2), (14, C_ * 2), (15, C_ * 2))], [(s, 1.7, BB) for s in (2, 3, 6, 7, 10, 11, 14, 15)], [(s, 1.7, A_) for s in (2, 3, 6, 7, 10, 11, 14, 15)]],
  [(0, 0, RE), (0, 11, MIB), (2, 6, LA / 2), (4, 0, RE), (4, 11, SOL), (6, 6, MIB)], [(3, 0, LA, 4), (6, 0, RE * 1.5, 7)], .95, [[(0, 1), (3, .4), (6, .6), (11, .45), (14, .6)], [(0, .9), (3, .45), (6, .6), (8, .8), (10, .5), (12, .7), (13, .5), (14, .8), (15, .6)]])
def vent():
    b = Boucle(24)
    for p in (-.6, .6): b.mettre(fond(24, (330, .9, 1), (1300, .8, .3)) * houle(24, (1, 2, 3, 5), .15), .05, p)
    nappe(b, (36.71, 73.42, 110), .05, 600)
    for a, f, l, p in ((2, RE, 4, -.2), (13, LA / 2, 3, .3), (16.2, MIB / 2 * 2, 4.5, 0)): b.mettre(scene(unite(shaku(f, l, .9)), 4, .7, 2600), .085, p, a)
    for a, f, p in ((7.5, RE / 2, .35), (10, MIB, -.35), (21, LA / 2, .3)): b.mettre(goutte(f, .5), .11, p, a)
    for a in (0, 12): b.mettre(scene(taikos(4, 44, 2.2, .5), 4, .6, 900), .2, 0, a)
    return b
def nuit():
    n = .75; b = Boucle(24); c = Boucle(24)
    for p in (-.7, .7): b.mettre(fond(24, (220, .9, 1), (1100, .9, .25)) * houle(24, (1, 3, 4), .25), .04, p)
    t = tps(24); b.mettre(np.sin(2 * np.pi * 4150 * t) * filtre(((np.sin(2 * np.pi * 28 * t / 24) > .25) * (.5 - .5 * np.cos(2 * np.pi * 34 * t))).astype(float), None, 300) * houle(24, (1, 2), .1), .008, -.6)
    nappe(c, (73.42, 110, 146.8), .05, 650); pompe(c, [i * 2 * n for i in range(16)], .6, .25); b.x += c.x
    for i in range(16): b.mettre(unite(chute_grave(.8, 70, 36.7, .05, .24)), .2 if i % 2 == 0 else .12, 0, i * 2 * n)  # un cœur, très bas
    for i, k in enumerate((RE, 0, LA / 2, 0, MIB, 0, 0, RE / 2, 0, 0, SOL, 0, RE, 0, 0, 0)):
        if k: b.mettre(goutte(k, n * .75), .085, -.4 if i % 4 < 2 else .4, i * 2 * n + n)
    for i in (5, 13): b.mettre(scene(boisclair(560, .02), 3.4, .9, 2400), .1, .3, i * 2 * n)
    return b
def brasier():
    n = .75; b = Boucle(24); c = Boucle(24)
    for p in (-.5, .5): b.mettre(fond(24, (100, .9, 1), (380, .8, .4)) * houle(24, (3, 8, 15, 22), .45), .06, p); b.mettre(crepite(24, 18, 900, 7000, .004, True), .38, p)
    for i in range(32): c.mettre(basse((D, D, D, EB, D, D, BB / 2, A_ / 2)[i // 4] * 2, n * .9, .28 + .2 * (i % 4 == 0)), .15, 0, i * n)
    nappe(c, (73.42, 110), .05, 800); pompe(c, [i * 4 * n for i in range(8)], .8, .2); b.x += c.x
    for m in range(8):
        for s, v in ((0, 1), (2.5, .55)) if m % 2 == 0 else ((0, .8), (1.5, .4), (3, .5), (3.5, .6)): b.mettre(scene(taikos(5, 48, 1.6, .38), 2.4, .5, 1800), .2 * v, (-.2, .2)[m % 2], (m * 4 + s) * n)
    b.mettre(scene(unite(shaku(RE, 5, .8)), 4, .7, 2600), .07, .2, 9); return b
def pluie():
    n = .75; b = Boucle(24); c = Boucle(24)
    for p in (-.8, .8): b.mettre(fond(24, (4200, 1.2, 1), (900, 1, .5)) * houle(24, (1, 2, 5), .6), .034, p)
    for a, p in ((4, .35), (16.5, -.4)): b.mettre(unite(filtre(np.cumsum(A.standard_normal(int(5 * SR))) * .02, 30, 190)) * points(5, (0, 0), (.4, 1), (1.8, .5), (5, 0)), .22, p, a)  # l'orage, au loin
    nappe(c, (65.4, 98, 155.6), .055, 620)
    for i in range(16): b.mettre(unite(chute_grave(.8, 75, 38, .05, .22)), .17 if i % 4 == 0 else .07, 0, i * 2 * n)
    pompe(c, [i * 8 * n for i in range(4)], .6, .3); b.x += c.x
    for a, f, p in ((3, SOL / 2, -.4), (7.5, MIB, .4), (10.5, RE, -.3), (15, LA / 2, .4), (19.5, MIB / 2, -.4)): b.mettre(goutte(f, .5625, 6), .1, p, a)
    return b
def salon():  # la partie en cours, entendue depuis le canapé : la même électro, derrière une télé étouffée
    j = tambours(); b = Boucle(j.d); m = np.tile(j.x.mean(0), 2); b.mettre(filtre(m, 90, 620, 2)[b.n:], .8, .1); b.mettre(filtre(m, 900, 2200)[b.n:], .12, .25); b.mettre(fond(j.d, (110, .6, 1), (700, 1.1, .2)), .02)
    for a, p in ((2.1, -.6), (2.5, -.55), (11.7, .6), (12.1, .6)): b.mettre(crepite(.16, 260, 900, 5000, .004), .16, p, a)
    return b
AMBIANCES = {'vent': vent, 'nuit': nuit, 'brasier': brasier, 'pluie': pluie, 'salon': salon, 'tambours': tambours, 'tambours-vifs': tambours_vifs}

LAMES = {'lame-1', 'lame-2', 'lame-3', 'choc', 'parfait', 'tranche-1', 'tranche-2', 'tranche-3'}  # ni saturation ni compression forte : le métal garde son grain
def presence(x, cible=-6.):  # un téléphone ne rend rien sous 250 Hz : on remonte le reste jusqu'à ce que le son existe aussi chez lui
    h = np.stack([filtre(c, 250) for c in np.atleast_2d(x)]); r = lambda y: np.sqrt(np.mean(y ** 2)) + 1e-9; g = np.clip(dB(cible) * r(x) / r(h), 1, 4.5); return x + (g - 1) * h

def ecrire(nom, x, debit):
    x = np.atleast_2d(x).astype(np.float32); p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', debit, os.path.join(SORTIE, nom + '.mp3')], input=x.T.tobytes()); assert p.returncode == 0
def faire(nom):
    graine(nom)
    if nom in EFFETS:
        x = filtre(EFFETS[nom](), 45) if nom in LAMES else presence(filtre(EFFETS[nom](), 30)); g = .6 if nom in LAMES else 1.5; x = np.tanh(g * unite(x)) / np.tanh(g); e = np.abs(x).max(0) > dB(-46); x = x[:, :x.shape[1] - np.argmax(e[::-1])]; f = min(x.shape[1], int(.12 * SR)); x[:, -f:] *= np.linspace(1, 0, f) ** 1.5; ecrire(nom, x * dB(-3), '128k' if nom in LAMES else '80k'); return nom, round(x.shape[1] / SR, 2), None
    b = AMBIANCES[nom](); x = presence(b.x, -5.); x = x / np.sqrt(np.mean(x ** 2)) * dB(-20); c = np.max(np.abs(x)); x = .85 * np.tanh(x / .85)  # seuls les pics plient
    m = int(MARGE * SR); ecrire(nom, np.concatenate([x[:, -m:], x, x[:, :m]], 1), '80k'); return nom, round(b.d, 4), round(float(c), 2)
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    os.makedirs(SORTIE, exist_ok=True); L = sys.argv[1:] or [*AMBIANCES, *EFFETS]
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(faire, L): print(*r)
