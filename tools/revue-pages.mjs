// Revue visuelle de la refonte : capture chaque page au format téléphone dans un dossier, pour un thème et une couleur donnés.
// Usage : node tools/revue-pages.mjs <dossier> [dark|light|night] [couleur] [port] [routes…]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { sleep, ouvrirApp } from './harnais.mjs';

const [out, theme = 'dark', couleur = 'desert', port = '8377', ...only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { cdp, js, fermer } = await ouvrirApp({ port, debugPort: Number(process.env.CDP_PORT) || 9335 });
await cdp('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 1, mobile: true });
await js(`(() => { const w = __w; w.localStorage.setItem('theme', JSON.stringify(${JSON.stringify(theme)})); w.localStorage.setItem('couleur', JSON.stringify(${JSON.stringify(couleur)}));
  w.document.querySelector('.boot-skip')?.click(); w.document.getElementById('boot')?.remove(); w.eval('applyTheme(); route()'); return 1; })()`);
await sleep(800);
export const ROUTES = ['/', '/outils', '/reglages', '/bibliotheque', '/c/Encyclopedie', '/manuel', '/boussole', '/meteo', '/ciel', '/soleil', '/foudre', '/eau', '/niveau',
  '/podometre', '/sonometre', '/luxmetre', '/vitesse', '/antennes', '/satellites', '/notes', '/taches', '/calendrier', '/stock', '/conversion', '/radio',
  '/actualiser', '/trajet', '/calculatrice', '/partager', '/sauvegarde', '/urgence', '/carburants', '/points', '/morse', '/traduction', '/dictionnaire',
  '/lsf', '/pims', '/kit', '/risques', '/ressources', '/observatoire', '/documents', '/medicaments', '/carte', '/applis', '/notifications', '/annonces',
  '/historique', '/lampe', '/sifflet', '/accueil', '/trace', '/map-dl'];
const errs = [];
for (const r of only.length ? only : ROUTES) {
  const e = await js(`(async () => { const w = __w; w.__errs = []; w.onerror = m => w.__errs.push(String(m)); w.document.querySelectorAll('.modal').forEach(m => m.remove());
    w.location.hash = '#' + ${JSON.stringify(r)}; await new Promise(r => setTimeout(r, 1300)); w.scrollTo(0, 0); return w.__errs; })()`).catch(x => [String(x)]);
  if (e?.length) errs.push([r, e]);
  const h = Math.min(2200, await js('__w.document.documentElement.scrollHeight'));
  const s = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 360, height: Math.max(740, h), scale: 1 } });
  writeFileSync(path.join(out, (r.replace(/\//g, '_') || '_') + '.png'), Buffer.from(s.result.data, 'base64'));
}
console.log(JSON.stringify(errs));
await fermer();
