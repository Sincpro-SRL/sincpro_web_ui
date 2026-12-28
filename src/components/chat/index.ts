/* A conversation: the thread, the composer, the list of conversations, the message in parts,
   the blocks a message carries, its thread, and the provider that says the answers once.
   The model, the blocks and the reaction rules live without the client directive. */
export {
  BlockButtons,
  MessageBlocks,
  MessageBlockView,
} from "@sincpro/web-ui/components/chat/BlockCards";
export {
  type ActionsBlock,
  type ApprovalBlock,
  type AudioBlock,
  BLOCK_ACTION,
  type BlockAction,
  type BlockField,
  blockKey,
  type BlockKind,
  blockSummary,
  type CustomBlock,
  type EventBlock,
  type FieldsBlock,
  fillTemplate,
  formatClock,
  type LinkBlock,
  type MessageBlock,
  peaksOf,
  placeholderPeaks,
  type RecordBlock,
  type TemplateBlock,
  type TemplateButton,
  type TemplateMedia,
  type TemplateRow,
  templateVariables,
  type VideoBlock,
} from "@sincpro/web-ui/components/chat/blocks";
export {
  ChatComposer,
  type ChatComposerProps,
  type ComposerAttach,
  type ComposerDraft,
  useComposer,
} from "@sincpro/web-ui/components/chat/ChatComposer";
export { ChatLayout, type ChatLayoutProps } from "@sincpro/web-ui/components/chat/ChatLayout";
export { ChatThread, type ChatThreadProps } from "@sincpro/web-ui/components/chat/ChatThread";
export {
  type BlockActionEvent,
  type BlockRendererProps,
  type ChatAbilities,
  type ChatCallbacks,
  type ChatComponents,
  type ChatConfig,
  type ChatContextValue,
  ChatProvider,
  ChatScope,
  type ComposerActionResult,
  type ComposerActionSpec,
  type DeleteResult,
  type MessageActionSpec,
  useChat,
  useChatScope,
} from "@sincpro/web-ui/components/chat/context";
export {
  type Conversation,
  ConversationList,
  type ConversationListProps,
} from "@sincpro/web-ui/components/chat/ConversationList";
export { readDraft, writeDraft } from "@sincpro/web-ui/components/chat/drafts";
export { appendEmoji, CHAT_EMOJI } from "@sincpro/web-ui/components/chat/emoji";
export { EmojiPicker } from "@sincpro/web-ui/components/chat/EmojiPicker";
export {
  EditingScope,
  MessageProvider,
  type MessageVariant,
  useMessage,
} from "@sincpro/web-ui/components/chat/messageContext";
export { MessageView } from "@sincpro/web-ui/components/chat/MessageView";
export {
  addToThread,
  type AnyMessage,
  CHAT_WINDOW_FROM,
  type ChatMessage,
  type ChatReaction,
  type ChatReply,
  type ChatSide,
  type ChatStatus,
  type ChatThreadSummary,
  countAfter,
  type DayGroup,
  dayKey,
  dayLabel,
  firstUnread,
  groupByDay,
  instant,
  type MessageCore,
  messageSide,
  messageStatus,
  replyExcerpt,
  replyTo,
  RUN_GAP_MS,
  startsRun,
  toggleReaction,
} from "@sincpro/web-ui/components/chat/model";
export { MessageQuote } from "@sincpro/web-ui/components/chat/Quote";
export { MessageReactions } from "@sincpro/web-ui/components/chat/Reactions";
export { TemplateCard } from "@sincpro/web-ui/components/chat/TemplateCard";
export {
  TemplateForm,
  type TemplateFormProps,
} from "@sincpro/web-ui/components/chat/TemplateForm";
export {
  ThreadPanel,
  type ThreadPanelProps,
  type ThreadSendOptions,
} from "@sincpro/web-ui/components/chat/ThreadPanel";
export { VideoClip, type VideoClipProps } from "@sincpro/web-ui/components/chat/VideoClip";
export { VoiceNote, type VoiceNoteProps } from "@sincpro/web-ui/components/chat/VoiceNote";
export {
  type VoiceDraft,
  VoiceRecorder,
} from "@sincpro/web-ui/components/chat/VoiceRecorder";
export { useCanRecord } from "@sincpro/web-ui/primitives/field/voiceRecording";
