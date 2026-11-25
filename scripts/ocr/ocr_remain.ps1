Add-Type -AssemblyName PresentationCore
Add-Type -AssemblyName WindowsBase
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = [System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' }

function Await($asyncOp, $type) {
    $m = $asTaskGeneric.MakeGenericMethod($type)
    $netTask = $m.Invoke($null, @($asyncOp))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}

[Windows.Media.Ocr.OcrEngine, Windows.Foundation.UniversalApiContract, ContentType = WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation.UniversalApiContract, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.StorageFile, Windows.Foundation.UniversalApiContract, ContentType = WindowsRuntime] | Out-Null

$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) {
    $lang = [Windows.Globalization.Language]::new("en-US")
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
}

$dir = "c:\Users\Admin\OneDrive\Documents\an ninh mạng\cs2\fileanhduanweb\kynangsong"
$tempPng = [System.IO.Path]::Combine($env:TEMP, "temp_ocr_remain.png")
$targets = @("32521178.jpg", "OIP (1).jpg", "OIP (10).jpg", "OIP (14).jpg", "OIP (16).jpg", "OIP (2).jpg", "OIP (22).webp", "OIP (3).webp", "OIP (6).webp", "OIP (7).jpg", "OIP (8).webp", "OIP.webp", "sach-the-4-hour-workweek-cua-tac-gia-timothy-ferriss.jpg")

foreach ($t in $targets) {
    $filePath = Join-Path $dir $t
    try {
        if ($t.EndsWith(".jpg")) {
            $img = [System.Drawing.Image]::FromFile($filePath)
            $img.Save($tempPng, [System.Drawing.Imaging.ImageFormat]::Png)
            $img.Dispose()
        } else {
            $stream = [System.IO.File]::OpenRead($filePath)
            $decoder = [System.Windows.Media.Imaging.BitmapDecoder]::Create($stream, [System.Windows.Media.Imaging.BitmapCreateOptions]::None, [System.Windows.Media.Imaging.BitmapCacheOption]::OnLoad)
            $frame = $decoder.Frames[0]
            $stream.Dispose()

            $pngStream = [System.IO.File]::OpenWrite($tempPng)
            $encoder = [System.Windows.Media.Imaging.PngBitmapEncoder]::new()
            $encoder.Frames.Add($frame)
            $encoder.Save($pngStream)
            $pngStream.Dispose()
        }

        $storageFile = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($tempPng)) ([Windows.Storage.StorageFile])
        $readStream = Await ($storageFile.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
        $bDecoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($readStream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $bitmap = Await ($bDecoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        $ocrResult = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
        
        Write-Host "FILE: $t"
        $ocrResult.Lines | ForEach-Object { Write-Host "   LINE: $($_.Text)" }
    } catch {
        Write-Host "FILE: $t ===> ERROR: $_"
    }
}
if (Test-Path $tempPng) { Remove-Item $tempPng }
