package fr.offline.manuelsurvie;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;

// Import d'une sauvegarde, tout ou rien, même si Offline est fermé au milieu ou si la mémoire du téléphone est pleine.
//
//   préparation → fichier contrôlé, copie complète écrite à part, vidée sur le disque et relue. Rien d'ancien n'est touché :
//                 en cas d'échec, la copie est supprimée et l'import refusé.
//   copie-1     → le repère : la copie prend ce nom d'un seul coup. À partir de là, on va toujours vers les nouvelles données ;
//                 chaque étape peut être refaite. Pas et traces sont remplacés ici.
//   copie-2     → pas et traces en place ; la page remplace ses données (reprise.js), puis écrit son témoin en dernier.
//   (rien)      → au démarrage suivant (nouveau processus), le témoin relu prouve que la page est sur le disque : copie supprimée.
//
// Dossier privé, hors de la sauvegarde d'Android. Aucun contenu n'est écrit dans les journaux.
final class ImportSur {
    // Suit l'import de l'extérieur, pour les essais (tools/test-import-java.mjs) ; toujours null dans l'application.
    interface Observateur {
        void passe(String point) throws IOException;
        long place(long libre);
    }
    static Observateur observateur;

    private static final long PLACE = 20_000_000;
    private static final String ID = "[a-z0-9]{1,40}";

    // Change à chaque import commencé : une copie automatique lancée avant n'est pas écrite après.
    static volatile int generation;
    // Faux jusqu'au premier appel de la page dans ce processus : ce qu'elle relit alors vient du disque.
    private static boolean vu;
    // Copie signalée illisible à la page : elle peut être supprimée même si le repère est là.
    private static boolean signalee;

    private ImportSur() { }

    private static File dossier(Context c) { return new File(c.getNoBackupFilesDir(), "import"); }
    private static File copie(Context c, int etape) { return new File(dossier(c), "copie-" + etape); }
    private static File traces(Context c, String id) { return new File(dossier(c), "traces-" + id); }
    private static void passe(String point) throws IOException { if (observateur != null) observateur.passe(point); }

    // Pas et traces pas encore remplacés : ni export ni copie automatique.
    static boolean attend(Context c) { return copie(c, 1).exists(); }

