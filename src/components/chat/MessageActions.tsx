"use client";

import { useChat } from "@sincpro/web-ui/components/chat/context";
import { EmojiPicker } from "@sincpro/web-ui/components/chat/EmojiPicker";
import { useEditing, useMessage } from "@sincpro/web-ui/components/chat/messageContext";
import { messageSide, messageStatus } from "@sincpro/web-ui/components/chat/model";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Menu, type MenuGroup } from "@sincpro/web-ui/primitives/menu/Menu";
import { useToastIfAny } from "@sincpro/web-ui/primitives/notice/toastContext";
import { richTextPlain } from "@sincpro/web-ui/primitives/value/richTextPlain";
import { writeClipboard } from "@sincpro/web-ui/primitives/value/writeClipboard";
import {
  Copy,
  MessagesSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Reply,
  Trash2,
} from "lucide-react";

/* A message's floating bar — react, reply, answer in a thread, edit, and the ⋯ with copy,
   pin, the application's actions and delete. Its own module: `MessageView` reaches it with
   `lazy(import())`, so a page of messages draws the words first. */

function isActive(message: Parameters<typeof messageSide>[0]) {
  return messageSide(message) === "active";
}

export function MessageActions() {
  const { message, extra } = useMessage();
  const { has, call, emoji, messageActions } = useChat();
  const copy = useUiCopy();
  const toast = useToastIfAny();
  const [, setEditing] = useEditing(message.id);
  if (message.deleted === true || messageStatus(message) === "pending") return null;
  const mine = message.mine === true;
  const declared = messageActions.filter((action) => action.when?.(message) ?? true);
  const plain = message.format === "html" ? richTextPlain(message.body) : message.body;

  /* The menu closes when pressed, so how it went is said by the notice. */
  async function copyText() {
    const outcome = await writeClipboard(plain);
    toast?.show({
      message: copy.copyable[outcome],
      tone: outcome === "done" ? "good" : "bad",
      key: "chat.copy",
    });
  }

  async function remove() {
    const undo = await call.onDelete(message);
    if (typeof undo === "function") {
      toast?.show({
        message: copy.chat.deletedNotice,
        action: { label: copy.chat.undo, onSelect: undo },
      });
    }
  }

  const groups: MenuGroup[] = [
    {
      options: [
        ...(plain.trim() === ""
          ? []
          : [
              {
                id: "copy",
                label: copy.chat.copyText,
                icon: Copy,
                onSelect: () => void copyText(),
              },
            ]),
        ...(has.onPin
          ? [
              {
                id: "pin",
                label: message.pinned === true ? copy.chat.unpin : copy.chat.pin,
                icon: message.pinned === true ? PinOff : Pin,
                onSelect: () => call.onPin(message, message.pinned !== true),
              },
            ]
          : []),
        ...declared
          .filter((action) => action.danger !== true)
          .map((action) => ({
            id: action.id,
            label: action.label,
            icon: action.icon,
            onSelect: () => action.run(message),
          })),
      ],
    },
    {
      options: [
        ...declared
          .filter((action) => action.danger === true)
          .map((action) => ({
            id: action.id,
            label: action.label,
            icon: action.icon,
            danger: true,
            onSelect: () => action.run(message),
          })),
        ...(mine && has.onDelete
          ? [
              {
                id: "delete",
                label: copy.chat.delete,
                icon: Trash2,
                danger: true,
                onSelect: () => void remove(),
              },
            ]
          : []),
      ],
    },
  ].filter((group) => group.options.length > 0);

  const buttons = [
    has.onReact ? (
      <EmojiPicker
        key="react"
        label={copy.chat.react}
        placement="top end"
        emoji={emoji}
        onPick={(one) => call.onReact(message, one)}
      />
    ) : null,
    has.onReply ? (
      <IconButton
        key="reply"
        icon={Reply}
        label={copy.chat.reply}
        onClick={() => call.onReply(message)}
      />
    ) : null,
    has.onOpenThread ? (
      <IconButton
        key="thread"
        icon={MessagesSquare}
        label={copy.chat.replyInThread}
        onClick={() => call.onOpenThread(message)}
      />
    ) : null,
    mine && has.onEdit ? (
      <IconButton
        key="edit"
        icon={Pencil}
        label={copy.chat.edit}
        onClick={() => setEditing(true)}
      />
    ) : null,
  ].filter((node) => node !== null);

  if (buttons.length === 0 && groups.length === 0 && extra == null) return null;
  return (
    <div
      data-ui="chat.actions"
      role="toolbar"
      aria-label={fillCopy(copy.chat.actionsOf, { author: message.author })}
      className={mergeClasses(
        "absolute -top-4 z-10 flex items-center gap-0.5 rounded-control border border-line bg-surface p-0.5 shadow-raised",
        "opacity-0 transition-opacity duration-(--duration-instant) group-focus-within/message:opacity-100 group-hover/message:opacity-100 has-[[aria-expanded=true]]:opacity-100",
        "touch:static touch:self-start touch:opacity-100 touch:shadow-none",
        isActive(message) ? "left-0 touch:self-end" : "right-0",
      )}
    >
      {buttons}
      {extra}
      {groups.length === 0 ? null : (
        <Menu
          label={copy.chat.more}
          icon={MoreHorizontal}
          iconOnly
          chevron={false}
          size="sm"
          align="end"
          groups={groups}
        />
      )}
    </div>
  );
}
