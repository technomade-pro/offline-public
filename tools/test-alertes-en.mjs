// Alertes officielles en anglais : node tools/test-alertes-en.mjs [port du serveur tools/serve.mjs] [port de pilotage de Chrome]
// 1. Table alertes-en.js : mêmes nombres des deux côtés, aucun mot français oublié, pas de doublon contradictoire ; valeur
//    inconnue rendue en français ; garde-fou des textes traduits (nombres, heures, jours, interdictions, exceptions).
//    Table eau-en.js (VigiEau) : mêmes contrôles, et consignes traduites en entier ou pas du tout.
// 2. docs/relecture-securite-anglais.md est à jour (--ecrire pour refaire sa partie « Alertes officielles »).
// 3. Avec un port : Veille nationale et Risques en français (rien ne change) et en anglais, sans modèle, sans réseau, moteur
//    en erreur, moteur bloqué, texte piégé. Avec le vrai modèle si le serveur le donne (CARTES=dossier de trad-fren.otiles
//    et moteur-trad.otiles).
import { readFileSync, writeFileSync } from 'node:fs';
import { lireScript } from './sources-app.mjs';

const echecs = [];
const verifie = (ok, texte) => { if (!ok) echecs.push(texte); };
const { ALERTES_EN, alConnu, alCle, alGarde } = new Function('LANGUE', lireScript('alertes-en.js') + lireScript('alertes.js') + ';return { ALERTES_EN, alConnu, alCle, alGarde }')('en');
const nombres = s => (s.normalize('NFKC').replace(/(\d+)h\b/g, '$1:00').match(/\d+/g) || []).filter(x => x !== '00').sort().join(' ');
let n = 0;
for (const [g, o] of Object.entries(ALERTES_EN)) {
  const vus = new Map();
  for (const [fr, en] of Object.entries(o)) {
    n++;
    verifie(nombres(fr) === nombres(en), `nombres : ${fr} → ${en}`);
    verifie(!/[àâçèêëîïôùûœ]|\b(?:de|du|des|la|le|les|et|ou|pour|dans|sous|sauf|interdit\w*)\b/i.test(en.replace(/façade/gi, '')), `mot français : ${en}`);
    verifie(!vus.has(alCle(fr)) || vus.get(alCle(fr)) === en, `deux traductions : ${fr}`);
    vus.set(alCle(fr), en);
    verifie(alConnu(g, fr) === en, `introuvable : ${fr}`);
    // Une interdiction ou une exception ne se perd pas.
    if (/interdi/i.test(fr)) verifie(/prohibit/i.test(en), `interdiction perdue : ${fr} → ${en}`);
    if (/\bsauf\b|\bhors\b(?![ -]sol)/i.test(fr)) verifie(/except|exclud|unless|not at/i.test(en), `exception perdue : ${fr} → ${en}`);
  }
}
// Motifs de rappel composés (RappelConso) : sens et ordre exacts, ou rien.
for (const [x, y] of [
  ['un contrôle à mis en évidence la présence de glycoalcaloïdes dans le produit.', 'A test showed the presence of glycoalkaloids in the product'], ["détection d'ambroisie", 'Ragweed detected'],
  ['validation insuffisante du traitement thermique (stérilisation) au regard de la durée de conservation indiquée. le risque de développement de clostridium botulinum ne peut être écarté. rappel effectué par mesure de précaution.', 'Heat treatment (sterilisation) not sufficiently validated for the shelf life shown. The risk of Clostridium botulinum growing cannot be ruled out. Recalled as a precaution'],
  ['dépassement de la teneur maximale réglementaire en acide cyanhydrique', 'Hydrocyanic acid (cyanide) above the legal limit'], ["présence d'un allergène céleri non mentionné sur l'étiquette", 'Presence of the allergen celery not declared on the label'],
  ["détection listeria dans l'environnement chez le fabricant", 'Listeria detected in the environment at the manufacturer'], ['détection de e.coli stec o26h11', 'Escherichia coli STEC O26:H11 detected'], ['détection de listeria monocytogenes <10 ufc/g', 'Listeria monocytogenes detected (below 10 CFU/g)'],
  ['taux histamine supérieur à 200 mg/kg', 'Histamine above 200 mg/kg'], ['présence potentielle de corps étrangers (plastique dur et/ou métal)', 'Possible presence of foreign bodies (hard plastic and/or metal)'], ['dlc erronée imprimée au 28/07/25 au lieu du 28/06/25', 'Wrong use-by date: 28/07/25 instead of 28/06/25'],
  ['non conformité microbiologique = risque de présence de moisissures', 'Does not meet microbiological standards: possible presence of mould'], ['allergènes (oeufs et lait) non déclarés', 'Undeclared allergens: egg and milk'],
  ['absence de listeria', ''], ["présence d'un ingrédient inconnu", ''], ['présence de listeria dans une usine voisine', ''], ['pas de présence de listeria', ''], ["présence d'histamine sauf dans le lot 3", ''], ['présence de salmonelle non confirmée', ''], ['suspicion de listeria levée', ''],
]) verifie(alConnu('motifs', x) === y, `motif : ${x} → ${alConnu('motifs', x)}`);
for (const [g, x, y] of [['motifs', 'présence de listéria monocytogenes', 'Presence of Listeria monocytogenes'], ['motifs', 'suspicion de présence de morceaux de verre.', 'Suspected presence of pieces of glass'],
  ['motifs', 'contamination à la listeria', 'Contamination with Listeria'], ['motifs', "contamination à l'histamine", 'Contamination with histamine'], ['motifs', 'Rupture de la chaine du froid', 'Break in the cold chain'], ['consignes', 'Interdiction.', 'Prohibited'], ['sismique', 'TRES FAIBLE', 'very low'], ['risques', 'Inondation', 'Flood'],
  ['motifs', 'absence de listeria', ''], ['motifs', 'présence de listeria dans un autre lot', 'Presence of Listeria in another batch'], ['consignes', 'Interdiction sauf dérogation', ''], ['consignes', "Interdiction.\nSauf pour les usages commerciaux sous autorisation du service de police de l'eau concerné.", ''], ['consignes', 'Remise à niveau autorisée\n- Vidange interdite', ''], ['consignes', 'Interdit sauf si réalisé par une collectivité ou une\nentreprise de nettoyage professionnel.', 'Prohibited, unless done by a local authority or a professional cleaning company'], ['risques', 'Risque nouveau', ''], ['risques', '', ''], ['usages', 'constructor', '']])
  verifie(alConnu(g, x) === y, `${g} « ${x} » → « ${alConnu(g, x)} », attendu « ${y} »`);
