package fr.offline.manuelsurvie;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.BufferedWriter;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;

// Transfert unique des données de la page (localStorage) de l'ancienne adresse (file:) vers la nouvelle (Adresse.java).
// Il se fait dans une WebView cachée, avant le chargement de l'application : son pont n'existe donc jamais dans la page
// de l'application. L'ancienne adresse est seulement lue, jamais modifiée.
//
//   (rien)    → lecture de l'ancienne adresse, copie dans un fichier privé, « ecriture »
//   ecriture  → l'application n'a jamais utilisé la nouvelle adresse : tout est relu et réécrit ; vérifié → « ecrit »
//   ecrit     → la WebView enregistre sur le disque avec quelques secondes de retard ; au démarrage suivant (nouveau
//               processus), le témoin écrit en dernier prouve que tout y est → « fini » ; sinon les clés absentes sont
//               reprises de la copie, sans rien remplacer
//   fini      → plus rien à faire
//
// En cas d'échec avant « ecrit », Offline s'ouvre à l'ancienne adresse, comme avant, et réessaie au démarrage suivant.
final class Transfert {
    interface Suite { void adresse(boolean nouvelle); }

    // Suit le transfert de l'extérieur ; posé seulement par les essais (app/src/debug), toujours null dans l'APK publié.
    interface Observateur {
        void passe(Context app, String point);
        int lues(Context app, int n);
    }
    static Observateur observateur;

    private static final String TAG = "Transfert", PAGE = "transfert.html";
    private static final long SANS_PROGRES = 30_000;
    // Une lecture vide là où des données sont attendues n'est crue qu'après plusieurs essais (vue une fois en essai,
    // téléphone très chargé, alors que les données étaient bien sur le disque).
    private static final int RELECTURES = 4;
    private static final long PLACE = 20_000_000;

    // Choix valable pour tout le processus : deux fenêtres d'Offline n'utilisent jamais deux adresses à la fois.
    private static Boolean choix;
    private static Transfert encours;
    private static final List<Suite> suites = new ArrayList<>();

    private final Context app;
    private final SharedPreferences prefs;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable garde = () -> echec("délai dépassé");
    private final Adresse adresse;
    private WebView web;
    private volatile String etat = "verifier";
    private volatile List<String> paires = new ArrayList<>();
    private BufferedWriter copie;
    private int lues, vides;

