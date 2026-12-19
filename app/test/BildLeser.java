package info.tagcheck.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapRegionDecoder;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import com.getcapacitor.JSObject;
import com.googlecode.tesseract.android.ResultIterator;
import com.googlecode.tesseract.android.TessBaseAPI;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.IntBuffer;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import org.json.JSONArray;

/** Gebündeltes Tesseract. Ausschließlich die beiden Modelle werden lokal entpackt. */
final class BildLeser {
    private static final int ZEILE = TessBaseAPI.PageIteratorLevel.RIL_TEXTLINE;
    private static final int MAX_ZEILEN = 800;
    private static final int MAX_TEXT = 48000;
    private static final int MAX_KACHELN = 64;

    private static File modelle(Context context) throws IOException {
        File basis = new File(context.getNoBackupFilesDir(), "ocr-4.1.0");
        File ordner = new File(basis, "tessdata");
        if (!ordner.isDirectory() && !ordner.mkdirs()) throw new IOException();
        for (String sprache : new String[]{"deu", "eng"}) {
            File ziel = new File(ordner, sprache + ".traineddata");
            long groesse = sprache.equals("deu") ? 1525436 : 4113088;
            if (ziel.length() != groesse) {
                try (InputStream in = context.getAssets().open("tessdata/" + ziel.getName());
                     FileOutputStream out = new FileOutputStream(ziel)) {
                    byte[] puffer = new byte[32768];
                    int n;
                    while ((n = in.read(puffer)) != -1) out.write(puffer, 0, n);
                }
                if (ziel.length() != groesse) throw new IOException();
            }
        }
        return basis;
    }

    private int zeilen, zeichen, kacheln;

    // Nur für die aktuelle Auswahl. Der Vergleichswert verlässt die native
    // Seite nie. Keine zusätzliche Datei und kein erneutes Öffnen der Quelle.
    private static MessageDigest vergleich(int w, int h) throws IOException {
        try {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            d.update(ByteBuffer.allocate(8).putInt(w).putInt(h).array());
            return d;
        } catch (NoSuchAlgorithmException fehler) { throw new IOException(fehler); }
    }

    private static void erfasse(MessageDigest d, Bitmap bild) {
        int w = bild.getWidth(), h = bild.getHeight();
        int[] pixel = new int[w*16];
        ByteBuffer bytes = ByteBuffer.allocate(pixel.length*4);
        IntBuffer werte = bytes.asIntBuffer();
        for (int y=0; y<h; y+=16) {
            int n = Math.min(16,h-y);
            bild.getPixels(pixel,0,w,0,y,w,n);
            werte.clear();
            werte.put(pixel,0,w*n);
            d.update(bytes.array(),0,w*n*4);
        }
    }

    static JSObject lies(Context context, List<Uri> bilder, Originale speicher, List<Integer> ids, BooleanSupplier abbruch) throws IOException {
        BildLeser leser = new BildLeser();
        JSONArray seiten = new JSONArray();
        TessBaseAPI tess = new TessBaseAPI();
        try {
            tess.setDebug(false);
            if (!tess.init(modelle(context).getAbsolutePath(), "deu+eng", TessBaseAPI.OEM_LSTM_ONLY)) throw new IOException();
            tess.setPageSegMode(TessBaseAPI.PageSegMode.PSM_SINGLE_COLUMN);
            tess.setVariable("user_defined_dpi", "300");
            for (Uri uri : bilder) {
                if (abbruch.getAsBoolean()) break;
                try {
                    ids.add(0);
                    seiten.put(leser.bild(context, uri, tess, speicher, ids, bilder.size(), abbruch));
                } catch (IOException | RuntimeException unlesbar) {
                    // Ein fehlerhaftes Bild darf keine unvollständige Seite vortäuschen.
                    speicher.entferne(ids.set(ids.size() - 1, 0));
                    seiten.put(new JSONArray());
                }
            }
            return new JSObject().put("seiten", seiten).put("originale", new JSONArray(ids));
        } finally {
            tess.recycle();
        }
    }

