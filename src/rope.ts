// Drawing rope: each rope is a smooth curve through hand-placed points (a Catmull-Rom
// spline), drawn as a dark edge with a lighter core so a strand that passes over another
// shows a clear gap either side. Where the rope crosses itself, the knot says which piece
// goes over (drawn last) or under (drawn first); everything else stacks in the order it's
// laid, so the working end goes over what came before unless told otherwise. Pieces marked
// `behind` go behind the post, rail or cleat the knot is tied to (drawn before it).
// Drawing only part of the rope (`progress`, 0 to 1 over all ropes in order) is how the
// steps animate: the rope lays itself down from the standing part to the working end.

export type Point = readonly [number, number];
type Ranges = readonly (readonly [number, number])[];

/** How pieces stack: in point numbers, fractions allowed. */
export interface Layers {
  /** Pieces that pass over everything else. */
  over?: Ranges;
  /** Pieces that pass under everything else. */
  under?: Ranges;
  /** Pieces hidden behind the thing the knot is tied to. */
  behind?: Ranges;
}

export interface Rope extends Layers {
  points: readonly Point[];
  /** A second color, for knots that join two ropes. */
  color?: 'a' | 'b';
  /** This rope's own thickness, when it differs from the knot's. */
  width?: number;
  /** No dot marking the end (rope that isn't the working end, such as rope leading away). */
  plainEnd?: boolean;
  /**
   * Rope folded in two (a bight), drawn as two strands `gap` apart with the fold leading.
   * From point `eye` on, the strands spread to `eyeGap` apart, opening into a loop. `a` and
   * `b` stack one strand differently from the rope (such as a loop around a hook, one side in
   * front of it and the other behind). With `start`, the other end is a loop too (a loop of
   * cord): the strands start `start.gap` apart, closed by a fold, and close up to `gap` from
   * point `start.from` to `start.to`.
   */
  double?: { gap: number; eye?: number; eyeGap?: number; start?: { gap: number; from: number; to: number }; a?: Layers; b?: Layers };
}

/** Samples per span between two points: enough for smooth curves. */
const DETAIL = 14;

interface Sample {
  x: number;
  y: number;
  at: number;
}

/** Points along a Catmull-Rom spline through `pts`, with each sample's point number. */
export function sample(pts: readonly Point[]): Sample[] {
  const out: Sample[] = [];
  const p = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let k = 0; k < DETAIL; k++) {
      const t = k / DETAIL;
      const t2 = t * t;
      const t3 = t2 * t;
      const coord = (j: 0 | 1) =>
        0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push({ x: coord(0), y: coord(1), at: i + t });
    }
  }
  const last = pts[pts.length - 1];
  out.push({ x: last[0], y: last[1], at: pts.length - 1 });
  return out;
}

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);

/** Length of a sampled curve. */
const lengthOf = (s: Sample[]) => s.reduce((t, q, i) => (i ? t + dist(s[i - 1], q) : 0), 0);

const inRange = (at: number, ranges: Ranges | undefined) => !!ranges?.some(([a, b]) => at >= a && at <= b);

/** Where `rope` has reached point `at`, as a share of all the rope (for step `to` values). */
export function progressAt(ropes: readonly Rope[], rope: number, at: number): number {
  const lengths = ropes.map((r) => lengthOf(sample(r.points)));
  const total = lengths.reduce((a, b) => a + b, 0);
  const before = lengths.slice(0, rope).reduce((a, b) => a + b, 0);
  const s = sample(ropes[rope].points).filter((q) => q.at <= at);
  return (before + lengthOf(s)) / total;
}

/** The first `budget` of length along `s`, ending exactly there. */
function cutAt(s: Sample[], budget: number): Sample[] {
  let drawn = 0;
  for (let i = 1; i < s.length; i++) {
    const d = dist(s[i - 1], s[i]);
    if (drawn + d > budget) {
      const a = s[i - 1];
      const b = s[i];
      const f = d ? (budget - drawn) / d : 0;
      return [...s.slice(0, i), { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, at: a.at + (b.at - a.at) * f }];
    }
    drawn += d;
  }
  return s;
}

/** A run of samples drawn as one path, with its stacking order. */
interface Run {
  z: number;
  rope: number;
  order: number;
  /** The strand's samples and this run's share of them, `s` to `e` (the next run starts at `e`). */
  line?: Sample[];
  s: number;
  e: number;
  /** The runs either side along the strand. */
  prev?: Run;
  next?: Run;
  pts: { x: number; y: number }[];
  /** Ends that start flat at a join, over a run drawn before this one. */
  flat?: { head: boolean; tail: boolean };
  color: 'a' | 'b';
  tip: boolean;
  width: number;
}

