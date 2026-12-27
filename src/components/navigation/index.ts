/* NAVIGATION — an application's side tree. The command palette (⌘K) belongs to the
      workspace (composer), not here. */
export {
  NavigationTree,
  type NavigationTreeProps,
} from "@sincpro/web-ui/components/navigation/NavigationTree";
/* A place of the application, whatever draws it. */
export { type NavItem } from "@sincpro/web-ui/components/navigation/navItem";
/* A portal's side menu inside a site's page: the person, sections, counts, real links, and
   one button on a phone. */
export {
  PortalNav,
  type PortalNavItem,
  type PortalNavLink,
  type PortalNavProps,
  type PortalNavSection,
} from "@sincpro/web-ui/components/navigation/PortalNav";
/* The same places as the squares of a phone's home, and the bar of a phone's application. */
export {
  BottomBar,
  type BottomBarProps,
} from "@sincpro/web-ui/components/navigation/BottomBar";
export {
  NavigationTiles,
  type NavigationTilesProps,
} from "@sincpro/web-ui/components/navigation/NavigationTiles";
