"use client";

import type { InboxItem } from "@sincpro/web-ui/components/shell/Inbox";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { SurfaceProvider } from "@sincpro/web-ui/foundations/surface";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Empty } from "@sincpro/web-ui/primitives/notice/Notice";
import { NOTICE_ICON } from "@sincpro/web-ui/primitives/notice/tones";
import { Popover } from "@sincpro/web-ui/primitives/overlay/Popover";
import { Count } from "@sincpro/web-ui/primitives/tag/Count";
import { countText } from "@sincpro/web-ui/primitives/tag/countText";
import { Avatar } from "@sincpro/web-ui/primitives/value/Avatar";
import { formatRelative } from "@sincpro/web-ui/primitives/value/format";
import { Bell, type LucideIcon } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Dialog, DialogTrigger, Heading, Pressable } from "react-aria-components";

/** A notification: an `InboxItem`, with who it is from and one thing to do about it. */
export type NotificationItem = InboxItem & {
  /** Who did it — a person's face reads faster than an icon. Wins over `icon`. */
  avatar?: { name: string; src?: string };
  /** One action of its own: «Responder», «Ver el pago». */
  action?: { label: string; onPress: () => void };
};

/* A badge over an icon is read in a glance: past two digits it says «a lot» (as the systray). */
const BELL_MAX = 99;

