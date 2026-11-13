/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Heart } from "lucide-react";
import type { StoryListItem } from "./types";

export function StoryCard({ story }: { story: StoryListItem }) {
  const href = `/success-stories/${story.slug}`;

  return (
    <article className="group flex flex-col rounded-3xl border border-line bg-white shadow-xs hover:shadow-md transition-all duration-300 overflow-hidden hover:-translate-y-1">
      <Link href={href} className="block relative aspect-[4/3] w-full overflow-hidden bg-blush">
        {story.featured_media?.url ? (
          <img
            src={story.featured_media.url}
            alt={story.featured_media.alt_text || story.title}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-blush/60">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/80 shadow-xs">
              <Heart className="h-6 w-6 text-rose" />
            </div>
          </div>
        )}
        {story.is_featured && (
          <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-rose shadow-xs">
            Featured story
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-lg font-bold tracking-tight text-ink group-hover:text-rose transition-colors line-clamp-2 leading-snug">
          <Link href={href}>{story.title}</Link>
        </h3>
        {story.patient_names && (
          <p className="mt-2 text-xs font-medium text-mutedInk">{story.patient_names}</p>
        )}
        <Link
          href={href}
          className="mt-auto pt-4 text-xs font-bold text-rose hover:underline"
        >
          Read their story →
        </Link>
      </div>
    </article>
  );
}
