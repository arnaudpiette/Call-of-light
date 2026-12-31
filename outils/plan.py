# À lancer depuis la racine du dépôt : python3 outils/plan.py DOSSIER   (avant barre.py et jeu.py ; demande opencv)
# Ajoute le plan rond, en haut à droite, aux scènes d'exploration qui n'en ont pas. Le cadre doré vient de src-e4.webp (le marchand),
# la carte est dessinée pour chaque lieu : terrain, eau, maisons, chemin suivi, flèche du joueur, objectif.
# L'image d'origine est gardée dans origine-{n}.webp ; src-{n}.webp reçoit le plan.
import os, sys, shutil, cv2, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as dist
D = sys.argv[1]; K = 1.92; N = 460; CX, CY, R = 1879, 127, 101.5   # centre et rayon du cadre, en repères 2000 x 1125
C = N / 2; r0 = R * K; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); U, V = (xx - C) / r0, (yy - C) / r0; Q = np.hypot(U, V)
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); coin = int(CX * K - C), int(CY * K - C)

# ── le cadre doré du marchand, détouré ──
f = np.asarray(Image.open(f'{D}/src-e4.webp').convert('RGB')).astype(np.float32)[coin[1]:coin[1] + N, coin[0]:coin[0] + N]
or_ = np.clip((f.max(2) - 40) / 34, 0, 1) * np.clip((f[..., 0] - f[..., 2] - 4) / 16, 0, 1)
pointe = np.minimum.reduce([np.hypot(U - a, (V - b)) for a, b in ((0, -.97), (1, 0), (-1, 0), (0, 1))])
zone = (Q > .955) & (Q < 1.045); zone |= (pointe < .125) & (Q > .86); zone &= ~((Q < .965) & (V > .6) & (U < -.2)); zone = G(zone.astype(np.float32), 1.5)
cadre = np.clip(or_ * zone * 1.25, 0, 1)[..., None]

# la matière du terrain est prise dans les deux plans peints, loin des routes et des rivières, puis semée en touches fondues
def coupe(n): return np.asarray(Image.open(f'{D}/src-{n}.webp').convert('L')).astype(np.float32)[coin[1]:coin[1] + N, coin[0]:coin[0] + N]
SOLS = [(coupe('e4'), ((-.36, -.55), (-.12, -.62), (-.52, .3), (.12, .3), (.5, -.12), (-.35, -.35))), (coupe('e6'), ((-.52, -.12), (-.5, .42), (.42, .32), (.5, -.05), (-.3, -.62), (.4, .55)))]
def matiere(g):
    t = np.zeros((N, N), np.float32); w = t + 1e-4; q = int(.2 * r0); m = ss(1, .35, np.hypot(*np.mgrid[-q:q + 1, -q:q + 1]) / q).astype(np.float32)
    for _ in range(420):
        im, zones = SOLS[g.integers(2)]; x, y = zones[g.integers(len(zones))]; i, j = int(C + (y + g.uniform(-.05, .05)) * r0), int(C + (x + g.uniform(-.05, .05)) * r0); a, b = g.integers(q, N - q - 1, 2)
        z = im[i - q:i + q + 1, j - q:j + q + 1]; z = np.rot90(z, g.integers(4)); z = z[:, ::-1] if g.random() < .5 else z; f_ = m * g.uniform(.2, 1) ** 3 * 9
        t[a - q:a + q + 1, b - q:b + q + 1] += z * f_; w[a - q:a + q + 1, b - q:b + q + 1] += f_
    t /= w; return (t - t.mean()) / t.std()

def bruit(g, pas):
    a = np.zeros((N, N), np.float32); p = 1
    for s in pas: b = G(g.standard_normal((N, N)), s, mode='wrap').astype(np.float32); a += b / b.std() * p; p *= .55
    return a / a.std()
