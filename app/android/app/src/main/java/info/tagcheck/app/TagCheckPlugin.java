package info.tagcheck.app;

import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Kleine Brücke zwischen Android und der Web-Oberfläche der App:
 * - nimmt Text aus "Teilen → TagCheck" an (beim Start und während die App läuft),
 * - öffnet für eine Ergebniszusammenfassung die Android-Auswahl,
 * - öffnet Links im Browser bzw. in der Kleinanzeigen-App statt in der App selbst,
 *   dazu die Kontakt-Adresse im Mailprogramm,
 * - nennt das Paket, über das die App installiert wurde (Google Play: com.android.vending).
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

    /** Eingehende Links einmal übernehmen. Die strikte Zielprüfung erfolgt in der Webansicht. */
    private static String textAus(Intent intent) {
        if (intent == null) return null;
        if (Intent.ACTION_VIEW.equals(intent.getAction())) {
            Uri ziel = intent.getData();
            if (ziel == null || !("https".equalsIgnoreCase(ziel.getScheme()) || "http".equalsIgnoreCase(ziel.getScheme()))) return null;
            intent.setData(null);
            return ziel.toString();
        }
        if (!Intent.ACTION_SEND.equals(intent.getAction()) ||
            (intent.getType() != null && !intent.getType().startsWith("text/"))) return null;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String betreff = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        // Manche Apps befüllen nur ClipData. Keine Content-URIs öffnen oder auflösen.
        if (text == null || text.length() == 0) {
            android.content.ClipData clip = intent.getClipData();
            if (clip != null && clip.getItemCount() == 1) {
                android.content.ClipData.Item eintrag = clip.getItemAt(0);
                text = eintrag.getText();
                if (text == null && eintrag.getUri() != null) text = eintrag.getUri().toString();
            }
        }
        intent.setClipData(null);
        String ergebnis = ((betreff != null ? betreff + "\n" : "") + (text != null ? text : "")).trim();
        // Vollständige Nachricht einmal übergeben, nicht bei einer Neuerstellung erneut einlesen.
        intent.removeExtra(Intent.EXTRA_TEXT);
        intent.removeExtra(Intent.EXTRA_SUBJECT);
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

    /** Nur eine fertige Klartext-Zusammenfassung, ohne Dateien oder vorausgewähltes Ziel. */
    @PluginMethod
    public void teileErgebnis(PluginCall call) {
        String text = call.getString("text");
        if (text == null || text.isEmpty() || text.length() > 1500) {
            call.reject("Ungültige Zusammenfassung");
            return;
        }
        Intent senden = new Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_TEXT, text);
        Intent auswahl = Intent.createChooser(senden, null);
        // TagCheck ist selbst Teilen-Ziel. Das Ergebnis nicht als neuen Chat übernehmen.
        auswahl.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[] { getActivity().getComponentName() });
        getActivity().runOnUiThread(() -> {
            try {
                getActivity().startActivity(auswahl);
                call.resolve();
            } catch (ActivityNotFoundException | SecurityException fehler) {
                call.reject("Teilen nicht verfügbar");
            }
        });
    }

    /**
     * Liefert { paket } mit dem Installer-Paket der App (z. B. "com.android.vending" für Google Play)
     * oder null, wenn sie von Hand (APK aus dem Browser, adb, Dateimanager) installiert wurde.
     */
    @PluginMethod
    public void installer(PluginCall call) {
        String installer = null;
        try {
            PackageManager pm = getContext().getPackageManager();
            String paket = getContext().getPackageName();
            if (Build.VERSION.SDK_INT >= 30) {
                installer = pm.getInstallSourceInfo(paket).getInstallingPackageName();
            } else {
                installer = pm.getInstallerPackageName(paket);
            }
        } catch (Exception fehler) {
            installer = null;
        }
        JSObject antwort = new JSObject();
        antwort.put("paket", installer);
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
