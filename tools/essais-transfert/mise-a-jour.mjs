import { writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
import { TOUT } from './donnees.mjs';
import { ADB, NEUF, VIEUX, SERIE, TRAVAIL, bilan, remet, enLigne, PKG, adb, sh, run, dors, attends, stop, start, page, vide, log, videJournal } from './communs.mjs';
const { ok, app, fin } = bilan();
videJournal(); sh('settings put global hidden_api_policy 1');
// --- Blocage : installation neuve du prototype
sh('pm uninstall ' + PKG); adb('install', '-g', NEUF); start();
let p = await page();
ok('neuf : page à l\'adresse https', (await p.js('location.href')).startsWith('https://appassets.androidplatform.net/assets/www/index.html'), await p.js('location.href'));
app('scripts et styles chargés', await p.js(`!!window.VERSION&&document.styleSheets.length>0&&[...document.scripts].filter(s=>s.src).length>30&&isSecureContext`));
ok('émulateur relié à Internet (témoin)', enLigne());
ok('réseau toujours bloqué dans la page', (await p.js(`Promise.all(['https://example.com/','http://example.com/','https://appassets.androidplatform.net/ailleurs'].map(u=>fetch(u,{mode:'no-cors'}).then(r=>'PASSE '+u+' '+r.type,e=>'bloqué'))).then(r=>r.join())`)) === 'bloqué,bloqué,bloqué', await p.js(`fetch('https://appassets.androidplatform.net/ailleurs').then(r=>r.status,e=>String(e))`));
ok('pont de transfert absent de l\'application', await p.js('typeof Transfert') === 'undefined');
console.log('  journal :', log().join(' | ')); p.fin(); stop();
// --- Ancienne version remplie
sh('pm uninstall ' + PKG); adb('install', '-g', VIEUX); start(); p = await page('file:');
await p.js(`(()=>{const d=${JSON.stringify(TOUT)};for(const k in d)localStorage.setItem(k,JSON.stringify(d[k]));localStorage.setItem('clé é 🗝️','œuf 🏔️ \\u0000\\u2028');localStorage.setItem('demi','a\\ud83d b\\udc00');localStorage.setItem('vide','');for(let i=0;i<40;i++)localStorage.setItem('wxc_gros'+i,JSON.stringify('é🧭a'.repeat(25000)));return 1})()`);
await dors(12000); let vieux = await vide(p);
// Instantané pris quand l'application n'écrit plus rien, puis arrêt aussitôt.
await attends(async () => { await dors(8000); const v = await vide(p), egal = JSON.stringify([...v]) === JSON.stringify([...vieux]); vieux = v; return egal; }, 'application au repos'); writeFileSync(TRAVAIL + '/vieux.json', JSON.stringify([...vieux]));
console.log(`  ${vieux.size} clés, ${[...vieux].reduce((a, [k, v]) => a + k.length + v.length, 0)} caractères ; rubriques : ${[...vieux.keys()].filter(k => !k.startsWith('wxc_gros')).join(' ')}`);
p.fin(); stop(); await dors(2000);
adb('install', '-r', '-g', NEUF);
writeFileSync(TRAVAIL + '/base.tar', execFileSync(ADB, ['-s', SERIE, 'exec-out', `run-as ${PKG} tar cf - app_webview shared_prefs`], { maxBuffer: 1 << 29 }));
adb('push', TRAVAIL + '/base.tar', '/data/local/tmp/base.tar'); sh('chmod 644 /data/local/tmp/base.tar');
const copie = () => new Map(run('cat no_backup/transfert-donnees').split('\n').slice(0, -1).map(l => JSON.parse(l)));
const memes = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter(k => k !== 'wxc_transfert' && a.get(k) !== b.get(k));
// Clés que l'application change d'elle-même en s'ouvrant : relevées en rouvrant l'ancienne version ? Ici : listées.
const controle = async (nom, adresse = 'https:') => {
  const q = await page(adresse);
  const n = await vide(q), d = memes(vieux, n), c = memes(vieux, copie());
  ok(`${nom} : copie identique clé par clé`, !c.length, c);
  ok(`${nom} : nouvelle adresse, toutes les clés`, [...vieux.keys()].every(k => n.has(k)) || d.length === 0, d);
  if (d.length) console.log('  différences (écrites par l\'application à l\'ouverture ?) :', d.map(k => `${k}: ${String(vieux.get(k)).slice(0, 40)} → ${String(n.get(k)).slice(0, 40)}`).join(' ; '));
  return q;
};
remet(); let t = Date.now(); start(); p = await controle('mise à jour'); console.log('  journal :', log().join(' | '));
ok('après la 1re ouverture : « ecrit »', run('cat shared_prefs/transfert.xml').includes('>ecrit<'));
await p.js(`localStorage.setItem('notes','"modifié après transfert"')`); await dors(12000); p.fin(); stop();
videJournal(); start(); p = await page('https:');
ok('2e ouverture : témoin trouvé, « fini »', run('cat shared_prefs/transfert.xml').includes('>fini<'), log()); ok('2e ouverture : modification gardée', await p.js(`localStorage.notes`) === '"modifié après transfert"'); console.log('  journal :', log().join(' | ')); p.fin(); stop();
videJournal(); start(); p = await page('https:'); ok('3e ouverture : plus de transfert', log().length === 0, log()); p.fin();
// --- Arrêts
for (const e of ['lire-milieu', 'lu', 'ecriture', 'ecrire-milieu', 'verifie', 'ecrit']) {
  remet(); run(`echo ${e} > no_backup/essai-arret`); sh(`am start -n ${PKG}/fr.offline.manuelsurvie.MainActivity`);
  const coupe = await attends(() => log().some(l => l.includes('arrêt demandé')) , 'arrêt ' + e, 60000).catch(() => false);
  await dors(1500); ok(`arrêt « ${e} » atteint`, coupe, log()); stop(); videJournal(); start();
  const q = await controle(`reprise après « ${e} »`); console.log('  journal :', log().join(' | ')); q.fin();
}
stop(); fin();
