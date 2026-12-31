/* Takes the person to a field: the one drawn with that `name` (`Field name`), its section
   unfolded, in the middle of the screen, with the cursor in it. Plain DOM, for a press. */

import { placeCursor } from "@sincpro/web-ui/foundations/cursor";
import { SHOW_ROW } from "@sincpro/web-ui/primitives/table/showRow";

const FOCUSABLE =
  ":is(input:not([type='hidden']), textarea, select, [contenteditable='true'], button, [tabindex='0']):not(:disabled, [tabindex='-1'])";

/** What a person writes in first: a field's control, never the button that copies it. */
export function firstWritable(within: Element): HTMLElement | null {
  return (
    within.querySelector<HTMLElement>(`[data-field-control] ${FOCUSABLE}`) ??
    within.querySelector<HTMLElement>(FOCUSABLE)
  );
}

/** `false` when no field of that name is on screen — another tab has it, and opening it is the
 *  application's. */
export function goToField(within: ParentNode | null, name: string): boolean {
  const field = [...(within?.querySelectorAll<HTMLElement>("[data-field-name]") ?? [])].find(
    (one) => one.dataset["fieldName"] === name,
  );
  if (field === undefined) return false;
  revealField(field);
  return true;
}

const TYPED =
  ":is(input:not([type='hidden'], [type='checkbox'], [type='radio']), textarea, select, [contenteditable='true']):not(:disabled)";

/** The same for one already in hand — a line of a table, a block with no name. A line being
 *  edited gives its first box; one that is not takes the cursor itself, and Enter opens it:
 *  its first button would be the one that removes it. */
export function revealField(field: HTMLElement): void {
  for (
    let folded = field.closest<HTMLElement>("[hidden][id]");
    folded !== null;
    folded = folded.parentElement?.closest<HTMLElement>("[hidden][id]") ?? null
  ) {
    document
      .querySelector<HTMLElement>(
        `[aria-expanded='false'][aria-controls='${CSS.escape(folded.id)}']`,
      )
      ?.click();
  }
  const { ownerDocument } = field;
  const asked = ownerDocument.activeElement;
  /* A section that unfolds is drawn first. */
  requestAnimationFrame(() => {
    /* Who started writing meanwhile keeps the cursor: a screen that opens on a slow machine
       arrives after the first keys, and selecting what they wrote let the next one replace it. */
    const now = ownerDocument.activeElement;
    if (now !== asked && now?.matches(TYPED)) return;
    const control = field.hasAttribute("tabindex")
      ? (field.querySelector<HTMLElement>(TYPED) ?? field)
      : firstWritable(field);
    /* The control and not the field: a mark around a block of the application has no box. */
    (control ?? field).scrollIntoView({ block: "center" });
    if (control !== null) placeCursor(control);
  });
}

/** How many frames a long table has to draw the row it was asked for. */
const FRAMES = 30;

/** Takes the person to a row of a table in `within`, by its id: a line that was refused. A long
 *  table draws only the rows in view, and is asked to scroll to this one first. `false` when no
 *  table there has it. */
export function goToRow(within: ParentNode | null, rowId: string): boolean {
  const drawn = () =>
    [...(within?.querySelectorAll<HTMLElement>("[data-row-id]") ?? [])].find(
      (one) => one.dataset["rowId"] === rowId,
    );
  const row = drawn();
  if (row !== undefined) {
    revealField(row);
    return true;
  }
  const isThere = [...(within?.querySelectorAll("tbody") ?? [])].some(
    (body) =>
      !body.dispatchEvent(new CustomEvent(SHOW_ROW, { detail: rowId, cancelable: true })),
  );
  if (!isThere) return false;
  let left = FRAMES;
  const arrive = () => {
    const now = drawn();
    if (now !== undefined) revealField(now);
    else if ((left -= 1) > 0) requestAnimationFrame(arrive);
  };
  requestAnimationFrame(arrive);
  return true;
}
