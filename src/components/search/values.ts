import {
  choiceLabel,
  fieldLabel,
  type ModelDefinition,
} from "@sincpro/web-ui/components/search/model";
import type { GroupGrain } from "@sincpro/web-ui/foundations/calendar";
import { fillCopy } from "@sincpro/web-ui/foundations/copyStore";
import { currentCopy } from "@sincpro/web-ui/foundations/uiCopy";
import { formatDateTime } from "@sincpro/web-ui/primitives/value/format";

/* ====================================================================== *
 *  WHAT A CONDITION COMPARES AGAINST — in words, and in the text a box holds.
 *
 *  Context: a value is not always a text. It is a number, a `true`, a list — and it may be one
 *  the SERVER reads when the filter runs: «hoy», «este mes», «hace 30 días», whoever is signed
 *  in. criteria writes those as an object with the reserved key `"$"` (`{"$": "today"}`), so a
 *  saved filter that holds one means the day it is opened. Turned into text with `String`, it
 *  read «[object Object]» in the chip, and the builder wrote a range of them back as that text.
 *
 *  Both questions are answered here and nowhere else: how a value reads (`sayValue`) and what
 *  a box can hold of it (`valueText`, `holdsServerValue`).
 * ====================================================================== */

/** A value the server reads when the filter runs, as criteria writes it. */
export interface ServerValue {
  /** What it is: `today`, `now`, `period`, `context`, `param`, `field`. */
  $: string;
  [part: string]: unknown;
}

/** Whether the value is one the server reads when the filter runs, and not a literal. */
export function isServerValue(value: unknown): value is ServerValue {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Record<string, unknown>).$ === "string"
  );
}

/** Whether the value —or an end of the range, or one of the list— is the server's to read:
 *  a box would lose it. */
export function holdsServerValue(value: unknown): boolean {
  return Array.isArray(value) ? value.some(isServerValue) : isServerValue(value);
}

/** The value as the text a box shows; empty for what no box can hold. */
export function valueText(value: unknown): string {
  if (Array.isArray(value)) return value.map(valueText).join(",");
  if (value instanceof Date) return value.toISOString();
  return typeof value === "object" ? "" : String(value ?? "");
}

/** Where a value was compared, which is what gives it its words. */
export interface ValuePlace {
  /** The field compared, whose choices the model names: «Pagada» instead of `paid`. */
  field?: string;
  model?: ModelDefinition;
  /** What joins a list: «1 y 9» for a range, «1, 9» for the rest. */
  isRange?: boolean;
}

/** A condition's value, in words. */
export function sayValue(value: unknown, place: ValuePlace = {}): string {
  const { search, table, locale } = currentCopy();
  if (Array.isArray(value)) {
    const said = value.map((one) => sayValue(one, place));
    return said.join(place.isRange === true ? ` ${search.and} ` : ", ");
  }
  /* The same two words the table puts in a boolean cell: a `sí` that is not the `sí` next door
     is a second way of saying the same thing. */
  if (typeof value === "boolean") return value ? table.yes : table.no;
  if (value instanceof Date) return formatDateTime(value, locale);
  if (isServerValue(value)) return sayServerValue(value, place.model);
  if (typeof value === "object" && value !== null) return JSON.stringify(value);
  const text = String(value ?? "");
  return place.model === undefined || place.field === undefined
    ? text
    : choiceLabel(place.model, place.field, text, locale);
}

/** A value the server reads, in words. One this version does not know is shown as it travels,
 *  never as a sentence it is not. */
function sayServerValue(value: ServerValue, model: ModelDefinition | undefined): string {
  const { search, locale } = currentCopy();
  const asWritten = JSON.stringify(value);
  switch (value.$) {
    case "today":
      return sayClock(value, "day");
    case "now":
      return sayClock(value, "second");
    case "period":
      return sayPeriod(value) ?? asWritten;
    case "context":
      return sayMoved(fillCopy(search.fromSession, { name: String(value.key) }), value);
    case "param":
      return sayMoved(fillCopy(search.parameter, { name: String(value.name) }), value);
    case "field": {
      const name = String(value.name);
      return model === undefined ? name : fieldLabel(model, name, locale);
    }
    default:
      return asWritten;
  }
}

