# PowerShell 5.1 - scoped, idempotent WEB App.tsx navigation patch.
$ErrorActionPreference = 'Stop'
$path = Join-Path (Get-Location) 'src\App.tsx'
if (-not (Test-Path -LiteralPath $path)) { throw 'Run this script from time-attendance-web root.' }
if (-not (Test-Path -LiteralPath 'src\features\employee-schedules\EmployeeSchedulesPage.tsx')) { throw 'Extract P7-07C ZIP into WEB first.' }
$text = [IO.File]::ReadAllText($path)
$original = $text
$import = "import { EmployeeSchedulesPage } from './features/employee-schedules/EmployeeSchedulesPage';"
$importAnchor = "import { SchedulesPage } from './features/schedules/SchedulesPage';"
if (-not $text.Contains($import)) {
  if (-not $text.Contains($importAnchor)) { throw 'Schedules import anchor not found. No changes applied.' }
  $text = $text.Replace($importAnchor, "$importAnchor`n$import")
}
$menu = "  {label:'Employee Schedules',icon:CalendarDays},"
$menuAnchor = "  {label:'Schedules',icon:CalendarDays},"
if (-not $text.Contains($menu)) {
  if (-not $text.Contains($menuAnchor)) { throw 'Schedules menu anchor not found. No changes applied.' }
  $text = $text.Replace($menuAnchor, "$menuAnchor`n$menu")
}
$render = "nav==='Employee Schedules' && authenticated && session ? <EmployeeSchedulesPage session={session} onUnauthorized={onUnauthorized}/> : "
$renderAnchor = "nav==='Schedules' && authenticated && session ? <SchedulesPage session={session} onUnauthorized={onUnauthorized}/> : "
if (-not $text.Contains($render)) {
  if (-not $text.Contains($renderAnchor)) { throw 'Schedules render anchor not found. No changes applied.' }
  $text = $text.Replace($renderAnchor, "$render$renderAnchor")
}
if ($text -eq $original) { Write-Host 'PASS: Employee Schedules navigation already installed.'; exit 0 }
if ($original.Contains("`r`n")) { $text = $text.Replace("`r`n", "`n").Replace("`n", "`r`n") }
$backup = "$path.p707c.bak"
if (-not (Test-Path $backup)) { [IO.File]::WriteAllText($backup, $original, (New-Object Text.UTF8Encoding($false))) }
[IO.File]::WriteAllText($path, $text, (New-Object Text.UTF8Encoding($false)))
Write-Host 'PASS: Employee Schedules navigation added to WEB src/App.tsx.'
