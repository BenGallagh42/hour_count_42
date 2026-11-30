# Version C design review — 30 November 2026

The user approved the off-white / charcoal / forest-green palette and the
Version C report layout, including the twelve-month prototype. Desktop is the
primary use case. This revision implements that approved design.

## Result

- Search is in the header; the viewed login stays above the report. Month/year
  controls form a compact group beside the heading. The time zone is below the
  report, with a visible explanation of its effect on month boundaries.
- The total and selected dates sit above the histogram and monthly ledger.
- The histogram shows up to twelve months. For longer histories its heading
  explicitly says “Latest 12 months”; the total and ledger cover the full period.
- The ledger is newest first, with independent scrolling, a visible scrollbar,
  a named keyboard-focusable region and a scrolling hint. Short lists shrink on
  compact layouts rather than reserving unnecessary empty space.
- Each month's full hit area reveals exact hours and minutes, including a month
  with zero time. Values are available on hover, focus and tap. Arrow keys,
  Home/End, Escape, blur and outside-pointer dismissal are supported. Tooltips
  remain visible while the pointer moves onto them.
- All labels remain available in English and French, with English the default.
- Appearance defaults to System and follows OS changes automatically. A header
  selector offers Light, Dark and System in both languages. Dark mode pairs
  charcoal surfaces with sage accents, light text and a light tooltip.
- The preference is stored in a one-year cookie and rendered on the server before
  the first paint. Switching appearance does not reload the report or its data.
  DM Sans is used for the interface and tabular numbers; Space Grotesk remains in
  the brand. Both fonts remain local. Reduced motion and forced colors are supported.

No API, OAuth, access-control, timezone-calculation or rounding code changed.
The Singapore Vercel region is unchanged.

## Review findings resolved

An independent native source/design review checked behavior and visual
consistency. It was a same-model review, not an external cross-model audit.

- The initial sage bars had insufficient graphical contrast on white. The final
  `#789781` bars provide 3.21:1 while preserving the approved palette.
- A centered tooltip arrow could point to the adjacent month when its box was
  clamped at the chart edge. The misleading arrow was removed; the complete
  selected column remains highlighted.
- Tooltip title capitalization also affected duration units. It now applies only
  to the month title; hours and minutes retain their correct casing.
- Axis label centers align with their corresponding grid lines.
- The dark palette uses separate semantic colors for surfaces, controls, errors,
  tooltips and shadows. Secondary text has 7.39:1 contrast on the report surface,
  chart bars 5.99:1, and tooltip units 5.69:1 against the light tooltip background.

## Verification

- 36 unit/integration tests: calculations, month boundaries, pagination, routes,
  sessions, authentication and 42 error handling.
- 12 Chrome browser scenarios: English/French persistence, OAuth initiation,
  native logout, period persistence, peer search, stale-request cancellation,
  long histories, loading/errors/zero state, reduced motion and keyboard access.
- New interaction coverage verifies exact hover values, tooltip pointer transfer,
  Escape without loss of focus, first/last-month keyboard navigation, edge
  containment, tap/outside dismissal, zero-time hit areas and independent monthly
  scrolling without API requests or changes to the total.
- Appearance checks cover live system changes, explicit overrides, reload and
  language persistence, logout, unchanged data-request counts, and a saved theme
  rendered with JavaScript disabled. Invalid theme cookies fall back to System.
- Viewports: 320, 390, 768, 1280 and 1440 pixels; both languages and system color
  preferences; 200% root text size, including a six-month chart at narrow widths.
- Production build, TypeScript and whitespace validation pass.
- Actual rendered screenshots are in ignored `test-results/design/`, including
  the three-month desktop report, the twelve-month French report, dark login and
  report screens, and enlarged-text mobile layouts.

Authenticated browser checks use explicit test sessions and API fixtures. A fresh
real 42 authorization and Safari/Firefox are not covered by this visual revision.
