# À lancer depuis la racine, avant barre.py : python3 outils/eclipse.py DOSSIER   (DOSSIER contient src-*.webp, dont src-17.webp)
# Dans ce monde, l'astre de la nuit est un soleil éclipsé. Les scènes arrivées avec une lune reçoivent l'éclipse peinte de la scène du Cerf (17).
# L'image d'origine est gardée sous lune-ID.webp.
import os, sys, cv2, numpy as np
D=sys.argv[1]; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# scène : centre et rayon de la lune, rayon voulu pour l'éclipse, puis disque à ne pas couvrir (la carte ronde), en 2000 x 1125
LUNES={'19':(1721.2,119.5,30,31,(1880,128,107))}
E17=(1257.4,364.4,109) # l'éclipse de la scène 17 (3840 x 2160) : centre et rayon du disque
for n,(x,y,r,R,carte) in LUNES.items():
    garde=f'{D}/lune-{n}.webp'; src=f'{D}/src-{n}.webp'
    if not os.path.exists(garde): os.rename(src,garde)
    im=cv2.imread(garde).astype(np.float32); H,W=im.shape[:2]; k=W/2000; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); d=np.hypot(xx-x*k,yy-y*k)/k; libre=ss(carte[2]-1,carte[2]+3,np.hypot(xx-carte[0]*k,yy-carte[1]*k)/k)
    # la lune et son halo bleu s'effacent dans le ciel
    bas=cv2.inpaint(cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA).clip(0,255).astype(np.uint8),(cv2.resize(d,(W//4,H//4))<r*1.22).astype(np.uint8)*255,9,cv2.INPAINT_TELEA); bas=cv2.GaussianBlur(cv2.resize(bas,(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32),(0,0),6*k)
    a=(1-ss(r*1.08,r*1.3,d))[...,None]; im=im*(1-a)+bas*a; im*=1-(.28*np.exp(-(d/(r*2.1))**2)*libre)[...,None]
    # la lumière dorée gagne les nuages et les fleurs voisines
    lum=(im.max(2)/255)[...,None]; im+=np.array([10,62,150],np.float32)*lum*(np.exp(-(d/(r*3.1))**2)*libre)[...,None]
    e=cv2.GaussianBlur(cv2.imread(f'{D}/src-17.webp'),(0,0),.8).astype(np.float32); ex,ey,er=E17; z=er/(R*k); w=cv2.remap(e,(xx-x*k)*z+ex,(yy-y*k)*z+ey,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
    q=d/R; ciel=np.array([62,52,58],np.float32); cour=np.clip(w-ciel,0,255)*1.25*((1-ss(1.25,1.95,q))*(1-ss(1.02,1.22,(yy/k-y)/R))*libre)[...,None]
    im=255-(255-im)*(255-cour)/255; a=((1-ss(.93,1.0,q))*libre)[...,None]; im=im*(1-a)+(np.clip(w-ciel*.72,0,255)+[7,5,6])*a
    cv2.imwrite(src,im.clip(0,255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,101]); print(n)
