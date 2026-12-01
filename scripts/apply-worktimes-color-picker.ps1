$ErrorActionPreference = 'Stop'
$path = Join-Path (Get-Location).Path 'src\features\worktimes\WorktimesPage.tsx'
if (-not (Test-Path -LiteralPath $path)) { throw "WEB source not found: $path. Run from time-attendance-web." }
$text = [System.IO.File]::ReadAllText($path)
$needle = '        <label htmlFor="wt-color">Color label (optional)</label><input id="wt-color" maxLength={20} disabled={busy} value={form.color || ''''} onChange={e => setForm(f => ({...f, color: e.target.value || null}))}/>'
$replacement = @'
        <label htmlFor="wt-color-preset">Color label (optional)</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <select
            id="wt-color-preset"
            style={{ flex: '1 1 160px', minWidth: 150 }}
            disabled={busy}
            value={form.color === null ? '' : [ '#3B82F6', '#22C55E', '#F59E0B', '#EF4444', '#8B5CF6', '#64748B' ].includes(form.color.toUpperCase()) ? form.color.toUpperCase() : 'custom'}
            onChange={e => setForm(f => ({ ...f, color: e.target.value === '' ? null : e.target.value === 'custom' ? '#64748B' : e.target.value }))}
          >
            <option value="">No color</option>
            <option value="#3B82F6">Blue</option>
            <option value="#22C55E">Green</option>
            <option value="#F59E0B">Amber</option>
            <option value="#EF4444">Red</option>
            <option value="#8B5CF6">Purple</option>
            <option value="#64748B">Slate</option>
            <option value="custom">Custom color</option>
          </select>
          <input
            type="color"
            aria-label="Pick custom worktime color"
            title="Choose a color"
            disabled={busy}
            value={form.color && /^#[0-9a-fA-F]{6}$/.test(form.color) ? form.color : '#64748B'}
            onChange={e => setForm(f => ({ ...f, color: e.target.value.toUpperCase() }))}
            style={{ width: 48, height: 40, padding: 3, cursor: busy ? 'not-allowed' : 'pointer', flex: '0 0 auto' }}
          />
          {form.color && /^#[0-9a-fA-F]{6}$/.test(form.color) && (
            <span aria-label="Selected color preview" style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: form.color, border: '1px solid #aaa', flex: '0 0 auto' }} />
          )}
        </div>
'@
if ($text.Contains('id="wt-color-preset"')) {
  Write-Host 'PASS: worktimes color picker already applied; no changes.'
  exit 0
}
if (-not $text.Contains($needle)) { throw 'Source differs from expected P7-07A color field. No changes made; inspect current WorktimesPage.tsx.' }
$backup = "$path.p707a-color.bak"
if (Test-Path -LiteralPath $backup) { throw "Backup already exists: $backup. No changes made." }
[System.IO.File]::Copy($path, $backup)
$updated = $text.Replace($needle, $replacement.TrimEnd("`r", "`n"))
[System.IO.File]::WriteAllText($path, $updated, (New-Object System.Text.UTF8Encoding($false)))
Write-Host 'PASS: Worktimes Color label now has preset dropdown and native color picker.'
Write-Host "Backup: $backup"
