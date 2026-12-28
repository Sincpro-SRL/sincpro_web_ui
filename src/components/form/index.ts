/* FORM — what ARRANGES the fields: the sheet, the section and the footer. The
      controls fields are written with live in `primitives/field`. */
export { FormActions, FormGroup, FormSection } from "@sincpro/web-ui/components/form/Form";
export { useFormIndexEntry } from "@sincpro/web-ui/components/form/FormIndex";
export { FormList, type FormListProps } from "@sincpro/web-ui/components/form/FormList";
export { type FormProblem, FormProblems } from "@sincpro/web-ui/components/form/FormProblems";
export { goToField, goToRow, revealField } from "@sincpro/web-ui/components/form/goToField";
export {
  Sheet,
  type SheetField,
  SheetGroup,
  SheetGroups,
} from "@sincpro/web-ui/components/form/Sheet";
export type { SheetLayout } from "@sincpro/web-ui/primitives/field/layout";
