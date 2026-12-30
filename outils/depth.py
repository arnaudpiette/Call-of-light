import sys,onnxruntime as o,numpy as np
from PIL import Image,ImageFilter
s=o.InferenceSession('models/depth.onnx',providers=['CPUExecutionProvider']); i=s.get_inputs()[0]; print(i.name,i.shape,[x.shape for x in s.get_outputs()])
for a in sys.argv[1:]:
    src,dst=a.split(':'); im=Image.open(src).convert('RGB'); W,H=im.size
    k=14; h=518; w=round(518*W/H/k)*k
    if isinstance(i.shape[2],int): h,w=i.shape[2],i.shape[3]
    x=np.array(im.resize((w,h),Image.BICUBIC)).astype(np.float32)/255
    x=((x-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
    d=s.run(None,{i.name:x})[0].squeeze(); d=(d-d.min())/(d.max()-d.min())
    Image.fromarray((d*255).astype(np.uint8)).resize((768,round(768*H/W)),Image.BICUBIC).filter(ImageFilter.GaussianBlur(3)).save(dst); print(dst,d.shape,flush=True)
