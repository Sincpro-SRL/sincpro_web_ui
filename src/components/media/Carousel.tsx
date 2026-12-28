"use client";

import { useReducedMotion } from "@sincpro/web-ui/components/media/motion";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  Children,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type PerView = 1 | 2 | 3 | 4;

/* Written whole so Tailwind sees every class: one table per breakpoint. */
const BASIS: Record<"base" | "sm" | "md" | "lg", Record<PerView, string>> = {
  base: { 1: "basis-full", 2: "basis-1/2", 3: "basis-1/3", 4: "basis-1/4" },
  sm: { 1: "sm:basis-full", 2: "sm:basis-1/2", 3: "sm:basis-1/3", 4: "sm:basis-1/4" },
  md: { 1: "md:basis-full", 2: "md:basis-1/2", 3: "md:basis-1/3", 4: "md:basis-1/4" },
  lg: { 1: "lg:basis-full", 2: "lg:basis-1/2", 3: "lg:basis-1/3", 4: "lg:basis-1/4" },
};

export type CarouselPerView = PerView | Partial<Record<"base" | "sm" | "md" | "lg", PerView>>;

export type CarouselProps = {
  /** Each child is a slide: a hero's picture, a news card, a product. */
  children: ReactNode;
  /** What the carousel is, said: «Noticias», «Destacados». */
  label: string;
  /** How many slides are seen at once, by width: `{ base: 1, md: 2, lg: 3 }`. One by default. */
  slidesPerView?: CarouselPerView;
  /** Past the last comes the first (arrows and autoplay). */
  loop?: boolean;
  /** Turns by itself every so many milliseconds. Stops on hover and on focus, has a pause
   *  button, and never runs when the person asked for less motion. */
  autoplay?: number;
  /** The dots under it. On by default when there is more than one position. */
  dots?: boolean;
  /** Which slide starts the view, when the application holds it. */
  index?: number;
  onIndexChange?: (next: number) => void;
};

/** The class of a slide's width for each breakpoint asked. */
function slideBasis(perView: CarouselPerView = 1): string {
  const asked = typeof perView === "number" ? { base: perView } : perView;
  return (Object.keys(BASIS) as (keyof typeof BASIS)[])
    .flatMap((at) => (asked[at] === undefined ? [] : [BASIS[at][asked[at]]]))
    .join(" ");
}

/**
 * Slides of any content that the person moves — the arrows, the dots, a finger or the
 * mouse dragging, the keyboard — and that may turn by themselves.
 *
 * Context: built on CSS scroll-snap, so a finger swipes with the browser's own physics and
 * the server renders every slide (a search engine reads them; nothing waits for JS). Where
 * the person is, is written for a screen reader («2 de 5» on each slide), never only a dot.
 * Autoplay is a courtesy that yields: a hover, a focus inside, the pause button or the
 * system's «reduce motion» stop it, and while it runs the region is not live — a reader is
 * not interrupted every five seconds.
 */
