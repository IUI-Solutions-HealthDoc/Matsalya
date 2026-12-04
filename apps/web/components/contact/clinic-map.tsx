// Only Google Maps embed links are shown (the API refuses anything else when it's saved)
const GOOGLE_MAP_EMBED = /^https:\/\/www\.google\.com\/maps\/embed\?/;

/** The hospital's map on the Contact page, from Site Settings. Nothing when no map is set. */
export function ClinicMap({ src, hospitalName }: { src: string | null | undefined; hospitalName: string }) {
  if (!src || !GOOGLE_MAP_EMBED.test(src)) return null;
  return (
    <div className="mx-auto mt-8 max-w-[960px] overflow-hidden rounded-3xl border border-line bg-white shadow-xl">
      <iframe
        src={src}
        title={`Map showing ${hospitalName}`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="block h-72 w-full border-0 sm:h-80 md:h-96"
      />
    </div>
  );
}
