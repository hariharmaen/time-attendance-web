# P7-07A small scoped CSS-only tweak. Windows PowerShell 5.1 compatible.
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$source = Join-Path $root 'src\features\worktimes\WorktimesPage.tsx'
$css = Join-Path $root 'src\styles.css'
if (-not (Test-Path -LiteralPath $source) -or -not (Test-Path -LiteralPath $css)) {
    throw 'Run from time-attendance-web. WorktimesPage.tsx and src/styles.css are required.'
}
$component = [System.IO.File]::ReadAllText($source)
if (-not $component.Contains('id="wt-color-preset"') -or -not $component.Contains('aria-label="Pick custom worktime color"')) {
    throw 'Expected P7-07A color picker not found; no changes applied.'
}
$marker = '/* P7-07A: color picker follows existing Worktimes form controls. */'
$existing = [System.IO.File]::ReadAllText($css)
if ($existing.Contains($marker)) {
    Write-Host 'PASS: Worktimes color styling already applied; no changes.'
    exit 0
}
$style = @'

/* P7-07A: color picker follows existing Worktimes form controls. */
.locations-dialog form #wt-color-preset {
  box-sizing: border-box;
  width: 100%;
  min-height: 40px;
  border: 1px solid #dce5ef;
  border-radius: 8px;
  background: #fff;
  color: #26394d;
  padding: 0 12px;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.locations-dialog form #wt-color-preset:focus-visible,
.locations-dialog form input[type="color"][aria-label="Pick custom worktime color"]:focus-visible {
  outline: 2px solid #647ee8;
  outline-offset: 2px;
}
.locations-dialog form #wt-color-preset:disabled,
.locations-dialog form input[type="color"][aria-label="Pick custom worktime color"]:disabled {
  opacity: .6;
  cursor: not-allowed;
}
.locations-dialog form input[type="color"][aria-label="Pick custom worktime color"] {
  box-sizing: border-box;
  border: 1px solid #dce5ef;
  border-radius: 8px;
  background: #fff;
}
'@
# Append only: avoid overwriting or rewriting existing CSS rules.
$separator = if ($existing.EndsWith("`n")) { '' } else { "`r`n" }
[System.IO.File]::AppendAllText($css, $separator + $style + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Host 'PASS: Worktimes Color Label dropdown style aligned with existing form controls.'
