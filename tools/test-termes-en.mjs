// Termes médicaux en anglais : node tools/test-termes-en.mjs [port du serveur tools/serve.mjs] [port de pilotage de Chrome]
// 1. termes-medicaux-en.js suit termes-medicaux.js terme par terme, avec autant de définitions ; toutes les étiquettes ont leur traduction.
// 2. Avec un port : en français rien n'est chargé ni changé ; en anglais, recherche par le mot français et par l'équivalent, et
//    fichier absent au démarrage, chargé seulement par le dictionnaire.
import { lireScript } from './sources-app.mjs';

const w = {};
new Function('window', lireScript('termes-medicaux.js') + lireScript('termes-medicaux-en.js'))(w);
const { TERMES, TERMES_EN: E } = w, echecs = [];
if (E.termes.length !== TERMES.length) echecs.push(`${TERMES.length} termes, ${E.termes.length} traductions : relancer node tools/termes-en.mjs construire`);
let faits = 0;
E.termes.forEach((x, i) => {
  if (!x) return;
  faits++;
  if (x.length !== TERMES[i][2].length + 1) echecs.push(`${TERMES[i][0]} : nombre de définitions`);
  if (/<\/?[a-z]|[>|]|\s{2}|^\s|\s$/.test(x.join('\n').replace(/\n/g, '~'))) echecs.push(`${TERMES[i][0]} : caractère ou espace en trop`);
});
const [port, debug] = process.argv.slice(2);
if (port) {
  const { ouvrirApp, HEURE_AUDIT } = await import('./harnais.mjs');
  const lire = `(async () => { const w = __w, out = { avant: !!w.TERMES || !!w.TERMES_EN };
    w.location.hash = '#/dictionnaire'; await new Promise(r => setTimeout(r, 400));
    const med = w.document.querySelector('[data-dl="med"]'); if (med) med.click();
    for (let k = 0; k < 60 && !w.TERMES; k++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 800));
    for (const q of ['conjonctivite', 'conjunctivitis', 'éclampsique', 'shingles']) {
      const i = w.document.querySelector('#dcq'); i.value = q; i.dispatchEvent(new w.Event('input', { bubbles: true }));
      const m = w.document.querySelectorAll('.medoc'); out[q] = [m.length, m[0] ? m[0].innerText.replace(/\\n+/g, ' | ') : '']; }
    out.source = w.document.querySelector('.attrib').textContent; out.en = !!w.TERMES_EN; return JSON.stringify(out); })()`;
  for (const langue of ['fr', 'en']) {
    const app = await ouvrirApp({ port, debugPort: debug || 9571, heure: HEURE_AUDIT, langue });
    const r = JSON.parse(await app.js(lire));
    await app.fermer();
    console.log(langue, JSON.stringify(r, null, 1));
    if (r.avant) echecs.push(`${langue} : termes chargés avant l'ouverture du dictionnaire`);
    if (r.en !== (langue === 'en')) echecs.push(`${langue} : traductions chargées à tort ou absentes`);
    for (const q of ['conjonctivite', 'éclampsique', ...(langue === 'en' ? ['conjunctivitis', 'shingles'] : [])]) if (!r[q][0]) echecs.push(`${langue} : « ${q} » introuvable`);
  }
}
if (echecs.length) { console.error(echecs.slice(0, 40).join('\n')); process.exit(1); }
console.log(`Termes médicaux en anglais : ${faits} sur ${TERMES.length}, dans le même ordre.`);
