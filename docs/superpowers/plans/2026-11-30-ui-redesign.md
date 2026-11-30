# Logtime visual redesign

Scope: the existing sign-in page and authenticated dashboard, including peer lookup,
period selection, both languages and every result state. Keep OAuth, API permissions,
minute arithmetic and the Singapore deployment region unchanged.

## Direction: a readable time ledger

The first view should answer “how much time have I spent at 42?” before asking the
user to operate settings. Use a generous canvas, precise numerical typography and a
single monthly histogram as the visual signature. No goals, invented streaks or
percentage changes. The sign-in preview is explicitly labelled as sample data.

Baseline: the narrow dark column places search, period and timezone before results.
The result is pushed below the first screen on mobile; controls and data have similar
visual weight, and the language targets are small. Keep the straightforward labels,
exact hours/minutes and clear account identity.

### Tokens

| Role | Light | Dark |
| --- | --- | --- |
| Canvas | #F3F6F9 | #101922 |
| Surface | #FFFFFF | #18242F |
| Text | #172B3B | #E9F0F7 |
| Secondary text | #5B6B7A | #A5B5C4 |
| Action / data | #2456C8 | #92B4FF |
| Supporting data | #337F89 | #80C5CB |

Measured contrast: secondary text on surface 5.48:1 light / 7.51:1 dark;
action on surface 6.48:1 / 7.65:1. Primary text on canvas 13.40:1 light.
DM Sans for controls and prose; Space Grotesk for headings and tabular numbers.
Locally hosted WOFF2 files, OFL licenses included. Body 16–18px, labels 13–14px,
section titles 20–24px, dashboard title 36–44px, total 48–76px.

Desktop:
```
42 logtime                                        EN FR   Sign out

Your logtime                                      Search by 42 login
@login                                           [ login       Search ]

Count from [Month] [Year]     Time zone [campus]         [Refresh]
┌────────────────────────────────────────────────────────────────┐
│ Total                 Monthly histogram                        │
│ 390 h 53 min          labelled months / real quantities         │
│ September → today                                              │
├────────────────────────────────────────────────────────────────┤
│ Month                 Relative time                 h / min    │
│ September             ███████████                   130 h 42   │
│ October               █████████████                 157 h 37   │
│ November · in progress █████████                     102 h 34   │
└────────────────────────────────────────────────────────────────┘
Updated…                  How is it calculated? (disclosure)
```

Compact: header, title/account + refresh, period row, total, chart, monthly rows.
Search remains visible near the heading. Timezone is a labelled native select;
no modal or new navigation. Controls wrap at narrow widths and large text sizes.

Design review against the brief: avoid a row of generic metric cards. The total,
histogram and month list belong to one continuous data sheet. No gratuitous clock
illustration, fake activity ring, gradient backdrop or copied Apple chrome. The
Apple references inform readability, control sizes and adaptation rather than a
native-app imitation.

## Implementation and verification

1. Build semantic palette, local type, header and sign-in preview.
2. Recompose controls and data sheet; preserve all existing fetch/state safeguards.
3. Add matching loading, zero-time and error treatments. Follow system appearance;
   support reduced motion, increased contrast, keyboard focus and 200% text.
4. Run existing unit and browser tests. Add focused UI checks for new data displays,
   extreme values, empty/error/loading, keyboard access and responsive overflow.
5. Inspect actual screenshots at 320, 390, 768 and 1440px in both appearances and
   both languages. GStack visual audit plus independent source/accessibility review.
6. Commit, push and verify the production deployment.

References read: Apple HIG accessibility (Vision / Mobility), layout (Visual
hierarchy / Adaptability), typography (Conveying hierarchy), color (Inclusive
color), designing-for-iOS (Best practices), dark-mode (Best practices),
charting-data (Designing effective charts), search-fields (inline search), loading
(Best practices), motion (Providing feedback), plus cross-platform translation.
GStack design-review: baseline → visual and interaction audit → fixes → screenshot
verification. Use the bundled GStack browser because Aside is unavailable.
