// Fiches de survie en anglais (content/en) comparées au français (content/fr) : rien d'ajouté, d'oublié ni de changé.
// node tools/test-fiches-en.mjs
// Par fiche : mêmes titres (nombre et niveau), cases, images, liens, ancres, gras, et mêmes nombres avec leur unité, ligne par ligne.
// Un écart voulu est listé dans ECARTS avec sa raison ; un écart listé qui n'existe plus est aussi signalé.
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const dossier = l => new URL(`../content/${l}/`, import.meta.url);
const lire = (l, f) => readFileSync(new URL(f, dossier(l)), 'utf8').replace(/\r/g, '');
// Pas encore traduit : reste en français dans l'app.
const A_FAIRE = [];
// Écarts admis : { fiche: { ligne: raison } }.
const ECARTS = {
  'Apps.md': { 153: '48 dernières heures = last 48 hours' },
  'Crises.md': { 140: 'moins de 40 ans = under 40' },
  'Desert.md': { 99: 'une dizaine de kilomètres = about 10 kilometres' },
  'DirectionFinding.md': { 35: '1 heure, 2 heures sur le cadran = 1 and 2 o’clock' },
  'Credits.md': { 92: 'le 15 (SAMU) seulement en français' },
  'Guide.md': { 186: 'le 15 (SAMU) seulement en français', 127: 'jusqu’à 2 heures avant = within 2 hours, at least 2 dry hours', 535: '3 dernières minutes, 60 derniers mètres = last 3 minutes, last 60 metres', 589: '60 derniers mètres = last 60 metres', 636: 'encore 8 h = for 8 more h' },
  'ManMadeHazards.md': { 121: '5 centimètres de plus = 5 more centimetres' },
  'Medicine.md': { 364: '1 h 30 = 1.5 heure' },
  'Power.md': { 32: 'années 2000 = 2000s' },
  'Signaling.md': { 108: '60 éclats = flashes 60 times' },
  'Tropical.md': { 41: 'une cinquantaine de mètres = about 50 metres' },
};

// Unités françaises et anglaises ramenées au même nom.
const UNITES = [
  ['mm', 'millimètres?|millimetres?|mm'], ['cm', 'centimètres?|centimetres?|cm'], ['km/h', 'km\\/h|kilomètres?[- ](?:par|à l[’\'])[- ]?heure|kilometres? per hour'], ['km', 'kilomètres?|kilometres?|km'],
  ['m²', 'mètres? carrés?|square metres?|m²'], ['m³', 'mètres? cubes?|cubic metres?|m³'], ['ml', 'millilitres?|ml'], ['mg', 'milligrammes?|milligrams?|mg'], ['kg', 'kilogrammes?|kilograms?|kilos?|kg'],
  ['min', 'minutes?|min'], ['m', 'mètres?|metres?|m'], ['l', 'litres?|l'], ['g', 'grammes?|grams?|g'],
  ['s', 'secondes?|seconds?|s'], ['h', 'heures?|hours?|h'], ['j', 'jours?|days?'], ['sem', 'semaines?|weeks?'], ['mois', 'mois|months?'], ['an', 'ans?|années?|years?'],
  ['°C', '°C'], ['°', 'degrés?|degrees?|°'], ['%', '%'], ['gouttes', 'gouttes?|drops?'], ['comprimés', 'comprimés?|tablets?'], ['fois', 'fois|times'],
  ['kcal', 'kcal|calories?'], ['V', 'volts?|V'], ['W', 'watts?|W'], ['A', 'ampères?|amps?|amperes?|A'], ['Hz', 'Hz'], ['MHz', 'MHz'],
].map(([n, r]) => [n, new RegExp(`^[- ]?(?:${r})(?![\\p{L}\\p{N}])`, 'u')]);
// Nombres d'une ligne, avec l'unité qui suit : « 3 600 mètres » et « 3,600 metres » donnent « 3600 m ».
function mesures(ligne, langue) {
  let s = ligne.replace(/\]\([^)]*\)|<a name[^>]*>|https?:\S+/g, '').replace(/[\u00a0\u202f]/g, ' ');
  s = langue === 'fr'
    ? s.replace(/(?<=\d) (?=\d{3}(?!\d))/g, '').replace(/(?<=\d),(?=\d)/g, '.').replace(/(\d+) h (\d{2})(?!\d)/g, '$1:$2')
    : s.replace(/(?<=\d),(?=\d{3}(?!\d))/g, '').replace(/(?<=\d) (?=\d{3}(?!\d))/g, '').replace(/(\d+):00(?!\d)/g, '$1 h');
  return [...s.matchAll(/\d+(?:\.\d+)?/g)].map(m => {
    const suite = s.slice(m.index + m[0].length), u = UNITES.find(([, r]) => r.test(suite));
    return u ? `${m[0]} ${u[0]}` : m[0];
  }).sort();
}
const tous = (s, r) => [...s.matchAll(r)].map(m => m[1] ?? m[0]);
const releve = s => ({
  lignes: [s.trimEnd().split('\n').length],
  titres: tous(s, /^(#{1,6}) /gm), cases: tous(s, /^\s*[*-] \[[ xX]\]/gm).map(() => 1),
  images: tous(s, /!\[[^\]]*\]\(([^)]*)\)/g).map(n => n.replace(/^guide-en-/, 'guide-')), liens: tous(s, /(?<!!)\[[^\]]*\]\(([^)]*)\)/g), adresses: tous(s, /https?:\/\/[^\s)>\]]+/g),
  ancres: tous(s, /<a name="([^"]+)"/g), gras: [tous(s, /\*\*/g).length], puces: [tous(s, /^\s*(?:[*-]|\d+\.) /gm).length], avis: [tous(s, /^>/gm).length], tableaux: tous(s, /^\|.*$/gm).map(l => l.split('|').length),
});
// Mots français courants : une phrase restée en français.
const RESTE = /(?<![\p{L}])(?:vous|votre|vos|les|des|dans|avec|pour|une|est|sont|cette|mais)(?![\p{L}])/giu;

