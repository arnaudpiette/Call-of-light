# À lancer depuis la racine du dépôt : python3 outils/jeu.py DOSSIER   (DOSSIER contient src-01.webp… et d-01.png…, profondeur calculée par depth.py)
# Pour chaque scène de jeu : l'image en deux tailles, sa carte d'énergie « -e » (R = cœur brûlant, G/B = sens d'écoulement)
# et sa carte de relief « -r » (R = profondeur, G = lanternes et fenêtres, B = yeux rouges).
import os, sys, json, numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy.ndimage import gaussian_filter as G, label, sum as somme
D=sys.argv[1]; I='public/img/'; W,H=768,432; S=json.load(open('src/jeu.json'))
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
y,x=np.mgrid[0:H,0:W]; X=(x+.5)/W*2000; Y=(y+.5)/H*1125
boite=lambda r,m=0:(X>r[0]-m)&(X<r[2]+m)&(Y>r[1]-m)&(Y<r[3]+m)
def faire(s):
    n=s['id']; nu=f'{D}/nu-{n}.png'; im=Image.open(nu if os.path.exists(nu) else f'{D}/src-{n}.webp').convert('RGB'); N=f'{I}jeu-{n}'
    im.resize((2560,1440),Image.LANCZOS).save(N+'.webp',quality=80,method=6); im.resize((1600,900),Image.LANCZOS).save(N+'-m.webp',quality=80,method=6); im.resize((1200,675),Image.LANCZOS).save(N+'-p.webp',quality=78,method=6)
    if s.get('plan'): # la carte ronde, détourée : sur un écran debout, l'image est recadrée et la carte sortirait du cadre
        k=im.width/2000; z=im.crop([round(v*k) for v in (1766,12,1994,242)]).resize((304,307),Image.LANCZOS); yy,xx=np.mgrid[0:307,0:304]; r=np.hypot(xx-150,yy-154); al=np.clip((146-r)/3,0,1)
        for cx,cy in ((150,17),(150,294)): al=np.maximum(al,np.clip((17-np.hypot(xx-cx,yy-cy))/4,0,1))
        z.putalpha(Image.fromarray((al*255).astype('uint8'))); z.save(f'{N}-c.webp',quality=86,method=6)
    vide=f'{D}/vide-{n}.png'; im=Image.open(vide).convert('RGB') if os.path.exists(vide) else im # flèches en vol : ni énergie ni relief à leur place d'origine
    c=np.asarray(im.resize((W,H),Image.LANCZOS)).astype(float)/255; r,g,b=c[...,0],c[...,1],c[...,2]; m=c.max(2); q=m-c.min(2)
    ui=np.zeros((H,W),bool); lampes=ui.copy()
    for k in s['ui']+([s['degats']] if s['degats'] else []): ui|=boite(k,6)
    for k in s['lampes']: lampes|=boite(k)
    ui_=G(ui.astype(float),1.2)
    # yeux : petites taches rouge vif
    rouge=(r>.62)&(r-g>.42)&(b<.45)&(g<.42)&~ui&~lampes; l,k=label(rouge); taille=somme(rouge,l,range(k+1)); petits=(taille<90)&(taille>0); petits[0]=False
    proche=np.zeros((H,W),bool)
    for a in ([] if s.get('regards') else s['monstres']): proche|=((X-a[0])/a[2])**2+((Y-a[1])/a[3])**2<1
    if s["chapitre"]==9 or n=='03': proche|=(Y<470)
    for k in s.get('regards',[]): proche|=boite(k)
    # un œil n'est pas une braise : on écarte ce qui touche une zone orange
    orange=G(((r>.75)&(g>.45)&(b<.4)&~ui).astype(float),5)
    yeux=np.clip(G((petits[l]&proche&(orange<.10)).astype(float),1.1)*2.2,0,1)
    chaud=ss(.45,.75,m)*ss(.30,.5,r-b)*(g>r*.35); lamp=np.clip(G(chaud*lampes,.8)*1.2,0,1)*(1-ui_)
    # énergie : bleu, vert, violet ou feu selon le lieu
    bleu=ss(.42,.75,b)*ss(.10,.34,b-r); vert=ss(.38,.7,g)*ss(.16,.4,g-np.maximum(r*.85,b)); viol=ss(.42,.72,b)*ss(.10,.3,b-g)*(r>g); feu=ss(.62,.92,r)*ss(.34,.6,r-b)*ss(.20,.34,g)
    if s.get('fin'): vert=ss(.26,.55,g)*ss(.09,.26,g-np.maximum(r*.9,b)) # traits verts fins et clairs
    sang=np.zeros((H,W))
    for k in s.get('rouge',[]): sang=np.maximum(sang,ss(.5,.8,r)*ss(.32,.55,r-np.maximum(g,b))*boite(k))
    blanc=np.zeros((H,W)) # lumière blanche : les traits clairs et fins, dans les zones « blanc » et sur les cercles, pas la neige
    if s['lieu']==4:
        fin=ss(.05,.16,m-G(m,5)); ou=np.zeros((H,W))
        for cx,cy,rx,ry in s['cercles']: p=np.hypot((X-cx)/rx,(Y-cy)/ry); ou=np.maximum(ou,ss(.74,.84,p)*(1-ss(1.04,1.1,p))*.8)
        for k in s['blanc']: ou=np.maximum(ou,G(boite(k).astype(float),8))
        blanc=np.maximum(ss(.55,.8,m)*fin,ss(.86,.96,m))*ou
    hot=np.maximum({0:feu,1:bleu,2:np.maximum(vert,feu),3:np.maximum(viol,feu),4:blanc,5:ss(.5,.8,r)*ss(.34,.56,r-np.maximum(g,b))}[s['lieu']],sang)
    for k in s.get('violet',[]): hot=np.maximum(hot,viol*boite(k)) # cercle violet posé dans une scène de feu
    for k in s.get('vert',[]): hot=np.maximum(hot,vert*boite(k))
    for k in s.get('bleu',[]): hot=np.maximum(hot,bleu*boite(k)) # éclairs bleus sur un monstre, dans une scène de feu
    if s.get('panneaux'): # menu : les armes brûlent dans leur cadre, les textes restent nets
        hot=np.maximum(hot,np.maximum(bleu*(q>.3),vert)); ui_=np.zeros((H,W))
        for k in s['neutre']: ui_=np.maximum(ui_,boite(k))
    if 'zones' in s:
        z=np.zeros((H,W))
        for k in s['zones']: z=np.maximum(z,boite(k))
        hot*=G(z,6)
    hot=np.maximum(hot,ss(.86,.97,m)*G(hot,3)*1.5); hot=np.clip(hot,0,1)*(1-ui_)*(1-np.clip(G(lampes.astype(float),2),0,1)*(chaud>.05))*(1-np.clip(yeux*2,0,1))
    R=np.clip(G(hot,.9)*1.2,0,1)
    # sens d'écoulement : l'orientation du trait, tournée le long des cercles ou loin du héros
    B=G(hot,1.5); gx=np.gradient(B,axis=1); gy=np.gradient(B,axis=0); Jxx,Jyy,Jxy=G(gx*gx,4),G(gy*gy,4),G(gx*gy,4)
    th=.5*np.arctan2(2*Jxy,Jxx-Jyy)+np.pi/2; fx,fy=np.cos(th),np.sin(th)
    px,py=X-s['heros'][0],Y-s['heros'][1]; L=np.hypot(px,py)+1; px,py=px/L,py/L
    for i,(cx,cy,rx,ry) in enumerate(s['cercles']):
        u,v=(X-cx)/rx,(Y-cy)/ry; p=np.hypot(u,v); w=ss(.45,.7,p)*(1-ss(1.12,1.3,p)); tx,ty=-v*rx,u*ry; k=np.hypot(tx,ty)+1e-6; a=1 if i==0 else -1
        px,py=px*(1-w)+a*tx/k*w,py*(1-w)+a*ty/k*w
    k=np.sign(fx*px+fy*py); fx,fy=fx*k,fy*k; coh=np.sqrt((Jxx-Jyy)**2+4*Jxy**2)/(Jxx+Jyy+1e-9)
    fx,fy=fx*coh+px*(1-coh)*.8,fy*coh+py*(1-coh)*.8; w=G(hot,3)+1e-4; fx,fy=G(fx*w,5)/G(w,5),G(fy*w,5)/G(w,5); k=np.hypot(fx,fy)+1e-6; l=np.clip(k*1.4,0,1); fx,fy=fx/k*l,fy/k*l
    enr=lambda a,nom:Image.fromarray((np.clip(np.stack(a,2),0,1)*255+.5).astype('uint8')).save(nom,lossless=True,method=6)
    enr([R,np.round((fx*.5+.5)*42)/42,np.round((fy*.5+.5)*42)/42],N+'-e.webp')
    d=np.asarray(Image.open(f'{D}/d-{n}.png').convert('L').resize((W,H),Image.BICUBIC)).astype(float)/255
    uz=np.clip(G(ui.astype(float),5)*1.6,0,1); d=d*(1-uz)+.35*uz
    enr([np.round(G(d,1)*128)/128,lamp,yeux],N+'-r.webp')
    print(n,flush=True)
if __name__=='__main__':
    with Pool() as p: p.map(faire,[s for s in S if len(sys.argv)<3 or s['id'] in sys.argv[2:]],1) # des noms de scènes à la suite : elles seules sont refaites
