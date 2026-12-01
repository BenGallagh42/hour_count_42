import assert from "node:assert/strict";
import { test } from "node:test";
import { adjacentMonth, buildSchedule } from "../src/lib/planner";
import { readMonthPlan, settingsForMonth, updatedMonth, type PlanBook } from "../src/lib/planner-settings";

const weekdays = [1, 2, 3, 4, 5];
const target = { targetMinutes: 6000, weekdays };

test("100 hours across four full Monday–Friday weeks is five hours per campus day", () => {
  const plan = buildSchedule("2027-02", target, 0, "UTC", new Date("2027-01-20T12:00Z"));
  assert.equal(plan.campusDays, 20);
  assert.equal(plan.remaining, 6000);
  assert.equal(plan.unallocated, 0);
  assert.deepEqual(plan.weeks.map(week => week.reduce((sum, day) => sum + day.minutes, 0)), [1500, 1500, 1500, 1500]);
  assert.ok(plan.weeks.flat().every(day => day.minutes === (day.weekday <= 5 ? 300 : 0)));
});

test("partial weeks and personal days off preserve every remaining minute after recorded hours", () => {
  const plan = buildSchedule("2026-12", { ...target, weekdays: [3, 6] }, 5117, "UTC", new Date("2026-12-23T12:00Z"));
  assert.deepEqual(plan.weeks.flat().filter(day => day.minutes).map(day => [day.day, day.minutes]), [[23, 295], [26, 294], [30, 294]]);
  assert.equal(plan.weeks.flat().find(day => day.today)?.day, 23);
  assert.equal(plan.remaining, 883);
});

test("a short first day hands excess time to the next campus day, using campus midnight", () => {
  const settings = { targetMinutes: 100, weekdays: [4, 5] };
  const now = new Date("2027-02-25T16:50Z"); // 23:50 Thursday in Bangkok
  const plan = buildSchedule("2027-02", settings, 0, "Asia/Bangkok", now);
  assert.deepEqual(plan.weeks.flat().filter(day => day.minutes).map(day => [day.day, day.minutes]), [[25, 10], [26, 90]]);
  const afterMidnight = buildSchedule("2027-02", settings, 0, "Asia/Bangkok", new Date("2027-02-25T17:00Z"));
  assert.equal(afterMidnight.campusDays, 1);
  assert.equal(afterMidnight.weeks.flat().find(day => day.today)?.minutes, 100);
});

test("capacity follows daylight saving and reports minutes that cannot fit", () => {
  const plan = buildSchedule("2027-03", { ...target, weekdays: [7] }, 0, "America/New_York", new Date("2027-03-01T12:00Z"));
  assert.equal(plan.weeks.flat().find(day => day.day === 14)?.minutes, 23 * 60);
  assert.equal(plan.unallocated, 5 * 60);
  assert.equal(plan.weeks.flat().reduce((sum, day) => sum + day.minutes, plan.unallocated), target.targetMinutes);
});

test("leap days, year rollover, no remaining campus days, and completed goals", () => {
  assert.equal(adjacentMonth("2027-12", 1), "2028-01");
  assert.equal(adjacentMonth("2028-01", -1), "2027-12");
  const now = new Date("2028-02-28T16:00Z");
  const lastDay = buildSchedule("2028-02", { ...target, weekdays: [2] }, 5900, "Asia/Bangkok", now);
  assert.deepEqual(lastDay.weeks.flat().filter(day => day.minutes).map(day => [day.day, day.minutes]), [[29, 100]]);
  for (const days of [[], [7]]) {
    const unavailable = buildSchedule("2028-02", { ...target, weekdays: days }, 5900, "Asia/Bangkok", now);
    assert.equal(unavailable.campusDays, 0);
    assert.equal(unavailable.unallocated, 100);
  }
  const met = buildSchedule("2028-02", target, 6100, "Asia/Bangkok", now);
  assert.equal(met.remaining, 0);
  assert.ok(met.weeks.flat().every(day => day.minutes === 0));
});

test("published defaults apply forward and each saved month retains its own target and weekdays", () => {
  const book: PlanBook = {};
  const january = { targetMinutes: 4800, weekdays: [2, 3, 4, 5, 6] };
  const february = { targetMinutes: 7200, weekdays: [1, 7] };
  book["2027-02"] = updatedMonth(undefined, february, false);
  book["2027-01"] = updatedMonth(undefined, january, true);
  book["2027-03"] = updatedMonth(undefined, target, true);
  assert.deepEqual(settingsForMonth(book, "2026-12"), target);
  assert.deepEqual(settingsForMonth(book, "2027-01"), january);
  assert.deepEqual(settingsForMonth(book, "2027-02"), february);
  assert.deepEqual(settingsForMonth(book, "2027-04"), target);
  book["2027-03"] = updatedMonth(book["2027-03"], february, false);
  assert.deepEqual(settingsForMonth(book, "2027-04"), target);
  assert.deepEqual(readMonthPlan(JSON.stringify(book["2027-03"])), book["2027-03"]);
  assert.equal(readMonthPlan("damaged"), undefined);
  assert.equal(readMonthPlan(JSON.stringify({ settings: { targetMinutes: -1, weekdays: [9] } })), undefined);
});
