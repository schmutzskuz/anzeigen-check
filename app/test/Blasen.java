package info.tagcheck.app;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Zusammenhängende Farbflächen auf einem verkleinerten Raster, unabhängig von Android. */
final class Blasen {
    interface Zeilen {
        void lesen(int y, int[] rgb);
    }

    static final class Blase {
        final int links, oben, rechts, unten, sicherheit;
        final String farbe;

        Blase(int l, int o, int r, int u, String f, int s) {
            links = l; oben = o; rechts = r; unten = u; farbe = f; sicherheit = s;
        }
    }

    interface Maske {
        void fuellen(int l, int o, int r, int u, int farbe);
    }

    private final Zeilen pixel;
    private final List<Blase> flaechen = new ArrayList<>();
    // Breite Karten und Tasten liefern nur Layoutindizien, niemals eine Rolle.
    private final List<Blase> karten = new ArrayList<>();
    private final int breite, hoehe, schritt, spalten, reihen;

    Blasen(int w, int h, Zeilen bild) {
        pixel = bild;
        breite = w;
        hoehe = h;
        schritt = (w + 359) / 360;
        spalten = (w + schritt - 1) / schritt;
        reihen = (h + schritt - 1) / schritt;
        int[] rgb = new int[w];
        // Den Hintergrund an beiden Außenrändern schätzen. Median dämpft einzelne
        // Bedienelemente, Scrollbalken oder angeschnittene Blasen am Rand.
        int[] rand = new int[64];
        for (int i = 0; i < 32; i++) {
            bild.lesen((2 * i + 1) * h / 64, rgb);
            rand[2 * i] = grau(rgb[w / 100]);
            rand[2 * i + 1] = grau(rgb[w - 1 - w / 100]);
        }
        Arrays.sort(rand);
        int grund = rand[32];
        byte[] raster = new byte[spalten * reihen];
        for (int y = 0; y < reihen; y++) {
            bild.lesen(y * schritt, rgb);
            for (int x = 0; x < spalten; x++) raster[y * spalten + x] = farbe(rgb[x * schritt], grund);
        }
        int[] stapel = new int[raster.length];
        for (int pos = 0; pos < raster.length; pos++) {
            if (raster[pos] != 0) flaeche(raster, stapel, pos, grund);
        }
    }

    private static int grau(int rgb) {
        return ((rgb >> 16 & 255) + (rgb >> 8 & 255) * 2 + (rgb & 255)) / 4;
    }

    private static byte farbe(int rgb, int grund) {
        int r = rgb >> 16 & 255, g = rgb >> 8 & 255, b = rgb & 255;
        if (g >= 145 && g - r >= 12 && g - b >= 65 && r - b >= 18) return 1;
        if (Math.max(r, Math.max(g, b)) - Math.min(r, Math.min(g, b)) > 20) return 0;
        int hell = grau(rgb);
        if (grund <= 55 && hell - grund >= 10 && hell - grund <= 72 && hell <= 95) return 2;
        if (grund >= 190 && hell >= 155 && Math.abs(hell - grund) >= 9) return 3;
        return 0;
    }

    private static int besuche(byte[] raster, int[] stapel, int ende, int pos, byte typ) {
        if (raster[pos] == typ) {
            raster[pos] = 0;
            stapel[ende++] = pos;
        }
        return ende;
    }

    private void flaeche(byte[] raster, int[] stapel, int start, int grund) {
        byte typ = raster[start];
        int l = spalten, r = 0, o = reihen, u = 0;
        int ende = besuche(raster, stapel, 0, start, typ);
        for (int i = 0; i < ende; i++) {
            int p = stapel[i], x = p % spalten, y = p / spalten;
            l = Math.min(l, x); r = Math.max(r, x + 1);
            o = Math.min(o, y); u = Math.max(u, y + 1);
            if (x > 0) ende = besuche(raster, stapel, ende, p - 1, typ);
            if (x + 1 < spalten) ende = besuche(raster, stapel, ende, p + 1, typ);
            if (y > 0) ende = besuche(raster, stapel, ende, p - spalten, typ);
            if (y + 1 < reihen) ende = besuche(raster, stapel, ende, p + spalten, typ);
        }
        double x = (double) l / spalten, rechts = (double) r / spalten;
        double anteil = (double) ende / ((r - l) * (u - o));
        if (rechts - x > .85 && x <= .085 && rechts >= .915 && u - o >= .04 * spalten && anteil >= .30) {
            if (karten.size() < 128) karten.add(new Blase(l * schritt, o * schritt,
                Math.min(breite, r * schritt), Math.min(hoehe, u * schritt), typ == 1 ? "taste" : "karte", 0));
            return;
        }
        if (rechts - x < .09 || rechts - x > .85 || u - o < .04 * spalten || anteil < .44) return;
        // Für das belegte Dunkeldesign zählen Farbklasse, Verankerung, Füllgrad
        // und vollständige Kanten. Position allein reicht ausdrücklich nicht.
        boolean anker = typ == 1 ? rechts >= .91 && x >= .18 : x >= .025 && x <= .23 && rechts <= .82;
        int punkte = (grund <= 55 && typ != 3 ? 35 : 0) + (anker ? 35 : 0)
            + (anteil >= .58 ? 15 : 0) + (l > 0 && r < spalten && o > 0 && u < reihen ? 15 : 0);
        if (flaechen.size() < 512) flaechen.add(new Blase(l * schritt, o * schritt,
            Math.min(breite, r * schritt), Math.min(hoehe, u * schritt),
            typ == 1 ? "gruen" : typ == 2 ? "grau" : "hell", punkte));
    }

