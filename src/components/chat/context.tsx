"use client";

import type { AttachmentFile } from "@sincpro/web-ui/components/attachments/files";
import type { BlockAction, MessageBlock } from "@sincpro/web-ui/components/chat/blocks";
import type { AnyMessage } from "@sincpro/web-ui/components/chat/model";
import type { MentionItem } from "@sincpro/web-ui/primitives/field/RichTextInput";
import type { LucideIcon } from "lucide-react";
import {
  type ComponentType,
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useRef,
} from "react";

/* ==================================================================== *
 *  THE CHAT'S CONTEXT — what every piece of a conversation reads, so the
 *  application says it ONCE and every piece obeys.
 *
 *  Context: a thread, its rows, the composer and a thread's side panel all need
 *  the same answers — what happens on a reaction, who draws a block of type
 *  «facturas.cobro», which actions a message offers, who can be mentioned. As
 *  props, each answer had to be threaded through three components, and a row of
 *  the application's own (`components.Message`) had no way to reach them.
 *  Fernando Rojo's «Composition Is All You Need» names the shape: a provider
 *  that holds the state and the actions, and parts that read it — never a
 *  component with twenty booleans (`isThread`, `isEditing`).
 *
 *  ── Nested providers merge ──────────────────────────────────────────
 *
 *  An application puts one at its root (the blocks it draws, the actions it
 *  offers) and a screen adds its own on top (this record's `onAction`). The inner
 *  one wins for each answer it gives; the registries are merged key by key. A
 *  thread's or a composer's own props win over both.
 *
 *  ── Performance: the callbacks do not re-render the rows ────────────
 *
 *  An application writes `onReact={(m, e) => …}` inline, a new function on every
 *  render. In the context value that would re-draw every memoized row on every
 *  keystroke of the composer. So the callbacks live in a ref and the value
 *  carries a stable caller and WHICH callbacks exist — a boolean changes rarely.
 * ==================================================================== */

/** What `onAction` receives: which message, which of its blocks, which button. */
export type BlockActionEvent = {
  message: AnyMessage;
  block: MessageBlock;
  action: BlockAction;
};

/** What a block of the application's own receives. */
export type BlockRendererProps = {
  block: MessageBlock;
  message: AnyMessage;
  /** Run one of the block's actions — the same `onAction` the built-in blocks call. */
  act: (action: BlockAction) => Promise<void>;
};

/** An action a message offers, declared once: it shows in the floating bar's ⋯, in the
 *  message's context menu and wherever the application lists them. */
export type MessageActionSpec = {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** Only for the messages this answers true for — «Convertir en tarea» on the others'. */
  when?: (message: AnyMessage) => boolean;
  danger?: boolean;
  run: (message: AnyMessage) => void;
};

/** What a composer action hands back: the blocks it adds to the draft before sending. */
export type ComposerActionResult = MessageBlock | readonly MessageBlock[] | void;

/** Something the composer can put in a message — «Programar reunión», «Adjuntar factura»,
 *  «Pedir aprobación». It opens what the application wants (a composer modal, a chooser)
 *  and resolves with the block to add; the person sees it in the draft and sends it. The
 *  same list answers «/» in the box. */
export type ComposerActionSpec = {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** The line under it in the menu: what it adds. */
  hint?: string;
  run: () => ComposerActionResult | Promise<ComposerActionResult>;
};

/** The pieces an application may draw its own way. Each reads the message it draws with
 *  `useMessage()` and composes `MessageView.*`. */
export type ChatComponents = {
  /** A row of the thread. */
  Message?: ComponentType;
  /** The separator between days. */
  DayRule?: ComponentType<{ label: string }>;
};

/** Undo for a delete: the function that brings it back, or nothing. */
export type DeleteResult = void | (() => void) | Promise<void | (() => void)>;

/**
 * The answers of a conversation. `M` is the message they receive: a `ChatThread` hands its
 * own `ChatMessage` back (its `at` a `Date`), so a handler typed for it keeps compiling; a
 * provider over both the chat and the record's activity takes the loose `AnyMessage`.
 */
export type ChatCallbacks<M extends AnyMessage = AnyMessage> = {
  /** A block's button was pressed. A promise keeps the button busy until it settles. */
  onAction?: (event: BlockActionEvent) => void | Promise<unknown>;
  /** Add this emoji to the message, or take it back. Absent = the reactions are read. */
  onReact?: (message: M, emoji: string) => void;
  /** Start an answer to this message, quoting it. */
  onReply?: (message: M) => void;
  /** Open this message's thread. Present = «Responder en hilo» and the summary are buttons. */
  onOpenThread?: (message: M) => void;
  /** Save the new text of a message. Offered on the viewer's own messages. */
  onEdit?: (message: M, body: string) => void | Promise<unknown>;
  /** Delete a message. Return how to bring it back, and the notice offers «Deshacer» —
   *  never «¿Estás seguro?» (PRINCIPLES §7). Offered on the viewer's own messages. */
  onDelete?: (message: M) => DeleteResult;
  /** Send again a message that failed. */
  onRetry?: (message: M) => void;
  /** Pin it or unpin it. */
  onPin?: (message: M, pinned: boolean) => void;
  /** Open a file a message carries. WHERE it opens is the application's. */
  onOpenFile?: (file: AttachmentFile, message: M) => void;
  /** Download a file by code (a signed URL). Without it a file with a `url` downloads by link. */
  onDownloadFile?: (file: AttachmentFile, message: M) => void | Promise<unknown>;
};

