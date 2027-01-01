"use client";

import {
  channelOf,
  type MessageChannel,
  type MessageKind,
} from "@sincpro/web-ui/components/activity/messageKind";
import { formatFileSize } from "@sincpro/web-ui/components/attachments/files";
import { blockSummary, type MessageBlock } from "@sincpro/web-ui/components/chat/blocks";
import { type ComposerActionSpec, useChat } from "@sincpro/web-ui/components/chat/context";
import { readDraft, writeDraft } from "@sincpro/web-ui/components/chat/drafts";
import { appendEmoji } from "@sincpro/web-ui/components/chat/emoji";
import { EmojiPicker } from "@sincpro/web-ui/components/chat/EmojiPicker";
import type { ChatReply } from "@sincpro/web-ui/components/chat/model";
import { MessageQuote } from "@sincpro/web-ui/components/chat/Quote";
import { VoiceNote } from "@sincpro/web-ui/components/chat/VoiceNote";
import {
  type VoiceDraft,
  VoiceRecorder,
} from "@sincpro/web-ui/components/chat/VoiceRecorder";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { TextArea } from "@sincpro/web-ui/primitives/field/Field";
import { hasWords } from "@sincpro/web-ui/primitives/field/pastedRichText";
import type { MentionItem } from "@sincpro/web-ui/primitives/field/RichTextEditor";
import { RichTextInput } from "@sincpro/web-ui/primitives/field/RichTextInput";
import { Menu } from "@sincpro/web-ui/primitives/menu/Menu";
import { isRichTextEmpty } from "@sincpro/web-ui/primitives/value/richTextPlain";
import {
  LayoutTemplate,
  Lock,
  type LucideIcon,
  Mail,
  MessageCircle,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  Users,
  X,
} from "lucide-react";
import {
  type ClipboardEvent,
  createContext,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

/* ==================================================================== *
 *  THE COMPOSER — where the next message is written, in parts.
 *
 *  Context: the chat's composer and the record's (`MessageComposer`) were two
 *  copies of the same box — Enter, the emoji, the quote, the rich editor — and
 *  everything else an application needed it built around them by hand: cauor's
 *  «Adjuntar», the chips of the chosen files, the window to read one. Now it is
 *  one composer, written as parts on a context (`useComposer`), the way Fernando
 *  Rojo's «Composition Is All You Need» builds Slack's:
 *
 *      <ChatComposer onSend={…}>                   ← no children: the default tree
 *        <ChatComposer.Replying />
 *        <ChatComposer.Input />
 *        <ChatComposer.Draft />                    ← files, blocks, the voice note
 *        <ChatComposer.Toolbar>
 *          <ChatComposer.Attach /> <ChatComposer.Emoji /> <ChatComposer.Record />
 *          <ChatComposer.Actions />  <MyButton />  ← reads `useComposer()`
 *          <ChatComposer.Send />
 *        </ChatComposer.Toolbar>
 *      </ChatComposer>
 *
 *  A part not written is not there; a button of the application's own reads the
 *  same state and actions (`useComposer().actions.addBlocks`) — no prop drilling,
 *  no `showAttach={false}`.
 *
 *  ── Enter sends ─────────────────────────────────────────────────────
 *
 *  The habit of every messenger: Enter sends, Shift+Enter starts a new line. The
 *  IME's composition (a word still being chosen) is not a send.
 *
 *  ── The draft is more than words ────────────────────────────────────
 *
 *  Files (chosen, dropped or pasted), blocks an application action added
 *  («Programar reunión» opens the app's modal and resolves with the meeting) and
 *  a recorded voice note wait in the draft, each with its ×, and travel to
 *  `onSend` in `ComposerDraft`. «/» in the box lists the same actions.
 *
 *  ── A failed send keeps everything ──────────────────────────────────
 *
 *  `onSend` may return a promise: the button turns busy, a second Enter does not
 *  send twice, and the draft is cleared only when it resolves. Rejected, the
 *  words, the files and the note stay, ready to send again.
 * ==================================================================== */

/** What a send carries. */
export type ComposerDraft = {
  /** The text, trimmed. HTML when the box is rich. */
  text: string;
  files: readonly File[];
  blocks: readonly MessageBlock[];
  /** The recorded note. Once sent its `url` is the application's: revoke it when the
   *  server's copy replaces it. */
  voice?: VoiceDraft;
  /** The way it is written — a message, a note, WhatsApp — when the composer offers kinds. */
  kind?: MessageKind;
  /** What `text` is: `html` when the box was rich, so it is stored with its format. */
  format: "plain" | "html";
};

export type ComposerAttach = {
  /** What the file chooser accepts: «application/pdf,image/*». */
  accept?: string;
  /** How many files one message carries. */
  max?: number;
};

export type ChatComposerProps = {
  /** The text and everything else the draft carries. A promise keeps the composer busy and
   *  the draft in place until it resolves. */
  onSend: (text: string, draft: ComposerDraft) => void | Promise<unknown>;
  /** The conversation is closed, or the application is not connected. */
  disabled?: boolean;
  /** The application is sending right now. */
  sending?: boolean;
  /** The accessible name of the box. «Mensaje» by default. */
  label?: string;
  placeholder?: string;
  /** Write with bold, italic, lists and links. `onSend` then receives HTML. */
  rich?: boolean;
  /** The quote this text answers. The application sets it from `onReply` and clears it on send. */
  replying?: ChatReply;
  /** Dismiss that quote without sending. */
  onCancelReply?: () => void;
  /** Which characters the emoji button offers. */
  emoji?: readonly string[];
  /** Beside the tools — whatever else the box carries. */
  footer?: ReactNode;
  /** It may be sent empty — the application knows something else goes with it. */
  allowEmpty?: boolean;
  /** The ways of writing it — a message, a note, WhatsApp. The first is selected. */
  kinds?: readonly MessageKind[];
  /** Files: the paperclip, dropping and pasting. `true` takes any file. */
  attach?: boolean | ComposerAttach;
  /** The microphone: a voice note recorded here. */
  voice?: boolean;
  /** What the «+» and «/» offer. The nearest `ChatProvider`'s, when absent. */
  actions?: readonly ComposerActionSpec[];
  /** Who «@» offers. Turns the box rich. A rich box without its own takes the nearest
   *  `ChatProvider`'s; a plain box never turns rich because a provider has them. */
  mentions?: (query: string) => readonly MentionItem[] | Promise<readonly MentionItem[]>;
  /** `chat` — the foot of a conversation. `panel` — the record's activity: the channel track,
   *  «Descartar», a note washed warm. */
  look?: "chat" | "panel";
  /** Keep the unsent words in this browser under this key — one per conversation, so
   *  switching away and back finds them where they were (`readDraft` says them in a list). */
  draftKey?: string;
  /** The parts, in your order. Absent = the default tree. */
  children?: ReactNode;
};

type ComposerContextValue = {
  state: {
    text: string;
    files: readonly File[];
    blocks: readonly MessageBlock[];
    voice: VoiceDraft | undefined;
    kind: MessageKind | undefined;
    kinds: readonly MessageKind[];
    channel: MessageChannel;
    replying: ChatReply | undefined;
    busy: boolean;
    disabled: boolean;
    rich: boolean;
    /** Nothing to send. */
    empty: boolean;
    /** What a send would do now: something to send, not busy, not disabled. */
    ready: boolean;
    error: string | undefined;
  };
  actions: {
    setText: (text: string) => void;
    insertEmoji: (emoji: string) => void;
    attach: (files: readonly File[]) => void;
    removeFile: (index: number) => void;
    addBlocks: (blocks: MessageBlock | readonly MessageBlock[]) => void;
    removeBlock: (index: number) => void;
    setVoice: (voice: VoiceDraft | undefined) => void;
    setKind: (id: string) => void;
    run: (action: ComposerActionSpec) => Promise<void>;
    discard: () => void;
    submit: () => Promise<void>;
    cancelReply: (() => void) | undefined;
  };
  meta: {
    label: string;
    placeholder: string;
    look: "chat" | "panel";
    attach: ComposerAttach | undefined;
    voice: boolean;
    composerActions: readonly ComposerActionSpec[];
    mentions: ChatComposerProps["mentions"];
    emoji: readonly string[] | undefined;
    footer: ReactNode;
    insert: string | undefined;
    onInserted: () => void;
    chooseFiles: () => void;
  };
};

const ComposerContext = createContext<ComposerContextValue | null>(null);

/** The composer around: its draft (`state`), what changes it (`actions`), what it was told
 *  (`meta`). For a part of the application's own inside `ChatComposer`. */
export function useComposer(): ComposerContextValue {
  const value = useContext(ComposerContext);
  if (value === null) throw new Error("useComposer needs a <ChatComposer> around it.");
  return value;
}

/* One icon per channel, beside the words — never instead of them. A note's icon is the lock. */
const CHANNEL_ICON: Record<MessageChannel, LucideIcon> = {
  message: MessageSquare,
  note: Lock,
  whatsapp: MessageCircle,
  mail: Mail,
};

/* The icon carries the channel's colour; the words stay. */
const CHANNEL_MARK: Record<MessageChannel, string> = {
  message: "text-primary",
  note: "text-warn",
  whatsapp: "text-good",
  mail: "text-info",
};

const CHIP =
  "inline-flex min-h-(--size-control-sm) min-w-0 cursor-pointer items-center gap-1.5 rounded-control px-3 text-meta transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-primary";

function accepts(file: File, accept: string | undefined): boolean {
  if (accept === undefined || accept.trim() === "") return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept.split(",").some((raw) => {
    const rule = raw.trim().toLowerCase();
    if (rule.startsWith(".")) return name.endsWith(rule);
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

function ComposerRoot({
  onSend,
  disabled = false,
  sending = false,
  label,
  placeholder,
  rich: richProp = false,
  replying,
  onCancelReply,
  emoji: ownEmoji,
  footer,
  allowEmpty = false,
  kinds,
  attach: attachProp,
  voice = false,
  actions: ownActions,
  mentions: ownMentions,
  look = "chat",
  draftKey,
  children,
}: ChatComposerProps) {
  const copy = useUiCopy();
  const chat = useChat();
  const ways = kinds ?? [];
  const [kindId, setKindId] = useState(ways[0]?.id);
  const kind = ways.find((one) => one.id === kindId) ?? ways[0];
  const channel = kind === undefined ? "message" : channelOf(kind);
  /* A box turns rich only when IT asks: `rich`, or mentions of its own. The provider's
     mentions serve a box that is rich already — given at an application's root, they must not
     turn every note below it into HTML its `onSend` does not expect. */
  const rich = richProp || ownMentions !== undefined;
  const mentions = rich ? (ownMentions ?? chat.mentions) : undefined;
  const composerActions = ownActions ?? chat.composerActions;
  const attach =
    attachProp === undefined || attachProp === false
      ? undefined
      : attachProp === true
        ? {}
        : attachProp;

  const [text, setText] = useState("");
  /* The draft comes back after the first paint — the server has no `localStorage`, and
     reading it during render would draw a different box on each side. Another key (another
     conversation in the same composer) brings its own words. */
  const restored = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (draftKey === undefined) return;
    /* Another conversation: its words come back, and nothing else of the one before — a file,
       a block or a voice note attached there must not be sent here. */
    if (restored.current !== undefined && restored.current !== draftKey) {
      setFiles([]);
      setBlocks([]);
      setVoiceDraft((current) => {
        if (current !== undefined) URL.revokeObjectURL(current.url);
        return undefined;
      });
      setError(undefined);
    }
    restored.current = draftKey;
    setText(readDraft(draftKey));
  }, [draftKey]);
  useEffect(() => {
    if (draftKey !== undefined && restored.current === draftKey) writeDraft(draftKey, text);
  }, [draftKey, text]);
  const [files, setFiles] = useState<readonly File[]>([]);
  const [blocks, setBlocks] = useState<readonly MessageBlock[]>([]);
  const [voiceDraft, setVoiceDraft] = useState<VoiceDraft | undefined>(undefined);
  const [insert, setInsert] = useState<string | undefined>(undefined);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [dragging, setDragging] = useState(false);
  /* A second Enter before the render sees `busy` would send twice. */
  const lock = useRef(false);
  const chooser = useRef<HTMLInputElement>(null);

  const busy = sending || waiting;
  const words = rich ? !isRichTextEmpty(text) : text.trim() !== "";
  const empty =
    !words && files.length === 0 && blocks.length === 0 && voiceDraft === undefined;
  const ready = (!empty || allowEmpty) && !busy && !disabled;

  function addFiles(chosen: readonly File[]) {
    const fit = chosen.filter((file) => accepts(file, attach?.accept));
    const max = attach?.max ?? Infinity;
    setFiles((current) => {
      const all = [...current, ...fit];
      if (all.length > max) {
        setError(fillCopy(copy.chat.tooManyFiles, { max }));
        return all.slice(0, max);
      }
      setError(undefined);
      return all;
    });
  }

  /* `sent`: the voice note's address went with the message — the application may be drawing
     it right now (the sent note, before the server's copy), so it is the application's to
     let go. Discarded, nobody else has it: it is let go here. */
  function clear(sent = false) {
    setText("");
    setFiles([]);
    setBlocks([]);
    if (voiceDraft !== undefined && !sent) URL.revokeObjectURL(voiceDraft.url);
    setVoiceDraft(undefined);
    setError(undefined);
  }

  async function submit() {
    if (!ready || lock.current) return;
    lock.current = true;
    const draft: ComposerDraft = {
      text: rich ? text : text.trim(),
      files,
      blocks,
      voice: voiceDraft,
      kind,
      format: rich ? "html" : "plain",
    };
    try {
      const result = onSend(draft.text, draft);
      if (result instanceof Promise) {
        setWaiting(true);
        await result;
      }
      clear(true);
    } catch {
      /* It failed: the draft stays, so it can be sent again. */
    } finally {
      lock.current = false;
      setWaiting(false);
    }
  }

  async function run(action: ComposerActionSpec) {
    const result = await action.run();
    if (result === undefined) return;
    setBlocks((current) => current.concat(result));
  }

  const value: ComposerContextValue = {
    state: {
      text,
      files,
      blocks,
      voice: voiceDraft,
      kind,
      kinds: ways,
      channel,
      replying,
      busy,
      disabled,
      rich,
      empty,
      ready,
      error,
    },
    actions: {
      setText,
      insertEmoji: (one) =>
        rich ? setInsert(one) : setText((current) => appendEmoji(current, one)),
      attach: addFiles,
      removeFile: (index) => {
        setFiles((current) => current.filter((_, at) => at !== index));
        setError(undefined);
      },
      addBlocks: (more) => setBlocks((current) => current.concat(more)),
      removeBlock: (index) => setBlocks((current) => current.filter((_, at) => at !== index)),
      setVoice: (next) => {
        if (voiceDraft !== undefined && next?.url !== voiceDraft.url)
          URL.revokeObjectURL(voiceDraft.url);
        setVoiceDraft(next);
      },
      setKind: setKindId,
      run,
      discard: () => clear(),
      submit,
      cancelReply: onCancelReply,
    },
    meta: {
      label: label ?? kind?.label ?? copy.chat.composer,
      placeholder:
        placeholder ??
        kind?.placeholder ??
        (look === "panel" ? copy.activity.messagePlaceholder : copy.chat.placeholder),
      look,
      attach,
      voice,
      composerActions,
      mentions,
      emoji: ownEmoji ?? chat.emoji,
      footer,
      insert,
      onInserted: () => setInsert(undefined),
      chooseFiles: () => chooser.current?.click(),
    },
  };

  function onDrag(event: DragEvent<HTMLDivElement>) {
    if (attach === undefined || disabled) return;
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    setDragging(event.type !== "dragleave");
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    if (attach === undefined || disabled) return;
    event.preventDefault();
    setDragging(false);
    addFiles(Array.from(event.dataTransfer.files));
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    if (attach === undefined || disabled) return;
    const pasted = Array.from(event.clipboardData.files);
    if (pasted.length === 0 || hasWords(event.clipboardData.getData("text/html"))) return;
    event.preventDefault();
    addFiles(pasted);
  }

  const panel = look === "panel";
  return (
    <ComposerContext.Provider value={value}>
      <div
        data-ui={panel ? "activity.composer" : "chat.composer"}
        data-channel={channel}
        data-dragging={dragging ? "" : undefined}
        onDragEnter={onDrag}
        onDragOver={onDrag}
        onDragLeave={onDrag}
        onDrop={onDrop}
        onPaste={onPaste}
        /* A container, so the send button follows the width of the COMPOSER, not of the
           screen: in a narrow side panel on a desk it is as tight as on a phone. */
        className={mergeClasses(
          "@container relative flex min-w-0 flex-col",
          panel ? "gap-4 rounded-box p-3" : "gap-3 border-t border-line bg-surface px-5 py-4",
          panel && channel === "note" && "bg-warn/10",
          dragging && "outline-2 outline-offset-2 outline-primary outline-dashed",
        )}
      >
        {attach === undefined ? null : (
          <input
            ref={chooser}
            type="file"
            hidden
            multiple={(attach.max ?? 2) > 1}
            accept={attach.accept}
            onChange={(event) => {
              addFiles(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
        )}
        {dragging ? (
          <p className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-box bg-surface/90 text-meta font-medium text-primary">
            {copy.chat.dropFiles}
          </p>
        ) : null}
        {children ?? <DefaultTree />}
      </div>
    </ComposerContext.Provider>
  );
}

function DefaultTree() {
  const { meta, state } = useComposer();
  const panel = meta.look === "panel";
  return (
    <>
      {state.kinds.length > 0 ? <Channel /> : null}
      {panel ? <Hint /> : null}
      <Replying />
      <Input />
      <Draft />
      <Toolbar>
        {meta.attach === undefined ? null : <Attach />}
        <Emoji />
        {meta.voice ? <Record /> : null}
        {meta.composerActions.length === 0 ? null : <Actions />}
        {meta.footer === undefined ? null : <div className="min-w-0">{meta.footer}</div>}
        <Spacer />
        {panel ? <Discard /> : null}
        <SendButton />
      </Toolbar>
    </>
  );
}

/** The ways of writing it, as a track of chips; the chosen one lifts. One way = its name. */
function Channel() {
  const { state, actions } = useComposer();
  const copy = useUiCopy();
  const kind = state.kind;
  if (kind === undefined) return null;
  if (state.kinds.length < 2) {
    const Icon = CHANNEL_ICON[state.channel];
    return (
      <p className="flex min-w-0 items-center gap-1.5 px-1.5 text-meta font-medium text-ink">
        <Icon
          className={mergeClasses("size-3.5 shrink-0", CHANNEL_MARK[state.channel])}
          aria-hidden
        />
        {kind.label}
      </p>
    );
  }
  return (
    <div
      role="group"
      aria-label={copy.activity.channel}
      className="flex min-w-0 flex-wrap gap-1.5 rounded-control bg-ink/6 p-1.5"
    >
      {state.kinds.map((one) => {
        const selected = one.id === kind.id;
        const oneChannel = channelOf(one);
        const Icon = CHANNEL_ICON[oneChannel];
        return (
          <button
            key={one.id}
            type="button"
            aria-pressed={selected}
            onClick={() => actions.setKind(one.id)}
            className={mergeClasses(
              CHIP,
              selected
                ? "bg-surface font-semibold text-ink shadow-raised"
                : "text-muted hover:bg-surface hover:text-ink",
            )}
          >
            <Icon
              className={mergeClasses("size-3.5 shrink-0", CHANNEL_MARK[oneChannel])}
              aria-hidden
            />
            {one.label}
          </button>
        );
      })}
    </div>
  );
}

/** Where this writing goes, and to whom — before it is sent, never after. */
function Hint() {
  const { state } = useComposer();
  const copy = useUiCopy();
  const kind = state.kind;
  if (kind === undefined) return null;
  const leaves = kind.internal !== true;
  const who =
    !leaves || kind.recipients === undefined
      ? null
      : kind.recipients.length === 0
        ? copy.activity.noRecipients
        : kind.recipients.join(" · ");
  const hint = kind.internal === true ? copy.activity.internalNote : kind.hint;
  if (hint === undefined && who === null) return null;
  return (
    <p className="flex min-w-0 items-start gap-1.5 text-micro text-muted">
      {kind.internal === true ? (
        <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
      ) : (
        <Users className="mt-px size-3.5 shrink-0" aria-hidden />
      )}
      <span className="min-w-0">
        {hint === undefined ? null : <span className="text-ink">{hint}</span>}
        {hint !== undefined && who !== null ? <span aria-hidden> · </span> : null}
        {who === null ? null : <span title={copy.activity.recipients}>{who}</span>}
      </span>
    </p>
  );
}

function Replying() {
  const { state, actions } = useComposer();
  const copy = useUiCopy();
  if (state.replying === undefined) return null;
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <MessageQuote reply={state.replying} />
      </div>
      {actions.cancelReply === undefined ? null : (
        <IconButton icon={X} label={copy.chat.cancelReply} onClick={actions.cancelReply} />
      )}
    </div>
  );
}

/** The box. Plain: Enter sends and «/» lists the composer's actions. Rich: the editor, with
 *  «@» when there are mentions. */
function Input() {
  const { state, actions, meta } = useComposer();
  const copy = useUiCopy();
  const listId = useId();
  const [active, setActive] = useState(0);
  const slash =
    !state.rich && meta.composerActions.length > 0 ? /^\/(\S*)$/.exec(state.text) : null;
  const query = slash?.[1]?.toLowerCase() ?? "";
  const offered =
    slash === null
      ? []
      : meta.composerActions.filter((action) => action.label.toLowerCase().includes(query));
  const open = offered.length > 0;
  const current = Math.min(active, Math.max(0, offered.length - 1));

  function choose(action: ComposerActionSpec) {
    actions.setText("");
    setActive(0);
    void actions.run(action);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (state.rich) return;
    if (open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((current + step + offered.length) % offered.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        const action = offered[current];
        if (action !== undefined) choose(action);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        actions.setText("");
        return;
      }
    }
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    event.preventDefault();
    void actions.submit();
  }

  if (state.rich) {
    return (
      <RichTextInput
        value={state.text}
        onChange={actions.setText}
        toolbar="basic"
        disabled={state.disabled || state.busy}
        aria-label={meta.label}
        placeholder={meta.placeholder}
        onEnter={() => void actions.submit()}
        insert={meta.insert}
        onInserted={meta.onInserted}
        mentions={meta.mentions}
      />
    );
  }
  return (
    <div className="relative min-w-0" onKeyDown={onKeyDown}>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={copy.chat.commands}
          className="absolute inset-x-0 bottom-full z-20 mb-1 flex max-h-60 flex-col overflow-y-auto rounded-ui-popover border border-ui-popover-border bg-ui-popover p-1 shadow-ui-popover"
        >
          {offered.map((action, index) => {
            const Icon = action.icon ?? LayoutTemplate;
            return (
              <li
                key={action.id}
                id={`${listId}-${action.id}`}
                role="option"
                aria-selected={index === current}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(action);
                }}
                className={mergeClasses(
                  "flex cursor-pointer items-start gap-2 rounded-control px-2 py-1.5",
                  index === current ? "bg-primary/10" : "hover:bg-ink/5",
                )}
              >
                <Icon className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
                <span className="flex min-w-0 flex-col">
                  <span className="text-meta text-ink">{action.label}</span>
                  {action.hint === undefined ? null : (
                    <span className="text-micro text-muted">{action.hint}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      <TextArea
        value={state.text}
        onChange={actions.setText}
        rows={meta.look === "panel" ? 3 : 2}
        disabled={state.disabled || state.busy}
        aria-label={meta.label}
        placeholder={meta.placeholder}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${offered[current]?.id ?? ""}` : undefined}
      />
    </div>
  );
}

/** What waits to go with the words: the files, the blocks, the voice note — each with its ×. */
function Draft() {
  const { state, actions } = useComposer();
  const copy = useUiCopy();
  const nothing =
    state.files.length === 0 &&
    state.blocks.length === 0 &&
    state.voice === undefined &&
    state.error === undefined;
  if (nothing) return null;
  const chip =
    "inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-control border border-line bg-surface py-0.5 pr-0.5 pl-2.5 text-micro text-ink";
  return (
    <div data-ui="chat.draft" className="flex min-w-0 flex-col gap-2">
      {state.voice === undefined ? null : (
        <div className="flex min-w-0 items-center gap-1.5">
          <VoiceNote
            src={state.voice.url}
            duration={state.voice.duration}
            peaks={state.voice.peaks}
          />
          <IconButton
            icon={X}
            label={fillCopy(copy.chat.remove, { name: copy.chat.voiceNote })}
            onClick={() => actions.setVoice(undefined)}
          />
        </div>
      )}
      {state.files.length === 0 && state.blocks.length === 0 ? null : (
        <ul className="flex min-w-0 flex-wrap gap-1.5">
          {state.files.map((file, index) => (
            <li key={`${file.name}-${String(index)}`} className={chip}>
              <Paperclip className="size-3 shrink-0 text-muted" aria-hidden />
              <span className="max-w-48 truncate">{file.name}</span>
              <span className="shrink-0 text-muted tabular-nums">
                {formatFileSize(file.size, copy.locale)}
              </span>
              <IconButton
                icon={X}
                size="sm"
                label={fillCopy(copy.chat.remove, { name: file.name })}
                onClick={() => actions.removeFile(index)}
              />
            </li>
          ))}
          {state.blocks.map((block, index) => {
            const name = blockSummary(block, {
              voiceNote: copy.chat.voiceNote,
              video: copy.chat.video,
            });
            return (
              <li key={`${block.kind}-${String(index)}`} className={chip}>
                <LayoutTemplate className="size-3 shrink-0 text-muted" aria-hidden />
                <span className="max-w-60 truncate">{name}</span>
                <IconButton
                  icon={X}
                  size="sm"
                  label={fillCopy(copy.chat.remove, { name })}
                  onClick={() => actions.removeBlock(index)}
                />
              </li>
            );
          })}
        </ul>
      )}
      {state.error === undefined ? null : (
        <p role="alert" className="text-micro text-bad">
          {state.error}
        </p>
      )}
    </div>
  );
}

function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-wrap items-center gap-1.5">{children}</div>;
}

/** Pushes what follows to the trailing edge. */
function Spacer() {
  return <div className="ml-auto" />;
}

function Attach() {
  const { state, meta } = useComposer();
  const copy = useUiCopy();
  if (meta.attach === undefined) return null;
  const full = state.files.length >= (meta.attach.max ?? Infinity);
  return (
    <IconButton
      icon={Paperclip}
      label={copy.chat.attach}
      disabled={state.disabled || state.busy || full}
      onClick={meta.chooseFiles}
    />
  );
}

function Emoji() {
  const { state, actions, meta } = useComposer();
  return (
    <EmojiPicker
      disabled={state.disabled || state.busy}
      placement="top start"
      emoji={meta.emoji}
      onPick={actions.insertEmoji}
    />
  );
}

function Record() {
  const { state, actions } = useComposer();
  if (state.voice !== undefined) return null;
  return (
    <VoiceRecorder disabled={state.disabled || state.busy} onRecorded={actions.setVoice} />
  );
}

/** The «+»: what the application lets a message carry. */
function Actions() {
  const { state, actions, meta } = useComposer();
  const copy = useUiCopy();
  if (meta.composerActions.length === 0) return null;
  return (
    <Menu
      label={copy.chat.addToMessage}
      icon={Plus}
      iconOnly
      chevron={false}
      size="sm"
      groups={[
        {
          options: meta.composerActions.map((action) => ({
            id: action.id,
            label: action.label,
            hint: action.hint,
            icon: action.icon,
            disabled: state.disabled || state.busy,
            onSelect: () => void actions.run(action),
          })),
        },
      ]}
    />
  );
}

function Discard() {
  const { state, actions } = useComposer();
  const copy = useUiCopy();
  if (state.empty) return null;
  return (
    <Button role="ghost" size="sm" destructive onClick={actions.discard}>
      {copy.activity.discard}
    </Button>
  );
}

function SendButton() {
  const { state, actions, meta } = useComposer();
  const copy = useUiCopy();
  if (meta.look === "panel") {
    return (
      /* Secondary: the panel sits beside the record, and the record's rail already holds the
         screen's one gold action (PRINCIPLES §2). */
      <Button
        role="secondary"
        size="sm"
        icon={state.channel === "note" ? Lock : Send}
        busy={state.busy}
        disabled={!state.ready && !state.busy}
        onClick={() => void actions.submit()}
      >
        {state.kind?.sendLabel ??
          (state.channel === "note" ? copy.activity.logNote : copy.activity.send)}
      </Button>
    );
  }
  return (
    <Button
      role="secondary"
      icon={Send}
      busy={state.busy}
      disabled={!state.ready && !state.busy}
      onClick={() => void actions.submit()}
    >
      {/* Below 20rem the word goes and the icon stays: the box keeps the room to write. */}
      <span className="sr-only @xs:not-sr-only">{copy.chat.send}</span>
    </Button>
  );
}

/** Where the next message is written. Without children, the whole composer; with them, only
 *  the parts written. */
export const ChatComposer = Object.assign(ComposerRoot, {
  Channel,
  Hint,
  Replying,
  Input,
  Draft,
  Toolbar,
  Spacer,
  Attach,
  Emoji,
  Record,
  Actions,
  Discard,
  Send: SendButton,
});
