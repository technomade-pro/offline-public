// Traduction, lecture sur photo, Mes documents et recherche étendue (médicaments, termes médicaux, dictionnaires, traductions) :
// node tools/test-langues.mjs [port du serveur tools/serve.mjs, 8377 par défaut] [port de pilotage de Chrome, 9357 par défaut] [un mot : ces essais seuls]
// Petits dictionnaires inventés, moteurs de traduction et de lecture remplacés ; pdf.js est le vrai.
// Module absent : un message, et médicaments, termes médicaux et dictionnaires restent lisibles.
import { preparer } from './essais.mjs';
import { modulesPage } from './sources-app.mjs';

const [port = '8377', debugPort = '9357', seul = ''] = process.argv.slice(2), MODULES = modulesPage();
// Plus petit PDF lisible : une page, une ligne.
const PDF = Buffer.from(['%PDF-1.4', '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj', '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
  '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 100]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj', '4 0 obj<</Length 44>>stream', 'BT /F1 12 Tf 10 50 Td (Citerne de secours) Tj ET', 'endstream endobj',
  '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj', 'trailer<</Root 1 0 R>>', '%%EOF'].join('\n')).toString('base64');
const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64');
const DICOS = {
  'dico-en': [{ a: ['bread'], b: ['pain'] }, [['bread', 'bread', 'nom', [['', 'pain']]], ['water', 'water', 'nom', [['', 'eau']]]], [['eau', 'eau', 'nom', [['', 'water']]], ['pain', 'pain', 'nom', [['', 'bread']]]]],
  'dico-de': [{ a: ['brot'], b: ['pain'] }, [['brot', 'Brot', 'nom', [['', 'pain']]]], [['pain', 'pain', 'nom', [['', 'Brot']]]]],
  'dico-fr': [{ a: ['pain'], b: [] }, [['pain', 'pain', 'nom', [['', 'Aliment cuit au four']]], ['pains', 0, '', 'pain']]] };
const TOUT = Object.fromEntries(['dico-en', 'dico-de', 'dico-fr', 'moteur-trad', 'moteur-ocr', 'trad-fren', 'trad-enfr', 'trad-deen', 'trad-ende'].map(n => [n, 1e6]));
const o = await preparer({ port, debugPort, seul, mini: 48, ponts: `const DICOS = ${JSON.stringify(Object.fromEntries(Object.entries(DICOS).map(([k, l]) => [k, l.map(b64)])))};
  window.Cartes = { etat: () => JSON.stringify({ libre: 42e9, fichiers: regle('fichiers', {}), dates: {}, partiels: {}, encours: regle('encours', {}) }), entree: (n, i) => (DICOS[n] || [])[i] || '',
    telecharger: note('telecharge'), supprimer: note('supprime'), verifier: note('verifie'), asset: () => '', tuile: () => '', annuler() {}, pleinEcran() {}, toutEtat: () => 'null', wifi: () => true, reseau: () => 'wifi' };
  window.OCR = { image: () => 'AAAA', photo: note('photo'), gallery: note('galerie'), prete: () => false };
  window.Documents = { dossier: () => regle('dossier', ''), choisir: note('choisir'), ouvrir: note('ouvrir'), occupe: () => false, relire: note('relire'), liste: () => JSON.stringify(regle('docs', [])),
    chercher: q => JSON.stringify(regle('docs', []).filter(d => (d.n + d.x).toLowerCase().includes(q.toLowerCase()))), pdfAFaire: () => JSON.stringify([{ u: 'u1', m: 5, s: 900 }, { u: 'gros', m: 6, s: 3e7 }]), octets: u => u === 'u1' ? '${PDF}' : note('octets')(u), pdfTexte: note('pdf') };` });
