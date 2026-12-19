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

    // Nur geometrische Merkmale, keine OCR-Inhalte oder Bilddaten.
    static String layout(Blasen blasen, int l, int o, int r, int u, int oben, int unten, int h) {
        Blasen.Blase b = blasen.zuordnung(l, o - oben, r, u - oben);
        Blasen.Blase k = blasen.karte((o + u) / 2 - oben);
        String karte = k == null ? "- 0 0" : k.farbe + " " + (oben + k.oben) + " " + (oben + k.unten);
        String grenzen = h + " " + (b != null && oben > 0 && b.oben == 0) + " " +
            (b != null && unten < h && b.unten == unten-oben);
        return grenzen + " " + karte + " " + (b == null ? "-" : b.farbe + " " + b.sicherheit + " " + b.links + " " +
            (oben + b.oben) + " " + b.rechts + " " + (oben + b.unten) + " " +
            blasen.innenSchnitt(b, oben > 0, unten < h));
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
                String info = layout(blasen,l,o,r,u,oben,unten,h).replace(' ', '\t');
                ergebnis.add(w + "\t" + l + "\t" + o + "\t" + r + "\t" + u + "\t" + teile[4] + "\t" + info);
            }
        }
        Files.write(ort.resolve(name + (nativ ? ".gelesen" : ".erkannt")), ergebnis);
    }

    static void preisteile(Path ort, String name) throws IOException {
        BufferedImage bild = ImageIO.read(ort.resolve(name+".png").toFile());
        int w = bild.getWidth(), h = bild.getHeight();
        BildPlan plan = new BildPlan(w,h);
        List<String> ergebnis = new ArrayList<>();
        for (int y=0; y<h; y+=plan.schritt) {
            int oben = plan.oben(y), unten = plan.unten(y,h);
            Blasen blasen = new Blasen(w,unten-oben,(reihe,rgb) -> bild.getRGB(0,oben+reihe,w,1,rgb,0,w));
            for (String zeile : Files.readAllLines(ort.resolve(name+"-teil-"+y+".ocr"))) {
                String[] t = zeile.split("\t",5);
                int o = Integer.parseInt(t[1]), u = Integer.parseInt(t[3]);
                if (!plan.enthaelt(y,oben+plan.anfang((o+u)/2))) continue;
                int l = plan.anfang(Integer.parseInt(t[0])), r = plan.ende(Integer.parseInt(t[2]));
                Blasen.Blase b = blasen.zuordnung(l,plan.anfang(o),r,plan.ende(u));
                String rolle = name.equals("tag") ? "offen" : ergebnis.size()%2 == 0 ? "grau" : "gruen";
                if (b == null || !(b.sicherheit == 100 ? b.farbe : "offen").equals(rolle)) {
                    throw new AssertionError("Falsche Position: "+name);
                }
                ergebnis.add(t[4]);
            }
        }
        Files.write(ort.resolve(name+".zugeordnet"),ergebnis);
    }

    // Die Eingabeleiste schneidet die letzten Pixel einer grauen Blase
    // und ihres Avatars ab. Ein eckiges Zeichen darf nicht maskiert werden.
    static void eingaberand(int w, boolean kreis) {
        BufferedImage bild = new BufferedImage(w, w, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bild.createGraphics();
        g.scale(w / 1080., w / 1080.);
        g.setColor(new Color(0x0b0b0b));
        g.fillRect(0,0,1080,1080);
        g.setColor(new Color(0x202020));
        g.fillRect(0,0,1080,320);
        g.fillRoundRect(147,580,578,245,80,80);
        g.fillRoundRect(43,835,994,154,40,40);
        g.setColor(Color.GRAY);
        if (kreis) g.fillOval(20,718,106,106);
        else g.fillRect(20,718,106,106);
        g.setColor(new Color(0x0b0b0b));
        g.fillRect(0,808,1080,26);
        g.dispose();
        Blasen b = new Blasen(w,w,(y,rgb) -> bild.getRGB(0,y,w,1,rgb,0,w));
        if (b.karte(w/5) == null || b.karte(w*85/100) == null) throw new AssertionError("Feste Leisten");
        int[] masken = {0};
        b.avatare((l,o,r,u,f) -> {
            if (r >= w*.136 || u > w*.755 || o > w*.70) throw new AssertionError("Maske außerhalb des Avatars");
            masken[0]++;
        });
        if (masken[0] != (kreis ? 1 : 0)) throw new AssertionError("Avatar am Rand " + w + " " + kreis);
    }

    static void grenzen() {
        for (int w : new int[]{720,1080,1440}) {
            eingaberand(w,true);
            eingaberand(w,false);
        }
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

    // Identische Pixel vor und nach einer Vergrößerung. Die Solltexte werden
    // ausschließlich zum Vergleich nach der lokalen Texterkennung benutzt.
    static void preise(Path ort, String name, int w, boolean hell) throws IOException {
        String[] texte = {"Preis: 150 €", "Für 180 €?", "Größe: 296 €", "Übermorgen?", "Öl & Zubehör.", "Straße, Tür 4."};
        int h = w * 4 / 3;
        BufferedImage bild = new BufferedImage(w,h,BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bild.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setColor(hell ? Color.WHITE : new Color(0x0b0b0b));
        g.fillRect(0,0,w,h);
        for (int i=0; i<texte.length; i++) {
            boolean rechts = i % 2 == 1;
            int y = i*h/6 + w/22;
            int x = rechts ? w*45/100 : w*13/100;
            g.setColor(rechts ? new Color(0xb9e545) : hell ? new Color(0xe7e7e7) : new Color(0x202020));
            g.fillRoundRect(x,y,w*53/100,w/8,w/15,w/15);
            g.setColor(rechts ? new Color(0x224608) : hell ? Color.BLACK : Color.WHITE);
            g.setFont(new Font("SansSerif",Font.PLAIN,(int)Math.round(w/27.0)));
            g.drawString(texte[i],x+w/36,y+w/13);
        }
        g.dispose();
        ImageIO.write(bild,"png",ort.resolve(name+".png").toFile());
        if (w <= 360) for (int faktor : new int[]{2,3}) {
            BufferedImage gross = new BufferedImage(w*faktor,h*faktor,BufferedImage.TYPE_INT_RGB);
            g = gross.createGraphics();
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(bild,0,0,w*faktor,h*faktor,null);
            g.dispose();
            ImageIO.write(gross,"png",ort.resolve(name+faktor+".png").toFile());
            BildPlan plan = new BildPlan(w,h);
            if (faktor == plan.ocrSkala) {
                for (int y=0; y<h; y+=plan.schritt) {
                    int oben = plan.oben(y), unten = plan.unten(y,h);
                    BufferedImage teil = gross.getSubimage(0, oben*faktor, gross.getWidth(), (unten-oben)*faktor);
                    ImageIO.write(teil,"png",ort.resolve(name+"-teil-"+y+".png").toFile());
                }
            }
            for (int y=0;y<gross.getHeight();y++) for (int x=0;x<gross.getWidth();x++) {
                int rgb = gross.getRGB(x,y);
                int grau = ((rgb >> 16 & 255) + 2*(rgb >> 8 & 255) + (rgb & 255))/4;
                gross.setRGB(x,y,grau > 132 ? Color.WHITE.getRGB() : Color.BLACK.getRGB());
            }
            ImageIO.write(gross,"png",ort.resolve(name+faktor+"sw.png").toFile());
        }
        Files.write(ort.resolve(name+".texte"),List.of(texte));
    }

    // Geometrie wie im Dunkeldesign, ausschließlich künstliche Inhalte.
    static void zahlung(Path ort, boolean antwort) throws IOException {
        BufferedImage bild = new BufferedImage(1080, 980, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bild.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(new Color(0x0b0b0b));
        g.fillRect(0,0,1080,980);
        g.setFont(new Font("SansSerif",Font.PLAIN,34));
        g.setColor(new Color(0x202020));
        g.fillRoundRect(147,260,578,110,60,60);
        g.setColor(Color.WHITE);
        if (antwort) {
            // Der Rest der Systemkarte liegt außerhalb des Bildes.
            g.drawString("Mi. 02.06.2027 · Automatische Nachricht",375,145);
        }
        g.drawString(antwort ? "Ist nicht eingerichtet." : "Kein PayPal.",182,328);
        g.setColor(new Color(0xb9e545));
        g.fillRoundRect(480,530,578,110,60,60);
        g.setColor(Color.BLACK);
        g.drawString(antwort ? "Ich überweise nicht." : "Geht die Kauffunktion?",516,598);
        g.dispose();
        ImageIO.write(bild,"png",ort.resolve(antwort ? "antwort.png" : "vorschlag.png").toFile());
    }

    static void karten(Path ort, boolean hell) throws IOException {
        BufferedImage bild = new BufferedImage(1080, 1700, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bild.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(hell ? Color.WHITE : new Color(0x0b0b0b));
        g.fillRect(0,0,1080,1700);
        g.setFont(new Font("SansSerif",Font.PLAIN,34));
        Color grund = new Color(hell ? 0xe7e7e7 : 0x202020);
        Color text = hell ? Color.BLACK : Color.WHITE;
        g.setColor(grund);
        g.fillRoundRect(147,50,550,110,60,60);
        g.fillRoundRect(40,220,1000,200,40,40);
        g.fillRoundRect(24,480,1032,454,50,50);
        g.fillRoundRect(24,980,1032,348,50,50);
        g.setColor(text);
        g.drawString("Bitte nur Abholung.",182,118);
        g.drawString("Danke für deine Bewertung.",86,294);
        g.drawString("Wir haben deine Bewertung für Test gespeichert.",86,367);
        String[] inhalt = {"Bezahlung angefragt", "18,50 €", "Betrag 15,00 €", "Käuferschutz 1,00 €",
            "Versand 2,50 €", "Dieses Angebot läuft nach 48 Stunden ab."};
        for (int i=0;i<inhalt.length;i++) g.drawString(inhalt[i],70,548+i*64);
        g.drawString("Anfrage abgelehnt",75,1050);
        g.drawString("Der Verkäufer hat deinen Preisvorschlag abgelehnt.",75,1123);
        g.setColor(new Color(0xb9e545));
        g.fillRoundRect(62,1180,956,100,80,80);
        g.fillRoundRect(480,1390,578,284,60,60);
        g.setColor(Color.BLACK);
        g.drawString("Neuen Preis vorschlagen",321,1243);
        g.drawString("Alles klar.",518,1460);
        g.drawString("Danke!",518,1600);
        g.dispose();
        ImageIO.write(bild,"png",ort.resolve(hell ? "kartenhell.png" : "karten.png").toFile());
    }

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
                if (werte.length == 5) {
                    int r = Integer.parseInt(werte[2]), hoehe = Integer.parseInt(werte[3]);
                    System.out.println(Integer.parseInt(werte[4]) + " " +
                        layout(b,x,mitte-hoehe,r,mitte+hoehe,oben,unten,h));
                    continue;
                }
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
            karten(ort,false);
            karten(ort,true);
            zahlung(ort,false);
            zahlung(ort,true);
            preise(ort,"preis",270,false);
            preise(ort,"tag",270,true);
            preise(ort,"mittel",360,false);
            preise(ort,"normal",1080,false);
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
            for (String name : List.of("preis", "tag", "mittel")) preisteile(ort,name);
            for (String name : List.of("dunkel", "hell", "verlauf", "hinweis", "karten", "kartenhell", "vorschlag", "antwort")) untersuche(ort, name, true);
        }
    }
}
