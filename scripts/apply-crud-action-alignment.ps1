# PowerShell 5.1 compatible. Run from the WEB repository root.
$ErrorActionPreference = 'Stop'
$target = Join-Path (Get-Location).Path 'src\styles.css'
if (-not (Test-Path -LiteralPath $target -PathType Leaf)) { throw 'src/styles.css not found. Run from time-attendance-web.' }
$css = [System.IO.File]::ReadAllText($target)
$startMarker = '/* P7-06-UI-ALL-CRUD:START */'
$endMarker = '/* P7-06-UI-ALL-CRUD:END */'
$block = @'
/* P7-06-UI-ALL-CRUD:START */
/* Shared CRUD header for Device Locations, Organization Levels, Positions and Employees. */
.locations-management .title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.locations-management .title-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}
.locations-management .title-actions > .primary-btn,
.locations-management .title-actions > .filter-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex: 0 0 auto;
  width: auto;
  height: 40px;
  min-height: 40px;
  margin: 0;
  padding: 0 16px;
  line-height: 1.2;
  white-space: nowrap;
}
/* Keep Cancel and Save aligned in CRUD Add/Edit/Delete dialogs. */
.locations-management .locations-dialog-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}
.locations-management .locations-dialog-actions > .primary-btn,
.locations-management .locations-dialog-actions > .filter-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: auto;
  min-height: 40px;
  height: 40px;
  margin: 0;
  padding: 0 16px;
  line-height: 1.2;
}
@media (max-width: 760px) {
  .locations-management .title-row { align-items: stretch; }
  .locations-management .title-actions { justify-content: flex-start; }
}
@media (max-width: 420px) {
  .locations-management .title-actions > button { flex: 1 1 auto; min-width: 0; }
  .locations-management .locations-dialog-actions > button { flex: 1 1 auto; min-width: 0; }
}
/* P7-06-UI-ALL-CRUD:END */
'@
if ($css.Contains($startMarker)) {
  $start = $css.IndexOf($startMarker, [StringComparison]::Ordinal)
  $end = $css.IndexOf($endMarker, $start, [StringComparison]::Ordinal)
  if ($end -lt 0) { throw 'Existing CRUD CSS marker is incomplete. No changes made.' }
  $end += $endMarker.Length
  $updated = $css.Substring(0, $start) + $block.TrimEnd() + $css.Substring($end)
} else {
  $updated = $css.TrimEnd() + "`r`n`r`n" + $block.TrimEnd() + "`r`n"
}
if ($updated -eq $css) { Write-Host 'PASS: shared CRUD action styles already applied'; exit 0 }
[System.IO.File]::WriteAllText($target, $updated, (New-Object System.Text.UTF8Encoding($false)))
Write-Host 'PASS: shared CRUD action styles applied to src/styles.css'
