/** Visuels vectoriels de la marque (aucune image externe nécessaire). */

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="logo-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4c8dff" />
          <stop offset="1" stopColor="#1d5bff" />
        </linearGradient>
        <linearGradient id="logo-side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d5bff" />
          <stop offset="1" stopColor="#0f3fbf" />
        </linearGradient>
      </defs>
      <path d="M24 6 3 16l21 10 21-10L24 6Z" fill="url(#logo-top)" />
      <path d="M11 21.5v9.5c0 3 6 6.5 13 6.5s13-3.5 13-6.5v-9.5L24 28l-13-6.5Z" fill="url(#logo-side)" />
      <path d="M42 17.5v10" stroke="#19b8e0" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="42" cy="29.5" r="2.4" fill="#19b8e0" />
    </svg>
  );
}

/** Silhouette stylisée du Maqam Echahid (Alger) sur un ciel de fin de journée et la baie. */
export function MonumentArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 220 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b3a7a" stopOpacity="0" />
          <stop offset="0.55" stopColor="#3d6fd1" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f2b680" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a62c9" />
          <stop offset="1" stopColor="#0b1f4b" />
        </linearGradient>
        <linearGradient id="stone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e9eef9" />
          <stop offset="1" stopColor="#b8c6e6" />
        </linearGradient>
      </defs>
      <rect width="220" height="120" fill="url(#sky)" />
      {/* collines et ville */}
      <path d="M0 92c25-9 45-12 70-8s45 3 70-4 55-6 80 0v40H0Z" fill="#163a86" opacity="0.8" />
      {[14, 26, 38, 52, 66, 150, 162, 176, 190, 204].map((x, i) => (
        <rect key={x} x={x} y={88 - (i % 3) * 4} width="8" height={12 + (i % 3) * 4} rx="1" fill="#dfe7f7" opacity="0.75" />
      ))}
      <rect y="100" width="220" height="20" fill="url(#sea)" />
      {/* monument : trois palmes qui se rejoignent */}
      <g transform="translate(110 100)">
        <path d="M-15 0 C-14 -30 -9 -58 -2 -82 L0 -82 C-4 -55 -6 -28 -5 0Z" fill="url(#stone)" />
        <path d="M15 0 C14 -30 9 -58 2 -82 L0 -82 C4 -55 6 -28 5 0Z" fill="url(#stone)" />
        <path d="M-4 0 C-2 -30 -1 -60 0 -88 C1 -60 2 -30 4 0Z" fill="#f7f9fe" />
        <path d="M-9 -38h18 M-7 -54h14" stroke="#9fb2db" strokeWidth="1.6" />
        <rect x="-20" y="-3" width="40" height="5" rx="1" fill="#cfd9ef" />
      </g>
    </svg>
  );
}

/** Motif abstrait « réseau de neurones » pour les bannières. */
export function NetworkArt({ className }: { className?: string }) {
  const nodes = [
    [40, 60], [90, 30], [140, 70], [190, 35], [230, 90], [120, 120], [70, 140], [180, 140], [260, 40], [280, 130],
  ];
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [5, 7], [4, 7], [3, 8], [4, 9], [0, 6], [1, 3], [7, 9]];
  return (
    <svg className={className} viewBox="0 0 300 170" aria-hidden="true">
      <defs>
        <radialGradient id="glow" cx="0.55" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#19b8e0" stopOpacity="0.45" />
          <stop offset="1" stopColor="#19b8e0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="300" height="170" fill="url(#glow)" />
      {links.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={nodes[a][0]} y1={nodes[a][1]} x2={nodes[b][0]} y2={nodes[b][1]} stroke="#7cc8ff" strokeOpacity="0.45" />
      ))}
      {nodes.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 5 : 3.5} fill="#bfe6ff" fillOpacity="0.9" />
      ))}
    </svg>
  );
}
