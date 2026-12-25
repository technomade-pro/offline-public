// Consignes d'eau VigiEau à une et plusieurs lignes : node tools/test-vigieau.mjs [port du serveur tools/serve.mjs] [port de pilotage de Chrome]
// 1. Aucune ligne perdue (exemples réels relevés le 24 décembre 2026).
// 2. Avec un port : la page Eau montre toutes les lignes, texte échappé, sans déborder sur le côté ; un relevé enregistré avant
//    la correction (première ligne seule) est relu dans le dernier fichier reçu.
import { lireScript } from './sources-app.mjs';

const echecs = [];
const verifie = (ok, texte) => { if (!ok) echecs.push(texte); };
const source = lireScript('donnees.js');
const texte = new Function(`${source.match(/function vigieauTexte[\s\S]*?\n\}\n/)[0]}; return vigieauTexte;`)();
const EXCEPTION = "Interdiction.\r\nSauf pour les usages commerciaux sous autorisation du service de police de l'eau concerné.";
for (const [recu, attendu] of [
  [EXCEPTION, "Interdiction.\nSauf pour les usages commerciaux sous autorisation du service de police de l'eau concerné."],
  ['- Interdiction du premier remplissage\n- Maintien à niveau interdit\n- Vidange interdite sauf autorisation préalable du service de police de l’eau', '- Interdiction du premier remplissage\n- Maintien à niveau interdit\n- Vidange interdite sauf autorisation préalable du service de police de l’eau'],
  ['La vidange est interdite.\n\nLe remplissage est autorisé\u00a0:\n        ◦ Jusqu’à 30\u00a0% de la profondeur', 'La vidange est interdite.\nLe remplissage est autorisé :\n◦ Jusqu’à 30 % de la profondeur'],
  ["Vigilance sur les rejets susceptibles d'entrainer des perturbations du milieu.\r\n", "Vigilance sur les rejets susceptibles d'entrainer des perturbations du milieu."],
  ['- Interdiction -', 'Interdiction'], ['\n-\nInterdiction\n', 'Interdiction'], ['', ''], [null, ''], [undefined, ''],
]) verifie(texte(recu) === attendu, `consigne : ${JSON.stringify(recu)} → ${JSON.stringify(texte(recu))}`);

// Même consigne envoyée deux fois : une seule fois à l'écran. Deux consignes différentes restent toutes les deux.
const { vigieauUneFois, vigieauSansDouble } = new Function(`${source.match(/const vigieauCle[\s\S]*?function vigieauSansDouble[\s\S]*?\n\}\n/)[0]}; return { vigieauUneFois, vigieauSansDouble };`)();
for (const [recu, attendu] of [
  ["Sensibilisation aux règles de bon usage d'économies d'eau, Sensibilisation aux règles de bon usage d'économies d'eau", "Sensibilisation aux règles de bon usage d'économies d'eau"],
  ["Sensibilisation aux règles\nde bon usage d’économies d’eau, Sensibilisation aux règles de bon\nusage d'économies d'eau", 'Sensibilisation aux règles\nde bon usage d’économies d’eau'],
  ['Interdiction de 9h à 20h., Interdiction de 9h à 20h.', 'Interdiction de 9h à 20h.'], ['Interdit, Interdit, Interdit', 'Interdit'], ['Interdit, sauf le soir, Interdit, sauf le soir', 'Interdit, sauf le soir'],
  ...['Interdiction de 9h à 20h, Interdiction de 8h à 20h', 'Interdit, Interdit sauf le soir', 'Eau potable : interdit, Milieu naturel : interdit', 'Zone 1 : interdit, Zone 2 : interdit', 'Interdit', '', ', ,',
    'Du 1er avril au 31 octobre :\nInterdiction de 9h à 20h\nPaillage végétal requis.\nDu 1er novembre au 31 mars :\nInterdiction de 9h à 17h\nPaillage végétal requis.'].map(x => [x, x]),
]) verifie(vigieauUneFois(recu) === attendu, `doublon : ${JSON.stringify(recu)} → ${JSON.stringify(vigieauUneFois(recu))}`);
verifie(JSON.stringify(vigieauSansDouble([['Golfs', 'Interdit'], ['Golfs', 'Interdit.'], ['Golfs', 'Interdit de 8h à 20h'], ['Potagers', 'Interdit'], ['Potagers', null]]))
  === JSON.stringify([['Golfs', 'Interdit'], ['Golfs', 'Interdit de 8h à 20h'], ['Potagers', 'Interdit'], ['Potagers', '']]), 'doublon : lignes d’usage');

