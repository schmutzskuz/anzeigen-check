package info.tagcheck.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Kleine Brücke zwischen Android und der Web-Oberfläche der App:
 * - nimmt Text aus "Teilen → TagCheck" an (beim Start und während die App läuft),
 * - öffnet Links im Browser bzw. in der Kleinanzeigen-App statt in der App selbst,
 *   dazu die Kontakt-Adresse im Mailprogramm.
 */
@CapacitorPlugin(name = "TagCheck")
public class TagCheckPlugin extends Plugin {

    /** Einzige erlaubte Adresse außer https: Fehler melden. */
    private static final String KONTAKT = "mailto:info@tagcheck.info";

    /** Geteilter Text aus dem Start-Intent, bis die Oberfläche ihn abholt. */
    private String wartenderText = null;

    @Override
    public void load() {
        wartenderText = textAus(getActivity().getIntent());
    }

    /** Text (und ggf. Betreff) eines ACTION_SEND-Intents, sonst null. */
    private static String textAus(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return null;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String betreff = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        String ergebnis = ((betreff != null ? betreff + "\n" : "") + (text != null ? text : "")).trim();
        // Länge begrenzen: Es geht nur um einen Link
        if (ergebnis.length() > 2000) ergebnis = ergebnis.substring(0, 2000);
        return ergebnis.isEmpty() ? null : ergebnis;
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String text = textAus(intent);
        if (text == null) return;
        wartenderText = null;
        JSObject daten = new JSObject();
        daten.put("text", text);
        notifyListeners("geteilt", daten, true);
    }

    /** Liefert den beim Start geteilten Text genau einmal. */
    @PluginMethod
    public void geteilterText(PluginCall call) {
        JSObject antwort = new JSObject();
        antwort.put("text", wartenderText);
        wartenderText = null;
        call.resolve(antwort);
    }

    /** Öffnet eine https-Adresse (Browser, Kleinanzeigen) oder die Kontakt-Mail. */
    @PluginMethod
    public void oeffne(PluginCall call) {
        String url = call.getString("url");
        boolean mail = KONTAKT.equals(url);
        if (url == null || (!mail && !url.startsWith("https://"))) {
            call.reject("Nur https-Adressen");
            return;
        }
        try {
            Intent intent = new Intent(mail ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException fehler) {
            call.reject("Keine App zum Öffnen gefunden");
        }
    }
}
