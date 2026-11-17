import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SecondOpinionContent } from "@/components/pages/second-opinion-content";
import { loadOrDefer } from "@/lib/cache";
import { getPage } from "@/lib/pages";

const SLUG = "second-opinion";

export async function generateMetadata(): Promise<Metadata> {
  // If the API is down, skip the title quietly: the page itself then shows error.tsx
  const page = await getPage(SLUG).catch(() => null);
  if (!page) return {};
  return {
    title: page.meta_title ? { absolute: page.meta_title } : page.title,
    description: page.meta_description ?? undefined,
  };
}

export default async function SecondOpinionPage() {
  const page = await loadOrDefer(getPage(SLUG));
  if (!page) notFound(); // not published yet

  return <SecondOpinionContent page={page} />;
}
