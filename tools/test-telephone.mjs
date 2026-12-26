// Langue du téléphone (langue.js, Langue.java) : node tools/test-telephone.mjs [port du serveur, 8377 par défaut] [port de pilotage de Chrome, 9350 par défaut, et les trois suivants]
// Pour un téléphone en fr-FR, fr-CA, en-GB et de-DE : nouvelle installation, mise à jour depuis une version sans réglage,
// choix contraire, retour à Auto. La page, le bouton choisi des Réglages et la langue des notifications doivent s'accorder.
// Langue.java est compilé tel quel avec javac, contre de petites classes Android simulées.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ouvrirChrome, recharger, pagePrete, sleep, root } from './harnais.mjs';

const [port = '8377', debugPort = '9350'] = process.argv.slice(2);
const echecs = [], cas = [];

async function telephone(tel, debug) {
  const v = await ouvrirChrome(debug, false, tel), auto = tel.startsWith('fr') ? 'fr' : 'en', autre = auto === 'fr' ? 'en' : 'fr';
  await v.cdp('Page.enable');
  // Pont Notifs simulé : retient les appels de langue, répond vide au reste.
  await v.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lg = []; window.Notifs = new Proxy({}, { has: () => true, get: (o, k) => k === 'langue' ? c => { __lg.push(c); } : k === 'langueAuto' ? () => { __lg.push('auto'); } : () => '{}' });` });
  // Page affichée, puis une seconde fixe : aucun appel de langue en trop ne doit suivre.
  const PRET = `document.querySelector('[data-la].on')`;
  const charge = async () => { await recharger(v, `http://localhost:${port}/#/reglages`, PRET); await sleep(1000); };
  const lit = async (nom, langue, choix) => {
    const r = await v.js(`({ tel: navigator.language, langue: LANGUE, html: document.documentElement.lang, titre: document.querySelector('#title').textContent, choix: (document.querySelector('[data-la].on') || { dataset: {} }).dataset.la, java: __lg.slice() })`);
    const attendu = { tel, langue, html: langue, titre: langue === 'en' ? 'Settings' : 'Réglages', choix, java: [choix] };
    if (JSON.stringify(r) !== JSON.stringify(attendu)) echecs.push(`${tel}, ${nom} : ${JSON.stringify(r)}`);
    cas.push([tel, nom, r.java, langue]);
  };
  const clic = async k => { await v.js(`window.__avant = 1; document.querySelector('[data-la="${k}"]').click(); 1`); await pagePrete(v, PRET); await sleep(1000); };
  await charge(); await v.js(`localStorage.clear(); localStorage.setItem('welcomed', 'true'); 1`);
  await charge(); await lit('nouvelle installation', auto, 'auto');
  await v.js(`localStorage.setItem('notes', '[{"id":"n1","title":"A","body":"B","cat":"","at":1}]'); localStorage.setItem('theme', '"dark"'); 1`);
  await charge(); await lit('mise à jour', auto, 'auto');
  await clic(autre); await lit('choix contraire', autre, autre);
  await charge(); await lit('choix contraire, relancé', autre, autre);
  await clic('auto'); await lit('retour à Auto', auto, 'auto');
  await v.js(`localStorage.setItem('langue', 'illisible'); 1`);
  await charge(); await lit('réglage illisible', auto, 'auto');
  if (await v.js(`localStorage.getItem('notes')`) !== '[{"id":"n1","title":"A","body":"B","cat":"","at":1}]') echecs.push(`${tel} : notes modifiées`);
  await v.fermer();
}
const p = Number(debugPort);
await Promise.all(['fr-FR', 'fr-CA', 'en-GB', 'de-DE'].map((tel, i) => telephone(tel, p + i)));

// ---------- Langue.java ----------
const dir = mkdtempSync(path.join(tmpdir(), 'offline-langue-'));
const ecrit = (f, s) => { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), s); };
ecrit('android/content/SharedPreferences.java', `package android.content; import java.util.*; public class SharedPreferences { final Map<String, String> m = new HashMap<>();
  public String getString(String k, String d) { return m.getOrDefault(k, d); } public SharedPreferences edit() { return this; } public void apply() { }
  public SharedPreferences putString(String k, String v) { m.put(k, v); return this; } public SharedPreferences remove(String k) { m.remove(k); return this; } }`);
ecrit('android/content/Context.java', 'package android.content; public class Context { public static final int MODE_PRIVATE = 0; final SharedPreferences p = new SharedPreferences(); public SharedPreferences getSharedPreferences(String n, int i) { return p; } }');
ecrit('android/os/LocaleList.java', `package android.os; import java.util.Locale; public class LocaleList { public static Locale[] tel = {}; public static LocaleList getDefault() { return new LocaleList(); }
  public boolean isEmpty() { return tel.length == 0; } public Locale get(int i) { return tel[i]; } }`);
// Arguments : téléphone, puis les appels de la page dans l'ordre. Affiche la langue des notifications.
ecrit('fr/offline/manuelsurvie/Essai.java', `package fr.offline.manuelsurvie; import java.util.Locale; public class Essai { public static void main(String[] a) { for (String cas : a) { String[] x = cas.split(","); android.content.Context c = new android.content.Context();
  android.os.LocaleList.tel = x[0].equals("vide") ? new Locale[0] : new Locale[] { Locale.forLanguageTag(x[0]) };
  for (int i = 1; i < x.length; i++) if (x[i].equals("auto")) Langue.auto(c); else Langue.choisir(c, x[i]);
  System.out.println(Langue.t(c, "fr", "en")); } } }`);
try {
  execFileSync('javac', ['-d', path.join(dir, 'out'), '-sourcepath', dir, path.join(dir, 'fr/offline/manuelsurvie/Essai.java'), path.join(root, 'app/src/main/java/fr/offline/manuelsurvie/Langue.java')]);
  // Avant la première ouverture (aucun appel), choix refusé, langue vide, et une ancienne valeur « fr » remplacée par Auto.
  const java = [...cas.map(([tel, nom, appels, l]) => [`${tel},${appels}`, l, `${tel}, ${nom}`]), ...[['fr-FR', 'fr'], ['fr-CA', 'fr'], ['en-GB', 'en'], ['de-DE', 'en'], ['vide', 'fr'], ['und', 'fr'], ['fr-FR,de', 'fr'], ['de-DE,fr', 'fr'], ['de-DE,fr,auto', 'en'], ['fr-FR,en,auto', 'fr']].map(([x, l]) => [x, l, x])];
  const lu = execFileSync('java', ['-cp', path.join(dir, 'out'), 'fr.offline.manuelsurvie.Essai', ...java.map(x => x[0])], { encoding: 'utf8' }).trim().split('\n');
  java.forEach(([, l, nom], i) => { if (lu[i] !== l) echecs.push(`notifications, ${nom} : ${lu[i]} au lieu de ${l}`); });
  console.log(`Langue.java : ${java.length} cas`);
} catch (e) { echecs.push(`Langue.java non vérifié : ${String(e.message).split('\n').slice(0, 4).join(' ')}`); }
rmSync(dir, { recursive: true, force: true });
if (cas.length !== 24) echecs.push(`cas manquants : ${cas.length} sur 24`);
console.log(`Page : ${cas.length} cas`);
console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : 'OK');
process.exit(echecs.length ? 1 : 0);
