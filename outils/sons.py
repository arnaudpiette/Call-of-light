# Fabrique tous les sons du site, sans aucun enregistrement : bruit filtré, métal, peaux et cordes calculés.
# python3 outils/sons.py [noms...]   -> src/sons/*.mp3 (numpy, scipy, ffmpeg)
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, istft, sosfilt, stft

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
def bambou(f=520, tenue=.05):
    t = tps(.35); x = np.zeros_like(t)
    for r, a, k in ((1, 1, 1), (2.71, .5, .5), (5.2, .22, .3), (.56, .55, 1.3)): x += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (tenue * k))
    return (x + .4 * filtre(A.standard_normal(len(t)), 500, 5000) * np.exp(-t / .004)) * np.minimum(1, t / .0006)
def crepite(d, densite, bas=1400, haut=9000, tenue=.003, boucle=False):  # braises, étincelles
    n = int(d * SR); x = np.zeros(n); k = A.poisson(densite * d)
    for p in A.integers(0, n, k):
        m = int(tenue * A.uniform(.5, 5) * SR); e = A.standard_normal(m) * np.exp(-np.arange(m) / (m * .25)) * min(A.pareto(2.2), 3) * .3; i = np.arange(p, p + m)
        if boucle: np.add.at(x, i % n, e)
        else: j = i < n; x[i[j]] += e[j]
    return filtre(x, bas, haut)
def salle(x, tenue=.9, melange=.25, clair=5200, avant=.012):  # la pièce autour du son
    x = taire(x); n = int(tenue * 2.2 * SR); h = filtre(A.standard_normal(n), 160, clair) * np.exp(-np.arange(n) / SR / (tenue / 3.2)); h /= np.sqrt(np.sum(h ** 2))
    y = np.zeros(len(x) + n); y[:len(x)] += x; r = fftconvolve(x, h) * melange * 1.0; p = int(avant * SR); m = min(len(r), len(y) - p); y[p:p + m] += r[:m]; return y
def mixer(*pistes):  # (instant, son, volume)
    n = max(int(t * SR) + len(s) for t, s, _ in pistes); y = np.zeros(n)
    for t, s, v in pistes: i = int(t * SR); y[i:i + len(s)] += v * taire(s)
    return y
unite = lambda x: x / (np.max(np.abs(x)) + 1e-9)

# ───── effets
LAME = [1, 1.49, 2.07, 2.71, 3.33, 4.13, 5.02, 5.9]
def lame(h=1., aigu=2350):
    d = .46; air = unite(souffle(d, ((0, 620 * h), (.13, 5200 * h), (.24, 3200 * h), (d, 900)), ((0, 0), (.05, .18), (.12, 1), (.2, .45), (d, 0)), .62))
    fil = unite(metal(1.5, aigu * h, LAME, .42, .78)); frotte = unite(souffle(.2, ((0, 5200), (.2, 9800)), ((0, 0), (.03, 1), (.2, 0)), .4))
    return salle(mixer((0, air, .9), (.085, fil, .2), (.05, frotte, .28)), 1.2, .22)
def impact():
    t = tps(1.5); sub = np.sin(2 * np.pi * np.cumsum(44 + 70 * np.exp(-t / .05)) / SR) * np.exp(-t / .42); boum = filtre(A.standard_normal(len(t)), 110, 620) * np.exp(-t / .17)
    return salle(np.tanh(1.7 * (.62 * sub + 1.5 * boum) + .5 * filtre(A.standard_normal(len(t)), 900, 6000) * np.exp(-t / .02)), 1.6, .3, 2600)
def choc():
    c = unite(metal(2.6, 830, [1, 1.34, 1.83, 2.29, 2.94, 3.61, 4.43, 5.2, 6.35, 7.6, 9.1, 11.2], .95, .9)); d = unite(metal(2.2, 1270, [1, 1.58, 2.24, 3.17, 4.6, 6.1, 8.3], .7, .88))
    cl = filtre(A.standard_normal(int(.06 * SR)), 1800) * np.exp(-tps(.06) / .008)
    return salle(mixer((0, unite(cl), .6), (0, c, .5), (.012, d, .36), (0, unite(impact()), .3), (.04, unite(crepite(1.1, 120) * points(1.1, (0, 1), (1.1, 0))), .2)), 1.9, .3)
