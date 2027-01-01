# Les images de l'e-mail de confirmation : l'affiche tranchée en deux le long du sabre, et le titre coupé comme le logo.
# python3 outils/courriel.py affiche-avec-logo.webp isnet-anime.onnx cinzel-900.ttf   (numpy, pillow, opencv, onnxruntime)
import os, sys, numpy as np, onnxruntime as o, cv2
from PIL import Image, ImageDraw, ImageFont
AFFICHE, MODELE, POLICE = sys.argv[1:4]; OU = 'public/courriel/'; os.makedirs(OU, exist_ok=True); G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
# ── le héros, détouré ──
a=Image.open(AFFICHE).convert('RGB'); W,H=a.size; w=.9*W; h=w*630/1200; y=.056*H; x=(W-w)/2
a=a.resize((2400,1260),Image.LANCZOS,box=(x,y,x+w,y+h))
s=o.InferenceSession(MODELE,providers=['CPUExecutionProvider']); n=s.get_inputs()[0].name
M=np.zeros((1260,2400),np.float32); vues=[]
for bx in ((440,240,1880,1100),):
    c=a.crop(bx); cw,ch=c.size; k=1024/max(cw,ch); r=c.resize((round(cw*k),round(ch*k)),Image.LANCZOS); t=np.zeros((1024,1024,3),np.float32); t[:r.height,:r.width]=np.asarray(r)/255.
    t=(t-np.array([.485,.456,.406]))  # moyenne, écart 1
    m=s.run(None,{n:t.transpose(2,0,1)[None].astype(np.float32)})[0].squeeze(); m=(m-m.min())/(m.max()-m.min()+1e-6); m=cv2.resize(m[:r.height,:r.width],(cw,ch),interpolation=cv2.INTER_CUBIC)
    z=np.zeros_like(M); z[bx[1]:bx[3],bx[0]:bx[2]]=m; vues.append(z)
