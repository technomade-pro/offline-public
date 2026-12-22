// Serveur local pour tester l'app web dans un navigateur : node tools/serve.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const www = fileURLToPath(new URL('../app/src/main/assets/www/', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const port = Number(process.env.PORT) || 8377;

// Captures de la carte : CARTES=<dossier des .otiles> donne les tuiles en base64 (/tuile/<nom>/<z>/<x>/<y>), et /base64/ les
// fichiers de l'app, comme le pont Cartes d'Android. Format : voir tools/build-cartes.mjs.
const otiles = {};
function tuile(nom, z, x, y) {
  const f = otiles[nom] ||= readFileSync(join(process.env.CARTES, nom + '.otiles'));
  const cle = (BigInt(z) << 40n) | (BigInt(x) << 20n) | BigInt(y);
  for (let a = 0, b = f.readUInt32BE(8) - 1; a <= b;) {
    const m = (a + b) >> 1, i = 16 + m * 20, k = f.readBigUInt64BE(i);
    if (k < cle) a = m + 1; else if (k > cle) b = m - 1;
    else { const p = Number(f.readBigUInt64BE(i + 8)), d = f.subarray(p, p + f.readUInt32BE(i + 16)); return (f.readUInt32BE(12) & 1 ? gunzipSync(d) : d).toString('base64'); }
  }
  return '';
}

createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([\\/]\.\.)+/, '');
  try {
    const t = process.env.CARTES && path.match(/^[\\/]tuile[\\/]([\w-]+)[\\/](\d+)[\\/](\d+)[\\/](\d+)$/);
    if (t) return res.end(tuile(...t.slice(1)));
    if (/^[\\/]base64[\\/]/.test(path)) return res.end((await readFile(join(www, path.slice(8)))).toString('base64'));
    // Le test de démarrage (tools/test-demarrage.js) est servi à part : il ne fait pas partie de l'app.
    // Réponses enregistrées des services publics (tools/fixtures), pour les ponts simulés du test.
    const fix = path.match(/^[\\/]fixtures[\\/]([\w.]+)$/);
    const file = fix ? fileURLToPath(new URL('fixtures/' + fix[1], import.meta.url))
      : /^[\\/]test-demarrage\.js$/.test(path) ? fileURLToPath(new URL('test-demarrage.js', import.meta.url))
      : join(www, path.endsWith('/') || path === '\\' ? 'index.html' : path);
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': (types[extname(path)] || 'text/html') + '; charset=utf-8' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
