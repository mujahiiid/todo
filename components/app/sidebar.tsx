"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { sortableKeyboardCoordinates, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BarChart3, CalendarDays, Copy, Ellipsis, FileText, GripVertical, History, Menu, NotebookTabs, Pencil, Plus, Settings, Sparkles, Target, Trash2, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRoutine } from "@/components/app/app-provider";
import { dictionary } from "@/lib/i18n";
import { Modal } from "@/components/ui/modal";
import type { RoutinePage } from "@/lib/types";

const icons = { FileText, Sparkles, NotebookTabs, Target };

function PageItem({ id, name, icon, active, actionsLabel, dragLabel, onSelect, onActions }: {
  id: string; name: string; icon: string; active: boolean; actionsLabel: string; dragLabel: string;
  onSelect: () => void;
  onActions: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const { attributes, listeners, setActivatorNodeRef, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const Icon = icons[icon as keyof typeof icons] ?? NotebookTabs;
  return <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("group relative flex items-center rounded-xl", active && "bg-ink/[.08]", isDragging && "z-10 bg-hover-surface shadow-lg")}>
    <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} aria-label={dragLabel} title={dragLabel} className="flex min-h-10 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-subtle hover:text-secondary active:cursor-grabbing"><GripVertical className="size-4" /></button>
    <button type="button" onClick={onSelect} onContextMenu={onActions} aria-current={active ? "page" : undefined} className="flex min-h-10 min-w-0 flex-1 items-center gap-3 px-2 text-start text-sm text-muted transition hover:text-foreground"><Icon className="size-4 shrink-0" /><span className="truncate">{name}</span></button>
    <button type="button" aria-label={actionsLabel} title={actionsLabel} onClick={onActions} onContextMenu={onActions} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-subtle hover:bg-ink/10 hover:text-foreground focus-visible:text-foreground"><Ellipsis className="size-4" /></button>
  </div>;
}

