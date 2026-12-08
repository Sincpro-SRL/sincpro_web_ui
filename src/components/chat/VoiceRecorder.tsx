"use client";

import { formatClock, peaksOf } from "@sincpro/web-ui/components/chat/blocks";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Mic, Square, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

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

const subscribe = () => () => {};
const canRecord = () =>
  typeof window !== "undefined" &&
  typeof window.MediaRecorder !== "undefined" &&
  navigator.mediaDevices?.getUserMedia !== undefined;

/** Whether this browser can record — false on the server and before hydration. */
export function useCanRecord(): boolean {
  return useSyncExternalStore(subscribe, canRecord, () => false);
}

async function waveformOf(blob: Blob): Promise<number[]> {
  try {
    const Context =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

export function VoiceRecorder({
  onRecorded,
  disabled = false,
}: {
  onRecorded: (voice: VoiceDraft) => void;
  disabled?: boolean;
}) {
  const copy = useUiCopy();
  const able = useCanRecord();
  const [state, setState] = useState<"idle" | "asking" | "recording" | "denied">("idle");
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const keep = useRef(false);
  const started = useRef(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  /* Gone while the browser still asks for the microphone: the answer, when it comes, finds
     nobody — and must not start a recording nobody can stop. */
  const alive = useRef(true);

  /* Leaving the screen while recording: the microphone is let go. */
  useEffect(() => {
    /* Set again on mount: Strict Mode mounts twice, and the first cleanup ran already. */
    alive.current = true;
    return () => {
      alive.current = false;
      if (ticker.current !== null) clearInterval(ticker.current);
      const active = recorder.current;
      if (active !== null && active.state !== "inactive") {
        keep.current = false;
        active.stop();
      }
    };
  }, []);

  if (!able) return null;

  async function start() {
    setState("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (alive.current) setState("denied");
      return;
    }
    if (!alive.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const chunks: Blob[] = [];
    const media = new MediaRecorder(stream);
    recorder.current = media;
    media.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    media.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (ticker.current !== null) clearInterval(ticker.current);
      ticker.current = null;
      recorder.current = null;
      const seconds = (Date.now() - started.current) / 1000;
      setState("idle");
      setElapsed(0);
      if (!keep.current || chunks.length === 0) return;
      const type = media.mimeType === "" ? "audio/webm" : media.mimeType;
      const blob = new Blob(chunks, { type });
      const extension = type.includes("ogg") ? "ogg" : type.includes("mp4") ? "m4a" : "webm";
      const file = new File([blob], `${copy.chat.voiceNote}.${extension}`, { type });
      void waveformOf(blob).then((peaks) =>
        onRecorded({ file, url: URL.createObjectURL(blob), duration: seconds, peaks }),
      );
    };
    keep.current = false;
    started.current = Date.now();
    media.start();
    setState("recording");
    ticker.current = setInterval(
      () => setElapsed((Date.now() - started.current) / 1000),
      250,
    );
  }

  function stop(save: boolean) {
    keep.current = save;
    recorder.current?.stop();
  }

  if (state === "recording") {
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
        <IconButton icon={X} label={copy.chat.cancelRecording} onClick={() => stop(false)} />
        <Button role="secondary" size="sm" icon={Square} onClick={() => stop(true)}>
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
        busy={state === "asking"}
        onClick={() => void start()}
      />
      {state === "denied" ? (
        <span role="alert" className="text-micro text-bad">
          {copy.chat.micDenied}
        </span>
      ) : null}
    </span>
  );
}