/** How far a flat end's edge starts after its core, to hide the seam at the join. */
const SEAM = 0.6;

/** `pts` without its first `by` of length. */
function trimHead(pts: { x: number; y: number }[], by: number) {
  let left = by;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    if (d > left) {
      const f = left / d;
      const a = pts[i - 1];
      return [{ x: a.x + (pts[i].x - a.x) * f, y: a.y + (pts[i].y - a.y) * f }, ...pts.slice(i)];
    }
    left -= d;
  }
  return pts.slice(-1);
}

/** `pts` without the first and/or last `by` of length. */
function trim(pts: { x: number; y: number }[], head: boolean, tail: boolean, by: number) {
  let out = head ? trimHead(pts, by) : pts;
  if (tail) out = trimHead([...out].reverse(), by).reverse();
  return out;
}

/** Longest run, in samples. */
const RUN = 8;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The two strands of a doubled rope, and the fold joining them at the far end. */
function strands(c: Sample[], d: NonNullable<Rope['double']>) {
  const last = c[c.length - 1].at;
  const gapAt = (at: number) => {
    const st = d.start;
    if (st && at < st.to) return d.gap + (st.gap - d.gap) * smooth(Math.min(1, (st.to - at) / Math.max(1e-6, st.to - st.from)));
    if (d.eye === undefined || at <= d.eye) return d.gap;
    return d.gap + ((d.eyeGap ?? d.gap) - d.gap) * smooth(Math.min(1, (at - d.eye) / Math.max(1e-6, last - d.eye)));
  };
  const frame = (i: number) => {
    const a = c[Math.max(0, i - 1)];
    const b = c[Math.min(c.length - 1, i + 1)];
    const len = dist(a, b) || 1;
    return { tx: (b.x - a.x) / len, ty: (b.y - a.y) / len };
  };
  const side = (sign: number) =>
    c.map((q, i) => {
      const { tx, ty } = frame(i);
      const g = (gapAt(q.at) / 2) * sign;
      return { x: q.x - ty * g, y: q.y + tx * g, at: q.at };
    });
  const end = c[c.length - 1];
  const { tx, ty } = frame(c.length - 1);
  const r = gapAt(end.at) / 2;
  const fold: Sample[] = [];
  for (let k = 0; k <= 12; k++) {
    const th = (Math.PI * k) / 12;
    // From the first strand's end, out ahead, round to the second strand's end.
    const nx = -ty * Math.cos(th) + tx * Math.sin(th);
    const ny = tx * Math.cos(th) + ty * Math.sin(th);
    fold.push({ x: end.x + nx * r, y: end.y + ny * r, at: end.at });
  }
  // A loop at the start: from the first strand's start, back behind it, round to the second's.
  const head: Sample[] = [];
  if (d.start) {
    const f = frame(0);
    const r0 = gapAt(c[0].at) / 2;
    for (let k = 0; k <= 12; k++) {
      const th = (Math.PI * k) / 12;
      const nx = -f.ty * Math.cos(th) - f.tx * Math.sin(th);
      const ny = f.tx * Math.cos(th) - f.ty * Math.sin(th);
      head.push({ x: c[0].x + nx * r0, y: c[0].y + ny * r0, at: c[0].at });
    }
  }
  return { a: side(1), b: side(-1), fold, head };
}

export interface DrawOptions {
  /** How much of the rope to draw, 0 to 1 across all ropes in order. */
  progress?: number;
  /** The rope's thickness. */
  width?: number;
  /** SVG for the post, rail or cleat, drawn between the pieces behind it and the rest. */
  prop?: string;
}

