import { describe, expect, it } from "vitest";

import type { ChainRecordStatus } from "../api/client";
import { compareSeals, groupByMonth, lookupSeal, recordKind } from "./seal";

const A = "a".repeat(64);
const B = "b".repeat(64);

function rec(o: Partial<ChainRecordStatus>): ChainRecordStatus {
  return {
    id: 1, report_date: "2026-09-12", county_name: "Kisumu", facility_name: "F", confirmed_cases: 1,
    record_hash: A, computed_hash: A, previous_hash: "", expected_previous_hash: "",
    supersedes_id: null, is_superseded: false, self_valid: true, link_valid: true, valid: true, ...o,
  };
}

describe("recordKind", () => {
  it("ranks a content edit above a broken link above corrections", () => {
    expect(recordKind(rec({ self_valid: false, link_valid: false, valid: false }))).toBe("changed");
    expect(recordKind(rec({ link_valid: false, valid: false, supersedes_id: 3 }))).toBe("moved");
    expect(recordKind(rec({ supersedes_id: 3 }))).toBe("correction");
    expect(recordKind(rec({ is_superseded: true }))).toBe("corrected");
    expect(recordKind(rec({}))).toBe("safe");
  });
});

describe("compareSeals", () => {
  it("matches identical codes ignoring case and spaces", () => {
    const r = compareSeals("AB CD", "abcd");
    expect(r.match).toBe(true);
    expect(r.diff).toBe(0);
  });

  it("marks differing positions and pads the shorter side", () => {
    const r = compareSeals("abcd", "abxde");
    expect(r.diff).toBe(2);
    expect(r.left.map((c) => c.same)).toEqual([true, true, false, true, false]);
    expect(r.left[4].char).toBe("·");
    expect(r.match).toBe(false);
  });

  it("two empty codes are not a match", () => {
    expect(compareSeals("", "").match).toBe(false);
  });
});

describe("lookupSeal", () => {
  const records = [rec({ id: 1, record_hash: A }), rec({ id: 2, record_hash: B })];

  it("finds an exact seal", () => {
    expect(lookupSeal(A.toUpperCase(), records)).toEqual({ kind: "found", record: records[0] });
  });

  it("rejects codes of the wrong length or alphabet", () => {
    expect(lookupSeal("abc", records)).toEqual({ kind: "invalid", length: 3 });
    expect(lookupSeal("z".repeat(64), records).kind).toBe("invalid");
    expect(lookupSeal("   ", records)).toEqual({ kind: "empty" });
  });

  it("returns the closest seal when there's no exact match", () => {
    const typo = "b".repeat(63) + "c";
    const r = lookupSeal(typo, records);
    expect(r.kind).toBe("notFound");
    expect(r.kind === "notFound" && r.closest?.id).toBe(2);
  });
});

describe("groupByMonth", () => {
  it("groups consecutive records by report month", () => {
    const g = groupByMonth([
      rec({ id: 1, report_date: "2026-03-09" }),
      rec({ id: 2, report_date: "2026-03-20" }),
      rec({ id: 3, report_date: "2026-09-12" }),
    ]);
    expect(g.map((x) => [x.month, x.records.length])).toEqual([
      ["2026-03", 2],
      ["2026-09", 1],
    ]);
  });
});
