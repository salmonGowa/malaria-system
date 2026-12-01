import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { api, ChainRecordStatus, ChainVerificationResult } from "../api/client";
import Card from "../components/Card";
import ChainTamperDemo from "../components/ChainTamperDemo";
import { AlertIcon, BrokenSealIcon, CheckCircleIcon, SealIcon, ShieldCheckIcon } from "../components/icons";
import SealCompare from "../components/SealCompare";
import { BANNER_WARNING_CLASS } from "../lib/bannerClasses";
import { btnClass } from "../lib/buttonClasses";
import { FIELD_INPUT_CLASS } from "../lib/fieldClasses";
import { formatDayLabel, formatNumber } from "../lib/format";
import { useLanguage } from "../lib/i18n";
import { useChainText, type ChainKey } from "../lib/i18n/chain";
import { PLACEHOLDER_NOTE_CLASS } from "../lib/noteClasses";
import { groupByMonth, isProblem, lookupSeal, recordKind, type RecordKind } from "../lib/seal";

type Filter = "all" | "problems" | "corrections";
type T = ReturnType<typeof useChainText>;

const KIND_STYLE: Record<RecordKind, { badge: string; icon: string }> = {
  safe: { badge: "bg-risk-low-soft text-risk-low", icon: "text-risk-low" },
  changed: { badge: "bg-risk-high-soft text-risk-high", icon: "text-risk-high" },
  moved: { badge: "bg-risk-high-soft text-risk-high", icon: "text-risk-high" },
  correction: { badge: "bg-series-1/15 text-series-1", icon: "text-series-1" },
  corrected: { badge: "bg-series-1/15 text-series-1", icon: "text-series-1" },
};

function kindLabel(ct: T, r: ChainRecordStatus, kind: RecordKind): string {
  const keys: Record<RecordKind, ChainKey> = {
    safe: "kind.safe",
    changed: "kind.changed",
    moved: "kind.moved",
    correction: "kind.correction",
    corrected: "kind.corrected",
  };
  return ct(keys[kind], { id: r.supersedes_id ?? "" });
}

function KindBadge({ ct, record }: { ct: T; record: ChainRecordStatus }) {
  const kind = recordKind(record);
  return (
    <span className={`inline-flex max-w-[11rem] items-center gap-1 rounded-full px-2 py-0.5 text-center text-[0.6875rem] leading-tight font-semibold ${KIND_STYLE[kind].badge}`}>
      {kindLabel(ct, record, kind)}
    </span>
  );
}

function SealGlyph({ record, size = 18 }: { record: ChainRecordStatus; size?: number }) {
  const kind = recordKind(record);
  return <span className={KIND_STYLE[kind].icon}>{isProblem(kind) ? <BrokenSealIcon size={size} /> : <SealIcon size={size} />}</span>;
}

/** One card per report that needs checking: what happened, why it
 * matters, and what to do — each step linked to where it's done. */
