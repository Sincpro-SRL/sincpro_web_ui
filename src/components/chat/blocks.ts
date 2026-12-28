/* ==================================================================== *
 *  MESSAGE BLOCKS — what a message carries besides its words, as DATA.
 *
 *  Context: a message was its text and its files. Everything else an
 *  application wanted in it — the invoice it talks about, «Aprobar» and
 *  «Rechazar», the meeting it sets, a voice note — had no place but a hand-drawn
 *  `ReactNode`, which a server cannot send and an assistant cannot write. Slack
 *  answered this with Block Kit and Teams with Adaptive Cards: the message is a
 *  list of typed blocks, and a press on one of their buttons is ONE callback
 *  that says which message, which block and which action.
 *
 *  ── The kit draws, the application decides ──────────────────────────
 *
 *  A block's action never opens anything by itself. It reaches `onAction` and
 *  the application decides: inside a workspace that is web-composer's
 *  `api.open` (a modal, the side, a page), as `Estilo.mdx` says for everything
 *  that opens. The answer comes back as data — the application writes the
 *  block's next state («Aprobado por Ana, 10:42») on the message.
 *
 *  ── A block of the application's own ────────────────────────────────
 *
 *  `custom` carries a `type` and its `data`; the application registers who
 *  draws that type (`ChatProvider blocks`). The same registry may replace a
 *  built-in kind. A type nobody draws shows its `fallback` sentence, or nothing.
 *
 *  No React and no directive: a server builds blocks like any other data.
 * ==================================================================== */

import type { Tone } from "@sincpro/web-ui/foundations/types";
import type { LucideIcon } from "lucide-react";

/** A button a block offers. */
export type BlockAction = {
  /** What the application receives in `onAction` — «approve», «open», «pay». */
  id: string;
  label: string;
  icon?: LucideIcon;
  /** `strong` is the outlined button, `quiet` the ghost one. The gold stays the screen's ONE
   *  main action (PRINCIPLES §2): a message never carries it. */
  emphasis?: "strong" | "quiet";
  /** It throws something away or says no: drawn in the danger tone. */
  danger?: boolean;
  /** A real link — a meeting's room, a public page. Pressed, it goes there and also tells
   *  `onAction`. */
  href?: string;
  /** Whatever the application needs back with it. */
  value?: string;
  /** Marked as chosen — the «Asistiré» already answered. */
  pressed?: boolean;
};

/** One datum of a card: what it is called, and what it holds — already written. */
export type BlockField = { label: string; value: string };

/** A record the message talks about: an invoice, an order, a ticket. */
export type RecordBlock = {
  kind: "record";
  id?: string;
  title: string;
  subtitle?: string;
  /** Its state, as a `Tag`: «Pagada», «Vencida». */
  status?: { label: string; tone?: Tone };
  /** Two to four facts. More is a page, not a card. */
  fields?: readonly BlockField[];
  /** The title opens the record: `onAction` receives the action «open». `false` = read only. */
  open?: boolean;
  actions?: readonly BlockAction[];
};

/** A row of buttons — the call to action of a message. */
export type ActionsBlock = {
  kind: "actions";
  id?: string;
  actions: readonly BlockAction[];
};

/** Facts in two columns, with an optional heading. */
export type FieldsBlock = {
  kind: "fields";
  id?: string;
  title?: string;
  fields: readonly BlockField[];
};

/** A request somebody approves or rejects inside the message. */
export type ApprovalBlock = {
  kind: "approval";
  id?: string;
  title: string;
  detail?: string;
  state: "pending" | "approved" | "rejected";
  /** Who decided, once decided. */
  decidedBy?: string;
  decidedAt?: Date | string | number;
  /** In place of «Aprobar» and «Rechazar», while pending. */
  actions?: readonly BlockAction[];
};

/** A voice note or any audio: it plays where it is. */
export type AudioBlock = {
  kind: "audio";
  id?: string;
  src: string;
  /** Seconds. Known before it loads, so the length is said before playing. */
  duration?: number;
  /** The waveform, as heights from 0 to 1. Without it, a quiet line of even bars. */
  peaks?: readonly number[];
  /** What was said, written. */
  transcript?: string;
  /** Who wrote the transcript: an assistant's is marked as such (PRINCIPLES §10). */
  transcriptBy?: "assistant" | "person";
  name?: string;
  type?: string;
};

