# Logtime 42

Scope confirmed: one small French web UI, 42 OAuth login, monthly logtime from September 2026 through the current month, ready for Vercel. Prioritize working API integration over design. No database, no separate accounts.

Chosen approach: Next.js App Router, Node runtime, encrypted HttpOnly cookie session. The 42 UID and secret are server-only environment variables. OAuth state is checked before exchanging the code. Each visitor can request only their own data.

Source: https://api.intra.42.fr/apidoc/2.0/locations/index.html documents `/v2/users/:user_id/locations`, timestamps `begin_at` / `end_at`, active filters, range filters, and pagination (100 records maximum per page). Auth: https://api.intra.42.fr/apidoc/guides/web_application_flow . Live end-to-end access still needs the user's 42 application credentials.

Calculation: fetch closed locations by end date, plus active locations, to include sessions starting before September. Paginate to completion or fail explicitly. Clip at September 1 and a fixed snapshot time, merge overlapping intervals, split at local calendar month boundaries (including DST), sum milliseconds before truncating each monthly total to complete minutes. Browser timezone by default, editable for campus timezone.

Plan:
- [x] Tests first for month boundaries, DST, overlapping and open sessions, seconds and invalid data; implement calculation.
- [x] Tests first for encrypted sessions, OAuth state, pagination and errors; implement API/auth routes.
- [x] Add a small responsive page, readable month totals, loading/error/logout states.
- [x] Run tests, TypeScript, production build and browser check; document the four deployment variables and callback URL.

Review: read active sessions before closed sessions and extend the closed query through retrieval time, then clamp the calculation to the original snapshot. A regression test catches sessions closing just after that snapshot. A fresh reviewer found the browser logout Origin affected by no-referrer; the real Chrome test reproduced failure before switching to same-origin referrer policy.

Verified on 2026-11-30: 22 unit/integration tests passed; TypeScript passed; Next.js production build passed; 2 Chrome browser tests passed. Mobile login/dashboard screenshots inspected. All provider responses in integration/browser tests are simulated. No real 42 credentials were available, and nothing has been deployed.

Delivery: local repository, no secrets committed. A real 42 login cannot be certified until the application credentials and registered redirect URL exist.
