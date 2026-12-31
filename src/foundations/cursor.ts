/* The cursor put in a field by the screen, and how a field tells it from a person arriving. */

let isPlacing = false;

/**
 * Puts the cursor in a control the way a SCREEN does: a record that opens, a window that asks, the
 * field that has to be put right. What a box says is left selected, as `Tab` leaves it.
 *
 * Context: a field of choices opens its list when a person arrives at it. Opened by the screen, the
 * list covered the fields below before anybody had looked at them, and an open list hides the rest
 * of the page from a screen reader. The field asks `isCursorPlaced` while it takes the focus.
 */
export function placeCursor(control: HTMLElement): void {
  isPlacing = true;
  control.focus({ preventScroll: true });
  isPlacing = false;
  if (control instanceof HTMLInputElement) control.select();
}

/** Whether the focus on its way was put there by the screen. */
export function isCursorPlaced(): boolean {
  return isPlacing;
}
