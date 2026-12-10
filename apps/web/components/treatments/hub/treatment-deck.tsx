"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { TreatmentListItem } from "@/lib/treatments";
import { cn } from "@/lib/utils";
import { DeckCard } from "./deck-card";
import { DeckCells } from "./deck-cells";
import { toneVars } from "./hub-tone";
import type { useDeckWake } from "./use-deck-wake";

interface TreatmentDeckProps {
  treatments: TreatmentListItem[];
  index: number;
  groupLabel: string;
  blue: boolean;
  wake: ReturnType<typeof useDeckWake>;
  onStep: (direction: 1 | -1) => void;
}

/**
 * The chosen treatment as the top card of a small photo deck, with the next two fanned behind it.
 * Choosing another: the old top card slides off and fades while the new one rises from the stack.
 * Awake (see useDeckWake): the top card is outlined in the group's colour and lab cells drift behind.
 * Phones can swipe the deck or use Previous / Next. Styles: .td-* in globals.css.
 */
export function TreatmentDeck({ treatments, index, groupLabel, blue, wake, onStep }: TreatmentDeckProps) {
  const current = treatments[index];
  const at = (k: number) => treatments[(index + k) % treatments.length];

  // The card that is sliding off: remembered while it animates out
  const [shown, setShown] = useState({ treatment: current, index });
  const [leaving, setLeaving] = useState<{ treatment: TreatmentListItem; back: boolean; n: number } | null>(null);
  if (shown.treatment.id !== current.id) {
    setLeaving({ treatment: shown.treatment, back: index < shown.index, n: (leaving?.n ?? 0) + 1 });
    setShown({ treatment: current, index });
  }

  // Swipe left/right to move through the treatments
  const startX = useRef<number | null>(null);
  function onPointerUp(e: PointerEvent) {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    startX.current = null;
    if (Math.abs(dx) > 40) onStep(dx < 0 ? 1 : -1);
  }

  const number = String(index + 1).padStart(2, "0");
  return (
    <div style={toneVars(blue)}>
      <div
        id="treatment-panel"
        role="tabpanel"
        aria-label={current.title}
        className={cn("td-deck relative mb-12 mt-9 h-[400px] touch-pan-y lg:my-10 lg:h-[400px]", wake.awake && "is-awake")}
        {...wake.handlers}
        onPointerDown={(e) => (startX.current = e.clientX)}
        onPointerUp={onPointerUp}
      >
        <DeckCells />
        <DeckCard treatment={at(2)} className="td-back td-back-2" />
        <DeckCard treatment={at(1)} className="td-back td-back-1" />
        <DeckCard
          key={current.id}
          treatment={current}
          tag={`${groupLabel} · ${number}`}
          className={cn("td-front", leaving && "td-rise")}
        />
        {leaving && (
          <DeckCard
            key={`leaving-${leaving.n}`}
            treatment={leaving.treatment}
            className={cn("td-leave", leaving.back && "td-leave-back")}
            onAnimationEnd={() => setLeaving(null)}
          />
        )}
      </div>

      {treatments.length > 1 && (
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <StepButton onClick={() => onStep(-1)}>‹ Previous</StepButton>
          <span className="font-mono text-[13px] text-mutedInk">
            {index + 1} of {treatments.length}
          </span>
          <StepButton onClick={() => onStep(1)}>Next ›</StepButton>
        </div>
      )}
    </div>
  );
}

function StepButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-xl border-[1.5px] border-[var(--edge)] bg-white px-4 text-sm font-semibold text-[var(--c)]"
    >
      {children}
    </button>
  );
}
