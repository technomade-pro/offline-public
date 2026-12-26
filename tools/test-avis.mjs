// Avertissement médical (app-lecture.js), en français et en anglais :
// node tools/test-avis.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9346 par défaut, et les trois suivants]
// La fenêtre s'ouvre une fois par lancement, à la première page médicale, jamais sur Urgence ni sur une page ouverte
// depuis elle ; elle se ferme avec son bouton et avec Retour, la page demandée derrière. Son texte est celui des Crédits.
import { readFileSync } from 'node:fs';
import { ouvrirApp, ouvrirChrome, recharger, HEURE_AUDIT } from './harnais.mjs';

const [port = '8377', debugPort = '9346'] = process.argv.slice(2);
const echecs = [];
const net = s => s.replace(/’/g, "'").replace(/\s+/g, ' ').trim();
const TITRE = { fr: 'Avertissement médical', en: 'Medical disclaimer' }, BOUTON = { fr: "J'ai compris", en: 'I understand' };
let controles = 0;

const verifieEn = langue => (vrai, quoi) => { controles++; if (!vrai) echecs.push(`${langue} : ${quoi}`); };

async function pages(langue, debug) {
  const verifie = verifieEn(langue);
  const { cdp, js, fermer } = await ouvrirApp({ port, debugPort: debug, heure: HEURE_AUDIT, langue: langue === 'en' ? 'en' : '' });
  const etat = () => js(`(() => { const d = __w.document, m = d.querySelector('.modal.avis-m'), c = d.querySelector('#content'); return {
    n: d.querySelectorAll('.modal.avis-m').length, titre: m ? m.querySelector('h2').textContent : '', texte: m ? [...m.querySelectorAll('p')].map(p => p.textContent).join(' ') : '',
    bouton: m ? m.querySelector('button').textContent : '', focus: !!m && m.contains(d.activeElement), role: m ? m.getAttribute('role') : '',
    page: d.querySelector('#title').textContent, contenu: c.textContent.trim().length, ligne: !!c.querySelector('.avis-l a'), encadre: !!c.querySelector('.health a'), stocke: JSON.stringify(Object.keys(__w.localStorage).sort()) }; })()`);
  // Page où la fenêtre doit s'ouvrir : attendue, avec son focus. Ailleurs, attente fixe : elle ne doit pas s'ouvrir.
  const va = async (h, fenetre = false) => {
    await js(`(async () => { await H.va(${JSON.stringify(h)}); const d = __w.document;
      if (${fenetre}) await H.patiente(() => { const m = d.querySelector('.modal.avis-m'); return m && m.contains(d.activeElement); }); else await H.pause(400); })()`);
    return etat();
  };
  // Fenêtre retirée, et son entrée d'historique avec elle.
  const FERMEE = `H.patiente(() => !__w.document.querySelector('.modal') && !__w.eval('uiBackPending'))`;
  // Nouveau lancement : les variables en mémoire repartent de zéro.
  const relance = async () => { await va('#/'); await js(`__w.document.querySelectorAll('.modal').forEach(m => m.remove()); __w.eval("avisVu = 0; avisPage = ''; avisAvant = ''"); ${FERMEE}`); };
  const appuie = () => js(`__w.document.querySelector('.modal.avis-m button').click(); H.patiente(() => !__w.document.querySelector('.modal.avis-m') && !__w.eval('uiBackPending'))`);
  const titre = id => js(`__w.eval('TITLE')[${JSON.stringify(id)}]`);

  // Texte : celui des Crédits, sans la phrase sur la relecture pour les médicaments en français.
  const credits = readFileSync(new URL(`../content/${langue}/Credits.md`, import.meta.url), 'utf8').split(`## ${TITRE[langue]}\n`)[1].split('Version {{')[0];
  await relance();
  const avant = await va('#/outils');
  verifie(!avant.n, 'fenêtre sur une page non médicale');
  let e = await va('#/c/m-hemorragie', true);
  verifie(e.n === 1 && e.titre === TITRE[langue] && net(e.bouton) === BOUTON[langue], 'fenêtre absente ou incomplète sur une fiche de Santé');
  verifie(net(e.texte) === net(credits), 'texte différent de celui des Crédits');
  verifie(e.role === 'dialog' && e.focus, 'fenêtre sans rôle ou sans focus');
  verifie(e.page === await titre('m-hemorragie') && e.contenu > 500 && e.ligne, 'fiche absente derrière la fenêtre');
  await appuie(); e = await etat();
  verifie(!e.n && e.page === await titre('m-hemorragie'), 'bouton : fenêtre encore là ou page changée');
  for (const h of ['#/c/m-brulure', '#/c/Medicine', '#/dictionnaire', '#/medicaments']) verifie(!(await va(h)).n, `deuxième fenêtre sur ${h}`);
  // « scroll » (position de lecture) et « backupSig » (sauvegarde automatique) existaient déjà ; rien d'autre ne doit apparaître.
  const nouvelles = JSON.parse((await etat()).stocke).filter(k => !['scroll', 'backupSig'].includes(k) && !JSON.parse(avant.stocke).includes(k));
  verifie(!nouvelles.length, `données enregistrées : ${nouvelles.join(', ')}`);

  // Chaque sorte de page médicale.
  for (const [h, id] of [['#/c/Medicine', 'Medicine'], ['#/c/m-brulure?q=eau', 'm-brulure'], ['#/dictionnaire'], ['#/medicaments']]) {
    await relance(); e = await va(h, true);
    verifie(e.n === 1 && e.ligne && e.contenu, `pas de fenêtre ou de ligne sur ${h}`);
    if (h === '#/medicaments') verifie(/relues par|been reviewed/.test(e.texte) === (langue === 'en'), 'médicaments : phrase sur la relecture');
    if (id) verifie(e.page === await titre(id), `autre page derrière la fenêtre sur ${h}`);
  }

  // Médicaments d'abord : en français, la version réduite ne remplace pas le texte entier, qui s'ouvre une fois ensuite.
  await relance(); e = await va('#/medicaments', true); await appuie();
  verifie(!(await va('#/outils')).n && !(await va('#/medicaments')).n, 'médicaments : fenêtre rouverte');
  e = await va('#/c/m-brulure', langue === 'fr');
  verifie(langue === 'fr' ? e.n === 1 && net(e.texte) === net(credits) : !e.n, 'fiche de Santé après Médicaments');
  if (e.n) await appuie();
  verifie(!(await va('#/c/m-hemorragie')).n && !(await va('#/medicaments')).n, 'fenêtre rouverte après le texte entier');

  // Urgence, puis tout ce qui s'ouvre depuis elle.
  await relance(); e = await va('#/urgence');
  verifie(!e.n && e.encadre, 'Urgence : fenêtre affichée ou encadré absent');
  const gestes = await js(`__w.eval('URG_GESTES').map(g => g[1])`);
  verifie(gestes.length > 3, 'gestes non lus');
  for (const h of gestes) { await relance(); await va('#/urgence'); verifie(!(await va(h)).n, `fenêtre sur ${h} ouvert depuis Urgence`); }
  // Hors d'Urgence ensuite : la fenêtre s'affiche.
  await va('#/'); verifie((await va('#/c/m-avc')).n === 1 || (await va('#/c/m-brulure')).n === 1, "pas de fenêtre après être sorti d'Urgence");
  // Urgence ouverte (raccourci Android) pendant que la fenêtre est là : elle s'efface.
  verifie(!(await va('#/urgence')).n, 'fenêtre restée par-dessus Urgence');

  // Petit écran, grands caractères : bouton entier à l'écran.
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 480, deviceScaleFactor: 1, mobile: true });
  await js(`H.attend(() => __w.innerHeight === 480, 'petit écran')`);
  await relance(); await va('#/c/m-brulure', true);
  // Taille du texte d'Android à 200 % : seules les lettres grandissent.
  await js(`{ const l = [...__w.document.querySelectorAll('.modal.avis-m :is(h2, p, button)')].map(x => [x, parseFloat(__w.getComputedStyle(x).fontSize)]); l.forEach(([x, n]) => { x.style.fontSize = n * 2 + 'px'; }); } 1`);
 
  const b = await js(`(() => { const r = __w.document.querySelector('.modal.avis-m button').getBoundingClientRect(), x = __w.document.querySelector('.avis-t'); return { haut: r.top, bas: r.bottom, h: __w.innerHeight, zone: x.clientHeight, defile: x.scrollHeight > x.clientHeight }; })()`);
  verifie(b.haut >= 0 && b.bas <= b.h && b.zone > 60, `petit écran : bouton ou texte hors de vue ${JSON.stringify(b)}`);
  const err = await js('__errors.slice()');
  verifie(!err.length, `erreurs JavaScript : ${err.join(' ; ')}`);
  await fermer();
}

