// Mode d'emploi en anglais : libellés cités et boutons « ? ».
// node tools/test-guide-en.mjs [--liste]
// 1. Chaque libellé cité en gras, entre guillemets, en lien ou en titre dans content/fr/Guide.md, s'il est un texte de l'interface
//    (langue-en.js), doit être cité au même endroit de content/en/Guide.md avec sa traduction exacte.
// 2. Un libellé français écrit dans le code mais absent de langue-en.js est signalé.
// --liste montre les passages en gras ou entre guillemets qui ne sont pas des textes de l'interface.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { codeApp } from './sources-app.mjs';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r/g, '');
const EN = vm.runInNewContext(lire('app/src/main/assets/www/langue-en.js') + ';TEXTES_EN');
const net = s => s.replace(/[’‘]/g, "'").replace(/[\u00a0\u202f\s]+/g, ' ').replace(/[.…:]+$/, '').trim().toLowerCase();
const trad = new Map();
for (const [k, v] of Object.entries(EN)) {
  const [a, b] = [k.replace(/§.*$/, '').split('|'), v.split('|')];
  a.forEach((x, i) => { const n = net(x); (trad.get(n) || trad.set(n, new Set()).get(n)).add(net(b[i] ?? b[0])); });
}
// Mots qui ressemblent à un libellé sans en être un à cet endroit : { ligne: [français, …] }.
const LIBRES = JSON.parse(lire('tools/test-guide-en.json'));
const R = [['gras', /\*\*([^*\n]+)\*\*/g, /\*\*([^*\n]+)\*\*/g], ['cité', /« ([^»\n]+?) »/g, /“([^”\n]+?)”/g], ['lien', /(?<!!)\[([^\]\n]+)\]\(/g, /(?<!!)\[([^\]\n]+)\]\(/g], ['titre', /^#+ (.+)$/g, /^#+ (.+)$/g]];
const fr = lire('content/fr/Guide.md').split('\n'), en = lire('content/en/Guide.md').split('\n');
const code = net(codeApp());
const echecs = [], hors = [], vus = new Set();
let n = 0;
fr.forEach((l, i) => {
  for (const [sorte, rf, re] of R) {
    const a = [...l.matchAll(rf)].map(m => m[1]), b = [...(en[i] || '').matchAll(re)].map(m => m[1]);
    if (a.length !== b.length) { echecs.push(`${i + 1} : ${a.length} ${sorte} en français, ${b.length} en anglais`); continue; }
    a.forEach((x, j) => {
      const pf = x.split(' › '), pe = b[j].split(' › ');
      pf.forEach((p, k) => {
        const t = trad.get(net(p));
        if (LIBRES[i + 1]?.includes(p)) { vus.add(`${i + 1}|${p}`); return; }
        if (t) { n++; if (!t.has(net(pe[k] || ''))) echecs.push(`${i + 1} : « ${p} » → “${pe[k]}”, dans l'app “${[...t].join('” ou “')}”`); }
        else if (net(p) !== net(pe[k] || '') && (code.includes(`'${net(p)}'`) || code.includes(`>${net(p)}<`))) echecs.push(`${i + 1} : « ${p} » écrit dans le code sans traduction (“${pe[k]}”)`);
        else hors.push(`${i + 1} ${sorte} : ${p} → ${pe[k]}`);
      });
    });
  }
});
for (const [l, xs] of Object.entries(LIBRES)) for (const x of xs) if (!vus.has(`${l}|${x}`)) echecs.push(`${l} : exception « ${x} » qui n'existe plus`);
if (process.argv.includes('--liste')) console.log(hors.join('\n'));
if (echecs.length) { console.error(`${echecs.length} écart(s) :\n${echecs.map(e => `- ligne ${e}`).join('\n')}`); process.exit(1); }
console.log(`Mode d'emploi en anglais : ${n} libellés cités identiques à ceux de l'app, ${hors.length} passages hors interface.`);
