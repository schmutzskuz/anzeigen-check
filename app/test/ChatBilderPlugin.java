package info.tagcheck.app;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts.PickMultipleVisualMedia;
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/** Keine Pfade oder Bilddaten an die WebView übergeben. Nur kurzlebige Leserechte. */
@CapacitorPlugin(name = "ChatBilder")
public class ChatBilderPlugin extends Plugin {
    private static final int MAX = 12;
    private final PickMultipleVisualMedia auswahl = new PickMultipleVisualMedia(MAX);
    private final ExecutorService arbeit = Executors.newSingleThreadExecutor();
    private final Originale originale = new Originale();
    private final AtomicInteger generation = new AtomicInteger();
    private final List<Uri> geteilt = new ArrayList<>();
    private boolean zuViele;
    private volatile int auswahlStand;

    // Direkt aus den APK-Assets laden, auch wenn eine ältere HTML-Seite geöffnet wird.
    @Override public void load() {
        bridge.injectScriptBeforeLoad("teststand.js");
    }

    // BridgeActivity ruft onNewIntent auch beim Kaltstart mit dem Start-Intent auf.
    // Ein zweites Lesen in load() würde die bereits übernommenen Bilder wieder leeren.
    @Override protected void handleOnNewIntent(Intent intent) { empfange(intent); }

    private synchronized void empfange(Intent intent) {
        if (intent == null || intent.getType() == null || !intent.getType().startsWith("image/")) return;
        boolean mehrere = Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction());
        if (!mehrere && !Intent.ACTION_SEND.equals(intent.getAction())) return;
        geteilt.clear();
        try {
            ClipData clip = intent.getClipData();
            if (clip != null) {
                for (int i = 0; i < clip.getItemCount() && geteilt.size() <= MAX; i++) {
                    Uri uri = clip.getItemAt(i).getUri();
                    if (uri != null) geteilt.add(uri);
                }
            }
            if (geteilt.isEmpty()) {
                if (mehrere) {
                    ArrayList<Uri> liste = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                    if (liste != null) geteilt.addAll(liste.subList(0, Math.min(MAX + 1, liste.size())));
                } else {
                    Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                    if (uri != null) geteilt.add(uri);
                }
            }
        } catch (RuntimeException ungueltig) {
            geteilt.clear();
        }
        generation.incrementAndGet();
        intent.setClipData(null);
        intent.removeExtra(Intent.EXTRA_STREAM);
        intent.removeExtra(Intent.EXTRA_TEXT);
        intent.removeExtra(Intent.EXTRA_SUBJECT);
        zuViele = geteilt.size() > MAX;
        if (zuViele) geteilt.clear();
        // Kein automatisches Lesen. Erst die Bestätigung in der Chatansicht startet die OCR.
        notifyListeners("bilder", new JSObject(), true);
    }

    @PluginMethod public synchronized void bereit(PluginCall call) {
        call.resolve(new JSObject().put("anzahl", geteilt.size()).put("zuViele", zuViele));
    }

    @PluginMethod public synchronized void uebernehmen(PluginCall call) {
        List<Uri> kopie = new ArrayList<>(geteilt);
        geteilt.clear();
        verarbeite(call, kopie, generation.incrementAndGet());
    }

    @PluginMethod public void waehlen(PluginCall call) {
        auswahlStand = generation.incrementAndGet();
        try {
            PickVisualMediaRequest request = new PickVisualMediaRequest.Builder()
                .setMediaType(PickVisualMedia.ImageOnly.INSTANCE).setOrderedSelection(true).build();
            Intent intent = auswahl.createIntent(getContext(), request);
            intent.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
            startActivityForResult(call, intent, "ausgewaehlt");
        } catch (RuntimeException fehler) {
            call.reject("auswahl");
        }
    }

    @ActivityCallback private void ausgewaehlt(PluginCall call, ActivityResult result) {
        if (call == null) return;
        try {
            verarbeite(call, auswahl.parseResult(result.getResultCode(), result.getData()), auswahlStand);
        } catch (RuntimeException fehler) {
            call.reject("auswahl");
        }
    }

    private void verarbeite(PluginCall call, List<Uri> bilder, int stand) {
        if (bilder.size() > MAX) { call.resolve(new JSObject().put("zuViele", true)); return; }
        if (bilder.isEmpty() || stand != generation.get()) { call.resolve(); return; }
        arbeit.execute(() -> {
            List<Integer> ids = new ArrayList<>();
            try {
                JSObject ergebnis = BildLeser.lies(getContext(), bilder, originale, ids, () -> stand != generation.get());
                if (stand == generation.get()) call.resolve(ergebnis);
                else {
                    ids.forEach(originale::entferne);
                    call.resolve();
                }
            } catch (Exception | LinkageError | OutOfMemoryError fehler) {
                ids.forEach(originale::entferne);
                call.reject("ocr");
            }
        });
    }

    @PluginMethod public void original(PluginCall call) {
        int id = call.getInt("id", 0);
        double oben = call.getDouble("oben", 0.0), unten = call.getDouble("unten", 0.0);
        getActivity().runOnUiThread(() -> {
            try {
                if (oben >= 0 && unten > oben && originale.zeige(getActivity(), id, oben, unten, call.getString("titel", "TagCheck"))) {
                    call.resolve();
                    return;
                }
            } catch (RuntimeException | OutOfMemoryError fehler) {
                // Keine Bildinhalte oder Detailfehler an die WebView übergeben.
            }
            call.reject("bild");
        });
    }

    @PluginMethod public void entfernen(PluginCall call) {
        originale.entferne(call.getInt("id", 0));
        call.resolve();
    }

    @PluginMethod public synchronized void verwerfen(PluginCall call) {
        generation.incrementAndGet();
        originale.leere();
        geteilt.clear();
        zuViele = false;
        call.resolve();
    }

    @Override protected synchronized void handleOnDestroy() {
        generation.incrementAndGet();
        originale.leere();
        geteilt.clear();
        arbeit.shutdownNow();
    }
}
