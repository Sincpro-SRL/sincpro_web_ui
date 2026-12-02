import type { ReactNode } from "react";

/* No "use client": these are CSS scroll-driven animations (`animation-timeline: view()`),
   no JavaScript and no listener on the scroll. A browser without them, a printed page and a
   person who asked for less motion get the drawn, visible state the server sent. */

export type DrawOnScrollProps = {
  /** The rule or line drawn: a `Divider`, a bar of the brand's colour, a timeline's line. */
  children: ReactNode;
  /** `x` draws from the start edge (a rule under a word), `y` from the top (a timeline). */
  axis?: "x" | "y";
  /** The element it is. `div` by default; `span` inside a line of text. */
  as?: "div" | "span";
};

/**
 * A rule or a line drawn by the scroll itself as it comes into view.
 *
 * Context: it scales its own box, so it wraps the line and nothing else — a line that sits
 * absolutely (a timeline's spine) takes the utility on itself instead:
 * `className="draw-on-scroll-y"`.
 */
export function DrawOnScroll({
  children,
  axis = "x",
  as: Element = "div",
}: DrawOnScrollProps) {
  return (
    <Element
      data-ui="draw-on-scroll"
      data-axis={axis}
      className={axis === "x" ? "draw-on-scroll-x" : "draw-on-scroll-y"}
    >
      {children}
    </Element>
  );
}

export type EnterOnScrollProps = {
  children: ReactNode;
  /** The element it is. `div` by default; `li` for an item of a list. */
  as?: "div" | "li" | "section" | "article";
};

/**
 * A row of a site's page that enters as it scrolls into view. For a landing's sections —
 * never for a list a person works in, where a row that is not there yet is a row not read.
 */
export function EnterOnScroll({ children, as: Element = "div" }: EnterOnScrollProps) {
  return (
    <Element data-ui="enter-on-scroll" className="enter-on-scroll">
      {children}
    </Element>
  );
}
