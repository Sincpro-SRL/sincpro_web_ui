/* QUEUE — a collection of records waiting, categorized into lanes. The now-serving display
   and the call-next gesture stay for a kiosk; numbering and voice stay in the application. */
export { CallNext, type CallNextProps } from "@sincpro/web-ui/components/queue/CallNext";
export {
  NowServing,
  type NowServingProps,
  type NowServingTicket,
} from "@sincpro/web-ui/components/queue/NowServing";
export {
  type QueueCategory,
  type QueueLane,
  RecordQueue,
  type RecordQueueProps,
} from "@sincpro/web-ui/components/queue/RecordQueue";
