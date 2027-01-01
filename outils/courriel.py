# Les images de l'e-mail de confirmation : l'affiche animée sur le morceau du haut d'une feuille coupée en biais, et les titres.
# python3 outils/courriel.py affiche-avec-logo.webp cinzel-900.ttf   (numpy, pillow, opencv)
import os, sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
AFFICHE, POLICE = sys.argv[1:3]; OU = 'public/courriel/'; os.makedirs(OU, exist_ok=True); G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
N, PAS = 20, 90                                  # images, durée de chacune en millisecondes
L = 800; E = L / 600                             # largeur du fichier ; E : pixels du fichier par pixel de l'e-mail
NOIR = np.float32([16, 12, 19]); rng = np.random.default_rng(7); T = 2 * np.pi

# ── l'affiche, et ce qui bouge dedans ──
a = Image.open(AFFICHE).convert('RGB'); W0, H0 = a.size; w = .9 * W0; h = w * 630 / 1200; x0 = (W0 - w) / 2; y0 = .056 * H0
AW, AH = 1200, 630; a = np.asarray(a.resize((AW, AH), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h))).astype(np.float32); y, x = np.mgrid[0:AH, 0:AW].astype(np.float32)
r, v, b = a[..., 0], a[..., 1], a[..., 2]
logo = np.zeros((AH, AW), np.float32); cv2.fillPoly(logo.view(), [np.array([[405, 600], [440, 500], [590, 425], [615, 425], [700, 480], [800, 505], [770, 625], [405, 625]])], 1); logo = G(logo, 5)
chaud = np.clip((r - 150) / 70, 0, 1) * np.clip((r - b - 70) / 60, 0, 1) * np.clip((v - 60) / 50, 0, 1) * (1 - logo); chaud = np.maximum(chaud, G(chaud, 2) * .8)
p0, p1 = np.float32([285, 440]), np.float32([735, 295]); u = (p1 - p0) / np.linalg.norm(p1 - p0); s = (x - p0[0]) * u[0] + (y - p0[1]) * u[1]; d = np.abs((x - p0[0]) * u[1] - (y - p0[1]) * u[0])
lame = np.clip((15 - d) / 6, 0, 1) * np.clip((s + 8) / 8, 0, 1) * np.clip((470 - s) / 8, 0, 1) * np.clip((r - 150) / 60, 0, 1); eclair = chaud * (1 - lame)
ex, ey = 987, 98; er = np.hypot(x - ex, y - ey); ea = np.arctan2(y - ey, x - ex); cour = np.clip((er - 38) / 6, 0, 1) * np.exp(-np.maximum(er - 46, 0) / 34)
tissu = np.clip((r - v * 1.7 - 8) / 30, 0, 1) * ((x > 370) & (x < 640) & (y > 205) & (y < 320)); tissu = G(np.clip(G(tissu.astype(np.float32), 5) * 2.4, 0, 1), 4) * np.clip((640 - x) / 190, 0, 1)
pans = np.zeros((AH, AW), np.float32); cv2.fillPoly(pans, [np.array([[322, 300], [400, 300], [480, 345], [440, 385], [330, 395]]), np.array([[735, 365], [815, 385], [815, 440], [770, 430]])], 1); pans = G(pans, 12)
ondes = [(rng.uniform(.012, .05) * rng.choice([-1, 1]), rng.uniform(.012, .05) * rng.choice([-1, 1]), int(rng.integers(1, 4)), rng.uniform(0, T)) for _ in range(7)]
bruit = lambda t: sum(np.sin(x * i + y * j + T * k * t + f) for i, j, k, f in ondes) / 4.2
braises = [(rng.uniform(300, 900), rng.uniform(170, 610), rng.uniform(40, 120), rng.uniform(-26, 26), rng.uniform(0, 1), rng.uniform(.9, 2.1), rng.uniform(.5, 1)) for _ in range(60)]
def image(t):
    q = T * (x * .021 + y * .012 + t); dx = (tissu * 3.2 + pans * 1.6) * np.cos(q); dy = tissu * 6.5 * np.sin(q) + pans * 3 * np.sin(q)
    im = cv2.remap(a, x + dx, y + dy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT); n = bruit(t)
    k = eclair * np.clip(.18 + .75 * n, -.42, 1); im = im * (1 + .5 * k[..., None]) + np.float32([255, 190, 90]) * (np.clip(k, 0, 1) ** 1.6 * .5)[..., None]
    im += G(eclair * np.clip(n, 0, 1.2), 9)[..., None] * np.float32([255, 120, 25]) * .5
    c = (t * 640 - 80); pic = np.exp(-((470 - s - c) / 46) ** 2); im += (lame * pic)[..., None] * np.float32([150, 190, 170]) + G(lame * pic, 10)[..., None] * np.float32([255, 130, 30]) * .9; im *= (1 + lame * .1 * np.sin(T * 2 * t))[..., None]
    o = .5 + .5 * np.sin(ea * 5 + T * t) * np.sin(ea * 3 - T * t); im += (cour * (o * .55 - .12))[..., None] * np.float32([255, 150, 50])
    e = np.zeros((AH, AW), np.float32)
    for bx, by, m, dr, ph, ta, fo in braises:
        z = (t + ph) % 1; px, py = bx + dr * z + 5 * np.sin(T * (z * 2 + ph)), by - m * z; cv2.circle(e, (int(px * 16), int(py * 16)), int(ta * 16), float(fo * np.sin(np.pi * z)), -1, cv2.LINE_AA, 4)
    e *= 1 - logo * .8; return np.clip(im + e[..., None] * np.float32([255, 190, 100]) + G(e, 4)[..., None] * np.float32([255, 110, 20]) * 1.4, 0, 255)

