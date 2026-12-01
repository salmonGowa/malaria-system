import type { CaseReport, ChainVerificationResult, County, ForecastRun, VaccineAllocation } from "../api/client";
import { formatDayLabel, formatNumber, formatPeriod, riskBand } from "./format";

/** Pure helpers behind the Dashboard's overview layout (greeting header,
 * stat tiles with period-over-period change, risk mix donut, alerts feed).
 * Kept out of the component so they're unit-testable — see
 * dashboardSummary.test.ts. */

export type Band = "high" | "mid" | "low";
type Thresholds = { riskHigh: number; riskMid: number };

const DAY_MS = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** UTC midnight for a bare "YYYY-MM-DD" — no viewer-timezone shift. */
function dayTs(iso: string): number {
  return Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
}

function isoDay(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export type Granularity = "week" | "month";

export interface CaseBucket {
  /** ISO date the bucket starts on (Monday for weeks, the 1st for months). */
  start: string;
  label: string;
  confirmed: number;
  suspected: number;
}

/** Confirmed/suspected cases per ISO week (Monday start) or calendar month,
 * the last `limit` buckets ending at the latest report. Empty buckets inside
 * that range are kept as zeros so gaps in reporting read as gaps. */
export function caseBuckets(reports: CaseReport[], granularity: Granularity, limit = 12): CaseBucket[] {
  if (reports.length === 0) return [];

  const keyOf = (iso: string): string => {
    if (granularity === "month") return `${iso.slice(0, 7)}-01`;
    const ts = dayTs(iso);
    const dow = (new Date(ts).getUTCDay() + 6) % 7; // Monday = 0
    return isoDay(ts - dow * DAY_MS);
  };
  const next = (start: string): string => {
    if (granularity === "week") return isoDay(dayTs(start) + 7 * DAY_MS);
    const [y, m] = start.split("-").map(Number);
    return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  };

  const sums = new Map<string, { confirmed: number; suspected: number }>();
  let last = "";
  for (const r of reports) {
    const k = keyOf(r.report_date);
    const e = sums.get(k) ?? { confirmed: 0, suspected: 0 };
    e.confirmed += r.confirmed_cases;
    e.suspected += r.suspected_cases;
    sums.set(k, e);
    if (k > last) last = k;
  }
  const first = [...sums.keys()].sort()[0];

  const out: CaseBucket[] = [];
  for (let k = first; k <= last; k = next(k)) {
    const e = sums.get(k) ?? { confirmed: 0, suspected: 0 };
    const [y, m, d] = k.split("-").map(Number);
    const label = granularity === "month" ? `${MONTHS[m - 1]} '${String(y).slice(2)}` : `${d} ${MONTHS[m - 1]}`;
    out.push({ start: k, label, ...e });
  }
  return out.slice(-limit);
}

export interface WindowTotals {
  confirmed: number;
  deaths: number;
  reports: number;
}

export interface PeriodComparison {
  /** Last day of the current window — the latest report date. */
  end: string | null;
  current: WindowTotals;
  previous: WindowTotals;
}

/** Totals for the `days`-day window ending on the latest report date, and
 * the same-length window before it. Anchored to the data, not "today", so
 * a dataset whose latest report is weeks old still compares like-for-like. */
export function comparePeriods(reports: CaseReport[], days = 7): PeriodComparison {
  const empty = (): WindowTotals => ({ confirmed: 0, deaths: 0, reports: 0 });
  const current = empty();
  const previous = empty();
  if (reports.length === 0) return { end: null, current, previous };

  const endTs = Math.max(...reports.map((r) => dayTs(r.report_date)));
  const curStart = endTs - (days - 1) * DAY_MS;
  const prevStart = curStart - days * DAY_MS;

  for (const r of reports) {
    const ts = dayTs(r.report_date);
    const bucket = ts >= curStart ? current : ts >= prevStart ? previous : null;
    if (!bucket) continue;
    bucket.confirmed += r.confirmed_cases;
    bucket.deaths += r.deaths;
    bucket.reports += 1;
  }
  return { end: isoDay(endTs), current, previous };
}

/** Percent change, or null when there's no prior baseline to compare to. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export interface RiskMix {
  high: number;
  mid: number;
  low: number;
  /** Counties with no forecast on record. */
  none: number;
  total: number;
}

export function riskMix(counties: County[], latest: Map<number, ForecastRun>, thresholds?: Thresholds): RiskMix {
  const mix: RiskMix = { high: 0, mid: 0, low: 0, none: 0, total: counties.length };
  for (const c of counties) {
    const f = latest.get(c.id);
    if (!f) mix.none += 1;
    else mix[riskBand(f.risk_score, thresholds)] += 1;
  }
  return mix;
}

export type AlertTone = "high" | "mid" | "low" | "info";

export interface DashboardAlert {
  id: string;
  tone: AlertTone;
  tag: string;
  title: string;
  body: string;
  /** ISO timestamp/date used for ordering and the "when" label. */
  when: string;
  href?: string;
}

/** A short, prioritised feed built from what's already on the dashboard:
 * high-risk counties, deaths in the latest reporting week, high-risk
 * counties with no allocation, and the most recent forecast/allocation runs.
 * Ordered by severity, then recency. */
