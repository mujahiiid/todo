import { addDays, differenceInCalendarDays, parseISO } from "date-fns";
import type { CompletionLog, RoutineTask } from "@/lib/types";
import { dateKey, isTaskDue } from "@/lib/week";

const XP_PER_COMPLETED_DAY = 10;
const XP_PER_LEVEL = 100;

export function getHabitProgress(task: RoutineTask, logs: CompletionLog[]) {
  const slotIds = new Set(task.slots.map((slot) => slot.id));
  const completedDates = new Set(
    logs
      .filter((log) => log.taskId === task.id && slotIds.has(log.slotId) && log.status === "completed")
      .map((log) => log.date),
  );
  const totalXp = completedDates.size * XP_PER_COMPLETED_DAY;
  const level = Math.floor(totalXp / XP_PER_LEVEL) + 1;
  const xpIntoLevel = totalXp % XP_PER_LEVEL;
  const completedDateList = [...completedDates].sort();
  let longestStreak = 0;
  let streak = 0;

  if (completedDateList.length) {
    const first = parseISO(completedDateList[0]);
    const span = differenceInCalendarDays(parseISO(completedDateList[completedDateList.length - 1]), first);
    for (let offset = 0; offset <= span; offset += 1) {
      const day = addDays(first, offset);
      if (!isTaskDue(task.frequency, day)) continue;
      if (completedDates.has(dateKey(day))) {
        streak += 1;
        longestStreak = Math.max(longestStreak, streak);
      } else {
        streak = 0;
      }
    }
  }

  return {
    totalXp,
    level,
    xpIntoLevel,
    xpPerLevel: XP_PER_LEVEL,
    completedDays: completedDates.size,
    longestStreak,
    badges: [
      { id: "first-day", threshold: 1, earned: completedDates.size >= 1 },
      { id: "seven-day-streak", threshold: 7, earned: longestStreak >= 7 },
      { id: "thirty-day-streak", threshold: 30, earned: longestStreak >= 30 },
      { id: "fifty-days", threshold: 50, earned: completedDates.size >= 50 },
    ],
  };
}
