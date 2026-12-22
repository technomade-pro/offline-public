package fr.offline.manuelsurvie;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Téléchargement des fichiers de cartes et de langues (162), sorti de Cartes.java pour continuer quand la page est fermée.
// Deux entrées : un fichier demandé par la page (demande), et la file de « Tout télécharger » (tout), écrite sur le disque
// pour reprendre après une coupure ou un redémarrage. ToutService garde la file en vie écran éteint.
final class Telechargement {
    static final String BASE = "https://github.com/technomade-pro/offline-public/releases/download/cartes-2/";
    private static final String LISTE = "https://api.github.com/repos/technomade-pro/offline-public/releases/tags/cartes-2";
    // Place toujours laissée au téléphone.
    static final long RESERVE = 200_000_000L;

    interface Ecoute {
        void fichier(String nom, long recu, long total, String etat);
        // Le fichier va être remplacé : le fermer s'il est ouvert.
        void remplace(String nom);
        void file();
    }
    // Ce qui empêche de télécharger pour l'instant (« reseau », « wifi », « batterie »), ou null.
    interface Garde { String motif(); }
    static long PATIENCE = 15 * 60_000L;

    static volatile Ecoute ecoute;
    static final Map<String, long[]> encours = new ConcurrentHashMap<>();
    private static final Set<String> arrets = ConcurrentHashMap.newKeySet();
    // Fichiers demandés un par un : trois à la fois, les autres attendent leur tour.
    private static final ExecutorService bassin = Executors.newFixedThreadPool(3);

    private Telechargement() { }

    static boolean valide(String n) { return n != null && (n.matches("[0-9][0-9AB]{1,2}-(plan|courbes|photo|lieux|adresses)") || n.matches("trad-[a-z]{4,6}") || n.matches("dico-[a-z]{2}") || n.equals("energie") || n.matches("moteur-(trad|ocr)")); }

    static void demande(File dir, String nom) {
        long[] job = { 0, 0 };
        if (!valide(nom) || encours.putIfAbsent(nom, job) != null) return;
        arrets.remove(nom);
        bassin.execute(() -> charge(dir, nom, job));
    }

    static void arrete(String nom) { if (encours.containsKey(nom)) arrets.add(nom); }

