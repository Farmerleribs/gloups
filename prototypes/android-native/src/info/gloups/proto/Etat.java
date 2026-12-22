package info.gloups.proto;
import android.content.*;
/** Captures : adb shell am broadcast -n info.gloups.proto/.Etat --es run g --el depuis 8 */
public class Etat extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        long now = System.currentTimeMillis(); String run = i.getStringExtra("run"), etape = i.getStringExtra("etape");
        Carte.prefs(c).edit().clear().putLong("repas", now - 73 * 60000L).putString("run", run == null ? "" : run)
            .putLong("debut", now - i.getLongExtra("depuis", 8) * 60000L - 12000).putString("etape", etape == null ? "" : etape).commit();
        Carte.montrer(c);
    }
}
