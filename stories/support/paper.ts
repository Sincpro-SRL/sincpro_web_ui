/**
 * Puts the story on paper for as long as `check` runs: the page hears `beforeprint`, and under
 * the runner its media is `print` too (`.storybook/vitest.setup.ts`). In Storybook's own page
 * nobody can change the media, so `styled` is `false` and only what React draws can be checked.
 */
export const paper: { emulate: ((media: "print" | "") => Promise<void>) | null } = {
  emulate: null,
};

export async function onPaper(check: (styled: boolean) => Promise<void> | void) {
  window.dispatchEvent(new Event("beforeprint"));
  await paper.emulate?.("print");
  try {
    await check(paper.emulate !== null);
  } finally {
    await paper.emulate?.("");
    window.dispatchEvent(new Event("afterprint"));
  }
}
