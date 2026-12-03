import type { ReactNode } from "react";

/**
 * The page's margin, for content that is not a view.
 *
 * Context: a `Record` and a `List` bring their own margin; a page made of other pieces — a
 * `SetupCard` under a section's tab, an `Empty` that is the whole page, a dashboard — did not
 * have one, and each piece adding its own doubled it inside a padded frame. The frame holds
 * the page; this gives it the side margin and the reading width, once.
 */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div
      data-ui="page"
      className="mx-auto flex w-full max-w-(--container-sheet) min-w-0 flex-col gap-4 p-4 sm:p-6"
    >
      {children}
    </div>
  );
}
