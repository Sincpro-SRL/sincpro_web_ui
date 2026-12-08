"use client";

import { CHAT_EMOJI } from "@sincpro/web-ui/components/chat/emoji";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import type { PopoverProps } from "@sincpro/web-ui/primitives/overlay/Popover";
import { PopoverTrigger } from "@sincpro/web-ui/primitives/overlay/PopoverTrigger";
import { Smile } from "lucide-react";

/**
 * The emoji a conversation offers, opened from a button.
 *
 * Context: a messenger puts this next to the box and again under a message, to react.
 * The list is the short one in `emoji.ts` — unicode, no catalog library — and the
 * popover is the system's, so it flips, traps the focus and closes on Escape.
 */
export function EmojiPicker({
  label,
  onPick,
  disabled = false,
  placement = "bottom start",
  emoji = CHAT_EMOJI,
}: {
  /** The button's name. «Emoji» by default; a reaction says «Agregar una reacción». */
  label?: string;
  onPick: (emoji: string) => void;
  disabled?: boolean;
  placement?: PopoverProps["placement"];
  /** Which characters the grid offers. The short list, unless the application has its own. */
  emoji?: readonly string[];
}) {
  const copy = useUiCopy();
  const name = label ?? copy.chat.emoji;
  return (
    <PopoverTrigger
      label={name}
      placement={placement}
      trigger={<IconButton icon={Smile} label={name} disabled={disabled} />}
    >
      {(close) => (
        <div className="grid grid-cols-8 gap-1">
          {emoji.map((one) => (
            <button
              key={one}
              type="button"
              className="inline-flex min-h-(--size-control-sm) min-w-(--size-control-sm) cursor-pointer items-center justify-center rounded-control text-body hover:bg-ink/8 focus-visible:outline-2 focus-visible:outline-primary"
              onClick={() => {
                onPick(one);
                close();
              }}
            >
              <span aria-hidden>{one}</span>
              <span className="sr-only">{one}</span>
            </button>
          ))}
        </div>
      )}
    </PopoverTrigger>
  );
}
