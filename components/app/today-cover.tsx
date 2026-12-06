"use client";

import { useState, type ChangeEvent, type ReactNode } from "react";
import { ImagePlus, Pencil, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";
import type { Locale, TodayAppearance } from "@/lib/types";

export const defaultAppearance: TodayAppearance = {
  name: "", photo: null, focusX: 50, focusY: 42, shade: 65,
};

const maxUploadBytes = 15 * 1024 * 1024;
const maxStoredLength = 220_000;
const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];

async function prepareCover(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("Invalid image");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Canvas unavailable");

    for (const edge of [1600, 1280, 960, 720, 480]) {
      const scale = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = "#151719";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.86, 0.72, 0.57]) {
        const photo = canvas.toDataURL("image/jpeg", quality);
        if (photo.startsWith("data:image/jpeg;base64,") && photo.length <= maxStoredLength) {
          return {
            photo,
            focusY: image.naturalHeight > image.naturalWidth ? 30 : defaultAppearance.focusY,
          };
        }
      }
    }
    throw new Error("Image is too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function TodayCover({ appearance, locale, date, habitCount, onEdit, preview }: {
  appearance: TodayAppearance;
  locale: Locale;
  date: string;
  habitCount: number;
  onEdit?: () => void;
  preview?: "desktop" | "mobile";
}) {
  const ar = locale === "ar";
  const welcome = appearance.name
    ? (ar ? `أهلًا، ${appearance.name}` : `Hello, ${appearance.name}`)
    : (ar ? "أهلًا بيك" : "Welcome to Wateera");
  const subtitle = ar ? `عادات اليوم · ${habitCount}` : `Habits today · ${habitCount}`;
  const photo = /^data:image\/jpeg;base64,[\w+/=]+$/.test(appearance.photo ?? "") ? appearance.photo : null;
  const shade = Math.min(0.85, Math.max(0.45, appearance.shade / 100));

  return (
    <section className={cn(
      "relative isolate flex w-full flex-col justify-end overflow-hidden bg-cover-surface",
      preview && "rounded-lg",
      preview === "desktop" ? "aspect-[2.2]" : preview === "mobile" ? "aspect-[1.25]" : "min-h-[max(20rem,48svh)] sm:min-h-[max(24rem,60svh)]",
    )}>
      <div aria-hidden="true" className="absolute inset-0 -z-20" style={{
        backgroundImage: "radial-gradient(ellipse at top right, var(--cover-halo), var(--cover-mid) 45%, var(--cover-surface) 83%)",
      }} />
      {photo && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-cover saturate-[.86] brightness-[.92]" style={{
          backgroundImage: `url("${photo}")`,
          backgroundPosition: `${appearance.focusX}% ${appearance.focusY}%`,
        }} />
      )}
      {photo && (
        <div aria-hidden="true" className="absolute inset-0 -z-10" style={{
          backgroundImage: preview
            ? `linear-gradient(to top, #08090a, rgba(8,9,10,${shade}) 45%, transparent 90%)`
            : `linear-gradient(to top, var(--cover-surface), #08090a 3rem, rgba(8,9,10,${shade}) max(7rem, 40%), rgba(8,9,10,.05) 86%)`,
        }} />
      )}
      {onEdit && (
        <Button type="button" size="sm" variant="outline" onClick={onEdit} className={cn("absolute end-3 top-3 backdrop-blur-sm", photo && "border-white/25 bg-black/60 text-white hover:bg-black/75")}>
          <Pencil aria-hidden="true" className="size-3.5" />{ar ? "تعديل الغلاف" : "Edit cover"}
        </Button>
      )}
      <div className={cn("min-w-0", preview ? "p-3" : "px-5 pb-6 pt-16 sm:px-10 sm:pb-8 lg:px-14", photo && !preview && "pb-12 sm:pb-14")}>
        {!preview && <p className={cn("mb-1 text-sm font-medium", photo ? "text-zinc-200" : "text-secondary")}>{date}</p>}
        <h2 className={cn("break-words font-semibold tracking-tight", photo ? "text-white" : "text-foreground", preview ? "text-sm" : "text-2xl sm:text-4xl")}>{welcome}</h2>
        <p className={cn("mt-1", photo ? "text-zinc-200" : "text-secondary", preview ? "text-xs" : "text-sm")}>{subtitle}</p>
      </div>
    </section>
  );
}

