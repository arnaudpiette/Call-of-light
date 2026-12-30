import numpy as np,onnxruntime as o,os
from PIL import Image,ImageFilter
from scipy import ndimage as ni
a=Image.open('up/37.png').convert('RGB'); f=a.width/1200; s=o.InferenceSession('models/isnet.onnx'); n=s.get_inputs()[0].name
D='/home/user/Call-of-light/public/img/monstres/'; os.makedirs(D,exist_ok=True)
B={'cerf':(150,55,355,285),'loup':(320,50,505,268),'ibis':(545,48,672,245),'scorpion':(632,62,835,275),'sanglier':(822,92,1030,285),'putois':(150,285,330,430),'crabe':(300,275,500,428),'crapaud':(655,285,860,435),'lapin':(880,272,1030,448),'mante':(155,440,350,608),'corbeau':(345,435,532,602),'chauve-souris':(525,445,662,608),'panda':(655,440,845,614)}
T=[]
for k,(x0,y0,x1,y1) in B.items():
    c=a.crop([round(v*f) for v in (x0,y0,x1,y1)]); x=np.array(c.resize((1024,1024),Image.BILINEAR)).astype(np.float32)/255
    m=s.run(None,{n:(x-.5).transpose(2,0,1)[None]})[0].squeeze(); m=(m-m.min())/(m.max()-m.min())
    lab,q=ni.label(m>.35); g=lab==1+np.argmax(ni.sum(m,lab,range(1,q+1))); g=ni.binary_dilation(g,iterations=6); m=m*g
    A=Image.fromarray((m*255).astype(np.uint8)).resize(c.size,Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2)); 
    # légèrement éclairci pour rester lisible sur fond sombre
    r=np.array(c).astype(np.float32); r=(r/255)**.82*255*1.08
    im=Image.fromarray(np.dstack([r.clip(0,255).astype(np.uint8),np.array(A)]),'RGBA'); im=im.crop(im.getchannel('A').point(lambda v:255*(v>20)).getbbox()); im.thumbnail((640,640),Image.LANCZOS); im.save(D+k+'.webp',quality=82,method=6); T.append(im)
W=Image.new('RGB',(1900,1000),(58,42,43)); x=y=0
for t in T:
    t=t.copy(); t.thumbnail((370,320))
    if x+370>1900: x=0;y+=325
    W.paste(t,(x,y),t); x+=375
W.save('z.png')
