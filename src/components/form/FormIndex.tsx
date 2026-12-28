"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { STICKY_TOP } from "@sincpro/web-ui/foundations/stickyStyle";
import {
  createContext,
  type CSSProperties,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

/* ==================================================================== *
 *  THE INDEX OF A FORM — its sections, beside them («settings» and «sections» styles).
 *
 *  A form of six cards is three screens long, and its sections are the answer to «where
 *  is…»: the index names them at the sheet's left, marks the one being read as the form
 *  scrolls, and brings one into view on press — a settings page's left column.
 *
 *  Context: the sections say themselves. Each titled `FormSection` registers its title here
 *  as it mounts (`useFormIndexEntry`) and leaves as it unmounts, so a section that shows up
 *  with a state, or a record that draws its own, is in the index with nothing declared twice.
 *  The order is the DOCUMENT's, not the order they mounted in: a section that appears later
 *  above the others is listed where it is drawn.
 *
 *  With fewer than two sections there is nothing to find: no index. Below the sheet width
 *  that holds it beside the cards (`@3xl/form`), it is not drawn either — on a phone the
 *  cards are the index, one under the other.
 * ==================================================================== */

type Entry = {
  id: string;
  title: string;
  /** It is one of a group's (`FormGroup`): listed under its name. */
  grouped?: boolean;
};

/** Whether what is drawn is inside a `FormGroup`. */
const Grouped = createContext(false);

export function FormGroupScope({ children }: { children: ReactNode }) {
  return <Grouped value={true}>{children}</Grouped>;
}

export function useInFormGroup(): boolean {
  return useContext(Grouped);
}

type Registry = {
  register: (entry: Entry) => () => void;
  subscribe: (listener: () => void) => () => void;
  snapshot: () => readonly Entry[];
};

function createRegistry(): Registry {
  let entries: readonly Entry[] = [];
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  return {
    register(entry) {
      entries = [...entries.filter((one) => one.id !== entry.id), entry];
      emit();
      return () => {
        entries = entries.filter((one) => one.id !== entry.id);
        emit();
      };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: () => entries,
  };
}

const NONE: readonly Entry[] = [];

/* A step below what sticks above it — the same step the cards keep from the bar. */
const INDEX_TOP: CSSProperties = {
  top: `calc(var(${STICKY_TOP}, 0px) + var(--spacing) * 3)`,
};
const IndexContext = createContext<Registry | null>(null);

/** Where a form's sections register: the sheet of a «settings» or «sections» form. */
export function FormIndexScope({ children }: { children: ReactNode }) {
  const [registry] = useState(createRegistry);
  return <IndexContext value={registry}>{children}</IndexContext>;
}

/** A section's place in the index: the id to give its element, or `undefined` when it is not
 *  listed — no title, or no index around it. For a block an application draws itself; a
 *  `FormSection` lists itself. */
export function useFormIndexEntry(title: string | undefined): string | undefined {
  const registry = useContext(IndexContext);
  const id = useId();
  const grouped = useInFormGroup();
  useEffect(() => {
    if (registry === null || title === undefined) return;
    return registry.register({ id, title, grouped });
  }, [registry, id, title, grouped]);
  return registry === null || title === undefined ? undefined : id;
}

function inDocumentOrder(entries: readonly Entry[]): Entry[] {
  return [...entries].sort((one, other) => {
    const first = document.getElementById(one.id);
    const second = document.getElementById(other.id);
    if (first === null || second === null) return 0;
    return first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
}

/** The index itself: the sections' titles, the current one marked, each bringing its
 *  section into view. Drawn by `Sheet` in the «settings» style. */
export function FormIndex() {
  const copy = useUiCopy();
  const registry = useContext(IndexContext);
  const entries = useSyncExternalStore(
    registry?.subscribe ?? (() => () => undefined),
    registry?.snapshot ?? (() => NONE),
    () => NONE,
  );
  const ordered = useMemo(() => inDocumentOrder(entries), [entries]);
  const [current, setCurrent] = useState<string | undefined>(undefined);

  /* The section being read is the LAST one whose top went past the upper two fifths of what
     scrolls — the one whose title just went by is still being read until the next arrives —,
     and at the end of the scroll, the last section: a short last card never reaches that
     line, and pressing it in the index must mark it. Measured on scroll (capture: a record in
     a panel scrolls its own box), once a frame. */
  useEffect(() => {
    if (ordered.length < 2) return;
    let frame = 0;
    const measure = (scroller: Element | null) => {
      const height = scroller === null ? window.innerHeight : scroller.clientHeight;
      const top = scroller === null ? 0 : scroller.getBoundingClientRect().top;
      const atEnd =
        scroller === null
          ? Math.ceil(window.innerHeight + window.scrollY) >=
            document.documentElement.scrollHeight - 2
          : Math.ceil(scroller.scrollTop + scroller.clientHeight) >=
            scroller.scrollHeight - 2;
      if (atEnd && (scroller !== null || window.scrollY > 0)) {
        setCurrent(ordered.at(-1)?.id);
        return;
      }
      const atStart = scroller === null ? window.scrollY <= 2 : scroller.scrollTop <= 2;
      if (atStart) {
        setCurrent(ordered[0]?.id);
        return;
      }
      const line = top + height * 0.4;
      /* Cards side by side share their top: the first of them is the one being read. */
      let reading = ordered[0]?.id;
      let readingTop = Number.NEGATIVE_INFINITY;
      for (const entry of ordered) {
        const element = document.getElementById(entry.id);
        if (element === null) continue;
        const at = element.getBoundingClientRect().top;
        if (at <= line && at > readingTop + 1) {
          reading = entry.id;
          readingTop = at;
        }
      }
      setCurrent(reading);
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      const scroller =
        target instanceof Element && target !== document.documentElement ? target : null;
      /* Only the scroll that moves the sections: a table scrolling sideways inside one is not. */
      if (
        scroller !== null &&
        !ordered.some((one) => scroller.querySelector(`[id="${one.id}"]`))
      )
        return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => measure(scroller));
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [ordered]);

  if (ordered.length < 2) return null;
  const marked = current ?? ordered[0]?.id;
  const groups = ordered.some((one) => one.grouped === true);
  return (
    <nav
      aria-label={copy.field.sections}
      data-ui="form.index"
      className="hidden w-(--container-form-index) shrink-0 @3xl/form:block"
    >
      {/* Under whatever already sticks (the application bar), not under the window's edge. */}
      <ul className="sticky flex flex-col gap-0.5" style={INDEX_TOP}>
        {ordered.map((entry) => (
          <li key={entry.id}>
            <a
              href={`#${entry.id}`}
              aria-current={entry.id === marked ? ("location" as const) : undefined}
              onClick={(event) => {
                event.preventDefault();
                document.getElementById(entry.id)?.scrollIntoView({ block: "start" });
                setCurrent(entry.id);
              }}
              className={`${entry.grouped === true ? "pl-5" : ""} ${groups && entry.grouped !== true ? "font-medium" : ""} block truncate rounded-ui-nav px-2.5 py-1.5 text-meta first-letter:uppercase text-muted transition-colors duration-(--duration-instant) outline-0 hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-primary aria-[current]:bg-ui-nav-current aria-[current]:font-medium aria-[current]:text-ink`}
            >
              {entry.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
