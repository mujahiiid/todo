"use client";

import { useEffect, useState } from "react";
import { Copy, Moon, Plus, Sun, Trash2 } from "lucide-react";
import { toast, Toaster } from "sonner";
import { useTheme } from "next-themes";
import { AppProvider, useRoutine } from "@/components/app/app-provider";
import { Sidebar } from "@/components/app/sidebar";
import { PageView } from "@/components/app/page-view";
import { NoteView } from "@/components/app/note-view";
import { HistoryView, SettingsView, StatisticsView, TodayView } from "@/components/app/views";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

type View = "today" | "page" | "stats" | "history" | "settings";

function QuickThemeToggle() {
  const { state, demo, updateSettings } = useRoutine();
  const { setTheme } = useTheme();
  const label = state.settings.locale === "ar" ? "التبديل بين الوضع الفاتح والداكن" : "Toggle light and dark mode";

  const toggle = () => {
    const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    setTheme(theme);
    if (!demo) updateSettings({ theme });
  };

  return (
    <button type="button" aria-label={label} title={label} onClick={toggle}
      className="fixed start-15 top-3 z-30 grid size-10 place-items-center rounded-xl border border-ink/15 bg-raised/85 text-foreground shadow-md backdrop-blur-sm hover:bg-hover-surface focus-visible:outline-2 focus-visible:outline-accent-ink">
      <Sun aria-hidden="true" className="size-5 [html[data-theme=light]_&]:hidden" />
      <Moon aria-hidden="true" className="hidden size-5 [html[data-theme=light]_&]:block" />
    </button>
  );
}

function NewPageModal({ kind, onClose, onCreated }: { kind: "routine" | "note"; onClose: () => void; onCreated: (id: string) => void }) {
  const { addPage, state } = useRoutine();
  const [name, setName] = useState("");
  const ar = state.settings.locale === "ar";
  const note = kind === "note";
  const title = note ? (ar ? "ملاحظة جديدة" : "New note") : (ar ? "صفحة جديدة" : "New page");
  const untitled = note ? (ar ? "ملاحظة بدون عنوان" : "Untitled note") : (ar ? "صفحة بدون عنوان" : "Untitled page");
  const field = note ? (ar ? "عنوان الملاحظة" : "Note title") : (ar ? "اسم الصفحة" : "Page name");
  const submitLabel = note ? (ar ? "إنشاء الملاحظة" : "Create note") : (ar ? "إنشاء الصفحة" : "Create page");
  return (
    <Modal open title={title} onClose={onClose}>
      <form className="space-y-5" onSubmit={(event) => {
        event.preventDefault();
        const id = addPage(name.trim() || untitled, note ? "note" : undefined);
        onClose();
        onCreated(id);
        toast.success(note ? (ar ? "تم إنشاء الملاحظة" : "Note created") : (ar ? "تم إنشاء الصفحة" : "Page created"));
      }}>
        <label className="field-label">
          {field}
          <input autoFocus className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder={untitled} />
        </label>
        <Button className="w-full" type="submit"><Plus className="size-4" />{submitLabel}</Button>
      </form>
    </Modal>
  );
}

function Shell({ initialView }: { initialView: View }) {
  const { state, demo, hydrated, deletePage, duplicatePage } = useRoutine(); const [view, setView] = useState<View>(initialView); const [selectedPage, setSelectedPage] = useState<string | undefined>(state.pages[0]?.id); const [newPage, setNewPage] = useState<"routine" | "note" | null>(null); const page = state.pages.find((item) => item.id === selectedPage);
  const { setTheme, resolvedTheme } = useTheme();
  useEffect(() => {
    document.documentElement.dir = state.settings.locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = state.settings.locale;
  }, [state.settings.locale]);
  useEffect(() => {
    if (hydrated && !demo) setTheme(state.settings.theme || "system");
  }, [demo, hydrated, setTheme, state.settings.theme]);
  const navigate = (next: string, pageId?: string) => { setView(next as View); if (pageId) setSelectedPage(pageId); };
  if (!hydrated) return (
    <main className="grid min-h-dvh w-full place-items-center bg-background text-muted" aria-busy="true">
      <p role="status" className="text-sm">Loading your workspace…</p>
    </main>
  );
  return <div className="flex min-h-dvh bg-background text-foreground"><QuickThemeToggle /><Sidebar view={view} selectedPage={selectedPage} onNavigate={navigate} onNewPage={(kind) => setNewPage(kind ?? "routine")} /><div className="min-w-0 flex-1">{view === "today" && <TodayView />}{view === "stats" && <StatisticsView />}{view === "history" && <HistoryView />}{view === "settings" && <SettingsView />}{view === "page" && page?.kind === "note" && <NoteView key={page.id} note={page} />}{view === "page" && page && page.kind !== "note" && <><PageView page={page} /><div className="fixed bottom-4 end-4 hidden gap-2 sm:flex"><Button variant="outline" size="sm" onClick={() => { duplicatePage(page.id); toast.success("Page duplicated"); }}><Copy className="size-3.5" />Duplicate</Button><Button variant="danger" size="sm" onClick={() => { if (confirm(`Delete “${page.name}”? This cannot be undone.`)) { deletePage(page.id); setView("today"); toast.success("Page deleted"); } }}><Trash2 className="size-3.5" />Delete</Button></div></>}</div>{newPage && <NewPageModal kind={newPage} onClose={() => setNewPage(null)} onCreated={(id) => { setSelectedPage(id); setView("page"); }} />}<Toaster theme={resolvedTheme === "light" ? "light" : "dark"} position="bottom-center" richColors /></div>;
}

export function RoutineApp({ initialView = "today", demo = false }: { initialView?: View; demo?: boolean }) {
  return <AppProvider demo={demo}><Shell initialView={initialView} /></AppProvider>;
}
