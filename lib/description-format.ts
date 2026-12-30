export function descriptionLines(text: string) {
  return text.split(/\r?\n/).map((line) => ({
    heading: line.startsWith("# "),
    parts: (line.startsWith("# ") ? line.slice(2) : line).split(/\*\*([^*]+)\*\*/),
  }));
}

export function plainDescription(text: string) {
  return descriptionLines(text).map(({ parts }) => parts.join("")).join("\n");
}
