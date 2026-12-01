import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { api, mlApi } from "../api/client";
import FlowMatchingSim from "../components/FlowMatchingSim";
import {
  AllocationIcon,
  CaseReportIcon,
  ForecastIcon,
  MoonIcon,
  ShieldCheckIcon,
  SunIcon,
  WifiOffIcon,
} from "../components/icons";
import { formatDayLabel } from "../lib/format";
import type { SceneTheme } from "../lib/mosquitoScene";
import { useTheme } from "../lib/theme";

/* The landing page shares the app's design system: the teal/blue gradient
 * backdrop on <body>, the `glass` utilities and the theme tokens in
 * index.css. The `--pk-*` names below are kept only as aliases for
 * FlowMatchingSim, which is styled against them. */
const TOKENS = {
  "--pk-bg": "var(--bg)",
  "--pk-surface": "var(--glass-bg)",
  "--pk-line": "color-mix(in srgb, var(--border) 70%, transparent)",
  "--pk-line-strong": "var(--border-strong)",
  "--pk-tint": "var(--glass-bg)",
  "--pk-tint-strong": "var(--glass-hover-bg)",
  "--pk-ink": "var(--text)",
  "--pk-ink-2": "var(--text-secondary)",
  "--pk-ink-3": "var(--muted)",
  "--pk-teal": "var(--accent)",
  "--pk-sky": "var(--series-1)",
} as CSSProperties;

const PILLARS = [
  {
    kicker: "Forecasting",
    title: "Climate-driven forecasts",
    body: "An XGBoost model reads rainfall, temperature and humidity alongside recent case history to flag counties heading into a high-risk month, benchmarked against a classical SEIR model.",
    icon: <ForecastIcon size={20} />,
  },
  {
    kicker: "Integrity",
    title: "Tamper-evident reporting",
    body: "Each case report is hash-chained to the one before it, so an edited or deleted record visibly breaks the chain instead of slipping through unnoticed.",
    icon: <ShieldCheckIcon size={20} />,
  },
  {
    kicker: "Resilience",
    title: "Built for weak connections",
    body: "Installs as a PWA and keeps showing the last-fetched data when the network drops, with a clear banner so cached numbers are never mistaken for live ones.",
    icon: <WifiOffIcon size={20} />,
  },
];

const STEPS = [
  {
    title: "Report",
    body: "Facilities submit case reports, each appended to a hash chain that makes later tampering detectable.",
    icon: <CaseReportIcon size={18} />,
  },
  {
    title: "Forecast",
    body: "Case history is combined with rainfall, temperature and humidity data to project outbreak risk county by county.",
    icon: <ForecastIcon size={18} />,
  },
  {
    title: "Allocate",
    body: "A linear-programming solver distributes the available vaccine doses toward the counties with the highest projected risk.",
    icon: <AllocationIcon size={18} />,
  },
];

const DISPLAY = "text-balance tracking-[-0.035em] m-0";
const GRADIENT_TEXT = "bg-linear-to-r from-accent to-series-1 bg-clip-text text-transparent";
const KICKER = "inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-accent-text";

const BTN =
  "font-semibold text-[0.95rem] px-6 py-3.5 rounded-full no-underline inline-flex items-center gap-2 cursor-pointer " +
  "transition-[transform,background-color,box-shadow] duration-200 motion-safe:hover:-translate-y-0.5";
const BTN_PRIMARY = `${BTN} bg-accent text-[#04231b] shadow-[0_10px_30px_-8px_rgba(20,163,127,0.6)] hover:brightness-[1.08]`;
const BTN_GHOST = `${BTN} glass text-text hover:bg-[var(--glass-hover-bg)]`;

const ARROW = (
  <svg className="size-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function BrandTile({ size = "size-9" }: { size?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid ${size} flex-none place-items-center rounded-xl bg-gradient-to-br from-accent to-series-1 shadow-[0_4px_14px_rgba(20,163,127,0.35)]`}
    >
      <svg viewBox="0 0 32 32" className="size-[62%]" fill="none">
        <circle cx="16" cy="16" r="13" stroke="white" strokeWidth="2" opacity="0.55" />
        <circle cx="16" cy="16" r="8" stroke="white" strokeWidth="2" opacity="0.85" />
        <circle cx="16" cy="16" r="3" fill="white" />
      </svg>
    </span>
  );
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** WebGL mosquito (lib/mosquitoScene). three.js is imported on demand so
 * it never lands in the main app bundle; without WebGL only the glow shows. */
