/** Where today falls in Kenya's malaria transmission calendar: the long
 * rains (Mar–May) and short rains (Oct–Dec) drive the two transmission
 * peaks; the rest is the dry season. Shown in the sidebar's season card. */

export interface SeasonStatus {
  name: "Long rains" | "Short rains" | "Dry season";
  /** 0–1 progress through the current rains, or toward the next rains. */
  progress: number;
  detail: string;
}

const DAY_MS = 86_400_000;

// [startMonth, endMonthExclusive], 0-based.
const RAINS: { name: "Long rains" | "Short rains"; start: number; end: number }[] = [
  { name: "Long rains", start: 2, end: 5 },
  { name: "Short rains", start: 9, end: 12 },
];

function utc(y: number, m: number): number {
  return Date.UTC(y, m, 1);
}

export function seasonStatus(now: Date = new Date()): SeasonStatus {
  const y = now.getFullYear();
  const today = Date.UTC(y, now.getMonth(), now.getDate());

  for (const r of RAINS) {
    const start = utc(y, r.start);
    const end = utc(y, r.end);
    if (today >= start && today < end) {
      const totalWeeks = Math.round((end - start) / (7 * DAY_MS));
      const week = Math.min(totalWeeks, Math.floor((today - start) / (7 * DAY_MS)) + 1);
      return { name: r.name, progress: (today - start) / (end - start), detail: `Week ${week} of ${totalWeeks} — peak transmission risk` };
    }
  }

  // Dry season: count down to the next rains.
  const upcoming = RAINS.map((r) => ({ ...r, start: utc(y, r.start) }))
    .concat({ ...RAINS[0], start: utc(y + 1, RAINS[0].start) })
    .find((r) => r.start > today)!;
  const prevEnd = [utc(y - 1, RAINS[1].end), ...RAINS.map((r) => utc(y, r.end))].filter((e) => e <= today).pop()!;
  const days = Math.ceil((upcoming.start - today) / DAY_MS);
  return {
    name: "Dry season",
    progress: (today - prevEnd) / (upcoming.start - prevEnd),
    detail: `${days} ${days === 1 ? "day" : "days"} until the ${upcoming.name.toLowerCase()}`,
  };
}
