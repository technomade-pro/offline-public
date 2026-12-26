// Sauvegarde d'Android, puis réinstallation et restauration, comme en changeant de téléphone : avant et après le transfert.
import { NEUF, VIEUX, PKG, bilan, adb, sh, run, dors, stop, start, page, remet, etape, log, videJournal } from './communs.mjs';
const { ok, essai, fin } = bilan(), NOTE = 'Code du portail', LOCAL = sh('bmgr list transports').match(/\S*LocalTransport\S*/)?.[0];
sh('bmgr enable true'); console.log('   ', sh('bmgr transport ' + LOCAL));
// Une application arrêtée de force n'est pas sauvegardée : elle est ouverte, puis mise en arrière-plan.
const change = async apk => {
  sh('input keyevent HOME'); await dors(6000); const s = sh('bmgr backupnow ' + PKG); ok('sauvegarde faite', /Package \S+ with result: Success/.test(s), s);
  sh('pm uninstall ' + PKG); adb('install', '-g', apk); const r = sh('bmgr restore ' + PKG); await dors(3000); videJournal();
  console.log('    restauré :', run('ls app_webview shared_prefs 2>/dev/null | wc -l'), 'fichiers, étape', etape(), '|', r.split('\n').pop());
};
await essai('sauvegardé avant le transfert', async () => {
  sh('pm uninstall ' + PKG); adb('install', '-g', VIEUX); remet(); start(); (await page('file:')).fin(); await change(NEUF); start(); const p = await page();
  ok('nouveau téléphone : données là, nouvelle adresse', p.url.startsWith('https:') && ((await p.js('localStorage.notes')) || '').includes(NOTE), [p.url, etape(), log()]); p.fin(); stop();
});
await essai('sauvegardé juste après le transfert', async () => {
  remet(); start(); let p = await page(); p.fin(); await change(NEUF); start(); p = await page();
  ok('nouveau téléphone : données là', ((await p.js('localStorage.notes')) || '').includes(NOTE), [p.url, etape(), log()]); console.log('   ', p.url.split(':')[0], log().join(' | ')); p.fin(); stop();
});
await essai('sauvegardé après la fin du transfert', async () => {
  remet(); start(); let p = await page(); await dors(9000); p.fin(); stop(); start(); p = await page(); await p.js(`localStorage.setItem('notes','"écrit après le transfert"')`); await dors(9000); p.fin(); await change(NEUF); start(); p = await page();
  ok('nouveau téléphone : dernières données là', p.url.startsWith('https:') && await p.js('localStorage.notes') === '"écrit après le transfert"', [p.url, await p.js('localStorage.notes'), etape(), log()]); p.fin(); stop();
});
fin();