for (const [ok, fr, en] of [
  [true, 'Interdiction entre 11h et 18h.', 'Prohibition between 11 a.m. and 6 p.m.'], [true, 'Arrosage interdit de 8 h 30 à 20 h', 'Watering prohibited from 8:30 to 20'], [true, 'Fort vent samedi après-midi', 'Strong wind on Saturday afternoon'],
  [true, 'Crue sur la Canche (Pas-de-Calais).', 'Flood on the Canche (Pas-de-Calais).'], [true, 'Ne pas consommer', 'Do not consume'],
  [false, 'Interdiction entre 11h et 18h.', 'Prohibition between 11 a.m. and 8 p.m.'], [false, 'Lot 1554 dlc 20/4/26', 'Lot 1554 dlc 20/4/25'], [false, 'Appelez le 0 800 12 34 56', 'Call 0 800 12 34 65'],
  [false, 'Vent fort jeudi', 'Strong wind on Friday'], [false, 'Ne pas consommer', 'Consume'], [false, 'Arrosage interdit', 'Watering'], [false, 'Interdit sauf le soir', 'Prohibited in the evening'],
  [false, 'Interdiction totale sauf autorisation', 'Prohibition without prior authorization'], [false, 'Maintien à niveau interdit', 'Maintenance at a prohibited level'], [false, 'Fin de la vigilance orange', 'End of the orange vigilance'],
  [false, 'Remise à niveau autorisée', 'Upgrade authorized'], [false, 'Interdiction totale. Voir arrêté préfectoral.', 'Total prohibition. See prefectural arrest.'], [false, 'Texte', ''], [false, 'Texte', 'Texte'],
]) verifie(alGarde(fr, en) === ok, `garde-fou : « ${fr} » / « ${en} » ${ok ? 'refusé' : 'accepté'} à tort`);

