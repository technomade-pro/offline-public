// ----- Traduction sans réseau (test, 2.0.28) : moteur de traduction de Firefox (Mozilla, Bergamot) -----
// Le moteur (carte/trad/) tourne dans un Worker sur le téléphone. Les modèles de langue (environ 25 Mo par sens) se
// téléchargent comme une carte (Cartes.telecharger('trad-fren'), release cartes-2, fabriqués par tools/build-trad.mjs)
// et se lisent par morceaux avec Cartes.tuile('fren', 0, 0, i) : 0 vocabulaire, 1 liste lexicale, 2… modèle.
// Langues proposées (2.0.29) ; sans l'anglais d'un côté, la traduction passe par l'anglais (deux modèles).
// OCR (2.0.31) : texte lu sur une photo, voir ocrCharge.
const TRAD_LANGUES = [['fr', t('Français')], ['en', t('Anglais')], ['es', t('Espagnol')], ['de', t('Allemand')], ['it', t('Italien')]];
let tradVers = 'en', tradMoteur = null;
const tradEtapes = (a, b) => a === 'en' || b === 'en' ? [[a, b]] : [[a, 'en'], ['en', b]];
const tradNom = (a, b) => `trad-${a}${b}`;
// WebView trop ancienne : avant la 91, le moteur (SIMD) ne se charge pas ; la 91 se trompe d'adresses quand il agrandit sa
// mémoire (bogue V8 11863, « memory access out of bounds »). La traduction demande donc la 92 : message, aucun téléchargement.
const TRAD_WEBVIEW = 92, tradWebView = +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] || 0;
const tradVieux = tradWebView > 0 && tradWebView < TRAD_WEBVIEW;
const tradInutile = n => tradVieux && (n === 'moteur-trad' || n.startsWith('trad-'));
const tradVieuxTexte = () => t('La traduction demande Android System WebView {min} ou plus récent (version de ce téléphone : {n}). Mettez à jour Android System WebView et Chrome, puis relancez Offline.', { min: TRAD_WEBVIEW, n: tradWebView });
// Une langue s'installe d'un coup : son dictionnaire et la traduction dans les deux sens avec le français
// (par l'anglais au besoin), qu'on la télécharge depuis le Dictionnaire ou la Traduction.
const langueFichiers = lg => [...(typeof DICO_TAILLES !== 'undefined' && DICO_TAILLES[lg] ? [`dico-${lg}`] : []),
  ...(lg !== 'fr' && TRAD_LANGUES.some(([c]) => c === lg) ? ['moteur-trad', ...[...tradEtapes('fr', lg), ...tradEtapes(lg, 'fr')].map(([x, y]) => tradNom(x, y))] : [])].filter(n => !tradInutile(n));
// Fichiers absents (ni installés ni en cours) parmi ceux de ces langues, plus ceux donnés.
function langueManque(langues, plus = []) {
  const e = carteEtat();
  return [...new Set([...plus, ...langues.flatMap(langueFichiers)])].filter(n => !(n in e.fichiers) && !(n in e.encours));
}
// Taille d'un fichier de langue, tant que le serveur ne l'a pas donnée.
const langueTaille = n => n === 'moteur-trad' ? 1.9e6 : n === 'moteur-ocr' ? 1.8e6 : n.startsWith('dico-') ? DICO_TAILLES[n.slice(5)] || 0 : n.startsWith('trad-') ? 26e6 : 0;
// Moteurs WASM (2.56) : téléchargés à part, comme une langue (tools/build-moteurs.mjs), pas dans l'APK (F-Droid).
// Sans le fichier, l'ancien emplacement dans l'APK sert encore (versions qui l'avaient).
const moteurPresent = n => { try { return n in carteEtat().fichiers; } catch { return false; } };
function moteurOctets(n, asset) {
  const b = moteurPresent(n) && window.Cartes && Cartes.entree ? Cartes.entree(n, 0) : '';
  return tradOctets(b || Cartes.asset(asset));
}
// Lecture sur photo sans son moteur : on le télécharge (réseau nécessaire) et on le dit.
function moteurOcrPret() {
  if (moteurPresent('moteur-ocr')) return true;
  const e = carteEtat();
  if (!window.Cartes) return false;
  if ('moteur-ocr' in e.encours) { toast(t('Moteur de lecture en cours de téléchargement')); return false; }
  if (!(window.Maint ? Maint.online() : navigator.onLine)) { toast(t('Moteur de lecture à télécharger (réseau nécessaire)')); return false; }
  Cartes.telecharger('moteur-ocr');
  toast(t('Téléchargement du moteur de lecture (2 Mo)'));
  return false;
}
const tradOctets = b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

