"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

/* What whoever looks through the camera needs —a photo, a video, a code—: it is opened, said why
   when it cannot be, and LET GO. Its light says somebody is looking: it goes off when the piece
   leaves, also while the browser was still asking for permission. */

export type CameraFailure = "denied" | "missing" | "busy" | "insecure";
export type CameraFacing = "environment" | "user";

export type CameraState =
  | { is: "starting" }
  | {
      is: "live";
      /** It looks at the person, who expects a mirror. */
      mirrored: boolean;
      /** The microphone was asked for and there is none, or it was refused: the picture goes on. */
      silent: boolean;
    }
  | { is: "failed"; why: CameraFailure };

/** Which camera: by where it looks, and never the one it is being changed from. */
type Wanted = { facing: CameraFacing; from?: string | undefined };

/** Why the browser gave no camera, or no microphone. */
export function whyOf(error: unknown): CameraFailure {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "denied";
}

const letGo = (stream: MediaStream | null) =>
  stream?.getTracks().forEach((track) => track.stop());

const settingsOf = (stream: MediaStream) => stream.getVideoTracks()[0]?.getSettings() ?? {};

const cameras = async () =>
  (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(
    (one) => one.kind === "videoinput",
  );

const SIZE = { width: { ideal: 1920 }, height: { ideal: 1080 } };

/** The camera asked for. A webcam does not say where it looks, so asking for the other side
 *  gives the same one back: then it is the next of the list. */
async function openCamera({ facing, from }: Wanted, audio: boolean): Promise<MediaStream> {
  const devices = navigator.mediaDevices;
  const given = await devices.getUserMedia({
    video: { facingMode: { ideal: facing }, ...SIZE },
    audio,
  });
  if (from === undefined || settingsOf(given).deviceId !== from) return given;
  const all = await cameras();
  const next = all[(all.findIndex((one) => one.deviceId === from) + 1) % all.length];
  if (next === undefined || next.deviceId === from) return given;
  letGo(given);
  return devices.getUserMedia({
    video: { deviceId: { exact: next.deviceId }, ...SIZE },
    audio,
  });
}

export function useCameraStream(
  video: RefObject<HTMLVideoElement | null>,
  { facing, audio = false }: { facing: CameraFacing; audio?: boolean },
): {
  state: CameraState;
  stream: RefObject<MediaStream | null>;
  /** Changes to the other camera; `undefined` on a device with one. */
  turn: (() => void) | undefined;
  again: () => void;
} {
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CameraState>({ is: "starting" });
  const [several, setSeveral] = useState(false);
  const [wanted, setWanted] = useState<Wanted>({ facing });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let left = false;
    setState({ is: "starting" });
    /* A page without `https` has no `mediaDevices` at all: asking would throw. */
    if (navigator.mediaDevices?.getUserMedia === undefined) {
      setState({ is: "failed", why: "insecure" });
      return;
    }
    void (async () => {
      try {
        /* A desk with a webcam and no microphone still records what it sees: asked together
           they are refused together, and it said there was no camera. */
        const given = await openCamera(wanted, audio).catch((error: unknown) => {
          if (!audio) throw error;
          return openCamera(wanted, false);
        });
        /* Closed while the browser was still asking: the answer finds nobody. */
        if (left) {
          letGo(given);
          return;
        }
        stream.current = given;
        if (video.current !== null) {
          video.current.srcObject = given;
          await video.current.play().catch(() => undefined);
        }
        const many = (await cameras()).length > 1;
        if (left) return;
        setSeveral(many);
        const looks = settingsOf(given).facingMode ?? wanted.facing;
        setState({
          is: "live",
          mirrored: looks === "user",
          silent: audio && given.getAudioTracks().length === 0,
        });
      } catch (error) {
        if (!left) setState({ is: "failed", why: whyOf(error) });
      }
    })();
    return () => {
      left = true;
      letGo(stream.current);
      stream.current = null;
    };
  }, [video, wanted, audio, attempt]);

  const turn = useCallback(() => {
    const now = stream.current === null ? {} : settingsOf(stream.current);
    setWanted((before) => ({
      facing: (now.facingMode ?? before.facing) === "user" ? "environment" : "user",
      from: now.deviceId,
    }));
  }, []);
  const again = useCallback(() => setAttempt((count) => count + 1), []);
  return { state, stream, turn: several ? turn : undefined, again };
}
