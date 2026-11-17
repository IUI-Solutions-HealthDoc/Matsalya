/** The bar at the top of an admin preview page. */
export function PreviewBanner({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-900">
      {children}
    </p>
  );
}
