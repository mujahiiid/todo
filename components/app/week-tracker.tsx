"use client";

import { addWeeks, format, isToday, subWeeks } from "date-fns";
import { ArrowLeft, ArrowRight, Flame } from "lucide-react";
import { useState } from "react";
import type { RoutineTask } from "@/lib/types";
import { currentTaskStreak, dateKey, formatWeekLabel, getWeekRange, isTaskDue, weekDays } from "@/lib/week";
import { useRoutine } from "@/components/app/app-provider";
import { StatusButton } from "@/components/app/status-button";
import { cn } from "@/lib/utils";

export function WeekTracker({ tasks }: { tasks: RoutineTask[] }) {
  const { state, setStatus } = useRoutine();
  const [anchor, setAnchor] = useState(() => new Date());
  const { start, end } = getWeekRange(anchor, state.settings.weekStartsOn);
  const currentStart = getWeekRange(new Date(), state.settings.weekStartsOn).start;
  const currentWeek = dateKey(start) === dateKey(currentStart);
  const streakAsOf = currentWeek && end > new Date() ? new Date() : end;
  return <><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2">{tasks.map((task) => <div key={task.id} className="inline-flex items-center gap-2 rounded-full border border-white/[.07] px-3 py-1.5 text-xs text-zinc-400"><Flame className="size-3.5 text-orange-300" /><span>{task.title}</span><span className="font-semibold text-white">{currentTaskStreak(task, state.logs, streakAsOf, currentWeek)}d</span></div>)}</div><div className="flex items-center gap-2"><button type="button" onClick={() => setAnchor(subWeeks(anchor, 1))} className="rounded-lg p-2 text-zinc-400 hover:bg-white/[.06]" aria-label="Previous week"><ArrowLeft className="size-4" /></button><span className="min-w-32 text-center text-xs text-zinc-500">{formatWeekLabel(anchor, state.settings.weekStartsOn)}{currentWeek ? " · Current" : ""}</span><button type="button" onClick={() => setAnchor(addWeeks(anchor, 1))} disabled={currentWeek} className="rounded-lg p-2 text-zinc-400 hover:bg-white/[.06] disabled:opacity-30" aria-label="Next week"><ArrowRight className="size-4" /></button></div></div><div className="divide-y divide-white/[.06]">{weekDays(anchor, state.settings.weekStartsOn).map((day) => {
    const due = tasks.flatMap((task) => isTaskDue(task.frequency, day) ? task.slots.map((slot) => ({ task, slot })) : []);
    return <section key={day.toISOString()} className={cn("grid gap-4 py-6 first:pt-2 sm:grid-cols-[120px_1fr]", isToday(day) && "relative")}>
      <div><div className={cn("text-[11px] font-semibold uppercase tracking-[.18em] text-zinc-600", isToday(day) && "text-lime-300")}>{isToday(day) ? "Today · " : ""}{format(day, "EEE")}</div><div className="mt-1 text-xl font-medium text-zinc-200">{format(day, "d MMM")}</div></div>
      <div className="space-y-2">{due.length ? due.map(({ task, slot }) => { const status = state.logs.find((log) => log.taskId === task.id && log.date === dateKey(day) && log.slotId === slot.id)?.status ?? "pending"; return <div key={`${task.id}-${slot.id}`} className="flex min-h-11 items-center gap-3 rounded-xl px-2 transition hover:bg-white/[.025]"><StatusButton status={status} onChange={(next) => setStatus(task.id, dateKey(day), slot.id, next)} label={`${task.title} ${slot.label ?? slot.time}`} /><div className="min-w-0 flex-1"><div className={cn("text-sm text-zinc-200", status === "completed" && "text-zinc-500 line-through")}>{task.title}</div><div className="text-xs text-zinc-600">{slot.label && `${slot.label} · `}{slot.time}</div></div></div>; }) : <div className="py-2 text-sm text-zinc-700">Rest day</div>}</div>
    </section>;
  })}</div></>;
}
