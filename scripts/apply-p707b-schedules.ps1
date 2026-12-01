# PowerShell 5.1 — safe/idempotent edit of WEB src/App.tsx only.
$ErrorActionPreference = 'Stop'
$path = Join-Path (Get-Location) 'src\App.tsx'
if (-not (Test-Path -LiteralPath $path)) { throw 'Run from time-attendance-web repository root.' }
if (-not (Test-Path -LiteralPath '.\src\features\schedules\SchedulesPage.tsx')) { throw 'Schedules source missing; extract ZIP to WEB first.' }
$content = [IO.File]::ReadAllText($path)
$original = $content
$import = "import { SchedulesPage } from './features/schedules/SchedulesPage';"
$anchor = "import { WorktimesPage } from './features/worktimes/WorktimesPage';"
if (-not $content.Contains($import)) {
  if (-not $content.Contains($anchor)) { throw 'Worktimes import anchor not found. No changes applied.' }
  $content = $content.Replace($anchor, "$anchor`n$import")
}
$menu = "  {label:'Schedules',icon:CalendarDays},"
$menuAnchor = "  {label:'Worktimes',icon:Clock3},"
if (-not $content.Contains($menu)) {
  if (-not $content.Contains($menuAnchor)) { throw 'Worktimes menu anchor not found. No changes applied.' }
  $content = $content.Replace($menuAnchor, "$menuAnchor`n$menu")
}
$render = "nav==='Schedules' && authenticated && session ? <SchedulesPage session={session} onUnauthorized={onUnauthorized}/> : "
$renderAnchor = "nav==='Worktimes' && authenticated && session ? <WorktimesPage session={session} onUnauthorized={onUnauthorized}/> : "
if (-not $content.Contains($render)) {
  if (-not $content.Contains($renderAnchor)) { throw 'Worktimes render anchor not found. No changes applied.' }
  $content = $content.Replace($renderAnchor, "$render$renderAnchor")
}
if ($content -eq $original) { Write-Host 'PASS: Schedules navigation already installed.'; exit 0 }
if ($original.Contains("`r`n")) { $content = $content.Replace("`r`n", "`n").Replace("`n", "`r`n") }
[IO.File]::WriteAllText($path, $content, (New-Object Text.UTF8Encoding($false)))
Write-Host 'PASS: Schedules navigation added to src/App.tsx.'
