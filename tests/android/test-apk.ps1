# Windows-Prüfung ohne Gerätezugriff. Beide Test-APKs müssen lokal vorliegen.
param([Parameter(Mandatory)][string]$Apk)
$ErrorActionPreference = 'Stop'
$wurzel = node -p "require(process.argv[1]).WURZEL" (Join-Path $PSScriptRoot '../hilfe.cjs')
if ($LASTEXITCODE -ne 0) { throw 'Projekt nicht gefunden' }
$alt = Join-Path $wurzel 'dist/tagcheck-test-2.0.0-m28a-debug.apk'
$bt = Join-Path $env:ANDROID_HOME 'build-tools/36.0.0'
$script:anzahl = 0
function Test-TagCheckNachweis([bool]$ok, [string]$name) {
    if (!$ok) { throw "Fehler bei $name" }
    $script:anzahl++
}
function Get-TagCheckZertifikat([string]$pfad) {
    $signatur = & "$bt/apksigner.bat" verify --print-certs $pfad
    Test-TagCheckNachweis ($LASTEXITCODE -eq 0 -and !!($signatur -match 'CN=Android Debug')) 'Debug-Signatur'
    $zeilen = @($signatur -match '^Signer #\d+ certificate SHA-256 digest: [0-9a-f]{64}$')
    Test-TagCheckNachweis ($zeilen.Count -eq 1) 'Genau ein Signaturzertifikat'
    return ($zeilen[0] -split ': ')[-1]
}
Test-TagCheckNachweis ((Get-FileHash $alt).Hash -eq '22C083A691A8CA80C4E7BF7E327803D136318B6EBBDE8F83E78FD18582711A78') 'Bisherige Test-APK'
# Einmaliger, freigegebener Zertifikatswechsel. Code 25 erfordert eine Neuinstallation.
# Nur das vorhandene Windows-Debugzertifikat akzeptieren, keinen beliebigen Debug-Schlüssel.
$bisher = Get-TagCheckZertifikat $alt
$aktuell = Get-TagCheckZertifikat $Apk
Test-TagCheckNachweis ($bisher -eq 'd04ccbe67934158f5d394dfca068f0aeeda30cf6951727eb5d21104de518d6e3') 'Zertifikat Code 24'
Test-TagCheckNachweis ($aktuell -eq 'f8cd6f407dfce556a464d9b187d6f22c432245dcd37d2e89d013706c51bedbac') 'Zertifikat Code 25'
foreach ($pfad in $alt, $Apk) {
    $daten = & "$bt/aapt.exe" dump badging $pfad
    $code = if ($pfad -eq $alt) {24} else {25}
    $version = if ($pfad -eq $alt) {'2.0.0'} else {'2.0.1'}
    Test-TagCheckNachweis (!!($daten -match "^package: name='info\.tagcheck\.app\.test' versionCode='$code' versionName='$([regex]::Escape($version))'")) 'ID und Version'
    Test-TagCheckNachweis (!!($daten -match "^launchable-activity: .*label='TagCheck Test'")) 'Name'
    Test-TagCheckNachweis (!!($daten -match '^application-debuggable')) 'Debug'
    Test-TagCheckNachweis (@($daten -match '^uses-permission' -notmatch "name='(android\.permission\.INTERNET|info\.tagcheck\.app\.test\.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION)'").Count -eq 0) 'Keine Zusatzrechte'
}
$manifest = (& "$bt/aapt.exe" dump xmltree $Apk AndroidManifest.xml) -join ' '
Test-TagCheckNachweis ($manifest -notmatch 'testOnly|sharedUserId|taskAffinity|android:process' -and $manifest -match 'allowBackup.*?0x0') 'Isolierung'
foreach ($wert in 'info.tagcheck.app.test.fileprovider','info.tagcheck.app.test.androidx-startup','android.intent.action.VIEW','android.intent.action.SEND_MULTIPLE','image/*','text/plain') {
    Test-TagCheckNachweis ($manifest.Contains($wert)) $wert
}
& "$bt/zipalign.exe" -c -P 16 4 $Apk
Test-TagCheckNachweis ($LASTEXITCODE -eq 0) 'ZIP-Ausrichtung'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archiv = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Apk))
$sha = [Security.Cryptography.SHA256]::Create()
try {
    function Get-TestEintrag([string]$name) {
        $reader = [IO.StreamReader]::new($archiv.GetEntry($name).Open())
        try { $reader.ReadToEnd() } finally { $reader.Dispose() }
    }
    function Get-TestHash([string]$name) {
        $strom = $archiv.GetEntry($name).Open()
        try { [BitConverter]::ToString($sha.ComputeHash($strom)).Replace('-','') } finally { $strom.Dispose() }
    }
    foreach ($abi in 'arm64-v8a','armeabi-v7a','x86','x86_64') {
        foreach ($lib in 'libtesseract','libleptonica','libjpeg','libpngx') {
            Test-TagCheckNachweis ($archiv.GetEntry("lib/$abi/$lib.so").Length -gt 1000) "$abi $lib"
        }
    }
    Test-TagCheckNachweis ((Get-TestHash 'assets/tessdata/deu.traineddata') -eq '19D219BBB6672C869D20A9636C6816A81EB9A71796CB93EBE0CB1530E2CDB22D') 'Deutsch'
    Test-TagCheckNachweis ((Get-TestHash 'assets/tessdata/eng.traineddata') -eq '7D4322BD2A7749724879683FC3912CB542F19906C83BCC1A52132556427170B2') 'Englisch'
    foreach ($datei in 'chatbilder.css','schutz.js','bildstatus.js','bildstatus.css') {
        Test-TagCheckNachweis ((Get-TestHash "assets/public/$datei") -eq (Get-FileHash (Join-Path $wurzel "app/test/$datei")).Hash) $datei
    }
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/chatbilder.js').Contains('ocrZahlung')) 'Systemkarten'
    $html = Get-TestEintrag 'assets/public/index.html'
    $start = Get-TestEintrag 'assets/public/app.js'
    $stand = Get-TestEintrag 'assets/public/teststand.js'
    $bilder = Get-TestEintrag 'assets/public/chatbilder.js'
    $quelle = [IO.File]::ReadAllText((Join-Path $wurzel 'app/test/chatbilder.js')).Replace("`r",'')
    Test-TagCheckNachweis ($bilder -ceq ($quelle + "`nAnzeigenCheck.chatbilder.stand = $code;`n")) 'Bildimport und Buildkennung'
    Test-TagCheckNachweis ($html.Contains("data-test-web=`"$code`"") -and $start.Contains("AnzeigenCheck.testWeb = $code;")) 'HTML und Startskript'
    Test-TagCheckNachweis ($html.Contains("teststand.js?test=$code") -and $start.Contains('importChat?.start()')) 'Diagnose beim Start'
    Test-TagCheckNachweis ($stand.Contains('getInfo()') -and $stand.Contains('info?.build') -and $stand.Contains('testStandAbweichung')) 'Unabhängige Paketabfrage'
    Test-TagCheckNachweis ($stand.Contains('Lokale Diagnose aktiv') -and $stand.Contains('Local diagnostics active')) 'Zweisprachige Diagnose'
    foreach ($treffer in [regex]::Matches($html, '(?:src|href)="([\w./-]+\.(?:css|js))(.*?)"')) {
        Test-TagCheckNachweis ($treffer.Groups[2].Value -eq "?test=$code" -and $archiv.GetEntry('assets/public/' + $treffer.Groups[1].Value)) $treffer.Groups[1].Value
    }
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/bildstatus.js').Contains('ocrGerendert')) 'Lokale Diagnose'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/core/chatpruefung.js').Contains('linkHinweise')) 'Lokale Linkvorschau'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/chatbilder.js').Contains('bildhoehe')) 'Bildschirmbereiche'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/core/chatpruefung.js').Contains('zahlungsabsprache')) 'Zahlungsabsprachen'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/index.html').Contains('chatBeta')) 'Chat-Beta'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/chatbilder.js').Contains('ocrLesegrenzen')) 'Screenshot-Hinweis'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/core/chatpruefung.js').Contains('chatKlaeren')) 'Klaerung'
    foreach ($datei in 'fassung.js','icons/icon.svg','core/chatansicht.js','core/chatpruefung.js','core/rules.js','core/dienst.js','core/teilen.js') {
        Test-TagCheckNachweis ((Get-TestHash "assets/public/$datei") -eq (Get-FileHash (Join-Path $wurzel "app/www/$datei")).Hash) $datei
    }
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/chatbilder.js').Contains('ocrSicherheit')) 'Plattformhinweise'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/chatbilder.css').Contains('.ocr-blase')) 'Chatansicht'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/chatbilder.js').Contains('ocrBeides')) 'Getrennte Unsicherheit'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/chatbilder.js').Contains('ocrFragmente')) 'Profilreste'
    $config = Get-TestEintrag 'assets/capacitor.config.json' | ConvertFrom-Json
    Test-TagCheckNachweis ($config.appId -eq 'info.tagcheck.app.test' -and $config.android.loggingBehavior -eq 'none' -and !$config.android.webContentsDebuggingEnabled) 'Capacitor'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/speicher.js').Contains("DB_NAME = 'tagcheck-test'")) 'Testdatenbank'
    Test-TagCheckNachweis ((Get-TestEintrag 'assets/public/index.html') -match 'schutz\.js[\s\S]+chatbilder\.js[\s\S]+app\.js') 'Ladereihenfolge'
    Test-TagCheckNachweis ($config.server.appStartPath -eq "/?test=$code" -and !$config.server.url -and !$config.server.hostname) 'Gleicher lokaler Ursprung'
    $suche = @('teststand.js', 'injectScriptBeforeLoad', 'Linfo/tagcheck/app/ChatBilderPlugin;', 'Linfo/tagcheck/app/BildLeser;', 'Linfo/tagcheck/app/Blasen;', 'Linfo/tagcheck/app/Originale;', 'original', 'Lcom/googlecode/tesseract/android/TessBaseAPI;', 'teileErgebnis','geteilterText','uebernehmen')
    foreach ($eintrag in $archiv.Entries) {
        if ($eintrag.FullName -match 'keystore|\.jks$|\.pem$') { throw 'Private Datei im Paket' }
        if ($eintrag.FullName -match '\.(js|html|json)$' -and (Get-TestEintrag $eintrag.FullName) -match 'api\.tagcheck\.info') { throw 'Produktive API im Paket' }
        if ($eintrag.FullName -match '^classes\d*\.dex$') {
            $dex = Get-TestEintrag $eintrag.FullName
            $suche = @($suche | Where-Object { !$dex.Contains($_) })
        }
    }
    Test-TagCheckNachweis ($suche.Count -eq 0) 'Plugin und native Methoden'
} finally {
    $archiv.Dispose()
    $sha.Dispose()
}
"Anderes Debug-Zertifikat als Code 24. Nur Neuinstallation, kein direktes Update."
"$script:anzahl / $script:anzahl bestanden"