export type ChatConfig<M extends AnyMessage = AnyMessage> = ChatCallbacks<M> & {
  /** Who draws each custom block's `type` — or replaces a built-in kind («record»). */
  blocks?: Readonly<Record<string, ComponentType<BlockRendererProps>>>;
  /** Pieces drawn the application's way. */
  components?: ChatComponents;
  /** The application's own actions on a message. */
  messageActions?: readonly MessageActionSpec[];
  /** What the composer can add to a message. */
  composerActions?: readonly ComposerActionSpec[];
  /** Who «@» offers, for what was typed. The rich box draws them. */
  mentions?: (query: string) => readonly MentionItem[] | Promise<readonly MentionItem[]>;
  /** The characters the reaction and emoji buttons offer. */
  emoji?: readonly string[];
  /** The «now» the days and the relative times count from — a story's fixed clock. */
  now?: Date;
  /** Callbacks the provider around gave that do NOT apply here — the answers inside a thread
   *  take no thread of their own: `without={["onOpenThread"]}`. */
  without?: readonly (keyof ChatCallbacks)[];
};

const CALLBACKS = [
  "onAction",
  "onReact",
  "onReply",
  "onOpenThread",
  "onEdit",
  "onDelete",
  "onRetry",
  "onPin",
  "onOpenFile",
  "onDownloadFile",
] as const satisfies readonly (keyof ChatCallbacks)[];

type CallbackName = (typeof CALLBACKS)[number];

/** Which callbacks the application gave — what decides whether a button is drawn. */
export type ChatAbilities = Readonly<Record<CallbackName, boolean>>;

/** What the pieces read. `call` is stable for the provider's life; it runs the LATEST
 *  callback the application passed. */
export type ChatContextValue = {
  has: ChatAbilities;
  call: Required<ChatCallbacks>;
  blocks: NonNullable<ChatConfig["blocks"]>;
  components: ChatComponents;
  messageActions: readonly MessageActionSpec[];
  composerActions: readonly ComposerActionSpec[];
  mentions: ChatConfig["mentions"];
  emoji: ChatConfig["emoji"];
  now: Date | undefined;
};

const ChatContext = createContext<ChatContextValue | null>(null);

const NOTHING: ChatAbilities = Object.fromEntries(
  CALLBACKS.map((name) => [name, false]),
) as ChatAbilities;

const EMPTY_VALUE: ChatContextValue = {
  has: NOTHING,
  call: Object.fromEntries(CALLBACKS.map((name) => [name, () => undefined])) as never,
  blocks: {},
  components: {},
  messageActions: [],
  composerActions: [],
  mentions: undefined,
  emoji: undefined,
  now: undefined,
};

/**
 * Merges this config over the one around it and returns what the pieces read. Used by
 * `ChatProvider`, and by `ChatThread`, `ChatComposer` and `Activity` for their own props —
 * which is why a preset still works alone, with no provider above.
 */
export function useChatScope(own: ChatConfig): ChatContextValue {
  const outer = useContext(ChatContext);
  /* The latest callbacks: own over outer. Read at call time, never captured at render. */
  const latest = useRef<{ own: ChatConfig; outer: ChatContextValue | null }>({ own, outer });
  latest.current = { own, outer };

  const off = own.without ?? [];
  const flags = CALLBACKS.map(
    (name) => !off.includes(name) && (own[name] !== undefined || outer?.has[name] === true),
  );
  const flagKey = flags.map((on) => (on ? "1" : "0")).join("");

  /* Rebuilt only when the SET of abilities changes, read from its key: a new inline callback
     every render must not re-render every row. */
  const has = useMemo(
    () =>
      Object.fromEntries(
        CALLBACKS.map((name, i) => [name, flagKey[i] === "1"]),
      ) as ChatAbilities,
    [flagKey],
  );

  const call = useMemo(
    () =>
      Object.fromEntries(
        CALLBACKS.map((name) => [
          name,
          (...args: unknown[]) => {
            const { own: mine, outer: around } = latest.current;
            const fn = (mine[name] ?? undefined) as
              ((...a: unknown[]) => unknown) | undefined;
            if (fn !== undefined) return fn(...args);
            const inherited = around?.call[name] as
              ((...a: unknown[]) => unknown) | undefined;
            return inherited?.(...args);
          },
        ]),
      ) as unknown as Required<ChatCallbacks>,
    [],
  );

  const base = outer ?? EMPTY_VALUE;
  const blocks = useMemo(
    () => (own.blocks === undefined ? base.blocks : { ...base.blocks, ...own.blocks }),
    [base.blocks, own.blocks],
  );
  const components = useMemo(
    () =>
      own.components === undefined
        ? base.components
        : { ...base.components, ...own.components },
    [base.components, own.components],
  );
  const messageActions = own.messageActions ?? base.messageActions;
  const composerActions = own.composerActions ?? base.composerActions;
  const mentions = own.mentions ?? base.mentions;
  const emoji = own.emoji ?? base.emoji;
  const nowTime = (own.now ?? base.now)?.getTime();

  return useMemo(
    () => ({
      has,
      call,
      blocks,
      components,
      messageActions,
      composerActions,
      mentions,
      emoji,
      now: nowTime === undefined ? undefined : new Date(nowTime),
    }),
    [
      has,
      call,
      blocks,
      components,
      messageActions,
      composerActions,
      mentions,
      emoji,
      nowTime,
    ],
  );
}

/** Says the conversation's answers once, for every piece under it. */
export function ChatProvider({ children, ...config }: ChatConfig & { children: ReactNode }) {
  const value = useChatScope(config);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

/** Hands a scope already merged down to the pieces — what a preset does with its props. */
export function ChatScope({
  value,
  children,
}: {
  value: ChatContextValue;
  children: ReactNode;
}) {
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

/** What the conversation answers: the abilities, the stable caller, the registries. Works
 *  without a provider: nothing is offered, everything is read. */
export function useChat(): ChatContextValue {
  return useContext(ChatContext) ?? EMPTY_VALUE;
}
