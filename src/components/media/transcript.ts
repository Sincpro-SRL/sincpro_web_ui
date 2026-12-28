/* ==================================================================== *
 *  TRANSCRIPT — what was said and when, read from what a transcription service writes.
 *
 *  Pure on purpose, and without `"use client"`: a server that keeps the file reads it here, and
 *  a test checks it without a browser.
 * ==================================================================== */

/** One thing said. */
export type TranscriptLine = {
  /** Seconds from the start of the recording. */
  at: number;
  /** When it ends, when it is known. */
  until?: number;
  /** Who says it. */
  speaker?: string;
  text: string;
};

/* «00:01:02.500», «01:02.5», «00:01:02,500» (SRT writes a comma). */
const CLOCK = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/;

function secondsOf(clock: string): number | null {
  const parts = CLOCK.exec(clock.trim());
  if (parts === null) return null;
  const [, hours = "0", minutes = "0", seconds = "0", fraction = "0"] = parts;
  return (
    Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(`0.${fraction}`)
  );
}

const ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&nbsp;": " ",
  "&lrm;": "",
  "&rlm;": "",
};

/* The tags go first and the entities after: «&lt;b&gt;» is the text «<b>», not a tag. */
function plain(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|lt|gt|nbsp|lrm|rlm);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The lines of a WebVTT or an SRT file — the two that every transcription service gives.
 *
 *     transcriptOf("WEBVTT\n\n00:01.000 --> 00:04.000\n<v Ana>Buen día</v>")
 *       -> [{ at: 1, until: 4, speaker: "Ana", text: "Buen día" }]
 *
 * Context: a call's recording comes with its transcript in one of these two, and each
 * application would have written its own reader. A cue it cannot read is left out and the rest
 * is kept: half an hour of a call is not lost for one line. Several voices in one cue are
 * several lines, at the same time: they are two people. A file that is neither reads as nothing.
 */
export function transcriptOf(file: string): TranscriptLine[] {
  const lines: TranscriptLine[] = [];
  const blocks = file
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/);
  for (const block of blocks) {
    const rows = block.split("\n");
    const timing = rows.findIndex((row) => row.includes("-->"));
    if (timing === -1) continue;
    const [from = "", rest = ""] = (rows[timing] as string).split("-->");
    const at = secondsOf(from);
    if (at === null) continue;
    const until = secondsOf(rest.trim().split(/\s+/)[0] ?? "");
    const said = rows.slice(timing + 1).join("\n");
    /* «<v Ana>…», «<v.loud Ana>…»: each voice starts one. */
    const voices = said.split(/(?=<v[ .])/);
    for (const voice of voices) {
      const speaker = /^<v(?:\.[^\s>]*)?\s+([^>]*)>/.exec(voice.trimStart())?.[1];
      const text = plain(voice);
      if (text === "") continue;
      const line: TranscriptLine = { at, text };
      if (until !== null && until > at) line.until = until;
      if (speaker !== undefined && plain(speaker) !== "") line.speaker = plain(speaker);
      lines.push(line);
    }
  }
  return lines.sort((one, other) => one.at - other.at);
}

/** Which of the things in order of time is the one at `seconds` — the last that started —, or
 *  `-1` before the first. A line that ended (`until`) stays until the next one starts: a pause
 *  between two sentences does not leave the reader without a place. */
export function indexAt(moments: readonly { at: number }[], seconds: number): number {
  let low = 0;
  let high = moments.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((moments[middle] as { at: number }).at <= seconds) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}
