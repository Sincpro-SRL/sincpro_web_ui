"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { ShortcutScope } from "@sincpro/web-ui/foundations/ShortcutScope";
import { SurfaceProvider } from "@sincpro/web-ui/foundations/surface";
import { ButtonLink, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Avatar } from "@sincpro/web-ui/primitives/value/Avatar";
import { formatRelative } from "@sincpro/web-ui/primitives/value/format";
import { ChevronLeft, ChevronRight, ExternalLink, Pause, Play, X } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";

export type StoryItem = {
  id: string;
  /** An image, or a video played by the browser's own `<video>`. */
  src: string;
  type?: "image" | "video";
  /** What it shows, said. Not optional: a story without words is a hole for a reader. */
  alt: string;
  /** How long an image stays, in milliseconds (5 s by default). A video lasts what it lasts. */
  duration?: number;
  caption?: string;
  /** «Ver la nota», «Inscribirme»: a real link, so it works without JS and opens in place. */
  action?: { label: string; href: string };
  when?: Date | string;
};

export type StoryPerson = {
  id: string;
  name: string;
  avatar?: string;
  items: readonly StoryItem[];
  /** Everything already seen: the ring goes quiet. */
  seen?: boolean;
};

const IMAGE_MS = 5000;
/* A finger that travels this far down meant «close», not «next». */
const SWIPE_CLOSE = 80;
/* Pressed longer than this is «hold to pause», not a tap that moves. */
const HOLD_MS = 250;

export type StoryRingProps = {
  name: string;
  avatar?: string;
  /** Seen: a hairline instead of the coloured ring. */
  seen?: boolean;
  onPress?: () => void;
  /** The name under the ring. On by default. */
  showName?: boolean;
};

/**
 * A person's avatar with the ring that says there is something new.
 *
 * Context: unseen is not only a colour — the ring is thicker and the word is in the
 * button's name («Ana, nuevo»), so it reads the same without colour vision.
 */
export function StoryRing({
  name,
  avatar,
  seen = false,
  onPress,
  showName = true,
}: StoryRingProps) {
  const copy = useUiCopy();
  return (
    <button
      type="button"
      data-ui="story-ring"
      data-seen={seen ? "" : undefined}
      onClick={onPress}
      /* Named by the name it shows (axe: label-content-name-mismatch), plus «nuevas» said;
         only a ring without its name carries a label of its own. */
      aria-label={showName ? undefined : fillCopy(copy.stories.open, { name })}
      className="group/ring flex w-16 shrink-0 flex-col items-center gap-1 rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span
        aria-hidden
        className={`flex rounded-pill ${seen ? "bg-line-strong p-px" : "bg-linear-to-tr from-accent to-primary p-0.5"}`}
      >
        <span className="flex rounded-pill bg-canvas p-0.5">
          <Avatar name={name} size="xl" src={avatar} />
        </span>
      </span>
      {showName ? (
        <span
          className={`w-full truncate text-center text-micro ${seen ? "text-muted" : "font-medium text-ink"}`}
        >
          {name}
        </span>
      ) : null}
      <span className="sr-only">, {seen ? copy.stories.seen : copy.stories.unseen}</span>
    </button>
  );
}

export type StoryBarProps = {
  people: readonly StoryPerson[];
  /** Pressing a ring: the application opens the viewer at that person. */
  onOpen: (personIndex: number) => void;
};

/** The row of rings, scrolling sideways — the top of a portal's home. */
export function StoryBar({ people, onOpen }: StoryBarProps) {
  const copy = useUiCopy();
  return (
    <ul
      data-ui="story-bar"
      aria-label={copy.stories.label}
      className="scroll-quiet flex gap-3 py-1"
    >
      {people.map((person, at) => (
        <li key={person.id}>
          <StoryRing
            name={person.name}
            avatar={person.avatar}
            seen={person.seen === true}
            onPress={() => onOpen(at)}
          />
        </li>
      ))}
    </ul>
  );
}