/** The SVG for some ropes. */
export function ropeSvg(ropes: readonly Rope[], { progress = 1, width = 4, prop = '' }: DrawOptions = {}): string {
  const sampled = ropes.map((r) => sample(r.points));
  const lengths = sampled.map(lengthOf);
  const total = lengths.reduce((a, b) => a + b, 0);
  let budget = Math.max(0, Math.min(1, progress)) * total;
  const runs: Run[] = [];
  sampled.forEach((s, r) => {
    const rope = ropes[r];
    if (budget <= 0) return;
    const visible = cutAt(s, budget);
    budget -= Math.min(budget, lengths[r]);
    const zIn = (l: Layers) => (at: number) => (inRange(at, l.behind) ? -2 : inRange(at, l.over) ? 1 : inRange(at, l.under) ? -1 : 0);
    const zOf = zIn(rope);
    const color = rope.color ?? 'a';
    const w = rope.width ?? width;
    // Split a strand into runs wherever the stacking changes.
    const split = (line: Sample[], tip: boolean, z = zOf) => {
      let start = 0;
      let prev: Run | undefined;
      for (let i = 1; i <= line.length; i++) {
        // Short runs too, so a rope crossing itself is never one path (which would hide the gap).
        if (i === line.length || z(line[i].at) !== z(line[start].at) || i - start >= RUN) {
          const run: Run = { z: z(line[start].at), rope: r, order: start, line, s: start, e: Math.min(i, line.length - 1), prev, pts: [], color, tip: tip && i === line.length, width: w };
          if (prev) prev.next = run;
          runs.push(run);
          prev = run;
          start = i;
        }
      }
    };
    if (rope.double) {
      const { a, b, fold, head } = strands(visible, rope.double);
      split(a, false, zIn(rope.double.a ?? rope));
      split(b, false, zIn(rope.double.b ?? rope));
      const end = visible[visible.length - 1];
      // The fold is drawn before the strands (order -1) with its whole edge: each strand's end,
      // drawn over it, covers the join.
      const pts = [a[a.length - 2], ...fold, b[b.length - 2]];
      runs.push({ z: zOf(end.at), rope: r, order: -1, s: 0, e: 0, pts, color, tip: false, width: w });
      if (head.length) runs.push({ z: zOf(0), rope: r, order: -1, s: 0, e: 0, pts: [a[1], ...head, b[1]], color, tip: false, width: w });
    } else split(visible, !rope.plainEnd);
  });
  runs.sort((a, b) => a.z - b.z || a.rope - b.rope || a.order - b.order);
  // Pieces behind the prop are drawn first of all.
  const drawn = [...runs.filter((r) => r.z < -1), ...runs.filter((r) => r.z >= -1)];
  const index = new Map(drawn.map((run, i) => [run, i]));
  // Where two runs meet, the one drawn first runs on a little under the other, so the rope has
  // no seams. The one drawn second starts flat at the join, its edge a hair later than its core
  // (the first one's edge shows either side there, so no dark line crosses the rope): a rounded
  // end, or overlap, would poke out over a strand drawn between them, one it passes under, or
  // over the prop.
  const later = (run: Run, other?: Run) => !!other && index.get(other)! > index.get(run)!;
  /** Samples from `i` stepping by `dir` until past the seam, staying within `other`. */
  const runOn = (line: Sample[], i: number, dir: 1 | -1, other: Run) => {
    let j = i;
    let len = 0;
    while (len < 2 * SEAM && j + dir >= other.s && j + dir <= other.e) {
      len += dist(line[j], line[j + dir]);
      j += dir;
    }
    return j;
  };
  for (const run of drawn) {
    if (!run.line) continue;
    const from = later(run, run.prev) ? runOn(run.line, run.s, -1, run.prev!) : run.s;
    const to = later(run, run.next) ? runOn(run.line, run.e, 1, run.next!) : run.e;
    run.pts = run.line.slice(Math.max(0, from), Math.min(run.line.length, to + 1));
    // An edge also ends a hair early where it ran all the way under a short run to that run's far
    // end: there it would end on the same line as the cores, a seam. The run beyond, drawn
    // earlier, runs on under there with its own edge.
    const through = (other: Run | undefined, at: number) => !!other && later(run, other) && at === (other === run.next ? other.e : other.s);
    run.flat = {
      head: (!!run.prev && !later(run, run.prev)) || through(run.prev, from),
      tail: (!!run.next && !later(run, run.next)) || through(run.next, to),
    };
  }
  const d = (pts: { x: number; y: number }[]) => pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join('');
  const draw = (run: Run) => {
    const path = d(run.pts);
    const edge = run.flat ? d(trim(run.pts, run.flat.head, run.flat.tail, SEAM)) : path;
    // Edge first (butt ends, so it never draws a seam across the rope), then the core.
    const tip = run.tip ? run.pts[run.pts.length - 1] : null;
    // The rope's other free ends are rounded, as they'd look without a flat join.
    const ends = run.line ? [...(run.prev ? [] : [run.pts[0]]), ...(run.next || run.tip ? [] : [run.pts[run.pts.length - 1]])] : [];
    return (
      `<path class="rope-edge" d="${edge}" stroke-width="${run.width + 1.6}"/>` +
      `<path class="rope-core ${run.color}" d="${path}" stroke-width="${run.width}"/>` +
      (tip ? `<circle class="rope-tip ${run.color}" cx="${tip.x.toFixed(2)}" cy="${tip.y.toFixed(2)}" r="${(run.width / 2).toFixed(2)}"/>` : '') +
      ends
        .map((q) => `<circle class="rope-cap ${run.color}" cx="${q.x.toFixed(2)}" cy="${q.y.toFixed(2)}" r="${(run.width / 2).toFixed(2)}"/>`)
        .join('')
    );
  };
  const behind = drawn.filter((r) => r.z < -1).length;
  return drawn.slice(0, behind).map(draw).join('') + prop + drawn.slice(behind).map(draw).join('');
}

