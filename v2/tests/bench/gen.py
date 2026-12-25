"""Reproducible sample files for the PixelVolt benchmark. Same seed, same files."""
import numpy as np, os, sys
from PIL import Image
OUT=sys.argv[1] if len(sys.argv)>1 else 'f'
os.makedirs(OUT,exist_ok=True)
def photo(w,h,grain,seed):
    r=np.random.default_rng(seed);k=max(w,h)//24
    base=Image.fromarray((r.random((h//k+2,w//k+2,3))*255).astype('uint8')).resize((w,h),Image.BICUBIC)
    a=np.asarray(base,dtype=np.int16);n=r.normal(0,grain,(h,w)).astype(np.int16)[...,None]
    return Image.fromarray(np.clip(a+n,0,255).astype('uint8'))
def save(n,im,**k):
    im.save(f'{OUT}/{n}',**k);print(n,im.size,round(os.path.getsize(f'{OUT}/{n}')/1e6,1),'MB',flush=True)
if __name__=='__main__':
    import shutil;shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)),'subject.webp'),f'{OUT}/subject.webp')
    save('01mb.jpg',photo(2400,1600,4,1),quality=91)
    save('10mb.jpg',photo(6000,4000,6,2),quality=95)
    save('25mb.png',photo(4900,3300,4,3),compress_level=1)
    save('50mb.png',photo(6900,4600,4,4),compress_level=1)
    save('large.jpg',photo(12000,8000,1.5,5),quality=85)
    for i in range(100):photo(1600,1200,4,100+i).save(f'{OUT}/b{i:03d}.jpg',quality=88)
    print('100 batch files',round(sum(os.path.getsize(f'{OUT}/b{i:03d}.jpg') for i in range(100))/1e6,1),'MB')
