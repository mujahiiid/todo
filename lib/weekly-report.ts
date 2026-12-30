import { eachDayOfInterval } from "date-fns";
import { plainDescription } from "@/lib/description-format";
import type { CompletionLog, RoutinePage, TaskStatus } from "@/lib/types";
import { dateKey, isTaskDue, pageTasks } from "@/lib/week";

function logKey(taskId: string, slotId: string, date: string) {
  return JSON.stringify([taskId, slotId, date]);
}

export function buildWeeklyReport(pages: RoutinePage[], logs: CompletionLog[], start: Date, end: Date) {
  const first = dateKey(start);
  const last = dateKey(end);
  const statuses = new Map<string, TaskStatus>();
  for (const log of logs) {
    if (log.date >= first && log.date <= last) {
      statuses.set(logKey(log.taskId, log.slotId, log.date), log.status);
    }
  }

  const summary = { completed: 0, missed: 0, pending: 0 };
  const schedules = pages.map((page) => ({ id: page.id, name: page.name, tasks: pageTasks(page.blocks) }));
  const days = eachDayOfInterval({ start, end }).map((date) => {
    const key = dateKey(date);
    const routines = schedules.flatMap((routine) => {
      const rows = routine.tasks.flatMap((task) => {
        if (!isTaskDue(task.frequency, date)) return [];
        return task.slots.map((slot) => {
          const recorded = statuses.get(logKey(task.id, slot.id, key));
          const status: TaskStatus = recorded === "completed" || recorded === "missed" ? recorded : "pending";
          summary[status] += 1;
          return { title: task.title, label: slot.label, time: slot.time, status };
        });
      });
      return rows.length ? [{ id: routine.id, name: routine.name, rows }] : [];
    });
    return { date, routines };
  });

  const total = summary.completed + summary.missed + summary.pending;
  const completionRate = total ? Math.round(10_000 * summary.completed / total) / 100 : 0;
  const notes = pages.flatMap((page) => {
    const text = plainDescription(page.description ?? "").trim();
    return text ? [{ name: page.name, text }] : [];
  });
  return { days, summary, total, completionRate, notes };
}
