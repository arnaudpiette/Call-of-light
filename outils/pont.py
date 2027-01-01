# À lancer depuis la racine, après barre.py : python3 outils/pont.py DOSSIER   (DOSSIER contient nu-e10.png ; il est corrigé sur place, une seule fois)
# Le pont suspendu : un des hommes possédés était peint hors du tablier, derrière la corde. On l'efface, on refait la brume et les cordes derrière lui,
# et on le repose debout sur les planches, plus loin. Repère : 2000 x 1125.
import cv2,numpy as np,sys
D=sys.argv[1]; k=1.92
im=cv2.imread(D+'/nu-e10.png').astype(np.float32); H,W=im.shape[:2]; Gb=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
P=lambda l:np.int32([(round(x*k),round(y*k)) for x,y in l])
z=lambda l:[(500+x/2.857,330+y/2.857) for x,y in l]
corps=z([(985,188),(1020,200),(1025,245),(1040,265),(1075,320),(1110,385),(1100,405),(1070,385),(1045,345),(1015,340),(990,375),(1005,400),(1000,430),(1010,470),(985,490),(975,510),(1000,525),(985,540),(945,530),(955,470),(930,455),(900,462),(850,475),(830,482),(805,510),(800,525),(760,525),(765,510),(790,460),(800,430),(765,385),(830,365),(870,335),(880,300),(850,295),(800,320),(770,345),(710,437),(698,432),(745,350),(755,320),(760,280),(775,290),(830,255),(840,240),(870,235),(865,210),(890,205),(930,215),(960,195)])
m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[P(corps)],255)
# découpe fine de l'homme
gc=np.full((H,W),cv2.GC_BGD,np.uint8); gc[cv2.dilate(m,np.ones((11,11)))>0]=cv2.GC_PR_BGD; gc[m>0]=cv2.GC_PR_FGD; gc[cv2.erode(m,np.ones((17,17)))>0]=cv2.GC_FGD
x0,y0,x1,y1=[int(v*k) for v in (720,380,910,540)]; sub=gc[y0:y1,x0:x1].copy(); cv2.grabCut(im[y0:y1,x0:x1].astype(np.uint8),sub,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
al=np.zeros((H,W),np.float32); al[y0:y1,x0:x1]=((sub==1)|(sub==3)); homme=im.copy()
# ── fond : tout ce qu'il couvrait
E=cv2.dilate(m,np.ones((25,25),np.uint8)); cv2.ellipse(E,tuple(P([(808,513)])[0].tolist()),(int(66*k),int(26*k)),0,0,360,255,-1); cv2.rectangle(E,tuple(P([(772,346)])[0].tolist()),tuple(P([(916,394)])[0].tolist()),255,-1)
e0=np.zeros_like(E); cv2.fillPoly(e0,[P([(818,552),(838,530),(862,521),(960,517),(960,600),(818,600)])],255); E[e0>0]=0 # l'écharpe reste intacte
M=E>0; fond=im.copy()
# brume : lumière du bord prolongée, grain pris dans la brume voisine
inc=np.zeros((H,W),bool); 
for l in ([(690,475),(760,440),(790,440),(690,500)],[(860,415),(940,400),(940,500),(860,445)],[(680,530),(760,505),(760,620),(680,620)],[(755,525),(850,525),(850,620),(755,620)],[(800,505),(960,490),(1060,500),(1060,640),(800,600)]): t=np.zeros((H,W),np.uint8); cv2.fillPoly(t,[P(l)],1); inc|=t>0
con=(~M)&~inc
f=4; h,w=H//f,W//f; d=cv2.resize(np.where(con[...,None],im,0),(w,h),interpolation=cv2.INTER_AREA); c=cv2.resize(con.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA)[...,None]; ok=c>.5; d=np.where(ok,d/np.maximum(c,.01),0)
X0,X1,Y0,Y1=[int(v*k/f) for v in (680,960,330,640)]; d=Gb(d*ok,2)/np.maximum(Gb(ok.astype(np.float32),2)[...,None],.01)*ok; d=d[Y0:Y1,X0:X1]; o=ok[Y0:Y1,X0:X1]; v=np.where(o,d,d[o[...,0]].mean(0)).astype(np.float32); v0=v.copy()
for _ in range(6000): v=np.where(o,v0,cv2.blur(v,(3,3)))
bas=im.copy(); bas[Y0*f:Y1*f,X0*f:X1*f]=Gb(cv2.resize(v,((X1-X0)*f,(Y1-Y0)*f),interpolation=cv2.INTER_CUBIC),3)
def grain(dx,dy): t=np.roll(im,(-int(dy*k),-int(dx*k)),(0,1)); return t-Gb(t,22)
g=grain(350,-195)*.9
ME=Gb(cv2.erode(E.astype(np.float32)/255,np.ones((7,7))),3)[...,None]; fond=im*(1-ME)+(bas+g)*ME
# cordes : le tronçon voisin, glissé le long de la pente
def corde(l,ep,dx,dy,fx0,fx1,force=1,src=im):
    global fond
    t=np.zeros((H,W),np.uint8); cv2.polylines(t,[P(l)],False,255,int(ep*k)); t=Gb(t.astype(np.float32)/255,2.2); r=np.zeros((1,W),np.float32); xs=np.arange(W)/k; r[0]=np.clip((xs-fx0)/10,0,1)*np.clip((fx1-xs)/12,0,1); t=(t*r*force)[...,None]
    fond=fond*(1-t)+np.roll(src,(-int(round(dy*k)),-int(round(dx*k))),(0,1))*t
corde([(738,453),(760,448),(800,440),(840,433),(880,425)],12,130,-25,742,880)
corde([(760,452),(760,520)],12,130,-25,745,775,.9); corde([(817,440),(819,500)],12,130,-25,800,835,.85)
corde([(735,526),(770,508),(805,492),(840,476),(868,463)],13,-112,50,738,850,.9)
# ── il reprend sa place sur les planches, plus loin
e=.70; cx,cy=807,512; X,Y=1518,347
A=np.float32([[e,0,(X-e*cx)*k],[0,e,(Y-e*cy)*k]]); homme[int(480*k):int(530*k)]*=np.linspace(1,.7,int(530*k)-int(480*k))[:,None,None]; hw=cv2.warpAffine(homme,A,(W,H),flags=cv2.INTER_AREA); aw=cv2.warpAffine(Gb(cv2.erode(al,np.ones((3,3))),1.0),A,(W,H),flags=cv2.INTER_LINEAR)[...,None]
om=np.zeros((H,W),np.float32); cv2.ellipse(om,tuple(P([(X+4,Y+2)])[0].tolist()),(int(36*k),int(10*k)),0,0,360,1,-1); fond*=1-.55*Gb(om,7)[...,None]
an=np.zeros((H,W),np.float32); cv2.ellipse(an,tuple(P([(X,Y)])[0].tolist()),(int(37*k),int(11*k)),0,0,360,1,2,cv2.LINE_AA); an=Gb(an,.7)[...,None]; fond=fond*(1-an*.85)+np.float32([52,62,225])*an*.85+Gb(an[...,0],5)[...,None]*np.float32([10,14,90])
teinte=np.float32([1.0,1.0,1.06]); fond=fond*(1-aw)+hw*teinte*aw
cv2.imwrite(D+'/nu-e10.png',fond.clip(0,255).round().astype(np.uint8))
