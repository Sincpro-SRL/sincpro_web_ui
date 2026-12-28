"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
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
 *  picture: two boxes of the same product are two passes of the hand. Each code is remembered on
 *  its own: a box shows the product's and the lot's, and they take turns. It left when somebody
 *  looked and it was not there: by the clock alone, a phone that stopped for a second counted the
 *  box in front of it twice.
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
  /** The application's own reader, in place of the browser's — which Safari and Firefox do not
   *  have: without one, there the code is typed and the camera is not opened. */
  reader?: CodeReader;
  facing?: CameraFacing;
  /** The short sound of each code. */
  sound?: boolean;
};

/** Between two looks at the picture: faster only warms the phone. */
const LOOK_EVERY = 120;
/** Without it in the picture this long, and in this many looks, the same code is another box. */
const GONE_AFTER = 900;
const GONE_LOOKS = 3;

/** The camera reading codes, one after another: a shelf's count, a truck's reception. */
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
  /* `answer: null` is one that has not come yet: neither right nor wrong. */
  const [said, setSaid] = useState<{ code: string; answer: ScanAnswer | null } | null>(null);
  const [aiming, setAiming] = useState(false);
  const readable = useReader(reader);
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
        if (turn.current === mine) setSaid({ code, answer: answer ?? { text: code } });
      };
      const fail = () => say({ text: words.failed, ok: false });
      try {
        const answer = latest.current(code);
        if (answer instanceof Promise) {
          setSaid({ code, answer: null });
          answer.then(say, fail);
        } else say(answer);
      } catch {
        fail();
      }
    },
    [sound, words],
  );
  const takeTyped = () => {
    const code = text.trim();
    if (code === "") return;
    take(code);
    setText("");
  };
  useScanner(take);

  const answer = said?.answer ?? null;
  const wrong = answer?.ok === false;
  const Mark = wrong ? CircleAlert : CircleCheck;
  const films = canCapture && readable !== null && readable !== undefined;
  return (
    <div
      role="group"
      aria-label={words.label}
      data-ui="code-scanner"
      className="flex w-full min-w-0 flex-col gap-2"
    >
      {films ? (
        <CodeCamera
          onCode={take}
          reader={readable}
          facing={facing}
          onClose={onClose}
          onAiming={setAiming}
        />
      ) : null}
      <p
        role="status"
        className={`flex min-h-(--size-control-md) min-w-0 items-center gap-2 rounded-control px-3 py-1.5 text-body ${
          answer === null
            ? "text-muted"
            : wrong
              ? "bg-bad/10 font-medium text-bad"
              : "bg-good/10 font-medium text-good"
        }`}
      >
        {said === null ? (
          films && aiming ? (
            words.aim
          ) : canCapture && readable === null ? (
            words.unsupported
          ) : (
            words.type
          )
        ) : answer === null ? (
          fillCopy(words.looking, { code: said.code })
        ) : (
          <>
            <Mark aria-hidden className="size-(--size-icon-lg) shrink-0" strokeWidth={2} />
            <span className="min-w-0 flex-1">{answer.text}</span>
            {answer.text === said.code ? null : (
              <span className="font-mono text-micro text-muted">{said.code}</span>
            )}
          </>
        )}
      </p>
      {/* A group and not a form: it is written inside a record's form, and Enter here is the
          code's and not the record's. */}
      <div
        role="group"
        aria-label={words.typed}
        className="flex min-w-0 items-end gap-2"
        onKeyDown={(event) => {
          const typing = (event.target as HTMLElement).tagName === "INPUT";
          if (event.key !== "Enter" || !typing || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          takeTyped();
        }}
      >
        <span className="min-w-0 flex-1">
          <Field label={words.typed}>
            <TextInput value={text} onChange={setText} />
          </Field>
        </span>
        <Button onClick={takeTyped} disabled={text.trim() === ""}>
          {words.add}
        </Button>
        {films || onClose === undefined ? null : (
          <IconButton icon={X} label={copy.camera.close} onClick={onClose} />
        )}
      </div>
    </div>
  );
}

/** Who reads the codes: the application's, else the browser's; `null` when nobody can and
 *  `undefined` until the browser says. Asked before the camera is: it is not opened —nor
 *  permission asked for— to say afterwards that it was for nothing. */
function useReader(brought: CodeReader | undefined): CodeReader | null | undefined {
  const [own, setOwn] = useState<CodeReader | null>();
  const asks = brought === undefined;
  useEffect(() => {
    if (!asks) return;
    let left = false;
    void browserCodeReader().then((found) => {
      if (!left) setOwn(() => found);
    });
    return () => {
      left = true;
    };
  }, [asks]);
  return brought ?? own;
}

function CodeCamera({
  onCode,
  reader,
  facing,
  onClose,
  onAiming,
}: {
  onCode: (code: string) => void;
  reader: CodeReader;
  facing: CameraFacing;
  onClose: (() => void) | undefined;
  /** Whether there is a picture to put the code in. */
  onAiming: (aiming: boolean) => void;
}) {
  const words = useUiCopy().camera;
  const video = useRef<HTMLVideoElement>(null);
  const { state, turn, again } = useCameraStream(video, { facing });
  const live = state.is === "live";
  useCodes(video, live, reader, onCode);
  useEffect(() => {
    onAiming(live);
    return () => onAiming(false);
  }, [live, onAiming]);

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
      {live ? null : (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-scrim/70 px-4 text-center text-body text-chrome-ink"
        >
          {words.starting}
        </p>
      )}
      <span className="absolute top-2 right-2 flex gap-1 rounded-control bg-surface/90">
        {turn === undefined ? null : (
          <IconButton icon={SwitchCamera} label={words.switch} onClick={turn} />
        )}
        {onClose === undefined ? null : (
          <IconButton icon={X} label={words.close} onClick={onClose} />
        )}
      </span>
    </div>
  );
}

/** Looks at the picture while the camera is on. */
function useCodes(
  video: RefObject<HTMLVideoElement | null>,
  live: boolean,
  reader: CodeReader,
  onCode: (code: string) => void,
): void {
  /* Written in line they are other functions on every render, and looking again from the start
     would count the box that is in front one more time. */
  const latest = useRef({ reader, onCode });
  useEffect(() => {
    latest.current = { reader, onCode };
  });
  /** When each code was last in the picture, and the looks without it since. */
  const seen = useRef(new Map<string, { at: number; without: number }>());
  useEffect(() => {
    if (!live) return;
    let left = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      const frame = video.current;
      /* A frame it could not read is not a failure: the next one comes in a moment. */
      const code =
        frame === null ? null : await latest.current.reader(frame).catch(() => null);
      if (left) return;
      const now = Date.now();
      for (const [one, last] of seen.current) {
        if (last.without >= GONE_LOOKS && now - last.at > GONE_AFTER)
          seen.current.delete(one);
        else last.without += 1;
      }
      if (code !== null && code !== "") {
        const another = !seen.current.has(code);
        seen.current.set(code, { at: now, without: 0 });
        if (another) latest.current.onCode(code);
      }
      timer = setTimeout(() => void look(), LOOK_EVERY);
    };
    void look();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [video, live]);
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
