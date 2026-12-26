// Une valeur fictive pour chaque clé que le code de main enregistre.
import { DEMO } from '../harnais.mjs';

const T = Date.now(), r = { at: T, lat: 48.8566, lon: 2.3522, items: [] };
export const TOUT = { ...DEMO(), langue: 'fr', migration: 4, homePane: 0,
  stock: [{ id: 's1', code: '3017620422003', nom: 'Pâte à tartiner 🍫', cat: 'conserves', dlc: '2027-05-01', qte: 3, at: T }, { id: 's2', code: '', nom: 'Bœuf séché', cat: 'conserves', dlc: '', qte: 2, at: T }],
  stockBase: { 3017620422003: { nom: 'Pâte à tartiner 🍫', cat: 'conserves' } }, stockEnCours: null, stockVue: 'cat', stockCamId: 'cam-0',
  favs: ['m-brulure', 'Water', 'Desert'], tasks: { 'kit-1': 1, 'eau-été': 1 }, kit: { on: { eau: 1, radio: 1 }, per: { eau: '2027-01' }, extra: ['Clé du chalet 🗝️'] },
  pfms: { nom: 'Élodie Noël 🧭', tel: '06 12 34 56 78' }, cities: [{ id: 'c1', name: 'Besançon', sub: 'Doubs', lat: 47.24, lon: 6.02 }], wxc_c1: { at: T, data: null },
  carteFam: ['sante', 'eau'], carteNuitMode: 'auto', carteVue: { c: [2.3522, 48.8566], z: 12 }, carteVus: { courbes: true, photo: false }, carteAcc: { mine: true, dispo: false }, carteNord: true, carteNrj: ['bornes'], carteOfferte: true, carteVerif: { at: T, tailles: { '75-plan': 15505573 } },
  carbuFav: ['75001001'], carbuFuel: 1, carbuNear: { at: T, list: [] }, carbuPrix: { at: T, list: [] }, cielCam: true, cielCouches: { planetes: true }, conv: { longueur: { from: 'm', to: 'ft', v: '12,5' } }, follow: null,
  lsfText: 'ÉTÉ', morseText: 'SOS NOËL', notifs: { permis: true, meteo: false }, notifsAvant: ['meteo'], toutDep: '75', toutPortee: 'dep', toutTard: T, wifiInfo: T, wifiSeul: true, watchThr: 70, traceGoal: 'Forêt', navMode: 'velo', hud: null,
  avisBrouillon: { type: 'bug', texte: 'Brouillon œ' }, couleur: 'foret', fond: 'ardoise', font: 'system', lisib: null, theme: 'light', antOp: '', ant: r, res: r, risk: null, riskR: 20, alTrad: null, scroll: { 'm-brulure': 420 },
  annoncesTest: false, histTest: false, demTried_k1: true, dem_k1: { cum: [0, 100], z: [200, 210] }, obs: null, obsHist: [], placesAuto: true, sauvegardeAuto: false, syncAuto: false, backupSig: 12345 };
