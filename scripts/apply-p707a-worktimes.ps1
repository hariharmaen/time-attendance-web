# P7-07A: scope-limited, idempotent navigation edit; no destructive file overwrite.
$ErrorActionPreference = 'Stop'
$path = Join-Path (Get-Location) 'src\App.tsx'
if (-not (Test-Path -LiteralPath $path)) { throw 'Run this script from the WEB repository root.' }
if (-not (Test-Path '.\src\features\worktimes\WorktimesPage.tsx')) { throw 'WorktimesPage.tsx is missing; extract ZIP to WEB first.' }
$content = [System.IO.File]::ReadAllText($path)
$original = $content
$importLine = "import { WorktimesPage } from './features/worktimes/WorktimesPage';"
$importAnchor = "import { EmployeesPage } from './features/employees/EmployeesPage';"
if (-not $content.Contains($importLine)) {
  if (-not $content.Contains($importAnchor)) { throw 'App.tsx import anchor changed. No changes applied.' }
  $content = $content.Replace($importAnchor, "$importAnchor`n$importLine")
}
$menuAnchor = "  {label:'Scheduling',icon:CalendarDays},"
$menuNew = "  {label:'Worktimes',icon:Clock3},"
if (-not $content.Contains($menuNew)) {
  if (-not $content.Contains($menuAnchor)) { throw 'App.tsx menu anchor changed. No changes applied.' }
  $content = $content.Replace($menuAnchor, "$menuNew`n$menuAnchor")
}
$renderAnchor = "nav==='Employees' && authenticated && session ? <EmployeesPage session={session} onUnauthorized={onUnauthorized}/> : "
$renderNew = "nav==='Worktimes' && authenticated && session ? <WorktimesPage session={session} onUnauthorized={onUnauthorized}/> : "
if (-not $content.Contains($renderNew)) {
  if (-not $content.Contains($renderAnchor)) { throw 'App.tsx render anchor changed. No changes applied.' }
  $content = $content.Replace($renderAnchor, "$renderNew$renderAnchor")
}
if ($content -eq $original) { Write-Host 'PASS: Worktimes navigation already installed.'; exit 0 }
# Preserve original line ending style to avoid noisy whole-file diffs.
if ($original.Contains("`r`n")) { $content = $content.Replace("`r`n", "`n").Replace("`n", "`r`n") }
[System.IO.File]::WriteAllText($path, $content, (New-Object System.Text.UTF8Encoding($false)))
Write-Host 'PASS: Worktimes navigation added to src/App.tsx.'
