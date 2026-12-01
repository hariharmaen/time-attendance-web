# P7-07A Worktimes Color Label — UX Fix

Scope: only `src/features/worktimes/WorktimesPage.tsx` in the WEB repository.

Replaces free-text HEX entry with a preset color dropdown (including No color) and native browser color picker. Keeps API `color` as `string | null`; no backend changes. Existing custom HEX values are preserved for editing. Other non-HEX legacy values are not overwritten unless the user chooses a new color.

Install from `D:\Projects\me\time-attendance-web` with `Expand-Archive -Path "$env:USERPROFILE\Downloads\TimeAttendance_Frontend_P7_07A_Color_Picker_Fix.zip" -DestinationPath "." -Force`, then run `powershell -ExecutionPolicy Bypass -File .\scripts\apply-worktimes-color-picker.ps1`. The installer checks the exact original field and creates a `.bak` before editing. No change if the selector has already been installed.

Validate with `npm run typecheck`, `npm run build`; test Add/Edit/No color/Custom in Chrome. Do not commit the generated `.bak` file.
