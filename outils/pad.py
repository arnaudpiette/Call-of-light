import numpy as np,cv2,json,os
from PIL import Image,ImageDraw,ImageFont
from scipy import ndimage as ni
exec(open('tools/fit.py').read().split("for s in 'LR'")[0])
G='/root/.claude/uploads/82970e83-a1e7-5922-9c21-e4e7238673a7/'; O='/home/user/Call-of-light/public/img/'
rng=np.random.default_rng(3)
def disque(h,w,cx,cy,r,f=2):
    y,x=np.mgrid[0:h,0:w]; return np.clip((r-np.hypot(x-cx,y-cy))/f,0,1)[...,None]
def touches(a,pts,R,cor):
    # △□✕○ -> Z Q S D
    a=a.astype(np.float32); H,Wd=a.shape[:2]
    for (cx,cy),l in pts:
        r=R*1.06; y,x=np.mgrid[0:H,0:Wd]; an=(np.hypot(x-cx,y-cy)<r)
        px=a[an]; base=px[px.sum(1)<np.percentile(px.sum(1),45)].mean(0)
        gr=1+.22*(-(y-cy)/R)[...,None]; m=disque(H,Wd,cx,cy,r,R*.14)
        a=a*(1-m)+(base*gr+rng.normal(0,1.5,(H,Wd,1)))*m
        S=4; im=Image.new('L',(int(R*2*S),)*2,0); d=ImageDraw.Draw(im); f=ImageFont.truetype('as.ttf',int(R*1.36*S)); d.text((R*S,R*S),l,255,font=f,anchor='mm')
        im=im.rotate(-cor,Image.BICUBIC).resize((int(R*2),)*2,Image.LANCZOS); g=np.array(im)[...,None]/255.
        x0,y0=int(cx-R),int(cy-R); h=g.shape[0]; a[y0:y0+h,x0:x0+h]=a[y0:y0+h,x0:x0+h]*(1-g)+np.array([232,232,238])*g
    return a.clip(0,255).astype(np.uint8)
def etoile(a,box,c,t,rot):
    # efface le logo constructeur, pose l'étoile de Call of Light
    m=np.zeros(a.shape[:2],np.uint8); m[box[1]:box[3],box[0]:box[2]]=255
    k=4; sm=cv2.resize(a,None,fx=1/k,fy=1/k,interpolation=cv2.INTER_AREA); f=cv2.resize(cv2.inpaint(sm,cv2.resize(m,(sm.shape[1],sm.shape[0])),4,cv2.INPAINT_TELEA),(a.shape[1],a.shape[0]),interpolation=cv2.INTER_CUBIC).astype(np.float32)
    f+=rng.normal(0,2.5,a.shape[:2])[...,None]; M=cv2.GaussianBlur(m,(0,0),t*.12)[...,None]/255.; a=a*(1-M)+f*M
    S=4; im=Image.new('L',(t*2*S,)*2,0); d=ImageDraw.Draw(im); p=[]
    for i,(ang,r) in enumerate([(-90,1),(-45,.16),(0,.55),(45,.16),(90,.8),(135,.16),(180,.55),(225,.16)]):
        q=np.radians(ang+rot); p.append((t*S+np.cos(q)*r*t*S*.95,t*S+np.sin(q)*r*t*S*.95))
    d.polygon(p,fill=255); g=np.array(im.resize((t*2,)*2,Image.LANCZOS))[...,None]/255.
    x0,y0=c[0]-t,c[1]-t; s=a[y0:y0+2*t,x0:x0+2*t]
    o=np.roll(g,(2,2),(0,1)); s[:]=s*(1-.75*o); s[:]=s*(1-g)+np.array([104,104,112])*g
    return a.clip(0,255).astype(np.uint8)
def detoure(a,seuil,garde=1):
    # la manette est sombre sur fond clair uni : distance au fond local
    bg=cv2.GaussianBlur(ni.grey_closing(cv2.resize(a.max(2),None,fx=.125,fy=.125),size=(61,61)).astype(np.float32),(0,0),12); bg=cv2.resize(bg,(a.shape[1],a.shape[0]))
    d=bg-a.min(2).astype(np.float32); return d
