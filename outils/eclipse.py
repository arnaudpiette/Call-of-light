# À lancer depuis la racine : python3 outils/eclipse.py DOSSIER [noms…]   (DOSSIER contient src-17.webp, et les scènes d'origine src-*.webp s'il y en a)
# Dans ce monde, l'astre de la nuit est un soleil éclipsé. Les images arrivées avec une lune reçoivent l'éclipse peinte de la scène du Cerf (17).
# Une scène présente dans DOSSIER y est corrigée (ensuite : barre.py, jeu.py). Les autres le sont dans public/img, à toutes leurs tailles.
# L'image d'avant est toujours gardée dans DOSSIER sous lune-NOM.webp : on repart d'elle à chaque fois.
import os, sys, shutil, cv2, numpy as np
from PIL import Image
D=sys.argv[1]; I='public/img/'; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
E17=(1257.4,364.4,109) # l'éclipse de la scène 17 (3840 x 2160) : centre et rayon du disque
# centre et rayon de la lune, rayon de l'éclipse (largeur d'image = 2000). croissant : cadre où l'effacer.
# force : éclat ; flou : décor flou ; libre : zone où dessiner ; teinte : couleur de la couronne ; arc : bord d'un objet placé devant ; vers : autre place pour l'éclipse (dans le duel, entre les deux combattants)
CARTE=(1880,128,107)
LUNES={
 'jeu-19':dict(l=(1721.2,119.5,30,31)),
 'jeu-e8':dict(l=(1532.2,28.4,23.5,25)), 'jeu-e7':dict(l=(1603.6,24.3,19.5,22)), 'jeu-e4':dict(l=(1589.9,32.5,19.4,22)),
 'jeu-e10':dict(l=(1274.7,33,25.2,26)),
 'jeu-menu':dict(l=(1306.5,160.4,76.5,76),libre=(0,72,1462,1125),force=.9),
 'jeu-menu2':dict(l=(1306.5,160.4,76.5,76),libre=(0,72,1462,1125),force=.9,teinte=(.35,.52,1),arc=(1166,150,1236,310)),
 'jeu-14':dict(l=(998.4,76.6,41.3,41)), 'jeu-16':dict(l=(1859.4,44,34.4,35)),
 'jeu-e6':dict(l=(1199.5,47.3,35.5,36)), 'jeu-15':dict(l=(1733,13,40,40),libre=(0,0,2000,76)),
 'arme-4':dict(l=(606.4,277.7,63.6,60),force=.85),
 'duel':dict(l=(1466,298,46,31),croissant=(1436,226,1516,366),force=.62), 'duel-fond':dict(l=(1466,298,46,31),croissant=(1436,226,1516,366),force=1.9,flou=1.2,vers=(988,262,43)),
}
def poser(im,l,force=1,flou=0,libre=None,croissant=None,carte=None,teinte=(1,1,1),arc=None,vers=None):
    x,y,r,R=l; H,W=im.shape[:2]; k=W/2000; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); X,Y=xx/k,yy/k; d=np.hypot(X-x,Y-y); la=np.ones((H,W),np.float32)
    if carte: la*=ss(carte[2]-1,carte[2]+3,np.hypot(X-carte[0],Y-carte[1]))
    if libre: la*=((X>libre[0])&(Y>libre[1])&(X<libre[2])&(Y<libre[3]))
    if arc: la*=ss(4,22,((X-arc[0])*(arc[3]-arc[1])-(Y-arc[1])*(arc[2]-arc[0]))/np.hypot(arc[2]-arc[0],arc[3]-arc[1])) # l'arc passe devant
    # la lune et son halo s'effacent dans le ciel
    q4=(W//4,H//4); dans=((X>croissant[0])&(Y>croissant[1])&(X<croissant[2])&(Y<croissant[3])).astype(np.float32) if croissant else None; zone=(cv2.resize(d,q4)<r*1.22) if not croissant else (cv2.resize(dans,q4)>.5)&(cv2.dilate((cv2.resize(cv2.GaussianBlur(im[...,1]-cv2.GaussianBlur(im[...,1],(0,0),14*k),(0,0),k),q4)>3).astype(np.uint8),np.ones((9,9)))>0)
    bas=cv2.inpaint(cv2.resize(im,q4,interpolation=cv2.INTER_AREA).clip(0,255).astype(np.uint8),zone.astype(np.uint8)*255,9,cv2.INPAINT_TELEA); bas=cv2.GaussianBlur(cv2.resize(bas,(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32),(0,0),(6 if not croissant else 2)*k)
    a=((1-ss(r*1.08,r*1.3,d)) if not croissant else cv2.GaussianBlur(cv2.resize(zone.astype(np.float32),(W,H)),(0,0),2*k)*1.)[...,None]; im=im*(1-a)+bas*a
    if vers: x,y,R=vers; d=np.hypot(X-x,Y-y)
    im=im*(1-.28*np.exp(-(d/(R*2.1))**2)*la)[...,None]
    # la lumière dorée gagne les nuages voisins
    lum=(im.max(2)/255)[...,None]; w=(np.exp(-(d/(R*3.1))**2)*la)[...,None]; im=im*(1-.45*w)+lum*255*np.array([.50,.66,.92],np.float32)*teinte*.45*w+np.array([2,30,80],np.float32)*teinte*lum*w*force
    e=cv2.GaussianBlur(cv2.imread(f'{D}/src-17.webp'),(0,0),max(.8,109/(R*k)*.45)).astype(np.float32); ex,ey,er=E17; z=er/(R*k); c=cv2.remap(e,(xx-x*k)*z+ex,(yy-y*k)*z+ey,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
    q=d/R; ciel=np.array([62,52,58],np.float32); cour=np.clip(c-ciel,0,255)*(1.25*force*(1-ss(1.25,1.95,q))*(1-ss(.35,1.15,(Y-y)/R)*ss(1.03,1.22,q))*la)[...,None]*np.array(teinte,np.float32); noir=(1-ss(.93,1.0,q))*la
    if flou: cour=cv2.GaussianBlur(cour,(0,0),flou); noir=cv2.GaussianBlur(noir.astype(np.float32),(0,0),flou)
    im=255-(255-im)*(255-cour)/255; a=noir[...,None]; return (im*(1-a)+(np.clip(c-ciel*.72,0,255)*force+[7,5,6])*a).clip(0,255).round().astype(np.uint8)
for n,o in LUNES.items():
    if len(sys.argv)>2 and n not in sys.argv[2:]: continue
    s=n.replace('jeu-',''); src=f'{D}/src-{s}.webp'; garde=f'{D}/lune-{s}.webp'; l=dict(o,carte=CARTE if n.startswith('jeu-') and n not in('jeu-menu','jeu-menu2','jeu-14','jeu-15','jeu-16') else None)
    if os.path.exists(src):
        if not os.path.exists(garde): shutil.copy(src,garde)
        cv2.imwrite(src,poser(cv2.imread(garde).astype(np.float32),**l),[cv2.IMWRITE_WEBP_QUALITY,101])
    elif os.path.exists(f'{I}{n}.webp') and n!='jeu-19':
        if not os.path.exists(garde): shutil.copy(f'{I}{n}.webp',garde)
        im=Image.fromarray(poser(cv2.imread(garde).astype(np.float32),**l)[...,::-1])
        for t in ('','-m','-p'):
            f=f'{I}{n}{t}.webp'
            if os.path.exists(f): im.resize(Image.open(f).size,Image.LANCZOS).save(f,quality=84,method=6)
    # l'image d'énergie ne fait plus scintiller la lune disparue
    e=f'{I}{n}-e.webp'
    if n=='jeu-menu2' and os.path.exists(e):
        a=np.asarray(Image.open(e).convert('RGB')).astype(np.float32).copy(); h,w=a.shape[:2]; yy,xx=np.mgrid[0:h,0:w]*(2000/w); a[...,0]*=ss(1.15,1.3,np.hypot(xx-o['l'][0],yy-o['l'][1])/o['l'][2]); Image.fromarray(a.round().astype(np.uint8)).save(e,quality=92,method=6)
    print(n,flush=True)
