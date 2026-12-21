/* MAP — the drawing of a set of records with coordinates. The contract (pins, bounds,
   routes) lives in `listing/map`; Leaflet is an optional peer, loaded with this component. */
export { RecordMap, type RecordMapViewProps } from "@sincpro/web-ui/components/map/RecordMap";
export {
  DEFAULT_TILE_ATTRIBUTION,
  DEFAULT_TILE_URL,
} from "@sincpro/web-ui/components/map/tiles";
