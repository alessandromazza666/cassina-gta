# Cassina GTA

Gioco 3D in terza persona, nel browser, ambientato a Cassina de' Pecchi: tutto il territorio comunale, da Camporicco a Sant'Agata Martesana.

## Avvio

Nessuna compilazione. Servi la cartella e apri la pagina:

    python3 -m http.server 8000

## Sul Naviglio della Martesana

[Parti dal ponte di via dei Platani](https://alessandromazza666.github.io/cassina-gta/#naviglio) per vedere il canale con la stazione sulla destra. In locale aggiungi `#naviglio` in fondo all’indirizzo. Dal centro puoi raggiungere il canale a piedi dirigendoti verso la stazione della M2. Lungo l’alzaia guarda in basso per vedere i ciottoli vicino alla riva. Se alzi lo sguardo verso l’orizzonte, sull’acqua si distinguono i riflessi degli alberi e dei palazzi.

La corrente segue le curve del canale e le foglie rallentano vicino agli argini. Posizione delle rive e tracciato vengono dalla mappa. Profondità, colore, velocità e fondale sono simulati. Il gioco calcola i riflessi solo vicino all’acqua, con una risoluzione ridotta sui dispositivi touch. Con **Riduci movimento** le onde e le foglie si fermano, mentre i riflessi seguono ancora il punto di vista e i veicoli.

## Dall'alto

V, il pulsante con gli strati, un tocco sulla minimappa o la rotella oltre la distanza massima portano la telecamera sopra il paese. È la stessa città del gioco: si trascina, si pizzica o si usa la rotella per avvicinarsi, e a forza di avvicinarsi si torna in strada in quel punto. Tasto destro (o due dita) gira e inclina. Toccando un palazzo, o cercando una via o un civico, la scheda mostra "Scendi qui". V, Esc o "Torna in strada" riportano dov'eri.

`lontano.js` tiene tutto il comune in versione leggera: stesse piante, altezze, facciate e tetti, senza balconi, gronde e recinzioni. Sotto i 950 metri di distanza dal punto guardato, `riquadri.js` costruisce attorno (340 metri) i riquadri completi, pochi millisecondi per fotogramma. Il centro è sempre completo. In volo la scena si ridisegna solo quando cambia qualcosa.

In volo, e in strada con un livello di dati acceso, non ci sono passanti, traffico, macchie né pugni (`VOLO.quiet`). Vale per tutta la visita se si arriva da un collegamento `?strato=`.

## Al volante

Avvicinati a un’auto e premi **E** o tocca **Sali**. Usa **W** per accelerare, **A** e **D** per sterzare, **S** per frenare e poi fare retromarcia. Funzionano anche le frecce. **Spazio** aziona il freno a mano e **H** il clacson. Su telefono usa la levetta e il pulsante **Freno**. Rallenta e premi **E** o **Scendi** per tornare a piedi.

Utilitarie, berline e furgoni hanno interni, targhe di fantasia, ruote sterzanti e fanali che reagiscono alla guida. La carrozzeria si inclina in curva e in frenata. Ogni ruota segue il terreno e percorre la propria traiettoria.

Il browser genera tre livelli di dettaglio per ciascun modello. L’auto guidata mantiene tutti i dettagli. Vernice e vetri riflettono una vista condivisa del cielo e degli edifici circostanti, con alberi semplificati. Le riflessioni si aggiornano a intervalli e non includono passanti e altri veicoli.

## Il vento nel parco

Dal punto di partenza attraversa la strada verso il prato a sinistra di viale Papa Giovanni XXIII. Fermati vicino a un albero per vedere le raffiche passare sul prato, piegare i rami e spostare le ombre. Il vento segue la direzione delle nuvole.

Il gioco genera erba, fiori, corteccia e foglie nel browser. L’erba cresce attorno alla telecamera in tutto il comune: folta nei prati, più rada e secca sui terreni incolti. Il dettaglio diminuisce con la distanza e la densità si riduce sui dispositivi touch. Con la preferenza di sistema **Riduci movimento** attiva, vento e nuvole restano fermi.

## Pugni

Avvicinati a piedi a un passante e girati verso di lui. Premi **J**, fai **clic sinistro** sul gioco oppure tocca **Pugno**. Premi di nuovo verso la fine del movimento per alternare destro e sinistro.

Il pugno raggiunge una persona alla volta, anche nei gruppetti. Chi viene colpito barcolla. Chi stava camminando si allontana, chi era fermo riprende a chiacchierare. Il comando è disattivato in auto e durante i salti.

## Doppia fila, pedoni e passeggini

Lungo le vie larghe almeno 6,5 metri ci sono file di auto accostate a cavallo del marciapiede e, accanto, una o due in doppia fila con le quattro frecce. Il traffico le aggira invadendo l'altra corsia e prima dà strada a chi arriva. Si possono anche prendere e guidare.

Alcuni passanti attraversano di colpo, fuori dalle strisce: chi corre, chi guarda il telefono, chi sbuca tra le auto in doppia fila. Davanti al cofano qualcuno scatta, qualcuno si blocca. Il traffico frena. Una passante ogni sette spinge un passeggino camminando in carreggiata.

A piedi i passanti sono solidi: chi viene urtato cede in parte e si scansa, chi trova il giocatore fermo gli gira attorno.

Un urto sopra i 6-7 km/h uccide. La caduta non è un'animazione registrata: il corpo si simula contro la sagoma dell'auto, l'asfalto e i muri, e le ruote schiacciano quello su cui passano. Il passeggino ha la capottina chiusa, il bambino non è modellato e l'auto lo sposta di lato senza mai passarci sopra.

Le posizioni delle auto in doppia fila sono inventate. Il sangue è una macchia piatta. I visi battono le palpebre e muovono la bocca quando parlano, ma non hanno altre espressioni.

## Cosa è solido

Pali, lampioni, semafori, cartelli, colonne dei balconi, ringhiere, staccionate e parapetti fermano chi cammina e chi guida, con gli stessi danni degli altri urti. In auto conta la sagoma vera della carrozzeria, spigoli compresi. Un nuovo oggetto sottile va registrato in `posts` (tondo) o con `railing` (lineare), altrimenti si attraversa. Le ringhiere si interrompono dove sbocca una strada.

## Incidenti del traffico

Anche le auto che non guidi hanno conseguenze. Chi guida vede pedoni e auto, frena con i tempi di una persona e uno su otto si accorge tardi: se non basta, l'investimento è simulato come quelli del giocatore. Chi investe si ferma con le quattro frecce, poi riparte. Le auto si ammaccano tra loro e contro quelle ferme; agli incroci danno la precedenza a destra. Se a piedi vieni investito cadi e ti rialzi dopo qualche secondo: non c'è una barra della vita.

Gli incidenti avvengono solo entro 150 metri dal giocatore. Se due auto restano incastrate una torna indietro, e quelle bloccate a lungo ripartono altrove quando non le guardi. Tempi di reazione e frequenze sono inventati.

## Danni alle auto

Ogni urto sopra i 7 km/h rovina l'auto in base alla velocità con cui la lamiera entra nell'ostacolo: a 30 km/h contro un muro toglie circa il 12% della tenuta, a 50 il 28%, a 80 il 58%. Strisciare costa poco. Contano muri, alberi, lampioni, auto ferme e traffico, e anche l'altra auto si danneggia.

La carrozzeria si accartoccia dal lato colpito, i vetri si incrinano, i fari rotti si spengono e a terra restano schegge. Sotto il 70% l'auto perde potenza, sotto il 60% tira da un lato, sotto il 45% fuma, sotto il 30% perde colpi. A zero il motore è andato: restano sterzo e freni, si scende e si cerca un'altra auto. La barra accanto al tachimetro mostra quanto manca. Non ci sono riparazioni.

Le auto del traffico distrutte restano ferme in strada e ne arrivano altre da fuori vista. I relitti spariscono quando ti allontani. Non c'è incendio né esplosione. Soglie e danni sono inventati, non misurati.

## Ora, luce e meteo veri

Nel gioco è l'ora che è adesso a Cassina, con il tempo che fa. Il sole segue il suo arco vero per data, ora e posizione: a gennaio sorge a sud-est e a mezzogiorno arriva a 21 gradi, a giugno a 68. Alba e tramonto calcolati distano al massimo due minuti da quelli di MET Norway. Di notte ci sono la luna nella sua fase, le stelle del Bright Star Catalogue e cinque pianeti, tutti dove stanno davvero; se ne vedono poche perché attorno a Milano il cielo è chiaro. Lampioni, fari e finestre si accendono.

Nebbia, pioggia, neve, vento e nuvole basse sono quelli osservati ogni mezz'ora all'aeroporto di Linate, a 10 km, letti dall'archivio IEM. Il bollettino di norma tace sulle nuvole sopra i 1.500 metri: "nessuna nube" non vuol dire sereno. Le nuvole medie e alte e la temperatura vengono dalla previsione di MET Norway su Cassina; quanta parte del cielo è coperta la corregge il satellite Meteosat (maschera e quota delle nuvole di EUMETSAT, ogni 15 minuti, su un'area di circa 18 km, con 25-40 minuti di ritardo). Nubi basse, medie e alte sono tre strati distinti in `sky.js`, tarati perché la parte di cielo coperta nel disegno sia quella dei dati; forma e posto di ogni nuvola sono inventati. Se Linate o il satellite tacciono da 75 minuti si va avanti con le altre fonti; se non risponde né Linate né MET Norway il cielo è sereno e l'etichetta dice "meteo non disponibile". A Cassina può esserci nebbia quando a Linate non c'è, e viceversa.

