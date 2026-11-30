# Search another user's logtime

Requested behavior: signed-in visitors can enter an exact 42 login, see that person's total and monthly logtime for the existing selected period/time zone, and return to their own hours. Keep EN default and FR translations.

Approach: add an explicit-submit search field to the current dashboard, with no autocomplete or new dependency. Resolve the login through `/v2/users/:login` using the viewer's OAuth token, then query locations by the returned numeric ID. The [official locations documentation](https://api.intra.42.fr/apidoc/2.0/locations/index.html) accepts a user ID or slug; API access decisions remain authoritative.

Keep authentication required, all responses uncached, and return only the requested login/ID plus existing aggregate totals. Retain errors for forbidden/expired/rate-limited access and distinguish invalid input and not-found users. Normalize case, surrounding whitespace and one optional @; validate a bounded path-safe login. Show whose results are loaded and never show a previous user's totals under a new login. Keep the selected period, but don't persist searched logins across reloads.
