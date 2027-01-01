/* ==================================================================== *
 *  WHAT pdf.js ASKS OF A BROWSER, and one of last year has not got.
 *
 *  Context: pdf.js is written for the newest browsers. Its worker has an
 *  edition for the others (`legacy`), and the page's side does too, but
 *  react-pdf names the new one. Three functions of 2026 were all that a Safari
 *  18 lacked to draw a page, and without them it drew none. They are completed
 *  here, where they are missing and nowhere else.
 *
 *  A browser older than that lacks more, and pdf.js does not even start: the
 *  file is opened in its own viewer (`FilePreview`).
 * ==================================================================== */

type Keyed = {
  has: (key: unknown) => boolean;
  get: (key: unknown) => unknown;
  set: (key: unknown, value: unknown) => unknown;
};

function complete(owner: object, name: string, value: unknown) {
  if (!(name in owner))
    Object.defineProperty(owner, name, { value, configurable: true, writable: true });
}

export function completeBuiltIns() {
  for (const { prototype } of [Map, WeakMap]) {
    complete(
      prototype,
      "getOrInsertComputed",
      function (this: Keyed, key: unknown, make: (key: unknown) => unknown) {
        if (!this.has(key)) this.set(key, make(key));
        return this.get(key);
      },
    );
    complete(prototype, "getOrInsert", function (this: Keyed, key: unknown, value: unknown) {
      if (!this.has(key)) this.set(key, value);
      return this.get(key);
    });
  }
  complete(Math, "sumPrecise", (values: Iterable<number>) =>
    [...values].reduce((sum, one) => sum + one, 0),
  );
}