function MosquitoStage({ theme }: { theme: SceneTheme }) {
  const ref = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ setTheme: (t: SceneTheme) => void } | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined" || !hasWebGL()) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    import("../lib/mosquitoScene")
      .then(({ mountMosquito }) => {
        if (cancelled) return;
        const scene = mountMosquito(el, { reduceMotion, theme: themeRef.current });
        sceneRef.current = scene;
        cleanup = scene.dispose;
        setReady(true);
      })
      .catch(() => {
        /* decorative — the hero still reads fine without it */
      });
    return () => {
      cancelled = true;
      sceneRef.current = null;
      cleanup?.();
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme]);

  return (
    <div className="relative h-[360px] min-[561px]:h-[460px] min-[961px]:h-[560px]">
      <div
        aria-hidden="true"
        className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--accent)_35%,transparent),color-mix(in_srgb,var(--series-1)_18%,transparent)_45%,transparent_70%)] blur-2xl"
      />
      <div
        ref={ref}
        role="img"
        aria-label="3D model of a female Anopheles mosquito, the malaria vector, hovering with its wings beating"
        className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}
      />
      <p className="absolute inset-x-0 bottom-2 m-0 text-center font-mono text-[0.68rem] text-muted">
        Anopheles gambiae — move your cursor
      </p>
    </div>
  );
}

function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className="glass grid size-10 cursor-pointer place-items-center rounded-full text-text-secondary transition-colors hover:text-text"
    >
      {theme === "dark" ? <SunIcon size={16} /> : <MoonIcon size={16} />}
    </button>
  );
}

interface LiveStats {
  counties: number | null;
  latestReport: string | null;
  auc: number | null;
}

/** Real figures from the backend and ml_service. Each one is independent and
 * optional: if a service is down, its tile falls back to a static fact
 * rather than showing a broken number. */
