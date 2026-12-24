/* What a barcode is made of, without drawing it. Plain: a server that prints labels asks the
   same. Two families cover a warehouse: the EAN a product is born with, and Code 128 for what
   the company names itself — a document, a lot, a location. Both are read by any scanner. */

export type Barcode = {
  kind: "ean13" | "ean8" | "code128";
  /** The modules, left to right: `true` is a bar. */
  modules: readonly boolean[];
  /** The code as a person reads it. */
  text: string;
};

/** The last digit of an EAN or a UPC, worked out from the ones before it. */
export function checkDigit(digits: string): number {
  const sum = [...digits]
    .reverse()
    .reduce((total, digit, at) => total + Number(digit) * (at % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

/** Whether it is an EAN-13, an EAN-8 or a UPC with its check digit right: a digit mistyped in a
 *  product's record is found here and not at the till. */
export function isEan(code: string): boolean {
  return (
    /^(\d{8}|\d{12}|\d{13})$/.test(code) &&
    checkDigit(code.slice(0, -1)) === Number(code.at(-1))
  );
}

const bits = (text: string): boolean[] => [...text].map((one) => one === "1");

/* The left half's digits; the right half's are the same with bars and spaces exchanged, and the
   `G` set is the right half read backwards. */
const LEFT =
  "0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011";
const LEFT_SET = LEFT.split(" ");
const RIGHT_SET = LEFT_SET.map((one) =>
  [...one].map((bit) => (bit === "1" ? "0" : "1")).join(""),
);
const G_SET = RIGHT_SET.map((one) => [...one].reverse().join(""));
/* The first digit of an EAN-13 is not drawn: it is WHICH of the left six use the `G` set. */
const FIRST_DIGIT =
  "LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL".split(" ");

function ean(code: string): Barcode {
  /* A UPC-A is an EAN-13 that starts with 0. */
  const full = code.length === 12 ? `0${code}` : code;
  const digits = [...full].map(Number);
  const short = full.length === 8;
  const sets = short ? "LLLL" : FIRST_DIGIT[digits[0]!]!;
  const left = short ? digits.slice(0, 4) : digits.slice(1, 7);
  const right = short ? digits.slice(4) : digits.slice(7);
  return {
    kind: short ? "ean8" : "ean13",
    text: code,
    modules: bits(
      [
        "101",
        ...left.map((digit, at) => (sets[at] === "G" ? G_SET : LEFT_SET)[digit]),
        "01010",
        ...right.map((digit) => RIGHT_SET[digit]),
        "101",
      ].join(""),
    ),
  };
}

/* The widths of the 107 symbols of Code 128, bar first: `212222` is a bar of 2, a space of 1… */
const SYMBOLS =
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(
    " ",
  );
const TO_C = 99;
const TO_B = 100;
const START_B = 104;
const START_C = 105;
const STOP = 106;

/** Pairs of digits take half the room in set C: a run of four or more is worth the change. */
function symbolsOf(text: string): number[] {
  const symbols: number[] = [];
  let set: "B" | "C" | null = null;
  let at = 0;
  while (at < text.length) {
    const run = /^\d*/.exec(text.slice(at))![0].length;
    const alone = run === text.length && run % 2 === 0;
    if (run >= 4 || (set === "C" && run >= 2) || (alone && run >= 2)) {
      /* An odd run gives its first digit to the set it comes from. */
      if (set !== "C" && run % 2 === 1) {
        if (set === null) symbols.push(START_B);
        set = "B";
        symbols.push(text.charCodeAt(at) - 32);
        at += 1;
      }
      if (set !== "C") symbols.push(set === null ? START_C : TO_C);
      set = "C";
      symbols.push(Number(text.slice(at, at + 2)));
      at += 2;
    } else {
      if (set !== "B") symbols.push(set === null ? START_B : TO_B);
      set = "B";
      symbols.push(text.charCodeAt(at) - 32);
      at += 1;
    }
  }
  return symbols;
}

function code128(text: string): Barcode {
  const symbols = symbolsOf(text);
  const check = symbols.reduce((sum, symbol, at) => sum + symbol * Math.max(at, 1), 0) % 103;
  return {
    kind: "code128",
    text,
    modules: [...symbols, check, STOP].flatMap((symbol) =>
      [...SYMBOLS[symbol]!].flatMap((width, at) =>
        Array.from({ length: Number(width) }, () => at % 2 === 0),
      ),
    ),
  };
}

/**
 * The barcode of a text: an EAN when it is one, Code 128 for anything else. `null` for what no
 * scanner would give back — an empty text, an accent, a «ñ»: a location is named without them.
 */
export function barcodeOf(value: string): Barcode | null {
  if (isEan(value)) return ean(value);
  return /^[\x20-\x7e]+$/.test(value) ? code128(value) : null;
}
