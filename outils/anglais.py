# À lancer depuis la racine du dépôt : python3 outils/anglais.py POLICES   (demande opencv)
# Images de la version anglaise : les mots écrits dans l'image sont effacés, puis réécrits en anglais, à la même place et à la même taille.
# POLICES : dossier avec crimson-text-400/600/700.ttf, crimson-text-700i.ttf cinzel-900.ttf et assistant-600.ttf (licence libre OFL). Écrit public/img/en/.
import sys, os, glob, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F, I = sys.argv[1], 'public/img/'; os.makedirs(I + 'en', exist_ok=True)
POLICE = {'n': 'crimson-text-400', 'd': 'crimson-text-600', 'g': 'crimson-text-700', 'i': 'crimson-text-700i', 'a': 'assistant-600'}
police = lambda s, t: ImageFont.truetype(f'{F}/{POLICE[s]}.ttf', t)
G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)

def tracer(taille, texte, f, x, y, ancre, angle=0, espace=0):
    """le texte en blanc sur noir, ligne de base en (x, y)"""
    S = 3; c = Image.new('L', (taille[0] * S, taille[1] * S)); d = ImageDraw.Draw(c); g = f.font_variant(size=f.size * S)
    l = g.getlength(texte) + espace * S * (len(texte) - 1); u = x * S - {'l': 0, 'm': l / 2, 'r': l}[ancre]
    if espace:
        for k in texte: d.text((u, y * S), k, font=g, fill=255, anchor='ls'); u += g.getlength(k) + espace * S
    else: d.text((u, y * S), texte, font=g, fill=255, anchor='ls')
    if angle: c = c.rotate(-angle, Image.BICUBIC, center=(x * S, y * S))
    return np.asarray(c.resize(taille, Image.LANCZOS)).astype(np.float32) / 255

