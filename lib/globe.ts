/**
 * A small WebGL globe made for this site: countries, borders, dots for tiny
 * states, attacks in flight and where they land. It draws only when something moves, and the camera is
 * driven by interruptible springs, so a finger can always grab it mid-flight.
 *
 * Nothing here touches the page: it runs in a worker where that is possible,
 * see lib/globeView.ts.
 */

export type GlobeTheme = "light" | "dark";
type Vec3 = [number, number, number];
type Rgb = [number, number, number];

export interface GlobePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** What the globe needs to know of a pointer or wheel event. */
export type GlobeInput = Pick<
  PointerEvent & WheelEvent,
  | "type"
  | "pointerId"
  | "pointerType"
  | "isPrimary"
  | "button"
  | "clientX"
  | "clientY"
  | "timeStamp"
  | "deltaY"
  | "deltaMode"
  | "ctrlKey"
>;

export interface GlobeSetup {
  width: number;
  height: number;
  /** Of the screen. */
  pixelRatio: number;
  isPhone: boolean;
  isStill: boolean;
  /** Keeps its own time instead of the browser's, see `schedule`. */
  isSelfPaced: boolean;
  /** What this phone could keep up with last time, or null. */
  sharpness: number | null;
}

export interface GlobeHandlers {
  /** Fewer pixels from here on: this phone was too slow for more. */
  onSharpness: (ratio: number) => void;
  onTap: (code: string | null) => void;
  onHover: (code: string | null, x: number, y: number) => void;
  onReady: () => void;
  /** A finger started turning or pinching the globe. */
  onExplore: () => void;
  /** A tap that only stopped a globe in flight. */
  onCatch: () => void;
}

interface CountryShape {
  code: string;
  /** lon1, lat1, lon2, lat2 per edge, every ring closed */
  edges: Float32Array;
  west: number;
  east: number;
  south: number;
  north: number;
  lineStart: number;
  lineCount: number;
  isTiny: boolean;
}

interface Palette {
  space: string;
  ocean: string;
  oceanEdge: string;
  land: string;
  selected: string;
  border: string;
  outline: string;
  glow: string;
  glowStrength: number;
  shade: number;
  /** Stars around it and cities lit on its dark side, 0 by day. */
  night: number;
}

const PALETTES: Record<GlobeTheme, Palette> = {
  light: {
    space: "#EDF2F8",
    ocean: "#B9DCF6",
    oceanEdge: "#8FC2EA",
    land: "#FFFFFF",
    selected: "#FFD9CC",
    border: "#B4C3D2",
    outline: "#0B111B",
    glow: "#7DBBF2",
    glowStrength: 0.65,
    shade: 0.88,
    night: 0,
  },
  dark: {
    space: "#04070C",
    ocean: "#10304F",
    oceanEdge: "#061120",
    land: "#5A677C",
    selected: "#8C9BB5",
    border: "#111A28",
    outline: "#FFFFFF",
    glow: "#58A8FF",
    glowStrength: 0.8,
    shade: 0.42,
    night: 1,
  },
};

const RAD = Math.PI / 180;
const MAX_STEP_DEG = 4;
const MIN_ZOOM = 0.85;
const MAX_ZOOM = 14;
const HOME: { lon: number; lat: number } = { lon: 18, lat: 24 };
const IDLE_SPIN_DEG_PER_S = 2;
/** Degrees a second at which a finger is catching the globe, not picking. */
const CATCH_SPEED = 60;
const TAP_SLOP_PX = 8;
/** A thumb rolls while it taps, and lands beside small countries. */
const TOUCH_SLOP_PX = 10;
/** The globe follows a finger long before it is clear that this is no tap. */
const TOUCH_START_PX = 4;
const SLOW_TAP_MS = 300;
/** Two fingers never leave at the same moment; the last one is not a drag. */
const AFTER_PINCH_MS = 140;
/**
 * A let go globe goes on exactly as fast as the finger was, or it feels like a
 * brake. What is limited is how far it gets, by slowing down sooner: a thumb must
 * not send it round the world. In pixels, and in sizes of the globe.
 */
const GLIDE_SECONDS = 0.325; // UIScrollView's normal glide
const GLIDE_REACH_PX = 1_400;
const GLIDE_REACH_RADII = 6;
const MAX_FLICK_PX_PER_S = 3_500;
/** The end of a drag is what counts, not how it started. */
const FLICK_MS = 50;
/** A finger that rested this long before it left did not flick. */
const REST_MS = 90;
const ZOOM_GLIDE_SECONDS = 0.11;
/** A wheel turns in notches. The globe takes this long to follow each of them. */
const WHEEL_SECONDS = 0.075;
/** So much of a hurried wheel is kept for the next frames. */
const MAX_WHEEL = 1.4;
/** Degrees: where a flick stops by itself, and what it may always go. */
const GLIDE_MAX_LAT = 62;
const GLIDE_MIN_ROOM = 6;
/** How far in from the rim a place still sticks to the finger: 1 is the middle. */
const HOLD_DEPTH = 0.75;
/** Right up to the poles: stopping short of them feels like a globe that is stuck. */
const MAX_LAT = 88;
const TOUCH_REACH_PX = [8, 15, 22] as const;
const PULSE_MS = 1_100;
/** How the whole view trembles when the visitor's own attack lands. */
const SHAKE_MS = 420;
const SHAKE_PX = 7;
/** The first look: the planet comes closer out of the dark. */
const ARRIVAL_MS = 1_600;
const ARRIVAL_RESPONSE = 1.5;
const ARRIVAL_ZOOM = 0.42;
const ARRIVAL_TURN = 75;
const FIRE_COLOR: Rgb = [1, 0.42, 0.12];
const PARTY_MS = 5_200;
const PARTY_COLORS = ["#FFC531", "#FF5A2A", "#FFFFFF", "#6FB6FF"] as const;
/** A country that takes a hit lights up and cools down again. */
const FLASH_MS = 1_000;
const FLASH_ON_LAND: Rgb = [1, 0.23, 0.1];
const FLASH_ON_HEAT: Rgb = [1, 0.95, 0.88];
const STRIKE_MS = 1_000;
/** The trail burns out after the hit. */
const STRIKE_FADE = 0.55;
const MAX_STRIKES = 16;
const COLOR_SLOTS = 256;
/** As sharp as the screen, then less if the device can't keep up. */
const PIXEL_RATIOS = [2, 1.6, 1.25, 1] as const;
/** A computer's plain screen starts at 1: without these it had nothing to give. */
const COMPUTER_PIXEL_RATIOS = [...PIXEL_RATIOS, 0.75] as const;
const FRAME_MS = 1_000 / 60;
/** A whole 4K screen. */
const MAX_CANVAS_PIXELS = 3840 * 2160;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

function hexToRgb(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function toVec3(lon: number, lat: number): Vec3 {
  const cosLat = Math.cos(lat * RAD);
  return [
    cosLat * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
    cosLat * Math.cos(lon * RAD),
  ];
}

/** Critically damped spring, solved exactly so any frame length is stable. */
class Spring {
  value: number;
  target: number;
  velocity = 0;

  constructor(value: number) {
    this.value = value;
    this.target = value;
  }

  set(value: number) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  /** Returns true while still moving. */
  step(seconds: number, response: number, rest: number): boolean {
    const omega = (2 * Math.PI) / response;
    const delta = this.value - this.target;
    const drift = (this.velocity + omega * delta) * seconds;
    const decay = Math.exp(-omega * seconds);
    this.value = this.target + (delta + drift) * decay;
    this.velocity = (this.velocity - omega * drift) * decay;
    if (
      Math.abs(this.value - this.target) < rest &&
      Math.abs(this.velocity) < rest * 10
    ) {
      this.set(this.target);
      return false;
    }
    return true;
  }
}

// ------------------------------------------------------------------ geometry --

interface GlobeMesh {
  countries: CountryShape[];
  vertices: Float32Array; // x, y, z, country slot
  indices: Uint16Array | Uint32Array;
  lines: Float32Array; // ax, ay, az, bx, by, bz per edge, by country
  /** The same, but what two countries share only once. */
  borders: Float32Array;
  dots: Float32Array; // x, y, z, slot
}

function decodeMesh(buffer: ArrayBuffer): GlobeMesh {
  const headerLength = new Uint32Array(buffer, 0, 1)[0] ?? 0;
  const header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)),
  ) as Array<[string, number[], number]>;
  const pointCount = header.reduce(
    (sum, [, rings]) => sum + rings.reduce((a, b) => a + b, 0),
    0,
  );
  const packed = new Int16Array(buffer, 4 + headerLength, pointCount * 2);
  const triangles = new Uint16Array(buffer, 4 + headerLength + pointCount * 4);

  const lonLat: number[] = new Array<number>(pointCount * 2);
  for (let i = 0; i < pointCount; i += 1) {
    lonLat[i * 2] = ((packed[i * 2] ?? 0) / 32767) * 180;
    lonLat[i * 2 + 1] = ((packed[i * 2 + 1] ?? 0) / 32767) * 90;
  }
  const slots: number[] = [];
  const indices: number[] = [];
  const lines: number[] = [];
  const borders: number[] = [];
  const drawn = new Set<string>();
  const dots: number[] = [];
  const countries: CountryShape[] = [];

  let point = 0;
  let triangle = 0;

  header.forEach(([code, rings, triangleCount], slot) => {
    const edges: number[] = [];
    const lineStart = lines.length / 6;
    let west = 180;
    let east = -180;
    let south = 90;
    let north = -90;

    for (const length of rings) {
      for (let i = 0; i < length; i += 1) {
        const a = point + i;
        const b = point + ((i + 1) % length);
        slots[a] = slot;
        const lonA = lonLat[a * 2] ?? 0;
        const latA = lonLat[a * 2 + 1] ?? 0;
        const lonB = lonLat[b * 2] ?? 0;
        const latB = lonLat[b * 2 + 1] ?? 0;
        edges.push(lonA, latA, lonB, latB);
        west = Math.min(west, lonA);
        east = Math.max(east, lonA);
        south = Math.min(south, latA);
        north = Math.max(north, latA);

        // Map-edge seams (antimeridian, south pole) are not real borders.
        const isSeam =
          (Math.abs(lonA) > 179.9 && Math.abs(lonB) > 179.9) ||
          (latA < -89.9 && latB < -89.9);
        if (isSeam) continue;
        const pointA = `${lonA},${latA}`;
        const pointB = `${lonB},${latB}`;
        const edge = pointA < pointB ? `${pointA} ${pointB}` : `${pointB} ${pointA}`;
        const isShared = drawn.has(edge);
        drawn.add(edge);
        const before = lines.length;
        const steps = Math.ceil(
          Math.max(Math.abs(lonB - lonA), Math.abs(latB - latA)) / MAX_STEP_DEG,
        );
        for (let s = 0; s < steps; s += 1) {
          const from = s / steps;
          const to = (s + 1) / steps;
          lines.push(
            ...toVec3(lonA + (lonB - lonA) * from, latA + (latB - latA) * from),
            ...toVec3(lonA + (lonB - lonA) * to, latA + (latB - latA) * to),
          );
        }
        if (!isShared) borders.push(...lines.slice(before));
      }
      point += length;
    }

    const isTiny = Math.max(east - west, north - south) < 1.1;
    if (isTiny) {
      dots.push(...toVec3((west + east) / 2, (south + north) / 2), slot);
    }

    // Long triangles would cut through the sphere. Every edge is split by the
    // same rule on both of its sides, so no cracks open between neighbours.
    const midpoints = new Map<number, number>();
    const midpoint = (a: number, b: number): number => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      const known = midpoints.get(key);
      if (known !== undefined) return known;
      const index = lonLat.length / 2;
      lonLat.push(
        ((lonLat[a * 2] ?? 0) + (lonLat[b * 2] ?? 0)) / 2,
        ((lonLat[a * 2 + 1] ?? 0) + (lonLat[b * 2 + 1] ?? 0)) / 2,
      );
      slots[index] = slot;
      midpoints.set(key, index);
      return index;
    };
    const span = (a: number, b: number) =>
      Math.max(
        Math.abs((lonLat[a * 2] ?? 0) - (lonLat[b * 2] ?? 0)),
        Math.abs((lonLat[a * 2 + 1] ?? 0) - (lonLat[b * 2 + 1] ?? 0)),
      );

    const stack: number[] = [];
    for (let i = 0; i < triangleCount * 3; i += 1) {
      stack.push(triangles[triangle + i] ?? 0);
    }
    triangle += triangleCount * 3;

    while (stack.length > 0) {
      const c = stack.pop() as number;
      const b = stack.pop() as number;
      const a = stack.pop() as number;
      const ab = span(a, b);
      const bc = span(b, c);
      const ca = span(c, a);
      const longest = Math.max(ab, bc, ca);
      // Always the longest edge: halving a shorter one may never finish.
      if (longest <= MAX_STEP_DEG) {
        indices.push(a, b, c);
      } else if (longest === ab) {
        const x = midpoint(a, b);
        stack.push(a, x, c, x, b, c);
      } else if (longest === bc) {
        const y = midpoint(b, c);
        stack.push(a, b, y, a, y, c);
      } else {
        const z = midpoint(c, a);
        stack.push(a, b, z, z, b, c);
      }
    }

    countries.push({
      code,
      edges: Float32Array.from(edges),
      west,
      east,
      south,
      north,
      lineStart,
      lineCount: lines.length / 6 - lineStart,
      isTiny,
    });
  });

  const vertexCount = lonLat.length / 2;
  const vertices = new Float32Array(vertexCount * 4);
  for (let i = 0; i < vertexCount; i += 1) {
    vertices.set(toVec3(lonLat[i * 2] ?? 0, lonLat[i * 2 + 1] ?? 0), i * 4);
    vertices[i * 4 + 3] = slots[i] ?? 0;
  }

  return {
    countries,
    vertices,
    indices:
      vertexCount > 65_535 ? Uint32Array.from(indices) : Uint16Array.from(indices),
    lines: Float32Array.from(lines),
    borders: Float32Array.from(borders),
    dots: Float32Array.from(dots),
  };
}

