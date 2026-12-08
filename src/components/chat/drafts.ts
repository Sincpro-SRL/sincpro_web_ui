/* A conversation's unsent words, kept in this browser under a key — what `ChatComposer`'s
   `draftKey` reads and writes, and what an application reads to say «Borrador: …» in its list
   of conversations. Without the client directive: a guarded `localStorage`, nothing drawn. */

const PREFIX = "web-ui:draft:";

function storage(): Storage | undefined {
  try {
    /* `globalThis`: on a server there is no storage, and nothing is kept. */
    return (globalThis as { localStorage?: Storage }).localStorage;
  } catch {
    /* Private mode, a blocked storage: drafts are simply not kept. */
    return undefined;
  }
}

/** The draft kept under this key, or `""`. */
export function readDraft(key: string): string {
  return storage()?.getItem(PREFIX + key) ?? "";
}

/** Keeps the words under this key; empty words remove it. */
export function writeDraft(key: string, text: string): void {
  const store = storage();
  if (store === undefined) return;
  try {
    if (text.trim() === "") store.removeItem(PREFIX + key);
    else store.setItem(PREFIX + key, text);
  } catch {
    /* A full storage loses the draft, not the conversation. */
  }
}