function ActionCard({ ct, record, onCompare }: { ct: T; record: ChainRecordStatus; onCompare: () => void }) {
  const kind = recordKind(record);
  return (
    <li className="glass rounded-2xl border-l-4 !border-l-risk-high p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="text-risk-high">
            <BrokenSealIcon size={28} />
          </span>
          <div>
            <h4 className="m-0 text-base font-bold text-text">
              {record.facility_name} · {formatDayLabel(record.report_date)}
            </h4>
            <p className="mt-0.5 mb-0 text-xs text-muted">
              {record.county_name} · #{record.id} · {ct("list.cases", { count: formatNumber(record.confirmed_cases) })}
            </p>
          </div>
        </div>
        <KindBadge ct={ct} record={record} />
      </div>
      <p className="mt-0 mb-1.5 text-sm font-semibold text-text">
        {kind === "changed" ? ct("action.changedWhat") : ct("action.movedWhat")}
      </p>
      <p className="mt-0 mb-4 text-sm text-text-secondary">{ct("action.impact", { county: record.county_name })}</p>
      <p className="mt-0 mb-1.5 text-xs font-bold tracking-[0.06em] text-muted uppercase">{ct("action.stepsTitle")}</p>
      <ol className="mt-0 mb-4 flex list-none flex-col gap-1.5 p-0 text-sm text-text-secondary">
        {[ct("action.step1"), ct("action.step2", { facility: record.facility_name }), ct("action.step3")].map((s, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="grid size-5 flex-none place-items-center rounded-full bg-panel-muted text-[0.6875rem] font-bold text-text">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnClass("primary", { sm: true })} onClick={onCompare}>
          {ct("action.compare")}
        </button>
        <Link className={btnClass("secondary", { sm: true, className: "no-underline" })} to={`/case-reports?q=${record.id}`}>
          {ct("action.viewReport")}
        </Link>
        <Link className={btnClass("secondary", { sm: true, className: "no-underline" })} to={`/submit-case-report?correct=${record.id}`}>
          {ct("action.correct")}
        </Link>
      </div>
    </li>
  );
}

function Check({ ok, children }: { ok: boolean; children: string }) {
  return (
    <p className={`m-0 flex items-start gap-2 text-sm ${ok ? "text-risk-low" : "text-risk-high"}`}>
      <span className="mt-0.5 flex-none">{ok ? <CheckCircleIcon size={16} /> : <AlertIcon size={16} />}</span>
      <span className="font-medium text-text">{children}</span>
    </p>
  );
}

/** The selected report: plain facts and two checks first, then the seal
 * comparison that backs each check, then the raw values for auditors. */
function ReportDetail({
  ct,
  record,
  previous,
  position,
  total,
  onStep,
}: {
  ct: T;
  record: ChainRecordStatus;
  previous: ChainRecordStatus | null;
  position: number;
  total: number;
  onStep: (delta: number) => void;
}) {
  return (
    <Card className="scroll-mt-24">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SealGlyph record={record} size={24} />
          <h3 className="m-0 text-base font-bold text-text">{ct("detail.title", { id: record.id })}</h3>
          <KindBadge ct={ct} record={record} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">{ct("detail.position", { n: position + 1, total })}</span>
          <button type="button" className={btnClass("secondary", { sm: true })} onClick={() => onStep(-1)} disabled={position === 0} aria-label={ct("detail.prev")}>
            ←
          </button>
          <button type="button" className={btnClass("secondary", { sm: true })} onClick={() => onStep(1)} disabled={position === total - 1} aria-label={ct("detail.next")}>
            →
          </button>
        </div>
      </div>

      <dl className="m-0 mb-4 grid grid-cols-2 gap-x-6 gap-y-3">
        {(
          [
            ["detail.date", formatDayLabel(record.report_date)],
            ["detail.county", record.county_name],
            ["detail.facility", record.facility_name],
            ["detail.cases", formatNumber(record.confirmed_cases)],
          ] as [ChainKey, string][]
        ).map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted">{ct(k)}</dt>
            <dd className="m-0 mt-0.5 truncate text-[0.9rem] font-semibold text-text">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mb-5 flex flex-col gap-2 rounded-xl bg-[var(--glass-bg)] p-3.5">
        <Check ok={record.self_valid}>{record.self_valid ? ct("detail.check1Ok") : ct("detail.check1Bad")}</Check>
        <Check ok={record.link_valid}>
          {!record.link_valid ? ct("detail.check2Bad") : previous ? ct("detail.check2Ok", { prev: previous.id }) : ct("detail.check2First")}
        </Check>
      </div>

      <div id="compare" className="scroll-mt-24">
        <h4 className="m-0 text-[0.95rem] font-semibold text-text">{ct("compare.title")}</h4>
        <p className="mt-1 mb-3 text-[0.8125rem] text-muted">{ct("compare.subtitle")}</p>
        <div className="grid gap-3">
          <SealCompare
            title={ct("compare.contentTitle")}
            topLabel={ct("compare.storedSeal")}
            top={record.record_hash}
            bottomLabel={ct("compare.currentSeal")}
            bottom={record.computed_hash}
            emptyText={ct("compare.noPrevious")}
          />
          <SealCompare
            title={ct("compare.linkTitle")}
            topLabel={ct("compare.pointsTo")}
            top={record.previous_hash}
            bottomLabel={ct("compare.prevActual")}
            bottom={record.expected_previous_hash}
            emptyText={ct("compare.noPrevious")}
          />
        </div>
      </div>

      <details className="group mt-4 rounded-xl border border-border px-4 py-3 text-[0.8125rem] text-text-secondary">
        <summary className="cursor-pointer font-semibold text-text">{ct("tech.summary")}</summary>
        <p className="mt-2 mb-3 leading-relaxed">{ct("tech.body")}</p>
        <dl className="m-0 grid gap-2">
          {(
            [
              ["tech.recordHash", record.record_hash],
              ["tech.computedHash", record.computed_hash],
              ["tech.previousHash", record.previous_hash || "—"],
            ] as [ChainKey, string][]
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted">{ct(k)}</dt>
              <dd className="mono m-0 text-xs break-all text-text">{v}</dd>
            </div>
          ))}
        </dl>
      </details>
    </Card>
  );
}

/** Paste a seal code (from the submission confirmation, or a paper note)
 * to find which report it belongs to and whether that report still matches. */
function SealLookup({ ct, records, onOpen }: { ct: T; records: ChainRecordStatus[]; onOpen: (id: number) => void }) {
  const [code, setCode] = useState("");
  const result = useMemo(() => lookupSeal(code, records), [code, records]);
  return (
    <Card>
      <h3 className="m-0 text-[0.95rem] font-semibold text-text">{ct("lookup.title")}</h3>
      <p className="mt-1 mb-4 max-w-[75ch] text-[0.8125rem] text-muted">{ct("lookup.subtitle")}</p>
      <label className="mb-3 block">
        <span className="mb-1.5 block text-xs font-medium text-text-secondary">{ct("lookup.label")}</span>
        <input
          type="text"
          spellCheck={false}
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={ct("lookup.placeholder")}
          className={`${FIELD_INPUT_CLASS} mono w-full`}
        />
      </label>

      <div aria-live="polite">
        {result.kind === "invalid" && <p className="m-0 text-sm text-risk-mid">{ct("lookup.tooShort", { count: result.length })}</p>}

        {result.kind === "found" && (
          <div className={`rounded-xl border p-4 ${result.record.valid ? "border-risk-low/40 bg-risk-low-soft" : "border-risk-high/50 bg-risk-high-soft"}`}>
            <p className="m-0 flex items-start gap-2 text-sm font-semibold text-text">
              <SealGlyph record={result.record} />
              {ct("lookup.found", {
                id: result.record.id,
                facility: result.record.facility_name,
                date: formatDayLabel(result.record.report_date),
              })}
            </p>
            <p className="mt-1 mb-3 ml-7 text-sm text-text-secondary">
              {result.record.valid ? ct("lookup.foundSafe") : ct("lookup.foundBad")}
            </p>
            <button type="button" className={btnClass("secondary", { sm: true, className: "ml-7" })} onClick={() => onOpen(result.record.id)}>
              {ct("lookup.open")}
            </button>
          </div>
        )}

        {result.kind === "notFound" && (
          <div className="grid gap-3">
            <p className="m-0 flex items-center gap-2 text-sm font-semibold text-risk-high">
              <BrokenSealIcon size={18} />
              {ct("lookup.notFound")}
            </p>
            {result.closest && (
              <>
                <p className="m-0 text-sm text-text-secondary">{ct("lookup.closest", { id: result.closest.id })}</p>
                <SealCompare
                  topLabel={ct("lookup.yourCode")}
                  top={code}
                  bottomLabel={ct("lookup.reportSeal", { id: result.closest.id })}
                  bottom={result.closest.record_hash}
                  emptyText="—"
                />
              </>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

export default function ChainIntegrity() {
  const ct = useChainText();
  const { language } = useLanguage();
  const monthFormat = useMemo(
    () => new Intl.DateTimeFormat(language === "sw" ? "sw-KE" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }),
    [language],
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("record") ? Number(searchParams.get("record")) : null;
  const [result, setResult] = useState<ChainVerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(requested);
  const [filter, setFilter] = useState<Filter>("all");
  const detailRef = useRef<HTMLDivElement>(null);

  const runCheck = () => {
    setChecking(true);
    setError(null);
    api
      .verifyChain()
      .then((res) => {
        setResult(res);
        setCheckedAt(new Date());
        // Default to the first problem if there is one, else the newest report.
        setSelectedId((current) => current ?? res.records.find((r) => !r.valid)?.id ?? res.records[res.records.length - 1]?.id ?? null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Verification failed"))
      .finally(() => setChecking(false));
  };

  useEffect(runCheck, []);

  const records = result?.records ?? [];
  const position = records.findIndex((r) => r.id === selectedId);
  const selected = position >= 0 ? records[position] : null;
  const problems = useMemo(() => records.filter((r) => isProblem(recordKind(r))), [records]);
  const correctedCount = useMemo(
    () => records.filter((r) => ["correction", "corrected"].includes(recordKind(r))).length,
    [records],
  );
  const visible = useMemo(() => {
    if (filter === "problems") return problems;
    if (filter === "corrections") return records.filter((r) => ["correction", "corrected"].includes(recordKind(r)));
    return records;
  }, [filter, records, problems]);
  const months = useMemo(() => groupByMonth(visible), [visible]);

  const select = (id: number, scroll = false) => {
    setSelectedId(id);
    setSearchParams({ record: String(id) }, { replace: true });
    if (scroll) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const step = (delta: number) => {
    const next = records[position + delta];
    if (next) select(next.id);
  };
  const compare = (id: number) => {
    setSelectedId(id);
    setSearchParams({ record: String(id) }, { replace: true });
    requestAnimationFrame(() => document.getElementById("compare")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const safe = result?.valid ?? false;

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="m-0 text-[1.6rem] font-bold tracking-[-0.02em] text-text">{ct("page.title")}</h2>
          <p className="mt-1 mb-0 max-w-[70ch] text-sm text-muted">{ct("page.subtitle")}</p>
        </div>
        <button type="button" className={btnClass("secondary")} onClick={runCheck} disabled={checking}>
          <ShieldCheckIcon size={15} />
          {checking ? ct("page.checking") : ct("page.checkAgain")}
        </button>
      </header>

      {error && <p className={BANNER_WARNING_CLASS}>{ct("page.loadFailed", { error })}</p>}
      {checking && !result && <p className={PLACEHOLDER_NOTE_CLASS}>{ct("page.checking")}</p>}

      {result && (
        <>
          {/* 1. The answer: can I trust the numbers? */}
          <section
            aria-live="polite"
            className={`glass mb-5 flex flex-wrap items-center gap-5 rounded-3xl border-l-4 p-6 max-[480px]:gap-4 max-[480px]:p-5 ${safe ? "!border-l-risk-low" : "!border-l-risk-high"}`}
          >
            <span className={`grid size-16 flex-none place-items-center rounded-2xl ${safe ? "bg-risk-low-soft text-risk-low" : "bg-risk-high-soft text-risk-high"}`}>
              {safe ? <SealIcon size={36} /> : <BrokenSealIcon size={36} />}
            </span>
            <div className="min-w-[14rem] flex-1">
              <h3 className="m-0 text-[1.35rem] font-bold tracking-[-0.01em] text-text">
                {safe ? ct("status.safeTitle") : ct("status.problemTitle")}
              </h3>
              <p className="mt-1 mb-3 text-sm text-text-secondary">
                {safe
                  ? ct("status.safeBody", { total: formatNumber(result.total_records) })
                  : ct("status.problemBody", { count: formatNumber(problems.length), total: formatNumber(result.total_records) })}
              </p>
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-risk-low-soft px-2.5 py-1 text-risk-low">
                  {ct("status.chipSafe", { count: formatNumber(result.total_records - problems.length) })}
                </span>
                {correctedCount > 0 && (
                  <span className="rounded-full bg-series-1/15 px-2.5 py-1 text-series-1">
                    {ct("status.chipCorrected", { count: correctedCount })}
                  </span>
                )}
                {problems.length > 0 && (
                  <span className="rounded-full bg-risk-high-soft px-2.5 py-1 text-risk-high">
                    {ct("status.chipProblem", { count: problems.length })}
                  </span>
                )}
              </div>
            </div>
            {checkedAt && <span className="text-xs text-muted max-[640px]:w-full">{ct("status.checkedAt", { time: checkedAt.toLocaleTimeString() })}</span>}
          </section>

          {/* 2. If not: what's wrong and what to do. */}
          {problems.length > 0 && (
            <section className="mb-5" aria-labelledby="actions-heading">
              <h3 id="actions-heading" className="mt-0 mb-3 text-[1.05rem] font-bold text-text">
                {ct("action.heading")}
              </h3>
              <ul className="m-0 grid list-none gap-4 p-0 min-[1101px]:grid-cols-2">
                {problems.map((r) => (
                  <ActionCard key={r.id} ct={ct} record={r} onCompare={() => compare(r.id)} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {/* How it works — a hands-on demo, collapsed so the real answer stays on top. */}
      <details className="glass group mb-5 rounded-2xl">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-text">
            <SealIcon size={18} />
          </span>
          <span className="flex-1 text-[0.95rem] font-semibold text-text">{ct("demo.title")}</span>
          <span className="text-muted transition-transform group-open:rotate-90" aria-hidden="true">
            ›
          </span>
        </summary>
        <div className="px-5 pb-5">
          <ChainTamperDemo />
        </div>
      </details>

      {result && records.length > 0 && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-5 min-[1101px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {/* 3. Every report, by month. */}
          <Card>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="m-0 text-[0.95rem] font-semibold text-text">{ct("list.title")}</h3>
                <p className="mt-1 mb-0 text-[0.8125rem] text-muted">{ct("list.subtitle")}</p>
              </div>
              <div role="group" aria-label={ct("list.filter")} className="flex rounded-full border border-border bg-panel-muted/70 p-0.5">
                {(
                  [
                    ["all", "list.filterAll"],
                    ["problems", "list.filterProblems"],
                    ["corrections", "list.filterCorrections"],
                  ] as [Filter, ChainKey][]
                ).map(([value, key]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`cursor-pointer rounded-full border-none px-3 py-1 text-xs font-semibold transition-colors ${
                      filter === value ? "bg-text text-bg" : "bg-transparent text-muted hover:text-text"
                    }`}
                  >
                    {ct(key)}
                  </button>
                ))}
              </div>
            </div>

            {months.length === 0 ? (
              <p className={PLACEHOLDER_NOTE_CLASS}>{ct("list.empty")}</p>
            ) : (
              <div className="flex max-h-[720px] flex-col gap-5 overflow-y-auto pr-1">
                {months.map((m) => (
                  <section key={m.month}>
                    <h4 className="mt-0 mb-2 text-xs font-bold tracking-[0.06em] text-muted uppercase">
                      {ct("list.month", { month: monthFormat.format(new Date(`${m.month}-01T00:00:00Z`)), count: m.records.length })}
                    </h4>
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                      {m.records.map((r) => {
                        const active = r.id === selectedId;
                        return (
                          <li key={r.id}>
                            <button
                              type="button"
                              aria-pressed={active}
                              onClick={() => select(r.id, true)}
                              className={[
                                "flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                                active
                                  ? "border-accent bg-[var(--glass-active)]"
                                  : "border-transparent bg-transparent hover:border-border hover:bg-[var(--glass-hover-bg)]",
                              ].join(" ")}
                            >
                              <SealGlyph record={r} size={22} />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-text">{r.facility_name}</span>
                                <span className="block truncate text-xs text-muted">
                                  {r.county_name} · {formatDayLabel(r.report_date)} · #{r.id}
                                </span>
                              </span>
                              <span className="hidden text-xs text-muted tabular-nums min-[561px]:block">
                                {ct("list.cases", { count: formatNumber(r.confirmed_cases) })}
                              </span>
                              <KindBadge ct={ct} record={r} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </Card>

          {/* 4. The selected report and its seals. */}
          <div ref={detailRef} className="scroll-mt-24">
            {selected ? (
              <ReportDetail
                ct={ct}
                record={selected}
                previous={position > 0 ? records[position - 1] : null}
                position={position}
                total={records.length}
                onStep={step}
              />
            ) : (
              requested && !checking && <p className={PLACEHOLDER_NOTE_CLASS}>{ct("list.notFound", { id: requested })}</p>
            )}
          </div>
        </div>
      )}

      {/* 5. Check a seal code someone kept. */}
      {result && records.length > 0 && <SealLookup ct={ct} records={records} onOpen={(id) => select(id, true)} />}
    </div>
  );
}