export function buildAlerts(input: {
  counties: County[];
  latest: Map<number, ForecastRun>;
  reports: CaseReport[];
  allocations: VaccineAllocation[];
  thresholds?: Thresholds;
  /** Result of the report safety check (hash chain), when it has loaded. */
  chain?: ChainVerificationResult | null;
  limit?: number;
}): DashboardAlert[] {
  const { counties, latest, reports, allocations, thresholds, chain, limit = 6 } = input;
  const alerts: DashboardAlert[] = [];

  // A broken seal undermines every number on the page, so it leads the feed.
  if (chain && !chain.valid) {
    const bad = chain.records.filter((r) => !r.valid).length;
    alerts.push({
      id: "report-safety",
      tone: "high",
      tag: "Report safety",
      title: `${bad} ${bad === 1 ? "report no longer matches its seal" : "reports no longer match their seals"}`,
      body: "Someone may have changed case numbers after they were sent. Check before relying on these figures.",
      when: "9999", // sorts ahead of every real timestamp among the high-severity items
      href: "/chain-integrity",
    });
  }
  const countyName = new Map(counties.map((c) => [c.id, c.name]));

  const forecastsByRisk = [...latest.values()]
    .filter((f) => f.model_name !== "placeholder_not_trained")
    .sort((a, b) => b.risk_score - a.risk_score);
  const allocatedCounties = new Set(allocations.filter((a) => a.recommended_doses > 0).map((a) => a.county));

  // Top three only, so routine items (latest runs, deaths) still make the feed.
  for (const f of forecastsByRisk.slice(0, 3)) {
    if (riskBand(f.risk_score, thresholds) !== "high") break;
    const name = countyName.get(f.county) ?? f.county_name;
    const unfunded = !allocatedCounties.has(f.county);
    alerts.push({
      id: `risk-${f.county}`,
      tone: "high",
      tag: "High risk",
      title: `${name}: outbreak risk ${f.risk_score.toFixed(2)}`,
      body:
        `${formatNumber(f.predicted_cases)} cases predicted for ${formatPeriod(f.forecast_period_start, f.forecast_period_end)}.` +
        (unfunded ? " No vaccine doses allocated yet." : ""),
      when: f.generated_at,
      href: unfunded ? "/run-allocation" : `/counties/${f.county}`,
    });
  }

  // Deaths in the latest 7-day reporting window, per county.
  const { end } = comparePeriods(reports, 7);
  if (end) {
    const start = dayTs(end) - 6 * DAY_MS;
    const deaths = new Map<number, { n: number; name: string }>();
    for (const r of reports) {
      if (r.deaths <= 0 || dayTs(r.report_date) < start) continue;
      const e = deaths.get(r.county) ?? { n: 0, name: countyName.get(r.county) ?? r.county_name };
      e.n += r.deaths;
      deaths.set(r.county, e);
    }
    for (const [id, { n, name }] of [...deaths.entries()].sort((a, b) => b[1].n - a[1].n)) {
      alerts.push({
        id: `deaths-${id}`,
        tone: "mid",
        tag: "Deaths",
        title: `${name}: ${n} ${n === 1 ? "death" : "deaths"} reported`,
        body: `In facility reports for the week ending ${formatDayLabel(end)}.`,
        when: end,
        href: "/case-reports",
      });
    }
  }

  const newest = <T,>(rows: T[], key: (r: T) => string): T | undefined =>
    rows.reduce<T | undefined>((best, r) => (!best || key(r) > key(best) ? r : best), undefined);

  const lastForecast = newest([...latest.values()], (f) => f.generated_at);
  if (lastForecast) {
    alerts.push({
      id: `forecast-${lastForecast.id}`,
      tone: "info",
      tag: "Forecast",
      title: `Latest forecast run: ${lastForecast.county_name}`,
      body:
        `${formatNumber(lastForecast.predicted_cases)} cases predicted, risk ${lastForecast.risk_score.toFixed(2)}` +
        (lastForecast.generated_by_username ? `, by ${lastForecast.generated_by_username}` : "") + ".",
      when: lastForecast.generated_at,
      href: "/forecasts",
    });
  }

  const lastAllocation = newest(allocations, (a) => a.generated_at);
  if (lastAllocation) {
    alerts.push({
      id: `allocation-${lastAllocation.id}`,
      tone: "low",
      tag: "Allocation",
      title: `${formatNumber(lastAllocation.recommended_doses)} doses to ${lastAllocation.county_name}`,
      body: `For ${formatPeriod(lastAllocation.period_start, lastAllocation.period_end)}` +
        (lastAllocation.generated_by_username ? `, by ${lastAllocation.generated_by_username}` : "") + ".",
      when: lastAllocation.generated_at,
      href: "/allocation-log",
    });
  }

  const missing = counties.filter((c) => !latest.has(c.id)).length;
  if (missing > 0 && counties.length > 0) {
    alerts.push({
      id: "no-forecast",
      tone: "info",
      tag: "Coverage",
      title: `${missing} of ${counties.length} counties have no forecast`,
      body: "Generate a forecast to include them in risk ranking and allocation.",
      when: "",
      href: "/generate-forecast",
    });
  }

  const severity: Record<AlertTone, number> = { high: 0, mid: 1, low: 2, info: 2 };
  return alerts
    .map((a, i) => ({ a, i }))
    .sort((x, y) => severity[x.a.tone] - severity[y.a.tone] || y.a.when.localeCompare(x.a.when) || x.i - y.i)
    .slice(0, limit)
    .map(({ a }) => a);
}
