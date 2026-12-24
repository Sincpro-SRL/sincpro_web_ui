"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useScanner } from "@sincpro/web-ui/foundations/scan";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { useCanCapture } from "@sincpro/web-ui/primitives/field/camera";
import {
  type CameraFacing,
  useCameraStream,
} from "@sincpro/web-ui/primitives/field/cameraStream";
import {
  browserCodeReader,
  type CodeReader,
} from "@sincpro/web-ui/primitives/field/codeReader";
import { Field, TextInput } from "@sincpro/web-ui/primitives/field/Field";
import { Failed } from "@sincpro/web-ui/primitives/notice/Notice";
import { CircleAlert, CircleCheck, SwitchCamera, X } from "lucide-react";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

/* ==================================================================== *
 *  CODE SCANNER — reading codes with the camera.
 *
 *  Context: the count of a shelf, the reception of a truck, a till without a scanner. A phone's
 *  own camera app reads a code and opens a page; here the code goes to the screen that is
 *  asking, one after another, without touching anything between two of them.
 *
 *  ── What it was, said at once ───────────────────────────────────────
 *
 *  Whoever scans looks at the box and not at the phone. `onScan` answers what the code was
 *  —«Cemento gris · 3 de 10», «No está en este pedido»— and it is said with a mark, a short
 *  sound and a vibration: one for right, another for wrong.
 *
 *  ── The same code twice ─────────────────────────────────────────────
 *
 *  A code in front of the camera is read ten times a second. It counts once until it leaves the
 *  picture: two boxes of the same product are two passes of the hand.
 *
 *  ── It can always be typed ──────────────────────────────────────────
 *
 *  A torn label, a browser that reads no codes, a camera refused: the code is under the bars, and
 *  the box to write it is always there. A scanner that types is heard too (`useScanner`).
 * ==================================================================== */

/** What the code was. `ok: false` is one that does not belong here. */
export type ScanAnswer = { text: string; ok?: boolean };

export type CodeScannerProps = {
  /** A code was read or typed. What it answers is what the person sees, now or when it comes. */
  onScan: (code: string) => ScanAnswer | void | Promise<ScanAnswer | void>;
  /** Without it there is no × — a screen that is only this. */
  onClose?: () => void;
  /** A reader for the browsers that have none; the browser's own goes first. */
  reader?: CodeReader;
  facing?: CameraFacing;
  /** The short sound of each code. */
  sound?: boolean;
};

/** Between two looks at the picture: faster only warms the phone. */
const LOOK_EVERY = 120;
/** Without it in the picture this long, the same code is another box. */
const GONE_AFTER = 900;

export function CodeScanner({
  onScan,
  onClose,
  reader,
  facing = "environment",
  sound = true,
}: CodeScannerProps) {
  const copy = useUiCopy();
  const words = copy.scan;
  const canCapture = useCanCapture();
  const [text, setText] = useState("");
  const [said, setSaid] = useState<{ code: string; answer: ScanAnswer | null } | null>(null);
  const turn = useRef(0);

  const latest = useRef(onScan);
  useEffect(() => {
    latest.current = onScan;
  });
  const take = useCallback(
    (code: string) => {
      const mine = (turn.current += 1);
      const say = (answer: ScanAnswer | void) => {
        if (sound) beep(answer?.ok !== false);
        /* The answer of the code before, arriving late, is not this one's. */
        if (turn.current === mine) setSaid({ code, answer: answer ?? null });
      };
      setSaid({ code, answer: null });
      const answer = latest.current(code);
      if (answer instanceof Promise) {
        answer.then(say, () => say({ text: copy.scan.failed, ok: false }));
      } else say(answer);
    },
    [sound, copy],
  );
  useScanner(take);

  const wrong = said?.answer?.ok === false;
  const Mark = wrong ? CircleAlert : CircleCheck;
  return (
    <div
      role="group"
      aria-label={words.label}
      data-ui="code-scanner"
      className="flex w-full min-w-0 flex-col gap-2"
    >
      {canCapture ? (
        <CodeCamera onCode={take} reader={reader} facing={facing} onClose={onClose} />
      ) : null}
      <p
        role="status"
        className={`flex min-h-(--size-control-md) min-w-0 items-center gap-2 rounded-control px-3 py-1.5 text-body ${
          said === null
            ? "text-muted"
            : wrong
              ? "bg-bad/10 font-medium text-bad"
              : "bg-good/10 font-medium text-good"
        }`}
      >
        {said === null ? (
          canCapture ? (
            words.aim
          ) : (
            words.type
          )
        ) : (
          <>
            <Mark aria-hidden className="size-(--size-icon-lg) shrink-0" strokeWidth={2} />
            <span className="min-w-0 flex-1">{said.answer?.text ?? said.code}</span>
            {said.answer === null ? null : (
              <span className="font-mono text-micro text-muted">{said.code}</span>
            )}
          </>
        )}
      </p>
      <form
        className="flex min-w-0 items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const code = text.trim();
          if (code === "") return;
          take(code);
          setText("");
        }}
      >
        <span className="min-w-0 flex-1">
          <Field label={words.typed}>
            <TextInput value={text} onChange={setText} />
          </Field>
        </span>
        <Button type="submit" disabled={text.trim() === ""}>
          {words.add}
        </Button>
        {canCapture || onClose === undefined ? null : (
          <IconButton icon={X} label={copy.camera.close} onClick={onClose} />
        )}
      </form>
    </div>
  );
}

