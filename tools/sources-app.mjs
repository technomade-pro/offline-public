// Code de l'application lu par les outils (build-content, build-epub, audit), dans l'ordre de chargement de index.html.
// app.js peut être seul ou découpé en app-*.js : les outils n'ont pas à le savoir.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const www = new URL('../app/src/main/assets/www/', import.meta.url);
export const lireScript = f => readFileSync(fileURLToPath(new URL(f, www)), 'utf8');
// Scripts écrits à la main, sans content.js (généré) ni les données de carte/.
export const scriptsPage = () => [...lireScript('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => f !== 'content.js' && !f.includes('/'));
// Parmi eux, les modules (type="module") : leurs noms sont privés, sauf ceux posés sur window.
export const modulesPage = () => [...lireScript('index.html').matchAll(/<script src="([^"]+)" type="module"/g)].map(m => m[1]);
export const codeApp = () => {
  const morceaux = scriptsPage().filter(f => /^app(-[a-z]+)?\.js$/.test(f));
  if (!morceaux.includes('app.js')) throw new Error('app.js absent de index.html');
  return morceaux.map(lireScript).join('');
};
