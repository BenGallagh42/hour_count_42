# Selectable logtime period

Approved behavior: choose a starting month and year, show the total from its first day through the current snapshot, and retain the monthly breakdown. September 2026 is the default. English and French remain available.

Approach: extend the existing locations query and interval calculator; use separate month/year selects so the picker works in Safari as well as Chrome. Keep the chosen period in local storage, like the time zone. No dependencies or authentication changes.

Implementation decisions: accept months from January 1970 through the current month in the selected time zone. Reject invalid/future input before calling 42. Preserve zero months, local/DST boundaries, overlap merging and active-session clipping. Sum milliseconds before rounding the overall total to minutes. On fetch failure, show an error instead of a partial total.
