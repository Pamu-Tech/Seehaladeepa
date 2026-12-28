import { describe, expect, it } from "vitest";
import { assertYear, centuryRange, compareDates, formatDate, formatNumber, orderConflicts, yearsBetween, type HistoricalDate } from "@/domain/dates";

const cal = (earliest: number, latest = earliest, approximate = false): HistoricalDate => ({ kind: "calendar", earliest, latest, precision: "year", approximate });
const century = (earliest: number, latest: number): HistoricalDate => ({ kind: "calendar", earliest, latest, precision: "century", approximate: false });
const cave: HistoricalDate = { kind: "cal-bp", oldest: 48000, youngest: 34000, approximate: true };

describe("historical dates", () => {
  it("has no year zero", () => {
    expect(() => assertYear(0)).toThrow("no year 0");
    expect(yearsBetween(-1, 1)).toBe(1);
    expect(yearsBetween(-543, 1950)).toBe(2492);
  });
  it("turns centuries into year ranges on both sides of the era", () => {
    expect(centuryRange(14)).toEqual({ earliest: 1301, latest: 1400 });
    expect(centuryRange(1)).toEqual({ earliest: 1, latest: 100 });
    expect(centuryRange(-1)).toEqual({ earliest: -100, latest: -1 });
    expect(centuryRange(-6)).toEqual({ earliest: -600, latest: -501 });
  });
  it("orders BCE, CE and radiocarbon dates together", () => {
    expect(compareDates(cal(-543), cal(-300))).toBe(-1);
    expect(compareDates(cal(5), cal(-5))).toBe(1);
    expect(compareDates(cave, cal(-543))).toBe(-1);
  });
  it("claims no order for overlapping or unknown dates", () => {
    expect(compareDates(century(301, 433), century(401, 600))).toBe(0);
    expect(compareDates({ kind: "unknown" }, cal(1))).toBe(0);
  });
  it("lists only the pairs that are certainly the wrong way round", () => {
    expect(orderConflicts([cal(-543), cave, century(401, 600), century(301, 433)])).toEqual([[0, 1]]);
  });
  it("groups thousands exactly as the browser would", () => {
    for (const locale of ["en-GB", "si-LK", "ta-LK"]) for (const n of [0, 999, 1000, 2492, 48000, 99999]) expect(formatNumber(n)).toBe(new Intl.NumberFormat(locale).format(n));
  });
  it("writes dates in each language without hiding uncertainty", () => {
    expect(formatDate(cal(-543, -543, true))).toBe("c. 543 BCE");
    expect(formatDate(century(301, 500))).toBe("4th–5th century CE");
    expect(formatDate(century(1001, 1300))).toBe("11th–13th century CE");
    expect(formatDate(cal(-20, 30))).toBe("20 BCE – 30 CE");
    expect(formatDate(cave)).toBe("c. 48,000–34,000 years ago");
    expect(formatDate(cal(-543), "si")).toContain("543");
    expect(formatDate({ kind: "unknown" }, "ta")).not.toBe(formatDate({ kind: "unknown" }));
  });
});