export type StoryViewerProps = {
  people: readonly StoryPerson[];
  open: boolean;
  /** Whose stories are shown. */
  personIndex: number;
  onPersonChange: (next: number) => void;
  onClose: () => void;
  /** Each item, the moment it is shown: the application marks it seen. */
  onSeen?: (personId: string, itemId: string) => void;
  /** The clock the times are read against; now by default (a test passes a fixed one). */
  now?: Date;
};

/**
 * One person's stories at full screen, then the next person's.
 *
 * Context: the gestures of the apps people already know — a tap on the left half goes back,
 * on the right goes on, holding pauses, a swipe down closes — and each one has a key and a
 * button too: the arrows, Space, Escape, the ✕ and the pause button, so it is not a
 * touchscreen-only toy. The progress is a segment per item; the time runs only while the
 * item is really there (a video's own clock, an image's timer), and stops while paused or
 * while the tab is hidden.
 */
export function StoryViewer({
  people,
  open,
  personIndex,
  onPersonChange,
  onClose,
  onSeen,
  now,
}: StoryViewerProps) {
  const copy = useUiCopy();
  const person = people[personIndex];
  const items = person?.items ?? [];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  /* Held by a finger or the mouse: apart from `paused`, so releasing does not undo the button. */
  const [held, setHeld] = useState(false);
  const stopped = paused || held;
  const [progress, setProgress] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const press = useRef<{ x: number; y: number; at: number; width: number } | null>(null);
  const item = items[Math.min(index, items.length - 1)];
  const isVideo = item?.type === "video";

  /* A new person starts at their first item. */
  useEffect(() => {
    setIndex(0);
    setProgress(0);
  }, [personIndex]);

  const next = () => {
    setProgress(0);
    if (index < items.length - 1) setIndex(index + 1);
    else if (personIndex < people.length - 1) onPersonChange(personIndex + 1);
    else onClose();
  };
  const previous = () => {
    setProgress(0);
    if (index > 0) setIndex(index - 1);
    else if (personIndex > 0) onPersonChange(personIndex - 1);
  };

  useEffect(() => {
    if (open && person !== undefined && item !== undefined) onSeen?.(person.id, item.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per item shown
  }, [open, person?.id, item?.id]);

  /* An image's clock. A video keeps its own (`onTimeUpdate`). */
  useEffect(() => {
    if (!open || stopped || item === undefined || isVideo) return;
    const length = item.duration ?? IMAGE_MS;
    let start = performance.now() - progress * length;
    let frame = 0;
    const tick = (time: number) => {
      if (document.hidden) start = time - progress * length;
      const share = Math.min(1, (time - start) / length);
      setProgress(share);
      if (share >= 1) next();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restarts per item and on pause
  }, [open, stopped, item?.id, isVideo]);

  useEffect(() => {
    const player = video.current;
    if (player === null) return;
    if (stopped) player.pause();
    else void player.play().catch(() => undefined);
  }, [stopped, item?.id]);

  /* On the window: the focus starts ON the dialog, and a key pressed there never reaches a
     handler inside it (as in `Lightbox`). */
  useEffect(() => {
    if (!open) return;
    const keys = (event: globalThis.KeyboardEvent) => {
      if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") previous();
      else if (event.key === " ") setPaused((was) => !was);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  const down = (event: PointerEvent<HTMLDivElement>) => {
    /* The side buttons move by themselves; their press is not also a tap on the halves. */
    if (event.target instanceof Element && event.target.closest("button") !== null) return;
    const box = event.currentTarget.getBoundingClientRect();
    press.current = {
      x: event.clientX - box.left,
      y: event.clientY,
      at: Date.now(),
      width: box.width,
    };
    setHeld(true);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const start = press.current;
    if (start === null) return;
    press.current = null;
    setHeld(false);
    if (event.clientY - start.y > SWIPE_CLOSE) onClose();
    else if (Date.now() - start.at < HOLD_MS) {
      if (start.x < start.width / 3) previous();
      else next();
    }
  };

  return (
    <ModalOverlay
      isOpen={open && item !== undefined}
      onOpenChange={(shown) => {
        if (!shown) onClose();
      }}
      isDismissable
      className="fixed inset-0 z-50 bg-scrim/95"
    >
      <Modal className="fixed inset-0 outline-0">
        <ShortcutScope alone>
          <Dialog
            data-ui="story-viewer"
            aria-label={fillCopy(copy.stories.viewer, { name: person?.name ?? "" })}
            className="mx-auto flex size-full max-w-(--container-short) flex-col outline-0"
          >
            <SurfaceProvider value="chrome">
              <div className="flex shrink-0 flex-col gap-2 px-3 pt-3">
                <div data-ui="story-viewer.progress" className="flex gap-1" aria-hidden>
                  {items.map((entry, at) => (
                    <span
                      key={entry.id}
                      className="h-0.5 flex-1 overflow-hidden rounded-pill bg-chrome-ink/30"
                    >
                      <span
                        className="block h-full bg-chrome-ink"
                        style={{
                          width: `${String(at < index ? 100 : at === index ? progress * 100 : 0)}%`,
                        }}
                      />
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  {person === undefined ? null : (
                    <Avatar name={person.name} size="lg" src={person.avatar} />
                  )}
                  <p className="flex min-w-0 flex-1 items-baseline gap-2 text-meta text-chrome-ink">
                    <span className="truncate font-semibold">{person?.name}</span>
                    {item?.when === undefined ? null : (
                      <span className="shrink-0 text-micro text-chrome-muted">
                        {formatRelative(new Date(item.when), now, copy)}
                      </span>
                    )}
                    <span className="sr-only" aria-live="polite">
                      {fillCopy(copy.stories.position, {
                        index: index + 1,
                        total: items.length,
                      })}
                    </span>
                  </p>
                  <IconButton
                    icon={paused ? Play : Pause}
                    label={paused ? copy.stories.play : copy.stories.pause}
                    size="md"
                    onClick={() => setPaused((was) => !was)}
                  />
                  <IconButton
                    icon={X}
                    label={copy.stories.close}
                    size="md"
                    onClick={onClose}
                  />
                </div>
              </div>
              <div
                data-ui="story-viewer.media"
                onPointerDown={down}
                onPointerUp={up}
                onPointerCancel={() => {
                  press.current = null;
                  setHeld(false);
                }}
                className="relative flex min-h-0 flex-1 touch-none items-center justify-center px-3 py-3 select-none"
              >
                {item === undefined ? null : isVideo ? (
                  <video
                    key={item.id}
                    ref={video}
                    src={item.src}
                    aria-label={item.alt}
                    autoPlay
                    playsInline
                    muted
                    preload="auto"
                    onTimeUpdate={(event) => {
                      const player = event.currentTarget;
                      if (player.duration > 0)
                        setProgress(player.currentTime / player.duration);
                    }}
                    onEnded={next}
                    className="max-h-full max-w-full rounded-control"
                  />
                ) : (
                  <img
                    key={item.id}
                    src={item.src}
                    alt={item.alt}
                    draggable={false}
                    className="max-h-full max-w-full rounded-control object-contain"
                  />
                )}
                {/* For a mouse and a reader; a finger taps the halves. */}
                <span className="absolute top-1/2 left-0 hidden -translate-y-1/2 sm:flex">
                  <IconButton
                    icon={ChevronLeft}
                    label={copy.stories.previous}
                    size="lg"
                    onClick={previous}
                  />
                </span>
                <span className="absolute top-1/2 right-0 hidden -translate-y-1/2 sm:flex">
                  <IconButton
                    icon={ChevronRight}
                    label={copy.stories.next}
                    size="lg"
                    onClick={next}
                  />
                </span>
              </div>
              {item?.caption === undefined && item?.action === undefined ? null : (
                <div className="safe-bottom flex shrink-0 flex-col items-center gap-3 px-4 pb-5 text-center">
                  {item?.caption === undefined ? null : (
                    <p className="text-meta text-chrome-ink">{item.caption}</p>
                  )}
                  {item?.action === undefined ? null : (
                    <ButtonLink
                      href={item.action.href}
                      role="primary"
                      size="md"
                      icon={ExternalLink}
                    >
                      {item.action.label}
                    </ButtonLink>
                  )}
                </div>
              )}
            </SurfaceProvider>
          </Dialog>
        </ShortcutScope>
      </Modal>
    </ModalOverlay>
  );
}
