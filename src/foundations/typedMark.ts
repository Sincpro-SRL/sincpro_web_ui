import { decimalMark, groupMark } from "@sincpro/web-ui/foundations/formatters";
import { areGroups } from "@sincpro/web-ui/foundations/pastedValue";

/* A figure being typed: its last mark, and the digits on either side. */
const TYPED = /(\d[\d.,\s'’]*)[.,]([\d]*)(?!.*\d[.,])/;

/**
 * A figure typed by hand with its last mark as it is READ: between thousands when three digits
 * follow it and the rest are thousands too, the one of the decimals otherwise.
 *
 *     asRead("5.02", "es-BO")    ->  "5,02"
 *     asRead("1.200", "es-BO")   ->  "1.200"
 *     asRead("1,200", "es-BO")   ->  "1.200"   (its dot, shown as a comma until the third digit)
 *     asRead("0.500", "es-BO")   ->  "0,500"   (a thousand never starts with a zero)
 *     asRead("5,02", "en")       ->  "5.02"
 *
 * Context: a keypad has one mark, a dot, and so has a phone in another language. In Spanish the dot
 * goes between thousands, and a field that takes it for that reads five and two cents as five
 * hundred and two. It is the rule of `readNumber`, for what is typed instead of pasted.
 */
export function asRead(text: string, locale: string): string {
  const group = groupMark(locale);
  return text.replace(TYPED, (_, whole: string, after: string) => {
    const isGroup = areGroups([...whole.split(group), after]);
    return `${whole}${isGroup ? group : decimalMark(locale)}${after}`;
  });
}
