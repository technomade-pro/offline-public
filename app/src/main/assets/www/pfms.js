// ----- Plan familial de mise en sûreté et kit d'urgence (2.51) -----
// Rubriques d'après les PFMS officiels (Livry-Gargan 2024, Mouans-Sartoux, IRMa) et le guide « Tous responsables » (2025).
// Le plan est rangé dans « pfms », le kit dans « kit » ; les saisies de l'ancien formulaire (« pims », champs f_*)
// sont reprises une fois. « pims » garde le département et la fréquence notés dans Radio.
// Chargé avant app.js : rien ici ne s'exécute avant que app.js soit chargé (fonctions appelées par les routes).

const PF_RISQUES = [['Inondation', /inond|crue|submersion|ruissel/i], ['Séisme', /s[ée]isme|sismi/i], ['Mouvement de terrain', /mouvement|cavit|effondr|retrait|glissement/i],
  ['Feu de forêt', /feu|incendie de for/i], ['Tempête', /temp[êe]te|atmosph|vent|cyclon|orage/i], ['Avalanche', /avalanche/i], ['Canicule', /canicule|chaleur/i],
  ['Grand froid', /froid|neige|verglas/i], ['Rupture de barrage', /barrage/i], ['Industriel', /industri/i], ['Nucléaire', /nucl/i],
  ['Transport de matières dangereuses', /transport/i]];
// Exemples affichés dans les champs vides de la mise à l'abri, d'après les consignes officielles.
const PF_ABRI = {
  'Inondation': [t('Étage, pièce accessible de l\'extérieur'), t('Couper gaz et électricité, monter le kit')],
  'Transport de matières dangereuses': [t('Pièce peu ouverte, près des sanitaires'), t('Fermer, boucher les aérations, couper la ventilation')],
  'Industriel': [t('Pièce peu ouverte, près des sanitaires'), t('Fermer, boucher les aérations, couper la ventilation')],
  'Nucléaire': [t('Pièce peu ouverte, près des sanitaires'), t('Fermer, boucher les aérations, couper la ventilation')],
  'Séisme': [t('Sous un meuble solide, puis dehors à découvert'), t('Après la secousse : couper gaz et électricité')],
  'Tempête': [t('Pièce sans grande vitre'), t('Rentrer les objets qui peuvent s\'envoler')],
  'Feu de forêt': [t('Bâtiment en dur, portes fermées'), t('Ouvrir le portail, fermer volets et aérations')],
  'Rupture de barrage': [t('Point haut'), t('Partir dès la corne de brume')],
  'Canicule': [t('Pièce la plus fraîche'), t('Fermer volets le jour, ouvrir la nuit')],
  'Grand froid': [t('Pièce la mieux chauffée'), t('Prévoir couvertures et chauffage d\'appoint sûr')],
};
const PF_NUMS = [['medecin', t('Médecin')], ['hopital', t('Hôpital, clinique')], ['ecole', t('École des enfants')], ['mairie', t('Mairie')], ['prefecture', t('Préfecture')],
  ['gaz', t('Urgence gaz')], ['elec', t('Urgence électricité')], ['eaux', t('Service des eaux')], ['assur', t('Assurance')]];
// Numéros nationaux connus : GRDF (gratuit, 24 h sur 24) et Enedis (09 726 750 suivi du numéro du département).
const pfNumDefaut = k => k === 'gaz' ? '0 800 47 33 33' : k === 'elec' && /^\d\d$/.test(pims().dep || '') ? `09 726 750 ${pims().dep}` : '';

