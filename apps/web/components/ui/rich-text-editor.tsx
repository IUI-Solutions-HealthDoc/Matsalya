"use client";

import React, { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { EditorToolbar } from "./editor-toolbar";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  value: any;
  onChange: (value: any) => void;
  placeholder?: string;
  className?: string;
  /** What screen readers announce for the text box: the field's visible name, e.g. "Overview". */
  label?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write article content here...",
  className = "",
  label = "Text editor",
}: RichTextEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Placeholder.configure({
        placeholder,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-rose underline font-medium hover:text-rose-hover",
        },
      }),
      Image.configure({
        inline: false,
        HTMLAttributes: {
          class: "rounded-xl max-w-full my-3 border border-border shadow-xs",
        },
      }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        class:
          "min-h-[180px] max-h-[480px] overflow-y-auto px-4 py-3 text-sm leading-relaxed text-foreground outline-none focus:outline-none font-sans",
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getJSON());
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (!value) {
      if (editor.getText().trim().length > 0) editor.commands.setContent("");
      return;
    }
    const currentJson = JSON.stringify(editor.getJSON());
    const incomingJson = typeof value === "object" ? JSON.stringify(value) : value;
    if (currentJson !== incomingJson) {
      editor.commands.setContent(value);
    }
  }, [value, editor]);

  if (!editor) return null;

  return (
    <div
      className={cn(
        "rounded-xl border border-input bg-background overflow-hidden transition-all focus-within:ring-2 focus-within:ring-rose/20 focus-within:border-rose",
        "[&_.tiptap]:min-h-[150px] [&_.tiptap]:outline-none",
        "[&_.tiptap_p]:my-2",
        "[&_.tiptap_h2]:text-xl [&_.tiptap_h2]:font-bold [&_.tiptap_h2]:text-foreground [&_.tiptap_h2]:mt-5 [&_.tiptap_h2]:mb-2",
        "[&_.tiptap_h3]:text-base [&_.tiptap_h3]:font-semibold [&_.tiptap_h3]:text-foreground [&_.tiptap_h3]:mt-4 [&_.tiptap_h3]:mb-1.5",
        "[&_.tiptap_ul]:list-disc [&_.tiptap_ul]:pl-5 [&_.tiptap_ul]:my-2 [&_.tiptap_ul_li]:my-0.5",
        "[&_.tiptap_ol]:list-decimal [&_.tiptap_ol]:pl-5 [&_.tiptap_ol]:my-2 [&_.tiptap_ol_li]:my-0.5",
        "[&_.tiptap_blockquote]:border-l-4 [&_.tiptap_blockquote]:border-rose/50 [&_.tiptap_blockquote]:pl-3.5 [&_.tiptap_blockquote]:italic [&_.tiptap_blockquote]:my-3 [&_.tiptap_blockquote]:text-muted-foreground",
        "[&_.tiptap_hr]:my-4 [&_.tiptap_hr]:border-border",
        "[&_.tiptap_a]:text-rose [&_.tiptap_a]:underline [&_.tiptap_a]:font-medium hover:[&_.tiptap_a]:text-rose-hover",
        "[&_.tiptap_img]:rounded-xl [&_.tiptap_img]:max-w-full [&_.tiptap_img]:my-3 [&_.tiptap_img]:border [&_.tiptap_img]:border-border",
        className
      )}
    >
      <EditorToolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
