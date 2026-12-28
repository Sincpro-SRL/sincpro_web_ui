/* ==================================================================== *
 *  PASTED VALUE — what a cell copied from a spreadsheet SAYS, read.
 *
 *  Context: a spreadsheet copies what it shows, not what it holds: «Bs. 1.450,00», «(320,50)»,
 *  «24-dic-26». `Number("1.450,00")` is `NaN` and `Number("1.450")` is one and a half — the
 *  price of the line is wrong a thousand times over and nothing says so. These two read the
 *  text as the person's language writes it, and answer `null` for what is no number and no
 *  date: a code is not a price, and guessing one is worse than asking.
 *
 *  Plain and without `"use client"`: a server that receives the file reads it the same way.
 * ==================================================================== */

/* A currency before or after («Bs.», «US$», «$us»), a sign on either side, the accountant's
   parentheses, a percent sign. Letters alone need a dot or a space between them and the figure:
   «SRV-001» and «A12» are codes. */
const FIGURE =
  /^\(?\s*[-−+]?\s*(?:\p{Sc}\p{L}{1,3}\.?|\p{L}{1,3}(?:\.|\s|(?=\p{Sc})))?\s*\p{Sc}?\s*[-−+]?\s*(\d[\d.,'’\s]*|[.,]\d+)\s*(?:%|\p{Sc}|(?<=\s)\p{L}{1,3}\.?)?\s*[-−]?\s*\)?$/u;

/* The dash of a price is no minus: it belongs to the currency — «Bs.- 20» — or says that there are
   no cents — «20.-», «20,- €». Read as one, the price was stored negative and nothing said so. */
const DASH_OF_CURRENCY = /(?<=\p{L}\.)[-−–—]+/u;
const NO_CENTS = /(?<=\d)[.,][-−–—]+(?!\d)/u;

const SPACED = /^[1-9]\d{0,2}(['’\s])\d{3}(?:\1\d{3})*(?:[.,]\d*)?$/;

/** Whether the parts between marks are thousands: three figures each, and never a zero first —
 *  «0.125» is a weight, not one hundred and twenty-five. */
const areGroups = (parts: readonly string[]) =>
  parts.every((part, at) => (at === 0 ? /^[1-9]\d{0,2}$/ : /^\d{3}$/).test(part));

/**
 * The number a text says, in the way `locale` writes them; `null` when it says none.
 *
 *     readNumber("Bs. 1.450,50", "es-BO")  ->  1450.5
 *     readNumber("1,450.50", "es-BO")      ->  1450.5   (both marks: the last one is the decimal)
 *     readNumber("(320,5)", "es-BO")       ->  -320.5
 *     readNumber("Bs.- 20", "es-BO")       ->  20       (the dash of a price is no minus)
 *     readNumber("0.125", "es-BO")         ->  0.125    (a thousand never starts with a zero)
 *     readNumber("SRV-001", "es-BO")       ->  null
 *
 * One mark alone is read by the language: «1.450» is one thousand and four hundred fifty in
 * Spanish, one and a half in English — unless what follows cannot be a group («2.5»).
 */
export function readNumber(text: string, locale: string): number | null {
  const said = text.replace(DASH_OF_CURRENCY, " ").replace(NO_CENTS, " ").trim();
  const found = FIGURE.exec(said);
  if (found === null) return null;
  const figure = found[1]!.trim();
  /* A space or an apostrophe is only ever between thousands: «10 20» is two figures. */
  if (/['’\s]/.test(figure) && !SPACED.test(figure)) return null;
  const marked = figure.replace(/['’\s]/g, "");
  const plain = NO_CENTS.test(text)
    ? wholeOf(marked)
    : withoutGroups(marked, decimalMark(locale));
  if (plain === null) return null;
  const negative = /[-−]/.test(said) || (said.startsWith("(") && said.endsWith(")"));
  return negative ? -Number(plain) : Number(plain);
}

/** A figure that has no decimals: its marks, all the same one, are between thousands. */
function wholeOf(figure: string): string | null {
  const groups = figure.split(/[.,]/.exec(figure)?.[0] ?? ".");
  return groups.length === 1 || areGroups(groups) ? groups.join("") : null;
}

function decimalMark(locale: string): string {
  const parts = new Intl.NumberFormat(locale).formatToParts(1.5);
  return parts.find((part) => part.type === "decimal")?.value ?? ".";
}

/** The figure with a dot for its decimals and nothing between its thousands. */
function withoutGroups(figure: string, decimal: string): string | null {
  const marks = figure.replace(/\d/g, "");
  if (marks === "") return figure;
  const last = marks.at(-1)!;
  const mixed = [...marks].some((mark) => mark !== last);
  if (!mixed && (marks.length > 1 || last !== decimal) && areGroups(figure.split(last))) {
    return figure.replaceAll(last, "");
  }
  /* The mark that closes it is the decimal one, and there is one. */
  if (marks.indexOf(last) !== marks.length - 1) return null;
  const [whole, fraction] = [
    figure.slice(0, figure.lastIndexOf(last)),
    figure.slice(figure.lastIndexOf(last) + 1),
  ];
  if (mixed && !areGroups(whole.split(/[.,]/))) return null;
  return `${whole.replace(/[.,]/g, "") || "0"}.${fraction || "0"}`;
}

/**
 * The day a text says, as `YYYY-MM-DD`; `null` when it says none or one that does not exist.
 *
 *     readDate("24/12/2026", "es-BO")  ->  "2026-12-24"
 *     readDate("12/24/2026", "en-US")  ->  "2026-12-24"
 *     readDate("24-dic-26", "es-BO")   ->  "2026-12-24"
 *     readDate("31/02/2026", "es-BO")  ->  null
 *
 * The order of day and month is the language's; a date that starts with its year is read as
 * ISO in any. A year of two digits is this century's up to twenty years ahead.
 */
export function readDate(text: string, locale: string, today = new Date()): string | null {
  const parts = text
    .trim()
    .toLocaleLowerCase(locale)
    .replace(/[\sT]\d{1,2}:\d{2}.*$/i, "")
    .split(/[\s/.,-]+(?:de\s+|of\s+)?/)
    .filter((part) => part !== "");
  if (parts.length !== 3) return null;
  const months = monthNames(locale);
  const monthAt = parts.findIndex((part) => !/^\d+$/.test(part));
  const named =
    monthAt < 0 ? null : months.findIndex((names) => names.includes(parts[monthAt]!));
  if (named === -1) return null;

  let day: string;
  let month: string;
  let year: string;
  if (named !== null) {
    const rest = parts.filter((_, index) => index !== monthAt);
    month = String(named + 1);
    [day, year] = rest[0]!.length === 4 ? [rest[1]!, rest[0]!] : [rest[0]!, rest[1]!];
  } else if (parts[0]!.length === 4) {
    [year, month, day] = parts as [string, string, string];
  } else {
    const order = new Intl.DateTimeFormat(locale)
      .formatToParts(today)
      .flatMap((part) =>
        part.type === "day" || part.type === "month" || part.type === "year"
          ? [part.type]
          : [],
      );
    const at = (type: "day" | "month" | "year") => parts[order.indexOf(type)] ?? "";
    [day, month, year] = [at("day"), at("month"), at("year")];
  }
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^(\d{2}|\d{4})$/.test(year)) {
    return null;
  }
  const full =
    year.length === 4
      ? Number(year)
      : Number(year) + (2000 + Number(year) > today.getFullYear() + 20 ? 1900 : 2000);
  const date = new Date(Date.UTC(full, Number(month) - 1, Number(day)));
  return date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day)
    ? date.toISOString().slice(0, 10)
    : null;
}

/** How a language calls each month, whole and short, without the dot. */
function monthNames(locale: string): readonly (readonly string[])[] {
  const names = (month: "long" | "short") => {
    const format = new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month,
      timeZone: "UTC",
    });
    return Array.from({ length: 12 }, (_, index) =>
      (
        format
          .formatToParts(new Date(Date.UTC(2026, index, 1)))
          .find((part) => part.type === "month")?.value ?? ""
      )
        .toLocaleLowerCase(locale)
        .replace(/\.$/, ""),
    );
  };
  const [long, short] = [names("long"), names("short")];
  /* «sept» and «sep» are the same month to whoever types them. */
  return long.map((name, index) => [name, short[index]!, name.slice(0, 3)]);
}
