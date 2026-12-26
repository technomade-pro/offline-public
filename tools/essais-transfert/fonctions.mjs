// Fonctions qui dépendent de l'adresse de la page, essayées d'abord avec le code actuel (« ancien »), puis avec le nouveau
// installé par-dessus : une limite de la vieille WebView apparaît dans les deux et n'est pas imputée au transfert.

import { NEUF, VIEUX, PKG, bilan, casse, ecran, reseau, adb, sh, dors, attends, stop, start, page, log, videJournal } from './communs.mjs';
const { ok, app, essai, fin } = bilan(), ancien = process.argv[2] === 'ancien', ADRESSE = ancien ? 'file:' : 'https:'; let p;
// Interface d'Android : touche l'élément dont le texte ou la description correspond.
const noeud = motif => { sh('uiautomator dump /data/local/tmp/ui.xml'); const v = (a, k) => (a.match(new RegExp(` ${k}="([^"]*)"`)) || [])[1] || ''; return [...sh('cat /data/local/tmp/ui.xml').matchAll(/<node [^>]*>/g)].map(a => a[0]).find(a => motif.test(v(a, 'text')) || motif.test(v(a, 'content-desc'))); };
const touche = async (motif, quoi, ms = 25000) => { const n = await attends(() => noeud(motif), quoi, ms), [a, b, c, d] = n.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).slice(1).map(Number); sh(`input tap ${(a + c) >> 1} ${(b + d) >> 1}`); await dors(1200); };
const ERREURS = `window.__e=[];addEventListener('error',function(e){__e.push(e.message)});addEventListener('unhandledrejection',function(e){__e.push(String(e.reason))});1`;

