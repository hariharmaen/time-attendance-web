# P7-07B3 style augmentation: idempotent, preserve existing stylesheet.
$ErrorActionPreference = 'Stop'
$path = Join-Path (Get-Location) 'src/styles.css'
if (-not (Test-Path -LiteralPath $path)) { throw "Run from Time Attendance WEB repository root." }
$marker = '/* P7-07B3 Bulk Schedule Styles */'
$css = [System.IO.File]::ReadAllText($path)
if ($css.Contains($marker)) { Write-Host 'PASS: styles already present'; exit 0 }
$addition = @'

/* P7-07B3 Bulk Schedule Styles */
.schedule-bulk-dialog { max-width: 680px; max-height: min(88vh, 900px); overflow-y: auto; }
.schedule-bulk-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.schedule-bulk-weekdays { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 16px; }
.schedule-bulk-weekdays label { display: inline-flex; align-items: center; gap: 6px; padding: 7px 10px; border: 1px solid var(--border-color, #d5d9e3); border-radius: 8px; cursor: pointer; }
.schedule-bulk-weekdays input { width: auto; min-height: unset; margin: 0; }
.schedule-bulk-preview { border: 1px solid var(--border-color, #d5d9e3); border-radius: 10px; padding: 12px; margin: 14px 0; overflow-wrap: anywhere; }
.schedule-bulk-preview p { margin: 6px 0; }
.schedule-bulk-warning { color: #a36516; font-size: 0.9rem; }
@media (max-width: 560px) { .schedule-bulk-two { grid-template-columns: 1fr; } }
'@
[System.IO.File]::AppendAllText($path, $addition, [System.Text.UTF8Encoding]::new($false))
Write-Host 'PASS: P7-07B3 bulk schedule styles applied'
