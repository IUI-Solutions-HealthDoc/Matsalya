"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  /** Keep the content (and anything typed in it) in the page while closed, hidden. */
  keepMounted?: boolean;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/** Keyboard focus stays inside an open dialog: Tab past the last control comes back to the first. */
function useFocusInside(dialog: React.RefObject<HTMLDivElement | null>, isOpen: boolean) {
  React.useEffect(() => {
    if (!isOpen) return;
    const controls = () =>
      [...(dialog.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((el) => el.offsetParent !== null);
    // Start inside, unless the opener already focused a field in it
    const start = requestAnimationFrame(() => {
      if (!dialog.current?.contains(document.activeElement)) (controls()[0] ?? dialog.current)?.focus();
    });
    const onTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const all = controls();
      if (all.length === 0) return;
      const first = all[0];
      const last = all[all.length - 1];
      const inside = dialog.current?.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onTab);
    return () => {
      cancelAnimationFrame(start);
      document.removeEventListener("keydown", onTab);
    };
  }, [dialog, isOpen]);
}

const sizeClasses = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  full: "max-w-[95vw] h-[90vh]",
};

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  className,
  size = "md",
  keepMounted = false,
}: ModalProps) {
  const dialog = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  useFocusInside(dialog, isOpen);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen && !keepMounted) return null;

  return (
    // A closed keepMounted modal is hidden with a class: the `hidden` attribute loses to `flex`
    <div className={cn("fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto", !isOpen && "hidden")}>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in-0 duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog Card (Strictly bounded height with flex child scrolling) */}
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          "relative z-50 flex w-full max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] flex-col rounded-xl border bg-card p-4 sm:p-6 text-card-foreground shadow-2xl animate-in fade-in-0 zoom-in-95 duration-200",
          sizeClasses[size],
          className
        )}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between pb-3 border-b border-border/50">
          <div>
            {title && (
              <h2 id={titleId} className="text-lg font-semibold tracking-tight">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-1 text-xs text-muted-foreground">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            type="button"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content (Scrollable with min-h-0 to allow flexbox shrinking) */}
        <div className="flex-1 min-h-0 overflow-y-auto pt-3 pr-1">{children}</div>

        {/* Pinned Footer (Always visible above bottom viewport edge) */}
        {footer && (
          <div className="shrink-0 border-t border-border/60 pt-3.5 mt-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
