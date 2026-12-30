// Prévisions enregistrées par Android : node tools/test-meteo-java.mjs
// Weather.java, MeteoWatch.java et Prevision.java sont compilés tels quels et exécutés sur le PC, avec le vrai org.json d'Android
// (sources du SDK) ; le reste d'Android et le réseau sont simulés. Une mauvaise réponse ne remplace jamais une prévision gardée.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cas, prevision, sourcesJson } from './meteo-cas.mjs';

const JSON_ANDROID = sourcesJson();
if (!JSON_ANDROID) { console.log('NON LANCÉ : sources d\'Android absentes du SDK (sources/android-*)'); process.exit(1); }
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), JAVA = path.join(root, 'app/src/main/java');
const echecs = [];
let controles = 0;
const verifie = (vrai, quoi) => { controles++; if (!vrai) echecs.push(quoi); };

// ---------- Android simulé ----------
const dir = mkdtempSync(path.join(tmpdir(), 'offline-meteo-')), P = 'fr/offline/manuelsurvie/';
const ecrit = (f, s) => { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), s); };
const classe = (nom, corps, avant = '') => { const i = nom.lastIndexOf('.'); ecrit(nom.replace(/\./g, '/') + '.java', `package ${nom.slice(0, i)}; ${avant} public ${corps.replace('$', nom.slice(i + 1))}`); };
cpSync(JSON_ANDROID, path.join(dir, 'org/json'), { recursive: true });
classe('android.compat.annotation.UnsupportedAppUsage', '@interface $ { }');
classe('android.annotation.SystemApi', '@interface $ { enum Client { MODULE_LIBRARIES } Client client() default Client.MODULE_LIBRARIES; }');
classe('libcore.util.NonNull', '@interface $ { }', 'import java.lang.annotation.*; @Target({ElementType.TYPE_USE, ElementType.METHOD, ElementType.PARAMETER, ElementType.FIELD})');
classe('libcore.util.Nullable', '@interface $ { }', 'import java.lang.annotation.*; @Target({ElementType.TYPE_USE, ElementType.METHOD, ElementType.PARAMETER, ElementType.FIELD})');
classe('android.webkit.JavascriptInterface', '@interface $ { }');
classe('android.webkit.WebView', 'class $ { public final java.util.concurrent.LinkedBlockingQueue<String> js = new java.util.concurrent.LinkedBlockingQueue<>(); public void evaluateJavascript(String s, Object o) { js.add(s); } }');
classe('android.content.SharedPreferences', `class $ { final Map<String, Object> m = new HashMap<>(); public SharedPreferences edit() { return this; } public void apply() { }
  public String getString(String k, String d) { return (String) m.getOrDefault(k, d); } public long getLong(String k, long d) { return (Long) m.getOrDefault(k, d); }
  public SharedPreferences putString(String k, String v) { m.put(k, v); return this; } public SharedPreferences putLong(String k, long v) { m.put(k, v); return this; } }`, 'import java.util.*;');
classe('android.content.Context', `class $ { public static final int MODE_PRIVATE = 0; final Map<String, SharedPreferences> p = new HashMap<>(); public final android.app.NotificationManager nm = new android.app.NotificationManager();
  public SharedPreferences getSharedPreferences(String n, int i) { return p.computeIfAbsent(n, x -> new SharedPreferences()); }
  public <T> T getSystemService(Class<T> c) { return c.cast(c == android.app.NotificationManager.class ? nm : c == android.net.ConnectivityManager.class ? new android.net.ConnectivityManager() : new android.app.job.JobScheduler()); } }`, 'import java.util.*;');
