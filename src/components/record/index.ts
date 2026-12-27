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
export {
  type Stage,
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