# ── la coupe ──
a=np.asarray(a).astype(np.float32); H,W=a.shape[:2]; y,x=np.mgrid[0:H,0:W].astype(np.float32)
P0,P1=np.array([570.,880.]),np.array([1470.,590.]); u=(P1-P0)/np.linalg.norm(P1-P0); n=np.array([u[1],-u[0]]); n=n if n[1]<0 else -n   # n : vers le haut
d=(x-P0[0])*n[0]+(y-P0[1])*n[1]                                                         # distance à la coupe, positive au-dessus
m=np.clip((vues[0]-.5)/.32,0,1); pol=np.zeros((H,W),np.uint8); cv2.fillPoly(pol,[np.array([[540,890],[540,800],[640,560],[740,400],[1040,330],[1300,330],[1500,430],[1690,500],[1690,580],[1560,690],[1640,820],[1640,900]])],1); m*=G(pol.astype(np.float32),2)
lab=cv2.connectedComponentsWithStats((m>.5).astype(np.uint8))[1]; c=lab[500,1300]; m*=cv2.dilate((lab==c).astype(np.uint8),np.ones((5,5)))
trou=cv2.dilate((m>.5).astype(np.uint8),np.ones((11,11))); p=cv2.resize(a,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA).astype(np.uint8); q=cv2.inpaint(p,cv2.resize(trou,(W//2,H//2),interpolation=cv2.INTER_NEAREST),9,cv2.INPAINT_TELEA)
f=cv2.resize(q,(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32); g=np.random.default_rng(4).normal(0,5,(H,W,1)).astype(np.float32); t=G(trou.astype(np.float32),2)[...,None]
voi=np.zeros_like(a); pds=np.zeros((H,W,1),np.float32)
for dx,dy in ((-130,42),(-190,61),(-250,80),(-90,-40),(-40,-120),(0,-170),(120,-39),(190,-61)):
    M=np.float32([[1,0,-dx],[0,1,-dy]]); s_=cv2.warpAffine(a,M,(W,H),borderMode=cv2.BORDER_REFLECT); l_=1-cv2.warpAffine(trou,M,(W,H)).astype(np.float32); k_=(G(l_,4)*l_)[...,None]*(pds<.02); voi+=s_*k_; pds+=k_
v_=np.clip(pds,0,1); rem=voi/np.maximum(pds,1e-3)*v_+f*(1-v_); bass=G(f,22)-G(rem,22); rem=rem+bass*.75
gch=1/(1+np.exp(np.clip((x-915-(y-700)*-.25)/14,-60,60)))[...,None]; rem=rem*gch+(f+G(np.random.default_rng(4).normal(0,1,(H,W)).astype(np.float32),1.6)[...,None]*16)*(1-gch)   # à gauche le décor voisin, ailleurs la brume
fond=a*(1-t)+rem*t
# la feuille : un filet doré tout autour, coupé avec elle
K=1120/1200; LW,LH=2400,1420; B=5; filet=np.float32([122,78,36])
def bord(im,bas):
    im=im.copy(); im[:B]=filet; im[:,:B]=filet; im[:,-B:]=filet; return im
def poser(im,al,M,inter=cv2.INTER_AREA):
    r=cv2.warpAffine(np.dstack([im*al[...,None],al]),M,(LW,LH),flags=cv2.INTER_CUBIC); return r[...,:3],np.clip(r[...,3:],0,1)
HAUT=150                                                                                # place au-dessus pour que le morceau du haut se soulève
bas=np.float32([[K,0,140],[0,K,HAUT]]); ang=np.deg2rad(1.5); px,py=2400,P0[1]+(2400-P0[0])*u[1]/u[0]           # le haut pivote autour du bout droit de la coupe
R=np.array([[np.cos(ang),-np.sin(ang)],[np.sin(ang),np.cos(ang)]])*K; o=np.array([px*K+44,py*K+HAUT-34]); tr=o-R@np.array([px,py]); haut=np.float32(np.c_[R,tr])
al_h=np.clip(d+.5,0,1); al_b=np.clip(.5-d,0,1)
def brule(im,dd):                                                                       # bord de coupe : braise, puis roussi
    k=np.exp(-(dd/8)**2)[...,None]; k2=np.exp(-dd/34)[...,None]; return (im*(1-.35*k2)+np.float32([255,120,20])*.62*k2)*(1-k)+np.float32([255,238,180])*k
h,ah=poser(brule(bord(fond,0),np.maximum(d,0)),al_h,haut); b,ab=poser(brule(bord(fond,1),np.maximum(-d,0)),al_b,bas)
vide=np.zeros((LH,LW,3),np.float32)+np.float32([7,6,11])
Y,X=np.mgrid[0:LH,0:LW].astype(np.float32); q0=bas@np.r_[P0,1]; D=(X-q0[0])*n[0]+(Y-q0[1])*n[1]; L=(X-q0[0])*u[0]+(Y-q0[1])*u[1]      # repère de la coupe, posé
trace=np.exp(-(np.abs(D-4)/46)**1.1)*np.clip((X+60)/500,0,1)**.5*np.clip((LW+60-X)/400,0,1)**.5
vide+=trace[...,None]*np.float32([215,70,12])*.8
ombre=G(ah[...,0],18); im=vide*(1-.0*ombre[...,None]); im=im*(1-ab)+b; om=np.roll(ombre,(26,10),(0,1))[...,None]*.55*ab; im=im*(1-om*np.exp(-np.maximum(-D,0)/90)[...,None]); im=im*(1-ah)+h
# trait de lame : il dépasse des deux côtés de la feuille
fin=np.exp(-(np.abs(D-9)/3.2)**1.5)*np.clip((X+20)/420,0,1)*np.clip((LW+20-X)/420,0,1); hors=1-np.clip((L+10)/40,0,1)*np.clip((960-L)/40,0,1)
li=fin*hors; im=im+ (li[...,None]*np.float32([255,225,150])+G(li,10)[...,None]*np.float32([255,120,20])*2.2+G(li,34)[...,None]*np.float32([255,90,10])*2.4)*(1-im/300)
# le héros, entier, devant
he,hm=poser(a,m,bas); aura=G(hm[...,0],16)[...,None]; im=im*(1-.45*aura*(D[...,None]>-10)); im=im*(1-hm)+he
# braises et éclats
r=np.random.default_rng(11); br=np.zeros((LH,LW),np.float32)
for _ in range(150):
    l=r.uniform(-650,1950); e=abs(r.normal(0,70))*r.choice([1,1,1,-.5]); cx,cy=q0+u*l+n*e; s=r.uniform(1.2,4.6)*np.exp(-abs(e)/190); v=r.uniform(.4,1)
    if 4<cx<LW-4 and 4<cy<LH-4: k=r.uniform(3,16)*(s/3); dx,dy=u*k*.7+n*k*.5; cv2.line(br,(int(cx),int(cy)),(int(cx+dx),int(cy+dy)),float(v),max(1,int(s)),cv2.LINE_AA)
br*=1-.8*hm[...,0]; im+= (br[...,None]*np.float32([255,205,120])+G(br,7)[...,None]*np.float32([255,110,20])*2)*(1-im/300)
im=im.clip(0,255).astype(np.uint8); yb=int(H*K+HAUT); im=im[:yb]; nz=np.where(ah[...,0].max(1)>.5)[0][0]; im=im[max(0,nz-34):]
o=Image.fromarray(im); o=o.resize((1200,round(o.height/2)),Image.LANCZOS); o.save(OU+'coupe.jpg',quality=84,optimize=True,progressive=True); print(o.size)
# ── les titres ──
for l,t in (('fr','C’EST NOTÉ.'),('en','YOU’RE ON THE LIST.')):
    L,H=2120,300; f=ImageFont.truetype(POLICE,190 if l=='fr' else 158); i=Image.new('L',(L,H)); ImageDraw.Draw(i).text((L//2,H//2+10),t,font=f,fill=255,anchor='mm'); n=np.asarray(i).astype(np.float32)/255
    y,x=np.mgrid[0:H,0:L].astype(np.float32); d=(y-H/2-6)+(x-L/2)*.1; bas=d>0; k=lambda a,dx,dy:cv2.warpAffine(a,np.float32([[1,0,dx],[0,1,dy]]),(L,H))
    h=k(n*(d<0),-7,-5); b=k(n*(d>=0),9,7); m=np.clip(h+b,0,1); g=np.clip((y-70)/170,0,1)[...,None]; ors=np.float32([255,232,160])*(1-g)+np.float32([255,138,28])*g
    fd=np.float32([21,15,24]); im=fd+np.zeros((H,L,1),np.float32); tr=np.exp(-np.abs(d)/2.4)*np.clip(1-np.abs(x-L/2)/(L*.5),0,1)**.6
    im+=G(m,16)[...,None]*np.float32([255,100,15])*.22; im=im*(1-m[...,None])+ors*m[...,None]; im+=(tr[...,None]*np.float32([255,190,90])+G(tr,8)[...,None]*np.float32([255,100,15])*1.5)*(1-im/300)
    im[0]=im[-1]=fd; w=cv2.resize(im.clip(0,255),(1060,150),interpolation=cv2.INTER_AREA); Image.fromarray(w.astype(np.uint8)).save(OU+f'titre-{l}.jpg',quality=90,optimize=True,subsampling=0)
