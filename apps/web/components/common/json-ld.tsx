/** schema.org data for search engines. Build the graph items with the helpers in lib/json-ld.ts. */
export function JsonLd({ graph }: { graph: object[] }) {
  // Escape "<" so admin-entered text can never close the <script> tag early
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }}
    />
  );
}
