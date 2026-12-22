package info.gloups.proto;

import android.app.*;
import android.content.*;
import android.os.*;
import android.view.View;
import android.widget.RemoteViews;
import java.util.*;

/** Prototype : la carte de l'écran verrouillé de l'app iPhone, en notification Android permanente. Rien n'est envoyé. */
public class Carte extends BroadcastReceiver {
    static final String CANAL = "carte";
    static final int ID = 1;

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getStringExtra("a");
        if (a == null) return;
        SharedPreferences p = prefs(c);
        long now = System.currentTimeMillis();
        SharedPreferences.Editor e = p.edit();
        if (a.startsWith("ui:")) e.putString("etape", a.substring(3));
        else if (a.startsWith("bq:")) {
            int q = Integer.parseInt(a.substring(3));
            e.putInt("ml", q).putLong("repas", now).putString("quoi", "Biberon " + q + " ml").putString("run", "")
             .putString("etape", "ok").putString("ok", "Biberon noté").putString("okd", q + " ml · à l'instant");
        } else if (a.startsWith("c:")) {
            String t = a.equals("c:pipi") ? "Pipi" : a.equals("c:selles") ? "Selles" : "Pipi et selles";
            e.putString("etape", "ok").putString("ok", "Couche notée").putString("okd", t + " · à l'instant");
        } else if (a.equals("g") || a.equals("d")) {
            e.putString("run", a).putLong("debut", now).putString("etape", "")
             .putLong("repas", now).putString("quoi", a.equals("g") ? "Sein gauche" : "Sein droit");
        } else if (a.equals("sommeil")) e.putString("run", "sommeil").putLong("debut", now).putString("etape", "");
        else if (a.equals("stop")) {
            if (!"sommeil".equals(p.getString("run", ""))) e.putLong("repas", now);
            e.putString("run", "").putString("etape", "");
        }
        e.commit();
        montrer(c);
        if ("ok".equals(p.getString("etape", ""))) {
            // Confirmation visible 2,2 s, puis retour au repos (comme sur iPhone)
            final PendingResult r = goAsync();
            new Handler(Looper.getMainLooper()).postDelayed(() -> { p.edit().putString("etape", "").commit(); montrer(c); r.finish(); }, i.getLongExtra("pause", 2200));
        }
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("carte", 0); }
    static String heure(long t) { Calendar k = Calendar.getInstance(); k.setTimeInMillis(t); return k.get(Calendar.HOUR_OF_DAY) + " h " + String.format(Locale.FRANCE, "%02d", k.get(Calendar.MINUTE)); }

    static PendingIntent action(Context c, String a) {
        return PendingIntent.getBroadcast(c, a.hashCode(), new Intent(c, Carte.class).putExtra("a", a), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void montrer(Context c) {
        SharedPreferences p = prefs(c);
        String etape = p.getString("etape", ""), run = p.getString("run", ""), quoi = p.getString("quoi", "Biberon 120 ml"), enfant = "Léa";
        long repas = p.getLong("repas", 0), debut = p.getLong("debut", 0);
        int icone = R.drawable.ic_goutte; String titre, detail, droite = ""; boolean chrono = false; int[] ml = null;
        List<String[]> b = new ArrayList<>();
        if (etape.equals("repas")) {
            titre = "Nouveau repas"; detail = "Dernier : " + quoi.toLowerCase(Locale.FRANCE);
            b.add(new String[]{"ui:biberon", "Biberon"}); b.add(new String[]{"g", "Sein G"}); b.add(new String[]{"d", "Sein D"});
        } else if (etape.equals("biberon")) {
            icone = R.drawable.ic_biberon; titre = "Biberon"; detail = "Quelle quantité a bu " + enfant + " ?"; ml = new int[]{60, 90, 120, 150};
        } else if (etape.equals("couche")) {
            icone = R.drawable.ic_ok; titre = "Couche"; detail = "Qu'y avait-il ?";
            b.add(new String[]{"c:pipi", "Pipi"}); b.add(new String[]{"c:selles", "Selles"}); b.add(new String[]{"c:deux", "Les deux"});
        } else if (etape.equals("ok")) {
            icone = R.drawable.ic_ok; titre = p.getString("ok", ""); detail = p.getString("okd", "");
        } else if (run.equals("sommeil")) {
            icone = R.drawable.ic_lune; titre = "Sommeil"; detail = enfant; chrono = true; b.add(new String[]{"stop", "Réveil"});
        } else if (!run.isEmpty()) {
            titre = run.equals("g") ? "Sein gauche" : "Sein droit"; detail = enfant; chrono = true;
            b.add(new String[]{"stop", "Arrêter"}); b.add(new String[]{run.equals("g") ? "d" : "g", "Changer de sein"});
        } else {
            titre = "Dernier repas"; detail = quoi + " · " + enfant; droite = heure(repas);
            b.add(new String[]{"ui:repas", "Repas"}); b.add(new String[]{"ui:couche", "Couche"}); b.add(new String[]{"sommeil", "Dodo"});
        }
        RemoteViews grande = new RemoteViews(c.getPackageName(), R.layout.grande), petite = new RemoteViews(c.getPackageName(), R.layout.petite);
        for (RemoteViews v : new RemoteViews[]{grande, petite}) {
            v.setImageViewResource(R.id.icone, icone); v.setTextViewText(R.id.titre, titre); v.setTextViewText(R.id.detail, detail);
            v.setTextViewText(R.id.droite, droite); v.setViewVisibility(R.id.droite, droite.isEmpty() ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.chrono, chrono ? View.VISIBLE : View.GONE);
            v.setChronometer(R.id.chrono, SystemClock.elapsedRealtime() - (System.currentTimeMillis() - debut), null, chrono);
        }
        grande.removeAllViews(R.id.rangee);
        for (int k = 0; k < b.size(); k++) {
            RemoteViews x = new RemoteViews(c.getPackageName(), k == 0 ? R.layout.b_plein : R.layout.b_creux);
            x.setTextViewText(R.id.bouton, b.get(k)[1]); x.setOnClickPendingIntent(R.id.bouton, action(c, b.get(k)[0])); grande.addView(R.id.rangee, x);
        }
        if (ml != null) for (int k = 0; k < 4; k++) {
            RemoteViews x = new RemoteViews(c.getPackageName(), R.layout.b_goutte);
            x.setImageViewResource(R.id.goutte, new int[]{R.drawable.goutte0, R.drawable.goutte1, R.drawable.goutte2, R.drawable.goutte3}[k]);
            x.setTextViewText(R.id.ml, ml[k] + ""); if (ml[k] == p.getInt("ml", 120)) x.setTextColor(R.id.ml, 0xFFE9B97A);
            x.setContentDescription(R.id.bouton, ml[k] + " ml"); x.setOnClickPendingIntent(R.id.bouton, action(c, "bq:" + ml[k])); grande.addView(R.id.rangee, x);
        }
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CANAL, "Carte de l'écran verrouillé", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setSound(null, null); ch.enableVibration(false); ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); nm.createNotificationChannel(ch);
        nm.notify(ID, new Notification.Builder(c, CANAL).setSmallIcon(R.drawable.badge).setColor(0xFF1F4A3A)
            .setContentTitle(titre).setContentText(detail).setCustomContentView(petite).setCustomBigContentView(grande)
            .setOngoing(true).setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PUBLIC).setShowWhen(!chrono && etape.isEmpty()).setWhen(repas)
            .setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, Main.class), PendingIntent.FLAG_IMMUTABLE)).build());
    }
}
