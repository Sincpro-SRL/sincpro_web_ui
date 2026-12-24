import type { ReactNode } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { waitFor } from "storybook/test";

/**
 * A page drawn on a server whose files arrived —or failed— before React did: the browser has
 * already said so, and says it once. `arrived` is when to let React in; `check`, what has to be
 * on the page after. It is drawn in `place` and taken away at the end.
 */
export async function onSlowPage(
  place: HTMLElement,
  page: ReactNode,
  arrived: () => boolean,
  check: () => Promise<void>,
) {
  place.innerHTML = renderToString(page);
  await waitFor(() => {
    if (!arrived()) throw new Error("the file has not arrived");
  });
  const root = hydrateRoot(place, page);
  try {
    await check();
  } finally {
    root.unmount();
  }
}
