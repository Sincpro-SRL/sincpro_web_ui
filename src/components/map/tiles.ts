/**
 * Default street tiles for `RecordMap`. OSM.org refuses unidentified clients; the OSM.de
 * street tiles are the ones this package draws until the application points `tileUrl` at
 * its own server.
 *
 * Lives without `"use client"`: a constant that draws nothing is not a client reference
 * (`tests/serverBoundary.test.ts`).
 */

export const DEFAULT_TILE_URL = "https://tile.openstreetmap.de/{z}/{x}/{y}.png";
export const DEFAULT_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