/** A video: a file that plays where it is, or the page of a YouTube or Vimeo video. */
export type VideoBlock = {
  kind: "video";
  id?: string;
  /** The file — mp4, webm. */
  src?: string;
  /** A YouTube or Vimeo address as people copy it. Played from the provider's own player. */
  url?: string;
  poster?: string;
  title?: string;
  /** Seconds. */
  duration?: number;
};

/** A meeting, a call, an activity with its date. */
export type EventBlock = {
  kind: "event";
  id?: string;
  title: string;
  start: Date | string | number;
  end?: Date | string | number;
  allDay?: boolean;
  place?: string;
  /** Where it is joined: a meeting's room. */
  link?: string;
  attendees?: readonly string[];
  state?: "upcoming" | "live" | "ended" | "cancelled";
  /** What the viewer answered. With `onAction`, «Asistiré» and «No asistiré» are offered. */
  response?: "yes" | "no";
  actions?: readonly BlockAction[];
};

/** A link with its preview — the application's server reads the page; the kit only draws. */
export type LinkBlock = {
  kind: "link";
  id?: string;
  url: string;
  title?: string;
  description?: string;
  image?: string;
  site?: string;
};

/** A block of the application's own, drawn by what it registered for `type`. */
export type CustomBlock = {
  kind: "custom";
  id?: string;
  /** Namespaced by the application: «facturas.cobro», «crm.oportunidad». */
  type: string;
  data?: unknown;
  /** The sentence shown where nobody registered `type` — an older client, a preview. */
  fallback?: string;
};

/**
 * A button of a template, as WhatsApp's interactive messages have them:
 *
 *     reply   an answer in one press — «Confirmar», «Reprogramar». Emits `onAction` with the
 *             button's id; the application records it and sets the block's `answer`.
 *     url     a link that leaves — «Pagar», «Ver la factura».
 *     call    a phone number to call.
 *     copy    a code to copy — a coupon, a one-time code.
 */
export type TemplateButton =
  | { kind: "reply"; id: string; label: string }
  | { kind: "url"; id?: string; label: string; href: string }
  | { kind: "call"; id?: string; label: string; phone: string }
  | { kind: "copy"; id?: string; label: string; value: string };

/** What heads a template when it is not a line of text: a picture, a video or a document file. */
export type TemplateMedia = {
  kind: "image" | "video" | "document";
  src: string;
  /** The file's name — what a document reads as, and the picture's description. */
  name?: string;
  /** A video's still. */
  poster?: string;
};

/** One choice of a template's list. */
export type TemplateRow = { id: string; title: string; description?: string };

/**
 * A MESSAGE TEMPLATE — WhatsApp Business's interactive message, as data.
 *
 * Context: a reminder with «Confirmar / Reprogramar», an invoice with «Pagar», an order with
 * its PDF on top: what a business sends most is a template with buttons, and the person
 * answers in one press instead of typing. Its parts:
 *
 *     header   a line of text, or a picture, a video or a document
 *     body     the words, with `{{variables}}` filled from `values` (`fillTemplate`)
 *     footer   the small print — «Respondé SALIR para no recibir más»
 *     buttons  up to the application: replies, a link, a call, a code to copy
 *     list     «Ver opciones»: a menu of choices in sections, for more than three answers
 *
 * Once answered (`answer`, the id of the reply or the row chosen), the choice is marked and
 * the rest stop answering — as in WhatsApp, a reminder is confirmed once.
 */
export type TemplateBlock = {
  kind: "template";
  id?: string;
  /** The template's name in the provider — «recordatorio_pago». Shown to the sender only. */
  name?: string;
  header?: string | TemplateMedia;
  /** The words. `{{1}}` or `{{cliente}}` are filled from `values`. */
  body: string;
  values?: Readonly<Record<string, string>>;
  footer?: string;
  buttons?: readonly TemplateButton[];
  list?: {
    /** The button that opens it. «Ver opciones» by default. */
    label?: string;
    sections: readonly { title?: string; rows: readonly TemplateRow[] }[];
  };
  /** The id of the reply or the row the person chose. */
  answer?: string;
};

