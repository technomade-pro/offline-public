// Termes médicaux en anglais : traduction par tranches de termes-medicaux.js, qui n'est pas modifié.
// node tools/termes-en.mjs lire [<début> <fin>]     termes à traduire, un par ligne : numéro|mot|nature|définitions séparées par « ¦ »
//                                                   (« ~ » : définition traduite d'office ou déjà traduite ailleurs)
// node tools/termes-en.mjs ajouter <fichier> <nom>  lit « numéro|équivalent anglais|définitions », contrôle et écrit content/termes-en/<nom>.json
//                                                   (« ?raison » : doute, la définition reste en français ; équivalent vide : incertain)
// node tools/termes-en.mjs construire               écrit www/termes-medicaux-en.js et docs/relecture-termes-medicaux-anglais.md
// node tools/termes-en.mjs etat                     ce qui reste à traduire
// Une tranche : [[mot, nature, empreinte des définitions françaises, équivalent, [définition, { doute } ou null]]…]. L'empreinte écarte
// une traduction dont la définition française a changé.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const www = new URL('../app/src/main/assets/www/', import.meta.url), dossier = new URL('../content/termes-en/', import.meta.url);
const w = {};
new Function('window', readFileSync(new URL('termes-medicaux.js', www), 'utf8'))(w);
const T = w.TERMES;
const empreinte = t => createHash('sha256').update(t[2].map(d => d[1]).join('\n')).digest('hex').slice(0, 8);
const cle = (mot, nature, e) => `${mot}|${nature}|${e}`;
if (!existsSync(dossier)) mkdirSync(dossier);
const tranches = readdirSync(dossier).filter(f => /^\d+\.json$/.test(f)).sort();
const faits = new Map(), connues = new Map();
for (const f of tranches) for (const x of JSON.parse(readFileSync(new URL(f, dossier), 'utf8'))) faits.set(cle(x[0], x[1], x[2]), x);
T.forEach(t => { const x = faits.get(cle(t[0], t[1], empreinte(t))); if (x) t[2].forEach((d, i) => { if (typeof x[4][i] === 'string') connues.set(d[1], x[4][i]); }); });

