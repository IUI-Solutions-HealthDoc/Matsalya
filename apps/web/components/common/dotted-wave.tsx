/** A delicate dotted pink-to-blue wave with a soft spotlight pulse traveling across its dots. */
export function DottedWave({ className }: { className?: string }) {
  const path = "M0 20 C 120 0, 240 40, 360 20 S 600 0, 720 20 S 900 40, 1000 20";

  return (
    <svg viewBox="0 0 1000 40" preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id="dotted-wave-base" x1="0" x2="1">
          <stop offset="0" stopColor="#8F3A62" stopOpacity="0.32" />
          <stop offset="1" stopColor="#3F6F95" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id="dotted-wave-lit" x1="0" x2="1">
          <stop offset="0" stopColor="#C94B84" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#E8B04A" stopOpacity="0.9" />
          <stop offset="1" stopColor="#3B82C4" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="dotted-wave-beam" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="black" />
          <stop offset="35%" stopColor="white" stopOpacity="0.35" />
          <stop offset="50%" stopColor="white" stopOpacity="1" />
          <stop offset="65%" stopColor="white" stopOpacity="0.35" />
          <stop offset="100%" stopColor="black" />
        </linearGradient>
        <mask id="dotted-wave-mask">
          <rect x="-280" y="0" width="280" height="40" fill="url(#dotted-wave-beam)">
            <animate attributeName="x" values="-280;1000" dur="4.8s" repeatCount="indefinite" />
          </rect>
          <rect x="-280" y="0" width="280" height="40" fill="url(#dotted-wave-beam)">
            <animate
              attributeName="x"
              values="-280;1000"
              dur="4.8s"
              begin="-2.4s"
              repeatCount="indefinite"
            />
          </rect>
        </mask>
      </defs>
      <path
        d={path}
        fill="none"
        stroke="url(#dotted-wave-base)"
        strokeWidth="2"
        strokeDasharray="3 6"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className="animate-wave-breathe"
      />
      <path
        d={path}
        fill="none"
        stroke="url(#dotted-wave-lit)"
        strokeWidth="2"
        strokeDasharray="3 6"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        mask="url(#dotted-wave-mask)"
        className="wave-shimmer-layer"
      />
    </svg>
  );
}