def ecrit(rgb,al,n,q=88):
    im=Image.fromarray(np.dstack([rgb,(al*255).clip(0,255).astype(np.uint8)]),'RGBA'); im.save(O+n+'.webp',quality=q,method=6); print(n,im.size,os.path.getsize(O+n+'.webp')//1024,'KB')
def alpha(masque,a,f=1.6):
    s=cv2.GaussianBlur(ni.binary_erosion(masque,iterations=2).astype(np.float32),(0,0),f)
    s=np.clip(s*1.15,0,1)
    # couleurs du bord prises à l'intérieur, pour ne pas garder de liseré clair
    dedans=ni.binary_erosion(masque,iterations=5); idx=ni.distance_transform_edt(~dedans,return_distances=False,return_indices=True)
    b=(~dedans)&masque|(~masque); r=a.copy(); r[b]=a[idx[0][b],idx[1][b]]; return s,r

# ── manette entière
k=1408/1100; a=np.array(Image.open('up/pad.png').convert('RGB')); g0=np.array(Image.open('up/pad0.png').convert('RGB').resize((1408,1408),Image.BICUBIC))
d=detoure(a,0); m=d>70; lab,n=ni.label(m); m=lab==(1+np.argmax(ni.sum(m,lab,range(1,n+1)))); m=ni.binary_opening(ni.binary_fill_holes(m),iterations=3)
m[int(905*k):]&=(np.arange(1408)>int(840*k)) # l'ombre portée reste en CSS
fl=lambda z:cv2.GaussianBlur(z.astype(np.float32),(0,0),9)
w=fl(m.astype(np.float32))[...,None]+1e-3; mf=m[...,None].astype(np.float32)
bas=(fl(g0*mf)-fl(a*mf)).reshape(1408,1408,3)/w*mf
C4=np.array(Image.open(G+'54f10a48-image.png').convert('RGB'))
gr=C4[1280:1500,1780:2120].astype(np.float32).mean(2); gr-=cv2.GaussianBlur(gr,(0,0),6); gr=cv2.resize(gr,None,fx=.55,fy=.55,interpolation=cv2.INTER_AREA)
gr=np.pad(gr,((0,gr.shape[0]),(0,gr.shape[1])),'symmetric'); gr=np.tile(gr,(9,9))[:1408,:1408]
plat=np.exp(-np.abs(a.astype(np.float32).mean(2)-cv2.GaussianBlur(a.astype(np.float32).mean(2),(0,0),3))/3)[...,None]
a=(a+bas*.9+gr[...,None]*1.5*plat).clip(0,255).astype(np.uint8)
a=touches(a,[((876*k,360*k),'Z'),((796*k,430*k),'Q'),((950*k,437*k),'D'),((872*k,509*k),'S')],int(33*k),3)
a=etoile(a,(int(488*k),int(522*k),int(578*k),int(594*k)),(int(533*k),int(558*k)),44,3)
al,rgb=alpha(m,a); Y0,Y1=250,1210; ecrit(rgb[Y0:Y1],al[Y0:Y1],'manette')

# ── moitiés 4K + débris
e=.6; c=cv2.resize(C4,None,fx=e,fy=e,interpolation=cv2.INTER_AREA); q=3278/1601*e
c=touches(c,[((1305*q,722*q),'Z'),((1205*q,791*q),'Q'),((1395*q,830*q),'D'),((1299*q,898*q),'S')],int(37*q),9)
c=etoile(c,(int(903*q),int(828*q),int(963*q),int(893*q)),(int(938*q),int(858*q)),int(30*q),9)
d=detoure(c,0); sat=c.max(2).astype(int)-c.min(2); m=(d>62); m[int(1570*q):]=False
m=ni.binary_fill_holes(ni.binary_closing(m,iterations=2)); m=ni.binary_opening(m,iterations=2); lab,n=ni.label(m); aire=ni.sum(m,lab,range(1,n+1)); ordre=np.argsort(-aire)
boites=ni.find_objects(lab); J={'l':1408,'h':Y1-Y0,'debris':[]}
moit=sorted(ordre[:2],key=lambda i:boites[i][1].start)
c1100=c.shape[1]/1100
for i,nom,cote in zip(moit,['manette-g','manette-d'],'LR'):
    mm=ni.binary_fill_holes(lab==i+1); al,rgb=alpha(mm,c); s=boites[i]; y0,y1,x0,x1=s[0].start-6,s[0].stop+6,max(0,s[1].start-6),s[1].stop+6
    ecrit(rgb[y0:y1,x0:x1],al[y0:y1,x0:x1],nom,86)
    N=['stickL','dU','dL','dR','dD','apexL'] if cote=='L' else ['stickR','tri','car','ron','cro','apexR']
    M=sim(N,True); 
    # px de l'image détourée -> unités de la manette entière
    f=k/c1100; A=np.array([[M[0,0]*f,M[0,1]*f,k*M[0,2]+f*(M[0,0]*x0+M[0,1]*y0)],[M[1,0]*f,M[1,1]*f,k*M[1,2]+f*(M[1,0]*x0+M[1,1]*y0)-Y0]])
    J[cote]={'w':int(x1-x0),'h':int(y1-y0),'A':[round(float(v),4) for v in (A[0,0],A[1,0],A[0,1],A[1,1],A[0,2],A[1,2])],'e':round(1.08*f,4),'cx':round(float(x0/c.shape[1]),4),'cy':round(float(y0/c.shape[1]),4)}
for r,i in enumerate(ordre[2:16]):
    s=boites[i]; p=5; y0,y1,x0,x1=s[0].start-p,s[0].stop+p,s[1].start-p,s[1].stop+p
    if (y1-y0)>.4*c.shape[0]: continue
    mm=lab[y0:y1,x0:x1]==i+1; al=cv2.GaussianBlur(mm.astype(np.float32),(0,0),1); j=len(J['debris'])
    Image.fromarray(np.dstack([c[y0:y1,x0:x1],(al*255).astype(np.uint8)]),'RGBA').save(O+f'debris-{j}.webp',quality=88)
    J['debris'].append([round(float((x0+x1)/2/c.shape[1]),4),round(float((y0+y1)/2/c.shape[1]),4),int(x1-x0),int(y1-y0)])
J['L4']=c.shape[1]; json.dump(J,open('/home/user/Call-of-light/src/manette.json','w')); print(json.dumps(J))
