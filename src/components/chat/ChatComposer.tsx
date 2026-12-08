"use client";

import { appendEmoji } from "@sincpro/web-ui/components/chat/emoji";
import { EmojiPicker } from "@sincpro/web-ui/components/chat/EmojiPicker";
import type { ChatReply } from "@sincpro/web-ui/components/chat/model";
import { MessageQuote } from "@sincpro/web-ui/components/chat/Quote";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { TextArea } from "@sincpro/web-ui/primitives/field/Field";
import { RichTextInput } from "@sincpro/web-ui/primitives/field/RichTextInput";
import { isRichTextEmpty } from "@sincpro/web-ui/primitives/value/richTextPlain";
import { Send, X } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useState } from "react";

/* ==================================================================== *
 *  THE COMPOSER — where the next message is written.
 *
 *  Context: in a chat, Enter sends and Shift+Enter starts a new line — that is
 *  the habit of every messenger, and a composer that makes Enter a line break
 *  makes people hunt for the send button. The IME's composition (a Japanese or
 *  a dictated word still being chosen) is NOT a send: Enter confirms the
 *  candidate, so it is ignored while `isComposing`.
 *
 *  Empty or blank text does not send. The text is cleared only after `onSend`
 *  is called, so a failed send can be retried by the application without the
 *  person retyping it — the application decides what a failure keeps.
 *
 *  `rich` swaps the box for the basic editor (bold, italic, lists, a link).
 *  What `onSend` then receives is HTML, and the application stores it with
 *  `format: "html"`. The emoji button writes into whichever box is open.
 *
 *  A reply is the application's: `onReply` on the thread tells it which message,
 *  it keeps that quote in `replying`, and on send it stores the quote on the new
 *  message. `footer` is where it puts anything else the box can carry — a file.
 * ==================================================================== */

export type ChatComposerProps = {
  /** The text, trimmed, when it is sent. HTML when `rich` is on. */
  onSend: (text: string) => void;
  /** The conversation is closed, or the application is not connected. */
  disabled?: boolean;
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
  /** Beside the emoji — an attach button, the files already chosen. */
  footer?: ReactNode;
};

export function ChatComposer({
  onSend,
  disabled = false,
  label,
  placeholder,
  rich = false,
  replying,
  onCancelReply,
  emoji,
  footer,
}: ChatComposerProps) {
  const copy = useUiCopy();
  const [text, setText] = useState("");
  const [insert, setInsert] = useState<string | undefined>(undefined);
  const name = label ?? copy.chat.composer;
  const hint = placeholder ?? copy.chat.placeholder;
  const empty = rich ? isRichTextEmpty(text) : text.trim() === "";
  const blocked = disabled || empty;

  function send() {
    if (blocked) return;
    onSend(rich ? text : text.trim());
    setText("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (rich) return;
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    /* Enter on the send button is that button's own click. Only the box sends from here. */
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    event.preventDefault();
    send();
  }

  function pick(emoji: string) {
    if (rich) {
      setInsert(emoji);
      return;
    }
    setText((current) => appendEmoji(current, emoji));
  }

  return (
    <div
      onKeyDown={onKeyDown}
      /* A container, so the send button follows the width of the COMPOSER, not of the
         screen: in a narrow side panel on a desk it is as tight as on a phone. */
      className="@container flex flex-col gap-4 border-t border-line bg-surface px-5 py-5"
    >
      {replying === undefined ? null : (
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <MessageQuote reply={replying} />
          </div>
          {onCancelReply === undefined ? null : (
            <IconButton icon={X} label={copy.chat.cancelReply} onClick={onCancelReply} />
          )}
        </div>
      )}
      {rich ? (
        <RichTextInput
          value={text}
          onChange={setText}
          toolbar="basic"
          disabled={disabled}
          aria-label={name}
          placeholder={hint}
          onEnter={send}
          insert={insert}
          onInserted={() => setInsert(undefined)}
        />
      ) : (
        <TextArea
          value={text}
          onChange={setText}
          rows={2}
          disabled={disabled}
          aria-label={name}
          placeholder={hint}
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <EmojiPicker disabled={disabled} placement="top start" emoji={emoji} onPick={pick} />
        {footer === undefined ? null : <div className="min-w-0">{footer}</div>}
        <div className="ml-auto">
          <Button role="secondary" icon={Send} disabled={blocked} onClick={send}>
            {/* Below 20rem the word goes and the icon stays: the box keeps the room to write.
                The word is still the button's name for a screen reader. */}
            <span className="sr-only @xs:not-sr-only">{copy.chat.send}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
