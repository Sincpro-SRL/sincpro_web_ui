/* ==================================================================== *
 *  WHAT KIND OF FIELD — its mark beside its name, wherever a field is chosen.
 *
 *  Choosing among a hundred names, the first question is not «which name» but «what kind»:
 *  an amount to add up, a date to cut by month, a state to split by, a text to search in,
 *  another record to follow. The mark answers it before the name is read, the same in the
 *  field's search, «ordenar por», «agrupar por» and the fields that come back.
 *
 *  It is a reading of the model, never a guess from the name: `type`, `kind`, `many` and
 *  `choices` as `model_meta_data` publishes them.
 * ==================================================================== */

import { type FieldDefinition, isNumericType } from "@sincpro/web-ui/components/search/model";
import {
  Braces,
  CalendarDays,
  Clock,
  Hash,
  Link2,
  List,
  type LucideIcon,
  Tags,
  ToggleLeft,
  Type,
} from "lucide-react";

/** The kinds a person tells apart — the copy names each one (`copy.fieldKind`). */
export type FieldKind =
  | "number"
  | "text"
  | "choice"
  | "date"
  | "datetime"
  | "boolean"
  | "record"
  | "records"
  | "object";

const ICON: { readonly [kind in FieldKind]: LucideIcon } = {
  number: Hash,
  text: Type,
  choice: Tags,
  date: CalendarDays,
  datetime: Clock,
  boolean: ToggleLeft,
  record: Link2,
  records: List,
  object: Braces,
};

/**
 * What kind a field is: a CHOICE is a field with a closed set of values (an enum, a state) —
 * split by and compared by its word —, apart from a free TEXT, searched by what it contains.
 */
export function fieldKind(field: FieldDefinition): FieldKind {
  if (field.kind === "relation") return field.many === true ? "records" : "record";
  if (field.kind === "embedded") return "object";
  const type = field.type.toLowerCase();
  if ((field.choices?.length ?? 0) > 0 || type === "enum" || type === "selection")
    return "choice";
  if (isNumericType(type)) return "number";
  if (type === "date") return "date";
  if (type === "datetime" || type === "timestamp") return "datetime";
  if (type === "boolean" || type === "bool") return "boolean";
  return "text";
}

export function fieldIcon(field: FieldDefinition): LucideIcon {
  return ICON[fieldKind(field)];
}