def refaire(a, zone, avant, apres, style='n', ancre='l', angle=0, espace=0, seuil=95, large=None, gomme=.5):
    """zone : x0, y0, x1, y1 autour de l'ancien mot. Sa taille et sa ligne de base sont retrouvées en superposant l'ancien mot."""
    x0, y0, x1, y1 = map(int, zone); z = a[y0:y1, x0:x1, :3]; clair = z.max(2); m = clair > seuil; h, w = m.shape
    ys, xs = np.nonzero(m); gx, dx, hy, by = xs.min(), xs.max(), ys.min(), ys.max()
    # taille : même largeur que l'ancien mot, sur la ligne de base qui le recouvre le mieux
    t = next(t for t in range(8, 140) if police(style, t).getlength(avant) + espace * (len(avant) - 1) >= (dx - gx) * .995); f = police(style, t)
    cible = clair.astype(np.float32) / 255; note, base = max((float((tracer((w, h), avant, f, gx, b, 'l', angle, espace) * cible).sum()), b) for b in range(max(4, by - t // 2), by + 3))
    couleur = np.median(z[clair >= np.percentile(clair[m], 72)], axis=0)
    trou = cv2.dilate((clair > seuil * gomme).astype(np.uint8), np.ones((7, 7), np.uint8)); propre = cv2.inpaint(z.astype(np.uint8), trou, 7, cv2.INPAINT_TELEA).astype(np.float32)
    a[y0:y1, x0:x1, :3] = propre
    x = {'l': gx, 'm': (gx + dx) / 2, 'r': dx}[ancre] + x0; y = base + y0
    while large and f.getlength(apres) > large: f = police(style, f.size - 1)
    X0, X1, Y0, Y1 = max(0, int(x) - 420), min(a.shape[1], int(x) + 420), max(0, int(y) - 90), min(a.shape[0], int(y) + 60)
    n = tracer((X1 - X0, Y1 - Y0), apres, f, x - X0, y - Y0, ancre, angle, espace); b = a[Y0:Y1, X0:X1, :3]
    b *= 1 - G(n, 3)[..., None] * .35; n = G(n, .55)[..., None]; b[:] = b * (1 - n) + couleur * n
    print(f'  {avant} -> {apres}  taille {t}')

def ecrire(a, nom, tailles, q=88):
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA' if a.shape[2] == 4 else 'RGB')
    for s, w in tailles.items(): (im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)).save(f'{I}en/{nom}{s}.webp', quality=q, method=6)
lire = lambda n: np.array(Image.open(f'{I}{n}.webp')).astype(np.float32)
JEU = {'': 2560, '-m': 1600, '-p': 1200}

# ── l'équipement ──
a = lire('jeu-menu'); K = lambda x0, y0, x1, y1: (x0 + 40, y0 + 180, x1 + 40, y1 + 180); P = lambda x0, y0, x1, y1: (x0 + 1380, y0 + 140, x1 + 1380, y1 + 140)
for z, v, n, r in (((250, 60, 385, 98), 'KATANA', 'LIGHT', 2), ((250, 92, 428, 134), 'DE LUMIÈRE', 'KATANA', 2), ((252, 262, 380, 300), 'CHAÎNE', 'CELESTIAL', 1), ((252, 298, 392, 332), 'CÉLESTE', 'CHAIN', 1), ((252, 452, 372, 490), 'ÉTOILE', 'JADE', 0), ((252, 490, 386, 526), 'DE JADE', 'STAR', 0),
                  ((256, 658, 336, 692), 'ARC', 'BLOOD', 0), ((256, 692, 404, 726), 'DE SANG', 'BOW', 0), ((254, 866, 354, 898), 'LAME', 'VIOLET', -1), ((254, 896, 414, 930), 'VIOLETTE', 'BLADE', -1)): refaire(a, K(*z), v, n, 'n', angle=r, seuil=105)
for z, v, n, s in (((594, 66, 974, 104), 'KATANA DE LUMIÈRE', 'LIGHT KATANA', 'd'), ((628, 186, 734, 226), 'Dégâts', 'Damage', 'n'), ((572, 258, 850, 296), 'Attributs magiques', 'Magic attributes', 'd'), ((634, 310, 758, 346), 'Brûlure', 'Burn', 'n'), ((634, 362, 904, 400), 'Dégâts de lumière', 'Light damage', 'n'), ((634, 414, 890, 454), 'Vitesse de frappe', 'Strike speed', 'n'),
                  ((572, 494, 776, 532), 'Amélioration', 'Upgrade', 'd'), ((572, 648, 826, 688), 'Niv. d’amélioration', 'Upgrade level', 'n'), ((560, 1186, 680, 1228), 'Équiper', 'Equip', 'n'), ((776, 1186, 926, 1224), 'Améliorer', 'Upgrade', 'n'), ((1036, 1186, 1142, 1224), 'Retour', 'Back', 'n')): refaire(a, P(*z), v, n, s)
for z, v, n in (((700, 24, 1006, 66), 'ÉQUIPEMENT', 'EQUIPMENT'), ((1172, 24, 1320, 66), 'ARMES', 'WEAPONS'), ((1442, 24, 1656, 66), 'POUVOIRS', 'POWERS')): refaire(a, z, v, n, 'd' if z[0] < 1100 else 'n', 'm', seuil=200, gomme=.8)
ecrire(a, 'jeu-menu', JEU)

# ── le marchand ──
a = lire('jeu-e4'); M = lambda x0, y0, x1, y1: (x0 + 830, y0 + 340, x1 + 830, y1 + 340)
refaire(a, M(1316, 34, 1614, 82), 'MARCHAND', 'MERCHANT', 'n', 'm')
for z, v, n in (((1358, 168, 1520, 206), 'Potion de vie', 'Health potion'), ((1358, 262, 1544, 302), 'Élixir de magie', 'Magic elixir'), ((1358, 358, 1554, 394), 'Talisman solaire', 'Sun talisman'), ((1358, 456, 1588, 496), 'Gemmes d’amélioration', 'Upgrade gems')): refaire(a, M(*z), v, n, 'd', large=215)
refaire(a, M(1400, 560, 1546, 602), 'Acheter', 'Buy', 'd', 'm', seuil=150)
refaire(a, (896, 604, 1100, 636), 'Marchand ambulant', 'Travelling merchant', 'd', 'm', large=196, seuil=130); ecrire(a, 'jeu-e4', JEU)

# ── la forge ──
a = lire('jeu-e7'); M = lambda x0, y0, x1, y1: (x0 + 830, y0 - 400, x1 + 830, y1 - 400)
for z, v, n, s, c in (((1408, 906, 1682, 950), 'Katana de lumière', 'Light katana', 'd', 'l'), ((1420, 980, 1496, 1022), 'Niv.', 'Lvl.', 'n', 'l'), ((1314, 1080, 1424, 1124), 'Dégâts', 'Damage', 'n', 'l'), ((1314, 1150, 1380, 1188), 'Feu', 'Fire', 'n', 'l'), ((1410, 1242, 1504, 1282), 'Coût :', 'Cost:', 'n', 'l'), ((1380, 1326, 1558, 1374), 'Améliorer', 'Upgrade', 'd', 'm')): refaire(a, M(*z), v, n, s, c)
refaire(a, (1154, 604, 1250, 636), 'Forgeron', 'Blacksmith', 'd', 'm', large=92, seuil=130); ecrire(a, 'jeu-e7', JEU)

# ── le belvédère et le pont suspendu ──
a = lire('jeu-e9'); refaire(a, (1664, 776, 1800, 822), '+150 PV', '+150 HP', 'd', seuil=120); refaire(a, (1744, 1092, 1894, 1134), 'Coffre de vie', 'Life chest', 'd', 'm', seuil=120); ecrire(a, 'jeu-e9', JEU)
a = lire('jeu-e10'); refaire(a, (1146, 36, 1416, 78), 'Traverser le pont', 'Cross the bridge', 'd', 'm', seuil=150); ecrire(a, 'jeu-e10', JEU)

# ── le scorpion ──
a = lire('jeu-16'); refaire(a, (1030, 18, 1540, 56), 'LE SCORPION DES ABÎMES', 'THE ABYSSAL SCORPION', 'n', 'm', espace=4, seuil=120); ecrire(a, 'jeu-16', JEU)

# ── l'édition : la notice ──
a = lire('edition'); refaire(a, (322, 830, 604, 876), 'MODE D’EMPLOI', 'GAME MANUAL', 'i', 'm', angle=3.2, espace=4, seuil=110); ecrire(a, 'edition', {'': 1672})

# ── la manette : Z Q S D devient W A S D ──
for nom, touches, r, t, rot in (('manette', ((1120, 210, 'W'), (1020, 300, 'A')), 31, 50, 2), ('manette-d', ((815, 226, 'W'), (692, 314, 'A')), 38, 58, 9)):
    a = lire(nom)
    for cx, cy, l in touches:
        z = a[cy - r:cy + r, cx - r:cx + r, :3]; trou = cv2.dilate((z.max(2) > 60).astype(np.uint8), np.ones((9, 9), np.uint8)); z[:] = cv2.inpaint(z.clip(0, 255).astype(np.uint8), trou, 5, cv2.INPAINT_TELEA)
        S = 4; c = Image.new('L', (r * 2 * S, r * 2 * S)); ImageDraw.Draw(c).text((r * S, r * S), l, font=police('a', t * S), fill=255, anchor='mm'); n = np.asarray(c.rotate(-rot, Image.BICUBIC).resize((r * 2, r * 2), Image.LANCZOS)).astype(np.float32)[..., None] / 255
        z[:] = z * (1 - n) + np.float32([232, 232, 238]) * n
    ecrire(a, nom, {'': a.shape[1]}, 90)
# ── l'image de partage ──
a = np.array(Image.open('public/partage.jpg').convert('RGB')).astype(np.float32); z = a[404:496, 34:462]; m = (z.max(2) > 105).astype(np.uint8); m[:, 418:] = 0; m = cv2.dilate(m, np.ones((13, 13), np.uint8)); m3 = G(m.astype(np.float32), 2)[..., None]; z[:] = z * (1 - m3) + G(cv2.inpaint(z.astype(np.uint8), m, 7, cv2.INPAINT_TELEA).astype(np.float32), 3) * m3
f = ImageFont.truetype(f'{F}/cinzel-900.ttf', 31); n = np.maximum(tracer((1200, 630), 'Power on your PC.', f, 48, 446, 'l'), tracer((1200, 630), 'Cut through the dark.', f, 48, 480, 'l'))
y, x = np.mgrid[0:630, 0:1200]; bas = (y - 448) + (x - 250) * .32 > 0; n = np.where(bas, np.roll(n, (1, 4), (0, 1)), n) * np.clip(np.abs((y - 448) + (x - 250) * .32) - .6, 0, 1)  # la coupe du logo
g = np.clip((((y - 420) % 34) / 30), 0, 1)[..., None]; or_ = np.float32([255, 236, 170]) * (1 - g) + np.float32([255, 140, 30]) * g; n = n[..., None]; a += (G(n[..., 0], 7)[..., None] * np.float32([255, 110, 20]) * .35) * (1 - a / 255); a = a * (1 - n) + or_ * n
Image.fromarray(a.clip(0, 255).astype(np.uint8)).save('public/partage-en.jpg', quality=90)
print(sum(os.path.getsize(f) for f in glob.glob(I + 'en/*')) // 1024, 'Ko')
