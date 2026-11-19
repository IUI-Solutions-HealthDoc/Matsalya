"use client";

import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeartRatingProps {
  value: number | null;
  onChange?: (value: number | null) => void; // leave out to only show the rating
  className?: string;
}

/** 1-5 hearts. Clickable when onChange is given; clicking the chosen heart again clears it. */
export function HeartRating({ value, onChange, className }: HeartRatingProps) {
  const hearts = [1, 2, 3, 4, 5];
  const icon = (n: number) => (
    <Heart className={cn("h-4 w-4", n <= (value ?? 0) ? "fill-rose text-rose" : "text-line")} aria-hidden />
  );

  if (!onChange) {
    return (
      <span className={cn("inline-flex gap-0.5", className)} role="img" aria-label={`${value} out of 5`}>
        {hearts.map((n) => <span key={n}>{icon(n)}</span>)}
      </span>
    );
  }

  return (
    <div className={cn("inline-flex", className)} role="radiogroup" aria-label="Rating, optional">
      {hearts.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} out of 5`}
          onClick={() => onChange(value === n ? null : n)}
          className="grid h-10 w-10 place-items-center rounded-full hover:bg-blush focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/40"
        >
          {icon(n)}
        </button>
      ))}
    </div>
  );
}
