// Médicaments en anglais : node tools/test-medicaments-en.mjs [port du serveur tools/serve.mjs] [port de pilotage de Chrome]
// 1. Toutes les lignes de medicaments.js : substances et dosages traduits par les fonctions de documents.js, mêmes nombres dans
//    le même ordre, même unité, aucun mot français oublié ; formes, voies et conditions toutes traduites, mêmes nombres.
// 2. medicaments-en.js est à jour de content/medicaments-en.json et de medicaments.js.
// 3. Avec un port : recherche par nom français et anglais, affichage dans les deux langues.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { lireScript } from './sources-app.mjs';

const T = JSON.parse(readFileSync(new URL('../content/medicaments-en.json', import.meta.url), 'utf8'));
const w = {};
const code = lireScript('documents.js');
const bloc = code.slice(code.indexOf('function medTrad('), code.indexOf('// Tous les mots cherchés'));
const ctx = { window: w };
runInNewContext(lireScript('medicaments.js') + lireScript('medicaments-en.js'), ctx);
const { substanceTrad, medTrad } = runInNewContext(`const MEDICAMENTS_EN = window.MEDICAMENTS_EN;${bloc};({ substanceTrad, medTrad })`, { window: w });

const echecs = new Set(), relire = new Set(T.aRelire);
const nombres = s => (s.match(/\d+/g) || []).join(' ');
const decimales = s => (s.match(/\d+[.,]\d+/g) || []).join(' ').replace(/,/g, '.');
// Unités courtes, dans l'ordre : identiques sauf les sigles français.
const SIGLES = { UI: 'IU', Ul: 'IU', 'U.I.': 'IU', 'U.l.': 'IU' };
const unites = s => (s.replace(/M\.?\s?U\.?I\.?(?!\w)/g, 'M UI').match(/(?<![\p{L}.])(?:UI|Ul|U\.I\.|U\.l\.|IU|mg|µg|kg|ng|g|ml|mL|MBq|GBq|kBq|mmol|mEq|%|ppm|CH|DH)(?!\p{L})/gu) || []).map(u => SIGLES[u] || u).join(' ');
const accents = /[àâçéèêëîïôùûœ]|\b(?:de|du|des|la|le|les|et|ou|pour|dans|sous|souche|unités|microgrammes?)\b/i;
let lignes = 0, substances = 0;
for (const [, forme, voies, subs, conditions] of w.MEDICAMENTS) {
  lignes++;
  for (const x of subs.split(' ; ').filter(Boolean)) {
    substances++;
    const nom = x.replace(/\s+\d.*$/, ''), [n, d] = substanceTrad(x), dose = x.slice(nom.length);
    if (nombres(dose) !== nombres(d)) echecs.add(`dosage, nombres : ${x} → ${n}${d}`);
    if (decimales(dose) !== decimales(d)) echecs.add(`dosage, décimales : ${x} → ${n}${d}`);
    if (/\d,\d/.test(d)) echecs.add(`virgule décimale : ${x} → ${n}${d}`);
    if (unites(dose) !== unites(d)) echecs.add(`dosage, unités : ${x} → ${n}${d}`);
    if (accents.test(d.replace(/\bDU\b|de-O-/g, ''))) echecs.add(`dosage en français : ${x} → ${n}${d}`);
    if ([...nombres(nom).split(' ')].sort().join() !== [...nombres(n).split(' ')].sort().join()) echecs.add(`nom, nombres : ${nom} → ${n}`);
    if (relire.has(nom) ? n !== nom : accents.test(n.replace(/Calmette-Guérin|Neudörfl/g, ''))) echecs.add(`nom : ${nom} → ${n}`);
    if (!relire.has(nom) && !(nom in T.substances)) echecs.add(`substance ni traduite ni à relire : ${nom}`);
  }
  for (const [genre, textes] of [['formes', [forme]], ['voies', voies.split(', ')], ['conditions', conditions.split(' ; ')]])
    for (const x of textes.filter(Boolean)) {
      if (!(x in T[genre])) echecs.add(`${genre}, sans traduction : ${x}`);
      const en = medTrad(genre, x);
      if (accents.test(en)) echecs.add(`${genre}, en français : ${x} → ${en}`);
      if (nombres(x) !== nombres(en)) echecs.add(`${genre}, nombres : ${x} → ${en}`);
    }
}
for (const g of ['formes', 'voies', 'conditions', 'dosages', 'substances'])
  for (const [k, v] of Object.entries(w.MEDICAMENTS_EN[g])) if (T[g][k] !== v) echecs.add(`medicaments-en.js n'est pas à jour : ${k}`);

const [port, debug] = process.argv.slice(2);
if (port) {
  const { ouvrirApp, HEURE_AUDIT } = await import('./harnais.mjs');
  const lire = `(async () => { const w = __w; const out = {};
    for (const q of ['paracétamol', 'chlorhydrate de lidocaïne', 'lidocaine hydrochloride', 'acetylsalicylic', 'énoxaparine', 'aspirin']) {
      await H.va('#/medicaments');
      const i = w.document.querySelector('#medq'); i.value = q; i.dispatchEvent(new w.Event('input', { bubbles: true }));
      await H.attend(() => w.eval('MEDS') && w.document.querySelector('#meda').textContent, 'base des médicaments');
      i.dispatchEvent(new w.Event('input', { bubbles: true }));
      const m = w.document.querySelectorAll('.medoc'); out[q] = [m.length, m[0] ? m[0].innerText.replace(/\\n+/g, ' | ') : '', w.document.querySelector('#meda').textContent]; }
    // Attente fixe : en français, les traductions ne doivent pas se charger, même après coup.
    await H.pause(300);
    out.en = !!w.MEDICAMENTS_EN; return JSON.stringify(out); })()`;
  for (const langue of ['fr', 'en']) {
    const app = await ouvrirApp({ port, debugPort: debug || 9570, heure: HEURE_AUDIT, langue });
    const r = JSON.parse(await app.js(lire));
    await app.fermer();
    console.log(langue, JSON.stringify(r, null, 1));
    if (r.en !== (langue === 'en')) echecs.add(`${langue} : traductions chargées à tort ou absentes`);
    for (const q of ['paracétamol', 'chlorhydrate de lidocaïne', 'énoxaparine']) if (!r[q][0]) echecs.add(`${langue} : « ${q} » introuvable`);
    if (langue === 'en') for (const q of ['lidocaine hydrochloride', 'acetylsalicylic']) if (!r[q][0]) echecs.add(`en : « ${q} » introuvable`);
  }
}
if (echecs.size) { console.error([...echecs].slice(0, 60).join('\n')); console.error(`${echecs.size} écarts`); process.exit(1); }
console.log(`Médicaments en anglais : ${lignes} lignes, ${substances} substances, mêmes nombres et mêmes unités ; ${relire.size} substances laissées en français.`);
