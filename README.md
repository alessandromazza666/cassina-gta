# Cassina GTA

Gioco 3D in terza persona, nel browser, ambientato a Cassina de' Pecchi: piazza De Gasperi, viale Papa Giovanni XXIII e la stazione della metro.

## Avvio

Nessuna compilazione. Servi la cartella e apri la pagina:

    python3 -m http.server 8000

## File

- `index.html`: pagina, interfaccia, comandi touch
- `map.js`: mappa in metri, generata da `node tools/build-map.js`
- `world.js`: costruzione di edifici, strade, metro, alberi
- `people.js`: modelli e animazione di protagonista e passanti
- `anim.js`: movimenti dei personaggi, generati da `python3 tools/retarget.py`
- `cars.js`: carrozzerie originali di utilitaria, berlina e furgone
- `drive.js`: guida, salita e discesa, suoni
- `game.js`: giocatore, telecamera, traffico, passanti, treni, minimappa

## Cosa è reale e cosa no

Strade, piante degli edifici, parco, Naviglio e viadotto vengono da OpenStreetMap. Colori, facciate, balconi e quasi tutte le altezze sono inventati: vanno corretti con le foto.

## Crediti

Dati mappa © OpenStreetMap contributors, licenza ODbL (https://www.openstreetmap.org/copyright). Grafica 3D: three.js r160 (MIT). Fisica di guida e suono del motore adattati da [mini-gta-open-city](https://github.com/mail457/mini-gta-open-city), Copyright (c) 2026 MINI GTA — OPEN CITY contributors, licenza MIT: testo in `vendor/mini-gta/LICENSE`. Movimenti dei personaggi: Universal Animation Library (Standard) di Quaternius, CC0 (https://quaternius.com).
