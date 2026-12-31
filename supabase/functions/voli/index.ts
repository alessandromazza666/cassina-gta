// Passa al gioco i voli attorno a Cassina. La fonte, adsb.fi, non si lascia leggere da un'altra pagina web e accetta
// una richiesta al secondo: qui la risposta si tiene otto secondi e vale per tutti i giocatori.
// Fa solo questo: indirizzo fisso, nessun parametro, nessun accesso al database né alle chiavi del progetto.
const FONTE = 'https://opendata.adsb.fi/api/v3/lat/45.5203/lon/9.363/dist/25';
const PAGINA = 'https://alessandromazza666.github.io';
const TIENI = 8e3, VECCHIO = 3e4; // millisecondi

let voli: unknown[] = [], preso = 0, attesa: Promise<void> | null = null, fermo = 0;

async function chiedi() {
  try {
    const r = await fetch(FONTE, { signal: AbortSignal.timeout(7000), headers: { accept: 'application/json' } });
    if (!r.ok) { await r.body?.cancel(); throw new Error('stato ' + r.status); }
    const d = await r.json();
    if (!Array.isArray(d.ac)) throw new Error('risposta senza elenco');
    const ora = Date.now();
    voli = d.ac
      .filter((a: any) => Number.isFinite(a.lat) && Number.isFinite(a.lon) && Number.isFinite(a.gs) && Number.isFinite(a.track) &&
        a.alt_baro !== 'ground' && Number.isFinite(a.alt_geom ?? a.alt_baro) && (a.seen_pos ?? 0) < 30)
      .map((a: any) => ({
        id: a.hex, volo: (a.flight ?? '').trim(), tipo: a.desc ?? a.t ?? '', sigla: a.t ?? '', cat: a.category ?? '',
        lat: a.lat, lon: a.lon, piedi: a.alt_geom ?? a.alt_baro, gps: a.alt_geom != null,
        nodi: a.gs, rotta: a.track, gira: a.track_rate ?? 0, sale: a.geom_rate ?? a.baro_rate ?? 0,
        eta: Math.round((a.seen_pos ?? 0) * 1000),
      }));
    preso = ora;
  } catch (e) {
    fermo = Date.now() + 3e4; // la fonte blocca chi insiste con richieste andate male
    console.error('adsb.fi:', String(e));
  }
}

Deno.serve(async (req: Request) => {
  const testa = { 'access-control-allow-origin': PAGINA, vary: 'origin', 'content-type': 'application/json', 'cache-control': 'no-store' };
  const dai = (stato: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status: stato, headers: testa });
  if (req.headers.get('origin') !== PAGINA) return dai(403, { errore: 'solo dal gioco' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: testa });
  if (req.method !== 'GET') return dai(405, { errore: 'solo lettura' });
  if (Date.now() - preso > TIENI && Date.now() > fermo) await (attesa ??= chiedi().finally(() => { attesa = null; }));
  const eta = Date.now() - preso;
  if (eta > VECCHIO) return dai(503, { errore: 'la fonte dei voli non risponde' });
  return dai(200, { eta, voli });
});
