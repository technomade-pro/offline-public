// ----- Page Sauvegarde : export, import et choix du dossier -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// La copie automatique, les clés gardées ou écartées et les réponses d'Android (onBackup) restent dans app-divers.js :
// elles servent dès l'ouverture, même sans ce module.
function renderBackup() {
  const dir = window.Sauvegarde ? Sauvegarde.folder() : '', last = window.Sauvegarde ? Sauvegarde.last() : 0;
  renderPage(t('Sauvegarde'), `<div class="notes">
    <div class="actions"><button class="btn solid" id="bkexp">${t('Exporter mes données')}</button><button class="btn" id="bkimp">${t('Importer une sauvegarde')}</button></div>
    <div id="bkload"></div>
    <h2 class="wx-h">${t('Sauvegarde automatique')}</h2>
    <div class="plist">${switchRow({ title: t('Sauvegarde automatique'), sub: dir && !backupOn() ? t('Coupée') : '', ic: 'backup', on: backupOn(), id: 'bkauto' })}
      <button class="prow" id="bkdir">${pic('folder')}<span>${dir ? escapeHtml(dir) : t('Choisir un dossier')}${dir && last ? `<small>${pedoWhen(last)}</small>` : ''}</span><i class="chev" aria-hidden="true">${CHEV}</i></button></div></div>`);
  $('#bkexp').onclick = () => { if (window.Sauvegarde) Sauvegarde.export(backupLocal()); };
  $('#bkimp').onclick = () => { if (window.importReprise && window.Sauvegarde) Sauvegarde.pick(); };
  backupWire($('#bkauto'), renderBackup);
  $('#bkdir').onclick = () => { if (window.Sauvegarde) Sauvegarde.chooseFolder(); };
}
// Parties d'une sauvegarde, cochées à l'import : clés de la page, plus traces et historique des pas (Android).
// « Réglages et le reste » : toutes les autres clés.
const BACKUP_PARTS = [['Notes', ['notes']], ['Tâches', ['todos']], ['Calendrier', ['events']], ['Points', ['points']], ['Traces', [], 'traces'],
  ['Podomètre', ['pedoSess', 'pedo'], 'pas'], ['Favoris', ['favs']], ['Coches des fiches', ['tasks']], ['Plan familial de mise en sûreté', ['pfms', 'pims']],
  ['Kit d\'urgence', ['kit']], ['Stock', ['stock', 'stockBase']]];
const BACKUP_KEYS = new Set(BACKUP_PARTS.flatMap(([, k]) => k));
function backupSummary(text) {
  let o;
  try { o = JSON.parse(text); } catch { return; }
  const L = o.local || {};
  const len = k => { try { const v = JSON.parse(L[k]); return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : v ? 1 : 0; } catch { return L[k] ? 1 : 0; } };
  const traces = Object.keys((o.traces && o.traces.meta) || {}).length, jours = Object.keys((o.pas && o.pas.d) || {}).length;
  const rows = BACKUP_PARTS.map(([l, keys, java], i) => [i, t(l), java === 'traces' ? traces : java === 'pas' ? len('pedoSess') + jours : keys.reduce((n, k) => n + len(k), 0)]);
  const autres = Object.keys(L).filter(k => !BACKUP_KEYS.has(k) && !BACKUP_SKIP.test(k)).length;
  if (autres) rows.push(['r', t('Réglages et le reste'), autres]);
  const el = $('#bkload');
  if (!el) return;
  el.innerHTML = `<h2 class="wx-h">${t('Sauvegarde du {date}', { date: pedoWhen(o.date) })}</h2>
    <div class="plist">${rows.filter(([, , n]) => n).map(([i, l, n]) => `<label class="prow"><span>${l}<small>${n}</small></span><input type="checkbox" data-bk="${i}" checked></label>`).join('')}</div>
    <div class="actions"><button class="btn solid" id="bkgo">${t('Remplacer mes données')}</button></div>`;
  const coches = () => [...el.querySelectorAll('[data-bk]:checked')].map(c => c.dataset.bk);
  el.querySelectorAll('[data-bk]').forEach(c => c.onchange = () => { $('#bkgo').disabled = !coches().length; });
  armDelete($('#bkgo'), t('Remplacer mes données'), () => {
    const on = coches();
    if (!on.length) return;
    const parts = on.filter(i => i !== 'r').map(i => BACKUP_PARTS[i]);
    // Les données téléchargées sur ce téléphone sont gardées ; les parties cochées viennent de la sauvegarde.
    const keys = new Set(parts.flatMap(p => p[1]));
    const pris = k => !BACKUP_SKIP.test(k) && (keys.has(k) || on.includes('r') && !BACKUP_KEYS.has(k));
    // État complet voulu : la sauvegarde pour les parties cochées, l'état actuel pour le reste. Une reprise le remet tel quel.
    const ici = { ...localStorage }, pose = {};
    Object.entries(ici).forEach(([k, v]) => { if (!BACKUP_SKIP.test(k) && !pris(k)) pose[k] = v; });
    Object.entries(L).forEach(([k, v]) => { if (pris(k)) pose[k] = v; });
    // Place de la page (5 millions de caractères environ), données téléchargées comprises.
    const taille = o => Object.entries(o).reduce((n, [k, v]) => n + k.length + v.length, 0);
    if (Object.values(pose).some(v => typeof v !== 'string')) return toast(t('Sauvegarde abîmée : rien n’a été remplacé'));
    if (taille(pose) + taille(Object.fromEntries(Object.entries(ici).filter(([k]) => BACKUP_SKIP.test(k)))) > 5e6) return toast(t('Sauvegarde trop grande : rien n’a été remplacé'));
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    let r = '';
    try { r = Sauvegarde.importPreparer(JSON.stringify({ id, garde: BACKUP_SKIP.source, pose }), parts.some(p => p[2] === 'traces'), parts.some(p => p[2] === 'pas')); } catch (e) { console.error(e); }
    if (r === 'fichier') return toast(t('Sauvegarde abîmée : rien n’a été remplacé'));
    if (r === 'place') return toast(t('Mémoire du téléphone presque pleine : rien n’a été remplacé'));
    if (r !== 'ok') return toast(t('Échec de l\x27import'));
    // La copie est prête : la page se recharge et termine l'import avant de lire ses données (reprise.js).
    window.importAttente = { besoin: 0 };
    location.replace('#/');
    location.reload();
  });
}
window.renderBackup = renderBackup; // page ouverte par app.js (TOOLS), et onBackup
window.backupSummary = backupSummary; // fichier importé (onBackup)
