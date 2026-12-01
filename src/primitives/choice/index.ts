/* THE CHOICES — pick one of many by typing (ComboBox), one of a few in sight
   (RadioGroup, SegmentedControl), turn on or off (Switch), a value in a range (Slider)
   and search for loose text (SearchField). The value is always plain data. */
/* A yes/no as a form row: the sentence is its name, lined up with the inputs beside it. */
export {
  CheckField,
  type CheckFieldProps,
} from "@sincpro/web-ui/primitives/choice/CheckField";
export { ComboBox, type ComboBoxProps } from "@sincpro/web-ui/primitives/choice/ComboBox";
export {
  KanbanState,
  type KanbanStateValue,
} from "@sincpro/web-ui/primitives/choice/KanbanState";
export {
  type ChoiceOption,
  type SegmentOption,
} from "@sincpro/web-ui/primitives/choice/options";
export { Priority, type PriorityProps } from "@sincpro/web-ui/primitives/choice/Priority";
/* Stars for HOW GOOD: an average shown with its figure and how many opinions, or the opinion
   asked — `Priority`'s sibling. */
export {
  RadioGroup,
  type RadioGroupProps,
} from "@sincpro/web-ui/primitives/choice/RadioGroup";
export { Rating, type RatingProps } from "@sincpro/web-ui/primitives/choice/Rating";
export {
  SearchField,
  type SearchFieldProps,
} from "@sincpro/web-ui/primitives/choice/SearchField";
export {
  SegmentedControl,
  type SegmentedControlProps,
} from "@sincpro/web-ui/primitives/choice/SegmentedControl";
export {
  RangeSlider,
  type RangeSliderProps,
  Slider,
  type SliderProps,
} from "@sincpro/web-ui/primitives/choice/Slider";
export { Switch, type SwitchProps } from "@sincpro/web-ui/primitives/choice/Switch";
export { ThemeSwitcher } from "@sincpro/web-ui/primitives/choice/ThemeSwitcher";
