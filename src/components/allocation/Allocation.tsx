"use client";

import {
  type Allocated,
  allocatedTotal,
  type AllocationItem,
  allocationLeft,
  spreadByWeight,
  spreadInOrder,
} from "@sincpro/web-ui/components/allocation/spread";
import { useUiCopy } from "@sincpro/web-ui/foundations/copy";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { FieldBoundary, type FormMode, useFormMode } from "@sincpro/web-ui/foundations/form";
import { numberFormat } from "@sincpro/web-ui/foundations/formatters";
import { Button } from "@sincpro/web-ui/primitives/button/Button";
import { NumberInput } from "@sincpro/web-ui/primitives/field/Field";
import { type ReactNode, useId } from "react";

/** One thing that takes a part: an invoice that is owed, a line that carries a cost. */
export type AllocationRow = AllocationItem & {
  /** «FAC/2026/0115», «Cemento gris 50 kg». */
  label: string;
  /** What helps to decide: when it was due, its weight. */
  detail?: ReactNode;
  /** Its part by weight, with «Repartir en proporción». By default, its `limit`. */
  weight?: number;
};

export type AllocationProps = {
  /** What there is to spread: a payment, a freight, a discount. */
  amount: number;
  /** In the order they are filled: the oldest invoice first. */
  items: readonly AllocationRow[];
  value: Allocated;
  onChange?: (value: Allocated) => void;
  /** How the figures are written: `{ style: "currency", currency: "BOB" }`. */
  format?: Intl.NumberFormatOptions;
  /** The cents of the currency. The ones `format` writes, and two without it; none for a quantity
   *  of whole things. */
  decimals?: number;
  /** The ways offered, `order` by default: a payment closes invoices, a freight is shared by
   *  `weight`. */
  spread?: readonly ("order" | "weight")[];
  /** The words of the columns, which are the application's: «Factura», «Saldo», «Se paga». */
  headers?: { item?: string; limit?: string; given?: string };
  /** What is left with no owner: «Queda a favor del cliente». By default only the figure. */
  leftNote?: ReactNode;
  mode?: FormMode;
};

/* ==================================================================== *
 *  ALLOCATION — one amount over several things.
 *
 *  Context: a customer pays Bs 5.000 and owes four invoices; a freight of 800 is shared by
 *  twelve lines; a lot of 200 goes to three orders. It was a table of number boxes with a sum
 *  under it, and the two things people do —«la más vieja primero», «en proporción»— were done
 *  with a calculator beside it, one cent short.
 *
 *  What is LEFT is always in sight, and more than there is turns red and is said, never cut in
 *  silence — of the whole, and of one row over its own limit: which one to lower is the
 *  person's decision, and a limit that went down since it was saved is seen. The value is every part by its id,
 *  counted in whole cents (`spread.ts`); whether it can be saved with something left is the
 *  application's rule — `allocationLeft` answers how much, `allocationProblems` what is wrong.
 * ==================================================================== */
/** One amount over several things: a payment over invoices, a freight over lines. It says how
 *  much each takes and what is left. */
