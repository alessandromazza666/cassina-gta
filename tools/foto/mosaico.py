# mosaico in coordinate del gioco: 1 pixel = PX metri
import sys,math,numpy as np,cv2
L,PX=sys.argv[1],.4
X0,X1,Z0,Z1=-1620,3780,-900,2100
Y0,Y1,C0,C1=93752,93781,137874,137926
big=np.zeros(((Y1-Y0+1)*256,(C1-C0+1)*256,3),np.uint8);bad=0
for y in range(Y0,Y1+1):
    for x in range(C0,C1+1):
        t=cv2.imread(f'{L}/dati/foto/{y}_{x}.jpg')
        if t is None:bad+=1;continue
        big[(y-Y0)*256:(y-Y0+1)*256,(x-C0)*256:(x-C0+1)*256]=t
W,H=int((X1-X0)/PX),int((Z1-Z0)/PX);n=2**18
xs=X0+(np.arange(W)+.5)*PX;zs=Z0+(np.arange(H)+.5)*PX
mx=((9.363051+(xs-4)/78003+180)/360*n-C0)*256-.5
lat=np.radians(45.5203-zs/111195);my=((1-np.arcsinh(np.tan(lat))/math.pi)/2*n-Y0)*256-.5
out=np.zeros((H,W,3),np.uint8)
for i in range(0,H,1000):
    m1,m2=np.meshgrid(mx.astype(np.float32),my[i:i+1000].astype(np.float32));y0=max(0,int(my[i])-4)
    out[i:i+1000]=cv2.remap(big[y0:y0+1500],m1,m2-y0,cv2.INTER_CUBIC)
cv2.imwrite(L+'/dati/mosaico.png',out,[cv2.IMWRITE_PNG_COMPRESSION,1]);print(out.shape,'mancanti',bad)
def cut(name,x,z,r):cv2.imwrite(L+'/v-'+name+'.jpg',cv2.resize(out[int((z-r-Z0)/PX):int((z+r-Z0)/PX),int((x-r-X0)/PX):int((x+r-X0)/PX)],(1000,1000),interpolation=cv2.INTER_CUBIC))
cut('centro',20,60,200);cut('villette',900,700,120)
