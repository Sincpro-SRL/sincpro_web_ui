"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { type Keys, keysAria } from "@sincpro/web-ui/foundations/keys";
import {
  type ShortcutGroup,
  shortcutsOnScreen,
  useKeyboardPlatform,
  useShortcuts,
} from "@sincpro/web-ui/foundations/shortcut";
import { Dialog } from "@sincpro/web-ui/primitives/dialog/Dialog";
import { Kbd } from "@sincpro/web-ui/primitives/hint/Kbd";
import { Fragment, useId, useState } from "react";

export type KeyboardShortcutsProps = {
  /** The application's own, listed after the ones of the screen: opening its search, printing. */
  groups?: readonly ShortcutGroup[];
  /** What opens it: «?» and Mod+/ — the second also while a field is being typed in —; `false`
   *  leaves it to `open`. */
  keys?: readonly Keys[] | false;
  /** Opened from a menu of the application's; it closes through `onClose`, as `Dialog`. */
  open?: boolean;
  onClose?: () => void;
};

const OPENS: readonly Keys[] = ["?", "Mod+/"];

/**
 * The keys that work on this screen, one press away: mounted once in the application's frame, it
 * draws nothing until «?».
 *
 *     <KeyboardShortcuts groups={[{ title: "En todos lados", shortcuts: [
 *       { label: "Buscar", keys: "Mod+K" },
 *     ] }]} />
 *
 * Context: who enters forty invoices a day works from the keyboard, and the keys were found by
 * accident — a tooltip, a colleague. A page of help goes stale; this one is read from what IS
 * bound: every `Shortcut` with a `label`, an action's own, and what a table or a photo says it
 * answers (`useShortcutGroup`). So it changes with the screen, and never offers a key that does
 * nothing.
 */
export function KeyboardShortcuts({
  groups = [],
  keys = OPENS,
  open = false,
  onClose,
}: KeyboardShortcutsProps) {
  const copy = useUiCopy();
  const [isAsked, setIsAsked] = useState(false);
  const isOpen = open || isAsked;
  useShortcuts(
    keys === false
      ? []
      : keys.map((one) => ({
          keys: one,
          run: () => setIsAsked(true),
          enabled: !isOpen,
          everywhere: true,
        })),
  );
  const close = () => {
    setIsAsked(false);
    onClose?.();
  };
  return (
    <Dialog open={isOpen} onClose={close} title={copy.shortcuts.title}>
      {isOpen ? <ShortcutList groups={groups} keys={keys} /> : null}
    </Dialog>
  );
}

/* Read once, as the window opens: what is under it is what the person was looking at. */
function ShortcutList({
  groups,
  keys,
}: {
  groups: readonly ShortcutGroup[];
  keys: readonly Keys[] | false;
}) {
  const copy = useUiCopy();
  const [onScreen] = useState(() => shortcutsOnScreen(copy.shortcuts.here));
  const own =
    keys === false || keys.length === 0
      ? []
      : [{ title: copy.shortcuts.title, shortcuts: [{ label: copy.shortcuts.show, keys }] }];
  const all = [...onScreen, ...groups, ...own];
  return (
    <div data-ui="keyboard-shortcuts" className="flex flex-col gap-6">
      {all.length === 0 ? (
        <p className="text-body text-muted">{copy.shortcuts.none}</p>
      ) : null}
      {all.map((group) => (
        <Group key={group.title} group={group} />
      ))}
    </div>
  );
}

function Group({ group }: { group: ShortcutGroup }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading}>
      <h3 id={heading} className="mb-1 text-meta font-medium text-muted">
        {group.title}
      </h3>
      <dl className="divide-y divide-line">
        {group.shortcuts.map(({ label, keys }) => (
          <div key={label} className="flex items-center justify-between gap-6 py-2">
            <dt className="min-w-0 text-body text-ink">{label}</dt>
            <dd className="flex shrink-0 items-center gap-1.5">
              {(typeof keys === "string" ? [keys] : keys).map((one, at) => (
                <Combination key={one} keys={one} isFirst={at === 0} />
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* `Kbd` is seen and not heard, beside a control that says its own; here the keys are what is
   being read. */
function Combination({ keys, isFirst }: { keys: Keys; isFirst: boolean }) {
  const copy = useUiCopy();
  const platform = useKeyboardPlatform();
  return (
    <Fragment>
      {isFirst ? null : <span className="text-meta text-muted">{copy.shortcuts.or}</span>}
      <span className="sr-only">{keysAria(keys, platform)}</span>
      <Kbd keys={keys} />
    </Fragment>
  );
}
