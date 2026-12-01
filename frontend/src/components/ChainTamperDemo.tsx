import { useEffect, useState } from "react";

import { BrokenSealIcon, SealIcon } from "./icons";
import { btnClass } from "../lib/buttonClasses";
import { sha256Hex } from "../lib/hash";
import { useChainText, type ChainKey } from "../lib/i18n/chain";

const DAYS: ChainKey[] = ["demo.day.mon", "demo.day.tue", "demo.day.wed", "demo.day.thu"];
const INITIAL_CASES = [12, 8, 15, 6];

function buildPayload(previousHash: string, day: number, confirmedCases: number): string {
  return `${previousHash}|clinic-report-${day}|${confirmedCases}`;
}

async function computeChain(cases: number[]): Promise<string[]> {
  const hashes: string[] = [];
  for (let i = 0; i < cases.length; i++) {
    hashes.push(await sha256Hex(buildPayload(i === 0 ? "" : hashes[i - 1], i, cases[i])));
  }
  return hashes;
}

/** A guided, sandboxed walkthrough of how the report seals work: four
 * made-up clinic reports, each sealed with a real SHA-256 hash computed in
 * the browser (Web Crypto). Editing a number recomputes that report's seal
 * and shows it breaking — only on that report, since the next report's
 * "previous seal" was fixed when it was sent (same as the real
 * previous_hash column). Never touches the backend or real data. */
export default function ChainTamperDemo() {
  const ct = useChainText();
  const [cases, setCases] = useState<number[]>(INITIAL_CASES);
  const [stored, setStored] = useState<string[] | null>(null); // sealed "when sent"
  const [live, setLive] = useState<string[] | null>(null); // recomputed from current values

  const reset = async () => {
    setCases(INITIAL_CASES);
    const hashes = await computeChain(INITIAL_CASES);
    setStored(hashes);
    setLive(hashes);
  };

  useEffect(() => {
    reset();
  }, []);

  useEffect(() => {
    if (!stored) return;
    let cancelled = false;
    Promise.all(cases.map((c, i) => sha256Hex(buildPayload(i === 0 ? "" : stored[i - 1], i, c)))).then((h) => {
      if (!cancelled) setLive(h);
    });
    return () => {
      cancelled = true;
    };
  }, [cases, stored]);

  if (!stored || !live) return <p className="m-0 text-sm text-muted">{ct("demo.computing")}</p>;

  const intact = live.map((h, i) => h === stored[i]);
  const tampered = intact.some((ok) => !ok);
  const steps: ChainKey[] = ["demo.step1", "demo.step2", "demo.step3"];
  const activeStep = tampered ? 2 : 1;

  return (
    <div>
      <p className="mt-0 mb-4 text-sm text-text-secondary">{ct("demo.intro")}</p>

      <ol className="m-0 mb-5 grid list-none gap-2 p-0 min-[761px]:grid-cols-3">
        {steps.map((key, i) => {
          const done = i < activeStep;
          const active = i === activeStep;
          return (
            <li
              key={key}
              aria-current={active ? "step" : undefined}
              className={[
                "flex gap-3 rounded-xl border px-3.5 py-3 text-[0.8125rem] leading-snug transition-colors",
                active ? "border-accent bg-accent-soft text-text" : done ? "border-border text-text-secondary" : "border-border text-muted",
              ].join(" ")}
            >
              <span
                className={`grid size-6 flex-none place-items-center rounded-full text-xs font-bold ${
                  active || done ? "bg-accent text-[#04231b]" : "bg-panel-muted text-muted"
                }`}
              >
                {i + 1}
              </span>
              <span>{ct(key)}</span>
            </li>
          );
        })}
      </ol>

      <div className="grid grid-cols-2 gap-3 min-[761px]:grid-cols-4">
        {cases.map((c, i) => {
          const ok = intact[i];
          return (
            <div
              key={i}
              className={`flex flex-col items-center rounded-2xl border p-4 text-center transition-colors ${
                ok ? "border-border bg-[var(--glass-bg)]" : "border-risk-high bg-risk-high-soft"
              }`}
            >
              <span className={`mb-2 transition-transform duration-300 ${ok ? "text-risk-low" : "text-risk-high motion-safe:rotate-12"}`}>
                {ok ? <SealIcon size={40} /> : <BrokenSealIcon size={40} />}
              </span>
              <span className={`text-xs font-semibold ${ok ? "text-risk-low" : "text-risk-high"}`}>
                {ok ? ct("demo.sealOk") : ct("demo.sealBroken")}
              </span>
              <span className="mt-2 text-sm font-bold text-text">{ct(DAYS[i])}</span>
              <label className="mt-2 flex w-full flex-col items-center gap-1 text-xs text-muted">
                {ct("demo.cases")}
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={c}
                  onChange={(e) => setCases((prev) => prev.map((v, j) => (j === i ? Math.max(0, Number(e.target.value)) : v)))}
                  className="w-20 rounded-lg border border-border-strong bg-bg-elevated px-2 py-1.5 text-center text-base font-semibold text-text tabular-nums focus:border-accent focus:outline-none"
                />
              </label>
              <span className="mt-2 text-[0.6875rem] text-muted">
                {ct("demo.sealCode")}: <span className="mono">{live[i].slice(0, 8)}…</span>
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className={`m-0 text-sm font-medium ${tampered ? "text-risk-high" : "text-risk-low"}`} role="status">
          {tampered ? ct("demo.caught") : ct("demo.allGood")}
        </p>
        <button type="button" className={btnClass("secondary", { sm: true })} onClick={reset}>
          {ct("demo.reset")}
        </button>
      </div>
    </div>
  );
}