/** How a knot looks pulled tight: its body squeezed toward a point, the ends left long. */
export interface Tight {
  /** The middle of the knot. */
  at?: Point;
  /** How much to squeeze, across and down (1 is not at all). */
  scale?: readonly [number, number];
  /** Points left where they are, per rope (default: each rope's two ends). */
  keep?: readonly (readonly number[])[];
  /** How far apart a doubled rope's starting loop closes up to (it stays open otherwise). */
  loop?: number;
  /** The points pulled tight, per rope, placed by hand instead of squeezed (same count). */
  pose?: readonly (readonly Point[])[];
}

/** The ropes pulled tight. */
export function tighten(ropes: readonly Rope[], t: Tight): Rope[] {
  return ropes.map((rope, r) => {
    const keep = t.keep?.[r] ?? [0, rope.points.length - 1];
    const [ax, ay] = t.at ?? [50, 50];
    const [sx, sy] = t.scale ?? [1, 1];
    const d = rope.double;
    return {
      ...rope,
      ...(d?.start && t.loop !== undefined ? { double: { ...d, start: { ...d.start, gap: t.loop } } } : {}),
      points: t.pose?.[r] ?? rope.points.map((p, i): Point => (keep.includes(i) ? p : [ax + (p[0] - ax) * sx, ay + (p[1] - ay) * sy])),
    };
  });
}

/** Ropes part-way (`f`, 0 to 1) from one shape to another with the same points. */
export function between(from: readonly Rope[], to: readonly Rope[], f: number): Rope[] {
  return from.map((rope, r) => ({
    ...rope,
    ...(rope.double?.start && to[r].double?.start
      ? { double: { ...rope.double, start: { ...rope.double.start, gap: rope.double.start.gap + (to[r].double!.start!.gap - rope.double.start.gap) * f } } }
      : {}),
    points: rope.points.map((p, i): Point => [p[0] + (to[r].points[i][0] - p[0]) * f, p[1] + (to[r].points[i][1] - p[1]) * f]),
  }));
}

/** Where a rope crosses itself or another: each piece's place, and which is on top. */
export interface Crossing {
  x: number;
  y: number;
  /** The piece on top: rope number and point position. */
  top: { rope: number; at: number };
  bottom: { rope: number; at: number };
}

/** Every crossing (single ropes only; checks the drawing rules in tests and by eye). */
export function crossings(ropes: readonly Rope[]): Crossing[] {
  const segs = ropes.flatMap((rope, r) => {
    const s = sample(rope.points);
    const zOf = (at: number) => (inRange(at, rope.behind) ? -2 : inRange(at, rope.over) ? 1 : inRange(at, rope.under) ? -1 : 0);
    return s.slice(1).map((b, i) => ({ r, i, a: s[i], b, z: zOf(s[i].at) }));
  });
  const out: Crossing[] = [];
  for (let m = 0; m < segs.length; m++) {
    for (let n = m + 1; n < segs.length; n++) {
      const p = segs[m];
      const q = segs[n];
      if (p.r === q.r && Math.abs(p.i - q.i) < 3) continue;
      const dx1 = p.b.x - p.a.x, dy1 = p.b.y - p.a.y, dx2 = q.b.x - q.a.x, dy2 = q.b.y - q.a.y;
      const den = dx1 * dy2 - dy1 * dx2;
      if (!den) continue;
      const t = ((q.a.x - p.a.x) * dy2 - (q.a.y - p.a.y) * dx2) / den;
      const u = ((q.a.x - p.a.x) * dy1 - (q.a.y - p.a.y) * dx1) / den;
      if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
      const P = { rope: p.r, at: p.a.at + (p.b.at - p.a.at) * t };
      const Q = { rope: q.r, at: q.a.at + (q.b.at - q.a.at) * u };
      // Later in the stacking (z, then rope, then laying order) is on top.
      const qTop = q.z !== p.z ? q.z > p.z : q.r !== p.r ? q.r > p.r : Q.at > P.at;
      out.push({ x: p.a.x + dx1 * t, y: p.a.y + dy1 * t, top: qTop ? Q : P, bottom: qTop ? P : Q });
    }
  }
  return out;
}

/** Numbered points over the rope, for drawing knots by eye (development only). */
export function debugSvg(ropes: readonly Rope[]): string {
  return ropes
    .flatMap((r, k) =>
      r.points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="0.7" fill="${k ? 'blue' : 'red'}"/><text x="${x + 1}" y="${y - 1}" font-size="2.6" fill="${k ? 'blue' : 'red'}">${i}</text>`),
    )
    .join('');
}
