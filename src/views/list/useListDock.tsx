"use client";

import { ActionDock, useDockHost } from "@sincpro/web-ui/components/record/ActionDock";
import type { DockAction } from "@sincpro/web-ui/components/record/dock";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { bySurface } from "@sincpro/web-ui/foundations/pickBy";
import { useSurface } from "@sincpro/web-ui/foundations/surface";
import { useViewStyle } from "@sincpro/web-ui/foundations/viewStyle";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import { X } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";

/** Where a list's actions, and what is done to its chosen rows, were put. */
export type ListDockPlaces = {
  /** The bar's own actions; `undefined` when they float, or there are none. */
  actions: ReactNode;
  /** The pill of the chosen rows, wherever it is drawn; `null` while none is chosen. */
  selectionPill: ReactNode;
  /** The chosen rows' pill floats: the bar keeps its search, and does not say the count. */
  isSelectionFloating: boolean;
  /** What is drawn over the list, at the bottom of the screen. */
  floating: ReactNode;
  /** Something of this list floats at the bottom of the screen, now or while rows are chosen. */
  reachesBottom: boolean;
};

/* ONE gold per screen, and inside a record it is the record's: on its own line a collection
   draws its primary as the others. Taking the record's place, it is the only pill there is. */
const quiet = (actions: readonly DockAction[]): readonly DockAction[] =>
  actions.map((one) => (one.primary === true ? { ...one, primary: false } : one));

/**
 * THE DOCK: the list's actions and what is done to the chosen rows, from the same data.
 * Where they go is the view style's: `traditional` draws them as the bar's buttons (the
 * primary first and gold, «⋯» with the rest), and the chosen rows' in the bar in place of the
 * search; `modern` floats ONE pill at the bottom of the screen, centred, as a record does —
 * named by the list it acts on («Pedidos │ Importar · Exportar ▾ · Nueva cotización»), so one
 * action is never a lone button in a ring —, and while rows are chosen, what is done to them
 * instead («3 elegidas ✕ │ …»). `placement="bar"` keeps a modern list's actions in its header.
 *
 * A collection (`embedded`) is a field of the record, and the record owns the screen's ONE
 * floating place (`DockHost`): its own actions stay on its line, and what is done to its
 * chosen rows TAKES the record's place in the modern style — or goes to its line while the
 * record is saying Save / Discard, which keeps the place. Without a record that floats
 * (a dialog, the traditional style) it floats on its own, as a screen's list does.
 */
export function useListDock<T extends object>({
  dock,
  actions: written,
  selection,
  identity,
  embedded = false,
}: ListViewProps<T>): ListDockPlaces {
  const copy = useUiCopy();
  const host = useDockHost();
  const isModern = useViewStyle() === "modern";
  const actionsAt = dock?.placement ?? (isModern && !embedded ? "bottom" : "bar");
  const selectionAt = dock?.selectionPlacement ?? (isModern ? "bottom" : "bar");
  const goesIntoHost = embedded && host !== null && selectionAt === "bottom";
  const onChosen =
    selection === undefined || selection.count === 0 ? undefined : dock?.selection;
  const isSelectionFloating =
    onChosen !== undefined && selectionAt === "bottom" && !(goesIntoHost && host.dirty);
  const isTaking = isSelectionFloating && goesIntoHost;
  const take = host?.take;
  useEffect(() => (isTaking ? take?.() : undefined), [isTaking, take]);

  /* While rows are chosen, the gold is what is done to them: «Nuevo» is still there, quiet. */
  const isGoldTaken = embedded || onChosen?.some((one) => one.primary === true) === true;
  const actionsPill =
    dock?.actions === undefined ? undefined : (
      <ActionDock
        placement={actionsAt === "bottom" ? "bottom" : "inline"}
        actions={isGoldTaken && actionsAt === "bar" ? quiet(dock.actions) : dock.actions}
        look={dock.look ?? (actionsAt === "bottom" ? "chrome" : "bare")}
        visible={dock.visible}
        label={dock.label}
        lead={
          actionsAt === "bottom" && identity?.title !== undefined ? (
            <DockName name={identity.title} />
          ) : undefined
        }
      />
    );
  const selectionPill =
    selection === undefined || onChosen === undefined ? null : (
      <ActionDock
        /* Into the record's band it is only the pill: the band is the record's. */
        placement={isSelectionFloating && !isTaking ? "bottom" : "inline"}
        actions={embedded && !isSelectionFloating ? quiet(onChosen) : onChosen}
        /* Floating, the pill says how many and offers the rest; in the bar the bar does. */
        lead={
          isSelectionFloating ? (
            <DockCount
              count={selection.count}
              onClear={selection.clear}
              matching={selection.matching}
            />
          ) : undefined
        }
        look={dock?.look ?? (isSelectionFloating ? "chrome" : "bare")}
        visible={dock?.visible}
        label={dock?.selectionLabel ?? copy.selection.more}
      />
    );

  /* At the bottom there is ONE pill: the chosen rows' while some are chosen, else the list's. */
  const floatingOf = (): ReactNode => {
    if (isTaking)
      return host.target === null ? null : createPortal(selectionPill, host.target);
    if (isSelectionFloating) return selectionPill;
    return actionsAt === "bottom" ? actionsPill : null;
  };
  const inBar = actionsAt === "bar" ? actionsPill : undefined;
  return {
    actions: dock?.actions === undefined ? written : inBar,
    selectionPill,
    isSelectionFloating,
    floating: floatingOf(),
    reachesBottom: !embedded && (actionsAt === "bottom" || selectionAt === "bottom"),
  };
}

