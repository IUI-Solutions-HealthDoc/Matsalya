import { Footprint } from "./footprint";

/**
 * "Share your experience": a soft pink pill (light at the top, deeper at the bottom). On hover it
 * lifts, and the footprints after the words step forward and turn from faded to full rose.
 */
export function ShareReviewLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="group inline-flex min-h-[46px] items-center gap-2.5 rounded-full bg-gradient-to-b from-[#FBEAF0] to-[#F3D3E0] px-6 text-sm font-semibold text-rose shadow-[0_10px_22px_-16px_rgb(143_58_98/0.5)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_28px_-16px_rgb(143_58_98/0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/40 focus-visible:ring-offset-2 motion-reduce:transition-none"
    >
      Share your experience
      <span
        aria-hidden
        className="flex gap-0.5 text-rose/45 transition duration-300 group-hover:translate-x-1 group-hover:text-rose group-focus-visible:translate-x-1 group-focus-visible:text-rose motion-reduce:transition-none"
      >
        <Footprint className="h-[17px] w-[11px]" />
        <Footprint className="h-[17px] w-[11px] -translate-y-[5px] -scale-x-100" />
      </span>
    </a>
  );
}
