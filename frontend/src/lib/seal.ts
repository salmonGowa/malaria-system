import type { ChainRecordStatus } from "../api/client";

/** Plain-language helpers for the Report Safety Check page, where a
 * record's SHA-256 hash is presented as its "seal". */

export type RecordKind = "safe" | "changed" | "moved" | "correction" | "corrected";

/** One status per record, most serious first: a content edit outranks a
 * broken link, and either outranks the (healthy) correction states. */
export function recordKind(r: ChainRecordStatus): RecordKind {
  if (!r.self_valid) return "changed";
  if (!r.link_valid) return "moved";
  if (r.supersedes_id !== null) return "correction";
  if (r.is_superseded) return "corrected";
  return "safe";
}

export function isProblem(kind: RecordKind): boolean {
  return kind === "changed" || kind === "moved";
}

export interface SealChar {
  char: string;
  same: boolean;
}

/** Position-by-position comparison of two seal codes (case-insensitive,
 * whitespace ignored). Both sides come back the same length so they line
 * up; a missing character on the shorter side shows as "·". */
export function compareSeals(a: string, b: string): { left: SealChar[]; right: SealChar[]; diff: number; match: boolean } {
  const x = normalizeSeal(a);
  const y = normalizeSeal(b);
  const len = Math.max(x.length, y.length);
  const left: SealChar[] = [];
  const right: SealChar[] = [];
  let diff = 0;
  for (let i = 0; i < len; i++) {
    const same = x[i] !== undefined && x[i] === y[i];
    if (!same) diff++;
    left.push({ char: x[i] ?? "·", same });
    right.push({ char: y[i] ?? "·", same });
  }
  return { left, right, diff, match: len > 0 && diff === 0 };
}

export function normalizeSeal(s: string): string {
  return s.replace(/\s+/g, "").toLowerCase();
}

/** Seal codes are SHA-256 hex digests. */
export const SEAL_LENGTH = 64;

export type SealLookup =
  | { kind: "empty" }
  | { kind: "invalid"; length: number }
  | { kind: "found"; record: ChainRecordStatus }
  | { kind: "notFound"; closest: ChainRecordStatus | null };

/** Find the report a pasted seal code belongs to. With no exact match,
 * returns the record whose seal agrees in the most positions, so the page
 * can show *where* the pasted code differs (a typo vs. a different report). */
export function lookupSeal(input: string, records: ChainRecordStatus[]): SealLookup {
  const code = normalizeSeal(input);
  if (!code) return { kind: "empty" };
  if (code.length !== SEAL_LENGTH || !/^[0-9a-f]+$/.test(code)) return { kind: "invalid", length: code.length };
  const exact = records.find((r) => r.record_hash === code);
  if (exact) return { kind: "found", record: exact };
  let closest: ChainRecordStatus | null = null;
  let best = -1;
  for (const r of records) {
    let same = 0;
    for (let i = 0; i < SEAL_LENGTH; i++) if (r.record_hash[i] === code[i]) same++;
    if (same > best) {
      best = same;
      closest = r;
    }
  }
  return { kind: "notFound", closest };
}

/** Records grouped by report month, oldest first, for the timeline. */
export function groupByMonth(records: ChainRecordStatus[]): { month: string; records: ChainRecordStatus[] }[] {
  const groups: { month: string; records: ChainRecordStatus[] }[] = [];
  for (const r of records) {
    const month = r.report_date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.records.push(r);
    else groups.push({ month, records: [r] });
  }
  return groups;
}
