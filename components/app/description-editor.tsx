"use client";

import { useRef, useState } from "react";
import { Bold, Heading1, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { descriptionLines } from "@/lib/description-format";

export function DescriptionEditor({ value, onChange, ar }: {
  value: string;
  onChange: (value: string) => void;
  ar: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const placeholder = ar ? "أضف وصفًا…" : "Add a description…";
  const label = ar ? "وصف الصفحة" : "Page description";
  const text = value.replace(/\r\n/g, "\n");

  function replaceSelection(from: number, to: number, replacement: string, start: number, end: number) {
    onChange(text.slice(0, from) + replacement + text.slice(to));
    inputRef.current?.focus();
    requestAnimationFrame(() => inputRef.current?.setSelectionRange(start, end));
  }

  function toggleBold() {
    const input = inputRef.current;
    if (!input) return;
    const { selectionStart: start, selectionEnd: end } = input;
    if (start >= 2 && text.slice(start - 2, start) === "**" && text.slice(end, end + 2) === "**") {
      replaceSelection(start - 2, end + 2, text.slice(start, end), start - 2, end - 2);
      return;
    }
    const selected = text.slice(start, end);
    if (!selected.includes("\n") && !selected.startsWith("# ")) {
      replaceSelection(start, end, `**${selected}**`, start + 2, end + 2);
      return;
    }
    const bold = selected.split("\n").map((line) => {
      if (line.startsWith("# ")) return "# " + (line.length > 2 ? `**${line.slice(2)}**` : "");
      return line ? `**${line}**` : line;
    }).join("\n");
    replaceSelection(start, end, bold, start, start + bold.length);
  }

  function toggleHeading() {
    const input = inputRef.current;
    if (!input) return;
    const { selectionStart: start, selectionEnd: end } = input;
    const lineStart = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
    if (text.startsWith("# ", lineStart)) {
      replaceSelection(lineStart, lineStart + 2, "", Math.max(lineStart, start - 2), Math.max(lineStart, end - 2));
    } else {
      replaceSelection(lineStart, lineStart, "# ", start + 2, end + 2);
    }
  }

  if (!editing) {
    return (
      <div className="relative pe-10">
        <Button type="button" variant="ghost" size="icon" className="absolute end-0 top-0"
          aria-label={ar ? "تعديل الوصف" : "Edit description"} onClick={() => setEditing(true)}>
          <Pencil className="size-4" />
        </Button>
        {text ? descriptionLines(text).map(({ heading, parts }, index) => {
          const content = parts.map((part, partIndex) => partIndex % 2 === 0
            ? part
            : <strong key={partIndex} className="font-bold text-foreground">{part}</strong>);
          return heading
            ? <h2 key={index} dir="auto" className="my-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-start text-2xl font-bold leading-tight text-foreground">{content}</h2>
            : <p key={index} dir="auto" className="min-h-7 whitespace-pre-wrap [overflow-wrap:anywhere] text-start text-[15px] leading-7 text-subtle">{content}</p>;
        }) : (
          <button type="button" className="min-h-9 text-start text-[15px] text-quiet hover:text-subtle"
            onClick={() => setEditing(true)}>{placeholder}</button>
        )}
      </div>
    );
  }

  const inputLayout = "m-0 w-full border-0 p-0 text-start text-[15px] leading-7 whitespace-pre-wrap [overflow-wrap:anywhere]";
  return (
    <div className="rounded-xl border border-ink/15 px-3 py-2">
      <div role="group" aria-label={ar ? "تنسيق الوصف" : "Description formatting"} className="mb-2 flex items-center gap-1">
        <Button type="button" variant="ghost" size="sm" aria-label={ar ? "خط عريض" : "Bold"}
          title={ar ? "خط عريض" : "Bold"} onMouseDown={(event) => event.preventDefault()} onClick={toggleBold}>
          <Bold className="size-4" />
        </Button>
        <Button type="button" variant="ghost" size="sm" aria-label={ar ? "عنوان رئيسي للسطر" : "Heading 1"}
          title={ar ? "عنوان رئيسي للسطر" : "Heading 1"} onMouseDown={(event) => event.preventDefault()} onClick={toggleHeading}>
          <Heading1 className="size-4" />
        </Button>
        <Button type="button" variant="ghost" size="sm" className="ms-auto" onClick={() => setEditing(false)}>
          {ar ? "تم" : "Done"}
        </Button>
      </div>
      <div className="relative">
        <div aria-hidden="true" dir="auto" className={`${inputLayout} invisible`}>{text}{" "}</div>
        <textarea ref={inputRef} autoFocus dir="auto" aria-label={label} placeholder={placeholder}
          value={text} onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "b" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
              event.preventDefault();
              toggleBold();
            }
          }}
          className={`${inputLayout} absolute inset-0 h-full resize-none overflow-hidden bg-transparent text-subtle outline-none placeholder:text-quiet`}
        />
      </div>
    </div>
  );
}