    // Nur ein heller grauer Kreis neben dem unteren Rand einer linken Blase.
    // Auf dem Ring mindestens 10 passende Stichproben, außerhalb dunkler Grund.
    void avatare(Maske maske) {
        int[] rgb = new int[breite];
        for (Blase b : flaechen) {
            if (!b.farbe.equals("grau") || b.links < breite * .115 || b.links > breite * .17) continue;
            int radius = (int) Math.round(breite * .049);
            int x = b.links / 2, y = b.unten - radius;
            if (y < radius || b.unten >= hoehe || x <= radius) continue;
            // Bei einem Anschnitt an der Eingabeleiste endet die Blase
            // etwas oberhalb des eigentlichen Kreisendes. Nur denselben
            // strengen Ringtest versetzt wiederholen, keine Buchstaben löschen.
            for (int delta = 0; delta <= radius/3; delta += Math.max(1,radius/8)) {
                y = b.unten - radius + delta;
                if (y + radius >= hoehe) break;
                pixel.lesen(y, rgb);
                int grund = rgb[0];
                if (grau(grund) > 55) continue;
                int treffer = 0;
                for (int i = 0; i < 12; i++) {
                    double winkel = Math.PI * i / 6;
                    int dx = (int) Math.round(.78 * radius * Math.cos(winkel));
                    int dy = (int) Math.round(.78 * radius * Math.sin(winkel));
                    pixel.lesen(y + dy, rgb);
                    int p = rgb[x + dx];
                    int hell = grau(p);
                    if (hell >= 80 && hell <= 175 && Math.abs((p & 255) - (p >> 16 & 255)) < 22) treffer++;
                }
                if (treffer < 10) continue;
                int ecke = (int) (.88 * radius);
                pixel.lesen(y - ecke, rgb);
                if (grau(rgb[x - ecke]) > 55 || grau(rgb[x + ecke]) > 55) continue;
                pixel.lesen(y + ecke, rgb);
                if (grau(rgb[x - ecke]) > 55 || grau(rgb[x + ecke]) > 55) continue;
                // Auch neben dem Ring prüfen. Bei einem angeschnittenen
                // Rechteck können alle vier Ecken im Hintergrund liegen.
                int seitlich = (int) Math.round(.91 * radius);
                pixel.lesen(y - (int) Math.round(.65 * radius), rgb);
                if (grau(rgb[x - seitlich]) > 55 || grau(rgb[x + seitlich]) > 55) continue;
                maske.fuellen(x - radius, y - radius, x + radius, b.unten, grund);
                break;
            }
        }
    }

    Blase karte(int mitte) {
        Blase fund = null;
        for (Blase k : karten) {
            if (k.oben <= mitte && mitte < k.unten) {
                if (k.farbe.equals("taste")) return k;
                fund = k;
            }
        }
        return fund;
    }

    boolean innenSchnitt(Blase b, boolean davor, boolean danach) {
        return b != null && b.sicherheit == 85 &&
            ((davor && b.oben == 0) || (danach && b.unten == hoehe));
    }

    Blase zuordnung(int l, int o, int r, int u) {
        if (r <= l || u <= o) return null;
        Blase fund = null;
        for (Blase b : flaechen) {
            int dx = Math.min(r, b.rechts) - Math.max(l, b.links);
            int dy = Math.min(u, b.unten) - Math.max(o, b.oben);
            if (dx < .66 * (r - l) || dy < .72 * (u - o)) continue;
            if (fund != null) return null;
            fund = b;
        }
        return fund;
    }
}
