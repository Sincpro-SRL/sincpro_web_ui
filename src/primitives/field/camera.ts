"use client";

import { useSyncExternalStore } from "react";

/* Apart from `CameraCapture.tsx`, which is loaded when somebody opens the camera: who only
   decides whether to offer it reads this. */

/** What the camera takes. */
export type CameraMode = "photo" | "video" | "both";

const subscribe = () => () => {};

const canCapture = () =>
  typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia !== undefined;

/** A phone's file dialog opens its own camera (`<input capture>`); a desk's ignores it. */
const hasOwnCamera = () =>
  typeof document !== "undefined" &&
  "capture" in document.createElement("input") &&
  window.matchMedia("(pointer: coarse)").matches;

/** Whether this browser gives a camera to the page — false on the server, before hydration, and
 *  on a page without `https`. */
export function useCanCapture(): boolean {
  return useSyncExternalStore(subscribe, canCapture, () => false);
}

/** How a photo is taken here: with the `device`'s own camera, in the `page`, or not at all. */
export function useCameraWay(asked: boolean): "device" | "page" | null {
  return useSyncExternalStore(
    subscribe,
    () => (!asked ? null : hasOwnCamera() ? "device" : canCapture() ? "page" : null),
    () => null,
  );
}