classe('android.app.Activity', 'class $ extends android.content.Context { public int checkSelfPermission(String p) { return 0; } public void runOnUiThread(Runnable r) { r.run(); } }');
classe('android.Manifest', 'class $ { public static class permission { public static final String ACCESS_COARSE_LOCATION = "p"; } }');
classe('android.content.pm.PackageManager', 'class $ { public static final int PERMISSION_GRANTED = 0; }');
classe('android.location.Location', 'class $ { public double getLatitude() { return 48.85; } public double getLongitude() { return 2.35; } }');
classe('android.net.ConnectivityManager', 'class $ { public static boolean reseau = true; public Object getActiveNetwork() { return this; } public NetworkCapabilities getNetworkCapabilities(Object n) { return reseau ? new NetworkCapabilities() : null; } }');
classe('android.net.NetworkCapabilities', 'class $ { public static final int NET_CAPABILITY_INTERNET = 12; public boolean hasCapability(int c) { return true; } }');
classe('android.content.ComponentName', 'class $ { public ComponentName(Context c, Class<?> k) { } }');
classe('android.content.Intent', 'class $ { public static final int FLAG_ACTIVITY_NEW_TASK = 1, FLAG_ACTIVITY_SINGLE_TOP = 2; public Intent(Context c, Class<?> k) { } public Intent addFlags(int f) { return this; } public Intent putExtra(String k, String v) { return this; } }');
classe('android.app.PendingIntent', 'class $ { public static final int FLAG_IMMUTABLE = 1, FLAG_UPDATE_CURRENT = 2; public static PendingIntent getActivity(android.content.Context c, int i, android.content.Intent t, int f) { return null; } }');
classe('android.app.NotificationChannel', 'class $ { public NotificationChannel(String i, String n, int k) { } }');
classe('android.app.NotificationManager', 'class $ { public static final int IMPORTANCE_HIGH = 4; public final java.util.List<String> textes = new java.util.ArrayList<>(); public void createNotificationChannel(NotificationChannel c) { } public void notify(int i, Notification n) { textes.add(n.texte); } }');
classe('android.app.Notification', `class $ { String texte; public static class Builder { final Notification n = new Notification(); public Builder(android.content.Context c, String k) { } public Builder setSmallIcon(int i) { return this; } public Builder setContentTitle(String s) { return this; }
  public Builder setContentText(String s) { n.texte = s; return this; } public Builder setContentIntent(PendingIntent p) { return this; } public Builder setAutoCancel(boolean b) { return this; } public Notification build() { return n; } } }`);
