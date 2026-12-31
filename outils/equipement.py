# À lancer depuis la racine du dépôt : python3 outils/equipement.py DOSSIER POLICE-400.ttf POLICE-600.ttf   (police : Crimson Text ; demande opencv)
# Écran d'équipement du katana, sur le modèle de celui de l'arc : l'interface et le décor de src-menu2.webp, en braise au lieu de rouge,
# avec l'Amaterasu au katana de ancien-menu.webp. Écrit src-menu.webp et sa profondeur d-menu.png.
import sys, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
D, P4, P6 = sys.argv[1:4]; K = 1.92   # repères en 2000 x 1125, images en 3840 x 2160
lire = lambda n: np.asarray(Image.open(f'{D}/{n}').convert('RGB')).astype(np.float32)
arc, sabre = lire('src-menu2.webp'), lire('ancien-menu.webp'); H, W = arc.shape[:2]
G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
y, x = np.mgrid[0:H, 0:W].astype(np.float32)

# ── 1. l'interface passe du rouge à la braise (sauf les potions et l'arc, dans leur case) ──
hsv = cv2.cvtColor(arc / 255, cv2.COLOR_RGB2HSV); h, s, v = cv2.split(hsv); t = (h + 180) % 360 - 180
rouge = np.clip((22 - np.abs(t)) / 8, 0, 1) * np.clip((s - .22) / .2, 0, 1)
garde = (x > 2840) & (y > 1410) & (y < 1850) | (x < 800) & (y > 1165) & (y < 1525)
rouge *= 1 - G(garde.astype(np.float32), 6)
hsv = cv2.merge([(t + (25 - t * .35) * rouge) % 360, s * (1 - .06 * rouge), np.minimum(1, v * (1 + .16 * rouge))]); ui = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB) * 255

# ── 2. la case de l'arc s'éteint, celle du katana s'allume ──
def cadre(q, l): im = Image.new('L', (W, H)); ImageDraw.Draw(im).line(q + q[:2], fill=255, width=l, joint='curve'); return np.asarray(im).astype(np.float32) / 255
def plein(q): im = Image.new('L', (W, H)); ImageDraw.Draw(im).polygon(q, fill=255); return np.asarray(im).astype(np.float32) / 255
q4 = [(74, 1192), (746, 1197), (744, 1484), (74, 1494)]
dedans, bord = plein(q4), G(cadre(q4, 26), 3); lum = ui.mean(2)
fond = cv2.medianBlur(np.clip(lum, 0, 255).astype(np.uint8), 111).astype(np.float32)
vif = np.clip((G(ui.max(2), 1.2) - 105) / 60, 0, 1)
bout = ((x > 318) & (x < 372) & (y < 1230) | (x > 180) & (x < 262) & (y > 1450)).astype(np.float32)
vif *= 1 - np.clip((x - 380) / 30, 0, 1) * np.clip((y - 1430) / 16, 0, 1); vif *= 1 - np.clip((215 - x) / 20, 0, 1) * np.clip((y - 1400) / 16, 0, 1) * (x < 180)
vif *= np.maximum(1 - np.clip(bord * 1.6, 0, 1), G(bout, 5)); vif = np.maximum(vif, G(vif, 7) * .8)[..., None]
terne = np.clip(lum * .5, 0, 30)[..., None] * np.float32([1.05, 1, .98]) + 3
trait = cadre(q4, 3)[..., None]; terne = terne * (1 - bord[..., None] * .7) + trait * np.float32([112, 82, 52]) * .9
zone = G(np.maximum(dedans, bord), 1.5)[..., None]
halo = G(plein([(40, 1160), (785, 1160), (785, 1522), (40, 1522)]), 9)[..., None] * (1 - zone); sobre = ui.copy(); sobre[..., 0] = np.minimum(ui[..., 0], (ui[..., 1] + ui[..., 2]) / 2 * 1.08 + 2)
ui = ui * (1 - halo) + sobre * halo; ui = ui * (1 - zone) + (terne * (1 - vif) + ui * vif) * zone
q1 = [(80, 272), (732, 320), (732, 602), (80, 570)]; c = cadre(q1, 7)
lueur = G(c, 9) * 1.1 + G(c, 34) * 1.3; braise = np.float32([255, 112, 18])
fondu = plein(q1) * (.09 + .17 * np.clip(1 - np.hypot((x - 330) / 420, (y - 440) / 200), 0, 1))
a = (lueur * .62 + fondu)[..., None] * braise; ui = ui + a * (1 - ui / 255); ui = ui * (1 - G(c, 1)[..., None]) + G(c, 1)[..., None] * np.float32([255, 214, 150])

# ── 3. les textes du panneau ──
def efface(im, b, seuil=46):
    x0, y0, x1, y1 = b; z = np.clip(im[y0:y1, x0:x1], 0, 255).astype(np.uint8); m = (z.max(2) > seuil).astype(np.uint8); m = cv2.dilate(m, np.ones((13, 13), np.uint8))
    im[y0:y1, x0:x1] = cv2.inpaint(z, m, 9, cv2.INPAINT_TELEA)
