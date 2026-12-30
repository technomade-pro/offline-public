// Import d'une sauvegarde, côté Android : node tools/test-import-java.mjs
// ImportSur.java et Sauvegarde.java sont compilés tels quels et exécutés sur le PC, avec le vrai org.json d'Android (sources du SDK) et
// de vrais fichiers ; le reste d'Android est simulé. Offline est « tué » à chaque étape de l'import, puis à chaque étape de la reprise,
// et la mémoire est pleine à chaque étape : on retrouve toujours toutes les anciennes données, ou toutes les nouvelles.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourcesJson } from './meteo-cas.mjs';

const JSON_ANDROID = sourcesJson();
if (!JSON_ANDROID) { console.log('NON LANCÉ : sources d\'Android absentes du SDK (sources/android-*)'); process.exit(1); }
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), JAVA = path.join(root, 'app/src/main/java'), P = 'fr/offline/manuelsurvie/';
const dir = mkdtempSync(path.join(tmpdir(), 'offline-import-'));
const ecrit = (f, s) => { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), s); };
const classe = (nom, corps, avant = '') => { const i = nom.lastIndexOf('.'); ecrit(nom.replace(/\./g, '/') + '.java', `package ${nom.slice(0, i)}; ${avant} public ${corps.replaceAll('$', nom.slice(i + 1))}`); };

// ---------- Android simulé ----------
cpSync(JSON_ANDROID, path.join(dir, 'org/json'), { recursive: true });
classe('android.compat.annotation.UnsupportedAppUsage', '@interface $ { }');
classe('android.annotation.SystemApi', '@interface $ { enum Client { MODULE_LIBRARIES } Client client() default Client.MODULE_LIBRARIES; }');
for (const n of ['NonNull', 'Nullable']) classe(`libcore.util.${n}`, '@interface $ { }', 'import java.lang.annotation.*; @Target({ElementType.TYPE_USE, ElementType.METHOD, ElementType.PARAMETER, ElementType.FIELD})');
classe('android.webkit.JavascriptInterface', '@interface $ { }');
classe('android.webkit.WebView', 'class $ { public final java.util.concurrent.LinkedBlockingQueue<String> js = new java.util.concurrent.LinkedBlockingQueue<>(); public void evaluateJavascript(String s, Object o) { js.add(s); } }');
// Préférences : valeurs en mémoire et sur le disque. Mémoire pleine : commit() échoue mais garde la valeur en mémoire, comme Android.
classe('android.content.SharedPreferences', `class $ { public static boolean pleine; public Map<String, Object> disque = new HashMap<>(), m = new HashMap<>(); public void redemarre() { m = new HashMap<>(disque); }
  public String getString(String k, String d) { return (String) m.getOrDefault(k, d); } public long getLong(String k, long d) { return (Long) m.getOrDefault(k, d); } public Editor edit() { return new Editor(this); }
  public static class Editor { final SharedPreferences p; Editor(SharedPreferences p) { this.p = p; } public Editor putString(String k, String v) { p.m.put(k, v); return this; } public Editor putLong(String k, long v) { p.m.put(k, v); return this; } public Editor remove(String k) { p.m.remove(k); return this; }
    public void apply() { commit(); } public boolean commit() { if (pleine) return false; p.disque = new HashMap<>(p.m); return true; } } }`, 'import java.util.*;');
classe('android.content.Context', `class $ { public static final int MODE_PRIVATE = 0; public File base; public final Map<String, SharedPreferences> p = new HashMap<>(); public final ContentResolver cr = new ContentResolver();
  File d(String n) { File f = new File(base, n); f.mkdirs(); return f; } public File getFilesDir() { return d("files"); } public File getNoBackupFilesDir() { return d("no_backup"); } public File getCacheDir() { return d("cache"); } public File getDataDir() { return base; }
  public SharedPreferences getSharedPreferences(String n, int i) { return p.computeIfAbsent(n, x -> new SharedPreferences()); } public ContentResolver getContentResolver() { return cr; } }`, 'import java.io.File; import java.util.*;');
