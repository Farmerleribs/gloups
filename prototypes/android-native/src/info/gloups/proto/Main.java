package info.gloups.proto;
import android.app.Activity; import android.os.Bundle;
public class Main extends Activity { @Override protected void onCreate(Bundle b) { super.onCreate(b); Carte.montrer(this); } }