type Move = readonly [count: number, unit: Intl.RelativeTimeFormatUnitSingular];

/** `{days: -30}` as `Intl` counts it: `[-30, "day"]`. */
function movesOf({ plus }: ServerValue): Move[] {
  if (typeof plus !== "object" || plus === null) return [];
  return Object.entries(plus).flatMap(([units, count]): Move[] =>
    typeof count === "number" && count !== 0
      ? [[count, units.replace(/s$/, "") as Move[1]]]
      : [],
  );
}

/** «hoy», «ayer», «este mes», «la semana pasada» — or, `counted`, always with its number: a
 *  month before today is «hace 1 mes», and not «el mes pasado». */
function sayRelative([count, unit]: Move, counted = false): string {
  const numeric = counted ? "always" : "auto";
  return new Intl.RelativeTimeFormat(currentCopy().locale, { numeric }).format(count, unit);
}

/** Today or this instant, moved: «hoy», «ayer», «hace 30 días», «el comienzo del mes». */
function sayClock(value: ServerValue, unit: Move[1]): string {
  const moves = movesOf(value);
  const [move] = moves;
  if (move === undefined) {
    return isGrain(value.start_of)
      ? currentCopy().dates.startOf[value.start_of]
      : sayRelative([0, unit]);
  }
  if (moves.length > 1) return sayMoved(sayRelative([0, unit]), value);
  const isNextDay = unit === "day" && move[1] === "day" && Math.abs(move[0]) === 1;
  return withStart(sayRelative(move, !isNextDay), value);
}

/** Any other date, moved: «report_date de la sesión -3 meses (el comienzo del mes)». */
function sayMoved(base: string, value: ServerValue): string {
  const moves = movesOf(value).map(([count, unit]) =>
    new Intl.NumberFormat(currentCopy().locale, {
      style: "unit",
      unit,
      unitDisplay: "long",
      signDisplay: "always",
    }).format(count),
  );
  return withStart([base, ...moves].join(" "), value);
}

function withStart(said: string, { start_of }: ServerValue): string {
  return isGrain(start_of) ? `${said} (${currentCopy().dates.startOf[start_of]})` : said;
}

/** The calendar's units, as criteria names a period's. */
function isGrain(value: unknown): value is GroupGrain {
  return ["day", "week", "month", "quarter", "year"].includes(value as string);
}

/** The periods criteria names by a day; the rest are a side and a unit (`last_month`). */
const NAMED_DAYS: Readonly<Record<string, number>> = { yesterday: -1, today: 0, tomorrow: 1 };
const SIDES: Readonly<Record<string, number>> = { last: -1, this: 0, next: 1 };

/** A named span, or a window of whole units counted from the current one: «el mes pasado»,
 *  «los últimos 3 meses y este mes». `undefined` when it is neither. */
function sayPeriod(value: ServerValue): string | undefined {
  if (typeof value.name === "string") {
    const day = NAMED_DAYS[value.name];
    if (day !== undefined) return sayRelative([day, "day"]);
    const [side = "", unit] = value.name.split("_");
    const count = SIDES[side];
    return count === undefined || !isGrain(unit) ? undefined : sayRelative([count, unit]);
  }

  const { dates } = currentCopy();
  const { unit, last, next } = value;
  if (!isGrain(unit)) return undefined;
  const isPast = typeof last === "number";
  const count = isPast ? last : next;
  if (typeof count !== "number") return undefined;
  const window =
    count === 1
      ? sayRelative([isPast ? -1 : 1, unit])
      : fillCopy((isPast ? dates.lastUnits : dates.nextUnits)[unit], { count });
  return value.include_current === true
    ? fillCopy(dates.withCurrent, { window, current: sayRelative([0, unit]) })
    : window;
}
