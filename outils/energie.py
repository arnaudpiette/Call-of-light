# À lancer depuis la racine du dépôt (numpy, pillow, scipy). Cartes d'énergie : R = coeur chaud, G/B = sens d'écoulement
import numpy as np, os
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G
I='public/img/'; S=os.environ.get('SORTIE','/tmp/')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def lire(n,W,alpha=False):
    im=Image.open(I+n+'.webp').convert('RGBA'); H=round(W*im.height/im.width); a=np.asarray(im.resize((W,H),Image.LANCZOS)).astype(float)/255
    return a[...,:3]*(a[...,3:] if alpha else 1),a[...,3],H
def carte(n,pref,exclure=(),W=512,alpha=False,seuil=(.5,.85),sat=(.3,.55),chaud=None,inclure=None,veines=False):
    c,al,H=lire(n,W,alpha); y,x=np.mgrid[0:H,0:W]; x=x/W; y=y/H
    m=c.max(2); s=m-c.min(2); hot=ss(*seuil,m)*ss(*sat,s)+ss(.86,.97,m)*ss(.05,.2,G(s,3))
    if veines: hot*=.25+.75*ss(-.01,.10,m-G(m,7))
    if chaud is not None: hot=chaud(x,y,W,H)
    hot=np.clip(hot,0,1)
    for (x0,y0,x1,y1) in exclure: hot*=~((x>x0)&(x<x1)&(y>y0)&(y<y1))
    if inclure is not None: hot*=inclure(x,y)
    r=np.clip(G(hot,1.1)*1.25,0,1)
    b=G(hot,1.5); gx=np.gradient(b,axis=1); gy=np.gradient(b,axis=0); Jxx,Jyy,Jxy=G(gx*gx,4),G(gy*gy,4),G(gx*gy,4)
    th=.5*np.arctan2(2*Jxy,Jxx-Jyy)+np.pi/2; fx,fy=np.cos(th),np.sin(th); px,py=pref(x,y); k=np.sign(fx*px+fy*py); fx,fy=fx*k,fy*k
    coh=np.sqrt((Jxx-Jyy)**2+4*Jxy**2)/(Jxx+Jyy+1e-9); fx=fx*coh+px*(1-coh)*.8; fy=fy*coh+py*(1-coh)*.8
    w=G(hot,3)+1e-4; fx,fy=G(fx*w,6)/G(w,6),G(fy*w,6)/G(w,6); q=np.hypot(fx,fy)+1e-6; l=np.clip(q*1.4,0,1); fx,fy=fx/q*l,fy/q*l
    o=np.stack([r,fx*.5+.5,fy*.5+.5],2); im=Image.fromarray((o*255+.5).astype('uint8')); im.save(I+n+'-e.webp',lossless=True,method=6)
    im.save(S+n+'-e.png'); return im
un=lambda px,py:(lambda q:(px/q,py/q))(np.hypot(px,py)+1e-6)
def torii(cx,top,pied):  # l'énergie monte dans les piliers puis file vers les pointes
    return lambda x,y:un(np.where(y<top,np.sign(x-cx),.0*x),np.where(y<top,-.25,-1.))
# arche verte : contour tracé sur l'illustration (points dans une image de 2000 x 1125)
ARCHE=[
 [(560,110),(640,131),(720,145),(800,153),(900,157),(1000,158),(1100,157),(1200,153),(1280,144),(1360,130),(1435,110),(1425,150),(1398,192),(1373,196),(1364,219),(1250,226),(1000,231),(750,226),(636,219),(626,196),(600,190),(575,150)],
 [(971,228),(1029,228),(1029,270),(971,270)],[(632,264),(1365,264),(1365,305),(1000,308),(632,305)],
 [(752,212),(826,212),(826,240),(812,246),(795,470),(778,697),(688,697),(722,470),(748,300),(758,246),(752,238)],
 [(1172,212),(1247,212),(1247,238),(1241,246),(1256,330),(1284,500),(1314,695),(1226,696),(1207,470),(1186,246),(1172,240)],
 [(664,697),(802,703),(817,784),(640,778)],[(1207,703),(1336,697),(1360,778),(1186,784)]]
def arche(x,y,W,H):
    k=3; im=Image.new('L',(W*k,H*k),0); d=ImageDraw.Draw(im)
    for poly in ARCHE: d.polygon([(a/2000*W*k,b/1125*H*k) for a,b in poly],fill=255)
    a=np.asarray(im.resize((W,H),Image.BOX)).astype(float)/255; bord=np.hypot(np.gradient(G(a,.7),axis=0),np.gradient(G(a,.7),axis=1)); bord/=bord.max(); return np.clip(bord*1.5,0,1)*.95+a*.12
carte('foret-arche',torii(.5,.235,.6),chaud=arche)
# affiche : large (écran couché) et haute (écran debout). Torii, sabre et sa traînée ; éclipse, lanternes, visage et mains restent nets
def affiche(cx,linteau,a,b,garde):  # a, b : garde et pointe du sabre ; l'énergie coule vers la pointe
    def pref(x,y):
        q=(x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]); q=q/((b[0]-a[0])**2+(b[1]-a[1])**2); sab=(np.hypot(x-a[0]-q*(b[0]-a[0]),y-a[1]-q*(b[1]-a[1]))<.045)&(q>-.05)&(q<1.1); tr=(x>garde)&(y>linteau)
        return un(np.where(sab,b[0]-a[0],np.where(tr,1.,np.where(y<linteau,np.sign(x-cx),0*x))),np.where(sab,b[1]-a[1],np.where(tr,-.7,np.where(y<linteau,-.25,-1.))))
    return pref