const { js, verifie, ouvre, va, texte, la, nombre, appuie, appels, lit, regle, ecrit, attend, bloque, essai, choisit } = o;
// Moteurs remplacés : la « traduction » dit d'où et vers où elle va ; la « lecture » rend des mots sûrs et d'autres non.
const moteurs = (panne = false) => js(`window.tradModele = async (m, a, b) => { __ap.push('modele ' + a + b); }; window.tradCharge = async () => { ${panne ? `throw new Error('moteur en panne');` : ''} return { appel: async (n, x) => { __ap.push('traduit ' + x.models.map(y => y.from + y.to).join('+')); return [{ target: { text: x.models.reduce((s, y) => y.to + '(' + s + ')', x.texts[0].text) } }]; } }; };
  window.ocrCharge = async l => { __ap.push('ocr ' + l); return { recognize: async () => ({ data: { text: 'brut', blocks: [{ paragraphs: [{ lines: [{ words: [{ text: 'Eau', confidence: 95 }, { text: '~', confidence: 30 }, { text: 'zz', confidence: 45 }, { text: 'potable', confidence: 50 }] }, { words: [{ text: 'x', confidence: 90 }] }] }] }] } }) }; };`);

await essai('traduction', async () => {
  await ouvre('#/outils'); await regle('fichiers', {}); await ouvre('#/traduction');
  verifie(await nombre('.trad-dl .crow') === 2 && !await la('#trgo'), `moteurs à télécharger : ${await texte('.trad-dl')}`);
  await regle('net', false); await appuie('[data-trdl]'); verifie((await texte('.toast')).includes('Pas de réseau') && !(await appels()).some(x => x.startsWith('telecharge')), 'traduction, hors ligne'); await regle('net', true);
  await ecrit('#trq', 'Bonjour'); await appuie('[data-trdl]'); if (await la('.modal')) await js(`document.querySelector('.modal .btn.solid, .modal [data-oui]').click()`); await attend(`__ap.some(x => x.startsWith('telecharge'))`);
  verifie((await appels()).filter(x => x.startsWith('telecharge')).sort().join() === 'telecharge dico-en,telecharge moteur-trad,telecharge trad-enfr,telecharge trad-fren', 'traduction, fichiers demandés');
  await regle('encours', { 'trad-fren': [50, 200] }); await js(`onTrad('trad-fren', 50, 200, 'run')`); verifie(await texte('#trp-trad-fren') === '25 %', `traduction, avancement : ${await texte('.trad-dl')}`);
  await js(`onTrad('trad-fren', 100, 200, 'run')`); verifie(await texte('#trp-trad-fren') === '50 %', 'traduction, avancement suivant');
  await regle('encours', {}); await regle('fichiers', TOUT); await js(`onTrad('trad-fren', 0, 0, 'ok'); H.pause(600)`); verifie(await attend(`document.querySelector('#trgo')`) && await js(`document.querySelector('#trq').value`) === 'Bonjour', 'traduction, texte perdu à la fin du téléchargement');
  await moteurs(); await appels(); await appuie('#trgo'); await attend(`document.querySelector('.dico-m')`);
  verifie(await texte('#trout') === 'en(Bonjour)' && (await appels()).join() === 'modele fren,traduit fren' && !await js(`document.querySelector('#trgo').disabled`), `traduction : ${await texte('#trout')}`);
  // Entre deux langues étrangères : par l'anglais.
  await ecrit('#trde', 'de', 'change'); verifie(await js(`document.querySelector('#trq').value`) === 'Bonjour' && !await la('#trvers option[value="de"]'), 'traduction, changement de langue');
  await ecrit('#trvers', 'fr', 'change'); await appuie('#trgo'); await attend(`document.querySelector('.dico-m')`); verifie(await texte('#trout') === 'fr(en(Bonjour))' && (await appels()).join() === 'modele deen,modele enfr,traduit deen+enfr', 'traduction par l\'anglais');
  await appuie('#trsw'); verifie(await js(`[document.querySelector('#trde').value, document.querySelector('#trvers').value].join()`) === 'fr,de', 'traduction, inverser');
  await moteurs(true); await appuie('#trgo'); await attend(`!document.querySelector('#trgo').disabled`); verifie(await texte('#trout') === 'Échec de la traduction : moteur en panne', 'traduction, échec non dit');
  // Mot touché dans la traduction : dictionnaire de la langue d'arrivée.
  await moteurs(); await ecrit('#trq', 'Brot'); await appuie('#trgo'); await attend(`document.querySelector('.dico-m')`); await js(`[...document.querySelectorAll('.dico-m')].find(x => x.textContent === 'Brot').click()`); verifie((await texte('.modal')).includes('Allemand → Français') && (await texte('.modal')).includes('pain'), `mot touché : ${await texte('.modal')}`); await appuie('#dcclose');
  await js(`(() => { const q = document.querySelector('#trq'); q.value = 'le pain chaud'; q.setSelectionRange(3, 7); q.dispatchEvent(new Event('select')); })()`); verifie(await texte('#trmot') === 'pain' && !await js(`document.querySelector('#trmot').hidden`), 'mot sélectionné'); await appuie('#trmot'); verifie((await texte('.modal')).includes('Aliment cuit au four'), 'mot sélectionné : définition'); await appuie('#dcclose');
  await va('#/outils'); await va('#/traduction'); verifie(await js(`document.querySelector('#trq').value`) === 'Brot', 'traduction, texte perdu en changeant de page');
});