function CodeCamera({
  onCode,
  reader: brought,
  facing: firstFacing,
  onClose,
}: {
  onCode: (code: string) => void;
  reader: CodeReader | undefined;
  facing: CameraFacing;
  onClose: (() => void) | undefined;
}) {
  const copy = useUiCopy();
  const words = copy.camera;
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState(firstFacing);
  const { state, several, again } = useCameraStream(video, { facing });
  const reads = useCodes(video, state.is === "live", brought, onCode);

  if (state.is === "failed") {
    return (
      <Failed
        heading={words.unavailable}
        sentence={words[state.why]}
        action={
          <>
            <Button role="secondary" onClick={again}>
              {words.again}
            </Button>
            {onClose === undefined ? null : (
              <Button role="ghost" onClick={onClose}>
                {words.close}
              </Button>
            )}
          </>
        }
      />
    );
  }
  return (
    <div className="relative w-full overflow-clip rounded-control bg-scrim/95">
      <video
        ref={video}
        muted
        playsInline
        aria-label={words.live}
        className="aspect-video w-full object-cover"
      />
      {/* Where to put it: a code read off-centre is read too, and the hand looks for a place. */}
      <span
        aria-hidden
        className="absolute inset-x-1/6 inset-y-1/4 rounded-box border-2 border-chrome-ink/80"
      />
      {state.is === "starting" || !reads ? (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-scrim/70 px-4 text-center text-body text-chrome-ink"
        >
          {state.is === "starting" ? words.starting : copy.scan.unsupported}
        </p>
      ) : null}
      <span className="absolute top-2 right-2 flex gap-1 rounded-control bg-surface/90">
        {several ? (
          <IconButton
            icon={SwitchCamera}
            label={words.switch}
            onClick={() => setFacing((now) => (now === "user" ? "environment" : "user"))}
          />
        ) : null}
        {onClose === undefined ? null : (
          <IconButton icon={X} label={words.close} onClick={onClose} />
        )}
      </span>
    </div>
  );
}

/** Looks at the picture while the camera is on; `false` when nothing here can read a code. */
function useCodes(
  video: RefObject<HTMLVideoElement | null>,
  live: boolean,
  brought: CodeReader | undefined,
  onCode: (code: string) => void,
): boolean {
  const [reads, setReads] = useState(true);
  /* Written in line it is another function on every render, and looking again from the start
     would count the box that is in front one more time. */
  const latest = useRef(brought);
  useEffect(() => {
    latest.current = brought;
  });
  useEffect(() => {
    if (!live) return;
    let left = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = { code: "", at: 0 };
    void (async () => {
      const read = (await browserCodeReader()) ?? latest.current ?? null;
      if (left) return;
      setReads(read !== null);
      if (read === null) return;
      const look = async () => {
        const frame = video.current;
        /* A frame it could not read is not a failure: the next one comes in a moment. */
        const code = frame === null ? null : await read(frame).catch(() => null);
        if (left) return;
        const now = Date.now();
        if (code !== null && code !== "") {
          const another = code !== last.code || now - last.at > GONE_AFTER;
          last = { code, at: now };
          if (another) onCode(code);
        }
        timer = setTimeout(() => void look(), LOOK_EVERY);
      };
      await look();
    })();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [video, live, onCode]);
  return reads;
}

/** High and short for right, low and long for wrong: told apart without looking. */
function beep(ok: boolean) {
  navigator.vibrate?.(ok ? 60 : [120, 60, 120]);
  if (typeof AudioContext === "undefined") return;
  const context = new AudioContext();
  const tone = context.createOscillator();
  const volume = context.createGain();
  const seconds = ok ? 0.09 : 0.3;
  tone.frequency.value = ok ? 1400 : 280;
  volume.gain.value = 0.12;
  tone.connect(volume).connect(context.destination);
  tone.start();
  tone.stop(context.currentTime + seconds);
  tone.onended = () => void context.close();
}
