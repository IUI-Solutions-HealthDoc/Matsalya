/** True if this Tiptap document (or any node inside it) holds non-blank text. Same as the API's has_text. */
export function hasText(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(hasText);
  if (!node || typeof node !== "object") return false;
  const { text, content } = node as { text?: unknown; content?: unknown };
  return (typeof text === "string" && text.trim() !== "") || hasText(content);
}
