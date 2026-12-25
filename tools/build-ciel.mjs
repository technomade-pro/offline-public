// Données de l'outil Ciel : étoiles visibles à l'œil nu, tracés et noms des constellations.
// Source : d3-celestial (Olaf Frohn, licence BSD-3-Clause), d'après le catalogue Hipparcos (XHIP) et l'UAI.
// node tools/build-ciel.mjs → app/src/main/assets/www/ciel.js
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/';
const MAG = 5.5;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'src', 'main', 'assets', 'www', 'ciel.js');
const get = async f => { const r = await fetch(SRC + f); if (!r.ok) throw new Error(`${f} : ${r.status}`); return r.text(); };

// Noms français des étoiles les plus connues (numéro Hipparcos).
const NOMS = {
  32349: 'Sirius', 30438: 'Canopus', 69673: 'Arcturus', 91262: 'Véga', 24608: 'Capella', 24436: 'Rigel', 37279: 'Procyon',
  27989: 'Bételgeuse', 7588: 'Achernar', 68702: 'Hadar', 97649: 'Altaïr', 21421: 'Aldébaran', 65474: 'Spica', 80763: 'Antarès',
  37826: 'Pollux', 113368: 'Fomalhaut', 102098: 'Deneb', 49669: 'Régulus', 36850: 'Castor', 11767: 'Étoile Polaire',
  25336: 'Bellatrix', 25930: 'Mintaka', 26311: 'Alnilam', 26727: 'Alnitak', 27366: 'Saïph', 54061: 'Dubhe', 53910: 'Mérak',
  58001: 'Phecda', 59774: 'Megrez', 62956: 'Alioth', 65378: 'Mizar', 67301: 'Alkaïd', 3179: 'Schédar', 746: 'Caph',
  677: 'Alphératz', 9884: 'Hamal', 14576: 'Algol', 15863: 'Mirfak', 46390: 'Alphard', 57632: 'Dénébola', 72607: 'Kochab',
  86032: 'Rasalhague', 100453: 'Sadr', 113963: 'Markab', 1067: 'Algénib', 60718: 'Acrux', 71683: 'Rigil Kentaurus',
  33579: 'Adhara', 34444: 'Wezen', 109268: 'Alnaïr', 90185: 'Kaus Australis', 85927: 'Shaula',
};
const r2 = v => Math.round(v * 100) / 100;

const [stars, lines, cons, bounds, lic] = await Promise.all(['data/stars.6.json', 'data/constellations.lines.json', 'data/constellations.json',
  'data/constellations.bounds.json', 'LICENSE'].map(get));
// Étoiles : [ascension droite, déclinaison, magnitude, indice de couleur B−V] à la suite ; noms par position dans la liste.
const st = JSON.parse(stars).features.filter(f => f.properties.mag <= MAG).sort((a, b) => a.properties.mag - b.properties.mag);
const flat = [], noms = {};
st.forEach((f, i) => {
  const [ra, dec] = f.geometry.coordinates;
  flat.push(r2((ra + 360) % 360), r2(dec), r2(f.properties.mag), r2(+f.properties.bv || 0.6));
  if (NOMS[f.id]) noms[i] = NOMS[f.id];
});
// Tracés : une liste de polylignes [ra, dec, ra, dec…] ; trId : constellation de chaque polyligne.
const lf = JSON.parse(lines).features, trId = [];
const tr = lf.flatMap(f => f.geometry.coordinates.map(l => { trId.push(f.id); return l.flatMap(([ra, dec]) => [r2((ra + 360) % 360), r2(dec)]); }));
// Noms : [nom français, ra, dec] au centre de la constellation.
const cf = JSON.parse(cons).features;
const nc = cf.map(f => [f.properties.fr, r2((f.geometry.coordinates[0] + 360) % 360), r2(f.geometry.coordinates[1])]);
// Constellations : [rangs du nom dans cons, symbole du zodiaque ou '', rangs des tracés dans lines]. Le Serpent a deux
// parties (Tête et Queue) : deux noms et deux zones, une seule constellation.
const ZOD = { Ari: '♈', Tau: '♉', Gem: '♊', Cnc: '♋', Leo: '♌', Vir: '♍', Lib: '♎', Sco: '♏', Sgr: '♐', Cap: '♑', Aqr: '♒', Psc: '♓' };
const ids = [...new Set(cf.map(f => f.id))];
const rangs = (liste, id) => liste.flatMap((x, i) => x === id ? [i] : []);
const zones = ids.map(id => [rangs(cf.map(f => f.id), id), ZOD[id] || '', rangs(trId, id)]);
if (zones.length !== 88 || zones.some(([, , l]) => !l.length) || zones.filter(z => z[1]).length !== 12) throw new Error('Constellations incomplètes');

