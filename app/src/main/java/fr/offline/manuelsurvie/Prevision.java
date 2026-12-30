package fr.offline.manuelsurvie;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Réponse d'Open-Meteo vérifiée avant d'être gardée (Weather, MeteoWatch) : une réponse incomplète compte comme un échec et ne
// remplace jamais une bonne prévision. Même règle que previsionOk (app-meteo.js) : la position, les heures et les jours, et pour
// au moins la moitié d'entre eux le temps et la température. Le reste (vent, pluie, ressenti) peut manquer.
final class Prevision {
    private Prevision() { }

    static JSONObject lue(String reponse) throws JSONException {
        JSONObject d = new JSONObject(reponse);
        if (!utilisable(d)) throw new JSONException("prévision incomplète");
        return d;
    }

    static boolean utilisable(JSONObject d) {
        return d.opt("latitude") instanceof Number && d.opt("longitude") instanceof Number
                && serie(d.optJSONObject("hourly"), "\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d", "weather_code", "temperature_2m")
                && serie(d.optJSONObject("daily"), "\\d{4}-\\d\\d-\\d\\d", "weather_code", "temperature_2m_max", "temperature_2m_min");
    }

    private static boolean serie(JSONObject s, String date, String... champs) {
        JSONArray time = s == null ? null : s.optJSONArray("time");
        if (time == null || time.length() == 0) return false;
        for (int i = 0; i < time.length(); i++) if (!(time.opt(i) instanceof String) || !time.optString(i).matches(date)) return false;
        for (String c : champs) {
            JSONArray v = s.optJSONArray(c);
            int n = 0;
            for (int i = 0; v != null && i < Math.min(v.length(), time.length()); i++) if (v.opt(i) instanceof Number) n++;
            if (n * 2 < time.length()) return false;
        }
        return true;
    }
}
