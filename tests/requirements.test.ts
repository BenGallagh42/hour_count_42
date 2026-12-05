import assert from "node:assert/strict";
import { test } from "node:test";
import { applyRequirements } from "../src/lib/requirements";

const h = (hours: number) => hours * 60;
const hundred = () => h(100);
const months = (entries: [string, number][]) => entries.map(([month, hours]) => ({ month, minutes: h(hours) }));

test("extra hours roll forward month after month until used up", () => {
  const result = applyRequirements(months([["2026-10", 130], ["2026-11", 80], ["2026-12", 95], ["2027-01", 90]]), hundred, "2027-02");
  assert.deepEqual(result.map(month => month.carriedIn), [0, h(30), h(10), h(5)]);
  assert.deepEqual(result.map(month => month.status), ["met", "met", "met", "short"]);
  assert.deepEqual(result.map(month => month.carriedOut), [h(30), h(10), h(5), 0]);
  assert.equal(result[3].missing, h(5));
});

test("hours before October 2026 never carry over", () => {
  const [september, october] = applyRequirements(months([["2026-09", 150], ["2026-10", 100]]), hundred, "2026-12");
  assert.equal(september.status, "met");
  assert.equal(september.carriedOut, 0);
  assert.equal(october.carriedIn, 0);
  assert.equal(october.carriedOut, 0);
});

test("a short month resets the carry instead of creating a debt", () => {
  const [october, november] = applyRequirements(months([["2026-10", 70], ["2026-11", 110]]), hundred, "2026-12");
  assert.equal(october.status, "short");
  assert.equal(october.missing, h(30));
  assert.equal(october.carriedOut, 0);
  assert.equal(november.carriedIn, 0);
  assert.equal(november.status, "met");
  assert.equal(november.carriedOut, h(10));
});

test("the month in progress shows the hours left", () => {
  const [, november] = applyRequirements(months([["2026-10", 130], ["2026-11", 50]]), hundred, "2026-11");
  assert.equal(november.status, "inProgress");
  assert.equal(november.counted, h(80));
  assert.equal(november.missing, h(20));
});

test("a zero requirement is met and carries everything logged", () => {
  const [october] = applyRequirements(months([["2026-10", 12]]), () => 0, "2026-12");
  assert.equal(october.status, "met");
  assert.equal(october.required, 0);
  assert.equal(october.carriedOut, h(12));
});

test("each month uses its own requirement", () => {
  const requiredFor = (month: string) => month === "2026-11" ? h(80) : h(100);
  const [, november] = applyRequirements(months([["2026-10", 110], ["2026-11", 60]]), requiredFor, "2026-12");
  assert.equal(november.required, h(80));
  assert.equal(november.counted, h(70));
  assert.equal(november.status, "short");
  assert.equal(november.missing, h(10));
});

test("whole minutes are used as shown", () => {
  const [october] = applyRequirements([{ month: "2026-10", minutes: 6001 }], hundred, "2026-12");
  assert.equal(october.logged, 6001);
  assert.equal(october.carriedOut, 1);
});

test("French carry-over notes agree in number", async () => {
  const { messages } = await import("../src/lib/i18n");
  assert.equal(messages.fr.includes("1 h", "octobre", 60), "Dont 1 h reportée d’octobre.");
  assert.equal(messages.fr.includes("1 h 30 min", "novembre", 90), "Dont 1 h 30 min reportée de novembre.");
  assert.equal(messages.fr.includes("30 h", "août", 1800), "Dont 30 h reportées d’août.");
});