// Limites officielles de l'UAI : elles suivent les méridiens et les parallèles de l'équinoxe B1875. Ramenées à cet équinoxe,
// elles tombent sur des secondes de temps et des minutes d'arc entières, et les bords sud suffisent : la constellation d'un
// point est celle du premier bord sud rencontré en descendant vers le pôle sud ; aucun bord : l'Octant, qui entoure ce pôle.
const RAD = Math.PI / 180, T = -1.25, SEC = RAD / 3600;
const ZETA = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) * SEC, ZED = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) * SEC;
const THETA = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) * SEC;
// J2000 (degrés) → B1875 [secondes de temps, minutes d'arc].
const b1875 = ([ra, dec]) => {
  const a = ra * RAD + ZETA, d = dec * RAD, c = Math.cos(d) * Math.cos(a), s = Math.sin(d);
  const x = Math.cos(THETA) * c - Math.sin(THETA) * s, y = Math.cos(d) * Math.sin(a), z = Math.sin(THETA) * c + Math.cos(THETA) * s;
  return [(((Math.atan2(y, x) + ZED) / RAD + 360) % 360) * 240, Math.asin(z) / RAD * 60];
};
const JOUR = 86400, bords = [];
for (const f of JSON.parse(bounds).features) {
  if (f.geometry.type !== 'Polygon' || f.geometry.coordinates.length !== 1) throw new Error(`Limites inattendues : ${f.id}`);
  const pts = f.geometry.coordinates[0].map(b1875).map(([h, d]) => {
    // Limite Céphée – Petite Ourse, à 88° de 23 h à 8 h : la source y ajoute trois points hors du parallèle.
    if (d > 87.5 * 60 && d < 88.01 * 60) return [Math.round(h) % JOUR, 88 * 60];
    if (Math.abs(h - Math.round(h)) > 0.2 || Math.abs(d - Math.round(d)) > 0.02) throw new Error(`Sommet hors grille : ${f.id} ${h} ${d}`);
    return [Math.round(h) % JOUR, Math.round(d)];
  });
  const ecart = (a, b) => ((b - a + 1.5 * JOUR) % JOUR) - JOUR / 2;
  const seg = pts.slice(1).map((q, i) => ({ h: pts[i][0], dh: ecart(pts[i][0], q[0]), d: pts[i][1], dd: q[1] - pts[i][1] }));
  if (seg.some(s => s.dh && s.dd)) throw new Error(`Limite oblique : ${f.id}`);
  const plats = seg.filter(s => s.dh);
  // Bord sud : un nombre impair de limites au-dessus de lui jusqu'au pôle nord (pair pour la Petite Ourse, qui l'entoure).
  const couvre = (s, h) => { const de = s.dh > 0 ? s.h : s.h + s.dh; return ((h - de) % JOUR + JOUR) % JOUR < Math.abs(s.dh); };
  const coupes = [...new Set(plats.flatMap(s => [s.h, (s.h + s.dh + JOUR) % JOUR]).concat(0))].sort((a, b) => a - b);
  coupes.forEach((h1, i) => {
    const h2 = coupes[i + 1] ?? JOUR, ici = plats.filter(s => couvre(s, (h1 + h2) / 2)).map(s => s.d).sort((a, b) => b - a);
    ici.forEach((d, k) => { if ((k % 2 === 0) === (f.id === 'UMi')) bords.push([h1, h2, d, ids.indexOf(f.id)]); });
  });
}
// Morceaux bout à bout réunis, puis du nord au sud : [début, fin, déclinaison, rang dans zones] à la suite.
bords.sort((a, b) => b[2] - a[2] || a[3] - b[3] || a[0] - b[0]);
const limites = bords.reduce((r, b) => {
  const p = r.at(-1);
  if (p && p[1] === b[0] && p[2] === b[2] && p[3] === b[3]) p[1] = b[1]; else r.push([...b]);
  return r;
}, []);

const head = `// Généré par tools/build-ciel.mjs : ne pas modifier à la main.\n// Données : d3-celestial, https://github.com/ofrohn/d3-celestial\n${lic.trim().split('\n').map(l => '// ' + l).join('\n').replace(/ +$/gm, '')}\n`;
writeFileSync(out, `${head}window.CIEL = ${JSON.stringify({ stars: flat, noms, lines: tr, cons: nc, zones, limites: limites.flat() })};\n`);
console.log(`${st.length} étoiles, ${Object.keys(noms).length} noms, ${tr.length} tracés, ${zones.length} constellations, ${limites.length} limites → ${out}`);
