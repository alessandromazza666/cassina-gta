# ritaglia la mappa delle altezze delle chiome (Meta/WRI, versione 2) su Cassina, senza scaricare il foglio intero
import math,sys,rasterio
from rasterio.windows import from_bounds
u='https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/1202213230.tif'
f=lambda lon,lat:(lon*20037508.342787/180,math.asinh(math.tan(math.radians(lat)))*6378137)
with rasterio.open('/vsicurl/'+u) as r:
    print(r.crs,r.shape,r.res,r.dtypes,r.is_tiled,r.tags())
    a=f(9.363051-1650/78003,45.5203-2150/111195);b=f(9.363051+3850/78003,45.5203+950/111195)
    w=from_bounds(*a,*b,r.transform);d=r.read(1,window=w);print(d.shape,d.min(),d.max(),(d>3).mean())
    with rasterio.open(sys.argv[1]+'/dati/chm-v2.tif','w',driver='GTiff',height=d.shape[0],width=d.shape[1],count=1,dtype=d.dtype,crs=r.crs,transform=r.window_transform(w)) as o:o.write(d,1)
