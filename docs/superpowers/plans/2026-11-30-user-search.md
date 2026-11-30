# User Search Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Search an exact 42 login and display their permitted monthly logtime.

**Architecture:** Shared login normalization, minimal 42 profile lookup, authenticated optional `login` query on the existing endpoint, and a submitted search target in the dashboard.

**Tech Stack:** Existing Next.js, React, TypeScript and tests; no new dependencies.

**Spec:** ../specs/2026-11-30-user-search.md

## Global Constraints

- EN/FR, period and time-zone selection, exact totals, Vercel sin1 remain intact.
- Viewer OAuth token stays server-side; upstream permissions apply; no anonymous search.

## Review Focus

- Invalid/anonymous lookup must not make an upstream request.
- A resolved login's ID determines locations; response must omit other profile data.
- 404/403/429 must show errors, never a zero total or previous person's data.
- Typing alone must not query; submit and returning to self must preserve period/time zone.
- Delayed responses must not overwrite the current searched person's results.

## Task 1

**Files:** create `src/lib/user-search.ts`; extend `src/lib/forty-two.ts`, `src/app/api/logtime/route.ts`, `src/app/dashboard.tsx`, `src/lib/i18n.ts`, `src/app/globals.css`, `README.md`, API/client/browser tests.

**Interfaces:** `normalizeLogin(value): string | null`; `FortyTwoClient.getUser(login): Promise<{id,login}>`; `/api/logtime?login=...` returns `user:{id,login}` alongside the existing period result; omitted login uses the current session.

- [x] Add and run failing tests for profile resolution, validation, error mapping, identity and response privacy.
- [x] Implement backend and run `npm test`.
- [x] Add and test the bilingual explicit-submit search, named results and return-to-self control.
- [x] Run build/typecheck/unit/browser tests; inspect mobile.
- Final check: fresh review before release.
- Release: commit, push and verify the production deployment.