await essai('photo', async () => {
  await ouvre('#/outils'); await regle('fichiers', TOUT); await ouvre('#/traduction'); await moteurs();
  await appuie('#trcam'); await appuie('#trgal'); verifie((await appels()).filter(x => !x.startsWith('relire')).join() === 'photo ,galerie '.replace(/ /g, ''), 'appareil photo et galerie');
  await js(`onOCRImage(true)`); verifie(await js(`document.querySelector('#trq').value`) === 'Eau potable' && (await appels()).join() === 'ocr fr' && await la('.trad-img') && await texte('#trout') === '' && !await js(`document.querySelector('#trq').disabled`), `lecture : ${await js(`document.querySelector('#trq').value`)}`);
  await js(`window.ocrCharge = async () => { throw new Error('illisible'); }; onOCRImage(true)`); verifie(await texte('#trout') === 'Échec de la lecture : illisible', 'lecture, échec non dit');
  await js(`onOCRImage(false)`); verifie(await la('#trq'), 'photo annulée');
  // Photo du stock : elle va au stock, pas à la traduction.
  await va('#/stock'); await js(`window.stockImage = ok => { __ap.push('stock ' + ok); }; onOCRImage(true)`); verifie((await appels()).includes('stock true'), 'photo du stock mal dirigée');
  await regle('fichiers', {}); await va('#/traduction'); await appels(); await appuie('#trcam'); verifie(!(await appels()).includes('photo'), 'photo sans moteur de lecture');
});

const DOCS = [{ u: 'u1', n: 'Citerne.pdf', p: 'Eau', x: 'Extrait <b>citerne</b>', s: 2048, m: Date.UTC(2026, 10, 3) }, { u: 'u2', n: 'plan.JPG', p: '', x: '', s: 3145728, m: 0 }];
await essai('documents', async () => {
  await ouvre('#/outils'); await regle('dossier', ''); await ouvre('#/documents'); await appuie('#docpick'); verifie((await appels()).includes('choisir'), 'documents, choix du dossier');
  await regle('dossier', 'Papiers'); await regle('docs', DOCS); await js(`onDocuments()`); verifie(await nombre('.doc') === 2 && (await texte()).includes('Papiers') && (await texte('.doc:nth-child(2)')).includes('3,0 Mo'), `documents : ${await texte()}`);
  verifie((await texte('.doc')).includes('Extrait <b>citerne</b>') && !await la('.doc b b'), 'documents, extrait mal protégé');
  await appels(); await appuie('.doc'); verifie((await appels()).join() === 'ouvrir u1', 'documents, ouverture');
  await ecrit('#docq', 'plan'); verifie(await nombre('.doc') === 1, 'documents, recherche'); await ecrit('#docq', 'zzz'); verifie(await texte('#docl') === 'Aucun document trouvé', 'documents, rien trouvé');
  await js(`onDocumentsErreur()`); verifie((await texte('.toast')).includes('Aucune application'), 'documents, échec non dit');
  // Texte des PDF, rendu à Android un fichier après l'autre ; un fichier trop gros n'est pas lu.
  await appels(); await js(`onDocumentsLus()`); const pdf = (await appels()).filter(x => /^(pdf|octets)/.test(x)); verifie(pdf.length === 2 && pdf[0].startsWith('pdf u1 5 Citerne de secours') && pdf[1].trim() === 'pdf gros 6', `texte des PDF : ${JSON.stringify(pdf)}`);
  await va('#/outils'); await js(`H.attend(() => __ap.includes('relire'), 'relecture du dossier après l\\'ouverture')`);
});

