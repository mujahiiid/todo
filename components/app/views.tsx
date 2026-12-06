"use client";

import { format, parseISO } from "date-fns";
import { Award, Bell, Check, Download, Flame, Globe2, Moon, Sparkles, TrendingUp, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusButton } from "@/components/app/status-button";
import { CoverEditor, TodayCover, defaultAppearance } from "@/components/app/today-cover";
import { useRoutine } from "@/components/app/app-provider";
import { createClient } from "@/lib/supabase/client";
import { dictionary } from "@/lib/i18n";
import { getHabitProgress } from "@/lib/gamification";
import { currentTaskStreak, dateKey, formatWeekLabel, isTaskDue, pageTasks, weekDays } from "@/lib/week";

function vapidKey(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4); const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

export function TodayView() {
  const { state, hydrated, demo, setStatus, updateSettings } = useRoutine();
  const [editCover, setEditCover] = useState(false);
  const t = dictionary(state.settings.locale);
  const today = new Date();
  const appearance = state.settings.todayAppearance ?? defaultAppearance;
  const groups = state.pages.map((page) => ({ page, entries: pageTasks(page.blocks).flatMap((task) => isTaskDue(task.frequency, today) ? task.slots.map((slot) => ({ task, slot })) : []) })).filter((group) => group.entries.length);
  const habitCount = new Set(groups.flatMap(({ entries }) => entries.map(({ task }) => task.id))).size;
  return <main className="mx-auto w-full max-w-[1080px] px-5 pb-24 pt-20 sm:px-8 lg:pt-12">
    <header className="mb-5 space-y-2">
      <h1 className="text-3xl font-semibold tracking-tight text-white">{t.today}</h1>
      {demo && <p className="text-sm text-zinc-400">Demo workspace · Changes last until you close or reload this page.</p>}
    </header>
    {editCover && <CoverEditor value={appearance} locale={state.settings.locale} habitCount={habitCount} onClose={() => setEditCover(false)} onSave={(todayAppearance) => {
      updateSettings({ todayAppearance });
      setEditCover(false);
    }} />}
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#191b1f]">
      <TodayCover appearance={appearance} locale={state.settings.locale} date={format(today, "EEEE, d MMMM")} habitCount={habitCount} onEdit={hydrated ? () => setEditCover(true) : undefined} />
      <section className="space-y-5 px-5 pb-5 sm:px-8 sm:pb-8">
        <h2 className="text-xl font-semibold tracking-tight text-white">{state.settings.locale === "ar" ? "عادات اليوم" : "Today’s habits"}</h2>
        {groups.length ? groups.map(({ page, entries }) => (
          <section key={page.id}>
            <h3 className="flex items-center gap-2 pb-2 text-sm font-medium text-zinc-400">
              <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: page.color }} />
              {page.name}
            </h3>
            <div className="divide-y divide-white/10">
              {entries.map(({ task, slot }) => {
                const day = dateKey(today);
                const status = state.logs.find((log) => log.taskId === task.id && log.date === day && log.slotId === slot.id)?.status ?? "pending";
                return <div key={`${task.id}-${slot.id}`} className="flex min-h-14 items-center gap-3">
                  <StatusButton status={status} onChange={(next) => setStatus(task.id, day, slot.id, next)} label={task.title} />
                  <div className="min-w-0 flex-1">
                    <div className="break-words text-sm text-zinc-100">{task.title}</div>
                    {slot.label && <div className="mt-0.5 text-xs text-zinc-400">{slot.label}</div>}
                  </div>
                  <time className="font-mono text-xs text-zinc-400">{slot.time}</time>
                </div>;
              })}
            </div>
          </section>
        )) : <p className="pb-3 text-sm text-zinc-400">{t.emptyToday}</p>}
      </section>
    </div>
  </main>;
}

