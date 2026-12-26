// Outils communs des essais du transfert, sur un émulateur jetable (voir lancer.sh). Jamais sur un téléphone réel.
import { execFileSync as x } from 'node:child_process'; import { existsSync, writeFileSync } from 'node:fs';
export const PORT = process.env.PORT_EMU || '5580', SERIE = 'emulator-' + PORT, TRAVAIL = process.env.TRAVAIL, NEUF = process.env.APK_NOUVEAU, VIEUX = process.env.APK_ANCIEN, CDP = +PORT + 4000;
export const ADB = (process.env.ANDROID_HOME || process.env.HOME + '/Android/Sdk') + '/platform-tools/adb', PKG = 'fr.offline.proto';
export const adb = (...a) => x(ADB, ['-s', SERIE, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
export const sh = c => { try { return adb('shell', c).trim(); } catch (e) { return String(e.stdout || '').trim(); } };
export const run = c => sh(`run-as ${PKG} sh -c '${c}'`);
export const dors = ms => new Promise(r => setTimeout(r, ms));
export const attends = async (f, quoi, ms = 240000) => { const t = Date.now(); for (;;) { let v; try { v = await f(); } catch { v = null; } if (v) return v; if (Date.now() - t > ms) throw Error('attendu : ' + quoi); await dors(1000); } };
// Android 8 refuse parfois d'effacer son journal pendant qu'il y écrit : essayé jusqu'à 20 fois.
export const videJournal = () => { for (let i = 0; ; i++) try { return adb('logcat', '-c'); } catch (e) { if (i > 19) throw e; x('sleep', ['0.5']); } };
export const pid = () => sh(`pidof ${PKG}`);
// Arrêt brutal, comme par Android. Sur certaines versions, run-as n'a pas le droit d'arrêter l'application : su des images sans Play Store.
export const tue = () => { const p = pid(); if (!p) return false; run('kill -9 ' + p + ' 2>/dev/null'); if (pid() === p) sh('su 0 kill -9 ' + p); return pid() !== p; };
export const stop = () => sh(`am force-stop ${PKG}`);
export const start = (extra = '') => sh(`am start -W -n ${PKG}/fr.offline.manuelsurvie.MainActivity ${extra}`);
// WebView trop ancienne pour le code d'Offline : la page s'ouvre mais ses scripts ne démarrent pas. Le transfert, lui, reste à vérifier.
const CASSE = TRAVAIL + '/scripts-refuses'; export const casse = () => existsSync(CASSE);
export async function page(motif = 'index.html') {
  let vue = 0;
  return attends(async () => {
    const p = pid(); if (!p) return;
    adb('forward', 'tcp:' + CDP, `localabstract:webview_devtools_remote_${p}`);
    const l = await (await fetch(`http://127.0.0.1:${CDP}/json`, { signal: AbortSignal.timeout(15000) })).json();
    const t = l.find(q => q.type === 'page' && q.url.includes(motif) && q.url.includes('/index.html')); if (!t) return;
    const w = new WebSocket(t.webSocketDebuggerUrl); await new Promise((o, k) => { w.onopen = o; w.onerror = k; });
    let n = 0; const m = new Map(), journal = [];
    w.onmessage = e => { const d = JSON.parse(e.data); if (d.id) { m.get(d.id)?.(d); m.delete(d.id); } else journal.push(d); };
    const cmd = (method, params = {}) => new Promise((o, k) => { const id = ++n; m.set(id, o); w.send(JSON.stringify({ id, method, params })); setTimeout(() => k(Error('CDP ' + method)), 180000); });
    // Une promesse est attendue à part : les WebView anciennes refusent awaitPromise pour une valeur simple.
    const js = async e => {
      const rend = r => { const x = r.result && r.result.exceptionDetails; if (x || !r.result) throw Error(x ? x.exception?.description || x.text || 'js' : r.error.message); return r.result.result; };
      const v = rend(await cmd('Runtime.evaluate', { expression: e }));
      return v.subtype === 'promise' ? rend(await cmd('Runtime.awaitPromise', { promiseObjectId: v.objectId, returnByValue: true })).value : v.value;
    };
    const etat = await Promise.race([js(`(document.readyState==='complete'?1:0)+(function(){try{return typeof store==='object'?2:0}catch(e){return 0}})()`).catch(() => 0), dors(8000)]);
    if (etat === 1 && !casse()) { vue ||= Date.now(); if (Date.now() - vue > 25000) writeFileSync(CASSE, t.url); }
    if (etat !== 3 && !(etat === 1 && casse())) { w.close(); return; }
    return { js, cmd, journal, url: t.url, fin: () => w.close(), pages: l.map(q => q.url) };
  }, 'page ' + motif);
}
// Vidage : valeurs en \u pour garder les moitiés d'emoji.
export const vide = p => p.js(`JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])).replace(/[\\ud800-\\udfff]/g,c=>'\\\\u'+c.charCodeAt(0).toString(16))`).then(s => new Map(JSON.parse(s)));
export const log = () => sh('logcat -d -s Transfert:*').split('\n').filter(l => l.includes('Transfert')).map(l => l.replace(/^.*Transfert\s*:?\s*/, ''));

// Bilan : « – » = sans objet parce que les scripts d'Offline ne démarrent pas, avec le code actuel non plus.
export const bilan = () => {
  let ko = 0;
  const ok = (n, v, d = '') => { if (!v) ko++; console.log(v ? '✓' : '✗', n, v ? '' : String(typeof d === 'object' ? JSON.stringify(d) : d).slice(0, 600)); return v; };
  return { ok, app: (n, v, d) => casse() ? console.log('–', n) : ok(n, v, d), fin: () => { console.log(ko ? ko + ' échec(s)' : 'tout est bon'); process.exit(ko ? 1 : 0); },
    essai: async (n, f) => { const t = Date.now(); try { await f(); } catch (e) { ok(n + ' (erreur de l\'essai)', false, e.message); ecran('erreur-' + n.replace(/\W+/g, '-')); } console.log(`  — ${n} : ${Math.round((Date.now() - t) / 1000)} s`); } };
};
export const ecran = n => { try { writeFileSync(`${TRAVAIL}/${n}.png`, x(ADB, ['-s', SERIE, 'exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); } catch { /* image d'aide seulement */ } };
export const remet = () => { stop(); run('rm -rf app_webview shared_prefs no_backup/transfert-* no_backup/essai-*; tar xf /data/local/tmp/base.tar 2>/dev/null; mkdir -p no_backup'); videJournal(); };
export const etape = () => (run('cat shared_prefs/transfert.xml 2>/dev/null').match(/>(\w+)</) || [])[1] || 'aucune';
// Mode avion par la commande d'Android 11 et plus ; avant, Wi-Fi et données mobiles coupés.
export const reseau = async oui => { if (+sh('getprop ro.build.version.sdk') >= 30) sh(`cmd connectivity airplane-mode ${oui ? 'disable' : 'enable'}`); else for (const r of ['wifi', 'data']) sh(`su 0 svc ${r} ${oui ? 'enable' : 'disable'}`); await dors(oui ? 6000 : 3000); };
export const enLigne = () => /1 received|1 packets received/.test(sh('ping -c1 -W5 8.8.8.8')) || /open/.test(sh('toybox nc -w5 1.1.1.1 443 </dev/null && echo open'));
