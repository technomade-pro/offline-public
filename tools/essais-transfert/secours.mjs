import { tue, bilan, remet, PKG, adb, sh, run, dors, attends, stop, start, page, log, videJournal } from './communs.mjs';
const { ok, essai, fin } = bilan();
let p;
await essai('secours', async () => {
  remet(); run('mkdir no_backup/transfert-donnees.tmp'); start(); p = await page();
  ok('transfert impossible : Offline s\'ouvre à l\'ancienne adresse avec les données', p.url.startsWith('file:') && (await p.js('localStorage.notes')).includes('Code du portail'), p.url);
  await p.js(`localStorage.setItem('notes','"écrit pendant le secours"')`); await dors(9000); p.fin(); stop(); run('rmdir no_backup/transfert-donnees.tmp'); videJournal(); start(); p = await page();
  ok('ouverture suivante : transfert fait, modification du secours comprise', p.url.startsWith('https:') && await p.js('localStorage.notes') === '"écrit pendant le secours"', [p.url, log()]); p.fin();
});
await essai('coupure juste après', async () => {
  // Arrêt aussitôt la page ouverte : la WebView n'a peut-être rien écrit sur le disque.
  for (let i = 0; i < 5; i++) { remet(); sh(`am start -n ${PKG}/fr.offline.manuelsurvie.MainActivity`); await attends(() => log().some(l => l.startsWith('adresse')), 'fin'); if (!tue()) throw Error('arrêt brutal impossible'); await dors(1500); stop(); videJournal(); start(); p = await page(); const n = await p.js(`JSON.stringify([localStorage.length,(localStorage.notes||'').includes('Code du portail'),localStorage.demi==='a\\ud83d b\\udc00'])`); ok(`arrêt juste après le transfert, n° ${i + 1}`, p.url.startsWith('https:') && /true,true/.test(n), n); console.log('   ', n, log().join(' | ')); p.fin(); }
});
await essai('urgence', async () => {
  remet(); start(`--es hash '#/urgence'`); p = await page(); await dors(1500); ok('raccourci Urgence pendant le transfert', await p.js('location.hash') === '#/urgence', await p.js('location.href')); p.fin(); stop();
  start(`--es hash '#/urgence'`); p = await page(); await dors(800); ok('raccourci Urgence ensuite', await p.js('location.hash') === '#/urgence'); p.fin(); stop();
});
await essai('navigation', async () => {
  start(); p = await page(); const u = p.url;
  for (const x of ['https://example.com/', 'https://appassets.androidplatform.net/assets/www/content.js', 'https://appassets.androidplatform.net/assets/www/transfert.html', 'file:///android_asset/www/index.html', 'http://appassets.androidplatform.net/assets/www/index.html', 'content://fr.offline.proto.provider/x', 'https://appassets.androidplatform.net.evil.test/assets/www/index.html'])
    { await p.js(`{const a=document.createElement('a');a.href=${JSON.stringify(x)};document.body.append(a);a.click();}1`).catch(() => 0); await dors(900); let l; try { l = await Promise.race([p.js('location.href'), dors(4000)]); } catch { } ok('adresse refusée : ' + x, l && l.split('#')[0] === u.split('#')[0], l); if (!l || l.split('#')[0] !== u.split('#')[0]) { p.fin(); stop(); start(); p = await page(); } }
  ok('lecture directe d\'un fichier du téléphone refusée', await p.js(`fetch('file:///data/data/${PKG}/shared_prefs/transfert.xml').then(()=>'LU',()=>'refusé')`) === 'refusé');
  const mic = await Promise.race([p.js(`navigator.mediaDevices.getUserMedia({audio:true}).then(()=>'ACCORDÉ',e=>e.name)`), dors(9000)]); ok('micro refusé, comme avant', /^(NotAllowed|PermissionDenied)Error$/.test(mic), mic);
  p.fin();
});
fin();
