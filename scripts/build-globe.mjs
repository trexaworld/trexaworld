/**
 * Packs data/world.geojson into public/globe.bin for lib/globe.ts.
 * Run after changing the map data: `npm run build:globe`
 *
 * Layout: u32 header length | JSON header (padded) | i16 lon,lat pairs | u16 triangles
 */
import { readFileSync, writeFileSync } from "node:fs";
import earcut from "earcut";
import { COUNTRIES } from "../data/countries.ts";

const root = new URL("../", import.meta.url);
const world = JSON.parse(readFileSync(new URL("data/world.geojson", root), "utf8"));

const points = [];
const triangles = [];
const countries = [];

for (const { properties, geometry } of world.features) {
  const code = properties.ISO_A3;
  const polygons =
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const rings = [];
  let triangleCount = 0;
  for (const polygon of polygons) {
    const base = points.length / 2;
    const flat = [];
    const holes = [];
    for (const ring of polygon) {
      if (flat.length > 0) holes.push(flat.length / 2);
      const open = ring.slice(0, -1); // GeoJSON repeats the first point
      for (const [lon, lat] of open) flat.push(lon, lat);
      rings.push(open.length);
    }
    const indices = earcut(flat, holes);
    for (let i = 0; i < indices.length; i += 3) {
      let [a, b, c] = indices.slice(i, i + 3);
      const area =
        (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1]) -
        (flat[c * 2] - flat[a * 2]) * (flat[b * 2 + 1] - flat[a * 2 + 1]);
      if (area === 0) continue;
      if (area < 0) [b, c] = [c, b]; // counter-clockwise seen from space
      triangles.push(base + a, base + b, base + c);
      triangleCount++;
    }
    for (let i = 0; i < flat.length; i += 2) {
      points.push(
        Math.round((flat[i] / 180) * 32767),
        Math.round((flat[i + 1] / 90) * 32767),
      );
    }
  }
  countries.push([code, rings, triangleCount]);
}

if (points.length / 2 > 65535) throw new Error("Too many points for 16-bit indices");

let header = JSON.stringify(countries);
header += " ".repeat((4 - (header.length % 4)) % 4);
writeFileSync(
  new URL("public/globe.bin", root),
  Buffer.concat([
    Buffer.from(Uint32Array.of(header.length).buffer),
    Buffer.from(header),
    Buffer.from(Int16Array.from(points).buffer),
    Buffer.from(Uint16Array.from(triangles).buffer),
  ]),
);

const drawn = new Set(countries.map(([code]) => code));
const missing = COUNTRIES.filter(({ code }) => !drawn.has(code));
console.log(`${countries.length} countries, ${points.length / 2} points, ${triangles.length / 3} triangles`);
if (missing.length > 0) console.warn("Not on the globe:", missing.map(({ code }) => code).join(" "));
