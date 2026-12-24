import type { TreeItem } from "@sincpro/web-ui/primitives/tree/Tree";

/* What a hierarchy answers without drawing it: where a record is, and what a search leaves.
   Plain — a server finds the path of a category the same way. */

/** From the first level down to the record, itself included; empty when it is not there. */
export function treePath(items: readonly TreeItem[], id: string): readonly TreeItem[] {
  for (const item of items) {
    if (item.id === id) return [item];
    const under = treePath(item.children ?? [], id);
    if (under.length > 0) return [item, ...under];
  }
  return [];
}

/**
 * The rows a search leaves, with the groups they hang from — «Caja» means little until it reads
 * under «Activo corriente» —, and which groups have to be open to see them. A group that matches
 * keeps everything under it, folded: looking for the group is often looking for what it holds.
 */
export function searchTree(
  items: readonly TreeItem[],
  query: string,
  locale: string,
): { items: readonly TreeItem[]; open: readonly string[]; first: TreeItem | undefined } {
  const plain = (text: string) =>
    text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(locale);
  const words = plain(query).split(/\s+/).filter(Boolean);
  const open: string[] = [];
  let first: TreeItem | undefined;
  const walk = (level: readonly TreeItem[]): TreeItem[] =>
    level.flatMap((item) => {
      const label = plain(item.label);
      const matches = words.every((word) => label.includes(word));
      if (matches && item.disabled !== true) first ??= item;
      const under = walk(item.children ?? []);
      if (under.length > 0) {
        open.push(item.id);
        return [{ ...item, children: matches ? item.children : under }];
      }
      return matches ? [item] : [];
    });
  return { items: walk(items), open, first };
}
