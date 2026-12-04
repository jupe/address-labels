/** Small stroke icon set (24×24, currentColor). */
import type { SVGAttributes } from "preact";

const paths = {
  shield: "M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z M9 12l2 2 4-4",
  lock: "M6 11h12v9H6z M8 11V8a4 4 0 018 0v3",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18z M3 12h18 M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
  users:
    "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7z M2.5 20c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5 M16 4.5a3.5 3.5 0 010 6.5 M18 14.8c2 .6 3.2 2.4 3.5 5.2",
  contacts:
    "M5 3h12a2 2 0 012 2v14a2 2 0 01-2 2H5z M12 11a2.5 2.5 0 100-5 2.5 2.5 0 000 5z M8 17c.5-2 2-3 4-3s3.5 1 4 3 M3 7h2 M3 12h2 M3 17h2",
  file: "M14 3H6v18h12V7z M14 3v4h4 M9 13h6 M9 17h6",
  upload: "M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4",
  phone: "M8 2.5h8a1.5 1.5 0 011.5 1.5v16a1.5 1.5 0 01-1.5 1.5H8A1.5 1.5 0 016.5 20V4A1.5 1.5 0 018 2.5z M11 18.5h2",
  clipboard: "M9 4h6v3H9z M9 5H6v16h12V5h-3 M9 12h6 M9 16h4",
  plus: "M12 5v14 M5 12h14",
  pencil: "M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4",
  trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13",
  printer: "M7 8V3h10v5 M5 17H3V9h18v8h-2 M7 14h10v7H7z",
  download: "M12 4v12 M7 11l5 5 5-5 M4 20h16",
  grid: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 100-6 3 3 0 000 6z",
  stamp: "M5 3h14v18H5z M8 7h8v7H8z M8 17h8 M3 6h2 M3 10h2 M3 14h2 M3 18h2 M19 6h2 M19 10h2 M19 14h2 M19 18h2",
  sliders: "M4 6h10 M18 6h2 M14 4v4 M4 12h4 M12 12h8 M8 10v4 M4 18h12 M20 18h0 M16 16v4",
  check: "M5 12l5 5L20 7",
  x: "M6 6l12 12 M18 6L6 18",
  alert: "M12 3l10 18H2z M12 10v5 M12 18h.01",
  info: "M12 3a9 9 0 100 18 9 9 0 000-18z M12 11v6 M12 7.5h.01",
  chevronDown: "M6 9l6 6 6-6",
  chevronLeft: "M15 6l-6 6 6 6",
  chevronRight: "M9 6l6 6-6 6",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14z M20 20l-4-4",
  refresh: "M20 11a8 8 0 10-2.3 5.7 M20 4v7h-7",
  more: "M5 12h.01 M12 12h.01 M19 12h.01",
  logout: "M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10",
  target: "M12 3v4 M12 17v4 M3 12h4 M17 12h4 M12 8a4 4 0 100 8 4 4 0 000-8z",
  copy: "M8 8h12v12H8z M4 16V4h12",
  key: "M14 10a4 4 0 10-4 4l-6 6v-3h3v-3h3z",
  sparkle: "M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6 6l2.5 2.5 M15.5 15.5L18 18 M6 18l2.5-2.5 M15.5 8.5L18 6",
  mail: "M3 6h18v12H3z M3 7l9 6 9-6",
  send: "M21 3L3 10.5l7 2.5 2.5 7z M21 3l-11 10",
  home: "M4 11l8-7 8 7 M6 9.5V20h12V9.5 M10 20v-5h4v5",
  sort: "M7 4v16 M4 17l3 3 3-3 M17 20V4 M14 7l3-3 3 3",
  list: "M9 6h11 M9 12h11 M9 18h11 M4.5 6h.01 M4.5 12h.01 M4.5 18h.01",
  install: "M12 3v12 M7 10l5 5 5-5 M5 21h14",
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 18,
  class: cls = "",
  ...rest
}: { name: IconName; size?: number; class?: string } & Omit<SVGAttributes<SVGSVGElement>, "name" | "size" | "class">) {
  return (
    <svg
      class={`icon ${cls}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}
