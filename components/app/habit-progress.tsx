"use client";

import { Award, Flame, Target } from "lucide-react";
import { parseISO } from "date-fns";
import { toast } from "sonner";
import { useRoutine } from "@/components/app/app-provider";
import { getHabitProgress, getWeeklyGoalProgress, XP_PER_COMPLETED_DAY, type HabitBadgeId } from "@/lib/gamification";
import { dictionary } from "@/lib/i18n";
import type { CompletionLog, Locale, RoutineTask, TaskStatus } from "@/lib/types";
import { currentTaskStreak, dateKey, getWeekRange } from "@/lib/week";

function badgeLabels(locale: Locale): Record<HabitBadgeId, string> {
  const t = dictionary(locale);
  return {
    "first-day": t.badgeFirstDay,
    "seven-day-streak": t.badgeSevenDay,
    "thirty-day-streak": t.badgeThirtyDay,
    "fifty-days": t.badgeFiftyDays,
  };
}

export function useHabitStatus() {
  const { state, setStatus } = useRoutine();
  return (task: RoutineTask, date: string, slotId: string, status: TaskStatus) => {
    setStatus(task.id, date, slotId, status);
    if (status !== "completed") return;
    const slotIds = new Set(task.slots.map((slot) => slot.id));
    const alreadyCompleted = state.logs.some((log) =>
      log.taskId === task.id && log.date === date && log.status === "completed" && slotIds.has(log.slotId),
    );
    if (alreadyCompleted || !slotIds.has(slotId)) return;

    const before = getHabitProgress(task, state.logs);
    const updatedLogs = [...state.logs, { taskId: task.id, date, slotId, status }];
    const after = getHabitProgress(task, updatedLogs);
    const ar = state.settings.locale === "ar";
    const labels = badgeLabels(state.settings.locale);
    const milestones = after.badges.flatMap((badge, i) =>
      badge.earned && !before.badges[i].earned
        ? [ar ? `شارة جديدة: ${labels[badge.id]}` : `Badge unlocked: ${labels[badge.id]}`]
        : [],
    );
    if (after.level > before.level) {
      milestones.push(ar ? `وصلت للمستوى ${after.level}` : `Reached level ${after.level}`);
    }
    const { start, end } = getWeekRange(parseISO(date), state.settings.weekStartsOn);
    const goalBefore = getWeeklyGoalProgress(task, state.logs, dateKey(start), dateKey(end));
    const goalAfter = getWeeklyGoalProgress(task, updatedLogs, dateKey(start), dateKey(end));
    if (goalBefore && goalAfter && goalBefore.completedDays < goalBefore.target && goalAfter.completedDays >= goalAfter.target) {
      milestones.push(ar ? "حققت الهدف الأسبوعي" : "Weekly goal reached");
    }
    toast.success(`+${after.totalXp - before.totalXp} XP · ${task.title}`, {
      id: `habit-xp:${task.id}:${date}`,
      description: milestones.length ? milestones.join(" · ") : undefined,
    });
  };
}

export function HabitProgressCard({ task, logs, locale, asOf, current, weekStart, weekEnd }: {
  task: RoutineTask; logs: CompletionLog[]; locale: Locale; asOf: Date; current: boolean;
  weekStart: string; weekEnd: string;
}) {
  const stats = getHabitProgress(task, logs);
  const streak = currentTaskStreak(task, logs, asOf, current);
  const nextBadge = stats.badges.find((badge) => !badge.earned);
  const badgeProgress = nextBadge?.metric === "streak" ? streak : stats.completedDays;
  const remaining = Math.ceil((stats.xpPerLevel - stats.xpIntoLevel) / XP_PER_COMPLETED_DAY);
  const labels = badgeLabels(locale);
  const ar = locale === "ar";
  const t = dictionary(locale);
  const goal = getWeeklyGoalProgress(task, logs, weekStart, weekEnd);
  const goalReached = goal !== null && goal.completedDays >= goal.target;

  return (
    <article className="habit-progress rounded-2xl border border-ink/10 bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="wrap-break-word font-semibold text-foreground">{task.title}</h3>
          <p className="mt-0.5 text-xs text-muted">{t.level} {stats.level} · <bdi>{stats.totalXp} XP</bdi></p>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-xs text-streak-ink" aria-label={ar ? `الستريك ${streak}` : `Current streak: ${streak} scheduled days`}>
          <Flame aria-hidden="true" className="size-4" />{streak}
        </span>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label={ar ? "التقدم للمستوى التالي" : "Progress to the next level"} aria-valuemin={0} aria-valuemax={stats.xpPerLevel} aria-valuenow={stats.xpIntoLevel}>
        <div className="h-full rounded-full bg-lime-300 motion-safe:transition-[width]" style={{ width: `${100 * stats.xpIntoLevel / stats.xpPerLevel}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-2 text-xs text-muted">
        <bdi>{stats.xpIntoLevel}/{stats.xpPerLevel} XP</bdi>
        <span>{ar ? `أيام إنجاز متبقية للمستوى ${stats.level + 1}: ${remaining}` : `${remaining} ${remaining === 1 ? "day" : "days"} to level ${stats.level + 1}`}</span>
      </div>
      <div className="mt-3 flex items-start gap-2 border-t border-ink/10 pt-3 text-xs text-muted">
        <Award aria-hidden="true" className="size-4 shrink-0 text-accent-ink" />
        {nextBadge
          ? <span>{ar ? "الشارة الجاية" : "Next badge"} · <strong className="text-secondary">{labels[nextBadge.id]}</strong> · <bdi>{badgeProgress}/{nextBadge.threshold}</bdi></span>
          : <span>{ar ? "فتحت كل الشارات" : "All badges unlocked"}</span>}
      </div>
      {goal && (
        <div className="mt-3 border-t border-ink/10 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-secondary">
              <Target aria-hidden="true" className="size-4 text-accent-ink" />{ar ? "الهدف الأسبوعي" : "Weekly goal"}
            </span>
            <bdi className={goalReached ? "text-positive-ink" : "text-muted"}>{goal.completedDays}/{goal.target}</bdi>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10" role="progressbar"
            aria-label={ar ? "الهدف الأسبوعي" : "Weekly goal"} aria-valuemin={0} aria-valuemax={goal.target} aria-valuenow={Math.min(goal.completedDays, goal.target)}>
            <div className="h-full rounded-full bg-lime-300 motion-safe:transition-[width]" style={{ width: `${Math.min(100, 100 * goal.completedDays / goal.target)}%` }} />
          </div>
          {goalReached && <p className="mt-1.5 text-xs text-positive-ink">{ar ? "تم تحقيق الهدف" : "Goal reached"}</p>}
        </div>
      )}
    </article>
  );
}
