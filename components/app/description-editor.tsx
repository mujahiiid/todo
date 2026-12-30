"use client";

import { useEffect, useRef } from "react";
import { EditorContent, useEditor, useEditorState, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading1 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { descriptionLines } from "@/lib/description-format";

const extensions = [StarterKit.configure({
  heading: { levels: [1] },
  blockquote: false, bulletList: false, orderedList: false, listItem: false,
  listKeymap: false, code: false, codeBlock: false, horizontalRule: false,
  italic: false, strike: false, underline: false, link: false, trailingNode: false,
  hardBreak: false,
})];

function toDocument(value: string): JSONContent {
  return {
    type: "doc",
    content: descriptionLines(value).map(({ heading, parts }) => ({
      type: heading ? "heading" : "paragraph",
      attrs: heading ? { level: 1 } : undefined,
      content: parts.flatMap((text, index) => text ? [{
        type: "text", text, marks: index % 2 ? [{ type: "bold" }] : [],
      }] : []),
    })),
  };
}

function serialize(doc: JSONContent) {
  return (doc.content ?? []).map((block) => {
    const prefix = block.type === "heading" ? "# " : "";
    return prefix + (block.content ?? []).map(({ marks, text }) =>
      marks?.some((mark) => mark.type === "bold") ? `**${text}**` : text
    ).join("");
  }).join("\n");
}

export function DescriptionEditor({ value, onChange, ar }: {
  value: string;
  onChange: (value: string) => void;
  ar: boolean;
}) {
  const current = useRef(value);
  const editor = useEditor({
    extensions,
    immediatelyRender: false,
    content: toDocument(value),
    textDirection: "auto",
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        class: "min-h-7 whitespace-pre-wrap [overflow-wrap:anywhere] text-start text-[15px] leading-7 text-subtle outline-none [&_strong]:font-bold [&_strong]:text-foreground [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-foreground",
      },
    },
    onUpdate: ({ editor }) => {
      current.current = serialize(editor.getJSON());
      onChange(current.current);
    },
  });
  useEffect(() => {
    if (!editor || current.current === value) return;
    current.current = value;
    editor.commands.setContent(toDocument(value), { emitUpdate: false });
  }, [editor, value]);

  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive("bold"),
      heading: editor?.isActive("heading"),
      empty: editor?.isEmpty && editor.state.doc.childCount === 1,
    }),
  });
  const label = ar ? "وصف الصفحة" : "Page description";
  useEffect(() => {
    editor?.view.dom.setAttribute("aria-label", label);
  }, [editor, label]);

  return (
    <div>
      <div role="group" aria-label={ar ? "تنسيق الوصف" : "Description formatting"} className="mb-1 flex gap-1">
        <Button type="button" variant="ghost" size="sm" aria-label={ar ? "خط عريض" : "Bold"}
          title="Ctrl+B" aria-keyshortcuts="Control+B"
          aria-pressed={active?.bold} className="aria-pressed:bg-ink/10 aria-pressed:text-foreground"
          onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleBold().run()}>
          <Bold className="size-4" />
        </Button>
        <Button type="button" variant="ghost" size="sm" aria-label={ar ? "عنوان رئيسي" : "Heading 1"}
          title="Ctrl+1 / Ctrl+Alt+1" aria-keyshortcuts="Control+1 Control+Alt+1"
          aria-pressed={active?.heading} className="aria-pressed:bg-ink/10 aria-pressed:text-foreground"
          onMouseDown={(event) => event.preventDefault()} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}>
          <Heading1 className="size-4" />
        </Button>
      </div>
      <div className="relative min-h-7">
        {active?.empty && !active.heading && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-[15px] leading-7 text-quiet">
            {ar ? "أضف وصفًا…" : "Add a description…"}
          </span>
        )}
        <EditorContent editor={editor} onKeyDownCapture={(event) => {
          if (!editor || !event.ctrlKey || event.shiftKey || event.metaKey || event.nativeEvent.isComposing) return;
          const bold = !event.altKey && (event.code === "KeyB" || event.key.toLowerCase() === "b");
          const heading = event.code === "Digit1" || event.code === "Numpad1" || event.key === "1";
          if (!bold && !heading) return;
          event.preventDefault();
          event.stopPropagation();
          if (event.repeat) return;
          if (bold) editor.commands.toggleBold();
          else editor.commands.toggleHeading({ level: 1 });
        }} />
      </div>
    </div>
  );
}