export function Allocation({
  amount,
  items,
  value,
  onChange,
  format,
  decimals: givenDecimals,
  spread = ["order"],
  headers = {},
  leftNote,
  mode,
}: AllocationProps) {
  const copy = useUiCopy();
  const words = copy.allocation;
  const id = useId();
  const read = useFormMode(mode) === "read" || onChange === undefined;
  const decimals = givenDecimals ?? centsOf(format, copy.locale);
  const figures = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  const written = numberFormat(copy.locale, { ...figures, ...format });
  // The column is a narrow one of figures: what they are is said beside it, empty or not.
  const nothing = numberFormat(copy.locale, figures).format(0);
  const say = (figure: number) => written.format(figure);
  const left = allocationLeft(amount, value, decimals);
  const limited = items.some((item) => item.limit !== undefined);

  const give = (id: string, part: number) => {
    const { [id]: _was, ...others } = value;
    onChange?.(part > 0 ? { ...others, [id]: part } : others);
  };
  /** Its limit, or what is left when that is less. */
  const roomOf = (item: AllocationRow) =>
    spreadInOrder(left + (value[item.id] ?? 0), [item], decimals)[item.id] ?? 0;

  return (
    <FieldBoundary>
      <div
        role="group"
        aria-label={fillCopy(words.label, { amount: say(amount) })}
        data-ui="allocation"
        data-left={left === 0 ? "none" : left > 0 ? "some" : "over"}
        className="@container/allocation flex min-w-0 flex-col gap-3"
      >
        <div className="flex min-w-0 flex-wrap items-end gap-x-6 gap-y-2">
          <p className="flex flex-col">
            <span className="text-meta text-muted">{words.amount}</span>
            <span className="text-lead font-semibold text-ink tabular-nums">
              {say(amount)}
            </span>
          </p>
          <p role="status" className="flex min-w-0 flex-col">
            <span className="text-meta text-muted">{left < 0 ? words.over : words.left}</span>
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <span
                data-ui="allocation.left"
                className={`text-lead font-semibold tabular-nums ${
                  left < 0 ? "text-bad" : left === 0 ? "text-good" : "text-ink"
                }`}
              >
                {say(Math.abs(left))}
              </span>
              {left > 0 && leftNote !== undefined ? (
                <span className="text-meta text-muted">{leftNote}</span>
              ) : null}
            </span>
          </p>
          {read ? null : (
            <span className="ml-auto flex flex-wrap gap-2">
              {spread.includes("order") ? (
                <Button
                  size="sm"
                  onClick={() => onChange?.(spreadInOrder(amount, items, decimals))}
                >
                  {words.inOrder}
                </Button>
              ) : null}
              {spread.includes("weight") ? (
                <Button
                  size="sm"
                  onClick={() =>
                    onChange?.(
                      spreadByWeight(
                        amount,
                        items,
                        (item) => item.weight ?? item.limit ?? 1,
                        decimals,
                      ),
                    )
                  }
                >
                  {words.byWeight}
                </Button>
              ) : null}
              <Button
                size="sm"
                role="ghost"
                /* `held` and not `disabled`: it goes off under the finger that pressed it, and
                   a disabled button drops the focus out of the dialog. */
                held={allocatedTotal(value, decimals) === 0}
                onClick={() => onChange?.({})}
              >
                {words.clear}
              </Button>
            </span>
          )}
        </div>
        <table className="w-full border-separate border-spacing-0 text-left text-meta">
          <thead>
            <tr>
              <th scope="col" className={HEAD}>
                {headers.item ?? words.item}
              </th>
              {limited ? (
                <th scope="col" className={`${HEAD} ${WIDE} text-right`}>
                  {headers.limit ?? words.limit}
                </th>
              ) : null}
              <th scope="col" className={`${HEAD} text-right`}>
                {headers.given ?? words.given}
              </th>
              {limited ? (
                <th scope="col" className={`${HEAD} ${WIDE} text-right`}>
                  {words.after}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const given = value[item.id] ?? 0;
              const after =
                item.limit === undefined
                  ? null
                  : allocationLeft(item.limit, { [item.id]: given }, decimals);
              const room = roomOf(item);
              const over = after !== null && after < 0;
              const overId = `${id}-${item.id}`;
              return (
                <tr key={item.id} data-ui="allocation.row">
                  <th scope="row" className={`${CELL} font-normal`}>
                    <span className="flex min-w-0 flex-col">
                      <span className="font-medium text-ink">{item.label}</span>
                      {item.detail === undefined ? null : (
                        <span className="text-micro text-muted">{item.detail}</span>
                      )}
                      {/* On a phone the limit goes under the name: the box needs the width. */}
                      {item.limit === undefined ? null : (
                        <span className="text-micro text-muted tabular-nums @lg/allocation:hidden">
                          {headers.limit ?? words.limit}: {say(item.limit)}
                        </span>
                      )}
                    </span>
                  </th>
                  {limited ? (
                    <td className={`${CELL} ${WIDE} text-right tabular-nums`}>
                      {item.limit === undefined ? "" : say(item.limit)}
                    </td>
                  ) : null}
                  <td className={`${CELL} ${read ? "" : "w-px"} text-right tabular-nums`}>
                    {read ? (
                      given === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        say(given)
                      )
                    ) : (
                      <span className="flex items-center justify-end gap-1">
                        {/* All it can take with what is left, in one press. */}
                        <Button
                          size="sm"
                          role="ghost"
                          held={given === room}
                          aria-label={fillCopy(words.wholeOf, { name: item.label })}
                          onClick={() => give(item.id, room)}
                        >
                          {words.whole}
                        </Button>
                        <span className="w-28 shrink-0 @lg/allocation:w-36">
                          <NumberInput
                            aria-label={`${headers.given ?? words.given}, ${item.label}`}
                            value={given === 0 ? null : given}
                            min={0}
                            invalid={over}
                            describedBy={over ? overId : undefined}
                            format={figures}
                            placeholder={nothing}
                            onChange={(next) => give(item.id, next ?? 0)}
                          />
                        </span>
                      </span>
                    )}
                    {over ? (
                      <span id={overId} className="block pt-1 text-micro text-bad">
                        {fillCopy(words.overLimit, { limit: say(item.limit ?? 0) })}
                      </span>
                    ) : null}
                  </td>
                  {limited ? (
                    <td
                      className={`${CELL} ${WIDE} text-right tabular-nums ${
                        after === 0 ? "text-good" : over ? "text-bad" : "text-muted"
                      }`}
                    >
                      {after === null ? "" : after === 0 ? words.closed : say(after)}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </FieldBoundary>
  );
}

const HEAD = "border-b border-line-strong px-2 py-1.5 font-semibold text-ink";
const CELL = "border-b border-line px-2 py-1.5 align-middle";
const WIDE = "hidden @lg/allocation:table-cell";

/** The cents a format writes: the ones it asks for, or its currency's — none in Chilean pesos. */
function centsOf(format: Intl.NumberFormatOptions | undefined, locale: string): number {
  const says =
    format?.style === "currency" ||
    format?.minimumFractionDigits !== undefined ||
    format?.maximumFractionDigits !== undefined;
  if (!says) return 2;
  return numberFormat(locale, format).resolvedOptions().maximumFractionDigits ?? 2;
}
