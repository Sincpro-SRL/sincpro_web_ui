"use client";

import { formatClock, peaksOf } from "@sincpro/web-ui/components/chat/blocks";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import {
  useCanRecord,
  useVoiceRecording,
} from "@sincpro/web-ui/primitives/field/voiceRecording";
import { Mic, Square, X } from "lucide-react";

/* ==================================================================== *
 *  THE RECORDER — a voice note, from the composer.
 *
 *  Context: press the microphone, speak, press stop: the note goes into the
 *  draft, where it is heard before it is sent and can be thrown away. While it
 *  records the composer says so — a dot, «Grabando 0:07» — and offers to discard
 *  or to keep. A refused microphone is said in a sentence that says what to do,
 *  never a silent button that does nothing.
 *
 *  ── Only where the browser can ──────────────────────────────────────
 *
 *  `MediaRecorder` and the microphone are a browser's. On the server, and in a
 *  browser without them, the button is not drawn — read after hydration, so the
 *  server's HTML and the first client render agree.
 *
 *  ── The waveform is computed once ───────────────────────────────────
 *
 *  When the recording stops it is decoded once and cut into 48 bars (`peaksOf`);
 *  the note carries them, so whoever hears it later does not decode it again.
 * ==================================================================== */

/** A recorded note waiting in the draft. */
export type VoiceDraft = {
  file: File;
  /** An object URL of the file, to hear it before sending. */
  url: string;
  /** Seconds. */
  duration: number;
  peaks: readonly number[];
};

async function waveformOf(blob: Blob): Promise<number[]> {
  try {
    const Context =
      window.AudioContext ??
      (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Context === undefined) return [];
    const context = new Context();
    try {
      const decoded = await context.decodeAudioData(await blob.arrayBuffer());
      return peaksOf(decoded.getChannelData(0));
    } finally {
      /* Closed on a failure too: a browser allows few contexts, and each failed decode kept
         one open. */
      void context.close();
    }
  } catch {
    /* A codec the browser records but cannot decode: the note keeps even bars. */
    return [];
  }
}

/** The microphone of a composer: press, speak, stop, and the note joins the draft. */
export function VoiceRecorder({
  onRecorded,
  disabled = false,
}: {
  onRecorded: (voice: VoiceDraft) => void;
  disabled?: boolean;
}) {
  const copy = useUiCopy();
  const able = useCanRecord();
  const { state, elapsed, start, stop, discard } = useVoiceRecording({
    name: copy.chat.voiceNote,
    onRecorded: ({ file, seconds }) =>
      void waveformOf(file).then((peaks) =>
        onRecorded({ file, url: URL.createObjectURL(file), duration: seconds, peaks }),
      ),
  });

  if (!able) return null;

  if (state.is === "recording") {
    return (
      <div
        data-ui="chat.recorder"
        role="status"
        className="flex min-w-0 items-center gap-2 rounded-control bg-bad/8 py-0.5 pr-0.5 pl-2.5"
      >
        <span
          className="size-2 shrink-0 rounded-pill bg-bad motion-safe:animate-pulse"
          aria-hidden
        />
        <span className="text-micro font-medium text-ink tabular-nums">
          {fillCopy(copy.chat.recording, { time: formatClock(elapsed) })}
        </span>
        <IconButton icon={X} label={copy.chat.cancelRecording} onClick={discard} />
        <Button role="secondary" size="sm" icon={Square} onClick={stop}>
          {copy.chat.stopRecording}
        </Button>
      </div>
    );
  }

  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <IconButton
        icon={Mic}
        label={copy.chat.record}
        disabled={disabled}
        busy={state.is === "asking"}
        onClick={() => void start()}
      />
      {state.is === "failed" ? (
        <span role="alert" className="text-micro text-bad">
          {copy.chat.micDenied}
        </span>
      ) : null}
    </span>
  );
}
