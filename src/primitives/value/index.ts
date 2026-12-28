/* Show a number or a datum so that it reads as such and not as text. */
export {
  Copyable,
  type CopyableProps,
  CopyButton,
} from "@sincpro/web-ui/primitives/value/Copyable";
export { DateValue } from "@sincpro/web-ui/primitives/value/DateValue";
/* The formatters, without `"use client"`: a server component writes a number or a date the
   same way. */
export { Avatar, type AvatarSize } from "@sincpro/web-ui/primitives/value/Avatar";
export type { PersonContact } from "@sincpro/web-ui/primitives/value/contact";
export {
  formatCount,
  formatDateTime,
  formatDistance,
  formatNumber,
  formatRelative,
  formatWith,
} from "@sincpro/web-ui/primitives/value/format";
export { Markdown, type MarkdownProps } from "@sincpro/web-ui/primitives/value/Markdown";
export { Meter, type MeterProps } from "@sincpro/web-ui/primitives/value/Meter";
export {
  type MeterLevel,
  meterLevel,
  type MeterThresholds,
} from "@sincpro/web-ui/primitives/value/meterLevel";
export {
  Metric,
  type MetricProps,
  Metrics,
  type MetricsProps,
} from "@sincpro/web-ui/primitives/value/Metric";
export {
  UserChip,
  type UserChipProps,
  UserStack,
} from "@sincpro/web-ui/primitives/value/Person";
/* A price as a shelf says it: the one to pay, the one before struck through, how much less. */
export { Price, type PriceProps } from "@sincpro/web-ui/primitives/value/Price";
export { discountPercent, formatPrice } from "@sincpro/web-ui/primitives/value/priceFormat";
/* A QR — a payment, an invoice's link — black on white in both themes; the encoder loads
   when one is drawn. */
export { Barcode, type BarcodeProps } from "@sincpro/web-ui/primitives/value/Barcode";
export { checkDigit, isEan } from "@sincpro/web-ui/primitives/value/barcodes";
export {
  ProgressBar,
  type ProgressBarProps,
} from "@sincpro/web-ui/primitives/value/ProgressBar";
export { QrCode, type QrCodeProps } from "@sincpro/web-ui/primitives/value/QrCode";
export {
  RelationCard,
  type RelationCardProps,
  type RelationSummary,
  RelationValue,
  type RelationValueProps,
} from "@sincpro/web-ui/primitives/value/Relation";
/* The HTML of a note, read — cleaned of anything that runs. */
export { RichTextValue, sanitizeRichText } from "@sincpro/web-ui/primitives/value/RichText";
export {
  isRichTextEmpty,
  richTextPlain,
} from "@sincpro/web-ui/primitives/value/richTextPlain";
/* The rich text's policy — the same allow-list for the browser, the editor and a server. */
export {
  EMBED_IFRAME_ATTRIBUTES,
  embedOf,
  type EmbedProvider,
  embedProviderOf,
  isRichTextUri,
  RICH_TEXT_ALLOWED_ATTR,
  RICH_TEXT_ALLOWED_TAGS,
  RICH_TEXT_URI,
  type RichTextPolicyOptions,
  richTextPurifyConfig,
  sanitizeRichTextWith,
} from "@sincpro/web-ui/primitives/value/richTextPolicy";
export {
  type Rounding,
  type RoundingMethod,
  roundTo,
} from "@sincpro/web-ui/primitives/value/rounding";
/* HOW LONG IT HAS BEEN WAITING — a kitchen's ticket, a case under an SLA: live, in a tone by
   two thresholds. The arithmetic is pure (`elapsedTime.ts`), so a sort or a server reads it. */
export { Elapsed, type ElapsedProps } from "@sincpro/web-ui/primitives/value/Elapsed";
export {
  elapsedMillis,
  type ElapsedSince,
  type ElapsedThresholds,
  elapsedTone,
  formatElapsed,
  sinceMillis,
} from "@sincpro/web-ui/primitives/value/elapsedTime";
export {
  Totals,
  type TotalsCredit,
  type TotalsDeduction,
  type TotalsFact,
  type TotalsProps,
  type TotalsRow,
} from "@sincpro/web-ui/primitives/value/Totals";
export { Cell, KeyValue, Numeric } from "@sincpro/web-ui/primitives/value/Value";
export { YesNo, type YesNoLook } from "@sincpro/web-ui/primitives/value/YesNo";
