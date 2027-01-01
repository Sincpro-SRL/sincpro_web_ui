/** Writes the lines from what they are NOW: a `useState` setter as it comes, or the owner's own. */
export type WriteLines<T> = (change: (lines: readonly T[]) => T[]) => void;

/** What `LineItems` tells the owner of the lines, one gesture at a time. */
export type LineEdits<T> = {
  onChange: (id: string, next: T) => void;
  onAdd: (line: T) => void;
  onRemove: (id: string) => void;
  onRestore: (line: T, index: number) => void;
  onReorder: (id: string, before: string | null) => void;
};

/**
 * The gestures of `LineItems` written on a plain list, for the owner that only keeps one:
 * `<LineItems {...lineEdits(setLines, keyOf)} />`. One that does more with a gesture — asks the
 * server, refuses to remove a delivered line — writes that handler after the spread.
 *
 * Context: `LineItems` says WHAT the person did, and giving a handler is what offers it; that is
 * worth five of them (docs/API.md). But every application whose lines are only a list wrote the
 * same five by hand, and «Deshacer», pressed seconds after, put the line back on the list of the
 * render that drew it: what was typed in between was lost. So `write` takes the list as it is
 * when the gesture lands, never one closed over. And with everything discarded in between the line
 * is back already: it is not put twice.
 */
export function lineEdits<T>(
  write: WriteLines<T>,
  getLineId: (line: T) => string,
): LineEdits<T> {
  return {
    onChange: (id, next) =>
      write((lines) => lines.map((line) => (getLineId(line) === id ? next : line))),
    onAdd: (line) => write((lines) => [...lines, line]),
    onRemove: (id) => write((lines) => lines.filter((line) => getLineId(line) !== id)),
    onRestore: (line, index) =>
      write((lines) =>
        lines.some((one) => getLineId(one) === getLineId(line))
          ? [...lines]
          : [...lines.slice(0, index), line, ...lines.slice(index)],
      ),
    onReorder: (id, before) =>
      write((lines) => {
        const moving = lines.find((line) => getLineId(line) === id);
        if (moving === undefined) return [...lines];
        const rest = lines.filter((line) => line !== moving);
        const at = rest.findIndex((line) => getLineId(line) === before);
        return at === -1
          ? [...rest, moving]
          : [...rest.slice(0, at), moving, ...rest.slice(at)];
      }),
  };
}
