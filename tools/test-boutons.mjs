// Test des boutons : appuie sur les vrais boutons de l'application et vérifie ce qui est enregistré.
// Complète tools/test-parcours.mjs, qui ouvre les pages sans appuyer sur rien.
// node tools/test-boutons.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9337 par défaut]
// Les ponts Android sont simulés (tools/harnais.mjs) : GPS, appareil photo, notifications et fichiers réels se vérifient
// sur un téléphone.
import { ouvrirApp, sleep, HEURE_AUDIT } from './harnais.mjs';

const [port = '8377', debugPort = '9337'] = process.argv.slice(2);
const { js, fermer } = await ouvrirApp({ port, debugPort: Number(debugPort), heure: HEURE_AUDIT });

// Petites commandes utilisables dans chaque essai, exécutées dans le cadre de l'application (__w).
await js(`(() => {
  const w = __w, d = w.document;
  window.T = {
    w, d,
    pause: H.pause, attend: H.attend,
    async va(h) { d.querySelectorAll('.modal').forEach(m => m.remove()); await H.va('#/__'); await H.va(h); await H.attend(H.plein, 'texte de la page ' + h); },
    el: s => T.attend(() => d.querySelector(s), s),
    // Après un appui, un court temps fixe : T.verifie contrôle souvent que rien n'a changé (pas de confirmation, saisie
    // refusée). Ce qui doit changer est attendu par T.attend.
    async appuie(s) { (await T.el(s)).click(); await T.pause(120); },
    // Bouton trouvé par son texte, dans la page ou dans la fenêtre ouverte.
    async appuieTexte(t, zone = 'body') { (await T.attend(() => [...d.querySelectorAll(zone + ' button, ' + zone + ' a')].find(b => b.textContent.trim() === t), 'bouton « ' + t + ' »')).click(); await T.pause(200); },
    async ecrit(s, v) { const e = await T.el(s); e.value = v; e.dispatchEvent(new w.Event('input', { bubbles: true })); e.dispatchEvent(new w.Event('change', { bubbles: true })); },
    async envoie(s) { (await T.el(s)).requestSubmit(); await T.pause(150); },
    lit: k => JSON.parse(w.localStorage.getItem(k)),
    verifie(ok, quoi) { if (!ok) throw new Error(quoi); },
  };
  return 1;
})()`);