// OCR (2.0.31) : Tesseract.js 5.1.1 (Apache 2.0), tout dans ocr/. tesseract.min.js tourne dans la page ; worker.min.js et
// tesseract-core.wasm.js sont réunis en un seul script blob: pour le Worker (importScripts refusé en file://, comme pour
// la traduction), et la langue est passée en mémoire ({ code, data }) : ni réseau, ni cache.
const OCR_LANGUES = { fr: 'fra', en: 'eng', es: 'spa', de: 'deu', it: 'ita' };
let ocrMoteur = null, ocrLangue = null;
function ocrCharge(lang) {
  const code = OCR_LANGUES[lang] || 'fra';
  if (ocrMoteur && ocrLangue === code) return ocrMoteur;
  if (!moteurPresent('moteur-ocr') && !moteurOcrPret()) return Promise.reject(new Error(t('Moteur de lecture à télécharger')));
  if (ocrMoteur) ocrMoteur.then(w => w.terminate()).catch(() => {});
  ocrLangue = code;
  ocrMoteur = (async () => {
    if (!window.Tesseract) await new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = ko;
      document.head.appendChild(s);
    });
    const texte = p => new TextDecoder().decode(tradOctets(Cartes.asset(`ocr/${p}`)));
    // Tesseract.js 5.1.1 initialise avec l'objet data au lieu du code de la langue : corrigé à la volée.
    const bug = 'return"string"==typeof t?t:t.data}', worker = texte('worker.min.js');
    if (!worker.includes(bug)) throw new Error('worker.min.js inattendu');
    const url = URL.createObjectURL(new Blob([new TextDecoder().decode(moteurOctets('moteur-ocr', 'ocr/tesseract-core.wasm.js')), '\n',
      worker.replace(bug, 'return"string"==typeof t?t:t.code}')], { type: 'text/javascript' }));
    return Tesseract.createWorker([{ code, data: tradOctets(Cartes.asset(`ocr/${code}.traineddata`)) }], 1,
      { workerPath: url, workerBlobURL: false, cacheMethod: 'none' });
  })();
  ocrMoteur.catch(() => { ocrMoteur = null; });
  return ocrMoteur;
}
// Réponse de l'appareil photo ou de la galerie : au stock (code-barres et date limite, stock.js) ou à la page Traduction.
window.onOCRImage = async ok => {
  if (location.hash.startsWith('#/stock')) return window.stockImage && stockImage(ok);
  if (window.tradPhoto) return tradPhoto(ok); // app-traduction.js
};

// Moteur : un Worker créé depuis du texte (blob:), le WASM passé en mémoire.
function tradCharge() {
  if (tradVieux) return Promise.reject(new Error(tradVieuxTexte()));
  if (tradMoteur) return tradMoteur;
  tradMoteur = (async () => {
    const texte = p => new TextDecoder().decode(tradOctets(Cartes.asset(`carte/trad/${p}`)));
    // Un seul script pour le Worker : le code d'Emscripten dans une fonction (son Module devient celui du Worker), puis le
    // Worker lui-même ; en file://, un Worker ne peut pas charger un second script blob: (importScripts refusé).
    const glue = texte('glue.js').replace('var Module = typeof Module != "undefined" ? Module : {};', 'var Module = self.Module;');
    const w = new Worker(URL.createObjectURL(new Blob([`self.__glue = function () {
${glue}
};
`, texte('trad-worker.js')], { type: 'text/javascript' })));
    let n = 0;
    const attente = new Map();
    w.onmessage = ({ data: { id, result, error } }) => {
      const p = attente.get(id); attente.delete(id);
      if (p) error ? p.ko(new Error(error.message)) : p.ok(result);
    };
    const appel = (name, ...args) => new Promise((ok, ko) => { const id = ++n; attente.set(id, { ok, ko }); w.postMessage({ id, name, args }); });
    await appel('initialize', { wasm: moteurOctets('moteur-trad', 'carte/trad/moteur.wasm').buffer, cacheSize: 0 });
    return { appel, charges: new Set(), fin: () => w.terminate() };
  })();
  tradMoteur.catch(() => { tradMoteur = null; });
  return tradMoteur;
}
// Modèles gardés en mémoire : les 5 derniers servis (la recherche traduit vers toutes les langues).
function tradModele(m, a, b) {
  const k = `${a}${b}`;
  if (!m.prets) m.prets = new Map();
  if (!m.prets.has(k)) {
    m.prets.set(k, tradModeleCharge(m, a, b));
    m.prets.get(k).catch(() => m.prets.delete(k));
  } else { const p = m.prets.get(k); m.prets.delete(k); m.prets.set(k, p); }
  return m.prets.get(k);
}
async function tradModeleCharge(m, a, b) {
  const k = `${a}${b}`;
  for (const [x] of m.prets) {
    if (m.prets.size < 5) break;
    if (!m.charges.has(x)) continue;
    m.prets.delete(x); m.charges.delete(x);
    await m.appel('freeTranslationModel', { from: x.slice(0, 2), to: x.slice(2) }).catch(() => {});
  }
  const lire = i => { const t = Cartes.tuile(k, 0, 0, i); return t ? tradOctets(t) : null; };
  const vocab = lire(0), lex = lire(1), morceaux = [];
  // Une pause entre deux morceaux de 4 Mo : l'écran reste utilisable pendant la lecture.
  for (let i = 2, x; (x = lire(i)); i++) { morceaux.push(x); await new Promise(r => setTimeout(r)); }
  const model = new Uint8Array(morceaux.reduce((t, x) => t + x.length, 0));
  morceaux.reduce((o, x) => { model.set(x, o); return o + x.length; }, 0);
  await m.appel('loadTranslationModel', { from: a, to: b }, { model: model.buffer, shortlist: lex.buffer, vocabs: [vocab.buffer], config: {} });
  m.charges.add(k);
}

// Synchronisation, ligne « Langues » : la vérification est commune avec les cartes (Cartes.verifier → onCartesVerif).
const tradAny = () => { try { return Object.keys(carteEtat().fichiers).some(carteLangue); } catch { return false; } };
function tradSync() {
  if (!window.Cartes) return refreshMark('langues', false, t('Indisponible'));
  if (!tradAny()) return refreshMark('langues', true, t('Aucune langue'));
  if (!carteAny()) carteAutoSet(refreshAuto);
  if (!carteAny()) Cartes.verifier(); // sinon la ligne Cartes vient de lancer la vérification
}
