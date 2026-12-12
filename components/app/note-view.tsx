"use client";

import { FileText } from "lucide-react";
import { useRoutine } from "@/components/app/app-provider";
import type { RoutinePage } from "@/lib/types";

export function NoteView({ note }: { note: RoutinePage }) {
  const { state, demo, syncInfo, updatePage } = useRoutine();
  const ar = state.settings.locale === "ar";
  const untitled = ar ? "ملاحظة بدون عنوان" : "Untitled note";
  const localOnly = syncInfo.status !== "connected" || !!syncInfo.message;
  const savingHint = demo
    ? (ar ? "التغييرات بتفضل لحد ما تحدّث الصفحة." : "Changes last until you reload the demo.")
    : localOnly
      ? (ar ? "بتتحفظ تلقائيًا في المتصفح ده." : "Autosaves in this browser.")
      : (ar ? "بتتحفظ تلقائيًا مع حسابك." : "Autosaves to your workspace.");

  return (
    <main className="mx-auto min-h-dvh w-full max-w-[860px] px-5 pb-16 pt-24 sm:px-10">
      <header className="mb-6">
        <div className="mb-4 flex items-center gap-2 text-sm text-muted">
          <FileText aria-hidden="true" className="size-4 text-accent-ink" />{ar ? "الملاحظات" : "Notes"}
        </div>
        <h1 className="sr-only">{note.name || untitled}</h1>
        <input aria-label={ar ? "عنوان الملاحظة" : "Note title"}
          className="w-full rounded-md bg-transparent text-3xl font-semibold tracking-tight text-foreground outline-none placeholder:text-muted focus-visible:ring-1 focus-visible:ring-accent-ink sm:text-5xl"
          value={note.name} placeholder={untitled}
          onChange={(event) => updatePage(note.id, { name: event.target.value })}
          onBlur={(event) => {
            const name = event.target.value.trim() || untitled;
            if (name !== note.name) updatePage(note.id, { name });
          }} />
        <p className="mt-3 text-xs text-muted">{savingHint}</p>
      </header>
      <textarea aria-label={ar ? "نص الملاحظة" : "Note text"} dir="auto"
        className="block min-h-[55dvh] w-full resize-y rounded-2xl border border-ink/10 bg-surface px-4 py-4 text-base leading-7 text-foreground outline-none placeholder:text-muted focus-visible:border-accent-ink sm:px-6 sm:py-5"
        value={note.noteText ?? ""} placeholder={ar ? "ابدأ الكتابة هنا…" : "Start writing…"}
        onChange={(event) => updatePage(note.id, { noteText: event.target.value })} />
    </main>
  );
}
