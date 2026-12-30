"use client";

import { format, parseISO } from "date-fns";
import { Award, Bell, Check, Download, Flame, Globe2, Moon, Sparkles, TrendingUp, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusButton } from "@/components/app/status-button";
import { useHabitStatus } from "@/components/app/habit-progress";
import { CoverEditor, TodayCover, defaultAppearance } from "@/components/app/today-cover";
import { useRoutine } from "@/components/app/app-provider";
import { createClient } from "@/lib/supabase/client";
import { dictionary } from "@/lib/i18n";
import { getHabitProgress } from "@/lib/gamification";
import { CompletionChart } from "./completion-chart";
import { buildWeeklyReport } from "@/lib/weekly-report";
import { currentTaskStreak, dateKey, formatWeekLabel, isTaskDue, pageTasks, weekDays } from "@/lib/week";

function vapidKey(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4); const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

function DisplayNameForm({ prompt = false }: { prompt?: boolean }) {
  const { state, updateSettings } = useRoutine();
  const appearance = state.settings.todayAppearance ?? defaultAppearance;
  const [name, setName] = useState(appearance.name);
  const ar = state.settings.locale === "ar";
  const trimmedName = name.trim();

  return (
    <form className="rounded-2xl border border-ink/10 bg-surface p-4" onSubmit={(event) => {
      event.preventDefault();
      if (prompt && !trimmedName) return;
      updateSettings({ todayAppearance: { ...appearance, name: trimmedName }, displayNamePromptDismissed: true });
      setName(trimmedName);
      toast.success(ar ? "تم حفظ اسم العرض" : "Display name saved");
    }}>
      {prompt && <h2 className="mb-3 text-base font-semibold text-foreground">{ar ? "تحب نناديك إيه؟" : "What should we call you?"}</h2>}
      <div className="flex flex-wrap items-end gap-2">
        <label className="field-label min-w-40 flex-1">
          {ar ? "اسم العرض" : "Display name"}
          <input className="input" autoComplete="nickname" maxLength={40} value={name} onChange={(event) => setName(event.target.value)} placeholder={ar ? "اسمك" : "Your name"} />
        </label>
        <Button type="submit" disabled={prompt ? !trimmedName : trimmedName === appearance.name}>{ar ? "حفظ الاسم" : "Save name"}</Button>
        {prompt && <Button type="button" variant="ghost" onClick={() => updateSettings({ displayNamePromptDismissed: true })}>{ar ? "لاحقًا" : "Later"}</Button>}
      </div>
    </form>
  );
}

export function TodayView() {
  const { state, hydrated, demo, updateSettings } = useRoutine();
  const setHabitStatus = useHabitStatus();
  const [editCover, setEditCover] = useState(false);
  const t = dictionary(state.settings.locale);
  const today = new Date();
  const appearance = state.settings.todayAppearance ?? defaultAppearance;
  const groups = state.pages.map((page) => ({ page, entries: pageTasks(page.blocks).flatMap((task) => isTaskDue(task.frequency, today) ? task.slots.map((slot) => ({ task, slot })) : []) })).filter((group) => group.entries.length);
  const habitCount = new Set(groups.flatMap(({ entries }) => entries.map(({ task }) => task.id))).size;
  return <main className="min-h-dvh w-full bg-cover-surface">
    <h1 className="sr-only">{t.today}</h1>
    {editCover && <CoverEditor value={appearance} locale={state.settings.locale} habitCount={habitCount} onClose={() => setEditCover(false)} onSave={(todayAppearance) => {
      updateSettings({ todayAppearance });
      setEditCover(false);
    }} />}
    <div>
      <TodayCover appearance={appearance} locale={state.settings.locale} date={format(today, "EEEE, d MMMM")} habitCount={habitCount} onEdit={hydrated ? () => setEditCover(true) : undefined} />
      <section className="space-y-5 px-5 pb-8 sm:px-10 lg:px-14">
        {demo && <p className="text-sm text-muted">Demo workspace · Changes last until you close or reload this page.</p>}
        {hydrated && !demo && !appearance.name.trim() && !state.settings.displayNamePromptDismissed && <DisplayNameForm prompt />}
        <h2 className="text-xl font-semibold tracking-tight text-foreground">{state.settings.locale === "ar" ? "عادات اليوم" : "Today’s habits"}</h2>
        {groups.length ? groups.map(({ page, entries }) => (
          <section key={page.id}>
            <h3 className="flex items-center gap-2 pb-2 text-sm font-medium text-muted">
              <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: page.color }} />
              {page.name}
            </h3>
            <div className="divide-y divide-ink/10">
              {entries.map(({ task, slot }) => {
                const day = dateKey(today);
                const status = state.logs.find((log) => log.taskId === task.id && log.date === day && log.slotId === slot.id)?.status ?? "pending";
                return <div key={`${task.id}-${slot.id}`} className="flex min-h-14 items-center gap-3">
                  <StatusButton status={status} onChange={(next) => setHabitStatus(task, day, slot.id, next)} label={task.title} />
                  <div className="min-w-0 flex-1">
                    <div className="break-words text-sm text-foreground">{task.title}</div>
                    {slot.label && <div className="mt-0.5 text-xs text-muted">{slot.label}</div>}
                  </div>
                  <time className="font-mono text-xs text-muted">{slot.time}</time>
                </div>;
              })}
            </div>
          </section>
        )) : <p className="pb-3 text-sm text-muted">{t.emptyToday}</p>}
      </section>
    </div>
  </main>;
}