def trace(pts, larg, lisse=26):   # ligne souple passant par les points, en unités du cercle
    p = np.float32(pts); t = np.linspace(0, len(p) - 1, 200); q = np.stack([np.interp(t, range(len(p)), p[:, i]) for i in (0, 1)], 1); m = lisse // 2
    q = np.stack([np.convolve(np.pad(q[:, i], m, 'reflect', reflect_type='odd'), np.ones(2 * m + 1) / (2 * m + 1), 'valid') for i in (0, 1)], 1)
    im = np.zeros((N, N), np.uint8); cv2.polylines(im, [np.int32((q * r0 + C) * 16)], False, 255, max(1, int(larg * r0)), cv2.LINE_AA, 4); return im.astype(np.float32) / 255, q
def pose(a, m, c): m = m[..., None] if m.ndim == 2 else m; return a * (1 - m) + np.float32(c) * m

def icone(nom, x, y, t):   # dessin en 8x, unités -1..1
    n = 512; im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); P = lambda *v: [tuple((np.float32(q) * .42 + .5) * n) for q in v]
    if nom == 'torii':
        d.polygon(P((-1.05, -.86), (-.5, -.74), (.5, -.74), (1.05, -.86), (.96, -.56), (-.96, -.56)), fill=255); d.rectangle(P((-.8, -.28), (.8, -.1)), fill=255)
        for s in (-1, 1): d.polygon(P((s * .62, -.6), (s * .42, -.6), (s * .5, .95), (s * .74, .95)), fill=255)
        d.rectangle(P((-.09, -.6), (.09, -.2)), fill=255)
    if nom == 'coffre':
        d.pieslice(P((-.95, -.85), (.95, .75)), 180, 360, fill=255); d.rectangle(P((-.95, .1), (.95, .85)), fill=255); d.rectangle(P((-1, -.1), (1, .06)), fill=0)
        d.rectangle(P((-.2, -.2), (.2, .3)), fill=0); d.rectangle(P((-.12, -.12), (.12, .22)), fill=255)
        for s in (-.62, .62): d.rectangle(P((s - .05, -.8), (s + .05, .9)), fill=0)
    if nom == 'sanctuaire':
        d.polygon(P((-1.1, -.12), (-.72, -.3), (0, -.98), (.72, -.3), (1.1, -.12), (.95, .02), (-.95, .02)), fill=255); d.rectangle(P((-.8, .72), (.8, .92)), fill=255)
        for s in (-.68, -.25, .25, .68): d.rectangle(P((s - .1, .02), (s + .1, .75)), fill=255)
    c = int(t * r0 * 2.4); m = np.zeros((N, N), np.float32); i = np.asarray(im.resize((c, c), Image.LANCZOS)).astype(np.float32) / 255; a, b = int(C + x * r0 - c / 2), int(C + y * r0 - c / 2); m[b:b + c, a:a + c] = i; return m