carte('affiche',affiche(.497,.285,(.60,.445),(.262,.645),.68),exclure=[(.68,0,.74,.30),(.74,0,1,1),(0,.40,.255,1),(0,.52,.29,.60),(0,.76,1,1),(.505,.355,.565,.425),(.6,.385,.68,.47)],seuil=(.55,.85))
carte('affiche-haute',affiche(.498,.32,(.685,.47),(.21,.605),.77),exclure=[(.40,.08,.60,.205),(.55,.1,.95,.19),(.79,.18,1,.28),(0,.38,.25,.60),(.845,.25,1,.34),(.76,.398,.84,.43),(.85,.465,1,.53),(.9,0,1,1),(0,.645,1,1),(.515,.40,.585,.45),(.67,.42,.755,.465)],seuil=(.55,.85))
carte('choc',lambda x,y:un(-1+0*x,-.4+0*x),seuil=(.3,.7),sat=(.2,.4))
carte('amaterasu',lambda x,y:un(1+0*x,.5+0*x),alpha=True,exclure=[(0,0,1,.36),(0,0,.4,1),(0,.75,1,1)],seuil=(.6,.9),sat=(.35,.6))
carte('double',lambda x,y:un(1+0*x,.35+0*x),alpha=True,exclure=[(0,.12,.44,1),(0,.2,1,.33),(0,.62,1,1)],seuil=(.5,.8),sat=(.25,.45))
# ── les quatre armes ──
def seg(x0,y0,x1,y1,l):  # proximité d'un segment, en fraction de la largeur
    def f(x,y):
        y=y/1.467; a,b=y0/1.467,y1/1.467; dx,dy=x1-x0,b-a; q=np.clip(((x-x0)*dx+(y-a)*dy)/(dx*dx+dy*dy),0,1); return 1-ss(l*.6,l,np.hypot(x-x0-q*dx,y-a-q*dy))
    return f
carte('arme-1',lambda x,y:un(1+0*x,.5+0*x),inclure=seg(.335,.545,.565,.71,.055),seuil=(.62,.9),sat=(.35,.6))
carte('arme-2',lambda x,y:un(np.where((x>.6)&(y>.47)&(x-.6<.15),.2,1.),np.where(x>.68,.6,.15)),inclure=lambda x,y:(x>.10)*(x<.745)*(y>.40)*(y<.75)*1.,seuil=(.5,.8),sat=(.35,.6))
carte('arme-3',lambda x,y:un(x-.567,(y-.53)/1.467),inclure=lambda x,y:1-ss(.17,.21,np.hypot(x-.567,(y-.53)/1.467)),seuil=(.45,.75),sat=(.25,.45))
carte('arme-4',lambda x,y:un(np.where(y<.40,-.2,np.where(y>.48,.2,1.)),np.where((y>.40)&(y<.48),.05,-1.)),inclure=lambda x,y:np.maximum(seg(.335,.424,.63,.424,.022)(x,y),np.maximum(seg(.335,.45,.63,.457,.022)(x,y),((x>.465)&(x<.512)&(y>.19)&(y<.70))*1.)),seuil=(.35,.65),sat=(.3,.5))
for n_ in range(1,5): Image.open(I+f'arme-{n_}.webp').convert('RGB').resize((1024,698),Image.LANCZOS).save(I+f'arme-{n_}-m.webp',quality=84,method=6)
# ── image finale : piliers, linteau, sabre et éclairs ; les lettres du logo restent nettes ──
lame=lambda x:.4421+.165*(x-.495)/.208-.12*((x-.495)/.208)**2
def zone_finale(x,y):
    pil=ss(.10,.115,np.abs(x-.5))*(1-ss(.155,.175,np.abs(x-.5)))*(y>.2)*(y<.60); lin=(np.abs(x-.5)<.13)*ss(.14,.155,y)*(1-ss(.215,.235,y))
    sab=(x>.49)*(x<.715)*(1-ss(.012,.04,np.abs(y-lame(x)))); ecl=.6*(x>.60)*(x<.75)*(y>.36)*(y<.50); return np.maximum.reduce([pil,lin,sab,ecl])
carte('final',lambda x,y:un(np.where((x>.49)&(np.abs(y-lame(x))<.05),1.,np.where(y<.215,np.sign(x-.5),0*x)),np.where((x>.49)&(np.abs(y-lame(x))<.05),.12,np.where(y<.215,-.25,-1.))),inclure=zone_finale,seuil=(.6,.9),veines=True)
# bruit fractal répétable, trois canaux
rng=np.random.default_rng(7); N=256; out=[]
for c in range(3):
    s_=np.zeros((N,N)); amp=1
    for o in (4,8,16,32,64):
        g_=rng.random((o,o)); z=np.kron(g_,np.ones((1,1))); yy_,xx_=np.mgrid[0:N,0:N]*o/N; i=yy_.astype(int); j=xx_.astype(int); fy=yy_-i; fx=xx_-j; fy=fy**3*(fy*(fy*6-15)+10); fx=fx**3*(fx*(fx*6-15)+10); q=lambda a,b:g_[(i+a)%o,(j+b)%o]
        s_+=amp*((q(0,0)*(1-fx)+q(0,1)*fx)*(1-fy)+(q(1,0)*(1-fx)+q(1,1)*fx)*fy); amp*=.5
    s_=(s_-s_.mean())/s_.std()*.17+.5; out.append(np.clip(s_,0,1))
Image.fromarray((np.stack(out,2)*255).astype('uint8')).save(I+'bruit.webp',lossless=True,method=6)
