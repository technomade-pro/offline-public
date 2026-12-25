// ----- Langue de l'affichage : français ou anglais -----
// Chargé avant tous les scripts qui affichent du texte, après langue-en.js (paires français → anglais).
// Le français reste écrit dans le code et sert de clé : t('Réglages') rend « Settings » en anglais, « Réglages » sinon.
// À respecter :
// - on traduit l'affichage, jamais la donnée : clés, identifiants, valeurs enregistrées et comparaisons restent en français ;
// - une phrase entière par appel, avec des repères nommés : t('{n} sur {total}', { n: 2, total: 5 }) ;
// - singulier et pluriel séparés par « | », choisis d'après n : t('{n} résultat|{n} résultats', { n }) ;
// - un mot à deux sens prend un contexte après « § », jamais affiché : t('Police§écriture') ;
// - t() n'échappe rien : une valeur saisie ou reçue passe d'abord par escapeHtml, comme ailleurs ;
// - pas de variable locale nommée t dans un bloc qui appelle t() (tools/test-langue.mjs le vérifie).

// Réglage enregistré par store (app-noyau.js, chargé plus tard) : lu ici dans le même format. Absent = automatique.
const LANGUE_CHOIX = (() => { try { const k = JSON.parse(localStorage.getItem('langue')); return k === 'en' || k === 'fr' ? k : 'auto'; } catch { return 'auto'; } })();
// Automatique : français sur un téléphone en français (toutes régions), anglais pour toute autre langue, français si elle
// est illisible. Même règle dans Langue.java, pour les notifications.
const langueTel = () => { const l = String(navigator.language || '').toLowerCase().split(/[-_]/)[0]; return !/^[a-z]{2,3}$/.test(l) || l === 'fr' || l === 'und' ? 'fr' : 'en'; };
const LANGUE = LANGUE_CHOIX === 'auto' ? langueTel() : LANGUE_CHOIX;
const LANGUES = [['auto', t('Auto')], ['fr', 'Français'], ['en', 'English']];
// Seul endroit pour la forme des dates et des nombres.
const LOCALE = LANGUE === 'en' ? 'en-GB' : 'fr-FR';
const DECIMALE = LANGUE === 'en' ? '.' : ',';
document.documentElement.lang = LANGUE;
// Fiches de survie traduites : { id: titres français, dans l'ordre du texte } (content-en.js). Vide en français.
const TITRES_FR = LANGUE === 'en' ? window.TITRES_FR || {} : {};
// Article d'encyclopédie sans équivalent anglais : MED.art[id].fr (tools/build-content.mjs), affiché en français.
const pageEnAnglais = path => {
  if (LANGUE !== 'en') return false;
  const id = path.replace('/c/', ''), a = window.MED && MED.art[id];
  return a ? !a.fr : PAGES_EN.includes(path) || id in TITRES_FR;
};

// Textes demandés en anglais sans paire dans langue-en.js : affichés en français, relevés par tools/test-langue.mjs.
const textesManquants = new Set();
function t(texte, valeurs) {
  let s = texte;
  if (LANGUE === 'en' && texte) {
    if (Object.prototype.hasOwnProperty.call(TEXTES_EN, texte)) s = TEXTES_EN[texte]; else textesManquants.add(texte);
  }
  if (s === texte && texte) s = texte.split('§')[0];
  if (!valeurs) return s;
  if (valeurs.n != null && s.includes('|')) {
    const [un, plusieurs] = s.split('|');
    // En français, 0 est au singulier (« 0 résultat ») ; en anglais, au pluriel (« 0 results »).
    s = (LANGUE === 'fr' || s === texte ? valeurs.n < 2 : valeurs.n === 1) ? un : plusieurs;
  }
  return s.replace(/\{(\w+)\}/g, (repere, nom) => nom in valeurs ? valeurs[nom] : repere);
}

// Textes fixes de index.html : traduits une fois, avant que les autres scripts remplissent la page.
if (LANGUE === 'en') {
  document.querySelectorAll('body [aria-label], body [placeholder]').forEach(e => ['aria-label', 'placeholder'].forEach(a => {
    if (e.hasAttribute(a)) e.setAttribute(a, t(e.getAttribute(a)));
  }));
  document.querySelectorAll('body .nav-l, body .dash-h b, #reset').forEach(e => { e.textContent = t(e.textContent); });
}

// Changement de langue (Réglages) : la page est rechargée, tout est alors redessiné dans la nouvelle langue.
function setLangue(k) {
  if (k === LANGUE_CHOIX) return;
  if (k === 'auto') localStorage.removeItem('langue'); else store.set('langue', k);
  location.reload();
}
// Langue du téléphone changée pendant qu'Offline est ouvert : la page suit au retour sur l'accueil ou les Réglages, où rien
// n'est en cours de saisie ; ailleurs, au prochain lancement.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || LANGUE_CHOIX !== 'auto' || langueTel() === LANGUE) return;
  if (['', '#/', '#/reglages'].includes(location.hash) && !document.querySelector('.modal') && !$('#q').value) location.reload();
});
