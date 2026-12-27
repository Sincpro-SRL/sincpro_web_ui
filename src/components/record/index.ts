/* RECORD PARTS — the header, status bar, pager and skeleton of one record. The `Record` view
   composes them. */
/* The actions FLOATING, as data: what is seen and what waits in «Más» is
   decided by `dockPlan`. */
export {
  ActionDock,
  type ActionDockProps,
  type DockLook,
  type DockPlacement,
  type RecordDockPlacement,
  type RecordDockProps,
} from "@sincpro/web-ui/components/record/ActionDock";
/* Where a record is and the way out of it: the trail, and on a phone the way back alone. */
export { BackLink } from "@sincpro/web-ui/components/record/BackLink";
export { Breadcrumb, type Crumb } from "@sincpro/web-ui/components/record/Breadcrumb";
export {
  DirtyActions,
  type DirtyState,
} from "@sincpro/web-ui/components/record/DirtyActions";
export {
  type DockAction,
  type DockGroup,
  type DockGrouping,
  type DockMenu,
  type DockMoment,
  type DockMore,
  dockOption,
  type DockPlan,
  dockPlan,
  type DockSection,
  moreGroups,
} from "@sincpro/web-ui/components/record/dock";
export { DockMessage } from "@sincpro/web-ui/components/record/DockMessage";
export { Pager } from "@sincpro/web-ui/components/record/Pager";
export { RecordAudit, type RecordStamp } from "@sincpro/web-ui/components/record/RecordAudit";
export { RecordRibbon } from "@sincpro/web-ui/components/record/RecordRibbon";
export { RecordSkeleton } from "@sincpro/web-ui/components/record/RecordSkeleton";
export { SmartButton, SmartButtons } from "@sincpro/web-ui/components/record/SmartButtons";
/* The stages, and the piece a phone draws them with. */
export type { Stage } from "@sincpro/web-ui/components/record/stage";
export { StageStrip } from "@sincpro/web-ui/components/record/StageStrip";
export {
  type StageState,
  StatusBar,
  type StatusDisplay,
  type StatusLook,
} from "@sincpro/web-ui/components/record/StatusBar";
/* The state of something with its reasons: approved, by whom, when, and what follows. */
export {
  StatusCard,
  type StatusCardFact,
  type StatusCardProps,
} from "@sincpro/web-ui/components/record/StatusCard";