await essai('ouverture', async () => {
  stop(); if (ancien) { sh('pm uninstall ' + PKG); adb('install', '-g', VIEUX); } else { videJournal(); adb('install', '-r', '-g', NEUF); }
  start(); p = await page(); console.log('   ', await p.js('navigator.userAgent'));
  ok('page ouverte à l\'adresse ' + ADRESSE, p.url.startsWith(ADRESSE), [p.url, ancien ? '' : log()]);
  if (casse()) {
    const e = []; await p.cmd('Runtime.enable'); await p.cmd('Page.enable'); await p.cmd('Page.reload'); await dors(9000);
    for (const j of p.journal) if (j.method === 'Runtime.exceptionThrown') e.push((j.params.exceptionDetails.url || '').split('/').pop() + ':' + (j.params.exceptionDetails.lineNumber + 1) + ' ' + ((j.params.exceptionDetails.exception || {}).description || j.params.exceptionDetails.text).split('\n')[0]);
    console.log('    SCRIPTS REFUSÉS par cette WebView :', e.length, 'erreurs\n     ', e.slice(0, 12).join('\n      '));
  }
  await p.js(`localStorage.setItem('welcomed','true');1`); ecran((ancien ? 'ancien' : 'nouveau') + '-accueil'); await dors(9000); p.fin(); // le temps que la WebView écrive sur le disque
});
if (!casse()) {
  await essai('pages', async () => {
    p = await page(); await p.js(ERREURS); const courtes = [];
    for (const h of ['#/', '#/urgence', '#/c/Medicine', '#/c/m-brulure', '#/medicaments', '#/notes', '#/stock', '#/ciel', '#/boussole', '#/meteo', '#/documents', '#/dictionnaire', '#/traduction', '#/sauvegarde', '#/map']) { await p.js(`location.hash=${JSON.stringify(h)};1`); await dors(1000); if (await p.js(`document.body.innerText.trim().length`) < 40) courtes.push(h); }
    const e = await p.js('JSON.stringify(__e)'); ok('15 pages sans erreur de script', !courtes.length && e === '[]', [courtes, e]); p.fin();
  });
  await essai('carte et traduction', async () => {
    p = await page();
    if (ancien) for (const n of ['75-plan', 'moteur-trad', 'trad-fren']) { await p.js(`Cartes.telecharger('${n}');1`); await attends(() => p.js(`'${n}' in JSON.parse(Cartes.etat()).fichiers`), 'téléchargement ' + n, 150000); }
    else ok('fichiers déjà téléchargés gardés', await p.js(`['75-plan','moteur-trad','trad-fren'].every(n=>n in JSON.parse(Cartes.etat()).fichiers)`), await p.js('Cartes.etat().slice(0,300)'));
    p.fin(); stop(); await reseau(false); start(); p = await page(); await p.js(ERREURS);
    await p.js(`location.hash='#/map?lat=48.8566&lon=2.3522&n=Essai';1`); await attends(() => p.js(`!!carteMap&&carteMap.isStyleLoaded()`), 'style de la carte', 45000).catch(() => 0);
    await p.js(`carteMap&&carteMap.jumpTo({center:[2.3522,48.8566],zoom:13});1`); await dors(1500);
    const n = await attends(() => p.js(`carteMap.areTilesLoaded()&&carteMap.queryRenderedFeatures().length`), 'tuiles', 60000).catch(() => 0); ok(`carte de Paris dessinée sans réseau (${n} éléments)`, n > 500, await p.js('JSON.stringify([!!carteMap,__e])')); ecran((ancien ? 'ancien' : 'nouveau') + '-carte');
    await p.js(`location.hash='#/traduction';1`); await dors(1500); await p.js(`tradDe='fr';tradVers='en';tradTexte="Où est l'hôpital ?";renderTraduction();document.querySelector('#trgo').click();1`);
    const r = await attends(() => p.js(`(function(o){return o&&(o.dataset.temps||/Échec/.test(o.textContent))&&o.textContent})(document.querySelector('#trout'))`), 'traduction', 120000).catch(() => ''); ok(`traduction sans réseau : « ${r} »`, /hospital/i.test(r), await p.js('JSON.stringify([(document.querySelector("#trout")||{}).textContent,__e])'));
    p.fin(); await reseau(true);
  });
  await essai('caméra', async () => {
    p = await page(); const cam = await Promise.race([p.js(`navigator.mediaDevices.getUserMedia({video:true}).then(function(s){var n=s.getVideoTracks().length;s.getTracks().forEach(function(t){t.stop()});return 'vidéo '+n},function(e){return e.name+' '+e.message})`), dors(30000)]); ok('caméra accordée', cam === 'vidéo 1', cam); p.fin();
  });
  await essai('sauvegarde et restauration', async () => {
    const marque = 'SAUVEGARDE é🧭 ' + (ancien ? 'ancien' : 'nouveau'); sh('rm -f /sdcard/Download/offline-sauvegarde*'); stop(); start(); p = await page();
    await p.js(`localStorage.setItem('morseText',JSON.stringify(${JSON.stringify(marque)}));location.hash='#/sauvegarde';1`); await attends(() => p.js(`!!document.querySelector('#bkexp')`), 'page Sauvegarde', 15000); await p.js(`document.querySelector('#bkexp').click();1`);
    await touche(/^(save|enregistrer)$/i, 'bouton Enregistrer d\'Android'); await dors(3000); p.fin();
    p = await page(); await p.js(`localStorage.setItem('morseText','"APRÈS"');location.hash='#/sauvegarde';1`); await attends(() => p.js(`!!document.querySelector('#bkimp')`), 'page Sauvegarde', 15000); await p.js(`document.querySelector('#bkimp').click();1`); await dors(2500);
    // Anciens Android : le sélecteur s'ouvre sur « Récents », où le fichier peut manquer ; il est alors pris dans Téléchargements.
    const F = /^offline-sauvegarde-.*json$/i; if (!await attends(() => noeud(F), 'fichier', 12000).catch(() => 0)) { await touche(/^(show roots|afficher les racines)$/i, 'menu du sélecteur'); await touche(/^(downloads|téléchargements)$/i, 'Téléchargements'); }
    await touche(F, 'fichier dans le sélecteur d\'Android'); await attends(() => p.js(`!!document.querySelector('#bkgo')`), 'résumé de la sauvegarde', 25000);
    await p.js(`document.querySelector('#bkgo').click();1`); await dors(700); await p.js(`(document.querySelector('#bkgo')||{click:function(){}}).click();1`).catch(() => 0); await dors(4000); p.fin(); p = await page();
    const v = await p.js(`JSON.stringify([location.href,localStorage.morseText])`); ok('sauvegarde relue, données revenues', v.includes(marque) && p.url.startsWith(ADRESSE), v); p.fin();
  });
}
fin();
