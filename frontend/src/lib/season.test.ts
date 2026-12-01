import { describe, expect, it } from "vitest";

import { seasonStatus } from "./season";

describe("seasonStatus", () => {
  it("reports progress through the long rains", () => {
    const s = seasonStatus(new Date(2026, 2, 1));
    expect(s.name).toBe("Long rains");
    expect(s.detail).toMatch(/^Week 1 of 13/);
    expect(s.progress).toBe(0);
  });

  it("reports the short rains", () => {
    expect(seasonStatus(new Date(2026, 11, 20)).name).toBe("Short rains");
  });

  it("counts down to the next rains in the dry season", () => {
    const s = seasonStatus(new Date(2026, 8, 30));
    expect(s.name).toBe("Dry season");
    expect(s.detail).toBe("1 day until the short rains");
    expect(s.progress).toBeGreaterThan(0.9);
  });

  it("wraps from January to the long rains", () => {
    const s = seasonStatus(new Date(2026, 0, 15));
    expect(s.name).toBe("Dry season");
    expect(s.detail).toMatch(/until the long rains$/);
    expect(s.progress).toBeGreaterThan(0);
    expect(s.progress).toBeLessThan(1);
  });
});