L'etichetta con l'ora, toccandola, passa alla luce fissa di fine pomeriggio e torna indietro. Dall'alto, e con un livello di dati acceso, la luce è sempre quella fissa. Per un altro momento: `?ora=2027-06-21T21:00` o `?ora=18:30`, con `&meteo=sereno`, `velato`, `nuvoloso`, `coperto`, `nebbia`, `pioggia` o `neve`.

Inventati o semplificati: quali finestre sono accese, quanti metri quadri di pozzanghere e di neve a terra, la luce dei lampioni (la posizione è quella del gioco, non un censimento). Il sole e la luna sono disegnati più grandi del vero. Sotto i 3 gradi di altezza del sole le ombre non si allungano più. Piove anche sotto i portici. I fari non fanno ombra. Le chiome restano verdi tutto l'anno. Le nuvole e il vento vanno sempre nella stessa direzione, cambia solo la forza.

## Aerei veri

Gli aerei che si vedono in cielo sono quelli che stanno passando davvero, entro 46 km da Cassina. Alza lo sguardo per leggere volo e quota; sulla minimappa stanno sul bordo, nella direzione in cui guardare. Dall'alto, "Aerei adesso" sotto "Altri dati" li elenca e li disegna in volo. Collegamento diretto: `?strato=aerei`.

