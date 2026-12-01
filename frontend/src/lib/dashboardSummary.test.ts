import { describe, expect, it } from "vitest";

import type { CaseReport, County, ForecastRun, VaccineAllocation } from "../api/client";
import { buildAlerts, caseBuckets, comparePeriods, greeting, pctChange, riskMix } from "./dashboardSummary";

function report(o: Partial<CaseReport>): CaseReport {
  return {
    id: 1, county: 1, county_name: "Kisumu", facility: 1, facility_name: "F", report_date: "2026-01-05",
    confirmed_cases: 10, suspected_cases: 2, deaths: 0, reported_by: null, reported_by_username: null,
    supersedes: null, superseded_by_id: null, created_at: "", previous_hash: "", record_hash: "",
    ...o,
  };
}

function county(id: number, name: string): County {
  return { id, name, code: String(id), is_endemic_focus: true, population: 1000, boundary: null as never };
}

function forecast(o: Partial<ForecastRun>): ForecastRun {
  return {
    id: 1, county: 1, county_name: "Kisumu", forecast_period_start: "2026-02-01", forecast_period_end: "2026-02-28",
    predicted_cases: 500, risk_score: 0.9, model_name: "xgboost", model_version: "v1",
    generated_at: "2026-01-10T08:00:00Z", generated_by_username: "ana", ...o,
  };
}

function allocation(o: Partial<VaccineAllocation>): VaccineAllocation {
  return {
    id: 1, county: 1, county_name: "Kisumu", period_start: "2026-02-01", period_end: "2026-02-28",
    recommended_doses: 1000, based_on_forecast: 1, rationale: "", generated_at: "2026-01-11T08:00:00Z",
    generated_by_username: null, ...o,
  };
}

describe("greeting", () => {
  it("picks by local hour", () => {
    expect(greeting(new Date(2026, 0, 1, 9))).toBe("Good morning");
    expect(greeting(new Date(2026, 0, 1, 14))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 0, 1, 20))).toBe("Good evening");
  });
});

describe("caseBuckets", () => {
  it("groups by Monday-start week and fills gaps with zeros", () => {
    const rows = [
      report({ report_date: "2026-01-05", confirmed_cases: 3 }), // Mon
      report({ report_date: "2026-01-11", confirmed_cases: 4 }), // Sun, same week
      report({ report_date: "2026-01-21", confirmed_cases: 5 }), // two weeks later
    ];
    expect(caseBuckets(rows, "week").map((b) => [b.start, b.confirmed])).toEqual([
      ["2026-01-05", 7],
      ["2026-01-12", 0],
      ["2026-01-19", 5],
    ]);
  });

  it("groups by month across a year boundary and keeps the last N", () => {
    const rows = [
      report({ report_date: "2025-11-20" }),
      report({ report_date: "2026-01-03" }),
    ];
    const b = caseBuckets(rows, "month", 2);
    expect(b.map((x) => x.label)).toEqual(["Dec '25", "Jan '26"]);
  });

  it("is empty with no reports", () => {
    expect(caseBuckets([], "week")).toEqual([]);
  });
});

describe("comparePeriods / pctChange", () => {
  it("anchors windows on the latest report date", () => {
    const rows = [
      report({ report_date: "2026-01-14", confirmed_cases: 20, deaths: 1 }),
      report({ report_date: "2026-01-08", confirmed_cases: 20 }), // current window (8th–14th)
      report({ report_date: "2026-01-07", confirmed_cases: 10 }), // previous window
      report({ report_date: "2025-12-31", confirmed_cases: 99 }), // outside both
    ];
    const p = comparePeriods(rows, 7);
    expect(p.end).toBe("2026-01-14");
    expect(p.current).toEqual({ confirmed: 40, deaths: 1, reports: 2 });
    expect(p.previous).toEqual({ confirmed: 10, deaths: 0, reports: 1 });
    expect(pctChange(p.current.confirmed, p.previous.confirmed)).toBe(300);
  });

  it("has no change without a baseline", () => {
    expect(pctChange(5, 0)).toBeNull();
  });
});

describe("riskMix", () => {
  it("bands counties and counts the unforecast ones", () => {
    const counties = [county(1, "A"), county(2, "B"), county(3, "C")];
    const latest = new Map([
      [1, forecast({ county: 1, risk_score: 0.8 })],
      [2, forecast({ county: 2, risk_score: 0.1 })],
    ]);
    expect(riskMix(counties, latest)).toEqual({ high: 1, mid: 0, low: 1, none: 1, total: 3 });
  });
});

describe("buildAlerts", () => {
  it("leads with a report-safety alert when the seal check fails", () => {
    const chain = {
      valid: false, total_records: 2, broken_at_id: 1, reason: "edited",
      records: [{ valid: false }, { valid: true }] as never,
    };
    const alerts = buildAlerts({
      counties: [county(1, "Kisumu")],
      latest: new Map([[1, forecast({ county: 1, risk_score: 0.9 })]]),
      reports: [],
      allocations: [],
      chain,
    });
    expect(alerts[0]).toMatchObject({ id: "report-safety", href: "/chain-integrity", title: "1 report no longer matches its seal" });
  });

  it("puts high-risk counties first and flags missing allocations", () => {
    const counties = [county(1, "Kisumu"), county(2, "Kwale")];
    const latest = new Map([
      [1, forecast({ id: 10, county: 1, risk_score: 0.9 })],
      [2, forecast({ id: 11, county: 2, county_name: "Kwale", risk_score: 0.2, generated_at: "2026-01-12T00:00:00Z" })],
    ]);
    const alerts = buildAlerts({
      counties,
      latest,
      reports: [report({ county: 2, county_name: "Kwale", deaths: 2 })],
      allocations: [],
    });
    expect(alerts[0]).toMatchObject({ id: "risk-1", tone: "high", href: "/run-allocation" });
    expect(alerts[0].body).toMatch(/No vaccine doses/);
    expect(alerts[1]).toMatchObject({ id: "deaths-2", title: "Kwale: 2 deaths reported" });
    expect(alerts.some((a) => a.id === "forecast-11")).toBe(true);
  });

  it("skips placeholder forecasts and links funded counties to their page", () => {
    const counties = [county(1, "Kisumu"), county(2, "Kwale")];
    const latest = new Map([
      [1, forecast({ county: 1, risk_score: 0.9 })],
      [2, forecast({ county: 2, risk_score: 0.95, model_name: "placeholder_not_trained" })],
    ]);
    const alerts = buildAlerts({ counties, latest, reports: [], allocations: [allocation({ county: 1 })] });
    const risk = alerts.filter((a) => a.tone === "high");
    expect(risk.map((a) => a.id)).toEqual(["risk-1"]);
    expect(risk[0].href).toBe("/counties/1");
  });
});
