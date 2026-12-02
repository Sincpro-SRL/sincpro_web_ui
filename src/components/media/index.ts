/* MEDIA AND SOCIAL — slides that turn (Carousel), a person's stories at full screen
   (StoryRing, StoryBar, StoryViewer), and a site's motion: a headline that rises (Rise,
   Appear), lines drawn by the scroll (DrawOnScroll, EnterOnScroll) and items that pass by
   themselves (Ribbon). Data-agnostic: the application passes the content. */
export {
  Carousel,
  type CarouselPerView,
  type CarouselProps,
} from "@sincpro/web-ui/components/media/Carousel";
export {
  DrawOnScroll,
  type DrawOnScrollProps,
  EnterOnScroll,
  type EnterOnScrollProps,
} from "@sincpro/web-ui/components/media/OnScroll";
export { Ribbon, type RibbonProps } from "@sincpro/web-ui/components/media/Ribbon";
export {
  Appear,
  type AppearProps,
  Rise,
  type RiseProps,
} from "@sincpro/web-ui/components/media/Rise";
export {
  StoryBar,
  type StoryBarProps,
  type StoryItem,
  type StoryPerson,
  StoryRing,
  type StoryRingProps,
  StoryViewer,
  type StoryViewerProps,
} from "@sincpro/web-ui/components/media/Stories";
