// ----- Alertes officielles en anglais (Risques, Veille nationale) -----
// En français, ces fonctions rendent l'affichage d'origine, sans rien ajouter.
// En anglais, dans l'ordre :
// 1. valeur connue (alertes-en.js) : l'anglais, avec le français à côté ; jamais le moteur automatique ;
// 2. texte libre : le français, puis la traduction du moteur de l'outil Traduction (trad.js), calculée sur le téléphone si
//    ses fichiers sont installés, sinon un bouton pour les télécharger ; rien ne part sans appui.
//    Les consignes et usages de VigiEau n'y passent jamais (alFixe) ;
// 3. traduction douteuse (alGarde), erreur ou lenteur : le français seul.
// La donnée enregistrée reste en français. Tout texte reçu ou traduit passe par escapeHtml ou textContent.
const alCle = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'").replace(/œ/gi, 'oe').replace(/¤/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').toLowerCase()
  .replace(/\s+/g, ' ').replace(/^[\s\-–.;]+|[\s\-–.;*]+$/g, '');
let alIndex = null;
// Traduction d'une valeur connue, ou '' : rien n'est deviné.
function alConnu(groupe, fr) {
  if (!alIndex) alIndex = Object.fromEntries(Object.entries(ALERTES_EN).map(([g, o]) => [g, new Map(Object.entries(o).map(([k, v]) => [alCle(k), v]))]));
  const k = alCle(fr);
  if (!k) return '';
  const v = alIndex[groupe].get(k);
  if (!v && groupe === 'usages') return eauIndex && eauIndex.usages.get(k) || '';
  if (!v && groupe === 'consignes') return eauConsigne(fr);
  if (v || groupe !== 'motifs') return v || '';
  return motifCompose(k);
}
// ---------- Restrictions d'eau (eau-en.js) ----------
// La table est grosse : chargée en anglais seulement, la première fois que la page Eau s'ouvre ; suite() redessine la page.
let eauIndex = null, eauDemande = false;
const eauCle = s => alCle(s).replace(/^[\s•◦▪●–—*>:;,.\-]+|[\s:;,.*\-–]+$/g, '');
function eauTable(suite) {
  if (LANGUE !== 'en' || eauDemande) return;
  eauDemande = true;
  const e = document.createElement('script');
  e.src = 'eau-en.js';
  e.onload = () => { eauLire(); suite(); };
  document.head.appendChild(e);
}
function eauLire() {
  const T = window.EAU_EN;
  eauIndex = { usages: new Map(Object.entries(T.usages).map(([a, b]) => [alCle(a), b])), phrases: new Map([...Object.entries(ALERTES_EN.consignes), ...Object.entries(T.phrases)].map(([a, b]) => [eauCle(a), b])) };
}
// Lignes d'une consigne, chacune découpée en phrases. Une ligne coupée au milieu d'une phrase par la source est d'abord
// recollée, pour qu'une exception ne soit jamais lue sans son interdiction.
function eauCoupe(fr) {
  return fr.split('\n').reduce((r, l) => {
    const p = r[r.length - 1];
    l = l.trim();
    if (p && !/[.;:!]$/.test(p) && (/^(?:[\p{Ll}(\d]|D['’]économie)/u.test(l) || / et$/.test(p)) && !/^(?:ou|et\/ou)$/i.test(p)) r[r.length - 1] = `${p} ${l}`; else r.push(l);
    return r;
  }, []).map(l => l.replace(/([\p{Ll}\p{N})»%][.;])\s+(?=[-–•\p{Lu}«])/gu, '$1\n').split('\n').map(x => x.trim()).filter(eauCle)).filter(l => l.length);
}
// Consigne en anglais si toutes ses phrases sont connues, sinon '' : rien n'est traduit à moitié.
function eauConsigne(fr) {
  if (!eauIndex) return '';
  const lignes = eauCoupe(fr).map(l => l.map(x => {
    const en = eauIndex.phrases.get(eauCle(x));
    if (!en) return '';
    // Puce, majuscule et ponctuation de fin reprises du français.
    const puce = (x.match(/^[\s•◦▪●*>\-–]+/) || [''])[0].trim(), fin = (x.match(/[.;:,]$/) || [''])[0];
    const corps = (/^[\s•◦▪●*>\-–]*\p{Lu}/u.test(x) ? en.charAt(0).toUpperCase() + en.slice(1) : en).replace(/(?<!\betc)[.;:,]$/, '');
    return `${puce ? `${puce} ` : ''}${corps}${corps.endsWith('.') && fin === '.' ? '' : fin}`;
  }));
  return lignes.length && lignes.every(l => l.every(Boolean)) ? lignes.map(l => l.join(' ')).join('\n') : '';
}
const alMot = (groupe, fr) => LANGUE === 'en' && alConnu(groupe, fr) || fr;
const alFr = fr => `<small class="al-fr" lang="fr">${escapeHtml(fr)}</small>`;
// Nom d'une valeur connue : en anglais, le français suit sur sa ligne. Un nom inconnu reste seul, en français.
const alNom = (groupe, fr) => { const en = LANGUE === 'en' && alConnu(groupe, fr); return en ? `<b>${escapeHtml(en)}</b>${en === fr ? '' : alFr(fr)}` : `<b>${escapeHtml(fr)}</b>`; };
// Titre d'un rappel (rappelTitre, donnees.js). En anglais, la sous-catégorie traduite précède le nom français : le moteur ne
// traduit pas ces noms, il se trompe trop souvent (« avocat » devient « lawyer », « moules » « moulds »).
function alRappel({ nom, cat, marque }) {
  const m = marque ? ` · ${escapeHtml(marque)}` : '';
  if (LANGUE !== 'en') return escapeHtml(nom || cat) + m;
  return `${escapeHtml(alMot('categories', cat))}${nom ? `: <span lang="fr">${escapeHtml(nom)}</span>` : ''}${m}`;
}
// Texte libre, dans une balise small ou p ; groupe : valeurs connues à essayer avant le moteur.
function alTexte(fr, groupe, balise = 'small', cls = '') {
  const c = cls ? ` class="${cls}"` : '', origine = `<${balise}${c}${LANGUE === 'en' ? ' lang="fr"' : ''}>${escapeHtml(fr)}</${balise}>`;
  if (LANGUE !== 'en') return origine;
  const en = groupe && alConnu(groupe, fr);
  if (en) return `<${balise}${c}>${escapeHtml(en)}</${balise}>${en === fr ? '' : alFr(fr)}`;
  const deja = alCache().get(fr);
  return deja === '' ? origine : `${origine}<${balise} class="al-auto" data-al="${escapeHtml(fr)}"${deja ? '' : ' hidden'}>${deja ? alAuto(deja) : ''}</${balise}>`;
}
// Texte officiel jamais confié au moteur (consignes de sécheresse, VigiEau) : traduction écrite d'avance, sinon français seul.
// La valeur connue doit être le texte entier : une exception ajoutée à la suite rend le français.
function alFixe(fr, groupe, cls) {
  const en = groupe && alConnu(groupe, fr);
  return en ? `<small class="${cls}">${escapeHtml(en)}</small>${en === fr ? '' : alFr(fr)}` : `<small class="${cls}" lang="fr">${escapeHtml(fr)}</small>`;
}
const alAuto = en => `${escapeHtml(en)}<i>${t('Traduction automatique, vérifiez l’original français')}</i>`;

// ---------- Garde-fou ----------
// La traduction n'est montrée que si elle garde les nombres, les heures, les jours, les mois, et le sens des interdictions et
// des exceptions. En cas de doute, elle est refusée.
const AL_MOTS = [
  ['deux', 'two'], ['trois', 'three'], ['quatre', 'four'], ['cinq', 'five'], ['six', 'six'], ['sept', 'seven'], ['huit', 'eight'], ['neuf', 'nine'], ['dix', 'ten'], ['douze', 'twelve'], ['quinze', 'fifteen'], ['vingt', 'twenty'], ['trente', 'thirty'],
  ['lundi', 'monday'], ['mardi', 'tuesday'], ['mercredi', 'wednesday'], ['jeudi', 'thursday'], ['vendredi', 'friday'], ['samedi', 'saturday'], ['dimanche', 'sunday'],
  ['janvier', 'january'], ['fevrier', 'february'], ['mars', 'march'], ['avril', 'april'], ['mai', 'may'], ['juin', 'june'], ['juillet', 'july'], ['aout', 'august'], ['septembre', 'september'], ['octobre', 'october'], ['novembre', 'november'], ['decembre', 'december'],
  ['midi', 'noon'], ['minuit', 'midnight'],
];
const AL_SENS = [
  [/\binterdi\w*/g, /\b(?:prohibit\w*|forbid\w*|ban|bans|banned|not (?:allowed|permitted))\b/g, true],
  [/\b(?:sauf|hors|hormis|excepte\w*|exception\w*|exclu\w*)\b/g, /\b(?:except\w*|exclud\w*|unless|other than|apart from|outside)\b/g, true],
  [/\bautorise\w*/g, /\b(?:authori[sz]\w*|allow\w*|permit\w*|permission)\b/g, true],
  [/\b(?:ne|n'\w+|pas|jamais|aucune?|ni|sans|non)\b/g, /\b(?:no|not|never|cannot|without|nor|neither|none|non|free|longer|un(?!der|til|ion|it|less)\w+|insufficient\w*|absence|lack\w*)\b|n't\b/g, false],
];
// Mots que le moteur rend mal dans les arrêtés sur l'eau (essais du 24 décembre 2026) : « remise à niveau » devient « upgrade »,
// « retenue » « deduction », « noix de Saint-Jacques » « nuts »… Et les niveaux d'alerte, que le moteur ne traduit jamais.
// Le texte reste alors en français seul.
const AL_PIEGES = /\b(?:(?:re)?mises? a niveau|maintien\w* (?:a|du|de) niveau|retenues?|orpaillage|faucardage|etiage|eclusees?|debits? (?:reserve|plus|minim)\w*|a domicile|aep|dfci|vannes|by-pass|noix de (?:st|saint)[ -]jacques|ponts? l'eveque|vigilances? (?:verte|jaune|orange|rouge)|alerte renforcee|niveaux? (?:de |d')(?:vigilance|alerte|crise)|(?:a|ont|ete|est|sont) mise?s? en evidence|ambroisie|prele|cassis|longe|verrines?|tranchettes?|faux filets?|sertissage)\b/;
const AL_FAUX = /\b(?:arrest|agreed|deductions?|debits?|mocking|hawking|reminders?|boosters?|assholes?|lanyards?|frigments?|bisphenol has|non[- ](?:chemical|microbiological|bacteriological))\b/;
function alNombres(s) {
  return s.normalize('NFKC').toLowerCase().replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.')
    // 6pm = 18 h : la même heure écrite autrement.
    .replace(/\b(\d{1,2})((?::|\.)\d{2})? ?([ap])\.?m\b\.?/g, (x, h, m, p) => ` ${+h % 12 + (p === 'p' ? 12 : 0)}${m ? ' ' + m.slice(1) : ''} `)
    .match(/\d+(?:\.\d+)*/g) || [];
}
function alGarde(fr, en) {
  if (!en || !en.trim() || alCle(en) === alCle(fr)) return false;
  const trie = a => a.map(x => x.replace(/^0+(?=\d)/, '')).sort().join(' ');
  if (trie(alNombres(fr)) !== trie(alNombres(en))) return false;
  // « après-midi » n'est pas midi, « Pas-de-Calais » n'est pas une négation.
  const f = alCle(fr).replace(/apres-midi/g, '').replace(/pas[ -]de[ -]calais/g, ''), e = alCle(en).replace(/pas[ -]de[ -]calais/g, ''), n = (s, re) => (s.match(re) || []).length;
  if (AL_PIEGES.test(f) || AL_FAUX.test(e)) return false;
  // « mai » et « mars » : le mot anglais « may », « march » a d'autres sens ; seul le français compte alors.
  for (const [a, b] of AL_MOTS) {
    const x = n(f, new RegExp(`\\b${a}s?\\b`, 'g')), y = n(e, new RegExp(`\\b${b}s?\\b`, 'g'));
    if (b === 'may' || b === 'march' ? x > y : x !== y) return false;
  }
  // « non conforme » doit rester une non-conformité.
  if (/\bnon[- ]conform/.test(f) && !/\b(?:non-? ?(?:compl|conform)|unsatisf|not [a-z ]{0,20}(?:compl|conform|accord|meet))/.test(e)) return false;
  return AL_SENS.every(([a, b, compte]) => { const x = n(f, a), y = n(e, b); return compte ? x === y : !x || y > 0; });
}

// ---------- Moteur ----------
// Sigles que le moteur recopie sans les traduire : donnés en toutes lettres. ¤ : retour à la ligne dans RappelConso.
const AL_SIGLES = [[/\bdlc\b/gi, 'date limite de consommation'], [/\bddm\b/gi, 'date de durabilité minimale'], [/\blmr\b/gi, 'limite maximale de résidus'], [/\barfd\b/gi, 'dose de référence aiguë'], [/\babvt\b/gi, 'azote basique volatil total'], [/\banses\b/gi, 'agence de sécurité sanitaire'], [/\bufc\b/gi, 'UFC'], [/\s*¤+\s*$/, ''], [/\.?\s*¤+\s*/g, '. ']];
// Tournures du moteur remplacées par le terme exact.
const AL_TERMES = [[/\b(?:consumption deadline|deadline for consumption)\b/gi, 'use-by date'], [/\bminimum durability date\b/gi, 'best-before date'], [/\bmonocytogen(?:ic|es?) listeria\b/gi, 'Listeria monocytogenes'], [/\blisteria monocytogenes?\b/gi, 'Listeria monocytogenes']];
const alClair = fr => AL_SIGLES.reduce((s, [a, b]) => s.replace(a, b), fr);
// Cache : [texte français, anglais ou '' si refusé], les plus récents à la fin ; vidé quand le modèle change.
const AL_MAX = 200, AL_SIGNES = 80000;
let alMemo = null;
const alFichiers = () => { try { return carteEtat().fichiers; } catch { return {}; } };
const alVersion = () => alFichiers()['trad-fren'] || 0;
function alCache() {
  if (alMemo) return alMemo;
  const c = store.get('alTrad', null);
  return alMemo = new Map(c && c.v === alVersion() && Array.isArray(c.l) ? c.l : []);
}
function alGarder(fr, en) {
  const c = alCache();
  c.delete(fr); c.set(fr, en);
  let signes = [...c].reduce((s, [a, b]) => s + a.length + b.length, 0);
  for (const [a, b] of c) { if (c.size <= AL_MAX && signes <= AL_SIGNES) break; c.delete(a); signes -= a.length + b.length; }
  store.set('alTrad', { v: alVersion(), l: [...c] });
}
const AL_NOMS = ['moteur-trad', 'trad-fren'];
const alManque = () => { const f = alFichiers(); return AL_NOMS.filter(n => !(n in f)); };
const alDelai = (p, ms) => { let h; return Promise.race([p, new Promise((_, ko) => { h = setTimeout(() => ko(new Error('delai')), ms); })]).finally(() => clearTimeout(h)); };
const AL_CHARGE = 90000, AL_PHRASE = 20000, AL_REPOS = 300000;
let alEnCours = false, alPanne = 0;
// Traduit, un par un, les textes de la page qui attendent. En cas d'échec, le français reste seul ; nouvel essai après 5 minutes.
async function alLance() {
  if (LANGUE !== 'en' || !document.querySelector('[data-al][hidden]') || !window.Cartes) return;
  if (tradVieux || alManque().length) return alBouton();
  const b = $('#albox');
  if (b) b.remove();
  if (alEnCours || Date.now() - alPanne < AL_REPOS) return;
  if (alMemo && !alMemo.size) alMemo = null;
  alEnCours = true;
  let m = null;
  try {
    m = await alDelai(tradCharge(), AL_CHARGE);
    await alDelai(tradModele(m, 'fr', 'en'), AL_CHARGE);
    for (let e; (e = document.querySelector('[data-al][hidden]'));) {
      const fr = e.dataset.al;
      let en = alCache().get(fr);
      if (en === undefined) {
        const [r] = await alDelai(m.appel('translate', { models: [{ from: 'fr', to: 'en' }], texts: [{ text: alClair(fr), html: false }] }), AL_PHRASE);
        en = alGarde(fr, r.target.text) ? AL_TERMES.reduce((s, [a, b]) => s.replace(a, b), r.target.text.trim()) : '';
        alGarder(fr, en);
      }
      document.querySelectorAll('[data-al][hidden]').forEach(x => {
        if (x.dataset.al !== fr) return;
        if (!en) return x.remove();
        x.innerHTML = alAuto(en);
        x.hidden = false;
      });
    }
  } catch (err) {
    alPanne = Date.now();
    // Moteur trop lent ou bloqué : arrêté, pour que l'outil Traduction reparte d'un moteur neuf.
    if (err && err.message === 'delai') { if (m && m.fin) m.fin(); tradMoteur = null; }
  }
  alEnCours = false;
}
function alBouton() {
  const haut = document.querySelector('.obs-dom .obs-global');
  if (!haut) return;
  let b = $('#albox');
  if (!b) { b = document.createElement('div'); b.id = 'albox'; b.className = 'actions'; haut.after(b); }
  if (tradVieux) { b.innerHTML = `<p>${tradVieuxTexte()}</p>`; return; }
  const e = carteEtat(), manque = alManque(), run = manque.map(n => e.encours[n]).filter(Boolean);
  window.onTrad = alSuit;
  if (run.length) {
    const total = run.reduce((s, x) => s + x[1], 0);
    b.innerHTML = btn(t('Téléchargement · {n} %', { n: total ? Math.floor(run.reduce((s, x) => s + x[0], 0) / total * 100) : 0 }), { disabled: true });
    return;
  }
  const tailles = store.get('carteVerif', {}).tailles || {};
  b.innerHTML = btn(t('Télécharger la traduction anglaise (environ {taille})', { taille: t('{n} Mo', { n: Math.round(manque.reduce((s, n) => s + (tailles[n] || langueTaille(n)), 0) / 1e6) }) }), { id: 'aldl' });
  $('#aldl').onclick = () => {
    if (!(window.Maint ? Maint.online() : navigator.onLine)) return toast(t('Pas de réseau'));
    const noms = alManque();
    carteAccord(noms, () => { noms.forEach(n => Cartes.telecharger(n)); setTimeout(() => { if ($('#albox')) alLance(); }, 300); });
  };
}
// Avancement des fichiers de langue (onCartes, carte.js) quand la page ouverte est la Veille nationale.
function alSuit(n, recu, total, etat) {
  if (!location.hash.startsWith('#/observatoire') || !AL_NOMS.includes(n)) return;
  if (etat === 'error') toast(t('Échec du téléchargement'));
  if (etat === 'done') { alMemo = null; alPanne = 0; }
  if (etat === 'run') { if ($('#albox')) alBouton(); } else setTimeout(alLance, 200);
}