LIEUX = {
 # couleurs : creux, terrain, relief, chemin, eau
 'e1': dict(g=3, sol=((24, 19, 15), (50, 40, 29), (72, 57, 39)), chemin=(118, 92, 62), eau=(44, 62, 84), foret=.9, rues=[([(-.12, 1.1), (-.08, .55), (.02, .12), (.2, -.3), (.36, -1.1)], .15), ([(-1.1, .1), (-.5, .22), (0, .16), (.55, .3), (1.1, .22)], .08), ([(.16, -.24), (-.3, -.42), (-.9, -.62)], .06)],
   eaux=[], maisons=1, but=('coffre', -.14, -.25, .115), joueur=(-.07, .36), pas=[(-.13, 1), (-.09, .6), (-.07, .36)], suite=[(-.07, .36), (.02, .12), (-.02, -.04)]),
 'e2': dict(g=5, sol=((17, 25, 24), (38, 49, 38), (58, 68, 49)), chemin=(108, 88, 62), eau=(38, 62, 92), foret=1.0, rues=[([(-.95, -.05), (-.55, -.2), (-.36, -.52), (-.3, -1.1)], .045), ([(.42, -.38), (.7, -.62), (1.1, -.72)], .08)],
   eaux=[([(-.3, 1.1), (-.12, .5), (-.02, .05), (-.25, -.42), (-.2, -1.1)], .5), ([(-1.1, .42), (-.4, .36), (.1, .1)], .26), ([(0, .2), (.5, .3), (1.1, .5)], .2)], but=('sanctuaire', .38, -.32, .125), joueur=(-.05, .3), pas=[(-.2, .98), (-.12, .62), (-.05, .3)], suite=[(-.05, .3), (.12, .06), (.28, -.14)]),
 'e3': dict(g=8, sol=((13, 23, 14), (28, 45, 25), (46, 68, 35)), chemin=(98, 96, 62), eau=(36, 66, 62), foret=.35, rues=[([(-.2, 1.1), (-.22, .5), (-.36, .05), (-.44, -.45), (-.34, -1.1)], .1), ([(-.26, .34), (.05, .1), (.32, -.12)], .085)],
   eaux=[([(1.1, .2), (.62, .42), (.45, .75), (.5, 1.1)], .09)], but=('torii', .36, -.25, .125), joueur=(-.22, .36), pas=[(-.2, 1), (-.21, .66), (-.22, .36)], suite=[(-.22, .36), (.02, .13), (.24, -.05)]),
 'e5': dict(g=12, sol=((44, 56, 78), (104, 122, 150), (158, 174, 198)), chemin=(86, 88, 104), eau=(30, 52, 84), foret=.75, rues=[([(-.06, 1.1), (0, .5), (-.02, .1), (-.18, -.4), (-.2, -1.1)], .1)],
   eaux=[([(.95, -1.1), (.72, -.5), (.86, .1), (1.1, .5)], .42)], but=('coffre', .32, -.05, .115), joueur=(0, .42), pas=[(-.04, 1), (-.01, .7), (0, .42)], suite=[(0, .42), (.07, .22), (.2, .08)]),
}
def carte(p):
    g = np.random.default_rng(p['g']); h = bruit(g, (30, 14, 6)); fin = bruit(g, (3, 1.6)); mat = matiere(g); a, b, c = np.float32(p['sol'])
    t = ss(-1.7, 1.5, mat * 1.05 + h * .3)[..., None]; im = a * (1 - t) + b * t; im = pose(im, ss(.7, 2.3, mat * 1.1 + h * .3) * .85, c)
    gy, gx = np.gradient(h); im *= (1 + np.clip(-(gx + gy) * 2.5, -.25, .3))[..., None]
    voie = np.maximum.reduce([trace(q, w)[0] for q, w in p['rues']]); eau = np.maximum.reduce([trace(q, w)[0] for q, w in p['eaux']]) if p['eaux'] else np.zeros((N, N), np.float32)
    if p['eaux']: eau = ss(.45, .55, G(eau, 7) + fin * .035 + bruit(g, (12, 6)) * .15)
    libre = 1 - np.clip(G(np.maximum(voie, eau), 5) * 2.2, 0, 1)
    # bosquets et rochers : taches sombres, bord éclairé au nord-ouest
    bois = ss(p['foret'] - .12, p['foret'] + .12, bruit(g, (9, 4))) * libre; lum = np.clip(G(bois, 2) - np.roll(G(bois, 2), (3, 3), (0, 1)), 0, 1)
    im = pose(im, np.roll(G(bois, 2), (4, 4), (0, 1)) * .45, a * .4); im = pose(im, bois * .6, a * .8 + b * .12); im += lum[..., None] * c * .7
    if p['eaux']:
        rive = np.clip(G(eau, 3) * (1 - eau) * 3, 0, 1); im = pose(im, rive * .5, a * .5); im = pose(im, eau * .92, p['eau']); im += (eau * ss(.6, 1.8, bruit(g, (7, 2.5))) * .3)[..., None] * np.float32((70, 92, 122)); im -= (np.clip(eau - np.roll(G(eau, 2), (3, 3), (0, 1)), 0, 1) * .5)[..., None] * np.float32(p['eau'])
    im = pose(im, G(voie, 4) * .5, a * .7); im = pose(im, G(voie, 1.3) * .82, np.float32(p['chemin']) * (1 + fin[..., None] * .07))
    if p.get('maisons'):   # toits, le long des rues
        d = dist(voie < .3) / r0; faits = []
        for _ in range(900):
            x, y = g.uniform(-.9, .9, 2); i, j = int(C + y * r0), int(C + x * r0); w, l = g.uniform(.055, .085), g.uniform(.085, .13)
            if not .1 < d[i, j] < .2 or np.hypot(x, y) > .84 or np.hypot(x + .16, y + .27) < .27 or any(np.hypot(x - q, y - s) < .21 for q, s in faits): continue
            faits.append((x, y)); o = g.choice([0, 90]) + g.uniform(-9, 9); co, si = np.cos(np.radians(o)), np.sin(np.radians(o)); X, Y = (U - x) * co + (V - y) * si, -(U - x) * si + (V - y) * co
            toit = ss(.012, -.004, np.maximum(np.abs(X) - l, np.abs(Y) - w)); im = pose(im, np.roll(G(toit, 2), (4, 4), (0, 1)) * .7, (8, 6, 5)); im = pose(im, toit, np.where(Y[..., None] < 0, np.float32((104, 74, 52)), np.float32((60, 42, 32)))); im = pose(im, toit * ss(.012, .004, np.abs(Y)), (150, 112, 76))
            if len(faits) == 15: break
    im *= (1 - .55 * ss(.62, 1, Q))[..., None]; neige = p['g'] == 12
    if neige: im *= .92
    # chemin suivi : pointillés verts lumineux, comme sur les plans existants
    for q in (p['pas'], p['suite']):
        l = trace(q, .01)[1]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(l, axis=0).T))]; im = pose(im, G(trace(q, .11)[0], 6) * (.5 if neige else .32), (52, 96, 30))
        for v in np.arange(.1, s[-1] - .02, .1):
            x, y = [np.interp(v, s, l[:, i]) for i in (0, 1)]
            if np.hypot(x - p['joueur'][0], y - p['joueur'][1]) < .11: continue
            e = np.hypot(U - x, V - y); im += (np.exp(-(e / .036) ** 2) * .4)[..., None] * np.float32((90, 190, 50)); im = pose(im, ss(.022, .011, e), (214, 250, 178))
    m = icone(*p['but']); im = pose(im, np.clip(G(m, 9) * 1.5, 0, .85), (14, 9, 4)); im += (G(m, 7) * .55)[..., None] * np.float32((255, 150, 40)); im = pose(im, np.clip(G(m, .8), 0, 1), (250, 200, 104)); im = pose(im, np.clip(G(m, .8) * ss(-.1, .25, V - p['but'][2]), 0, 1) * .45, (190, 118, 40))
    x, y = p['joueur']; fl = np.zeros((N, N), np.uint8); cv2.fillPoly(fl, [np.int32((np.float32([(x, y - .085), (x + .064, y + .07), (x, y + .038), (x - .064, y + .07)]) * r0 + C) * 16)], 255, cv2.LINE_AA, 4); fl = fl.astype(np.float32) / 255
    im = pose(im, np.clip(G(fl, 4) * 1.6, 0, .9), (6, 8, 6)); im = pose(im, G(fl, .7), (244, 246, 238)); return im
if __name__ == '__main__':
    for n, p in LIEUX.items():
        o = f'{D}/origine-{n}.webp'
        if not os.path.exists(o): shutil.copy(os.path.realpath(f'{D}/src-{n}.webp'), o)
        im = np.asarray(Image.open(o).convert('RGB')).astype(np.float32).copy(); z = im[coin[1]:coin[1] + N, coin[0]:coin[0] + N]
        z[:] = pose(z, G((Q < 1.03).astype(np.float32), 9) * .75, (4, 4, 6)); z[:] = pose(z, ss(.985, .965, Q), carte(p)); z[:] = pose(z, np.clip(G(cadre[..., 0], 3) * 1.3, 0, .8), (10, 7, 4)); z[:] = z * (1 - cadre) + f * cadre
        if os.path.islink(f'{D}/src-{n}.webp'): os.remove(f'{D}/src-{n}.webp')
        Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(f'{D}/src-{n}.webp', quality=95, method=5); print(n, flush=True)
