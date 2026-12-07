/* eslint-disable @next/next/no-img-element */
import React from "react";

interface RichTextRendererProps {
  content: any;
  className?: string;
}

export function RichTextRenderer({ content, className = "" }: RichTextRendererProps) {
  if (!content) return null;

  // Handle TipTap JSON Document format
  if (typeof content === "object" && content.type === "doc" && Array.isArray(content.content)) {
    return (
      <div className={`space-y-4 text-sm sm:text-base leading-relaxed text-ink/90 font-sans ${className}`}>
        {content.content.map((node: any, idx: number) => (
          <RenderTipTapNode key={idx} node={node} />
        ))}
      </div>
    );
  }

  // Handle legacy blocks array format
  if (typeof content === "object" && Array.isArray(content.blocks)) {
    return (
      <div className={`space-y-4 text-sm sm:text-base leading-relaxed text-ink/90 font-sans ${className}`}>
        {content.blocks.map((block: any, idx: number) => {
          if (block.type === "header") {
            const Level = block.data?.level === 2 ? "h2" : "h3";
            return (
              <Level
                key={idx}
                className={
                  block.data?.level === 2
                    ? "text-2xl font-bold text-ink mt-8 mb-3 tracking-tight"
                    : "text-xl font-bold text-ink mt-6 mb-2 tracking-tight"
                }
              >
                {block.data?.text}
              </Level>
            );
          }
          return (
            <p key={idx} className="leading-relaxed">
              {block.data?.text}
            </p>
          );
        })}
      </div>
    );
  }

  // Handle plain string format
  if (typeof content === "string") {
    const paragraphs = content.split("\n\n").filter(Boolean);
    return (
      <div className={`space-y-4 text-sm sm:text-base leading-relaxed text-ink/90 font-sans ${className}`}>
        {paragraphs.map((p, idx) => (
          <p key={idx} className="leading-relaxed">
            {p}
          </p>
        ))}
      </div>
    );
  }

  return null;
}

function safeUrl(raw: unknown, allowMailTel = false): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const allowed = allowMailTel
      ? ["http:", "https:", "mailto:", "tel:"]
      : ["http:", "https:"];
    if (allowed.includes(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function RenderTipTapNode({ node }: { node: any }) {
  if (!node) return null;

  switch (node.type) {
    case "paragraph":
      return (
        <p className="leading-relaxed mb-4">
          <RenderNodeChildren content={node.content} />
        </p>
      );

    case "heading": {
      const level = node.attrs?.level || 2;
      if (level === 2) {
        return (
          <h2 className="text-2xl font-bold text-ink mt-8 mb-4 tracking-tight">
            <RenderNodeChildren content={node.content} />
          </h2>
        );
      }
      return (
        <h3 className="text-xl font-bold text-ink mt-6 mb-3 tracking-tight">
          <RenderNodeChildren content={node.content} />
        </h3>
      );
    }

    case "bulletList":
      return (
        <ul className="list-disc pl-6 space-y-1.5 mb-4">
          {node.content?.map((child: any, idx: number) => (
            <RenderTipTapNode key={idx} node={child} />
          ))}
        </ul>
      );

    case "orderedList":
      return (
        <ol className="list-decimal pl-6 space-y-1.5 mb-4">
          {node.content?.map((child: any, idx: number) => (
            <RenderTipTapNode key={idx} node={child} />
          ))}
        </ol>
      );

    case "listItem":
      return (
        <li className="leading-relaxed">
          {node.content?.map((child: any, idx: number) => (
            <RenderTipTapNode key={idx} node={child} />
          ))}
        </li>
      );

    case "blockquote":
      return (
        <blockquote className="border-l-4 border-rose pl-4 italic text-mutedInk my-6 bg-blush/40 py-2.5 rounded-r-2xl">
          {node.content?.map((child: any, idx: number) => (
            <RenderTipTapNode key={idx} node={child} />
          ))}
        </blockquote>
      );

    case "horizontalRule":
      return <hr className="my-8 border-line" />;

    case "image": {
      const src = safeUrl(node.attrs?.src);
      if (!src) return null;
      return (
        <figure className="my-8">
          <img
            src={src}
            alt={node.attrs?.alt || "Article illustration"}
            className="rounded-2xl max-w-full mx-auto border border-line shadow-xs object-cover"
          />
          {node.attrs?.title && (
            <figcaption className="text-center text-xs text-mutedInk mt-2">
              {node.attrs.title}
            </figcaption>
          )}
        </figure>
      );
    }

    default:
      if (node.text) {
        return <RenderTextNode node={node} />;
      }
      return null;
  }
}

function RenderNodeChildren({ content }: { content?: any[] }) {
  if (!content || !Array.isArray(content)) return null;
  return (
    <>
      {content.map((child, idx) => (
        <RenderTextNode key={idx} node={child} />
      ))}
    </>
  );
}

function RenderTextNode({ node }: { node: any }) {
  if (!node.text) return null;
  let element: React.ReactNode = node.text;

  if (node.marks && Array.isArray(node.marks)) {
    for (const mark of node.marks) {
      if (mark.type === "bold") {
        element = <strong className="font-bold text-ink">{element}</strong>;
      } else if (mark.type === "italic") {
        element = <em className="italic">{element}</em>;
      } else if (mark.type === "link") {
        // Phone and email links open the dialler or mail app, not a new tab
        const href = safeUrl(mark.attrs?.href, true);
        if (!href) continue;
        const external = !/^(tel|mailto):/i.test(href);
        element = (
          <a
            href={href}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className="text-rose underline hover:text-rose-hover font-medium transition-colors"
          >
            {element}
          </a>
        );
      }
    }
  }

  return element;
}
