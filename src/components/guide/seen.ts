/* Which tours a person has seen, so each one is offered once. Without the client directive: a
   guarded `localStorage`, nothing drawn. */

/**
 * Where an application keeps the tours a person has seen: this browser (`browserSeenGuides`), or
 * a store of its own when they must follow the person to another computer.
 *
 * Keep the object stable between renders (`useMemo`, or outside the component): another one is
 * another person, and is asked again.
 */
export type SeenGuides = {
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
 * itself on every visit.
 */
export function browserSeenGuides({ owner }: { owner: string }): SeenGuides {
  const known = stores.get(owner);
  if (known !== undefined) return known;
  const place = (guide: string) => `${PREFIX}${encodeURIComponent(owner)}:${guide}`;
  const store: SeenGuides = {
    has: (guide) => {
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
        /* Nothing to keep it in: `has` already says it is seen. */
      }
    },
  };
  stores.set(owner, store);
  return store;
}
