package info.tagcheck.app;

import java.io.IOException;

public final class BildPlanTest {
    private static int anzahl;
    private static void pruefe(boolean wert) {
        if (!wert) throw new AssertionError("Prüfung " + (anzahl + 1));
        anzahl++;
    }

    public static void main(String[] args) throws IOException {
        for (int[] paar : new int[][]{{1080, 2048}, {1440, 60000}, {2880, 42000}, {8192, 10240}, {320, 100000}, {270, 360}, {360, 1920}, {360, 1921}}) {
            int w = paar[0], h = paar[1];
            BildPlan plan = new BildPlan(w, h);
            pruefe(w * plan.ocrSkala <= 1440 * plan.faktor);
            pruefe(plan.ocrSkala == (w == 270 || h == 1920 ? 3 : 1));
            int ende = 0;
            boolean begrenzt = true, eindeutig = true;
            for (int y = 0; y < h; y += plan.schritt) {
                int oben = plan.oben(y), unten = plan.unten(y, h);
                begrenzt &= oben >= 0 && oben <= ende && unten <= h && (unten - oben) * plan.ocrSkala <= 1824 * plan.faktor;
                eindeutig &= plan.enthaelt(y, y) && !plan.enthaelt(y, y - 1) &&
                    plan.enthaelt(y, y + plan.schritt - 1) && !plan.enthaelt(y, y + plan.schritt);
                ende = unten;
            }
            pruefe(begrenzt && ende == h);
            pruefe(eindeutig);
        }
        BildPlan klein = new BildPlan(360,1500);
        pruefe(klein.anfang(94) == 31 && klein.ende(155) == 52);
        pruefe(klein.anfang(45) == 15 && klein.ende(45) == 15);
        pruefe(klein.oben(384) + klein.anfang(336) == 384 && klein.enthaelt(384,384));
        pruefe(!klein.enthaelt(0,384));
        pruefe(new BildPlan(269,500).ocrSkala == 1 && new BildPlan(361,500).ocrSkala == 1);
        for (int[] paar : new int[][]{{0, 0}, {-1, 200}, {80, 2}, {1200, 100001}, {Integer.MAX_VALUE, 512}, {16384, 100000}}) {
            try { new BildPlan(paar[0], paar[1]); throw new AssertionError(); }
            catch (IOException erwartet) { anzahl++; }
        }
        for (long bytes : new long[]{0, 67108865, Long.MAX_VALUE}) {
            try { BildPlan.pruefeDatei(bytes); throw new AssertionError(); }
            catch (IOException erwartet) { anzahl++; }
        }
        BildPlan.pruefeDatei(-1);
        BildPlan.pruefeDatei(67108864);
        System.out.println(anzahl + " / " + anzahl + " bestanden");
    }
}
