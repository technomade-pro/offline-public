// Bouton « ? » : chaque page qui en a un ouvre le mode d'emploi à la bonne partie, en français et en anglais.
// node tools/test-aide.mjs [port de tools/serve.mjs, 8377 par défaut] [en]
import { ouvrirApp, sleep, HEURE_CAPTURES } from './harnais.mjs';

const args = process.argv.slice(2), langue = args.includes('en') ? 'en' : '';
const { js, fermer } = await ouvrirApp({ port: args.find(a => /^\d+$/.test(a)) || '8377', debugPort: Number(process.env.CDP_PORT) || 9345, heure: HEURE_CAPTURES, langue });
await js("__w.document.querySelector('.boot-skip')?.click(); __w.document.getElementById('boot')?.remove(); 1");
const pages = await js('__w.eval("Object.entries(HELP)")');
// Titres français du mode d'emploi, dans l'ordre : la partie attendue est celle de même rang.
const fr = await js(`(async () => { const x = await (await __w.fetch('content-fr.js')).text(); const w = { CONTENT: {} }; new Function('window', x)(w);
  return w.CONTENT.Guide.split('\\n').filter(l => /^#{1,3} /.test(l)).map(l => l.replace(/^#+ /, '').trim()); })()`);
// Déjà sans partie dans le mode d'emploi français : le bouton l'ouvre à la dernière position lue.
const SANS_PARTIE = ['/pims', '/notifications', '/annonces', '/historique'];
const echecs = [];
let sans = 0;
for (const [path, titre] of pages) {
  await js(`__w.document.querySelectorAll('.modal').forEach(m => m.remove()); H.va('#/c/Guide?s=' + encodeURIComponent(${JSON.stringify(titre)}))`);
  const rang = fr.findIndex(x => x.replace(/\s+/g, ' ') === titre.replace(/\s+/g, ' '));
  const r = await js(`(async () => { const d = __w.document, norm = s => s.replace(/\\s+/g, ' ').trim();
    const hs = [...d.querySelectorAll('#content h1, #content h2, #content h3')].filter(h => !h.matches('.print-only'));
    const h = hs[${rang}], bon = () => { const y = h ? h.getBoundingClientRect().top : -1; return y >= -2 && y < 160; };
    if (h) await H.patiente(bon);
    return { bon: bon(), n: hs.length, vu: h ? norm(h.firstChild.textContent) : '', voulu: __w.eval('t')(${JSON.stringify(titre)}) }; })()`);
  if (rang < 0 && SANS_PARTIE.includes(path)) sans++;
  else if (rang < 0) echecs.push(`${path} : pas de partie « ${titre} » en français`);
  else if (r.n !== fr.length) echecs.push(`${path} : ${r.n} titres affichés, ${fr.length} attendus`);
  else if (!r.bon) echecs.push(`${path} : la partie « ${r.vu} » n'est pas en haut de l'écran`);
  if (process.argv.includes('--liste')) console.log(`${path} → ${r.vu}${r.vu === r.voulu ? '' : ` (outil : ${r.voulu})`}`);
}
// Attente fixe : une erreur tardive de la dernière page doit pouvoir arriver.
await sleep(350);
const err = await js('__errors.length');
await fermer();
if (err) echecs.push(`${err} erreur(s) JavaScript`);
if (echecs.length || !pages.length) { console.error(`${echecs.length} écart(s) :\n${echecs.map(e => `- ${e}`).join('\n')}`); process.exit(1); }
console.log(`Boutons « ? »${langue ? ' en anglais' : ''} : ${pages.length - sans} pages ouvrent leur partie, ${sans} n'en ont pas (${SANS_PARTIE.join(', ')}).`);
