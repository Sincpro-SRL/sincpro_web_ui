"use client";

import type { NotificationItem } from "@sincpro/web-ui/components/shell/notification";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { NOTICE_ICON } from "@sincpro/web-ui/primitives/notice/tones";
import { Avatar } from "@sincpro/web-ui/primitives/value/Avatar";
import { formatRelative } from "@sincpro/web-ui/primitives/value/format";

const ICON_TONE: Record<NonNullable<NotificationItem["tone"]>, string> = {
  info: "text-info",
  good: "text-good",
  warn: "text-warn",
  bad: "text-bad",
};

/** What a notification says, inside the button that opens it: who or what it comes from, its
 *  words, when, and a dot while nobody read it. The systray's inbox and the bell's panel read
 *  the same. */
export function NotificationLine({ item, now }: { item: NotificationItem; now?: Date }) {
  const copy = useUiCopy();
  const isUnread = item.unread === true;
  const Icon = item.icon ?? (item.tone === undefined ? undefined : NOTICE_ICON[item.tone]);
  return (
    <>
      {item.avatar !== undefined ? (
        <Avatar name={item.avatar.name} size="lg" src={item.avatar.src} />
      ) : Icon === undefined ? null : (
        <Icon
          aria-hidden
          strokeWidth={2}
          className={`mt-0.5 size-(--size-icon-md) shrink-0 ${
            item.tone === undefined ? "text-muted" : ICON_TONE[item.tone]
          }`}
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`text-meta text-ink ${isUnread ? "font-semibold" : "font-normal"}`}>
          {isUnread ? <span className="sr-only">{copy.inbox.unread}: </span> : null}
          {item.title}
        </span>
        {item.detail === undefined ? null : (
          <span className="line-clamp-2 text-meta text-muted">{item.detail}</span>
        )}
        <span className="text-micro text-muted tabular-nums">
          {formatRelative(new Date(item.when), now, copy)}
        </span>
      </span>
      {isUnread ? (
        <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-pill bg-primary" />
      ) : null}
    </>
  );
}
