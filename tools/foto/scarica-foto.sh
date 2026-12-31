#!/bin/zsh
# uso: scarica-foto.sh LAVORO/dati/foto 93752 93781 137874 137926
# tessere livello 18 dell'ortofoto AGEA 2024 su tutto il comune
D=$1; cd $D
B=https://geoportale.agea.gov.it/image/rest/services/AgEA/Ortofoto_AgEA_2024/ImageServer/tile/18
for y in {$2..$3}; do for x in {$4..$5}; do [ -s ${y}_$x.jpg ] || echo "url=\"$B/$y/$x\"\noutput=\"${y}_$x.jpg\""; done; done > ../lista.txt
curl -sS --fail --parallel --parallel-max 8 --retry 3 -m 600 -K ../lista.txt
ls | wc -l
