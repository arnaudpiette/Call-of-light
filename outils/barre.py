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

# ── barres à losanges : la forme exacte est effacée, le décor recopié, et la lumière du bord prolongée à l'intérieur
def losanges(H,W,k):
    M=np.zeros((H,W),np.uint8); P=lambda l:cv2.fillPoly(M,[np.int32(np.array(l)*k)],255)
    for x in (843,949,1053,1158): P([(x,972),(x+64,1040),(x,1104),(x-64,1040)]); P([(x-26,1062),(x+26,1062),(x+26,1110),(x-26,1110)])
    P([(740,1030),(1262,1030),(1262,1062),(1222,1098),(780,1098),(740,1062)]); P([(614,1040),(1388,1040),(1388,1072),(614,1072)])
    return cv2.GaussianBlur(cv2.dilate(M,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(37,37))),(0,0),.1)
def fondre(im,pieces,libres=()):
    k=im.shape[1]/2000; H,W=im.shape[:2]; M=losanges(H,W,k)>0; acc=np.zeros((H,W,3),np.float32); pw=np.zeros((H,W,1),np.float32)
    for x0,x1,y0,y1,dx,dy,mir,*br in pieces:
        a,b,c,d=[int(v*k) for v in (x0,x1,y0,y1)]; xs=np.arange(a,b); ys=np.arange(c,d); sx=(a+b-1-xs if mir else xs)+int(dx*k); p=im[np.ix_(ys+int(dy*k),sx.clip(0,W-1))].astype(np.float32)
        if br: p=np.clip(95+(p-cv2.GaussianBlur(p,(0,0),30)).mean(2,keepdims=True)*br[0],5,255).repeat(3,2)
        r=lambda v,l,h:np.clip(np.minimum(v-l+1,h-v)/(26*k),.001,1); w=(r(xs,a,b)[None,:]*r(ys,c,d)[:,None])[...,None]; acc[c:d,a:b]+=p*w; pw[c:d,a:b]+=w
    src=np.where(pw>0,acc/np.maximum(pw,1e-9),im); lg=lambda v:np.log(v.astype(np.float32)+10)
    # la différence de lumière au bord de la zone se prolonge doucement à l'intérieur
    connu=~M&(pw[...,0]>0)
    for b in libres: x0,y0,x1,y1=[int(v*k) for v in b]; connu[y0:y1,x0:x1]=False
    D=lg(im)-lg(src); q=connu.astype(np.float32)[...,None]; D=cv2.GaussianBlur(D*q,(0,0),7)/np.maximum(cv2.GaussianBlur(q,(0,0),7)[...,None],1e-4)
    h,w=H//4,W//4; d=cv2.resize(D,(w,h),interpolation=cv2.INTER_AREA); m=cv2.resize(connu.astype(np.uint8),(w,h),interpolation=cv2.INTER_NEAREST)[...,None]>0
    bord=m&(cv2.GaussianBlur((~m[...,0]).astype(np.float32),(0,0),2)[...,None]>.01); X0,X1,Y0,Y1=int(560*k/4),int(1440*k/4),int(930*k/4),h; f=np.where(m,d,d[bord[...,0]].mean(0)).astype(np.float32)[Y0:Y1,X0:X1]; fm=m[Y0:Y1,X0:X1]; f0=f.copy()
    for _ in range(4000): f=np.where(fm,f0,cv2.blur(f,(3,3)))
    full=np.zeros((h,w,3),np.float32); full[Y0:Y1,X0:X1]=f; full=cv2.GaussianBlur(cv2.resize(full,(W,H),interpolation=cv2.INTER_CUBIC),(0,0),3)
    r=(np.exp(lg(src)+full)-10).clip(0,255); a=cv2.GaussianBlur(cv2.erode(M.astype(np.float32),np.ones((9,9))),(0,0),4)[...,None]; o=(im*(1-a)+r*a).round().astype(np.uint8); return o
# x0, x1, y0, y1 à couvrir, décalage de la zone recopiée, 1 = en miroir, puis force du grain s'il ne faut que la matière (brume) ; ensuite les zones dont la lumière ne doit pas déborder
LOSANGES={
 'e9':([(590,820,1000,1092,62,-108,0),(765,1010,945,1040,20,-88,0),(765,1010,1015,1124,20,-148,0),(960,1245,945,1040,200,-52,0),(960,1245,1028,1124,240,-130,0),(1200,1415,1000,1110,10,-108,0)],()),
 '17':([(590,800,1016,1098,0,-62,0),(765,985,945,1124,-375,0,0),(955,1245,945,1124,-635,0,1),(1215,1415,1016,1098,0,-62,0)],()),
 '18':([(590,820,1012,1098,812,-70,1),(765,1010,945,1124,634,0,0),(960,1245,945,1124,436,-14,1),(1200,1415,1012,1098,10,-64,0)],()),
 '19':([(590,718,1012,1098,-45,-62,0),(686,776,1012,1098,35,-62,0),(765,1010,945,1070,450,-36,0),(765,1010,1050,1124,450,-86,0),(960,1245,945,1070,230,-36,1),(960,1245,1050,1124,230,-86,1),(1200,1415,1012,1098,0,-62,0)],()),
 'e10':([(590,800,1000,1110,480,-150,0,.35),(765,1000,945,1124,360,-130,1,.5),(960,1245,945,1124,160,-135,0),(1200,1415,1000,1110,-20,-150,0)],[(590,1000,632,1110)]),
 '20':([(590,830,1012,1098,830,0,1),(1180,1415,1012,1098,-830,0,1),(765,905,945,1014,-130,14,0),(885,1010,945,1006,-222,22,0),(990,1110,945,1010,-337,18,0),(1085,1235,945,1012,-412,16,0),(765,1010,992,1124,-475,0,0),(985,1245,992,1124,430,0,0)],()),
 '21':([(590,820,1012,1098,-45,-88,0),(765,1010,945,1040,0,-85,0),(765,1010,1028,1124,-200,-148,0),(960,1245,945,1040,0,-85,0),(960,1245,1028,1124,90,-165,0),(1200,1415,1012,1098,10,-88,0)],()),
}
for n,z in LOSANGES.items():
    if la(n): cv2.imwrite(f'{D}/nu-{n}.png',fondre(lire(n),*z))
