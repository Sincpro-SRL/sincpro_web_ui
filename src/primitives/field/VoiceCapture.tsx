"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { clockOf } from "@sincpro/web-ui/primitives/field/captureName";
import {
  useSoundLevels,
  useVoiceRecording,
} from "@sincpro/web-ui/primitives/field/voiceRecording";
import { Failed } from "@sincpro/web-ui/primitives/notice/Notice";
import { Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/* ==================================================================== *
 *  VOICE CAPTURE — what somebody says here, that becomes a file.
 *
 *  Context: the technician beside the pump, the driver at the client's door, whoever closes a
 *  visit with both hands busy: what happened takes a minute to say and ten to type, so it was
 *  sent by chat and the record never had it. It is the sibling of `CameraCapture`, and as there
 *  what was recorded is heard before it is kept.
 *
 *  ── Opening it IS recording ─────────────────────────────────────────
 *
 *  A camera is looked through first; a voice is not. So one press records and the next one stops,
 *  and the time and its limit are beside the button.
 *
 *  ── It says when it hears nothing ───────────────────────────────────
 *
 *  Five minutes recorded with the microphone of another device, or a muted one, is five minutes
 *  said again. The bars move with the voice, and after three seconds of silence it is said.
 * ==================================================================== */

export type VoiceCaptureProps = {
  /** What was recorded and accepted, named with its date. */
  onCapture: (file: File) => void;
  onClose: () => void;
  /** It stops by itself after this many seconds, and keeps what was said. Five minutes by
   *  default. */
  maxSeconds?: number;
  /** It was opened with a press: the cursor goes to «Detener», as in any window. */
  autoFocus?: boolean;
};

/** Three seconds of the last levels, and what is still a silent room. */
const QUIET = { levels: 30, under: 0.01 };

export function VoiceCapture({
  onCapture,
  onClose,
  maxSeconds = 300,
  autoFocus = false,
}: VoiceCaptureProps) {
  const copy = useUiCopy();
  const words = copy.microphone;
  const [taken, setTaken] = useState<{ file: File; url: string } | null>(null);
  const { state, elapsed, start, stop } = useVoiceRecording({
    name: words.voice,
    maxSeconds,
    onRecorded: ({ file }) => setTaken({ file, url: URL.createObjectURL(file) }),
  });
  const levels = useSoundLevels(state.is === "recording" ? state.stream : null);
  const isQuiet =
    levels.length >= QUIET.levels &&
    levels.slice(-QUIET.levels).every((level) => level < QUIET.under);

  useEffect(() => void start(), [start]);

  /* What was recorded lives as long as it is listened to. */
  const url = taken?.url;
  useEffect(() => (url === undefined ? undefined : () => URL.revokeObjectURL(url)), [url]);

  /* Each step takes the button of the one before with it: the cursor goes to the next one's. */
  const primary = useRef<HTMLButtonElement>(null);
  const step = taken !== null ? "taken" : state.is === "failed" ? "failed" : "recording";
  const before = useRef<string | null>(autoFocus ? "" : null);
  useEffect(() => {
    if (before.current !== null && before.current !== step)
      primary.current?.focus({ preventScroll: true });
    before.current = step;
  }, [step]);

  const again = () => {
    setTaken(null);
    void start();
  };

  if (step === "failed" && state.is === "failed")
    return (
      <div data-ui="microphone" className="min-w-0">
        <Failed
          heading={words.unavailable}
          sentence={words[state.why]}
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

  return (
    <div
      role="group"
      aria-label={words.label}
      data-ui="microphone"
      data-state={taken === null ? state.is : "taken"}
      className="flex w-full min-w-0 flex-col gap-2 rounded-box border border-line bg-surface p-3"
    >
      {taken === null ? (
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className={`size-2 shrink-0 rounded-pill ${state.is === "recording" ? "bg-bad motion-safe:animate-pulse" : "bg-line-strong"}`}
          />
          <span
            aria-hidden
            className="flex h-(--size-control-md) min-w-0 flex-1 items-center justify-end gap-0.5 overflow-clip"
          >
            {levels.map((level, at) => (
              <span
                key={at}
                className="w-1 shrink-0 rounded-pill bg-primary"
                /* What is said quietly is seen too: the ear is not a straight line either. */
                style={{ height: `${Math.max(8, Math.round(Math.sqrt(level) * 100))}%` }}
              />
            ))}
          </span>
          <span className="shrink-0 text-meta font-medium text-ink tabular-nums">
            {state.is === "recording"
              ? fillCopy(words.recording, {
                  time: clockOf(elapsed),
                  limit: clockOf(maxSeconds),
                })
              : null}
          </span>
        </div>
      ) : (
        <audio src={taken.url} controls aria-label={words.review} className="w-full" />
      )}
      <p role="status" className={isQuiet ? "text-meta text-warn" : "text-meta text-muted"}>
        {taken !== null
          ? null
          : isQuiet
            ? words.quiet
            : state.is === "asking"
              ? words.starting
              : null}
      </p>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {taken === null ? (
          <Button
            ref={primary}
            role="primary"
            icon={Square}
            /* `held`: it is where the cursor waits while the browser asks for permission. */
            held={state.is !== "recording"}
            onClick={stop}
          >
            {words.stop}
          </Button>
        ) : (
          <>
            <Button ref={primary} role="primary" onClick={() => onCapture(taken.file)}>
              {words.use}
            </Button>
            <Button role="secondary" onClick={again}>
              {words.retake}
            </Button>
          </>
        )}
        <span className="ml-auto">
          <IconButton icon={X} label={words.close} onClick={onClose} />
        </span>
      </div>
    </div>
  );
}
