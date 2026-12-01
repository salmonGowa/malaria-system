import { compareSeals, type SealChar } from "../lib/seal";
import { useChainText } from "../lib/i18n/chain";
import { BrokenSealIcon, SealIcon } from "./icons";

/** A seal code split into groups of four, with any character that differs
 * from the other code highlighted. Groups wrap as units so a 64-character
 * code stays readable on a phone. */
function SealCode({ chars, emptyText }: { chars: SealChar[]; emptyText: string }) {
  if (chars.length === 0) return <span className="text-muted italic">{emptyText}</span>;
  const groups: SealChar[][] = [];
  for (let i = 0; i < chars.length; i += 4) groups.push(chars.slice(i, i + 4));
  return (
    <span className="mono flex flex-wrap gap-x-1.5 gap-y-1 text-[0.8125rem] leading-6">
      {groups.map((g, i) => (
        <span key={i} className="whitespace-nowrap">
          {g.map((c, j) =>
            c.same ? (
              <span key={j} className="text-text-secondary">
                {c.char}
              </span>
            ) : (
              <mark key={j} className="rounded-[3px] bg-risk-high-soft px-[1px] font-bold text-risk-high">
                {c.char}
              </mark>
            ),
          )}
        </span>
      ))}
    </span>
  );
}

/** Two seal codes, one above the other, with a plain verdict. */
export default function SealCompare({
  title,
  topLabel,
  top,
  bottomLabel,
  bottom,
  emptyText,
}: {
  title?: string;
  topLabel: string;
  top: string;
  bottomLabel: string;
  bottom: string;
  emptyText: string;
}) {
  const ct = useChainText();
  const bothEmpty = !top && !bottom;
  const result = compareSeals(top, bottom);
  const match = bothEmpty || result.match;
  const total = Math.max(result.left.length, 1);

  return (
    <section className={`rounded-2xl border p-4 ${match ? "border-risk-low/40" : "border-risk-high/50"} bg-[var(--glass-bg)]`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {title && <h4 className="m-0 text-sm font-semibold text-text">{title}</h4>}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            match ? "bg-risk-low-soft text-risk-low" : "bg-risk-high-soft text-risk-high"
          }`}
        >
          {match ? <SealIcon size={14} /> : <BrokenSealIcon size={14} />}
          {match ? ct("compare.match") : ct("compare.mismatch", { count: result.diff, total })}
        </span>
      </div>
      <dl className="m-0 grid gap-3">
        <div>
          <dt className="mb-1 text-xs font-medium text-muted">{topLabel}</dt>
          <dd className="m-0">
            <SealCode chars={result.left.filter((c) => top || c.char !== "·")} emptyText={emptyText} />
          </dd>
        </div>
        <div>
          <dt className="mb-1 text-xs font-medium text-muted">{bottomLabel}</dt>
          <dd className="m-0">
            <SealCode chars={result.right.filter((c) => bottom || c.char !== "·")} emptyText={emptyText} />
          </dd>
        </div>
      </dl>
      {!match && <p className="mt-3 mb-0 text-xs text-muted">{ct("compare.legend")}</p>}
    </section>
  );
}
