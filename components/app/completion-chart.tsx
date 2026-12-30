import { useId, useState } from "react";
import { format } from "date-fns";
import { ar as arabic } from "date-fns/locale";
import { dateKey } from "@/lib/week";
import type { buildWeeklyReport } from "@/lib/weekly-report";

type Report = ReturnType<typeof buildWeeklyReport>;

export function CompletionChart({ days, ar }: { days: Report["days"]; ar: boolean }) {
  const gradient = useId();
  const today = dateKey(new Date());
  const [selected, select] = useState(today);
  const points = days.map(({ date, routines }, index) => {
    const rows = routines.flatMap((routine) => routine.rows);
    const done = rows.filter((row) => row.status === "completed").length;
    const key = dateKey(date);
    const rate = rows.length && key <= today ? Math.round(done * 100 / rows.length) : null;
    const label = format(date, "EEE d MMM", { locale: ar ? arabic : undefined });
    const detail = rate === null
      ? key > today ? (ar ? "قادم" : "Upcoming") : (ar ? "يوم راحة" : "Rest day")
      : `${done}/${rows.length} · ${rate}%`;
    return { key, label, detail, rate, x: index * 100, y: 100 - (rate ?? 0) };
  });
  const active = points.find((point) => point.key === selected) ?? points[0];
  const recorded = points.filter((point) => point.rate !== null);
  const line = recorded.map(({ x, y }) => `${x},${y}`).join(" ");

  return (
    <section className="mt-4 rounded-2xl border border-ink/10 bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{ar ? "الإنجاز اليومي" : "Daily completion"}</h2>
        <output className="text-sm text-secondary">{active.label} · <bdi className="font-semibold text-accent-ink">{active.detail}</bdi></output>
      </div>
      <div dir="ltr" className="relative mt-8 mr-5 mb-10 ml-12 h-40 sm:h-48">
        {[100, 75, 50, 25, 0].map((tick) => (
          <div key={tick} className="absolute w-full border-t border-dashed border-ink/10" style={{ top: `${100 - tick}%` }}>
            <span className="absolute right-full mr-3 -translate-y-1/2 text-xs text-subtle">{tick}%</span>
          </div>
        ))}
        {recorded.length > 1 && (
          <svg aria-hidden="true" className="absolute size-full overflow-visible text-accent-ink" viewBox="0 0 600 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id={gradient} x2="0" y2="1">
                <stop stopColor="currentColor" stopOpacity=".25" />
                <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <polygon points={`${recorded[0].x},100 ${line} ${recorded[recorded.length - 1].x},100`} fill={`url(#${gradient})`} />
            <polyline className="completion-line" points={line} pathLength="1" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        {points.map(({ key, label, detail, x, y, rate }) => (
          <button key={key} type="button" aria-label={`${label} · ${detail}`} aria-pressed={key === active.key}
            onFocus={() => select(key)} onPointerEnter={() => select(key)} onClick={() => select(key)}
            className="absolute -top-2 h-[calc(100%+3rem)] w-1/6 -translate-x-1/2 rounded-md text-xs text-subtle outline-accent-ink aria-pressed:text-accent-ink"
            style={{ left: `${x / 6}%` }}>
            <span className="absolute inset-x-0 top-2 bottom-10">
              {key === active.key && <span className="absolute inset-y-0 left-1/2 border-l border-accent-ink/40" />}
              {rate !== null && <span style={{ top: `${y}%` }} className={`absolute left-1/2 size-3 -translate-1/2 rounded-full border-2 border-accent-ink transition-transform ${key === active.key ? "scale-125 bg-accent-ink ring-4 ring-accent-ink/15" : "bg-surface"}`} />}
            </span>
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-center text-[10px] sm:text-xs">{label.split(" ")[0]}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
