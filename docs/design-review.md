# Logtime design review — 30 November 2026

Status: DONE. Desktop is the primary use case, as clarified by the user during
implementation. Mobile retains every function. Overall review: Good.

## Direction and baseline

This is a small hybrid sign-in page and data application for 42 students. Its job
is to make a selected period's total and monthly connection time easy to read.
The signature is a continuous time ledger: a large exact total beside a monthly
histogram, followed by aligned monthly values and relative bars.

The original view communicated a straightforward utility, but its narrow dark
column gave filters more space than results. First attention went to the brand,
large heading and sign-in button. The dashboard offered little visual comparison
between months. The language switch targets were smaller than 44px.

The new view uses Space Grotesk for headings and numbers and DM Sans for UI text,
hosted locally with their licenses. Desktop controls are grouped compactly above
the result. The same hierarchy adapts to small widths; appearance follows the OS.
The sign-in preview is explicitly labelled “Sample data” in both languages.

## Findings and fixes

| Finding | Impact | Resolution | Verification |
| --- | --- | --- | --- |
| Narrow desktop column; weak distinction between controls and data | High | Wider layout, grouped controls, total and histogram side by side | Desktop captures at 1280 and 1440px |
| Small language-switch targets | High | Minimum 44×44px controls, visible focus, pressed state | Source and keyboard/browser checks |
| Long-history month labels collide at small widths or 200% text | Medium | Sparse tick labels determined by available space; retain every bar and all table values | 12-month and 6-month French chart checks |
| Enlarged totals and table values can be clipped | High | Container-relative total size, wrapping duration groups and reflowing table rows | 320px and 768px with root font size 200% |
| Whole-hour chart annotations discard minutes | Medium | Explicit approximate decimal-hour annotations; exact h/min tooltips and table | 59-minute month and existing exact-value checks |
| Expanded calculation details can consume the footer width | Medium | Bounded grid columns and stacked compact layout | Expanded disclosure at large text sizes |

No deferred source findings. No API, OAuth, permission or minute-calculation
changes. The Vercel region remains Singapore.

## Apple reference application

- `layout.md › Visual hierarchy`: “Order content by relative importance.” The total
  is the visual anchor; related controls and data share a clear alignment.
- `layout.md › Adaptability`: content reflows at large text sizes rather than
  hiding the exact minutes.
- `accessibility.md › Vision / Mobility`: 44px controls, keyboard focus, accessible
  field labels, non-color status labels and measured contrast.
- `typography.md › Conveying hierarchy`: two type families with separate roles;
  tabular numerals keep data columns stable.
- `dark-mode.md › Best practices`: follow the system appearance; separate semantic
  surface and text colors for both modes.
- `charting-data.md › Designing effective charts`: familiar zero-based bars,
  explicit latest-12-month scope, full values in the adjacent accessible table.
- `loading.md › Best practices`: show content-shaped placeholders immediately and
  keep period/search controls usable.
- `motion.md › Providing feedback`: no decorative entrances; only short control
  feedback and a loading indicator, disabled with reduced motion.

These are web adaptations of the HIG principles, not native Apple navigation.
Computed secondary-text contrast on the surface: 5.48:1 light and 7.51:1 dark.
Action/surface contrast: 6.48:1 light and 7.65:1 dark.

## Verification evidence

- `npm test`: 36 passing tests for calculations, routes, sessions and 42 API handling.
- `npm run test:browser`: 7 passing browser scenarios, including existing OAuth
  start/logout, language persistence, period selection, peer search and cancellation
  of stale responses. Added long history, zero/error/loading, reduced motion,
  keyboard access, chart-label collisions and enlarged-text checks.
- `npm run typecheck`, `npm run build`, `git diff --check`: pass.
- Actual Chrome screenshots at 320, 390, 768, 1280 and 1440px; light/dark and
  English/French checks. Desktop is the design priority.
- GStack browser: before/after desktop captures, accessible control snapshot and
  no console errors on the sign-in page. Aside is unavailable, so the bundled
  GStack browser was used. Authenticated state screenshots use the project's
  Playwright browser with explicit test sessions and API fixtures.
- Two independent source-review agents evaluated design consistency and behavior.
  Findings were fixed and covered by browser checks. Both reviews used the same
  model family; this was not a cross-model review.

Screenshots are generated under ignored `test-results/design/`; review copies and
GStack before/after images were saved locally in `/tmp/logtime42-design/`.
No user credentials or real personal history appear in these artifacts.

Limits: Safari/Firefox and a fresh real 42 authorization were not exercised in
this visual pass. Existing production OAuth behavior was preserved; the user had
previously confirmed that login and their hours worked.

## Craft assessment

Subjective visual score: 6/10 → 8.5/10. The result has a consistent typography and
color system, clear data hierarchy, familiar controls and complete non-happy-path
states. The data itself supplies the visual interest; no decorative card grid,
invented goals, stock artwork or ornamental animation was added. Deterministic
design detector not run; review was source- and screenshot-based.

Project implementation note: long-period tick density needs to depend on both
available width and text size. Container queries in rem units cover the enlarged
text case that a viewport-only breakpoint misses.
