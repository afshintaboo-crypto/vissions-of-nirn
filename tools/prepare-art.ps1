# Copies the artwork from assets/ into public/art (web-ready) and builds the app icons.
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$src = Join-Path $root 'assets'
$out = Join-Path $root 'public\art'
New-Item -ItemType Directory -Force -Path $out | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $root 'public\icons') | Out-Null

# 1. Small PNGs are copied as-is
foreach ($n in 'ability_medallion','ac_shield','bronze_compass_banner','hp_bar','iron_corner_bl','iron_corner_br','iron_corner_tl','iron_corner_tr','resolve_meter','stress_meter','watermark_artifact_frame','watermark_astrolabe','watermark_scroll','watermark_ship_compass','watermark_temple_arch') {
  Copy-Item (Join-Path $src "$n.png") (Join-Path $out "$n.png") -Force
}

# 2. Big parchment -> smaller JPEG (phones do not need 5 MB of paper)
$jpg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]78)
$p = [System.Drawing.Image]::FromFile((Join-Path $src 'parchment_digital.png'))
$bmp = New-Object System.Drawing.Bitmap 850, 1100
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = 'HighQualityBicubic'
$g.DrawImage($p, 0, 0, 850, 1100)
$g.Dispose()
$bmp.Save((Join-Path $out 'parchment.jpg'), $jpg, $ep)
$bmp.Dispose(); $p.Dispose()

# 3. App icons: parchment square + AC shield + compass
function Icon($size, $path, $scale) {
  $b = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($b)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.SmoothingMode = 'HighQuality'
  $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#3b2a1c'))
  $paper = [System.Drawing.Image]::FromFile((Join-Path $src 'parchment_digital.png'))
  $inset = [int]($size * 0.06)
  $g.DrawImage($paper, $inset, $inset, $size - 2*$inset, $size - 2*$inset)
  $paper.Dispose()
  $shield = [System.Drawing.Image]::FromFile((Join-Path $src 'ac_shield.png'))
  $h = [int]($size * $scale)
  $w = [int]($h * 420 / 480)
  $g.DrawImage($shield, [int](($size - $w)/2), [int](($size - $h)/2), $w, $h)
  $shield.Dispose()
  $comp = [System.Drawing.Image]::FromFile((Join-Path $src 'bronze_compass_banner.png'))
  $cs = [int]($size * 0.34)
  # crop the compass medallion (center of the 1800x260 banner)
  $srcRect = New-Object System.Drawing.Rectangle 780, 15, 240, 230
  $dst = New-Object System.Drawing.Rectangle ([int](($size - $cs)/2)), ([int](($size - $cs)/2 - $size*0.02)), $cs, ([int]($cs * 230/240))
  $g.DrawImage($comp, $dst, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  $comp.Dispose()
  $g.Dispose()
  $b.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $b.Dispose()
}
$icons = Join-Path $root 'public\icons'
Icon 192 (Join-Path $icons 'icon-192.png') 0.62
Icon 512 (Join-Path $icons 'icon-512.png') 0.62
Icon 512 (Join-Path $icons 'icon-maskable-512.png') 0.46
Icon 180 (Join-Path $icons 'apple-touch-icon.png') 0.62
Write-Host 'Art ready.'
