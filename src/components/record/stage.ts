import type { LucideIcon } from "lucide-react";

/** One stage of what a record goes through, whatever draws it. */
export interface Stage {
  id: string;
  label: string;
  /** Drawn before its name in every widget — a truck for «En camino», a seal for «Firmada».
   *  On the failed stage the alert takes its place: a failure is never hidden behind an icon. */
  icon?: LucideIcon;
  /** The icon it wears when it is the CURRENT stage — or the one being looked at, when they
   *  can be chosen —: `Circle` → `CircleDot`, an outline → its filled twin. Absent, `icon`. */
  activeIcon?: LucideIcon;
  /** What the stage means, said when it is pointed at: «Publicada en el SIAT, ya no se edita». */
  hint?: string;
  /** How many are there — in a list grouped by stage, «Por cobrar 12». Zero is drawn: it is an
   *  answer too. */
  count?: number;
}

/** The most stages whose names fit side by side under their segments, on a phone. */
export const NAMED_STAGES = 4;