const echecs = [];
let fiches = 0, nombres = 0, admis = 0;
const attendues = readdirSync(dossier('fr')).filter(f => f.endsWith('.md') && !f.includes('_Conflict') && !A_FAIRE.includes(f));
for (const f of readdirSync(dossier('en'))) if (!attendues.includes(f)) echecs.push(`${f} : fiche anglaise sans fiche française`);
for (const f of attendues) {
  if (!existsSync(new URL(f, dossier('en')))) { echecs.push(`${f} : pas de version anglaise`); continue; }
  fiches++;
  const fr = lire('fr', f), en = lire('en', f), a = releve(fr), b = releve(en);
  for (const k of Object.keys(a)) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) echecs.push(`${f} : ${k} différents (${a[k].length > 1 ? a[k].length : a[k]} en français, ${b[k].length > 1 ? b[k].length : b[k]} en anglais)`);
  const lf = fr.split('\n'), le = en.split('\n'), vus = new Set();
  lf.forEach((l, i) => {
    const x = mesures(l, 'fr'), y = mesures(le[i] || '', 'en');
    nombres += x.length;
    if (JSON.stringify(x) === JSON.stringify(y)) return;
    if (ECARTS[f]?.[i + 1]) { vus.add(String(i + 1)); admis++; return; }
    const seul = (p, q) => { const r = [...q]; return p.filter(v => { const j = r.indexOf(v); if (j < 0) return true; r.splice(j, 1); return false; }); };
    echecs.push(`${f}:${i + 1} : nombres différents, français [${seul(x, y).join(' ; ')}], anglais [${seul(y, x).join(' ; ')}]`);
  });
  for (const n of Object.keys(ECARTS[f] || {})) if (!vus.has(n)) echecs.push(`${f}:${n} : écart admis qui n'existe plus`);
  le.forEach((l, i) => {
    const mots = l.replace(/\]\([^)]*\)|https?:\S+|[«“"][^»”"]*[»”"]/g, '').match(RESTE) || [];
    if (mots.length > 2) echecs.push(`${f}:${i + 1} : français restant ? (${mots.join(', ')})`);
  });
  if (/^Version|\{\{VERSION\}\}/m.test(fr) && !/\{\{VERSION\}\}/.test(en)) echecs.push(`${f} : numéro de version perdu`);
}
if (echecs.length) { console.error(`${echecs.length} écart(s) :\n${echecs.map(e => `- ${e}`).join('\n')}`); process.exit(1); }
console.log(`Fiches en anglais : ${fiches} comparées, ${nombres} nombres identiques à ${admis} lignes près (écarts justifiés).`);