// Retour : vrai historique du navigateur, donc application ouverte directement, sans le cadre du harnais.
async function retours(langue, debug) {
  const verifie = verifieEn(langue);
  const vrai = await ouvrirChrome(debug);
  // Prête quand les vérifications du démarrage (checkAutonomie, app.js) sont passées : elles peuvent ouvrir une fenêtre.
  await recharger(vrai, `http://localhost:${port}/`, `typeof store === 'object'`);
  await vrai.js(`localStorage.setItem('welcomed', 'true'); localStorage.setItem('langue', '"${langue}"'); 1`);
  for (const h of ['#/c/Medicine', '#/c/m-brulure', '#/dictionnaire', '#/medicaments']) {
    await recharger(vrai, `http://localhost:${port}/#/outils`, 'autoChecked');
    const lu = () => vrai.js(`({ n: document.querySelectorAll('.modal.avis-m').length, h: location.hash, page: document.querySelector('#title').textContent })`);
    // Avec un geste simulé : sans lui, Chrome saute parfois la page d'avant au Retour, même sans fenêtre.
    await vrai.cdp('Runtime.evaluate', { userGesture: true, awaitPromise: true, expression: `document.querySelectorAll('.modal').forEach(m => m.remove()); H.va('#/niveau')` });
    await vrai.cdp('Runtime.evaluate', { userGesture: true, awaitPromise: true, expression: `H.va(${JSON.stringify(h)}).then(() => H.patiente(() => document.querySelector('.modal.avis-m')))` });
    const a = await lu();
    // Après chaque Retour, un temps fixe : la page ne doit pas reculer une fois de plus, ni la fenêtre revenir.
    await vrai.js(`history.back(); H.patiente(() => !document.querySelector('.modal.avis-m')).then(() => H.pause(300))`);
    const b = await lu();
    verifie(a.n === 1 && !b.n && b.h === h && b.page === a.page, `Retour sur ${h} : ${JSON.stringify([a, b])}`);
    await vrai.js(`history.back(); H.patiente(() => H.vue() === '#/niveau').then(() => H.pause(300))`);
    const c = await lu();
    verifie(c.h === '#/niveau' && !c.n, `deuxième Retour sur ${h} : ${JSON.stringify(c)}`);
  }
  await vrai.fermer();
}

// Quatre Chrome à la fois, sur quatre ports de pilotage qui se suivent.
const p = Number(debugPort);
await Promise.all([pages('fr', p), pages('en', p + 1), retours('fr', p + 2), retours('en', p + 3)]);
if (controles < 50) echecs.push(`trop peu de contrôles (${controles})`);
console.log(`${controles} contrôles`);
console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : 'OK');
process.exit(echecs.length ? 1 : 0);
