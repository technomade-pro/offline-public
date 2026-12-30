// Harnais commun aux outils de test (captures.mjs, test-parcours.mjs, compare-captures.mjs) :
// Chrome sans fenêtre, piloté par le protocole DevTools, sans dépendance.
// ouvrirApp() charge l'application servie par tools/serve.mjs dans un cadre plein écran, avec les ponts Android simulés
// et les vraies réponses enregistrées des services (début de tools/test-demarrage.js), plus des données d'exemple.
import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- Attentes ----------
// Un test attend ce dont il a besoin, jamais une durée devinée : sur une machine chargée, la page n'est pas encore prête.
// Au bout de LIMITE, l'attente échoue, et le test avec elle. Après trois échecs, la panne est générale : les attentes
// suivantes durent 3 s au plus, pour que le test finisse et dise tout ce qui manque.
// ATTENTE (ms) raccourcit la limite quand on provoque des pannes.
const LIMITE = Number(process.env.ATTENTE) || 30e3, LIMITE_PANNE = 3e3;
let epuisees = 0;
// Attend que f() (asynchrone, depuis Node) soit vraie. Une erreur pendant un changement de page compte comme « pas encore ».
export async function attendre(f, quoi) {
  const limite = epuisees < 3 ? LIMITE : LIMITE_PANNE, fin = performance.now() + limite;
  let erreur = '';
  do {
    try { const v = await f(); if (v) return v; erreur = ''; } catch (e) { erreur = ` (${String(e.message || e).split('\n')[0]})`; }
    await sleep(100);
  } while (performance.now() < fin);
  epuisees++;
  throw new Error(`Attendu en vain pendant ${limite / 1000} s : ${quoi}${erreur}`);
}
// Outils posés dans la page (window.H) ; w : fenêtre de l'application, celle du cadre ou la page elle-même.
// H.patiente(f) : attend que f() soit vraie, rend false au bout de la limite ; le test vérifie ensuite et dit ce qui manque.
// H.attend(f, quoi) : pareil, mais s'arrête en erreur.
// H.va(adresse) : change de page et attend que l'application l'ait affichée. Son route() s'exécute pendant « hashchange » ;
//   l'écouteur d'ici, ajouté après le sien, passe donc quand la page est écrite, redirections comprises.
//   Une page peut aussi corriger sa propre adresse (replaceState), sans « hashchange » : c'est retenu à part.
// H.plein() : la page affichée a du texte. H.telecharge(fonction, clé) : lance un téléchargement simulé et attend sa fin.
const OUTILS_PAGE = w => `(() => { const w = ${w}, d = w.document, pause = ms => new Promise(r => setTimeout(r, ms));
  let vue = null, corrigee = null, epuisees = 0;
  w.addEventListener('hashchange', e => { vue = new URL(e.newURL).hash; });
  const remplace = w.history.replaceState;
  w.history.replaceState = function (...a) { remplace.apply(this, a); corrigee = w.location.hash; };
  const H = window.H = { pause,
    async patiente(f) { for (const fin = performance.now() + (epuisees < 3 ? ${LIMITE} : ${LIMITE_PANNE}); performance.now() < fin; await pause(20)) { const v = f(); if (v) return v; } epuisees++; return false; },
    async attend(f, quoi) { const v = await H.patiente(f); if (!v) throw new Error('Attendu en vain : ' + quoi); return v; },
    async va(h) { const avant = w.location.hash; vue = corrigee = null; w.location.hash = h; if (w.location.hash !== avant) await H.attend(() => vue !== null && [vue, corrigee].includes(w.location.hash), 'page ' + h); },
    vue: () => vue,
    plein: () => (d.body.className === 'home' ? d.querySelector('#toc').textContent + d.querySelector('#results').textContent : d.querySelector('#content').textContent).trim().length > 0,
    async telecharge(f, cle) { const libre = () => !w.eval('DATA_BUSY')[cle]; await H.attend(libre, 'fin du téléchargement précédent (' + cle + ')');
      if (w.eval(f + '()') === false) throw new Error(f + '() refusé'); await H.attend(libre, 'fin de ' + f + '()'); } };
  return 1; })()`;