// ------------------------------------------------------------------- shaders --

const COMMON = `#version 300 es
precision highp float;
uniform mat3 u_rot;
uniform vec3 u_view; // center x, center y, radius (css px)
uniform vec2 u_size;
uniform sampler2D u_colors;
vec2 toScreen(vec3 p) { return vec2(u_view.x + p.x * u_view.z, u_view.y - p.y * u_view.z); }
vec4 toClip(vec2 s) { return vec4(s.x / u_size.x * 2.0 - 1.0, 1.0 - s.y / u_size.y * 2.0, 0.0, 1.0); }
`;

const SHADERS = {
  ball: [
    `${COMMON}
out vec2 v_px;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  v_px = corner * u_size;
  gl_Position = toClip(v_px);
}`,
    `#version 300 es
precision highp float;
uniform vec3 u_view;
uniform vec3 u_ocean, u_edge, u_glow, u_space;
uniform float u_glowStrength;
uniform float u_night;
uniform vec2 u_sky; // how far the stars have turned (css px)
in vec2 v_px;
out vec4 o;
// Without a sine: this runs for every pixel of the sky.
float random(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
void main() {
  vec2 d = (v_px - u_view.xy) / u_view.z;
  float r = length(d);
  float aa = 1.0 / u_view.z;
  float z = sqrt(max(0.0, 1.0 - r * r));
  float light = clamp(dot(vec3(d.x, -d.y, z), normalize(vec3(-0.45, 0.6, 0.75))), 0.0, 1.0);
  vec3 ball = u_space;
  vec3 outside = u_space;
  if (r < 1.0 + aa) {
    ball = mix(u_edge, u_ocean, smoothstep(0.0, 0.85, light));
    // The sun on the water, and air that thickens towards the edge.
    ball += u_glow * pow(light, 26.0) * 0.2;
    float lit = 0.35 + 0.65 * smoothstep(-0.1, 0.7, light);
    float thin = 1.0 - z;
    ball = mix(ball, u_glow, thin * thin * thin * 0.75 * u_glowStrength * lit);
  }
  if (r > 1.0 - aa) {
    float side = clamp(dot(d / max(r, 0.001), vec2(-0.6, -0.8)) * 0.5 + 0.5, 0.0, 1.0);
    float away = max(0.0, r - 1.0);
    float halo = (exp(-away * 26.0) * 0.75 + exp(-away * 7.0) * 0.25) * (0.3 + 0.7 * side);
    outside = mix(u_space, u_glow, halo * u_glowStrength);
    if (u_night > 0.0) {
      vec2 sky = (v_px + u_sky) / 30.0;
      vec2 cell = floor(sky);
      float size = random(cell + 113.0);
      if (size > 0.45) {
        vec2 place = vec2(random(cell), random(cell + 57.0)) * 0.8 + 0.1;
        float star = 1.0 - smoothstep(0.0, 0.7 + size * size * 1.1, length(sky - cell - place) * 30.0);
        outside += star * (0.25 + 0.75 * size * size) * u_night * (1.0 - halo);
      }
    }
  }
  float noise = random(gl_FragCoord.xy) - 0.5;
  o = vec4(mix(ball, outside, smoothstep(1.0 - aa, 1.0 + aa, r)) + noise / 255.0, 1.0);
}`,
  ],
  land: [
    `${COMMON}
layout(location = 0) in vec4 a_point;
out vec3 v_color;
out vec3 v_normal;
out vec3 v_place;
void main() {
  v_place = a_point.xyz;
  vec3 p = u_rot * a_point.xyz;
  v_normal = p;
  v_color = texelFetch(u_colors, ivec2(int(a_point.w), 0), 0).rgb;
  gl_Position = toClip(toScreen(p));
}`,
    `#version 300 es
precision highp float;
uniform float u_shade; // brightness on the far side of the light
uniform float u_night, u_glowStrength;
uniform vec3 u_view, u_glow;
in vec3 v_color;
in vec3 v_normal;
in vec3 v_place;
out vec4 o;
float random(vec3 cell) {
  vec3 p = fract(cell * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
void main() {
  float light = clamp(dot(v_normal, normalize(vec3(-0.45, 0.6, 0.75))), 0.0, 1.0);
  float day = smoothstep(0.05, 0.85, light);
  vec3 color = v_color * mix(u_shade, 1.08, day);
  float thin = 1.0 - clamp(v_normal.z, 0.0, 1.0);
  color = mix(color, u_glow, thin * thin * thin * 0.6 * u_glowStrength * (0.35 + 0.65 * day));
  // Up close they would only be specks on the map, and cost the most there.
  float near = 1.0 - smoothstep(260.0, 560.0, u_view.z);
  if (u_night > 0.0 && near > 0.0 && day < 0.95) {
    // Only for the look: where the lights stand is chance, not a map of cities.
    const float GRID = 74.0;
    vec3 at = v_place * GRID;
    vec3 cell = floor(at);
    if (random(cell + 101.0) > 0.55) {
      vec3 spot = vec3(random(cell), random(cell + 31.0), random(cell + 67.0)) * 0.6 + 0.2;
      float away = length(at - cell - spot) / GRID * u_view.z;
      if (away < 1.7) {
        float crowd = random(floor(v_place * 9.0) + 5.0);
        float lamp = (1.0 - smoothstep(0.2, 1.7, away)) * (0.1 + 0.9 * crowd * crowd) * near;
        color += vec3(1.0, 0.72, 0.38) * lamp * (1.0 - day) * u_night;
      }
    }
  }
  o = vec4(color, 1.0);
}`,
  ],
  line: [
    `${COMMON}
uniform float u_width;
layout(location = 0) in vec3 a_from;
layout(location = 1) in vec3 a_to;
out float v_side;
out float v_fade;
void main() {
  vec3 a = u_rot * a_from;
  vec3 b = u_rot * a_to;
  vec2 pa = toScreen(a);
  vec2 pb = toScreen(b);
  vec2 along = pb - pa;
  float len = max(length(along), 0.0001);
  along /= len;
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  float end = float((gl_VertexID >> 1) & 1);
  float half_ = u_width * 0.5 + 0.5;
  vec2 p = mix(pa, pb, end) + vec2(-along.y, along.x) * side * half_
    + along * (end * 2.0 - 1.0) * u_width * 0.35;
  float z = min(a.z, b.z);
  v_side = side * half_;
  v_fade = smoothstep(0.0, 0.25, z);
  gl_Position = z < 0.0 ? vec4(2.0, 2.0, 0.0, 1.0) : toClip(p);
}`,
    `#version 300 es
precision highp float;
uniform vec4 u_color;
uniform float u_width;
in float v_side;
in float v_fade;
out vec4 o;
void main() {
  float a = clamp(u_width * 0.5 + 0.5 - abs(v_side), 0.0, 1.0) * u_color.a * v_fade;
  o = vec4(u_color.rgb * a, a);
}`,
  ],
  arc: [
    `${COMMON}
uniform vec3 u_from, u_to;
uniform float u_head, u_width;
out float v_side;
out float v_along;
const float STEPS = 48.0;
vec3 at(float t) {
  float angle = max(acos(clamp(dot(u_from, u_to), -1.0, 1.0)), 0.001);
  vec3 p = (sin((1.0 - t) * angle) * u_from + sin(t * angle) * u_to) / sin(angle);
  return u_rot * (normalize(p) * (1.0 + sin(t * 3.14159) * min(0.32, angle * 0.24)));
}
void main() {
  float along = float(gl_VertexID >> 1) / STEPS;
  float tail = max(0.0, u_head - 0.55);
  float t = mix(tail, min(u_head, 1.0), along);
  vec3 p = at(t);
  vec2 direction = toScreen(at(t + 0.01)) - toScreen(at(t - 0.01));
  direction /= max(length(direction), 0.0001);
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  float half_ = u_width * (0.25 + 0.75 * along) * 0.5 + 0.5;
  v_side = side * half_;
  // Hidden behind the planet, visible above its edge.
  float seen = p.z > 0.0 ? 1.0 : smoothstep(1.0, 1.02, length(p.xy));
  v_along = along * seen;
  gl_Position = toClip(toScreen(p) + vec2(-direction.y, direction.x) * side * half_);
}`,
    `#version 300 es
precision highp float;
uniform vec4 u_color;
uniform float u_width;
in float v_side;
in float v_along;
out vec4 o;
void main() {
  float half_ = u_width * (0.25 + 0.75 * v_along) * 0.5;
  float a = clamp(half_ + 0.5 - abs(v_side), 0.0, 1.0) * v_along * u_color.a;
  // A white-hot core keeps it readable over a country of the same colour.
  float core = clamp(half_ * 0.42 + 0.5 - abs(v_side), 0.0, 1.0);
  o = vec4(mix(u_color.rgb, vec3(1.0), core * 0.9) * a, a);
}`,
  ],
  dot: [
    `${COMMON}
uniform float u_radius;
layout(location = 0) in vec4 a_point;
out vec2 v_uv;
out vec3 v_color;
void main() {
  vec3 p = u_rot * a_point.xyz;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  v_uv = corner * (u_radius + 1.0);
  v_color = texelFetch(u_colors, ivec2(int(a_point.w), 0), 0).rgb;
  gl_Position = p.z < 0.05 ? vec4(2.0, 2.0, 0.0, 1.0) : toClip(toScreen(p) + v_uv);
}`,
    `#version 300 es
precision highp float;
uniform float u_radius;
uniform float u_ring; // 0 = filled dot, 1 = pulse
uniform vec4 u_color;
in vec2 v_uv;
in vec3 v_color;
out vec4 o;
void main() {
  float r = length(v_uv);
  float disc = clamp(u_radius + 0.5 - r, 0.0, 1.0);
  float rim = disc * clamp(r - u_radius + 2.5, 0.0, 1.0);
  vec3 color = mix(mix(v_color, u_color.rgb, rim), u_color.rgb, u_ring);
  float a = mix(disc, disc * 0.22 + rim * 0.78, u_ring) * u_color.a;
  o = vec4(color * a, a);
}`,
  ],
  // Everything that burns: the head of a missile, where it lands, fireworks.
  blast: [
    `${COMMON}
uniform float u_radius;
uniform vec2 u_offset;
layout(location = 0) in vec4 a_point;
out vec2 v_uv;
void main() {
  vec3 p = u_rot * a_point.xyz;
  v_uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  bool hidden = p.z < 0.0 && length(p.xy) < 1.0;
  gl_Position = hidden ? vec4(2.0, 2.0, 0.0, 1.0) : toClip(toScreen(p) + u_offset + v_uv * u_radius);
}`,
    `#version 300 es
precision highp float;
uniform float u_kind; // 0 = missile, 1 = explosion, 2 = firework, 3 = burning, 4 = crown
uniform float u_time; // 0 to 1, or seconds while it burns
uniform float u_seed;
uniform vec3 u_color;
in vec2 v_uv;
out vec4 o;
float random(float n) { return fract(sin(n * 91.345 + u_seed * 17.13) * 43758.5453); }
void main() {
  float r = length(v_uv);
  if (r > 1.0) discard;
  float edge = 1.0 - smoothstep(0.8, 1.0, r);
  if (u_kind < 0.5) {
    float core = exp(-r * r * 60.0);
    float halo = exp(-r * r * 9.0) * 0.55 * edge;
    o = vec4(vec3(1.0) * core + u_color * halo, core + halo * 0.4);
    return;
  }
  if (u_kind > 3.5) {
    // Three points with a ball on each, over a soft shine.
    vec2 p = v_uv * 1.5;
    float zig = abs(mod(p.x + 0.275, 0.55) - 0.275) / 0.275;
    float top = mix(-0.42, 0.02, zig);
    float soft = 0.05;
    float body = smoothstep(top - soft, top + soft, p.y) * (1.0 - smoothstep(0.38 - soft, 0.38, p.y)) * (1.0 - smoothstep(0.55 - soft, 0.55, abs(p.x)));
    float balls = 0.0;
    for (int i = -1; i <= 1; i++) {
      balls = max(balls, 1.0 - smoothstep(0.08, 0.13, length(p - vec2(float(i) * 0.53, -0.47))));
    }
    float crown = max(body, balls);
    vec3 gold = mix(vec3(1.0, 0.9, 0.5), vec3(0.93, 0.6, 0.1), smoothstep(-0.4, 0.4, p.y));
    gold *= 1.0 - 0.35 * smoothstep(0.17, 0.2, p.y) * (1.0 - smoothstep(0.23, 0.26, p.y));
    float shade = exp(-dot(p, p) * 1.9) * 0.6 * edge;
    float shine = exp(-dot(p, p) * 1.6) * (0.28 + 0.12 * sin(u_time * 2.4)) * edge;
    o = vec4(gold * crown + vec3(1.0, 0.72, 0.2) * shine * (1.0 - crown), max(crown, shade));
    return;
  }
  if (u_kind > 2.5) {
    // Flames at the foot, two puffs of smoke on their way up.
    float up = 0.45 - v_uv.y;
    float sway = sin(up * 7.0 - u_time * 6.0 + u_seed) * 0.07 * up + sin(up * 13.0 - u_time * 11.0) * 0.03 * up;
    float x = v_uv.x + sway;
    float width = 0.2 * smoothstep(-0.12, 0.1, up) * (1.0 - smoothstep(0.1, 0.62 + 0.1 * sin(u_time * 9.0 + u_seed * 3.0), up));
    float flame = 1.0 - smoothstep(width * 0.35, width + 0.02, abs(x));
    flame *= step(0.001, width);
    vec3 hot = mix(u_color, vec3(1.0, 0.88, 0.5), clamp(1.0 - up * 2.4, 0.0, 1.0));
    float glow = exp(-dot(v_uv - vec2(0.0, 0.35), v_uv - vec2(0.0, 0.35)) * 9.0) * 0.4 * edge;
    float smoke = 0.0;
    for (int i = 0; i < 2; i++) {
      float age = fract(u_time * 0.42 + u_seed + float(i) * 0.5);
      vec2 puff = vec2(sin(u_seed * 5.0 + age * 3.0) * 0.14 + age * 0.12, 0.2 - age * 0.95);
      smoke += (1.0 - smoothstep(0.0, 0.12 + age * 0.2, length(v_uv - puff))) * (1.0 - age) * 0.5;
    }
    smoke = min(smoke, 0.55) * edge * (1.0 - flame);
    o = vec4(hot * flame + u_color * glow + vec3(0.2, 0.18, 0.18) * smoke, clamp(flame + smoke + glow * 0.4, 0.0, 1.0));
    return;
  }
  float left = 1.0 - u_time;
  float grown = 1.0 - left * left * left;
  float angle = atan(v_uv.y, v_uv.x) / 6.28318 + 0.5;
  // Sparks: one in every slice, each as far and as bright as chance has it.
  float count = u_kind > 1.5 ? 22.0 : 13.0;
  float slice = angle * count + random(0.5);
  float id = mod(floor(slice), count);
  float reach = (u_kind > 1.5 ? 0.62 + 0.3 * random(id) : 0.35 + 0.6 * random(id)) * grown;
  float across = (fract(slice) - 0.3 - 0.4 * random(id + 40.0)) * 6.28318 * r / count;
  float behind = reach - r;
  float tail = (u_kind > 1.5 ? 0.26 : 0.18) * left + 0.02;
  float along = behind < 0.0 ? smoothstep(-0.025, 0.0, behind) : exp(-behind / tail);
  float spark = exp(-across * across * 2600.0) * along * left * edge;
  vec3 light = mix(u_color, vec3(1.0, 0.96, 0.85), 0.55) * spark * 1.5;
  float solid = spark * 0.5;
  float flash = exp(-r * r * 14.0) * max(0.0, 1.0 - u_time * (u_kind > 1.5 ? 7.0 : 4.5));
  light += vec3(1.0, 0.93, 0.8) * flash;
  solid += flash;
  if (u_kind < 1.5) {
    // A ball of fire with a ragged edge, white at first and smoke in the end.
    float turn = angle * 6.28318;
    float ragged = sin(turn * 5.0 + u_seed) * 0.09 + sin(turn * 9.0 - u_seed * 2.0 + u_time * 5.0) * 0.06;
    float size = 0.12 + 0.3 * grown;
    float heat = 1.0 - smoothstep(size * 0.25, size, r * (1.0 + ragged));
    float fire = heat * left * left;
    vec3 flame = mix(u_color, vec3(1.0, 0.86, 0.5), clamp(heat * 1.4 - u_time * 1.6, 0.0, 1.0));
    flame = mix(flame, vec3(0.16, 0.12, 0.11), smoothstep(0.35, 0.9, u_time));
    light = light * (1.0 - fire * 0.4) + flame * fire;
    solid = max(solid, fire);
    float ring = exp(-pow((r - 0.88 * grown) * 26.0, 2.0)) * left * left * 0.75 * edge;
    light += mix(u_color, vec3(1.0), 0.3) * ring;
    solid += ring * 0.6;
  }
  o = vec4(light, clamp(solid, 0.0, 1.0));
}`,
  ],
  // Whatever else people throw, as a picture.
  ammo: [
    `${COMMON}
uniform float u_radius;
uniform float u_turn;
uniform vec2 u_offset;
uniform vec2 u_picture; // which one, of how many
layout(location = 0) in vec4 a_point;
out vec2 v_uv;
void main() {
  vec3 p = u_rot * a_point.xyz;
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  v_uv = vec2((u_picture.x + corner.x) / u_picture.y, corner.y);
  vec2 at = corner * 2.0 - 1.0;
  float c = cos(u_turn);
  float s = sin(u_turn);
  bool hidden = p.z < 0.0 && length(p.xy) < 1.0;
  gl_Position = hidden ? vec4(2.0, 2.0, 0.0, 1.0) : toClip(toScreen(p) + u_offset + mat2(c, s, -s, c) * at * u_radius);
}`,
    `#version 300 es
precision mediump float;
uniform sampler2D u_pictures;
uniform float u_alpha;
in vec2 v_uv;
out vec4 o;
void main() {
  vec4 color = texture(u_pictures, v_uv);
  float a = color.a * u_alpha;
  o = vec4(color.rgb * a, a);
}`,
  ],
} as const;

