// Outils et pages isolés un par un (Ciel, podomètre, antennes, satellites, sonomètre, luxmètre, niveau, calculatrice, À propos,
// lecture à voix haute), ouverts comme sur le téléphone, avec des ponts Android simulés :
// node tools/test-outils.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9356 par défaut] [un mot : ces essais seuls]
// Valeurs affichées pour des mesures connues, données enregistrées, capteurs et appareil photo coupés en quittant la page ;
// module absent : un message, les données gardées, et le reste d'Offline marche.
import { ouvrirChrome, recharger } from './harnais.mjs';
import { modulesPage } from './sources-app.mjs';

const [port = '8377', debugPort = '9356', SEUL = ''] = process.argv.slice(2);
const PAGE = `http://localhost:${port}/index.html`, MODULES = modulesPage();
const echecs = [];
let controles = 0;
const verifie = (vrai, quoi) => { controles++; if (!vrai) echecs.push(quoi); };

const c = await ouvrirChrome(Number(debugPort)), { cdp, js, fermer } = c;
await cdp('Page.enable');
await cdp('Network.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 375, height: 760, deviceScaleFactor: 1, mobile: true });
// Ponts simulés : chaque appel est noté dans __ap ; les réponses de Mesures.sound et de Cells.read se règlent.
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.__err = []; addEventListener('error', e => { if (e.message) __err.push(e.message); }); addEventListener('unhandledrejection', e => __err.push(String(e.reason)));
  try { if (!localStorage.getItem('welcomed')) { localStorage.setItem('welcomed', 'true'); localStorage.setItem('langue', '"fr"'); } } catch (e) {}
  window.__ap = []; window.__son = 'ok'; window.__pistes = [];
  const note = (n, r) => (...a) => { __ap.push([n, ...a].join(' ')); return typeof r === 'function' ? r(...a) : r; };
  window.Device = { cameraFov: () => 66, keepAwake: note('veille'), torch() {}, hasTorch: () => true, openUrl: note('url') };
  window.Offline = { copy: note('copie'), start: note('gps'), stop() {}, startMotion: note('mouvement'), derniere: () => '48.85,2.35' };
  window.Mesures = { sound: note('son', on => on ? __son : ''), light: note('lux', true), alarm: note('alarme') };
  window.Steps = { start: note('pas'), stop: note('pasStop'), days: () => '{"2026-12-01":4000}' };
  window.Cells = { read: note('antennes', () => window.__cell || '{"perm":true,"cells":[]}') };
  window.Voix = { lire: note('lire'), stop: note('voixStop') };
  window.Maint = { online: () => window.__net !== false };
  navigator.mediaDevices.getUserMedia = async () => { __ap.push('camera'); const s = document.createElement('canvas'); s.width = s.height = 8; s.getContext('2d'); const f = s.captureStream(); __pistes.push(...f.getTracks()); return f; };` });
const PRET = `typeof store === 'object' && document.querySelector('.bottomnav .on')`;
const ouvre = hash => recharger(c, PAGE + hash, PRET);
const va = h => js(`H.va(${JSON.stringify(h)})`);
const texte = (s = '#content') => js(`(document.querySelector(${JSON.stringify(s)})?.textContent || '').replace(/\\s+/g, ' ').trim()`);
const appuie = s => js(`document.querySelector(${JSON.stringify(s)}).click()`);
const appels = () => js(`__ap.splice(0)`);
const lit = k => js(`JSON.parse(localStorage.getItem('${k}') || 'null')`);
const pose = (k, v) => js(`localStorage.setItem('${k}', ${JSON.stringify(JSON.stringify(v))})`);
const ecrit = (s, v, n = 'input') => js(`(() => { const e = document.querySelector('${s}'); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('${n}')); })()`);
const essai = async (nom, f) => { if (SEUL && !nom.includes(SEUL)) return; try { await f(); } catch (e) { verifie(false, `${nom} : ${e.message}`); } const e = await js('__err.splice(0)').catch(() => []); verifie(!e.length, `${nom}, erreurs : ${e.join(' ; ')}`); };

await essai('calculatrice', async () => {
  await ouvre('#/calculatrice');
  const calcule = async s => { await appuie('[data-k="C"]'); for (const k of s) await appuie(`[data-k="${k}"]`); await appuie('[data-k="="]'); return texte('#cexpr'); };
  for (const [s, r] of [['2+3×4', '14'], ['(1+2)×3', '9'], ['0,1+0,2', '0,3'], ['200×10%', '20'], ['7−9', '-2'], ['1÷4', '0,25'], ['2(', '2(']]) verifie(await calcule(s) === r, `calculatrice, ${s} : ${await texte('#cexpr')} au lieu de ${r}`);
  await calcule('5÷0'); verifie(await texte('#cprev') === 'Erreur' && await texte('#cexpr') === '5÷0', 'calculatrice, division par zéro');
  await calcule('12+3'); await appuie('[data-k="⌫"]'); verifie(await texte('#cexpr') === '1' && await texte('#cprev') === '12+3 =', 'calculatrice, effacer');
  await va('#/outils'); await va('#/calculatrice'); verifie(await texte('#cexpr') === '1', 'calculatrice, calcul perdu en changeant de page');
  await appuie('[data-k="C"]'); verifie(await texte('#cexpr') === '0' && await texte('#cprev') === '', 'calculatrice, C');
});

await essai('sonomètre', async () => {
  await ouvre('#/sonometre');
  verifie((await appels()).includes('son true') && await texte('#sdb') === '—', 'sonomètre, micro non demandé');
  const son = db => js(`window.onSound(${db})`);
  await son(60); await son(60);
  verifie(await texte('#sdb') === '60' && await texte('#sstate') === 'Conversation' && await texte('#smax') === '60 dB' && await texte('#savg') === '60 dB' && await texte('#ssafe') === 'Sans limite', `sonomètre, 60 dB : ${await texte('.son')}`);
  await appuie('#sreset'); verifie(await texte('#smax') === '—' && await texte('#savg') === '—', 'sonomètre, remise à zéro');
  await son(91); verifie(await texte('#smax') === '91 dB' && await texte('#ssafe') === '2 h', `sonomètre, durée à 91 dB : ${await texte('#ssafe')}`);
  await appels(); await appuie('#spause'); verifie((await appels()).join() === 'son false' && await texte('#spause') === 'Reprendre', 'sonomètre, pause');
  await son(120); verifie(await texte('#smax') === '91 dB', 'sonomètre, mesure pendant la pause');
  // Veille : réveille le micro, alarme après deux mesures au-dessus du seuil, puis 5 secondes de silence.
  await appuie('[data-thr="70"]'); verifie(await lit('watchThr') === 70, 'sonomètre, seuil non enregistré');
  await appuie('#wgo'); verifie((await appels()).join() === 'son true,veille true' && await js(`document.querySelector('#spause').disabled`), 'sonomètre, veille');
  await son(75); verifie(!(await appels()).includes('alarme'), 'sonomètre, alarme dès la première mesure'); await son(75); await son(75); await son(75);
  verifie((await appels()).join() === 'alarme' && (await texte('#wlog')).endsWith('75 dB') && await js(`document.querySelectorAll('#wlog .prow').length`) === 1, 'sonomètre, alarme');
  await va('#/outils'); const a = await appels(); verifie(a.includes('son false') && a.includes('veille false') && await js(`window.onSound === null`), `sonomètre, micro non coupé en quittant : ${a}`);
  // Autorisation demandée par Android : refusée, puis accordée ; micro absent.
  await js(`window.__son = 'ask'`); await va('#/sonometre'); await js(`onMicPermission(false)`); verifie(await texte('#sstate') === 'Micro non autorisé', 'sonomètre, refus non dit');
  await js(`window.__son = 'ok'`); await appels(); await js(`onMicPermission(true)`); verifie((await appels()).includes('son true') && await js(`document.querySelector('#sstate').hidden`), 'sonomètre, autorisation accordée');
  await js(`window.onSound(null)`); verifie(await texte('#sstate') === 'Micro indisponible', 'sonomètre, micro indisponible non dit');
});

await essai('luxmètre', async () => {
  await ouvre('#/luxmetre'); verifie((await appels()).includes('lux true'), 'luxmètre, capteur non demandé');
  await js(`window.onLux(12345)`); verifie(await texte('#lux') === '12 000' && await texte('#lstate') === 'Jour, ciel couvert' && await texte('#lmax') === '12 000 lux', `luxmètre : ${await texte()}`);
  await js(`window.onLux(400)`); verifie(await texte('#lux') === '400' && await texte('#lstate') === 'Intérieur éclairé' && (await texte('#lpct')).startsWith('3'), `luxmètre, 400 : ${await texte()}`);
  await appuie('#lreset'); verifie(await texte('#lmax') === '400 lux', 'luxmètre, remise à zéro'); await appels();
  await va('#/outils'); verifie((await appels()).includes('lux false') && await js(`window.onLux === null`), 'luxmètre, capteur non coupé');
  await js(`Mesures.light = () => false`); await va('#/luxmetre'); verifie(await texte('#lstate') === 'Capteur de luminosité indisponible', 'luxmètre, absence non dite');
});

await essai('niveau', async () => {
  await ouvre('#/niveau'); verifie((await appels()).includes('mouvement'), 'niveau, capteurs non demandés');
  const penche = (p, r, u = [0, 0, 1]) => js(`onSensors({ p: ${p}, r: ${r}, u: ${JSON.stringify(u)} })`);
  await penche(0.2, 0.3); verifie(await texte('#tilt') === 'À niveau' && await js(`document.querySelector('#level').classList.contains('flat')`), 'niveau, à plat');
  await va('#/outils'); await va('#/niveau'); await penche(5, 0); verifie(await texte('#tilt') === '5,0°' && await texte('#tiltsub') === 'Pente 9 %' && await texte('#tiltp') === '5,0°' && await texte('#tiltr') === '0,0°', `niveau, 5° : ${await texte()}`);
  const a = 3 * Math.PI / 180; await penche(0, 0, [Math.sin(a), Math.cos(a), 0]);
  verifie(!await js(`document.querySelector('#tube').hidden`) && await texte('#tilt') === '3,0°' && (await texte('#tiltsub')).includes('Sur la tranche'), `niveau, sur la tranche : ${await texte()}`);
  await va('#/outils'); await penche(9, 9); // Plus personne n'écoute : aucune erreur.
});

await essai('podomètre', async () => {
  await ouvre('#/podometre'); verifie((await appels()).includes('pas'), 'podomètre, compteur non demandé');
  const pas = cum => js(`window.onSteps({ has: true, perm: true, cum: ${cum}, total: ${cum} })`);
  await pas(1000); verifie((await texte('#pdays')).includes('4 000 pas · 2,80 km'), `podomètre, jours : ${await texte('#pdays')}`);
  await appuie('#pgo'); await pas(1100); verifie(await texte('#steps') === '100' && await texte('#pdist') === '70 m' && await texte('#pgo') === 'Arrêter', `podomètre, 100 pas : ${await texte()}`);
  // Offline fermé puis rouvert pendant la marche.
  await ouvre('#/podometre'); await pas(3000); verifie(await texte('#steps') === '2 000' && await texte('#pdist') === '1,40 km', 'podomètre, session perdue à la réouverture');
  await ecrit('#plen', '80', 'change'); verifie(await texte('#pdist') === '1,60 km' && (await lit('pedo')).len === 80, 'podomètre, longueur de pas'); await ecrit('#plen', '999', 'change'); verifie((await lit('pedo')).len === 150, 'podomètre, longueur non bornée');
  await appuie('#pgo'); const s = await lit('pedoSess'), p = await lit('pedo');
  verifie(s.length === 1 && s[0].length === 3 && s[0][2] === 2000 && s[0][1] >= s[0][0] && p.run === false && p.n === 2000 && Object.keys(p).sort().join() === 'c0,end,lastList,len,n,run,start', `podomètre, session : ${JSON.stringify([s, p])}`);
  verifie((await texte('#psess')).includes('2 000 pas'), 'podomètre, session non affichée');
  await appels(); await va('#/outils'); verifie((await appels()).includes('pasStop'), 'podomètre, compteur non arrêté');
  await va('#/podometre'); await js(`window.onSteps({ has: false, perm: true })`); verifie(await texte('#perr') === 'Pas de compteur de pas sur ce téléphone', 'podomètre, absence non dite');
  await js(`window.onSteps({ has: true, perm: false })`); verifie(await texte('#perr') === 'Activité physique non autorisée', 'podomètre, refus non dit');
  // Ancienne session (version 1.53 et avant), et date écrite par la page Sauvegarde.
  await pose('pedo', { len: 70, base: 500, start: 1 }); await ouvre('#/podometre'); await pas(900); const v = await lit('pedo'); verifie(await texte('#steps') === '400' && v.c0 === 500 && v.run && !('base' in v), `podomètre, ancienne session : ${JSON.stringify(v)}`);
  verifie(/^\d+ \S+ à \d\d:\d\d$/.test(await js(`pedoWhen(Date.now())`)), 'date de la page Sauvegarde');
});

await essai('antennes', async () => {
  await ouvre('#/outils'); await pose('ant', { at: Date.now(), lat: 48.85, lon: 2.35, list: [[48.86, 2.35, 30, 'Mairie', [['Orange', '4G 5G']]], [48.8501, 2.35, 20, 'Toit <b>', [['Free', '4G']]]] });
  await js(`sessionStorage.clear()`); await ouvre('#/antennes'); verifie(await texte('#cells') === 'Aucune antenne captée', 'antennes, aucune');
  verifie(await js(`[...document.querySelectorAll('#antnear .place b:first-child')].map(b => b.textContent).join()`).then(x => x.startsWith('Toit <b>')), `antennes, liste : ${await texte('#antnear')}`);
  await js(`window.__cell = JSON.stringify({ perm: true, op: 'Orange F', cells: [{ type: '4G', level: 2, reg: false, dbm: -100 }, { type: '4G', level: 3, reg: true, dbm: -90, min: 900, max: 1300, op: 'Orange' }] })`);
  verifie(await js(`H.patiente(() => document.querySelectorAll('#cells .cell').length === 2)`), 'antennes, pas de relevé toutes les 2 secondes');
  verifie(await js(`document.querySelector('#cells .cell').classList.contains('reg')`) && (await texte('#cells .cell')).includes('75 % · -90 dBm · 0,90 à 1,30 km · utilisée') && await js(`document.querySelectorAll('#cells .cell.reg .bars .on').length`) === 3, `antennes, celle utilisée : ${await texte('#cells')}`);
  verifie((await texte('#antprob')).includes('Mairie'), `antennes, site probable : ${await texte('#antprob')}`);
  await appuie('[data-aop="Free"]'); verifie(await lit('antOp') === 'Free' && !(await texte('#antnear')).includes('Mairie'), 'antennes, filtre');
  await js(`window.__cell = '{"perm":false}'`); verifie(await js(`H.patiente(() => document.querySelector('#cells').textContent.includes('Position non autorisée'))`), 'antennes, refus non dit');
  verifie(await js(`typeof cellTimer`) === 'number', 'antennes, minuterie inconnue de stopTools');
  await va('#/outils'); verifie(await js(`cellTimer === null`), 'antennes, relevé non arrêté en quittant');
});

await essai('satellites', async () => {
  await ouvre('#/satellites'); verifie((await appels()).includes('gps'), 'satellites, GPS non demandé');
  await js(`onSensors({ sat: { Galileo: [8, 0, 160], GPS: [10, 6, 320] } })`);
  verifie(await texte('#satn') === '6 / 18' && (await js(`[...document.querySelectorAll('#satbox .prow')].map(x => x.textContent.replace(/\\s+/g, ' ')).join('|')`)).replace(/ (?=\||$)/g, '').includes('GPS · utiliséÉtats-Unissignal moyen 32 dB-Hz6 / 10|'), `satellites : ${await texte('#satbox')}`);
  await js(`onSensors({ perm: false })`); verifie(await texte('#satbox') === 'Position non autorisée', 'satellites, refus non dit');
});

await essai('ciel', async () => {
  // Par un changement de page : Chrome sans fenêtre ne recharge pas une page dont la fausse caméra tourne. Ouverture directe : test-modules.
  await ouvre('#/outils'); await va('#/ciel'); verifie(await js(`H.patiente(() => document.querySelector('#ciel').classList.contains('cam'))`) && (await appels()).includes('camera'), 'ciel, image de l\'appareil photo absente');
  verifie(await js(`document.body.className`) === 'skyfull' && (await texte('#ar-hud')).startsWith('180° S30°'), `ciel, visée de départ : ${await texte('#ar-hud')}`);
  const dessine = () => js(`(() => { const v = document.querySelector('#ciel canvas'), d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })()`);
  verifie(await dessine() > 500, 'ciel, rien de dessiné');
  // Le Soleil à midi, visé d'après les formules de la page Soleil et lune, restées à part : le Ciel doit le nommer.
  await ecrit('#ar-t', '720'); verifie(await texte('#ar-tl') === '12:00' && !await js(`document.querySelector('#ar-now').hidden`), 'ciel, heure choisie');
  await js(`(() => { const d = new Date(); d.setHours(12, 0, 0, 0); const [h, az] = sunPos(d, 48.85, 2.35), A = az * Math.PI / 180, e = h * Math.PI / 180;
    const X = [Math.cos(A), -Math.sin(A), 0], Z = [-Math.sin(A) * Math.cos(e), -Math.cos(A) * Math.cos(e), -Math.sin(e)], Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
    window.__m = { lat: 48.85, lon: 2.35, d: 0, m: [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]] }; onSensors(__m); })()`);
  verifie(await js(`H.patiente(() => document.querySelector('#ar-info b')?.textContent === 'Soleil')`), `ciel, Soleil non reconnu : ${await texte('#ar-info')} ${await texte('#ar-hud')}`);
  await appuie('#ar-now'); verifie(await js(`document.querySelector('#ar-now').hidden`), 'ciel, retour à maintenant');
  await js(`onSensors({ ...__m, cal: true })`); verifie(await js(`H.patiente(() => !document.querySelector('#ar-warn').hidden)`), 'ciel, boussole à calibrer non dit');
  await appuie('#ar-lay'); await appuie('[data-cc="etoiles"]'); verifie((await lit('cielCouches')).etoiles === false && await js(`document.querySelector('[data-cc="etoiles"]').getAttribute('aria-pressed')`) === 'false', 'ciel, couche non enregistrée');
  await va('#/outils'); verifie(await js(`__pistes.length > 0 && __pistes.every(p => p.readyState === 'ended')`), 'ciel, appareil photo resté allumé en quittant');
  await va('#/ciel'); await js(`H.patiente(() => document.querySelector('#ciel').classList.contains('cam'))`); await appuie('#ar-cam');
  verifie(await lit('cielCam') === false && await js(`__pistes.every(p => p.readyState === 'ended')`), 'ciel, appareil photo resté allumé après un appui');
  verifie(await js(`document.querySelector('[data-cc="etoiles"]').classList.contains('on')`) === false, 'ciel, couche oubliée');
  // Offline mis de côté : l'appareil photo se coupe, puis revient.
  await appuie('#ar-cam'); await js(`H.patiente(() => __pistes.some(p => p.readyState === 'live'))`);
  await js(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))`); verifie(await js(`__pistes.every(p => p.readyState === 'ended')`), 'ciel, appareil photo resté allumé en arrière-plan');
  await js(`delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))`); verifie(await js(`H.patiente(() => __pistes.some(p => p.readyState === 'live'))`), 'ciel, appareil photo non repris');
  await va('#/outils');
});

