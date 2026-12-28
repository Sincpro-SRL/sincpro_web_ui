/* An amount in words, as a receipt, a cheque and an invoice carry it: «cinco mil ciento veinte
   50/100 bolivianos». Plain, so the server that prints the document writes the same. The words
   are a language's grammar and not copy: another language is another function of this shape. */

const UNITS_ES =
  "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve".split(
    " ",
  );
const TENS_ES = "treinta cuarenta cincuenta sesenta setenta ochenta noventa".split(" ");
const HUNDREDS_ES =
  "ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos".split(
    " ",
  );
const UNITS_EN =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const TENS_EN = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

function underThousandSpanish(value: number): string {
  if (value === 100) return "cien";
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  const small =
    rest === 0
      ? ""
      : rest < 30
        ? UNITS_ES[rest]!
        : `${TENS_ES[Math.floor(rest / 10) - 3]!}${rest % 10 === 0 ? "" : ` y ${UNITS_ES[rest % 10]!}`}`;
  return [hundreds === 0 ? "" : HUNDREDS_ES[hundreds - 1]!, small].filter(Boolean).join(" ");
}

/** «uno» shortens before a noun: «veintiún mil», «un millón», «treinta y un bolivianos». */
function beforeNoun(words: string): string {
  return words.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un");
}

function spanish(value: number): string {
  if (value === 0) return UNITS_ES[0]!;
  /* The long scale: a million is a thousand thousands, a billion is a million millions. */
  const underMillion = (part: number): string => {
    const thousands = Math.floor(part / 1000);
    const rest = part % 1000;
    return [
      thousands === 0
        ? ""
        : thousands === 1
          ? "mil"
          : `${beforeNoun(underThousandSpanish(thousands))} mil`,
      rest === 0 ? "" : underThousandSpanish(rest),
    ]
      .filter(Boolean)
      .join(" ");
  };
  const billions = Math.floor(value / 1e12);
  const millions = Math.floor((value % 1e12) / 1e6);
  const rest = value % 1e6;
  const scale = (count: number, one: string, many: string) =>
    count === 0
      ? ""
      : count === 1
        ? `un ${one}`
        : `${beforeNoun(underMillion(count))} ${many}`;
  return [
    scale(billions, "billón", "billones"),
    scale(millions, "millón", "millones"),
    rest === 0 ? "" : underMillion(rest),
  ]
    .filter(Boolean)
    .join(" ");
}

function english(value: number): string {
  if (value === 0) return UNITS_EN[0]!;
  const underThousand = (part: number): string => {
    const hundreds = Math.floor(part / 100);
    const rest = part % 100;
    const small =
      rest === 0
        ? ""
        : rest < 20
          ? UNITS_EN[rest]!
          : `${TENS_EN[Math.floor(rest / 10) - 2]!}${rest % 10 === 0 ? "" : `-${UNITS_EN[rest % 10]!}`}`;
    return [hundreds === 0 ? "" : `${UNITS_EN[hundreds]!} hundred`, small]
      .filter(Boolean)
      .join(" ");
  };
  return ["trillion", "billion", "million", "thousand", ""]
    .map((name, at) => {
      const part = Math.floor(value / 1000 ** (4 - at)) % 1000;
      return part === 0 ? "" : `${underThousand(part)}${name === "" ? "" : ` ${name}`}`;
    })
    .filter(Boolean)
    .join(" ");
}

/** The most that is written: past this a `number` no longer holds the cents. */
const LARGEST = 1e13;

/**
 * An amount in words. `unit` is the currency as it is said, in plural: «bolivianos», «dólares
 * estadounidenses». Spanish and English; any other language falls to English.
 *
 * @example amountInWords(5120.5, { locale: "es-BO", unit: "bolivianos" })
 * // «cinco mil ciento veinte 50/100 bolivianos»
 */
export function amountInWords(
  amount: number,
  { locale, unit = "" }: { locale: string; unit?: string },
): string {
  if (!Number.isFinite(amount) || Math.abs(amount) >= LARGEST) {
    throw new RangeError(`An amount of ${String(amount)} is not written in words.`);
  }
  const cents = Math.round(Math.abs(amount) * 100);
  const whole = Math.floor(cents / 100);
  const fraction = `${String(cents % 100).padStart(2, "0")}/100`;
  const inSpanish = locale.toLowerCase().startsWith("es");
  const minus = amount < 0 && cents > 0 ? (inSpanish ? "menos " : "minus ") : "";
  const words = inSpanish
    ? `${beforeNoun(spanish(whole))} ${fraction}`
    : `${english(whole)} and ${fraction}`;
  return `${minus}${words}${unit === "" ? "" : ` ${unit}`}`;
}