// Renvois : le mot cité est une entrée du dictionnaire, il reste en français.
const RENVOIS = [[/^Synonymes? (?:de |du |d[’'])(.+?)\.?$/, 'Synonym of'], [/^Variante orthographique (?:de |du |d[’'])(.+?)\.?$/, 'Spelling variant of'],
  [/^Variante (?:de |du |d[’'])(.+?)\.?$/, 'Variant of'], [/^Ancienne dénomination (?:de la |de l[’']|des |du |de )(.+?)\.?$/, 'Former name of the'],
  [/^Abréviation (?:de |du |d[’'])(.+?)\.?$/, 'Abbreviation of']];
function doffice(fr) {
  if (connues.has(fr)) return connues.get(fr);
  for (const [r, en] of RENVOIS) { const m = fr.match(r); if (m && m[1].length < 70 && !/[.,;:(]/.test(m[1])) return `${en} ${m[1]}.`; }
  return null;
}
const ab = { nom: 'n', 'adj.': 'a', verbe: 'v' };
const ROMAINS = { I: 1, V: 5, X: 10, L: 50, C: 100 };
const romain = r => [...r].reduce((s, c, i) => s + (ROMAINS[c] < (ROMAINS[r[i + 1]] || 0) ? -1 : 1) * ROMAINS[c], 0);
// Nombres écrits en chiffres, siècles romains compris, triés ; « 1 000 » et « 1,000 » se valent.
const nombres = s => (s.replace(/(?<![\p{L}\d])([IVX]+)\s?(?:ᵉʳ|ᵉ|ème|er|e)(?=[\s-]*si[èe]cle)/gu, (m, r) => ` ${romain(r)} `).replace(/(\d)[\s\u00a0\u202f,](?=\d{3}(?!\d))/g, '$1').match(/\d+/g) || []).sort().join(' ');
const FRANCAIS = /\b(?:qui|dans|avec|sont|une|des|pour|les|aux|chez|cette|dont|leur|plusieurs|maladie|muscle (?:droit|petit|grand)|est)\b/i;

const [commande, a, b] = process.argv.slice(2);
if (commande === 'lire') {
  // Sans numéros : la suite de ce qui reste, limitée à 28 000 caractères.
  let taille = 0;
  for (let i = +a || 0; i < Math.min(+b || T.length, T.length) && (b || taille < 28000); i++) {
    const t = T[i];
    if (faits.has(cle(t[0], t[1], empreinte(t)))) continue;
    const l = (`${i}|${t[0]}|${ab[t[1]] ?? t[1]}|${t[2].map(d => doffice(d[1]) ? '~' + d[1] : d[1]).join(' ¦ ')}`);
    console.log(l);
    taille += l.length + 1;
  }
} else if (commande === 'ajouter') {
  const sortie = [], erreurs = [], avis = [];
  for (const l of readFileSync(a, 'utf8').split('\n').filter(x => x.trim())) {
    const m = l.match(/^(\d+)\|([^|]*)\|(.*)$/), t = m && T[+m[1]];
    if (!t) { erreurs.push(`ligne illisible : ${l.slice(0, 80)}`); continue; }
    const en = m[3].split(' ¦ ').map(x => x.trim());
    if (en.length !== t[2].length) { erreurs.push(`${m[1]} ${t[0]} : ${t[2].length} définitions, ${en.length} traduites`); continue; }
    const defs = en.map((x, i) => {
      const fr = t[2][i][1];
      if (x.startsWith('?')) return { doute: x.slice(1) };
      const v = x === '~' || !x ? doffice(fr) : x.replace(/'/g, '’').replace(/^!/, '');
      if (!v) { erreurs.push(`${m[1]} ${t[0]} : définition vide`); return null; }
      if (x[0] !== '!') {
        if (nombres(fr) !== nombres(v)) erreurs.push(`${m[1]} ${t[0]} : nombres [${nombres(fr)}] / [${nombres(v)}] : ${fr} → ${v}`);
        if (!doffice(fr) && FRANCAIS.test(v)) avis.push(`${m[1]} ${t[0]} : français ? ${v}`);
        const r = v.length / fr.length;
        if (fr.length > 40 && (r < 0.45 || r > 1.6)) avis.push(`${m[1]} ${t[0]} : longueur ${r.toFixed(2)} : ${fr} → ${v}`);
      }
      return v;
    });
    sortie.push([t[0], t[1], empreinte(t), m[2].trim().replace(/'/g, '’').replace(/^!/, ''), defs]);
  }
  if (avis.length) console.log(avis.join('\n'));
  if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
  writeFileSync(new URL(`${b}.json`, dossier), `[\n${sortie.map(x => JSON.stringify(x)).join(',\n')}\n]\n`);
  console.log(`${sortie.length} termes dans content/termes-en/${b}.json`);
} else if (commande === 'construire') {
  const E = JSON.parse(readFileSync(new URL('etiquettes.json', dossier), 'utf8'));
  for (const t of T) for (const [genre, x] of [['natures', t[1]], ...t[2].map(d => ['domaines', d[0]])]) if (x && !E[genre][x]) throw new Error(`étiquette sans traduction : ${x}`);
  let n = 0;
  const doutes = [];
  // Même ordre que TERMES : [équivalent, définition…], une définition absente vaut 0 (affichée en français) ; 0 pour un terme non traduit.
  const out = T.map(t => {
    const x = faits.get(cle(t[0], t[1], empreinte(t)));
    if (!x) return 0;
    n++;
    x[4].forEach((d, i) => { if (d && d.doute !== undefined) doutes.push(`- **${t[0]}** (${t[1]}) : « ${t[2][i][1]} »${d.doute ? ` Doute : ${d.doute}.` : ''}`); });
    return [x[3], ...x[4].map(d => typeof d === 'string' ? d : 0)];
  });
  const js = `// Généré par tools/termes-en.mjs : Wiktionnaire (CC BY-SA), traduit par Offline. Ne pas modifier : corriger content/termes-en/.\n` +
    `window.TERMES_EN = ${JSON.stringify({ ...E, termes: out })};\n`;
  writeFileSync(new URL('termes-medicaux-en.js', www), js);
  const sans = out.filter(x => x && !x[0]).length;
  writeFileSync(new URL('../docs/relecture-termes-medicaux-anglais.md', import.meta.url), `# Termes médicaux en anglais : à relire

Traductions : \`content/termes-en/\`, une ligne par terme. Après une correction : \`node tools/termes-en.mjs construire\`, puis \`node tools/test-termes-en.mjs\`.

- ${n} termes traduits sur ${T.length} ; ${sans} n'ont pas d'équivalent anglais sûr : seul le terme français s'affiche, avec sa définition en anglais.
- Relecture par un professionnel de santé anglophone nécessaire avant toute diffusion publique.

## Définitions laissées en français (${doutes.length})

${doutes.join('\n')}
`);
  console.log(`${n} termes traduits sur ${T.length}, ${sans} sans équivalent, ${doutes.length} définitions laissées en français, ${(Buffer.byteLength(js) / 1024).toFixed(0)} Ko`);
} else if (commande === 'etat') {
  const reste = T.map((t, i) => faits.has(cle(t[0], t[1], empreinte(t))) ? -1 : i).filter(i => i >= 0);
  console.log(`${T.length - reste.length} termes traduits sur ${T.length} ; premier à traduire : ${reste[0] ?? 'aucun'}`);
} else { console.error('lire, ajouter, construire ou etat'); process.exit(1); }