export type NotificationBellProps = {
  unread?: number;
  /** «Notificaciones» by default. */
  label?: string;
  icon?: LucideIcon;
  /** Without a panel it is a plain button (a link to the notifications page, say). */
  onPress?: () => void;
  /** The panel it opens in a popover. A function gets `close`, for an item that navigates. */
  children?: ReactNode | ((close: () => void) => ReactNode);
  /** Opened, when the application holds it. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/**
 * The bell with the unread count, for any header — a public site's, a portal's, not only the
 * ERP's dark bar (that one is `Inbox`).
 *
 * Context: zero is not drawn, past 99 it says «99+», and the number is in the button's name
 * (the badge is only seen), the way `SystrayButton` does it; this one is drawn on the paper's
 * ink, so it sits in a white header.
 */
export function NotificationBell({
  unread = 0,
  label,
  icon: Icon = Bell,
  onPress,
  children,
  open: openProp,
  onOpenChange,
}: NotificationBellProps) {
  const copy = useUiCopy();
  const number = useMemo(() => new Intl.NumberFormat(copy.locale), [copy.locale]);
  const [own, setOwn] = useState(false);
  const open = openProp ?? own;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOwn(next);
    onOpenChange?.(next);
  };
  const name = label ?? copy.inbox.label;
  const said = countText(unread, number.format, BELL_MAX);
  const button = (
    <button
      type="button"
      data-ui="notification-bell"
      onClick={children === undefined ? onPress : undefined}
      aria-label={unread > 0 ? `${name}: ${said}` : name}
      title={name}
      className={`relative inline-flex size-(--size-control-md) items-center justify-center rounded-pill text-muted transition-colors duration-(--duration-instant) hover:bg-ink/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        open ? "bg-ink/6 text-ink" : ""
      }`}
      aria-haspopup={children === undefined ? undefined : ("dialog" as const)}
      aria-expanded={children === undefined ? undefined : open}
    >
      <Icon aria-hidden className="size-(--size-icon-md)" strokeWidth={2} />
      {unread <= 0 ? null : (
        <span className="absolute -top-0.5 -right-0.5 flex">
          <Count value={unread} tone="bad" solid max={BELL_MAX} aria-hidden />
        </span>
      )}
    </button>
  );
  if (children === undefined) return button;
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <Pressable>{button}</Pressable>
      <Popover placement="bottom end">
        <Dialog
          aria-label={name}
          className="max-h-[inherit] w-(--container-inbox) overflow-auto outline-0"
        >
          <SurfaceProvider value="canvas">
            {typeof children === "function" ? children(() => setOpen(false)) : children}
          </SurfaceProvider>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

export type NotificationPanelProps = {
  /** Newest first, as the application sorts them. */
  items: readonly NotificationItem[];
  /** Pressing one: the application opens what it is about. */
  onOpen?: (id: string) => void;
  /** An unread one was opened: the application marks it read. */
  onRead?: (id: string) => void;
  /** «Marcar todo como leído» — drawn while something is unread. */
  onReadAll?: () => void;
  /** «Ver más» — the next page, or the whole history. */
  onMore?: () => void;
  /** «Notificaciones» by default. */
  title?: string;
  /** The clock «Hoy» and the times are read against; now by default. */
  now?: Date;
};

const ICON_TONE: Record<NonNullable<InboxItem["tone"]>, string> = {
  info: "text-info",
  good: "text-good",
  warn: "text-warn",
  bad: "text-bad",
};

function sameDay(one: Date, other: Date): boolean {
  return (
    one.getFullYear() === other.getFullYear() &&
    one.getMonth() === other.getMonth() &&
    one.getDate() === other.getDate()
  );
}

/**
 * The notification centre: grouped by «Hoy» and «Antes», a face or an icon, the unread dot,
 * one action per item, «Marcar todo como leído», «Ver más» and the empty state.
 *
 * Context: controlled — it fetches nothing; the application passes the page it has and is
 * told what was opened, read or asked for. Unread is not only a colour: the dot goes with the
 * title in bold and the word said (as `InboxList`). An item's action is a button BESIDE the
 * item, never inside it: one press, one meaning.
 */
export function NotificationPanel({
  items,
  onOpen,
  onRead,
  onReadAll,
  onMore,
  title,
  now,
}: NotificationPanelProps) {
  const copy = useUiCopy();
  const clock = now ?? new Date();
  const unread = items.filter((item) => item.unread === true).length;
  const today = items.filter((item) => sameDay(new Date(item.when), clock));
  const before = items.filter((item) => !sameDay(new Date(item.when), clock));
  const groups = [
    { key: "today", label: copy.notifications.today, items: today },
    { key: "before", label: copy.notifications.before, items: before },
  ].filter((group) => group.items.length > 0);

  const row = (item: NotificationItem) => {
    const fresh = item.unread === true;
    const Icon = item.icon ?? (item.tone === undefined ? undefined : NOTICE_ICON[item.tone]);
    return (
      <li key={item.id} className={`flex items-start ${fresh ? "bg-primary/4" : ""}`}>
        <button
          type="button"
          data-ui="notification-panel.item"
          data-unread={fresh ? "" : undefined}
          onClick={() => {
            if (fresh) onRead?.(item.id);
            onOpen?.(item.id);
          }}
          className="flex min-w-0 flex-1 items-start gap-3 px-3 py-2.5 text-left transition-colors duration-(--duration-instant) hover:bg-ink/4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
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
            <span className={`text-meta text-ink ${fresh ? "font-semibold" : "font-normal"}`}>
              {fresh ? <span className="sr-only">{copy.inbox.unread}: </span> : null}
              {item.title}
            </span>
            {item.detail === undefined ? null : (
              <span className="line-clamp-2 text-meta text-muted">{item.detail}</span>
            )}
            <span className="text-micro text-muted tabular-nums">
              {formatRelative(new Date(item.when), now, copy)}
            </span>
          </span>
          {fresh ? (
            <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-pill bg-primary" />
          ) : null}
        </button>
        {item.action === undefined ? null : (
          <span className="shrink-0 py-2 pr-2">
            <Button role="secondary" size="sm" onClick={item.action.onPress}>
              {item.action.label}
            </Button>
          </span>
        )}
      </li>
    );
  };

  return (
    <div data-ui="notification-panel" className="flex min-w-0 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-2">
        <Heading level={2} className="text-meta font-semibold text-ink">
          {title ?? copy.inbox.label}
          {unread === 0 ? null : (
            <span className="ml-1.5 font-normal text-muted tabular-nums">
              {fillCopy(copy.inbox.unreadCount, { count: unread })}
            </span>
          )}
        </Heading>
        {onReadAll === undefined || unread === 0 ? null : (
          <Button role="ghost" size="sm" onClick={onReadAll}>
            {copy.inbox.markAllRead}
          </Button>
        )}
      </div>
      {items.length === 0 ? (
        <Empty sentence={copy.inbox.empty} />
      ) : (
        groups.map((group) => (
          <section
            key={group.key}
            aria-label={group.label}
            data-ui="notification-panel.group"
          >
            <h3 className="px-3 pt-3 pb-1 text-micro font-semibold text-muted uppercase">
              {group.label}
            </h3>
            <ul className="flex flex-col divide-y divide-line">{group.items.map(row)}</ul>
          </section>
        ))
      )}
      {onMore === undefined || items.length === 0 ? null : (
        <div className="border-t border-line px-1 py-1">
          <Button role="ghost" size="sm" onClick={onMore}>
            {copy.notifications.more}
          </Button>
        </div>
      )}
    </div>
  );
}
