"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "default" | "success" | "destructive" | "info";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastContextType {
  toast: (options: Omit<ToastMessage, "id">) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      variant = "success",
      duration = 3500,
    }: Omit<ToastMessage, "id">) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, title, description, variant, duration }]);

      if (duration > 0) {
        setTimeout(() => {
          dismiss(id);
        }, duration);
      }
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      {/* Toast Viewport (Bottom-Right) */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[100] flex max-h-screen w-full max-w-sm flex-col gap-2.5 p-4 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-5",
              "bg-white border-line shadow-wine/5",
              t.variant === "success" && "border-rose/25 bg-white",
              t.variant === "destructive" && "border-destructive/30 bg-destructive/5 text-destructive",
              t.variant === "info" && "border-sky-2 bg-sky/30 text-sky-ink"
            )}
          >
            {/* Status Icon */}
            <div className="shrink-0 mt-0.5">
              {t.variant === "success" && (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blush text-rose">
                  <CheckCircle2 className="h-4 w-4 text-rose" />
                </div>
              )}
              {t.variant === "destructive" && (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                  <AlertCircle className="h-4 w-4" />
                </div>
              )}
              {(t.variant === "info" || t.variant === "default") && (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Info className="h-4 w-4 text-primary" />
                </div>
              )}
            </div>

            {/* Text details */}
            <div className="flex-1 min-w-0">
              <h5 className="text-xs font-bold text-ink leading-tight">{t.title}</h5>
              {t.description && (
                <p className="mt-1 text-xs text-mutedInk leading-relaxed">{t.description}</p>
              )}
            </div>

            {/* Dismiss Button */}
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="shrink-0 -mr-1 -mt-1 rounded-full p-1 text-mutedInk/60 hover:text-ink hover:bg-muted/50 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

