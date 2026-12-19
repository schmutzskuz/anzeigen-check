package info.tagcheck.app;

import java.io.IOException;

/** Größenkontrolle vor der Pixeldarstellung, auch bei unbekannter Dateigröße. */
final class BildPlan {
    final int faktor, schritt, rand;

    static void pruefeDatei(long bytes) throws IOException {
        if (bytes == 0 || bytes > 64L * 1024 * 1024) throw new IOException();
    }

    BildPlan(int breite, int hoehe) throws IOException {
        if (breite < 80 || hoehe < 40 || breite > 16384 || hoehe > 100000
                || (long) breite * hoehe > 160000000) throw new IOException();
        int n = 1;
        while (breite > 1440 * n) n *= 2;
        faktor = n;
        schritt = 1536 * faktor;
        rand = 144 * faktor;
    }

    int oben(int y) { return Math.max(0, y - rand); }
    int unten(int y, int hoehe) { return Math.min(hoehe, y + schritt + rand); }
    boolean enthaelt(int y, int mitte) { return mitte >= y && mitte < y + schritt; }
}
