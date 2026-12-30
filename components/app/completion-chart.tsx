import { useId, useState } from "react";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { ar as arabic } from "date-fns/locale";
import { dateKey, getWeekRange, pageTasks } from "@/lib/week";
import { buildWeeklyReport } from "@/lib/weekly-report";
import { useRoutine } from "./app-provider";

type Report = ReturnType<typeof buildWeeklyReport>;

export function CompletionChart() {
  const { state } = useRoutine();
  const ar = state.settings.locale === "ar";
  const [monthly, setMonthly] = useState(false);
  const [habit, setHabit] = useState("");
  const groups = state.pages.map(page => ({ page, tasks: pageTasks(page.blocks) }))
    .filter(group => group.tasks.length);
  const selectedId = groups.some(group => group.tasks.some(task => task.id === habit)) ? habit : "";
  const pages = selectedId ? state.pages.map(page => ({
    ...page, blocks: page.blocks.filter(block => block.config.task?.id === selectedId),
  })) : state.pages;
  const now = new Date();
  const { start, end } = monthly
    ? { start: startOfMonth(now), end: endOfMonth(now) }
    : getWeekRange(now, state.settings.weekStartsOn);
  const { days } = buildWeeklyReport(pages, state.logs, start, end);

  return (
    <section className="mt-4 rounded-2xl border border-ink/10 bg-surface p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <select aria-label={ar ? "العادة" : "Habit"} value={selectedId} onChange={event => setHabit(event.target.value)}
          className="min-w-0 max-w-full truncate rounded-xl border border-ink/10 bg-raised px-3 py-2 text-foreground sm:max-w-[55%]">
          <option value="">{ar ? "كل العادات" : "All habits"}</option>
          {groups.map(({ page, tasks }) => (
            <optgroup key={page.id} label={page.name}>
              {tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
            </optgroup>
          ))}
        </select>
        <div className="flex rounded-xl bg-background p-1">
          {[ar ? "أسبوع" : "Week", ar ? "شهر" : "Month"].map((label, index) => (
            <button key={label} type="button" aria-pressed={monthly === (index === 1)}
              onClick={() => setMonthly(index === 1)}
              className="rounded-lg px-4 py-1.5 text-subtle aria-pressed:bg-lime-300 aria-pressed:text-zinc-950">
              <span className="text-sm font-medium">{label}</span>
            </button>
          ))}
        </div>
      </div>
      <DailyPlot key={dateKey(start) + days.length} days={days} ar={ar} />
    </section>
  );
}

function DailyPlot({ days, ar }: { days: Report["days"]; ar: boolean }) {
  const monthly = days.length > 7;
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
    const tick = monthly ? (index % 5 === 0 ? date.getDate() : null) : label.split(" ")[0];
    return { key, label, detail, rate, tick, x: index * 600 / (days.length - 1), y: 100 - (rate ?? 0) };
  });
  const active = points.find((point) => point.key === selected) ?? points[0];
  const recorded = points.filter((point) => point.rate !== null);
  const line = recorded.map(({ x, y }) => `${x},${y}`).join(" ");

  return (
    <>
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
        {points.map(({ key, label, detail, tick, x, y, rate }) => (
          <button key={key} type="button" aria-label={`${label} · ${detail}`} aria-pressed={key === active.key}
            onFocus={() => select(key)} onPointerEnter={() => select(key)} onClick={() => select(key)}
            className="absolute -top-2 h-[calc(100%+3rem)] w-1/6 -translate-x-1/2 rounded-md text-xs text-subtle outline-accent-ink aria-pressed:text-accent-ink"
            style={{ left: `${x / 6}%`, width: `${100 / (days.length - 1)}%` }}>
            <span className="absolute inset-x-0 top-2 bottom-10">
              {key === active.key && <span className="absolute inset-y-0 left-1/2 border-l border-accent-ink/40" />}
              {rate !== null && <span style={{ top: `${y}%` }} className={`absolute left-1/2 ${monthly ? "size-1.5 sm:size-2" : "size-3"} -translate-1/2 rounded-full border-2 border-accent-ink transition-transform ${key === active.key ? "scale-125 bg-accent-ink ring-4 ring-accent-ink/15" : "bg-surface"}`} />}
            </span>
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-center text-[10px] sm:text-xs">{tick}</span>
          </button>
        ))}
      </div>
      {monthly && (
        <input type="range" min={0} max={days.length - 1} value={points.indexOf(active)}
          aria-label={ar ? "يوم الشهر" : "Day of month"} aria-valuetext={active.label}
          dir="ltr" className="block h-8 w-full accent-accent-ink sm:hidden"
          onChange={event => select(points[event.target.valueAsNumber].key)} />
      )}
    </>
  );
}
