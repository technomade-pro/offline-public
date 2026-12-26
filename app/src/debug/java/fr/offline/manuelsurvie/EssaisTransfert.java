package fr.offline.manuelsurvie;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.util.Log;
import android.webkit.WebView;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

// Pannes provoquées pour les essais du transfert (tools/essais-transfert), dans la version de débogage seulement.
// Un fournisseur de contenu, parce qu'Android le crée avant l'activité : il ne fournit rien.
//   no_backup/essai-arret : nom de l'étape où couper le processus (une fois)
//   no_backup/essai-vide  : nombre de lectures de l'ancienne adresse à faire passer pour vides
public final class EssaisTransfert extends ContentProvider implements Transfert.Observateur {
    @Override
    public boolean onCreate() {
        // Les anciennes WebView n'ouvrent pas l'inspection d'elles-mêmes dans une version de débogage.
        WebView.setWebContentsDebuggingEnabled(true);
        Transfert.observateur = this;
        return true;
    }

    private static String lire(File f) {
        try { return new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8).trim(); } catch (IOException e) { return ""; }
    }

    @Override
    public void passe(Context app, String point) {
        File f = new File(app.getNoBackupFilesDir(), "essai-arret");
        if (!lire(f).equals(point) || !f.delete()) return;
        Log.i("Transfert", "arrêt demandé : " + point);
        android.os.Process.killProcess(android.os.Process.myPid());
    }

    @Override
    public int lues(Context app, int n) {
        File f = new File(app.getNoBackupFilesDir(), "essai-vide");
        try {
            int reste = Integer.parseInt(lire(f));
            if (n == 0 || reste <= 0) return n;
            Files.write(f.toPath(), String.valueOf(reste - 1).getBytes(StandardCharsets.UTF_8));
            return 0;
        } catch (IOException | NumberFormatException e) { return n; }
    }

    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { return null; }
    @Override public String getType(Uri u) { return null; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