// Reprise de l'ancien formulaire, une fois.
function pfMigre(o) {
  const f = k => (o['f_' + k] || '').trim();
  const abri = {};
  if (f('abri_air')) abri['Transport de matières dangereuses'] = [f('abri_air'), ''];
  if (f('abri_eau')) abri['Inondation'] = [f('abri_eau'), ''];
  return {
    personnes: [{ nom: f('foyer'), tel: '', besoin: f('membres') }], animaux: f('animaux'), relais: { nom: f('med_contact'), tel: '' },
    risquesNote: f('risques'), docs: f('docs'),
    alerte: { radio: f('radio') || undefined, appel: /\boui\b/i.test(f('sms')) ? 'oui' : /\bnon\b/i.test(f('sms')) ? 'non' : '' },
    coup: { gaz: [f('gaz'), ''], elec: [f('elec'), ''], eau: [f('eau'), ''] }, abri,
    evac: { rdv: f('rdv'), heb: f('hebergement') },
    medic: { sang: f('med_sang'), allergies: f('med_allergies'), traitements: f('med_traitements') },
    nums: { medecin: f('medecin'), hopital: f('hopital'), ecole: f('ecole'), mairie: f('mairie'), prefecture: f('prefecture'), assur: f('assurance'), proches: f('proches') },
    kitAncien: [f('kit_ou'), f('kit_date')],
  };
}
function pf() {
  let p = store.get('pfms', null);
  if (!p) {
    const old = pims(), any = Object.keys(old).some(k => k.startsWith('f_') && String(old[k]).trim());
    p = any ? pfMigre(old) : {};
    if (p.kitAncien && pfFilled(p.kitAncien)) {
      const k = kitData();
      if (p.kitAncien[0] && !k.ou) k.ou = p.kitAncien[0];
      const d = p.kitAncien[1].match(/(\d{1,2})[\/.\- ](\d{1,2})[\/.\- ](\d{4})/);
      if (d && !k.verif) k.verif = `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
      store.set('kit', k);
    }
    delete p.kitAncien;
    store.set('pfms', p);
  }
  return p;
}
const pfSave = p => { p.maj = Date.now(); store.set('pfms', p); };
const pfGet = (p, path) => path.split('.').reduce((o, k) => o == null ? o : o[k], p);
function pfSet(p, path, v) {
  const ks = path.split('.');
  let o = p;
  ks.slice(0, -1).forEach((k, i) => { if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; });
  o[ks[ks.length - 1]] = v;
}
const pfFilled = v => Array.isArray(v) ? v.some(pfFilled) : v && typeof v === 'object' ? Object.values(v).some(pfFilled) : !!String(v ?? '').trim();
// Risques : choix de l'utilisateur, sinon ceux que Géorisques recense pour la commune (Risques, téléchargés).
function pfRisquesAuto() {
  const s = store.get('risk', null);
  if (!s || !s.risques) return null;
  const labels = s.risques.map(r => r[1]).join(' | ');
  const out = PF_RISQUES.filter(([, re]) => re.test(labels)).map(([n]) => n);
  if (/^[2-5]/.test(s.sismique || '') && !out.includes('Séisme')) out.push('Séisme');
  return { list: out, commune: s.commune ? s.commune.charAt(0) + s.commune.slice(1).toLowerCase() : '' };
}
const pfRisques = p => p.risques || (pfRisquesAuto() || { list: [] }).list;
const pfRadio = () => { const d = pims().dep || '', s = stationsFor(d)[0]; return [s ? s.name : '', pims().freq || mainFreq(d)].filter(Boolean).join(' · '); };

const PF_SECS = [
  ['foyer', 'user', t('Mon foyer'), p => { const ps = p.personnes || []; return [ps.some(x => pfFilled(x.nom)), ps.length > 0 && ps.every(x => !pfFilled(x.nom) || pfFilled(x.tel))]; }],
  ['relais', 'share', t('Proche hors de la zone'), p => [pfFilled(pfGet(p, 'relais.nom')), pfFilled(pfGet(p, 'relais.tel'))]],
  ['risques', 'risk', t('Risques près de chez moi'), p => [pfRisques(p).length > 0]],
  ['alerte', 'bell', t('Alerte'), p => [!!pfGet(p, 'alerte.sirene'), !!pfGet(p, 'alerte.barrage'), !!pfGet(p, 'alerte.appel'), pfFilled(pfGet(p, 'alerte.radio') ?? pfRadio())]],
  ['coup', 'power', t('Couper gaz, électricité, eau'), p => ['gaz', 'elec', 'eau'].map(c => pfFilled(pfGet(p, `coup.${c}.0`)) && pfFilled(pfGet(p, `coup.${c}.1`)))],
  ['abri', 'shield', t('Mise à l\'abri'), p => pfRisques(p).map(r => pfFilled(pfGet(p, 'abri.' + r)))],
  ['evac', 'walk', t('Évacuation'), p => ['rdv', 'regroup', 'itin', 'heb'].map(k => pfFilled(pfGet(p, 'evac.' + k)))],
  ['medic', 'med', t('Fiche médicale'), p => [pfFilled(pfGet(p, 'medic.sang')), pfFilled(pfGet(p, 'medic.allergies')), pfFilled(pfGet(p, 'medic.traitements'))]],
  ['nums', 'phone', t('Numéros utiles'), p => PF_NUMS.map(([k]) => pfFilled(pfGet(p, 'nums.' + k) ?? pfNumDefaut(k)))],
  ['kit', 'bag', t('Kit d\'urgence'), () => { const [n, m] = kitStats(); return [n === m]; }],
  ['apres', 'history', t('Après la crise'), () => []],
];
let pfOpen = null;
const pfIn = (path, label, v, o = {}) => `<label class="field"><span>${label}</span>${o.area
  ? `<textarea data-p="${escapeHtml(path)}" rows="1"${o.ph ? ` placeholder="${escapeHtml(o.ph)}"` : ''}>${escapeHtml(v ?? '')}</textarea>`
  : `<input data-p="${escapeHtml(path)}" value="${escapeHtml(v ?? '')}"${o.tel ? ' type="tel" inputmode="tel"' : ''}${o.ph ? ` placeholder="${escapeHtml(o.ph)}"` : ''}></label>`}${o.area ? '</label>' : ''}`;
const pfTel = (path, label, v) => `<div class="pf-tel">${pfIn(path, label, v, { tel: 1 })}<a class="pf-call" data-call="${escapeHtml(path)}" aria-label="${escapeHtml(t('Appeler : {nom}', { nom: label }))}">${icon('phone')}</a></div>`;
const pfYn = (path, label, v) => `<div class="pf-yn"><span>${label}</span><span class="seg" role="group" aria-label="${escapeHtml(label)}" data-yn="${path}">${[['oui', t('Oui')], ['non', t('Non')]].map(([k, l]) =>
  `<button class="${v === k ? 'on' : ''}" data-v="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</span></div>`;
function pfBody(k, p) {
  switch (k) {
    case 'foyer': {
      const ps = p.personnes && p.personnes.length ? p.personnes : [{}];
      return ps.map((x, i) => `<div class="pf-card"><b class="pf-who">${t('Personne {n}', { n: i + 1 })}</b>${ps.length > 1 ? `<button class="pf-del" data-del="${i}" aria-label="${t('Retirer la personne {n}', { n: i + 1 })}">×</button>` : ''}
        <div class="pf-2">${pfIn(`personnes.${i}.nom`, t('Prénom'), x.nom)}${pfIn(`personnes.${i}.tel`, t('Téléphone'), x.tel, { tel: 1 })}</div>
        ${pfIn(`personnes.${i}.besoin`, t('Besoins particuliers'), x.besoin, { area: 1, ph: t('santé, mobilité, bébé…') })}</div>`).join('')
        + `<button class="pf-add" id="pfaddp">${t('+ Personne')}</button>${pfIn('animaux', t('Animaux et solution prévue'), p.animaux, { area: 1 })}${pfIn('docs', t('Documents importants : où'), p.docs, { area: 1 })}`;
    }
    case 'relais': return `${pfIn('relais.nom', t('Nom'), pfGet(p, 'relais.nom'))}${pfTel('relais.tel', t('Téléphone'), pfGet(p, 'relais.tel'))}`;
    case 'risques': {
      const cur = pfRisques(p), auto = pfRisquesAuto();
      return `${chipGroup(t('Risques'), PF_RISQUES.map(([n]) => chip(t(n), { on: cur.includes(n), data: { pr: n } })))}
        ${auto && !p.risques ? `<p class="attrib">Géorisques${auto.commune ? ' · ' + escapeHtml(auto.commune) : ''}</p>` : !auto ? `<a class="btn" href="#/risques">${t('Risques autour de moi')}</a>` : ''}
        ${pfIn('risquesNote', t('Précisions'), p.risquesNote, { area: 1 })}`;
    }
    case 'alerte': return `${pfYn('alerte.sirene', t('Sirène dans la commune'), pfGet(p, 'alerte.sirene'))}${pfYn('alerte.barrage', t('Sirène « barrage »'), pfGet(p, 'alerte.barrage'))}
      ${pfYn('alerte.appel', t('Inscrit aux alertes de la mairie'), pfGet(p, 'alerte.appel'))}${pfIn('alerte.radio', t('Radio'), pfGet(p, 'alerte.radio') ?? pfRadio())}<a class="btn" href="#/radio">${t('Radio')}</a>`;
    case 'coup': return [['gaz', t('Gaz'), t('quart de tour')], ['elec', t('Électricité'), t('disjoncteur général')], ['eau', t('Eau'), t('vanne, sens des aiguilles')]].map(([c, l, ph]) =>
      `<div class="pf-card"><b class="pf-who">${l}</b><div class="pf-2">${pfIn(`coup.${c}.0`, t('Où'), pfGet(p, `coup.${c}.0`))}${pfIn(`coup.${c}.1`, t('Comment'), pfGet(p, `coup.${c}.1`), { ph })}</div></div>`).join('');
    case 'abri': {
      const rs = pfRisques(p);
      return rs.length ? rs.map(r => { const d = PF_ABRI[r] || ['', '']; return `<div class="pf-risk"><b>${escapeHtml(t(r))}</b><div class="pf-2">${pfIn(`abri.${r}.0`, t('Lieu'), pfGet(p, `abri.${r}.0`), { ph: d[0] })}${pfIn(`abri.${r}.1`, t('Avant'), pfGet(p, `abri.${r}.1`), { ph: d[1] })}</div></div>`; }).join('')
        : `<p class="empty">${t('Aucun risque coché')}</p>`;
    }
    case 'evac': return `${pfIn('evac.rdv', t('Point de rendez-vous de la famille'), pfGet(p, 'evac.rdv'))}${pfIn('evac.regroup', t('Lieu de regroupement de la mairie'), pfGet(p, 'evac.regroup'), { ph: t('gymnase, point haut…') })}
      ${pfIn('evac.itin', t('Itinéraire'), pfGet(p, 'evac.itin'), { area: 1 })}${pfIn('evac.heb', t('Hébergement hors zone : chez qui, adresse'), pfGet(p, 'evac.heb'), { area: 1 })}`;
    case 'medic': {
      const g = pfGet(p, 'medic.sang') || '', GS = ['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Inconnu'];
      return `<label class="field"><span>${t('Groupe sanguin')}</span><select class="wide-select" data-p="medic.sang">${(GS.includes(g) ? GS : [...GS, g]).map(x => `<option value="${escapeHtml(x)}"${x === g ? ' selected' : ''}>${escapeHtml(x === 'Inconnu' ? t(x) : x)}</option>`).join('')}</select></label>
        ${pfIn('medic.allergies', t('Allergies'), pfGet(p, 'medic.allergies'), { area: 1 })}${pfIn('medic.traitements', t('Traitements et maladies'), pfGet(p, 'medic.traitements'), { area: 1 })}`;
    }
    case 'nums': return `<div class="pf-urg">${URG_CALLS.map(([n, l]) => `<a href="${n === '114' ? 'sms:114' : 'tel:' + n}"><b>${n}</b><small>${t(l)}</small></a>`).join('')}</div>
      ${PF_NUMS.map(([k, l]) => pfTel('nums.' + k, l, pfGet(p, 'nums.' + k) ?? pfNumDefaut(k))).join('')}
      ${pfIn('nums.contrat', t('N° de contrat d\'assurance'), pfGet(p, 'nums.contrat'))}${pfIn('nums.proches', t('Autres proches'), pfGet(p, 'nums.proches'), { area: 1 })}`;
    case 'kit': { const [n, tot] = kitStats(), k = kitData(); return `<a class="pf-kit" href="#/kit">${kitRing(n, tot, 46)}<span><b>${t('{a} sur {b}', { a: n, b: tot })}</b><small>${escapeHtml([k.ou, k.verif ? t('vérifié le {date}', { date: kitDate(k.verif) }) : ''].filter(Boolean).join(' · '))}</small></span><i class="chev" aria-hidden="true">${CHEV}</i></a>`; }
    case 'apres': return `<ul class="pf-apres"><li>${t('Rentrer seulement avec l\'accord des autorités ; odeur de gaz : sortir et appeler l\'urgence gaz')}</li>
      <li>${t('Photographier les dégâts avant de nettoyer, ne rien jeter')}</li><li>${t('Déclarer le sinistre à l\'assureur ; catastrophe naturelle : dans les 10 jours après l\'arrêté')}</li>
      <li>${t('Signaler son retour et ses besoins à la mairie')}</li><li>${t('Ne pas toucher animaux morts ni produits chimiques : prévenir la mairie')}</li></ul>`;
  }
}
function pfStats(p) { return PF_SECS.map(([, , , f]) => { const a = f(p); return [a.filter(Boolean).length, a.length]; }); }
function renderPims() {
  const p = pf();
  if (!pfOpen) pfOpen = new Set([pfStats(p).findIndex(([n, m]) => n < m)].filter(i => i >= 0).map(i => PF_SECS[i][0]));
  const st = pfStats(p), tot = st.reduce((s, [n, m]) => [s[0] + n, s[1] + m], [0, 0]);
  renderPage(t('Plan familial de mise en sûreté'), `<div class="notes pims">
    <div class="pf-tete">${icon('shield')}<b>${t('PFMS')}</b><small>${tot[0]} / ${tot[1]}</small><div class="pf-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${tot[1]}" aria-valuenow="${tot[0]}"><i style="width:${(100 * tot[0] / tot[1]).toFixed(1)}%"></i></div></div>
    <div class="plist pf-list">${PF_SECS.map(([k, ic, titre], j) => { const [n, tt] = st[j]; return `<details class="pf-sec" data-s="${k}"${pfOpen.has(k) ? ' open' : ''}><summary>${icon(ic)}<b>${titre}</b>${tt ? `<span class="pf-st${n === tt ? ' ok' : ''}">${n === tt ? '✓' : `${n}/${tt}`}</span>` : ''}<i class="chev" aria-hidden="true">${CHEV}</i></summary><div class="pf-body">${pfBody(k, p)}</div></details>`; }).join('')}</div>
    <div class="actions"><button class="btn" id="pfprint">${t('Imprimer')}</button><button class="btn solid" id="pfshare">${t('Partager')}</button></div>
    ${p.maj ? `<p class="attrib pf-maj">${t('Mis à jour le {date}', { date: new Date(p.maj).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>` : ''}</div>`);
  pfWire();
}
function pfBadges() {
  const p = pf(), st = pfStats(p);
  PF_SECS.forEach(([k], j) => { const el = document.querySelector(`.pf-sec[data-s="${k}"] .pf-st`), [n, t] = st[j]; if (el) { el.textContent = n === t ? '✓' : `${n}/${t}`; el.classList.toggle('ok', n === t); } });
  const tot = st.reduce((s, [n, t]) => [s[0] + n, s[1] + t], [0, 0]), bar = $('.pf-prog i');
  if (bar) { bar.style.width = (100 * tot[0] / tot[1]).toFixed(1) + '%'; $('.pf-tete small').textContent = `${tot[0]} / ${tot[1]}`; }
}
function pfWire() {
  const root = $('#content');
  root.querySelectorAll('.pf-sec').forEach(d => d.addEventListener('toggle', () => { if (d.open) pfOpen.add(d.dataset.s); else pfOpen.delete(d.dataset.s); }));
  root.querySelectorAll('[data-p]').forEach(f => {
    const grow = () => { if (f.tagName === 'TEXTAREA') { f.style.height = 'auto'; f.style.height = f.scrollHeight + 'px'; } };
    f.addEventListener(f.tagName === 'SELECT' ? 'change' : 'input', () => { const p = pf(); pfSet(p, f.dataset.p, f.value); pfSave(p); grow(); pfBadges(); });
    grow();
  });
  root.querySelectorAll('[data-yn]').forEach(s => s.querySelectorAll('button').forEach(b => b.onclick = () => {
    const p = pf(), on = pfGet(p, s.dataset.yn) === b.dataset.v ? '' : b.dataset.v;
    pfSet(p, s.dataset.yn, on); pfSave(p);
    s.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x.dataset.v === on); x.setAttribute('aria-pressed', x.dataset.v === on); });
    pfBadges();
  }));
  root.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => {
    const p = pf(), cur = pfRisques(p), r = b.dataset.pr;
    p.risques = cur.includes(r) ? cur.filter(x => x !== r) : [...cur, r];
    pfSave(p); renderPims();
  });
  root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const p = pf(); p.personnes.splice(+b.dataset.del, 1); pfSave(p); renderPims(); });
  const add = $('#pfaddp');
  if (add) add.onclick = () => { const p = pf(); p.personnes = [...(p.personnes && p.personnes.length ? p.personnes : [{}]), {}]; pfSave(p); renderPims(); };
  root.querySelectorAll('[data-call]').forEach(a => a.onclick = () => {
    const v = (root.querySelector(`[data-p="${a.dataset.call}"]`).value || '').replace(/[^\d+]/g, '');
    if (v) location.href = 'tel:' + v; else toast(t('Numéro à noter'));
  });
  $('#pfshare').onclick = () => { if (window.Device) Device.shareText(pfTexte()); else toast(t('Partage indisponible')); };
  $('#pfprint').onclick = () => {
    root.querySelectorAll('.pf-sec').forEach(d => { d.open = true; });
    const titre = t('Plan familial de mise en sûreté');
    if (window.Impression) Impression.print(titre); else window.print();
  };
}
// Texte partagé (message, courriel) : seulement ce qui est rempli, rubrique par rubrique.
function pfTexte() {
  const p = pf(), out = [t('PLAN FAMILIAL DE MISE EN SÛRETÉ')];
  const sec = (titre, lines) => { lines = lines.filter(Boolean); if (lines.length) out.push('', titre.toUpperCase(), ...lines); };
  const l = (lab, v) => pfFilled(v) ? t('{nom} : {valeur}', { nom: lab, valeur: String(v).trim() }) : '';
  const k = kitData();
  sec(t('Foyer'), [...(p.personnes || []).filter(x => pfFilled(x.nom) || pfFilled(x.tel)).map(x => '- ' + [x.nom, x.tel, x.besoin].filter(pfFilled).join(' · ')),
    l(t('Animaux'), p.animaux), l(t('Documents importants'), p.docs)]);
  sec(t('Proche hors de la zone'), [l(t('Nom'), pfGet(p, 'relais.nom')), l(t('Téléphone'), pfGet(p, 'relais.tel'))]);
  sec(t('Risques'), [pfRisques(p).map(r => t(r)).join(', '), l(t('Précisions'), p.risquesNote)]);
  sec(t('Alerte'), [...[['sirene', t('Sirène')], ['barrage', t('Sirène barrage')], ['appel', t('Inscrit aux alertes de la mairie')]].map(([c, lab]) => { const v = pfGet(p, 'alerte.' + c); return l(lab, v && t(v === 'oui' ? 'Oui' : 'Non').toLowerCase()); }), l(t('Radio'), pfGet(p, 'alerte.radio') ?? pfRadio())]);
  sec(t('Couper'), [['gaz', t('Gaz')], ['elec', t('Électricité')], ['eau', t('Eau')]].map(([c, lab]) => l(lab, [pfGet(p, `coup.${c}.0`), pfGet(p, `coup.${c}.1`)].filter(pfFilled).join(', '))));
  sec(t('Mise à l\'abri'), pfRisques(p).map(r => { const v = [pfGet(p, `abri.${r}.0`), pfGet(p, `abri.${r}.1`)].filter(pfFilled); return l(t(r), v.length > 1 ? t('{lieu} ; avant : {valeur}', { lieu: v[0], valeur: v[1] }) : v[0]); }));
  sec(t('Évacuation'), [['rdv', t('Rendez-vous de la famille')], ['regroup', t('Regroupement de la mairie')], ['itin', t('Itinéraire')], ['heb', t('Hébergement')]].map(([c, lab]) => l(lab, pfGet(p, 'evac.' + c))));
  sec(t('Fiche médicale'), [l(t('Groupe sanguin'), (g => g === 'Inconnu' ? t(g) : g)(pfGet(p, 'medic.sang'))), l(t('Allergies'), pfGet(p, 'medic.allergies')), l(t('Traitements'), pfGet(p, 'medic.traitements'))]);
  sec(t('Numéros'), [t('SAMU 15 · Police 17 · Pompiers 18 · Urgence 112 · SMS 114'), ...PF_NUMS.map(([c, lab]) => l(lab, pfGet(p, 'nums.' + c) ?? pfNumDefaut(c))),
    l(t('Contrat d\'assurance'), pfGet(p, 'nums.contrat')), l(t('Autres proches'), pfGet(p, 'nums.proches'))]);
  sec(t('Kit d\'urgence'), [l(t('Rangé dans'), k.ou)]);
  return out.join('\n');
}

// ----- Kit d'urgence : liste des PFMS officiels, à cocher, avec dates de péremption -----
// [id, libellé, péremption possible]. Les id restent stables : la liste peut évoluer sans perdre les coches.
const KIT_LISTE = [
  ['Se signaler', [['sifflet', t('Sifflet')], ['lampe', t('Lampe torche et piles'), 1], ['gilet', t('Gilet jaune')], ['sos', t('Tissu de couleur vive')]]],
  ['Boire et manger', [['eau', t('Eau : 2 L par personne et par jour, pour 3 jours'), 1], ['nourr', t('Conserves, fruits secs, barres'), 1], ['couverts', t('Couverts, ouvre-boîte, couteau')], ['bebe', t('Aliments spécifiques (bébé, régime)'), 1]]],
  ['Soigner', [['trousse', t('Trousse de premiers secours'), 1], ['ordo', t('Copie des ordonnances')], ['masques', t('Masques, gel hydroalcoolique')]]],
  ['S\'informer', [['radio', t('Radio à piles ou à dynamo')], ['piles', t('Piles de rechange'), 1], ['batterie', t('Batterie externe chargée')]]],
  ['Papiers et argent', [['papiers', t('Copies des papiers (identité, carte vitale, livret de famille)')], ['assur', t('Copies des contrats d\'assurance')], ['cles', t('Doubles des clés (maison, voiture)')], ['liquide', t('Un peu d\'argent liquide')], ['photos', t('Photos des biens de valeur')]]],
  ['Hygiène et froid', [['hygiene', t('Brosse à dents, savon, serviette')], ['couches', t('Couches, protections')], ['vetements', t('Vêtements chauds')], ['couverture', t('Couverture de survie')]]],
  ['Animaux', [['animaux', t('Nourriture, laisse, carnet de santé'), 1]]],
  ['Occuper le temps', [['jeux', t('Jeux, livres')]]],
];
const KIT_DERNIER = [['tel', t('Téléphone et chargeur')], ['medocs', t('Médicaments du traitement')], ['identite', t('Papiers d\'identité, carte bancaire')]];
const kitData = () => store.get('kit', null) || { on: {}, per: {}, extra: [] };
function kitStats() {
  const k = kitData(), ids = KIT_LISTE.flatMap(([, l]) => l.map(x => x[0]));
  return [ids.filter(id => k.on[id]).length + (k.extra || []).filter(x => x[1]).length, ids.length + (k.extra || []).length];
}
const kitDate = d => new Date(d).toLocaleDateString(LOCALE);
const kitMois = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString(LOCALE, { month: 'short', year: 'numeric' }); };
const kitBientot = m => { const [y, mo] = m.split('-').map(Number), n = new Date(); return (y - n.getFullYear()) * 12 + (mo - 1 - n.getMonth()) <= 1; };
function kitRing(n, t, sz = 84) {
  const r = sz / 2 - 6, c = 2 * Math.PI * r, h = sz / 2;
  return `<svg class="kit-ring" viewBox="0 0 ${sz} ${sz}" aria-hidden="true"><circle cx="${h}" cy="${h}" r="${r}" class="bg"/><circle cx="${h}" cy="${h}" r="${r}" class="fg" stroke-dasharray="${(c * n / (t || 1)).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${h} ${h})"/><text x="50%" y="54%" text-anchor="middle" font-size="${(sz / 4.2).toFixed(1)}">${Math.round(100 * n / (t || 1))}%</text></svg>`;
}
// Étapes du PFMS terminées, sur celles qui ont quelque chose à remplir.
function pfEtapes() {
  const st = pfStats(pf()).filter(([, t]) => t);
  return [st.filter(([n, t]) => n === t).length, st.length];
}
// Personnes du foyer notées dans le PFMS. Une seule ligne remplie peut décrire toute une famille : on n'affiche alors rien.
const kitPersonnes = () => { const n = (pf().personnes || []).filter(pfFilled).length; return n > 1 ? n : 0; };
const kitOpen = new Set();
// Rubriques du kit : [clé, nom, objets [id, libellé, péremption possible, coché]] ; les ajouts sont dans « Autres ».
const kitRubriques = k => [...KIT_LISTE.map(([c, l]) => [c, t(c), l.map(([id, lab, per]) => [id, lab, per, !!k.on[id]])]),
  ...((k.extra || []).length ? [['autres', t('Autres'), k.extra.map((x, i) => ['x' + i, x[0], 0, !!x[1]])]] : [])];
function renderKit() {
  const k = kitData(), [n, tot] = kitStats(), [pn, pt] = pfEtapes(), pers = kitPersonnes();
  k.per = k.per || {};
  const bientot = Object.entries(k.per).filter(([id, m]) => m && k.on[id] && kitBientot(m)).length;
  const item = ([id, l, per, on]) => `<div class="kit-it${on ? ' on' : ''}" data-id="${escapeHtml(id)}" role="checkbox" aria-checked="${on}" tabindex="0"><i class="kit-box" aria-hidden="true"></i><span>${escapeHtml(l)}</span>${per ? `<label class="kit-per${k.per[id] && kitBientot(k.per[id]) ? ' soon' : ''}">${k.per[id] ? kitMois(k.per[id]) : t('+ péremption')}<input type="month" value="${k.per[id] || ''}" aria-label="${escapeHtml(t('Péremption : {nom}', { nom: l }))}"></label>` : ''}</div>`;
  const rubrique = ([cle, nom, its], barre = true) => {
    const fait = its.filter(x => x[3]).length;
    return `<details class="kit-sec" data-k="${escapeHtml(cle)}"${kitOpen.has(cle) ? ' open' : ''}><summary><span>${escapeHtml(nom)}</span><b>${fait} / ${its.length}</b><i class="chev" aria-hidden="true">${icon('chev-down')}</i>${barre ? uiBar(fait / its.length) : ''}</summary>${its.map(item).join('')}</details>`;
  };
  renderPage(t('Kit d\'urgence'), `<div class="notes kit">
    <div class="ucard kit-tete">${uiRing({ r: 51, w: 15, f: n / tot, value: t('{n} %', { n: Math.round(100 * n / tot) }), sub: `${n} / ${tot}` })}<div>${pers ? `<b>${t('Pour {n} personnes', { n: pers })}</b>` : ''}<span>${t('Prévu pour 72 h')}</span>${bientot ? `<span class="soon">${t('{n} date limite proche|{n} dates limites proches', { n: bientot })}</span>` : ''}</div></div>
    <div class="plist">${kitRubriques(k).map(r => rubrique(r)).join('')}${rubrique(['dernier', t('Au dernier moment'), KIT_DERNIER.map(([id, l]) => ['d_' + id, l, 0, !!k.on['d_' + id]])], false)}</div>
    <a class="ucard kit-pf" href="#/pims"><span>${icon('shield')}<b>${t('PFMS')}</b><small>${t('{n} étape sur {total}|{n} étapes sur {total}', { n: pn, total: pt })}</small></span>${uiBar(pn / pt)}</a>
    <div class="plist">${listRow({ title: t('Rangé dans'), sub: k.ou || '', data: { kit: 'ou' }, ic: 'bag' })}
      <label class="prow kit-date">${pic('calendar')}<span>${t('Vérifié le')}${k.verif ? `<small>${fromYmd(k.verif).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })}</small>` : ''}</span><i class="chev" aria-hidden="true">${CHEV}</i><input id="kitver" type="date" value="${escapeHtml(k.verif || '')}" aria-label="${t('Vérifié le')}"></label>
      ${listRow({ title: t('Ajouter un objet'), data: { kit: 'plus' }, ic: 'plus' })}</div>
    <div class="actions"><button class="btn" id="kitreset">${t('Tout décocher')}</button><button class="btn solid" id="kitshare">${t('Partager')}</button></div></div>`);
  document.querySelectorAll('.kit-sec').forEach(d => d.addEventListener('toggle', () => { if (d.open) kitOpen.add(d.dataset.k); else kitOpen.delete(d.dataset.k); }));
  const save = () => store.set('kit', k);
  document.querySelectorAll('.kit-it').forEach(el => {
    const flip = e => {
      if (e.target.closest('.kit-per')) return;
      const id = el.dataset.id;
      if (/^x\d+$/.test(id)) { const x = k.extra[+id.slice(1)]; x[1] = x[1] ? 0 : 1; } else k.on[id] = k.on[id] ? 0 : 1;
      save(); renderKit();
      const el2 = document.querySelector(`.kit-it[data-id="${id}"]`);
      if (el2) el2.focus({ preventScroll: true });
    };
    el.addEventListener('click', flip);
    el.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(e); } });
    // Appui long sur un ajout : le retirer.
    if (/^x\d+$/.test(el.dataset.id)) el.addEventListener('contextmenu', e => { e.preventDefault(); k.extra.splice(+el.dataset.id.slice(1), 1); save(); renderKit(); });
  });
  document.querySelectorAll('.kit-per input').forEach(inp => inp.addEventListener('change', () => { k.per = k.per || {}; k.per[inp.closest('.kit-it').dataset.id] = inp.value; save(); syncReminders(); renderKit(); }));
  $('#kitver').onchange = e => { k.verif = e.target.value; save(); renderKit(); };
  document.querySelector('[data-kit=ou]').onclick = () => uiPrompt(t('Rangé dans'), k.ou || '', t('Enregistrer'), v => { k.ou = v; save(); renderKit(); });
  document.querySelector('[data-kit=plus]').onclick = () => uiPrompt(t('Ajouter un objet'), '', t('Ajouter'), v => {
    if (!v) return;
    k.extra = [...(k.extra || []), [v, 0]];
    kitOpen.add('autres');
    save(); renderKit();
  });
  armDelete($('#kitreset'), t('Tout décocher'), () => { k.on = {}; (k.extra || []).forEach(x => { x[1] = 0; }); save(); renderKit(); });
  $('#kitshare').onclick = () => {
    const L = [t('KIT D\'URGENCE') + (k.ou ? ` (${k.ou})` : '')];
    KIT_LISTE.forEach(([c, l]) => { L.push('', t(c)); l.forEach(([id, lab]) => L.push(`${k.on[id] ? '☑' : '☐'} ${lab}${k.per[id] ? ` (${kitMois(k.per[id])})` : ''}`)); });
    if ((k.extra || []).length) { L.push('', t('Autres')); k.extra.forEach(x => L.push(`${x[1] ? '☑' : '☐'} ${x[0]}`)); }
    L.push('', t('Au dernier moment')); KIT_DERNIER.forEach(([, lab]) => L.push(`☐ ${lab}`));
    if (window.Device) Device.shareText(L.join('\n')); else toast(t('Partage indisponible'));
  };
}
// Rappels : relire le plan un an après sa dernière modification ; renouveler un élément du kit un mois avant sa péremption.
function pfRappels(now) {
  const out = [], p = store.get('pfms', null), k = store.get('kit', null);
  if (p && p.maj) out.push({ id: 'pfms-an', at: p.maj + 365 * 864e5, title: t('Plan familial de mise en sûreté'), text: t('Un an déjà : numéros, risques et rendez-vous à relire') });
  if (k && k.per) Object.entries(k.per).forEach(([id, m]) => {
    if (!m || !k.on[id]) return;
    const [y, mo] = m.split('-').map(Number), lab = (KIT_LISTE.flatMap(([, l]) => l).find(x => x[0] === id) || [, t('Élément du kit')])[1];
    out.push({ id: 'kit-' + id, at: new Date(y, mo - 2, 1, 10).getTime(), title: t('Kit d\'urgence'), text: t('{nom} : péremption en {mois}', { nom: lab, mois: kitMois(m) }) });
  });
  return out.filter(r => r.at > now);
}
