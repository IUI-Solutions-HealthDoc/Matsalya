import { cn } from "@/lib/utils";

const SIDES = {
  right: "-right-3 top-1/2 -mt-3",
  bottom: "-bottom-3 left-1/2 -ml-3",
};

/** The round bump on a puzzle piece; it takes the piece's own colour (bg-inherit), so it changes with it. */
export function Knob({ side, className }: { side: keyof typeof SIDES; className?: string }) {
  return <span aria-hidden="true" className={cn("absolute h-6 w-6 rounded-full bg-inherit", SIDES[side], className)} />;
}
