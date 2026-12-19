package info.tagcheck.app;

import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.file.*;
import java.util.ArrayList;
import java.util.List;
import javax.imageio.ImageIO;

/** Erzeugt nur künstliche Chats. Nutzt dieselbe Pixelanalyse und Kachelplanung wie Android. */
public final class ChatBildTest {
    private static final String[][] TEXTE = {
        {"Ist das noch da?"}, {"Ja, gerne."}, {"Abholung passt gut.", "Wann hast du Zeit?", "Ich bin flexibel."},
        {"Morgen um drei."}, {"Prima!"}, {"Bis morgen."}
    };
    private static final boolean[] ICH = {false, true, true, false, false, true};

    private static Path datei(Path ort, String name) {
        return ort.resolve(name + (name.equals("komprimiert") ? ".jpg" : ".png"));
    }

    static void rendern(Path ort, String name, int w, int anzahl, boolean hell, double schrift) throws IOException {
        double skala = w / 360.0;
        int h = (int) Math.ceil(skala * (142 + 78 * anzahl + 44 * ((anzahl + 3) / 6)));
        BufferedImage bild = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bild.createGraphics();
        g.scale(skala, skala);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(hell ? Color.WHITE : new Color(0x0b0b0b));
        g.fillRect(0, 0, 360, h);
        g.setColor(hell ? Color.BLACK : Color.WHITE);
        g.setFont(new Font("SansSerif", Font.PLAIN, 15));
        g.drawString("Kleinanzeigen", 17, 26);
        g.drawString("Privater Anbieter", 17, 52);
        g.drawString("Aktiv seit 2022", 17, 78);
        g.drawString("Automatische Nachricht", 138, 106);
        int y = 122;
        List<String> boxen = new ArrayList<>();
        for (int i = 0; i < anzahl; i++) {
            boolean ich = ICH[i % 6];
            String[] zeilen = TEXTE[i % 6];
            g.setFont(new Font("SansSerif", Font.PLAIN, (int) schrift));
            FontMetrics m = g.getFontMetrics();
            int breite = 58;
            for (String zeile : zeilen) breite = Math.max(breite, m.stringWidth(zeile) + 26);
            int x = ich ? 352 - breite : (i % 3 == 0 ? 48 : 25);
            int hoehe = 42 + (zeilen.length - 1) * 22;
            if (!ich && i % 3 == 0) {
                g.setColor(Color.GRAY);
                g.fillOval(4, y + 6, 32, 32);
            }
            int farbe = ich ? (i % 2 == 0 ? 0xb9e545 : 0xb2e849) : hell ? 0xe7e7e7 : i % 2 == 0 ? 0x202020 : 0x272729;
            g.setColor(new Color(farbe));
            g.fillRoundRect(x, y, breite, hoehe, 21, 21);
            g.setColor(ich || hell ? Color.BLACK : Color.WHITE);
            int mitte = y + 21;
            for (String zeile : zeilen) {
                g.drawString(zeile, x + 13, mitte + 5);
                boxen.add((x + 13) + "\t" + (mitte - 9) + "\t" + (x + 13 + m.stringWidth(zeile)) + "\t" + (mitte + 6) + "\t" + zeile);
                mitte += 22;
            }
            g.setColor(hell ? Color.DARK_GRAY : Color.WHITE);
            g.setFont(new Font("SansSerif", Font.PLAIN, 12));
            g.drawString("14:05", ich ? 312 : x, y + hoehe + 18);
            y += hoehe + 36;
        }
        g.dispose();
        ImageIO.write(bild, name.equals("komprimiert") ? "jpg" : "png", datei(ort, name).toFile());
        Files.write(ort.resolve(name + ".soll"), boxen);
    }

