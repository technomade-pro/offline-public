// ----- Tout télécharger avant une coupure (162) -----
// Page #/tout, proposition à l'ouverture et ligne des Réglages. La file est tenue par Android (Telechargement.java,
// ToutService.java) : elle avance écran éteint et reprend là où elle s'est arrêtée. Ici : ce qu'il faut, dans quel ordre.
const TOUT_REGIONS = {
  'Auvergne-Rhône-Alpes': '01 03 07 15 26 38 42 43 63 69 73 74', 'Bourgogne-Franche-Comté': '21 25 39 58 70 71 89 90', Bretagne: '22 29 35 56',
  'Centre-Val de Loire': '18 28 36 37 41 45', Corse: '2A 2B', 'Grand Est': '08 10 51 52 54 55 57 67 68 88', 'Hauts-de-France': '02 59 60 62 80',
  'Île-de-France': '75 77 78 91 92 93 94 95', Normandie: '14 27 50 61 76', 'Nouvelle-Aquitaine': '16 17 19 23 24 33 40 47 64 79 86 87',
  Occitanie: '09 11 12 30 31 32 34 46 48 65 66 81 82', 'Pays de la Loire': '44 49 53 72 85', 'Provence-Alpes-Côte d’Azur': '04 05 06 13 83 84',
};
// « Carte de l'Isère », « Carte du Rhône » ; tous les autres départements : « de la ».
const TOUT_DE = { 'de l’': '01 02 03 07 08 09 10 11 12 27 28 34 35 36 37 38 60 61 89 91', 'du ': '14 15 18 25 29 30 32 39 41 45 46 47 49 56 59 62 63 67 68 69 81 82 83 84 90 94 95',
  'des ': '04 05 06 13 22 40 64 65 66 78 79 88 92', 'de ': '75' };
const toutDe = c => (Object.entries(TOUT_DE).find(([, l]) => l.split(' ').includes(c)) || ['de la '])[0] + CARTE_CAT[c].nom;
const TOUT_BASE = ['plan', 'lieux', 'adresses', 'courbes'], TOUT_MOMENT = ['meteo', 'lieux', 'risques', 'antennes'];
const TOUT_TARD = 30 * 864e5, TOUT_RESERVE = { dep: 0.5e9, region: 2e9, france: 5e9 };

