// Drawing compass skills: a baseplate compass seen from above, in your hand with the land
// around you, or lying on a map. In a 100 by 100 space, like the knots.
import { MAP_FROM, MAP_TO, needleAngle, type Landmark, type Part, type View } from './compass';

const f = (n: number) => n.toFixed(2);
const rad = (deg: number) => (deg * Math.PI) / 180;

/** The compass's parts, in its own frame: the middle of the dial at 0,0, the arrow pointing up. */
function compassParts(v: View): Record<Part, string> {
  const ticks = Array.from({ length: 36 }, (_, i) => {
    const a = rad(i * 10);
    const inner = i % 3 ? 12.4 : 11.5;
    return `M${f(inner * Math.sin(a))} ${f(-inner * Math.cos(a))}L${f(13.3 * Math.sin(a))} ${f(-13.3 * Math.cos(a))}`;
  }).join('');
  const letters = (['N', 'E', 'S', 'W'] as const)
    .map((l, i) => `<text class="c-letter${l === 'N' ? ' n' : ''}" x="0" y="-10.9" transform="rotate(${i * 90})">${l}</text>`)
    .join('');
  const rulers = Array.from({ length: 17 }, (_, i) => {
    const y = -30 + i * 3;
    const w = i % 2 ? 1.6 : 2.8;
    return `M-15 ${y}h${w}M15 ${y}h${-w}`;
  }).join('');
  const lines = [-7, -3.5, 3.5, 7].map((x) => `M${x} ${f(-Math.sqrt(100 - x * x))}V${f(Math.sqrt(100 - x * x))}`).join('');
  const dial = -v.dial;
  const needle = needleAngle(v) - (v.scene === 'field' ? 0 : v.plate);
  return {
    plate: `<rect class="c-plate" x="-15" y="-34" width="30" height="56" rx="3.5"/><path class="c-ruler" d="${rulers}"/>`,
    arrow: `<path class="c-arrow" d="M0 -17V-26"/><path class="c-arrow-head" d="M0 -33L-3.2 -26.5H3.2Z"/>`,
    dial: `<g transform="rotate(${f(dial)})"><circle class="c-bezel" r="13.5"/><path class="c-tick" d="${ticks}"/>${letters}</g>`,
    index: `<path class="c-index" d="M0 -17.2V-13.8"/>`,
    shed: `<g transform="rotate(${f(dial)})"><circle class="c-capsule" r="10"/><path class="c-lines" d="${lines}"/><path class="c-shed" d="M0 -9.4L-3.4 -4.6H-1.5V5.5H1.5V-4.6H3.4Z"/></g>`,
    needle: `<g transform="rotate(${f(needle)})"><path class="c-needle-n" d="M0 -9L1.7 0H-1.7Z"/><path class="c-needle-s" d="M0 9L1.7 0H-1.7Z"/><circle class="c-pivot" r="0.9"/></g>`,
  };
}

/** Where to ring a small part when it's pointed out: its middle (up the compass) and the ring's size. */
const RING: Partial<Record<Part, [number, number]>> = { index: [-15.5, 3.4], arrow: [-26, 8.4] };

/** The compass, turned and placed, with every part but the highlighted one faded back. */
function compassSvg(v: View): string {
  if (v.compass <= 0) return '';
  const parts = compassParts(v);
  const order: Part[] = ['plate', 'arrow', 'dial', 'shed', 'needle', 'index'];
  const plate = v.scene === 'field' ? 0 : v.plate;
  const body = order.map((p) => `<g${v.highlight && v.highlight !== p ? ' class="c-dim"' : ''}>${parts[p]}</g>`).join('');
  // Small parts get a ring around them too, so they stand out.
  const ring = v.highlight && RING[v.highlight] ? `<circle class="c-ring" cx="0" cy="${RING[v.highlight]![0]}" r="${RING[v.highlight]![1]}"/>` : '';
  return `<g opacity="${f(v.compass)}" transform="translate(${f(v.at[0])} ${f(v.at[1])}) rotate(${f(plate)}) scale(${f(v.size)})">${body}${ring}</g>`;
}

const LANDMARK: Record<Landmark['kind'], string> = {
  hill: '<path class="c-hill" d="M-9 3L-2 -7L2 -2L5 -5L10 3Z"/><path class="c-snow" d="M-2 -7L-4.2 -3.8L-2 -4.6L-0.4 -3.6Z"/>',
  tree: '<path class="c-trunk" d="M-0.8 3V-1H0.8V3Z"/><path class="c-tree" d="M0 -9L4.6 -1H-4.6Z"/>',
  tower: '<path class="c-tower" d="M-3 3L-1.4 -5H1.4L3 3M-2.2 -1H2.2"/><path class="c-cabin" d="M-2.6 -5H2.6V-8.4H-2.6ZM-3.4 -8.4H3.4L0 -10.6Z"/>',
};