classe('android.app.job.JobParameters', 'class $ { }');
classe('android.app.job.JobService', 'abstract class $ extends android.content.Context { public abstract boolean onStartJob(JobParameters p); public abstract boolean onStopJob(JobParameters p); public void jobFinished(JobParameters p, boolean b) { } }');
classe('android.app.job.JobScheduler', 'class $ { public JobInfo getPendingJob(int i) { return null; } public int schedule(JobInfo j) { return 1; } }');
classe('android.app.job.JobInfo', 'class $ { public static class Builder { public Builder(int i, android.content.ComponentName c) { } public Builder setPeriodic(long l) { return this; } public Builder setPersisted(boolean b) { return this; } public JobInfo build() { return null; } } }');
const ici = 'package fr.offline.manuelsurvie; import android.content.Context;';
ecrit(P + 'Sensors.java', `${ici} class Sensors { boolean position = true; void withLocation(java.util.function.Consumer<android.location.Location> f) { f.accept(position ? new android.location.Location() : null); } }`);
ecrit(P + 'MainActivity.java', `${ici} class MainActivity { }`);
ecrit(P + 'R.java', `${ici} class R { static class drawable { static final int ic_notif = 1; } }`);
ecrit(P + 'Notifs.java', `${ici} class Notifs { static boolean on(Context c, String k) { return true; } }`);
ecrit(P + 'Historique.java', `${ici} class Historique { static void ajoute(Context c, String a, String b, String d, String e) { } }`);
ecrit(P + 'Langue.java', `${ici} class Langue { static String t(Context c, String fr, String en) { return fr; } static java.util.Locale locale(Context c) { return java.util.Locale.FRANCE; } }`);
// Lit les scénarios, les joue, et rend ce que la page a reçu, ce qui est gardé et les notifications.
ecrit(P + 'Essai.java', `package fr.offline.manuelsurvie; import java.io.*; import java.net.*; import java.nio.file.*; import java.util.concurrent.TimeUnit; import org.json.*;
public class Essai { static JSONObject s; static int demandes; static String adresse;
  static class Reponse extends HttpURLConnection { Reponse(URL u) { super(u); } public void connect() { } public void disconnect() { } public boolean usingProxy() { return false; } public int getResponseCode() { return s.optInt("code", 200); }
    public InputStream getInputStream() throws IOException { demandes++; adresse = url.toString(); if (s.has("panne")) throw s.optString("panne").equals("delai") ? new SocketTimeoutException() : new UnknownHostException(); return new ByteArrayInputStream(s.optString("corps").getBytes("UTF-8")); } }
  public static void main(String[] a) throws Exception { URL.setURLStreamHandlerFactory(p -> p.startsWith("http") ? new URLStreamHandler() { protected URLConnection openConnection(URL u) { return new Reponse(u); } } : null);
    JSONArray l = new JSONArray(new String(Files.readAllBytes(Paths.get(a[0])), "UTF-8")), r = new JSONArray();
    for (int i = 0; i < l.length(); i++) { s = l.getJSONObject(i); demandes = 0; adresse = null; JSONObject o = new JSONObject(); android.app.Activity c = new android.app.Activity(); android.content.SharedPreferences p = c.getSharedPreferences("meteo", 0);
      if (s.has("garde")) p.putString("data", s.getString("garde")); android.net.ConnectivityManager.reseau = !s.optBoolean("horsLigne");
      if (s.has("veille")) { try { MeteoWatch.check(c, s.getLong("veille")); } catch (Exception e) { o.put("exception", e.getClass().getSimpleName()); } o.put("notifs", new JSONArray(c.nm.textes)); }
      else { android.webkit.WebView w = new android.webkit.WebView(); Sensors g = new Sensors(); g.position = !s.optBoolean("sansPosition"); new Weather(c, w, g).refresh(); o.put("page", w.js.poll(10, TimeUnit.SECONDS)); o.put("autres", w.js.size()); }
      o.put("garde", p.getString("data", "")); o.put("demandes", demandes); o.put("adresse", adresse); r.put(o); }
    Files.write(Paths.get(a[1]), r.toString().getBytes("UTF-8")); } }`);

