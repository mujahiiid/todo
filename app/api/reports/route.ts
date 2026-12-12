import { differenceInCalendarDays, isValid, parseISO } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { isAppState } from "@/lib/state-storage";
import type { AppState } from "@/lib/types";
import { dateKey, getWeekRange } from "@/lib/week";
import { buildWeeklyReport } from "@/lib/weekly-report";
import { renderWeeklyReportPdf } from "@/lib/weekly-report-pdf";

export const runtime = "nodejs";

const privateHeaders = { "Cache-Control": "private, no-store" };

function reportError(message: string, status: number) {
  return new Response(message, { status, headers: privateHeaders });
}

function parseDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = parseISO(value);
  return isValid(day) && dateKey(day) === value ? day : null;
}

function todayIn(timeZone: string) {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      year: "numeric", month: "2-digit", day: "2-digit", timeZone,
    }).formatToParts(now);
    const date = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return parseISO(date.year + "-" + date.month + "-" + date.day);
  } catch {
    return now;
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const pageId = params.get("pageId");
  const requestedWeek = params.get("week");
  const requestedDay = requestedWeek === null ? null : parseDay(requestedWeek);
  if (requestedWeek !== null && !requestedDay) return reportError("Invalid week. Use YYYY-MM-DD.", 400);
  if (params.get("scope") === "page" && !pageId) return reportError("Select a page to export.", 400);

  const supabase = await createClient();
  if (!supabase) return reportError("Reports are unavailable because cloud storage is not configured.", 503);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reportError("Open Ritual and connect to your workspace to export a report.", 401);

  let state: AppState | null = null;
  let range: { start: Date; end: Date } | null = null;
  if (requestedDay && requestedWeek) {
    const { data: archive, error } = await supabase.from("weekly_archives").select("week_end,snapshot")
      .eq("user_id", user.id).eq("week_start", requestedWeek).maybeSingle();
    if (error) return reportError("Could not load the archived week. Try again.", 503);
    if (archive) {
      const end = typeof archive.week_end === "string" ? parseDay(archive.week_end) : null;
      if (!end || differenceInCalendarDays(end, requestedDay) !== 6 || !isAppState(archive.snapshot)) {
        return reportError("This archived week is unavailable.", 404);
      }
      state = archive.snapshot;
      range = { start: requestedDay, end };
    }
  }

  if (!state || !range) {
    const { data, error } = await supabase.from("user_app_states").select("state")
      .eq("user_id", user.id).maybeSingle();
    if (error) return reportError("Could not load the saved workspace. Try again.", 503);
    if (!isAppState(data?.state)) return reportError("No saved workspace is available to export.", 404);
    state = data.state;
    range = getWeekRange(requestedDay ?? todayIn(state.settings.timezone), state.settings.weekStartsOn);
  }

  const pages = state.pages.filter((page) => page.kind !== "note" && (!pageId || page.id === pageId));
  if (pageId && pages.length === 0) return reportError("Page not found for this week.", 404);

  const { start, end } = range;
  const report = buildWeeklyReport(pages, state.logs, start, end);
  const title = pageId ? pages[0].name : "All routines";
  const slug = title.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 72) || "Ritual";
  const filename = slug + "_" + dateKey(start) + "_to_" + dateKey(end) + ".pdf";
  const bytes = await renderWeeklyReportPdf(title, start, end, report);
  return new Response(Buffer.from(bytes), {
    headers: { ...privateHeaders, "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="' + filename + '"' },
  });
}
