# PowerShell 5.1 compatible. Scoped UI-only correction, idempotent.
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$tsx = Join-Path $root 'src\features\employee-schedules\EmployeeSchedulesPage.tsx'
$cssPath = Join-Path $root 'src\styles.css'
if (-not (Test-Path -LiteralPath $tsx) -or -not (Test-Path -LiteralPath $cssPath)) {
  throw 'Run from time-attendance-web root with P7-07C already installed.'
}
$utf8 = New-Object System.Text.UTF8Encoding($false)
$original = [IO.File]::ReadAllText($tsx)
$anchor = 'return <div className="locations-management">'
$replacement = 'return <div className="locations-management employee-schedules-page">'
if ($original.Contains($replacement)) {
  Write-Host 'PASS: scoped Employee Schedules class already present.'
} elseif ($original.Contains($anchor)) {
  $backup = "$tsx.p707c-layout.bak"
  if (-not (Test-Path -LiteralPath $backup)) { [IO.File]::WriteAllText($backup, $original, $utf8) }
  [IO.File]::WriteAllText($tsx, $original.Replace($anchor, $replacement), $utf8)
  Write-Host 'PASS: scoped Employee Schedules class applied.'
} else { throw 'Unexpected EmployeeSchedulesPage.tsx baseline; nothing modified. Inspect manually.' }
$css = [IO.File]::ReadAllText($cssPath)
$marker = '/* P7-07C.1 Scoped Employee Schedule and Bulk Form Layout */'
if ($css.Contains($marker)) { Write-Host 'PASS: CSS hotfix already applied.'; exit 0 }
$addition = @'

/* P7-07C.1 Scoped Employee Schedule and Bulk Form Layout */
.employee-schedules-page .locations-filters {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(170px, .7fr);
  gap: 14px;
  align-items: end;
  padding: 16px 20px 18px;
  border-bottom: 1px solid #edf1f6;
}
.employee-schedules-page .locations-filters > label,
.employee-schedules-page .locations-dialog form > label:not(.locations-checkbox) {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 7px;
  min-width: 0;
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: #4d5f74;
}
.employee-schedules-page .locations-filters select,
.employee-schedules-page .locations-filters input[type="date"],
.employee-schedules-page .locations-dialog form > label > select,
.employee-schedules-page .locations-dialog form > label > input[type="date"],
.locations-dialog.schedule-bulk-dialog input[type="date"],
.locations-dialog.schedule-bulk-dialog select {
  box-sizing: border-box;
  display: block;
  width: 100%;
  min-width: 0;
  height: 40px;
  min-height: 40px;
  margin: 0;
  padding: 0 12px;
  border: 1px solid #dce5ef;
  border-radius: 8px;
  background: #fff;
  color: #26394d;
  font-family: inherit;
  font-size: 13px;
  font-weight: 400;
  line-height: normal;
  color-scheme: light;
}
.employee-schedules-page .locations-filters select,
.employee-schedules-page .locations-dialog form > label > select,
.locations-dialog.schedule-bulk-dialog select { padding-right: 32px; }
.employee-schedules-page .locations-filters :is(select,input):focus-visible,
.employee-schedules-page .locations-dialog form > label > :is(select,input):focus-visible,
.locations-dialog.schedule-bulk-dialog :is(select,input[type="date"]):focus-visible {
  outline: 2px solid #7ca5de;
  outline-offset: 1px;
}
.employee-schedules-page .locations-dialog form { gap: 14px; }
.employee-schedules-page .locations-dialog form > label > :is(select,input) { margin-top: 0; }
.locations-dialog.schedule-bulk-dialog .schedule-bulk-two { gap: 16px; margin-bottom: 16px; }
.locations-dialog.schedule-bulk-dialog .schedule-bulk-two > div { min-width: 0; }
.locations-dialog.schedule-bulk-dialog .schedule-bulk-two label {
  display: block;
  margin: 0 0 7px;
  font-size: 12px;
  font-weight: 600;
  color: #4d5f74;
}
.locations-dialog.schedule-bulk-dialog .schedule-bulk-weekdays { margin-top: 9px; }
@media (max-width: 900px) {
  .employee-schedules-page .locations-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .employee-schedules-page .locations-filters > label:last-child { grid-column: 1 / -1; }
}
@media (max-width: 600px) {
  .employee-schedules-page .locations-filters { grid-template-columns: minmax(0, 1fr); padding: 14px; }
  .employee-schedules-page .locations-filters > label:last-child { grid-column: auto; }
  .locations-dialog.schedule-bulk-dialog .schedule-bulk-two { grid-template-columns: minmax(0, 1fr); }
}
'@
[IO.File]::AppendAllText($cssPath, $addition, $utf8)
Write-Host 'PASS: scoped CSS appended to src/styles.css (no existing styles replaced).'
