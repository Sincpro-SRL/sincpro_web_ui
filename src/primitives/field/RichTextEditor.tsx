"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { emailHref, telHref, urlHref } from "@sincpro/web-ui/primitives/field/contact";
import { PopoverTrigger } from "@sincpro/web-ui/primitives/overlay/PopoverTrigger";
import { Toolbar, ToolbarSeparator } from "@sincpro/web-ui/primitives/toolbar/Toolbar";
import {
  EMBED_IFRAME_ATTRIBUTES,
  embedOf,
  type EmbedProvider,
  isRichTextUri,
} from "@sincpro/web-ui/primitives/value/richTextPolicy";
import Image from "@tiptap/extension-image";
import Mention from "@tiptap/extension-mention";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { type Editor, EditorContent, Node, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table,
  TextQuote,
  Underline,
  Undo2,
  Video,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/* ==================================================================== *
 *  THE RICH-TEXT EDITOR — Tiptap underneath, the system on top.
 *
 *  Loaded only when a `RichTextInput` is EDITED (see `RichTextInput.tsx`):
 *  ProseMirror is the heaviest thing a form can carry, and a record read a
 *  hundred times and edited once should not pay for it a hundred times.
 *
 *  Tiptap is headless, which is why it was chosen: the toolbar is the system's
 *  `Toolbar` of `IconButton`s (one Tab stop, arrows inside, each with its name
 *  and its pressed state), the link form is a `PopoverTrigger`, and the content
 *  is styled by the same `rich-text` utility that reads it. HTML in, HTML out —
 *  what an Odoo `html` field stores.
 *
 *  ── Pictures and videos, when the application opts in ──────────────
 *
 *  `images` hands each picture — chosen from the toolbar, pasted or dropped —
 *  to the application's `upload`, which stores it and answers its address; the
 *  editor never inlines a file as base64 (a note is not a file store). While a
 *  picture travels, the button turns busy and the field says so; a failed upload
 *  says it right there, under the text, where it happened. `embeds` adds the
 *  player of a video by its address; what an address becomes, and which hosts
 *  count, is the policy's (`richTextPolicy.ts`), the same one that cleans it
 *  when it is read.
 * ==================================================================== */

export type MentionItem = { id: string; label: string };

/** Pictures in the text: the application stores each file and answers where it lives. */
export type RichTextImages = {
  /** Store the picture; answer its address (relative is fine: `/v1/media/12`) and,
   *  if it has one, its description. A thrown `Error`'s message is shown as the failure. */
  upload: (file: File) => Promise<{ src: string; alt?: string }>;
};

export type RichTextEditorProps = {
  id: string | undefined;
  labelledBy: string | undefined;
  describedBy: string | undefined;
  invalid: boolean;
  ariaLabel: string | undefined;
  value: string;
  onChange: ((html: string) => void) | undefined;
  placeholder: string | undefined;
  disabled: boolean;
  toolbar: "full" | "basic" | "none";
  mentions:
    ((query: string) => readonly MentionItem[] | Promise<readonly MentionItem[]>) | undefined;
  images?: RichTextImages | undefined;
  embeds?: readonly EmbedProvider[] | undefined;
  /** Enter sends. Shift+Enter stays a new paragraph. Absent = Enter is a new paragraph,
   *  which is what a form field wants. */
  onEnter?: (() => void) | undefined;
  /** Inserted at the caret, then reported so the caller can clear it. An emoji from outside
   *  the editor: the editor does not watch the value for a character that was already there. */
  insert?: string | undefined;
  onInserted?: (() => void) | undefined;
};

const PROVIDER_NAME: Record<EmbedProvider, string> = { youtube: "YouTube", vimeo: "Vimeo" };

/** A video's player as one block: drawn as `<div data-embed><iframe></div>`, read back only
 *  from an address the policy turns into an allowed player. */
function embedNode(providers: readonly EmbedProvider[], title: (provider: string) => string) {
  const read = (element: HTMLElement) => {
    const frame = element.tagName === "IFRAME" ? element : element.querySelector("iframe");
    const found = embedOf(frame?.getAttribute("src") ?? "", providers);
    return found === null ? false : { src: found.src, provider: found.provider };
  };
  return Node.create({
    name: "embed",
    group: "block",
    atom: true,
    draggable: true,
    addAttributes: () => ({ src: { default: null }, provider: { default: null } }),
    parseHTML: () => [
      { tag: "div[data-embed]", getAttrs: read },
      { tag: "iframe[src]", getAttrs: read },
    ],
    renderHTML: ({ node }) => {
      const provider = String(node.attrs["provider"]) as EmbedProvider;
      return [
        "div",
        { "data-embed": provider },
        [
          "iframe",
          {
            src: node.attrs["src"],
            title: title(PROVIDER_NAME[provider] ?? provider),
            ...EMBED_IFRAME_ATTRIBUTES,
          },
        ],
      ];
    },
  });
}

/** The pictures among some files — what a paste or a drop hands over. */
function imagesIn(files: FileList | null | undefined): File[] {
  return [...(files ?? [])].filter((file) => file.type.startsWith("image/"));
}

/** What the suggestion plugin hands over while «@…» is being typed. */
type Asking = {
  items: readonly MentionItem[];
  rect: DOMRect | null;
  pick: (item: MentionItem) => void;
};

/** A link address as people write it: a website, an email, a phone — or nothing valid. */
function linkHref(text: string): string | null {
  const clean = text.trim();
  if (clean === "") return null;
  if (clean.includes("@") && !clean.includes("/"))
    return emailHref(clean.replace(/^mailto:/i, ""));
  if (/^(?:tel:)?\+?[\d\s().-]{6,}$/i.test(clean)) return telHref(clean);
  return urlHref(clean);
}

function LinkForm({ editor, close }: { editor: Editor; close: () => void }) {
  const copy = useUiCopy().richText;
  const current = (editor.getAttributes("link")["href"] as string | undefined) ?? "";
  const [text, setText] = useState(current);
  const [tried, setTried] = useState(false);
  const inputId = useId();
  const href = linkHref(text);

  const apply = () => {
    setTried(true);
    if (href === null) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    close();
  };

  return (
    <form
      className="flex w-72 max-w-full flex-col gap-2"
      onSubmit={(event) => {
        /* For React the window is inside the form that opened it: this is not its submit. */
        event.stopPropagation();
        event.preventDefault();
        apply();
      }}
    >
      <label htmlFor={inputId} className="text-micro font-medium text-muted">
        {copy.linkUrl}
      </label>
      <input
        id={inputId}
        value={text}
        autoFocus
        inputMode="url"
        spellCheck={false}
        aria-invalid={tried && href === null}
        aria-describedby={tried && href === null ? `${inputId}-error` : undefined}
        onChange={(event) => setText(event.target.value)}
        className="h-(--size-control-md) w-full min-w-0 rounded-control border border-line-strong bg-surface px-2.5 text-meta text-ink outline-0 focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
      {tried && href === null ? (
        <p id={`${inputId}-error`} role="alert" className="text-micro text-danger">
          {copy.badLink}
        </p>
      ) : null}
      <div className="flex items-center justify-end gap-2">
        {current === "" ? null : (
          <Button
            role="ghost"
            size="sm"
            onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              close();
            }}
          >
            {copy.removeLink}
          </Button>
        )}
        <Button role="secondary" size="sm" type="submit">
          {copy.applyLink}
        </Button>
      </div>
    </form>
  );
}

