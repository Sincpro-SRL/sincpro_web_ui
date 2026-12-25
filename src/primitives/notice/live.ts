/**
 * How a notice reaches somebody who does not see it appear: `aria-live`'s own words.
 *
 *     assertive   it interrupts — the answer to what the person just did
 *     polite      it waits for a pause — something on screen worth knowing
 *     off         it is read when the person reaches it — one of many that failed at once
 */
export type Live = "assertive" | "polite" | "off";

/* The roles and not `aria-live`: a screen reader announces an `alert` that arrives with its
   words, while a bare live region has to be there before them. */
export const ROLE_OF_LIVE: Record<Live, "alert" | "status" | undefined> = {
  assertive: "alert",
  polite: "status",
  off: undefined,
};
