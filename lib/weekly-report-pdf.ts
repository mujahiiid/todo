import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import { format } from "date-fns";
import type { buildWeeklyReport } from "@/lib/weekly-report";

const width = 595;
const height = 842;
const margin = 48;
const ink = rgb(.10, .10, .11);
const muted = rgb(.36, .36, .40);
const accent = rgb(.31, .42, .13);
const statusLabels = { completed: "Completed", missed: "Missed", pending: "Pending" } as const;

export async function renderWeeklyReportPdf(
  title: string, start: Date, end: Date, report: ReturnType<typeof buildWeeklyReport>,
) {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const fontBytes = await readFile(path.join(process.cwd(), "public", "fonts", "NotoSansArabic.ttf"));
  const font = await document.embedFont(fontBytes, { subset: true });
  let page = document.addPage([width, height]);
  let y = height - 56;

  const ensureRoom = (room: number) => {
    if (y - room >= margin) return;
    page = document.addPage([width, height]);
    y = height - 56;
  };
  const line = (value: string, size = 11, color = ink, gap = 19, inset = 0) => {
    const lineWidth = width - 2 * margin - inset;
    let row = "";
    const draw = (text: string) => {
      ensureRoom(gap);
      page.drawText(text, { x: margin + inset, y, size, font, color });
      y -= gap;
    };
    for (const word of value.trim().split(/\s+/)) {
      const candidate = row ? `${row} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= lineWidth) {
        row = candidate;
        continue;
      }
      if (row) draw(row);
      row = "";
      for (const character of word) {
        if (row && font.widthOfTextAtSize(row + character, size) > lineWidth) {
          draw(row);
          row = "";
        }
        row += character;
      }
    }
    if (row) draw(row);
  };

  line(title, 25, ink, 34);
  line(`${format(start, "d MMM yyyy")} — ${format(end, "d MMM yyyy")}`, 11, muted, 30);
  line("Weekly summary", 15, ink, 24);
  line(`Completed: ${report.summary.completed}  ·  Missed: ${report.summary.missed}  ·  Pending: ${report.summary.pending}`, 11, ink);
  line(`Completion rate: ${report.completionRate}%`, 11, muted, 28);
  if (!report.total) line("No habit times were scheduled for this week.", 11, muted);

  for (const day of report.days) {
    if (!day.routines.length) continue;
    ensureRoom(76);
    line(format(day.date, "EEEE, d MMM"), 15, accent, 24);
    for (const routine of day.routines) {
      ensureRoom(40);
      line(routine.name, 11, ink, 20);
      for (const row of routine.rows) {
        const details = [row.title, row.label, row.time, statusLabels[row.status]].filter(Boolean).join("  ·  ");
        line(details, 10, muted, 17, 10);
      }
      y -= 6;
    }
    y -= 12;
  }

  if (report.notes.length) {
    ensureRoom(65);
    line("Routine notes", 15, ink, 24);
    for (const note of report.notes) {
      ensureRoom(40);
      line(note.name, 11, ink, 20);
      for (const paragraph of note.text.split("\n")) line(paragraph, 10, muted, 17);
      y -= 8;
    }
  }

  const pages = document.getPages();
  pages.forEach((sheet, index) => {
    sheet.drawText(`Ritual  ·  ${index + 1} / ${pages.length}`, { x: margin, y: 25, font, size: 9, color: muted });
  });
  return document.save();
}
