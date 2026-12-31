# À lancer depuis la racine : python3 outils/marteau.py DOSSIER   (après barre.py ; demande opencv)
# Le marteau du maître d'armes est détouré pour se lever seul, sans tirer la lame ni l'enclume avec lui.
# jeu-e7-h.webp : à gauche le décor repeint derrière le marteau, à droite sa silhouette. Le cadre est « marteau » dans jeu.json.
import sys, json, cv2, numpy as np
D=sys.argv[1]; im=cv2.imread(f'{D}/nu-e7.png'); k=im.shape[1]/2000; x0,y0,x1,y1=next(s for s in json.load(open('src/jeu.json')) if s['id']=='e7')['marteau']
F=[(944,520),(980,520),(978,548),(975,562),(974,573),(980,573),(999,583),(1004,594),(1003,614),(990,619),(978,628),(954,618),(960,602),(950,592),(943,580),(934,571),(938,563),(944,566),(947,548)]
m=np.zeros(im.shape[:2],np.uint8); cv2.fillPoly(m,[np.int32(np.array(F)*k*16)],255,cv2.LINE_AA,4)
c=lambda a:a[int(y0*k):int(y1*k),int(x0*k):int(x1*k)]
p,s=c(im),c(m); large=cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))); fond=cv2.inpaint(p,(large>8).astype(np.uint8)*255,9,cv2.INPAINT_TELEA)
# des étincelles voisines redonnent du grain à la partie repeinte
v=np.roll(p,int(34*k),1).astype(np.float32); det=v-cv2.GaussianBlur(v,(0,0),5); w=(cv2.GaussianBlur(large,(0,0),3)/255.*(1-np.roll(cv2.GaussianBlur(cv2.dilate(large,np.ones((9,9),np.uint8)),(0,0),3),int(34*k),1)/255.))[...,None]; w[:int((560-y0)*k)]=0
fond=(fond+det*w*.8).clip(0,255).astype(np.uint8); s=cv2.GaussianBlur(s,(0,0),1.1)
from PIL import Image
Image.fromarray(np.hstack([fond[...,::-1],np.repeat(s[...,None],3,2)])).resize((512,round(256*(y1-y0)/(x1-x0))),Image.LANCZOS).save('public/img/jeu-e7-h.webp',quality=92,method=6)
