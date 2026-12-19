package info.tagcheck.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.view.View;
import android.view.WindowManager;
import android.widget.ScrollView;
import java.util.HashMap;
import java.util.Map;

/** Einmal aus den vorhandenen Kacheln zusammensetzen. Keine URI, Datei oder Bilddaten in der WebView. */
final class Originale {
    private static final int LIMIT = 14_000_000;
    private final Map<Integer, Bitmap> bilder = new HashMap<>();
    private final Map<Integer, byte[]> vergleiche = new HashMap<>();
    private int nummer;
    private AlertDialog offen;

    synchronized int anlegen(int w, int h, int rest) {
        int frei = LIMIT;
        for (Bitmap b : bilder.values()) frei -= b.getWidth() * b.getHeight();
        int platz = Math.min(4_000_000, frei / rest);
        if (platz < 120000) return 0;
        double skala = Math.min(1, Math.min(1080.0 / w, Math.min(8192.0 / h, Math.sqrt(platz / ((double) w * h)))));
        int breite = (int) (w * skala), hoehe = (int) (h * skala);
        if (breite < 80 || hoehe < 1) return 0;
        try {
            bilder.put(++nummer, Bitmap.createBitmap(breite, hoehe, Bitmap.Config.RGB_565));
            return nummer;
        } catch (OutOfMemoryError knapp) {
            return 0;
        }
    }

    synchronized void kachel(int id, Bitmap teil, Rect bereich, int h) {
        Bitmap ziel = bilder.get(id);
        if (ziel == null) return;
        float faktor = ziel.getHeight() / (float) h;
        Rect r = new Rect(0, Math.round(bereich.top * faktor), ziel.getWidth(), Math.round(bereich.bottom * faktor));
        new Canvas(ziel).drawBitmap(teil, null, r, new Paint(Paint.FILTER_BITMAP_FLAG));
    }

    synchronized int vergleiche(int id, byte[] wert) {
        for (Map.Entry<Integer,byte[]> eintrag : vergleiche.entrySet()) {
            if (java.util.Arrays.equals(eintrag.getValue(),wert)) return eintrag.getKey();
        }
        if (bilder.containsKey(id)) vergleiche.put(id,wert);
        return 0;
    }

    synchronized void entferne(int id) {
        bilder.remove(id);
        vergleiche.remove(id);
    }

    synchronized void leere() {
        bilder.clear();
        vergleiche.clear();
        AlertDialog dialog = offen;
        if (dialog != null) dialog.dismiss();
    }

    // Auf dem UI-Thread. Die Markierung wird separat über das unveränderte Bild gezeichnet.
    synchronized boolean zeige(Activity a, int id, double oben, double unten, String titel) {
        Bitmap bild = bilder.get(id);
        if (bild == null || a.isFinishing() || a.isDestroyed() || offen != null) return false;
        ScrollView rolle = new ScrollView(a);
        View inhalt = new View(a) {
            final Paint stift = new Paint(Paint.FILTER_BITMAP_FLAG);
            @Override protected void onMeasure(int breite, int hoehe) {
                int w = MeasureSpec.getSize(breite);
                setMeasuredDimension(w, Math.round(w * (float) bild.getHeight() / bild.getWidth()));
            }
            @Override protected void onDraw(Canvas c) {
                int w = getWidth();
                c.drawBitmap(bild, null, new Rect(0, 0, w, getHeight()), stift);
                float rand = 3 * getResources().getDisplayMetrics().density;
                stift.setStyle(Paint.Style.STROKE);
                stift.setStrokeWidth(rand);
                stift.setColor(0xffffb627);
                c.drawRect(rand, Math.max(rand, (float) oben * w - rand),
                    w - rand, Math.min(getHeight() - rand, (float) unten * w + rand), stift);
            }
        };
        // Auch sehr lange Bilder auf Geräten mit kleiner maximaler Texturgröße anzeigen.
        if (bild.getHeight() > 4096) rolle.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
        inhalt.setContentDescription(titel);
        rolle.addView(inhalt);
        AlertDialog dialog = new AlertDialog.Builder(a).setTitle(titel).setView(rolle)
            .setPositiveButton(android.R.string.ok, null).create();
        dialog.setOnDismissListener(d -> { synchronized (Originale.this) { if (offen == d) offen = null; } });
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.show();
        offen = dialog;
        rolle.post(() -> rolle.scrollTo(0, Math.max(0, (int) (oben * inhalt.getWidth()) - rolle.getHeight() / 4)));
        return true;
    }
}
