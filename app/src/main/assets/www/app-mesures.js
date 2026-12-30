// ----- Carburants : stations autour de moi, prix du flux du ministère (carbuPrix, donnees.js) -----
// Une ligne : [lat, lon, gazole, E10, SP95, SP98, id, ville, adresse, ruptures, date gazole, date E10, date SP95, date SP98].
const FUELS = [['Gazole', 2, 10], ['E10', 3, 11], ['SP95', 4, 12], ['SP98', 5, 13]];
// Code couleur des carburants (2.0), comme les pistolets à la pompe : gazole jaune, essences en verts (style.css, --fuel-*).
// Nom affiché d'un carburant, ou d'une liste ; « Gazole », enregistré et comparé, reste en français dans les données.
const carbuNom = l => l.replace(/Gazole/g, () => t('Gazole'));
const FUEL_KEYS = { Gazole: 'gz', E10: 'e10', SP95: 'sp95', SP98: 'sp98' };
const fuelDot = l => `<i class="fdot f-${FUEL_KEYS[l] || 'gz'}" aria-hidden="true"></i>`;
const FUEL_MAX_AGE = 15 * 864e5;
const fuelFavs = () => store.get('carbuFav', []);
function fuelDownload() {
  const from = dataPos();
  if (!from || DATA_BUSY.carburants) return false;
  DATA_BUSY.carburants = true;
  dataFetch('carburants', [['o_carbu.csv', CARBU_URL]], r => {
    const ok = dataOk(r, 'o_carbu.csv');
    if (ok) carbuNear(from);
    dataDone('carburants', ok, ok ? t('À jour') : t('Pas de connexion'));
  });
  return true;
}
// Stations du dernier téléchargement, avec leur nom (OpenStreetMap si la station y est, sinon la ville) et leur distance.
function fuelStations(from) {
  const data = store.get('carbuPrix', null);
  if (!data || !from) return [];
  const osm = nearby('amenity=fuel', from);
  return data.list.map(r => {
    const o = osm.find(x => distM(x, { lat: r[0], lon: r[1] }) < 150);
    return { r, lat: r[0], lon: r[1], d: distM(from, { lat: r[0], lon: r[1] }), id: String(r[6]), name: (o && (o.brand || o.name)) || r[7] || t('Station-service') };
  });
}
const fuelChosen = () => FUELS[store.get('carbuFuel', 0)];
const fuelOut = (x, fuel) => (x.r[9] || '').includes(fuel[0]);
const fuelOk = (x, fuel) => x.r[fuel[1]] > 0 && !fuelOut(x, fuel) && Date.now() - (x.r[fuel[2]] || 0) <= FUEL_MAX_AGE;
// La plus proche et la moins chère qui ont le carburant choisi, à moins de 15 km (Observatoire).
function fuelBest(from) {
  const fuel = fuelChosen(), ok = fuelStations(from).filter(x => x.d <= 15000 && fuelOk(x, fuel));
  return { fuel, near: ok.slice().sort((a, b) => a.d - b.d)[0], cheap: ok.slice().sort((a, b) => a.r[fuel[1]] - b.r[fuel[1]] || a.d - b.d)[0] };
}
// Petit message temporaire en haut de l'écran (2.59). fait : quelque chose vient de réussir, une coche verte le dit ;
// jamais pour une panne, un refus ou une simple information.
function toast(text, fait = false) {
  if (toutMuet) return;
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const el = document.createElement('div');
  el.className = `toast${fait ? ' fait' : ''}`;
  el.innerHTML = `${fait ? icon('ok') : ''}<span>${uiEsc(text)}</span>`;
  document.body.append(el);
  announce(text);
  setTimeout(() => el.classList.add('out'), 5500);
  setTimeout(() => el.remove(), 6000);
}

