/* A conversation: the thread, the composer, the list of conversations, and the emoji
   a message can carry. The list and the reaction rules live without the client directive. */
export {
  ChatComposer,
  type ChatComposerProps,
} from "@sincpro/web-ui/components/chat/ChatComposer";
export { ChatThread, type ChatThreadProps } from "@sincpro/web-ui/components/chat/ChatThread";
export {
  type Conversation,
  ConversationList,
  type ConversationListProps,
} from "@sincpro/web-ui/components/chat/ConversationList";
export { appendEmoji, CHAT_EMOJI } from "@sincpro/web-ui/components/chat/emoji";
export { EmojiPicker } from "@sincpro/web-ui/components/chat/EmojiPicker";
export {
  type ChatMessage,
  type ChatReaction,
  type ChatReply,
  type ChatSide,
  type DayGroup,
  dayKey,
  dayLabel,
  groupByDay,
  messageSide,
  replyExcerpt,
  replyTo,
  RUN_GAP_MS,
  startsRun,
  toggleReaction,
} from "@sincpro/web-ui/components/chat/model";
export { MessageQuote } from "@sincpro/web-ui/components/chat/Quote";
export { MessageReactions } from "@sincpro/web-ui/components/chat/Reactions";
