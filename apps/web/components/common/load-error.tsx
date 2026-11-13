"use client";

import { startTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/section";

/** Body for a route's error.tsx: shown when a page can't load, e.g. the API is down. */
export function LoadError({ reset }: { reset: () => void }) {
  const router = useRouter();

  // refresh() re-runs the server components; reset() clears this error screen
  function tryAgain() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <Section>
      <div className="mx-auto max-w-xl text-center">
        <h1 className="text-3xl font-bold tracking-tight text-ink">
          We couldn&apos;t load this page right now
        </h1>
        <p className="mt-3 text-mutedInk">
          Please try again in a moment, or contact us and our team will help.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button onClick={tryAgain}>Try again</Button>
          <Link href="/contact" className={buttonVariants({ variant: "outline" })}>
            Contact us
          </Link>
        </div>
      </div>
    </Section>
  );
}