// Page ouverte sans le cadre (vrai historique, vrai rechargement) : va à l'adresse, recharge, attend que pret (expression de
// la page) soit vraie, et pose H. La marque __avant, mise sur l'ancienne page, disparaît avec elle.
export async function recharger(c, url, pret) {
  await c.cdp('Page.navigate', { url });
  await c.js('window.__avant = 1');
  await c.cdp('Page.reload');
  await pagePrete(c, pret);
}
export async function pagePrete(c, pret) {
  await attendre(() => c.js(`!window.__avant && document.readyState === 'complete' && !!(${pret})`), `page prête (${pret})`);
  await c.js(OUTILS_PAGE('window'));
}
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .find(p => { try { readFileSync(p, { flag: 'r' }); return true; } catch { return false; } });

// Chrome encore ouverts, fermés aussi quand le test s'arrête sur une erreur, par process.exit ou par une interruption :
// sans cela, ils restaient ouverts, invisibles, après chaque échec.
const ouverts = new Map();
const effacer = prof => { try { rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* reste dans le dossier temporaire */ } };
process.on('exit', () => { for (const [chrome, prof] of ouverts) { chrome.kill('SIGKILL'); effacer(prof); } });
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));

// Chrome seul : { cdp, js, ws, fermer }.
// webgl : rendu logiciel, nécessaire à la carte.
// telephone : langue du téléphone (navigator.language), en français sauf demande, quelle que soit celle du PC.
export async function ouvrirChrome(debugPort = 9333, webgl = false, telephone = 'fr-FR') {
  const prof = mkdtempSync(path.join(tmpdir(), 'offline-chrome-'));
  const chrome = spawn(CHROME, ['--headless=new', ...(webgl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu']), `--remote-debugging-port=${debugPort}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
  ouverts.set(chrome, prof);
  let list;
  await attendre(async () => { list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json(); return list.some(t => t.type === 'page'); }, `Chrome sur le port ${debugPort}`);
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const cdp = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const js = async expr => {
    const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(((r.result.exceptionDetails.exception || {}).description || JSON.stringify(r.result.exceptionDetails)).slice(0, 400));
    return r.result.result.value;
  };
  await cdp('Emulation.setUserAgentOverride', { userAgent: await js('navigator.userAgent'), acceptLanguage: telephone });
  const fermer = async () => { ws.close(); chrome.kill(); await sleep(500); ouverts.delete(chrome); effacer(prof); };
  return { cdp, js, ws, fermer };
}

// Heure fixe des captures d'audit : les pages qui dépendent de l'heure (horloge, prévisions, « il y a 2 min ») sont
// identiques d'une passe à l'autre. L'horloge part de cette heure et avance normalement.
export const HEURE_AUDIT = '2026-11-10T21:30:00';
// Captures : jour des réponses enregistrées (tools/fixtures), pour que la Veille nationale soit à jour.
export const HEURE_CAPTURES = '2026-11-04T17:00:00';
let NOW = Date.now();
export const day = k => { const d = new Date(NOW + k * 864e5); return d.toISOString().slice(0, 10); };
const figer = base => `(() => { const R = Date, t0 = R.now(), B = ${base}; class D extends R { constructor(...a) { super(...(a.length ? a : [B + R.now() - t0])); } static now() { return B + R.now() - t0; } } D.parse = R.parse; D.UTC = R.UTC; window.Date = D; })();`;

// Données d'exemple d'un utilisateur (notes, tâches, points, plan familial…).
// Positions fictives au centre de Paris, lieu public neutre : ne jamais y mettre une adresse réelle.
export const DEMO = (t = NOW) => { const Date = { now: () => t }; return {
  welcomed: true, appsReminder: '99', autoRefreshAt: Date.now(),
  home: ['#/meteo', '#/boussole', '#/points', '#/carte', '#/pims', '#/notes'],
  syncOk: Object.fromEntries(['gps', 'meteo', 'lieux', 'risques', 'villes', 'taux', 'observatoire', 'maj'].map((k, i) => [k, Date.now() - (i + 1) * 9e5])),
  notes: [{ id: 'n1', title: 'Code du portail', body: '4821', cat: '', at: Date.now() - 864e5 }, { id: 'n2', title: 'Réserve d\x27eau', body: '24 L à la cave, changées en octobre', at: Date.now() - 3 * 864e5 }],
  todos: [{ id: 't1', text: 'Vérifier le kit d\x27urgence', done: false, due: day(2) }, { id: 't2', text: 'Piles pour la radio', done: false }, { id: 't3', text: 'Plein d\x27eau', done: true }],
  events: [{ id: 'e1', date: day(1), time: '18:30', title: 'Réunion de quartier', rem: '60' }],
  points: [{ id: 'p1', name: 'Maison', lat: 48.8566, lon: 2.3522, at: Date.now() - 5 * 864e5 }, { id: 'p2', name: 'Point de rendez-vous', lat: 48.8615, lon: 2.3594, at: Date.now() - 2 * 864e5 }],
  pims: { f_foyer: 'Famille Martin', f_membres: '2 adultes, 2 enfants (8 et 11 ans)', f_rdv: 'Parking de la mairie', f_kit_ou: 'Placard de l\x27entrée', f_med_sang: 'O+', f_med_allergies: 'Pénicilline', f_med_traitements: 'Aucun', f_med_contact: 'Claire Martin, 06 12 34 56 78' },
  pedo: { len: 70, run: false, start: Date.now() - 5400e3, end: Date.now() - 1800e3, n: 5230, c0: 0 },
  pedoSess: [[Date.now() - 5400e3, Date.now() - 1800e3, 5230], [Date.now() - 2 * 864e5, Date.now() - 2 * 864e5 + 3600e3, 3920]],
  fold: { 'res:Alimentation': 1, 'med:Urgences et premiers secours': 1 },
}; };

// Les mêmes données d'exemple, textes en anglais.
const DEMO_EN = { 'Code du portail': 'Gate code', 'Réserve d\'eau': 'Water reserve', '24 L à la cave, changées en octobre': '24 L in the cellar, changed in October',
  'Vérifier le kit d\'urgence': 'Check the emergency kit', 'Piles pour la radio': 'Batteries for the radio', 'Plein d\'eau': 'Fill up with water', 'Réunion de quartier': 'Neighbourhood meeting',
  'Maison': 'Home', 'Point de rendez-vous': 'Meeting point', 'Famille Martin': 'Martin family', '2 adultes, 2 enfants (8 et 11 ans)': '2 adults, 2 children (8 and 11)',
  'Parking de la mairie': 'Town hall car park', 'Placard de l\'entrée': 'Hall cupboard', 'Pénicilline': 'Penicillin', 'Aucun': 'None' };
export const demoAnglais = v => typeof v === 'string' ? DEMO_EN[v] || v : Array.isArray(v) ? v.map(demoAnglais)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, demoAnglais(x)])) : v;

