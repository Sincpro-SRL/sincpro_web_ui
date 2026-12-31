import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config.ts";

/**
 * Context: ONE runner for everything, the same as the composer and web-framework:
 *
 *   model            the logic and the static markup, in Node — `tests/`
 *   storybook        every story rendered in a real Chrome: its `play`, its a11y check, and the
 *                    screen rules of `.storybook/preview.ts` (drew something, one primary).
 *                    The story IS the test; Storybook's «Run tests» runs these same ones.
 *   storybook-dark   the screens a person works on (`screen`) and the theme page, again in
 *                    dark: a token that does not flip shows up as an error or an a11y failure.
 *
 * `channel: "chrome"` uses the Chrome already installed (and on the CI runner) instead of
 * downloading one per project.
 */
/* One per project: vitest names the instance after its project, so they cannot be shared. */
const browser = (name: string) => ({
  enabled: true,
  headless: true,
  /* A desk, as the old smoke had: at the default (narrow) size every wide list folds into rows,
     and a 40 000-row sheet drawn as 40 000 real rows took the page down. Phones are their own
     stories, pinned with the `telefono` viewport. */
  viewport: { width: 1280, height: 900 },
  /* A story's click is a script's, and Chrome lets only a person's start a sound: without the flag
     no play could prove that a recording plays from the minute that was pressed. */
  provider: playwright({
    launchOptions: {
      channel: "chrome",
      args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
    },
  }),
  instances: [{ browser: "chromium" as const, name }],
});

/* What a person works on, and the theme page: the stories seen again in dark. */
const SEEN_IN_DARK = ["screen", "theme"];
/* The files with none of them, which are not opened: the addon opens every file in Chrome and then
   skips its stories, 111 of 157 for nothing. Each one leaves hundreds of handles open until Chrome
   collects them, and at some 16 000 it closed — «Browser connection was closed», a different story
   each time —, one dark run of three on the CI runner and none of thirty with these left out. */
const NEVER_IN_DARK = globSync("stories/**/*.stories.tsx", {
  cwd: import.meta.dirname,
}).filter((file) => {
  const text = readFileSync(resolve(import.meta.dirname, file), "utf8");
  return !SEEN_IN_DARK.some((tag) => new RegExp(`tags: \\[[^\\]]*"${tag}"`).test(text));
});

export default mergeConfig(
  viteConfig,
  defineConfig({
    /* The phone stories (`globals: { viewport: { value: "telefono" } }`) only run at 390 × 844
       if the Storybook addon can size the page — and it asks `@vitest/browser/context`, which
       vitest 5 turned into a stub that throws (the real module is `vitest/browser`). The addon
       swallowed the error and every phone story ran on the 1280 desk: a drawer, a bottom sheet
       or a row folded for a phone was never seen by a test. */
    resolve: { alias: { "@vitest/browser/context": "vitest/browser" } },
    test: {
      /* Half the cores: several repos test on the same machine, each with its own Chrome. */
      maxWorkers: "50%",
      projects: [
        {
          extends: true,
          test: { name: "model", environment: "node", include: ["tests/**/*.test.{ts,tsx}"] },
        },
        {
          extends: true,
          plugins: [storybookTest({ configDir: ".storybook" })],
          test: {
            name: "storybook",
            browser: browser("storybook"),
            setupFiles: [".storybook/vitest.setup.ts"],
          },
        },
        {
          extends: true,
          plugins: [
            storybookTest({
              configDir: ".storybook",
              tags: { include: SEEN_IN_DARK },
            }),
          ],
          define: { "import.meta.env.STORYBOOK_THEME": JSON.stringify("dark") },
          test: {
            name: "storybook-dark",
            exclude: NEVER_IN_DARK,
            browser: browser("storybook-dark"),
            setupFiles: [".storybook/vitest.setup.ts"],
          },
        },
      ],
    },
  }),
);