/** The list's name at the start of its floating pill: what its actions act on. The same chip as
 *  the chosen rows' «3 elegidas ✕», so the pill reads the same way whichever it holds. */
function DockName({ name }: { name: string }) {
  const drawnOn = useSurface();
  return (
    <span
      className={`inline-flex h-(--size-control-md) max-w-(--container-crumb) items-center rounded-pill px-3 text-meta font-medium ${bySurface(
        drawnOn,
        "bg-ink/8 text-ink",
        "bg-chrome-ink/14 text-chrome-ink",
      )}`}
    >
      <span className="truncate">{name}</span>
    </span>
  );
}

/** «3 elegidas ✕» at the start of the chosen rows' pill, on the pill's band — and «Elegir los
 *  187 que coinciden» while only the page is chosen. */
function DockCount({
  count,
  onClear,
  matching,
}: {
  count: number;
  onClear: () => void;
  matching?: { total: number; onSelect: () => void };
}) {
  const copy = useUiCopy();
  const drawnOn = useSurface();
  return (
    <>
      <span
        className={`inline-flex h-(--size-control-md) items-center gap-1.5 rounded-pill pr-1 pl-3 text-meta font-medium ${bySurface(
          drawnOn,
          "bg-ink/8 text-ink",
          "bg-chrome-ink/14 text-chrome-ink",
        )}`}
      >
        <span className="tabular-nums">{numberFormat(copy.locale).format(count)}</span>
        {count === 1 ? copy.selection.chosenOne : copy.selection.chosen}
        <button
          type="button"
          onClick={onClear}
          aria-label={copy.selection.clear}
          title={copy.selection.clear}
          className={`inline-flex size-6 items-center justify-center rounded-pill transition-colors duration-(--duration-instant) ${bySurface(
            drawnOn,
            "hover:bg-ink/10",
            "hover:bg-chrome-ink/20",
          )}`}
        >
          <X className="size-3.5" strokeWidth={2.5} aria-hidden />
        </button>
      </span>
      {matching === undefined || matching.total <= count ? null : (
        <button
          type="button"
          onClick={matching.onSelect}
          className={`rounded-pill px-2 text-meta font-medium underline-offset-4 hover:underline ${bySurface(
            drawnOn,
            "text-primary",
            "text-chrome-link",
          )}`}
        >
          {fillCopy(copy.selection.allMatching, {
            count: numberFormat(copy.locale).format(matching.total),
          })}
        </button>
      )}
    </>
  );
}
