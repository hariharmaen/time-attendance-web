$ErrorActionPreference = 'Stop'
$path = Join-Path (Get-Location) 'src/styles.css'
if (-not (Test-Path -LiteralPath $path)) { throw 'Run in WEB root; src/styles.css missing' }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$content = [System.IO.File]::ReadAllText($path)
$marker = '/* P7-07B1 schedule date details: isolated styling */'
if ($content.Contains($marker)) { Write-Host 'PASS: P7-07B1 schedule styles already present'; exit 0 }
[System.IO.File]::Copy($path, "$path.p707b1.bak", $true)
[System.IO.File]::WriteAllText($path, $content + [Environment]::NewLine + @'

/* P7-07B1 schedule date details: isolated styling */
.schedule-worktime-cell { display: flex; align-items: flex-start; gap: 10px; min-width: 180px; }
.schedule-color-mark { width: 8px; min-width: 8px; height: 34px; border-radius: 5px; border: 1px solid; }
.schedule-worktime-sub { font-size: 12px; opacity: .7; margin-top: 3px; }
.schedule-holiday-label { color: #91651a; font-size: 12px; font-weight: 600; margin-top: 5px; }
'@, $utf8)
Write-Host 'PASS: P7-07B1 schedule styles appended'