// [nom, code exécuté dans la page]. L'import d'une sauvegarde recharge l'application : il reste le dernier.
const ESSAIS = [
  ['Note : créer, modifier, supprimer', `
    await T.va('#/note?id=new'); await T.ecrit('#ntitle', 'Essai bouton'); await T.ecrit('#nbody', 'Texte <b>brut</b>'); await T.appuie('#nsave');
    const n = await T.attend(() => T.lit('notes').find(x => x.title === 'Essai bouton'), 'note enregistrée');
    await T.attend(() => T.w.location.hash === '#/notes', 'retour à la liste des notes');
    T.verifie(!T.d.querySelector('#content .plist b b'), 'le texte de la note est interprété comme du HTML');
    await T.va('#/note?id=' + n.id); await T.ecrit('#ntitle', 'Essai modifié'); await T.attend(() => T.lit('notes').some(x => x.id === n.id && x.title === 'Essai modifié'), 'modification enregistrée');
    await T.appuie('#ndel'); T.verifie(T.lit('notes').some(x => x.id === n.id), 'supprimée sans confirmation');
    await T.appuie('#ndel'); await T.attend(() => !T.lit('notes').some(x => x.id === n.id), 'note supprimée');`],
  ['Tâche : ajouter, cocher, supprimer', `
    await T.va('#/taches'); await T.ecrit('#ttext', 'Tâche essai'); await T.envoie('#tadd');
    const t = await T.attend(() => T.lit('todos').find(x => x.text === 'Tâche essai'), 'tâche ajoutée'); T.verifie(!t.done, 'tâche ajoutée déjà cochée');
    await T.appuie('.todo input[data-id="' + t.id + '"]'); await T.attend(() => T.lit('todos').find(x => x.id === t.id).done, 'coche enregistrée');
    await T.appuie('[data-v="done"]'); await T.appuie('[data-tedit="' + t.id + '"]'); await T.appuie('[data-del="' + t.id + '"]');
    T.verifie(T.lit('todos').some(x => x.id === t.id), 'supprimée sans confirmation');
    await T.appuie('[data-del="' + t.id + '"]'); await T.attend(() => !T.lit('todos').some(x => x.id === t.id), 'tâche supprimée');`],
  ['Point : ajouter, refuser une saisie fausse, supprimer', `
    await T.va('#/points'); const avant = T.lit('points').length;
    await T.ecrit('#pc', 'nimporte quoi'); await T.envoie('#pcoord'); T.verifie(T.lit('points').length === avant, 'coordonnées fausses acceptées');
    await T.ecrit('#pc', '45.5, 3.25'); await T.ecrit('#pcname', 'Point essai'); await T.envoie('#pcoord');
    const p = await T.attend(() => T.lit('points').find(x => x.name === 'Point essai'), 'point enregistré'); T.verifie(p.lat === 45.5 && p.lon === 3.25, 'point mal enregistré');
    await T.appuie('[data-pt="' + p.id + '"]'); await T.appuieTexte('Supprimer', '.modal'); await T.appuie('.modal [data-oui]');
    await T.attend(() => !T.lit('points').some(x => x.id === p.id), 'point supprimé');`],
  ['Position GPS : enregistrer ma position', `
    await T.va('#/points'); await T.attend(() => T.w.eval('lastFix'), 'position GPS'); const avant = T.lit('points').length;
    await T.appuie('#phere'); await T.attend(() => T.lit('points').length > avant, 'position enregistrée'); const p = T.lit('points')[0]; T.verifie(T.lit('points').length === avant + 1 && Math.abs(p.lat - T.w.eval('lastFix').lat) < 1e-9, 'position non enregistrée');
    T.w.localStorage.setItem('points', JSON.stringify(T.lit('points').slice(1)));`],
  ['Trace : démarrer, pause, reprendre, terminer', `
    const vrai = T.w.Track, appels = []; let etat = 'idle';
    T.w.Track = { ...vrai, state: () => etat, start() { etat = 'on'; appels.push('start'); return true; }, pause() { etat = 'pause'; appels.push('pause'); }, resume() { etat = 'on'; appels.push('resume'); }, stop(n) { etat = 'idle'; appels.push('stop:' + n); return 'k1'; } };
    try {
      await T.va('#/trace'); await T.appuie('#tgo'); await T.appuie('#tpause'); await T.attend(() => T.d.querySelector('#tpause')?.textContent === 'Reprendre', 'état en pause');
      await T.appuie('#tpause'); await T.attend(() => T.d.querySelector('#tpause')?.textContent === 'Pause', 'reprise');
      await T.appuie('#tend'); await T.ecrit('#tname', 'Rando essai'); await T.appuie('#tsave');
      await T.attend(() => appels.length > 3, 'quatre ordres envoyés à Android'); T.verifie(appels.join() === 'start,pause,resume,stop:Rando essai', 'ordres envoyés à Android : ' + appels.join());
      await T.attend(() => T.w.location.hash === '#/trace?id=k1', 'ouverture de la trace enregistrée');
    } finally { T.w.Track = vrai; }`],
  ['Stock : ajouter à la main, consommer', `
    await T.va('#/stock'); await T.appuie('#skadd'); T.d.querySelectorAll('.viseur, .modal').forEach(m => m.remove());
    for (let i = 0; i < 4 && !T.d.querySelector('#skform'); i++) await T.appuie('#sknext');
    await T.ecrit('#skn', 'Conserve essai'); await T.ecrit('#skq', '2'); await T.envoie('#skform');
    const l = await T.attend(() => (T.lit('stock') || []).find(x => x.nom === 'Conserve essai'), 'produit enregistré'); T.verifie(+l.qte === 2, 'produit non enregistré');
    await T.va('#/stock'); await T.appuie('[data-produit="' + l.id + '"]'); await T.appuieTexte('En consommer un', '.modal');
    await T.attend(() => T.lit('stock').find(x => x.id === l.id).qte === 1, 'quantité diminuée');`],
  ['Thème : clair, sombre, puis gardé', `
    T.w.eval("store.set('theme', 'light'); applyTheme()"); T.verifie(T.d.documentElement.dataset.theme === 'light', 'clair non appliqué');
    T.w.eval('toggleTheme()'); T.verifie(T.d.documentElement.dataset.theme === 'dark' && T.lit('theme') === 'dark', 'sombre non appliqué ou non gardé');`],
  ['Recherche : résultats, puis ouverture d’une page', `
    await T.va('#/'); await T.ecrit('#q', 'garrot'); const a = await T.el('#results a.result');
    // Dans le cadre de test, un clic sur le lien rechargerait la page : on suit son adresse.
    await H.va(a.getAttribute('href'));
    await T.attend(() => T.d.body.classList.contains('reading') && T.d.querySelector('#content').textContent.trim().length > 200, 'ouverture de la page trouvée');`],
  ['Favori : ajouter, retirer', `
    const favori = () => (T.lit('favs') || []).includes('Water');
    await T.va('#/c/Water'); T.verifie(!favori(), 'déjà en favori avant l’essai');
    await T.appuie('#more'); await T.appuieTexte('Ajouter aux favoris', '.modal'); await T.attend(favori, 'favori enregistré');
    await T.va('#/c/Water'); await T.appuie('#more'); await T.appuieTexte('Retirer des favoris', '.modal'); await T.attend(() => !favori(), 'favori retiré');`],
  ['Retour : bouton de l’application et geste Android', `
    await T.va('#/notes'); let n = 0; const vrai = T.w.history.back; T.w.history.back = () => { n++; };
    try { await T.appuie('#back'); } finally { T.w.history.back = vrai; }
    T.verifie(n === 1, 'le bouton Retour ne revient pas en arrière'); T.verifie(typeof T.w.markBack === 'function', 'markBack() invisible pour Android');`],
  ['Calculatrice', `
    await T.va('#/calculatrice'); for (const k of 'C2+3×4,5='.split('')) await T.appuie('.ckey[data-k="' + k + '"]');
    await H.patiente(() => T.d.querySelector('#cexpr').textContent === '15,5'); T.verifie(T.d.querySelector('#cexpr').textContent === '15,5', '2 + 3 × 4,5 donne ' + T.d.querySelector('#cexpr').textContent);`],
  ['Sauvegarde : exporter, effacer, importer', `
    let copie = ''; const S = T.w.Sauvegarde; S.export = t => { copie = t; }; S.pick = () => T.w.onBackup('import:1');
    S.loaded = () => JSON.stringify({ date: Date.now(), local: JSON.parse(copie) }); S.restoreParts = () => true;
    await T.va('#/sauvegarde'); const notes = T.w.localStorage.getItem('notes'), points = T.w.localStorage.getItem('points');
    await T.appuie('#bkexp'); await T.attend(() => copie, 'copie des données'); T.verifie(JSON.parse(copie).notes === notes, 'notes absentes de la sauvegarde');
    T.w.localStorage.setItem('notes', '[]'); T.w.localStorage.setItem('points', '[]');
    await T.appuie('#bkimp'); await T.appuie('#bkgo'); T.verifie(T.w.localStorage.getItem('notes') === '[]', 'importée sans confirmation');
    const memoire = window.localStorage; T.d.querySelector('#bkgo').click();
    T.verifie(memoire.getItem('notes') === notes && memoire.getItem('points') === points, 'données non retrouvées après import');`],
];

let echecs = 0;
for (const [nom, code] of ESSAIS) {
  let r;
  try { r = await js(`(async () => { const n = __errors.length; try { ${code} } catch (e) { return String(e.message || e); } return __errors.slice(n).join(' ; '); })()`); } catch (e) { r = String(e.message || e); }
  if (r) echecs++;
  console.log(`${r ? 'ÉCHEC' : 'OK   '} ${nom}${r ? ` : ${r}` : ''}`);
}
await Promise.race([fermer(), sleep(3000)]);
console.log(echecs ? `${echecs} essai(s) en échec sur ${ESSAIS.length}` : `${ESSAIS.length} essais réussis`);
process.exit(echecs ? 1 : 0);
