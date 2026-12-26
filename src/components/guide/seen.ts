/* Which tours a person has seen, so each one is offered once. Without the client directive: a
   guarded `localStorage`, nothing drawn. */

/**
 * Where an application keeps the tours a person has seen: this browser (`browserSeenGuides`), or
 * a store of its own when they must follow the person to another computer.
 *
 * `owner` says whose it is: another one is another person, and is asked again. Without it the
 * object says so, and has to be the same between renders (`useMemo`, or outside the component).
 *
 * What `add` cannot keep is the store's own to try again: the tour closes at once, and never
 * waits for it.
 */
export type SeenGuides = {
  owner?: string;
  has: (guide: string) => boolean | Promise<boolean>;
  add: (guide: string) => void | Promise<void>;
};

const PREFIX = "web-ui:guide:";

/* One per person: written inline in a render, it is still the same store. */
const stores = new Map<string, SeenGuides>();

/**
 * The tours seen in this browser, under who saw them: two people who share a computer are each
 * shown theirs.
 *
 * Losing them — another browser, a cleared one — only shows a tour once more. A browser that
 * keeps nothing says every tour is seen: it is there when somebody asks, and never opens by
 * itself on every visit. One that is full still remembers it until the page is left.
 */
export function browserSeenGuides({ owner }: { owner: string }): SeenGuides {
  const known = stores.get(owner);
  if (known !== undefined) return known;
  const place = (guide: string) => `${PREFIX}${encodeURIComponent(owner)}:${guide}`;
  const unkept = new Set<string>();
  const store: SeenGuides = {
    owner,
    has: (guide) => {
      if (unkept.has(guide)) return true;
      try {
        return globalThis.localStorage.getItem(place(guide)) !== null;
      } catch {
        return true;
      }
    },
    add: (guide) => {
      try {
        globalThis.localStorage.setItem(place(guide), new Date().toISOString());
      } catch {
        unkept.add(guide);
      }
    },
  };
  stores.set(owner, store);
  return store;
}
