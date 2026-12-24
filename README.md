# Cassina GTA

Gioco 3D in terza persona, nel browser, ambientato a Cassina de' Pecchi: piazza De Gasperi, viale Papa Giovanni XXIII e la stazione della metro.

## Avvio

Nessuna compilazione. Servi la cartella e apri la pagina:

    python3 -m http.server 8000

## Il vento nel parco

Dal punto di partenza attraversa la strada verso il prato a sinistra di viale Papa Giovanni XXIII. Fermati vicino a un albero per vedere le raffiche passare sul prato, piegare i rami e spostare le ombre. Il vento segue la direzione delle nuvole.

Il gioco genera erba, fiori, corteccia e foglie nel browser. Il dettaglio dell’erba diminuisce con la distanza e la densità si riduce sui dispositivi touch. Con la preferenza di sistema **Riduci movimento** attiva, vento e nuvole restano fermi.

## Pugni

Avvicinati a piedi a un passante e girati verso di lui. Premi **J**, fai **clic sinistro** sul gioco oppure tocca **Pugno**. Premi di nuovo verso la fine del movimento per alternare destro e sinistro.

Il pugno raggiunge una persona alla volta, anche nei gruppetti. Chi viene colpito barcolla. Chi stava camminando si allontana, chi era fermo riprende a chiacchierare. Il comando è disattivato in auto e durante i salti.

## File

- `index.html`: pagina, interfaccia, comandi touch
- `map.js`: mappa in metri, generata da `node tools/build-map.js`
- `landmarks.js`: luoghi rifatti dai video reali (stazione, palazzo accanto al parcheggio, via Mazzini)
- `world.js` costruisce edifici, strade e metro e posiziona gli alberi
- `vegetation.js` genera il prato e gli alberi e li anima con il vento
- `sky.js`: cielo, sole e nuvole generati nel browser
- `people.js`: modelli e animazione di protagonista e passanti
- `combat.js`: portata, animazione dei pugni e reazioni dei passanti
- `anim.js`: movimenti dei personaggi, generati da `python3 tools/retarget.py`
- `cars.js`: carrozzerie originali di utilitaria, berlina e furgone
- `drive.js`: guida, salita e discesa, suoni
- `game.js`: giocatore, telecamera, traffico, passanti, treni, minimappa

## Cosa è reale e cosa no

Strade, piante degli edifici, parco, Naviglio e viadotto vengono da OpenStreetMap. La stazione della metro, il palazzo coi balconi curvi, i cedri del parcheggio e sette edifici di via Giuseppe Mazzini sono modellati a occhio sui video girati il 24 dicembre 2026: colori, piani e forme sono approssimati, non misurati.

Per tutto il resto, Municipio compreso, colori, facciate, balconi e quasi tutte le altezze sono inventati: vanno corretti con le foto.

## Crediti

Dati mappa © OpenStreetMap contributors, licenza ODbL (https://www.openstreetmap.org/copyright). Grafica 3D: three.js r160 (MIT). Fisica di guida e suono del motore adattati da [mini-gta-open-city](https://github.com/mail457/mini-gta-open-city), Copyright (c) 2026 MINI GTA — OPEN CITY contributors, licenza MIT: testo in `vendor/mini-gta/LICENSE`. Movimenti dei personaggi: Universal Animation Library (Standard) di Quaternius, CC0 (https://quaternius.com).
