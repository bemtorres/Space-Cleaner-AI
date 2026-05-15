Add-Type -AssemblyName System.Drawing

$sourcePath = "C:\Users\benja\Desktop\Nueva carpeta (2)\system-cleaner\assets\space-cleaner.png"
$iconsDir = "C:\Users\benja\Desktop\Nueva carpeta (2)\system-cleaner\icons"

$original = [System.Drawing.Image]::FromFile($sourcePath)

$sizes = @(16, 32, 48, 64, 128, 256)

$icoSizes = @()

foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $graphics = [System.Drawing.Graphics]::FromImage($bmp)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    $graphics.DrawImage($original, 0, 0, $size, $size)

    $pngPath = Join-Path $iconsDir "icon-${size}x${size}.png"
    $bmp.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Host "Created: icon-${size}x${size}.png"

    $icon = [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
    $icoSizes += $icon

    $graphics.Dispose()
    $bmp.Dispose()
}

$icoPath = Join-Path $iconsDir "icon.ico"
$icoStream = New-Object System.IO.FileStream($icoPath, [System.IO.FileMode]::Create)

$iconWriter = New-Object System.Drawing.Icon($icoSizes[0])
$iconWriter.Save($icoStream)

$icoStream.Close()
$iconWriter.Dispose()

foreach ($icon in $icoSizes) {
    $icon.Dispose()
}

$original.Dispose()

Write-Host "`nCreated icon.ico with multiple sizes"
Write-Host "All icons saved to: $iconsDir"
