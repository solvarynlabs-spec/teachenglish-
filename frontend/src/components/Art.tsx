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
