
import { NEUF, VIEUX, bilan, remet, etape, PKG, adb, sh, run, dors, stop, start, page, log, videJournal } from './communs.mjs';
const { ok, essai, fin } = bilan();
const NOTE = 'Code du portail'; let p;
await essai('lecture vide passagère', async () => {
  remet(); run('echo 2 > no_backup/essai-vide'); start(); p = await page();
  ok('2 lectures vides puis une bonne : transfert fait', p.url.startsWith('https:') && (await p.js('localStorage.notes')).includes(NOTE) && log().filter(l => l.startsWith('vide')).length === 2, [p.url, log()]); p.fin();
});
await essai('lecture toujours vide', async () => {
  remet(); run('echo 99 > no_backup/essai-vide'); start(); p = await page();
  ok('toujours vide : reste à l\'ancienne adresse, données là, pas de fin', p.url.startsWith('file:') && (await p.js('localStorage.notes')).includes(NOTE) && etape() !== 'fini', [p.url, etape(), log()]); p.fin(); stop();
  run('rm no_backup/essai-vide'); videJournal(); start(); p = await page(); ok('ouverture suivante : transfert fait', p.url.startsWith('https:') && (await p.js('localStorage.notes')).includes(NOTE), log()); p.fin();
});
await essai('lecture vide, première installation', async () => {
  // Dates d'installation et de mise à jour égales : seule la trace dans les fichiers peut avertir.
  sh('pm uninstall ' + PKG); adb('install', '-g', NEUF); remet(); run('echo 99 > no_backup/essai-vide'); start(); p = await page();
  ok('dates égales mais trace sur le disque : reste à l\'ancienne adresse', p.url.startsWith('file:') && etape() !== 'fini', [p.url, etape(), log()]); p.fin();
  sh('pm uninstall ' + PKG); adb('install', '-g', NEUF); videJournal(); start(); p = await page(); ok('vraie installation neuve : nouvelle adresse aussitôt', p.url.startsWith('https:') && etape() === 'fini' && !log().some(l => l.startsWith('vide')), [p.url, etape(), log()]); p.fin(); stop();
});
await essai('stockage presque plein', async () => {
  // Emulateur jetable seulement. Il reste environ 30 Mo : moins que les trois copies et la marge.
  remet(); const libre = +sh('df -k /data/user/0 | tail -1').split(/\s+/)[3]; const plein = `fallocate -l ${(libre - 30000) * 1024} /data/local/tmp/plein`; if (/exceeded|denied/.test(sh(plein + ' 2>&1'))) sh('su 0 ' + plein); // quota de l'utilisateur shell sur Android 8
  const reste = +sh('df -k /data/user/0 | tail -1').split(/\s+/)[3];
  try { ok('stockage bien rempli', reste < 40000, reste); start(); p = await page(); ok(`plein (${Math.round(reste / 1000)} Mo) : ancienne adresse, données là`, p.url.startsWith('file:') && (await p.js('localStorage.notes')).includes(NOTE) && etape() !== 'ecrit', [p.url, etape(), log()]); ok('pas de copie à moitié laissée', !run('ls no_backup').includes('donnees'), run('ls no_backup')); p.fin(); } finally { stop(); sh('rm -f /data/local/tmp/plein || su 0 rm -f /data/local/tmp/plein'); }
  videJournal(); start(); p = await page(); ok('place revenue : transfert fait', p.url.startsWith('https:') && (await p.js('localStorage.notes')).includes(NOTE), log()); p.fin(); stop();
});
await essai('retour à l\'ancienne version', async () => {
  start(); p = await page(); await p.js(`localStorage.setItem('morseText','"NOUVEAU"')`); await dors(9000); p.fin(); stop();
  adb('install', '-r', '-d', '-g', VIEUX); start(); p = await page('file:'); const m = await p.js('localStorage.morseText'); ok('ancienne version : données du jour du transfert', m === '"SOS NOËL"' && (await p.js('localStorage.notes')).includes(NOTE), m); await p.js(`localStorage.setItem('morseText','"ANCIEN"')`); await dors(9000); p.fin(); stop();
  adb('install', '-r', '-g', NEUF); start(); p = await page(); const n = await p.js('localStorage.morseText'); ok('nouvelle version remise : ses données, intactes', p.url.startsWith('https:') && n === '"NOUVEAU"', [p.url, n]); console.log('    saisie faite dans l\'ancienne version après le retour : non reprise, comme prévu'); p.fin();
});
fin();
