// ----- Page Tout télécharger -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// La file, sa reprise et la proposition à l'ouverture restent dans tout.js : elles marchent même sans ce module.
let toutTimer = null;
function toutMoment() {
  const l = TOUT_MOMENT.map(lastSync), run = refreshing && TOUT_MOMENT.some(k => refreshing[k] === null), t = l.every(Boolean) ? Math.min(...l) : 0;
  return { run, t };
}
function renderTout() {
  clearInterval(toutTimer);
  if (!toutPeut()) return renderPage(t('Tout télécharger'), `<p class="empty">${t('Indisponible sur cette version')}</p>`);
  const f = toutFile();
  if (f && f.noms.length) return toutRenderFile(f);
  const dep = toutDep(), e = carteEtat(), echecs = f && f.echecs ? f.echecs.length : 0;
  const choix = `<label class="prow td-dep">${pic('pin')}<span>${t('Département')}</span><select id="tddep" aria-label="${t('Département')}">${dep ? '' : `<option value="">${t('Choisir')}</option>`}${CARTE_DEPS.map(([c]) => `<option value="${c}"${c === dep ? ' selected' : ''}>${uiEsc(carteDepNom(c))}</option>`).join('')}</select></label>`;
  const portee = dep && toutPortee(dep, e), manque = dep ? toutManque(portee, dep, e) : [], reste = toutReste(manque, e), tient = dep && toutTient(portee, dep, e), m = toutMoment();
  const seg = p => {
    const r = toutReste(toutNoms(p, dep), e), n = toutNbDeps(p, dep), non = r && !toutTient(p, dep, e);
    return `<button class="td-o${p === portee ? ' on' : ''}" data-tdp="${p}" aria-pressed="${p === portee}"${non ? ' disabled' : ''}><b>${TOUT_NOM[p]}</b><small>${non ? t('Espace insuffisant') : r ? carteOctets(r) : t('Prêt')} · ${t('{n} dép.', { n })}</small></button>`;
  };
  renderPage(t('Tout télécharger'), `<div class="notes tout">
    ${dep ? `<div class="td-seg" role="group" aria-label="${t('Étendue')}">${toutPortees(dep, e).map(seg).join('')}</div>` : `<p class="td-n">${t('Choisissez votre département pour commencer.')}</p>`}
    <div class="plist">${choix}</div>
    ${echecs ? `<p class="td-n td-ko">${t('{n} fichier non reçu. Relancez le téléchargement pour réessayer.|{n} fichiers non reçus. Relancez le téléchargement pour réessayer.', { n: echecs })}</p>` : ''}
    ${dep ? `<p class="td-n">${manque.length ? tient ? toutPlace(reste, e) : t('Espace insuffisant : {libre} libres, {besoin} nécessaires', { libre: carteOctets(e.libre), besoin: carteOctets(reste + TOUT_RESERVE[portee]) }) : t('Tout est prêt : cette zone fonctionne sans réseau.')}</p>
    <h2 class="set-h">${t('Dans cet ordre')}</h2><div class="plist">
      ${listRow({ title: t('Données du moment'), sub: m.t ? `${t('Météo, lieux, risques, antennes')} · ${ago(Date.now() - m.t)}` : t('Météo, lieux, risques, antennes'), trail: t('quelques Mo'), ic: 'sync' })}
      ${toutEtapes(portee, dep).map(x => {
        const r = toutReste(x.noms, e);
        return listRow({ title: x.titre, sub: x.sub, trail: r ? carteOctets(r) : t('Prêt'), ic: x.ic });
      }).join('')}</div>
    <div class="plist">${switchRow({ title: t('Wi-Fi seulement'), sub: t('Cartes et langues'), ic: 'down', on: wifiSeul(), id: 'tdwifi' })}</div>
    <div class="actions">${btn(manque.length ? t('Télécharger · {taille}', { taille: carteOctets(reste) }) : t('Tout est prêt'), { kind: 'solid', id: 'tdgo', disabled: !manque.length || !tient })}</div>` : ''}</div>`);
  $('#tddep').onchange = ev => { store.set('toutDep', ev.target.value); renderTout(); };
  document.querySelectorAll('[data-tdp]').forEach(b => b.onclick = () => { store.set('toutPortee', b.dataset.tdp); renderTout(); });
  if (!dep) return;
  $('#tdwifi').onclick = () => wifiRegle(() => { const b = $('#tdwifi'); if (b) switchSet(b, wifiSeul()); });
  $('#tdgo').onclick = () => toutLance(portee, dep);
}
// Pendant le téléchargement : la page se met à jour toute seule, sans se reconstruire (le focus et le défilement restent).
function toutRenderFile(f) {
  const dep = toutDep() || f.noms[0].split('-')[0], portee = store.get('toutPortee', 'region');
  const etapes = CARTE_CAT[dep] ? toutEtapes(portee, dep) : [];
  const ligne = (id, ic, titre) => `<div class="prow td-row" data-td="${id}">${pic(ic)}<span>${uiEsc(titre)}<small></small><div class="prog idle" hidden><i></i></div></span><small></small></div>`;
  renderPage(t('Tout télécharger'), `<div class="notes tout"><div class="td-big"><b id="tdpc"></b><small id="tdoct"></small></div>
    <div class="prog lg" id="tdbar" role="progressbar" aria-label="${t('Avancement')}" aria-valuemin="0" aria-valuemax="100"><i></i></div>
    <p class="td-n" id="tdtxt" role="status"></p>
    <div class="plist">${ligne('moment', 'sync', t('Données du moment'))}${etapes.map(x => ligne(x.id, x.ic, x.titre)).join('')}</div>
    <div class="actions">${btn(t('Arrêter'), { id: 'tdstop' })}${btn(t('Pause'), { kind: 'solid', id: 'tdpause' })}</div></div>`);
  $('#tdstop').onclick = () => uiConfirm(t('Arrêter le téléchargement ?'), t('Ce qui est déjà reçu reste sur le téléphone. Vous pourrez reprendre plus tard.'), t('Arrêter'), () => { Cartes.toutCommande('arrete'); renderTout(); });
  $('#tdpause').onclick = () => {
    const s = toutFile();
    if (!s) return renderTout();
    if (s.pause || !s.active) {
      const go = () => { if (s.seul && carteLimite()) Cartes.toutCommande('libre'); if (!Cartes.toutCommande('reprend')) toast(t('Téléchargement impossible')); toutMaj(); };
      return carteAccord(s.noms, go);
    }
    Cartes.toutCommande('pause');
    toutMaj();
  };
  const maj = () => {
    if (!location.hash.startsWith('#/tout') || !$('#tdpc')) return clearInterval(toutTimer);
    const s = toutFile();
    if (!s || !s.noms.length) return renderTout();
    const e = carteEtat(), reste = toutReste(s.noms, e), pc = Math.floor(toutPart(s, e) * 100), arret = s.pause || !s.active || s.motif;
    // Vitesse lissée ; elle repart de zéro après un arrêt.
    const v = toutVitesse, now = Date.now();
    if (arret) toutVitesse = null;
    else if (!v) toutVitesse = { t: now, reste, v: 0 };
    else if (now - v.t > 3000) { const x = Math.max(0, v.reste - reste) / (now - v.t) * 1000; toutVitesse = { t: now, reste, v: v.v ? v.v * 0.7 + x * 0.3 : x }; }
    const eta = toutVitesse && toutVitesse.v > 1e4 ? ` · ${t('encore {duree}', { duree: toutDuree(reste / toutVitesse.v) })}` : '';
    $('#tdpc').textContent = t('{n} %', { n: pc });
    $('#tdoct').textContent = `${t('{a} sur {b}', { a: carteOctets(Math.max(0, s.total - reste)), b: carteOctets(s.total) })}${eta}`;
    $('#tdbar i').style.width = `${pc}%`;
    $('#tdbar').classList.toggle('idle', !!arret);
    $('#tdbar').setAttribute('aria-valuenow', pc);
    const txt = arret ? `${t(toutEtatTxt(s))}. ${t('Ce qui est marqué « Prêt » fonctionne déjà.')}` : t('Vous pouvez éteindre l’écran. En cas de coupure, tout ce qui est marqué « Prêt » fonctionne déjà.');
    if ($('#tdtxt').textContent !== txt) $('#tdtxt').textContent = txt;
    $('#tdpause').textContent = s.pause || !s.active ? t('Reprendre') : t('Pause');
    const pose = (id, sub, trail, ok, part) => {
      const r = document.querySelector(`[data-td="${id}"]`);
      if (!r) return;
      const [a, b] = r.querySelectorAll('small'), p = r.querySelector('.prog');
      a.textContent = sub; a.classList.toggle('td-ok', !!ok); b.textContent = trail;
      p.hidden = part == null;
      if (part != null) p.firstChild.style.width = `${part}%`;
    };
    const m = toutMoment();
    pose('moment', m.run ? t('En cours') : m.t ? t('Prêt') : t('Incomplet : voir Synchronisation'), m.t ? ago(Date.now() - m.t) : '', !m.run && m.t);
    etapes.forEach(x => {
      const tot = x.noms.reduce((s, n) => s + (e.fichiers[n] || toutTaille(n)), 0), r = toutReste(x.noms, e), manque = x.noms.filter(n => !(n in e.fichiers));
      const faits = x.deps ? x.deps.filter(c => x.noms.some(n => n.startsWith(c + '-')) && !manque.some(n => n.startsWith(c + '-'))).length : 0, nb = x.deps ? x.deps.filter(c => x.noms.some(n => n.startsWith(c + '-'))).length : 0;
      const actif = manque.some(n => n in e.encours), part = Math.floor((1 - r / tot) * 100);
      pose(x.id, !manque.length ? t('Prêt') : x.deps && (faits || actif) ? t('{n} département sur {total}|{n} départements sur {total}', { n: faits, total: nb }) : actif ? t('En cours') : s.echecs && manque.every(n => s.echecs.includes(n)) ? t('Non reçu') : t('En attente'), carteOctets(tot), !manque.length, manque.length && (actif || part > 0) ? part : null);
    });
  };
  toutMaj = maj;
  maj();
  toutTimer = setInterval(maj, 1000);
}
window.renderTout = renderTout; // page ouverte par app.js (TOOLS), et tout.js
