"use client";

import { type RefObject, type SyntheticEvent, useEffect, useRef } from "react";

/* One at a time: whatever starts to play says so, and whatever else was playing stops, keeping
   its place — two voices at once is noise, never what anybody meant. An event on the document and
   not a store: a voice note of the chat and a recording open beside it know nothing of each other. */
const PLAYING = "web-ui:media-play";

/** Said by the element that starts. */
export function announcePlaying(element: HTMLMediaElement): void {
  document.dispatchEvent(new CustomEvent(PLAYING, { detail: element }));
}

/** Pauses `element` when another one starts. */
export function useOnePlaying(element: RefObject<HTMLMediaElement | null>): void {
  useEffect(() => {
    const onOther = (event: Event) => {
      if ((event as CustomEvent<HTMLMediaElement>).detail !== element.current) {
        element.current?.pause();
      }
    };
    document.addEventListener(PLAYING, onOther);
    return () => document.removeEventListener(PLAYING, onOther);
  }, [element]);
}

/** Both, for a player that is only the browser's: `<video {...usePlaysAlone()} controls>`. */
export function usePlaysAlone<Player extends HTMLMediaElement>(): {
  ref: RefObject<Player | null>;
  onPlay: (event: SyntheticEvent<Player>) => void;
} {
  const ref = useRef<Player>(null);
  useOnePlaying(ref);
  return { ref, onPlay: (event) => announcePlaying(event.currentTarget) };
}
