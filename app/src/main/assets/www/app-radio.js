// ----- Page Radio -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Stations et fréquences restent dans app-divers.js : le Plan familial les affiche même sans ce module.
const DEPTS = [['01','Ain'],['02','Aisne'],['03','Allier'],['04','Alpes-de-Haute-Provence'],['05','Hautes-Alpes'],['06','Alpes-Maritimes'],['07','Ardèche'],['08','Ardennes'],['09','Ariège'],['10','Aube'],['11','Aude'],['12','Aveyron'],['13','Bouches-du-Rhône'],['14','Calvados'],['15','Cantal'],['16','Charente'],['17','Charente-Maritime'],['18','Cher'],['19','Corrèze'],['2A','Corse-du-Sud'],['2B','Haute-Corse'],['21','Côte-d\'Or'],['22','Côtes-d\'Armor'],['23','Creuse'],['24','Dordogne'],['25','Doubs'],['26','Drôme'],['27','Eure'],['28','Eure-et-Loir'],['29','Finistère'],['30','Gard'],['31','Haute-Garonne'],['32','Gers'],['33','Gironde'],['34','Hérault'],['35','Ille-et-Vilaine'],['36','Indre'],['37','Indre-et-Loire'],['38','Isère'],['39','Jura'],['40','Landes'],['41','Loir-et-Cher'],['42','Loire'],['43','Haute-Loire'],['44','Loire-Atlantique'],['45','Loiret'],['46','Lot'],['47','Lot-et-Garonne'],['48','Lozère'],['49','Maine-et-Loire'],['50','Manche'],['51','Marne'],['52','Haute-Marne'],['53','Mayenne'],['54','Meurthe-et-Moselle'],['55','Meuse'],['56','Morbihan'],['57','Moselle'],['58','Nièvre'],['59','Nord'],['60','Oise'],['61','Orne'],['62','Pas-de-Calais'],['63','Puy-de-Dôme'],['64','Pyrénées-Atlantiques'],['65','Hautes-Pyrénées'],['66','Pyrénées-Orientales'],['67','Bas-Rhin'],['68','Haut-Rhin'],['69','Rhône'],['70','Haute-Saône'],['71','Saône-et-Loire'],['72','Sarthe'],['73','Savoie'],['74','Haute-Savoie'],['75','Paris'],['76','Seine-Maritime'],['77','Seine-et-Marne'],['78','Yvelines'],['79','Deux-Sèvres'],['80','Somme'],['81','Tarn'],['82','Tarn-et-Garonne'],['83','Var'],['84','Vaucluse'],['85','Vendée'],['86','Vienne'],['87','Haute-Vienne'],['88','Vosges'],['89','Yonne'],['90','Territoire de Belfort'],['91','Essonne'],['92','Hauts-de-Seine'],['93','Seine-Saint-Denis'],['94','Val-de-Marne'],['95','Val-d\'Oise']];
const setPims = (k, v) => store.set('pims', { ...pims(), [k]: v });
function renderRadio() {
  const p = pims();
  const dep = p.dep || '';
  const st = stationsFor(dep);
  renderPage(t('Radio'), `<div class="notes">
    <select id="rdep" class="wide-select" aria-label="${t('Département')}"><option value="">${t('Département')}</option>${DEPTS.map(([c, n]) =>
      `<option value="${c}"${c === dep ? ' selected' : ''}>${c} · ${n}</option>`).join('')}</select>
    ${dep ? `<div class="plist">${st.length ? st.map(s => `<div class="app"><div><b>${s.name}</b>${s.fm.length
        ? `<span class="rfm">${s.fm.map(f => `${fmtMhz(f)} MHz`).join(' · ')}</span><span>${t('à {ville}', { ville: escapeHtml(ICI_FM[dep].v) })}</span>` : ''}${s.part ? `<span>${t('Reçue dans une partie du département')}</span>` : ''}</div></div>`).join('')
      : `<div class="app"><div><b>${t('Pas de station ici dédiée')}</b><span>${t('Station d\'un département voisin, France Inter ou franceinfo')}</span></div></div>`}</div>` : ''}
    ${dep && ICI_FM[dep] && Object.keys(ICI_FM[dep].a || {}).length ? `<h2 class="wx-h">${t('Aussi reçue à {ville}', { ville: escapeHtml(ICI_FM[dep].v) })}</h2><div class="plist">${Object.entries(ICI_FM[dep].a).map(([n, fs]) =>
      `<div class="app"><div><b>${escapeHtml(n)}</b><span class="rfm">${fs.map(f => `${fmtMhz(f)} MHz`).join(' · ')}</span></div></div>`).join('')}</div>` : ''}
    <label class="field"><span>${t('Fréquence notée')}</span><input id="rfreq" inputmode="decimal" placeholder="${escapeHtml(mainFreq(dep) || t('ex. 98,7 MHz'))}" value="${escapeHtml(p.freq || '')}"></label>
    <div class="actions"><button class="btn solid" id="rfm">${t('Radio FM du téléphone')}</button>
      <a class="btn" href="https://www.radiofrance.com/frequences" id="rweb">${t('Fréquences en ligne')}</a></div>
    <p class="wx-err" id="rnofm" hidden>${t('Pas de radio FM sur ce téléphone')}</p>
  </div>`);
  $('#rdep').onchange = () => { setPims('dep', $('#rdep').value); renderRadio(); };
  $('#rfreq').oninput = () => setPims('freq', $('#rfreq').value);
  $('#rfm').onclick = () => { const ok = window.Device && Device.openFm(); $('#rnofm').hidden = !!ok; };
  $('#rweb').onclick = e => { e.preventDefault(); if (window.Device) Device.openUrl('https://www.radiofrance.com/frequences'); };
}
window.renderRadio = renderRadio; // page ouverte par app.js (TOOLS)
