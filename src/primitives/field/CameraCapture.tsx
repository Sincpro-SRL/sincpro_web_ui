"use client";

import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { SegmentedControl } from "@sincpro/web-ui/primitives/choice/SegmentedControl";
import type { CameraMode } from "@sincpro/web-ui/primitives/field/camera";
import {
  type CameraFacing,
  useCameraStream,
} from "@sincpro/web-ui/primitives/field/cameraStream";
import { captureName } from "@sincpro/web-ui/primitives/field/captureName";
import { Failed } from "@sincpro/web-ui/primitives/notice/Notice";
import { Camera, Circle, Square, SwitchCamera, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/* ==================================================================== *
 *  CAMERA CAPTURE — the photo or the video taken here, that becomes a file.
 *
 *  Context: goods arrive with a corner crushed, a counter asks for the client's document, a
 *  technician closes a visit with a photo of the pump. On a phone the file dialog already offers
 *  the camera; on the desk — the webcam of a reception, a till, a tablet on a stand — it does
 *  not, and the photo was taken with a phone, sent by chat, downloaded and attached.
 *
 *  ── Looked at before it is kept ─────────────────────────────────────
 *
 *  What was taken is shown, and it is used or taken again: a blurred photo found out a week
 *  later, when the box is gone, is no evidence. It is drawn from the video's own frame, at the
 *  camera's size and not at the size of this box.
 *
 *  ── The camera is let go ────────────────────────────────────────────
 *
 *  Its light says somebody is looking. It goes off when this closes, when the screen is left —
 *  also while the browser was still asking for permission —, and while a photo is being
 *  reviewed it stays on only because taking another is one press away.
 *
 *  ── Only where the browser can ──────────────────────────────────────
 *
 *  `useCanCapture` is false on a server, before hydration and on a page without `https`: whoever
 *  offers the camera (`DropZone camera`) reads it first, and draws no button that does nothing.
 * ==================================================================== */

export type CameraCaptureProps = {
  /** `photo` by default. `both` lets the person choose. */
  mode?: CameraMode;
  /** What was taken and accepted: a JPEG, or a video the browser recorded, named with its date. */
  onCapture: (file: File) => void;
  onClose: () => void;
  /** Which camera first: `environment` (default) looks away from the person — the box, the
   *  document —; `user` looks at them. A device with one gives that one. */
  facing?: CameraFacing;
  /** A video stops by itself after this many seconds. Two minutes by default: it is evidence to
   *  attach, and it has to go up. */
  maxSeconds?: number;
  /** It was opened with a press: the cursor goes to «Tomar foto», as in any window. */
  autoFocus?: boolean;
};

type Shot = { file: File; url: string; video: boolean };
/** What the person is doing with an open camera. */
type State = { is: "looking" } | { is: "recording" } | { is: "taken"; shot: Shot };

const JPEG_QUALITY = 0.92;

export function CameraCapture({
  mode = "photo",
  onCapture,
  onClose,
  facing = "environment",
  maxSeconds = 120,
  autoFocus = false,
}: CameraCaptureProps) {
  const copy = useUiCopy();
  const words = copy.camera;
  const video = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const [state, setState] = useState<State>({ is: "looking" });
  const [taking, setTaking] = useState<"photo" | "video">(
    mode === "video" ? "video" : "photo",
  );
  const [elapsed, setElapsed] = useState(0);

  /* The camera and, for a video, the microphone. */
  const {
    state: camera,
    stream,
    turn,
    again,
  } = useCameraStream(video, { facing, audio: taking === "video" });

  /* Each step takes the button of the one before with it: the cursor goes to the next one's, so
     the keyboard takes, looks and uses without going back to look for it. */
  const primary = useRef<HTMLButtonElement>(null);
  const failed = camera.is === "failed";
  const step = useRef<string | null>(autoFocus ? "" : null);
  useEffect(() => {
    const now = failed ? "failed" : state.is;
    if (step.current !== null && step.current !== now) {
      primary.current?.focus({ preventScroll: true });
    }
    step.current = now;
  }, [state.is, failed]);

  /* Left in the middle of a recording: what was recorded goes to nobody. */
  useEffect(
    () => () => {
      const active = recorder.current;
      if (active === null || active.state === "inactive") return;
      active.onstop = null;
      active.stop();
    },
    [],
  );

  /* The picture of what was taken lives as long as it is looked at. */
  const url = state.is === "taken" ? state.shot.url : null;
  useEffect(() => (url === null ? undefined : () => URL.revokeObjectURL(url)), [url]);

  function take() {
    const element = video.current;
    if (element === null || element.videoWidth === 0) return;
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    canvas.getContext("2d")?.drawImage(element, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob === null) return;
        const file = new File([blob], captureName(words.photo, new Date(), blob.type), {
          type: blob.type,
        });
        setState({
          is: "taken",
          shot: { file, url: URL.createObjectURL(blob), video: false },
        });
      },
      "image/jpeg",
      JPEG_QUALITY,
    );
  }

  const stop = useCallback(() => recorder.current?.stop(), []);

  function record() {
    const given = stream.current;
    if (given === null) return;
    const chunks: Blob[] = [];
    const media = new MediaRecorder(given);
    recorder.current = media;
    media.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    media.onstop = () => {
      recorder.current = null;
      if (chunks.length === 0) {
        setState({ is: "looking" });
        return;
      }
      /* «video/webm;codecs=vp9,opus»: the server is told what it is, not how it was made. */
      const type = (media.mimeType === "" ? "video/webm" : media.mimeType).split(";")[0]!;
      const blob = new Blob(chunks, { type });
      const file = new File([blob], captureName(words.video, new Date(), type), { type });
      setState({ is: "taken", shot: { file, url: URL.createObjectURL(blob), video: true } });
    };
    media.start();
    setElapsed(0);
    setState({ is: "recording" });
  }

  const recording = state.is === "recording";
  useEffect(() => {
    if (!recording) return;
    const from = Date.now();
    const timer = setInterval(() => {
      const seconds = (Date.now() - from) / 1000;
      setElapsed(seconds);
      if (seconds >= maxSeconds) stop();
    }, 250);
    return () => clearInterval(timer);
  }, [recording, maxSeconds, stop]);

  function use() {
    if (state.is !== "taken") return;
    onCapture(state.shot.file);
    /* Ready for the next one: whoever takes a single photo closes this. */
    setState({ is: "looking" });
  }

  if (camera.is === "failed") {
    return (
      <div data-ui="camera" className="flex min-w-0 flex-col gap-2">
        <Failed
          heading={words.unavailable}
          sentence={words[camera.why]}
          action={
            <>
              <Button ref={primary} role="secondary" onClick={again}>
                {words.again}
              </Button>
              <Button role="ghost" onClick={onClose}>
                {words.close}
              </Button>
            </>
          }
        />
      </div>
    );
  }

  const taken = state.is === "taken" ? state.shot : null;
  return (
    <div
      role="group"
      aria-label={words.label}
      data-ui="camera"
      data-state={state.is === "looking" ? camera.is : state.is}
      className="flex w-full min-w-0 flex-col gap-2"
    >
      <div className="relative w-full overflow-clip rounded-control bg-scrim/95">
        {/* It stays under what was taken: taking it again finds the camera ready. */}
        <video
          ref={video}
          muted
          playsInline
          aria-label={words.live}
          className={`aspect-video w-full object-contain ${camera.is === "live" && camera.mirrored ? "-scale-x-100" : ""} ${taken === null ? "" : "invisible"}`}
        />
        {taken === null ? null : taken.video ? (
          <video
            src={taken.url}
            controls
            playsInline
            aria-label={words.review}
            className="absolute inset-0 size-full object-contain"
          />
        ) : (
          <img
            src={taken.url}
            alt={words.review}
            className="absolute inset-0 size-full object-contain"
          />
        )}
        {camera.is === "starting" ? (
          <p
            role="status"
            className="absolute inset-0 flex items-center justify-center px-4 text-center text-body text-chrome-ink"
          >
            {words.starting}
          </p>
        ) : null}
        {recording ? (
          <p className="absolute top-2 left-2 flex items-center gap-1.5 rounded-pill bg-scrim/70 px-2 py-0.5 text-micro font-medium text-chrome-ink tabular-nums">
            <span
              aria-hidden
              className="size-2 rounded-pill bg-bad motion-safe:animate-pulse"
            />
            {fillCopy(words.recording, {
              time: clockOf(elapsed),
              limit: clockOf(maxSeconds),
            })}
          </p>
        ) : null}
      </div>
      {camera.is === "live" && camera.silent ? (
        <p role="status" className="text-meta text-warn">
          {words.silent}
        </p>
      ) : null}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {taken !== null ? (
          <>
            <Button ref={primary} role="primary" onClick={use}>
              {taken.video ? words.useVideo : words.usePhoto}
            </Button>
            <Button role="secondary" onClick={() => setState({ is: "looking" })}>
              {words.retake}
            </Button>
          </>
        ) : recording ? (
          <Button ref={primary} role="primary" icon={Square} onClick={stop}>
            {words.stop}
          </Button>
        ) : (
          <Button
            ref={primary}
            role="primary"
            icon={taking === "photo" ? Camera : Circle}
            /* `held`: it is where the cursor waits while the camera opens. */
            held={camera.is !== "live"}
            onClick={taking === "photo" ? take : record}
          >
            {taking === "photo" ? words.take : words.record}
          </Button>
        )}
        {mode === "both" && taken === null && !recording ? (
          <SegmentedControl
            aria-label={words.mode}
            value={taking}
            onChange={(next) => setTaking(next as "photo" | "video")}
            options={[
              { value: "photo", label: words.photo },
              { value: "video", label: words.video },
            ]}
          />
        ) : null}
        {turn !== undefined && taken === null && !recording ? (
          <IconButton icon={SwitchCamera} label={words.switch} onClick={turn} />
        ) : null}
        <span className="ml-auto">
          <IconButton icon={X} label={words.close} onClick={onClose} />
        </span>
      </div>
    </div>
  );
}

/** «0:07»: what is left is worked out by whoever looks at it. */
function clockOf(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
