# À lancer depuis la racine : python3 outils/fleches.py DOSSIER   (après barre.py, avant depth.py et jeu.py ; demande opencv)
# Scènes où des flèches volent (« fleches » dans jeu.json : talon, pointe, demi-largeur, recul au départ, avance à l'arrivée, décalage dans la volée).
# vide-18.png : la scène sans ses flèches, pour la profondeur et l'énergie. jeu-18-h.webp : le cadre « vol », décor repeint derrière les flèches ;
# sa transparence dit où : 0 = rien, 1/4 = à repeindre, au-delà = la flèche.
import sys, json, cv2, numpy as np
from PIL import Image
D=sys.argv[1]
for s in json.load(open('src/jeu.json')):
    if 'fleches' not in s: continue
    n=s['id']; im=cv2.imread(f'{D}/nu-{n}.png'); H,W=im.shape[:2]; k=W/2000; yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    bande=np.zeros((H,W),np.float32); coeur=bande.copy()
    for x0,y0,x1,y1,l,*_ in s['fleches']:
        a=np.array([x0,y0])*k; b=np.array([x1,y1])*k-a; L=np.hypot(*b); b/=L; h=(xx-a[0])*b[0]+(yy-a[1])*b[1]; v=np.abs(-(xx-a[0])*b[1]+(yy-a[1])*b[0]); l*=k
        m=np.clip(np.minimum(np.minimum(h/(26*k),((L+4*k-h)*.7+3*k-v)/(4*k)),(l-v)/(.3*l)),0,1); bande=np.maximum(bande,m)
        if l>20*k: coeur=np.maximum(coeur,np.clip((5.5*k-v)/(1.5*k),0,1)*(h>L*.32)*(h<L)) # le bois sombre des grandes flèches ne se détache pas du décor : on le garde en entier
    net=lambda u,v,x:(lambda t:t*t*(3-2*t))(np.clip((x-u)/(v-u),0,1)); r=4; petit=cv2.resize(im,(W//r,H//r),interpolation=cv2.INTER_AREA); b=np.random.default_rng(7).normal(0,1,(H,W)).astype(np.float32); g=sum(cv2.GaussianBlur(b,(0,0),q*k)*q for q in (.8,2,5))
    def repeindre(zone,e): # en petit, sans les traînées les plus vives du bord, puis un grain léger par-dessus
        m=(cv2.resize(zone,(W//r,H//r),interpolation=cv2.INTER_AREA)>.02).astype(np.uint8)*255; p=cv2.GaussianBlur(cv2.erode(petit,np.ones((e,e),np.uint8)),(0,0),2)
        return cv2.GaussianBlur(cv2.resize(cv2.inpaint(p,m,9,cv2.INPAINT_TELEA),(W,H),interpolation=cv2.INTER_CUBIC),(0,0),5*k).astype(np.float32)*(1+.02*e)+(g/g.std()*1.8)[...,None]
    # la flèche : ce qui diffère du décor et rougeoie (ou éclate de blanc), pas les cailloux
    ec=np.abs(im-repeindre(bande,9)).max(2)/255; c=cv2.GaussianBlur(im.astype(np.float32)/255,(0,0),1.2)
    al=net(.05,.26,cv2.GaussianBlur(ec,(0,0),1.2))*np.maximum(net(.05,.16,c[...,2]-c[...,:2].max(2)),net(.6,.8,c.min(2))); al=np.maximum(al,coeur)*np.clip(bande*1.6,0,1)
    # le décor derrière elle : seule sa silhouette, un peu élargie, est repeinte
    large=cv2.dilate((al>.04).astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(13*k)|1,)*2)).astype(np.float32); e=cv2.GaussianBlur(large,(0,0),3*k)[...,None]; e=np.clip(e*1.25,0,1)
    vide=im*(1-e)+repeindre(large,3)*e; cv2.imwrite(f'{D}/vide-{n}.png',vide.clip(0,255).astype(np.uint8)); bande=e[...,0]
    A=np.where(bande>.01,.25+.75*al,0); x0,y0,x1,y1=[int(v*k) for v in s['vol']]; t=(2048,round(2048*(y1-y0)/(x1-x0)))
    o=np.dstack([vide[y0:y1,x0:x1,::-1],A[y0:y1,x0:x1]*255]).clip(0,255).astype(np.uint8); q=[Image.fromarray(o[...,:3]).resize(t,Image.LANCZOS),Image.fromarray(o[...,3]).resize(t,Image.LANCZOS)]; q[0].putalpha(q[1]); q[0].save(f'public/img/jeu-{n}-h.webp',quality=82,alpha_quality=90,method=6,exact=True); print(n,t)
