"use client";

import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { SearchField } from "@sincpro/web-ui/primitives/choice/SearchField";
import {
  type PopoverControl,
  PopoverField,
} from "@sincpro/web-ui/primitives/field/PopoverField";
import { Tree, type TreeItem } from "@sincpro/web-ui/primitives/tree/Tree";
import { searchTree, treePath } from "@sincpro/web-ui/primitives/tree/treeItems";
import { ListTree } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";

/**
 * One record chosen from its hierarchy, in a form: the account of a line, the category of a
 * product, the location in the warehouse, the cost center.
 *
 * Context: a flat list of three hundred accounts shows «Otros» eleven times; the person chooses
 * by WHERE it is. The panel is the system's `Tree` with a search over it — what is found reads
 * under its groups, and Enter takes the first —, and the box says the path of what was chosen, so
 * «Otros» in a form is still which one. A group that only totals (`disabled`) is not chosen; it
 * still folds and opens.
 *
 * The hierarchy comes whole. One that lives on the server and does not fit a page is a `Picker`
 * with the path as its line of detail.
 */
export function TreePicker({
  items,
  value,
  onChange,
  onClear,
  path = true,
  searchFrom = 8,
  ...control
}: PopoverControl & {
  items: readonly TreeItem[];
  /** The id of the chosen record. */
  value: string | null;
  onChange?: (id: string) => void;
  /** Leaves the field empty. Without it —an obligatory field— the choice changes, never goes. */
  onClear?: () => void;
  /** Whether the box says the groups it hangs from. `false` when the label already does, as a
   *  code does («1.1.02 Bancos»). */
  path?: boolean;
  /** The search shows up from this many records: eight are read, not searched. */
  searchFrom?: number;
}) {
  const copy = useUiCopy();
  const trail = value === null ? [] : treePath(items, value);
  const chosen = trail.at(-1);
  const groups = path ? trail.slice(0, -1) : [];
  return (
    <PopoverField
      control={control}
      shown={
        chosen === undefined ? null : (
          <>
            {/* The path gives way first: what must be read is what was chosen. */}
            {groups.length === 0 ? null : (
              <span className="min-w-0 shrink truncate pr-1 text-muted">
                {groups.map((group) => `${group.label} ›`).join(" ")}
              </span>
            )}
            <span className="max-w-full shrink-0 truncate">{chosen.label}</span>
          </>
        )
      }
      text={
        chosen === undefined ? "" : [...groups, chosen].map((one) => one.label).join(" › ")
      }
      placeholder={control.placeholder ?? copy.picker.placeholder}
      icon={ListTree}
    >
      {(close) => (
        <TreePanel
          items={items}
          value={chosen?.id ?? null}
          open={trail.slice(0, -1).map((one) => one.id)}
          searches={count(items) >= searchFrom}
          onPick={(id) => {
            if (id !== value) onChange?.(id);
            close();
          }}
          onClear={
            onClear === undefined || chosen === undefined
              ? undefined
              : () => {
                  onClear();
                  close();
                }
          }
        />
      )}
    </PopoverField>
  );
}

function count(items: readonly TreeItem[]): number {
  return items.reduce((sum, item) => sum + 1 + count(item.children ?? []), 0);
}

function TreePanel({
  items,
  value,
  open,
  searches,
  onPick,
  onClear,
}: {
  items: readonly TreeItem[];
  value: string | null;
  open: readonly string[];
  searches: boolean;
  onPick: (id: string) => void;
  onClear: (() => void) | undefined;
}) {
  const copy = useUiCopy();
  const panel = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<readonly string[]>(open);
  const [found, setFound] = useState<readonly string[]>([]);
  const searching = query.trim() !== "";
  const result = searching ? searchTree(items, query, copy.locale) : null;

  const search = (next: string) => {
    setQuery(next);
    setFound(next.trim() === "" ? [] : searchTree(items, next, copy.locale).open);
  };
  /* From the box, ↓ goes into the tree: to the chosen one, else to the first row. */
  const goDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowDown") return;
    const row =
      panel.current?.querySelector<HTMLElement>('[role="row"][aria-selected="true"]') ??
      panel.current?.querySelector<HTMLElement>('[role="row"]');
    if (row === null || row === undefined) return;
    event.preventDefault();
    row.focus();
  };

  return (
    <div
      ref={panel}
      data-ui="tree-picker"
      className="flex max-h-[inherit] w-80 max-w-full flex-col"
    >
      {searches ? (
        <div className="border-b border-line p-2" onKeyDown={goDown}>
          <SearchField
            autoFocus
            aria-label={copy.choice.search}
            value={query}
            onChange={search}
            onSubmit={() => {
              if (result?.first !== undefined) onPick(result.first.id);
            }}
          />
        </div>
      ) : null}
      <div className="max-h-72 min-h-0 flex-1 overflow-auto p-1">
        <Tree
          label={copy.picker.placeholder}
          items={result?.items ?? items}
          expanded={searching ? found : expanded}
          onExpandedChange={searching ? setFound : setExpanded}
          selectionMode="single"
          selectionBehavior="toggle"
          selected={value === null ? [] : [value]}
          /* Pressing the one already chosen takes it off the set: it is the same choice. */
          onSelectedChange={(ids) => {
            const id = ids[0] ?? value;
            if (id !== null) onPick(id);
          }}
          empty={searching ? copy.choice.noResults : undefined}
        />
      </div>
      {onClear === undefined ? null : (
        <div className="border-t border-line p-2">
          <Button size="sm" role="ghost" onClick={onClear}>
            {copy.picker.clear}
          </Button>
        </div>
      )}
    </div>
  );
}
