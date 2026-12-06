"use client";

import { useState } from "react";
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { zodResolver } from "@hookform/resolvers/zod";
import { Download, GripVertical, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useRoutine } from "@/components/app/app-provider";
import { WeekTracker } from "@/components/app/week-tracker";
import type { Frequency, RoutineBlock, RoutinePage } from "@/lib/types";
import { dateKey, formatWeekLabel, getWeekRange, pageTasks } from "@/lib/week";
import { getWeeklyGoalTarget, maxWeeklyGoal } from "@/lib/gamification";
import { cn, uid } from "@/lib/utils";

const taskSchema = z.object({
  title: z.string().trim().min(1, "Add a title"), description: z.string().optional(),
  frequency: z.enum(["daily", "weekdays", "weekly", "once", "interval"]),
  weekdays: z.array(z.boolean()).length(7),
  weeklyGoal: z.number().int().min(0).max(7),
  slots: z.array(z.object({ slotId: z.string().optional(), label: z.string(), time: z.string().min(1), reminder: z.boolean() })).min(1),
}).refine(({ frequency, weekdays }) => {
  const selected = weekdays.filter(Boolean).length;
  return frequency === "weekly" ? selected === 1 : frequency !== "weekdays" || selected > 0;
}, { path: ["weekdays"], message: "Choose at least one day." });
type TaskForm = z.infer<typeof taskSchema>;

function SortableBlock({ block, children, onDelete, onEdit }: {
  block: RoutineBlock; children: React.ReactNode; onDelete: () => void; onEdit?: () => void;
}) {
  const { attributes, listeners, setActivatorNodeRef, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const task = block.type === "task";
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("relative flex min-h-11 items-center gap-1 rounded-xl border border-transparent px-1.5 sm:gap-2",
        task && "min-h-16 border-ink/10 bg-raised/60",
        isDragging && "z-20 border-lime-300/30 bg-hover-surface shadow-lg")}>
      <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} aria-label="Drag block" title="Drag to reorder"
        className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-subtle hover:bg-ink/10 hover:text-secondary focus-visible:outline-2 focus-visible:outline-lime-300 active:cursor-grabbing">
        <GripVertical aria-hidden="true" className="size-4" />
      </button>
      <div className="min-w-0 flex-1 py-2">{children}</div>
      <div className="flex shrink-0 items-center">
        {onEdit && <Button type="button" size="icon" variant="ghost" className="size-9 min-h-9" onClick={onEdit} aria-label="Edit task" title="Edit task"><Pencil aria-hidden="true" className="size-4" /></Button>}
        <Button type="button" size="icon" variant="ghost" className="size-9 min-h-9 text-subtle hover:bg-red-500/10 hover:text-danger-ink" onClick={onDelete} aria-label={task ? "Delete task" : "Delete block"} title={task ? "Delete task" : "Delete block"}>
          <Trash2 aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </div>
  );
}