# ── la feuille coupée, posée sur du blanc ──  (mesures en pixels de l'e-mail)
FL, PH = 548, 548 * AH / AW; PENTE = .125; G_, D_ = 372, 372 - 548 * PENTE; ECART = 20; HAUT, TOUR = 22, np.deg2rad(-1.5); BL, BG = 548, 34      # BL, BG : morceau du bas, comme dans src/courriel.js
LH = round(424 * E); Y, X = np.mgrid[0:LH * 2, 0:L * 2].astype(np.float32); X, Y = (X + .5) / (2 * E), (Y + .5) / (2 * E)                        # dessiné deux fois plus grand, puis réduit
ca, sa = np.cos(TOUR), np.sin(TOUR); cx, cy = 12 + FL / 2, HAUT + 170; U = ca * (X - cx) + sa * (Y - cy) + FL / 2; V = -sa * (X - cx) + ca * (Y - cy) + 170    # repère du morceau du haut
net = lambda q: np.clip(q * E * 2 + .5, 0, 1)
coupe = G_ - 12 - U * PENTE; haut = net(U) * net(FL - U) * net(V) * net(coupe - V)
bord = HAUT + G_ + ECART - 12 - (X - BG) * PENTE * .82; bas = net(X - BG) * net(BG + BL - X) * net(Y - bord)
def ombre(m, dx, dy, f, n):                                                            # l'ombre portée d'un morceau ; les bords sont prolongés pour ne rien faire revenir de l'autre côté
    k = E * 2; c = int(60 * k); g = G(np.pad(m, c, mode='edge'), f * k); o = c - int(dy * k), c - int(dx * k); return g[o[0]:o[0] + m.shape[0], o[1]:o[1] + m.shape[1]] * n
fond = np.full((*X.shape, 3), 255, np.float32)
def coller(f, m, couleur, lisere):
    o = 1 - (1 - ombre(m, 2, 7, 8, .42)) * (1 - ombre(m, 1, 2, 2, .3)); f = f * (1 - o[..., None]) + 12 * o[..., None]; c = couleur * (1 - lisere[..., None]) + np.float32([150, 138, 150]) * lisere[..., None]; return f * (1 - m[..., None]) + c * m[..., None]
