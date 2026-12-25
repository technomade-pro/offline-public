// ----- Notes -----
// Gardées dans le téléphone : [{ id, title, body, cat, at }], la plus récente en premier.
const notes = () => store.get('notes', []);
const noteCats = () => [...new Set(notes().map(n => n.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
let noteFilter = '';
function renderNotes() {
  const cats = noteCats();
  if (noteFilter && !cats.includes(noteFilter)) noteFilter = '';
  const list = notes().filter(n => !noteFilter || n.cat === noteFilter).sort((a, b) => b.at - a.at);
  const when = at => new Date(at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  renderPage(t('Notes'), `<div class="notes">
    <a class="btn solid wide" href="#/note?id=new">${t('Nouvelle note')}</a>
    ${cats.length ? `<div class="chips note-cats"><button class="chip${noteFilter ? '' : ' on'}" data-c="">${t('Toutes')}</button>${cats.map(c =>
      `<button class="chip${c === noteFilter ? ' on' : ''}" data-c="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}</div>` : ''}
    ${list.length ? `<div class="plist">${list.map(n => `<a class="prow note-r" href="#/note?id=${n.id}"><span><b>${escapeHtml(n.title || n.body.split('\n')[0] || t('Sans titre'))}</b>
      <small>${n.cat ? `<i class="ncat">${escapeHtml(n.cat)}</i>` : ''}${when(n.at)} · ${escapeHtml(n.body.replace(/\s+/g, ' ').slice(0, 90))}</small></span><i class="chev" aria-hidden="true">${CHEV}</i></a>`).join('')}</div>` : ''}
    </div>`);
  document.querySelectorAll('.note-cats .chip').forEach(b => b.onclick = () => { noteFilter = b.dataset.c; renderNotes(); });
}
function renderNote() {
  const id = new URLSearchParams(location.hash.split('?')[1] || '').get('id');
  let n = notes().find(x => x.id === id);
  const isNew = !n;
  if (!n) n = { id: Date.now().toString(36), title: '', body: '', cat: noteFilter, at: Date.now() };
  renderPage(n.title || t('Nouvelle note'), `<div class="note-edit">
    <input id="ntitle" placeholder="${t('Titre')}" value="${escapeHtml(n.title)}">
    <input id="ncat" placeholder="${t('Catégorie')}" list="ncats" value="${escapeHtml(n.cat || '')}">
    <datalist id="ncats">${noteCats().map(c => `<option value="${escapeHtml(c)}">`).join('')}</datalist>
    <textarea id="nbody" placeholder="${t('Note')}">${escapeHtml(n.body)}</textarea>
    <div class="actions">${window.Dictee ? `<button class="btn" id="nmic">${t('Dicter')}</button>` : ''}<button class="btn solid" id="nsave">${isNew ? t('Ajouter') : t('Enregistrer')}</button>
    ${isNew ? '' : `<button class="btn" id="ndel">${t('Supprimer')}</button>`}</div></div>`);
  const save = () => {
    n = { ...n, title: $('#ntitle').value.trim(), cat: $('#ncat').value.trim(), body: $('#nbody').value, at: Date.now() };
    const all = notes().filter(x => x.id !== n.id);
    // Une note vide n'est pas gardée.
    store.set('notes', n.title || n.body.trim() ? [n, ...all] : all);
    $('#title').textContent = n.title || t('Nouvelle note');
  };
  ['#ntitle', '#ncat', '#nbody'].forEach(s => $(s).addEventListener('input', save));
  $('#nsave').onclick = () => { save(); if (n.title || n.body.trim()) toast(t('Note enregistrée'), true); location.hash = '#/notes'; };
  // Dictée : reconnaissance vocale d'Android (Dictee.java), hors ligne si la langue est téléchargée ; le texte s'ajoute à la note.
  let micOn = false;
  if ($('#nmic')) $('#nmic').onclick = () => { if (micOn) Dictee.stop(); else Dictee.listen(); };
  window.onDicteeState = on => { micOn = on; if ($('#nmic')) $('#nmic').textContent = on ? t('J\x27écoute… Arrêter') : t('Dicter'); };
  window.onDictee = (text, err) => {
    if (!$('#nbody')) return;
    if (err) {
      toast({ none: t('Reconnaissance vocale absente du téléphone'), perm: t('Micro non autorisé'), empty: t('Rien entendu'),
        nomodel: t('Dictée hors ligne indisponible sur ce téléphone'),
        download: window.Maint && Maint.online() ? t('Français en téléchargement : réessayez dans quelques minutes') : t('Français à installer : rappuyez sur Dicter avec Internet') }[err] || t('Rien entendu'));
      return;
    }
    const b = $('#nbody');
    b.value = (b.value && !/\s$/.test(b.value) ? b.value + ' ' : b.value) + text;
    save();
  };
  // Suppression en deux appuis : le premier demande confirmation (pas de boîte système dans la WebView).
  if ($('#ndel')) $('#ndel').onclick = () => {
    const b = $('#ndel');
    if (!b.classList.contains('armed')) {
      b.classList.add('armed');
      b.textContent = t('Confirmer la suppression');
      setTimeout(() => { if (b.isConnected) { b.classList.remove('armed'); b.textContent = t('Supprimer'); } }, 4000);
      return;
    }
    store.set('notes', notes().filter(x => x.id !== n.id));
    location.hash = '#/notes';
  };
  const body = $('#nbody');
  const grow = () => { body.style.height = 'auto'; body.style.height = Math.max(240, body.scrollHeight) + 'px'; };
  body.addEventListener('input', grow);
  grow();
  if (!n.title && !n.body) $('#ntitle').focus();
}

// ----- Dates locales -----
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dayLabel = s => {
  const auj = ymd(new Date()), dem = ymd(new Date(Date.now() + DAY));
  return s === auj ? t('Aujourd\'hui') : s === dem ? t('Demain') : fromYmd(s).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
};
// Bouton de suppression en deux appuis (pas de boîte système dans la WebView).
function armDelete(b, label, done) {
  b.onclick = e => {
    e.preventDefault();
    if (!b.classList.contains('armed')) {
      b.classList.add('armed');
      const aria = b.getAttribute('aria-label');
      b.textContent = t('Confirmer');
      b.setAttribute('aria-label', t('Confirmer la suppression'));
      setTimeout(() => { if (b.isConnected) { b.classList.remove('armed'); b.innerHTML = label; if (aria) b.setAttribute('aria-label', aria); } }, 4000);
      return;
    }
    done();
  };
}

// ----- Tâches -----
// [{ id, text, cat, due (AAAA-MM-JJ ou ''), done, at }]
const todos = () => store.get('todos', []);
let todoView = 'todo', todoCat = '', todoEdit = null;
function renderTodos() {
  const all = todos();
  const cats = [...new Set(all.map(x => x.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  if (todoCat && !cats.includes(todoCat)) todoCat = '';
  const today = ymd(new Date());
  const list = all.filter(x => (todoView === 'done') === !!x.done && (!todoCat || x.cat === todoCat))
    .sort((a, b) => (a.due || '9999') .localeCompare(b.due || '9999') || a.at - b.at);
  const nDone = all.filter(x => x.done).length;
  renderPage(t('Tâches'), `<div class="notes">
    <form class="todo-add" id="tadd">
      <input id="ttext" placeholder="${t('Nouvelle tâche')}" autocomplete="off">
      <div class="todo-row"><input id="tdue" type="date"><input id="tcat" placeholder="${t('Catégorie')}" list="tcats">
      <button class="btn solid">${t('Ajouter')}</button></div>
      <datalist id="tcats">${cats.map(c => `<option value="${escapeHtml(c)}">`).join('')}</datalist>
    </form>
    <div class="chips note-cats">
      <button class="chip${todoView === 'todo' ? ' on' : ''}" data-v="todo">${t('À faire')}</button>
      <button class="chip${todoView === 'done' ? ' on' : ''}" data-v="done">${t('Faites')}${nDone ? ` (${nDone})` : ''}</button>
      ${cats.map(c => `<button class="chip${c === todoCat ? ' on' : ''}" data-c="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}
    </div>
    ${list.length ? '<div class="plist">' : ''}${list.map(x => x.id === todoEdit ? `<form class="todo-add ev-edit" id="tedit">
        <input id="etext" value="${escapeHtml(x.text)}" autocomplete="off">
        <div class="todo-row"><input id="edue" type="date" value="${x.due || ''}"><input id="ecat" placeholder="${t('Catégorie')}" list="tcats" value="${escapeHtml(x.cat || '')}"></div>
        <div class="todo-row"><button class="btn solid">${t('Enregistrer')}</button><button type="button" class="btn" id="tcancel">${t('Annuler')}</button>
          <button type="button" class="mv del" data-del="${x.id}" aria-label="${t('Supprimer')}">${icon('close')}</button></div></form>`
      : `<div class="todo${x.done ? ' done' : ''}${!x.done && x.due && x.due < today ? ' late' : ''}">
      <input type="checkbox" data-id="${x.id}"${x.done ? ' checked' : ''} aria-label="${t('Faite')}">
      <button class="tbody" data-tedit="${x.id}"><b>${escapeHtml(x.text)}</b>
      ${x.due || x.cat ? `<small>${x.due ? dayLabel(x.due) : ''}${x.due && x.cat ? ' · ' : ''}${x.cat ? escapeHtml(x.cat) : ''}</small>` : ''}</button></div>`).join('')}${list.length ? '</div>' : ''}
    ${todoView === 'done' && nDone ? `<button class="btn" id="tclear">${t('Effacer les tâches faites')}</button>` : ''}
  </div>`);
  $('#tadd').onsubmit = e => {
    e.preventDefault();
    const text = $('#ttext').value.trim();
    if (!text) return;
    store.set('todos', [...todos(), { id: Date.now().toString(36), text, cat: $('#tcat').value.trim(), due: $('#tdue').value, done: false, at: Date.now() }]);
    todoView = 'todo';
    renderTodos();
    $('#ttext').focus();
  };
  document.querySelectorAll('.note-cats [data-v]').forEach(b => b.onclick = () => { todoView = b.dataset.v; renderTodos(); });
  document.querySelectorAll('.note-cats [data-c]').forEach(b => b.onclick = () => { todoCat = todoCat === b.dataset.c ? '' : b.dataset.c; renderTodos(); });
  document.querySelectorAll('.todo input[type=checkbox]').forEach(c => c.onchange = () => {
    store.set('todos', todos().map(x => x.id === c.dataset.id ? { ...x, done: c.checked } : x));
    setTimeout(renderTodos, 250);
  });
  document.querySelectorAll('[data-del]').forEach(b => armDelete(b, icon('close'), () => {
    store.set('todos', todos().filter(x => x.id !== b.dataset.del));
    todoEdit = null;
    renderTodos();
  }));
  // Modifier une tâche : un appui sur son texte ouvre ses champs.
  document.querySelectorAll('[data-tedit]').forEach(b => b.onclick = () => { todoEdit = b.dataset.tedit; renderTodos(); });
  const form = $('#tedit');
  if (form) {
    $('#tcancel').onclick = () => { todoEdit = null; renderTodos(); };
    form.onsubmit = e => {
      e.preventDefault();
      const text = $('#etext').value.trim();
      if (!text) return;
      store.set('todos', todos().map(x => x.id === todoEdit ? { ...x, text, due: $('#edue').value, cat: $('#ecat').value.trim() } : x));
      todoEdit = null;
      renderTodos();
    };
  }
  const clear = $('#tclear');
  if (clear) armDelete(clear, t('Effacer les tâches faites'), () => { store.set('todos', todos().filter(x => !x.done)); renderTodos(); });
}

// ----- Calendrier -----
// Événements : [{ id, date (AAAA-MM-JJ), time (HH:MM ou ''), title }] ; les tâches à échéance s'y ajoutent.
const events = () => store.get('events', []);
let calMonth = null, calDay = null, calEdit = null;
// Rappels : minutes avant l'événement ; « » pour aucun. Programmés par ReminderReceiver (Android).
const REMS = [['0', 'À l\x27heure'], ['15', '15 min avant'], ['60', '1 h avant'], ['1440', 'La veille'], ['', 'Sans rappel']];
const remOptions = v => REMS.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${k === '' ? t(l) : t('Rappel : {quand}', { quand: t(l).toLowerCase() })}</option>`).join('');
function syncReminders() {
  if (!window.Rappels) return;
  const now = Date.now();
  const list = [...events().filter(e => e.time && e.rem !== '').map(e => {
    const [y, mo, d] = e.date.split('-').map(Number), [h, mi] = e.time.split(':').map(Number);
    const at = new Date(y, mo - 1, d, h, mi).getTime() - (+(e.rem ?? 0)) * 60000;
    return { id: e.id, at, title: e.title, text: t('{jour} à {heure}', { jour: dayLabel(e.date), heure: e.time }) };
  }), ...stockReminders()].filter(r => r.at > now);
  Rappels.set(JSON.stringify(list.concat(pfRappels(now))));
}
function renderCalendar() {
  const today = ymd(new Date());
  calDay = calDay || today;
  calMonth = calMonth || calDay.slice(0, 7);
  const [y, m] = calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // lundi en premier
  const ev = events(), td = todos().filter(x => x.due && !x.done);
  const busy = new Set([...ev.map(e => e.date), ...td.map(x => x.due)]);
  let grid = '';
  for (let i = 0; i < lead; i++) grid += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const s = `${calMonth}-${String(d).padStart(2, '0')}`;
    const wd = ownDay(s);
    grid += `<button class="cday${s === today ? ' today' : ''}${s === calDay ? ' sel' : ''}${busy.has(s) ? ' busy' : ''}" data-d="${s}">${d}${wd ? `<i class="cwx">${icon(wmo(wd.code)[1])}</i>` : ''}</button>`;
  }
  const dayEv = ev.filter(e => e.date === calDay).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const dayTd = td.filter(x => x.due === calDay);
  const monthName = first.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' });
  renderPage(t('Calendrier'), `<div class="notes calview">
    <div class="plist cal-c"><div class="cal-head"><button class="mv" id="cprev" aria-label="${t('Mois précédent')}">${icon('back')}</button>
      <b>${monthName.charAt(0).toUpperCase() + monthName.slice(1)}</b>
      <button class="mv" id="cnext" aria-label="${t('Mois suivant')}">${CHEV}</button></div>
    <div class="cal-grid">${t('L M M J V S D').split(' ').map(x => `<i>${x}</i>`).join('')}${grid}</div></div>
    <h2 class="wx-h">${dayLabel(calDay)}</h2>
    ${(w => w ? `<a class="cal-wx" href="#/meteo"><span class="sym">${icon(wmo(w.code)[1])}</span> ${wmo(w.code)[0]} · ${r0(w.max)}° / ${r0(w.min)}°</a>` : '')(ownDay(calDay))}
    ${dayEv.length || dayTd.length ? '<div class="plist">' : ''}${dayEv.map(e => e.id === calEdit ? `<form class="todo-add ev-edit" id="cedit">
        <input id="etitle" value="${escapeHtml(e.title)}" autocomplete="off">
        <div class="todo-row"><input id="edate" type="date" value="${e.date}"><input id="etime" type="time" value="${e.time || ''}"></div>
        <select id="erem" class="wide-select">${remOptions(e.rem ?? '0')}</select>
        <div class="todo-row"><button class="btn solid">${t('Enregistrer')}</button><button type="button" class="btn" id="ecancel">${t('Annuler')}</button>
          <button type="button" class="mv del" data-del="${e.id}" aria-label="${t('Supprimer')}">${icon('close')}</button></div></form>`
      : `<button class="todo ev" data-edit="${e.id}"><span><b>${escapeHtml(e.title)}</b>${e.time ? `<small>${e.time}${e.rem !== '' && e.rem != null ? ` · ${t('rappel {quand}', { quand: t(REMS.find(x => x[0] === e.rem)[1]).toLowerCase() })}` : ''}</small>` : ''}</span></button>`).join('')}
    ${dayTd.map(x => `<a class="todo" href="#/taches"><span><b>${escapeHtml(x.text)}</b><small>${t('Tâche')}${x.cat ? ' · ' + escapeHtml(x.cat) : ''}</small></span></a>`).join('')}${dayEv.length || dayTd.length ? '</div>' : ''}
    <form class="todo-add" id="cadd"><input id="ctitle" placeholder="${t('Nouvel événement')}" autocomplete="off">
      <div class="todo-row"><input id="ctime" type="time" aria-label="${t('Heure')}"><select id="crem" class="wide-select" aria-label="${t('Rappel')}">${remOptions('0')}</select></div>
      <button class="btn solid">${t('Ajouter')}</button></form>
  </div>`);
  $('#cprev').onclick = () => { const d = new Date(y, m - 2, 1); calMonth = ymd(d).slice(0, 7); renderCalendar(); };
  $('#cnext').onclick = () => { const d = new Date(y, m, 1); calMonth = ymd(d).slice(0, 7); renderCalendar(); };
  document.querySelectorAll('.cday').forEach(b => b.onclick = () => { calDay = b.dataset.d; renderCalendar(); });
  $('#cadd').onsubmit = e => {
    e.preventDefault();
    const title = $('#ctitle').value.trim();
    if (!title) return;
    store.set('events', [...events(), { id: Date.now().toString(36), date: calDay, time: $('#ctime').value, rem: $('#crem').value, title }]);
    syncReminders();
    renderCalendar();
  };
  document.querySelectorAll('[data-del]').forEach(b => armDelete(b, icon('close'), () => {
    store.set('events', events().filter(x => x.id !== b.dataset.del));
    syncReminders();
    calEdit = null;
    renderCalendar();
  }));
  // Modifier un événement : un appui ouvre ses champs.
  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { calEdit = b.dataset.edit; renderCalendar(); });
  const form = $('#cedit');
  if (form) {
    $('#ecancel').onclick = () => { calEdit = null; renderCalendar(); };
    form.onsubmit = e => {
      e.preventDefault();
      const title = $('#etitle').value.trim(), date = $('#edate').value || calDay;
      if (!title) return;
      store.set('events', events().map(x => x.id === calEdit ? { ...x, title, date, time: $('#etime').value, rem: $('#erem').value } : x));
      syncReminders();
      calEdit = null;
      calDay = date;
      calMonth = date.slice(0, 7);
      renderCalendar();
    };
  }
}

