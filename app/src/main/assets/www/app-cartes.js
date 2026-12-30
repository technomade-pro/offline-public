// ----- Page Cartes : espace, mes cartes, départements disponibles -----
// Chargé en module (index.html) : ses noms sont privés, sauf ceux posés sur window à la fin.
// Téléchargements, mises à jour et grande carte restent dans carte.js.
function renderCarteDl() {
  const e = carteEtat(), verif = store.get('carteVerif', {}).tailles || {};
  const tout = [...Object.values(e.fichiers), ...Object.values(e.partiels)].reduce((s, x) => s + x, 0);
  const has = c => carteFichiers(c).some(x => x in e.fichiers || x in e.partiels || x in e.encours);
  const { ici, codes } = carteOrdre(CARTE_DEPS.map(([c]) => c));
  const mine = codes.filter(has), dispo = codes.filter(c => !has(c));
  const ready = Object.keys(e.fichiers).some(x => x.endsWith('-plan'));
  const occ = e.libre ? Math.round(tout / (tout + e.libre) * 100) : 0;
  const carteDep = code => {
    const st = carteDepEtat(code, e, verif);
    const puce = ([k, l]) => {
      const x = `${code}-${k}`, run = e.encours[x];
      const c = run ? 'run' : x in e.fichiers ? 'on' : x in e.partiels ? 'part' : '';
      const v = run && run[1] ? ` ${t('{n} %', { n: Math.floor(run[0] / run[1] * 100) })}` : '';
      return `<span class="cq ${c}" id="cq-${x}">${l}${v}</span>`;
    };
    const act = st.run.length ? btn(t('Pause'), { data: { cpause: code } })
      : st.err.length ? btn(t('Réessayer'), { kind: 'solid', data: { cretry: code } })
        : st.part.length ? btn(t('Reprendre'), { kind: 'solid', data: { cresume: code } })
          : st.maj.length ? btn(t('Mettre à jour'), { kind: 'solid', data: { cmaj: code } }) : '';
    // Liste déroulante (2.0.21) : une ligne par carte, l'état en petit, le bouton utile ; calques dans le ⋮.
    const ok = !act && !st.run.length;
    return `<div class="crow"><span>${uiEsc(carteDepNom(code))}${st.recu ? `<small class="cdate">${t('Reçue le {date}', { date: new Date(st.recu).toLocaleDateString(LOCALE) })}</small>` : ''}</span><small id="cs-${code}" class="${st.run.length ? 'run' : ok && st.txt === t('À jour') ? 'ok' : ''}">${st.run.length ? t('{n} %', { n: st.pct }) : [st.taille ? carteOctets(st.taille) : '', act ? '' : st.txt].filter(Boolean).join(' · ')}</small>${act}${st.run.length ? '' : `<button class="icon" data-cmore="${code}" aria-label="${uiEsc(t('Options de la carte {nom}', { nom: carteDepNom(code) }))}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v.1M12 12v.1M12 18.5v.1" stroke-width="3"/></svg></button>`}</div>`;
  };
  const ligneDispo = code => {
    const base = ['plan', 'lieux'].reduce((s, k) => s + (CARTE_TAILLES[`${code}-${k}`] || 0), 0);
    return `<div class="crow"><span>${uiEsc(carteDepNom(code))}</span><small>${carteOctets(base)}</small>${btn(t('Ajouter'), { kind: 'solid', data: { cadd: code } })}</div>`;
  };
  // Listes ouvertes : retenues ; fermées par défaut (avec des dizaines de cartes, une liste ouverte serait trop longue).
  const acc = store.get('carteAcc', null) || { mine: false, dispo: false };
  const ouvert = k => !!acc[k];
  renderPage(t('Cartes'), `<div class="notes">
    ${ready ? `<a class="btn wide solid" href="#/map">${t('Ouvrir la carte')}</a>` : ''}
    ${e.libre ? `<div class="cspace"><div class="cgauge" role="progressbar" aria-label="${t('Espace occupé par les cartes')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${occ}"><i style="width:${occ}%"></i></div>
      <small>${t('{libre} libres · {pris} utilisés', { libre: carteOctets(e.libre), pris: carteOctets(tout) })}</small></div>` : ''}
    ${mine.length ? `<details class="cacc" id="cacc-mine"${ouvert('mine') ? ' open' : ''}><summary>${t('Mes cartes')} <span>${mine.length}</span>${CHEV}</summary>${mine.map(carteDep).join('')}</details>` : ''}
    ${dispo.length ? `<details class="cacc" id="cacc-dispo"${ouvert('dispo') ? ' open' : ''}><summary>${t('Disponibles')} <span>${dispo.length}</span>${CHEV}</summary>${dispo.length > 6 ? `<div class="cacc-q"><input id="cdq" type="search" placeholder="${t('Rechercher un département')}" aria-label="${t('Rechercher un département')}" autocomplete="off"></div>` : ''}<div id="cdispo">${dispo.map(ligneDispo).join('')}</div></details>` : ''}
    <p class="attrib">© IGN</p></div>`);
  const dep = code => [code, (CARTE_CAT[code] || {}).nom || code];
  const each = (a, f) => document.querySelectorAll(`#content [data-${a}]`).forEach(b => b.onclick = () => f(b.dataset[a]));
  const go = list => { list.forEach(x => { carteErreurs.delete(x); Cartes.telecharger(x); }); setTimeout(renderCarteDl, 150); };
  const reseau = () => (window.Maint ? Maint.online() : navigator.onLine) || (toast(t('Pas de réseau')), false);
  const accord = list => carteAccord(list, () => go(list));
  each('cadd', c => window.Cartes && reseau() && carteFenetre(dep(c), null));
  each('cpause', c => { if (window.Cartes) carteFichiers(c).filter(x => x in carteEtat().encours).forEach(x => Cartes.annuler(x)); setTimeout(renderCarteDl, 300); });
  each('cresume', c => window.Cartes && reseau() && accord(carteDepEtat(c, carteEtat(), verif).part));
  each('cretry', c => window.Cartes && reseau() && accord(carteDepEtat(c, carteEtat(), verif).err));
  each('cmaj', c => window.Cartes && reseau() && accord(carteDepEtat(c, carteEtat(), verif).maj));
  each('cmore', c => openMore([['Ajouter ou retirer des calques', () => window.Cartes && carteFenetre(dep(c), null, true)],
    ['Supprimer la carte', () => carteSupprimer(c)]], carteDepNom(c)));
  ['mine', 'dispo'].forEach(k => { const d = $(`#cacc-${k}`); if (d) d.ontoggle = () => store.set('carteAcc', { ...store.get('carteAcc', acc), [k]: d.open }); });
  if ($('#cdq')) $('#cdq').oninput = ev => { const f = fold(ev.target.value.trim()); document.querySelectorAll('#cdispo .crow').forEach(r => { r.hidden = !!f && !fold(r.textContent).includes(f); }); };
}
function carteSupprimer(code) {
  const box = document.createElement('div');
  box.className = 'modal';
  box.innerHTML = `<div class="modal-card"><h2>${uiEsc(t('Supprimer la carte {nom} ?', { nom: carteDepNom(code) }))}</h2>
    <div class="actions">${btn(t('Annuler'), { id: 'cdno' })}${btn(t('Supprimer'), { kind: 'solid', id: 'cdyes' })}</div></div>`;
  openDialog(box);
  box.querySelector('#cdno').onclick = () => box.remove();
  box.querySelector('#cdyes').onclick = () => {
    box.remove();
    if (!window.Cartes) return;
    const e = carteEtat();
    carteFichiers(code).forEach(x => { if (x in e.encours) Cartes.annuler(x); if (x in e.fichiers || x in e.partiels) Cartes.supprimer(x); carteErreurs.delete(x); });
    announce(t('Carte supprimée'));
    setTimeout(renderCarteDl, 300);
  };
}
window.renderCarteDl = renderCarteDl; // page ouverte par app.js (TOOLS), et carte.js