    static void untersuche(Path ort, String name, boolean nativ) throws IOException {
        BufferedImage bild = ImageIO.read(datei(ort, name).toFile());
        int w = bild.getWidth(), h = bild.getHeight();
        BildPlan plan = new BildPlan(w, h);
        List<String> zeilen = Files.readAllLines(ort.resolve(name + (nativ ? ".ocr" : ".soll")));
        double faktor = nativ ? 1 : w / 360.0;
        List<String> ergebnis = new ArrayList<>();
        for (int y = 0; y < h; y += plan.schritt) {
            int oben = plan.oben(y), unten = plan.unten(y, h);
            Blasen blasen = new Blasen(w, unten - oben, (reihe, rgb) -> bild.getRGB(0, oben + reihe, w, 1, rgb, 0, w));
            for (String zeile : zeilen) {
                String[] teile = zeile.split("\t", 5);
                int l = (int) (Integer.parseInt(teile[0]) * faktor), o = (int) (Integer.parseInt(teile[1]) * faktor);
                int r = (int) (Integer.parseInt(teile[2]) * faktor), u = (int) (Integer.parseInt(teile[3]) * faktor);
                if (!plan.enthaelt(y, (o + u) / 2)) continue;
                Blasen.Blase b = blasen.zuordnung(l, o - oben, r, u - oben);
                String info = b == null ? "-" : b.farbe + "\t" + b.sicherheit + "\t" + b.links + "\t" +
                    (oben + b.oben) + "\t" + b.rechts + "\t" + (oben + b.unten);
                ergebnis.add(w + "\t" + l + "\t" + o + "\t" + r + "\t" + u + "\t" + teile[4] + "\t" + info);
            }
        }
        Files.write(ort.resolve(name + (nativ ? ".gelesen" : ".erkannt")), ergebnis);
    }