/** How far the horizon's landmarks are from the middle of the dial. */
const HORIZON = 53;

/** The land around you: each landmark on the horizon at its bearing, turned as you turn. */
function fieldSvg(v: View, landmarks: readonly Landmark[]): string {
  const [cx, cy] = v.at;
  const shown = landmarks
    .map((l) => {
      const a = ((((l.bearing - v.facing) % 360) + 540) % 360) - 180;
      if (Math.abs(a) > 80) return '';
      const x = cx + HORIZON * Math.sin(rad(a));
      const y = cy - HORIZON * Math.cos(rad(a));
      return `<g transform="translate(${f(x)} ${f(y)}) scale(1.5)">${LANDMARK[l.kind]}</g>`;
    })
    .join('');
  const ahead = v.ahead > 0 ? `<path class="c-ahead" opacity="${f(v.ahead)}" d="M${f(cx)} ${f(cy - 35 * v.size)}V${f(cy - HORIZON + 6)}"/>` : '';
  return `<path class="c-ground" d="M0 0H100V100H0Z"/>${shown}${ahead}`;
}

/** The map: north up, its north–south lines, you, where you're going, and the line between. */
function mapSvg(v: View): string {
  const grid = [20, 40, 60, 80].map((x) => `M${x} 6V94`).join('');
  const rows = [20, 40, 60, 80].map((y) => `M6 ${y}H94`).join('');
  const [x0, y0] = MAP_FROM;
  const [x1, y1] = MAP_TO;
  const line = v.line > 0 ? `<path class="c-route" opacity="${f(v.line)}" d="M${x0} ${y0}L${f(x0 + (x1 - x0) * v.line)} ${f(y0 + (y1 - y0) * v.line)}"/>` : '';
  // The declination diagram, as printed in a map's margin: the map's north, and magnetic north beside it.
  const mn = rad(v.decl * 2.4); // drawn wider than it is, so it reads at this size
  const mark =
    v.mark > 0
      ? `<g opacity="${f(v.mark)}"><path class="c-north" d="M16 30V12"/><path class="c-star" d="M16 9.4L16.7 11.1L18.5 11.1L17.1 12.2L17.6 14L16 12.9L14.4 14L14.9 12.2L13.5 11.1L15.3 11.1Z"/><path class="c-mn" d="M16 30L${f(16 + 18 * Math.sin(mn))} ${f(30 - 18 * Math.cos(mn))}"/><text class="c-mn-label" x="${f(16 + 21 * Math.sin(mn))}" y="${f(31 - 21 * Math.cos(mn))}">MN</text></g>`
      : '';
  return (
    `<path class="c-ground" d="M0 0H100V100H0Z"/><rect class="c-map" x="4" y="4" width="92" height="92" rx="2"/>` +
    `<path class="c-lake" d="M60 64C66 58 78 60 82 66C86 73 80 80 72 79C64 78 56 70 60 64Z"/>` +
    `<path class="c-contour" d="M58 38C58 28 74 24 80 32C86 40 78 48 68 46C62 45 58 43 58 38ZM63 37C64 32 72 30 75 35C78 40 72 43 67 41C64 40 63 39 63 37Z"/>` +
    `<path class="c-grid" d="${grid}"/><path class="c-grid-row" d="${rows}"/>` +
    `<path class="c-map-n" d="M88 18V8M85.6 11.4L88 8L90.4 11.4"/><text class="c-map-n-label" x="88" y="23">N</text>` +
    mark +
    line +
    `<path class="c-you" d="M${x0} ${y0 - 3.4}L${x0 + 3} ${y0 + 2}H${x0 - 3}Z"/>` +
    `<circle class="c-goal" cx="${x1}" cy="${y1}" r="2.6"/>`
  );
}

/** A compass skill's picture at view `v`. */
export function compassArt(v: View, landmarks: readonly Landmark[] = []): string {
  const back = v.scene === 'map' ? mapSvg(v) : fieldSvg(v, landmarks);
  return `<svg class="knot-art compass-art" viewBox="0 0 100 100" aria-hidden="true">${back}${compassSvg(v)}</svg>`;
}
