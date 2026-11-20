/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, Heart } from "lucide-react";
import { shortTreatmentName } from "@/lib/stories";
import type { StoryListItem } from "./types";

/** A story card: photo with its treatment badge, title, opening words, family name and a link. */
export function StoryCard({ story }: { story: StoryListItem }) {
  const href = `/success-stories/${story.slug}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
      <Link href={href} className="relative block aspect-[4/3] w-full overflow-hidden bg-blush">
        {story.featured_media?.url ? (
          <img
            src={story.featured_media.url}
            alt={story.featured_media.alt_text || story.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-blush/60">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 shadow-xs">
              <Heart className="h-6 w-6 text-rose" />
            </div>
          </div>
        )}
        {story.treatment && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-rose shadow-xs">
            {shortTreatmentName(story.treatment.title)}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="text-lg font-bold leading-snug tracking-tight text-ink transition-colors group-hover:text-rose">
          <Link href={href}>{story.title}</Link>
        </h3>
        {story.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-mutedInk">{story.excerpt}</p>}
        {story.patient_names && <p className="mt-4 text-sm font-semibold text-ink">{story.patient_names}</p>}
        <Link
          href={href}
          className="mt-auto inline-flex min-h-9 items-center gap-1.5 self-start pt-4 text-sm font-semibold text-rose hover:underline"
        >
          Read their story
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          <span className="sr-only">: {story.title}</span>
        </Link>
      </div>
    </article>
  );
}
