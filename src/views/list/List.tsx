import { readList, readOnlyList } from "@sincpro/web-ui/views/list/listTree";
import { ListView } from "@sincpro/web-ui/views/list/ListView";
import * as slots from "@sincpro/web-ui/views/list/slots";
import type { ListSetProps, ListViewProps } from "@sincpro/web-ui/views/list/types";
import type { ReactNode } from "react";

/**
 * ARCHETYPE 1 — N things, written as a TREE.
 *
 * Context: a list has the same kind of optional shape as a record —
 * is there a search? is there a pager? can this be seen as a table?— and a list
 * of props answers it with `pagination={undefined}` and with a SECOND prop that
 * declares which faces are offered. The two can contradict each other: asking for the table
 * without columns is offering a view that cannot be drawn, and nobody complains.
 *
 *     <List items={invoices} keyOf={(i) => i.id} group={grouping}>
 *       <List.Bar>
 *         <List.Crumbs crumbs={[…]} />
 *         <List.Identity title="Facturas" counters={[…]} />
 *         <List.Search>{searchBar}</List.Search>
 *         <List.Actions>…</List.Actions>
 *         <List.Pagination>{pagination}</List.Pagination>
 *       </List.Bar>
 *
 *       <List.Rows row={row} header={{ name: "número" }} />
 *       <List.Table columns={columns} totals />
 *       <List.Pivot spec={salesBySeller} />
 *     </List>
 *
 * ── The faces there are, are the ones WRITTEN ───────────────────────
 *
 * The switcher offers the presentations that appear in the tree, in the order
 * they were written. There is no separate list declaring which they are, because
 * that list is the one that gets out of sync: **if there is no `<List.Table>`, there is no
 * table**, and one that cannot be drawn cannot be asked for.
 *
 * ── The face says WHAT the list is OF ───────────────────────────────
 *
 *     <List.Table<Invoice> columns={…} />
 *
 * A slot cannot inherit the parent's type —TypeScript does not link `<List>`'s
 * generic with a child's— so the face declares it, once, and everything
 * inside is inferred: `columns` is typed against `Invoice` and `row` receives
 * an `Invoice`. It is one annotation per face and it is the only one needed.
 *
 * ── What did NOT become a tree ──────────────────────────────────────
 *
 * `items`, `keyOf`, `group`, `selection`, `sort`, `state`: they are states of the
 * SET and not regions of the screen. Leaving them out changes the shape of
 * nothing — it is the same rule by which `identity` and `dirty` remain props
 * on `Record`.
 *
 * ── A list INSIDE a record: `embedded` ──────────────────────────────
 *
 *     <Record.Page id="items" label="journal items">
 *       <List items={…} keyOf={…} embedded sortable={…} present={…}>
 *         <List.Bar>
 *           <List.Search><SearchField … /></List.Search>
 *         </List.Bar>
 *         <List.Table columns={…} totals />
 *         <List.Rows row={…} />
 *         <List.Sheet />
 *       </List>
 *     </Record.Page>
 *
 * A one2many or many2many shown as a collection is the SAME set as a module's main list —
 * it searches, sorts, chooses columns, selects and switches presentation the same way, so
 * it is the same `List` and not a smaller sibling that would drift. What changes is WHERE
 * it sits, and only the composer knows that (the same reason `Listing`'s `sticky` is
 * opt-in), so it is a prop and not a guess:
 *
 *   - Guessed from «no `List.Identity`», a full-page list that happens to have only a
 *     search would lose its sticky bar; guessed from being inside `Record`, a view would
 *     have to know another view. Neither is a fact this file can see.
 *   - Not a slot: it is not a region of the screen, it is how all of them are laid out —
 *     the rule above for `items`, `sort` and `state`.
 *
 * Embedded, the bar is ONE line (search filling, count, sort · columns · switcher,
 * actions) that does not stick and does not move into the frame's header slot — the
 * record already has its own sticky parts. Identity and crumbs are not drawn: the
 * record's tab and crumbs already say them. The reasoning for the line is in
 * `ListingBar`'s header.
 *
 * ── A presentation of your own: `List.Present` ──────────────────────
 *
 *     <List.Present<Store> id="gallery" label="Galería" icon={Images}>
 *       {(set) => <StoreGallery stores={set.items} pick={set.press} />}
 *     </List.Present>
 *
 * The package draws the faces written as slots. An application that needs another — a
 * gallery, a face of its own — writes `List.Present` in the tree like the others, takes
 * its place in the switcher in the order it was written, and draws from the SAME set
 * (`ListSet`): sorted by the bar, split by the search's grouping, with the selection and
 * the rule of what a press does. What it draws is its own — the list only hands it the set.
 */

export type ListProps<T extends object> = ListSetProps<T> & {
  /** Nothing in it can be acted on: no opening, peeking, selecting, creating nor row
   *  actions — a list to read, like the lines of a record in view mode. One switch, so whoever
   *  passes the handlers generically does not have to strip them one by one. */
  readOnly?: boolean;
  children?: ReactNode;
};

/** The list itself: it reads its tree (`readList`) and hands it to the drawing with its set. */
export function List<T extends object>({ readOnly = false, children, ...set }: ListProps<T>) {
  const tree = readList<T>(children);
  const list: ListViewProps<T> = {
    ...set,
    ...tree,
    /* Without `present`, the first face written — as documented. Falling to the view's
       default («rows») drew empty lines for a list that wrote only `List.Table`. */
    present: set.present ?? tree.presents[0],
  };
  return <ListView<T> {...(readOnly ? readOnlyList(list) : list)} />;
}

List.Bar = slots.Bar;
List.Crumbs = slots.Crumbs;
List.Identity = slots.Identity;
List.Search = slots.Search;
List.Actions = slots.Actions;
List.Dock = slots.Dock;
List.Pagination = slots.Pagination;
List.Views = slots.Views;
List.Metrics = slots.Metrics;
List.Filters = slots.Filters;
List.Rows = slots.Rows;
List.Table = slots.Table;
List.Board = slots.Board;
List.Tiles = slots.Tiles;
List.Sheet = slots.Sheet;
List.Report = slots.Report;
List.Pivot = slots.Pivot;
List.Chart = slots.Chart;
List.Calendar = slots.Calendar;
List.Gantt = slots.Gantt;
List.Timeline = slots.Timeline;
List.Compare = slots.Compare;
List.Review = slots.Review;
List.Map = slots.Map;
List.Plan = slots.Plan;
List.Queue = slots.Queue;
List.Present = slots.Present;
