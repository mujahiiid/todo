"use client";

import { addWeeks, format, isToday, subWeeks } from "date-fns";
import { ArrowLeft, ArrowRight, Download } from "lucide-react";
import { useState } from "react";
import type { RoutineTask } from "@/lib/types";
import { dateKey, formatWeekLabel, getWeekRange, isTaskDue, weekDays } from "@/lib/week";
import { useRoutine } from "@/components/app/app-provider";
import { StatusButton } from "@/components/app/status-button";
import { HabitProgressCard, useHabitStatus } from "@/components/app/habit-progress";
import { cn } from "@/lib/utils";

export function WeekTracker({ tasks, pageId }: { tasks: RoutineTask[]; pageId: string }) {
  const { state, demo } = useRoutine();
  const setHabitStatus = useHabitStatus();
  const [anchor, setAnchor] = useState(() => new Date());
  const { start, end } = getWeekRange(anchor, state.settings.weekStartsOn);
  const now = new Date();
  const currentStart = getWeekRange(now, state.settings.weekStartsOn).start;
  const currentWeek = dateKey(start) === dateKey(currentStart);
  const asOf = currentWeek ? now : end;
  const weekStart = dateKey(start);
  const weekEnd = dateKey(end);
  const progressLogs = currentWeek ? state.logs : state.logs.filter((log) => log.date <= weekEnd);
  const ar = state.settings.locale === "ar";
  const reportParams = new URLSearchParams({ scope: "page", pageId, week: weekStart });
  return <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-foreground">{ar ? "متابعة الأسبوع" : "Weekly tracker"}</h2>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setAnchor(subWeeks(anchor, 1))} className="rounded-lg p-2 text-muted hover:bg-ink/[.06]" aria-label={ar ? "الأسبوع السابق" : "Previous week"}><ArrowLeft className="size-4 rtl:rotate-180" /></button>
        <span className="min-w-32 text-center text-xs text-subtle">{formatWeekLabel(anchor, state.settings.weekStartsOn)}{currentWeek ? (ar ? " · الحالي" : " · Current") : ""}</span>
        <button type="button" onClick={() => setAnchor(addWeeks(anchor, 1))} disabled={currentWeek} className="rounded-lg p-2 text-muted hover:bg-ink/[.06] disabled:opacity-30" aria-label={ar ? "الأسبوع التالي" : "Next week"}><ArrowRight className="size-4 rtl:rotate-180" /></button>
        {!demo && <a href={`/api/reports?${reportParams}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-ink/10 px-2.5 text-xs font-medium text-secondary hover:bg-ink/5" aria-label={ar ? "تحميل تقرير الأسبوع كملف PDF" : "Download this week as PDF"}>
          <Download aria-hidden="true" className="size-3.5" />PDF
        </a>}
      </div>
    </div>
    {tasks.length > 0 && (
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        {tasks.map((task) => <HabitProgressCard key={task.id} task={task} logs={progressLogs} locale={state.settings.locale} asOf={asOf} current={currentWeek} weekStart={weekStart} weekEnd={weekEnd} />)}
      </div>
    )}
    <div className="divide-y divide-ink/[.06]">{weekDays(anchor, state.settings.weekStartsOn).map((day) => {
    const due = tasks.flatMap((task) => isTaskDue(task.frequency, day) ? task.slots.map((slot) => ({ task, slot })) : []);
    return <section key={day.toISOString()} className={cn("grid gap-4 py-6 first:pt-2 sm:grid-cols-[120px_1fr]", isToday(day) && "relative")}>
      <div><div className={cn("text-[11px] font-semibold uppercase tracking-[.18em] text-subtle", isToday(day) && "text-accent-ink")}>{isToday(day) ? "Today · " : ""}{format(day, "EEE")}</div><div className="mt-1 text-xl font-medium text-secondary">{format(day, "d MMM")}</div></div>
      <div className="space-y-2">{due.length ? due.map(({ task, slot }) => { const status = state.logs.find((log) => log.taskId === task.id && log.date === dateKey(day) && log.slotId === slot.id)?.status ?? "pending"; return <div key={`${task.id}-${slot.id}`} className="flex min-h-11 items-center gap-3 rounded-xl px-2 transition hover:bg-ink/[.025]"><StatusButton status={status} onChange={(next) => setHabitStatus(task, dateKey(day), slot.id, next)} label={`${task.title} ${slot.label ?? slot.time}`} /><div className="min-w-0 flex-1"><div className={cn("text-sm text-secondary", status === "completed" && "text-subtle line-through")}>{task.title}</div><div className="text-xs text-subtle">{slot.label && `${slot.label} · `}{slot.time}</div></div></div>; }) : <div className="py-2 text-sm text-quiet">Rest day</div>}</div>
    </section>;
  })}</div></>;
}