await essai('à propos', async () => {
  await ouvre('#/technomade'); await appuie('[data-avis="copier"]'); verifie((await texte('.toast')).includes('Écrivez d’abord') && !(await appels()).some(x => x.startsWith('copie')), 'avis vide : non dit');
  await ecrit('#avist', 'Bonjour <b>\nligne 2'); await appuie('[data-avistype="idee"]'); verifie(JSON.stringify(await lit('avisBrouillon')) === '{"type":"idee","texte":"Bonjour <b>\\nligne 2"}', 'avis, brouillon');
  await ouvre('#/technomade'); verifie(await js(`document.querySelector('#avist').value === 'Bonjour <b>\\nligne 2' && document.querySelector('[data-avistype="idee"]').classList.contains('on')`), 'avis, brouillon perdu à la réouverture');
  await appuie('[data-avis="copier"]'); const co = (await appels()).find(x => x.startsWith('copie')) || ''; verifie(co.startsWith('copie Bonjour <b>\nligne 2\n\nOffline'), `avis copié : ${co}`);
  await js(`onNet(false)`); verifie(await js(`document.querySelector('[data-avis="github"]').disabled`) && (await texte('[data-avis="github"] small')) === 'Internet nécessaire' && await js(`document.querySelector('#avist').value.length`) === 19, 'avis hors ligne');
  await js(`onNet(true)`); await appuie('[data-avis="github"]'); verifie(!(await appels()).some(x => x.startsWith('url')) && (await texte('.modal')).includes('visible par tout le monde'), 'avis public : pas de confirmation');
  await appuie('.modal [data-oui]'); const u = (await appels()).find(x => x.startsWith('url')) || ''; verifie(u.startsWith('url https://github.com/technomade-pro/offline-public/issues/new?title=Id%C3%A9e') && u.includes('ligne%202'), `avis, GitHub : ${u}`);
  await ecrit('#avist', 'é'.repeat(1900)); await appuie('[data-avis="github"]'); verifie((await texte('.modal')).includes('trop long') && !(await appels()).some(x => x.startsWith('url')), 'avis trop long'); await appuie('.modal [data-no]');
  await js(`window.onMailAbsent()`); verifie((await texte('.modal')).includes('Aucune application e-mail') && (await texte('.modal')).includes('@'), 'e-mail absent : non dit');
});

