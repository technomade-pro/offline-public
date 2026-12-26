package fr.offline.manuelsurvie;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import androidx.webkit.WebViewAssetLoader;

// Adresse de la page : https local, servi depuis l'APK par WebViewAssetLoader (domaine réservé par Google à cet usage).
final class Adresse {
    static final String ORIGINE = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN;
    static final String WWW = ORIGINE + "/assets/www/";
    // Adresse d'avant : gardée en secours tant que les données n'ont pas été transférées (Transfert.java).
    static final String ANCIEN_WWW = "file:///android_asset/www/";

    private final WebViewAssetLoader loader;
    private boolean ancienne;

    Adresse(Context c) {
        loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(c)).build();
    }

    void choisir(boolean nouvelle) { ancienne = !nouvelle; }

    String page() { return (ancienne ? ANCIEN_WWW : WWW) + "index.html"; }

    // Appareil photo : seulement pour la page de l'application.
    boolean estOrigine(Uri origine) {
        String o = origine.toString();
        return ancienne ? o.startsWith("file:") : o.equals(ORIGINE) || o.equals(ORIGINE + "/");
    }

    WebResourceResponse fichier(Uri uri) { return loader.shouldInterceptRequest(uri); }

    // La page de l'application elle-même, avec n'importe quel #/… ; rien d'autre, même en https.
    boolean estPage(Uri uri) {
        String u = uri.toString();
        int d = u.indexOf('#');
        return (d < 0 ? u : u.substring(0, d)).equals(page());
    }
}