// ---------- Scénarios ----------
const JOUR = '2026-12-29', MIDI = Date.parse(JOUR + 'T12:00Z'), H = 3600e3;
const ERREUR = 'window.onWeather&&onWeather({"error":"reseau"})';
const garde = (at, d) => JSON.stringify({ at, data: d }), BONNE = garde(5, prevision(JOUR, 0, 9)), ABIMEE = '{"at":5,"data":{}}';
const scenarios = [], attentes = [];
const joue = (nom, s, attendu) => { scenarios.push(s); attentes.push([nom, attendu]); };
const lu = x => { try { return JSON.parse(x); } catch { return null; } };
for (const [nom, corps, bon] of cas(JOUR)) for (const [quoi, g] of [['sans prévision gardée', undefined], ['avec une bonne prévision gardée', BONNE], ['avec une prévision abîmée gardée', ABIMEE]]) {
  joue(`réponse ${nom}, ${quoi}`, { corps, garde: g }, r => bon
    ? lu(r.garde)?.at > MIDI - 400 * 864e5 && JSON.stringify(lu(r.garde).data) === corps && r.page === `window.onWeather&&onWeather(${r.garde})`
    : r.garde === (g || '') && r.page === ERREUR);
}
for (const [nom, s] of [['réseau absent', { panne: 'reseau' }], ['délai dépassé', { panne: 'delai' }], ['erreur 500', { code: 500, corps: cas(JOUR)[0][1] }]]) joue(nom, { ...s, garde: BONNE }, r => r.garde === BONNE && r.page === ERREUR);
joue('position refusée', { sansPosition: true, garde: BONNE }, r => r.garde === BONNE && r.page.includes('"position"') && r.demandes === 0);
joue('adresse', { corps: '{}' }, r => r.demandes === 1 && r.autres === 0 && r.adresse.startsWith('https://api.open-meteo.com/v1/forecast?latitude=48.85&longitude=2.35&hourly=') && r.adresse.endsWith('&timezone=auto&forecast_days=7'));
// Veille de chaque heure (MeteoWatch) : orage prévu à 14 h dans la prévision gardée depuis 4 heures.
const orage = prevision(JOUR, 3, 9, d => { d.hourly.weather_code[14] = 95; }), VIEILLE = garde(MIDI - 4 * H, orage);
for (const [nom, corps, bon] of cas(JOUR)) joue(`veille, réponse ${nom}`, { veille: MIDI, garde: VIEILLE, corps }, r => bon ? lu(r.garde)?.at === MIDI && !r.notifs.length : r.garde === VIEILLE && r.notifs.join() === 'Orage dans 2 h');
joue('veille hors ligne', { veille: MIDI, garde: VIEILLE, horsLigne: true }, r => r.garde === VIEILLE && r.notifs.join() === 'Orage dans 2 h' && r.demandes === 0);
joue('veille, prévision récente : aucune demande', { veille: MIDI, garde: garde(MIDI - 2 * H, orage), corps: '{}' }, r => r.demandes === 0 && r.notifs.length === 1);
joue('veille, prévision abîmée gardée', { veille: MIDI, garde: ABIMEE, corps: '{}' }, r => r.garde === ABIMEE && !r.notifs.length);
// Heures au temps inconnu : ni fin de la pluie annoncée à tort, ni orage oublié ensuite.
const pluie = (suite) => garde(MIDI - H, prevision(JOUR, 3, 9, d => { d.hourly.weather_code.fill(61, 0, 13); suite(d.hourly.weather_code); }));
joue('fin de la pluie connue', { veille: MIDI, garde: pluie(() => {}) }, r => r.notifs.join() === 'Fin de la pluie dans 1 h (vers 13 h)');
joue('pluie, puis temps inconnu', { veille: MIDI, garde: pluie(c => c.fill(null, 13)) }, r => !r.notifs.length);
joue('temps inconnu, puis orage', { veille: MIDI, garde: pluie(c => { c.fill(null, 13, 15); c[15] = 95; }) }, r => r.notifs.join() === 'Orage dans 3 h');

try {
  writeFileSync(path.join(dir, 'scenarios.json'), JSON.stringify(scenarios));
  // Les classes simulées passent avant celles d'Offline (sourcepath) ; Prevision.java est trouvée dans l'application.
  execFileSync('javac', ['-nowarn', '-encoding', 'UTF-8', '-d', path.join(dir, 'out'), '-sourcepath', [dir, JAVA].join(path.delimiter), path.join(dir, P, 'Essai.java'), ...['Weather', 'MeteoWatch'].map(x => path.join(JAVA, P, x + '.java'))], { stdio: ['ignore', 'ignore', 'pipe'] });
  execFileSync('java', ['-Duser.timezone=UTC', '-cp', path.join(dir, 'out'), 'fr.offline.manuelsurvie.Essai', path.join(dir, 'scenarios.json'), path.join(dir, 'resultats.json')], { stdio: ['ignore', 'ignore', 'pipe'] });
  const lus = JSON.parse(readFileSync(path.join(dir, 'resultats.json'), 'utf8'));
  attentes.forEach(([nom, attendu], i) => { let bon = false; try { bon = attendu(lus[i]); } catch { /* résultat inattendu */ } verifie(bon, `${nom} : ${JSON.stringify(lus[i]).slice(0, 220)}`); });
} catch (e) { echecs.push(`Java non vérifié : ${String(e.stderr || e.message).split('\n').slice(0, 6).join(' ')}`); }
rmSync(dir, { recursive: true, force: true });
if (controles < 105) echecs.push(`${controles} contrôles seulement : test à adapter`);
console.log(echecs.length ? `ÉCHEC\n  ${echecs.join('\n  ')}` : `OK : ${controles} contrôles`);
process.exit(echecs.length ? 1 : 0);
