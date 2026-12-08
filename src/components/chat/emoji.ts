/* Without `"use client"`: the list and the two pure helpers are values a server
   component may read. The picker that draws them is the client module next door. */

/** A short set of emoji a conversation offers. A full catalog is a library of its own
 *  and would ship with every screen; these are the ones a chat actually uses. A reaction
 *  can still be any character the application stored — this list is only the picker. */
export const CHAT_EMOJI = [
  "😀",
  "😁",
  "😂",
  "😊",
  "😉",
  "😍",
  "😎",
  "🤔",
  "😅",
  "😢",
  "😡",
  "😮",
  "👍",
  "👎",
  "👏",
  "🙏",
  "🔥",
  "✨",
  "🎉",
  "❤️",
  "✅",
  "❌",
  "👀",
  "💬",
  "📌",
  "⚠️",
  "🚀",
  "💯",
  "🤝",
  "💡",
  "📎",
  "🙌",
] as const;

/** The emoji at the end of what is being written, with a space when the words need one. */
export function appendEmoji(text: string, emoji: string): string {
  const gap = text === "" || text.endsWith(" ") || text.endsWith("\n") ? "" : " ";
  return `${text}${gap}${emoji}`;
}
