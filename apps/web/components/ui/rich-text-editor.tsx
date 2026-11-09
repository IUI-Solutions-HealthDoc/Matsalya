"use client";

import React, { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import { EditorToolbar } from "./editor-toolbar";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  value: any;
  onChange: (value: any) => void;
  placeholder?: string;
  className?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write article content here...",
  className = "",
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
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class:
          "min-h-[180px] max-h-[420px] overflow-y-auto px-3.5 py-3 text-xs leading-relaxed text-foreground outline-none focus:outline-none prose prose-sm max-w-none font-sans",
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
        className
      )}
    >
      <EditorToolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