fin = lambda q: np.exp(-(q / .55) ** 2) * .75                                          # la tranche du papier, à peine plus claire
fond = coller(fond, bas, np.full_like(fond, 1) * NOIR, fin(Y - bord))
mu, mv = (U * AW / FL).astype(np.float32), (V * AW / FL).astype(np.float32); fondu = np.clip((PH - V) / 26, 0, 1)[..., None]; fondu = fondu * fondu * (3 - 2 * fondu); li = np.maximum(fin(coupe - V), 0)
base = coller(fond, haut, np.full_like(fond, 1) * NOIR, li); vis = (haut * (1 - li))[..., None] * fondu
petit = lambda m: cv2.resize(m, (L, LH), interpolation=cv2.INTER_AREA)
images = [petit(base + vis * (cv2.remap(image(i / N), mu, mv, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - NOIR)) for i in range(N)]

# ── le GIF : une seule palette, et une trame fixe pour que ce qui ne bouge pas ne pèse rien ──
ech = np.concatenate([m.reshape(-1, 3)[rng.integers(0, L * LH, 16000)] for m in images]).astype(np.float32); cv2.setRNGSeed(3)
pal = cv2.kmeans(ech, 250, None, (3, 22, .5), 1, cv2.KMEANS_PP_CENTERS)[2]; pal = np.vstack([pal, [[255, 255, 255]], [NOIR]]).round().clip(0, 255)
g = np.stack(np.meshgrid(*[np.arange(64) * 4 + 2] * 3, indexing='ij'), -1).reshape(-1, 3).astype(np.float32); pw = np.float32([.55, .77, .33]); lut = np.concatenate([(((q[:, None] - pal[None]) * pw) ** 2).sum(-1).argmin(1) for q in np.array_split(g, 32)]).astype(np.uint8)
B = np.array([[0]]); 
for _ in range(3): B = np.block([[4 * B, 4 * B + 2], [4 * B + 3, 4 * B + 1]])
trame = (np.tile(B, (LH // 8 + 1, L // 8 + 1))[:LH, :L] / 64 - .5)[..., None] * 11; suite = []; avant = None
for m in images:
    if avant is not None: m = np.where(np.abs(m - avant).max(-1, keepdims=True) < 5, avant, m)        # les variations invisibles sont ignorées
    avant = m; q = (np.clip(m + trame, 0, 255) // 4).astype(int); i = lut[q[..., 0] * 4096 + q[..., 1] * 64 + q[..., 2]]; i[(m > 253).all(-1)] = 250; i[np.abs(m - NOIR).max(-1) < 2] = 251; suite.append(i)
plat = pal.astype(np.uint8).flatten().tolist() + [0] * 12; sortie = []; vu = None
for i in suite:
    j = i if vu is None else np.where(i == vu, 255, i).astype(np.uint8); vu = i; f = Image.fromarray(j, 'P'); f.putpalette(plat); sortie.append(f)
sortie[0].save(OU + 'affiche.gif', save_all=True, append_images=sortie[1:], duration=PAS, loop=0, disposal=1, transparency=255, optimize=False)

# ── le pied de la feuille, un peu de travers lui aussi ──
PX, PY = X[:round(64 * E) * 2], Y[:round(64 * E) * 2]; m = net(PX - BG) * net(BG + BL - PX) * net(34 - (PX - BG) * .034 - PY); m = np.pad(m, ((400, 0), (0, 0)), mode='edge')
f = coller(np.full((*m.shape, 3), 255, np.float32), m, np.full((*m.shape, 3), 1, np.float32) * NOIR, m * 0)[400:]
Image.fromarray(cv2.resize(f, (L, round(64 * E)), interpolation=cv2.INTER_AREA).clip(0, 255).round().astype(np.uint8)).save(OU + 'pied.png', optimize=True)

# ── les titres ──
for l, t in (('fr', 'C’EST NOTÉ.'), ('en', 'YOU’RE ON THE LIST.')):
    TL, TH = 2120, 250; i = Image.new('L', (TL, TH)); ImageDraw.Draw(i).text((TL // 2, TH // 2 + 6), t, font=ImageFont.truetype(POLICE, 190 if l == 'fr' else 158), fill=255, anchor='mm'); m = np.asarray(i).astype(np.float32)[..., None] / 255
    k = np.clip((np.mgrid[0:TH, 0:TL][0] - 45) / 170, 0, 1)[..., None]; c = np.float32([255, 232, 160]) * (1 - k) + np.float32([255, 138, 28]) * k; f = NOIR + G(m[..., 0], 16)[..., None] * np.float32([255, 100, 15]) * .2
    Image.fromarray(cv2.resize((f * (1 - m) + c * m).clip(0, 255), (1060, 125), interpolation=cv2.INTER_AREA).astype(np.uint8)).save(OU + f'titre-{l}.jpg', quality=90, optimize=True, subsampling=0)
