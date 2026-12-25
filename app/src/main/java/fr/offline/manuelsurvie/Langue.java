package fr.offline.manuelsurvie;

import android.content.Context;
import android.os.LocaleList;

import java.util.Locale;

// Langue de l'affichage, copiée de la page (Notifs.langue) pour les notifications et les fenêtres d'Android, qui
// s'affichent aussi quand Offline est fermé. Sans choix enregistré (réglage « Automatique »), c'est celle du téléphone.
// On traduit l'affichage, jamais une clé, un identifiant de canal ou une valeur comparée.
final class Langue {
    private Langue() { }

    static boolean anglais(Context c) {
        String code = c.getSharedPreferences("langue", Context.MODE_PRIVATE).getString("code", null);
        return "en".equals(code) || !"fr".equals(code) && telephoneAnglais();
    }

    // Même règle et même source que la page (langueTel, langue.js ; navigator.language vient de cette liste) : français
    // sur un téléphone en français ou si la langue est illisible, anglais pour toute autre langue.
    private static boolean telephoneAnglais() {
        LocaleList l = LocaleList.getDefault();
        String langue = l.isEmpty() ? "" : l.get(0).getLanguage();
        return langue.matches("[a-z]{2,3}") && !langue.equals("fr") && !langue.equals("und");
    }

    static void auto(Context c) { c.getSharedPreferences("langue", Context.MODE_PRIVATE).edit().remove("code").apply(); }

    static void choisir(Context c, String code) {
        if (!"fr".equals(code) && !"en".equals(code)) return;
        c.getSharedPreferences("langue", Context.MODE_PRIVATE).edit().putString("code", code).apply();
    }

    static String t(Context c, String fr, String en) { return anglais(c) ? en : fr; }

    // Forme des nombres : « 1,5 » ou « 1.5 ».
    static Locale locale(Context c) { return anglais(c) ? Locale.UK : Locale.FRANCE; }
}
