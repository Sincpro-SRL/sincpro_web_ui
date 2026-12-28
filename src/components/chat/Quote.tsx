"use client";

import type { ChatReply } from "@sincpro/web-ui/components/chat/model";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";

/**
 * The message this one answers, as a quote. The excerpt is plain: a quote is a reminder
 * of what was said, not a second copy of its formatting. No bar down the side — a ground
 * is enough to set it apart from the words under it.
 */
export function MessageQuote({ reply }: { reply: ChatReply }) {
  const copy = useUiCopy();
  return (
    /* A paragraph may not carry a name. The quote is a group: the sentence is what a
       screen reader hears, and the line under it is the same words for the eye. The ink
       stays ink — muted grey on this ground fell under 4.5:1. */
    <div
      role="group"
      className="rounded-control bg-ink/5 px-3 py-2.5 text-micro text-ink"
      aria-label={fillCopy(copy.chat.replyTo, {
        author: reply.author,
        excerpt: reply.excerpt,
      })}
    >
      <span className="font-medium" aria-hidden>
        {reply.author}
      </span>
      <span aria-hidden> · </span>
      <span aria-hidden>{reply.excerpt}</span>
    </div>
  );
}
