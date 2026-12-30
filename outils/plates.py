import numpy as np,cv2,os
from PIL import Image
U='up/';O='/home/user/Call-of-light/public/img/'; os.makedirs(O,exist_ok=True)
def save(a,n,w,q=80):
    im=Image.fromarray(a) if isinstance(a,np.ndarray) else a
    if im.width>w: im=im.resize((w,round(w*im.height/im.width)),Image.LANCZOS)
    im.save(O+n+'.webp',quality=q,method=6); print(n,im.size,os.path.getsize(O+n+'.webp')//1024,'KB')
L=lambda n:np.array(Image.open(U+n+'.png').convert('RGB'))
# nettoyage : retire le nom incrusté de la planche 39 (il est recréé en HTML)
def patch(im,boxes,r=9,blur=0,bord=10):
    s=1200/im.shape[1]; sm=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); m=np.zeros(sm.shape[:2],np.uint8)
    for (x0,y0,x1,y1) in boxes: m[y0:y1,x0:x1]=255
    f=cv2.inpaint(sm,m,r,cv2.INPAINT_TELEA)
    if blur: f=cv2.GaussianBlur(f,(0,0),blur)
    f=cv2.resize(f,(im.shape[1],im.shape[0]),interpolation=cv2.INTER_CUBIC).astype(np.float32)
    f+=np.random.default_rng(1).normal(0,2.2,f.shape)
    M=cv2.GaussianBlur(cv2.resize(m,(im.shape[1],im.shape[0])),(0,0),bord)[...,None]/255.
    return (im*(1-M)+f*M).clip(0,255).astype(np.uint8)
import sys
todo=sys.argv[1:]
def clone39(a):
    a=cv2.resize(a,(2400,1350),interpolation=cv2.INTER_AREA)
    # le nom vertical est recouvert par la matière voisine, à gauche
    x0,x1,y0,y1=272,520,250,1030; dx=x1-x0
    src=a[y0-36:y1-36,x0-dx:x1-dx]; m=np.zeros(src.shape[:2],np.uint8); m[6:-6,6:-6]=255
    return cv2.seamlessClone(src.copy(),a.copy(),m,((x0+x1)//2,(y0+y1)//2),cv2.NORMAL_CLONE)
if '39' in todo: save(clone39(L('39')),'duel',2400,80)
if '41' in todo: save(L('41'),'choc',2400,80)
if '28' in todo: save(L('28'),'torii',2000,78)
if '38' in todo: save(L('38'),'combat',2400,78)
if '40' in todo: save(L('40')[:, :],'usaretama',2000,78)
if 'poster' in todo: save(L('poster')[:round(2804*.625*L('poster').shape[0]/2804)],'affiche',2000,80)
for i,n in enumerate(['32','33','34','35']):
    if n in todo:
        a=L(n); H,W=a.shape[:2]; save(a[:,int(W*.175):],'arme-%d'%(i+1),1800,78)
if '29' in todo:
    a=L('29'); a=cv2.resize(a,(2400,1350),interpolation=cv2.INTER_AREA)
    a=patch(a,[(355,192,852,345),(330,425,870,660)],5,7,9).astype(np.float32)
    S=2; H,W=1350,2400; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); y=yy/S; x=xx/S
    def poly(pts,f): 
        m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.int32(np.array(pts)*S)],255); return cv2.GaussianBlur(m,(0,0),f)[...,None]/255.
    # torii redessiné sous le mot PITCH : ouverture lumineuse, deux piliers, deux socles
    dedans=poly([(492,186),(708,186),(722,452),(478,452)],5)
    g=np.exp(-(((x-600)/120)**2+((y-350)/120)**2)*.9); br=cv2.GaussianBlur(np.random.default_rng(5).normal(0,1,(H//60,W//60)).astype(np.float32),(0,0),1); br=cv2.resize(br,(W,H),interpolation=cv2.INTER_CUBIC)
    haut=np.clip((y-186)/260,0,1); base=np.stack([10+16*haut,52+46*haut,34+20*haut],-1)
    lum=base+g[...,None]*np.array([44,86,44])*(1+.25*br[...,None])
    a=a*(1-dedans)+lum*dedans
    n=cv2.resize(np.random.default_rng(6).normal(0,1,(H//2,W//10)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)
    for sg in (-1,1):
        c=600+sg*128; pil=poly([(c-21-sg*-6,186),(c+21-sg*-6-0,186),(c+24+sg*6,418),(c-24+sg*6,418)],1.6); soc=poly([(c-36+sg*6,404),(c+36+sg*6,404),(c+42+sg*6,446),(c-42+sg*6,446)],1.8)
        bord=np.clip(1-np.abs(x-(c-sg*18))/16,0,1)[...,None]
        bois=np.array([13,24,15])+n[...,None]*2.2+bord*np.array([40,92,44])*np.clip((y-190)/200,0,1)[...,None]
        a=a*(1-pil)+bois*pil; a=a*(1-soc)+(bois*.8)*soc
    a=(a+np.random.default_rng(2).normal(0,2,a.shape)).clip(0,255).astype(np.uint8)
    save(a,'foret',2000,82)
if 'salon' in todo:
    G='/root/.claude/uploads/82970e83-a1e7-5922-9c21-e4e7238673a7/'
    save(Image.open(G+'801272d7-image.png').convert('RGB'),'salon',2560,76); save(Image.open(G+'2a69dbe5-image.png').convert('RGB'),'salon-portrait',1400,76)
    save(Image.open(G+'25b9d0b6-image.png').convert('RGB'),'edition',1672,84)
if 'logo' in todo:
    a=L('logo').astype(np.float32); al=(a.max(2)-10).clip(0)/245; al=al**.9
    rgb=(a/np.maximum(al[...,None],.004)).clip(0,255)
    im=np.dstack([rgb,al*255]).clip(0,255).astype(np.uint8)
    H,W=al.shape; yy,xx=np.mgrid[0:H,0:W]; e=np.minimum.reduce([xx,W-1-xx,yy,H-1-yy])/120.; im[...,3]=(im[...,3]*e.clip(0,1)).astype(np.uint8)
    save(Image.fromarray(im,'RGBA'),'logo',1200,86)
for n in ['d39:duel','d41:choc','dposter:affiche']:
    s,d=n.split(':')
    if 'depth' in todo:
        im=Image.open(U+s+'.png')
        if s=='dposter': im=im.crop((0,0,im.width,round(im.height*.625)))
        save(im,d+'-z',518,80)
