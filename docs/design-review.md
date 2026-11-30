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
- The chosen light palette is consistent across system appearances. DM Sans is
  used for the interface and tabular numbers; Space Grotesk remains in the brand.
  Both fonts remain local. Reduced motion and forced colors are supported.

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

## Verification

- 36 unit/integration tests: calculations, month boundaries, pagination, routes,
  sessions, authentication and 42 error handling.
- 9 Chrome browser scenarios: English/French persistence, OAuth initiation,
  native logout, period persistence, peer search, stale-request cancellation,
  long histories, loading/errors/zero state, reduced motion and keyboard access.
- New interaction coverage verifies exact hover values, tooltip pointer transfer,
  Escape without loss of focus, first/last-month keyboard navigation, edge
  containment, tap/outside dismissal, zero-time hit areas and independent monthly
  scrolling without API requests or changes to the total.
- Viewports: 320, 390, 768, 1280 and 1440 pixels; both languages and system color
  preferences; 200% root text size, including a six-month chart at narrow widths.
- Production build, TypeScript and whitespace validation pass.
- Actual rendered screenshots are in ignored `test-results/design/`, including
  the three-month desktop report and the twelve-month French report.

Authenticated browser checks use explicit test sessions and API fixtures. A fresh
real 42 authorization and Safari/Firefox are not covered by this visual revision.
