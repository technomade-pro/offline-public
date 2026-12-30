// Cadre commun des essais d'un groupe de pages (test-langues, test-foyer…) : l'application ouverte comme sur le téléphone, avec
// des ponts Android simulés dont chaque appel est noté dans __ap (note('nom', réponse)) ; réglages gardés entre deux ouvertures
// dans sessionStorage. Une erreur de la page fait échouer l'essai en cours.
import { ouvrirChrome, pagePrete, recharger } from './harnais.mjs';

export async function preparer({ port, debugPort, seul = '', ponts = '', mini }) {
  const PAGE = `http://localhost:${port}/index.html`, echecs = [], PRETE = `typeof store === 'object' && document.querySelector('.bottomnav .on')`;
  let controles = 0;
  const verifie = (vrai, quoi) => { controles++; if (!vrai) echecs.push(quoi); return !!vrai; };
  const c = await ouvrirChrome(Number(debugPort)), { cdp, js, fermer } = c;
  await cdp('Page.enable');
  await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 375, height: 760, deviceScaleFactor: 1, mobile: true });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.__err = []; addEventListener('error', e => { if (e.message) __err.push(e.message + ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')'); }); addEventListener('unhandledrejection', e => __err.push(String(e.reason && e.reason.message || e.reason)));
    try { if (!localStorage.getItem('welcomed')) { localStorage.setItem('welcomed', 'true'); localStorage.setItem('langue', '"fr"'); localStorage.setItem('wifiInfo', '1'); } } catch (e) {}
    window.__ap = [];
    const note = (n, r) => (...a) => { __ap.push([n, ...a].join(' ')); return typeof r === 'function' ? r(...a) : r; };
    const regle = (k, d) => { try { const v = sessionStorage.getItem('__' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
    window.Maint = { online: () => regle('net', true) };
    ${ponts}` });
  const o = {
    cdp, js, verifie, echecs,
    ouvre: hash => recharger(c, PAGE + hash, PRETE),
    pret: () => pagePrete(c, PRETE), // après un rechargement fait par la page (window.__avant posé juste avant)
    va: h => js(`H.va(${JSON.stringify(h)})`),
    texte: (s = '#content') => js(`(document.querySelector(${JSON.stringify(s)})?.textContent || '').replace(/\\s+/g, ' ').trim()`),
    la: s => js(`!!document.querySelector(${JSON.stringify(s)})`),
    nombre: s => js(`document.querySelectorAll(${JSON.stringify(s)}).length`),
    appuie: s => js(`document.querySelector(${JSON.stringify(s)}).click()`),
    // Bouton d'après son texte.
    choisit: (s, mot) => js(`[...document.querySelectorAll(${JSON.stringify(s)})].find(b => b.textContent.includes(${JSON.stringify(mot)})).click()`),
    appels: () => js(`__ap.splice(0)`),
    lit: k => js(`JSON.parse(localStorage.getItem(${JSON.stringify(k)}) || 'null')`),
    pose: (k, v) => js(`localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(JSON.stringify(v))})`),
    regle: (k, v) => js(`sessionStorage.setItem('__${k}', ${JSON.stringify(JSON.stringify(v))})`),
    ecrit: (s, v, ...n) => js(`(() => { const e = document.querySelector(${JSON.stringify(s)}); e.value = ${JSON.stringify(v)}; ${JSON.stringify(n.length ? n : ['input'])}.forEach(x => e.dispatchEvent(new Event(x, { bubbles: true }))); })()`),
    attend: f => js(`H.patiente(() => ${f})`),
    bloque: fichiers => cdp('Network.setBlockedURLs', { urls: fichiers.map(f => `*/${f}`) }),
    essai: async (nom, f) => {
      if (seul && !nom.includes(seul)) return;
      // Chaque essai part d'une application vide, seul ou à la suite des autres.
      await js('try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}').catch(() => {});
      try { await f(); } catch (e) { verifie(false, `${nom} : ${e.message}`); }
      const e = await js('__err.splice(0)').catch(() => []);
      verifie(!e.length, `${nom}, erreurs : ${e.join(' ; ')}`);
    },
    fin: async () => {
      await fermer();
      if (!seul && controles < mini) echecs.push(`${controles} contrôles seulement : test à adapter`);
      console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : `OK : ${controles} contrôles`);
      process.exit(echecs.length ? 1 : 0);
    },
  };
  return o;
}