    // ---------- Préparation ----------
    // donnees : { id, garde: clés laissées telles quelles, pose: { clé: valeur } }, état complet voulu pour la page. « ok », « place » ou « fichier ».
    static synchronized String preparer(Context c, String fichier, String donnees, boolean avecTraces, boolean avecPas) {
        String id;
        JSONObject o = new JSONObject(), csv = null;
        try {
            JSONObject d = new JSONObject(donnees), f = new JSONObject(fichier);
            id = d.getString("id");
            if (!id.matches(ID) || !"Offline".equals(f.optString("app"))) return "fichier";
            d.getString("garde");
            textes(d.getJSONObject("pose"), null);
            textes(f.getJSONObject("local"), null);
            o.put("id", id).put("donnees", donnees);
            JSONObject pas = avecPas && f.has("pas") ? f.getJSONObject("pas") : null;
            if (pas != null) {
                JSONObject jours = pas.has("d") ? pas.getJSONObject("d") : new JSONObject();
                for (Iterator<String> it = jours.keys(); it.hasNext(); ) jours.getLong(it.next());
                o.put("pas", new JSONObject().put("d", jours).put("c", pas.has("c") ? pas.getLong("c") : 0));
            }
            JSONObject tr = avecTraces && f.has("traces") ? f.getJSONObject("traces") : null;
            if (tr != null) {
                JSONObject meta = tr.has("meta") ? tr.getJSONObject("meta") : new JSONObject();
                for (Iterator<String> it = meta.keys(); it.hasNext(); ) { String k = it.next(); nom(k); meta.getJSONObject(k); }
                csv = tr.has("files") ? tr.getJSONObject("files") : new JSONObject();
                textes(csv, ID);
                o.put("traces", new JSONObject().put("meta", meta).put("noms", csv.names() == null ? new JSONArray() : csv.names())
                        .put("anciennes", anciennes(c)));
            }
        } catch (JSONException e) { return "fichier"; }

        File dos = traces(c, id), tmp = new File(dossier(c), "copie.tmp");
        try {
            // Un import commencé doit d'abord se terminer.
            if (attend(c)) return "place";
            byte[] texte = signe(o.toString());
            long taille = 0;
            if (csv != null) for (Iterator<String> it = csv.keys(); it.hasNext(); ) taille += csv.getString(it.next()).length();
            if (libre(c) < 5L * texte.length + 2 * taille + PLACE) return "place";
            passe("place");
            Files.createDirectories(dos.toPath());
            if (csv != null) for (Iterator<String> it = csv.keys(); it.hasNext(); ) {
                String k = it.next();
                ecrit(new File(dos, k + ".csv"), csv.getString(k).getBytes(StandardCharsets.UTF_8));
                passe("trace-copiee");
            }
            disque(dos);
            ecrit(tmp, texte);
            passe("copie-ecrite");
            Files.move(tmp.toPath(), copie(c, 1).toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException | JSONException | RuntimeException e) {
            if (!attend(c)) { efface(dos); efface(tmp); return "place"; }
        }
        // Repère posé : plus de retour en arrière.
        generation++;
        vu = true;
        disque(dossier(c));
        return "ok";
    }

    // Traces enregistrées avant l'import : seules celles-ci seront remplacées. Une trace terminée pendant l'attente est gardée.
    private static JSONArray anciennes(Context c) throws JSONException {
        Set<String> s = new HashSet<>();
        for (Iterator<String> it = noms(c).keys(); it.hasNext(); ) s.add(it.next());
        File[] l = TrackService.dir(c).listFiles();
        if (l != null) for (File f : l) if (f.getName().endsWith(".csv") && !f.getName().equals("current.csv")) s.add(f.getName().substring(0, f.getName().length() - 4));
        return new JSONArray(s);
    }

    private static JSONObject noms(Context c) {
        try { return new JSONObject(c.getSharedPreferences("traces", Context.MODE_PRIVATE).getString("meta", "{}")); } catch (JSONException e) { return new JSONObject(); }
    }

    private static void nom(String k) throws JSONException { if (!k.matches(ID) || k.equals("current")) throw new JSONException("nom"); }

    // Valeurs toutes en texte ; avec un modèle, noms contrôlés aussi : aucun fichier hors du dossier, ni la trace en cours.
    private static void textes(JSONObject o, String modele) throws JSONException {
        for (Iterator<String> it = o.keys(); it.hasNext(); ) {
            String k = it.next();
            if (modele != null) nom(k);
            if (!(o.get(k) instanceof String)) throw new JSONException("valeur");
        }
    }

    // ---------- Reprise ----------
    // "" (aucun import), { id, neuf, donnees } (à remplacer par la page), ou { id?, neuf, erreur, besoin }.
    static synchronized String enCours(Context c) {
        boolean neuf = !vu;
        vu = true;
        File f = attend(c) ? copie(c, 1) : copie(c, 2);
        JSONObject r = new JSONObject();
        try {
            if (!f.exists()) { efface(dossier(c)); return ""; }
            r.put("neuf", neuf);
            JSONObject o;
            try { o = lit(f); } catch (IOException | JSONException e) { return illisible(r); }
            r.put("id", o.getString("id"));
            // Place pour la page, qui réécrit toutes ses données ; en dessous, rien n'est commencé.
            long besoin = 4 * f.length() + PLACE / 4;
            r.put("besoin", Math.max(1, (besoin - libre(c)) / 1_000_000 + 1));
            if (libre(c) < besoin) return r.put("erreur", "place").toString();
            if (attend(c)) {
                try { remplace(c, o); } catch (IOException e) { return r.put("erreur", "place").toString(); }
            }
            return r.put("donnees", o.getString("donnees")).toString();
        } catch (JSONException e) {
            try { return illisible(r); } catch (JSONException x) { return ""; }
        }
    }

    private static String illisible(JSONObject r) throws JSONException {
        signalee = true;
        return r.put("erreur", "illisible").toString();
    }

    // Pas et traces, puis copie-2. Refait en entier si Offline est fermé avant la fin.
    @SuppressWarnings("ApplySharedPref")
    private static void remplace(Context c, JSONObject o) throws IOException, JSONException {
        String id = o.getString("id");
        passe("debut");
        JSONObject pas = o.optJSONObject("pas");
        if (pas != null) {
            // Le compteur du téléphone n'est pas repris (propre à chaque téléphone) : le prochain relevé sert de départ.
            synchronized (StepLog.class) {
                enregistre(c.getSharedPreferences("pas", Context.MODE_PRIVATE).edit()
                        .putString("d", pas.getJSONObject("d").toString()).putLong("c", pas.getLong("c")).putLong("t", -1));
            }
            passe("pas");
        }
        JSONObject tr = o.optJSONObject("traces");
        if (tr != null) {
            File dir = TrackService.dir(c), dos = traces(c, id);
            Set<String> gardes = new HashSet<>();
            for (int i = 0; i < tr.getJSONArray("noms").length(); i++) {
                String n = tr.getJSONArray("noms").getString(i) + ".csv";
                gardes.add(tr.getJSONArray("noms").getString(i));
                File de = new File(dos, n), vers = new File(dir, n);
                // Déjà déplacée avant une fermeture : rien à refaire.
                if (de.exists()) Files.move(de.toPath(), vers.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
                else if (!vers.exists()) throw new JSONException("trace absente");
                passe("trace");
            }
            disque(dir);
            Set<String> retirees = new HashSet<>();
            for (int i = 0; i < tr.getJSONArray("anciennes").length(); i++) retirees.add(tr.getJSONArray("anciennes").getString(i));
            JSONObject meta = tr.getJSONObject("meta"), ici = noms(c);
            for (Iterator<String> it = ici.keys(); it.hasNext(); ) { String k = it.next(); if (!meta.has(k) && !retirees.contains(k)) meta.put(k, ici.get(k)); }
            enregistre(c.getSharedPreferences("traces", Context.MODE_PRIVATE).edit().putString("meta", meta.toString()));
            passe("noms");
            for (String x : retirees) if (!gardes.contains(x)) { Files.deleteIfExists(new File(dir, x + ".csv").toPath()); passe("ancienne"); }
        }
        Files.move(copie(c, 1).toPath(), copie(c, 2).toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        disque(dossier(c));
        File[] l = dossier(c).listFiles();
        if (l != null) for (File f : l) if (!f.equals(copie(c, 2))) efface(f);
        passe("java");
    }

    private static void enregistre(SharedPreferences.Editor e) throws IOException {
        if (!e.commit()) throw new IOException("non enregistré");
    }

    // Témoin relu par la page dans un nouveau processus, ou copie illisible signalée : plus rien à garder.
    static synchronized boolean fini(Context c) {
        if (attend(c) && !signalee) return false;
        signalee = false;
        // Le repère d'abord : un dossier effacé à moitié ne doit pas relancer un import.
        efface(copie(c, 1));
        efface(copie(c, 2));
        efface(dossier(c));
        return !dossier(c).exists();
    }

    // ---------- Fichiers ----------
    private static long libre(Context c) {
        long l = c.getDataDir().getUsableSpace();
        return observateur == null ? l : observateur.place(l);
    }

    private static void ecrit(File f, byte[] b) throws IOException {
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(b);
            out.flush();
            out.getFD().sync();
        }
        if (!Arrays.equals(Files.readAllBytes(f.toPath()), b)) throw new IOException("relecture");
    }

    // Noms des fichiers d'un dossier, sur le disque eux aussi ; au mieux : tous les systèmes ne le permettent pas.
    private static void disque(File dir) {
        try (FileChannel ch = FileChannel.open(dir.toPath(), StandardOpenOption.READ)) { ch.force(true); } catch (IOException ignored) { }
    }

    private static String empreinte(byte[] b, int n) throws IOException {
        try {
            MessageDigest m = MessageDigest.getInstance("SHA-256");
            m.update(b, 0, n);
            StringBuilder s = new StringBuilder();
            for (byte x : m.digest()) s.append(String.format("%02x", x));
            return s.toString();
        } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
    }

    // Texte suivi de son empreinte (64 caractères) : une copie abîmée est reconnue.
    private static byte[] signe(String s) throws IOException {
        byte[] b = s.getBytes(StandardCharsets.UTF_8), r = Arrays.copyOf(b, b.length + 64);
        System.arraycopy(empreinte(b, b.length).getBytes(StandardCharsets.US_ASCII), 0, r, b.length, 64);
        return r;
    }

    private static JSONObject lit(File f) throws IOException, JSONException {
        byte[] b = Files.readAllBytes(f.toPath());
        int n = b.length - 64;
        if (n < 0 || !empreinte(b, n).equals(new String(b, n, 64, StandardCharsets.US_ASCII))) throw new IOException("copie abîmée");
        return new JSONObject(new String(b, 0, n, StandardCharsets.UTF_8));
    }

    private static void efface(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) efface(x);
        f.delete();
    }
}