function useLiveStats(): LiveStats {
  const [stats, setStats] = useState<LiveStats>({ counties: null, latestReport: null, auc: null });
  useEffect(() => {
    let alive = true;
    const set = (patch: Partial<LiveStats>) => alive && setStats((s) => ({ ...s, ...patch }));
    api.listAllCounties().then((c) => set({ counties: c.length })).catch(() => {});
    api
      .listAllCaseReports()
      .then((r) => set({ latestReport: r.reduce<string | null>((m, x) => (!m || x.report_date > m ? x.report_date : m), null) }))
      .catch(() => {});
    mlApi.modelInfo().then((m) => set({ auc: m.held_out_test_metrics.auc })).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return stats;
}

function StatTile({ value, label, live }: { value: string; label: string; live?: boolean }) {
  return (
    <div className="glass flex flex-col rounded-2xl p-5 transition duration-200 motion-safe:hover:-translate-y-1">
      <dd className="m-0 text-[1.75rem] font-bold leading-none tracking-[-0.02em] tabular-nums text-text min-[768px]:text-3xl">{value}</dd>
      <dt className="mt-2 flex items-center gap-1.5 text-[0.8125rem] text-text-secondary">
        {live && <span className="size-1.5 flex-none rounded-full bg-risk-low" aria-hidden="true" />}
        {label}
      </dt>
    </div>
  );
}

/** A live miniature of the analytics dashboard — the app's real layout
 * (sidebar, greeting, stat tiles, case bars, risk ring) at preview scale,
 * so it can never drift out of date the way a screenshot would. */
function DashboardPreview({ stats }: { stats: LiveStats }) {
  const bars = [32, 44, 38, 56, 48, 62, 54, 70, 66, 82, 74, 96];
  const tiles = [
    { v: stats.counties !== null ? String(stats.counties) : "—", l: "Counties" },
    { v: stats.latestReport ? formatDayLabel(stats.latestReport).replace(/ \d{4}$/, "") : "Weekly", l: "Latest report" },
    { v: stats.auc !== null ? stats.auc.toFixed(2) : "—", l: "Model AUC" },
    { v: "EN/SW", l: "Languages" },
  ];
  return (
    <div
      role="img"
      aria-label="Preview of the analytics dashboard: county stat tiles, a weekly case chart and a risk-mix ring"
      className="mx-auto max-w-[1080px] [perspective:2000px]"
    >
      <div
        aria-hidden="true"
        className={
          "glass-strong rounded-[28px] p-3 min-[561px]:p-4 " +
          "min-[961px]:[transform:rotateX(14deg)] origin-top shadow-[0_40px_120px_-30px_rgba(8,40,60,0.5)]"
        }
      >
        <div className="flex gap-3">
          {/* mini sidebar */}
          <div className="glass hidden w-40 flex-none flex-col gap-2 rounded-2xl p-3 min-[768px]:flex">
            <div className="mb-2 flex items-center gap-2">
              <BrandTile size="size-6" />
              <span className="text-[0.7rem] font-bold text-text">Malaria System</span>
            </div>
            {["Analytics", "Decision Support", "Case Reports", "Forecasts", "Allocation", "Counties"].map((n, i) => (
              <div
                key={n}
                className={`rounded-lg px-2 py-1.5 text-[0.65rem] ${i === 0 ? "bg-[var(--glass-active)] font-semibold text-text" : "text-muted"}`}
              >
                {n}
              </div>
            ))}
          </div>
          {/* mini main */}
          <div className="min-w-0 flex-1">
            <div className="glass mb-3 flex h-9 items-center rounded-xl px-3">
              <div className="h-4 w-40 rounded-full bg-[var(--glass-hover-bg)]" />
              <div className="ml-auto flex gap-1.5">
                <div className="size-5 rounded-full bg-accent/60" />
                <div className="size-5 rounded-full bg-series-1/60" />
              </div>
            </div>
            <div className="mb-1 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-accent-text">Analytics overview</div>
            <div className="mb-3 text-[1.05rem] font-bold tracking-[-0.02em] text-text">Good afternoon</div>
            <div className="mb-3 grid grid-cols-[1.6fr_1fr] gap-3">
              <div className="glass rounded-xl p-3">
                <div className="mb-2 text-[0.65rem] font-semibold text-text">Confirmed cases</div>
                <div className="flex h-24 items-end gap-1.5 min-[561px]:h-32">
                  {bars.map((h, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-t-[4px] ${i === bars.length - 1 ? "bg-accent" : "bg-accent/30"}`}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>
              <div className="glass grid place-items-center rounded-xl p-3">
                <svg viewBox="0 0 42 42" className="size-20 min-[561px]:size-28">
                  <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--track-bg)" strokeWidth="4.5" />
                  <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--accent)" strokeWidth="4.5" strokeDasharray="72 28" strokeDashoffset="25" strokeLinecap="round" />
                  <circle cx="21" cy="21" r="15.9" fill="none" stroke="#e0a83b" strokeWidth="4.5" strokeDasharray="10 90" strokeDashoffset="-50" strokeLinecap="round" />
                  <circle cx="21" cy="21" r="15.9" fill="none" stroke="#d9534f" strokeWidth="4.5" strokeDasharray="6 94" strokeDashoffset="-63" strokeLinecap="round" />
                </svg>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 min-[561px]:grid-cols-4">
              {tiles.map((t) => (
                <div key={t.l} className="glass rounded-xl p-3">
                  <div className="mb-2 size-5 rounded-md bg-accent-soft" />
                  <div className="text-[0.95rem] font-bold leading-none tabular-nums text-text">{t.v}</div>
                  <div className="mt-1 text-[0.6rem] text-muted">{t.l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ kicker, title, accent, children }: { kicker: string; title: string; accent: string; children?: ReactNode }) {
  return (
    <div className="mb-10 max-w-[720px]">
      <span className={`${KICKER} mb-4`}>
        <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
        {kicker}
      </span>
      <h2 className={`${DISPLAY} text-[clamp(2rem,5vw,3.2rem)] font-bold leading-[1.04] text-text`}>
        {title} <span className={GRADIENT_TEXT}>{accent}</span>
      </h2>
      {children}
    </div>
  );
}

export default function LandingPage() {
  const { theme } = useTheme();
  const stats = useLiveStats();

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Kinga Sentinel";
    return () => {
      document.title = prevTitle;
    };
  }, []);

  return (
    <div
      data-testid="landing-page"
      style={TOKENS}
      className="relative min-h-screen overflow-x-clip text-text antialiased selection:bg-accent selection:text-white"
    >
      {/* Extra colour over the shared body gradient — what the hero's glass blurs. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[1400px] overflow-hidden">
        <div className="absolute -top-[260px] -left-[10%] size-[760px] rounded-full bg-accent/25 blur-[140px]" />
        <div className="absolute top-[80px] -right-[12%] size-[680px] rounded-full bg-series-1/25 blur-[140px]" />
        <div className="absolute top-[760px] left-[30%] size-[620px] rounded-full bg-[#38bdf8]/15 blur-[150px]" />
      </div>

      {/* Navigation — the same floating glass bar as the app's top bar. */}
      <div className="sticky top-0 z-50 px-3 pt-3">
        <nav aria-label="Main" className="glass-strong mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-2 rounded-2xl pr-3 pl-4 max-[400px]:pl-3 max-[400px]:pr-2">
          <a href="#top" className="flex min-w-0 items-center gap-2.5 text-[1rem] font-bold tracking-[-0.01em] whitespace-nowrap text-text no-underline max-[400px]:text-[0.9rem]">
            <BrandTile />
            Kinga Sentinel
          </a>
          <div className="hidden items-center gap-1 min-[721px]:flex">
            {[
              ["#live", "Live data"],
              ["#simulate", "Simulations"],
              ["#how", "How it works"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-xl px-3.5 py-2 text-[0.9rem] font-medium text-text-secondary no-underline transition-colors hover:bg-[var(--glass-hover-bg)] hover:text-text"
              >
                {label}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <ThemeButton />
            <Link
              to="/dashboard"
              className="rounded-full bg-accent px-5 py-2.5 text-[0.85rem] max-[400px]:px-3.5 max-[400px]:text-[0.8rem] font-semibold whitespace-nowrap text-[#04231b] no-underline transition hover:brightness-[1.08] motion-safe:hover:-translate-y-px"
            >
              See the platform
            </Link>
          </div>
        </nav>
      </div>

      <main className="relative mx-auto max-w-[1240px] px-4 min-[561px]:px-6">
        {/* HERO */}
        <section id="top" className="grid grid-cols-1 items-center gap-2 pt-12 min-[961px]:grid-cols-[1fr_1fr] min-[961px]:pt-8">
          <div className="text-center min-[961px]:text-left">
            <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-text-secondary">
              <span className="size-1.5 rounded-full bg-risk-low" aria-hidden="true" />
              Malaria early warning for Kenya's lake-region &amp; coastal counties
            </span>
            <h1 className={`${DISPLAY} mt-7 text-[clamp(2.7rem,6vw,4.6rem)] leading-[0.98] font-extrabold text-text`}>
              Predict outbreaks <span className={`${GRADIENT_TEXT} pb-2`}>before the season peaks.</span>
            </h1>
            <p className="mx-auto mt-7 mb-0 max-w-[50ch] text-[1.1rem] leading-[1.6] text-text-secondary min-[961px]:mx-0">
              Tamper-evident case reporting, climate-driven outbreak forecasting and risk-weighted vaccine allocation in
              one system, in English or Kiswahili, built for low-bandwidth networks.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3 min-[961px]:justify-start">
              <Link className={BTN_PRIMARY} to="/dashboard">
                Launch the dashboard {ARROW}
              </Link>
              <Link className={BTN_GHOST} to="/upload-simulate">
                Try the simulator
              </Link>
            </div>
          </div>
          <MosquitoStage theme={theme} />
        </section>

        {/* PRODUCT PREVIEW */}
        <section aria-label="Dashboard preview" className="mt-10 min-[961px]:mt-4">
          <DashboardPreview stats={stats} />
        </section>

        {/* LIVE NUMBERS + PILLARS */}
        <section id="live" aria-labelledby="pillars-heading" className="scroll-mt-24 pt-20">
          <h2 id="pillars-heading" className="sr-only">
            What Kinga Sentinel does
          </h2>
          <dl className="m-0 grid grid-cols-2 gap-4 min-[768px]:grid-cols-4">
            {stats.counties !== null ? (
              <StatTile live value={String(stats.counties)} label="Counties monitored" />
            ) : (
              <StatTile value="Monthly" label="County-level risk forecasts" />
            )}
            {stats.latestReport ? (
              <StatTile live value={formatDayLabel(stats.latestReport)} label="Latest facility report" />
            ) : (
              <StatTile value="0" label="Logins needed to run a simulation" />
            )}
            {stats.auc !== null ? (
              <StatTile live value={stats.auc.toFixed(2)} label="Forecast AUC on held-out months" />
            ) : (
              <StatTile value="XGBoost" label="Climate-driven risk model" />
            )}
            <StatTile value="EN / SW" label="English & Kiswahili interface" />
          </dl>

          <div className="mt-6 grid grid-cols-1 gap-5 min-[768px]:grid-cols-3">
            {PILLARS.map((p) => (
              <div
                key={p.title}
                className="glass rounded-3xl p-6 transition duration-200 hover:bg-[var(--glass-hover-bg)] motion-safe:hover:-translate-y-1"
              >
                <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent-text" aria-hidden="true">
                  {p.icon}
                </span>
                <span className="mt-5 block text-xs font-semibold uppercase tracking-[0.1em] text-muted">{p.kicker}</span>
                <h3 className="mt-1.5 mb-2 text-xl font-bold tracking-[-0.015em] text-text">{p.title}</h3>
                <p className="m-0 text-sm leading-relaxed text-text-secondary">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SIMULATIONS */}
        <section id="simulate" className="scroll-mt-24 pt-24 min-[561px]:pt-32">
          <SectionHeader kicker="Simulations" title="From noise to a forecast," accent="in one flow.">
            <p className="mt-5 mb-0 max-w-[58ch] text-[1.05rem] leading-[1.6] text-text-secondary">
              Uncertainty collapses into a projection you can plan around. Try a scenario and see how rainfall or an
              intervention bends the curve.
            </p>
          </SectionHeader>
          <FlowMatchingSim theme={theme} />
          <Link
            to="/simulations"
            className="mt-6 inline-flex items-center gap-2 text-[0.92rem] font-semibold text-accent-text no-underline transition-[gap] duration-200 hover:gap-3"
          >
            Open the full simulation workspace {ARROW}
          </Link>
        </section>

        {/* HOW IT WORKS — a three-step timeline */}
        <section id="how" className="scroll-mt-24 pt-24 min-[561px]:pt-32">
          <SectionHeader kicker="How it works" title="From a facility report" accent="to a county response." />
          <ol className="relative m-0 grid list-none grid-cols-1 gap-5 p-0 min-[850px]:grid-cols-3">
            <span
              aria-hidden="true"
              className="absolute top-[52px] right-[16%] left-[16%] hidden h-0.5 rounded-full bg-gradient-to-r from-accent via-series-1 to-accent opacity-50 min-[850px]:block"
            />
            {STEPS.map((step, i) => (
              <li key={step.title} className="glass relative rounded-3xl p-7">
                <span
                  aria-hidden="true"
                  className="relative mb-6 grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-accent to-series-1 text-white shadow-[0_6px_18px_rgba(20,163,127,0.35)]"
                >
                  {step.icon}
                </span>
                <span className="text-xs font-semibold tracking-[0.1em] text-muted">STEP {String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-1 mb-2 text-lg font-bold text-text">{step.title}</h3>
                <p className="m-0 text-sm leading-relaxed text-text-secondary">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* CALL TO ACTION */}
        <section className="pt-24 min-[561px]:pt-32">
          <div className="glass-strong relative isolate overflow-hidden rounded-[36px] px-6 py-16 text-center min-[561px]:px-12 min-[561px]:py-20">
            <div
              aria-hidden="true"
              className="absolute top-full left-1/2 -z-10 size-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--accent)_40%,transparent),color-mix(in_srgb,var(--series-1)_22%,transparent)_40%,transparent_65%)]"
            />
            <h2 className={`${DISPLAY} mx-auto max-w-[18ch] text-[clamp(2rem,5vw,3.4rem)] leading-[1.02] font-extrabold text-text`}>
              Built for the counties carrying the heaviest burden.
            </h2>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <Link className={BTN_PRIMARY} to="/dashboard">
                Explore the platform {ARROW}
              </Link>
              <Link className={BTN_GHOST} to="/chain-integrity">
                Simulate a tampered record
              </Link>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="pt-10 pb-8">
          <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4 text-[0.8rem] text-muted">
            <span className="flex items-center gap-2 font-bold text-text-secondary">
              <BrandTile size="size-6" />
              Kinga Sentinel
            </span>
            <span className="max-w-[60ch]">
              Undergraduate public-health research prototype. Not deployed by any ministry or county health office.
            </span>
          </div>
        </footer>
      </main>
    </div>
  );
}
