// Import d'une sauvegarde à terminer (ImportSur.java). Premier script de la page : les données sont remplacées avant que
// quoi que ce soit ne les lise. Script classique et sans dépendance ; en cas d'échec, Offline s'ouvre quand même.
// importAttente : null, ou { besoin } (Mo à libérer) tant que l'import n'est pas terminé. importPerdu : copie illisible.
window.importAttente = null;
window.importPerdu = false;
window.importTermine = false;
// Témoin écrit en dernier : relu dans un nouveau processus, il prouve que toutes les données sont sur le disque.
window.importReprise = function () {
  var S = window.Sauvegarde, r;
  if (!S || !S.importEnCours) return;
  try {
    r = S.importEnCours();
    if (!r) return;
    r = JSON.parse(r);
    if (r.id && localStorage.getItem('importTemoin') === r.id) {
      if (r.neuf && S.importFini()) localStorage.removeItem('importTemoin');
      return;
    }
    if (r.erreur === 'illisible') { window.importPerdu = true; return; }
    if (r.erreur) { window.importAttente = { besoin: r.besoin }; return; }
    // Tout ce qui n'est pas dans l'état voulu est retiré, sauf ce qui appartient au téléphone (garde : BACKUP_SKIP).
    var d = JSON.parse(r.donnees), garde = new RegExp(d.garde);
    var trop = Object.keys(localStorage).filter(function (k) { return !(k in d.pose) && !garde.test(k); });
    var change = Object.keys(d.pose).filter(function (k) { return localStorage.getItem(k) !== d.pose[k]; });
    // Les anciennes valeurs d'abord : les nouvelles n'ont pas à tenir en même temps qu'elles.
    trop.concat(change).forEach(function (k) { localStorage.removeItem(k); });
    change.forEach(function (k) { localStorage.setItem(k, d.pose[k]); });
    localStorage.setItem('importTemoin', r.id);
    window.importTermine = true;
  } catch (e) {
    window.importAttente = { besoin: r && r.besoin || 20 };
  }
};
window.importReprise();