def ecrit(im, xy, texte, taille, gras, couleur, ancre='ls', large=None):
    f = ImageFont.truetype(P6 if gras else P4, taille)
    while large and f.getlength(texte) > large: taille -= 1; f = ImageFont.truetype(P6 if gras else P4, taille)
    m = Image.new('L', (W, H)); ImageDraw.Draw(m).text(xy, texte, font=f, fill=255, anchor=ancre); o = np.asarray(m.filter(ImageFilter.GaussianBlur(5))).astype(np.float32)[..., None] / 255; m = np.asarray(m.filter(ImageFilter.GaussianBlur(.7))).astype(np.float32)[..., None] / 255
    im[:] = im * (1 - o * .5); im[:] = im * (1 - m) + m * np.float32(couleur)
CREME, CLAIR = (246, 232, 204), (240, 233, 218)
epees = ui[484:548, 2922:2988].copy()
for b in ((2962, 292, 3506, 372), (3440, 480, 3752, 556), (3022, 672, 3420, 736), (3022, 750, 3420, 816), (3022, 830, 3420, 892), (2925, 826, 3000, 896)): efface(ui, b)
ecrit(ui, (2972, 358), 'KATANA DE LUMIÈRE', 84, 1, CREME, large=556)
ecrit(ui, (3742, 542), '286 – 354', 78, 1, CREME, 'rs')
for i, t in enumerate(('Brûlure', 'Dégâts de lumière', 'Vitesse de frappe')): ecrit(ui, (3032, (720, 798, 876)[i]), t, 54, 0, CLAIR)
e = cv2.resize(epees, (54, 52), interpolation=cv2.INTER_AREA).max(2); e = np.clip((e - 40) / 130, 0, 1); p = np.zeros((H, W), np.float32); p[834:886, 2934:2988] = e
ui = ui * (1 - p[..., None]) + p[..., None] * np.float32([255, 150, 62]); ui += (G(p, 9) * .8)[..., None] * braise * (1 - ui / 255)

# ── 4. Amaterasu et son katana à la place de l'archer ──
for b in ((580, 398, 660, 452), (1150, 112, 1212, 196)):   # restes de l'archer sur le bord du collage : bout d'écharpe, pointe de l'arc
    b = [int(v * K) for v in b]; z = np.ones((b[3] - b[1], b[2] - b[0]), np.uint8); z[:4] = z[-4:] = 0; z[:, :4] = z[:, -4:] = 0
    bloc = np.clip(ui[b[1]:b[3], b[0]:b[2]], 0, 255).astype(np.uint8); ui[b[1]:b[3], b[0]:b[2]] = cv2.GaussianBlur(cv2.inpaint(bloc, z, 15, cv2.INPAINT_TELEA), (0, 0), 3)
dx, dy = -40, -20   # décalage du héros, en repères
M = np.float32([[1, 0, dx * K], [0, 1, dy * K]])
def gomme(a, b, f=30):   # le petit torii du fond gênerait : le ciel le recouvre
    m = np.zeros((H, W), np.float32); cv2.rectangle(m, tuple(int(v * K) for v in b[:2]), tuple(int(v * K) for v in b[2:]), 1, -1); m = G(m, 14)
    m3 = m if a.ndim == 2 else m[..., None]; r = np.roll(a, (int(-96 * K), int(-30 * K)), (0, 1)); return a * (1 - m3) + G(r, 3) * m3
sab = cv2.warpAffine(gomme(sabre, (1196, 160, 1330, 282)), M, (W, H), borderMode=cv2.BORDER_REPLICATE)
poly = np.int32(np.float32([(716, 150), (790, 109), (1130, 109), (1182, 132), (1228, 235), (1243, 420), (1238, 620), (1190, 800), (1170, 1046), (700, 1062), (636, 1000), (613, 880), (613, 762), (663, 692), (663, 592), (613, 566), (613, 410), (640, 352), (690, 262)]) * K)
m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [poly], 255); bx, by, bw, bh = cv2.boundingRect(m); centre = (bx + bw // 2, by + bh // 2)
LOG = lambda a: (np.log1p(np.clip(a, 0, 255) / 12) / np.log1p(255 / 12) * 255).astype(np.uint8)
colle = cv2.seamlessClone(LOG(sab), LOG(ui), m.copy(), centre, cv2.NORMAL_CLONE).astype(np.float32); colle = np.expm1(colle / 255 * np.log1p(255 / 12)) * 12
# le héros garde sa vraie lumière, seul le décor prend celle de la nouvelle nuit
d = G(np.minimum(m, 255).astype(np.float32) / 255, 3)[..., None]; coeur = np.clip((G(cv2.erode((m > 0).astype(np.float32), np.ones((61, 61))), 40)), 0, 1)[..., None] * .35
sortie = ui * (1 - d) + (colle * (1 - coeur) + sab * coeur) * d
Image.fromarray(np.clip(sortie, 0, 255).astype(np.uint8)).save(f'{D}/src-menu.webp', quality=95, method=5) if not __import__('os').path.islink(f'{D}/src-menu.webp') else sys.exit('src-menu.webp est un lien : le retirer avant')
p2, p1 = [np.asarray(Image.open(f'{D}/{n}').convert('L').resize((W, H), Image.BICUBIC)).astype(np.float32) for n in ('d-menu2.png', 'ancien-d-menu.png')]
p1 = cv2.warpAffine(gomme(p1, (1196, 160, 1330, 282)), M, (W, H), borderMode=cv2.BORDER_REPLICATE); f = G((m > 0).astype(np.float32), 16)
Image.fromarray(np.clip(p2 * (1 - f) + p1 * f, 0, 255).astype(np.uint8)).resize(Image.open(f'{D}/d-menu2.png').size, Image.LANCZOS).save(f'{D}/d-menu.png'); print('ok')