const FICHE = '#/c/Guide';
await essai('lecture à voix haute', async () => {
  await ouvre(FICHE); verifie(await js(`document.querySelectorAll('#content .voix-b').length`) > 5, 'voix, boutons absents');
  await appels(); await appuie('#content .voix-b'); const lire = (await appels()).find(x => x.startsWith('lire ')) || 'lire []', l = JSON.parse(lire.slice(5));
  verifie(l.length > 0 && l.every(x => x.l === 'fr' && x.t && x.t.length <= 3901) && await js(`document.querySelector('.voix-b').classList.contains('on')`), `voix, partie lue : ${lire.slice(0, 120)}`);
  await js(`onVoix(${JSON.stringify(l[0].id)}, 'start')`); verifie(await js(`document.querySelectorAll('.voix-on').length`) === 1, 'voix, bloc lu non montré');
  await js(`onVoix(${JSON.stringify(l.at(-1)?.id)}, 'done')`); verifie(await js(`document.querySelectorAll('.voix-on, .voix-b.on').length`) === 0, 'voix, fin non montrée');
  // Menu ⋮ : toute la fiche, puis arrêt ; quitter la page arrête la voix.
  await appuie('#more'); await js(`[...document.querySelectorAll('.modal [data-more]')].find(b => b.textContent.includes('Écouter')).click()`); verifie(JSON.parse((await appels()).find(x => x.startsWith('lire ')).slice(5)).length > l.length, 'voix, fiche entière');
  await appuie('#more'); verifie((await texte('.modal')).includes('Arrêter la lecture'), 'voix, arrêt absent du menu'); await js(`document.querySelector('.modal').remove()`);
  await va('#/outils'); verifie((await appels()).includes('voixStop'), 'voix, lecture non arrêtée en quittant');
  await va(FICHE); await appuie('#content .voix-b'); await js(`onVoix('', 'nolang')`); verifie((await texte('.toast')).includes('Voix française à installer') && await js(`document.querySelectorAll('.voix-b.on').length`) === 0, 'voix absente du téléphone : non dit');
});

