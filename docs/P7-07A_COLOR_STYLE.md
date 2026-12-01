# P7-07A — Worktimes Color Label styling

UI-only follow-up after Worktimes CRUD and color picker acceptance.

- Applies scoped styles only to `#wt-color-preset` and the native Worktimes color input.
- Does not change JSX, HEX values, API calls, permissions, database, or other CRUD pages.
- Runs idempotently by checking a CSS marker.
- Requires the prior P7-07A color picker to be installed.

From the frontend WEB root (`D:\Projects\me\time-attendance-web`):

```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\TimeAttendance_Frontend_P7_07A_Color_Style_Fix.zip" -DestinationPath "." -Force
powershell -ExecutionPolicy Bypass -File .\scripts\apply-worktimes-color-style.ps1
npm run typecheck
npm run build
```

Manual acceptance: Add/Edit Worktime, open color preset dropdown, select preset and custom color, confirm alignment, focus and disabled styles. CRUD behavior remains unchanged.
