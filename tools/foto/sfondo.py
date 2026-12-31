#!/usr/bin/env python3
"""Scrive strati/foto.webp: tutta la foto raddrizzata in un'immagine sola, 23×13 riquadri di 225 metri da 178 pixel.
Uso: python3 tools/foto/sfondo.py LAVORO      dopo raddrizza.py; serve LAVORO/dati/mosaico.npy per la piazza e la rotatoria,
che nei riquadri del gioco sono trasparenti perché lì c'è un modello."""
import os,sys
import cv2,numpy as np
L=sys.argv[1];R=os.path.dirname(os.path.abspath(__file__))+'/../..';S,I,J=178,range(-7,16),range(-4,9)
G=np.load(L+'/dati/mosaico.npy',mmap_mode='r');X0,Z0,PX=-1620,-900,.4
out=np.full((S*len(J),S*len(I),3),(224,230,226),np.uint8)
for j in J:
    for i in I:
        f=f'{R}/foto/{i}_{j}.webp'
        if not os.path.exists(f):continue
        t=cv2.imread(f,cv2.IMREAD_UNCHANGED)
        t=cv2.resize(t,(S,S),interpolation=cv2.INTER_AREA)
        if t.shape[2]==4:
            a,b=round((i*225-X0)/PX),round((j*225-Z0)/PX);w=round(225/PX);m=cv2.resize(np.array(G[max(0,b):b+w,max(0,a):a+w]),(S,S),interpolation=cv2.INTER_AREA)
            k=t[...,3:]/255.;t=(t[...,:3]*k+m*(1-k)).astype(np.uint8)
        out[(j-J[0])*S:(j-J[0]+1)*S,(i-I[0])*S:(i-I[0]+1)*S]=t
cv2.imwrite(R+'/strati/foto.webp',out,[cv2.IMWRITE_WEBP_QUALITY,66]);print(out.shape,os.path.getsize(R+'/strati/foto.webp')//1024,'KB')
