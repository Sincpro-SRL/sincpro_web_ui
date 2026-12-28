/* What makes the search bar's powers found: the sentence the empty bar says and the filters
   drawn under it. Pure, so a server prepares the same and node tests it. */

import { listFormat } from "@sincpro/web-ui/foundations/formatters";
import type { MenuGroup, MenuOption } from "@sincpro/web-ui/primitives/menu/Menu";

/** How many fields the empty bar names. More reads as a list, not as a hint. */
const NAMED = 3;

/** A label as it reads inside a sentence: «Cliente» → «cliente», «NIT» stays «NIT». */
function inSentence(label: string, locale: string): string {
  const [first = "", second = ""] = [...label];
  if (second !== "" && second === second.toLocaleUpperCase(locale)) return label;
  return first.toLocaleLowerCase(locale) + label.slice(first.length);
}

/**
 * The empty bar's sentence: «Buscar por cliente, número o estado…» — the first three fields it
 * searches, joined the way the language joins alternatives. `undefined` without fields.
 */
export function searchPlaceholder(
  facets: readonly { label: string }[],
  words: { locale: string; search: { placeholderFields: string } },
): string | undefined {
  const named = facets.slice(0, NAMED).map((facet) => inSentence(facet.label, words.locale));
  if (named.length === 0) return undefined;
  const fields = listFormat(words.locale, { type: "disjunction" }).format(named);
  return words.search.placeholderFields.replace("{fields}", fields);
}

/** The filters marked `quick`, in the order the groups declare them — submenus included. */
export function quickFilters(groups: readonly MenuGroup[] | undefined): MenuOption[] {
  if (groups === undefined) return [];
  const out: MenuOption[] = [];
  const walk = (options: readonly MenuOption[]) => {
    for (const option of options) {
      if (option.quick === true && option.items === undefined) out.push(option);
      if (option.items !== undefined) walk(option.items);
    }
  };
  for (const group of groups) walk(group.options);
  return out;
}