const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function TaskModal({ page, block, onClose }: { page: RoutinePage; block?: RoutineBlock; onClose: () => void }) {
  const { addBlock, updateBlock, state } = useRoutine();
  const task = block?.config.task;
  const originalFrequency = task?.frequency;
  const weekStart = dateKey(getWeekRange(new Date(), state.settings.weekStartsOn).start);
  const currentGoal = getWeeklyGoalTarget(task, weekStart);
  const ar = state.settings.locale === "ar";
  const { register, control, setValue, handleSubmit, formState: { errors } } = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      frequency: originalFrequency?.kind ?? "daily",
      weeklyGoal: currentGoal ?? 0,
      weekdays: weekdayNames.map((_, day) => {
        if (originalFrequency?.kind === "weekdays") return originalFrequency.days.includes(day);
        if (originalFrequency?.kind === "weekly") return originalFrequency.day === day;
        return true;
      }),
      slots: task?.slots.map(({ id, label, time, reminder }) => ({ slotId: id, label: label ?? "", time, reminder }))
        ?? [{ label: "Morning", time: "09:00", reminder: true }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "slots" });
  const frequency = useWatch({ control, name: "frequency" });
  const weekdays = useWatch({ control, name: "weekdays" });
  const weeklyGoal = useWatch({ control, name: "weeklyGoal" });
  const goalLimit = frequency === "weekdays" ? weekdays.filter(Boolean).length
    : frequency === "daily" ? 7
    : originalFrequency?.kind === frequency ? maxWeeklyGoal(originalFrequency) : 1;
  const setDays = (days: boolean[]) => setValue("weekdays", days, { shouldDirty: true, shouldValidate: true });
  const changeFrequency = (kind: TaskForm["frequency"]) => {
    setValue("frequency", kind, { shouldDirty: true });
    if (kind === "daily") setDays(weekdayNames.map(() => true));
    if (kind === "weekly") {
      const first = weekdays.filter(Boolean).length === 1 ? weekdays.indexOf(true) : state.settings.weekStartsOn;
      setDays(weekdayNames.map((_, day) => day === first));
    }
  };
  const toggleDay = (day: number) => {
    if (frequency === "weekly") {
      setDays(weekdayNames.map((_, index) => index === day));
      return;
    }
    const next = weekdays.map((selected, index) => index === day ? !selected : selected);
    setValue("frequency", next.every(Boolean) ? "daily" : "weekdays", { shouldDirty: true });
    setDays(next);
  };
  const submit = (values: TaskForm) => {
    const days = values.weekdays.flatMap((enabled, day) => enabled ? [day] : []);
    let schedule: Frequency;
    switch (values.frequency) {
      case "daily": schedule = { kind: "daily" }; break;
      case "weekly": schedule = { kind: "weekly", day: days[0] }; break;
      case "weekdays": schedule = { kind: "weekdays", days }; break;
      default:
        if (originalFrequency?.kind !== values.frequency) return;
        schedule = originalFrequency;
    }
    const goal = Math.min(values.weeklyGoal, maxWeeklyGoal(schedule)) || null;
    const weeklyGoals = goal === currentGoal
      ? task?.weeklyGoals
      : [...(task?.weeklyGoals ?? []).filter((entry) => entry.fromWeek !== weekStart), { fromWeek: weekStart, days: goal }];
    const config = { ...block?.config, task: {
      id: task?.id ?? uid("task"), title: values.title, description: values.description, frequency: schedule,
      weeklyGoals,
      slots: values.slots.map(({ slotId, ...slot }) => ({ ...slot, id: slotId ?? uid("slot") })),
    } };
    if (block) updateBlock(page.id, block.id, { config });
    else {
      const created = new Date().toISOString();
      addBlock(page.id, { id: uid("block"), pageId: page.id, type: "task", position: page.blocks.length, createdAt: created, updatedAt: created, config });
    }
    onClose();
  };
  return <Modal open title={task ? "Edit task" : "New task"} onClose={onClose}><form onSubmit={handleSubmit(submit)} className="space-y-5">
    <label className="field-label">Task name<input className="input" placeholder="e.g. Minoxidil" {...register("title")} />{errors.title && <span className="text-xs text-danger-ink">{errors.title.message}</span>}</label>
    <label className="field-label">Description<textarea className="input min-h-20 resize-none" placeholder="Optional note" {...register("description")} /></label>
    <label className="field-label">Frequency<select className="input" value={frequency} onChange={(event) => changeFrequency(event.target.value as TaskForm["frequency"])}>
      <option value="daily">Every day</option><option value="weekdays">Selected days</option><option value="weekly">Once a week</option>
      {originalFrequency?.kind === "once" && <option value="once">One time</option>}
      {originalFrequency?.kind === "interval" && <option value="interval">Every {originalFrequency.every} days</option>}
    </select></label>
    {frequency !== "once" && frequency !== "interval" && (
      <fieldset>
        <legend className="field-label mb-2">{frequency === "weekly" ? "Choose one day" : "Days"}</legend>
        <div className="grid grid-cols-7 gap-1">
          {weekdayNames.map((day, index) => <label key={day} title={day} className="grid cursor-pointer place-items-center gap-1 text-xs text-muted">
            <span aria-hidden="true">{day.slice(0, 3)}</span>
            <input aria-label={day} type={frequency === "weekly" ? "radio" : "checkbox"} name={frequency === "weekly" ? "weekly-day" : undefined}
              className="size-5 accent-lime-300" checked={weekdays[index]} onChange={() => toggleDay(index)} />
          </label>)}
        </div>
        {errors.weekdays?.message && <p role="alert" className="mt-2 text-xs text-danger-ink">{errors.weekdays.message}</p>}
      </fieldset>
    )}
    <label className="field-label">
      {ar ? "الهدف الأسبوعي" : "Weekly goal"}
      <select className="input" value={Math.min(weeklyGoal, goalLimit)} onChange={(event) => setValue("weeklyGoal", Number(event.target.value), { shouldDirty: true })}>
        <option value={0}>{ar ? "بدون هدف" : "No goal"}</option>
        {Array.from({ length: goalLimit }, (_, index) => index + 1).map((days) => (
          <option key={days} value={days}>{ar ? `أيام الإنجاز: ${days}` : `${days} ${days === 1 ? "completed day" : "completed days"}`}</option>
        ))}
      </select>
      <span>{ar ? "إكمال أي موعد للعادة بيحسب يوم واحد." : "Complete any scheduled time to count one day."}</span>
    </label>
    <fieldset><div className="mb-2 flex items-center justify-between"><legend className="field-label">Time slots</legend><Button type="button" size="sm" variant="ghost" onClick={() => append({ label: "", time: "12:00", reminder: true })}><Plus className="size-3.5" />Add time</Button></div><div className="space-y-2">{fields.map((field, index) => <div key={field.id} className="grid grid-cols-[1fr_110px_36px] gap-2"><input className="input" placeholder="Label" {...register(`slots.${index}.label`)} /><input className="input" type="time" {...register(`slots.${index}.time`)} /><Button type="button" variant="ghost" size="icon" onClick={() => fields.length > 1 && remove(index)} aria-label="Remove time"><Trash2 className="size-4" /></Button></div>)}</div></fieldset>
    <Button className="w-full" type="submit">{task ? "Save task" : "Create task"}</Button>
  </form></Modal>;
}