type ProgramName = keyof typeof SHADERS;

interface Program {
  handle: WebGLProgram;
  uniform: (name: string) => WebGLUniformLocation | null;
}

function buildProgram(
  gl: WebGL2RenderingContext,
  [vertex, fragment]: readonly [string, string],
): Program {
  const handle = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("WebGL is unavailable");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
  }
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(handle) ?? "Shader link failed");
  }
  const locations = new Map<string, WebGLUniformLocation | null>();
  return {
    handle,
    uniform: (name) => {
      const known = locations.get(name);
      if (known !== undefined) return known;
      const location = gl.getUniformLocation(handle, name);
      locations.set(name, location);
      return location;
    },
  };
}

interface Strike {
  code: string;
  from: Vec3;
  to: Vec3;
  target: readonly [number, number];
  color: string;
  /** The visitor's own, drawn bolder than everybody else's. */
  isFollowed: boolean;
  /** Which picture flies, -1 for fire. */
  picture: number;
  start: number;
  hasLanded: boolean;
}

type PulseSource = Pick<Strike, "code" | "target" | "color" | "isFollowed" | "picture">;

interface Pulse {
  /** Position and country slot, as the dot shader reads them. */
  point: Float32Array;
  color: Rgb;
  size: number;
  start: number;
  kind: "explosion" | "firework";
  /** What was thrown, in pieces all over the place. */
  picture?: number;
  seed: number;
  /** Decoration: not worth all the frames a second. */
  isAmbient?: boolean;
  /** From its place on the globe, on the screen. */
  offset: readonly [number, number];
}

interface Gpu {
  programs: Record<ProgramName, Program>;
  empty: WebGLVertexArrayObject;
  land: WebGLVertexArrayObject;
  borders: WebGLVertexArrayObject;
  lines: WebGLVertexArrayObject;
  lineBuffer: WebGLBuffer;
  dots: WebGLVertexArrayObject;
  /** Taken in turns: writing to one the last frame still reads makes phones wait. */
  colors: WebGLTexture[];
  /** Made when the first picture flies. */
  ammo: WebGLTexture | null;
}

/**
 * Every border as two triangles in one big piece. Thousands of tiny instances
 * look simpler but took most of each frame on a computer with a weak chip.
 * The corner's place in its stroke is its index, so four in a row belong together.
 */
function toStrokes(edges: Float32Array) {
  const count = edges.length / 6;
  const corners = new Float32Array(count * 24);
  const indices = new Uint32Array(count * 6);
  for (let i = 0; i < count; i += 1) {
    const edge = edges.subarray(i * 6, i * 6 + 6);
    for (let corner = 0; corner < 4; corner += 1) corners.set(edge, (i * 4 + corner) * 6);
    const first = i * 4;
    indices.set([first, first + 1, first + 2, first + 2, first + 1, first + 3], i * 6);
  }
  return { corners, indices };
}

/** The last moves of a flick: two at least, however rarely a slow phone reports. */
function endOf<T extends { time: number }>(trail: readonly T[], now: number): T[] {
  const last = trail.at(-1);
  if (!last || now - last.time > REST_MS) return [];
  // Two fingers report at the same moment, which says nothing about speed.
  const before = trail.findLast(({ time }) => last.time - time >= 8);
  if (!before) return [];
  const from = Math.min(before.time, last.time - FLICK_MS);
  return trail.filter(({ time }) => time >= from);
}

/** Where a missile is, as the arc shader bends its way. */
function flightPoint(from: Vec3, to: Vec3, t: number): Vec3 {
  const dot = from[0] * to[0] + from[1] * to[1] + from[2] * to[2];
  const angle = Math.max(Math.acos(clamp(dot, -1, 1)), 0.001);
  const a = Math.sin((1 - t) * angle) / Math.sin(angle);
  const b = Math.sin(t * angle) / Math.sin(angle);
  const p: Vec3 = [
    a * from[0] + b * to[0], a * from[1] + b * to[1], a * from[2] + b * to[2],
  ];
  const height =
    (1 + Math.sin(t * Math.PI) * Math.min(0.32, angle * 0.24)) / Math.hypot(...p);
  return [p[0] * height, p[1] * height, p[2] * height];
}

// --------------------------------------------------------------------- globe --

/** How many small ones fly off when a picture lands. */
const AMMO_PIECES = 7;
/** New colours that come along with a new theme are part of it. */
const THEME_SNAP_MS = 60;
/** An idle turn is so slow that half the frames look the same. */
const CALM_FRAME_MS = 28;
/** Left alone this long, a globe draws even less, so it never warms up a phone. */
const RESTING_AFTER_MS = 20_000;
const RESTING_FRAME_MS = 45;
/** On a big screen half the frames look like stutter, so that waits for much longer. */
const DESKTOP_RESTING_AFTER_MS = 180_000;
/** After the screen's own beat: a timer that is a little off still makes that frame. */
const BEAT_OFFSET_MS = 4;
/** Moves further apart than this are a finger that rested, not a slow phone. */
const FINGER_REST_MS = 60;
const CROWN_FLIGHT_MS = 1_500;
interface Tones extends Record<"space" | "ocean" | "oceanEdge" | "glow" | "border", Rgb> {
  /** Glow strength, shade and night. */
  levels: [number, number, number];
}

function tonesOf(palette: Palette): Tones {
  return {
    space: hexToRgb(palette.space),
    ocean: hexToRgb(palette.ocean),
    oceanEdge: hexToRgb(palette.oceanEdge),
    glow: hexToRgb(palette.glow),
    border: hexToRgb(palette.border),
    levels: [palette.glowStrength, palette.shade, palette.night],
  };
}

