/** A faint dotted pink-to-blue wave, used as a soft divider at the bottom of a section. */
export function DottedWave({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1000 40" preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id="dotted-wave" x1="0" x2="1">
          <stop offset="0" stopColor="#8F3A62" stopOpacity=".35" />
          <stop offset="1" stopColor="#3F6F95" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <path
        d="M0 20 C 120 0, 240 40, 360 20 S 600 0, 720 20 S 900 40, 1000 20"
        fill="none"
        stroke="url(#dotted-wave)"
        strokeWidth="2"
        strokeDasharray="3 6"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
