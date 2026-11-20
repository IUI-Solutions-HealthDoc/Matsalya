/* Splits a legal page's rich text into the parts the legal layout shows. */

// Tiptap JSON nodes, as stored in Page.body
export interface DocNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  text?: string;
}

export interface LegalSection {
  id: string; // the anchor the "On this page" menu links to
  title: string;
  nodes: DocNode[];
}

export interface LegalParts {
  /** Everything before the first Heading 2: shown in the "In short" box. */
  intro: DocNode[];
  /** One numbered section per Heading 2, with everything up to the next one. */
  sections: LegalSection[];
}

function textOf(node: DocNode): string {
  return node.text ?? (node.content ?? []).map(textOf).join("");
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const isSectionHeading = (node: DocNode) => node.type === "heading" && (node.attrs?.level ?? 2) === 2;

/** Splits the document at each Heading 2. Ids are unique even if two headings match. */
export function splitLegalDoc(doc: unknown): LegalParts {
  const nodes = (doc as { content?: unknown })?.content;
  const parts: LegalParts = { intro: [], sections: [] };
  if (!Array.isArray(nodes)) return parts;

  const used = new Set<string>();
  for (const node of nodes as DocNode[]) {
    if (isSectionHeading(node)) {
      const title = textOf(node).trim();
      const base = slugify(title) || "section";
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      parts.sections.push({ id, title, nodes: [] });
    } else if (parts.sections.length > 0) {
      parts.sections[parts.sections.length - 1].nodes.push(node);
    } else {
      parts.intro.push(node);
    }
  }
  return parts;
}

/** Nodes wrapped as a document, for RichTextRenderer. */
export const asDoc = (content: DocNode[]) => ({ type: "doc", content });

/** True if the nodes hold any visible text (a blank intro shows no "In short" box). */
export const hasText = (content: DocNode[]) => content.some((n) => textOf(n).trim() !== "");