classe('android.app.Activity', 'class $ extends android.content.Context { public static final int RESULT_OK = -1; public void runOnUiThread(Runnable r) { r.run(); } public void startActivityForResult(android.content.Intent i, int c) { } }');
classe('android.content.Intent', `class $ { public static final String ACTION_CREATE_DOCUMENT = "c", ACTION_OPEN_DOCUMENT = "o", ACTION_OPEN_DOCUMENT_TREE = "t", CATEGORY_OPENABLE = "k", EXTRA_TITLE = "e"; public static final int FLAG_GRANT_READ_URI_PERMISSION = 1, FLAG_GRANT_WRITE_URI_PERMISSION = 2;
  public Intent(String a) { } public Intent addCategory(String c) { return this; } public Intent setType(String c) { return this; } public Intent putExtra(String k, String v) { return this; } public android.net.Uri getData() { return new android.net.Uri("x"); } }`);
classe('android.net.Uri', 'class $ { final String s; public Uri(String s) { this.s = s; } public static Uri parse(String s) { return new Uri(s); } public String toString() { return s; } public boolean equals(Object o) { return o.toString().equals(s); } public int hashCode() { return s.hashCode(); } }');
classe('android.content.UriPermission', 'class $ { public android.net.Uri getUri() { return new android.net.Uri("arbre"); } public boolean isWritePermission() { return true; } }');
classe('android.database.Cursor', 'class $ implements java.io.Closeable { public boolean moveToNext() { return false; } public String getString(int i) { return null; } public void close() { } }');
classe('android.content.ContentResolver', `class $ { public InputStream entree; public final List<ByteArrayOutputStream> ecrits = new ArrayList<>(); public InputStream openInputStream(android.net.Uri u) { return entree; } public OutputStream openOutputStream(android.net.Uri u, String m) { ByteArrayOutputStream b = new ByteArrayOutputStream(); ecrits.add(b); return b; }
  public List<UriPermission> getPersistedUriPermissions() { return List.of(new UriPermission()); } public void takePersistableUriPermission(android.net.Uri u, int f) { } public android.database.Cursor query(android.net.Uri u, String[] a, String b, String[] c, String d) { return new android.database.Cursor(); } }`, 'import java.io.*; import java.util.*;');
classe('android.provider.DocumentsContract', `class $ { public static class Document { public static final String COLUMN_DOCUMENT_ID = "i", COLUMN_DISPLAY_NAME = "n"; } public static String getTreeDocumentId(android.net.Uri u) { return "a"; } public static android.net.Uri buildDocumentUriUsingTree(android.net.Uri u, String s) { return u; }
  public static android.net.Uri buildChildDocumentsUriUsingTree(android.net.Uri u, String s) { return u; } public static android.net.Uri createDocument(android.content.ContentResolver c, android.net.Uri u, String m, String n) { return u; } public static boolean deleteDocument(android.content.ContentResolver c, android.net.Uri u) { return true; } }`);
ecrit(P + 'StepLog.java', 'package fr.offline.manuelsurvie; class StepLog { }');
ecrit(P + 'TrackService.java', 'package fr.offline.manuelsurvie; import java.io.File; class TrackService { static File dir(android.content.Context c) { File d = new File(c.getFilesDir(), "tracks"); d.mkdirs(); return d; } }');

