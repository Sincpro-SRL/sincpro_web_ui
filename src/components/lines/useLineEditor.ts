"use client";

import { commitDraft } from "@sincpro/web-ui/components/lines/lines";
import { useRef, useState } from "react";

export type LineEditor<T> = {
  /** The line last opened — `id` is `null` when it does not exist yet. It stays after closing,
   *  so the dialog leaves saying what it said. */
  session: { readonly id: string | null; readonly draft: T; readonly tried: boolean } | null;
  isOpen: boolean;
  start: (id: string | null, draft: T) => void;
  write: (draft: T) => void;
  /** «Listo»: hands the line over, or asks the editor to say what is missing. */
  submit: () => void;
  close: () => void;
};

/** One line written as a whole, apart from the others until «Listo». */
export function useLineEditor<T>({
  isValid,
  onAdd,
  onChange,
}: {
  isValid: ((draft: T) => boolean) | undefined;
  onAdd: (line: T) => void;
  onChange: ((id: string, line: T) => void) | undefined;
}): LineEditor<T> {
  const [session, setSession] = useState<LineEditor<T>["session"]>(null);
  const [isOpen, setOpen] = useState(false);
  /* The draft the form submits, read from a ref: Enter in a number field commits the typed
     text and submits in the same keystroke, before a re-render. */
  const latest = useRef<T | null>(null);

  return {
    session,
    isOpen,
    start: (id, draft) => {
      latest.current = draft;
      setSession({ id, draft, tried: false });
      setOpen(true);
    },
    write: (draft) => {
      latest.current = draft;
      setSession((now) => (now === null ? now : { ...now, draft }));
    },
    submit: () => {
      const draft = latest.current;
      if (session === null || draft === null) return;
      const commit = commitDraft(session.id, draft, isValid);
      if (commit.kind === "invalid") {
        setSession({ ...session, draft, tried: true });
        return;
      }
      if (commit.kind === "add") onAdd(commit.line);
      else onChange?.(commit.id, commit.line);
      setOpen(false);
    },
    close: () => setOpen(false),
  };
}