function VideoForm({
  editor,
  providers,
  close,
}: {
  editor: Editor;
  providers: readonly EmbedProvider[];
  close: () => void;
}) {
  const copy = useUiCopy().richText;
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const inputId = useId();
  const found = embedOf(text, providers);

  const apply = () => {
    setTried(true);
    if (found === null) return;
    editor.chain().focus().insertContent({ type: "embed", attrs: found }).run();
    close();
  };

  return (
    <form
      className="flex w-72 max-w-full flex-col gap-2"
      onSubmit={(event) => {
        /* For React the window is inside the form that opened it: this is not its submit. */
        event.stopPropagation();
        event.preventDefault();
        apply();
      }}
    >
      <label htmlFor={inputId} className="text-micro font-medium text-muted">
        {copy.videoUrl}
      </label>
      <input
        id={inputId}
        value={text}
        autoFocus
        inputMode="url"
        spellCheck={false}
        aria-invalid={tried && found === null}
        aria-describedby={tried && found === null ? `${inputId}-error` : undefined}
        onChange={(event) => setText(event.target.value)}
        className="h-(--size-control-md) w-full min-w-0 rounded-control border border-line-strong bg-surface px-2.5 text-meta text-ink outline-0 focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
      {tried && found === null ? (
        <p id={`${inputId}-error`} role="alert" className="text-micro text-danger">
          {fillCopy(copy.badVideo, {
            providers: providers.map((one) => PROVIDER_NAME[one]).join(", "),
          })}
        </p>
      ) : null}
      <div className="flex items-center justify-end gap-2">
        <Button role="secondary" size="sm" type="submit">
          {copy.insertVideo}
        </Button>
      </div>
    </form>
  );
}