// ---------- Modules absents : un message, les données gardées, et tout le reste marche ----------
await essai('modules absents', async () => {
  const garde = { pedo: { len: 70, run: true, c0: 5, start: 9 }, pedoSess: [[1, 2, 3]], avisBrouillon: { type: 'idee', texte: 'À garder' }, cielCouches: { lune: false }, watchThr: 80 };
  await ouvre('#/outils'); for (const [k, v] of Object.entries(garde)) await pose(k, v);
  await cdp('Network.setBlockedURLs', { urls: MODULES.map(f => `*/${f}`) });
  for (const [f, pages] of [['app-calculatrice.js', ['calculatrice']], ['app-capteurs.js', ['sonometre', 'luxmetre', 'niveau']], ['app-podometre.js', ['podometre']], ['app-signaux.js', ['antennes', 'satellites']], ['app-ciel.js', ['ciel']], ['technomade.js', ['technomade']]]) {
    if (!MODULES.includes(f)) continue;
    for (const p of pages) { await ouvre('#/' + p); verifie(await texte('#title') === 'Page indisponible' && (await texte()).includes('rouvrez-le'), `${f} absent, ${p} : pas de message`); await js(`onSensors({ p: 1, r: 1, sat: { GPS: [3, 2, 90] } }); onNet(false); onNet(true)`); await va('#/outils'); }
  }
  if (MODULES.includes('app-podometre.js')) { await va('#/podometre'); verifie((await texte()).includes('sessions restent enregistrés'), 'podomètre absent : rien sur les données'); }
  await va(FICHE); verifie((await texte()).length > 2000, 'fiche illisible sans les modules');
  await appuie('#more'); verifie((await texte('.modal')).includes('Partager') && (!MODULES.includes('voix.js') || !(await texte('.modal')).includes('Écouter') && await js(`!document.querySelector('.voix-b')`)), 'menu de la fiche sans les modules'); await js(`document.querySelector('.modal').remove()`);
  await va('#/boussole'); await js(`onSensors({ h: 90, d: 0, lat: 48.85, lon: 2.35, t: Date.now(), sat: { GPS: [3, 2, 90] } })`); verifie(await texte('#hdg') === '90°' && await texte('#satn') === '2 / 3', 'boussole en panne sans les modules');
  for (const p of ['#/lampe', '#/sifflet', '#/foudre', '#/eau', '#/soleil', '#/urgence', '#/']) { await va(p); verifie(await js(`document.querySelector('#content').textContent.trim().length + document.querySelector('#toc').textContent.trim().length > 0`) && await texte('#title') !== 'Page indisponible', `${p} en panne sans les modules`); }
  for (const [k, v] of Object.entries(garde)) verifie(JSON.stringify(await lit(k)) === JSON.stringify(v), `${k} modifié sans les modules`);
  await cdp('Network.setBlockedURLs', { urls: [] });
});

await fermer();
if (!SEUL && controles < 100) echecs.push(`${controles} contrôles seulement : test à adapter`);
console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : `OK : ${controles} contrôles`);
process.exit(echecs.length ? 1 : 0);
