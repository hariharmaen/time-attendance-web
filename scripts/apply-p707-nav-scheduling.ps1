# PowerShell 5.1. Scoped sidebar-only update for Time Attendance WEB.
$ErrorActionPreference = 'Stop'
$path = Join-Path (Get-Location) 'src\App.tsx'
$cssPath = Join-Path (Get-Location) 'src\styles.css'
if (-not (Test-Path -LiteralPath $path) -or -not (Test-Path -LiteralPath $cssPath)) {
    throw 'Run from the time-attendance-web repository root.'
}
$text = [IO.File]::ReadAllText($path)
$css = [IO.File]::ReadAllText($cssPath)
$oldText = $text
$oldCss = $css
$marker = 'ta-scheduling-subnav'
if ($text.Contains($marker)) {
    Write-Host 'PASS: Scheduling sidebar already grouped. No changes applied.'
    exit 0
}
foreach ($label in @('Scheduling', 'Worktimes', 'Schedules', 'Employee Schedules')) {
    $labelPattern = "\{label:'" + [regex]::Escape($label) + "',icon:"
    if (-not [regex]::IsMatch($text, $labelPattern)) { throw "Expected sidebar item '$label' missing. Nothing changed." }
}
$stateAnchor = "const [nav,setNav]=useState('Dashboard');"
if (-not $text.Contains($stateAnchor)) { throw 'Navigation state anchor not found. Nothing changed.' }
# The original one-line map is retained verbatim for all ordinary navigation buttons.
$pattern = '\{items\.map\(\(\{label,icon:Icon\}\)=>(<button\b[^\r\n]*?</button>)\)\}'
$matches = [regex]::Matches($text, $pattern)
if ($matches.Count -ne 1) { throw "Expected exactly one sidebar menu renderer, found $($matches.Count). Nothing changed." }
$ordinaryButton = $matches[0].Groups[1].Value
if (-not $ordinaryButton.Contains('nav-link') -or -not $ordinaryButton.Contains('setNav(label)')) {
    throw 'Unexpected navigation button structure. Nothing changed.'
}
$parentAndChildren = @'
<label key="Scheduling" className="ta-scheduling-group" />
'@
# Build TSX without modifying render routes or main page components.
$group = @'
<div key="Scheduling" className="ta-scheduling-group"><button type="button" className={'nav-link ta-scheduling-parent '+(['Worktimes','Schedules','Employee Schedules'].includes(nav)?'nav-selected':'')} aria-expanded={schedulingExpanded} aria-controls="ta-scheduling-subnav" onClick={()=>setSchedulingExpanded(v=>!v)}><Icon size={18}/><span>Scheduling</span><ChevronDown size={15} className={'ta-scheduling-chevron '+(schedulingExpanded?'ta-scheduling-chevron-open':'')}/></button>{schedulingExpanded && <div id="ta-scheduling-subnav" className="ta-scheduling-subnav">{['Worktimes','Schedules','Employee Schedules'].map(child=><button key={child} type="button" className={'nav-link ta-scheduling-child '+(nav===child?'nav-selected':'')} aria-current={nav===child?'page':undefined} onClick={()=>{setNav(child);setMenu(false)}}><span>{child}</span></button>)}</div>}</div>
'@
$group = $group.Trim()
$newRenderer = "{items.map(({label,icon:Icon})=>label==='Scheduling' ? " + $group + " : ['Worktimes','Schedules','Employee Schedules'].includes(label) ? null : " + $ordinaryButton + ")}" 
$text = $text.Insert($matches[0].Index, $newRenderer).Remove($matches[0].Index + $newRenderer.Length, $matches[0].Length)
$text = $text.Replace($stateAnchor, "$stateAnchor" + 'const [schedulingExpanded,setSchedulingExpanded]=useState(true);')
if (-not $text.Contains('ta-scheduling-subnav') -or -not $text.Contains('schedulingExpanded')) {
    throw 'Internal navigation validation failed. Nothing written.'
}
$cssAddition = @'

/* P7-07 Navigation: Scheduling collapsible group */
.ta-scheduling-group { width: 100%; min-width: 0; }
.ta-scheduling-group .ta-scheduling-parent { width: 100%; }
.ta-scheduling-chevron { margin-left: auto; transition: transform .18s ease; }
.ta-scheduling-chevron-open { transform: rotate(180deg); }
.ta-scheduling-subnav { display: grid; gap: 3px; padding: 4px 0 8px 20px; }
.ta-scheduling-subnav .ta-scheduling-child { width: 100%; min-width: 0; padding-left: 15px; font-size: .91em; }
.ta-scheduling-subnav .ta-scheduling-child span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
'@
if (-not $css.Contains('P7-07 Navigation: Scheduling collapsible group')) { $css += $cssAddition }
# Preserve existing line endings and UTF-8 (without BOM) on writes.
if ($oldText.Contains("`r`n")) { $text = $text.Replace("`r`n", "`n").Replace("`n", "`r`n") }
if ($oldCss.Contains("`r`n")) { $css = $css.Replace("`r`n", "`n").Replace("`n", "`r`n") }
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($path, $text, $utf8)
try {
    [IO.File]::WriteAllText($cssPath, $css, $utf8)
} catch {
    [IO.File]::WriteAllText($path, $oldText, $utf8)
    throw
}
Write-Host 'PASS: Scheduling is now a collapsible navigation parent with three child pages.'
Write-Host 'No routes, permissions, backend, or database logic changed.'