def papier():
    d = .95; dech = souffle(d, ((0, 2300), (.5, 3600), (d, 5200)), ((0, 0), (.06, .5), (.5, .85), (.62, 1), (.74, .12), (d, 0)), .95); n = len(dech)
    grain = np.repeat(A.pareto(1.6, n // 190 + 1), 190)[:n]; grain = filtre(np.minimum(grain, 3.2), None, 900)
    return salle(mixer((0, unite(dech * (.25 + np.abs(grain))), .9), (.03, unite(souffle(.8, ((0, 420), (.8, 1500)), ((0, 0), (.5, 1), (.8, 0)), .6)), .35)), .7, .15)
def manette():  # la coque s'ouvre : plastique, ressort, étincelles
    clac = lambda f: unite(bambou(f, .016)); r = tps(.5); ressort = np.sin(2 * np.pi * (900 + 260 * np.sin(2 * np.pi * 23 * r)) * r) * np.exp(-r / .11)
    return salle(mixer((0, unite(impact()), .42), (.005, clac(1150), .7), (.05, clac(1630), .35), (.11, clac(890), .4), (.19, clac(2100), .2), (.03, ressort, .1), (.02, unite(crepite(.9, 130) * points(.9, (0, 1), (.9, 0))), .3)), .9, .2)
def haie(k):
    p = [(0, unite(souffle(.5, ((0, 900), (.12, 4300), (.5, 1500)), ((0, 0), (.1, 1), (.5, 0)), .7)), .3)]
    for i in range(5): p.append((.05 + i * .055 + A.uniform(0, .03), unite(bambou(A.uniform(330, 760), A.uniform(.03, .07))), A.uniform(.35, .9)))
    return salle(mixer(*p), 1.1, .25)
def chute():
    p = [(0, unite(souffle(1.9, ((0, 2600), (1.9, 1100)), ((0, 0), (.3, .7), (.9, 1), (1.9, 0)), .9)), .34)]
    for i in range(16): p.append((A.uniform(.1, 1.5), unite(bambou(A.uniform(210, 620), A.uniform(.03, .09))), A.uniform(.2, .8)))
    return salle(mixer(*p, (.75, unite(taiko(1, 52, .2, .3)), .5)), 1.4, .3)
def feuilles(): return salle(unite(souffle(1.7, ((0, 1700), (.8, 3400), (1.7, 2300)), ((0, 0), (.25, .55), (.5, .35), (.9, 1), (1.7, 0)), .85)) * (.6 + .4 * np.abs(filtre(A.standard_normal(int(1.7 * SR)), None, 14) * 22).clip(0, 1)), .8, .2)
GAMME = [293.66, 311.13, 392, 440, 466.16, 587.33, 622.25, 783.99, 880, 932.33]  # ré, mode in : le Japon des films de sabre
def allume():
    acc = mixer(*[(i * .09, unite(corde(f, 3, 1.7)), .4) for i, f in enumerate((293.66, 440, 587.33, 880))]); nappe = sum(np.sin(2 * np.pi * f * tps(2.6) + i) for i, f in enumerate((146.8, 220, 293.7, 440.9))) * points(2.6, (0, 0), (.7, 1), (2.6, 0)) ** 1.5
    return salle(mixer((0, unite(nappe), .32), (.1, unite(acc), .6), (0, unite(souffle(1.5, ((0, 400), (.7, 5000), (1.5, 7000)), ((0, 0), (.6, 1), (1.5, 0)), .6)), .18)), 2.4, .4)
def envers():
    x = salle(mixer((0, unite(cloche(196, 2.4, 1.2)), .7), (.05, unite(corde(392, 2, 1)), .4), (.3, unite(corde(311.13, 2, 1)), .4), (.55, unite(corde(293.66, 2, 1)), .4)), 1.4, .4)[:int(2.6 * SR)]
    return x[::-1] * np.minimum(1, np.arange(len(x))[::-1] / (.03 * SR)) * np.minimum(1, np.arange(len(x)) / (.2 * SR))
def titre(): return salle(mixer((0, unite(taiko(1.6, 54, .5, .5, 2)), 1), (.02, unite(impact()), .4), (.03, unite(cloche(98, 6, 3)), .55), (.2, unite(souffle(1.6, ((0, 500), (1.6, 3500)), ((0, 0), (.3, 1), (1.6, 0)), .8)), .14)), 2.6, .35)
def feu():
    fl = unite(souffle(1.05, ((0, 190), (.16, 820), (.5, 420), (1.05, 220)), ((0, 0), (.1, 1), (.35, .55), (1.05, 0)), .95))
    return salle(mixer((0, fl, .85), (.02, unite(lame(.86)), .5), (.06, unite(crepite(1.1, 90) * points(1.1, (0, 1), (1.1, 0))), .32)), 1, .2)
def foudre():
    d = .75; n = int(d * SR); x = A.standard_normal(n); g = np.zeros(n); i = 0
    while i < n: m = int(SR / A.uniform(55, 190)); g[i:i + m // 2] = A.uniform(.2, 1); i += m
    arc = filtre(x * g, 1100, 11000) * points(d, (0, 1), (.08, .9), (.3, .3), (.36, .8), (d, 0)); ton = filtre(np.cumsum(A.standard_normal(int(1.7 * SR))) * .02, 80, 420, 2) * points(1.7, (0, 0), (.06, 1), (.5, .5), (1.7, 0))
    ch = mixer(*[(.03 + j * .028, unite(metal(.2, A.uniform(2500, 4600), [1, 1.7, 2.6], .03)), A.uniform(.1, .3)) for j in range(9)])
    return salle(mixer((0, unite(arc), .62), (.02, unite(ton), .5), (0, ch, .6)), 1.5, .26)
def jade():
    d = .95; tour = .5 + .5 * np.sin(2 * np.pi * np.cumsum(points(d, (0, 7), (.7, 19), (d, 12))) / SR); vol = unite(souffle(d, ((0, 700), (.55, 2600), (d, 1300)), ((0, 0), (.15, .6), (.6, 1), (d, 0)), .6) * (.15 + tour))
    ver = mixer(*[(.5 + j * .035, unite(metal(1.4, f, [1, 2.76, 5.4], .5, .4)), .3) for j, f in enumerate((1174.7, 1760, 2349.3, 1318.5))])
    return salle(mixer((0, vol, .75), (0, ver, .5), (.5, unite(taiko(.7, 80, .13, .5)), .45)), 1.3, .28)
def arc():
    def tir(h): return mixer((0, unite(corde(132 * h, .6, .16, .3, .7, .12)), .7), (0, unite(bambou(300 * h, .03)), .4), (.012, unite(souffle(.5, ((0, 1900), (.09, 5600), (.5, 2400)), ((0, .1), (.05, 1), (.5, 0)), .45)), .5))
    return salle(mixer((0, tir(1), .8), (.15, tir(1.1), .7), (.5, unite(bambou(240, .05)), .5), (.64, unite(bambou(270, .05)), .4)), 1, .22)
def marteau(): return salle(mixer((0, unite(metal(1.5, 1130, [1, 1.53, 2.42, 3.1, 4.4, 5.9], .5, .7)), .6), (0, unite(bambou(420, .02)), .5), (.01, unite(crepite(.6, 90) * points(.6, (0, 1), (.6, 0))), .2)), 1.2, .25)
def piece(): return salle(mixer(*[(t, unite(metal(.8, f, [1, 2.42, 3.9], .22, .6)), v) for t, f, v in ((0, 2093, .6), (.07, 2637, .7), (.15, 3136, .45))]), .9, .2)
# ───── mini-jeu
def tranche(h):
    air = unite(souffle(.22, ((0, 900 * h), (.06, 5200 * h), (.22, 1300)), ((0, .1), (.045, 1), (.22, 0)), .6)); t = tps(.2); mat = filtre(A.standard_normal(len(t)), 140, 1500) * np.exp(-t / .03) + .9 * np.sin(2 * np.pi * np.cumsum(95 * h + 130 * np.exp(-t / .018)) / SR) * np.exp(-t / .055)
    return salle(mixer((0, air, .6), (.035, unite(mat), .85), (.035, unite(metal(.7, 2600 * h, LAME[:6], .17, .75)), .16)), .6, .14)
def parfait(): return salle(mixer((0, unite(corde(1174.7, 1.1, .5)), .5), (.055, unite(corde(1760, 1.1, .5)), .6), (.055, unite(metal(.9, 3520, [1, 2.1], .22, .4)), .12)), .9, .24)
def touche():
    t = tps(.8); g = np.sign(np.sin(2 * np.pi * np.cumsum(points(.8, (0, 92), (.8, 46))) / SR)) * np.exp(-t / .2); return salle(np.tanh(mixer((0, unite(taiko(.8, 58, .2, .9)), 1), (0, unite(filtre(g * (1 + .6 * A.standard_normal(len(t))), 60, 620)), .6))), .7, .16, 2400)
def refus(): return salle(mixer((0, unite(metal(.4, 610, [1, 1.47, 2.3, 3.9], .055, .8)), .7), (0, unite(bambou(300, .03)), .5)), .4, .12)
def panda():  # on ne touche pas aux pandas : le ressort le dit
    t = tps(.8); f = points(.8, (0, 410), (.12, 190), (.8, 105)) * (1 + .09 * np.sin(2 * np.pi * 13 * t)); b = np.sin(2 * np.pi * np.cumsum(f) / SR); return salle(mixer((0, unite((b + .35 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * np.exp(-t / .24)), .75), (0, unite(taiko(.8, 70, .18, .7)), .7)), .5, .14)
def depart(): return salle(mixer(*[(t, unite(taiko(1.2, f, .3, .6)), v) for t, f, v in ((0, 84, .55), (.17, 84, .65), (.34, 84, .8), (.68, 56, 1))], (.68, unite(impact()), .35)), 1.3, .26)
def niveau(): return salle(mixer((0, unite(taiko(1, 88, .24, .6)), .6), (.15, unite(taiko(1.4, 60, .36, .6)), 1), (.15, unite(corde(293.66, 1.8, .8)), .4), (.27, unite(corde(440, 1.8, .8)), .4), (.39, unite(corde(587.33, 1.8, .9)), .45)), 1.2, .26)
def geant():
    t = tps(1.5); f = points(1.5, (0, 58), (.5, 74), (1.5, 44)) * (1 + .03 * np.sin(2 * np.pi * 6 * t)); s = 2 * ((np.cumsum(f) / SR) % 1) - 1; r = s * (1 + .9 * filtre(A.standard_normal(len(t)), None, 60) * 12); x = filtre(r, 70, 480) + 1.1 * filtre(r, 620, 1300)
    return salle(mixer((0, unite(np.tanh(2 * unite(x))) * points(1.5, (0, 0), (.25, 1), (.9, .8), (1.5, 0)), .8), (0, unite(taiko(1.4, 50, .45, .5)), .8)), 1.6, .3, 2600)
def fin(): return salle(mixer((0, unite(taiko(1.6, 50, .5, .5)), .9), (.02, unite(cloche(82.4, 5, 2.4)), .7), (.4, unite(corde(440, 2, 1)), .3), (.72, unite(corde(392, 2, 1)), .3), (1.08, unite(corde(293.66, 2.6, 1.4)), .38)), 2.2, .35)
def record(): return salle(mixer(*[(i * .085, unite(corde(f, 2.2, 1.1)), .5) for i, f in enumerate((293.66, 440, 587.33, 622.25, 783.99, 880, 1174.7))], (.6, unite(cloche(293.66, 2.6, 1)), .22)), 1.6, .32)
def message():
    t = tps(.16); return salle(mixer((0, np.sin(2 * np.pi * 587.33 * t) * np.exp(-t / .03), .6), (.055, np.sin(2 * np.pi * 880 * t) * np.exp(-t / .04), .6)), .35, .14, 3000)

EFFETS = {'lame-1': lame, 'lame-2': lambda: lame(.84, 2120), 'lame-3': lambda: lame(1.14, 2600), 'impact': impact, 'choc': choc, 'papier': papier, 'manette': manette,
  'haie-1': lambda: haie(0), 'haie-2': lambda: haie(1), 'chute': chute, 'feuilles': feuilles, 'allume': allume, 'envers': envers, 'titre': titre, 'cloche': lambda: salle(cloche(146.83, 5, 2.3), 2.4, .35),
  'feu': feu, 'foudre': foudre, 'jade': jade, 'arc': arc, 'marteau': marteau, 'piece': piece, 'tranche-1': lambda: tranche(1), 'tranche-2': lambda: tranche(.86), 'tranche-3': lambda: tranche(1.17),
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
def grave(b, notes, v, cycles=(1, 2)):
    t = tps(b.d)
    for k, f in enumerate(notes):
        f = round(f * b.d) / b.d  # un nombre entier d'ondes : la boucle ne claque pas
        for c in (0, 1): b.x[c] += v / (1 + k * .6) * (np.sin(2 * np.pi * f * t + c * .6) + .3 * np.sin(4 * np.pi * f * t)) * houle(b.d, [q + k for q in cycles], .35)
def vent():
    b = Boucle(16)
    for p in (-.6, .6): b.mettre(fond(16, (480, .8, 1), (1900, .7, .35)) * houle(16, (1, 2, 3, 5), .15), .05, p)
    for t, n, p in ((.6, 0, -.3), (3.1, 3, .25), (4.2, 4, .1), (8.5, 5, -.2), (11.4, 2, .35), (12.5, 1, 0)): b.mettre(salle(unite(corde(GAMME[n], 3.4, 1.7)), 3, .55), .13, p, t)
    return b
def nuit():
    b = Boucle(16)
    for p in (-.7, .7): b.mettre(fond(16, (260, .8, 1), (1400, .9, .3)) * houle(16, (1, 3, 4), .25), .05, p)
    for f, p, v, k in ((4150, -.6, .02, 20), (4480, .5, .014, 24), (3720, .1, .009, 15)):  # grillons
        t = tps(16); ch = (np.sin(2 * np.pi * k * t / 16) > .25) * (.5 - .5 * np.cos(2 * np.pi * 34 * t)); b.mettre(np.sin(2 * np.pi * f * t) * filtre(ch.astype(float), None, 300) * houle(16, (1, 2), .2), v, p)
    grave(b, (73.42, 110), .035); b.mettre(salle(unite(bambou(350, .07)), 2.6, .6), .16, -.35, 6.4); b.mettre(salle(unite(corde(293.66, 3, 1.5)), 3, .7), .05, .4, 11.2)
    return b
def brasier():
    b = Boucle(14)
    for p in (-.5, .5): b.mettre(fond(14, (110, .9, 1), (420, .8, .4)) * houle(14, (2, 5, 9, 13), .45), .075, p); b.mettre(crepite(14, 22, 1100, 8500, .004, True), .5, p)
    grave(b, (55, 82.5), .045)
    for t in (2.2, 9.2): b.mettre(salle(unite(taiko(1.4, 50, .42, .2)), 2.4, .6, 1400), .13, 0, t)
    return b
def pluie():
    b = Boucle(14)
    for p in (-.8, .8): b.mettre(fond(14, (5200, 1.1, 1), (1500, 1, .4)) * houle(14, (1, 2, 5), .6), .036, p)
    for _ in range(70): f = A.uniform(900, 2600); t = tps(.07); b.mettre(np.sin(2 * np.pi * np.cumsum(f * (1 + .8 * t / .07)) / SR) * np.exp(-t / .012), A.uniform(.01, .05), A.uniform(-.9, .9), A.uniform(0, 14))
    ton = filtre(np.cumsum(A.standard_normal(int(4 * SR))) * .02, 35, 150); b.mettre(unite(ton) * points(4, (0, 0), (.5, 1), (1.6, .5), (4, 0)), .16, .3, 5); grave(b, (61.7, 92.5), .035); return b
def salon():
    b = Boucle(12.8); pas = .2; air = [0, 0, 3, 0, 5, 0, 3, 2, 0, 0, 3, 0, 6, 5, 3, 0, 2, 2, 4, 0, 5, 0, 4, 2, 0, 3, 5, 7, 5, 3, 2, 0]; tele = Boucle(12.8)
    for i in range(64):  # la télé, derrière : une vieille console, étouffée
        k = air[i % 32]; t = tps(.19)
        if k or i % 4 == 0: f = GAMME[k] * (1 if i < 32 else 1.0); tele.mettre(np.sign(np.sin(2 * np.pi * f * t)) * np.exp(-t / .09), .2, 0, i * pas)
        if i % 4 == 0: tele.mettre(np.sign(np.sin(2 * np.pi * [73.4, 73.4, 98, 110][i // 8 % 4] * t)) * np.exp(-t / .12), .3, 0, i * pas)
        if i % 8 == 4: tele.mettre(A.standard_normal(len(t)) * np.exp(-t / .03), .25, 0, i * pas)
    m = np.tile(tele.x[0], 2); b.mettre(filtre(m, 130, 720, 3)[b.n:], .17, .2); b.mettre(fond(12.8, (120, .5, 1), (900, 1.1, .25)), .02)
    for t, p in ((2.1, -.6), (2.35, -.55), (7.7, .6), (7.95, .6), (8.2, .55)): b.mettre(crepite(.16, 260, 1500, 7000, .004), .22, p, t)  # quelqu'un mange des chips
    return b
def tambours(bpm, vif):
    n = 60 / bpm; b = Boucle(n * 16); q = n / 4
    for m in range(4):
        o = m * 4 * n
        for t, v in ((0, 1), (6, .62), (8, .9), (11, .5), (14, .6)) if not vif else ((0, 1), (3, .6), (6, .8), (8, .95), (10, .55), (11, .6), (14, .8), (15, .5)): b.mettre(salle(unite(taiko(1.1, 58 + A.uniform(-1, 1), .28, .5, 1.8)), .9, .2, 2600), .3 * v, -.12, o + t * q)
        for s in range(16):  # petit tambour aigu
            v = (.9 if s % 4 == 0 else .35 if s % 2 == 0 else .2 if vif else .1) * A.uniform(.8, 1.1); b.mettre(unite(taiko(.2, 235, .035, 1.1)), .085 * v, .4, o + s * q)
        if m == 3:
            for s in range(8): b.mettre(unite(taiko(.6, 96, .14, .8)), .05 + .02 * s, .1, o + (8 + s) * q)
        b.mettre(unite(metal(.5, 1980, [1, 2.4, 3.9], .12, .6)), .05, .6, o + 4 * q); b.mettre(unite(metal(.5, 1980, [1, 2.4, 3.9], .12, .6)), .05, .6, o + 12 * q)
        if vif:
            for s, k in enumerate([0, 0, 1, 0, 3, 0, 1, 0, 0, 0, 4, 3, 1, 0, 1, 3] if m % 2 == 0 else [5, 0, 4, 3, 0, 0, 1, 0, 2, 0, 1, 0, 3, 1, 0, 0]): b.mettre(unite(corde(GAMME[k] / (2 if k == 0 else 1), .5, .2, .07, .62, .01)), .1 if s % 4 else .14, -.45, o + s * q)
    grave(b, (36.7 * 2,), .03); return b
AMBIANCES = {'vent': vent, 'nuit': nuit, 'brasier': brasier, 'pluie': pluie, 'salon': salon, 'tambours': lambda: tambours(112, False), 'tambours-vifs': lambda: tambours(132, True)}

def ecrire(nom, x, debit):
    x = np.atleast_2d(x).astype(np.float32); p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', debit, os.path.join(SORTIE, nom + '.mp3')], input=x.T.tobytes()); assert p.returncode == 0
def faire(nom):
    graine(nom)
    if nom in EFFETS:
        x = unite(EFFETS[nom]()); e = np.abs(x) > dB(-52); x = x[:len(x) - np.argmax(e[::-1])]; f = min(len(x), int(.05 * SR)); x[-f:] *= np.linspace(1, 0, f); ecrire(nom, x * dB(-1.5), '80k'); return nom, round(len(x) / SR, 2), None
    b = AMBIANCES[nom](); x = b.x / np.sqrt(np.mean(b.x ** 2)) * dB(-23); c = np.max(np.abs(x))
    if c > .9: x = .9 * np.tanh(x / .9)  # seuls les pics plient
    m = int(MARGE * SR); ecrire(nom, np.concatenate([x[:, -m:], x, x[:, :m]], 1), '96k'); return nom, round(b.d, 4), round(float(c), 2)
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    os.makedirs(SORTIE, exist_ok=True); L = sys.argv[1:] or [*EFFETS, *AMBIANCES]
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(faire, L): print(*r)
