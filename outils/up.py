import sys,ncnn,numpy as np,time
from PIL import Image
M=sys.argv[1]; src,dst,W=sys.argv[2],sys.argv[3],int(sys.argv[4])
d='models/esr/models/'
net=ncnn.Net(); net.opt.num_threads=2
net.load_param(d+M+'.param'); net.load_model(d+M+'.bin')
im=np.array(Image.open(src).convert('RGB')).astype(np.float32)/255
H,Wd=im.shape[:2]; T,P=192,12; out=np.zeros((H*4,Wd*4,3),np.float32); t=time.time()
pad=np.pad(im,((P,P),(P,P),(0,0)),'reflect')
for y in range(0,H,T):
  for x in range(0,Wd,T):
    h=min(T,H-y); w=min(T,Wd-x)
    tile=pad[y:y+h+2*P,x:x+w+2*P].transpose(2,0,1).copy()
    ex=net.create_extractor(); ex.input('data',ncnn.Mat(tile))
    _,o=ex.extract('output'); o=np.array(o).transpose(1,2,0)
    out[y*4:(y+h)*4,x*4:(x+w)*4]=o[P*4:(P+h)*4,P*4:(P+w)*4]
r=Image.fromarray((out.clip(0,1)*255+.5).astype(np.uint8))
r.resize((W,round(W*H/Wd)),Image.LANCZOS).save(dst); print(dst,r.size,round(time.time()-t),'s',flush=True)