export function CoverEditor({ value, locale, habitCount, onClose, onSave }: {
  value: TodayAppearance;
  locale: Locale;
  habitCount: number;
  onClose: () => void;
  onSave: (value: TodayAppearance) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ar = locale === "ar";
  const title = ar ? "تخصيص غلاف اليوم" : "Personalize today’s cover";

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setError("");
    if (!acceptedTypes.includes(file.type) || file.size > maxUploadBytes) {
      setError(ar ? "اختار صورة JPG أو PNG أو WebP بحجم لا يتعدى ١٥ ميجابايت." : "Choose a JPG, PNG, or WebP up to 15 MB.");
      return;
    }
    setBusy(true);
    try {
      const result = await prepareCover(file);
      setDraft((current) => ({ ...current, ...result, focusX: 50 }));
    } catch {
      setError(ar ? "تعذّر تجهيز الصورة. جرّب ملفًا تاني." : "Could not prepare this image. Try another file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open title={title} onClose={onClose}>
      <form className="space-y-4" dir={ar ? "rtl" : "ltr"} onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSave({ ...draft, name: draft.name.trim() });
      }} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
        <label className="field-label">
          {ar ? "اسم العرض" : "Display name"}
          <input className="input" maxLength={40} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder={ar ? "اسمك" : "Your name"} />
        </label>
        <label className="field-label cursor-pointer rounded-xl border border-dashed border-ink/20 p-3">
          <span className="flex items-center gap-2 text-sm text-foreground"><ImagePlus className="size-4" />{ar ? "اختار صورة للغلاف" : "Choose a cover photo"}</span>
          <span>{ar ? "الأفضل صورة أفقية 1600 × 900. الصور الطولية تنفع وهتتقص تلقائيًا. JPG أو PNG أو WebP، لحد 15 MB." : "Recommended: 1600 × 900 landscape. Portrait photos work and crop automatically. JPG, PNG or WebP, up to 15 MB."}</span>
          <input type="file" accept={acceptedTypes.join(",")} disabled={busy} onChange={upload} className="text-xs file:me-2 file:rounded file:border-0 file:bg-ink/10 file:px-2 file:py-1 file:text-foreground" />
        </label>
        {busy && <p role="status" className="text-sm text-secondary">{ar ? "جارٍ تجهيز الصورة…" : "Preparing photo…"}</p>}
        {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
        <div className="grid grid-cols-2 items-end gap-3">
          {(["desktop", "mobile"] as const).map((mode) => (
            <div key={mode} className="min-w-0">
              <p className="mb-1 text-xs text-muted">{mode === "desktop" ? (ar ? "اللاب" : "Desktop") : (ar ? "الموبايل" : "Phone")}</p>
              <TodayCover appearance={draft} locale={locale} date="" habitCount={habitCount} preview={mode} />
            </div>
          ))}
        </div>
        {draft.photo && <div className="grid gap-3 sm:grid-cols-3">
          <CoverSlider label={ar ? "القص الأفقي" : "Horizontal crop"} value={draft.focusX} onChange={(focusX) => setDraft({ ...draft, focusX })} />
          <CoverSlider label={ar ? "القص الرأسي" : "Vertical crop"} value={draft.focusY} onChange={(focusY) => setDraft({ ...draft, focusY })} />
          <CoverSlider label={ar ? "التعتيم" : "Shading"} min={45} max={85} value={draft.shade} onChange={(shade) => setDraft({ ...draft, shade })} />
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {draft.photo && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setDraft({ ...defaultAppearance, name: draft.name })}>{ar ? "إزالة الصورة" : "Remove photo"}</Button>}
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setDraft({ ...defaultAppearance, name: draft.name }); setError(""); }}><RotateCcw className="size-4" />{ar ? "استعادة الغلاف الافتراضي" : "Reset cover"}</Button>
          </div>
          <Button type="submit" disabled={busy}>{ar ? "حفظ المظهر" : "Save appearance"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function CoverSlider({ label, value, min = 0, max = 100, onChange }: {
  label: ReactNode; value: number; min?: number; max?: number; onChange: (value: number) => void;
}) {
  return <label className="field-label">
    {label}
    <input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full accent-lime-300" />
  </label>;
}
