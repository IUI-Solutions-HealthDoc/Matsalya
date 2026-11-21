/* eslint-disable @next/next/no-img-element */
import { Check } from "lucide-react";
import type { GalleryImage } from "@/components/pages/photo-gallery";
import { Section } from "@/components/ui/section";
import { cn } from "@/lib/utils";

const AREAS = [
  {
    eyebrow: "Embryology laboratory",
    title: "Quiet, controlled, carefully run",
    text: "Our laboratory is where eggs, sperm and embryos are handled with the greatest care. Keeping it on site means your samples never leave our hands, and the team that looks after you can talk to each other directly.",
    points: [
      "Dedicated space, separate from patient areas",
      "Controlled temperature and air quality",
      "Every step recorded and double-checked",
    ],
  },
  {
    eyebrow: "Consultation rooms",
    title: "Private, unhurried conversations",
    text: "Our consultation rooms are set up for talking, not rushing. Doors close, there is time, and nobody else is listening. You are welcome to bring your partner or a family member with you.",
    points: ["Private rooms for you and your partner", "Comfortable seating and natural light", "Time set aside for your questions"],
  },
  {
    eyebrow: "Procedure and recovery",
    title: "A comfortable place to rest",
    text: "After a procedure you rest in a calm, bright recovery area with attentive nursing care, until you are ready to go home. A family member can wait close by.",
    points: ["Quiet, softly lit private bays", "Nursing care close at hand", "Space for a family member nearby"],
  },
  {
    eyebrow: "Waiting and welcome",
    title: "Somewhere calm to begin",
    text: "From the front desk to the waiting lounge, the first few minutes set the tone. We keep the space quiet and uncrowded, with a friendly face to greet you and tell you what happens next.",
    points: [
      "Quiet seating, away from the busy areas",
      "Water and refreshments available",
      "Help with forms and questions at the desk",
    ],
  },
];

/**
 * Four areas of the centre, photo and text side by side, alternating sides. The photos are the first
 * four Facility gallery photos, in gallery order (lab, consultation room, recovery, waiting); an
 * area without a photo shows its text alone.
 */
export function FacilityAreas({ photos }: { photos: GalleryImage[] }) {
  return (
    // The header above already gives room: skip the extra top padding a page's first section gets
    <Section spacing="md" className="first-of-type:pt-4 first-of-type:sm:pt-4 md:first-of-type:pt-6">
      <div className="space-y-16 md:space-y-20">
        {AREAS.map((area, i) => {
          const photo = photos[i];
          return (
            <article key={area.title} className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-14">
              {photo && (
                <img
                  src={photo.url}
                  alt={photo.alt_text || photo.caption || ""}
                  loading="lazy"
                  className={cn(
                    "aspect-[4/3] w-full rounded-3xl bg-blush object-cover shadow-sm",
                    i % 2 && "md:order-last"
                  )}
                />
              )}
              <div className={cn(!photo && "md:col-span-2 md:max-w-2xl")}>
                <span className="eyebrow mb-2 block">{area.eyebrow}</span>
                <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{area.title}</h2>
                <p className="mt-3 leading-relaxed text-mutedInk">{area.text}</p>
                <ul className="mt-5 space-y-2.5 text-sm text-ink/80">
                  {area.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-rose" aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          );
        })}
      </div>
    </Section>
  );
}
