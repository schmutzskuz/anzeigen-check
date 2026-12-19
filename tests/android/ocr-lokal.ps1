# Windows PowerShell 5.1, nur lokal gerenderte Testbilder. Kein Netzwerk.
param([Parameter(Mandatory)][string]$Ordner)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language,Windows.Foundation,ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Length -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation' + [char]96 + '1'
} | Select-Object -First 1
function Read-TagCheckErgebnis($operation, [Type]$typ) {
    $aufgabe = $asTask.MakeGenericMethod($typ).Invoke($null, @($operation))
    return $aufgabe.GetAwaiter().GetResult()
}
$ocr = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('de-DE'))
if (!$ocr) { throw 'Deutsche Windows-OCR fehlt' }
$beispiele = @('hell','dunkel','verlauf','hinweis','normal','karten','kartenhell','vorschlag','antwort')
foreach ($fall in 'preis','tag','mittel') {
    foreach ($art in '','2','3','2sw','3sw','-teil-0') { $beispiele += "$fall$art" }
}
$beispiele += 'mittel-teil-384'
foreach ($name in $beispiele) {
    $pfad = Join-Path $Ordner "$name.png"
    $datei = Read-TagCheckErgebnis ([Windows.Storage.StorageFile]::GetFileFromPathAsync($pfad)) ([Windows.Storage.StorageFile])
    $strom = Read-TagCheckErgebnis ($datei.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    try {
        $decoder = Read-TagCheckErgebnis ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($strom)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $bild = Read-TagCheckErgebnis ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        try {
            $ergebnis = Read-TagCheckErgebnis ($ocr.RecognizeAsync($bild)) ([Windows.Media.Ocr.OcrResult])
            $zeilen = foreach ($zeile in $ergebnis.Lines) {
                $links = $oben = 99999
                $rechts = $unten = 0
                foreach ($wort in $zeile.Words) {
                    $r = $wort.BoundingRect
                    $links = [Math]::Min($links, [int]$r.X)
                    $oben = [Math]::Min($oben, [int]$r.Y)
                    $rechts = [Math]::Max($rechts, [int]($r.X + $r.Width))
                    $unten = [Math]::Max($unten, [int]($r.Y + $r.Height))
                }
                ($links, $oben, $rechts, $unten, $zeile.Text) -join [char]9
            }
            [IO.File]::WriteAllLines((Join-Path $Ordner "$name.ocr"), [string[]]$zeilen, [Text.UTF8Encoding]::new($false))
        } finally { $bild.Dispose() }
    } finally { $strom.Dispose() }
}