export function Sidebar({ view, selectedPage, onNavigate, onNewPage }: {
  view: string; selectedPage?: string; onNavigate: (view: string, pageId?: string) => void;
  onNewPage: (kind?: "note") => void;
}) {
  const { state, demo, syncInfo, reorderPages, updatePage, duplicatePage, deletePage } = useRoutine();
  const t = dictionary(state.settings.locale);
  const ar = state.settings.locale === "ar";
  const accountName = demo ? "" : state.settings.todayAppearance?.name.trim() || syncInfo.email || "";
  const profileLabel = accountName || (demo ? (ar ? "مساحة تجريبية" : "Demo workspace") : (ar ? "حساب زائر" : "Guest account"));
  const initial = Array.from(accountName)[0]?.toLocaleUpperCase(state.settings.locale);
  const syncLabels = {
    checking: ar ? "جارٍ التحقق من الحساب…" : "Checking account…",
    guest: ar ? "اربط بريدك للمزامنة" : "Connect email to sync",
    connected: ar ? "الحساب متصل" : "Account connected",
    local: ar ? "حفظ محلي" : "Saved locally",
    error: ar ? "المزامنة تحتاج مراجعة" : "Sync needs attention",
    paused: ar ? "المزامنة متوقفة" : "Sync paused",
  };
  const profileStatus = demo ? (ar ? "بيانات تجريبية" : "Sample data") : syncLabels[syncInfo.status];
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<{ page: RoutinePage; left: number; top: number } | null>(null);
  const [dialog, setDialog] = useState<{ page: RoutinePage; action: "rename" | "delete" } | null>(null);
  const [name, setName] = useState("");
  const navigationTrigger = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  useEffect(() => {
    if (menu) menuRef.current?.querySelector("button")?.focus();
  }, [menu]);
  useEffect(() => {
    if (!open) return;
    const trigger = navigationTrigger.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.querySelector("button")?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [open]);

  const closeMenu = () => {
    setMenu(null);
    triggerRef.current?.focus();
  };
  const showActions = (event: MouseEvent<HTMLButtonElement>, page: RoutinePage) => {
    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const atPointer = event.type === "contextmenu" && (event.clientX !== 0 || event.clientY !== 0);
    triggerRef.current = event.currentTarget;
    setMenu({
      page,
      left: Math.max(8, Math.min(atPointer ? event.clientX : bounds.left, window.innerWidth - 184)),
      top: Math.max(8, Math.min(atPointer ? event.clientY : bounds.bottom + 4, window.innerHeight - 144)),
    });
  };
  const openDialog = (page: RoutinePage, action: "rename" | "delete") => {
    setMenu(null);
    setName(page.name);
    setDialog({ page, action });
  };
  const closeDialog = () => {
    setDialog(null);
    triggerRef.current?.focus();
  };
  const rename = ar ? "تغيير الاسم" : "Rename";
  const dragEnd = ({ active, over }: DragEndEvent) => { if (over && active.id !== over.id) reorderPages(String(active.id), String(over.id)); };
  const navigate = (next: string, pageId?: string) => { onNavigate(next, pageId); setOpen(false); };
  const pageGroups = [
    { id: "routines", title: t.pages, addLabel: t.newPage, kind: undefined, pages: state.pages.filter((page) => page.kind !== "note") },
    { id: "notes", title: ar ? "الملاحظات" : "Notes", addLabel: ar ? "ملاحظة جديدة" : "New note", kind: "note", pages: state.pages.filter((page) => page.kind === "note") },
  ] as const;
  const nav = <aside className="flex h-full w-full flex-col border-e border-ink/[.07] bg-surface px-3 pb-4 pt-5">
    <div className="mb-6 flex items-center gap-3 px-2"><Image src="/icons/wateera.svg" alt="" width={36} height={36} className="size-9 rounded-xl" /><div><div className="font-semibold tracking-tight text-foreground">{ar ? "وتيرة" : "Wateera"}</div><div className="text-[11px] text-subtle">{ar ? "يومك على وتيرتك." : "Make time yours."}</div></div><Button className="ms-auto" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label={ar ? "قفل القائمة" : "Close menu"}><X className="size-5" /></Button></div>
    <nav className="space-y-1">
      <button onClick={() => navigate("today")} className={cn("nav-item", view === "today" && "nav-active")}><CalendarDays className="size-4" />{t.today}<span className="ms-auto rounded-full bg-lime-300/10 px-2 py-0.5 text-[10px] text-accent-ink">3</span></button>
      <button onClick={() => navigate("stats")} className={cn("nav-item", view === "stats" && "nav-active")}><BarChart3 className="size-4" />{t.statistics}</button>
      <button onClick={() => navigate("history")} className={cn("nav-item", view === "history" && "nav-active")}><History className="size-4" />{t.history}</button>
    </nav>
    <div className="mt-6 min-h-0 flex-1 space-y-4 overflow-y-auto">
      {pageGroups.map(({ id, title, addLabel, kind, pages }) => (
        <section key={id} aria-label={title}>
          <div className="mb-1 flex items-center justify-between px-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[.16em] text-subtle">{title}</h2>
            <Button size="icon" variant="ghost" className="size-8" onClick={() => { setOpen(false); onNewPage(kind); }} aria-label={addLabel} title={addLabel}><Plus className="size-4" /></Button>
          </div>
          <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
            <SortableContext items={pages.map((page) => page.id)} strategy={verticalListSortingStrategy}>
              {pages.map((page) => <PageItem key={page.id} {...page}
                active={view === "page" && selectedPage === page.id}
                actionsLabel={ar ? `خيارات ${page.name}` : `Options for ${page.name}`}
                dragLabel={ar ? `اسحب لترتيب ${page.name}` : `Drag to reorder ${page.name}`}
                onSelect={() => navigate("page", page.id)}
                onActions={(event) => showActions(event, page)}
              />)}
            </SortableContext>
          </DndContext>
        </section>
      ))}
    </div>
    <button onClick={() => navigate("settings")} className={cn("nav-item mt-3", view === "settings" && "nav-active")}><Settings className="size-4" />{t.settings}</button>
    <div className="mt-3 border-t border-ink/[.06] pt-3">
      <button type="button" onClick={() => navigate("settings")} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-accent-ink">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-hover-surface text-xs font-semibold text-secondary">
          {initial || <UserRound className="size-4" />}
        </span>
        <span className="min-w-0">
          <bdi title={profileLabel} className="block truncate text-sm font-medium text-foreground">{profileLabel}</bdi>
          <span className={cn("block text-xs text-subtle", !demo && syncInfo.status === "error" && "text-danger-ink")}>{profileStatus}</span>
        </span>
      </button>
    </div>
  </aside>;
  return <>
    <button ref={navigationTrigger} type="button" className="fixed start-3 top-3 z-30 grid size-10 place-items-center rounded-xl border border-ink/15 bg-raised/85 text-foreground shadow-md backdrop-blur-sm hover:bg-hover-surface focus-visible:outline-2 focus-visible:outline-lime-300" onClick={() => setOpen(true)} aria-label={ar ? "فتح القائمة" : "Open menu"} aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? "ritual-navigation" : undefined}><Menu className="size-5" /></button>
    {open && (
      <div className="fixed inset-0 z-40 bg-black/65" onPointerDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
        <div id="ritual-navigation" ref={drawerRef} role="dialog" aria-modal="true" aria-label={ar ? "قائمة التنقل" : "Navigation"} className="h-full w-[86%] max-w-[300px] shadow-xl"
          onKeyDown={(event) => {
            if (menu || dialog || event.defaultPrevented) return;
            if (event.key === "Escape") setOpen(false);
            if (event.key !== "Tab") return;
            const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not([disabled])");
            const first = buttons[0];
            const last = buttons[buttons.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }}>
          {nav}
        </div>
      </div>
    )}
    {menu && createPortal(
      <div className="fixed inset-0 z-50" onPointerDown={(event) => { if (event.target === event.currentTarget) closeMenu(); }} onContextMenu={(event) => { event.preventDefault(); if (event.target === event.currentTarget) closeMenu(); }}>
        <div ref={menuRef} role="group" aria-label={ar ? "خيارات الصفحة" : "Page options"} style={{ left: menu.left, top: menu.top }} className="fixed grid w-44 gap-0.5 rounded-xl border border-ink/10 bg-raised p-1.5 shadow-xl"
          onKeyDown={(event) => { if (event.key === "Escape") closeMenu(); }}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMenu(null); }}>
          <Button variant="ghost" className="justify-start" onClick={() => openDialog(menu.page, "rename")}><Pencil className="size-4" />{rename}</Button>
          <Button variant="ghost" className="justify-start" onClick={() => { duplicatePage(menu.page.id); closeMenu(); }}><Copy className="size-4" />{t.duplicate}</Button>
          <Button variant="ghost" className="justify-start text-danger-ink" onClick={() => openDialog(menu.page, "delete")}><Trash2 className="size-4" />{t.delete}</Button>
        </div>
      </div>, document.body)}
    {dialog && createPortal(
      <Modal open title={dialog.action === "rename" ? rename : (ar ? "حذف الصفحة" : "Delete page")} onClose={closeDialog}>
        <form className="space-y-4" onKeyDown={(event) => { if (event.key === "Escape") closeDialog(); }} onSubmit={(event) => {
          event.preventDefault();
          if (dialog.action === "rename") {
            if (!name.trim()) return;
            updatePage(dialog.page.id, { name: name.trim() });
          } else {
            deletePage(dialog.page.id);
            if (selectedPage === dialog.page.id && view === "page") navigate("today");
          }
          closeDialog();
        }}>
          {dialog.action === "rename" ? (
            <label className="field-label">
              {ar ? "اسم الصفحة" : "Page name"}
              <input className="input" required autoFocus value={name} onFocus={(event) => event.currentTarget.select()} onChange={(event) => setName(event.target.value)} />
            </label>
          ) : (
            <p className="break-words text-sm text-secondary">{ar ? `هل تريد حذف صفحة «${dialog.page.name}»؟` : `Delete “${dialog.page.name}”? This cannot be undone.`}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" autoFocus={dialog.action === "delete"} onClick={closeDialog}>{ar ? "إلغاء" : "Cancel"}</Button>
            <Button type="submit" variant={dialog.action === "delete" ? "danger" : "default"} disabled={dialog.action === "rename" && !name.trim()}>{dialog.action === "delete" ? t.delete : t.save}</Button>
          </div>
        </form>
      </Modal>, document.body)}
  </>;
}