function mixTones(from: Tones, to: Tones, amount: number): Tones {
  const mix = <T extends number[]>(a: T, b: T) =>
    a.map((value, i) => value + ((b[i] ?? 0) - value) * amount) as T;
  return {
    space: mix(from.space, to.space),
    ocean: mix(from.ocean, to.ocean),
    oceanEdge: mix(from.oceanEdge, to.oceanEdge),
    glow: mix(from.glow, to.glow),
    border: mix(from.border, to.border),
    levels: mix(from.levels, to.levels),
  };
}

export class Globe {
  private readonly gl: WebGL2RenderingContext;
  private gpu: Gpu | null = null;
  private ammo: { pixels: Uint8Array; count: number } | null = null;
  private mesh: GlobeMesh | null = null;
  private slotByCode = new Map<string, number>();

  private width = 1;
  private height = 1;
  private screenRatio: number;
  private readonly isPhone: boolean;
  private pixelRatio = 1;
  private maxPixelRatio: number = PIXEL_RATIOS[0];
  private isSharpnessSettled = false;
  /** Waits for the camera to rest: a new canvas takes a moment. */
  private nextPixelRatio: number | null = null;
  private slowFrames = 0;
  private cappedFrames = 0;
  private lateFrames = 0;
  private padding: GlobePadding = { top: 0, right: 0, bottom: 0, left: 0 };

  private lon = new Spring(HOME.lon - 40);
  private lat = new Spring(HOME.lat);
  private zoom = new Spring(Math.log(0.9)); // logarithmic, so zooming feels even
  private centerX = new Spring(0);
  private centerY = new Spring(0);
  private response = 0.55;

  private rotation = new Float32Array(9);
  private isSpinning = true;
  private isPaused = false;
  private isGliding = false;
  private glideLon = 0;
  private glideLat = 0;
  private glideSeconds = GLIDE_SECONDS;
  private glideLatSeconds = GLIDE_SECONDS;
  /** Zooming on after a pinch: how fast, and around which point. */
  private zoomGlide = { speed: 0, x: 0, y: 0 };
  /** What the wheel asked for and the globe has not done yet. */
  private wheel = { left: 0, x: 0, y: 0 };

  private palette: Palette = PALETTES.dark;
  private heat: Readonly<Record<string, string>> = {};
  private selected: string | null = null;
  private hovered: string | null = null;
  private colorNow = new Float32Array(COLOR_SLOTS * 3);
  private colorTarget = new Float32Array(COLOR_SLOTS * 3);
  private colorBytes = new Uint8Array(COLOR_SLOTS * 4).fill(255);
  private isColoring = false;
  /** Country slot and when it was hit. */
  private flashes = new Map<number, number>();
  private tones: Tones = tonesOf(PALETTES.dark);
  /** Colours on their way to another theme. */
  private fade: { from: Tones; to: Tones; start: number; ms: number } | null = null;
  private snapUntil = 0;
  /** Only the idle turn is moving. */
  private isCalm = false;
  /** Since when it has been calm. */
  private calmSince = 0;

  private pulses: Pulse[] = [];
  private strikes: Strike[] = [];
  private maxStrikes = MAX_STRIKES;
  private shakeStart = -SHAKE_MS;
  /** Countries under heavy attack. */
  private crown: Vec3 | null = null;
  /** Where it was before, also while two shared the lead. */
  private lastCrown: Vec3 | null = null;
  private crownLeftAt = -Infinity;
  private hidden = 0;
  private fires: Array<{ point: Float32Array; size: number; seed: number }> = [];
  /** Fireworks over the country that won. */
  private party: { point: Float32Array; endsAt: number; nextAt: number } | null = null;
  /** Countries that are in the new year, and when the next rocket goes up. */
  private revellers: Float32Array[] = [];
  private nextRocketAt = 0;
  /** Nobody has touched the globe since the party began. */
  private isPartyUntouched = false;
  private arrivalEndsAt = 0;

  private pointers = new Map<number, { x: number; y: number }>();
  private grab: Vec3 | null = null;
  private pinchDistance = 0;
  private downAt = { x: 0, y: 0, time: 0 };
  private isTap = false;
  private isDragging = false;
  private hasPinched = false;
  private pinchEndedAt = 0;
  private tapCode: string | null = null;
  private lastTap = { x: 0, y: 0, time: 0 };
  /** Where the finger was lately, on the screen. */
  private trail: Array<{ time: number; x: number; y: number }> = [];
  private zoomTrail: Array<{ time: number; zoomed: number; x: number; y: number }> = [];

  /** Where each finger was reported, still to be followed. */
  private fingers = new Map<number, GlobeInput[]>();
  /** From the clock of the reports to the one here. */
  private fingerLag = 0;
  private fingerStep = FRAME_MS;