    private JSONArray bild(Context context, Uri uri, TessBaseAPI tess, Originale speicher,
            List<Integer> ids, int anzahl, BooleanSupplier abbruch) throws IOException {
        if (uri == null || !"content".equals(uri.getScheme()) || uri.getAuthority() == null
                || uri.getAuthority().startsWith(context.getPackageName())) throw new IOException();
        try (ParcelFileDescriptor datei = context.getContentResolver().openFileDescriptor(uri, "r")) {
            if (datei == null) throw new IOException();
            BildPlan.pruefeDatei(datei.getStatSize());
            BitmapRegionDecoder decoder = BitmapRegionDecoder.newInstance(datei.getFileDescriptor(), false);
            if (decoder == null) throw new IOException();
            try {
                int w = decoder.getWidth(), h = decoder.getHeight();
                BildPlan plan = new BildPlan(w, h);
                int id = speicher.anlegen(w, h, anzahl - ids.size() + 1);
                ids.set(ids.size() - 1, id);
                BitmapFactory.Options option = new BitmapFactory.Options();
                option.inMutable = true;
                option.inPreferredConfig = Bitmap.Config.ARGB_8888;
                option.inSampleSize = plan.faktor;
                // Überlappender Rand für angeschnittene Textzeilen. Jede Zeilenmitte gehört
                // genau einem Kernbereich, unabhängig von der Länge des Scroll-Screenshots.
                JSONArray seite = new JSONArray();
                MessageDigest vergleich = vergleich(w,h);
                for (int y = 0; y < h; y += plan.schritt) {
                    if (abbruch.getAsBoolean() || ++kacheln > MAX_KACHELN) throw new IOException();
                    Rect ausschnitt = new Rect(0, plan.oben(y), w, plan.unten(y, h));
                    Bitmap bild = decoder.decodeRegion(ausschnitt, option);
                    if (bild == null) throw new IOException();
                    Bitmap eingang = bild;
                    try {
                        erfasse(vergleich,bild);
                        speicher.kachel(id, bild, ausschnitt, h);
                        Blasen blasen = new Blasen(bild.getWidth(), bild.getHeight(),
                            (zeile, rgb) -> bild.getPixels(rgb, 0, rgb.length, 0, zeile, rgb.length, 1));
                        // Die Vorschau ist bereits unverändert gesichert. Nur im OCR-Eingang
                        // nachgewiesene Avatar-Kreise außerhalb der Sprechblasen abdecken.
                        List<int[]> masken = new ArrayList<>();
                        blasen.avatare((l, o, r, u, farbe) -> masken.add(new int[]{l, o, r, u, farbe}));
                        if (!masken.isEmpty()) {
                            // Manche Decoder liefern trotz inMutable eine nur lesbare Kachel.
                            if (!bild.isMutable()) eingang = bild.copy(Bitmap.Config.ARGB_8888, true);
                            if (eingang == null) throw new IOException();
                            Canvas c = new Canvas(eingang);
                            Paint p = new Paint();
                            for (int[] m : masken) {
                                p.setColor(m[4]);
                                c.drawRect(m[0], m[1], m[2], m[3], p);
                            }
                        }
                        // Blasen, Avatare und Vorschau verwenden weiterhin die Originalpixel.
                        if (plan.ocrSkala > 1) {
                            Bitmap gross = Bitmap.createScaledBitmap(eingang, eingang.getWidth() * plan.ocrSkala,
                                eingang.getHeight() * plan.ocrSkala, true);
                            if (eingang != bild) eingang.recycle();
                            eingang = gross;
                        }
                        tess.setImage(eingang);
                        if (tess.getUTF8Text() == null || abbruch.getAsBoolean()) continue;
                        ResultIterator it = tess.getResultIterator();
                        if (it == null) continue;
                        try {
                            it.begin();
                            do {
                                String text = it.getUTF8Text(ZEILE);
                                if (text == null || text.trim().isEmpty()) continue;
                                Rect r = it.getBoundingRect(ZEILE);
                                if (r == null || r.isEmpty()) continue;
                                int mitte = ausschnitt.top + plan.anfang(r.centerY()) * option.inSampleSize;
                                r.set(plan.anfang(r.left), plan.anfang(r.top), plan.ende(r.right), plan.ende(r.bottom));
                                if (!plan.enthaelt(y, mitte)) continue;
                                zeichen += text.length();
                                if (++zeilen > MAX_ZEILEN || zeichen > MAX_TEXT) throw new IOException();
                                Blasen.Blase b = blasen.zuordnung(r.left, r.top, r.right, r.bottom);
                                JSObject zeile = new JSObject().put("text", text.trim())
                                    .put("bildhoehe", (double) h / w)
                                    .put("links", (double) r.left / bild.getWidth())
                                    .put("rechts", (double) r.right / bild.getWidth())
                                    .put("oben", (ausschnitt.top + r.top * option.inSampleSize) / (double) w)
                                    .put("hoehe", (double) r.height() / bild.getWidth())
                                    .put("unsicher", it.confidence(ZEILE) < 70);
                                // Alle vertikalen Koordinaten relativ zur ORIGINALBREITE.
                                // Dadurch bleiben überlappende Ausschnitte vergleichbar.
                                Blasen.Blase k = blasen.karte(r.centerY());
                                if (k != null) {
                                    zeile.put("karte", new JSObject()
                                        .put("oben", (ausschnitt.top + k.oben * plan.faktor) / (double) w)
                                        .put("unten", (ausschnitt.top + k.unten * plan.faktor) / (double) w)
                                        .put("taste", k.farbe.equals("taste")));
                                }
                                if (b != null) {
                                    zeile.put("blase", new JSObject()
                                        .put("links", (double) b.links / bild.getWidth())
                                        .put("rechts", (double) b.rechts / bild.getWidth())
                                        .put("oben", (ausschnitt.top + b.oben * plan.faktor) / (double) w)
                                        .put("unten", (ausschnitt.top + b.unten * plan.faktor) / (double) w)
                                        .put("obenOffen", b.oben == 0 && ausschnitt.top > 0)
                                        .put("untenOffen", b.unten == bild.getHeight() && ausschnitt.bottom < h)
                                        .put("innen", blasen.innenSchnitt(b, ausschnitt.top > 0, ausschnitt.bottom < h))
                                        .put("farbe", b.farbe).put("sicherheit", b.sicherheit));
                                }
                                seite.put(zeile);
                            } while (it.next(ZEILE));
                        } finally { it.delete(); }
                    } finally {
                        tess.clear();
                        if (eingang != null && eingang != bild) eingang.recycle();
                        bild.recycle();
                    }
                }
                if (seite.length() == 0) speicher.entferne(ids.set(ids.size() - 1, 0));
                else {
                    int doppelt = speicher.vergleiche(id,vergleich.digest());
                    if (doppelt > 0) ((JSObject) seite.opt(0)).put("wieBild",doppelt);
                }
                return seite;
            } finally { decoder.recycle(); }
        }
    }
}
