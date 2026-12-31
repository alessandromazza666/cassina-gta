"""Scrive voli-misure.js: apertura alare e lunghezza vere per sigla ICAO del modello.
Fonte: FAA, Aircraft Characteristics Database (dominio pubblico),
https://www.faa.gov/airports/engineering/aircraft_char_database/aircraft_data
Uso: python3 tools/build-voli-misure.py aircraft_data.xlsx"""
import sys, warnings
import openpyxl
warnings.filterwarnings('ignore')
rows = list(openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)['ACD_Data'].iter_rows(values_only=True))
ix = {k: i for i, k in enumerate(rows[0]) if k}
num = lambda v: float(v) if isinstance(v, (int, float)) and v > 0 else None
out = {}
for r in rows[1:]:
    g = lambda k: r[ix[k]]
    code = str(g('ICAO_Code') or '').strip()
    # con le alette alle estremità quando il modello le ha: è la versione che vola oggi
    span = num(g('Rotor_Diameter_ft')) or num(g('Wingspan_ft_with_winglets_sharklets')) or num(g('Wingspan_ft_without_winglets_sharklets'))
    length = num(g('Length_ft'))
    if code.isalnum() and span and length and code not in out:
        out[code] = [round(span * .3048, 1), round(length * .3048, 1)]
assert len(out) > 200 and out['A388'][0] > 79
body = ','.join(f"{k if not k[0].isdigit() else repr(k)}:[{a:g},{b:g}]" for k, (a, b) in sorted(out.items()))
open('voli-misure.js', 'w').write('// Generato da tools/build-voli-misure.py. Metri: apertura alare (o rotore) e lunghezza. Fonte: FAA, Aircraft Characteristics Database\nconst VOLI_MISURE={' + body + '};\n')
print(len(out), {k: out.get(k) for k in 'A19N A319 A320 A20N A21N A359 B738 B38M B748 BCS1 BCS3 E190 E195 AT76 CRJX C172 EC45 EC35 A139 A306 A332 B77W B789 E290 E295 DH8D A109 AS50'.split()})