const PONTS_PUBLIEE = `
    Systeme: { preprod: () => false, fdroid: () => false, barres() {} },
    Cartes: (() => {
      const lit = u => { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 ? x.responseText : ''; };
      return { etat: () => JSON.stringify({ libre: 42e9, fichiers: { '75-plan': 15505573, '75-lieux': 125890, '75-adresses': 839159 }, dates: {}, partiels: {}, encours: {} }),
        tuile: (c, z, x, y) => c === 'plan' ? lit('/tuile/75-plan/' + z + '/' + x + '/' + y) : '', zoomMax: () => 15, asset: p => lit('/base64/' + p), entree: () => '',
        toutEtat: () => 'null', toutLance: () => true, toutCommande: () => true, telecharger() {}, annuler() {}, supprimer() {}, verifier() {}, chercher() {}, pleinEcran() {} };
    })(),`;

// Application chargée dans le cadre `__w` de la page : { cdp, js, ws, fermer }.
// publiee : comme la version publiée (Systeme.preprod() faux : outils en test cachés, pas de « (beta) »), avec une carte du
// Plan installée pour Paris. Ses tuiles viennent du dossier CARTES donné à tools/serve.mjs ; sans lui, la carte reste vide.
// langue : 'en' ou 'fr' pour un choix fait dans les Réglages ; sans elle, réglage automatique, d'après telephone.
// heure : chaîne ISO locale (par exemple HEURE_AUDIT) pour figer l'horloge, ou null pour l'heure réelle.
export async function ouvrirApp({ port = '8377', demo, debugPort = 9333, heure = null, publiee = false, langue = '', telephone = 'fr-FR' } = {}) {
  NOW = heure ? Date.parse(heure) : Date.now();
  demo = demo || DEMO();
  if (langue) demo = { ...demo, langue };
  const c = await ouvrirChrome(debugPort, publiee, telephone);
  const { cdp, js } = c;
  // Le domaine Page doit être actif pour que le script soit injecté au chargement.
  if (heure) { await cdp('Page.enable'); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: figer(NOW) }); }
  await cdp('Emulation.setDeviceMetricsOverride', { width: 375, height: 760, deviceScaleFactor: 2, mobile: true });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await cdp('Page.navigate', { url: `http://localhost:${port}/` });
  await attendre(() => js(`location.port === '${port}' && document.readyState === 'complete' && typeof store === 'object'`), 'première ouverture de l\'application');
  await js(`localStorage.clear(); ${Object.entries(demo).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(JSON.stringify(v))});`).join('')} 1`);
  let setup = readFileSync(path.join(root, 'tools/test-demarrage.js'), 'utf8');
  setup = setup.slice(0, setup.indexOf('  const q = s => w.document.querySelector(s);'))
    .replace("Pharmacie du Centre||24/7\\n';", "Pharmacie du Centre||24/7\\nnode|48.8587|2.3555|||||supermarket||Carrefour City|Carrefour|\"Mo-Sa 08:00-21:00\"\\nnode|48.8556|2.3536|||||bakery||Boulangerie du Marché||\\nnode|48.8577|2.3535|||defibrillator||||Mairie||\\nnode|48.8514|2.3476|fire_station||||||Centre de secours||\\nnode|48.8615|2.3564|police||||||Commissariat central||\\nnode|48.8415|2.3694|hospital||||||Hôpital central||\\n';")
    .replace("f.style.cssText = 'width:375px;height:812px;border:0';", "f.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:2147483000';")
    // Horloge figée aussi dans le cadre : document.open() y remet le Date d'origine, d'où l'injection dans le HTML écrit.
    .replace('`<head><base href=', heure ? '`<head><script>' + figer(NOW) + '</script><base href=' : '`<head><base href=')
    .replace('Rappels: { set() {} },', `Rappels: { set() {} },${publiee ? PONTS_PUBLIEE : ''}
    Sauvegarde: { folder: () => 'Documents/Offline', last: () => Date.now() - 600e3, export() {}, pick() {}, chooseFolder() {}, auto() {} },
    Impression: { print() {} },`)
    .replace("Steps: { start() { setTimeout(() => w.onSteps && w.onSteps({ has: true, perm: true, total: 1000 }), 50); }, stop() {} },",
      "Steps: { start() { setTimeout(() => w.onSteps && w.onSteps({ has: true, perm: true, total: 9000, cum: 9000 }), 50); }, stop() {}, days: () => JSON.stringify({ [new Date().toISOString().slice(0,10)]: 6420, '" + day(-1) + "': 9870, '" + day(-2) + "': 4310 }) },");
  // Dans ce cadre écrit par document.write, history.back() quitterait le document (et les ponts simulés) : le retour
  // devient un simple événement popstate, ce que voit l'app quand elle referme une fenêtre.
  await js(`document.querySelector('.modal')?.remove(); document.body.style.margin = 0; ${setup} window.__w = w; window.__errors = errors;
    w.history.back = () => setTimeout(() => w.dispatchEvent(new w.PopStateEvent('popstate', { state: null })), 0); return 'ok'; })()`);
  // Les vérifications du démarrage (checkAutonomie, app.js) partent d'une minuterie : attendues, puis un temps pour ce
  // qu'elles lancent (écran de démarrage, actualisation).
  await js(OUTILS_PAGE('__w'));
  await js(`H.attend(() => __w.eval('autoChecked'), 'fin du démarrage de l\\'application')`);
  await sleep(700);
  return c;
}