/** What the bar offers beyond formatting, when the application opted in. */
type Media = {
  /** Opens the file chooser; absent without `images`. */
  pickImage: (() => void) | undefined;
  uploading: boolean;
  embeds: readonly EmbedProvider[] | undefined;
};

function Bar({ editor, full, media }: { editor: Editor; full: boolean; media: Media }) {
  const copy = useUiCopy().richText;
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();
  const toggle = (label: string, icon: typeof Bold, pressed: boolean, run: () => void) => (
    <IconButton
      key={label}
      icon={icon}
      label={label}
      aria-pressed={pressed}
      disabled={!editor.isEditable}
      /* Keeps the selection: a press that blurred the editor would format nothing. */
      onMouseDown={(event) => event.preventDefault()}
      onClick={run}
    />
  );

  return (
    <div className="border-b border-line px-1 py-1">
      <Toolbar label={copy.toolbar}>
        {toggle(copy.bold, Bold, on.bold, () => chain().toggleBold().run())}
        {toggle(copy.italic, Italic, on.italic, () => chain().toggleItalic().run())}
        {full
          ? toggle(copy.underline, Underline, on.underline, () =>
              chain().toggleUnderline().run(),
            )
          : null}
        {full
          ? toggle(copy.strike, Strikethrough, on.strike, () => chain().toggleStrike().run())
          : null}
        <ToolbarSeparator />
        {full
          ? toggle(copy.heading, Heading2, on.h2, () =>
              chain().toggleHeading({ level: 2 }).run(),
            )
          : null}
        {full
          ? toggle(copy.subheading, Heading3, on.h3, () =>
              chain().toggleHeading({ level: 3 }).run(),
            )
          : null}
        {toggle(copy.bulletList, List, on.bullet, () => chain().toggleBulletList().run())}
        {toggle(copy.orderedList, ListOrdered, on.ordered, () =>
          chain().toggleOrderedList().run(),
        )}
        {full
          ? toggle(copy.quote, TextQuote, on.quote, () => chain().toggleBlockquote().run())
          : null}
        <ToolbarSeparator />
        <PopoverTrigger
          title={copy.link}
          trigger={
            <IconButton
              icon={LinkIcon}
              label={copy.link}
              aria-pressed={on.link}
              disabled={!editor.isEditable}
            />
          }
        >
          {(close) => <LinkForm editor={editor} close={close} />}
        </PopoverTrigger>
        {media.pickImage === undefined ? null : (
          <IconButton
            icon={ImagePlus}
            label={copy.image}
            busy={media.uploading}
            disabled={!editor.isEditable}
            onMouseDown={(event) => event.preventDefault()}
            onClick={media.pickImage}
          />
        )}
        {media.embeds === undefined || media.embeds.length === 0 ? null : (
          <PopoverTrigger
            title={copy.video}
            trigger={
              <IconButton icon={Video} label={copy.video} disabled={!editor.isEditable} />
            }
          >
            {(close) => (
              <VideoForm editor={editor} providers={media.embeds ?? []} close={close} />
            )}
          </PopoverTrigger>
        )}
        {full ? (
          <IconButton
            icon={Table}
            label={copy.table}
            disabled={!editor.isEditable}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() =>
              chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }
          />
        ) : null}
        {full ? (
          <>
            <ToolbarSeparator />
            <IconButton
              icon={Undo2}
              label={copy.undo}
              disabled={!on.undo}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => chain().undo().run()}
            />
            <IconButton
              icon={Redo2}
              label={copy.redo}
              disabled={!on.redo}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => chain().redo().run()}
            />
            <IconButton
              icon={RemoveFormatting}
              label={copy.clear}
              disabled={!editor.isEditable}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => chain().unsetAllMarks().clearNodes().run()}
            />
          </>
        ) : null}
      </Toolbar>
    </div>
  );
}

