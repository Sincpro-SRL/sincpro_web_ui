"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

/** What a zone may open in its own place. */
export type ZoneDevice = "camera" | "microphone";

export type ZoneCaptureState = {
  /** The one that is open, or `null`. */
  device: ZoneDevice | null;
  open: (device: ZoneDevice) => void;
  close: () => void;
  /** The buttons that open each: the focus goes back to them. */
  openers: Record<ZoneDevice, RefObject<HTMLButtonElement | null>>;
};

/**
 * What is open in the zone's place — its camera, its microphone —, and the focus back on the
 * button that opened it once it is closed.
 *
 * `isBlocked`: a file is going up, or the form is only read. What was open closes for good: the
 * light must not come on again by itself when the form is edited later or the file finished.
 */
export function useZoneCapture(isBlocked: boolean): ZoneCaptureState {
  const [device, setDevice] = useState<ZoneDevice | null>(null);
  const camera = useRef<HTMLButtonElement>(null);
  const microphone = useRef<HTMLButtonElement>(null);
  const previous = useRef<ZoneDevice | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = device;
    if (before === null || device !== null) return;
    const opener = before === "camera" ? camera : microphone;
    const frame = requestAnimationFrame(() => opener.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [device]);
  if (device !== null && isBlocked) setDevice(null);
  return {
    device,
    open: setDevice,
    close: () => setDevice(null),
    openers: { camera, microphone },
  };
}
