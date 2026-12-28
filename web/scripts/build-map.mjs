// Regenerates content/fixtures/map.json from Natural Earth coastlines.
// Run with: npm run map
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const world = JSON.parse(readFileSync(require.resolve("world-atlas/land-50m.json"), "utf8"));
const width = 640;
const height = 640;
const corners = { type: "MultiPoint", coordinates: [[67.5, 4.8], [92.5, 26.5]] };
const projection = geoMercator().fitExtent([[0, 0], [width, height]], corners).clipExtent([[-4, -4], [width + 4, height + 4]]);
const path = geoPath(projection).digits(1);
const at = (lon, lat) => projection([lon, lat]).map((n) => Math.round(n * 10) / 10);

const countries = JSON.parse(readFileSync(require.resolve("world-atlas/countries-50m.json"), "utf8"));
const lanka = feature(countries, countries.objects.countries).features.find((f) => f.properties.name === "Sri Lanka");
const islandPath = geoPath(geoMercator().fitExtent([[5, 5], [195, 295]], lanka)).digits(1)(lanka);

const map = {
  width,
  height,
  land: path(feature(world, world.objects.land)),
  /** Sri Lanka alone, in a 200 x 300 box, for illustrations. */
  island: islandPath,
  // Town coordinates are modern. The landing entry is a broad area, not a site.
  points: { supparaka: at(72.8, 19.42), bharukaccha: at(72.99, 21.7), cave: at(80.2153, 6.6486), landing: at(79.85, 8.4), lala: at(71.6, 22.6) },
};
writeFileSync("content/fixtures/map.json", JSON.stringify(map, null, 2) + "\n");
console.log(map.points, map.land.length);
