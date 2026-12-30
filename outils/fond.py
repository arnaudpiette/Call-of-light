# décor du duel : les petites silhouettes disparaissent, le paysage passe en arrière-plan flou
import numpy as np,cv2,os
from PIL import Image
O='/home/user/Call-of-light/public/img/'; a=np.array(Image.open(O+'duel.webp').convert('RGB').resize((1600,900),Image.LANCZOS))
m=np.zeros((900,1600),np.uint8)
for x0,y0,x1,y1 in [(0,220,640,500),(735,225,1130,560)]: cv2.rectangle(m,(x0,y0),(x1,y1),255,-1)
s=cv2.resize(a,(400,225),interpolation=cv2.INTER_AREA); f=cv2.inpaint(s,cv2.resize(m,(400,225)),5,cv2.INPAINT_TELEA); f=cv2.GaussianBlur(f,(0,0),5); f=cv2.resize(f,(1600,900),interpolation=cv2.INTER_CUBIC).astype(np.float32)
M=cv2.GaussianBlur(m,(0,0),22)[...,None]/255.; r=cv2.GaussianBlur(a,(0,0),2.6).astype(np.float32)*(1-M)+f*M
Image.fromarray(r.clip(0,255).astype(np.uint8)).save(O+'duel-fond.webp',quality=80,method=6); print(os.path.getsize(O+'duel-fond.webp')//1024,'KB')
