import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { subWeeks } from "date-fns";
import type { AppState } from "@/lib/types";
import { currentTaskStreak, dateKey, getWeekRange, isTaskDue, pageTasks, weekDays } from "@/lib/week";

function localCalendarDateAtNoon(timeZone: string) {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  }
  const calendar = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(Number(calendar.year), Number(calendar.month) - 1, Number(calendar.day), 12));
}

export async function POST(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY; if (!url || !key) return NextResponse.json({ error: "Supabase is not configured" }, { status: 503 });
  const supabase = createClient(url, key, { auth: { persistSession: false } }); const { data: snapshots, error } = await supabase.from("user_app_states").select("user_id,state"); if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  let archived = 0;
  for (const snapshot of snapshots ?? []) {
    if (!(snapshot.state as AppState).settings.automaticReports) continue;
    const state = snapshot.state as AppState; const localToday = localCalendarDateAtNoon(state.settings.timezone || "UTC"); const currentWeekStart = getWeekRange(localToday, state.settings.weekStartsOn).start; const anchor = subWeeks(currentWeekStart, 1); const { start, end } = getWeekRange(anchor, state.settings.weekStartsOn); const dates = weekDays(anchor, state.settings.weekStartsOn); let completed = 0; let missed = 0; let pending = 0;
    for (const task of state.pages.flatMap((page) => pageTasks(page.blocks))) for (const day of dates) if (isTaskDue(task.frequency, day)) for (const slot of task.slots) { const status = state.logs.find((log) => log.taskId === task.id && log.slotId === slot.id && log.date === dateKey(day))?.status ?? "pending"; if (status === "completed") completed += 1; else if (status === "missed") missed += 1; else pending += 1; }
    const total = completed + missed + pending;
    const streaks = Object.fromEntries(state.pages.flatMap((page) => pageTasks(page.blocks).map((task) => [task.id, { title: task.title, days: currentTaskStreak(task, state.logs, end, false) }])));
    const archivedState = { ...state, pages: state.pages.filter((page) => page.kind !== "note"), settings: { ...state.settings } };
    delete archivedState.settings.todayAppearance;
    const { error: archiveError } = await supabase.from("weekly_archives").upsert({ user_id: snapshot.user_id, week_start: dateKey(start), week_end: dateKey(end), snapshot: archivedState, streaks, completed, missed, pending, completion_rate: total ? Math.round(completed / total * 10_000) / 100 : 0, report_available: true }, { onConflict: "user_id,week_start", ignoreDuplicates: true });
    if (!archiveError) archived += 1;
  }
  return NextResponse.json({ ok: true, archived });
}

export const GET = POST;