export function Carousel({
  children,
  label,
  slidesPerView = 1,
  loop = false,
  autoplay,
  dots = true,
  index: indexProp,
  onIndexChange,
}: CarouselProps) {
  const copy = useUiCopy();
  const reduced = useReducedMotion();
  const slides = Children.toArray(children);
  const total = slides.length;
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const [current, setCurrent] = useState(indexProp ?? 0);
  const [perView, setPerView] = useState(1);
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  const last = Math.max(0, total - perView);

  const slideAt = (at: number) => track.current?.children[at] as HTMLElement | undefined;

  const go = useCallback(
    (next: number) => {
      const scroller = track.current;
      if (scroller === null) return;
      const max = Math.max(0, scroller.children.length - perView);
      const at = loop
        ? next > max
          ? 0
          : next < 0
            ? max
            : next
        : Math.min(max, Math.max(0, next));
      const slide = scroller.children[at] as HTMLElement | undefined;
      if (slide === undefined) return;
      scroller.scrollTo({ left: slide.offsetLeft, behavior: reduced ? "auto" : "smooth" });
    },
    [loop, perView, reduced],
  );

  /* Where it is comes from the scroll — whatever moved it: a finger, a wheel, a button. */
  const measure = () => {
    const scroller = track.current;
    const first = slideAt(0);
    if (scroller === null || first === undefined || first.offsetWidth === 0) return;
    const step = first.offsetWidth;
    setPerView(Math.max(1, Math.round(scroller.clientWidth / step)));
    const at = Math.round(scroller.scrollLeft / step);
    setCurrent((was) => {
      if (was !== at) onIndexChange?.(at);
      return at;
    });
  };

  useEffect(() => {
    const scroller = track.current;
    if (scroller === null) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- measured on mount and resize
  }, []);

  /* A controlled index moves the view, without the smooth scroll on the first paint. */
  useEffect(() => {
    if (indexProp !== undefined && indexProp !== current) go(indexProp);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the application moves it
  }, [indexProp]);

  const playing = autoplay !== undefined && total > 1 && !reduced && !stopped;
  useEffect(() => {
    if (!playing || held) return;
    const timer = window.setInterval(() => {
      go(current >= last ? 0 : current + 1);
    }, autoplay);
    return () => window.clearInterval(timer);
  }, [playing, held, autoplay, current, last, go]);

  const keys = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step !== undefined) go(current + step);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(last);
    else return;
    event.preventDefault();
  };

  /* A finger already swipes the snap; the mouse drags it by hand and lets it snap at the end. */
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || track.current === null) return;
    drag.current = { x: event.clientX, left: track.current.scrollLeft };
    track.current.dataset.dragging = "";
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current === null || track.current === null) return;
    track.current.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
  };
  const up = () => {
    const scroller = track.current;
    if (drag.current === null || scroller === null) return;
    drag.current = null;
    delete scroller.dataset.dragging;
    const first = slideAt(0);
    if (first !== undefined) go(Math.round(scroller.scrollLeft / first.offsetWidth));
  };

  const atStart = !loop && current <= 0;
  const atEnd = !loop && current >= last;
  const positions = last + 1;
  const basis = slideBasis(slidesPerView);

  return (
    <section
      data-ui="carousel"
      aria-roledescription={copy.carousel.roledescription}
      aria-label={label}
      onKeyDown={keys}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
      }}
      className="group/carousel relative flex min-w-0 flex-col gap-3"
    >
      <div className="relative min-w-0">
        <div
          ref={track}
          data-ui="carousel.track"
          /* A scroll box a keyboard can reach (axe: scrollable-region-focusable); its arrows
             move the slides through the section's handler. */
          tabIndex={0}
          aria-live={playing && !held ? "off" : "polite"}
          onScroll={measure}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          className="scroll-quiet -mx-2 flex snap-x rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary snap-mandatory data-dragging:cursor-grabbing data-dragging:snap-none data-dragging:select-none"
        >
          {slides.map((slide, at) => (
            <div
              key={at}
              data-ui="carousel.slide"
              role="group"
              aria-roledescription={copy.carousel.slide}
              aria-label={fillCopy(copy.carousel.position, { index: at + 1, total })}
              className={`min-w-0 shrink-0 snap-start px-2 ${basis}`}
            >
              {slide}
            </div>
          ))}
        </div>
        {/* On a disc over the slide: a bare chevron on a photo is found by nobody. */}
        {positions < 2 ? null : (
          <>
            <span className="absolute top-1/2 left-1 -translate-y-1/2 rounded-pill bg-surface/90 shadow-raised">
              <IconButton
                icon={ChevronLeft}
                label={copy.carousel.previous}
                size="md"
                disabled={atStart}
                onClick={() => go(current - 1)}
              />
            </span>
            <span className="absolute top-1/2 right-1 -translate-y-1/2 rounded-pill bg-surface/90 shadow-raised">
              <IconButton
                icon={ChevronRight}
                label={copy.carousel.next}
                size="md"
                disabled={atEnd}
                onClick={() => go(current + 1)}
              />
            </span>
          </>
        )}
      </div>
      {positions < 2 || (!dots && autoplay === undefined) ? null : (
        <div className="flex items-center justify-center gap-2">
          {autoplay === undefined || reduced ? null : (
            <IconButton
              icon={stopped ? Play : Pause}
              label={stopped ? copy.carousel.play : copy.carousel.pause}
              size="sm"
              onClick={() => setStopped((was) => !was)}
            />
          )}
          {!dots ? null : (
            <div data-ui="carousel.dots" className="flex items-center gap-1">
              {Array.from({ length: positions }, (_, at) => (
                <button
                  key={at}
                  type="button"
                  aria-label={fillCopy(copy.carousel.goTo, { index: at + 1 })}
                  aria-current={at === current ? "true" : undefined}
                  onClick={() => go(at)}
                  className="hit-target flex size-4 items-center justify-center rounded-pill focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span
                    aria-hidden
                    className={`h-2 rounded-pill transition-all duration-(--duration-quick) ${
                      at === current ? "w-4 bg-primary" : "w-2 bg-line-strong"
                    }`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
