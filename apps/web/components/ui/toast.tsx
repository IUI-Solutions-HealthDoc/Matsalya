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
      duration = 4000,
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
        {toasts.map((t) => {
          const isDestructive = t.variant === "destructive";
          const isSuccess = t.variant === "success";
          const isInfo = t.variant === "info" || t.variant === "default";

          return (
            <div
              key={t.id}
              role="status"
              className={cn(
                "pointer-events-auto flex gap-3 rounded-2xl p-4 shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-5",
                // A title-only notification centres the icon, title and close button on one line
                t.description ? "items-start" : "items-center",
                "bg-white border",
                isDestructive && "border-rose-300 ring-1 ring-rose-500/10",
                isSuccess && "border-emerald-300 ring-1 ring-emerald-500/10",
                isInfo && "border-sky-300 ring-1 ring-sky-500/10"
              )}
            >
              {/* Status Icon */}
              <div className={cn("shrink-0", t.description && "mt-0.5")}>
                {isSuccess && (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                )}
                {isDestructive && (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                    <AlertCircle className="h-4 w-4" />
                  </div>
                )}
                {isInfo && (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-50 text-sky-600">
                    <Info className="h-4 w-4" />
                  </div>
                )}
              </div>

              {/* Text details - high contrast, completely legible */}
              <div className="flex-1 min-w-0">
                <h5
                  className={cn(
                    "text-xs font-bold leading-tight",
                    isDestructive && "text-rose-950",
                    isSuccess && "text-emerald-950",
                    isInfo && "text-sky-950"
                  )}
                >
                  {t.title}
                </h5>
                {t.description && (
                  <p
                    className={cn(
                      "mt-1 text-xs leading-relaxed font-medium",
                      isDestructive && "text-rose-800",
                      isSuccess && "text-emerald-800",
                      isInfo && "text-sky-800"
                    )}
                  >
                    {t.description}
                  </p>
                )}
              </div>

              {/* Dismiss Button */}
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className={cn(
                  "shrink-0 -mr-1 rounded-full p-1 text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors",
                  t.description && "-mt-1"
                )}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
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