const toutPeut = () => !!(window.Cartes && Cartes.toutLance && CARTE_DEPS.length);
function toutFile() { try { return toutPeut() ? JSON.parse(Cartes.toutEtat()) : null; } catch { return null; } }
const toutLigne = () => !(window.Maint && Maint.online) ? navigator.onLine : Maint.online();
const toutTaille = n => CARTE_TAILLES[n] || (n === 'energie' ? CARTE_NRJ_TAILLE : langueTaille(n));
// Département choisi à la main sur la page, sinon celui de la position.
function toutDep() {
  const c = store.get('toutDep', '');
  return CARTE_CAT[c] ? c : carteOrdre(CARTE_DEPS.map(([x]) => x)).ici || '';
}
// Les étapes, dans l'ordre du téléchargement : { id, titre, noms, deps }. portee : dep, region ou france.
function toutEtapes(portee, dep) {
  const calques = (l, k) => l.flatMap(c => k.map(x => `${c}-${x}`)).filter(n => CARTE_TAILLES[n] != null);
  // Du plus proche au plus loin du département choisi, pas de la position : on peut préparer un autre endroit.
  const m = c => { const a = carteAnneaux(c), r = a && a.reduce((x, y) => y.length > x.length ? y : x); return r ? [0, 1].map(i => r.reduce((s, p) => s + p[i], 0) / r.length) : [0, 0]; };
  const o = m(dep), loin = c => { const p = m(c); return ((p[0] - o[0]) * 0.7) ** 2 + (p[1] - o[1]) ** 2; };
  const tri = l => l.filter(c => c !== dep && CARTE_CAT[c]).sort((a, b) => loin(a) - loin(b));
  const [, liste = ''] = Object.entries(TOUT_REGIONS).find(([, l]) => l.split(' ').includes(dep)) || [];
  const region = portee === 'dep' ? [] : tri(liste.split(' ')), reste = portee === 'france' ? tri(CARTE_DEPS.map(([c]) => c)).filter(c => !region.includes(c)) : [];
  const langues = [...new Set([...['fr', ...DICO_LANGUES.map(l => l[0])].flatMap(langueFichiers), 'moteur-ocr', 'energie'])];
  return [
    { id: 'dep', ic: 'pin', titre: t('Carte {dep}', { dep: LANGUE === 'en' ? CARTE_CAT[dep].nom : toutDe(dep) }), sub: t('Plan, adresses, courbes de niveau'), noms: calques([dep], TOUT_BASE) },
    { id: 'langues', ic: 'translate', titre: t('Langues et lecture sur photo'), sub: t('{n} langues, {m} dictionnaires, réseaux de l’énergie', { n: DICO_LANGUES.length, m: DICO_LANGUES.length + 1 }), noms: langues },
    { id: 'region', ic: 'map', titre: t('Reste de la région'), sub: t('{n} département, du plus proche au plus loin|{n} départements, du plus proche au plus loin', { n: region.length }), deps: region, noms: calques(region, TOUT_BASE) },
    { id: 'france', ic: 'map', titre: t('Reste de la France'), sub: t('{n} départements', { n: reste.length }), deps: reste, noms: calques(reste, TOUT_BASE) },
  ].filter(x => x.noms.length);
}
const toutNoms = (portee, dep) => toutEtapes(portee, dep).flatMap(x => x.noms);
const toutManque = (portee, dep, e = carteEtat()) => toutNoms(portee, dep).filter(n => !(n in e.fichiers));
const toutReste = (noms, e = carteEtat()) => noms.reduce((t, n) => t + (n in e.fichiers ? 0 : Math.max(0, toutTaille(n) - Math.max(e.partiels[n] || 0, (e.encours[n] || [0])[0]))), 0);
const toutTient = (portee, dep, e = carteEtat()) => toutReste(toutNoms(portee, dep), e) + TOUT_RESERVE[portee] <= e.libre;
// Ma région et la France ; si la région ne tient pas, le département et la région.
const toutPortees = (dep, e = carteEtat()) => toutTient('region', dep, e) || !toutManque('region', dep, e).length ? ['region', 'france'] : ['dep', 'region'];
function toutPortee(dep, e = carteEtat()) {
  const l = toutPortees(dep, e), c = store.get('toutPortee', '');
  return l.includes(c) && (toutTient(c, dep, e) || !toutManque(c, dep, e).length) ? c : l[0];
}
const TOUT_NOM = { dep: t('Mon département'), region: t('Ma région'), france: t('Toute la France') };
const toutNbDeps = (portee, dep) => new Set(toutNoms(portee, dep).filter(n => /^(\d|2[AB])/.test(n)).map(n => n.split('-')[0])).size;
const toutS = n => n > 1 ? 's' : '';
// Durée à 50 Mbit/s, un bon Wi-Fi.
const toutDuree = s => s < 90 ? '1 min' : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${String(Math.round(s % 3600 / 60)).padStart(2, '0')}`;
const toutPlace = (octets, e) => t('{libre} libres · environ {duree} en bon Wi-Fi', { libre: carteOctets(e.libre), duree: toutDuree(octets / 6.25e6) });

// Ligne des Réglages et du panneau d'état.
function toutResume() {
  const f = toutFile(), dep = toutDep(), e = carteEtat();
  if (f && f.noms.length) return `${t('{n} %', { n: Math.floor(toutPart(f, e) * 100) })} · ${t(toutEtatTxt(f))}`;
  if (!dep) return t('Cartes, langues et outils');
  const nom = CARTE_CAT[dep].nom, md = toutManque('dep', dep, e), mr = toutManque('region', dep, e);
  if (!toutManque('france', dep, e).length) return t('Toute la France est prête');
  if (!mr.length) return t('Votre région est prête');
  if (md.length) return t('{nom} : manque {taille}', { nom, taille: carteOctets(toutReste(md, e)) });
  const n = new Set(mr.map(x => x.split('-')[0])).size;
  return t('{nom} : prêt · région : manque {n} département|{nom} : prêt · région : manque {n} départements', { nom, n });
}
const toutPart = (f, e = carteEtat()) => f.total > 0 ? Math.min(1, Math.max(0, 1 - toutReste(f.noms, e) / f.total)) : 0;
const toutEtatTxt = f => f.pause ? 'En pause' : f.motif === 'wifi' || !f.active && f.seul && carteLimite() ? 'En attente du Wi-Fi' : f.motif === 'reseau' || !toutLigne() ? 'En attente du réseau'
  : f.motif === 'batterie' ? 'En attente : batterie sous 15 %, branchez le téléphone' : f.motif === 'espace' ? 'Espace insuffisant' : f.active ? 'Téléchargement' : 'En attente';

// Lancement : l'explication des données mobiles et l'accord d'abord (carteAccord), puis la batterie.
function toutLance(portee, dep) {
  const e = carteEtat(), noms = toutManque(portee, dep, e);
  if (!noms.length) return;
  if (!toutLigne()) return toast(t('Pas de connexion'));
  if (!toutTient(portee, dep, e)) return toast(t('Espace insuffisant'));
  const go = () => {
    // Accordé en données mobiles malgré « Wi-Fi seulement » : cette file-là passe partout.
    const seul = wifiSeul() && !carteLimite();
    store.set('toutPortee', portee);
    if (!Cartes.toutLance(JSON.stringify({ noms, total: toutReste(noms, carteEtat()), seul }))) return toast(t('Téléchargement impossible'));
    toutVitesse = null;
    refreshAll(true);
    if (location.hash.startsWith('#/tout')) renderTout(); else location.hash = '#/tout';
  };
  const b = window.Device && Device.battery ? Device.battery() : 0;
  carteAccord(noms, () => b > 0 && b < 30 ? uiConfirm(t('Batterie faible'), t('Il reste {n} %. Branchez le téléphone si possible : sous 15 %, le téléchargement se met en pause.', { n: b }), t('Télécharger'), go) : go());
}

// ----- La page -----
let toutTimer = null, toutVitesse = null;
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
let toutMaj = () => {};
// Android prévient quand la file change (pause depuis la notification, fin, attente).
window.onTout = () => {
  toutDrapeau();
  if (!location.hash.startsWith('#/tout') || document.querySelector('.modal')) return;
  const f = toutFile();
  if (f && f.noms.length && $('#tdpc')) toutMaj(); else renderTout();
};
// Des centaines de fichiers d'affilée : pas de message à chacun, et la carte ouverte ne se recharge pas.
let toutMuet = false;
(() => {
  const avant = window.onCartes;
  window.onCartes = (nom, recu, total, etat) => {
    const f = etat === 'run' ? null : toutFile();
    if (etat === 'run' || !f || f.pause) return avant(nom, recu, total, etat);
    toutMuet = true;
    try { if (nom !== 'energie') avant(nom, recu, total, etat); } finally { toutMuet = false; }
  };
})();

// ----- À l'ouverture -----
// Ce qui manque est signalé à la veille d'Android (ObsWatch) : en vigilance orange ou rouge, une notification le rappelle.
function toutDrapeau() {
  const dep = toutPeut() && toutDep();
  if (dep && window.Veille && Veille.manque) Veille.manque(!toutFile() && toutManque(toutPortee(dep), dep).length > 0);
}
// Interrompue (téléphone éteint, réseau longtemps coupé), la file repart seule, sauf si elle a été mise en pause.
function toutReprend() {
  const f = toutFile();
  if (f && f.noms.length && !f.pause && !f.active && toutLigne()) Cartes.toutCommande('reprend');
}
// Le réglage « Wi-Fi seulement » change pendant un téléchargement : il s'y applique aussitôt.
function toutWifi(seul) {
  if (!toutFile()) return;
  Cartes.toutCommande(seul ? 'seul' : 'libre');
  toutReprend();
}
function toutOffre(suite, n = 0) {
  const autre = () => carteOffre(suite);
  if (!toutPeut()) return autre();
  const f = toutFile();
  if (f && f.noms.length) return toutReprend();
  const encore = () => setTimeout(() => toutOffre(suite, n + 1), 1000);
  if (document.querySelector('.modal') || document.getElementById('boot')) return setTimeout(() => toutOffre(suite, n), 1000);
  if (location.hash.startsWith('#/urgence')) return window.addEventListener('hashchange', () => toutOffre(suite, n), { once: true });
  const dep = toutDep();
  if (!dep) return n < 60 ? encore() : autre();
  toutDrapeau();
  const e = carteEtat(), p = toutPortee(dep, e);
  // Ouverte depuis la page elle-même (notification) : inutile de la proposer.
  if (location.hash.startsWith('#/tout')) return;
  if (!toutLigne() || Date.now() - store.get('toutTard', 0) < TOUT_TARD || !toutManque(p, dep, e).length || !toutTient(p, dep, e)) return autre();
  // Cartes déjà là, explication des données mobiles pas encore lue : elle passe d'abord.
  if (!wifiLu()) return wifiInfo(() => { carteWifi(); toutOffre(suite, n); });
  store.set('carteOfferte', [...new Set([...store.get('carteOfferte', []), dep])]);
  toutFeuille(dep, p);
}
function toutFeuille(dep, portee) {
  const e = carteEtat(), box = document.createElement('div');
  box.className = 'modal sheet';
  const SUB = p => p === 'france' ? t('La région d’abord, puis le reste') : p === 'dep' ? t('{nom}, langues et outils', { nom: CARTE_CAT[dep].nom }) : t('{n} départements, langues et outils', { n: toutNbDeps(p, dep) });
  const dessine = () => {
    box.querySelector('.plist').innerHTML = toutPortees(dep, e).filter(p => p === portee || toutTient(p, dep, e)).map(p =>
      `<button class="prow td-ch${p === portee ? ' on' : ''}" data-p="${p}" aria-pressed="${p === portee}">${pic(p === portee ? 'check' : 'map')}<span>${TOUT_NOM[p]}<small>${uiEsc(SUB(p))}</small></span><small>${carteOctets(toutReste(toutNoms(p, dep), e))}</small></button>`).join('');
    box.querySelector('#tfpl').textContent = toutPlace(toutReste(toutNoms(portee, dep), e), e);
    box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { portee = b.dataset.p; dessine(); box.querySelector(`[data-p="${portee}"]`).focus(); });
  };
  box.innerHTML = `<div class="modal-card"><h2>${t('Prêt en cas de coupure ?')}</h2><p>${t('Il manque des cartes ou des langues pour tout utiliser sans réseau.')}</p>
    <div class="plist" role="group" aria-label="${t('Étendue')}"></div><p class="td-n" id="tfpl"></p>
    <div class="actions">${btn(t('Plus tard'), { id: 'tftard' })}${btn(t('Télécharger'), { kind: 'solid', id: 'tfgo' })}</div></div>`;
  dessine();
  openDialog(box);
  box.querySelector('#tftard').onclick = () => { store.set('toutTard', Date.now()); box.remove(); };
  box.querySelector('#tfgo').onclick = () => { box.remove(); uiAfterClose(() => toutLance(portee, dep)); };
}
