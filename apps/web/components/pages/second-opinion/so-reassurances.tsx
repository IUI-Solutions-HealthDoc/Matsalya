import { Heart, Lock, Users, type LucideIcon } from "lucide-react";
import { Reveal } from "@/components/common/reveal";
import { cn } from "@/lib/utils";

const POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Lock, title: "Your clinic isn't told", text: "We never contact your current clinic without your consent." },
  { icon: Users, title: "Face to face", text: "A private, one-to-one consultation at our centre." },
  { icon: Heart, title: "No pressure to move", text: "It's advice. You decide where to continue." },
];

/** Three reassurances under the tabs, each under a thin pink-to-blue line. */
export function SoReassurances() {
  return (
    <Reveal>
      <ul className="container mx-auto grid max-w-[1120px] grid-cols-1 gap-6 px-6 pb-16 sm:grid-cols-3">
        {POINTS.map(({ icon: Icon, title, text }, i) => (
          <li
            key={title}
            className="flex items-start gap-3.5 border-t-2 pt-5 [border-image:linear-gradient(90deg,rgb(143_58_98/0.35),rgb(63_111_149/0.35))_1]"
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                i % 2 ? "bg-sky text-sky-ink" : "bg-blush text-rose"
              )}
            >
              <Icon className="h-5 w-5" />
            </span>
            <p>
              <b className="block text-ink">{title}</b>
              <span className="text-[15px] text-mutedInk">{text}</span>
            </p>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
