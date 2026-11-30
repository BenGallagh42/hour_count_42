# Selectable Period Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Show a selectable starting month and an exact total through today.

**Architecture:** Share lightweight period validation between the browser and API. Extend the existing Temporal calculator with a start month and aggregate totals; keep API reads scoped to the authenticated user.

**Tech Stack:** Existing Next.js, React, TypeScript, Temporal, node:test and Playwright.

**Spec:** ../specs/2026-11-30-selectable-period.md

## Global Constraints

- September 2026 default; EN/FR; existing 42 OAuth and Vercel sin1 configuration.
- No new dependencies; no partial totals on API failure.

## Review Focus

- Earlier months must reach the actual API query (route test).
- Fractional minutes across months must survive aggregation (calculator test).
- Invalid/future dates must not trigger upstream requests (route test).
- Selected time zone decides the current month and period boundary (calculator/route tests).
- Period changes must persist, translate and replace previous totals (browser test).

## Task 1: Period calculation and UI

**Files:** Create `src/lib/period.ts`; modify `src/lib/logtime.ts`, `src/app/api/logtime/route.ts`, `src/app/dashboard.tsx`, `src/lib/i18n.ts`, `src/app/globals.css`, `README.md`; extend `tests/logtime.test.ts`, `tests/routes.test.ts`, `tests/browser/app.spec.ts`.

**Interfaces:** `currentMonth(timeZone, now?)`, `isValidStartMonth(value, maximum?)`; `startOfTracking(timeZone, startMonth?)`; `calculateLogtime(locations, {timeZone, now, startMonth?})` returns `startMonth`, `totalMinutes` and `totalMilliseconds` alongside existing fields. API accepts `start=YYYY-MM` and returns error code `period` for bad dates.

- [x] Write and run failing calculator and route tests: July selection clips June, cross-month seconds sum correctly, invalid dates get 400, Bangkok boundary reaches 42.
- [x] Implement helpers, calculator totals and validated API parameter; run `npm test`.
- [x] Add month/year selectors, persisted preference, bilingual total card and date-independent landing copy; extend browser tests with July and current-month selections.
- [x] Run `npm run build`, `npm run typecheck`, `npm test`, `npm run test:browser`; inspect mobile screenshots.
- [x] Review diff and commit. Fresh review found a skipped-midnight month-boundary bug; a regression test reproduced it before the fix.
- Release verification: push and confirm the Vercel production deployment.
