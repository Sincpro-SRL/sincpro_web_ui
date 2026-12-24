/* Takes the person to a field: the one drawn with that `name` (`Field name`), its section
   unfolded, in the middle of the screen, with the cursor in it. Plain DOM, for a press. */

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

/** The same for one already in hand — a line of a table, a block with no name. */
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
  /* A section that unfolds is drawn first. */
  requestAnimationFrame(() => {
    const control = firstWritable(field);
    /* The control and not the field: a mark around a block of the application has no box. */
    (control ?? field).scrollIntoView({ block: "center" });
    control?.focus({ preventScroll: true });
  });
}