    static void grenzen() {
        // Echte Farbflächen, aber keine belastbare Zuordnung – auch bei gut lesbarem Text.
        BufferedImage bild = new BufferedImage(360, 360, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bild.createGraphics();
        g.setColor(new Color(0xb9e545));
        g.fillRoundRect(180, -10, 170, 72, 12, 12);
        g.fillRoundRect(40, 100, 170, 72, 12, 12);
        g.setColor(new Color(0x212121));
        g.fillRoundRect(12, 210, 336, 50, 12, 12);
        g.dispose();
        Blasen blasen = new Blasen(360, 360, (y, rgb) -> bild.getRGB(0,y,360,1,rgb,0,360));
        Blasen.Blase rand = blasen.zuordnung(200,20,310,45);
        Blasen.Blase falsch = blasen.zuordnung(50,120,190,144);
        if (rand == null || rand.sicherheit == 100) throw new AssertionError("Anschnitt");
        if (falsch == null || falsch.sicherheit == 100) throw new AssertionError("Grün links");
        if (blasen.zuordnung(20,220,210,240) != null) throw new AssertionError("Breite Profilkarte");
        if (blasen.zuordnung(20,106,320,126) != null) throw new AssertionError("Zu wenig Überdeckung");
    }

    // Geometrie wie im Dunkeldesign, ausschließlich künstliche Inhalte.
    static void hinweis(Path ort) throws IOException {
        BufferedImage bild = new BufferedImage(1080, 800, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bild.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(new Color(0x0b0b0b));
        g.fillRect(0,0,1080,800);
        g.setColor(new Color(0x202020));
        g.fillRoundRect(147,80,578,570,80,80);
        g.fillRect(147,600,90,50);
        g.setColor(Color.WHITE);
        g.setFont(new Font("SansSerif",Font.BOLD,34));
        g.drawString("Vorsicht bei Bildschirmfotos",178,148);
        g.setFont(new Font("SansSerif",Font.PLAIN,34));
        String[] zeilen = {"Betrüger erfragen private Daten.", "Gib keine Angaben im Chat", "weiter. Mehr erfahren"};
        for (int i=0; i<zeilen.length; i++) g.drawString(zeilen[i],178,222+i*42);
        g.setColor(new Color(0xdaef9c));
        g.setStroke(new BasicStroke(6));
        g.drawRoundRect(180,405,510,78,78,78);
        g.drawString("Bild anzeigen",317,456);
        g.setColor(Color.WHITE);
        g.drawString("Das passt gut.",178,610);
        g.setColor(Color.GRAY);
        g.fillOval(21,545,105,105);
        g.setColor(Color.WHITE);
        g.drawString("A",61,610);
        g.dispose();
        Blasen b = new Blasen(1080,800,(y,rgb) -> bild.getRGB(0,y,1080,1,rgb,0,1080));
        b.avatare((l,o,r,u,f) -> {
            if (r >= 147 || l > 61 || o > 580 || u < 610) throw new AssertionError("Avatargrenze");
            Graphics2D maske = bild.createGraphics();
            maske.setColor(new Color(f));
            maske.fillRect(l,o,r-l,u-o);
            maske.dispose();
        });
        if (bild.getRGB(71,590) != bild.getRGB(0,0)) throw new AssertionError("Avatar blieb sichtbar");
        ImageIO.write(bild,"png",ort.resolve("hinweis.png").toFile());
    }

    // Optionale lokale Sichtprobe. Nur Rechtecke einlesen und Summen ausgeben.
    static void stichprobe(Path datei) throws IOException {
        ImageIO.setUseCache(false);
        BufferedImage bild = ImageIO.read(datei.toFile());
        int w = bild.getWidth(), h = bild.getHeight();
        BildPlan plan = new BildPlan(w,h);
        List<String> rechtecke = new BufferedReader(new InputStreamReader(System.in)).lines().toList();
        int grau = 0, gruen = 0, offen = 0;
        int[] avatare = {0};
        for (int y=0; y<h; y+=plan.schritt) {
            int oben = plan.oben(y), unten = plan.unten(y,h);
            Blasen b = new Blasen(w,unten-oben,(reihe,rgb) -> bild.getRGB(0,oben+reihe,w,1,rgb,0,w));
            final int start = y;
            b.avatare((l,o,r,u,f) -> {
                if (plan.enthaelt(start,oben+(o+u)/2)) avatare[0]++;
            });
            for (String zeile : rechtecke) {
                if (zeile.isBlank()) continue;
                String[] werte = zeile.trim().split(" ");
                int x = Integer.parseInt(werte[0]), mitte = Integer.parseInt(werte[1]);
                if (!plan.enthaelt(y,mitte)) continue;
                Blasen.Blase fund = b.zuordnung(x,mitte-oben-12,x+100,mitte-oben+12);
                if (fund == null || fund.sicherheit < 100) offen++;
                else if (fund.farbe.equals("grau")) grau++;
                else if (fund.farbe.equals("gruen")) gruen++;
            }
        }
        System.out.printf("Grau %d, gruen %d, offen %d, Avatare %d%n",grau,gruen,offen,avatare[0]);
    }

    public static void main(String[] args) throws IOException {
        Path ort = Path.of(args[0]);
        if (args.length == 2 && args[1].equals("geometrie")) { stichprobe(ort); return; }
        if (args.length == 1) {
            hinweis(ort);
            grenzen();
            rendern(ort, "komprimiert", 270, 18, false, 14);
            rendern(ort, "dunkel", 720, 6, false, 16);
            rendern(ort, "hell", 720, 6, true, 16);
            rendern(ort, "klein", 360, 12, false, 14);
            rendern(ort, "verlauf", 480, 30, false, 16);
            rendern(ort, "lang", 1080, 30, false, 18);
            rendern(ort, "breit", 1440, 18, false, 15);
            for (String name : List.of("dunkel","hell","klein","lang","breit","komprimiert","verlauf")) untersuche(ort, name, false);
        } else {
            for (String name : List.of("dunkel", "hell", "verlauf", "hinweis")) untersuche(ort, name, true);
        }
    }
}
