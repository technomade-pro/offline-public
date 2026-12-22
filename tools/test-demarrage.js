// Test de démarrage « comme sur le téléphone » : à exécuter dans la page http://localhost:8377/ (serveur tools/serve.mjs),
// par exemple avec l'outil JavaScript du navigateur. Tous les ponts Android sont simulés AVANT le chargement des scripts,
// avec des données enregistrées (prévisions, lieux, taux, trace), puis toutes les pages sont ouvertes une à une.
// Les bugs des versions 1.22 et 1.25 (page vide au démarrage) n'apparaissaient qu'avec des données déjà présentes.
(async () => {
  const pad = n => String(n).padStart(2, '0');
  const start = new Date(); start.setMinutes(0, 0, 0);
  const time = [], codes = [], z = [], t4 = [];
  for (let i = -2; i < 48; i++) {
    const d = new Date(start.getTime() + i * 3600000);
    time.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`);
    codes.push([0, 2, 61][(i + 3) % 3]); z.push(0); t4.push(4);
  }
  const day = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const days = [0, 1, 2].map(k => day(new Date(Date.now() + k * 864e5)));
  const wx = JSON.stringify({ at: Date.now(), data: { latitude: 48.85, longitude: 2.36,
    hourly: { time, weather_code: codes, temperature_2m: t4, wind_speed_10m: z, wind_gusts_10m: z, precipitation: z, precipitation_probability: z },
    daily: { time: days, weather_code: [0, 3, 61], temperature_2m_max: [10, 9, 8], temperature_2m_min: [2, 3, 4], precipitation_sum: [0, 0, 3], wind_speed_10m_max: [10, 12, 14], wind_gusts_10m_max: [20, 25, 30] } } });
  const places = 'node|48.8536|2.3647|fuel||||||TotalEnergies|TotalEnergies|"Mo-Fr 06:00-22:00"\nnode|48.858|2.36|pharmacy||||||Pharmacie du Centre||24/7\n';
  const track = `${Date.now() - 600000},48.85,2.35,5,60,1013,100\n${Date.now()},48.858,2.36,5,70,1012,900\n`;
  const fix = { lat: 48.8566, lon: 2.3522, acc: 8, alt: 60, t: Date.now(), perm: true, he: 5, h: 10, d: 1, p: 1, r: 2, u: [0, 0, 1], sat: { Galileo: [8, 6, 300] } };

  // Outils Risques, Ressources et Observatoire : vraies réponses des services, enregistrées au centre de Paris (lieu neutre).
  const FIX = ['r_icpe1.json', 'r_gaspar.json', 'r_tri.json', 'r_rga.json', 'r_sis.json', 'r_mvt.json', 'r_radon.json', 'r_sismique.json', 's_osm.json',
    'o_eco2mix.json', 'o_ecowatt.json', 'o_carbu.csv', 'o_rappel.json', 'o_vigicrues.json', 'o_mf_mois.html', 'o_mf_jour.html', 'o_mf.json', 'o_vigieau.json'];
  const fx = {};
  await Promise.all(FIX.map(async n => { fx[n] = await fetch('/fixtures/' + n).then(r => r.ok ? r.text() : ''); }));
  fx['o_commune.json'] = fx['r_gaspar.json'];

  const errors = [];
  const f = document.createElement('iframe');
  f.style.cssText = 'width:375px;height:812px;border:0';
  document.body.append(f);
  const w = f.contentWindow;
  Object.assign(w, {
    Offline: { start() { setTimeout(() => w.onSensors && w.onSensors(fix), 50); }, startMotion() { setTimeout(() => w.onSensors && w.onSensors(fix), 50); }, stop() {}, copy() {} },
    Meteo: { load: () => wx, refresh() {}, many() {}, places() {} },
    Baro: { data: () => JSON.stringify({ has: true, s: [[Date.now() - 4 * 3600e3, 1015], [Date.now() - 3 * 3600e3, 1014], [Date.now(), 1011]] }) },
    Apps: { installed: () => 'app.comaps.fdroid,org.fdroid.fdroid,com.cube.gdpc.fa', install() {}, open() {}, openStore() {} },
    Device: { hasTorch: () => true, torch() {}, keepAwake() {}, maxVolume() {}, shareText() {}, shareApk() {}, openFm: () => false, openUrl() {} },
    Steps: { start() { setTimeout(() => w.onSteps && w.onSteps({ has: true, perm: true, total: 1000 }), 50); }, stop() {} },
    Cells: { read: () => JSON.stringify({ perm: true, op: 'Orange', cells: [{ type: '4G', level: 3, dbm: -90, reg: true, min: 200, max: 300 }] }) },
    Rates: { load: () => JSON.stringify({ date: days[0], rates: { USD: 1.1, GBP: 0.85 } }), refresh() {} },
    Track: { state: () => 'idle', start: () => true, points: id => track, list: () => JSON.stringify([{ id: 'k1', start: Date.now() - 600000, name: '' }]), rename() {}, share() {}, remove() {}, stop: () => 'k1', pause() {}, resume() {} },
    Geo: { search() {}, reverse() {}, elevations() {} },
    Lieux: { meta: () => JSON.stringify({ at: Date.now(), lat: 48.856, lon: 2.356, r: 30000 }), data: () => places, refresh() {} },
    Rappels: { set() {} },
    Donnees: {
      fetch(id, list) { const l = JSON.parse(list); setTimeout(() => w.onDonnees && w.onDonnees(id, Object.fromEntries(l.map(([n]) => [n, fx[n] ? fx[n].length : 'erreur']))), 30); },
      read: n => fx[n] || '', info: () => JSON.stringify(Object.fromEntries(Object.entries(fx).map(([n, t]) => [n, [t.length, Date.now()]]))), remove() {}, openPoints() {},
    },
    Maint: { online: () => true, checkUpdate() {}, refreshGps: () => true },
  });
  const html = await fetch('index.html').then(r => r.text());
  w.document.open();
  w.addEventListener('error', e => errors.push(String(e.message)));
  w.document.write(html.replace('<head>', `<head><base href="${location.origin}/">`));
  w.document.close();
  await new Promise(r => f.onload = r);
  await new Promise(r => setTimeout(r, 400));
  const q = s => w.document.querySelector(s);
  const report = { tuiles: w.document.querySelectorAll('#toc .tile').length, pastilles: q('#stats') && q('#stats').textContent.trim() };
  const pages = ['#/manuel', '#/c/Water', '#/c/Guide', '#/outils', '#/carte', '#/carte?c=Station-service', '#/meteo', '#/applis', '#/actualiser', '#/maj', '#/partager',
    '#/accueil', '#/urgence', '#/sauvegarde', '#/note?id=new', '#/trace?id=k1', '#/aller?lat=48.85&lon=2.36&n=Test'];
  w.location.hash = '#/outils'; await new Promise(r => setTimeout(r, 200));
  pages.push(...[...w.document.querySelectorAll('.tools-grid a')].map(a => a.getAttribute('href')));
  // Tous les outils, onglets des outils regroupés compris.
  pages.push(...w.eval('TOOL_ALL').map(([h]) => h).filter(h => !pages.includes(h)));
  pages.push('#/ressources?c=Rivi%C3%A8re%20ou%20canal', '#/ressources?c=Station-service%20en%20rupture',
    ...['elec', 'carbu', 'eau', 'meteo', 'alim'].map(d => `#/observatoire?d=${d}`));
  const vides = [];
  for (const p of pages) {
    w.location.hash = p; await new Promise(r => setTimeout(r, 250));
    if (!q('#content').textContent.trim()) vides.push(p);
  }
  w.location.hash = '#/'; await new Promise(r => setTimeout(r, 200));
  report.pages = pages.length; report.pagesVides = vides; report.erreurs = errors;
  report.ok = !errors.length && !vides.length && report.tuiles > 0;
  f.remove();
  return report;
})();
