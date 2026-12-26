
import { NEUF, VIEUX, bilan, reseau, enLigne, PKG, adb, sh, run, dors, pid, tue, stop, page, log, videJournal } from './communs.mjs';
const { ok, app, essai, fin } = bilan();
const LANCE = `am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -f 0x10200000 -n ${PKG}/fr.offline.manuelsurvie.MainActivity`;
const ferme = async () => { sh('input keyevent HOME'); await dors(3000); if (!tue()) throw Error('arrêt brutal impossible'); await dors(1500); };
let p;
await essai('état', async () => {
  stop(); sh(LANCE); p = await page(); await p.js(`location.hash='#/notes';1`); await dors(2000); p.fin(); await ferme(); const mort = !pid(); sh(LANCE); p = await page(); await dors(1500);
  ok('fermée par Android puis rouverte : même page', mort && await p.js('location.hash') === '#/notes', [mort, await p.js('location.href')]);
  await p.js('history.back()'); await dors(1200); ok('retour après réouverture', (await p.js('location.href')).startsWith('https:'), await p.js('location.href')); p.fin();
});
await essai('état de l\'ancienne version', async () => {
  sh('pm uninstall ' + PKG); adb('install', '-g', VIEUX); sh(LANCE); p = await page('file:'); await p.js(`localStorage.setItem('welcomed','true');localStorage.setItem('notes','[{"id":"n1","title":"état","body":"é","cat":"","at":1}]');location.hash='#/notes';1`); await dors(9000); p.fin(); await ferme();
  adb('install', '-r', '-g', NEUF); videJournal(); sh(LANCE); p = await page(); await dors(1500);
  ok('état enregistré par l\'ancienne version : ouverture à la nouvelle adresse, données là', p.url.startsWith('https:') && (await p.js('localStorage.notes')).includes('état'), [p.url, log()]); console.log('    page rouverte :', await p.js('location.hash') || 'accueil'); p.fin();
});
await essai('avion', async () => {
  stop(); await reseau(false); sh(LANCE); p = await page(); const erreurs = await p.js(`window.__e=[];addEventListener('error',e=>__e.push(e.message));addEventListener('unhandledrejection',e=>__e.push(String(e.reason)));1`);
  ok('réseau coupé', !enLigne());
  for (const h of ['#/', '#/urgence', '#/c/Medicine', '#/c/m-brulure', '#/medicaments', '#/notes', '#/stock', '#/ciel', '#/boussole', '#/meteo', '#/documents', '#/dictionnaire', '#/traduction', '#/sauvegarde', '#/map']) { await p.js(`location.hash=${JSON.stringify(h)};1`); await dors(1200); const n = await p.js(`document.body.innerText.trim().length`); if (n < 40) app('page ' + h, false, n); }
  app('aucune erreur de script sur 15 pages', await p.js('JSON.stringify(__e)') === '[]', await p.js('JSON.stringify(__e)')); p.fin(); await reseau(true);
});
fin();
