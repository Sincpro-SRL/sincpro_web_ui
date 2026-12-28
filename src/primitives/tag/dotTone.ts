import type { Surface, Tone } from "@sincpro/web-ui/foundations/types";

/** The dot of a tone on each surface: a status, a count, an entry of a timeline, the dock's
 *  sentence. One table, so a tone has one dot wherever it is read. */
export const DOT_TONE: Record<Tone, Record<Surface, string>> = {
  neutral: { canvas: "bg-muted", chrome: "bg-chrome-muted" },
  info: { canvas: "bg-info", chrome: "bg-chrome-link" },
  good: { canvas: "bg-good", chrome: "bg-chrome-good" },
  warn: { canvas: "bg-warn", chrome: "bg-chrome-warn" },
  bad: { canvas: "bg-bad", chrome: "bg-chrome-bad" },
  accent: { canvas: "bg-accent", chrome: "bg-chrome-accent" },
};