// ---------- Essais ----------
ecrit(P + 'Essai.java', String.raw`package fr.offline.manuelsurvie;
import android.app.Activity; import android.content.*; import java.io.*; import java.nio.file.*; import java.util.*; import java.util.concurrent.TimeUnit; import org.json.*;
public class Essai {
  static class Tue extends Error { }
  static int controles; static final List<String> echecs = new ArrayList<>();
  static void verifie(boolean v, String q) { controles++; if (!v && echecs.size() < 40) echecs.add(q); }
  static final String LOCAL = "{\"notes\":\"[1]\"}", DONNEES = "{\"id\":\"imp1\",\"garde\":\"^risk$\",\"pose\":{\"notes\":\"[1]\",\"été\":\"\\\"é\\\"\"}}";
  static final String FICHIER = "{\"app\":\"Offline\",\"format\":1,\"date\":1,\"local\":" + LOCAL + ",\"pas\":{\"d\":{\"2026-12-01\":5000},\"c\":77},\"traces\":{\"meta\":{\"n1\":{\"name\":\"Été\"},\"n2\":{\"name\":\"B\"},\"c\":{\"name\":\"commune neuve\"}},\"files\":{\"n1\":\"1,2\\n\",\"n2\":\"3,4\\n\",\"c\":\"neuf\\n\"}}}";
  static File base; static int numero;

  static void met(Context c, String n, String t) throws Exception { Files.write(new File(TrackService.dir(c), n + ".csv").toPath(), t.getBytes("UTF-8")); }
  static Activity telephone() throws Exception {
    Activity c = new Activity(); c.base = new File(base, "t" + numero++); c.base.mkdirs(); SharedPreferences.pleine = false; ImportSur.observateur = null; vu(false);
    c.getSharedPreferences("pas", 0).edit().putString("d", "{\"2026-11-01\":10}").putLong("c", 5).putLong("t", 900).commit();
    c.getSharedPreferences("traces", 0).edit().putString("meta", "{\"a1\":{\"name\":\"A\"},\"c\":{\"name\":\"commune\"}}").putString("state", "rec").commit();
    met(c, "a1", "vieux\n"); met(c, "c", "commun\n"); met(c, "current", "en cours\n"); return c; }
  static void vu(boolean v) throws Exception { for (String n : new String[] { "vu", "signalee" }) { var f = ImportSur.class.getDeclaredField(n); f.setAccessible(true); f.setBoolean(null, v); } }
  static void redemarre(Context c) throws Exception { SharedPreferences.pleine = false; ImportSur.observateur = null; vu(false); for (SharedPreferences p : c.p.values()) p.redemarre(); }
  // Ce que l'utilisateur retrouve : pas, noms des traces, contenu des traces, trace en cours.
  static String pas(Context c) { SharedPreferences p = c.getSharedPreferences("pas", 0); return p.getString("d", "") + p.getLong("c", 0) + "/" + p.getLong("t", 0); }
  static String traces(Context c) throws Exception { JSONObject m = new JSONObject(c.getSharedPreferences("traces", 0).getString("meta", "{}")); TreeMap<String, String> r = new TreeMap<>();
    for (Iterator<String> it = m.keys(); it.hasNext(); ) { String k = it.next(); r.put(k, m.getString(k)); } for (File f : TrackService.dir(c).listFiles()) r.put(f.getName(), new String(Files.readAllBytes(f.toPath()), "UTF-8").trim()); return r + c.getSharedPreferences("traces", 0).getString("state", ""); }
  static final String PAS_A = "{\"2026-11-01\":10}5/900", PAS_N = "{\"2026-12-01\":5000}77/-1";
  static final String TR_A = "{a1={\"name\":\"A\"}, a1.csv=vieux, c={\"name\":\"commune\"}, c.csv=commun, current.csv=en cours}rec", TR_N = "{c={\"name\":\"commune neuve\"}, c.csv=neuf, current.csv=en cours, n1={\"name\":\"Été\"}, n1.csv=1,2, n2={\"name\":\"B\"}, n2.csv=3,4}rec";
  static boolean ancien(Context c) throws Exception { return pas(c).equals(PAS_A) && traces(c).equals(TR_A); }
  static boolean nouveau(Context c, boolean t, boolean p) throws Exception { return pas(c).equals(p ? PAS_N : PAS_A) && traces(c).equals(t ? TR_N : TR_A); }
  static int reste(Context c) { String[] l = new File(c.getNoBackupFilesDir(), "import").list(); return l == null ? 0 : l.length; }

  // Arrêt (tue) ou mémoire pleine à partir du n-ième point.
  static class Panne implements ImportSur.Observateur { final int n; final boolean tue; int i; boolean faite; final List<String> points = new ArrayList<>(); Panne(int n, boolean tue) { this.n = n; this.tue = tue; }
    public void passe(String p) throws IOException { points.add(p); if (i++ < n) return; faite = true; if (tue) throw new Tue(); SharedPreferences.pleine = true; throw new IOException("pleine"); } public long place(long l) { return Long.MAX_VALUE / 4; } }
  static String importe(Context c, String f, boolean t, boolean p) { return ImportSur.preparer(c, f, DONNEES, t, p); }
  static JSONObject lu(String s) throws Exception { return s.isEmpty() ? null : new JSONObject(s); }

  static void coupures(boolean t, boolean p) throws Exception { String ou = "traces " + t + ", pas " + p;
    for (boolean tue : new boolean[] { true, false }) for (int n = 0; ; n++) {
      Activity c = telephone(); Panne x = new Panne(n, tue); ImportSur.observateur = x; String r = "tué", e = "";
      try { r = importe(c, FICHIER, t, p); if (r.equals("ok")) e = ImportSur.enCours(c); } catch (Tue z) { e = "tué"; }
      String cas = ou + (tue ? ", arrêt après " : ", mémoire pleine après ") + x.points.get(x.points.size() - 1) + " (" + n + ")";
      if (!x.faite) { verifie(r.equals("ok") && nouveau(c, t, p) && e.contains("\"neuf\":false"), ou + " : import normal " + r + e); break; }
      if (r.equals("place")) verifie(ancien(c) && reste(c) <= 1, cas + " : refusé, mais données ou copie laissées : " + pas(c) + traces(c) + reste(c));
      if (!tue && r.equals("ok")) verifie(e.contains("\"erreur\":\"place\"") && !e.contains("donnees"), cas + " : échec non dit à la page : " + e);
      redemarre(c); JSONObject o = lu(ImportSur.enCours(c));
      if (o == null) verifie(ancien(c) && reste(c) == 0 && !r.equals("ok"), cas + " : ni l'ancien ni le nouveau : " + pas(c) + traces(c));
      else { verifie(o.getString("donnees").equals(DONNEES) && o.getBoolean("neuf") && o.getString("id").equals("imp1"), cas + " : reprise " + o); verifie(nouveau(c, t, p), cas + " : mélange après reprise : " + pas(c) + traces(c)); }
      // Deuxième arrêt, à chaque étape de la reprise.
      for (int k = 0; o != null; k++) { Activity d = telephone(); ImportSur.observateur = new Panne(n, tue); try { if (importe(d, FICHIER, t, p).equals("ok")) ImportSur.enCours(d); } catch (Tue z) { } redemarre(d);
        Panne y = new Panne(k, true); ImportSur.observateur = y; try { ImportSur.enCours(d); } catch (Tue z) { } if (!y.faite) break; redemarre(d); JSONObject q = lu(ImportSur.enCours(d));
        verifie(q != null && q.has("donnees") && nouveau(d, t, p), cas + ", puis arrêt de la reprise après " + y.points.get(y.points.size() - 1) + " : " + pas(d) + traces(d)); }
    } }

  static Activity page; static android.webkit.WebView web;
  static String choisit(Sauvegarde s, String f) throws Exception { page.cr.entree = new ByteArrayInputStream(f.getBytes("UTF-8")); web.js.clear(); s.onResult(Sauvegarde.REQ_IMPORT, Activity.RESULT_OK, new Intent("x")); return web.js.poll(20, TimeUnit.SECONDS); }

  public static void main(String[] a) throws Exception { base = new File(a[0]);
    for (boolean t : new boolean[] { true, false }) for (boolean p : new boolean[] { true, false }) coupures(t, p);

    // Fichiers abîmés ou piégés : refusés avant de toucher à quoi que ce soit.
    Map<String, String> mauvais = new LinkedHashMap<>(); mauvais.put("coupé", FICHIER.substring(0, FICHIER.length() / 2)); mauvais.put("vide", ""); mauvais.put("autre application", FICHIER.replace("\"Offline\"", "\"X\"")); mauvais.put("sans données", FICHIER.replace("\"local\"", "\"loc\""));
    mauvais.put("donnée non texte", FICHIER.replace("\"[1]\"", "[1]")); mauvais.put("nom de trace piégé", FICHIER.replace("\"n1\":\"1", "\"../../x\":\"1")); mauvais.put("trace en cours visée", FICHIER.replace("\"n1\":\"1", "\"current\":\"1")); mauvais.put("nom de trace piégé dans la liste", FICHIER.replace("\"n2\":{", "\"../n2\":{"));
    mauvais.put("trace non texte", FICHIER.replace("\"3,4\\n\"", "34")); mauvais.put("traces abîmées", FICHIER.replace("\"traces\":{", "\"traces\":5,\"x\":{")); mauvais.put("pas abîmés", FICHIER.replace("{\"2026-12-01\":5000}", "\"z\"")); mauvais.put("jour de pas abîmé", FICHIER.replace(":5000", ":\"beaucoup\""));
    for (var m : mauvais.entrySet()) { Activity c = telephone(); String r = importe(c, m.getValue(), true, true); verifie(!m.getValue().equals(FICHIER) && r.equals("fichier") && ancien(c) && reste(c) == 0 && ImportSur.enCours(c).isEmpty() && c.base.getParentFile().list().length == numero, "fichier " + m.getKey() + " : " + r); }
    for (String d : new String[] { "", "{}", DONNEES.replace("imp1", "../imp"), DONNEES.replace("\"[1]\"", "[1]") }) { Activity c = telephone(); verifie(ImportSur.preparer(c, FICHIER, d, true, true).equals("fichier") && ancien(c) && reste(c) == 0, "demande de la page abîmée : " + d); }
    // Anciennes sauvegardes : sans pas ni traces, ou avec une trace sans fichier.
    { Activity c = telephone(); verifie(importe(c, "{\"app\":\"Offline\",\"local\":" + LOCAL + "}", true, true).equals("ok") && ImportSur.enCours(c).contains("donnees") && ancien(c), "sauvegarde sans pas ni traces"); }
    { Activity c = telephone(); verifie(importe(c, FICHIER.replace(",\"n2\":\"3,4\\n\"", ""), true, true).equals("ok") && ImportSur.enCours(c).contains("donnees") && traces(c).contains("n2=") && !traces(c).contains("n2.csv"), "trace sans fichier"); }

    // Pas assez de place : refus avant tout effacement ; puis, repère posé, attente et reprise quand la place revient.
    long[] libre = { 1000 }; ImportSur.Observateur place = new ImportSur.Observateur() { public void passe(String p) { } public long place(long l) { return libre[0]; } };
    { Activity c = telephone(); ImportSur.observateur = place; verifie(importe(c, FICHIER, true, true).equals("place") && ancien(c) && reste(c) == 0, "peu de place : import non refusé");
      libre[0] = 1L << 40; verifie(importe(c, FICHIER, true, true).equals("ok"), "place revenue"); libre[0] = 1000; JSONObject o = lu(ImportSur.enCours(c)); verifie(o.getString("erreur").equals("place") && o.getLong("besoin") > 0 && ancien(c), "plein après le repère : " + o);
      verifie(importe(c, FICHIER, true, true).equals("place") && !ImportSur.fini(c), "second import ou copie supprimée pendant l'attente");
      // Trace terminée pendant l'attente : gardée.
      met(c, "z9", "attente\n"); c.getSharedPreferences("traces", 0).edit().putString("meta", "{\"a1\":{\"name\":\"A\"},\"c\":{\"name\":\"commune\"},\"z9\":{\"name\":\"Z\"}}").commit();
      libre[0] = 1L << 40; verifie(importe(c, FICHIER.replace("77", "66"), true, true).equals("place"), "second import accepté avant la fin du premier"); o = lu(ImportSur.enCours(c)); verifie(o.has("donnees") && traces(c).equals(TR_N.replace("}rec", ", z9={\"name\":\"Z\"}, z9.csv=attente}rec")), "trace terminée pendant l'attente : " + traces(c));
      // Page déjà servie dans ce processus, puis nouveau processus : fin, tout est supprimé.
      verifie(!lu(ImportSur.enCours(c)).getBoolean("neuf"), "même processus annoncé neuf"); redemarre(c); verifie(lu(ImportSur.enCours(c)).getBoolean("neuf") && ImportSur.fini(c) && reste(c) == 0 && ImportSur.enCours(c).isEmpty(), "fin de l'import"); }
    // Enregistrement refusé par Android sans erreur (commit() à false, valeur gardée en mémoire seulement) : l'étape n'est pas crue faite.
    for (boolean t : new boolean[] { true, false }) { Activity c = telephone(); importe(c, FICHIER, t, !t); SharedPreferences.pleine = true; verifie(ImportSur.enCours(c).contains("\"erreur\":\"place\"") && ImportSur.attend(c), "enregistrement refusé, non vu, traces " + t); redemarre(c); verifie(ImportSur.enCours(c).contains("donnees") && nouveau(c, t, !t), "enregistrement refusé, puis reprise, traces " + t); }
    // Second import avant la fin du premier : le dernier gagne ; tué avant son repère, le premier reste.
    for (int n = 0; n < 12; n++) { Activity c = telephone(); importe(c, FICHIER, true, true); ImportSur.enCours(c); ImportSur.observateur = new Panne(n, true); String f2 = FICHIER.replace("77", "88"), d2 = DONNEES.replace("imp1", "imp2"); try { ImportSur.preparer(c, f2, d2, false, true); ImportSur.enCours(c); } catch (Tue z) { }
      redemarre(c); JSONObject o = lu(ImportSur.enCours(c)); boolean deux = o.getString("id").equals("imp2"); verifie(o.has("donnees") && pas(c).equals(deux ? PAS_N.replace("77", "88") : PAS_N) && traces(c).equals(TR_N), "second import, arrêt " + n + " : " + o.getString("id") + pas(c) + traces(c)); }
    // Copie abîmée : signalée, supprimable, Offline s'ouvre ensuite normalement.
    for (int etape = 1; etape < 3; etape++) { Activity c = telephone(); importe(c, FICHIER, true, true); if (etape == 2) ImportSur.enCours(c); File f = new File(c.getNoBackupFilesDir(), "import/copie-" + etape); byte[] b = Files.readAllBytes(f.toPath()); b[20] ^= 1; Files.write(f.toPath(), b); redemarre(c);
      verifie(ImportSur.enCours(c).contains("illisible") && ImportSur.fini(c) && ImportSur.enCours(c).isEmpty() && (etape == 2 ? nouveau(c, true, true) : ancien(c)), "copie abîmée, étape " + etape); }

    // Pont Sauvegarde : fichier choisi, export et copie automatique refusés pendant l'attente, anciennes méthodes.
    page = telephone(); web = new android.webkit.WebView(); Sauvegarde s = new Sauvegarde(page, web);
    verifie(choisit(s, "{\"app\":").contains("import:0") && s.loaded().isEmpty() && s.importPreparer(DONNEES, true, true).equals("fichier"), "fichier abîmé choisi"); verifie(choisit(s, FICHIER).contains("import:1") && s.loaded().equals(FICHIER), "fichier choisi");
    page.getSharedPreferences("sauvegarde", 0).edit().putString("tree", "arbre").commit(); s.auto(LOCAL); for (int i = 0; i < 100 && page.cr.ecrits.isEmpty(); i++) Thread.sleep(20); verifie(page.cr.ecrits.size() == 1, "copie automatique normale"); Thread.sleep(50);
    synchronized (Sauvegarde.class) { s.auto(LOCAL); verifie(s.importPreparer(DONNEES, true, true).equals("ok"), "import par le pont"); } Thread.sleep(150); verifie(page.cr.ecrits.size() == 1, "copie automatique écrite pendant un import");
    verifie(s.loaded().isEmpty() && page.getCacheDir().list().length == 0, "fichier choisi encore dans le cache"); web.js.clear(); s.auto(LOCAL); s.export(LOCAL); verifie(String.valueOf(web.js.poll()).contains("export:0"), "export pendant l'attente"); Thread.sleep(100); verifie(page.cr.ecrits.size() == 1, "copie automatique pendant l'attente");
    verifie(new JSONObject(s.importEnCours()).getString("donnees").equals(DONNEES) && nouveau(page, true, true) && s.importFini() && s.importEnCours().isEmpty(), "reprise par le pont");
    web.js.clear(); s.export(LOCAL); s.onResult(Sauvegarde.REQ_EXPORT, Activity.RESULT_OK, new Intent("x")); JSONObject e = new JSONObject(page.cr.ecrits.get(1).toString("UTF-8")); TreeSet<String> cles = new TreeSet<>(); e.keys().forEachRemaining(cles::add);
    verifie(cles.toString().equals("[app, date, format, local, pas, traces]") && e.getInt("format") == 1 && e.getJSONObject("local").toString().equals(LOCAL) && e.getJSONObject("traces").getJSONObject("files").length() == 3, "format de la sauvegarde : " + cles);
    page = telephone(); s = new Sauvegarde(page, web); choisit(s, FICHIER); verifie(s.restoreParts(true, false) && nouveau(page, true, false) && reste(page) == 0, "restoreParts"); page = telephone(); s = new Sauvegarde(page, web); choisit(s, FICHIER); verifie(s.restore() && nouveau(page, true, true) && !s.restore(), "restore");

    if (controles < 300) echecs.add(controles + " contrôles seulement : test à adapter");
    System.out.println(echecs.isEmpty() ? "OK : " + controles + " contrôles" : "ÉCHEC\n  " + String.join("\n  ", echecs)); System.exit(echecs.isEmpty() ? 0 : 1); } }`);

let code = 0;
try {
  execFileSync('javac', ['-nowarn', '-encoding', 'UTF-8', '-d', path.join(dir, 'out'), '-sourcepath', [dir, JAVA].join(path.delimiter), path.join(dir, P, 'Essai.java'), ...['ImportSur', 'Sauvegarde'].map(x => path.join(JAVA, P, x + '.java'))], { stdio: ['ignore', 'ignore', 'pipe'] });
  process.stdout.write(execFileSync('java', ['-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-cp', path.join(dir, 'out'), 'fr.offline.manuelsurvie.Essai', path.join(dir, 'telephones')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
} catch (e) { code = 1; console.log(e.stdout || `ÉCHEC\n  Java non vérifié : ${String(e.stderr || e.message).split('\n').slice(0, 14).join('\n  ')}`); if (e.stdout && e.stderr) console.log(String(e.stderr).slice(0, 1500)); }
rmSync(dir, { recursive: true, force: true });
process.exit(code);
