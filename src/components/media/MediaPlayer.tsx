"use client";

import { attachmentKind } from "@sincpro/web-ui/components/attachments/files";
import { formatClock } from "@sincpro/web-ui/components/chat/blocks";
import { announcePlaying, useOnePlaying } from "@sincpro/web-ui/components/media/onePlaying";
import { indexAt, type TranscriptLine } from "@sincpro/web-ui/components/media/transcript";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { SegmentedControl } from "@sincpro/web-ui/primitives/choice/SegmentedControl";
import { TextInput } from "@sincpro/web-ui/primitives/field/Field";
import { BookmarkPlus, RotateCcw, RotateCw, Sparkles, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { useFocusVisible } from "react-aria";

/* ==================================================================== *
 *  MEDIA PLAYER — a recording a team works on: the call with a customer, the video of an
 *  inspection, the training everybody must see.
 *
 *      ┌──────────────────────────────┐  MOMENTOS
 *      │                              │   0:42  Pide el descuento          Ana
 *      │            ▶                 │   3:10  Acepta la entrega          Luis
 *      │                              │  TRANSCRIPCIÓN
 *      └──────────────────────────────┘   0:40  Ana: ¿Y si llevo veinte?
 *       ↺10  ↻10   1× 1,25× 1,5× 2×       0:46  Luis: Ahí te puedo hacer…
 *       [ Anotar en 0:42 ]
 *
 *  Context: `FilePreview` plays a recording, and that is all a browser does with it. What a team
 *  does with half an hour of a call is go back to the minute where the price was agreed: it
 *  needs that minute NAMED, a way to jump to it, and the words. Without them somebody wrote
 *  «ver min 12:40» in a note, and the next person dragged the bar to look for it.
 *
 *  ── The player is the browser's ─────────────────────────────────────
 *
 *  `<video>` and `<audio>` with their own controls: they work with the keyboard and a screen
 *  reader in every engine, they know full screen, captions, picture in picture and the phone's
 *  lock screen. This draws what goes AROUND it: ten seconds back, the speed, the moments and the
 *  transcript.
 *
 *  ── A moment is written where it happens ────────────────────────────
 *
 *  «Anotar en 0:42» stops the recording and asks for the words, with the minute already taken;
 *  saved, it goes on from where it was. The application stores it (`onAddMoment`) and answers by
 *  putting it in `moments`: what a person sees is what the server has. When it fails, what was
 *  written stays, and it is said.
 *
 *  ── The transcript follows, until somebody reads it ─────────────────
 *
 *  The line being said is marked and kept in view. Not while the pointer or the focus is on it: a
 *  text that moves by itself while it is read is a text that cannot be read. The TIME is the
 *  button and the sentence is text, so a phrase can be selected and copied.
 *
 *  A `.vtt` or an `.srt` becomes these lines with `transcriptOf`.
 * ==================================================================== */

/** A minute of the recording somebody named. */
export type MediaMoment = {
  id: string;
  /** Seconds from the start. */
  at: number;
  label: string;
  /** Who marked it. */
  by?: string;
};

/** Subtitles, drawn by the browser over the video (`.vtt`). */
export type MediaCaption = {
  src: string;
  /** «es», «en» — BCP 47. */
  language: string;
  /** How the browser's menu names it: «Español». */
  label: string;
  /** Shown from the start. */
  shown?: boolean;
};

export type MediaPlayerProps = {
  src: string;
  /** What it is, said: «Llamada con Ferretería Sur». */
  name: string;
  /** By default read from `type`, else from the file's name — in `name`, else in `src`. */
  kind?: "video" | "audio";
  /** The MIME type, when the server knows it. */
  type?: string;
  /** The still of a video, before it plays. */
  poster?: string;
  captions?: readonly MediaCaption[];
  moments?: readonly MediaMoment[];
  /** Present = «Anotar en 0:42». The application stores it; a rejected promise keeps what was
   *  written and says it was not saved. */
  onAddMoment?: (moment: { at: number; label: string }) => void | Promise<unknown>;
  /** Present = each moment can be taken away. A rejected promise leaves it and says so. */
  onRemoveMoment?: (moment: MediaMoment) => void | Promise<unknown>;
  transcript?: readonly TranscriptLine[];
  /** An assistant's transcript is marked as such, with icon and word (PRINCIPLES §10). */
  transcriptBy?: "assistant" | "person";
  /** Where it starts, in seconds: a link to «minute 12:40» of a call. */
  startAt?: number;
  /** Told as it plays, about four times a second — for a screen that follows it too. */
  onTimeChange?: (seconds: number) => void;
  /** Under the player: what the application adds. */
  children?: ReactNode;
};

const SPEEDS = [1, 1.25, 1.5, 2] as const;
const SKIP_SECONDS = 10;

/** A recording a team works on: its moments, its notes and its text, each one press away from
 *  the second it was said. */
export function MediaPlayer({
  src,
  name,
  kind: givenKind,
  type,
  poster,
  captions = [],
  moments = [],
  onAddMoment,
  onRemoveMoment,
  transcript = [],
  transcriptBy,
  startAt = 0,
  onTimeChange,
  children,
}: MediaPlayerProps) {
  const copy = useUiCopy();
  const media = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState(startAt);
  const [speed, setSpeed] = useState(1);
  const kind =
    givenKind ??
    [attachmentKind(name, type), attachmentKind(src)].find(
      (one) => one === "audio" || one === "video",
    ) ??
    "video";
  useOnePlaying(media);

  const inOrder = useMemo(
    () => [...moments].sort((one, other) => one.at - other.at),
    [moments],
  );
  const beside = inOrder.length > 0 || transcript.length > 0;

  function seek(seconds: number) {
    const element = media.current;
    if (element === null) return;
    const end = Number.isFinite(element.duration) ? element.duration : seconds;
    const to = Math.max(0, Math.min(end, seconds));
    element.currentTime = to;
    setCurrent(to);
  }

  /* A minute that was pressed is a minute to hear: it plays from there. */
  function playFrom(seconds: number) {
    seek(seconds);
    void media.current?.play().catch(() => undefined);
  }

  /* One that arrived before React was listening (a page drawn on the server) will not say again
     that it knows its length. */
  const begin = useRef(() => {});
  useEffect(() => {
    begin.current = () => {
      if (startAt > 0) seek(startAt);
    };
  });
  useEffect(() => {
    if ((media.current?.readyState ?? 0) >= HTMLMediaElement.HAVE_METADATA) begin.current();
  }, [src]);

  const shared = {
    src,
    controls: true,
    /* The length and the first frame, not the whole file, until the person presses play. */
    preload: "metadata",
    "aria-label": name,
    onPlay: () => {
      const element = media.current;
      if (element === null) return;
      element.playbackRate = speed;
      announcePlaying(element);
    },
    onLoadedMetadata: () => {
      const element = media.current;
      if (element === null) return;
      element.playbackRate = speed;
      begin.current();
    },
    onTimeUpdate: () => {
      const at = media.current?.currentTime ?? 0;
      setCurrent(at);
      onTimeChange?.(at);
    },
    /* The browser's own menu has a speed too: both say the same. */
    onRateChange: () => setSpeed(media.current?.playbackRate ?? 1),
    children: (
      <>
        {captions.map((caption) => (
          <track
            key={caption.src}
            kind="captions"
            src={caption.src}
            srcLang={caption.language}
            label={caption.label}
            default={caption.shown}
          />
        ))}
        {copy.preview.unsupported}
      </>
    ),
  } as const;

  const speeds = SPEEDS.includes(speed as (typeof SPEEDS)[number])
    ? SPEEDS
    : [...SPEEDS, speed].sort((one, other) => one - other);

  return (
    /* A group and not a region: the preview it is drawn in is already the region of that name. */
    <div
      role="group"
      aria-label={name}
      data-ui="media-player"
      data-kind={kind}
      className="@container w-full min-w-0"
    >
      <div
        className={mergeClasses(
          "flex min-w-0 flex-col gap-4",
          kind === "video" && beside && "@3xl:flex-row @3xl:items-start",
        )}
      >
        <div className="flex min-w-0 flex-col gap-2 @3xl:flex-3">
          {kind === "video" ? (
            <video
              {...shared}
              ref={(element) => {
                media.current = element;
              }}
              poster={poster}
              playsInline
              className="aspect-video w-full rounded-control bg-scrim/95"
            />
          ) : (
            <audio
              {...shared}
              ref={(element) => {
                media.current = element;
              }}
              className="w-full"
            />
          )}
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <IconButton
              icon={RotateCcw}
              label={fillCopy(copy.player.back, { seconds: SKIP_SECONDS })}
              onClick={() => seek((media.current?.currentTime ?? 0) - SKIP_SECONDS)}
            />
            <IconButton
              icon={RotateCw}
              label={fillCopy(copy.player.forward, { seconds: SKIP_SECONDS })}
              onClick={() => seek((media.current?.currentTime ?? 0) + SKIP_SECONDS)}
            />
            <SegmentedControl
              size="sm"
              aria-label={copy.player.speed}
              value={String(speed)}
              onChange={(next) => {
                setSpeed(Number(next));
                if (media.current !== null) media.current.playbackRate = Number(next);
              }}
              options={speeds.map((one) => ({
                value: String(one),
                label: `${numberFormat(copy.locale).format(one)}×`,
              }))}
            />
          </div>
          {onAddMoment === undefined ? null : (
            <NewMoment media={media} current={current} onAdd={onAddMoment} />
          )}
          {children}
        </div>
        {beside ? (
          <div className="flex min-w-0 flex-col gap-4 @3xl:flex-2">
            {inOrder.length === 0 ? null : (
              <Moments
                moments={inOrder}
                current={current}
                onPick={playFrom}
                onRemove={onRemoveMoment}
              />
            )}
            {transcript.length === 0 ? null : (
              <Transcript
                lines={transcript}
                by={transcriptBy}
                current={current}
                onPick={playFrom}
              />
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const HEADING = "text-micro font-medium text-muted";
const TIME =
  "shrink-0 cursor-pointer rounded-control px-1 text-meta font-medium text-primary tabular-nums hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** The minute of a line: the one thing in it that is pressed. */
function Time({ at, onPick }: { at: number; onPick: (seconds: number) => void }) {
  const copy = useUiCopy();
  const clock = formatClock(at);
  return (
    <button
      type="button"
      aria-label={fillCopy(copy.player.goTo, { time: clock })}
      onClick={() => onPick(at)}
      className={TIME}
    >
      {clock}
    </button>
  );
}

function Moments({
  moments,
  current,
  onPick,
  onRemove,
}: {
  moments: readonly MediaMoment[];
  current: number;
  onPick: (seconds: number) => void;
  onRemove?: (moment: MediaMoment) => void | Promise<unknown>;
}) {
  const copy = useUiCopy();
  const titleId = useId();
  const at = indexAt(moments, current);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  async function remove(moment: MediaMoment) {
    if (onRemove === undefined || leaving !== null) return;
    setLeaving(moment.id);
    setFailed(null);
    try {
      await onRemove(moment);
    } catch {
      setFailed(moment.label);
    }
    setLeaving(null);
  }
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h3 id={titleId} className={HEADING}>
        {copy.player.moments}
      </h3>
      <ol
        aria-labelledby={titleId}
        data-ui="media-player.moments"
        className="flex min-w-0 flex-col"
      >
        {moments.map((moment, index) => (
          <li
            key={moment.id}
            aria-current={index === at ? "true" : undefined}
            className="flex min-w-0 items-baseline gap-2 rounded-control py-1 pr-1 aria-current:bg-ink/5"
          >
            <Time at={moment.at} onPick={onPick} />
            <span className="min-w-0 flex-1 text-body text-ink">{moment.label}</span>
            {moment.by === undefined ? null : (
              <span className="max-w-1/3 shrink-0 truncate text-meta text-muted">
                {moment.by}
              </span>
            )}
            {onRemove === undefined ? null : (
              <IconButton
                icon={Trash2}
                tone="danger"
                label={fillCopy(copy.player.removeMoment, { name: moment.label })}
                busy={leaving === moment.id}
                onClick={() => void remove(moment)}
              />
            )}
          </li>
        ))}
      </ol>
      {failed === null ? null : (
        <p role="alert" className="text-meta text-bad">
          {fillCopy(copy.player.removeFailed, { name: failed })}
        </p>
      )}
    </div>
  );
}

function Transcript({
  lines,
  by,
  current,
  onPick,
}: {
  lines: readonly TranscriptLine[];
  by?: "assistant" | "person";
  current: number;
  onPick: (seconds: number) => void;
}) {
  const copy = useUiCopy();
  const titleId = useId();
  const box = useRef<HTMLOListElement>(null);
  /* The mouse is on it, about to press a minute: it does not move from under the hand. */
  const pointed = useRef(false);
  /* Where it last took itself. A mark that it moved would not do: a frame says one scroll for all
     there were in it, and the person's went unheard with it. */
  const ours = useRef<number | null>(null);
  /* The person went to read another part: it stops following until they come back. */
  const [away, setAway] = useState(false);
  const { isFocusVisible: byKeyboard } = useFocusVisible();
  const at = indexAt(lines, current);

  /** Where the line being heard is, from the top of the box, and whether it is seen. */
  function heard() {
    const element = box.current;
    const line = element?.children[at] as HTMLElement | undefined;
    if (element === null || line === undefined) return null;
    const top = line.offsetTop - element.offsetTop;
    const seen =
      top >= element.scrollTop &&
      top + line.offsetHeight <= element.scrollTop + element.clientHeight;
    return { element, top, seen };
  }

  /* The box scrolls and never the page: `scrollIntoView` would drag the record under it. */
  function follow() {
    /* With the keyboard inside, the minute with the focus would go out of sight. After a click
       the button keeps the focus and nobody is reading there. */
    if (byKeyboard && box.current?.contains(document.activeElement)) return;
    const place = heard();
    if (place === null || place.seen) return;
    const before = place.element.scrollTop;
    place.element.scrollTop = place.top - place.element.clientHeight / 3;
    /* Its own scroll says so too, and is not the person's. */
    if (place.element.scrollTop !== before) ours.current = place.element.scrollTop;
  }

  const latest = useRef(follow);
  useEffect(() => {
    latest.current = follow;
  });
  useEffect(() => {
    if (away || pointed.current) return;
    latest.current();
  }, [at, away]);

  function pick(seconds: number) {
    setAway(false);
    onPick(seconds);
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <h3 id={titleId} className={HEADING}>
          {copy.player.transcript}
        </h3>
        {by === "assistant" ? (
          <span className="inline-flex items-center gap-1 text-micro text-info">
            <Sparkles className="size-3" aria-hidden />
            {copy.chat.transcriptAuto}
          </span>
        ) : null}
        {away ? (
          <span className="ml-auto">
            <Button role="ghost" size="sm" onClick={() => setAway(false)}>
              {copy.player.follow}
            </Button>
          </span>
        ) : null}
      </div>
      <ol
        ref={box}
        aria-labelledby={titleId}
        data-ui="media-player.transcript"
        onPointerEnter={(event) => {
          pointed.current = event.pointerType === "mouse";
        }}
        onPointerLeave={() => {
          pointed.current = false;
        }}
        onScroll={(event) => {
          const own = event.currentTarget.scrollTop === ours.current;
          ours.current = null;
          if (!own) setAway(heard()?.seen === false);
        }}
        className="flex max-h-80 min-w-0 flex-col overflow-y-auto rounded-control border border-line bg-surface py-1"
      >
        {lines.map((line, index) => (
          <li
            key={index}
            aria-current={index === at ? "true" : undefined}
            className="flex min-w-0 items-baseline gap-2 px-2 py-1 aria-current:bg-ink/5"
          >
            <Time at={line.at} onPick={pick} />
            <p className="min-w-0 flex-1 text-body text-ink select-text">
              {line.speaker === undefined ? null : (
                <span className="font-medium">{line.speaker}: </span>
              )}
              {line.text}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function NewMoment({
  media,
  current,
  onAdd,
}: {
  media: { readonly current: HTMLMediaElement | null };
  current: number;
  onAdd: (moment: { at: number; label: string }) => void | Promise<unknown>;
}) {
  const copy = useUiCopy();
  const box = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLButtonElement>(null);
  /* The minute is taken when the button is pressed, not when the words are finished. */
  const [open, setOpen] = useState<{ at: number; playing: boolean } | null>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const wasOpen = useRef(false);

  /* After the frame that draws it, as `CellEditor`: focused while React is still committing, the
     field answers its own focus before it is there. */
  useEffect(() => {
    const before = wasOpen.current;
    wasOpen.current = open !== null;
    if (open === null && !before) return;
    const frame = requestAnimationFrame(() =>
      open === null ? door.current?.focus() : box.current?.querySelector("input")?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function start() {
    const element = media.current;
    setOpen({
      at: Math.floor(element?.currentTime ?? current),
      playing: element !== null && !element.paused,
    });
    element?.pause();
  }

  function close() {
    /* The field lets go of the focus before it leaves: taken off the page with it inside, its last
       events arrive in the middle of React's own commit. */
    box.current?.querySelector("input")?.blur();
    if (open?.playing === true) void media.current?.play().catch(() => undefined);
    setOpen(null);
    setText("");
    setState("idle");
  }

  async function save() {
    const label = text.trim();
    if (open === null || label === "" || state === "saving") return;
    setState("saving");
    try {
      await onAdd({ at: open.at, label });
      close();
    } catch {
      setState("failed");
    }
  }

  if (open === null) {
    return (
      <span className="self-start">
        <Button ref={door} role="secondary" size="sm" icon={BookmarkPlus} onClick={start}>
          <span className="tabular-nums">
            {fillCopy(copy.player.noteAt, { time: formatClock(Math.floor(current)) })}
          </span>
        </Button>
      </span>
    );
  }
  return (
    /* A group and not a form: it is written inside a record's form, and a form inside another is
       not HTML. So Enter and Escape are the note's here, and not the record's nor the window's. */
    <div
      ref={box}
      role="group"
      aria-label={fillCopy(copy.player.noteAt, { time: formatClock(open.at) })}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        const typing = (event.target as HTMLElement).tagName === "INPUT";
        if (event.key === "Escape") close();
        else if (event.key === "Enter" && typing) void save();
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
      className="flex min-w-0 flex-col gap-1"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="shrink-0 text-meta font-medium text-ink tabular-nums">
          {formatClock(open.at)}
        </span>
        <div className="min-w-0 flex-1">
          <TextInput
            aria-label={fillCopy(copy.player.noteAt, { time: formatClock(open.at) })}
            placeholder={copy.player.notePlaceholder}
            value={text}
            onChange={setText}
            mode="edit"
          />
        </div>
        <Button
          size="sm"
          busy={state === "saving"}
          disabled={text.trim() === ""}
          onClick={() => void save()}
        >
          {copy.player.saveNote}
        </Button>
        <Button role="ghost" size="sm" onClick={close}>
          {copy.player.cancelNote}
        </Button>
      </div>
      {state === "failed" ? (
        <p role="alert" className="text-meta text-bad">
          {copy.player.noteFailed}
        </p>
      ) : null}
    </div>
  );
}