export function StatisticsView() {
  const { state } = useRoutine();
  const t = dictionary(state.settings.locale);
  const ar = state.settings.locale === "ar";
  const dates = weekDays(new Date(), state.settings.weekStartsOn);
  const report = buildWeeklyReport(state.pages, state.logs, dates[0], dates[6]);
  const metrics = [
    { label: ar ? "إنجاز الأسبوع" : "Weekly completion", value: Math.round(report.completionRate) + "%", Icon: TrendingUp, color: "text-accent-ink" },
    { label: t.complete, value: report.summary.completed, Icon: Check, color: "text-emerald-500" },
    { label: t.missed, value: report.summary.missed, Icon: X, color: "text-danger-ink" },
  ];
  const progress = state.pages.flatMap((page) => pageTasks(page.blocks)).map((task) => ({
    task, stats: getHabitProgress(task, state.logs), streak: currentTaskStreak(task, state.logs),
  }));
  const badgeLabels: Record<string, string> = { "first-day": t.badgeFirstDay, "seven-day-streak": t.badgeSevenDay, "thirty-day-streak": t.badgeThirtyDay, "fifty-days": t.badgeFiftyDays };
  return <main className="mx-auto w-full max-w-[820px] px-5 pb-24 pt-20 sm:px-8 lg:pt-12"><h1 className="text-4xl font-semibold tracking-tight text-foreground">{t.statistics}</h1><p className="mt-3 text-subtle">{formatWeekLabel(new Date(), state.settings.weekStartsOn)}</p>
    <div className="mt-7 grid grid-cols-3 gap-2 sm:gap-3">
      {metrics.map(({ label, value, Icon, color }) => (
        <div key={label} className="rounded-2xl border border-ink/10 bg-surface p-3 sm:p-5">
          <span className={color}><Icon className="size-8 rounded-xl bg-current/10 p-1.5" /></span>
          <div className="mt-3 text-2xl font-semibold tracking-tight tabular-nums sm:text-4xl">{value}</div>
          <div className="mt-1 text-xs text-subtle sm:text-sm">{label}</div>
        </div>
      ))}
    </div>
    <CompletionChart days={report.days} ar={ar} />
    <section className="mt-12"><div className="mb-5"><h2 className="text-xl font-semibold text-foreground">{t.habitProgress}</h2><p className="mt-1 text-sm text-subtle">{t.xpRule}</p></div>{progress.length ? <div className="grid gap-3 md:grid-cols-2">{progress.map(({ task, stats, streak }) => <article key={task.id} className="habit-progress rounded-2xl border border-ink/10 bg-surface p-5"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><h3 className="truncate text-base font-semibold text-foreground">{task.title}</h3><p className="mt-1 text-sm text-subtle">{t.level} {stats.level} · {stats.totalXp} XP</p></div><span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ink/[.08] px-2.5 py-1 text-xs text-secondary"><Flame className="size-3.5 text-streak-ink" />{streak}d</span></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-ink/[.07]"><div className="xp-fill h-full rounded-full bg-lime-300 transition-[width]" style={{ width: `${(stats.xpIntoLevel / stats.xpPerLevel) * 100}%` }} /></div><div className="mt-2 flex justify-between text-xs text-subtle"><span>{stats.xpIntoLevel}/{stats.xpPerLevel} XP</span><span>{stats.xpPerLevel - stats.xpIntoLevel} {t.xpToNextLevel}</span></div><div className="mt-4 text-xs text-subtle">{stats.completedDays} {t.completedDays}</div><div className="mt-4"><div className="mb-2 text-xs font-medium text-subtle">{t.badges}</div><div className="flex flex-wrap gap-2">{stats.badges.map((badge) => <span key={badge.id} title={badge.earned ? t.badgeUnlocked : t.badgeLocked} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs ${badge.earned ? "border-lime-300/20 bg-lime-300/[.08] text-positive-ink" : "border-ink/[.06] text-quiet"}`}><Award className="size-3.5" />{badgeLabels[badge.id]}</span>)}</div></div></article>)}</div> : <p className="rounded-2xl border border-dashed border-ink/10 p-8 text-sm text-subtle">{t.noHabitsYet}</p>}</section>
  </main>;
}

export function HistoryView() {
  const { state, demo } = useRoutine(); const t = dictionary(state.settings.locale);
  const [archives, setArchives] = useState<{ week_start: string; week_end: string; completed: number; missed: number; pending: number; completion_rate: number; streaks: Record<string, { title: string; days: number }> }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (demo) return;
    let active = true;
    void Promise.resolve().then(async () => {
      const supabase = createClient();
      if (!supabase) { if (active) { setError(true); setLoading(false); } return; }
      const { data, error: loadError } = await supabase.from("weekly_archives").select("week_start,week_end,completed,missed,pending,completion_rate,streaks").order("week_start", { ascending: false }).limit(52);
      if (!active) return;
      if (loadError) setError(true);
      else setArchives((data ?? []) as typeof archives);
      setLoading(false);
    });
    return () => { active = false; };
  }, [demo]);

  if (demo) return <main className="mx-auto w-full max-w-[820px] px-5 pt-20 sm:px-8 lg:pt-12">
    <h1 className="text-3xl font-semibold text-foreground">{t.history}</h1>
    <p className="mt-3 text-sm text-muted">Weekly archives are available in your personal workspace.</p>
  </main>;

  return <main className="mx-auto w-full max-w-[820px] px-5 pb-24 pt-20 sm:px-8 lg:pt-12"><h1 className="text-4xl font-semibold tracking-tight text-foreground">{t.history}</h1><p className="mt-3 text-subtle">Archived weeks and saved habit streaks.</p>{loading ? <p className="mt-10 text-sm text-subtle">Loading saved weeks…</p> : error ? <p role="alert" className="mt-10 text-sm text-danger-ink">Could not load archived weeks. Refresh to try again.</p> : archives.length === 0 ? <p className="mt-10 rounded-2xl border border-dashed border-ink/10 p-8 text-sm text-subtle">No weeks have been archived yet. Completed weeks are saved automatically.</p> : <div className="mt-10 divide-y divide-ink/[.07] border-y border-ink/[.07]">{archives.map((archive) => { const start = parseISO(archive.week_start); const end = parseISO(archive.week_end); const streaks = Object.values(archive.streaks ?? {}); return <section key={archive.week_start} className="py-5"><div className="flex flex-wrap items-center gap-4"><div className="min-w-[180px] flex-1"><div className="text-sm font-medium text-secondary">{format(start, "d MMM")} – {format(end, "d MMM yyyy")}</div><div className="mt-1 text-xs text-subtle">{archive.completion_rate}% completed · {archive.completed} done · {archive.missed} missed</div></div><div className="h-1.5 w-28 overflow-hidden rounded-full bg-ink/[.06]"><div className="h-full rounded-full bg-lime-300" style={{ width: `${Math.max(0, Math.min(100, Number(archive.completion_rate)))}%` }} /></div><a href={`/api/reports?week=${archive.week_start}`} target="_blank" rel="noreferrer"><Button variant="ghost" size="sm"><Download className="size-4" />PDF</Button></a></div><div className="mt-4 flex flex-wrap gap-2">{streaks.length ? streaks.map((streak) => <span key={streak.title} className="rounded-full border border-ink/[.07] px-3 py-1.5 text-xs text-muted">{streak.title} · <strong className="text-foreground">{streak.days}d</strong></span>) : <span className="text-xs text-subtle">No habit streaks were recorded for this week.</span>}</div></section>; })}</div>}</main>;
}

export function SettingsView() {
  const { state, demo, hydrated, syncInfo, pauseSync, resumeSync, switchAccount, updateSettings } = useRoutine(); const t = dictionary(state.settings.locale);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState(false);
  if (demo) return <main className="mx-auto w-full max-w-[720px] px-5 pt-20 sm:px-8 lg:pt-12">
    <h1 className="text-3xl font-semibold text-foreground">{t.settings}</h1>
    <p className="mt-3 text-sm text-muted">Use Edit cover on the Today page to try personalization. Account settings are available in your personal workspace.</p>
  </main>;
  const requestNotifications = async () => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return;
    const permission = await Notification.requestPermission(); updateSettings({ notifications: permission === "granted" });
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY; if (permission !== "granted" || !publicKey) return;
    const registration = await navigator.serviceWorker.ready; const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKey(publicKey) });
    await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(subscription.toJSON()) });
  };
  const connected = syncInfo.email !== null;
  const arabic = state.settings.locale === "ar";
  const paused = syncInfo.status === "paused";
  const canPause = connected || syncInfo.status === "guest" || syncInfo.status === "error";
  const changeAccount = async () => {
    setSwitching(true);
    setSwitchError(false);
    if (await switchAccount()) return;
    setSwitchError(true);
    setSwitching(false);
  };
  return <main className="mx-auto w-full max-w-[720px] px-5 pb-24 pt-20 sm:px-8 lg:pt-12">
    <h1 className="text-4xl font-semibold tracking-tight text-foreground">{t.settings}</h1>
    <div className="mt-10 space-y-10">
      <section>
        <h2 className="settings-title"><UserRound className="size-4" />{arabic ? "الملف الشخصي" : "Profile"}</h2>
        <DisplayNameForm />
      </section>
      <section>
        <h2 className="settings-title"><Globe2 className="size-4" />{t.accountSync}</h2>
        <div className="rounded-2xl border border-ink/[.07] p-5">
          <p role="status" className="text-sm font-medium text-secondary">
            {!hydrated ? t.checkingAccount : connected ? <>{t.signedInAs} <bdi className="break-all">{syncInfo.email}</bdi></> : syncInfo.status === "local" ? t.localOnly : syncInfo.status === "guest" ? t.guestSession : null}
          </p>
          {hydrated && syncInfo.message && <p role="alert" className="mt-2 text-sm text-danger-ink">{syncInfo.message}</p>}
          {switchError && <p role="alert" className="mt-2 text-sm text-danger-ink">{arabic ? "تعذّر تسجيل الخروج. حاول مرة أخرى." : "Could not sign out. Try again."}</p>}
          {hydrated && paused && (
            <p role="status" className="mt-2 text-sm text-warning-ink">
              {arabic ? "المزامنة متوقفة في هذا المتصفح. تغييراتك تُحفظ محليًا." : "Sync is paused in this browser. Changes are saved locally."}
            </p>
          )}
          {hydrated && connected && !paused && !syncInfo.message && (
            <p className="mt-2 text-sm text-muted">{state.pages.some((page) => pageTasks(page.blocks).length) ? t.syncOn : t.noHabitsForAccount}</p>
          )}
          {hydrated && !connected && !paused && syncInfo.status !== "local" && (
            <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-lime-300 px-4 text-sm font-medium text-zinc-950">
              {arabic ? "اربط بريدك" : "Connect with email"}
            </Link>
          )}
          {hydrated && (paused || canPause) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {(connected || paused) && (
                <Button type="button" onClick={changeAccount} disabled={switching}>
                  {switching ? (arabic ? "جارٍ تسجيل الخروج…" : "Signing out…") : (arabic ? "تبديل الحساب" : "Switch account")}
                </Button>
              )}
              {paused ? (
                <Button type="button" variant="outline" onClick={resumeSync} disabled={switching}>{arabic ? "استئناف المزامنة" : "Resume sync"}</Button>
              ) : (
                <Button type="button" variant="outline" onClick={pauseSync} disabled={switching}>{arabic ? "إيقاف المزامنة" : "Pause sync"}</Button>
              )}
              {!paused && (connected || syncInfo.status === "error") && (
                <a href="/app?view=settings" className="inline-flex min-h-10 items-center rounded-xl border border-ink/10 px-4 text-sm">
                  {arabic ? "تحديث المزامنة" : "Refresh sync"}
                </a>
              )}
            </div>
          )}
        </div>
      </section>
      <section><h2 className="settings-title"><Globe2 className="size-4" />Locale & time</h2><div className="settings-list"><label><span>{t.language}</span><select value={state.settings.locale} onChange={(e) => updateSettings({ locale: e.target.value as "en" | "ar" })}><option value="en">English</option><option value="ar">العربية</option></select></label><label><span>{t.timezone}</span><input value={state.settings.timezone} onChange={(e) => updateSettings({ timezone: e.target.value })} /></label><label><span>{t.weekStarts}</span><select value={state.settings.weekStartsOn} onChange={(e) => updateSettings({ weekStartsOn: Number(e.target.value) })}><option value={6}>Saturday</option><option value={0}>Sunday</option><option value={1}>Monday</option></select></label></div></section><section aria-labelledby="appearance-heading">
        <h2 id="appearance-heading" className="settings-title"><Moon className="size-4" />{arabic ? "المظهر" : "Appearance"}</h2>
        <div className="rounded-2xl border border-ink/10 bg-surface p-4">
          <fieldset>
            <legend className="mb-3 text-sm font-medium text-secondary">{t.theme}</legend>
            <div className="grid grid-cols-3 gap-2">
              {([{ value: "light", label: arabic ? "فاتح" : "Light" }, { value: "dark", label: arabic ? "داكن" : "Dark" }, { value: "system", label: arabic ? "حسب الجهاز" : "System" }] as const).map(({ value, label }) => (
                <label key={value} className="cursor-pointer">
                  <input type="radio" name="theme" value={value} checked={state.settings.theme === value} onChange={() => updateSettings({ theme: value })} className="peer sr-only" />
                  <span className="flex min-h-10 items-center justify-center rounded-lg border border-ink/10 px-2 text-center text-sm text-muted hover:bg-ink/5 peer-checked:border-accent-ink peer-checked:bg-lime-300/10 peer-checked:font-medium peer-checked:text-accent-ink peer-focus-visible:outline-2 peer-focus-visible:outline-accent-ink">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {state.settings.theme === "system" && <p className="mt-3 text-xs text-muted">{arabic ? "المظهر بيتغيّر تلقائيًا مع إعدادات جهازك." : "Wateera follows your device’s appearance setting."}</p>}
        </div>
      </section><section><h2 className="settings-title"><Bell className="size-4" />Notifications</h2><div className="rounded-2xl border border-ink/[.07] p-5"><div className="flex items-start gap-4"><div className="grid size-10 shrink-0 place-items-center rounded-full bg-lime-300/10 text-accent-ink"><Bell className="size-4" /></div><div className="flex-1"><div className="text-sm font-medium text-secondary">Gentle reminders</div><p className="mt-1 text-sm leading-6 text-subtle">{t.enableReminders}</p></div><Button size="sm" variant={state.settings.notifications ? "outline" : "default"} onClick={requestNotifications}>{state.settings.notifications ? "Enabled" : t.enable}</Button></div></div></section><section><h2 className="settings-title"><Sparkles className="size-4" />Weekly reports</h2><div className="settings-list"><label><span>Prepare weekly reports</span><input type="checkbox" checked={state.settings.automaticReports} onChange={(e) => updateSettings({ automaticReports: e.target.checked })} className="accent-lime-300" /></label></div></section></div></main>;
}
