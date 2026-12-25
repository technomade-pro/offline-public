package fr.offline.manuelsurvie;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;

import java.io.File;

// Garde « Tout télécharger » en vie quand l'écran est éteint ou qu'Offline n'est plus à l'écran (162).
// Android 14 et plus : transfert lancé par l'utilisateur (tâche JobScheduler), sans limite de durée.
// Android 8 à 13 : service de premier plan, avec le processeur gardé éveillé.
// Dans les deux cas, une notification montre l'avancement et permet la pause ou l'arrêt.
public class ToutService extends JobService {
    private static final int JOB_ID = 47, NOTIF = 47;
    private static final String CHANNEL = "tout", PAUSE = "pause", STOP = "stop";
    private PowerManager.WakeLock eveil;
    private volatile boolean arretSysteme;

    static File dir(Context c) { return new File(c.getFilesDir(), "cartes"); }

    // Appelé depuis la page, donc avec Offline à l'écran : Android l'exige.
    static boolean lance(Context c) {
        if (Telechargement.active()) return true;
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                // Wi-Fi seulement : Android attend lui-même le Wi-Fi pour démarrer.
                org.json.JSONObject o = Telechargement.tout(dir(c));
                boolean seul = o != null && o.optBoolean("seul");
                JobInfo j = new JobInfo.Builder(JOB_ID, new ComponentName(c, ToutService.class))
                        .setUserInitiated(true)
                        .setRequiredNetworkType(seul ? JobInfo.NETWORK_TYPE_UNMETERED : JobInfo.NETWORK_TYPE_ANY)
                        .build();
                return c.getSystemService(JobScheduler.class).schedule(j) == JobScheduler.RESULT_SUCCESS;
            }
            c.startForegroundService(new Intent(c, ToutService.class));
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    // ----- Android 14 et plus -----
    @Override
    public boolean onStartJob(JobParameters p) {
        if (Build.VERSION.SDK_INT >= 34) setNotification(p, NOTIF, notification(), JOB_END_NOTIFICATION_POLICY_REMOVE);
        arretSysteme = false;
        travaille(() -> jobFinished(p, false), p);
        return true;
    }

    // Réseau perdu ou contrainte d'Android : la file s'interrompt, la tâche repartira seule au retour du réseau.
    @Override
    public boolean onStopJob(JobParameters p) {
        arretSysteme = true;
        Telechargement.coupe();
        return true;
    }

    // ----- Android 8 à 13, et boutons de la notification -----
    @SuppressLint("WakelockTimeout")
    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        String a = i == null ? null : i.getAction();
        if (PAUSE.equals(a) || STOP.equals(a)) {
            if (PAUSE.equals(a)) Telechargement.pause(dir(this), true); else Telechargement.abandonne(dir(this));
            if (!Telechargement.active()) stopSelf(id);
            return START_NOT_STICKY;
        }
        if (Build.VERSION.SDK_INT >= 34) { stopSelf(id); return START_NOT_STICKY; }
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            else startForeground(NOTIF, notification());
        } catch (Exception e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (Telechargement.active()) return START_STICKY;
        if (eveil == null) {
            eveil = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "offline:tout");
            eveil.setReferenceCounted(false);
        }
        eveil.acquire(12 * 60 * 60_000L);
        travaille(() -> { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); }, null);
        return START_STICKY;
    }

    private void travaille(Runnable fini, JobParameters p) {
        new Thread(() -> {
            Thread n = new Thread(() -> {
                try {
                    while (true) {
                        Thread.sleep(2000);
                        if (p != null && Build.VERSION.SDK_INT >= 34) setNotification(p, NOTIF, notification(), JOB_END_NOTIFICATION_POLICY_REMOVE);
                        else getSystemService(NotificationManager.class).notify(NOTIF, notification());
                    }
                } catch (Exception ignored) { }
            });
            n.start();
            String r;
            // Pause puis « Reprendre » aussitôt, avant que la file se soit arrêtée : elle repart sans attendre.
            do {
                try { r = Telechargement.vide(dir(this), this::motif); } catch (Exception e) { r = "erreur"; }
            } while (!arretSysteme && (r.equals("pause") || r.equals("coupe")) && relance());
            n.interrupt();
            try { n.join(1000); } catch (InterruptedException ignored) { }
            if (eveil != null) eveil.release();
            if (r.equals("fini")) termine();
            // « coupe » sur Android 14 et plus : arrêté par onStopJob, qui a déjà demandé la suite.
            if (!arretSysteme) fini.run();
        }).start();
    }

    @Override
    public void onDestroy() {
        if (eveil != null) eveil.release();
        super.onDestroy();
    }

    private boolean relance() {
        org.json.JSONObject o = Telechargement.tout(dir(this));
        return o != null && !o.optBoolean("pause");
    }

    // Ce qui empêche de télécharger maintenant.
    private String motif() {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        NetworkCapabilities c = cm.getNetworkCapabilities(cm.getActiveNetwork());
        if (c == null || !c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) return "reseau";
        org.json.JSONObject o = Telechargement.tout(dir(this));
        if (o != null && o.optBoolean("seul") && !c.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)) return "wifi";
        Intent b = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (b != null && b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) == 0) {
            int n = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), max = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
            if (n >= 0 && max > 0 && n * 100 / max < 15) return "batterie";
        }
        return null;
    }

    // ----- Notifications -----
    private PendingIntent ouvre() {
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("hash", "#/tout");
        return PendingIntent.getActivity(this, 47, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification.Action action(String a, String texte, int code) {
        PendingIntent p = PendingIntent.getService(this, code, new Intent(this, ToutService.class).setAction(a), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(null, texte, p).build();
    }

    private Notification.Builder base() {
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL, Langue.t(this, "Tout télécharger", "Download everything"), NotificationManager.IMPORTANCE_LOW));
        return new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_notif).setContentIntent(ouvre());
    }

    private Notification notification() {
        org.json.JSONObject o = Telechargement.tout(dir(this));
        String m = o == null ? "" : o.optString("motif");
        int n = (int) (100 * Telechargement.avance(dir(this)));
        String t = m.equals("wifi") ? Langue.t(this, "En attente du Wi-Fi", "Waiting for Wi-Fi") : m.equals("reseau") ? Langue.t(this, "En attente du réseau", "Waiting for a network") : m.equals("batterie") ? Langue.t(this, "En attente : batterie faible", "Waiting: low battery") : n + Langue.t(this, " %", "%");
        return base().setContentTitle(Langue.t(this, "Offline · Tout télécharger", "Offline · Download everything")).setContentText(t).setProgress(100, n, false)
                .setOngoing(true).setOnlyAlertOnce(true)
                .addAction(action(PAUSE, "Pause", 1)).addAction(action(STOP, Langue.t(this, "Arrêter", "Stop"), 2)).build();
    }

    private void termine() {
        try {
            getSystemService(NotificationManager.class).notify(NOTIF + 1, base().setContentTitle(Langue.t(this, "Offline · Tout télécharger", "Offline · Download everything")).setContentText(Langue.t(this, "Terminé : prêt à servir sans réseau", "Finished: ready to use without a network")).setAutoCancel(true).build());
        } catch (Exception ignored) { }
    }
}
