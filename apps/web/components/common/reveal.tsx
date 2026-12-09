"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Fades its content up into place the first time it scrolls into view (`.reveal` in globals.css).
 * The content is in the page from the start: it's only hidden while scripts run (search engines and
 * no-script visitors see it all), and visitors who chose "reduce motion" get no animation.
 */
export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number; // ms, to bring items in one after another
  className?: string;
  as?: "div" | "li"; // "li" inside a list
}) {
  const ref = useRef<HTMLDivElement & HTMLLIElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window)) return setShown(true);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect(); // once only: it stays put when scrolling back up
      },
      { rootMargin: "0px 0px -10% 0px" } // starts just before it's fully on screen
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={cn("reveal", shown && "is-shown", className)}
      style={delay ? ({ "--reveal-delay": `${delay}ms` } as CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
