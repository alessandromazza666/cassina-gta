"""Nomi delle strade e numeri civici scritti in modi diversi, ricondotti all'archivio nazionale (ANNCSU)."""
import re,unicodedata
STOP=set('VIA VIALE VICOLO PIAZZA PIAZZALE ZZA LARGO STRADA LOCALITA DEL DELL DELLA DELLE DEI DEGLI DI DE DA SC SNC SN CASCIN CASCINA QUARTIER QUARTIERE VILLAGGIO VUA VICINALE PRIVATA'.split())
FIX={'BUONAROTTI':'BUONARROTI','GULIELMO':'GUGLIELMO','GIOACCHINO':'GIOACHINO','NICOLO':'NICCOLO','JHON':'JOHN','KENNDY':'KENNEDY','PETRINI':'PERTINI','TORINA':'TORINO','ENAUDI':'EINAUDI',
     'OERSA':'ORSA','OLMIQ':'OLMI','ETTORRE':'ETTORE','GIOVANNO':'GIOVANNI','XXII':'VENTITREESIMO','XXIII':'VENTITREESIMO','CARDINAL':'CARDINALE','VALOR':'VALORE','XXV':'VENTICINQUE',
     '25':'VENTICINQUE','XX':'VENTI','IV':'QUATTRO','4':'QUATTRO','I':'PRIMO','1':'PRIMO','RADIOAMATORI':'RADIO AMATORI','ON':''}
def words(s):
    s=unicodedata.normalize('NFD',s.upper().replace('`',"'"));s=''.join(c for c in s if not unicodedata.combining(c)).replace('MONTE GRAPPA','MONTEGRAPPA')
    return frozenset(w for v in re.findall(r'[A-Z0-9]+',s) for w in FIX.get(v,v).split() if w not in STOP and len(w)>1)
def street(s,NAMES):
    u=s.upper();t=words(s)
    if 'STATALE' in u or 'PADANA' in u:return 'STRADA STATALE 11'
    c=[o for o,k in NAMES.items() if t and t<=k];c=[o for o in c if NAMES[o]==t] or c
    for w in('VILLA','CASCINA','VICOLO','VIA'):
        if len(c)>1 and re.search(r'\b'+w+r'\b',u):e=[o for o in c if re.search(r'\b'+w+r'\b',o)];c=e if len(e)==1 else c
    return c[0] if len(c)==1 else None
number=lambda n:[(m[1],m[2] or '') for m in re.finditer(r'(\d+)\s*(?:[/ -]?\s*([A-Z]{1,3})\b)?',n.upper())]
