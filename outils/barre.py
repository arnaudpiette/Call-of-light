# À lancer depuis la racine : python3 outils/barre.py DOSSIER   (DOSSIER contient src-*.webp, les scènes d'origine)
# Certaines scènes arrivent avec leur barre d'armes dessinée en bas. Le site affiche la sienne, animée : on relève les icônes
# (public/img/arsenal.webp) puis on rebouche le décor en recopiant une zone voisine, fondue dans la lumière de l'endroit.
import os, sys, cv2, numpy as np
from PIL import Image
D=sys.argv[1]; la=lambda n:os.path.exists(f'{D}/src-{n}.webp'); lire=lambda n:cv2.imread(f'{D}/src-{n}.webp')
def reboucher(im,poses):
    # tous les morceaux d'abord, fondus entre eux, puis un seul raccord avec le décor intact autour
    H,W=im.shape[:2]; k=W/2000; pose=im.astype(np.float32); M=np.zeros((H,W),np.uint8)
    for b,sx,sy,*mir in poses:
        x0,y0,x1,y1=[int(v*k) for v in b]; X,Y=int(sx*k),int(sy*k); p=im[Y:Y+y1-y0,X:X+x1-x0].astype(np.float32); p=p[:,::-1] if mir else p
        deja=M[y0:y1,x0:x1]>0; f=max(1,int(np.where(deja.any(0))[0].size*.9)) if deja.any() and deja.any(0).sum()<60*k else int(11*k); d=np.minimum(np.arange(x1-x0)+1,(x1-x0)-np.arange(x1-x0)); w=np.clip(d/f,0,1)[None,:].repeat(y1-y0,0); w=np.where(deja,w,1)[...,None]
        pose[y0:y1,x0:x1]=p*w+pose[y0:y1,x0:x1]*(1-w); M[y0:y1,x0:x1]=255
    x,y,w,h=cv2.boundingRect(M); g=4; src=pose[y-g:y+h+g,x-g:x+w+g].clip(0,255).astype(np.uint8); m=M[y-g:y+h+g,x-g:x+w+g].copy()
    # raccord en échelle logarithmique : la lumière se multiplie au lieu de s'ajouter, les noirs ne se bouchent pas
    L=(np.log(np.arange(256)/12+1)/np.log(255/12+1)*255).round().astype(np.uint8); I=((np.exp(np.arange(256)/255*np.log(255/12+1))-1)*12).round().clip(0,255).astype(np.uint8)
    r=cv2.LUT(cv2.seamlessClone(cv2.LUT(src,L),cv2.LUT(im,L),m,(x-g+(w+2*g)//2,y-g+(h+2*g)//2),cv2.NORMAL_CLONE),I)
    return np.where(M[...,None]>0,r,im)
# zone à couvrir (repère 2000×1125), puis coin haut gauche de la zone recopiée, 1 = en miroir
POSES={
 'e4':[((785,982,1010,1112),662,852),((992,982,1216,1112),975,850),((740,1030,798,1100),640,960),((618,1042,752,1066),618,1070),((1204,1030,1262,1100),1040,880),((1250,1042,1388,1066),1250,1014)],
 'e5':[((795,985,948,1114),672,828),((900,985,1080,1114),1090,855),((1032,985,1210,1114),1088,862,1),((630,1036,805,1090),645,850),((1195,1036,1370,1090),1075,870,1)],
 'e6':[((785,982,1010,1112),470,872),((995,982,1225,1112),730,868),((610,1035,800,1098),440,850),((1205,1035,1390,1098),500,880,1),((1755,982,1868,1085),1640,985),((1858,982,1966,1085),1640,985,1)],
 'e7':[((785,982,1000,1112),690,848),((985,982,1235,1112),985,846),((612,1030,802,1100),850,912),((1205,1030,1392,1100),1058,900)],
 'e8':[((785,982,1000,1112),638,848),((985,982,1235,1112),1242,912),((612,1030,802,1100),808,905),((1205,1030,1392,1100),1215,945)],
 '14':[((790,980,1000,1112),985,700),((985,980,1210,1112),985,835),((665,1025,805,1084),560,985),((1190,1025,1330,1084),1062,900)],
 '15':[((785,976,1005,1118),1385,940),((990,976,1215,1118),1340,850,1),((590,1012,800,1100),1385,870),((1200,1012,1395,1100),1385,870)],
 '16':[((785,978,1215,1112),830,800),((690,1005,800,1112),850,860),((1205,1005,1318,1112),1040,850)],
}
# icônes : katana, chaîne, étoile, arc
cases=[('16',231,52,98),('15',377,62,90),('16',381,52,96),('14',240,65,86)]; s=[]
for n,x,y,c in cases if all(la(c[0]) for c in cases) else []:
    k=1360/1000; X,Y,C=int(1240+x*k),int(1840+y*k),int(c*k); s.append(cv2.resize(lire(n)[Y:Y+C,X:X+C],(200,200),interpolation=cv2.INTER_LANCZOS4))
if s: Image.fromarray(cv2.cvtColor(np.hstack(s),cv2.COLOR_BGR2RGB)).save('public/img/arsenal.webp',quality=90,method=6)
for n,z in POSES.items():
    if not la(n): continue
    cv2.imwrite(f'{D}/nu-{n}.png',reboucher(lire(n),z)) # jeu.py la prend à la place de src-{n}.webp