Direzione, altezza nel cielo e grandezza sono vere. In crociera un aereo di linea è un puntino di pochi pixel: l'etichetta dice dove guardare. Apertura alare e lunghezza sono quelle del modello (`voli-misure.js`, dalla banca dati FAA, rigenerato da `tools/build-voli-misure.py`); se il modello non c'è, si usa una misura tipica della sua categoria. Dall'alto, con "Aerei adesso", la telecamera sale fino a mostrarli tutti: in giallo il percorso fatto da quando il gioco riceve i dati, a punti la rotta dei prossimi 90 secondi stimata da direzione e velocità attuali. Scendendo verso il paese la quota si schiaccia per tenerli nella vista e la sagoma è in scala con le case; quando sarebbe troppo piccola diventa un simbolo. I nomi di città e aeroporti sono in `voli.js`. La sagoma è una sola per gli aerei e una per gli elicotteri. I dati arrivano ogni 10 secondi e in mezzo si prosegue con rotta e velocità trasmesse. Se la fonte tace per 45 secondi gli aerei spariscono: non se ne inventano. Mancano quelli che non trasmettono la posizione; partenza e arrivo non sono nei dati.

I dati sono di [adsb.fi](https://adsb.fi), per uso personale e non commerciale. Il browser non può chiederli direttamente: passa da `supabase/functions/voli`, che accetta solo la pagina del gioco e interroga la fonte al massimo ogni 8 secondi per tutti. Da un altro indirizzo, anche in locale, il servizio rifiuta: per le prove si imposta `window.VOLI_URL`.

## I tre personaggi

Nella schermata iniziale si sceglie tra gilet verde, Marty (giaccone lilla, `lilla` nel codice) e Leo (giaccone blu); la scelta resta salvata nel browser. Velocità, altezza della telecamera e regole stanno in `ROLES` (`game.js`). I modelli di Marty e Leo si scaricano solo quando vengono scelti.

Con Marty e Leo (`calm`) nessuno si fa male: i pugni non partono, il traffico si ferma davanti a chi cammina e l'auto guidata frena da sola davanti alle persone. Le regole stanno in `guard` e `gentle` in `impatto.js`; valgono anche prima di entrare in gioco. Le auto si ammaccano comunque contro muri e altre auto. Le figurine `people/chi-*.webp` sono immagini dei modelli. Visi e corpi sono inventati.

## Livelli di dati

Energia, abitanti, riscaldamento e piene del Molgora si accendono nella vista dall'alto e colorano gli stessi palazzi del gioco, anche scendendo in strada. Per aprirli da un collegamento: `?strato=energia`, `abitanti`, `riscaldamento` o `piene`. Le vecchie pagine `energia/` e `strati/` portano lì.

`tinte.js` dà a ogni edificio un numero (`numbered` in `world.js`) e un colore letto dai materiali. `livelli.js` abbina gli edifici dei dati a quelli del gioco confrontando le piante. Altri file possono aggiungere livelli con `LIVELLI.aggiungi`, descritto nel codice.

Sotto "Altri dati" ci sono l'uso del suolo nel 1954, 1999, 2012 e 2024, le farmacie con i negozi medi, e aria e meteo (`livelli-extra.js`). Le centraline più vicine stanno fuori Cassina, a Pioltello e Caponago, ed è scritto nel pannello: i valori dell'ora si chiedono alla Regione dal browser, solo quando si apre quel livello. Le posizioni di farmacie e negozi sono corrette a mano, perché l'archivio regionale ne sbaglia due di oltre 700 metri; lo script si ferma se l'archivio cambia. Collegamenti diretti: `?strato=suolo`, `negozi` o `aria`.

### Energia

Un attestato riguarda quasi sempre un solo appartamento, quindi la vista e il file `energia/dati.js` contengono solo gruppi di almeno 3 attestati, e la ripartizione per classe solo da 5 in su. Sotto la soglia resta scritto che i dati sono pochi, non la classe. Se il civico è certo ma l'edificio no, il colore sta su uno spillo. Gli edifici senza attestati abbinati restano bianchi: niente stime.

I dati si rigenerano con `tools/build-energia.py`, che elenca le fonti da scaricare.

### Abitanti, riscaldamento e piene

I numeri sono per zona di censimento, mai per indirizzo. Famiglie ed età si mostrano da 30 abitanti in su, i dati sul riscaldamento da 10 impianti in su: sotto la soglia non stanno nemmeno nel file `strati/dati.js`. Contano solo gli apparecchi che scaldano, controllati o installati dal 2022 in poi. Un impianto può servire una casa o un condominio, quindi il loro numero non è quello delle case.

Le aree allagabili sono quelle ufficiali e riguardano solo il Molgora: niente fognature, canali minori, temporali o altezza dell'acqua. Una costruzione conta come raggiunta se almeno un decimo della pianta è nell'area. Non c'è una stima degli abitanti coinvolti.

I dati si rigenerano con `tools/build-strati.py`, da rilanciare ogni volta che cambia `energia/dati.js`.

## Fluidità

Aprendo il gioco con `?fps` si leggono fotogrammi al secondo e tempi; con `?prova` parte una prova automatica di circa un minuto.

- Chi cerca muri o pali attorno a un punto usa `solidsNear(x,z)` e `postsNear(x,z)`, non gli elenchi interi. Gli indici seguono `push` e `splice`: per accorciare `solids` o `posts` usare `splice`, non `length`.
- I materiali trasparenti a due facce in `mats` hanno `forceSinglePass`: senza, three.js disegna ogni pezzo due volte e ricontrolla il materiale a ogni passata. I vetri delle auto restano a due passate perché si vede la differenza.
- Con il sole e la luna spenti la mappa delle ombre non si ridisegna.
- Gli oggetti creati in `world.js` hanno la matrice ferma: chi vuole spostarne uno deve chiamare `updateMatrix`.

## File

- `index.html`: pagina, interfaccia, comandi touch
- `map.js`: mappa in metri, generata da `node tools/build-map.js`
- `comune-data.js`: strade, edifici, aree verdi, alberi, naviglio e ferrovia dell'intero comune, generati da `python3 tools/build-comune.py` con dati OpenStreetMap
- `altezze.js`: altezza misurata degli edifici, dal Database Geo-Topografico della Regione, generata da `python3 tools/build-altezze.py`
- `comune.js`: prepara quei dati, il naviglio e le strisce pedonali
- `riquadri.js`: costruisce il comune fuori dal centro a riquadri di 225 metri, caricati attorno al giocatore e liberati quando si allontana
- `landmarks.js`: luoghi rifatti dai video reali (stazione, palazzo accanto al parcheggio, via Mazzini)
- `rotatoria.js`: rotatoria di via Roma, con corsie a senso unico, isole, segnaletica e lampioni; toglie dai dati di `map.js` e `comune-data.js` il vecchio bivio e si ferma con un errore se, rigenerandoli, non lo trova più
- `piazza.js`: piazza De Gasperi (aiuola, viole, monumento, arredi, stalli) e facciata nord del Municipio; sposta nei dati di `map.js` la strada davanti al Municipio e si ferma con un errore se, rigenerandoli, non la trova più
- `foto.js` e `foto/`: la foto aerea su terreno, prati, parcheggi e tetti, in 262 riquadri di 225 metri caricati attorno al giocatore; `tools/foto/LEGGIMI.md` spiega come si preparano
- `alberi.js`: posizione, altezza e tinta di 11.627 alberi letti dalla foto aerea
- `manufatti.js`: costruzioni minori, muri, recinzioni, tralicci, cavi e piscine, generati da `tools/build-manufatti.py`; l'elenco di ciò che la foto del 2024 conferma sta in `tools/manufatti-scelti.json`
- `recinti.js`: disegna i manufatti a riquadri e li rende solidi. Muri e recinzioni non stanno in `solids`: li restituisce `RECINTI.near`
- `sidewalks.js`: marciapiedi rialzati con cordolo, ribassati alle strisce, e quota su cui si cammina
- `materials.js` e `textures/`: materiali fotografici di asfalto, intonaco, mattoni, coppi e terreno, preparati da `tools/build-textures.py` (nei file `*-n.jpg` il rosso è il tono, verde e blu il rilievo); rumore procedurale calcolato all'avvio per macchie e usura che non si ripetono; incassa le finestre nel muro e calcola i riflessi dei vetri
- `luce.js`: luce rimbalzata, calcolata una volta all'avvio dalla pianta del comune (suolo, ombre, facciate al sole) e letta dai materiali. Si spegne da sola se il gioco rallenta alla nitidezza minima.
- `world.js` costruisce edifici, strade e metro e posiziona gli alberi
- `vegetation.js` genera il prato e gli alberi e li anima con il vento
- `naviglio.js` disegna argini, acqua e fondale e aggiorna i riflessi lungo il canale
- `ora.js`: ora di Cassina, posizione di sole e luna, lettura del meteo e valori di luce che ne derivano
- `meteo.js`: porta quei valori in luci, foschia, pioggia, neve, lampioni e fari
- `stelle.js` e `stelle-dati.js`: stelle e pianeti; il catalogo si rigenera con `tools/build-stelle.py`
- `sky.js`: cielo, sole, luna e nuvole generati nel browser
- `people.js`: scheletro, materiali e animazione di protagonista e passanti
- `people/` e `people-data.js`: tredici personaggi (forma, pesi, immagini) a tre livelli di dettaglio, generati da `python3 tools/build-people.py`; chi sono e come sono vestiti sta in `tools/people-cast.py`
- `combat.js`: portata, animazione dei pugni e reazioni dei passanti
- `anim.js`: movimenti dei personaggi, generati da `python3 tools/retarget.py`
- `cars.js` genera i modelli 3D di utilitaria, citycar, SUV, berlina e furgone
- `fleet.js` disegna i veicoli e gestisce materiali, riflessi, ruote e fanali
- `drive.js` gestisce parcheggi, guida, salita e discesa, suoni
- `danni.js`: urti, tenuta delle auto, fumo e schegge; la deformazione è in `fleet.js`
- `sosta.js`: auto in doppia fila, quattro frecce e sorpasso del traffico attorno agli ostacoli
- `traffico.js`: come vedono, frenano e si scontrano le auto del traffico
- `passanti.js`: attraversamenti improvvisi, reazioni all'auto e passeggini
- `impatto.js`: fisica degli investimenti, ruote sui corpi e macchie a terra
- `volo.js`: telecamera libera dall'alto fino alla strada e discesa in un altro punto
- `lontano.js`: tutto il comune in versione leggera, per la vista dall'alto
- `tinte.js`: colore di ogni edificio secondo i dati accesi
- `livelli-extra.js` e `livelli-dati.js`: uso del suolo, farmacie e negozi, aria e meteo; i dati si rigenerano con `tools/build-livelli.py`
- `voli.js`: aerei veri in cielo, sulla minimappa e nella vista dall'alto; `supabase/functions/voli` è il servizio che li passa al gioco
- `livelli.js` e `livelli.css`: pannello, ricerca, schede e livelli di dati; i dati stanno in `energia/dati.js` e `strati/dati.js`
- `game.js`: giocatore, telecamera, traffico, passanti, treni, minimappa

## Cosa è reale e cosa no

Tetti, prati, campi e parcheggi mostrano la foto aerea AGEA della primavera 2024, raddrizzata perché ogni tetto cada sulla sua pianta. Dai parcheggi sono state tolte le auto fotografate: quelle in sosta nel gioco sono indicative. Piazza De Gasperi e la rotatoria di via Roma sono state rifatte dopo la foto e restano ricostruite dai progetti.

Gli alberi stanno dove la foto mostra una chioma, con altezza stimata dalla mappa di Meta e WRI. Il posto del tronco è calcolato, la specie non è nota, e un gruppo di alberi vicini o una chioma molto larga può avere un numero di piante diverso dal vero.

Le 244 costruzioni che mancavano sulla mappa (box, capannoni, tettoie, cappelle, serre e qualche casa) hanno pianta e altezza dal rilievo della Regione, e ci sono solo se la foto del 2024 le mostra ancora. Lo stesso controllo vale per 47 piscine e 15 tralicci. Altri 7 tralicci appena fuori comune sono letti dalla foto, per non lasciare i cavi a metà. Muri e recinzioni, circa 107 km, seguono il tracciato del rilievo e non sono stati ricontrollati uno per uno: qualcuno può essere cambiato dal 2009. Sono stimati altezza, colore e tipo delle recinzioni, forma e altezza dei tralicci, curva dei cavi.

Il terreno del gioco è piano. Quello vero scende verso sud di circa 5 metri per chilometro, da circa 135 a 123 metri sul mare, secondo i punti quotati dello stesso rilievo.

Strade, piante degli edifici, parco, Naviglio e viadotto vengono da OpenStreetMap. La stazione della metro, il palazzo coi balconi curvi, i cedri del parcheggio e sette edifici di via Giuseppe Mazzini sono modellati a occhio sui video girati il 24 dicembre 2026: colori, piani e forme sono approssimati, non misurati.

Via Roma con la chiesa, le tre torri di via Kennedy e il parapetto dell'alzaia (`viaroma.js`) sono modellati a occhio sulle foto di Mapillary del 2020: insegne e colori possono essere cambiati. I tratti di via Roma verso il cartello di Cassina (est) e verso il distributore (ovest) e gli edifici che si vedono solo nelle foto hanno posizioni stimate. Nessuna foto è inclusa nel gioco.

La rotatoria fra via Roma e via Trieste (`rotatoria.js`) segue il certificato di regolare esecuzione del Comune, lavori finiti il 16 ottobre 2026: diametro di 30 metri, anello di 7, ingressi di 5, uscite di almeno 4, 71 m² di isole in calcestruzzo rosso, 17 lampioni, tre attraversamenti illuminati. Centro, verso di marcia, strisce e via Verdi in sola uscita vengono da OpenStreetMap. Sono stimati la sagoma delle isole e le curve, il posto di lampioni e cartelli, il prato al centro e l'angolo arretrato del parcheggio. Un cedro letto dalle foto del 2020 cadeva sul bordo dell'isola centrale ed è stato tolto: nessun atto trovato ne parla.

Piazza De Gasperi (`piazza.js`) unisce due fonti. Dal computo metrico del Comune (delibera 97/2023) vengono le misure: cordoli in granito da 12 cm, strisce verdi larghe 3 metri, vialetti in asfalto di 4, stalli profondi 5. L'aiuola di 29,9 × 21,2 metri è ricavata dalle lunghezze dei cordoli. Dalle foto dei lavori conclusi ([novembre 2024](https://primalamartesana.it/attualita/nuova-piazza-del-municipio-lavori-verso-la-conclusione-a-cassina-de-pecchi/), [novembre 2025](https://primalamartesana.it/ambiente/piantine-di-begonie-in-dono-a-chiunque-si-presenti-davanti-al-municipio/), [Rappo](https://rappo.it/portfolio/cassina-de-pecchi-mi-labbellimento-urbano)) viene l'aspetto, diverso dal progetto del 2023: ciottoli bianchi, archi di fiori nella lamiera corten, monumento, cedri, panchine, lampioni e facciata nord del Municipio. Sono stimati tutte le altezze, le misure del monumento e degli archi, il posto di alberi, lampioni, panchine e dissuasori, il numero delle campate, il piano in più del palazzo a ovest e l'asse della strada davanti al Municipio; le auto in sosta sono inventate. I fiori cambiano con la stagione: qui ci sono le viole invernali.

Recinzioni, siepi, archetti per le bici, semafori, attraversamenti ciclabili e cartelli stanno in `arredo.js`, con posizioni lette a occhio dal video di via Mazzini e dalle foto di via Roma. I semafori seguono un ciclo di 26 secondi inventato e le auto del traffico li rispettano.

Fuori dal centro e dalle vie citate sono reali il tracciato delle strade, la pianta e la posizione degli edifici. Facciate, colori dei muri e forma dei tetti sono generici, mentre le altezze vengono dal rilievo della Regione (2009, in piccola parte 2015) per gli edifici che vi compaiono. Quelli più recenti o fuori comune hanno un'altezza stimata dalla pianta. In via Donatori di Sangue solo gli edifici all'incrocio con via Roma hanno colori letti da foto. Per partire da un altro punto aggiungi all'indirizzo `#sant-agata`, `#donatori-di-sangue` o `#camporicco`.

Per tutto il resto colori, facciate e balconi sono inventati, compresi l'altezza e gli altri lati del Municipio: vanno corretti con le foto.

## Crediti

Meteo: previsione di [MET Norway](https://api.met.no/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), rielaborata; bollettini di Linate dall'[Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/), Iowa State University; nuvole dal satellite: contiene dati EUMETSAT Meteosat 2027 modificati, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Stelle: Bright Star Catalogue, quinta edizione, Hoffleit e Warren 1991. Pianeti: elementi orbitali del [JPL](https://ssd.jpl.nasa.gov/planets/approx_pos.html).

Foto aerea: [ortofoto AGEA 2024](https://geoportale.agea.gov.it/), licenza CC BY 4.0, raddrizzata e ritoccata nei parcheggi. Altezza degli alberi: [Canopy Height Maps v2](https://registry.opendata.aws/dataforgood-fb-forestsv2/), Meta e World Resources Institute, immagini © 2016 Vantor, CC BY 4.0, rielaborata.

Livelli di dati: [censimento permanente 2021](https://www.istat.it/notizia/dati-per-sezioni-di-censimento/) Istat (CC BY 4.0); impianti termici CURIT di [Regione Lombardia](https://www.dati.lombardia.it/) (CC0); aree allagabili dell'[Autorità di bacino distrettuale del fiume Po](https://www.adbpo.it/) (CC BY 4.0), ritagliate sul comune; numeri civici ANNCSU e catasto dell'Agenzia delle Entrate (CC BY 4.0).

Vista energia: attestati [CENED+2](https://www.dati.lombardia.it/d/bbky-sde5) di Regione Lombardia (CC0); numeri civici ANNCSU e cartografia catastale dell'Agenzia delle Entrate (CC BY 4.0); sezioni di censimento 2011 Istat.

Dati mappa © OpenStreetMap contributors, licenza ODbL (https://www.openstreetmap.org/copyright). Altezze degli edifici: [Database Geo-Topografico](https://www.geoportale.regione.lombardia.it/stato-database-topografici) di Regione Lombardia, licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), rielaborate: una sola altezza per edificio. Dallo stesso database vengono costruzioni minori, muri, recinzioni, tralicci e piscine. Grafica 3D: three.js r160 (MIT). Fisica di guida e suono del motore adattati da [mini-gta-open-city](https://github.com/mail457/mini-gta-open-city), Copyright (c) 2026 MINI GTA — OPEN CITY contributors, licenza MIT: testo in `vendor/mini-gta/LICENSE`. Riferimenti visivi per via Roma, via Kennedy e l'alzaia: foto Mapillary di adirricor, giubar e marcuscalabresus, licenza [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Materiali: Poly Haven, CC0 (https://polyhaven.com): asphalt_04, sparse_grass, concrete_pavement, plastered_wall_03, brick_wall_006, clay_roof_tiles_02. Movimenti dei personaggi: Universal Animation Library (Standard) di Quaternius, CC0 (https://quaternius.com).

Personaggi: corpi, pelle, occhi, capelli e parte dei vestiti di [MakeHuman](http://www.makehumancommunity.org) e della sua comunità (CC0; maglione di Margaret Toigo, occhiali di frankyaye, dettaglio della pelle di Mindfront). Altri vestiti con licenza [CC BY](https://creativecommons.org/licenses/by/4.0/), modificati nei colori, nelle trapunte e nel numero di triangoli: maglioni, cappotto, giacca di lana, pantaloni, scarpe Oxford e berretto di Mindfront; scarpe da ginnastica alte di culturalibre; jeans, scarpe da ginnastica, stivali e stivaletti di punkduck (CC BY 3.0 e 4.0); felpa con cappuccio, jeans dritti, coppola e acconciatura mossa di Elvaerwyn.
