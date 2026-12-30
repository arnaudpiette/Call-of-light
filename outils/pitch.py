# planche « PITCH » : retire le paragraphe incrusté (recréé en HTML), garde tout le reste intact
import numpy as np,cv2,os
from PIL import Image
O='/home/user/Call-of-light/public/img/'
a=np.array(Image.open('up/29.png').convert('RGB')); H,W=a.shape[:2]
z=np.zeros((H,W),np.uint8); z[835:1275,685:1715]=1
m=((a.min(2)>88)&(z>0)).astype(np.uint8)*255
m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17)))
f=cv2.inpaint(a,m,7,cv2.INPAINT_TELEA).astype(np.float32)
r=np.random.default_rng(3); n=cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),2.2); n/=n.std()
M=cv2.GaussianBlur(m,(0,0),3)[...,None]/255.
lu=f.mean(2,keepdims=True)
f=f+M*n[...,None]*lu*.16*np.array([.8,1.1,.7])
f=np.where(M>0,f*M+a*(1-M),a).clip(0,255).astype(np.uint8)
f=f[:H-8] if False else f
im=Image.fromarray(f); im.save(O+'pitch.webp',quality=84,method=6)
d=Image.open('up/d29.png').convert('L').resize((518,291)); d.save(O+'pitch-z.webp',quality=82,method=6)
print(os.path.getsize(O+'pitch.webp')//1024,'KB'); im.crop((560,760,1840,1350)).save('p.jpg')
