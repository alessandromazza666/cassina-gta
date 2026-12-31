"""Genera stelle-dati.js: le stelle visibili a occhio nudo dal Bright Star Catalogue (Yale, 5ª edizione, V/50).

    curl -LO http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz
    python3 tools/build-stelle.py bsc5.dat.gz > stelle-dati.js

Sei byte per stella: ascensione retta e declinazione J2000 (16 bit), magnitudine e colore B-V (8 bit).
"""
import base64, gzip, struct, sys

MAX = 5.2
out = []
for line in gzip.open(sys.argv[1], "rt", encoding="latin-1"):
    ra, dec, mag, bv = line[75:83], line[83:90], line[102:107].strip(), line[109:114].strip()
    if not ra.strip() or not mag or float(mag) > MAX:
        continue
    h = int(ra[:2]) + int(ra[2:4]) / 60 + float(ra[4:]) / 3600
    d = int(dec[1:3]) + int(dec[3:5]) / 60 + int(dec[5:7]) / 3600
    if dec[0] == "-":
        d = -d
    if d < -46:  # da Cassina non sorgono mai
        continue
    out.append((float(mag), struct.pack("<HhBB", round(h / 24 * 65536) % 65536, round(d / 90 * 32767),
                                        round((float(mag) + 2) * 32), max(0, min(255, round((float(bv or 0.6) + 0.5) * 90))))))
out.sort(key=lambda s: s[0])
print("// Stelle vere, da tools/build-stelle.py: Bright Star Catalogue, Hoffleit e Warren 1991 (CDS V/50)")
print(f"const STELLE_VERE='{base64.b64encode(b''.join(s for _, s in out)).decode()}';")
print(len(out), "stelle", file=sys.stderr)
