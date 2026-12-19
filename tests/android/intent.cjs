// Dieselbe Java-Methode wie im Plugin, mit nachgebildeten Android-Datentypen auf dem JDK.
'use strict';
const H = require('../hilfe.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ordner = H.tempOrdner('intent');
const plugin = fs.readFileSync(path.join(H.WURZEL, 'app/android/app/src/main/java/info/tagcheck/app/TagCheckPlugin.java'), 'utf8');
const methode = plugin.match(/private static String textAus\(Intent intent\) \{[\s\S]+?\n    \}/)[0];
fs.writeFileSync(path.join(ordner, 'Eingang.java'), `
import java.util.Objects;

class Eingang {
    record Uri(String wert) {
        String getScheme() { return wert.split(":")[0]; }
        public String toString() { return wert; }
    }
    record ClipData(Item inhalt) {
        record Item(String getText, Uri getUri) {}
        int getItemCount() { return 1; }
        Item getItemAt(int i) { return inhalt; }
    }
    static class Intent {
        static final String ACTION_VIEW="VIEW", ACTION_SEND="SEND", EXTRA_TEXT="Text", EXTRA_SUBJECT="Betreff";
        String aktion, text, betreff, typ;
        Uri daten;
        ClipData clip;
        Intent(String aktion) { this.aktion = aktion; }
        String getAction() { return aktion; }
        String getType() { return typ; }
        Uri getData() { return daten; }
        void setData(Uri neu) { daten = neu; }
        ClipData getClipData() { return clip; }
        void setClipData(ClipData neu) { clip = neu; }
        String getCharSequenceExtra(String key) { return text; }
        String getStringExtra(String key) { return betreff; }
        void removeExtra(String key) { if (key.equals(EXTRA_TEXT)) text=null; else betreff=null; }
    }
    ${methode.replaceAll('android.content.ClipData','ClipData')}
    static int n;
    static void pruefe(Intent i, String soll) {
        if (!Objects.equals(textAus(i), soll) || textAus(i) != null) throw new AssertionError(n);
        n++;
    }
    public static void main(String[] args) {
        String url="https://www.kleinanzeigen.de/s-anzeige/test/9999999999";
        Intent i=new Intent("SEND"); i.typ="text/plain"; i.text=url; pruefe(i,url);
        i.text=url; i.betreff="Artikel"; pruefe(i, "Artikel\\n"+url);
        i.clip=new ClipData(new ClipData.Item(null,new Uri(url))); pruefe(i,url);
        i.clip=new ClipData(new ClipData.Item(url,null)); pruefe(i,url);
        i.typ="image/png"; i.text="Bild"; pruefe(i,null);
        i=new Intent("VIEW"); i.daten=new Uri(url); pruefe(i,url);
        i.daten=new Uri("content://beispiel"); pruefe(i,null);
        i=new Intent("MAIN"); i.text=url; pruefe(i,null);
        pruefe(null,null);
        System.out.println(n + "/" + n + " bestanden");
    }
}
`);
execFileSync(process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java') : 'java',
  ['Eingang.java'], { cwd: ordner, stdio: 'inherit' });
