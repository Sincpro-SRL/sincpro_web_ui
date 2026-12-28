"use client";

import { BoardColumns } from "@sincpro/web-ui/components/listing/BoardColumns";
import type { CardWays, ListSet } from "@sincpro/web-ui/components/listing/listSet";
import { RecordCard } from "@sincpro/web-ui/components/listing/RecordCard";
import { Row, RowHeader } from "@sincpro/web-ui/components/listing/Row";
import { RowActionButtons } from "@sincpro/web-ui/primitives/table/RowActions";
import { ListPiles } from "@sincpro/web-ui/views/list/ListPiles";
import type { ListViewProps } from "@sincpro/web-ui/views/list/types";
import { Fragment, type ReactNode } from "react";

/**
 * Context: the presentations that draw one record under another — rows, tiles, a board. Each is
 * told by the same `row` when the list has nothing of its own for it, and answers a press by the
 * set's rule (`ListSet.press`), never by one written here.
 */

type PresentationProps<T extends object> = { list: ListViewProps<T>; set: ListSet<T> };

/** The body of a list that asked for nothing else, or for a face it did not declare. */
export function RowsPresentation<T extends object>({ list, set }: PresentationProps<T>) {
  const { items, row, rowHeader, rowActions, rowClick = "peek", onChoose, selection } = list;
  const { keyOf, press, peek, open } = set;
  const isChoosing = onChoose !== undefined;

  /* A row's end: what its description draws, then what is done to it (`rowActions`) — the
     same actions the table offers, so switching to rows loses none. Not while choosing: then
     a press chooses, and nothing else is offered. */
  const trailOf = (item: T, drawn: ReactNode): ReactNode => {
    const offered = rowActions === undefined || isChoosing ? [] : rowActions(item);
    if (offered.length === 0) return drawn ?? undefined;
    return (
      <>
        {drawn}
        <RowActionButtons actions={offered} />
      </>
    );
  };

  /* The shape of a row of THIS list, so that the header reserves the
     same spacers. The first is looked at and not all: the icon and the actions
     are decided by the view for the whole list — if the first has no icon, none has. */
  const first = items[0];
  const firstRow = first === undefined ? undefined : row(first);
  const onOpen = isChoosing ? press : open;

  return (
    /* The header goes BEFORE the buckets and not inside each one:
       it labels the row, and the row is the same in all five buckets. */
    <>
      {rowHeader === undefined || first === undefined ? null : (
        <RowHeader
          name={rowHeader.name}
          meta={rowHeader.meta}
          tags={rowHeader.tags}
          withSelection={selection !== undefined}
          withIcon={firstRow?.icon !== undefined}
          withAvatar={firstRow?.avatar !== undefined}
          trail={{
            actions: trailOf(first, firstRow?.actions),
            peek: peek !== undefined,
            open: open !== undefined,
          }}
        />
      )}
      <ListPiles list={list} set={set}>
        {(inside) =>
          inside.map((item) => {
            const described = row(item);
            const id = keyOf(item);
            return (
              <Row
                key={id}
                icon={described.icon}
                avatar={described.avatar}
                name={described.name}
                tags={described.tags ?? undefined}
                meta={described.meta}
                actions={trailOf(item, described.actions)}
                onOpen={onOpen === undefined ? undefined : () => onOpen(item)}
                onPeek={peek === undefined ? undefined : () => peek(item)}
                openers={!isChoosing}
                click={rowClick}
                selected={selection === undefined ? undefined : selection.has(id)}
                onSelectedChange={
                  selection === undefined ? undefined : () => selection.toggle(id)
                }
              >
                {described.children}
              </Row>
            );
          })
        }
      </ListPiles>
    </>
  );
}

/** What a press on one card does, already bound to its record. Handed to the application's own
 *  card: a way in the list does not offer is absent, not `undefined`. */
function waysOf<T>({ press, peek, open }: ListSet<T>, item: T): CardWays {
  return {
    ...(press === undefined ? {} : { press: () => press(item) }),
    ...(peek === undefined ? {} : { peek: () => peek(item) }),
    ...(open === undefined ? {} : { open: () => open(item) }),
  };
}

const TILE_GRID = {
  sm: "grid-cols-(--grid-tiles-sm)",
  md: "grid-cols-(--grid-tiles-md)",
  lg: "grid-cols-(--grid-tiles-lg)",
} as const;

/** A tile is a card in its tile shape: the picture on top, pressed whole. Without a `card` of
 *  its own, it is told by the row — its name, its meta, its chips, its icon. */
export function TilesPresentation<T extends object>({ list, set }: PresentationProps<T>) {
  const { tiles, row } = list;
  const tileOf = (item: T): ReactNode => {
    const ways = waysOf(set, item);
    if (tiles?.card !== undefined) return tiles.card(item, ways);
    const { name, tags, meta, icon } = row(item);
    return (
      <RecordCard
        layout="tile"
        title={name}
        tags={tags ?? undefined}
        meta={meta}
        media={icon === undefined ? undefined : { icon }}
        onOpen={ways.press}
      />
    );
  };
  return (
    <div className="flex flex-col">
      <ListPiles list={list} set={set}>
        {(inside) => (
          <div
            data-ui="list.tiles"
            className={`grid gap-3 p-3 ${TILE_GRID[tiles?.size ?? "md"]}`}
          >
            {inside.map((item) => (
              <Fragment key={set.keyOf(item)}>{tileOf(item)}</Fragment>
            ))}
          </div>
        )}
      </ListPiles>
    </div>
  );
}

/** Cards: in the lanes of their stage when the list declares them, else in a grid. */
export function BoardPresentation<T extends object>({ list, set }: PresentationProps<T>) {
  const { card, boardStages, row } = list;
  const cardOf = (item: T): ReactNode => {
    const ways = waysOf(set, item);
    if (card !== undefined) return card(item, ways);
    const { name, tags, meta } = row(item);
    /* A card answers a click like a row does: a look first when there is one. */
    return (
      <RecordCard title={name} tags={tags ?? undefined} meta={meta} onOpen={ways.press} />
    );
  };
  const keyed = (item: T) => <Fragment key={set.keyOf(item)}>{cardOf(item)}</Fragment>;
  if (boardStages !== undefined)
    return (
      <BoardColumns items={set.items} keyOf={set.keyOf} stages={boardStages} card={keyed} />
    );
  return (
    <div className="flex flex-col">
      <ListPiles list={list} set={set}>
        {(inside) => (
          <div className="grid gap-3 p-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {inside.map(keyed)}
          </div>
        )}
      </ListPiles>
    </div>
  );
}
