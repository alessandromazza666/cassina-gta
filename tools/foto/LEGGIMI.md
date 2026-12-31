# Dalla foto aerea al gioco

Questi script preparano `foto/`, `alberi.js` e `strati/foto.webp`. Servono Python con numpy, scipy, opencv, shapely, scikit-learn, rasterio e pyproj, e Node. `LAVORO` è una cartella vuota fuori dal progetto; dentro va creata `LAVORO/dati/foto`. I comandi partono dalla cartella del progetto.

1. `zsh tools/foto/scarica-foto.sh LAVORO/dati/foto 93752 93781 137874 137926`: tessere dell'[ortofoto AGEA 2024](https://geoportale.agea.gov.it/).
2. `python3 tools/foto/chm.py LAVORO`: altezza delle chiome, [Meta e WRI](https://registry.opendata.aws/dataforgood-fb-forestsv2/).
3. `node tools/foto/gioco.mjs . LAVORO/dati/gioco.json` e `node tools/foto/alt.mjs . LAVORO/dati/alt.json`: piante, strade e altezze del gioco.
4. `python3 tools/foto/mosaico.py LAVORO`: una sola immagine nelle coordinate del gioco, 40 cm per pixel.
5. `python3 tools/foto/scarti.py LAVORO` e poi `scosta.py`: quanto ogni tetto è spostato nella foto, che è scattata un po' di lato.
6. `python3 tools/foto/chioma.py LAVORO`: dove ci sono chiome.
7. `python3 tools/foto/raddrizza.py LAVORO foto`: riporta i tetti sulle piante, toglie auto e ombre dai parcheggi e scrive i riquadri.
8. `python3 tools/foto/alberi.py LAVORO alberi.js`: un albero per ogni cima, con altezza e tinta.
9. `python3 tools/foto/sfondo.py LAVORO`: lo sfondo della mappa a strati.

Se cambia l'elenco dei riquadri va aggiornato `HAVE` in `foto.js`. Piazza De Gasperi e la rotatoria sono trasparenti: i lavori sono successivi alla foto.
