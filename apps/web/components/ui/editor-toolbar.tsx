"use client";

import React, { useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Minus,
  Undo2,
  Redo2,
  Link2,
  Unlink,
  Image as ImageIcon,
  Check,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MediaPicker } from "@/components/media/media-picker";
import type { MediaItem } from "@/components/media/media-types";

interface EditorToolbarProps {
  editor: Editor;
}

export function EditorToolbar({ editor }: EditorToolbarProps) {
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);

  const openLinkInput = () => {
    const previousUrl = editor.getAttributes("link").href || "";
    setLinkUrl(previousUrl);
    setShowLinkInput(true);
  };

  const handleApplyLink = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
    }
    setShowLinkInput(false);
    setLinkUrl("");
  };

  const handleRemoveLink = () => {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setShowLinkInput(false);
    setLinkUrl("");
  };

  const handleMediaSelect = (media: MediaItem) => {
    editor
      .chain()
      .focus()
      .setImage({
        src: media.url,
        alt: media.alt_text || media.filename,
      })
      .run();
  };

  const btn = (active: boolean) =>
    cn(
      "p-1.5 rounded-lg text-xs transition-colors flex items-center justify-center h-7 w-7 cursor-pointer",
      active
        ? "bg-rose/15 text-rose font-bold"
        : "text-muted-foreground hover:text-foreground hover:bg-muted"
    );

  return (
    <div className="border-b border-border bg-muted/40 p-1.5">
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btn(editor.isActive("heading", { level: 2 }))}
          title="Heading 2"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btn(editor.isActive("heading", { level: 3 }))}
          title="Heading 3"
        >
          <Heading3 className="h-3.5 w-3.5" />
        </button>

        <div className="h-4 w-px bg-border mx-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btn(editor.isActive("bold"))}
          title="Bold"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btn(editor.isActive("italic"))}
          title="Italic"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        <div className="h-4 w-px bg-border mx-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btn(editor.isActive("bulletList"))}
          title="Bullet List"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btn(editor.isActive("orderedList"))}
          title="Numbered List"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btn(editor.isActive("blockquote"))}
          title="Blockquote"
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          className={btn(false)}
          title="Divider Line"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <div className="h-4 w-px bg-border mx-1" />

        {/* Inline Link Trigger */}
        <button
          type="button"
          onClick={openLinkInput}
          className={btn(editor.isActive("link") || showLinkInput)}
          title="Add / Edit Link"
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>

        {/* Central Media Library Image Button */}
        <button
          type="button"
          onClick={() => setIsMediaPickerOpen(true)}
          className={btn(false)}
          title="Insert Image from Media Library"
        >
          <ImageIcon className="h-3.5 w-3.5" />
        </button>

        <div className="flex-1" />

        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className={cn(btn(false), "disabled:opacity-30")}
          title="Undo"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className={cn(btn(false), "disabled:opacity-30")}
          title="Redo"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Inline Link Toolbar Bar (No browser alerts) */}
      {showLinkInput && (
        <form
          onSubmit={handleApplyLink}
          className="mt-2 flex items-center gap-1.5 rounded-lg border border-border bg-background p-1.5 shadow-xs"
        >
          <span className="text-[11px] font-medium text-muted-foreground px-1">Link:</span>
          <input
            type="text"
            autoFocus
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://... or /contact"
            className="flex-1 min-w-0 h-7 rounded border border-input bg-transparent px-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-rose focus:outline-none focus:ring-1 focus:ring-rose"
          />
          <button
            type="submit"
            className="flex h-7 items-center gap-1 rounded bg-rose px-2.5 text-xs font-semibold text-white hover:bg-rose-hover transition-colors cursor-pointer"
          >
            <Check className="h-3 w-3" />
            Apply
          </button>
          {editor.isActive("link") && (
            <button
              type="button"
              onClick={handleRemoveLink}
              className="flex h-7 items-center gap-1 rounded border border-border px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              title="Remove Link"
            >
              <Unlink className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowLinkInput(false);
              setLinkUrl("");
            }}
            className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            title="Cancel"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {/* Hospital Media Library Modal */}
      <MediaPicker
        isOpen={isMediaPickerOpen}
        onClose={() => setIsMediaPickerOpen(false)}
        onSelect={handleMediaSelect}
        allowedKind="image"
        title="Insert Image into Article"
      />
    </div>
  );
}