export function StatisticsView() {
  const { state } = useRoutine(); const t = dictionary(state.settings.locale); const dates = weekDays(new Date(), state.settings.weekStartsOn).map(dateKey); const logs = state.logs.filter((log) => dates.includes(log.date)); const completed = logs.filter((log) => log.status === "completed").length; const missed = logs.filter((log) => log.status === "missed").length; const tasks = state.pages.flatMap((page) => pageTasks(page.blocks)); const progress = tasks.map((task) => ({ task, stats: getHabitProgress(task, state.logs), streak: currentTaskStreak(task, state.logs) })); const allSlots = tasks.reduce((sum, task) => sum + weekDays(new Date(), state.settings.weekStartsOn).filter((d) => isTaskDue(task.frequency, d)).length * task.slots.length, 0); const rate = allSlots ? Math.round((completed / allSlots) * 100) : 0;
  const badgeLabels: Record<string, string> = { "first-day": t.badgeFirstDay, "seven-day-streak": t.badgeSevenDay, "thirty-day-streak": t.badgeThirtyDay, "fifty-days": t.badgeFiftyDays };
  return <main className="mx-auto w-full max-w-[820px] px-5 pb-24 pt-20 sm:px-8 lg:pt-12"><h1 className="text-4xl font-semibold tracking-tight text-white">{t.statistics}</h1><p className="mt-3 text-zinc-600">{formatWeekLabel(new Date(), state.settings.weekStartsOn)}</p>
    <div className="mt-12 grid gap-3 sm:grid-cols-3"><div className="metric"><TrendingUp className="size-5 text-lime-300" /><div className="mt-8 text-5xl font-semibold tracking-[-.06em] text-white">{rate}%</div><div className="mt-2 text-sm text-zinc-600">Weekly completion</div></div><div className="metric"><Check className="size-5 text-lime-300" /><div className="mt-5 text-3xl font-semibold text-white">{completed}</div><div className="text-sm text-zinc-600">{t.complete}</div></div><div className="metric"><X className="size-5 text-red-300" /><div className="mt-5 text-3xl font-semibold text-white">{missed}</div><div className="text-sm text-zinc-600">{t.missed}</div></div></div>
    <section className="mt-12"><div className="mb-5"><h2 className="text-xl font-semibold text-white">{t.habitProgress}</h2><p className="mt-1 text-sm text-zinc-600">{t.xpRule}</p></div>{progress.length ? <div className="grid gap-3 md:grid-cols-2">{progress.map(({ task, stats, streak }) => <article key={task.id} className="metric min-h-0"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><h3 className="truncate text-base font-semibold text-zinc-100">{task.title}</h3><p className="mt-1 text-sm text-zinc-500">{t.level} {stats.level} · {stats.totalXp} XP</p></div><span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[.08] px-2.5 py-1 text-xs text-zinc-300"><Flame className="size-3.5 text-orange-300" />{streak}d</span></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-white/[.07]"><div className="h-full rounded-full bg-lime-300 transition-all" style={{ width: `${(stats.xpIntoLevel / stats.xpPerLevel) * 100}%` }} /></div><div className="mt-2 flex justify-between text-xs text-zinc-600"><span>{stats.xpIntoLevel}/{stats.xpPerLevel} XP</span><span>{stats.xpPerLevel - stats.xpIntoLevel} {t.xpToNextLevel}</span></div><div className="mt-4 text-xs text-zinc-500">{stats.completedDays} {t.completedDays}</div><div className="mt-4"><div className="mb-2 text-xs font-medium text-zinc-500">{t.badges}</div><div className="flex flex-wrap gap-2">{stats.badges.map((badge) => <span key={badge.id} title={badge.earned ? t.badgeUnlocked : t.badgeLocked} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs ${badge.earned ? "border-lime-300/20 bg-lime-300/[.08] text-lime-200" : "border-white/[.06] text-zinc-700"}`}><Award className="size-3.5" />{badgeLabels[badge.id]}</span>)}</div></div></article>)}</div> : <p className="rounded-2xl border border-dashed border-white/10 p-8 text-sm text-zinc-600">{t.noHabitsYet}</p>}</section>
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
    <h1 className="text-3xl font-semibold text-white">{t.history}</h1>
    <p className="mt-3 text-sm text-zinc-400">Weekly archives are available in your personal workspace.</p>
  </main>;

  return <main className="mx-auto w-full max-w-[820px] px-5 pb-24 pt-20 sm:px-8 lg:pt-12"><h1 className="text-4xl font-semibold tracking-tight text-white">{t.history}</h1><p className="mt-3 text-zinc-600">Archived weeks and saved habit streaks.</p>{loading ? <p className="mt-10 text-sm text-zinc-600">Loading saved weeks…</p> : error ? <p role="alert" className="mt-10 text-sm text-red-300">Could not load archived weeks. Refresh to try again.</p> : archives.length === 0 ? <p className="mt-10 rounded-2xl border border-dashed border-white/10 p-8 text-sm text-zinc-600">No weeks have been archived yet. Completed weeks are saved automatically.</p> : <div className="mt-10 divide-y divide-white/[.07] border-y border-white/[.07]">{archives.map((archive) => { const start = parseISO(archive.week_start); const end = parseISO(archive.week_end); const streaks = Object.values(archive.streaks ?? {}); return <section key={archive.week_start} className="py-5"><div className="flex flex-wrap items-center gap-4"><div className="min-w-[180px] flex-1"><div className="text-sm font-medium text-zinc-200">{format(start, "d MMM")} – {format(end, "d MMM yyyy")}</div><div className="mt-1 text-xs text-zinc-600">{archive.completion_rate}% completed · {archive.completed} done · {archive.missed} missed</div></div><div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-lime-300" style={{ width: `${Math.max(0, Math.min(100, Number(archive.completion_rate)))}%` }} /></div><a href={`/api/reports?week=${archive.week_start}`} target="_blank" rel="noreferrer"><Button variant="ghost" size="sm"><Download className="size-4" />PDF</Button></a></div><div className="mt-4 flex flex-wrap gap-2">{streaks.length ? streaks.map((streak) => <span key={streak.title} className="rounded-full border border-white/[.07] px-3 py-1.5 text-xs text-zinc-400">{streak.title} · <strong className="text-white">{streak.days}d</strong></span>) : <span className="text-xs text-zinc-600">No habit streaks were recorded for this week.</span>}</div></section>; })}</div>}</main>;
}

export function SettingsView() {
  const { state, demo, hydrated, syncInfo, pauseSync, resumeSync, switchAccount, updateSettings } = useRoutine(); const t = dictionary(state.settings.locale);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState(false);
  if (demo) return <main className="mx-auto w-full max-w-[720px] px-5 pt-20 sm:px-8 lg:pt-12">
    <h1 className="text-3xl font-semibold text-white">{t.settings}</h1>
    <p className="mt-3 text-sm text-zinc-400">Use Edit cover on the Today page to try personalization. Account settings are available in your personal workspace.</p>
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
    <h1 className="text-4xl font-semibold tracking-tight text-white">{t.settings}</h1>
    <div className="mt-10 space-y-10">
      <section>
        <h2 className="settings-title"><Globe2 className="size-4" />{t.accountSync}</h2>
        <div className="rounded-2xl border border-white/[.07] p-5">
          <p role="status" className="text-sm font-medium text-zinc-200">
            {!hydrated ? t.checkingAccount : connected ? <>{t.signedInAs} <bdi className="break-all">{syncInfo.email}</bdi></> : syncInfo.status === "local" ? t.localOnly : syncInfo.status === "guest" ? t.guestSession : null}
          </p>
          {hydrated && syncInfo.message && <p role="alert" className="mt-2 text-sm text-red-300">{syncInfo.message}</p>}
          {switchError && <p role="alert" className="mt-2 text-sm text-red-300">{arabic ? "تعذّر تسجيل الخروج. حاول مرة أخرى." : "Could not sign out. Try again."}</p>}
          {hydrated && paused && (
            <p role="status" className="mt-2 text-sm text-amber-200">
              {arabic ? "المزامنة متوقفة في هذا المتصفح. تغييراتك تُحفظ محليًا." : "Sync is paused in this browser. Changes are saved locally."}
            </p>
          )}
          {hydrated && connected && !paused && !syncInfo.message && (
            <p className="mt-2 text-sm text-zinc-400">{state.pages.some((page) => pageTasks(page.blocks).length) ? t.syncOn : t.noHabitsForAccount}</p>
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
                <a href="/app?view=settings" className="inline-flex min-h-10 items-center rounded-xl border border-white/10 px-4 text-sm">
                  {arabic ? "تحديث المزامنة" : "Refresh sync"}
                </a>
              )}
            </div>
          )}
        </div>
      </section>
      <section><h2 className="settings-title"><Globe2 className="size-4" />Locale & time</h2><div className="settings-list"><label><span>{t.language}</span><select value={state.settings.locale} onChange={(e) => updateSettings({ locale: e.target.value as "en" | "ar" })}><option value="en">English</option><option value="ar">العربية</option></select></label><label><span>{t.timezone}</span><input value={state.settings.timezone} onChange={(e) => updateSettings({ timezone: e.target.value })} /></label><label><span>{t.weekStarts}</span><select value={state.settings.weekStartsOn} onChange={(e) => updateSettings({ weekStartsOn: Number(e.target.value) })}><option value={6}>Saturday</option><option value={0}>Sunday</option><option value={1}>Monday</option></select></label></div></section><section><h2 className="settings-title"><Moon className="size-4" />Appearance</h2><div className="settings-list"><label><span>{t.theme}</span><select value={state.settings.theme} onChange={(e) => updateSettings({ theme: e.target.value as "system" | "light" | "dark" })}><option value="system">System</option><option value="dark">Dark</option><option value="light">Light</option></select></label></div></section><section><h2 className="settings-title"><Bell className="size-4" />Notifications</h2><div className="rounded-2xl border border-white/[.07] p-5"><div className="flex items-start gap-4"><div className="grid size-10 shrink-0 place-items-center rounded-full bg-lime-300/10 text-lime-300"><Bell className="size-4" /></div><div className="flex-1"><div className="text-sm font-medium text-zinc-200">Gentle reminders</div><p className="mt-1 text-sm leading-6 text-zinc-600">{t.enableReminders}</p></div><Button size="sm" variant={state.settings.notifications ? "outline" : "default"} onClick={requestNotifications}>{state.settings.notifications ? "Enabled" : t.enable}</Button></div></div></section><section><h2 className="settings-title"><Sparkles className="size-4" />Weekly reports</h2><div className="settings-list"><label><span>Prepare weekly reports</span><input type="checkbox" checked={state.settings.automaticReports} onChange={(e) => updateSettings({ automaticReports: e.target.checked })} className="accent-lime-300" /></label></div></section></div></main>;
}
