"use client";

import { lazyComponent } from "@sincpro/web-ui/foundations/lazyComponent";

/** Until it arrives, a box of the editor's size holds the place so the dialog does not jump. */
function EditorPlace() {
  return (
    <div
      aria-busy="true"
      className="h-64 w-full min-w-0 animate-reveal-late rounded-control border border-line-strong bg-ground"
    />
  );
}

/**
 * `JsonEditor`, loaded when it is drawn.
 *
 * CodeMirror (≈420 KB minified) is its own chunk: fetched the first time a builder is OPENED,
 * never by a screen that only has a search bar. The builders are dialogs nobody opens on most
 * visits, and they were paying for the editor on every one.
 */
export const LazyJsonEditor = lazyComponent(
  () => import("@sincpro/web-ui/components/search/JsonEditor").then((one) => one.JsonEditor),
  EditorPlace,
);