export function PageView({ page }: { page: RoutinePage }) {
  const { updatePage, updateBlock, deleteBlock, addBlock, reorderBlocks } = useRoutine(); const [taskOpen, setTaskOpen] = useState(false); const [taskToEdit, setTaskToEdit] = useState<RoutineBlock>(); const [editing, setEditing] = useState(false); const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const contentBlocks = page.blocks.filter((block) => block.type !== "task");
  const taskBlocks = page.blocks.filter((block) => block.type === "task" && block.config.task);
  const tasks = pageTasks(page.blocks); const dragEnd = ({ active, over }: DragEndEvent) => { if (over && active.id !== over.id) reorderBlocks(page.id, String(active.id), String(over.id)); };
  const addText = (type: "text" | "section" | "divider" | "spacer") => { const created = new Date().toISOString(); addBlock(page.id, { id: uid("block"), pageId: page.id, type, position: page.blocks.length, config: type === "section" ? { text: "New section" } : type === "text" ? { text: "Write a note…" } : {}, createdAt: created, updatedAt: created }); };
  return <div className="mx-auto w-full max-w-[820px] px-5 pb-24 pt-20 sm:px-8 lg:pt-12">
    <header className="mb-9"><div className="mb-4 flex items-start gap-3"><div className="min-w-0 flex-1">{editing ? <input autoFocus className="w-full bg-transparent text-4xl font-semibold tracking-[-.035em] text-foreground outline-none sm:text-5xl" value={page.name} onChange={(e) => updatePage(page.id, { name: e.target.value })} onBlur={() => setEditing(false)} /> : <h1 className="text-4xl font-semibold tracking-[-.035em] text-foreground sm:text-5xl">{page.name}</h1>}<div className="mt-3 text-sm text-subtle">{formatWeekLabel(new Date())}</div></div><Button variant="ghost" size="icon" onClick={() => setEditing(true)} aria-label="Rename page"><Pencil className="size-4" /></Button><a href={`/api/reports?scope=page&pageId=${page.id}`} target="_blank" rel="noreferrer"><Button variant="outline" size="icon" aria-label="Download report"><Download className="size-4" /></Button></a><Button variant="ghost" size="icon" aria-label="More options"><MoreHorizontal className="size-5" /></Button></div>
      <textarea value={page.description ?? ""} onChange={(event) => updatePage(page.id, { description: event.target.value })} placeholder="Add a description…" className="min-h-16 w-full resize-none bg-transparent text-[15px] leading-7 text-subtle outline-none placeholder:text-quiet" />
    </header>
    <div className="space-y-2">
      <DndContext sensors={sensors} onDragEnd={dragEnd}>
        <SortableContext items={contentBlocks.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
          {contentBlocks.map((block) => (
            <SortableBlock key={block.id} block={block} onDelete={() => deleteBlock(page.id, block.id)}>
              {block.type === "divider" ? <hr className="border-ink/15" />
                : block.type === "spacer" ? <div className="h-8" />
                : block.type === "section" || block.type === "heading" ? (
                  <input aria-label="Section title" className="w-full rounded-md bg-transparent px-1 text-sm font-semibold tracking-wide text-secondary outline-none focus-visible:ring-1 focus-visible:ring-lime-300/50"
                    value={block.config.text ?? ""} onChange={(event) => updateBlock(page.id, block.id, { config: { ...block.config, text: event.target.value } })} />
                ) : (
                  <textarea aria-label="Note" rows={1} className="block w-full resize-y rounded-md bg-transparent px-1 text-sm leading-6 text-secondary outline-none focus-visible:ring-1 focus-visible:ring-lime-300/50"
                    value={block.config.text ?? ""} onChange={(event) => updateBlock(page.id, block.id, { config: { ...block.config, text: event.target.value } })} />
                )}
            </SortableBlock>
          ))}
        </SortableContext>
      </DndContext>
      <DndContext sensors={sensors} onDragEnd={dragEnd}>
        <SortableContext items={taskBlocks.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {taskBlocks.map((block) => {
              const task = block.config.task;
              if (!task) return null;
              return (
                <SortableBlock key={block.id} block={block} onDelete={() => deleteBlock(page.id, block.id)}
                  onEdit={() => { setTaskToEdit(block); setTaskOpen(true); }}>
                  <div className="break-words text-sm font-medium leading-snug text-foreground">{task.title}</div>
                  <div className="mt-1 text-xs text-muted">{task.slots.length} {task.slots.length === 1 ? "time slot" : "time slots"}</div>
                </SortableBlock>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
    </div>
    <div className="my-7 h-px bg-ink/[.07]" /><WeekTracker tasks={tasks} />
    <div className="mt-8 flex flex-wrap gap-2"><Button onClick={() => setTaskOpen(true)}><Plus className="size-4" />Add task</Button><Button variant="outline" onClick={() => addText("section")}>Section</Button><Button variant="outline" onClick={() => addText("text")}>Text</Button><Button variant="outline" onClick={() => addText("divider")}>Divider</Button></div>
    {taskOpen && <TaskModal page={page} block={taskToEdit} onClose={() => { setTaskOpen(false); setTaskToEdit(undefined); }} />}
  </div>;
}
