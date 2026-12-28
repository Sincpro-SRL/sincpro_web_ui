import type { BuiltInPresent } from "@sincpro/web-ui/components/listing/set";
import type { ListPresent } from "@sincpro/web-ui/components/listing/set";
import {
  flatten,
  loose,
  readSlot,
  readSlots,
  slotOf,
} from "@sincpro/web-ui/foundations/slots";
import * as slots from "@sincpro/web-ui/views/list/slots";
import type {
  ListFace,
  ListSetProps,
  ListSheet,
  ListViewProps,
} from "@sincpro/web-ui/views/list/types";
import { MapPin } from "lucide-react";
import type { ReactNode } from "react";

/* The faces the package draws: the name of the slot IS the name of the presentation. As a
   record of the union, a face added to it does not compile until it is here. */
const BUILT_IN: Readonly<Record<BuiltInPresent, true>> = {
  rows: true,
  table: true,
  board: true,
  tiles: true,
  sheet: true,
  report: true,
  pivot: true,
  chart: true,
  calendar: true,
  gantt: true,
  timeline: true,
  compare: true,
  review: true,
  map: true,
  plan: true,
  queue: true,
};

/** What the list reads by name; anything else written in it is drawn below. */
const KNOWN = ["bar", "metrics", "filters", "present", ...Object.keys(BUILT_IN)];

const isBuiltIn = (name: string | undefined): name is BuiltInPresent =>
  name !== undefined && Object.hasOwn(BUILT_IN, name);

/** What a list is drawn from beyond its set: what its children say. */
export type ListTree<T extends object> = Omit<ListViewProps<T>, keyof ListSetProps<T>> & {
  /** The faces there are are the ones written, IN THAT ORDER. The switcher cannot offer one
   *  that cannot be drawn: the one drawn and the one offered are the same node. */
  presents: readonly ListPresent[];
};

/**
 * What the children of a `List` say, read once: its bar, what goes under it, and each face with
 * what it was written with.
 *
 * Context: it is a function of the children and nothing else, so what a tree MEANS — which faces
 * it offers and in which order, that an application's face cannot take the name of a built-in
 * one — is read here and tested without drawing a list.
 */
export function readList<T extends object>(children: ReactNode): ListTree<T> {
  const top = flatten(children);
  const bar = flatten(readSlot(top, slots.Bar)?.children);
  const rows = readSlot(top, slots.Rows<T>);
  const table = readSlot(top, slots.Table<T>);
  const board = readSlot(top, slots.Board<T>);
  const sheet = readSlot(top, slots.Sheet<T>);
  const rest = loose(top, KNOWN);

  return {
    identity: readSlot(bar, slots.Identity),
    crumbs: readSlot(bar, slots.Crumbs)?.crumbs,
    search: readSlot(bar, slots.Search)?.children ?? undefined,
    actions: readSlot(bar, slots.Actions)?.children ?? undefined,
    dock: readSlot(bar, slots.Dock),
    pagination: readSlot(bar, slots.Pagination)?.children ?? undefined,
    views: readSlot(bar, slots.Views)?.children ?? undefined,
    metrics: readSlot(top, slots.Metrics)?.children ?? undefined,
    filters: readSlot(top, slots.Filters)?.children ?? undefined,

    ...table,
    row: rows?.row ?? (() => ({ name: "" })),
    rowHeader: rows?.header,
    /* What is done to a row is the SET's, not the table's: the rows draw the same ones, so
       switching presentation loses none. */
    rowActions: table?.rowActions ?? rows?.rowActions,
    card: board?.card,
    boardStages: board?.stages,
    tiles: readSlot(top, slots.Tiles<T>),
    sheet: hasOwnColumns(sheet) ? sheet : undefined,
    report: readSlot(top, slots.Report),
    pivot: readSlot(top, slots.Pivot<T>),
    chart: readSlot(top, slots.Chart<T>),
    calendar: readSlot(top, slots.Calendar<T>),
    gantt: readSlot(top, slots.Gantt<T>),
    timeline: readSlot(top, slots.Timeline<T>),
    compare: readSlot(top, slots.Compare<T>),
    review: readSlot(top, slots.Review<T>),
    plan: readSlot(top, slots.Plan<T>),
    queue: readSlot(top, slots.Queue<T>),
    faces: facesOf<T>(top),
    presents: presentsOf(top),
    /* The escape hatch: what the archetype did not foresee is drawn anyway, below. Something
       showing up here is the sign that the archetype is missing a piece. */
    children: rest.length === 0 ? undefined : rest,
  };
}

/** Which presentations were written, in the order they were. */
function presentsOf(nodes: readonly ReactNode[]): ListPresent[] {
  return nodes.flatMap((node): ListPresent[] => {
    const name = slotOf(node);
    if (isBuiltIn(name)) return [name];
    return readSlots([node], slots.Present).map((face) => face.id);
  });
}

/** The presentations drawn by the application: its own (`List.Present`) and the map. An id that
 *  repeats or that shadows a built-in one would make the switcher offer two buttons for one
 *  thing. */
function facesOf<T>(nodes: readonly ReactNode[]): ListFace<T>[] {
  const faces = readSlots(nodes, slots.Present<T>).map(({ children, ...face }) => ({
    ...face,
    render: children,
  }));
  for (const [at, { id }] of faces.entries()) {
    if (isBuiltIn(id) || faces.findIndex((one) => one.id === id) !== at) {
      throw new Error(`List.Present: «${id}» is already a presentation of this list`);
    }
  }
  const map = readSlot(nodes, slots.Map<T>);
  if (map === undefined) return faces;
  const { label = "", icon = MapPin, wide, children } = map;
  return [...faces, { id: "map", label, icon, wide, render: children }];
}

/** The sheet of raw data brings its columns; without them it is drawn from the table's. */
function hasOwnColumns<T>(sheet: Partial<ListSheet<T>> | undefined): sheet is ListSheet<T> {
  return sheet?.columns !== undefined && sheet.cell !== undefined;
}

/**
 * The same list with nothing to act on: it opens, chooses, creates and moves nothing, and no
 * cell opens an editor. In one place, so whoever passes the handlers generically does not strip
 * them one by one, and a new way of acting has one place to be left out of.
 */
export function readOnlyList<T extends object>(list: ListViewProps<T>): ListViewProps<T> {
  return {
    ...list,
    onOpen: undefined,
    onPeek: undefined,
    onOpenIn: undefined,
    openTargets: undefined,
    onChoose: undefined,
    selection: undefined,
    dock: undefined,
    create: undefined,
    /* Moving a record is writing its position. */
    onReorder: undefined,
    rowActions: undefined,
    row: (item) => ({ ...list.row(item), actions: undefined }),
    columns: list.columns?.map((column) => ({ ...column, edit: undefined })),
  };
}