  /** When the screen shows a frame, or null while nobody has told. */
  private screenBeat: number | null = null;
  /** The next frame, or 0 while nothing moves. */
  private frame = 0;
  private nextFrameAt = 0;
  private lastTime = 0;
  private readonly reducedMotion: boolean;
  private readonly isSelfPaced: boolean;
  private readonly pixelRatios: readonly number[];
  /** Reached once the graphics chip has finished the last frame. */
  private fence: WebGLSync | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement | OffscreenCanvas,
    private readonly handlers: GlobeHandlers,
    { width, height, pixelRatio, isPhone, isStill, isSelfPaced, sharpness }: GlobeSetup,
  ) {
    // Fine pixels need no smoothing on top, and it is what a laptop's chip
    // struggles with most: every coast has a smooth line on it.
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      // Smooth edges cost the most on the chips that can spare the least.
      antialias: !isPhone && pixelRatio < 1.5 && (sharpness ?? 1) >= 1,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error("WebGL is unavailable");
    this.gl = gl;
    this.screenRatio = pixelRatio;
    this.isPhone = isPhone;
    this.isSelfPaced = isSelfPaced;
    this.pixelRatios = isPhone ? PIXEL_RATIOS : COMPUTER_PIXEL_RATIOS;
    this.reducedMotion = isStill;
    if (isStill) this.isSpinning = false;
    // Three times the pixels of a small screen cost a phone its smoothness.
    if (isPhone) {
      this.maxPixelRatio = PIXEL_RATIOS[1];
      this.maxStrikes = MAX_STRIKES / 2;
    }
    if (sharpness) this.maxPixelRatio = Math.min(this.maxPixelRatio, sharpness);

    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.gpu = null;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.upload();
      this.uploadColors();
      this.wake();
    });
    this.setSize(width, height, pixelRatio);
  }

  load(buffer: ArrayBuffer) {
    this.mesh = decodeMesh(buffer);
    this.mesh.countries.forEach(({ code }, slot) => this.slotByCode.set(code, slot));
    this.upload();
    this.refreshColors(true);
    this.lon.target = HOME.lon;
    this.zoom.target = 0;
    this.arrive();
    this.handlers.onReady();
    this.wake();
  }

  /** In from far away, turning as it comes. */
  arrive() {
    if (this.reducedMotion || !this.mesh) return;
    this.response = ARRIVAL_RESPONSE;
    this.zoom.set(Math.log(ARRIVAL_ZOOM));
    this.zoom.target = 0;
    this.lon.value = this.lon.target - ARRIVAL_TURN;
    this.arrivalEndsAt = performance.now() + ARRIVAL_MS;
    this.wake();
  }

  destroy() {
    this.isPaused = true;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.frame);
  }

  // -- public controls

  setTheme(theme: GlobeTheme, fadeMs = 0) {
    const next = PALETTES[theme];
    if (next === this.palette) return;
    this.palette = next;
    if (fadeMs > 0 && this.gpu && this.mesh && !this.isPaused) {
      this.fade = { from: this.tones, to: tonesOf(next), start: 0, ms: fadeMs };
      this.refreshColors(false);
      return;
    }
    this.fade = null;
    this.tones = tonesOf(next);
    this.snapUntil = performance.now() + THEME_SNAP_MS;
    this.refreshColors(true);
    // At once, also while covered: the page is about to be pictured.
    this.draw(performance.now());
  }

  setHeat(heat: Readonly<Record<string, string>>) {
    this.heat = heat;
    const isSnap = performance.now() < this.snapUntil;
    this.refreshColors(isSnap);
    if (isSnap) this.draw(performance.now());
  }

  setPadding(padding: GlobePadding) {
    this.padding = padding;
    this.placeCenter();
    if (this.mesh) {
      // One spring carries the whole change of size. Two of them, each at its own
      // pace, made the globe shrink before it grew.
      const base = this.baseRadius();
      this.zoom.value += Math.log(this.baseRadiusNow / base);
      this.baseRadiusNow = base;
    }
    this.wake();
  }

  /** Stops drawing while a page covers the globe, and leaves the phone to it. */
  setPaused(paused: boolean) {
    this.isPaused = paused;
    if (!paused) this.wake();
  }

  select(code: string | null) {
    if (this.selected === code) return;
    this.selected = code;
    this.refreshColors(false);
    this.wake();
  }

  flyToCountry(
    code: string,
    fallback: readonly [number, number],
    isNext: boolean,
  ) {
    const shape = this.mesh?.countries[this.slotByCode.get(code) ?? -1];
    let zoom = 2.6;
    if (shape) {
      const spanLon =
        Math.min(120, shape.east - shape.west) *
        Math.cos(((shape.north + shape.south) / 2) * RAD);
      const span = Math.max(3, spanLon, shape.north - shape.south);
      const visible = Math.min(
        this.width - this.padding.left - this.padding.right,
        this.height - this.padding.top - this.padding.bottom,
      );
      zoom =
        (visible * 0.55) / (2 * this.baseRadius() * Math.sin((span / 2) * RAD));
    }
    zoom = clamp(zoom, 1.35, 4.5);
    // From one country to the next the distance stays, as long as it suits both:
    // in and out again for every neighbour would feel restless.
    if (isNext) zoom = clamp(Math.exp(this.zoom.value), zoom * 0.55, zoom * 1.15);
    this.flyTo(fallback[0], fallback[1], zoom, 0.5);
  }

  goHome(longitude: number | null) {
    this.flyTo(longitude ?? this.lon.value, HOME.lat, 1, 0.5);
    this.isSpinning = !this.reducedMotion;
  }

  zoomBy(factor: number) {
    this.settle();
    this.response = 0.3;
    this.zoom.target = clamp(
      this.zoom.target + Math.log(factor),
      Math.log(MIN_ZOOM),
      Math.log(MAX_ZOOM),
    );
    this.wake();
  }

  private pulse({ code, target, color, isFollowed, picture }: PulseSource) {
    const slot = this.slotByCode.get(code);
    if (slot !== undefined) {
      this.flashes.set(slot, performance.now());
      this.isColoring = true;
    }
    this.pulses.push({
      point: Float32Array.of(
        ...toVec3(target[0], target[1]),
        slot ?? 0,
      ),
      color: hexToRgb(color),
      size: this.reducedMotion ? (isFollowed ? 90 : 34) : isFollowed ? 118 : 48,
      start: performance.now(),
      kind: "explosion",
      picture,
      seed: Math.random() * 10,
      offset: [0, 0],
    });
    if (isFollowed && !this.reducedMotion) this.shakeStart = performance.now();
  }

  /**
   * Sets beaten countries alight: longitude, latitude, and how badly from 0 to
   * 1. Whoever leads wears the crown.
   */
  setFires(
    fires: ReadonlyArray<readonly [number, number, number]>,
    leader: readonly [number, number] | null,
  ) {
    if (this.reducedMotion) return;
    const crown = leader && toVec3(leader[0], leader[1]);
    if (crown) {
      const last = this.crown ?? this.lastCrown;
      const isElsewhere = last?.some((part, i) => Math.abs(part - (crown[i] ?? 0)) > 0.001);
      if (last && isElsewhere) {
        this.lastCrown = last;
        this.crownLeftAt = performance.now();
      } else {
        this.lastCrown ??= crown;
      }
    } else if (this.crown) {
      this.lastCrown = this.crown;
    }
    this.crown = crown;
    this.fires = fires.map(([lon, lat, heat]) => ({
      point: Float32Array.of(...toVec3(lon, lat), 0),
      size: 15 + heat * 13,
      seed: Math.abs(lon * 7.3 + lat * 3.1) % 10,
    }));
    this.wake();
  }

  /** Now and then a small firework over one of these. */
  setRevellers(places: ReadonlyArray<readonly [number, number]>) {
    if (this.reducedMotion) return;
    this.revellers = places.map(([lon, lat]) => Float32Array.of(...toVec3(lon, lat), 0));
    this.wake();
  }

  private stepRevellers(now: number) {
    const { revellers, rotation } = this;
    if (revellers.length === 0 || now < this.nextRocketAt) return;
    this.nextRocketAt = now + 700 + Math.random() * 1_100;
    // On the near side, where somebody can see it.
    const isNear = ([x = 0, y = 0, z = 0]: Float32Array) =>
      (rotation[2] ?? 0) * x + (rotation[5] ?? 0) * y + (rotation[8] ?? 0) * z > 0.25;
    const near = revellers.filter(isNear);
    const point = near[Math.floor(Math.random() * near.length)];
    if (!point) return;
    this.pulses.push({
      point,
      color: hexToRgb(
        PARTY_COLORS[Math.floor(Math.random() * PARTY_COLORS.length)] ?? PARTY_COLORS[0],
      ),
      size: 26 + Math.random() * 18,
      start: now,
      kind: "firework",
      isAmbient: true,
      seed: Math.random() * 10,
      offset: [(Math.random() - 0.5) * 16, -14 - Math.random() * 12],
    });
  }

  /** Turns to the country that won and lights fireworks over it. */
  celebrate(code: string, at: readonly [number, number]) {
    this.flyToCountry(code, at, false);
    this.isPartyUntouched = true;
    if (this.reducedMotion) return;
    const now = performance.now();
    this.party = {
      point: Float32Array.of(...toVec3(at[0], at[1]), 0),
      endsAt: now + PARTY_MS,
      nextAt: now + 450,
    };
    this.wake();
  }

  /** Back to the whole planet, unless somebody took hold of it meanwhile. */
  endCelebration(longitude: number | null) {
    this.party = null;
    if (this.isPartyUntouched) this.goHome(longitude);
    this.isPartyUntouched = false;
  }

  private stepParty(now: number) {
    const { party } = this;
    if (!party || now < party.nextAt) return;
    if (now > party.endsAt) {
      this.party = null;
      return;
    }
    party.nextAt = now + 170 + Math.random() * 260;
    const reach = this.baseRadius() * 0.75;
    this.pulses.push({
      point: party.point,
      color: hexToRgb(
        PARTY_COLORS[Math.floor(Math.random() * PARTY_COLORS.length)] ?? PARTY_COLORS[0],
      ),
      size: 55 + Math.random() * 45,
      start: now,
      kind: "firework",
      seed: Math.random() * 10,
      offset: [(Math.random() * 2 - 1) * reach, (Math.random() * 1.7 - 1.1) * reach],
    });
  }

  /** The pictures people throw, side by side. */
  setAmmo(pixels: Uint8Array, count: number) {
    this.ammo = { pixels, count };
    if (this.gpu) this.gpu.ammo = null;
  }

  /** Sends an attack from one country to another; it lands with a pulse. */
  strike(
    from: readonly [number, number],
    to: readonly [number, number],
    code: string,
    color: string,
    isFollowed: boolean,
    picture: number,
  ) {
    if (this.reducedMotion) {
      this.pulse({ code, target: to, color, isFollowed, picture });
      this.wake();
      return;
    }
    const start = toVec3(from[0], from[1]);
    const end = toVec3(to[0], to[1]);
    this.strikes = [
      ...this.strikes.slice(
        1 - (this.maxPixelRatio < 2 ? MAX_STRIKES / 2 : this.maxStrikes),
      ),
      {
        code,
        from: start,
        to: end,
        target: to,
        color,
        isFollowed,
        picture,
        start: performance.now(),
        hasLanded: false,
      },
    ];
    if (isFollowed) {
      // Closer for neighbours, further out for the other side of the world.
      const dot = start[0] * end[0] + start[1] * end[1] + start[2] * end[2];
      const angle = Math.acos(clamp(dot, -1, 1));
      const gap = ((to[0] - from[0] + 540) % 360) - 180;
      this.flyTo(
        from[0] + gap * 0.6,
        from[1] + (to[1] - from[1]) * 0.6,
        clamp(1.2 / Math.max(angle, 0.1), 1, 2.2),
        0.45,
      );
    }
    this.wake();
  }

  // -- camera

  private baseRadius() {
    const width = this.width - this.padding.left - this.padding.right;
    const height = this.height - this.padding.top - this.padding.bottom;
    return Math.max(90, Math.min(width * 0.46, height * 0.47));
  }

  private radius() {
    return this.baseRadiusNow * Math.exp(this.zoom.value);
  }

  private baseRadiusNow = 100;

  private placeCenter() {
    const { left, right, top, bottom } = this.padding;
    this.centerX.target = left + (this.width - left - right) / 2;
    this.centerY.target = top + (this.height - top - bottom) / 2;
  }

  private flyTo(lon: number, lat: number, zoom: number, response: number) {
    this.settle();
    this.isSpinning = false;
    // Take the short way around the planet.
    this.lon.target = this.lon.value + wrapLon(lon - this.lon.value);
    this.lat.target = lat;
    this.zoom.target = Math.log(zoom);
    // A longer way takes a little longer, or it would be a jump of a few frames.
    const way = Math.hypot(
      (this.lon.target - this.lon.value) * Math.cos(lat * RAD),
      lat - this.lat.value,
    );
    this.response = response + Math.min(0.35, way / 200);
    if (performance.now() < this.arrivalEndsAt) {
      this.response = Math.max(this.response, ARRIVAL_RESPONSE);
    }
    if (this.reducedMotion) {
      this.lon.set(this.lon.target);
      this.lat.set(this.lat.target);
      this.zoom.set(this.zoom.target);
    }
    this.wake();
  }

  /** Drop any fling or spin, keeping the camera where it is. */
  private settle() {
    this.isGliding = false;
    this.zoomGlide.speed = 0;
    this.wheel.left = 0;
    this.lon.set(this.lon.value);
    this.lat.set(this.lat.value);
  }

  /** Screen point → unit vector in view space, or null off the globe. */
  private toView(x: number, y: number): Vec3 | null {
    const radius = this.radius();
    const vx = (x - this.centerX.value) / radius;
    const vy = (this.centerY.value - y) / radius;
    const rest = 1 - vx * vx - vy * vy;
    return rest < 0 ? null : [vx, vy, Math.sqrt(rest)];
  }

  /** View space → globe space, undoing the camera tilt and turn. */
  private toGlobe([vx, vy, vz]: Vec3): Vec3 {
    const lat = this.lat.value * RAD;
    const lon = this.lon.value * RAD;
    const y = vy * Math.cos(lat) + vz * Math.sin(lat);
    const z = vz * Math.cos(lat) - vy * Math.sin(lat);
    return [
      vx * Math.cos(lon) + z * Math.sin(lon),
      y,
      z * Math.cos(lon) - vx * Math.sin(lon),
    ];
  }

  /** Turns the globe so the grabbed place stays under the finger. */
  private dragTo(x: number, y: number, dx: number, dy: number) {
    const view = this.toView(x, y);
    const nearCenter = view !== null && view[2] > HOLD_DEPTH;
    if (this.grab && view && nearCenter) {
      const [gx, gy, gz] = this.grab;
      const flat = Math.hypot(gx, gz);
      if (flat > 0.5 && Math.abs(view[0]) < flat * 0.98) {
        const turn = Math.asin(view[0] / flat);
        const lat =
          Math.atan2(gy, flat * Math.cos(turn)) - Math.atan2(view[1], view[2]);
        if (Math.abs(lat) < MAX_LAT * RAD) {
          const lon = Math.atan2(gx, gz) - turn;
          this.lon.set(this.lon.value + wrapLon(lon / RAD - this.lon.value));
          this.lat.set(lat / RAD);
          return;
        }
      }
    }
    // Near the rim the exact solution races; follow the finger evenly instead.
    const perPixel = 1 / RAD / this.radius();
    const cosLat = Math.max(0.5, Math.cos(this.lat.value * RAD));
    this.lon.set(this.lon.value - (dx * perPixel) / cosLat);
    this.lat.set(clamp(this.lat.value + dy * perPixel, -MAX_LAT, MAX_LAT));
    this.grab = view && view[2] > HOLD_DEPTH ? this.toGlobe(view) : null;
  }

  private zoomAt(x: number, y: number, logDelta: number) {
    const before = this.toView(x, y);
    const anchor = before && before[2] > 0.3 ? this.toGlobe(before) : null;
    this.zoom.set(
      clamp(this.zoom.value + logDelta, Math.log(MIN_ZOOM), Math.log(MAX_ZOOM)),
    );
    if (!anchor) return;
    const held = this.grab;
    this.grab = anchor;
    this.dragTo(x, y, 0, 0);
    this.grab = held;
  }

  /** A pinch runs out softly instead of stopping dead. */
  private glideZoom(now: number) {
    const recent = endOf(this.zoomTrail, now);
    this.zoomTrail = [];
    const first = recent[0];
    const last = recent.at(-1);
    if (!first || !last || last.time - first.time < 8 || this.reducedMotion) return;
    // The first step happened before its own time stamp.
    const later = recent.filter(({ time }) => time > first.time);
    const zoomed = later.reduce((sum, step) => sum + step.zoomed, 0);
    const speed = (zoomed / (last.time - first.time)) * 1_000;
    this.zoomGlide = { speed: clamp(speed, -2.5, 2.5), x: last.x, y: last.y };
    this.wake();
  }

  // -- input

  input(event: GlobeInput) {
    if (event.type === "pointerdown") this.press(event);
    else if (event.type === "pointermove" && this.fingers.has(event.pointerId)) this.report(event);
    else if (event.type === "pointermove") this.move(event);
    else if (event.type === "pointerleave") this.setHover(null, 0, 0);
    else if (event.type === "wheel") this.scroll(event);
    else this.release(event);
  }

  /** A finger moved. The globe follows with the next frames. */
  private report(event: GlobeInput) {
    const reports = this.fingers.get(event.pointerId);
    const last = reports?.at(-1);
    if (!reports || !last) return;
    const step = event.timeStamp - last.timeStamp;
    if (step > 0 && step < FINGER_REST_MS) this.fingerStep += (step - this.fingerStep) * 0.2;
    // It rested: the way to here only began a moment ago.
    else reports[reports.length - 1] = { ...last, timeStamp: event.timeStamp - this.fingerStep };
    const lag = performance.now() - event.timeStamp;
    this.fingerLag = lag < this.fingerLag ? lag : this.fingerLag + (lag - this.fingerLag) * 0.05;
    reports.push(event);
    this.trail.push({ time: event.timeStamp, x: event.clientX, y: event.clientY });
    if (this.trail.length > 8) this.trail.shift();
    this.wake();
  }

  /**
   * A phone reports a finger at its own pace, in Low Power Mode only 30 times a
   * second. Followed as it comes, the globe would jump along at that pace. So it
   * stays one report behind and takes every place in between.
   */
  private followFingers(now: number): boolean {
    const time = now - this.fingerLag - this.fingerStep;
    let isMoving = false;
    for (const reports of this.fingers.values()) {
      while (reports[1] && reports[1].timeStamp <= time) {
        reports.shift();
        isMoving = true;
      }
      const [from, to] = reports;
      if (!from || (!to && !isMoving)) continue;
      isMoving = true;
      const part = to
        ? clamp((time - from.timeStamp) / (to.timeStamp - from.timeStamp), 0, 1)
        : 0;
      this.move({
        ...from,
        timeStamp: time,
        clientX: from.clientX + ((to ?? from).clientX - from.clientX) * part,
        clientY: from.clientY + ((to ?? from).clientY - from.clientY) * part,
      });
    }
    return isMoving;
  }

  private press(event: GlobeInput) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const point = { x: event.clientX, y: event.clientY };
    // The first finger down: one that got lost on the way (an app's own swipe)
    // would turn this drag into a wild pinch.
    if (event.isPrimary) {
      this.pointers.clear();
      this.fingers.clear();
      this.fingerLag = performance.now() - event.timeStamp;
    }
    // A mouse as well: its reports and the frames never quite fall together.
    if (event.pointerType !== "pen") this.fingers.set(event.pointerId, [{ ...event }]);
    this.isPartyUntouched = false;
    this.pointers.set(event.pointerId, point);
    // Catching a fast spin over land only stops it; on a slow one it is a tap.
    const wasMoving =
      this.isGliding &&
      Math.hypot(this.glideLon, this.glideLat) >
        CATCH_SPEED / Math.exp(Math.max(0, this.zoom.value));
    this.settle();
    this.zoom.set(this.zoom.value);
    this.isSpinning = false;
    this.trail = [];
    this.setHover(null, 0, 0);
    if (this.pointers.size === 1) {
      this.downAt = { ...point, time: event.timeStamp };
      this.isDragging = false;
      this.hasPinched = false;
      // Chosen now, as seen: the globe may still be on its way somewhere.
      this.tapCode =
        event.pointerType === "mouse"
          ? this.pick(point.x, point.y, 6)
          : this.pickNear(point.x, point.y);
      // The sea is always the way back to the menu, even while it flies past.
      this.isTap = !wasMoving || this.tapCode === null;
      this.regrab();
    } else {
      this.isTap = false;
      this.isDragging = true;
      this.hasPinched = true;
      this.startPinch();
      this.handlers.onExplore();
    }
    this.wake();
  }

  private move(event: GlobeInput) {
    const point = { x: event.clientX, y: event.clientY };
    const previous = this.pointers.get(event.pointerId);
    if (!previous) {
      if (event.pointerType === "mouse") {
        this.setHover(this.pick(point.x, point.y), point.x, point.y);
      }
      return;
    }
    const isMouse = event.pointerType === "mouse";
    const moved = Math.hypot(point.x - this.downAt.x, point.y - this.downAt.y);
    if (this.isTap && moved >= (isMouse ? TAP_SLOP_PX : TOUCH_SLOP_PX)) {
      this.isTap = false;
      this.handlers.onExplore();
    }
    if (!this.isDragging && moved < (isMouse ? TAP_SLOP_PX : TOUCH_START_PX)) {
      return;
    }
    this.pointers.set(event.pointerId, point);
    const isLeaving =
      this.hasPinched &&
      this.pointers.size === 1 &&
      event.timeStamp - this.pinchEndedAt < AFTER_PINCH_MS;
    if (!this.isDragging || isLeaving) {
      // The drag starts here, so the globe doesn't jump to catch up.
      this.isDragging = true;
      this.regrab();
      return;
    }

    if (this.pointers.size === 1) {
      this.zoomGlide.speed = 0;
      this.dragTo(
        point.x,
        point.y,
        point.x - previous.x,
        point.y - previous.y,
      );
    } else {
      const { x, y, distance } = this.pinchState();
      if (this.pinchDistance > 0 && distance > 0) {
        const zoomed = Math.log(distance / this.pinchDistance);
        this.zoomAt(x, y, zoomed);
        this.zoomTrail.push({ time: event.timeStamp, zoomed, x, y });
        if (this.zoomTrail.length > 16) this.zoomTrail.shift();
      }
      this.pinchDistance = distance;
      this.dragTo(
        x,
        y,
        (point.x - previous.x) / 2,
        (point.y - previous.y) / 2,
      );
    }
    if (!this.fingers.has(event.pointerId)) {
      this.trail.push({ time: event.timeStamp, x: point.x, y: point.y });
      if (this.trail.length > 8) this.trail.shift();
    }
    this.wake();
  }

  private release(event: GlobeInput) {
    const latest = this.fingers.get(event.pointerId)?.at(-1);
    // Whether it was a tap is up to all it did, also what was not followed yet.
    if (latest && (this.isTap || !this.isDragging)) this.move(latest);
    this.fingers.delete(event.pointerId);
    if (!this.pointers.delete(event.pointerId)) return;
    if (this.pointers.size > 0) {
      this.trail = [];
      this.pinchEndedAt = event.timeStamp;
      this.glideZoom(event.timeStamp);
      this.regrab();
      return;
    }
    this.grab = null;
    if (event.type === "pointercancel") return;
    if (this.isTap) {
      // A flick can be over before a single move is reported. No tap, then.
      const { clientX: x, clientY: y } = event;
      if (Math.hypot(x - this.downAt.x, y - this.downAt.y) >= TOUCH_SLOP_PX) return;
      // Nudging the globe slowly is no tap either: it would fly off to a country.
      if (this.isDragging && event.timeStamp - this.downAt.time > SLOW_TAP_MS) return;
      this.handleTap(event);
      return;
    }
    if (this.hasPinched) return;
    if (!this.isDragging) {
      this.handlers.onCatch();
      return;
    }
    const recent = endOf(this.trail, event.timeStamp);
    const first = recent[0];
    const last = recent.at(-1);
    if (!first || !last || last.time - first.time < 8 || this.reducedMotion) {
      return;
    }
    // The way the finger went on the screen, not the way the globe turned under
    // it: near the rim that tips it over, and it would run off to a pole.
    const seconds = (last.time - first.time) / 1_000;
    const vx = (last.x - first.x) / seconds;
    const vy = (last.y - first.y) / seconds;
    const speed = Math.hypot(vx, vy);
    const slower = Math.min(1, MAX_FLICK_PX_PER_S / Math.max(1, speed));
    const radius = this.radius();
    const perPixel = slower / RAD / radius;
    this.glideLon =
      (-vx * perPixel) / Math.max(0.5, Math.cos(this.lat.value * RAD));
    this.glideLat = vy * perPixel;
    const reach = Math.min(GLIDE_REACH_PX, radius * GLIDE_REACH_RADII);
    this.glideSeconds =
      GLIDE_SECONDS / (1 + (speed * slower * GLIDE_SECONDS) / reach);
    // Up and down it comes to rest before a pole; a finger can still go there.
    const room = Math.max(
      GLIDE_MIN_ROOM,
      GLIDE_MAX_LAT - this.lat.value * Math.sign(this.glideLat),
    );
    this.glideLatSeconds = Math.min(
      this.glideSeconds,
      room / Math.max(1, Math.abs(this.glideLat)),
    );
    this.isGliding = true;
    this.wake();
  }

  private scroll(event: GlobeInput) {
    const { clientX: x, clientY: y } = event;
    const lines = event.deltaMode === 1 ? 16 : 1;
    const speed = event.ctrlKey ? 0.011 : 0.0022;
    const { left } = this.wheel;
    this.settle();
    this.isSpinning = false;
    const asked = clamp(-event.deltaY * lines * speed, -0.35, 0.35);
    if (this.reducedMotion) this.zoomAt(x, y, asked);
    // Turned the other way, it answers at once.
    else {
      const kept = left * asked > 0 ? left : 0;
      this.wheel = { left: clamp(kept + asked, -MAX_WHEEL, MAX_WHEEL), x, y };
    }
    this.setHover(null, 0, 0);
    this.wake();
  }

  private regrab() {
    const [point] = this.pointers.values();
    const view = point ? this.toView(point.x, point.y) : null;
    this.grab = view && view[2] > HOLD_DEPTH ? this.toGlobe(view) : null;
  }

  private pinchState() {
    const [a, b] = [...this.pointers.values()];
    if (!a || !b) return { x: 0, y: 0, distance: 0 };
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  }

  private startPinch() {
    const { x, y, distance } = this.pinchState();
    this.pinchDistance = distance;
    const view = this.toView(x, y);
    this.grab = view && view[2] > HOLD_DEPTH ? this.toGlobe(view) : null;
  }

  private handleTap(event: GlobeInput) {
    const { x, y } = { x: event.clientX, y: event.clientY };
    const isDouble =
      event.timeStamp - this.lastTap.time < 300 &&
      Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 30;
    this.lastTap = { x, y, time: isDouble ? 0 : event.timeStamp };
    if (isDouble && this.selected === null) {
      this.zoomBy(2);
      return;
    }
    this.handlers.onTap(this.tapCode);
  }

  private setHover(code: string | null, x: number, y: number) {
    if (code === null && this.hovered === null) return;
    if (code !== this.hovered) {
      this.hovered = code;
      this.refreshColors(false);
    }
    this.handlers.onHover(code, x, y);
  }

  /** What a finger meant: the country under it, or else the closest one. */
  private pickNear(x: number, y: number): string | null {
    // Little slop: a neighbour's dot must not win over the country touched.
    const direct = this.pick(x, y, 4);
    if (direct) return direct;
    const dot = this.pick(x, y, 18);
    if (dot) return dot;
    for (const reach of TOUCH_REACH_PX) {
      // With a card open the sea closes it, so a coast must not reach far out.
      if (this.selected !== null && reach > TOUCH_REACH_PX[0]) break;
      for (let i = 0; i < 12; i += 1) {
        const angle = (i / 12) * 2 * Math.PI;
        const code = this.pick(
          x + Math.cos(angle) * reach,
          y + Math.sin(angle) * reach,
          0,
        );
        if (code) return code;
      }
    }
    return null;
  }

  private pick(x: number, y: number, slop = 4): string | null {
    const view = this.toView(x, y);
    if (!view || !this.mesh) return null;

    // Tiny states win when the finger lands on their dot.
    if (this.dotRadius() > 0) {
      const { dots, countries } = this.mesh;
      let best: string | null = null;
      let bestDistance = this.dotRadius() + slop;
      for (let i = 0; i < dots.length; i += 4) {
        const p = this.project(dots[i] ?? 0, dots[i + 1] ?? 0, dots[i + 2] ?? 0);
        if (p[2] < 0.05) continue;
        const distance = Math.hypot(p[0] - x, p[1] - y);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = countries[dots[i + 3] ?? 0]?.code ?? null;
        }
      }
      if (best) return best;
    }

    const [gx, gy, gz] = this.toGlobe(view);
    const lat = Math.asin(clamp(gy, -1, 1)) / RAD;
    const lon = Math.atan2(gx, gz) / RAD;
    for (const shape of this.mesh.countries) {
      if (
        lon < shape.west ||
        lon > shape.east ||
        lat < shape.south ||
        lat > shape.north
      ) {
        continue;
      }
      let inside = false;
      const { edges } = shape;
      for (let i = 0; i < edges.length; i += 4) {
        const latA = edges[i + 1] ?? 0;
        const latB = edges[i + 3] ?? 0;
        if (latA > lat === latB > lat) continue;
        const lonA = edges[i] ?? 0;
        const lonB = edges[i + 2] ?? 0;
        if (lon < ((lonB - lonA) * (lat - latA)) / (latB - latA) + lonA) {
          inside = !inside;
        }
      }
      if (inside) return shape.code;
    }
    return null;
  }

  private project(x: number, y: number, z: number): Vec3 {
    const r = this.rotation;
    const vx = (r[0] ?? 0) * x + (r[3] ?? 0) * y + (r[6] ?? 0) * z;
    const vy = (r[1] ?? 0) * x + (r[4] ?? 0) * y + (r[7] ?? 0) * z;
    const vz = (r[2] ?? 0) * x + (r[5] ?? 0) * y + (r[8] ?? 0) * z;
    const radius = this.radius();
    return [this.centerX.value + vx * radius, this.centerY.value - vy * radius, vz];
  }

  private dotRadius() {
    const zoom = Math.exp(this.zoom.value);
    return zoom < 1.7 ? 0 : clamp(1.5 + zoom * 0.7, 2.5, 6);
  }

  // -- colour

  private refreshColors(instantly: boolean) {
    if (!this.mesh) return;
    const { palette, colorTarget } = this;
    const land = hexToRgb(palette.land);
    const picked = hexToRgb(palette.selected);
    this.mesh.countries.forEach(({ code }, slot) => {
      const heat = this.heat[code];
      let color = heat ? hexToRgb(heat) : land;
      if (code === this.selected || code === this.hovered) {
        const strength = code === this.selected ? 1 : 0.55;
        const toward = heat ? ([1, 1, 1] as const) : picked;
        const amount = heat ? strength * 0.18 : strength;
        color = color.map(
          (channel, i) => channel + ((toward[i] ?? 0) - channel) * amount,
        ) as Rgb;
      }
      colorTarget.set(color, slot * 3);
    });
    if (instantly) {
      this.colorNow.set(colorTarget);
      this.uploadColors();
    } else {
      this.isColoring = true;
    }
    this.wake();
  }

  private stepColors(seconds: number): boolean {
    const blend = 1 - Math.exp(-seconds / (this.fade ? 0.24 : 0.09));
    let largest = 0;
    for (let i = 0; i < this.colorNow.length; i += 1) {
      const delta = (this.colorTarget[i] ?? 0) - (this.colorNow[i] ?? 0);
      this.colorNow[i] = (this.colorNow[i] ?? 0) + delta * blend;
      largest = Math.max(largest, Math.abs(delta));
    }
    const moving = largest > 0.003;
    if (!moving) this.colorNow.set(this.colorTarget);
    this.uploadColors();
    return moving || this.flashes.size > 0;
  }

  private uploadColors() {
    if (!this.gpu) return;
    const { gl, colorNow, colorBytes } = this;
    for (let slot = 0; slot < COLOR_SLOTS; slot += 1) {
      for (let c = 0; c < 3; c += 1) {
        colorBytes[slot * 4 + c] = Math.round((colorNow[slot * 3 + c] ?? 0) * 255);
      }
    }
    const now = performance.now();
    for (const [slot, start] of this.flashes) {
      const left = 1 - (now - start) / FLASH_MS;
      if (left <= 0) {
        this.flashes.delete(slot);
        continue;
      }
      const code = this.mesh?.countries[slot]?.code;
      const flash = code && this.heat[code] ? FLASH_ON_HEAT : FLASH_ON_LAND;
      for (let c = 0; c < 3; c += 1) {
        const base = colorNow[slot * 3 + c] ?? 0;
        colorBytes[slot * 4 + c] = Math.round(
          (base + ((flash[c] ?? 0) - base) * left * 0.85) * 255,
        );
      }
    }
    const next = this.gpu.colors.shift();
    if (!next) return;
    this.gpu.colors.push(next);
    gl.bindTexture(gl.TEXTURE_2D, next);
    gl.texSubImage2D(
      gl.TEXTURE_2D, 0, 0, 0, COLOR_SLOTS, 1, gl.RGBA, gl.UNSIGNED_BYTE, colorBytes,
    );
  }

  // -- drawing

  private upload() {
    const { gl, mesh } = this;
    if (!mesh || gl.isContextLost()) return;

    const buffer = (target: number, data: ArrayBufferView, usage: number) => {
      const handle = gl.createBuffer();
      gl.bindBuffer(target, handle);
      gl.bufferData(target, data, usage);
      return handle;
    };
    const attribute = (index: number, size: number, stride: number, offset: number, divisor: number) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(index, divisor);
    };

    const land = gl.createVertexArray();
    gl.bindVertexArray(land);
    buffer(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    attribute(0, 4, 16, 0, 0);
    buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

    const borders = gl.createVertexArray();
    gl.bindVertexArray(borders);
    const strokes = toStrokes(mesh.borders);
    buffer(gl.ARRAY_BUFFER, strokes.corners, gl.STATIC_DRAW);
    attribute(0, 3, 24, 0, 0);
    attribute(1, 3, 24, 12, 0);
    buffer(gl.ELEMENT_ARRAY_BUFFER, strokes.indices, gl.STATIC_DRAW);

    const lines = gl.createVertexArray();
    gl.bindVertexArray(lines);
    const lineBuffer = buffer(gl.ARRAY_BUFFER, mesh.lines, gl.STATIC_DRAW);
    attribute(0, 3, 24, 0, 1);
    attribute(1, 3, 24, 12, 1);

    const dots = gl.createVertexArray();
    gl.bindVertexArray(dots);
    buffer(gl.ARRAY_BUFFER, mesh.dots, gl.STATIC_DRAW);
    attribute(0, 4, 16, 0, 1);

    const colors = [0, 1, 2].map(() => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGBA8, COLOR_SLOTS, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null,
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      return texture;
    });

    this.gpu = {
      programs: {
        ball: buildProgram(gl, SHADERS.ball),
        land: buildProgram(gl, SHADERS.land),
        line: buildProgram(gl, SHADERS.line),
        arc: buildProgram(gl, SHADERS.arc),
        blast: buildProgram(gl, SHADERS.blast),
        ammo: buildProgram(gl, SHADERS.ammo),
        dot: buildProgram(gl, SHADERS.dot),
      },
      ammo: null,
      empty: gl.createVertexArray(),
      land,
      borders,
      lines,
      lineBuffer,
      dots,
      colors,
    };
  }

  setSize(width: number, height: number, screenRatio: number) {
    if (width === 0 || height === 0) return;
    this.width = width;
    this.height = height;
    this.screenRatio = screenRatio;
    this.pixelRatio = Math.max(
      Math.min(1, this.maxPixelRatio),
      Math.min(
        this.screenRatio,
        this.maxPixelRatio,
        Math.sqrt(MAX_CANVAS_PIXELS / (width * height)),
      ),
    );
    this.canvas.width = Math.round(width * this.pixelRatio);
    this.canvas.height = Math.round(height * this.pixelRatio);
    this.placeCenter();
    if (!this.mesh) {
      this.centerX.set(this.centerX.target);
      this.centerY.set(this.centerY.target);
    }
    this.baseRadiusNow = this.baseRadius();
    // Resizing clears the canvas, so repaint before the browser shows it.
    this.draw(performance.now());
    this.wake();
  }

  /** How much of the bottom the menu covers (css px): nothing is drawn there. */
  setHidden(height: number) {
    if (height === this.hidden) return;
    this.hidden = height;
    this.wake();
  }

  private isResting(now: number) {
    const after = this.isPhone ? RESTING_AFTER_MS : DESKTOP_RESTING_AFTER_MS;
    return this.isCalm && now - this.calmSince > after;
  }

  /** How many sixtieths of a second a frame may take while nothing much happens. */
  private pace(now: number): 1 | 2 | 3 {
    if (!this.isCalm) return 1;
    if (this.isPhone) return this.isResting(now) ? 3 : 2;
    return this.isResting(now) ? 2 : 1;
  }

  private wake() {
    this.isCalm = false;
    if (this.frame !== 0 || this.isPaused) return;
    this.lastTime = 0;
    this.schedule();
  }

  /**
   * In Low Power Mode an iPhone gives pages 30 frames a second. A worker there is
   * spared, but its frames come every 15 ms, out of step with the screen, so it
   * counts sixtieths of a second by itself.
   */
  private schedule() {
    if (!this.isSelfPaced) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    const now = performance.now();
    const step = FRAME_MS * this.pace(now);
    this.nextFrameAt += step;
    // Too late for that one, or the first in a while.
    if (this.nextFrameAt < now || this.nextFrameAt > now + step * 2) {
      this.nextFrameAt = this.lastTime === 0 ? now : now + 1;
    }
    if (this.screenBeat !== null) {
      const beats = Math.round((this.nextFrameAt - this.screenBeat) / FRAME_MS);
      this.nextFrameAt = this.screenBeat + beats * FRAME_MS;
      if (this.nextFrameAt < now) this.nextFrameAt += FRAME_MS;
    }
    this.frame = Number(
      // The time it was meant for, so every step is as long as the last.
      setTimeout(() => this.tick(this.nextFrameAt), this.nextFrameAt - now),
    );
  }

  /**
   * The page says now and then when the screen drew. Frames made out of step with
   * it get shown twice or never, which looks like stutter on the fastest phone.
   */
  beat(at: number) {
    const time = at - performance.timeOrigin + BEAT_OFFSET_MS;
    if (this.screenBeat === null) {
      this.screenBeat = time;
      return;
    }
    const beats = Math.round((time - this.screenBeat) / FRAME_MS);
    const expected = this.screenBeat + beats * FRAME_MS;
    // Halfway: a busy page reports late.
    this.screenBeat = expected + (time - expected) / 2;
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    if (this.isPaused) return;
    const pace = this.pace(now);
    if (
      pace > 1 &&
      this.lastTime !== 0 &&
      now - this.lastTime < (pace === 3 ? RESTING_FRAME_MS : CALM_FRAME_MS)
    ) {
      this.schedule();
      return;
    }
    const elapsed = this.lastTime === 0 ? 16 : now - this.lastTime;
    this.lastTime = now;
    if (!this.isCalm) this.watchFrameRate(elapsed);
    this.checkFence();
    const seconds = Math.min(elapsed, 64) / 1_000;
    let moving = false;
    let isTurning = false;

    if (this.fingers.size > 0) {
      // Not 0: moving must not ask for a frame of its own.
      this.frame = -1;
      moving = this.followFingers(now);
      this.frame = 0;
    }
    if (this.isGliding) {
      const decay = Math.exp(-seconds / this.glideSeconds);
      this.lon.set(this.lon.value + this.glideLon * seconds);
      this.lat.set(clamp(this.lat.value + this.glideLat * seconds, -MAX_LAT, MAX_LAT));
      this.glideLon *= decay;
      this.glideLat *= Math.exp(-seconds / this.glideLatSeconds);
      const slowest = 1.5 / Math.exp(Math.max(0, this.zoom.value));
      this.isGliding =
        Math.hypot(this.glideLon, this.glideLat) > slowest;
      moving = true;
    } else if (this.pointers.size === 0) {
      if (this.isSpinning && this.mesh) {
        this.lon.target += IDLE_SPIN_DEG_PER_S * seconds;
      }
      // Turning by itself, it only ever trails its target by a little.
      isTurning = this.isSpinning && Math.abs(this.lon.target - this.lon.value) < 4;
      const isLonMoving = this.lon.step(seconds, this.response, 0.002);
      moving = (isLonMoving && !isTurning) || moving;
      moving = this.lat.step(seconds, this.response, 0.002) || moving;
    }
    if (this.zoomGlide.speed !== 0) {
      const { speed, x, y } = this.zoomGlide;
      this.zoomAt(x, y, speed * seconds);
      this.zoomGlide.speed =
        Math.abs(speed) < 0.05 ? 0 : speed * Math.exp(-seconds / ZOOM_GLIDE_SECONDS);
      moving = true;
    }
    if (this.wheel.left !== 0) {
      const { left, x, y } = this.wheel;
      const isLast = Math.abs(left) < 0.001;
      const part = isLast ? left : left * (1 - Math.exp(-seconds / WHEEL_SECONDS));
      const before = this.zoom.value;
      this.zoomAt(x, y, part);
      // As close or as far as it goes: the rest would only hold up the way back.
      this.wheel.left = isLast || this.zoom.value === before ? 0 : left - part;
      moving = true;
    }
    moving = this.zoom.step(seconds, this.response, 0.0005) || moving;
    moving = this.centerX.step(seconds, 0.5, 0.1) || moving;
    moving = this.centerY.step(seconds, 0.5, 0.1) || moving;

    const base = this.baseRadius();
    const gap = base - this.baseRadiusNow;
    if (Math.abs(gap) > 0.1) {
      this.baseRadiusNow += gap * (1 - Math.exp(-seconds / 0.11));
      moving = true;
    } else {
      this.baseRadiusNow = base;
    }

    if (this.nextPixelRatio !== null && !moving && this.pointers.size === 0) {
      this.maxPixelRatio = this.nextPixelRatio;
      this.handlers.onSharpness(this.nextPixelRatio);
      this.nextPixelRatio = null;
      this.setSize(this.width, this.height, this.screenRatio);
    }

    if (this.fade) {
      const { from, to, ms } = this.fade;
      // From the first frame drawn, so a slow start skips nothing.
      this.fade.start ||= now;
      const part = clamp((now - this.fade.start) / ms, 0, 1);
      this.tones = mixTones(from, to, part * part * (3 - 2 * part));
      if (part === 1) this.fade = null;
      moving = true;
    }
    if (this.isColoring) {
      this.isColoring = this.stepColors(seconds);
      moving = true;
    }
    this.stepParty(now);
    this.stepRevellers(now);
    if (this.party || this.pulses.some(({ isAmbient }) => !isAmbient) || this.strikes.length > 0) moving = true;
    if (this.crown && now - this.crownLeftAt < CROWN_FLIGHT_MS) moving = true;

    const isPartying = this.revellers.length > 0;
    const isBurning = this.fires.length > 0 || this.crown !== null || isPartying;
    const isCalm = (isTurning || isBurning) && !moving;
    if (!isCalm) this.calmSince = now;
    this.isCalm = isCalm;
    this.draw(now);
    if (moving) this.setFence();
    if ((moving || isTurning || isBurning) && this.frame === 0) this.schedule();
  };

  /**
   * On a phone that can't keep up, trade a little sharpness and half of the
   * attacks in flight for smoothness.
   * Low Power Mode also caps pages at 30 frames a second; fewer pixels don't
   * change that, so then the sharpness stays as it is.
   */
  private watchFrameRate(elapsed: number) {
    if (this.isSharpnessSettled) return;
    if (elapsed > 21 && elapsed < 250) {
      this.slowFrames += 1;
      if (elapsed > 31 && elapsed < 36) this.cappedFrames += 1;
    } else {
      this.slowFrames = Math.max(0, this.slowFrames - 0.5);
      if (this.slowFrames === 0) this.cappedFrames = 0;
    }
    if (this.slowFrames <= 24) return;

    // Capped at 30 by the phone itself: a new canvas would only add a hitch.
    const isCapped = this.cappedFrames > this.slowFrames * 0.8;
    this.slowFrames = 0;
    this.cappedFrames = 0;
    const lower = this.pixelRatios.find((ratio) => ratio < this.pixelRatio);
    if (isCapped || !lower) this.isSharpnessSettled = true;
    else this.nextPixelRatio = lower;
  }

  /**
   * A globe that keeps its own time never sees the graphics chip fall behind: its
   * frames start on time and pile up unseen. So it asks, one frame later.
   */
  private setFence() {
    if (!this.isSelfPaced || this.isSharpnessSettled || this.fence) return;
    this.fence = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this.gl.flush();
  }

  private checkFence() {
    const { fence, gl } = this;
    if (!fence) return;
    this.fence = null;
    const isLate = gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.UNSIGNALED;
    gl.deleteSync(fence);
    this.lateFrames = Math.max(0, this.lateFrames + (isLate ? 1 : -0.5));
    if (this.lateFrames < 8) return;
    this.lateFrames = 0;
    const lower = this.pixelRatios.find((ratio) => ratio < this.pixelRatio);
    if (lower) this.nextPixelRatio = lower;
    else this.isSharpnessSettled = true;
  }

  private draw(now: number) {
    const { gl, gpu, mesh, palette, tones, rotation } = this;
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const rows = Math.floor(this.hidden * this.pixelRatio);
    if (rows > 0) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, rows, this.canvas.width, Math.max(0, this.canvas.height - rows));
    } else gl.disable(gl.SCISSOR_TEST);
    if (!gpu || !mesh) {
      gl.clearColor(...this.tones.space, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }

    const lon = this.lon.value * RAD;
    const lat = this.lat.value * RAD;
    const [sinLon, cosLon, sinLat, cosLat] = [
      Math.sin(lon), Math.cos(lon), Math.sin(lat), Math.cos(lat),
    ];
    // Column-major: turn by longitude, then tilt by latitude.
    rotation.set([
      cosLon, -sinLat * sinLon, cosLat * sinLon,
      0, cosLat, sinLat,
      -sinLon, -sinLat * cosLon, cosLat * cosLon,
    ]);

    const radius = this.radius();
    const zoom = Math.exp(this.zoom.value);
    const shaken = clamp((now - this.shakeStart) / SHAKE_MS, 0, 1);
    const shake = SHAKE_PX * (1 - shaken) * (1 - shaken);
    const centerX = this.centerX.value + Math.sin(shaken * 38) * shake;
    const centerY = this.centerY.value + Math.cos(shaken * 31) * shake;
    const bind = (name: ProgramName) => {
      const program = gpu.programs[name];
      gl.useProgram(program.handle);
      gl.uniformMatrix3fv(program.uniform("u_rot"), false, rotation);
      gl.uniform3f(program.uniform("u_view"), centerX, centerY, radius);
      gl.uniform2f(program.uniform("u_size"), this.width, this.height);
      return program;
    };

    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    const ball = bind("ball");
    gl.uniform3f(ball.uniform("u_space"), ...tones.space);
    gl.uniform3f(ball.uniform("u_ocean"), ...tones.ocean);
    gl.uniform3f(ball.uniform("u_edge"), ...tones.oceanEdge);
    gl.uniform3f(ball.uniform("u_glow"), ...tones.glow);
    gl.uniform1f(ball.uniform("u_glowStrength"), tones.levels[0]);
    gl.uniform1f(ball.uniform("u_night"), tones.levels[2]);
    gl.uniform2f(ball.uniform("u_sky"), lon * 90, -lat * 90);
    gl.bindVertexArray(gpu.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindTexture(gl.TEXTURE_2D, gpu.colors.at(-1) ?? null);
    gl.enable(gl.CULL_FACE);
    const land = bind("land");
    gl.uniform3f(land.uniform("u_glow"), ...tones.glow);
    gl.uniform1f(land.uniform("u_glowStrength"), tones.levels[0]);
    gl.uniform1f(land.uniform("u_shade"), tones.levels[1]);
    gl.uniform1f(land.uniform("u_night"), tones.levels[2]);
    gl.bindVertexArray(gpu.land);
    gl.drawElements(
      gl.TRIANGLES,
      mesh.indices.length,
      mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      0,
    );
    gl.disable(gl.CULL_FACE);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const line = bind("line");
    const setLine = (width: number, color: Rgb) => {
      gl.uniform1f(line.uniform("u_width"), width);
      gl.uniform4f(line.uniform("u_color"), ...color, 1);
    };
    gl.bindVertexArray(gpu.borders);
    setLine(clamp(0.45 + zoom * 0.18, 0.6, 1.4), tones.border);
    gl.drawElements(gl.TRIANGLES, mesh.borders.length, gl.UNSIGNED_INT, 0);
    const shape = this.selected
      ? mesh.countries[this.slotByCode.get(this.selected) ?? -1]
      : undefined;
    if (shape) {
      gl.bindVertexArray(gpu.lines);
      gl.bindBuffer(gl.ARRAY_BUFFER, gpu.lineBuffer);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, shape.lineStart * 24);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, shape.lineStart * 24 + 12);
      setLine(2.25, hexToRgb(palette.outline));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, shape.lineCount);
    }

    const dot = bind("dot");
    const dotRadius = this.dotRadius();
    if (dotRadius > 0) {
      gl.bindVertexArray(gpu.dots);
      gl.uniform1f(dot.uniform("u_radius"), dotRadius);
      gl.uniform1f(dot.uniform("u_ring"), 0);
      gl.uniform4f(dot.uniform("u_color"), ...tones.border, 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, mesh.dots.length / 4);
    }
    if (this.strikes.length > 0) {
      const arc = bind("arc");
      gl.bindVertexArray(gpu.empty);
      for (const strike of this.strikes) {
        gl.uniform1f(arc.uniform("u_width"), strike.isFollowed ? 9 : 6);
        const progress = Math.max(0, (now - strike.start) / STRIKE_MS);
        const eased = progress < 1 ? progress * progress * (3 - 2 * progress) : progress;
        gl.uniform3f(arc.uniform("u_from"), ...strike.from);
        gl.uniform3f(arc.uniform("u_to"), ...strike.to);
        gl.uniform1f(arc.uniform("u_head"), eased);
        gl.uniform4f(
          arc.uniform("u_color"),
          ...hexToRgb(strike.color),
          clamp(1 - (progress - 1) / STRIKE_FADE, 0, 1),
        );
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 98);
        if (progress >= 1 && !strike.hasLanded) {
          strike.hasLanded = true;
          this.pulse(strike);
        }
      }
      this.strikes = this.strikes.filter(
        ({ start }) => now - start < STRIKE_MS * (1 + STRIKE_FADE),
      );
    }
    if (!this.reducedMotion) {
      this.drawFire(now, bind);
      gl.bindVertexArray(null);
      return;
    }
    if (this.pulses.length > 0) {
      this.pulses = this.pulses.filter(({ start }) => now - start < PULSE_MS);
      gl.bindVertexArray(gpu.empty);
      gl.useProgram(dot.handle);
      gl.uniform1f(dot.uniform("u_ring"), 1);
      for (const { point, color, size, start } of this.pulses) {
        const progress = Math.max(0, (now - start) / PULSE_MS);
        // A constant, not a buffer: phones stall on uploads between draws.
        gl.vertexAttrib4fv(0, point);
        gl.uniform1f(dot.uniform("u_radius"), 8 + (1 - Math.pow(1 - progress, 3)) * size);
        gl.uniform4f(dot.uniform("u_color"), ...color, 1 - progress);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
      }
    }
    gl.bindVertexArray(null);
  }

  /** The heads of missiles in flight, and everything that has gone off. */
  private drawFire(now: number, bind: (name: ProgramName) => Program) {
    const { gl, gpu } = this;
    this.pulses = this.pulses.filter(({ start }) => now - start < PULSE_MS);
    if (
      !gpu ||
      (this.pulses.length === 0 && this.strikes.length === 0 && this.fires.length === 0 && !this.crown)
    ) {
      return;
    }
    const blast = bind("blast");
    gl.bindVertexArray(gpu.empty);
    const drawAt = (
      kind: number,
      time: number,
      radius: number,
      color: Rgb,
      seed: number,
      [x, y]: readonly [number, number],
    ) => {
      gl.uniform1f(blast.uniform("u_kind"), kind);
      gl.uniform1f(blast.uniform("u_time"), time);
      gl.uniform1f(blast.uniform("u_radius"), radius);
      gl.uniform1f(blast.uniform("u_seed"), seed);
      gl.uniform3f(blast.uniform("u_color"), ...color);
      gl.uniform2f(blast.uniform("u_offset"), x, y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const near = clamp(Math.exp(this.zoom.value * 0.5), 0.8, 1.7);
    for (const { point, size, seed } of this.fires) {
      // A constant, not a buffer: phones stall on uploads between draws.
      gl.vertexAttrib4fv(0, point);
      drawAt(3, (now / 1_000) % 600, size * near, FIRE_COLOR, seed, [0, -size * near * 0.4]);
    }
    if (this.crown) {
      const seconds = (now / 1_000) % 600;
      // Whoever takes the lead has it fly over from the last one.
      const part = clamp((now - this.crownLeftAt) / CROWN_FLIGHT_MS, 0, 1);
      const at =
        part < 1 && this.lastCrown
          ? flightPoint(this.lastCrown, this.crown, part * part * (3 - 2 * part))
          : this.crown;
      gl.vertexAttrib4f(0, ...at, 0);
      const size = 17 * near * (1 + Math.sin(part * Math.PI) * 0.9);
      drawAt(4, seconds, size, FIRE_COLOR, 0, [0, (Math.sin(seconds * 1.8) * 1.5 - 9) * near]);
    }
    for (const { from, to, start, color, isFollowed, picture } of this.strikes) {
      const progress = Math.max(0, (now - start) / STRIKE_MS);
      if (progress >= 1 || (picture >= 0 && this.ammo)) continue;
      const head = flightPoint(from, to, progress * progress * (3 - 2 * progress));
      gl.vertexAttrib4f(0, ...head, 0);
      drawAt(0, 0, isFollowed ? 34 : 20, hexToRgb(color), 0, [0, 0]);
    }
    for (const { point, color, size, start, kind, seed, offset } of this.pulses) {
      gl.vertexAttrib4fv(0, point);
      const time = clamp((now - start) / PULSE_MS, 0, 1);
      drawAt(kind === "firework" ? 2 : 1, time, size, color, seed, offset);
    }
    this.drawAmmo(now, bind);
  }

  /** Burgers and worse: tumbling on their way, in pieces once they land. */
  private drawAmmo(now: number, bind: (name: ProgramName) => Program) {
    const { gl, gpu, ammo } = this;
    const flying = this.strikes.filter(
      ({ picture, start }) => picture >= 0 && now - start < STRIKE_MS,
    );
    const landed = this.pulses.filter(({ picture = -1 }) => picture >= 0);
    if (!gpu || !ammo || (flying.length === 0 && landed.length === 0)) return;
    const program = bind("ammo");
    if (gpu.ammo) {
      gl.bindTexture(gl.TEXTURE_2D, gpu.ammo);
    } else {
      const { pixels, count } = ammo;
      const height = Math.sqrt(pixels.length / 4 / count);
      gpu.ammo = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, gpu.ammo);
      gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGBA, height * count, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    const drawAt = (
      picture: number,
      radius: number,
      turn: number,
      alpha: number,
      x: number,
      y: number,
    ) => {
      gl.uniform2f(program.uniform("u_picture"), picture, ammo.count);
      gl.uniform1f(program.uniform("u_radius"), radius);
      gl.uniform1f(program.uniform("u_turn"), turn);
      gl.uniform1f(program.uniform("u_alpha"), alpha);
      gl.uniform2f(program.uniform("u_offset"), x, y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    for (const { from, to, start, isFollowed, picture } of flying) {
      const progress = Math.max(0, (now - start) / STRIKE_MS);
      const head = flightPoint(from, to, progress * progress * (3 - 2 * progress));
      gl.vertexAttrib4f(0, ...head, 0);
      const size = (isFollowed ? 22 : 13) * (1 + Math.sin(progress * Math.PI) * 0.7);
      drawAt(picture, size, progress * 9, 1, 0, 0);
    }
    for (const { point, size, start, seed, picture = 0 } of landed) {
      const time = clamp((now - start) / PULSE_MS, 0, 1);
      const alpha = clamp((1 - time) * 2.5, 0, 1);
      gl.vertexAttrib4fv(0, point);
      for (let i = 0; i < AMMO_PIECES; i++) {
        const angle = seed + (i / AMMO_PIECES) * Math.PI * 2;
        const reach = size * (0.55 + 0.35 * Math.sin(seed * 7 + i * 5)) * (1 - (1 - time) ** 3);
        drawAt(
          picture,
          size * 0.13,
          angle + time * 6 * (i % 2 ? 1 : -1),
          alpha,
          Math.cos(angle) * reach,
          // Up first, then down like everything that is thrown.
          Math.sin(angle) * reach + size * (time * time * 0.9 - time * 0.35),
        );
      }
      // The one that hit: flat on the ground for a moment.
      drawAt(picture, size * 0.3 * (1 + 0.5 * (1 - (1 - time) ** 4)), 0, alpha, 0, 0);
    }
  }
}
