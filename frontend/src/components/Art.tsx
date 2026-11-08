/** Visuels vectoriels de la marque (aucune image externe nécessaire). */

/** Symbole du logo (toque + bulle) ; `light` pour les fonds bleu nuit. */
export function LogoMark({ size = 40, light = false }: { size?: number; light?: boolean }) {
  return (
    <img
      className="logo-mark"
      src={light ? "/static/img/brand/logo-mark-light.png" : "/static/img/brand/logo-mark.png"}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      decoding="async"
    />
  );
}

/** Nom de marque, avec « In » en bleu comme sur le logo. */
export function Wordmark() {
  return (
    <>
      Teach<span className="wordmark-in">In</span>English
    </>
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
          <stop offset="0" stopColor="#9fb8e6" stopOpacity="0.45" />
          <stop offset="1" stopColor="#9fb8e6" stopOpacity="0" />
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
