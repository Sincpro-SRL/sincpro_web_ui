/**
 * Writes a text to the clipboard and says whether it got there. It never rejects.
 *
 * Context: without a clipboard —an insecure page, a permission denied— the text is not copied,
 * and whoever pastes next pastes what they had before. Whoever offers a copy says which of the
 * two happened: a button with `useCopyText`, what closes when pressed with a notice.
 */
export async function writeClipboard(text: string): Promise<"done" | "failed"> {
  try {
    await navigator.clipboard.writeText(text);
    return "done";
  } catch {
    return "failed";
  }
}
