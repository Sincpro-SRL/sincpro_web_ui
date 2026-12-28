import type { Tone } from "@sincpro/web-ui/foundations/types";
import type { LucideIcon } from "lucide-react";

export type InboxItem = {
  id: string;
  /** What happened, in a line: «Tu pedido 0047 salió a reparto». */
  title: string;
  /** The rest, two lines at most. */
  detail?: string;
  when: Date | string;
  /** Not seen yet: a dot, the title in bold, and said. */
  unread?: boolean;
  /** When it is a notice of a degree — a payment rejected (`bad`), a stock low (`warn`). Its
   *  icon comes with it, as in a `Callout`. */
  tone?: Extract<Tone, "info" | "warn" | "bad" | "good">;
  /** An icon of its own (a truck, a message) when it is not a notice of a degree. */
  icon?: LucideIcon;
};

/** A notification: an `InboxItem`, with who it is from and one thing to do about it. */
export type NotificationItem = InboxItem & {
  /** Who did it — a person's face reads faster than an icon. Wins over `icon`. */
  avatar?: { name: string; src?: string };
  /** One action of its own: «Responder», «Ver el pago». */
  action?: { label: string; onPress: () => void };
};
