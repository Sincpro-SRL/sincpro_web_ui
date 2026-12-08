"use client";

import type { AnyMessage } from "@sincpro/web-ui/components/chat/model";
import { createContext, type ReactNode, useContext, useState } from "react";

/* The message the parts of `MessageView` read, and the one being edited. Apart from
   `MessageView` so a panel that hands messages down (`Activity`) does not load the row's
   drawing —the menu, the emoji picker, the files— in its first load: it reaches it with
   `lazy(import())`. */

export type MessageVariant = "bubble" | "entry";

type MessageState = {
  message: AnyMessage;
  /** The first of a run: its face and its name are drawn. */
  first: boolean;
  /** `bubble` — a chat: absolute times, the run's face. `entry` — a record's activity:
   *  relative times, the internal note marked. */
  variant: MessageVariant;
  /** The application's own actions written beside the floating bar (`actions` of a preset). */
  extra?: ReactNode;
};

const MessageContext = createContext<MessageState | null>(null);

/** The message the parts around draw. */
export function useMessage(): MessageState {
  const state = useContext(MessageContext);
  if (state === null) throw new Error("A MessageView part needs a message around it.");
  return state;
}

/** Hands a message to the parts under it. */
export function MessageProvider({
  value,
  children,
}: {
  value: MessageState;
  children: ReactNode;
}) {
  return <MessageContext.Provider value={value}>{children}</MessageContext.Provider>;
}

/** Which message is being edited in place — one at a time across a thread. */
type Editing = { id: string | null; set: (id: string | null) => void };
const EditingContext = createContext<Editing | null>(null);

/** Gives a thread ONE message in edition: opening a second closes the first. */
export function EditingScope({ children }: { children: ReactNode }) {
  const [id, set] = useState<string | null>(null);
  return <EditingContext.Provider value={{ id, set }}>{children}</EditingContext.Provider>;
}

export function useEditing(id: string): [boolean, (on: boolean) => void] {
  const scope = useContext(EditingContext);
  const [own, setOwn] = useState(false);
  if (scope === null) return [own, setOwn];
  return [scope.id === id, (on) => scope.set(on ? id : null)];
}
