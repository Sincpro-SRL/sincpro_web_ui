import { isRichTextUri } from "@sincpro/web-ui/primitives/value/richTextPolicy";

/* ==================================================================== *
 *  WHAT OTHER PROGRAMS COPY — read as the rich text it stood for.
 *
 *  A spreadsheet copies its cells AND a photo of them. Word copies a list as
 *  paragraphs with the mark typed in front —«·» and six spaces—, and only their
 *  style says that they were one (`mso-list:l0 level1 lfo1`); and it names its
 *  pictures by the disk of whoever copied (`file:///C:/…`), where nobody else
 *  sees them.
 * ==================================================================== */

const LIST_ITEM = /mso-list:\s*l\d+\s+level(\d+)/i;
/** «1.», «a)», «(iv)»; a bullet of Word is «·», «o» or «§». */
const NUMBERED = /^\(?[\da-z]+[.)]/i;

/** Word's paragraphs of a list, as the list they were: one inside another by their level. */
function asLists(body: HTMLElement) {
  let open: HTMLElement[] = [];
  let first = 1;
  for (const paragraph of body.querySelectorAll("p")) {
    const level = Number(LIST_ITEM.exec(paragraph.getAttribute("style") ?? "")?.[1]);
    if (Number.isNaN(level)) continue;
    const mark = paragraph.querySelector("[style*='mso-list:Ignore' i]");
    const kind = NUMBERED.test(mark?.textContent?.trim() ?? "") ? "ol" : "ul";
    mark?.remove();
    if (open.length === 0 || paragraph.previousElementSibling !== open[0]) {
      open = [];
      first = level;
    }
    const depth = Math.min(Math.max(1, level - first + 1), open.length + 1);
    const isSameList = open[depth - 1]?.localName === kind;
    open = open.slice(0, isSameList ? depth : depth - 1);
    if (!isSameList) {
      const list = paragraph.ownerDocument.createElement(kind);
      const parent = open.at(-1)?.lastElementChild;
      if (parent) parent.append(list);
      else paragraph.before(list);
      open.push(list);
    }
    const item = paragraph.ownerDocument.createElement("li");
    item.append(...paragraph.childNodes);
    open.at(-1)?.append(item);
    paragraph.remove();
  }
}

/** Whether what was copied has words. Then a picture that comes with it is not what was copied:
 *  it is a photo of it, or one among its paragraphs. */
export function hasWords(html: string): boolean {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  return body.textContent?.trim() !== "";
}

/** What was copied as the editor reads it, and whether a picture of it stays behind: one whose
 *  address means nothing outside the computer it was copied in. Anything else goes as it came. */
export function pastedRichText(html: string): { html: string; losesPictures: boolean } {
  if (!/mso-list|<img/i.test(html)) return { html, losesPictures: false };
  const { body } = new DOMParser().parseFromString(html, "text/html");
  asLists(body);
  const lost = [...body.querySelectorAll("img")].filter(
    (picture) => !isRichTextUri(picture.getAttribute("src") ?? ""),
  );
  for (const picture of lost) picture.remove();
  return { html: body.innerHTML, losesPictures: lost.length > 0 };
}
