// Réponses d'Open-Meteo pour les tests, bonnes et mauvaises : la même liste vérifie la page (test-meteo.mjs, previsionOk) et le
// code Java (test-meteo-java.mjs, Prevision.java), qui doivent toujours être d'accord.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

// Prévision de 7 jours à partir du jour donné (AAAA-MM-JJ) : temps code et température t ; change(d) la modifie.
export const prevision = (jour, code = 3, t = 17, change = () => {}) => {
  const jours = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(jour + 'T00:00Z') + i * 864e5).toISOString().slice(0, 10)), h = v => Array(168).fill(v), j = v => Array(7).fill(v);
  const d = { latitude: 48.85, longitude: 2.35, utc_offset_seconds: 0,
    hourly: { time: jours.flatMap(x => Array.from({ length: 24 }, (_, i) => `${x}T${String(i).padStart(2, '0')}:00`)), temperature_2m: h(t), apparent_temperature: h(t - 2), weather_code: h(code), precipitation_probability: h(0), precipitation: h(0), wind_speed_10m: h(11), wind_gusts_10m: h(20) },
    daily: { time: jours, weather_code: j(code), temperature_2m_max: j(t + 4), temperature_2m_min: j(t - 4), precipitation_sum: j(0), precipitation_probability_max: j(0), wind_speed_10m_max: j(15), wind_gusts_10m_max: j(25) } };
  change(d);
  return d;
};
const vides = (l, n) => l.fill(null, 0, n);
// [nom, texte de la réponse, utilisable]
export const cas = jour => {
  const p = change => JSON.stringify(prevision(jour, 3, 17, change));
  return [
    ['complète', p(), true],
    ['sans ressenti', p(d => { delete d.hourly.apparent_temperature; }), true],
    ['sans pluie ni vent', p(d => { for (const k of ['precipitation_probability', 'precipitation', 'wind_speed_10m', 'wind_gusts_10m']) delete d.hourly[k]; for (const k of ['precipitation_sum', 'wind_speed_10m_max', 'wind_gusts_10m_max']) delete d.daily[k]; }), true],
    ['quelques heures inconnues', p(d => { vides(d.hourly.weather_code, 40); vides(d.hourly.temperature_2m, 40); }), true],
    ['vide', '', false], ['null', 'null', false], ['liste vide', '[]', false], ['objet vide', '{}', false], ['page web', '<html><body>Connexion</body></html>', false],
    ['coupée', p().slice(0, 900), false], ['erreur du service', '{"error":true,"reason":"limite"}', false],
    ['sans position', p(d => { delete d.latitude; }), false], ['position en texte', p(d => { d.latitude = '48.85'; }), false],
    ['sans heures', p(d => { delete d.hourly; }), false], ['heures nulles', p(d => { d.hourly = null; }), false], ['heures vides', p(d => { d.hourly.time = []; }), false],
    ['heures illisibles', p(d => { d.hourly.time[5] = 'demain'; }), false], ['sans temps', p(d => { delete d.hourly.weather_code; }), false],
    ['sans température', p(d => { delete d.hourly.temperature_2m; }), false], ['températures toutes inconnues', p(d => { vides(d.hourly.temperature_2m, 168); }), false],
    ['plus de la moitié du temps inconnue', p(d => { vides(d.hourly.weather_code, 100); }), false], ['temps écourté', p(d => { d.hourly.weather_code.length = 60; }), false],
    ['sans jours', p(d => { delete d.daily; }), false], ['jours sans maximum', p(d => { delete d.daily.temperature_2m_max; }), false], ['jours sans temps', p(d => { delete d.daily.weather_code; }), false],
  ];
};
// Vrai code de org.json, tel qu'Android l'exécute, dans les sources du SDK ; '' s'il est absent.
export const sourcesJson = () => {
  const base = path.join(process.env.ANDROID_HOME || path.join(homedir(), 'Android', 'Sdk'), 'sources');
  const v = existsSync(base) ? readdirSync(base).filter(x => existsSync(path.join(base, x, 'org/json/JSONObject.java'))).sort() : [];
  return v.length ? path.join(base, v.at(-1), 'org/json') : '';
};
