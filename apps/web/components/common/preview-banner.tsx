/** The label on an admin preview page ("Preview: not published yet."). It floats near the bottom of
 * the screen, so the fixed site header can't cover it and it stays in view while scrolling; on
 * phones it sits above the Call / Book bar. */
export function PreviewBanner({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="fixed bottom-20 left-1/2 z-[60] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full border border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-900 shadow-lg md:bottom-6"
    >
      {children}
    </p>
  );
}
