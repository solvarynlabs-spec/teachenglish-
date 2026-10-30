/** Visuels vectoriels de la marque (aucune image externe nécessaire). */

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="logo-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a63e0" />
          <stop offset="1" stopColor="#2f4bd8" />
        </linearGradient>
        <linearGradient id="logo-side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f4bd8" />
          <stop offset="1" stopColor="#1e2f8a" />
        </linearGradient>
      </defs>
      <path d="M24 6 3 16l21 10 21-10L24 6Z" fill="url(#logo-top)" />
      <path d="M11 21.5v9.5c0 3 6 6.5 13 6.5s13-3.5 13-6.5v-9.5L24 28l-13-6.5Z" fill="url(#logo-side)" />
      <path d="M42 17.5v10" stroke="#c9a24a" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="42" cy="29.5" r="2.4" fill="#c9a24a" />
    </svg>
  );
}