export type MessageBlock =
  | TemplateBlock
  | RecordBlock
  | ActionsBlock
  | FieldsBlock
  | ApprovalBlock
  | AudioBlock
  | VideoBlock
  | EventBlock
  | LinkBlock
  | CustomBlock;

export type BlockKind = MessageBlock["kind"];

/** The actions the kit names, so an application's `switch` reads them. */
export const BLOCK_ACTION = {
  open: "open",
  approve: "approve",
  reject: "reject",
  join: "join",
  going: "rsvp-yes",
  notGoing: "rsvp-no",
} as const;

/** A block's identity inside its message: its own id, or its place. */
export function blockKey(block: MessageBlock, index: number): string {
  return block.id ?? `${block.kind}-${String(index)}`;
}

/** What a block is, in a few words — the chip in the composer before it is sent, a reply's
 *  excerpt, the line a notification shows. */
export function blockSummary(
  block: MessageBlock,
  /* The words come from the copy table (`copy.chat`): no language is written here. */
  words: { voiceNote: string; video: string },
): string {
  switch (block.kind) {
    case "template": {
      const words = fillTemplate(block.body, block.values).split("\n")[0] ?? "";
      return typeof block.header === "string" ? block.header : words;
    }
    case "record":
    case "approval":
    case "event":
      return block.title;
    case "fields":
      return block.title ?? block.fields.map((field) => field.value).join(" · ");
    case "actions":
      return block.actions.map((action) => action.label).join(" · ");
    case "audio":
      return block.duration === undefined
        ? words.voiceNote
        : `${words.voiceNote} · ${formatClock(block.duration)}`;
    case "video":
      return block.title ?? words.video;
    case "link":
      return block.title ?? block.url;
    case "custom":
      return block.fallback ?? block.type;
  }
}

/** Seconds as a clock: «0:07», «1:05», «1:02:09». */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, "0");
  return hours > 0
    ? `${String(hours)}:${String(minutes).padStart(2, "0")}:${rest}`
    : `${String(minutes)}:${rest}`;
}

/**
 * The waveform of a recording: `bars` heights from 0 to 1, each the loudest moment of its
 * slice, scaled so the loudest bar fills the height. Silence stays a low line, never empty —
 * a bar of zero height reads as a missing one.
 */
export function peaksOf(samples: ArrayLike<number>, bars = 48): number[] {
  if (samples.length === 0 || bars <= 0) return [];
  const size = Math.max(1, Math.floor(samples.length / bars));
  const raw: number[] = [];
  for (let bar = 0; bar < bars; bar += 1) {
    let loudest = 0;
    const end = Math.min(samples.length, (bar + 1) * size);
    for (let index = bar * size; index < end; index += 1) {
      const value = Math.abs(samples[index] ?? 0);
      if (value > loudest) loudest = value;
    }
    raw.push(loudest);
  }
  const top = Math.max(...raw);
  const FLOOR = 0.08;
  return raw.map((value) => (top === 0 ? FLOOR : Math.max(FLOOR, value / top)));
}

/** A steady waveform for an audio that brought none: even, quiet bars, the same every time
 *  for the same address so a list does not shimmer between renders. */
export function placeholderPeaks(seed: string, bars = 48): number[] {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1)
    hash = (hash * 31 + seed.charCodeAt(index)) | 0;
  return Array.from({ length: bars }, (_, index) => {
    const wave = Math.sin((index + (hash % 7)) * 0.7) * 0.5 + 0.5;
    return 0.25 + wave * 0.35;
  });
}

/* `{{1}}`, `{{ cliente }}`: the variables of a template's words. */
const VARIABLE = /\{\{\s*([\w.-]+)\s*\}\}/g;

/** The variables a template's words ask for, each once, in the order they appear. */
export function templateVariables(body: string): string[] {
  const seen: string[] = [];
  for (const match of body.matchAll(VARIABLE)) {
    const name = match[1]!;
    if (!seen.includes(name)) seen.push(name);
  }
  return seen;
}

/** The words with their variables filled. One without a value stays as written — `{{1}}` —
 *  so a preview shows what is still missing instead of hiding it. */
export function fillTemplate(
  body: string,
  values: Readonly<Record<string, string>> | undefined,
): string {
  return body.replace(VARIABLE, (whole, name: string) => {
    const value = values?.[name];
    return value === undefined || value === "" ? whole : value;
  });
}