await essai('recherche', async () => {
  await ouvre('#/outils'); await regle('dossier', 'Papiers'); await regle('docs', DOCS); await regle('fichiers', TOUT); await ouvre('#/'); await moteurs();
  const cherche = async (q, pret) => { await ecrit('#q', q); await attend(pret); return texte('#results'); };
  let r = await cherche('citerne', `document.querySelector('#results .doc')`); verifie(r.includes('Citerne.pdf'), 'recherche, document'); await appels(); await appuie('#results .doc'); verifie((await appels()).includes('ouvrir u1'), 'recherche, document non ouvert');
  r = await cherche('paracetamol', `document.querySelector('#results [data-medq]')`); verifie(/Médicaments.*PARACETAMOL/i.test(r), 'recherche, médicaments');
  r = await cherche('tibia', `document.querySelector('#results [data-dico="med"]')`); verifie(r.includes('Termes médicaux') && /tibia/i.test(r), 'recherche, termes médicaux');
  r = await cherche('pain', `document.querySelector('#results [data-dico="fr"]')`); verifie(r.includes('Aliment cuit au four') && /Traductions.*Anglaisbread.*AllemandBrot/.test(r), `recherche, dictionnaires : ${r.slice(-300)}`);
  r = await cherche('bread', `document.querySelector('#results [href="#/traduction"]')`); verifie(/Traductions.*Françaispain.*AllemandBrot/.test(r), 'recherche, mot anglais traduit par le français');
  await cherche('la citerne est pleine', `document.querySelector('#results [href="#/traduction"]')`); await attend(`document.querySelector('#results').textContent.includes('de(')`); r = await texte('#results');
  verifie(r.includes('en(la citerne est pleine)') && r.includes('de(en(la citerne est pleine))') && !r.includes('es('), `recherche, phrase : ${r.slice(-200)}`);
  await cherche('pain', `document.querySelector('#results [data-dico="en"]')`); await appuie('#results [data-dico="en"]'); await attend(`document.querySelector('#dcq')`); verifie(await js(`document.querySelector('#dcq').value`) === 'pain' && (await texte('#dcr')).includes('bread'), 'recherche, lien vers le dictionnaire');
});

await essai('modules absents', async () => {
  await ouvre('#/outils'); await regle('fichiers', TOUT); await regle('dossier', 'Papiers'); await regle('docs', DOCS); await bloque(MODULES);
  for (const [f, p] of [['app-documents.js', 'documents'], ['app-traduction.js', 'traduction']]) if (MODULES.includes(f)) { await ouvre('#/' + p); verifie(await texte('#title') === 'Page indisponible', `${f} absent : pas de message`); await js(`window.onDocumentsLus && onDocumentsLus(); onOCRImage(true)`); }
  await ouvre('#/medicaments'); await ecrit('#medq', 'ibuprofene'); verifie(await attend(`document.querySelectorAll('.medoc').length > 5`), 'médicaments illisibles sans les modules');
  await va('#/dictionnaire'); await ecrit('#dcq', 'tibia'); verifie(await attend(`document.querySelectorAll('#dcr .medoc').length > 0`), 'termes médicaux illisibles sans les modules');
  await appuie('[data-dl="fr"]'); await ecrit('#dcq', 'pain'); verifie((await texte('#dcr')).includes('Aliment cuit au four'), 'dictionnaire en panne sans les modules');
  await va('#/'); await ecrit('#q', 'pain'); await attend(`document.querySelector('#results [data-dico="fr"]')`); verifie((await texte('#results')).includes('Aliment cuit au four'), 'recherche en panne sans les modules');
  await ecrit('#q', 'paracetamol'); verifie(await attend(`document.querySelector('#results [data-medq]')`), 'recherche des médicaments en panne sans les modules');
  await bloque([]);
});
await o.fin();
