"use client";

import { useChat } from "@sincpro/web-ui/components/chat/context";
import type { AnyMessage } from "@sincpro/web-ui/components/chat/model";
import { useBusy } from "@sincpro/web-ui/foundations/busy";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { TextArea } from "@sincpro/web-ui/primitives/field/Field";
import { RichTextInput } from "@sincpro/web-ui/primitives/field/RichTextInput";
import { isRichTextEmpty } from "@sincpro/web-ui/primitives/value/richTextPlain";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

/* The words of a message, edited in place. Its own module, reached with `lazy(import())`:
   the rich editor brings the HTML reader and DOMPurify, and a record's first load draws
   messages, it does not edit them. */

export function EditBox({
  message,
  onDone: close,
}: {
  message: AnyMessage;
  onDone: () => void;
}) {
  const copy = useUiCopy();
  const box = useRef<HTMLDivElement>(null);
  /* The focus goes back to the message BEFORE the box goes away: a box removed with the
     focus inside it blurs in the middle of React's commit, and the updates after it are
     lost. And a keyboard lands where it was — on the message it edited. */
  const onDone = () => {
    box.current?.closest<HTMLElement>('[data-ui="chat.message"]')?.focus();
    close();
  };
  const { call } = useChat();
  const rich = message.format === "html";
  const [text, setText] = useState(message.body);
  const { isBusy, run } = useBusy();
  const empty = rich ? isRichTextEmpty(text) : text.trim() === "";

  async function save() {
    if (empty) return;
    try {
      await run(async () => {
        await call.onEdit(message, rich ? text : text.trim());
        onDone();
      });
    } catch {
      /* It failed: the words stay, so they can be saved again. */
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onDone();
      return;
    }
    if (rich || event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing)
      return;
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    event.preventDefault();
    void save();
  }

  /* The box takes the focus when it opens: «Editar» was pressed to write, and the words
     are where the caret goes, not the button that no longer exists. */
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("textarea, [contenteditable=true]")?.focus();
  }, []);

  return (
    <div ref={box} className="flex min-w-0 flex-col gap-2" onKeyDown={onKeyDown}>
      {rich ? (
        <RichTextInput
          value={text}
          onChange={setText}
          toolbar="basic"
          aria-label={copy.chat.editLabel}
          onEnter={() => void save()}
        />
      ) : (
        <TextArea value={text} onChange={setText} rows={2} aria-label={copy.chat.editLabel} />
      )}
      <div className="flex justify-end gap-2">
        <Button role="ghost" size="sm" onClick={onDone}>
          {copy.chat.cancel}
        </Button>
        <Button
          role="secondary"
          size="sm"
          busy={isBusy}
          disabled={empty}
          onClick={() => void save()}
        >
          {copy.chat.save}
        </Button>
      </div>
    </div>
  );
}
