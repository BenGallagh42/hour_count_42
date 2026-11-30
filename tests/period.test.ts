import assert from "node:assert/strict";
import { test } from "node:test";
import { currentMonth, isValidStartMonth } from "../src/lib/period";

test("the latest selectable month follows the selected time zone at a year boundary", () => {
  const now = new Date("2026-12-31T18:00:00Z");
  assert.equal(currentMonth("Asia/Bangkok", now), "2027-01");
  assert.equal(currentMonth("America/New_York", now), "2026-12");
  assert.equal(isValidStartMonth("2027-01", currentMonth("Asia/Bangkok", now)), true);
  assert.equal(isValidStartMonth("2027-01", currentMonth("America/New_York", now)), false);
});
