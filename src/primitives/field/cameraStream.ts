"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

/* What whoever looks through the camera needs —a photo, a video, a code—: it is opened, said why
   when it cannot be, and LET GO. Its light says somebody is looking: it goes off when the piece
   leaves, also while the browser was still asking for permission. */

export type CameraFailure = "denied" | "missing" | "busy";
export type CameraFacing = "environment" | "user";

function whyOf(error: unknown): CameraFailure {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "denied";
}

export function useCameraStream(
  video: RefObject<HTMLVideoElement | null>,
  { facing, audio = false }: { facing: CameraFacing; audio?: boolean },
): {
  state: { is: "starting" } | { is: "live" } | { is: "failed"; why: CameraFailure };
  stream: RefObject<MediaStream | null>;
  /** Whether this device has another one to change to. */
  several: boolean;
  again: () => void;
} {
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<
    { is: "starting" } | { is: "live" } | { is: "failed"; why: CameraFailure }
  >({ is: "starting" });
  const [several, setSeveral] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let left = false;
    setState({ is: "starting" });
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio,
      })
      .then(async (given) => {
        /* Closed while the browser was still asking: the answer finds nobody. */
        if (left) {
          given.getTracks().forEach((track) => track.stop());
          return;
        }
        stream.current = given;
        if (video.current !== null) {
          video.current.srcObject = given;
          await video.current.play().catch(() => undefined);
        }
        if (left) return;
        setState({ is: "live" });
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (!left) setSeveral(devices.filter((one) => one.kind === "videoinput").length > 1);
      })
      .catch((error: unknown) => {
        if (!left) setState({ is: "failed", why: whyOf(error) });
      });
    return () => {
      left = true;
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
    };
  }, [video, facing, audio, attempt]);

  const again = useCallback(() => setAttempt((count) => count + 1), []);
  return { state, stream, several, again };
}
