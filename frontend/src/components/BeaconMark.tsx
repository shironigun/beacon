// Beacon's mark: a lighthouse in a white rounded tile. Same drawing as the README art
// (assets/readme/generate.mjs), the favicon (public/favicon.svg) and Beacon's portfolio card.
export default function BeaconMark({ size = 24, title = "Beacon" }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={title} style={{ flexShrink: 0, display: "block" }}>
      <rect width="200" height="200" rx="48" fill="#ffffff" />
      <g transform="translate(12 12) scale(0.88)">
        <circle cx="100" cy="66" r="46" fill="#4c9be8" opacity="0.12" />
        <path d="M100 66 L24 40 M100 66 L20 86 M100 66 L176 40 M100 66 L180 86" stroke="#4c9be8" strokeWidth="7" strokeLinecap="round" opacity="0.5" />
        <path d="M82 178 L89 86 H111 L118 178 Z" fill="#4c9be8" />
        <path d="M86 118 H114 M84 150 H116" stroke="#ffffff" strokeWidth="9" />
        <rect x="84" y="56" width="32" height="30" rx="5" fill="#1e4f86" />
        <rect x="91" y="62" width="18" height="18" rx="3" fill="#ffe8a3" />
        <path d="M80 56 L100 36 L120 56 Z" fill="#1e4f86" />
        <rect x="66" y="174" width="68" height="10" rx="5" fill="#1e4f86" />
      </g>
    </svg>
  );
}