const [port, debug = '9573'] = process.argv.slice(2);
if (port) {
  const { ouvrirApp, HEURE_CAPTURES } = await import('./harnais.mjs');
  const app = await ouvrirApp({ port, debugPort: +debug, heure: HEURE_CAPTURES });
  const LONGUE = `Interdit, sauf une piste de lavage sur deux\r\n(maintenue ouverte si une seule piste)\r\n\r\n${'Ne sont pas concernés les engins agricoles et les véhicules vétérinaires. '.repeat(12)}\r\nFIN-DE-CONSIGNE`;
  const PIEGE = 'Interdiction.\r\n<img src=x onerror="window.__xss=1"> & <b>gras</b>\r\n' + 'x'.repeat(200);
  const r = JSON.parse(await app.js(`(async () => { const w = __w, dors = ms => new Promise(r => setTimeout(r, ms)), lit = w.Donnees.read;
    const z = JSON.parse(lit('o_vigieau.json')), ajout = ${JSON.stringify([['Plans d’eau', EXCEPTION], ['Lavage', LONGUE], ['Piège', PIEGE]])};
    z[0].usages = [...ajout.map(([nom, description]) => ({ nom, description })), ...z[0].usages];
    w.Donnees.read = n => n === 'o_vigieau.json' ? JSON.stringify(z) : lit(n);
    const ouvre = async () => { w.location.hash = '#/'; await dors(200); w.location.hash = '#/observatoire?d=eau'; await dors(700);
      const l = [...w.document.querySelectorAll('.obs-dom .obs-lignes')], e = w.document.documentElement;
      return { textes: l.slice(0, 3).map(x => x.innerText), n: l.length, large: e.scrollWidth <= e.clientWidth, coupe: l.filter(x => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1).length, img: w.document.querySelectorAll('.obs-dom img').length, xss: !!w.__xss }; };
    w.eval('obsDownload()'); await dors(1800);
    const neuf = await ouvre();
    const s = w.eval("store.get('obs', null)"), attendu = s.vigieau.usages.length;
    // Relevé d'avant la correction : première ligne seule, sans marque.
    delete s.vigieau.entier; s.vigieau.usages = s.vigieau.usages.map(([n, x]) => [n, x.split('\\n')[0]]);
    w.__s = s; w.eval("store.set('obs', window.__s)");
    const ancien = await ouvre();
    // Le dernier fichier décrit une autre zone, ou n'existe plus : le relevé reste affiché.
    z[0].nom = 'Autre zone'; const autre = await ouvre();
    w.Donnees.read = n => n === 'o_vigieau.json' ? '' : lit(n); const absent = await ouvre();
    return JSON.stringify({ neuf, ancien, autre, absent, attendu, erreurs: window.__errors }); })()`));
  for (const k of ['neuf', 'ancien']) {
    const p = r[k];
    verifie(p.n === r.attendu && p.n > 3, `${k} : ${p.n} consignes sur ${r.attendu}`);
    verifie(/^Interdiction\.\nSauf pour les usages commerciaux/.test(p.textes[0]), `${k} : exception perdue : ${p.textes[0]}`);
    verifie(p.textes[1].endsWith('FIN-DE-CONSIGNE'), `${k} : fin de la consigne longue perdue`);
    verifie(p.textes[2].includes('<img src=x') && !p.img && !p.xss, `${k} : texte mal échappé`);
    verifie(p.large && !p.coupe, `${k} : débordement`);
  }
  for (const k of ['autre', 'absent']) verifie(r[k].textes[0] === 'Interdiction.' && r[k].n === r.attendu, `${k} : relevé enregistré attendu`);
  verifie(!r.erreurs.length, `erreurs de la page : ${r.erreurs}`);
  await app.fermer();
}
if (echecs.length) { console.error(echecs.join('\n')); process.exit(1); }
console.log(`VigiEau : toutes les lignes gardées${port ? ', affichage vérifié' : ''}.`);
process.exit(0);
