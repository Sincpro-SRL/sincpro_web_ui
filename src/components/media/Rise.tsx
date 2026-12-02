import type { CSSProperties, ReactNode } from "react";

/* No "use client": an entrance is CSS (`rise-line`, `appear-in` in tokens.css). The server
   sends the final state and the browser plays the entrance on its own first paint — there is
   nothing to hydrate and nothing that can differ between the two sides. */

/** The place of a piece in its page's entrance: 0, 1, 2… on one clock (`--duration-step`). */
function stepStyle(step: number): CSSProperties {
  return { "--motion-step": step } as CSSProperties;
}

export type RiseProps = {
  /** The headline, one entry per line: each rises in turn. Where it breaks is the
   *  application's decision — a line that does not fit still wraps inside its own mask. */
  lines: readonly ReactNode[];
  /** The step of the first line, when something enters before it. 0 by default. */
  start?: number;
};

/**
 * A headline that rises line by line from behind its own lower edge — the one moment a
 * site's landing opens with.
 *
 * Context: it draws only the lines, so it goes inside the application's own heading, with
 * the heading's own look: `<h1 className="…"><Rise lines={[…]} /></h1>`. A space is written
 * between the lines: each line is a block, and without it a reader announces «estáhabilitado».
 * Under reduced motion the lines are simply there.
 */
export function Rise({ lines, start = 0 }: RiseProps) {
  return lines.map((line, at) => (
    <span key={at} data-ui="rise.line" className="rise-line" style={stepStyle(start + at)}>
      <span>{line}</span>
      {at < lines.length - 1 ? " " : null}
    </span>
  ));
}

export type AppearProps = {
  children: ReactNode;
  /** Its place in the page's entrance, on the same clock as `Rise`'s lines: after a
   *  two-line headline, what follows is step 2, then 3. */
  step?: number;
  /** The element it is. `div` by default. */
  as?: "div" | "span" | "li" | "p";
};

/**
 * What follows a headline, appearing in its step: the lead, the search box, the call to
 * action.
 */
export function Appear({ children, step = 0, as: Element = "div" }: AppearProps) {
  return (
    <Element data-ui="appear" className="appear-in" style={stepStyle(step)}>
      {children}
    </Element>
  );
}