// Restrictions d'eau : table chargée seulement par la page Eau.
const fenetre = {};
const E = new Function('LANGUE', 'window', lireScript('alertes-en.js') + lireScript('eau-en.js') + lireScript('alertes.js') + ';eauLire(); return { alConnu, alCle, alNombres, eauCle }')('en', fenetre);
const nombresEau = s => E.alNombres(s.replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)\s*h\s*(\d\d)?(?!\w)/gi, (x, a, b) => `${a}:${b || '00'}`).replace(/(\d)(?:st|nd|rd|th|er|ere|ère|ʳᵉ)(?!\w)/g, '$1').replace(/m³|m ?3\b/g, 'm').replace('7j/7', '7'))
  .filter(x => !/^0+$/.test(x)).map(x => x.replace(/^0+(?=\d)/, '')).sort().join(' ');
let eau = 0;
for (const [g, o] of Object.entries(fenetre.EAU_EN)) {
  const cle = g === 'usages' ? E.alCle : E.eauCle, vus = new Map();
  for (const [fr, en] of Object.entries(o)) {
    eau++;
    const f = E.alCle(fr), e = E.alCle(en);
    // « un m³ », « 1er remplissage » : le nombre est écrit en lettres d'un côté.
    const lettres = /\b1(?:er|ere) (?:remplissage|mise)|d'un m/.test(f);
    verifie(lettres || nombresEau(fr) === nombresEau(en), `eau, nombres : ${fr} → ${en}`);
    verifie(!vus.has(cle(fr)), `eau, en double : ${fr}`);
    vus.set(cle(fr), en);
    verifie(E.alConnu(g === 'usages' ? 'usages' : 'consignes', fr), `eau, introuvable : ${fr}`);
    if (/interdi/.test(f)) verifie(/prohibit/.test(e), `eau, interdiction perdue : ${fr} → ${en}`);
    else verifie(!/prohibit/.test(e) || /^nterdit/.test(f), `eau, interdiction ajoutée : ${fr} → ${en}`);
    if (/interdi\w* totale?\b/.test(f)) verifie(/totally prohibited/.test(e), `eau, « totale » perdu : ${fr} → ${en}`);
    if (g === 'phrases' && /\b(?:sauf|hormis|excepte)\b|a l'exception/.test(f)) verifie(/except|unless/.test(e), `eau, exception perdue : ${fr} → ${en}`);
    if (g === 'phrases' && /\b(?:autorise|permis)/.test(f) && !/interdi/.test(f)) verifie(/allow|authori|permi/.test(e), `eau, autorisation perdue : ${fr} → ${en}`);
    for (const [a, b] of [['au moins', /at least/], ['maximum', /at most|maximum|as much as possible/], ['derogation', /exemption/], ['penurie', /shortage/], ['pas', /\b(?:no|not|without|cannot|avoid)\b/], ['aucune', /\bno\b/]])
      if (new RegExp(`\\b${a}\\b`).test(f)) verifie(b.test(e), `eau, « ${a} » perdu : ${fr} → ${en}`);
  }
}
for (const [fr, en] of [
  ["Interdiction.\nSauf pour les usages commerciaux sous autorisation du service de police de l'eau concerné.", 'Prohibited.\nExcept for commercial uses authorised by the water police concerned.'],
  ['Interdiction.\nSauf pour les usages encore inconnus', ''], ['Interdiction. Sauf pour les usages encore inconnus', ''], ['Interdiction\nsauf encore inconnu', ''],
  ['- remise à niveau ;\n- Interdiction de 8h à 20h.', '- topping up;\n- Prohibited from 8:00 to 20:00.'], ['Interdiction de 8h à 21h', ''],
  ['Interdiction de\n8h à 20h', 'Prohibited from 8:00 to 20:00'], ["Sensibilisation aux règles de bon usage d'économies d'eau", 'Raising awareness of how to use water sparingly'],
]) verifie(E.alConnu('consignes', fr) === en, `eau : ${JSON.stringify(fr)} → ${JSON.stringify(E.alConnu('consignes', fr))}`);

const TITRES = { risques: 'Risques de la commune (Géorisques)', sismique: 'Zones sismiques', argiles: 'Argiles', mouvements: 'Mouvements de terrain', usages: 'Usages de l’eau (VigiEau)', consignes: 'Consignes courantes sur l’eau (VigiEau)', motifs: 'Motifs de rappel (RappelConso)', categories: 'Catégories d’aliments (RappelConso)', zones: 'Zones de vente (RappelConso)' };
const debut = '## Alertes officielles : valeurs connues, traduites d’avance';
const partie = `${debut}\n\nTirées de \`app/src/main/assets/www/alertes-en.js\` par \`node tools/test-alertes-en.mjs --ecrire\`. Une valeur absente de ces tableaux reste en français.\n\n`
  + Object.entries(ALERTES_EN).map(([g, o]) => `### ${TITRES[g]}\n\n| Français | Anglais |\n|---|---|\n${Object.entries(o).map(([a, b]) => `| ${a} | ${b} |`).join('\n')}\n`).join('\n');
const doc = new URL('../docs/relecture-securite-anglais.md', import.meta.url);
const avant = readFileSync(doc, 'utf8'), i = avant.indexOf(debut);
const attendu = `${(i < 0 ? avant : avant.slice(0, i)).trimEnd()}\n\n${partie}`;
if (process.argv.includes('--ecrire')) writeFileSync(doc, attendu);
else verifie(avant === attendu, 'docs/relecture-securite-anglais.md : tableaux à refaire (--ecrire)');

const [port, debug = '9571'] = process.argv.slice(2).filter(a => a !== '--ecrire');
if (port) {
  const { ouvrirApp, HEURE_CAPTURES } = await import('./harnais.mjs');
  const modele = await fetch(`http://localhost:${port}/tuile/trad-fren/0/0/0`).then(async r => r.ok && (await r.text()).length > 1000).catch(() => false);
  // Pont Cartes simulé : f, fichiers installés.
  const pont = f => `{ const lit = u => { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); return x.status === 200 ? x.responseText : ''; };
    w.__tel = []; w.__f = ${JSON.stringify(f)};
    w.Cartes = { etat: () => JSON.stringify({ libre: 1e9, fichiers: w.__f, dates: {}, partiels: {}, encours: {} }), tuile: (c, z, x, y) => lit('/tuile/trad-' + c + '/0/0/' + y),
      entree: (n, i) => lit('/tuile/' + n + '/0/0/' + i), asset: p => lit('/base64/' + p), telecharger: n => w.__tel.push(n),
      toutEtat: () => 'null', toutLance: () => true, toutCommande: () => true, zoomMax: () => 15, annuler() {}, supprimer() {}, verifier() {}, chercher() {}, pleinEcran() {} }; }`;
  const COMPLET = { 'trad-fren': 1, 'moteur-trad': 1 };
  const PIEGE = 'Crue <img src=x onerror="window.__xss=1"> importante "en cours" & <b>forte</b>';
  // Prépare les données (réponses enregistrées), puis ouvre la page d.
  const donnees = `await H.telecharge('obsDownload', 'observatoire');
    { const s = w.eval("store.get('obs', null)"); s.meteo ? s.meteo.text = ${JSON.stringify(PIEGE)} : 0; w.__s = s; w.eval("store.set('obs', window.__s)"); }`;
  // pret : ce que la page doit montrer (expression), attendu. Sans lui, attente fixe : rien ne doit s'ajouter à la page.
  const page = (d, pret) => `await H.va('#/'); await H.va('#/observatoire${d ? `?d=${d}` : ''}'); ${pret ? `await H.patiente(() => ${pret});` : 'await H.pause(700);'}`;
  const BOUTON = `$$('#albox button').length`, TRADUIT = `$$('.al-auto:not([hidden])').length`, FINI = `w.__n > 0 && !w.eval('alEnCours')`;
  const lance = async (app, code) => JSON.parse(await app.js(`(async () => { const w = __w, $$ = s => [...w.document.querySelectorAll(s)]; ${code} })()`));
  const etat = `return JSON.stringify({ fr: $$('.obs-text[lang=fr], .prow small[lang=fr]').length, auto: $$('.al-auto:not([hidden])').map(x => x.innerText), attente: $$('.al-auto[hidden]').length, bouton: $$('#albox button').map(x => x.innerText), xss: !!w.__xss, img: $$('.obs-dom img').length, texte: $$('.obs-dom').map(x => x.innerText).join(' '), tel: w.__tel, cache: w.localStorage.getItem('alTrad') });`;
  const routes = langue => ouvrirApp({ port, debugPort: +debug, heure: HEURE_CAPTURES, langue });
  const domaine = lireScript('app-veille.js').match(/#\/observatoire([/?][^'`"$]*)\$\{/);
  verifie(domaine, 'adresse d’un domaine de la Veille nationale introuvable');
  // Page Eau en anglais : la table eau-en.js, chargée à la demande, redessine la page.
  const D = (d, a) => (d === 'eau' ? `const table = () => w.eval('LANGUE !== "en" || eauIndex');` : '') + page('', a).replace("'#/observatoire'", `'#/observatoire${domaine ? domaine[1] : '?d='}${d}'`)
    .replace('await H.pause(700);', d === 'eau' ? `await H.attend(table, 'table eau-en.js'); await H.pause(700);` : 'await H.pause(700);');

  const fr = await routes('');
  for (const d of ['meteo', 'eau', 'alim']) {
    const r = await lance(fr, `${pont({})} ${d === 'meteo' ? donnees : ''} ${D(d)} ${etat}`);
    verifie(r.texte.length > 80, `fr ${d} : page vide`);
    verifie(!r.auto.length && !r.attente && !r.bouton.length && !r.fr && !r.cache, `fr ${d} : quelque chose a été ajouté`);
  }
  await fr.fermer();

  const en = await routes('en');
  let r = await lance(en, `${pont({})} ${donnees} ${D('meteo', BOUTON)} await H.pause(700); ${etat}`);
  verifie(r.bouton.length === 1 && /^Download English translation \(about 2\d MB\)$/.test(r.bouton[0]), `sans modèle : bouton ${r.bouton}`);
  verifie(r.texte.includes('Crue <img') && !r.auto.length && !r.xss && !r.img, 'sans modèle : le français seul, échappé');
  verifie(!r.tel.length, 'sans modèle : rien ne se télécharge sans appui');
  r = await lance(en, `const o = w.Maint && w.Maint.online; w.Maint ? w.Maint.online = () => false : 0; w.document.querySelector('#aldl').click(); await H.pause(300); w.Maint ? w.Maint.online = o : 0; ${etat}`);
  verifie(!r.tel.length, 'sans réseau : rien ne se télécharge');
  r = await lance(en, `w.eval("store.set('wifiInfo', 1)"); w.document.querySelector('#aldl').click(); await H.patiente(() => w.__tel.length >= 2); ${etat}`);
  verifie(r.tel.sort().join() === 'moteur-trad,trad-fren', `appui : téléchargés ${r.tel}`);
  // Moteurs simulés : tradCharge et tradModele remplacés.
  const faux = reponse => `${pont(COMPLET)} w.eval('alMemo = null; alPanne = 0; alEnCours = false; tradMoteur = null'); w.localStorage.removeItem('alTrad'); w.__fin = 0; w.__n = 0; w.tradModele = async () => {};
    w.tradCharge = async () => ({ fin: () => w.__fin++, appel: (nom, x) => { w.__n++; return (${reponse})(x.texts[0].text); } });`;
  await en.js(`__w.__vrais = [__w.tradCharge, __w.tradModele]; 1`);
  r = await lance(en, `${faux(`async s => [{ target: { text: s.replace('Crue', 'Flood').replace('importante', 'major') } }]`)} ${D('meteo', TRADUIT)} ${etat}`);
  verifie(r.auto.length === 1 && r.auto[0].includes('Flood <img') && r.auto[0].includes('Machine translation, check the French original'), `traduit : ${r.auto}`);
  verifie(r.texte.includes('Crue <img') && !r.xss && !r.img, 'traduit : l’original reste, tout est échappé');
  verifie(!r.bouton.length && r.cache, 'traduit : ni bouton, et gardé en cache');
  r = await lance(en, `const n = w.__n; ${D('meteo')} w.__tel = [w.__n - n]; ${etat}`);
  verifie(r.auto.length === 1 && r.tel[0] === 0, 'cache : pas de second calcul');
  r = await lance(en, `${faux(`async s => [{ target: { text: s.replace('Crue', '15 floods') } }]`)} ${D('meteo', FINI)} ${etat}`);
  verifie(!r.auto.length && !r.attente && r.texte.includes('Crue <img'), 'nombre ajouté : français seul');
  r = await lance(en, `${faux(`async () => { throw new Error('panne'); }`)} ${D('meteo', FINI)} ${etat}`);
  verifie(!r.auto.length && r.texte.includes('Crue <img') && !r.cache, 'moteur en erreur : français seul, rien en cache');
  r = await lance(en, `const vrai = w.setTimeout; w.setTimeout = (f, ms, ...a) => vrai(f, ms === 20000 ? 200 : ms, ...a); ${faux(`() => new Promise(() => {})`)} ${D('meteo', FINI)} w.setTimeout = vrai; w.__tel = [w.__fin]; ${etat}`);
  verifie(!r.auto.length && r.tel[0] === 1 && r.texte.includes('Crue <img'), 'moteur bloqué : arrêté, français seul');
  r = JSON.parse(await en.js(`(() => { const w = __w; w.eval('alMemo = null'); for (let i = 0; i < 450; i++) w.eval('alGarder')('texte ' + i + 'x'.repeat(300), 'text'); const c = JSON.parse(w.localStorage.getItem('alTrad')); return JSON.stringify([c.l.length, w.localStorage.getItem('alTrad').length, c.l.at(-1)[0].slice(0, 9)]); })()`));
  verifie(r[0] <= 200 && r[1] < 100000 && r[2] === 'texte 449', `cache limité : ${r}`);
  // Valeurs inconnues et connues, sans moteur.
  r = await lance(en, `${pont({})} w.eval('alMemo = null'); { const s = w.__s; s.vigieau = { ...s.vigieau, lvl: 3, label: 'Crise', usages: [['Usage jamais vu', 'Consigne jamais vue'], ['Arrosage des golfs', 'Interdiction.']] }; w.eval("store.set('obs', window.__s)"); } ${D('eau')} ${etat}`);
  verifie(['Usage jamais vu', 'Consigne jamais vue', 'Watering golf courses', 'Arrosage des golfs', 'Prohibited', 'Interdiction.', 'Crisis'].every(x => r.texte.includes(x)), `eau : ${r.texte.slice(0, 400)}`);
  verifie(/official text in french/i.test(r.texte), 'eau : mention du français absente');
  // Consignes de sécheresse : jamais le moteur, même installé ; pas de bouton pour elles ; une exception à la ligne suivante rend le français.
  const EAU = u => `{ const s = w.__s; s.vigieau = { ...s.vigieau, ...${JSON.stringify(u)} }; w.eval("store.set('obs', window.__s)"); }`;
  const EXCEPTION = "Interdiction.\nSauf pour des usages encore inconnus.";
  for (const [nom, prepare] of [['sans modèle', pont({})], ['avec moteur', faux(`async s => [{ target: { text: 'MOTEUR ' + s } }]`)]]) {
    r = await lance(en, `${prepare} w.__n = 0; ${EAU({ entier: 1, usages: [['Usage jamais vu', EXCEPTION], ['Arrosage des golfs', PIEGE]] })} ${D('eau')} w.__tel = [w.__n]; ${etat}`);
    verifie(r.texte.includes(EXCEPTION) && !r.texte.includes('Prohibited'), `eau ${nom} : exception perdue : ${r.texte.slice(0, 500)}`);
    verifie(r.tel[0] === 0 && !r.auto.length && !r.attente && !r.bouton.length && !r.texte.includes('MOTEUR'), `eau ${nom} : le moteur ou son bouton a servi`);
    verifie(r.texte.includes('Crue <img') && !r.xss && !r.img, `eau ${nom} : texte mal échappé`);
  }
  // Table eau-en.js : chargée à l'ouverture de la page, plusieurs lignes, doublon officiel montré une fois.
  r = await lance(en, `${pont({})} ${EAU({ entier: 1, usages: [["Arrosage des circuits d'activités motorisées", "Interdiction.\nSauf pour les usages commerciaux sous autorisation du service de police de l'eau concerné."], ['Arrosage des golfs', 'Interdit, Interdit']] })} ${D('eau')} ${etat}`);
  verifie(r.texte.includes('Watering tracks for motor sports') && r.texte.includes('Prohibited.\nExcept for commercial uses authorised by the water police concerned.') && r.texte.includes('Sauf pour les usages commerciaux'), `eau, table : ${r.texte.slice(0, 600)}`);
  verifie(!r.texte.includes('Interdit, Interdit') && !/official text in french/i.test(r.texte), 'eau : doublon ou mention du français');
  r = await lance(en, `${pont({})} ${EAU({ entier: 1, usages: [['Arrosage des golfs', 'Interdiction.']] })} ${D('eau')} ${etat}`);
  verifie(r.texte.includes('Prohibited') && !/official text in french/i.test(r.texte), 'eau : mention affichée alors que tout est traduit');
  // Relevé d'avant la correction, première ligne seule, fichier d'une autre zone : pas d'anglais sur une consigne peut-être tronquée.
  r = await lance(en, `${EAU({ entier: 0, zone: 'Autre zone', usages: [['Arrosage des golfs', 'Interdiction.']] })} ${D('eau')} ${etat}`);
  verifie(r.texte.includes('Interdiction.') && !r.texte.includes('Prohibited') && /official text in french/i.test(r.texte), 'eau : ancien relevé traduit');
  r = await lance(en, `${D('alim')} ${etat}`);
  verifie(/Suspected presence of Listeria monocytogenes/.test(r.texte) && /suspicion de présence de listéria monocytogenes/.test(r.texte), `alimentation : ${r.texte.slice(0, 400)}`);
  r = await lance(en, `await H.telecharge('risqDownload', 'risques'); await H.va('#/risques'); await H.patiente(() => $$('a.prow').length && /very low/i.test(w.document.body.innerText)); return JSON.stringify({ texte: w.document.querySelector('main, #view, body').innerText, liens: $$('a.prow').length });`);
  verifie(['Flood', 'Inondation', 'Earthquake', 'Transport of dangerous goods', 'Shrinking and swelling of clay soils', 'very low'].every(x => r.texte.toLowerCase().includes(x.toLowerCase())), `risques : ${r.texte.slice(0, 900)}`);
  if (modele) {
    r = await lance(en, `w.tradCharge = w.__vrais[0]; w.tradModele = w.__vrais[1]; ${pont(COMPLET)} w.eval('alMemo = null; alPanne = 0; alEnCours = false; tradMoteur = null'); w.localStorage.removeItem('alTrad');
      { const s = w.__s; s.meteo.text = 'Fortes pluies attendues samedi 5 décembre entre 11h et 18h sur le Morbihan.'; w.eval("store.set('obs', window.__s)"); } ${D('meteo', TRADUIT)} ${etat}`);
    verifie(r.auto.length === 1 && /Heavy rain/i.test(r.auto[0]), `vrai moteur : ${JSON.stringify(r.auto)}`);
    console.log('vrai moteur :', r.auto[0]);
  } else console.log('vrai moteur : non essayé (modèle absent du serveur)');
  const err = await en.js('JSON.stringify(__errors)');
  verifie(err === '[]', `erreurs de la page : ${err}`);
  await en.fermer();
}
if (echecs.length) { console.error(echecs.join('\n')); console.error(`${echecs.length} écarts`); process.exit(1); }
console.log(`Alertes officielles en anglais : ${n} valeurs connues, ${eau} textes sur l'eau, garde-fou${port ? ' et affichage' : ''} vérifiés.`);
process.exit(0);
