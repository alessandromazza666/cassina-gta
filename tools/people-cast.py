# Zone: 0 pelle, 1 sopra, 2 pantaloni, 3 scarpe, 4 capelli, 5 cappello, 6 occhi, 7 ciglia e sopracciglia, 8 occhiali
# [zona, cartella del pacchetto, opzioni]: gray = texture neutra da tingere, quilt = imbottito, push = decimetri verso fuori
# tints: colori per zona; ogni voce e' una persona diversa con lo stesso corpo
CL='clothes/'
def face(b=1,l=1):return [[7,f'eyebrows/eyebrow{b:03d}',{}],[7,f'eyelashes/eyelashes{l:02d}',{}]]
def T(top,leg,hair,shoe='#ffffff',**k):
    d={1:top,2:leg,4:hair,7:k.get('brow',hair),3:shoe};d.update({int(a[1:]):b for a,b in k.items() if a[0]=='z'});return d
G=dict(gray=1)
Q=dict(quilt=1,push=.14,gray=1,zip=1)
Q2=dict(Q,step=.62,deep=.035,puff=.55)
JEANS=[2,CL+'punkduck_male_classic_jeans',G]
SWEATER=CL+'mindfront_knitted_sweater_01'
OX=CL+'mindfront_shoes_oxford_male'
F='female';M='male'
CAST={
 'hero':dict(alt=1.78,sex=M,age=.12,muscle=.62,weight=.5,height=.62,skin='middleage_caucasian_male',nsize=1024,stubble=(.62,'#2c1d15'),
  shape={'nose/nose-hump-incr':.35},info=dict(tints=[T('#ffffff','#5a759c','#4a3324','#e8e4da')]),
  wear=face(8)+[[1,CL+'elvs_hooded_sweat_jacket1',dict(vest='#36563f',sleeve='#8d9197',push=.06,cut=0,flat=400,keep=.3,deep=.05)],JEANS,[3,CL+'punkduck_comfortable_sneakers',G],[4,'hair/short04',{}]]),
 # il secondo personaggio che si puo' scegliere: statura da bambino, viso inventato
 'lilla':dict(alt=1.25,full=1,sex=F,age=0,ages={'child':.6,'baby':.4},head=1.14,muscle=.4,weight=.4,height=.5,skin='young_caucasian_female',eyes='brownlight',nsize=1024,pores=.25,
  info=dict(tints=[T('#ffffff','#ffffff','#e0ac78','#ffffff',brow='#8a6a4c',z5='#ffffff')]),
  wear=face(6,1)+[[1,CL+'elvs_hooded_sweat_jacket1',dict(gray=1,zip=1,teeth=.12,cuffs=.9,pocket=(.55,-2.3,-1.2),push=.1,cut=0,flat=400,keep=0,color='#c9b0e2',islands=400,straight=1.3,smooth=2,collar=1)],[2,CL+'punkduck_female_tight_jeans',dict(gray=1,keep=.3,color='#1d1d22',top=-.1)],[3,CL+'culturalibre_sneakers',dict(gray=1,keep=.4,color='#f1efea')],[4,'hair/braid01',dict(crop=-.5)],[4,'hair/long01',dict(crop=-.5)],[5,CL+'mindfront_knitted_hat_01',dict(gray=1,color='#f3f0e8',fit=(1.05,.06),pom=(.5,'#f6f3ec'))]]),
 # il terzo: un ragazzino, viso inventato
 'leo':dict(alt=1.48,full=1,sex=M,age=0,ages={'child':1},head=1.08,muscle=.45,weight=.42,height=.5,skin='young_caucasian_male',eyes='brown',nsize=1024,pores=.3,shape={'head/head-oval':.3,'cheek/l-cheek-volume-incr':.4,'cheek/r-cheek-volume-incr':.4},
  info=dict(tints=[T('#ffffff','#ffffff','#80593f','#ffffff',brow='#7a5c46')]),
  wear=face(6)+[[1,CL+'mindfront_knitted_sweater_01',dict(gray=1,keep=.1,wool=.1,color='#1d2947',push=.12,straight=1.35,smooth=3,pea=1)],[2,CL+'punkduck_male_classic_jeans',dict(gray=1,color='#435c7e')],[3,CL+'punkduck_comfortable_sneakers',dict(gray=1,keep=.6,color='#5a5e66')],[4,'hair/culturalibre_hair_05',{}]]),
 'luca':dict(alt=1.77,sex=M,age=.0,muscle=.5,weight=.42,height=.6,skin='young_caucasian_male',shape={'head/head-oval':.6,'nose/nose-scale-vert-incr':.3},
  info=dict(tints=[T('#2f4d78','#59708f','#5a3b22','#e6e2da'),T('#23262b','#7d8894','#2a1b13','#d8d8d8'),T('#8c3a34','#3b4657','#8a6238','#f0ede6'),T('#5d6b4a','#2d3340','#33231a','#4a4a4c')]),
  wear=face(1)+[[1,SWEATER,Q],JEANS,[3,CL+'punkduck_comfortable_sneakers',G],[4,'hair/short02',{}]]),
 'marta':dict(alt=1.66,sex=F,age=.0,muscle=.45,weight=.42,height=.5,skin='young_caucasian_female',eyes='green',
  info=dict(tints=[T('#a8372f','#3f5574','#6b4427'),T('#2c2f38','#6f8199','#2e1d14'),T('#c9b48f','#2f3a4c','#b58a52'),T('#3c5f63','#23262d','#4a2c1b')]),
  wear=face(6,2)+[[1,SWEATER,Q],[2,CL+'punkduck_female_tight_jeans',G],[3,CL+'punkduck_winter_boots',dict(lay=1.2,push=.05)],[4,'hair/long01',{}]]),
 'giorgio':dict(alt=1.74,sex=M,age=.62,muscle=.45,weight=.62,height=.5,skin='middleage_caucasian_male',eyes='brownlight',stubble=(.3,'#6a625c'),shape={'nose/nose-scale-horiz-incr':.5,'head/head-round':.5,'stomach/stomach-pregnant-incr':0},
  info=dict(tints=[T('#ffffff','#ffffff','#9b948b'),T('#c9b89a','#8f9bb0','#5a463a'),T('#8f9fb8','#c8c8c8','#c9c5bf')]),
  wear=face(3)+[[1,'clothes/male_casualsuit05',{}],[3,'clothes/shoes01',{}],[4,'hair/short01',{}],[8,CL+'frankyaye_glasses_library_male',{}]]),
 'rosa':dict(alt=1.57,sex=F,age=.92,muscle=.35,weight=.66,height=.32,skin='old_caucasian_female',eyes='blue',
  info=dict(tints=[T('#5b3a55','#54545c','#d8d4cc'),T('#36495c','#3a332e','#b7b0a6'),T('#6d5a43','#2f3138','#8f6d4e')]),
  wear=face(4,3)+[[1,CL+'mindfront_knitted_sweater_02',Q2],[2,CL+'mindfront_female_trousers_1',G],[3,CL+'mindfront_shoes_oxford_female',{}],[4,'hair/elvs_wavy_bob',{}]]),
 'karim':dict(alt=1.81,sex=M,age=.12,muscle=.6,weight=.45,height=.66,skin='young_african_male',race={'african':1},shape={},
  info=dict(tints=[T('#d8d2c4','#4b5360','#1a1512'),T('#40506e','#2a2d34','#141110'),T('#b0793a','#3e5170','#1c1613')]),
  wear=face(8)+[[1,CL+'toigo_fisherman_sweater',dict(gray=1,push=.08)],JEANS,[3,CL+'punkduck_comfortable_sneakers',G],[4,'hair/afro01',{}]]),
 'elena':dict(alt=1.67,sex=F,age=.42,muscle=.5,weight=.5,height=.52,skin='middleage_caucasian_female',
  info=dict(tints=[T('#b59a72','#2c2e35','#6a4228',z9='#e9e4da'),T('#3c424e','#5a6b85','#b08a5a',z9='#8a2f35'),T('#7d2f3a','#24262b','#2a1a13',z9='#d9d3c6')]),
  wear=face(6,2)+[[9,CL+'mindfront_knitted_sweater_02',dict(gray=1,lay=1.5,push=.07)],[1,CL+'mindfront_cardigan_long_open_front',dict(gray=1,push=.2,lay=3,cut=0)],[2,CL+'mindfront_female_trousers_1',G],[3,CL+'punkduck_female_half-boots',dict(lay=1.2,push=.05)],[4,'hair/toigo_curled_under_bob',{}]]),
 'piero':dict(alt=1.68,sex=M,age=.95,muscle=.4,weight=.56,height=.42,skin='old_caucasian_male',eyes='lightblue',shape={'nose/nose-scale-vert-incr':.5,'nose/nose-hump-incr':.5},
  info=dict(tints=[T('#5a4a3a','#6a6660','#cfcac2',z5='#8a8176'),T('#4a5a48','#4a4038','#e4e0da',z5='#5a5f68'),T('#56606e','#8a7a62','#a9a39a',z5='#6d5c48')]),
  wear=face(1)+[[1,CL+'toigo_fisherman_sweater',Q],[2,CL+'mindfront_male_trousers_1',G],[3,OX,{}],[4,'hair/short03',{}],[5,CL+'elvs_male_flat_cap1',G]]),
 'mei':dict(alt=1.6,sex=F,age=.08,muscle=.45,weight=.4,height=.4,skin='young_asian_female',race={'asian':1},
  info=dict(tints=[T('#d7cdb8','#3a4a63','#17120f'),T('#58684f','#23252b','#1d1613'),T('#9fb0c4','#2e3b52','#2a1c15')]),
  wear=face(2,2)+[[1,SWEATER,Q2],[2,CL+'punkduck_female_tight_jeans',G],[3,CL+'punkduck_comfortable_sneakers',{}],[4,'hair/ponytail01',{}]]),
 'marco':dict(alt=1.76,sex=M,age=.4,muscle=.55,weight=.55,height=.58,skin='middleage_caucasian_male',eyes='grey',stubble=(.72,'#2a1c14'),shape={'head/head-square':.6,'nose/nose-width2-incr':.3},
  info=dict(tints=[T('#2c3a52','#8a7d68','#3a271b',z5='#2f3238'),T('#4a4d52','#3c4c66','#22170f',z5='#7a2f2a'),T('#6b4a34','#2b2e35','#5a4030',z5='#30445c')]),
  wear=face(10)+[[1,CL+'toigo_fisherman_sweater',Q],[2,CL+'mindfront_male_trousers_1',G],[3,'clothes/shoes04',{}],[5,CL+'mindfront_knitted_hat_01',G]]),
 'sara':dict(alt=1.7,sex=F,age=.2,muscle=.5,weight=.52,height=.6,skin='young_caucasian_female2',eyes='brownlight',shape={'head/head-round':.4,'nose/nose-scale-horiz-incr':.3},
  info=dict(tints=[T('#ffffff','#5b7394','#33211a'),T('#d8a8a0','#2c3038','#7a4a2a'),T('#b0c0a8','#8794a8','#c09a62')]),
  wear=face(2,4)+[[1,CL+'mindfront_lusekofta',{}],[2,CL+'elvs_jeans_straight_leg',G],[3,CL+'punkduck_comfortable_sneakers',{}],[4,'hair/braid01',{}]]),
}
