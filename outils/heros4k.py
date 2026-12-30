# Détourage des personnages 4K : silhouette tirée du fond blanc, lumière tirée du fond noir.
import numpy as np,onnxruntime as o,os,sys,glob,cv2
from PIL import Image
O='/home/user/Call-of-light/public/img/'; s=o.InferenceSession('models/isnet.onnx'); n=s.get_inputs()[0].name
NOMS={'01':'cerf','02':'loup','03':'ibis','04':'scorpion','05':'sanglier','06':'chauve-souris','07':'crabe','08':'araignee','09':'crapaud','10':'lapin','11':'mante','12':'corbeau','13':'epineux','14':'panda','15':'amaterasu','16':'double'}
def st(x,a,b): t=((x-a)/(b-a)).clip(0,1); return t*t*(3-2*t)
for k in sys.argv[1:]:
    heros=k in('15','16'); T=2048
    b=glob.glob(f'src4k/{k}_*blanc*')[0]; B0=Image.open(b).convert('RGB'); N0=Image.open(b.replace('blanc','noir')).convert('RGB')
    x=np.array(B0.resize((1024,1024),Image.BILINEAR)).astype(np.float32)/255
    m=s.run(None,{n:(x-.5).transpose(2,0,1)[None]})[0].squeeze(); m=(m-m.min())/(m.max()-m.min())
    B=np.array(B0.resize((T,T),Image.LANCZOS)).astype(np.float32); N=np.array(N0.resize((T,T),Image.LANCZOS)).astype(np.float32); N=(N-3).clip(0)
    M=cv2.resize(m,(T,T),interpolation=cv2.INTER_CUBIC).clip(0,1)
    zone=cv2.GaussianBlur(cv2.dilate((M>.25).astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25))),(0,0),6)
    mn=B.min(2); aw=st(253-mn,26,120)
    # l'ombre au sol est grise et claire : on la retire là où le réseau ne voit pas de matière
    gris=(B.max(2)-mn)<14; sol=gris&(mn>110)&(M<.5); aw=np.where(sol,aw*st(M,.15,.5),aw)
    A=np.maximum(aw*zone,M*st(M,.5,.9))
    lum=N.max(2)/255
    if heros: # flammèches et fumée autour des héros
        large=cv2.GaussianBlur(cv2.dilate((M>.25).astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(161,161))),(0,0),34)
        yy=np.linspace(0,1,T)[:,None]; large=large*(1-st(yy,.80,.88)); A=np.maximum(A,st(lum,.03,.5)*lum**.6*large)
    else: A=np.maximum(A,lum*zone*(lum>.35))
    C=(N/np.maximum(A,.02)[...,None]).clip(0,255); C=np.where((A>.9)[...,None],N,C)
    g=.86 if not heros else .92; C=(C/255)**g*255*1.04
    im=Image.fromarray(np.dstack([C.clip(0,255),A*255]).round().astype(np.uint8),'RGBA'); bb=im.getchannel('A').point(lambda v:255*(v>24)).getbbox(); im=im.crop(bb)
    if heros: im.thumbnail((1600,1600),Image.LANCZOS); d=O+NOMS[k]+'.webp'
    else: im.thumbnail((820,820),Image.LANCZOS); d=O+'monstres/'+NOMS[k]+'.webp'
    im.save(d,quality=84,method=5); print(NOMS[k],im.size,bb,os.path.getsize(d)//1024,'KB',flush=True)
