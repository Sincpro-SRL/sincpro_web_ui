"use client";

import { formatClock, placeholderPeaks } from "@sincpro/web-ui/components/chat/blocks";
import { fillCopy, useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { cn } from "@sincpro/web-ui/foundations/variants";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Pause, Play, Sparkles } from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

/* ==================================================================== *
 *  A VOICE NOTE — an audio that plays where it is, the way WhatsApp taught.
 *
 *  Context: an audio sent in a message was a file card: download it, open it
 *  elsewhere, come back. A voice note is meant to be heard in place. So: the
 *  play button, the waveform as the progress (the part heard takes the colour),
 *  the time, the speed (1× · 1,5× · 2× — the habit of anyone who hears long
 *  notes) and, when there is one, the transcript under a press.
 *
 *  ── The waveform is a slider ────────────────────────────────────────
 *
 *  Pressing a point of it jumps there; with the keyboard the arrows move five
 *  seconds and Home / End go to the edges. It is named and says where it is
 *  («0:12 de 1:05»), so it is not a picture only an eye can use.
 *
 *  ── One at a time ───────────────────────────────────────────────────
 *
 *  Pressing play on a note pauses whichever other note was playing — two voices
 *  at once is noise, never what anybody meant. A pause keeps the place.
 * ==================================================================== */

const RATES = [1, 1.5, 2] as const;
const STEP_SECONDS = 5;
/** The event a note sends when it starts, so the others stop. */
const PLAYING = "web-ui:voice-note-play";

export type VoiceNoteProps = {
  src: string;
  /** Seconds, known before the audio loads. A recording from the browser often reports no
   *  length of its own until it is played to the end; this is said instead. */
  duration?: number;
  /** The waveform, heights from 0 to 1. Without it, even quiet bars. */
  peaks?: readonly number[];
  transcript?: string;
  /** An assistant's transcript is marked as such, with icon and word (PRINCIPLES §10). */
  transcriptBy?: "assistant" | "person";
  /** Its name, for a screen reader: «Nota de voz» by default. */
  name?: string;
};

export function VoiceNote({
  src,
  duration,
  peaks,
  transcript,
  transcriptBy,
  name,
}: VoiceNoteProps) {
  const copy = useUiCopy();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [measured, setMeasured] = useState<number | undefined>(undefined);
  const [rate, setRate] = useState<(typeof RATES)[number]>(1);
  const [showText, setShowText] = useState(false);
  const textId = useId();
  const total = measured ?? duration ?? 0;
  const bars = peaks ?? placeholderPeaks(src);
  const progress = total > 0 ? Math.min(1, current / total) : 0;
  const label = name ?? copy.chat.voiceNote;

  /* Another note started: this one stops, keeping its place. */
  useEffect(() => {
    const onOther = (event: Event) => {
      if ((event as CustomEvent<HTMLAudioElement>).detail !== audio.current) {
        audio.current?.pause();
      }
    };
    document.addEventListener(PLAYING, onOther);
    return () => document.removeEventListener(PLAYING, onOther);
  }, []);

  function toggle() {
    const el = audio.current;
    if (el === null) return;
    if (el.paused) {
      document.dispatchEvent(new CustomEvent(PLAYING, { detail: el }));
      el.playbackRate = rate;
      void el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }

  function seek(seconds: number) {
    const el = audio.current;
    if (el === null || total <= 0) return;
    const to = Math.max(0, Math.min(total, seconds));
    el.currentTime = to;
    setCurrent(to);
  }

  function onPress(event: MouseEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    seek(((event.clientX - box.left) / box.width) * total);
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowRight: current + STEP_SECONDS,
      ArrowUp: current + STEP_SECONDS,
      ArrowLeft: current - STEP_SECONDS,
      ArrowDown: current - STEP_SECONDS,
      Home: 0,
      End: total,
    };
    const to = moves[event.key];
    if (to === undefined) return;
    event.preventDefault();
    seek(to);
  }

  function nextRate() {
    const at = RATES.indexOf(rate);
    const next = RATES[(at + 1) % RATES.length] ?? 1;
    setRate(next);
    if (audio.current !== null) audio.current.playbackRate = next;
  }

  const rateWord = `${rate.toLocaleString(copy.locale)}×`;
  const position = fillCopy(copy.chat.position, {
    current: formatClock(current),
    total: formatClock(total),
  });

  return (
    /* One card: the player and, under a hairline, its transcript — the words belong to the
       recording, they do not float under it. */
    <div
      data-ui="chat.voice"
      className="flex w-full max-w-80 min-w-0 flex-col overflow-hidden rounded-box border border-line bg-surface"
    >
      <div className="flex min-w-0 items-center gap-2 py-1 pr-1 pl-1.5">
        <audio
          ref={audio}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setCurrent(0);
          }}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => {
            const length = event.currentTarget.duration;
            if (Number.isFinite(length) && length > 0) setMeasured(length);
          }}
        />
        <IconButton
          icon={playing ? Pause : Play}
          label={`${playing ? copy.chat.pause : copy.chat.play} · ${label}`}
          onClick={toggle}
        />
        <div
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(current)}
          aria-valuetext={position}
          onClick={onPress}
          onKeyDown={onKey}
          className="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-px rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {bars.map((height, i) => (
            <span
              key={i}
              aria-hidden
              className={cn(
                "min-w-px flex-1 rounded-pill transition-colors duration-(--duration-instant)",
                i / bars.length < progress ? "bg-primary" : "bg-ink/25",
              )}
              style={{
                height: `${String(Math.round(Math.max(0.08, Math.min(1, height)) * 100))}%`,
              }}
            />
          ))}
        </div>
        <span className="shrink-0 text-micro text-muted tabular-nums" aria-hidden>
          {formatClock(playing || current > 0 ? current : total)}
        </span>
        <Button
          role="ghost"
          size="sm"
          onClick={nextRate}
          title={fillCopy(copy.chat.speed, { rate: rateWord })}
          aria-label={fillCopy(copy.chat.speed, { rate: rateWord })}
        >
          <span className="tabular-nums">{rateWord}</span>
        </Button>
      </div>
      {transcript === undefined || transcript === "" ? null : (
        <div className="flex min-w-0 flex-col gap-1 border-t border-line px-3 py-2">
          <button
            type="button"
            aria-expanded={showText}
            aria-controls={textId}
            onClick={() => setShowText(!showText)}
            className="self-start rounded-control text-micro font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {showText ? copy.chat.hideTranscript : copy.chat.showTranscript}
          </button>
          {showText ? (
            <div id={textId} className="flex min-w-0 flex-col gap-1">
              {transcriptBy === "assistant" ? (
                <span className="inline-flex items-center gap-1 text-micro text-info">
                  <Sparkles className="size-3" aria-hidden />
                  {copy.chat.transcriptAuto}
                </span>
              ) : null}
              <p className="text-meta whitespace-pre-line text-ink">{transcript}</p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
