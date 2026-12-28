"use client";

import { useSurface } from "@sincpro/web-ui/foundations/surface";

/* ==================================================================== *
 *  WHO — the person as a datum, not as a string of text.
 *
 *  «andres.g@sincpro.com.bo» in a cell is a correct and unreadable datum: twelve
 *  rows of emails get read letter by letter. An initial in a circle is
 *  recognized without reading, which is what is needed when the question is «who
 *  does this belong to?» and not «what is their email?».
 *
 *  ── The color comes out of the name and nobody picks it ──────────────
 *
 *  A hash of the name against the tone palette. It is deterministic —the same
 *  person always has the same color, on every screen— and that is why the color
 *  gets to mean something. If the consumer picked it, the same person would be
 *  green in one list and blue in another, and recognition without reading is lost
 *  entirely.
 *
 *  The color here is NOT a state: it is identity. That is why it uses the tone
 *  palette but never `bad` nor `warn` — a person is not «in error».
 * ==================================================================== */

const PALETTE = [
  "bg-info/15 text-info",
  "bg-good/15 text-good",
  "bg-accent/25 text-ink",
  "bg-primary/12 text-primary",
  "bg-ink/10 text-ink",
] as const;

/** The initials: two, and from the first two WORDS. «Ana María Gutiérrez» gives
 *  `AG` and not `AM` — the surname distinguishes more than the middle name. */
function initials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((one) => one.length > 0);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] : undefined;
  return `${first}${last ?? ""}`.toUpperCase();
}

/* The same five identities on the dark chrome. The canvas palette there composed its tints
   over the navy and left ink letters on a dark disc — 1.61:1, unreadable (measured on the
   application bar). Same index, so a person keeps their color across the two surfaces. */
const CHROME_PALETTE = [
  "bg-chrome-link/20 text-chrome-link",
  "bg-chrome-good/20 text-chrome-good",
  "bg-chrome-accent/12 text-chrome-accent",
  "bg-chrome-link/14 text-chrome-ink",
  "bg-chrome-ink/14 text-chrome-ink",
] as const;

function toneOf(name: string, surface: "canvas" | "chrome" = "canvas"): string {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.codePointAt(0)!) % 100000;
  const palette = surface === "chrome" ? CHROME_PALETTE : PALETTE;
  return palette[hash % palette.length]!;
}

/* The text doesn't go below `micro`: two initials at 10 px can't be read, and an
   unreadable initial is a colored circle — which is exactly what we don't want.
   What changes between sizes is the circle — and it leaves the initials room: two 12 px
   letters filled a 20 px disc edge to edge («NF» in a table cell read as a stamp, not a face),
   so the small one is 24 and the default 28. `xs` keeps the 20 px disc for where height is
   fixed by something else — inside a tag, on a calendar event. */
export const SIZE = {
  xs: "size-5 text-micro",
  sm: "size-6 text-micro",
  md: "size-7 text-micro",
  lg: "size-8 text-meta",
  /* The head of a contact card: the face is what the card is about. */
  xl: "size-12 text-body",
} as const;

/* Two initials, so the overlap stays short of the second letter: it covers only the room
   between the disc's edge and its letters (two 12 px initials are ~16 px wide), never a stroke.
   Deeper, «AG JM CR» read «AC JN CR». The ring is 1px: a 2px ring of the surface color reads
   as a gap between people, which is the thing a stack is not. */
export const OVERLAP: Record<AvatarSize, string> = {
  xs: "-ml-0.5",
  sm: "-ml-1",
  md: "-ml-1.5",
  lg: "-ml-2",
  xl: "-ml-3.5",
};

export type AvatarSize = keyof typeof SIZE;

/** A person as a picture or their initials, always in the same colour. */
export function Avatar({
  name,
  size = "md",
  /** The photo, if there is one. Without it the initials go, which is the normal
   *  case here. */
  src,
  decorative = false,
}: {
  name: string;
  /** The name is written beside it (a person row, an account button): the photo then says
   *  nothing a screen reader has not heard, and naming it twice is noise. */
  decorative?: boolean;
  size?: AvatarSize;
  src?: string;
}) {
  const surface = useSurface();
  if (src !== undefined) {
    return (
      /* The photo lies over the initials, drawn invisible: an image has no text baseline, so
         a chip with a photo sat on the image's bottom edge in a row aligned by baseline (a
         `DataField`), higher than the label next to it. The hidden initials give the photo
         the same baseline the initials disc has. */
      <span
        title={name}
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-pill ${SIZE[size]}`}
      >
        <span aria-hidden className="invisible">
          {initials(name)}
        </span>
        <img
          src={src}
          alt={decorative ? "" : name}
          className="absolute inset-0 size-full object-cover"
        />
      </span>
    );
  }

  /* Each identity is a tint and an ink: the tint goes on the disc, the ink on the letters. */
  const [tint = "", ink = ""] = toneOf(name, surface).split(" ");
  return (
    /* The tint lies over an OPAQUE disc of the surface. Laid straight over whatever is
       behind, a translucent tint took that colour: on a calendar event the letters fell to
       3.8:1. Over the surface it is the same disc everywhere, and the contrast is the one
       measured for it. */
    <span
      title={name}
      aria-hidden
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-pill font-medium select-none ${SIZE[size]} ${
        surface === "chrome" ? "bg-chrome" : "bg-surface"
      }`}
    >
      <span className={`absolute inset-0 ${tint}`} />
      <span className={`relative ${ink}`}>{initials(name)}</span>
    </span>
  );
}
