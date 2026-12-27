import type { LucideIcon } from "lucide-react";

/** One place of an application: an entry of its side tree, a square of its phone menu. With
 *  `children` it is a module that opens and closes; without, it is a screen you go to. */
export interface NavItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** The picture of its square on a phone, for a place the tree writes as a word alone: a
   *  module's screens line up under its name, but squares with one picture are told apart only
   *  by reading them. By default `icon`, then the module's. */
  tileIcon?: LucideIcon;
  /** What is waiting there: drafts, overdue, to approve. Zero is not drawn — a «0» beside
   *  every quiet screen is a column of noise the eye has to read to learn nothing. */
  count?: number;
  /** A word about the place itself, not about what waits there: «Gratis en beta», «Configurar».
   *  Quiet, at the end of the row; a `count` says how many, this says what kind. */
  badge?: string;
  children?: readonly NavItem[];
}
