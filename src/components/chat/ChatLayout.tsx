"use client";

import { flatten, slot, slotOf } from "@sincpro/web-ui/foundations/slots";
import { cn } from "@sincpro/web-ui/foundations/variants";
import type { ReactNode } from "react";

/* ==================================================================== *
 *  A CHAT WORKSPACE — the conversations, the one open, and its thread.
 *
 *  Context: every chat screen is the same three columns — Slack, Teams,
 *  WhatsApp Web, Odoo Discuss — and every application rebuilt them with its
 *  own widths and its own way of folding on a phone. Written as a tree, so
 *  what is not written is not there:
 *
 *      <ChatLayout>
 *        <ChatLayout.List>   ConversationList        ← a column, left
 *        <ChatLayout.Main>   header, ChatThread, ChatComposer
 *        <ChatLayout.Side>   ThreadPanel, a contact's card  ← only while open
 *      </ChatLayout>
 *
 *  Narrow, one column shows at a time: the side when it is open (the thread
 *  is what was just asked for), else the main when `showing="main"`, else the
 *  list. Wide, all three. The application says which column it is on —
 *  routing is its own.
 * ==================================================================== */

type Part = { children: ReactNode; label?: string };

const List = slot("list", ({ children, label }: Part) => (
  <nav aria-label={label} className="flex min-h-0 min-w-0 flex-col overflow-y-auto">
    {children}
  </nav>
));

const Main = slot("main", ({ children }: Part) => (
  <div className="flex min-h-0 min-w-0 flex-col">{children}</div>
));

const Side = slot("side", ({ children }: Part) => (
  <div className="flex min-h-0 min-w-0 flex-col">{children}</div>
));

export type ChatLayoutProps = {
  /** `ChatLayout.List`, `.Main` and `.Side`, in any order. */
  children: ReactNode;
  /** On a narrow screen, which column shows when no side is open. */
  showing?: "list" | "main";
};

function ChatLayoutRoot({ children, showing = "main" }: ChatLayoutProps) {
  const parts = flatten(children);
  const pick = (name: string) => parts.find((node) => slotOf(node) === name);
  const list = pick("list");
  const main = pick("main");
  const side = pick("side");
  const narrow =
    side !== undefined ? "side" : showing === "list" && list !== undefined ? "list" : "main";

  return (
    <div
      data-ui="chat.layout"
      data-showing={narrow}
      className="@container/chat flex h-full min-h-0 w-full min-w-0 bg-surface"
    >
      {list === undefined ? null : (
        <div
          data-part="list"
          className={cn(
            "min-h-0 w-full flex-col border-line @beside/chat:flex @beside/chat:w-(--container-activity) @beside/chat:shrink-0 @beside/chat:border-r",
            narrow === "list" ? "flex" : "hidden",
          )}
        >
          {list}
        </div>
      )}
      {main === undefined ? null : (
        <div
          data-part="main"
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col @beside/chat:flex",
            narrow === "main" ? "flex" : "hidden",
          )}
        >
          {main}
        </div>
      )}
      {side === undefined ? null : (
        <div
          data-part="side"
          className="flex min-h-0 w-full flex-col border-line @beside/chat:w-(--container-activity) @beside/chat:shrink-0 @beside/chat:border-l"
        >
          {side}
        </div>
      )}
    </div>
  );
}

/** The columns of a chat screen: `ChatLayout.List`, `.Main`, `.Side`. */
export const ChatLayout = Object.assign(ChatLayoutRoot, { List, Main, Side });
