package info.tagcheck.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Eigenes Plugin vor dem Start der Brücke anmelden
        registerPlugin(TagCheckPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
