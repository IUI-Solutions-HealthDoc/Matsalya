// Only Google Maps embed links are shown (the API refuses anything else when it's saved)
const GOOGLE_MAP_EMBED = /^https:\/\/www\.google\.com\/maps\/embed\?/;

/** The hospital's map in the Contact page's details panel, from Site Settings. Nothing when no
 * map is set. */
export function ClinicMap({ src, hospitalName }: { src: string | null | undefined; hospitalName: string }) {
  if (!src || !GOOGLE_MAP_EMBED.test(src)) return null;
  return (
    <div className="overflow-hidden rounded-2xl border border-line/60 bg-white shadow-xs">
      <iframe
        src={src}
        title={`Map showing ${hospitalName}`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="block h-56 w-full border-0"
      />
    </div>
  );
}