    // ----- Un fichier -----
    // Rend « done », « stop », « error », ou « espace » si le téléphone est plein (la page reçoit alors « error »).
    private static String charge(File dir, String nom, long[] job) {
        File part = new File(dir, nom + ".part");
        String fin = "error";
        HttpURLConnection c = null;
        try {
            if (arrets.contains(nom)) return fin = "stop";
            long deja = part.length();
            c = ouvre(nom, deja);
            int code = c.getResponseCode();
            // 416 : plus rien à recevoir après ce qui est déjà là. Fichier complet (app fermée juste avant la fin) :
            // on l'installe ; sinon il ne correspond plus à celui du serveur, et on repart de zéro.
            if (code == 416 && deja > 0) {
                if (tailleServeur(c) == deja && entete(part) && intact(nom, part)) {
                    job[0] = job[1] = deja;
                    if (installe(dir, nom, part)) fin = "done";
                    return fin;
                }
                c.disconnect();
                part.delete();
                deja = 0;
                c = ouvre(nom, 0);
                code = c.getResponseCode();
            }
            if (code == 200) deja = 0;
            else if (code != 206) throw new java.io.IOException("HTTP " + code);
            long reste = c.getContentLengthLong(), total = deja + reste;
            job[0] = deja;
            job[1] = total;
            if (dir.getUsableSpace() < reste + RESERVE) return fin = "espace";
            byte[] b = new byte[65536];
            long dernier = 0;
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part, code == 206)) {
                for (int n; (n = in.read(b)) > 0; ) {
                    if (arrets.contains(nom)) return fin = "stop";
                    out.write(b, 0, n);
                    job[0] += n;
                    long t = System.currentTimeMillis();
                    if (t - dernier > 250) { dernier = t; signal(nom, job, "run"); }
                }
            }
            // Connexion coupée proprement avant la fin : ce qui est reçu reste, pour reprendre.
            if (job[0] < total) return fin;
            if (job[0] != total || !entete(part) || !intact(nom, part)) { part.delete(); return fin; }
            if (installe(dir, nom, part)) fin = "done";
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.disconnect();
            arrets.remove(nom);
            encours.remove(nom);
            signal(nom, job, fin.equals("espace") ? "error" : fin);
        }
        return fin;
    }

    private static void signal(String nom, long[] job, String etat) {
        Ecoute e = ecoute;
        if (e != null) e.fichier(nom, job[0], job[1], etat);
    }

    // Demande du fichier, à partir de l'octet « deja » (0 : en entier).
    private static HttpURLConnection ouvre(String nom, long deja) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(BASE + nom + ".otiles").openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setRequestProperty("User-Agent", "Offline");
        if (deja > 0) c.setRequestProperty("Range", "bytes=" + deja + "-");
        return c;
    }

    // Taille annoncée avec une réponse 416 (« Content-Range: bytes */1625916 »), ou -1.
    private static long tailleServeur(HttpURLConnection c) {
        String r = c.getHeaderField("Content-Range");
        return r != null && r.matches("bytes \\*/\\d{1,18}") ? Long.parseLong(r.substring(8)) : -1;
    }

    static boolean entete(File f) {
        try (InputStream in = new FileInputStream(f)) {
            return in.read() == 'O' && in.read() == 'T' && in.read() == 'I' && in.read() == 'L';
        } catch (Exception e) {
            return false;
        }
    }

    // Fichier reçu en entier : il remplace l'ancien.
    private static boolean installe(File dir, String nom, File part) {
        Ecoute e = ecoute;
        if (e != null) e.remplace(nom);
        File f = new File(dir, nom + ".otiles");
        f.delete();
        return part.renameTo(f);
    }

    // ----- Liste publiée : taille et empreinte SHA-256 de chaque fichier -----
    // Donnée par GitHub en une seule requête. Sans elle (limite de requêtes, panne), on se passe d'empreinte.
    private static Map<String, Object[]> liste;
    private static long listeA;

    static synchronized Map<String, Object[]> liste(boolean fraiche) {
        long t = System.currentTimeMillis();
        if (t - listeA < (fraiche ? 60_000L : 30 * 60_000L)) return liste;
        listeA = t;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(LISTE).openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(20000);
            c.setRequestProperty("User-Agent", "Offline");
            c.setRequestProperty("Accept", "application/vnd.github+json");
            if (c.getResponseCode() != 200) return liste;
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
            }
            Map<String, Object[]> l = lisListe(o.toString("UTF-8"));
            if (!l.isEmpty()) liste = l;
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.disconnect();
        }
        return liste;
    }

    static Map<String, Object[]> lisListe(String json) throws Exception {
        Map<String, Object[]> l = new ConcurrentHashMap<>();
        JSONArray a = new JSONObject(json).getJSONArray("assets");
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.getJSONObject(i);
            String n = x.optString("name"), d = x.optString("digest", "");
            if (!n.endsWith(".otiles") || x.optLong("size") <= 0) continue;
            l.put(n.substring(0, n.length() - 7), new Object[] { x.getLong("size"), d.startsWith("sha256:") ? d.substring(7) : "" });
        }
        return l;
    }

    // Vrai si l'empreinte est la bonne, ou si elle n'est pas connue. Différente : la carte vient peut-être d'être
    // republiée, on relit la liste avant de rejeter le fichier.
    private static boolean intact(String nom, File f) throws Exception {
        String vraie = attendue(nom, false);
        if (vraie.isEmpty()) return true;
        String s = somme(f);
        return s.equals(vraie) || s.equals(attendue(nom, true));
    }

    private static String attendue(String nom, boolean fraiche) {
        Map<String, Object[]> l = liste(fraiche);
        Object[] x = l == null ? null : l.get(nom);
        return x == null ? "" : (String) x[1];
    }

    static String somme(File f) throws Exception {
        MessageDigest m = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[262144];
            for (int n; (n = in.read(b)) > 0; ) m.update(b, 0, n);
        }
        StringBuilder s = new StringBuilder();
        for (byte x : m.digest()) s.append(String.format("%02x", x));
        return s.toString();
    }

    // ----- Tout télécharger : la file -----
    // cartes/.tout.json : { noms: [dans l'ordre], echecs: [], total: octets, fait: octets, pause: bool, seul: bool (Wi-Fi seulement), motif: "" }
    private static final Object verrou = new Object();
    private static volatile boolean tourne, coupe;

    private static File fichierTout(File dir) { return new File(dir, ".tout.json"); }

    static JSONObject tout(File dir) {
        synchronized (verrou) {
            try (InputStream in = new FileInputStream(fichierTout(dir))) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[8192];
                for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                return new JSONObject(o.toString("UTF-8"));
            } catch (Exception e) {
                return null;
            }
        }
    }

    // Écrit à côté puis renommé : une coupure de courant ne laisse jamais une file à moitié écrite.
    private static void ecrit(File dir, JSONObject o) {
        try {
            File t = new File(dir, ".tout.tmp");
            try (FileOutputStream f = new FileOutputStream(t)) { f.write(o.toString().getBytes(StandardCharsets.UTF_8)); f.getFD().sync(); }
            t.renameTo(fichierTout(dir));
        } catch (Exception ignored) { }
    }

    static boolean prepare(File dir, JSONArray noms, long total, boolean seul) {
        Set<String> l = new LinkedHashSet<>();
        for (int i = 0; i < noms.length(); i++) if (valide(noms.optString(i))) l.add(noms.optString(i));
        if (l.isEmpty()) return false;
        try {
            synchronized (verrou) {
                ecrit(dir, new JSONObject().put("noms", new JSONArray(l)).put("echecs", new JSONArray()).put("total", total).put("fait", 0).put("pause", false).put("seul", seul).put("motif", ""));
            }
        } catch (Exception e) {
            return false;
        }
        prevenu();
        return true;
    }

    private static void change(File dir, String cle, Object v) {
        synchronized (verrou) {
            JSONObject o = tout(dir);
            if (o == null) return;
            try { if (v.equals(o.opt(cle))) return; o.put(cle, v); } catch (Exception ignored) { }
            ecrit(dir, o);
        }
        prevenu();
    }

    static void pause(File dir, boolean oui) {
        change(dir, "pause", oui);
        if (oui) coupe();
    }

    static void seul(File dir, boolean oui) { change(dir, "seul", oui); }

    // Arrêt définitif : les fichiers finis restent, les débuts de fichiers aussi (« Reprendre » dans Cartes).
    static void abandonne(File dir) {
        synchronized (verrou) { fichierTout(dir).delete(); }
        coupe();
        prevenu();
    }

    // Interrompt ce que la file télécharge, sans rien effacer.
    static void coupe() { coupe = true; for (String n : actifs) arrete(n); }

    static boolean active() { return tourne; }

    private static void prevenu() { Ecoute e = ecoute; if (e != null) e.file(); }

    private static final Set<String> actifs = ConcurrentHashMap.newKeySet();

    // Part de la file déjà reçue, de 0 à 1.
    static double avance(File dir) {
        JSONObject o = tout(dir);
        if (o == null || o.optLong("total") <= 0) return 0;
        long n = o.optLong("fait");
        for (String a : actifs) { long[] j = encours.get(a); if (j != null) n += j[0]; }
        return Math.min(1, n / (double) o.optLong("total"));
    }

    // Vide la file, deux fichiers à la fois. Rend « fini », « pause », « coupe », « espace »,
    // « echecs », ou ce qui a manqué trop longtemps : « reseau », « wifi », « batterie ».
    static String vide(File dir, Garde garde) {
        synchronized (verrou) { if (tourne) return "deja"; tourne = true; coupe = false; }
        String[] fin = { null };
        int[] echecs = { 0 };
        try {
            Thread[] t = new Thread[2];
            for (int i = 0; i < t.length; i++) { t[i] = new Thread(() -> ouvrier(dir, garde, fin, echecs)); t[i].start(); }
            // Wi-Fi perdu ou batterie faible pendant un gros fichier : on l'interrompt, l'ouvrier attend ensuite.
            // Rien de possible depuis un quart d'heure (réseau coupé, batterie faible) : on arrête pour ne pas user la
            // batterie ; la file reste, elle repart à l'ouverture d'Offline.
            long depuis = 0;
            while (t[0].isAlive() || t[1].isAlive()) {
                String m = garde.motif();
                if (m == null) depuis = 0;
                else if (depuis == 0) depuis = System.currentTimeMillis();
                else if (System.currentTimeMillis() - depuis > PATIENCE) { fin[0] = m; coupe(); }
                change(dir, "motif", m == null ? "" : m);
                if (m != null) for (String n : actifs) arrete(n);
                t[0].join(1500);
                t[1].join(1500);
            }
        } catch (InterruptedException e) {
            coupe();
        } finally {
            tourne = false;
        }
        String r = fin[0] == null ? "coupe" : fin[0];
        JSONObject etat = tout(dir);
        if (r.equals("coupe") && etat != null && etat.optBoolean("pause")) r = "pause";
        if (r.equals("fini")) {
            JSONObject o = tout(dir);
            // Des fichiers ont échoué : la file reste, la page propose de réessayer.
            if (o != null && o.optJSONArray("echecs") != null && o.optJSONArray("echecs").length() > 0) r = "echecs";
            else synchronized (verrou) { fichierTout(dir).delete(); }
        }
        if (!r.equals("fini")) change(dir, "motif", r.equals("coupe") || r.equals("pause") ? "" : r);
        prevenu();
        return r;
    }

    private static void ouvrier(File dir, Garde garde, String[] fin, int[] echecs) {
        java.util.HashMap<String, Integer> essais = new java.util.HashMap<>();
        while (fin[0] == null) {
            if (coupe) return;
            if (garde.motif() != null) { attend(2000); continue; }
            String nom = null;
            long[] job = { 0, 0 };
            boolean vide = false;
            synchronized (verrou) {
                JSONObject o = tout(dir);
                if (o == null) return;
                if (o.optBoolean("pause")) { fin[0] = "pause"; return; }
                JSONArray l = o.optJSONArray("noms");
                vide = l == null || l.length() == 0;
                for (int i = 0; !vide && i < l.length() && nom == null; i++) {
                    String n = l.optString(i);
                    if (encours.putIfAbsent(n, job) == null) { nom = n; actifs.add(n); arrets.remove(n); }
                }
            }
            if (vide) { fin[0] = "fini"; return; }
            // Les derniers fichiers sont déjà en cours ailleurs : on attend leur fin.
            if (nom == null) { attend(700); continue; }
            String r = charge(dir, nom, job);
            actifs.remove(nom);
            if (r.equals("done")) { synchronized (echecs) { echecs[0] = 0; } retire(dir, nom, job[1], false); continue; }
            if (r.equals("espace")) { fin[0] = "espace"; coupe(); return; }
            if (r.equals("stop")) {
                // Interrompu par la file elle-même (pause, Wi-Fi perdu) : il reste. Arrêté dans l'écran Cartes : il sort de la file.
                if (!coupe && garde.motif() == null) retire(dir, nom, 0, false);
                continue;
            }
            int n = essais.merge(nom, 1, Integer::sum);
            synchronized (echecs) { if (++echecs[0] >= 12) { fin[0] = "reseau"; return; } }
            if (n >= 4) { retire(dir, nom, 0, true); continue; }
            attend(Math.min(30000, 3000L << n));
        }
    }

    private static void retire(File dir, String nom, long octets, boolean echec) {
        synchronized (verrou) {
            JSONObject o = tout(dir);
            if (o == null) return;
            try {
                JSONArray l = o.getJSONArray("noms");
                List<String> r = new ArrayList<>();
                for (int i = 0; i < l.length(); i++) if (!l.getString(i).equals(nom)) r.add(l.getString(i));
                o.put("noms", new JSONArray(r)).put("fait", o.optLong("fait") + octets);
                if (echec) o.put("echecs", o.getJSONArray("echecs").put(nom));
            } catch (Exception ignored) { }
            ecrit(dir, o);
        }
        prevenu();
    }

    private static void attend(long ms) {
        try { for (long t = 0; t < ms && !coupe; t += 250) Thread.sleep(250); } catch (InterruptedException e) { coupe = true; }
    }
}
