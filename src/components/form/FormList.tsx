"use client";

import { firstWritable } from "@sincpro/web-ui/components/form/goToField";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import {
  FieldBoundary,
  type FormMode,
  FormModeProvider,
  InCardScope,
  useFormMode,
} from "@sincpro/web-ui/foundations/form";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { mergeClasses } from "@sincpro/web-ui/foundations/variants";
import { Button, IconButton } from "@sincpro/web-ui/primitives/button/Button";
import { useToastIfAny } from "@sincpro/web-ui/primitives/notice/toastContext";
import { ArrowDown, ArrowUp, ChevronRight, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

export type FormListProps<T> = {
  /** What is repeated: «Contactos», «Direcciones de entrega». */
  label: string;
  items: readonly T[];
  /** Local, like a line's: given when the item is made and kept after saving. */
  keyOf: (item: T) => string;
  onChange?: (items: readonly T[]) => void;
  /** The blank one. Without it nothing is added. */
  newItem?: () => T;
  addLabel?: string;
  /** How one reads folded: «Rosa Quispe · Compras». Empty, it is called by its number. */
  titleOf?: (item: T) => string;
  /** Beside the title, folded or not: «Principal», an amount. */
  detailOf?: (item: T) => ReactNode;
  /** The fields of one. `set` writes it whole. */
  children: (item: T, set: (next: T) => void, index: number) => ReactNode;
  /** Fewer cannot be left, more cannot be added. */
  min?: number;
  max?: number;
  /** The order says something —who is called first—, so it can be changed. */
  sortable?: boolean;
  /** What is unfolded at the start. By default all while there are three or fewer. */
  defaultOpen?: "all" | "none";
  /** Said instead of an empty box. */
  empty?: string;
  mode?: FormMode;
};

/* ==================================================================== *
 *  A FORM INSIDE A FORM, SEVERAL TIMES.
 *
 *  Context: the contacts of a customer, the addresses of a delivery, the conditions of a
 *  contract. Lines of a document are a table (`LineItems`): many, short, compared down a
 *  column. These are few and each has eight fields of its own, and in a table they were a
 *  sideways scroll.
 *
 *  Each one folds to its name, so ten are read at a glance. Adding opens the new one with the
 *  cursor in it. Removing is undone and not asked, as everywhere in this system — with a
 *  `ToastProvider` above; without one it is removed all the same. The list is written WHOLE and
 *  in order: which of them changed is the application's to tell by `keyOf`.
 * ==================================================================== */
/** A form inside a form, as many times as needed: the contacts of a customer, the addresses of
 *  a delivery. The lines of a document are `LineItems`. */
export function FormList<T>({
  label,
  items,
  keyOf,
  onChange,
  newItem,
  addLabel,
  titleOf,
  detailOf,
  children,
  min = 0,
  max,
  sortable = false,
  defaultOpen,
  empty,
  mode,
}: FormListProps<T>) {
  const copy = useUiCopy();
  const words = copy.formList;
  const toast = useToastIfAny();
  const read = useFormMode(mode) === "read" || onChange === undefined;
  const headingId = useId();
  const root = useRef<HTMLDivElement>(null);
  /* Each one as it is NOW, told the first time it is seen: the list of another record, or one
     that arrives after the screen, starts as `defaultOpen` says too — and one more item never
     folds the ones in hand. */
  const [open, setOpen] = useState<ReadonlyMap<string, boolean>>(new Map());
  const unseen = items.map(keyOf).filter((key) => !open.has(key));
  if (unseen.length > 0) {
    const starts = defaultOpen === undefined ? items.length <= 3 : defaultOpen === "all";
    setOpen(new Map([...open, ...unseen.map((key) => [key, starts] as const)]));
  }
  /* Where the focus goes once the list is drawn again: a button that moved or left. */
  const next = useRef<{ key: string; part: "first" | "up" | "down" } | "add" | null>(null);
  /* The undo runs seconds later, and what a field asked the server for: over the list there is
     then and through the `onChange` of then, not the ones of this render — or what was written
     meanwhile would be put back. */
  const latest = useRef({ items, onChange });
  useEffect(() => {
    latest.current = { items, onChange };
  });
  /* The list as this form left it, by its keys: one the screen put in its place since — another
     record's, or this one with everything discarded — is not the one a line was taken out of. */
  const left = useRef("");
  const keysOf = (list: readonly T[]) => JSON.stringify(list.map(keyOf));
  const put = (list: T[]) => {
    left.current = keysOf(list);
    latest.current.onChange?.(list);
  };
  const write = (change: (now: readonly T[]) => T[]) => put(change(latest.current.items));
  useEffect(() => {
    const to = next.current;
    if (to === null) return;
    next.current = null;
    if (to === "add") {
      root.current?.querySelector<HTMLElement>("[data-form-list-add]")?.focus();
      return;
    }
    const block = [...(root.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])].find(
      (one) => one.dataset["key"] === to.key,
    );
    if (to.part === "first") {
      const fields = block?.querySelector("[data-form-list-fields]");
      if (fields != null) firstWritable(fields)?.focus();
      return;
    }
    const button = block?.querySelector<HTMLButtonElement>(`[data-move='${to.part}']`);
    /* At the end of the list that button is off: the other one is still there. */
    (button?.disabled === true
      ? block?.querySelector<HTMLButtonElement>("[data-move]:enabled")
      : button
    )?.focus();
  }, [items]);

  const nameOf = (item: T, index: number) =>
    titleOf?.(item).trim() ||
    fillCopy(words.untitled, { number: numberFormat(copy.locale).format(index + 1) });
  const fold = (key: string, opens: boolean) =>
    setOpen((current) => new Map(current).set(key, opens));

  const move = (index: number, by: -1 | 1) => {
    const moved = [...items];
    const [item] = moved.splice(index, 1);
    if (item === undefined) return;
    moved.splice(index + by, 0, item);
    next.current = { key: keyOf(item), part: by === -1 ? "up" : "down" };
    put(moved);
  };
  const remove = (item: T, index: number) => {
    next.current = "add";
    put(items.filter((one) => one !== item));
    toast?.show({
      message: fillCopy(copy.lineItems.removed, { name: nameOf(item, index) }),
      action: {
        label: copy.lineItems.undo,
        onSelect: () => {
          if (keysOf(latest.current.items) === left.current)
            write((now) => now.toSpliced(index, 0, item));
        },
      },
    });
  };
  const add = () => {
    const item = newItem?.();
    if (item === undefined) return;
    next.current = { key: keyOf(item), part: "first" };
    fold(keyOf(item), true);
    put([...items, item]);
  };

  return (
    <FieldBoundary>
      <FormModeProvider value={read ? "read" : "edit"}>
        <div
          ref={root}
          role="group"
          aria-labelledby={headingId}
          data-ui="form-list"
          className="flex min-w-0 flex-col gap-2"
        >
          <p id={headingId} className="text-meta font-medium text-ink">
            {label}
            <span className="ml-1.5 font-normal text-muted tabular-nums">
              {numberFormat(copy.locale).format(items.length)}
              {max === undefined ? "" : ` / ${numberFormat(copy.locale).format(max)}`}
            </span>
          </p>
          {items.length === 0 ? (
            <p className="rounded-box border border-dashed border-line-strong px-3 py-4 text-center text-meta text-muted">
              {empty ?? words.empty}
            </p>
          ) : (
            <ol className="flex min-w-0 flex-col gap-2">
              {items.map((item, index) => {
                const key = keyOf(item);
                const isOpen = open.get(key) === true;
                const name = nameOf(item, index);
                const panelId = `${headingId}-${key}`;
                return (
                  <li
                    key={key}
                    data-key={key}
                    data-ui="form-list.item"
                    data-open={isOpen || undefined}
                    className="min-w-0 rounded-box border border-line bg-surface"
                  >
                    <div className="flex min-w-0 items-center gap-1 p-1">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => fold(key, !isOpen)}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-control px-2 py-1.5 text-left text-meta font-medium text-ink hover:bg-ink/6 focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <ChevronRight
                          aria-hidden
                          strokeWidth={2}
                          className={mergeClasses(
                            "size-(--size-icon-md) shrink-0 text-muted transition-transform duration-(--duration-quick) ease-(--ease-out)",
                            isOpen && "rotate-90",
                          )}
                        />
                        <span className="min-w-0 truncate">{name}</span>
                        {detailOf === undefined ? null : (
                          <span className="ml-auto shrink-0 font-normal text-muted">
                            {detailOf(item)}
                          </span>
                        )}
                      </button>
                      {read ? null : (
                        <>
                          {sortable ? (
                            <>
                              <IconButton
                                icon={ArrowUp}
                                label={fillCopy(words.up, { name })}
                                disabled={index === 0}
                                data-move="up"
                                onClick={() => move(index, -1)}
                              />
                              <IconButton
                                icon={ArrowDown}
                                label={fillCopy(words.down, { name })}
                                disabled={index === items.length - 1}
                                data-move="down"
                                onClick={() => move(index, 1)}
                              />
                            </>
                          ) : null}
                          {items.length > min ? (
                            <IconButton
                              icon={Trash2}
                              tone="danger"
                              label={fillCopy(words.remove, { name })}
                              onClick={() => remove(item, index)}
                            />
                          ) : null}
                        </>
                      )}
                    </div>
                    {/* Hidden, not unmounted: what a field was holding is not lost by folding. */}
                    <div
                      id={panelId}
                      hidden={!isOpen}
                      data-form-list-fields=""
                      className="border-t border-line p-3"
                    >
                      <InCardScope>
                        {children(
                          item,
                          (changed) =>
                            write((now) =>
                              now.map((one) => (keyOf(one) === key ? changed : one)),
                            ),
                          index,
                        )}
                      </InCardScope>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {read || newItem === undefined ? null : (
            <div>
              <Button
                size="sm"
                icon={Plus}
                data-form-list-add=""
                disabled={max !== undefined && items.length >= max}
                onClick={add}
              >
                {addLabel ?? words.add}
              </Button>
            </div>
          )}
        </div>
      </FormModeProvider>
    </FieldBoundary>
  );
}
