"use client";

import { useReducedMotion } from "@sincpro/web-ui/components/media/motion";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Pause, Play } from "lucide-react";
import {
  Children,
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/* Pixels per second. By distance and not by a duration for the whole loop: a ribbon of four
   covers and one of twenty logos then pass at the same pace, the one the eye can follow. */
const SPEED = { slow: 24, normal: 40, fast: 64 } as const;

/* The gap is written twice on purpose: between the items, and once more after the last
   (`pe-*`). Every copy is then exactly one period wide, and the track can move one copy and
   start again without a jump — a single row with `gap` lands half a gap off on each turn. */
const GAP = {
  sm: "gap-2 pe-2",
  md: "gap-4 pe-4",
  lg: "gap-6 pe-6",
} as const;

export type RibbonProps = {
  /** Each child is an item that passes: a cover, a logo, a testimony. */
  children: ReactNode;
  /** What the ribbon is, said: «Galería del colegio», «Confían en nosotros». */
  label: string;
  /** How fast it passes, by distance: slow, normal (default) or fast. */
  speed?: keyof typeof SPEED;
  /** Where it goes: to the left (default) or to the right — two rows that cross. */
  direction?: "left" | "right";
  /** The space between the items. */
  gap?: keyof typeof GAP;
  /** The edges fade instead of cutting. On by default. */
  fade?: boolean;
};

/**
 * Items that pass by themselves in a loop: a site's covers, its partners' logos.
 *
 * Context: the list is written once for everyone and repeated only to fill the loop — as
 * many copies as the width needs, measured, so a short list on a wide screen never leaves a
 * hole. The copies are `aria-hidden` and `inert`: a reader hears the list once, Tab stops on
 * each link once. It stops under the pointer, with the focus inside, and with its pause
 * button — a finger has no hover, and something that moves by itself for more than five
 * seconds must be stoppable (WCAG 2.2.2). Under reduced motion, and on the server, it is a
 * row that scrolls by hand: the server cannot know, so it sends the row, and the browser
 * starts it once it has measured.
 */
export function Ribbon({
  children,
  label,
  speed = "normal",
  direction = "left",
  gap = "md",
  fade = true,
}: RibbonProps) {
  const copy = useUiCopy();
  const reduced = useReducedMotion();
  const items = Children.toArray(children);
  const viewport = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLUListElement>(null);
  const [loop, setLoop] = useState<{ copies: number; seconds: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const moving = !reduced && loop !== null && items.length > 1;

  /* Measured before paint, again when the width changes (a rotated phone, loaded images). */
  useLayoutEffect(() => {
    if (reduced) return;
    const view = viewport.current;
    const list = first.current;
    if (view === null || list === null) return;
    const measure = () => {
      const period = list.offsetWidth;
      if (period === 0) return;
      const copies = Math.max(2, Math.ceil(view.clientWidth / period) + 1);
      const seconds = period / SPEED[speed];
      setLoop((was) =>
        was?.copies === copies && was.seconds === seconds ? was : { copies, seconds },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(view);
    observer.observe(list);
    return () => observer.disconnect();
  }, [reduced, speed]);

  const list = (repeat: number) => (
    <ul
      key={repeat}
      ref={repeat === 0 ? first : undefined}
      data-ui={repeat === 0 ? "ribbon.list" : "ribbon.copy"}
      aria-hidden={repeat === 0 ? undefined : true}
      inert={repeat !== 0}
      className={`flex shrink-0 items-stretch ${GAP[gap]}`}
    >
      {items.map((item, at) => (
        <li key={at} className="flex shrink-0 snap-start">
          {item}
        </li>
      ))}
    </ul>
  );

  return (
    <section
      data-ui="ribbon"
      aria-label={label}
      data-moving={moving ? "" : undefined}
      data-paused={moving && paused ? "" : undefined}
      data-direction={direction}
      className="relative min-w-0"
      style={
        moving && loop !== null
          ? ({
              "--ribbon-copies": loop.copies,
              "--ribbon-duration": `${loop.seconds}s`,
            } as CSSProperties)
          : undefined
      }
    >
      <div
        ref={viewport}
        data-ui="ribbon.viewport"
        /* Still, it is a row to scroll — reachable by keyboard (axe:
           scrollable-region-focusable); moving, the pause button is the stop. */
        tabIndex={moving ? undefined : 0}
        className={`rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          moving ? "overflow-clip" : "snap-x overflow-x-auto overscroll-x-contain"
        } ${fade && moving ? "ribbon-fade" : ""}`}
      >
        <div className="ribbon-track">
          {list(0)}
          {moving && loop !== null
            ? Array.from({ length: loop.copies - 1 }, (_, at) => list(at + 1))
            : null}
        </div>
      </div>
      {/* At the end edge, over the fade: found where the items leave, covering nothing. */}
      {!moving ? null : (
        <span className="absolute end-3 top-1/2 -translate-y-1/2 rounded-pill bg-surface/90 shadow-raised">
          <IconButton
            icon={paused ? Play : Pause}
            label={paused ? copy.ribbon.play : copy.ribbon.pause}
            size="sm"
            onClick={() => setPaused((was) => !was)}
          />
        </span>
      )}
    </section>
  );
}
