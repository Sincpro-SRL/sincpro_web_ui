/* ACTIVITY — everything around a record: its notices, its conversation and its history. */
export {
  Activity,
  type ActivityAlert,
  type ActivityChange,
  type ActivityEvent,
  type ActivityLayout,
  type ActivityProps,
  useActivity,
} from "@sincpro/web-ui/components/activity/Activity";
export {
  ActivityBadge,
  type ActivityState,
} from "@sincpro/web-ui/components/activity/ActivityBadge";
export type { ActivityPlan } from "@sincpro/web-ui/components/activity/ActivitySections";
export {
  channelOf,
  type MessageChannel,
  type MessageKind,
  writeANote,
} from "@sincpro/web-ui/components/activity/messageKind";
export {
  type Message,
  MessageComposer,
  type MessageComposerProps,
} from "@sincpro/web-ui/components/activity/Messages";
export {
  activityStream,
  FOLD_FROM,
  FOLD_GAP_MS,
  foldEvents,
  type StreamItem,
} from "@sincpro/web-ui/components/activity/stream";
export {
  Timeline,
  type TimelineItemProps,
  type TimelineProps,
} from "@sincpro/web-ui/components/activity/Timeline";
