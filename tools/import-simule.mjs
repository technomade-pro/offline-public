// Import d'une sauvegarde, côté Android, simulé pour les tests de la page : mêmes réponses que ImportSur.java (vérifié, lui, par
// tools/test-import-java.mjs). À étaler dans window.Sauvegarde. État gardé dans sessionStorage, comme les fichiers d'Android :
// __imp (copie), __vu (page déjà servie : retiré par un test, il simule un nouveau démarrage), __impRep (réponse imposée à la
// préparation) et __impErr (erreur imposée à la reprise). La page qui se recharge reprend donc l'import comme sur le téléphone.
export const IMPORT_SIMULE = `...(() => {
    const S = sessionStorage, dit = x => { if (window.__ap) __ap.push(x); };
    return {
      importPreparer: (d, traces, pas) => { dit('prepare ' + traces + ' ' + pas); const r = S.getItem('__impRep') || 'ok'; if (r === 'exception') throw new Error('pont'); if (r === 'ok') { S.setItem('__imp', d); S.setItem('__vu', '1'); } return r; },
      importEnCours: () => { const d = S.getItem('__imp'), neuf = !S.getItem('__vu'), erreur = S.getItem('__impErr'); S.setItem('__vu', '1'); return !d ? '' : JSON.stringify({ neuf, ...(erreur === 'illisible' ? { erreur } : { id: JSON.parse(d).id, besoin: 42, ...(erreur ? { erreur } : { donnees: d }) }) }); },
      importFini: () => { dit('fini'); S.removeItem('__imp'); S.removeItem('__impErr'); return true; },
    };
  })()`;
