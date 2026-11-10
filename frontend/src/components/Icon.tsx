import { AGENT_ICONS } from "../data/agents";

/** Icônes au trait (24×24, stroke = currentColor). */
const PATHS = {
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z M19 11a7 7 0 0 1-14 0 M12 18v3",
  volume: "M11 5 6 9H3v6h3l5 4V5Z M15.5 8.5a5 5 0 0 1 0 7 M18.5 5.5a9 9 0 0 1 0 13",
  volumeOff: "M11 5 6 9H3v6h3l5 4V5Z M22 9l-6 6 M16 9l6 6",
  send: "M22 2 11 13 M22 2l-7 20-4-9-9-4 20-7Z",
  plus: "M12 5v14 M5 12h14",
  x: "M18 6 6 18 M6 6l12 12",
  check: "M20 6 9 17l-5-5",
  arrowRight: "M5 12h14 M13 6l6 6-6 6",
  arrowLeft: "M19 12H5 M11 18l-6-6 6-6",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z M21 21l-4.3-4.3",
  user: "M20 21a8 8 0 0 0-16 0 M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
  sparkle: "M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3Z M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15Z",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
  stop: "M6 6h12v12H6z",
  home: "M3 10.5 12 3l9 7.5 M5 9v11h5v-6h4v6h5V9",
  layers: "M12 3 2 8l10 5 10-5-10-5Z M2 13l10 5 10-5 M2 17.5l10 5 10-5",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M12 12h.01",
  library: "M4 4h4v16H4z M10 4h4v16h-4z M16.5 4.5l3.8-1 3.2 15.5-3.8 1z",
  award: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z M8.2 13.8 7 22l5-3 5 3-1.2-8.2",
  mail: "M3 5h18v14H3z M3 6l9 7 9-7",
  calendar: "M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4",
  building: "M3 21h18 M4 10h16 M12 3 3 8h18l-9-5Z M6 10v8 M10 10v8 M14 10v8 M18 10v8",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10.3 21a1.9 1.9 0 0 0 3.4 0",
  chevronDown: "M6 9l6 6 6-6",
  chevronRight: "M9 6l6 6-6 6",
  chart: "M3 3v18h18 M7 15l4-4 3 3 6-6",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 7v5l3 2",
  pen: "M12 20h9 M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z",
  file: "M14 3H6v18h12V7l-4-4Z M14 3v4h4 M9 13h6 M9 17h6",
  play: "M7 4v16l13-8z",
  quiz: "M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .9-1 1.6V14 M12 18h.01 M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z",
  grad: "M22 10 12 5 2 10l10 5 10-5Z M6 12v5c3 2 9 2 12 0v-5",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Z",
  users: "M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M22 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M3 12h18 M12 3c2.5 2.7 3.7 5.7 3.7 9s-1.2 6.3-3.7 9c-2.5-2.7-3.7-5.7-3.7-9S9.5 5.7 12 3Z",
  rocket: "M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2 M14.5 4.5C17 2 22 2 22 2s0 5-2.5 7.5L12 17l-5-5 7.5-7.5Z M9 9H5l-2 3 4 1 M15 15v4l-3 2-1-4",
  heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z",
  flask: "M9 3h6 M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3",
  cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M12 2v3 M12 19v3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M2 12h3 M19 12h3 M4.9 19.1 7 17 M17 7l2.1-2.1",
  stetho: "M5 3v5a5 5 0 0 0 10 0V3 M10 13v2a5 5 0 0 0 10 0v-1 M20 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  refresh: "M21 12a9 9 0 1 1-2.6-6.4L21 8 M21 3v5h-5",
  bulb: "M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.6 10.8c.6.5.6 1.1.6 1.7V16h6v-.5c0-.6 0-1.2.6-1.7A6 6 0 0 0 12 3Z",
  presentation: "M2 4h20 M4 4v11h16V4 M12 15v3 M8 21l4-3 4 3 M7.5 11l3-3 2.5 2.5L16.5 7",
  chat: "M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.3A8.4 8.4 0 1 1 21 11.5Z M8.5 11.5h.01 M12.5 11.5h.01 M16.5 11.5h.01",
  checkSquare: "M4 4h16v16H4z M8 12l3 3 5-6",
  gauge: "M3.5 17a9 9 0 1 1 17 0 M12 14l4.5-5 M12 15.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  bookOpen: "M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  flame: "M12 22a7 7 0 0 0 7-7c0-4-3-6.5-4-10-2 2-3 4-3 6-1-1-1.5-2-1.5-3.5C8 9.5 5 12 5 15a7 7 0 0 0 7 7Z",
  megaphone: "M3 10v4a1 1 0 0 0 1 1h3l7 4V5L7 9H4a1 1 0 0 0-1 1Z M17.5 8.5a5 5 0 0 1 0 7 M7 15l1.5 6h3L10 15.5",
} as const;

export type IconName = keyof typeof PATHS;

/** Icône d’un agent IA (voir data/agents.ts). */
export function AgentIcon({ id, className = "icon" }: { id: string; className?: string }) {
  return <Icon name={AGENT_ICONS[id] ?? "sparkle"} className={className} />;
}

export function Icon({ name, className = "icon", label }: { name: IconName; className?: string; label?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {PATHS[name].split(" M").map((d, i) => (
        <path key={i} d={i === 0 ? d : `M${d}`} />
      ))}
    </svg>
  );
}
