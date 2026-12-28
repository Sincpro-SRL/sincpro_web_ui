import type { OpenTarget } from "@sincpro/web-ui/foundations/types";
import {
  AppWindow,
  Eye,
  type LucideIcon,
  PanelRight,
  PictureInPicture2,
  SquareArrowOutUpRight,
} from "lucide-react";

/** The icon of each place a record opens — the same in every field and list. */
export const OPEN_ICON: Record<OpenTarget, LucideIcon> = {
  modal: PictureInPicture2,
  peek: Eye,
  page: SquareArrowOutUpRight,
  side: PanelRight,
  window: AppWindow,
};