/** The list that opens on «@»: fixed under the caret, moved through from the editor. */
function MentionList({
  asking,
  active,
  listId,
}: {
  asking: Asking;
  active: number;
  listId: string;
}) {
  const copy = useUiCopy().richText;
  const rect = asking.rect;
  if (rect === null) return null;
  return (
    <ul
      id={listId}
      role="listbox"
      aria-label={copy.mentions}
      data-ui="popover"
      className="fixed z-50 flex w-64 flex-col rounded-ui-popover border border-ui-popover-border bg-ui-popover p-1 shadow-ui-popover"
      style={{ left: rect.left, top: rect.bottom + 4 }}
    >
      {asking.items.length === 0 ? (
        <li
          role="option"
          aria-selected={false}
          aria-disabled
          className="px-2 py-1 text-meta text-muted"
        >
          {copy.noMatches}
        </li>
      ) : (
        asking.items.map((item, index) => (
          <li
            key={item.id}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            onMouseDown={(event) => {
              event.preventDefault();
              asking.pick(item);
            }}
            className={`cursor-default rounded-control px-2 py-1 text-meta text-ink ${
              index === active ? "bg-ui-option-active" : ""
            }`}
          >
            {item.label}
          </li>
        ))
      )}
    </ul>
  );
}

export function RichTextEditor({
  id,
  labelledBy,
  describedBy,
  invalid,
  ariaLabel,
  value,
  onChange,
  placeholder,
  disabled,
  toolbar,
  mentions,
  images,
  embeds,
  onEnter,
  insert,
  onInserted,
}: RichTextEditorProps) {
  const copy = useUiCopy().richText;
  const changed = useRef(onChange);
  changed.current = onChange;
  const searching = useRef(mentions);
  searching.current = mentions;
  /* `useEditor` keeps `editorProps` from the first render, so Enter and the insert callback
     are read through refs — the same way `onChange` already is. */
  const enterRef = useRef(onEnter);
  enterRef.current = onEnter;
  const insertedRef = useRef(onInserted);
  insertedRef.current = onInserted;

  /* Pictures on their way to the application: how many, and the last failure. */
  const [uploading, setUploading] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  /* Set below once the editor exists; the paste and drop handlers are fixed at creation. */
  const uploadRef = useRef<((files: File[], at: number | null) => void) | null>(null);

  const [asking, setAsking] = useState<Asking | null>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  activeRef.current = active;
  const askingRef = useRef<Asking | null>(null);
  askingRef.current = asking;
  const listId = useId();

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    content: value,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
      }),
      TableKit.configure({ table: { resizable: false } }),
      ...(placeholder === undefined ? [] : [Placeholder.configure({ placeholder })]),
      ...(images === undefined ? [] : [Image.configure({ allowBase64: false })]),
      ...(embeds === undefined || embeds.length === 0
        ? []
        : [embedNode(embeds, (provider) => fillCopy(copy.videoTitle, { provider }))]),
      ...(mentions === undefined
        ? []
        : [
            Mention.configure({
              HTMLAttributes: { "data-type": "mention" },
              renderText: ({ node }) => `@${String(node.attrs["label"] ?? node.attrs["id"])}`,
              suggestion: {
                char: "@",
                items: async ({ query }) => [...((await searching.current?.(query)) ?? [])],
                render: () => {
                  const show = (
                    props: SuggestionProps<MentionItem, { id: string; label: string }>,
                  ) => {
                    setActive(0);
                    setAsking({
                      items: props.items,
                      rect: props.clientRect?.() ?? null,
                      pick: (item) => props.command({ id: item.id, label: item.label }),
                    });
                  };
                  return {
                    onStart: show,
                    onUpdate: show,
                    onExit: () => setAsking(null),
                    onKeyDown: ({ event }: SuggestionKeyDownProps) => {
                      const now = askingRef.current;
                      if (now === null) return false;
                      const count = now.items.length;
                      if (event.key === "Escape") {
                        setAsking(null);
                        return true;
                      }
                      if (count === 0) return false;
                      if (event.key === "ArrowDown") {
                        setActive((activeRef.current + 1) % count);
                        return true;
                      }
                      if (event.key === "ArrowUp") {
                        setActive((activeRef.current - 1 + count) % count);
                        return true;
                      }
                      if (event.key === "Enter" || event.key === "Tab") {
                        const item = now.items[activeRef.current];
                        if (item !== undefined) now.pick(item);
                        return true;
                      }
                      return false;
                    },
                  };
                },
              },
            }),
          ]),
    ],
    editorProps: {
      handleKeyDown: (_view, event) => {
        /* A mention list that is open owns Enter: it picks the person, it does not send. */
        if (askingRef.current !== null) return false;
        if (event.key !== "Enter" || event.shiftKey || event.isComposing) return false;
        const send = enterRef.current;
        if (send === undefined) return false;
        event.preventDefault();
        send();
        return true;
      },
      handlePaste: (_view, event) => {
        const files = imagesIn(event.clipboardData?.files);
        if (files.length === 0 || uploadRef.current === null) return false;
        event.preventDefault();
        uploadRef.current(files, null);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = imagesIn(event.dataTransfer?.files);
        if (moved || files.length === 0 || uploadRef.current === null) return false;
        event.preventDefault();
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
        uploadRef.current(files, at?.pos ?? null);
        return true;
      },
      attributes: {
        class: "rich-text min-h-24 max-h-96 overflow-y-auto px-2.5 py-2 outline-0",
        role: "textbox",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor: e }) => changed.current?.(e.isEmpty ? "" : e.getHTML()),
  });

  /* The field's wiring on the editable element itself — React Aria-style ids from `Field`,
     kept in step when they change (an error appears, the label is renamed). */
  useEffect(() => {
    const dom = editor?.view.dom;
    if (dom === undefined) return;
    const set = (name: string, next: string | undefined) =>
      next === undefined ? dom.removeAttribute(name) : dom.setAttribute(name, next);
    set("id", id);
    set("aria-labelledby", labelledBy);
    set("aria-label", labelledBy === undefined ? (ariaLabel ?? placeholder) : undefined);
    set("aria-describedby", describedBy);
    set("aria-invalid", invalid ? "true" : undefined);
    set("aria-controls", asking === null ? undefined : listId);
    set(
      "aria-activedescendant",
      asking === null || asking.items.length === 0 ? undefined : `${listId}-${active}`,
    );
  }, [
    editor,
    id,
    labelledBy,
    describedBy,
    invalid,
    ariaLabel,
    placeholder,
    asking,
    active,
    listId,
  ]);

  /* Without emitting: tiptap's `setEditable` tells an `update` by default, and on mount that
     handed the field its own serialization of the stored HTML as if the person had typed it —
     every record with a rich text opened asking to be saved (#99). */
  useEffect(() => editor?.setEditable(!disabled, false), [editor, disabled]);

  /* One picture after another, in the order given; each goes in where the caret is when it
     arrives (or where it was dropped), so typing meanwhile is not lost. */
  uploadRef.current =
    editor === null || images === undefined
      ? null
      : (files, at) => {
          if (!editor.isEditable) return;
          setFailure(null);
          setUploading((count) => count + 1);
          void (async () => {
            let place = at;
            try {
              for (const file of files) {
                const stored = await images.upload(file);
                if (!isRichTextUri(stored.src)) throw new Error(copy.imageFailed);
                const node = {
                  type: "image",
                  attrs: { src: stored.src, alt: stored.alt ?? "" },
                };
                if (editor.isDestroyed) return;
                if (place === null) editor.chain().focus().insertContent(node).run();
                else {
                  const inside = Math.min(place, editor.state.doc.content.size);
                  editor.chain().insertContentAt(inside, node).run();
                  place = editor.state.selection.to;
                }
              }
            } catch (error) {
              setFailure(
                error instanceof Error && error.message !== ""
                  ? error.message
                  : copy.imageFailed,
              );
            } finally {
              setUploading((count) => count - 1);
            }
          })();
        };

  /* A value written from outside (a reset, a suggestion applied) replaces the content — but
     never while the person is typing, which would move their caret. An empty value is the
     exception: Enter just sent, or they discarded, and the box has to go even though it
     still has the focus. */
  useEffect(() => {
    if (editor === null) return;
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (current === value) return;
    if (editor.isFocused && value !== "") return;
    editor.commands.setContent(value === "" ? "" : value, { emitUpdate: false });
  }, [editor, value]);

  /* The same emoji twice has to insert twice, so the caller clears `insert` between them.
     The ref remembers the one already applied: React runs an effect twice in development,
     and the second pass must not write the character again. */
  const appliedInsert = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (insert === undefined || insert === "") {
      appliedInsert.current = undefined;
      return;
    }
    if (editor === null || appliedInsert.current === insert) return;
    appliedInsert.current = insert;
    /* At the end of a word the emoji would glue to it («hola👍»). A space belongs in front
       when the character before the caret is not already a space or a new line. */
    const from = editor.state.selection.from;
    const before = from > 0 ? editor.state.doc.textBetween(from - 1, from, "\n", "\n") : "";
    const gap = before !== "" && !/\s/.test(before) ? " " : "";
    editor.chain().focus().insertContent(`${gap}${insert}`).run();
    insertedRef.current?.();
  }, [editor, insert]);

  const media: Media = {
    pickImage: images === undefined ? undefined : () => fileInput.current?.click(),
    uploading: uploading > 0,
    embeds,
  };

  return (
    <div
      aria-busy={uploading > 0 ? true : undefined}
      className={`w-full min-w-0 overflow-clip rounded-control border bg-surface transition-colors duration-(--duration-instant) focus-within:outline-2 focus-within:outline-offset-2 ${
        invalid
          ? "border-danger focus-within:outline-danger"
          : "border-line-strong focus-within:border-primary focus-within:outline-primary"
      } ${disabled ? "bg-ground text-muted" : ""}`}
    >
      {editor === null || toolbar === "none" ? null : (
        <Bar editor={editor} full={toolbar === "full"} media={media} />
      )}
      {images === undefined ? null : (
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const files = imagesIn(event.target.files);
            event.target.value = "";
            if (files.length > 0) uploadRef.current?.(files, null);
          }}
        />
      )}
      <EditorContent editor={editor} />
      {/* Present before anything is said, so the screen reader hears it when it is. */}
      {images === undefined ? null : (
        <p
          role="status"
          className={
            uploading > 0
              ? "border-t border-line px-2.5 py-1 text-micro text-muted"
              : "sr-only"
          }
        >
          {uploading > 0 ? copy.imageUploading : ""}
        </p>
      )}
      {failure === null ? null : (
        <p role="alert" className="border-t border-line px-2.5 py-1 text-micro text-danger">
          {failure}
        </p>
      )}
      {asking === null ? null : (
        <MentionList asking={asking} active={active} listId={listId} />
      )}
    </div>
  );
}
