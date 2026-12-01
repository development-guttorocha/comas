import assert from "node:assert/strict";
import test from "node:test";
import { calendarMonth, calendarToday, calendarWeek, isCalendarDate, shiftCalendarDate, shiftCalendarMonth } from "./calendar";

test("accepts only real civil dates in ISO format", () => {
  assert.equal(isCalendarDate("2028-02-29"), true);
  for (const invalid of ["2026-02-29", "0000-12-31", "2026-11-3", "2026-04-31", "2026-01-01T00:00:00Z", null]) {
    assert.equal(isCalendarDate(invalid), false);
  }
});

test("a week starts on Monday and preserves dates across the month boundary", () => {
  assert.deepEqual(calendarWeek("2026-11-01"), [
    "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01",
  ]);
  assert.equal(shiftCalendarDate("2026-12-28", 7), "2027-01-04");
});

test("the current editorial day follows São Paulo at midnight", () => {
  assert.equal(calendarToday(new Date("2026-11-28T02:59:59Z")), "2026-11-27");
  assert.equal(calendarToday(new Date("2026-11-28T03:00:00Z")), "2026-11-28");
});

test("a month grid keeps Monday-first weeks and adjacent dates across years", () => {
  const november = calendarMonth("2026-11-29");
  assert.equal(november.length, 42);
  assert.equal(november[0], "2026-10-26");
  assert.equal(november.at(-1), "2026-12-06");
  assert.equal(shiftCalendarMonth("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftCalendarMonth("2027-01-31", -1), "2026-12-01");
  assert.equal(calendarMonth("2028-02-15").includes("2028-02-29"), true);
});
