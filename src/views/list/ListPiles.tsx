"use client";

import type { ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { GroupHeader, GroupMore } from "@sincpro/web-ui/components/listing/Row";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import {
  pathKey,
  type Pile,
  pileFoot,
  pilePage,
  pilesFoot,
} from "@sincpro/web-ui/foundations/grouping";
import { levelNameOf } from "@sincpro/web-ui/primitives/table/levels";
import { PilePager } from "@sincpro/web-ui/primitives/table/PilePager";
import { pileSummaryOf } from "@sincpro/web-ui/views/list/derive";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import { Fragment, type ReactNode } from "react";

type ListPilesProps<T extends object> = {
  list: ListViewProps<T>;
  set: ListSet<T>;
  /** Draws the records of one bucket — or all of them, when the set is not grouped. */
  children: (inside: readonly T[]) => ReactNode;
};

/** The set in its buckets, for the faces that draw records one under another: rows, cards,
 *  tiles. Not grouped, only its records. */
export function ListPiles<T extends object>({ list, set, children }: ListPilesProps<T>) {
  if (set.piles === null) return children(set.items);
  return (
    <PilesLevel list={list} set={set} piles={set.piles} parent={null}>
      {children}
    </PilesLevel>
  );
}

/** One level of buckets, with what each holds. It draws itself again because the tree
 *  has N levels: a bucket draws its header and, inside, either the buckets
 *  below or the rows — never both. */
function PilesLevel<T extends object>({
  list,
  set,
  piles,
  parent,
  children,
}: ListPilesProps<T> & { piles: readonly Pile<T>[]; parent: Pile<T> | null }) {
  const copy = useUiCopy();
  const { group, columns, selection } = list;
  /* After the last pile of a level that holds fewer than it counts: «Ver 50 grupos más». */
  const morePiles = pilesFoot(parent, piles, group);
  return (
    <>
      {piles.map((pile) => {
        const key = pathKey(pile.path);
        const isOpen = set.isOpen(pile);
        /* The same foot the table draws: «Ver 50 más de 49.950», or «Se muestran 500 de …». */
        const more = isOpen ? pileFoot(pile, group?.onMore !== undefined) : null;
        /* Odoo's pager on the open pile's band, as the table draws it on its row. */
        const page = isOpen ? pilePage(pile, group?.onPage) : null;
        return (
          <Fragment key={key}>
            <GroupHeader
              field={levelNameOf(pile.field, columns)}
              label={pile.label}
              count={pile.count}
              /* What the server summed and wrote, else what the columns add up to — the
                 table's numbers. */
              detail={pile.detail ?? pileSummaryOf(pile, columns, copy)}
              depth={pile.depth}
              open={isOpen}
              onToggle={
                group?.onToggle === undefined ? undefined : () => group.onToggle?.(key)
              }
              choice={
                selection?.groups === undefined
                  ? undefined
                  : {
                      state: selection.groups.state(key),
                      toggle: () => selection.groups?.toggle(key),
                    }
              }
              pager={page === null ? undefined : <PilePager page={page} />}
            />
            {!isOpen ? null : pile.piles.length > 0 ? (
              <PilesLevel list={list} set={set} piles={pile.piles} parent={pile}>
                {children}
              </PilesLevel>
            ) : (
              children(pile.items)
            )}
            {more === null ? null : (
              <GroupMore
                foot={more}
                depth={pile.depth}
                onMore={() => group?.onMore?.(pile)}
              />
            )}
          </Fragment>
        );
      })}
      {morePiles === null ? null : (
        <GroupMore
          foot={morePiles}
          of="piles"
          depth={parent === null ? 0 : parent.depth + 1}
          onMore={() => group?.onMorePiles?.(parent)}
        />
      )}
    </>
  );
}
