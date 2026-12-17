/** Strip markdown/code so the answer is pleasant to hear. No truncation. */
export function sanitize(text: string): string {
  let s = text;
  s = s.replace(/```[\s\S]*?(```|$)/g, " ");
  s = s.replace(/`([^`\n]*)`/g, "$1");
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, " ");
  s = s.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  s = s.replace(/\[([^\]]*)\]\[[^\]]*\]/g, "$1");
  s = s.replace(/https?:\/\/\S+/g, " ");
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  s = s.replace(/^\s{0,3}>\s?/gm, "");
  s = s.replace(/^\s{0,3}([-*+]|\d+\.)\s+/gm, "");
  s = s.replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, "$1");
  s = s.replace(/\|/g, " ");
  s = s.replace(/---+/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

/** Concatenate the text blocks of a message's content array. */
export function extractText(message: unknown): string {
  const content = (message as { content?: unknown })?.content;
  if (!Array.isArray(content)) return "";
  return content
    .filter(
      (b): b is { type: "text"; text: string } =>
        Boolean(b) &&
        (b as { type?: string }).type === "text" &&
        typeof (b as { text?: unknown }).text === "string",
    )
    .map((b) => b.text)
    .join("\n");
}