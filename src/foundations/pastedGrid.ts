/**
 * What a spreadsheet puts in the clipboard, as rows of cells.
 *
 * Context: Excel, LibreOffice and Google Sheets copy a range as text: tabs between cells, a line
 * per row, and a cell that holds a tab, a line break or a quote written between quotes, its
 * quotes doubled. Splitting by line and tab breaks exactly those cells — an address in two
 * lines becomes two records —, and nobody notices until the import is wrong.
 *
 *     pastedGrid('SRV-1\t350\nSRV-2\t"dos\nlíneas"\n')
 *       ->  [["SRV-1", "350"], ["SRV-2", "dos\nlíneas"]]
 */
export function pastedGrid(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  const source = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]!;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && cell === "" && closes(source, i)) quoted = true;
    else if (char === "\t") endCell();
    else if (char === "\n") endRow();
    else cell += char;
  }
  /* The last line usually ends in a break: that is not one more, empty, row. */
  if (cell !== "" || row.length > 0) endRow();
  return rows;
}

/** A quote that opens a cell has one that closes it: `"` before a tab, a break or the end.
 *  `12" pipe` or a cell that only starts with a quote is text, not a quoted cell. */
function closes(source: string, from: number): boolean {
  for (let i = from + 1; i < source.length; i += 1) {
    if (source[i] !== '"') continue;
    if (source[i + 1] === '"') {
      i += 1;
      continue;
    }
    const after = source[i + 1];
    return after === undefined || after === "\t" || after === "\n";
  }
  return false;
}

/** Whether a paste is a RANGE — more than one cell — and not a word for the control in hand. */
export function isGrid(grid: readonly (readonly string[])[]): boolean {
  return grid.length > 1 || (grid[0]?.length ?? 0) > 1;
}
