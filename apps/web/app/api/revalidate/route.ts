import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

/** True only when the secret is set and the request sent exactly it (compared in constant time). */
function hasSecret(sent: string | null): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || !sent) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Called only by the API after a publish: refreshes the cached public pages with these tags. */
export async function POST(request: NextRequest) {
  if (!hasSecret(request.headers.get("x-revalidate-secret"))) {
    return NextResponse.json({ message: "Invalid secret" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const tags: string[] = body.tags || [];

    for (const tag of tags) {
      revalidateTag(tag);
    }

    return NextResponse.json({ revalidated: true, tags, now: Date.now() });
  } catch (error) {
    console.error("Revalidation failed:", error);
    return NextResponse.json({ message: "Error revalidating" }, { status: 500 });
  }
}
