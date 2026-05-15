const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const sourcePath = path.join(__dirname, 'assets', 'space-cleaner.png');
const iconsDir = path.join(__dirname, 'icons');

const sizes = [16, 32, 48, 64, 128, 256];

const psScript = `
Add-Type -AssemblyName System.Drawing
$sourcePath = "${sourcePath.replace(/\\/g, '\\\\')}"
$iconsDir = "${iconsDir.replace(/\\/g, '\\\\')}"
$original = [System.Drawing.Image]::FromFile($sourcePath)
$sizes = @(${sizes.join(',')})

foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $graphics = [System.Drawing.Graphics]::FromImage($bmp)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.DrawImage($original, 0, 0, $size, $size)

    $pngPath = Join-Path $iconsDir ("icon-" + $size + "x" + $size + ".png")
    $bmp.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Host ("Created: icon-" + $size + "x" + $size + ".png")

    $graphics.Dispose()
    $bmp.Dispose()
}

$original.Dispose()
Write-Host "All PNG icons created successfully"
`;

const scriptPath = path.join(__dirname, 'temp-generate-icons.ps1');
fs.writeFileSync(scriptPath, psScript);

try {
  execSync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${scriptPath}"`, {
    stdio: 'inherit'
  });
} finally {
  try { fs.unlinkSync(scriptPath); } catch(e) {}
}

console.log('\nGenerating ICO file...');

const icoPath = path.join(iconsDir, 'icon.ico');
const pngPaths = sizes.map(s => path.join(iconsDir, `icon-${s}x${s}.png`));

const icoHeader = Buffer.alloc(6);
icoHeader.writeUInt16LE(0, 0);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(sizes.length, 4);

const dirEntries = Buffer.alloc(16 * sizes.length);
const pngBuffers = pngPaths.map(p => fs.readFileSync(p));

let offset = 6 + (16 * sizes.length);

for (let i = 0; i < sizes.length; i++) {
  const size = sizes[i];
  const pngData = pngBuffers[i];

  dirEntries.writeUInt8(size >= 256 ? 0 : size, i * 16);
  dirEntries.writeUInt8(size >= 256 ? 0 : size, i * 16 + 1);
  dirEntries.writeUInt8(0, i * 16 + 2);
  dirEntries.writeUInt8(0, i * 16 + 3);
  dirEntries.writeUInt16LE(1, i * 16 + 4);
  dirEntries.writeUInt16LE(32, i * 16 + 6);
  dirEntries.writeUInt32LE(pngData.length, i * 16 + 8);
  dirEntries.writeUInt32LE(offset, i * 16 + 12);

  offset += pngData.length;
}

const icoFile = Buffer.concat([icoHeader, dirEntries, ...pngBuffers]);
fs.writeFileSync(icoPath, icoFile);

console.log(`Created: icon.ico (${sizes.length} sizes)`);
console.log(`\nAll icons saved to: ${iconsDir}`);
