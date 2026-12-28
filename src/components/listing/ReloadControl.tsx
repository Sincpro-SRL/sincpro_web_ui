"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import { IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { Menu } from "@sincpro/web-ui/primitives/menu/Menu";
import { RefreshCw, Timer } from "lucide-react";

/** The intervals offered when the screen names none, in seconds. */
const RELOAD_CHOICES: readonly number[] = [10, 30, 60, 300];

export type ReloadControlProps = {
  /** Reads what is on screen again, now. */
  onReload: () => void;
  /** Every how many seconds it is read by itself; `null` = only by hand. */
  seconds?: number | null;
  /** Without it the interval is not the person's to choose: only the button is drawn. */
  onSecondsChange?: ((seconds: number | null) => void) | undefined;
  /** The intervals offered, in seconds. */
  choices?: readonly number[] | undefined;
  /** It is reading: the button turns and waits. */
  busy?: boolean;
  /** Why it waits — «unsaved changes». Reading again now would be wrong, so the button is off. */
  paused?: string | undefined;
};

/**
 * READ AGAIN — the button that reads what is on screen, and every how long it does by itself.
 *
 *     <ReloadControl
 *       onReload={reload}
 *       seconds={seconds}
 *       onSecondsChange={setSeconds}
 *       paused={dirty ? "hay cambios sin guardar" : undefined}
 *     />
 *
 * It keeps no clock and reads nothing: it says how it is and what was asked. Who has the data
 * counts the time, since only they know when reading would step on somebody's work. The same
 * control serves a list, a record and a board.
 */
export function ReloadControl({
  onReload,
  seconds = null,
  onSecondsChange,
  choices = RELOAD_CHOICES,
  busy = false,
  paused,
}: ReloadControlProps) {
  const copy = useUiCopy().reload;
  const surface = useSurface();
  const labelOf = (count: number) =>
    count >= 60 && count % 60 === 0
      ? fillCopy(copy.minutes, { count: count / 60 })
      : fillCopy(copy.seconds, { count });
  /* An interval the screen started with is offered too: a menu that does not show what is
     chosen reads as if nothing were. */
  const offered =
    seconds === null || choices.includes(seconds)
      ? choices
      : [...choices, seconds].sort((one, other) => one - other);
  return (
    <span className="inline-flex min-w-0 items-center" data-ui="reload">
      {/* Drawn, not left to the tooltip: a button that is off shows none, so whoever looks would
          see a dead button and no reason. The button's name already says it aloud. */}
      {paused === undefined ? null : (
        <span
          aria-hidden
          className={`truncate text-meta ${surface === "chrome" ? "text-chrome-muted" : "text-muted"}`}
        >
          {fillCopy(copy.paused, { reason: paused })}
        </span>
      )}
      <IconButton
        icon={RefreshCw}
        label={paused === undefined ? copy.now : fillCopy(copy.paused, { reason: paused })}
        onClick={onReload}
        busy={busy}
        disabled={paused !== undefined}
      />
      {onSecondsChange === undefined || offered.length === 0 ? null : (
        <Menu
          label={seconds === null ? copy.menu : labelOf(seconds)}
          title={copy.menu}
          surface={surface}
          icon={Timer}
          iconOnly={seconds === null}
          active={seconds !== null}
          variant="text"
          align="end"
          width="sm"
          groups={[
            {
              label: copy.menu,
              options: [
                {
                  id: "off",
                  label: copy.off,
                  checked: seconds === null,
                  onSelect: () => onSecondsChange(null),
                },
                ...offered.map((count) => ({
                  id: String(count),
                  label: labelOf(count),
                  checked: seconds === count,
                  onSelect: () => onSecondsChange(count),
                })),
              ],
            },
          ]}
        />
      )}
    </span>
  );
}