    // Fil principal.
    static void puis(Context c, Suite s) {
        if (choix == null && "fini".equals(prefs(c).getString("etape", ""))) choix = true;
        if (choix != null) { s.adresse(choix); return; }
        suites.add(s);
        if (encours == null) {
            encours = new Transfert(c.getApplicationContext());
            encours.demarrer();
        }
    }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("transfert", Context.MODE_PRIVATE); }

    private Transfert(Context app) {
        this.app = app;
        prefs = prefs(app);
        etape = prefs.getString("etape", "");
        adresse = new Adresse(app);
    }

    // Hors de la sauvegarde d'Android : la copie doublerait la place prise dans son quota.
    private File fichier(String nom) { return new File(app.getNoBackupFilesDir(), "transfert-" + nom); }

    // Étape réellement sur le disque : quand l'écriture échoue (stockage plein), prefs garde quand même la nouvelle
    // valeur en mémoire, et s'y fier ferait utiliser la nouvelle adresse sans que le démarrage suivant le sache.
    private String etape;

    private void etape(String e) throws IOException {
        if (!prefs.edit().putString("etape", e).commit()) throw new IOException("étape non enregistrée");
        etape = e;
        Log.i(TAG, "étape " + e);
        passe(e);
    }

    private void passe(String point) { if (observateur != null) observateur.passe(app, point); }

    private void demarrer() {
        try {
            creer();
            ouvrir("verifier");
        } catch (RuntimeException e) { echec(e.toString()); }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void creer() {
        web = new WebView(app);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (u.equals(Adresse.ANCIEN_WWW + PAGE)) return null;
                WebResourceResponse f = u.equals(Adresse.WWW + PAGE) ? adresse.fichier(r.getUrl()) : null;
                return f != null ? f : new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { echec("page arrêtée"); return true; }
        });
        web.addJavascriptInterface(new Pont(), "Transfert");
    }

    private void ouvrir(String e) {
        etat = e;
        progres();
        web.loadUrl((e.equals("lire") ? Adresse.ANCIEN_WWW : Adresse.WWW) + PAGE);
    }

    // Même lecture dans une WebView neuve, un peu plus tard : false quand les essais sont épuisés.
    private boolean relire(String e) {
        if (++vides >= RELECTURES) return false;
        Log.w(TAG, "vide (" + e + "), nouvel essai " + vides);
        web.removeJavascriptInterface("Transfert");
        web.destroy();
        creer();
        main.postDelayed(() -> { if (encours == this) reprendre(e); }, 500L * vides);
        return true;
    }

    private void reprendre(String e) {
        try { if (e.equals("lire")) lireAncienne(); else ouvrir(e); } catch (IOException x) { echec(x.toString()); }
    }

    private void progres() {
        main.removeCallbacks(garde);
        main.postDelayed(garde, SANS_PROGRES);
    }

    // Suite d'une étape, sur le fil principal ; ignorée si le transfert est déjà terminé (délai dépassé).
    private interface Etape { void run() throws Exception; }
    private void suite(Etape r) {
        main.post(() -> {
            if (encours != this) return;
            progres();
            try { r.run(); } catch (Exception e) { echec(e.toString()); }
        });
    }

    private void echec(String pourquoi) {
        if (encours != this) return;
        Log.w(TAG, "échec (" + etat + ") : " + pourquoi);
        // Après « ecrit », la nouvelle adresse a déjà servi : elle reste la bonne.
        termine("ecrit".equals(etape));
    }

    private void termine(boolean nouvelle) {
        main.removeCallbacks(garde);
        encours = null;
        choix = nouvelle;
        Log.i(TAG, "adresse " + (nouvelle ? "nouvelle" : "ancienne"));
        List<Suite> l = new ArrayList<>(suites);
        suites.clear();
        for (Suite s : l) s.adresse(nouvelle);
        // Après le chargement demandé ci-dessus, pour ne pas arrêter puis relancer le moteur de page.
        WebView w = web;
        web = null;
        if (w != null) { w.removeJavascriptInterface("Transfert"); main.post(w::destroy); }
        try { if (copie != null) copie.close(); } catch (IOException ignored) { }
        try { Files.deleteIfExists(fichier("donnees.tmp").toPath()); } catch (IOException ignored) { }
    }

    private void apresVerification(boolean temoin, int cles) throws IOException {
        boolean ecrit = "ecrit".equals(etape);
        if (ecrit && temoin) { etape("fini"); termine(true); return; }
        if (ecrit && cles == 0 && relire("verifier")) return;
        if (ecrit && fichier("donnees").exists()) { paires = relire(); ouvrir("completer"); return; }
        // Données déjà là sans transfert commencé (ou copie absente) : jamais remplacées.
        if (cles > 0 && !"ecriture".equals(etape)) { etape("fini"); termine(true); return; }
        vides = 0;
        lireAncienne();
    }

    private void lireAncienne() throws IOException {
        File tmp = fichier("donnees.tmp");
        copie = new BufferedWriter(new OutputStreamWriter(flux = new FileOutputStream(tmp), StandardCharsets.UTF_8));
        lues = 0;
        ouvrir("lire");
    }

    private FileOutputStream flux;

    private void apresLecture(int n) throws Exception {
        if (n != lues) throw new IOException("lu " + lues + " sur " + n);
        copie.write("fin " + n + "\n");
        copie.flush();
        flux.getFD().sync();
        copie.close();
        copie = null;
        passe("lu");
        if (n == 0) {
            // Vide n'est cru que pour une installation neuve, sans aucune trace de l'ancienne adresse dans les fichiers de
            // la WebView. Sinon, nouvelles lectures, puis l'ancienne adresse reste en service jusqu'au prochain démarrage.
            PackageInfo p = app.getPackageManager().getPackageInfo(app.getPackageName(), 0);
            if (p.firstInstallTime != p.lastUpdateTime || trace(new File(app.getDataDir(), "app_webview"))) {
                if (relire("lire")) return;
                throw new IOException("rien à l'ancienne adresse");
            }
            etape("fini");
            termine(true);
            return;
        }
        // De la place pour la nouvelle adresse et ses fichiers de travail ; sinon l'ancienne reste en service.
        long taille = fichier("donnees.tmp").length();
        if (app.getDataDir().getUsableSpace() < 3 * taille + PLACE) {
            Files.deleteIfExists(fichier("donnees.tmp").toPath());
            throw new IOException("stockage presque plein");
        }
        Files.move(fichier("donnees.tmp").toPath(), fichier("donnees").toPath(),
                java.nio.file.StandardCopyOption.ATOMIC_MOVE, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        etape("ecriture");
        paires = relire();
        ouvrir("ecrire");
    }

    // Vrai si un fichier de stockage de la WebView nomme l'ancienne adresse (LevelDB écrit « META:file:// » et
    // « _file:// » en clair), ou s'il est illisible : dans le doute, des données existent.
    static boolean trace(File dossier) {
        File[] l = dossier.listFiles();
        if (l == null) return dossier.exists();
        for (File f : l) {
            if (f.isDirectory()) { if (trace(f)) return true; continue; }
            // WebView anciennes : un fichier par adresse, file__0.localstorage.
            if ("Local Storage".equals(dossier.getName()) && f.getName().startsWith("file__")) return true;
            if (!"leveldb".equals(dossier.getName()) || !"Local Storage".equals(new File(dossier.getParent()).getName())) continue;
            try {
                String t = new String(Files.readAllBytes(f.toPath()), StandardCharsets.ISO_8859_1);
                if (t.contains("META:file://") || t.contains("_file://")) return true;
            } catch (IOException e) { return true; }
        }
        return false;
    }

    // Copie relue depuis le disque ; incomplète : erreur.
    private List<String> relire() throws IOException {
        List<String> l = new ArrayList<>(Files.readAllLines(fichier("donnees").toPath(), StandardCharsets.UTF_8));
        if (l.isEmpty() || !l.remove(l.size() - 1).equals("fin " + l.size())) throw new IOException("copie incomplète");
        return l;
    }

    private final class Pont {
        @JavascriptInterface
        public String etat() { return etat; }
        @JavascriptInterface
        public int nombre() { return paires.size(); }
        @JavascriptInterface
        public String paire(int i) {
            if (i == paires.size() / 2) passe(etat + "-milieu");
            main.post(() -> { if (encours == Transfert.this) progres(); });
            return paires.get(i);
        }
        @JavascriptInterface
        public void verifiee(boolean temoin, int cles) { suite(() -> apresVerification(temoin, cles)); }
        @JavascriptInterface
        public void lue(String ligne) {
            if (!"lire".equals(etat)) return;
            suite(() -> {
                copie.write(ligne);
                copie.write('\n');
                if (++lues == 3) passe("lire-milieu");
            });
        }
        @JavascriptInterface
        public void finLecture(int n) {
            suite(() -> {
                int vues = observateur == null ? n : observateur.lues(app, n);
                if (vues != n) lues = vues;
                apresLecture(vues);
            });
        }
        @JavascriptInterface
        public void ecrite() { suite(() -> { passe("verifie"); etape("ecrit"); termine(true); }); }
        @JavascriptInterface
        public void echec(String e) { suite(() -> { throw new IOException(e); }); }
    }
}
