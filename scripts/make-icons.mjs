// Generates the app icons as PNGs with no dependencies. Flat design, in the app's colors: on
// the green board, a ring of rope (a dark edge and a light core) with its ends crossed below
// it, round a compass needle pointing north. Run with `npm run icons`.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const OUT = new URL('../public/icons/', import.meta.url);
const BG = [0x2a, 0x6a, 0x54];
const EDGE = [0x3b, 0x24, 0x10];
const ROPE = [0xe8, 0xb3, 0x5a];
const RED = [0xd8, 0x40, 0x2f];
const WHITE = [0xf4, 0xf1, 0xea];
const DARK = [0x26, 0x34, 0x3a];
const SAMPLES = 4; // supersampling per axis for clean edges

// Drawn in a 100 by 100 space. The ring and needle sit inside the middle 80%, so they survive
// a phone cropping the icon to a circle; the rope's ends run off the bottom.
const CORE = 3.5; // half the rope's width
const RIM = 5; // and with its edge
const RING = { x: 50, y: 46.58, r: 26.5 };
// Where the ring opens at the bottom (degrees, y down): a little narrower than where the tails
// leave it, so the ring runs on under each tail's start.
const GAP = [81.5, 98.5];

/** Points along a cubic Bézier curve. */
function bezier(p0, p1, p2, p3, n = 120) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
  });
}

// The first tail comes up from the bottom right into the ring's left end; the second leaves
// its right end down to the bottom left, crossing over the first just below the ring. Each
// meets the ring along its curve, so the rope runs on without a kink.
const TAIL_UNDER = bezier([64, 106], [62, 90], [52.3, 74.2], [44.5, 72.5]);
const TAIL_OVER = bezier([55.5, 72.5], [47.7, 74.2], [38, 90], [36, 106]);

/** Distance from (x, y) to a polyline, and how far along it (0 to 1) the nearest point is. */
function toLine(pts, x, y) {
  let best = Infinity;
  let at = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best) {
      best = d;
      at = (i - 1 + t) / (pts.length - 1);
    }
  }
  return [best, at];
}

function toRing(x, y) {
  const dx = x - RING.x;
  const dy = y - RING.y;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle > GAP[0] && angle < GAP[1]) return Infinity; // the tails cover the ends
  return Math.abs(Math.hypot(dx, dy) - RING.r);
}

/** Whether (x, y) is inside a triangle, and how far it is from its sides. */
function triangle(pts, x, y) {
  const side = (a, b) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const s = [side(pts[0], pts[1]), side(pts[1], pts[2]), side(pts[2], pts[0])];
  const inside = s.every((v) => v >= 0) || s.every((v) => v <= 0);
  const edge = Math.min(...[0, 1, 2].map((i) => toLine([pts[i], pts[(i + 1) % 3]], x, y)[0]));
  return { inside, edge };
}

const NEEDLE_N = [[50, 27], [56.4, 46.6], [43.6, 46.6]];
const NEEDLE_S = [[50, 66.2], [56.4, 46.6], [43.6, 46.6]];

/** The color at (u, v), each 0 to 1 across the icon. Later shapes are drawn over earlier ones. */
function colorAt(u, v) {
  const x = u * 100;
  const y = v * 100;
  let color = BG;
  const rope = (d) => (d <= CORE ? ROPE : d <= RIM ? EDGE : null);
  // The ring and the tail under, as one piece.
  const under = Math.min(toRing(x, y), y > 66 ? toLine(TAIL_UNDER, x, y)[0] : Infinity);
  color = rope(under) ?? color;
  // The tail over. Its edge has no round end where it leaves the ring, which would draw a dark
  // line across the rope there.
  if (y > 66) {
    const [d, at] = toLine(TAIL_OVER, x, y);
    if (d <= CORE) color = ROPE;
    else if (d <= RIM && at > 0) color = EDGE;
  }
  // The needle: red north, white south, outlined, with its pivot.
  if (y > 18 && y < 75 && x > 40 && x < 60) {
    const n = triangle(NEEDLE_N, x, y);
    const s = triangle(NEEDLE_S, x, y);
    if (n.inside) color = RED;
    if (s.inside) color = WHITE;
    if ((n.inside || s.inside || Math.min(n.edge, s.edge) <= 0.7) && Math.min(n.edge, s.edge) <= 0.7) color = DARK;
    if (Math.hypot(x - 50, y - 46.6) <= 2.6) color = DARK;
  }
  return color;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size) {
  const stride = size * 3 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const c = colorAt((x + (sx + 0.5) / SAMPLES) / size, (y + (sy + 0.5) / SAMPLES) / size);
          for (let ch = 0; ch < 3; ch++) sum[ch] += c[ch];
        }
      }
      const o = y * stride + 1 + x * 3;
      for (let ch = 0; ch < 3; ch++) raw[o + ch] = Math.round(sum[ch] / (SAMPLES * SAMPLES));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  writeFileSync(new URL(name, OUT), png(size));
  console.log(`wrote public/icons/${name}`);
}
