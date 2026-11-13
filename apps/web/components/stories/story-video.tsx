/** YouTube or Vimeo embed URL for a pasted link, or null for anything else (spec §9.5). */
export function toEmbedUrl(videoUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(videoUrl);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.slice(1);
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtube.com") {
    const id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.match(/(\d+)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

export function StoryVideo({ videoUrl, title }: { videoUrl: string; title: string }) {
  const embedUrl = toEmbedUrl(videoUrl);
  if (!embedUrl) return null; // unsupported link: show nothing rather than a broken player

  return (
    <div className="aspect-video w-full overflow-hidden rounded-3xl border border-line bg-ink shadow-sm">
      <iframe
        src={embedUrl}
        title={`Video: ${title}`}
        className="h-full w-full"
        loading="lazy"
        allow="encrypted-media; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}
