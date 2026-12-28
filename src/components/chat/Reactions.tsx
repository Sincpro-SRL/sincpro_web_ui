"use client";

import { EmojiPicker } from "@sincpro/web-ui/components/chat/EmojiPicker";
import type { ChatReaction } from "@sincpro/web-ui/components/chat/model";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import type { ReactNode } from "react";

/**
 * The reactions under a message: how many, and whether the viewer already added one.
 *
 * Context: the counts are the application's. This draws them and, when `onReact` is
 * given, lets the viewer add or take back. Without it they are read — a history that
 * shows what people felt and does not ask again. The add button stays visible: hiding
 * it until hover drops it for a keyboard and for a finger.
 */
/** A child that draws nothing — `null`, `false`, an empty list — is not an action. */
function drawn(children: ReactNode): boolean {
  if (children == null || children === false || children === true) return false;
  if (Array.isArray(children)) return children.some(drawn);
  return true;
}

export function MessageReactions({
  reactions,
  onReact,
  emoji,
  className,
  children,
  add = true,
}: {
  /** Draw the button that adds one. Off where another place already offers it — the
   *  floating bar of a message. */
  add?: boolean;
  reactions?: readonly ChatReaction[];
  /** Add this emoji, or take it back when the viewer already did. */
  onReact?: (emoji: string) => void;
  /** Which characters the add button offers. */
  emoji?: readonly string[];
  /** More actions for this message — reply, or the application's own. */
  children?: ReactNode;
  /** The row's own classes — the active side aligns its actions to the trailing edge. */
  className?: string;
}) {
  const copy = useUiCopy();
  const list = reactions ?? [];
  if (list.length === 0 && (onReact === undefined || !add) && !drawn(children)) return null;
  return (
    <div className={mergeClasses("flex flex-wrap items-center gap-1.5", className)}>
      {list.map((reaction) => {
        const name = fillCopy(copy.chat.reaction, {
          emoji: reaction.emoji,
          count: reaction.count,
        });
        const look = mergeClasses(
          "inline-flex min-h-(--size-control-sm) items-center gap-1.5 rounded-pill border px-2.5 text-micro",
          reaction.mine === true
            ? "border-primary/40 bg-primary/12 font-medium text-ink"
            : "border-line bg-surface text-ink",
        );
        const marks = (
          <>
            <span aria-hidden>{reaction.emoji}</span>
            <span aria-hidden>{reaction.count}</span>
          </>
        );
        if (onReact === undefined) {
          return (
            /* A span may not carry a name. Read as an image: the emoji and the count are
               the picture, and the sentence is what a screen reader hears. */
            <span key={reaction.emoji} role="img" className={look} aria-label={name}>
              {marks}
            </span>
          );
        }
        return (
          <button
            key={reaction.emoji}
            type="button"
            aria-pressed={reaction.mine === true}
            aria-label={name}
            onClick={() => onReact(reaction.emoji)}
            className={mergeClasses(
              look,
              "cursor-pointer hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-primary",
            )}
          >
            {marks}
          </button>
        );
      })}
      {onReact === undefined || !add ? null : (
        <EmojiPicker
          label={copy.chat.react}
          placement="top start"
          emoji={emoji}
          onPick={onReact}
        />
      )}
      {children}
    </div>
  );
}
