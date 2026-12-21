"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { useKeysHint, useShortcuts } from "@sincpro/web-ui/foundations/shortcut";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { Kbd } from "@sincpro/web-ui/primitives/hint/Kbd";

export type CallNextProps = {
  onCall: () => void;
  disabled?: boolean;
  /** The key that calls. `N` by default. `false` leaves the keyboard alone. */
  shortcut?: string | false;
};

/**
 * Call the next ticket. Numbering, priority and voice stay in the application: this button
 * only reports the press, and binds the key while it is on screen.
 */
export function CallNext({ onCall, disabled = false, shortcut = "N" }: CallNextProps) {
  const copy = useUiCopy();
  const keys = shortcut === false ? undefined : shortcut;
  const hint = useKeysHint(keys);
  useShortcuts(keys === undefined ? [] : [{ keys, run: onCall, enabled: !disabled }]);
  return (
    <span data-ui="call-next" className="inline-flex">
      <Button
        role="primary"
        disabled={disabled}
        onClick={onCall}
        aria-keyshortcuts={hint?.aria}
      >
        {copy.queue.callNext}
        {keys === undefined ? null : <Kbd keys={keys} />}
      </Button>
    </span>
  );
}
