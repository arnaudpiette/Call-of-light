# Arche du pitch : à lancer depuis la racine du dépôt (numpy, pillow, opencv, onnxruntime).
# python3 outils/arche.py arche.png planche-pitch.png depth.onnx
# Produit foret-arche(.webp, -m), son relief (pitch-z), et pitch(.webp, -m) : le mot PITCH posé sur la même arche.
import sys, numpy as np, cv2, onnxruntime as ort
from PIL import Image
I = 'public/img/'; arche, planche, modele = sys.argv[1:4]
a = Image.open(arche).convert('RGB')
a.save(I + 'foret-arche.webp', quality=80, method=6); a.resize((1920, 1080), Image.LANCZOS).save(I + 'foret-arche-m.webp', quality=80, method=6)
# relief
s = ort.InferenceSession(modele, providers=['CPUExecutionProvider']); i = s.get_inputs()[0]; h, w = 518, 924
if isinstance(i.shape[2], int): h, w = i.shape[2:4]
x = (np.asarray(a.resize((w, h), Image.BICUBIC)).astype(np.float32) / 255 - [.485, .456, .406]) / [.229, .224, .225]
d = s.run(None, {i.name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze(); d = (d - d.min()) / (d.max() - d.min())
Image.fromarray((cv2.GaussianBlur(d, (0, 0), 2) * 255).astype(np.uint8)).resize((518, 291), Image.BICUBIC).save(I + 'pitch-z.webp', quality=85, method=6)
# le mot : tout ce qui brille dans sa zone, plus la lame qui le traverse
W, H = 2400, 1350; m = np.asarray(Image.open(planche).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
f = np.asarray(a.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255; y, x = np.mgrid[0:H, 0:W].astype(np.float32)
ss = lambda p, q, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - p) / (q - p), 0, 1))
zone = 1 - ss(.72, 1., ((np.abs(x - 1205) / 560) ** 3 + (np.abs(y - 555) / 210) ** 3) ** (1 / 3)); zone *= ss(368, 384, y)
al = ss(.30, .62, m.max(2)) * zone
al[655:790, 940:985] = 0; al[655:790, 1412:1456] = 0  # arêtes des piliers de l'ancienne arche
lame = np.zeros((H, W), np.uint8); cv2.fillPoly(lame, [np.int32([(735, 634), (900, 605), (1210, 562), (1480, 515), (1690, 497), (1690, 511), (1480, 543), (1210, 579), (900, 616), (735, 638)])], 255)
al = np.maximum(al, cv2.GaussianBlur(lame.astype(np.float32) / 255, (0, 0), 1.2) * ss(735, 860, x) * (1 - ss(1560, 1690, x)))
plein = cv2.morphologyEx((al > .5).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(np.float32)
ombre = np.clip(cv2.GaussianBlur(plein, (0, 0), 16) * 1.5, 0, 1); lueur = cv2.GaussianBlur(plein, (0, 0), 60)
fond = f * .62 * (1 - .72 * ombre)[..., None] + np.array([.05, .30, .05], np.float32) * lueur[..., None] * .8
o = fond * (1 - al[..., None]) + m * al[..., None]
o = Image.fromarray((o.clip(0, 1) * 255).astype(np.uint8)); o.save(I + 'pitch.webp', quality=84, method=6); o.resize((1280, 720), Image.LANCZOS).save(I + 'pitch-m.webp', quality=82, method=6)
