import { describe, expect, it } from 'vitest';
import { KNOTS, TASKS, type Knot } from './knots';
import { crossings } from './rope';
import { stepEnds } from './draw';

/** Over (O) or under (U) at each crossing, in order along one rope. */
function pattern(k: Knot, rope = 0): string {
  return crossings(k.ropes)
    .flatMap((c) => [
      ...(c.top.rope === rope ? [{ at: c.top.at, s: 'O' }] : []),
      ...(c.bottom.rope === rope ? [{ at: c.bottom.at, s: 'U' }] : []),
    ])
    .sort((a, b) => a.at - b.at)
    .map((c) => c.s)
    .join('');
}

const knot = (id: string) => KNOTS.find((k) => k.id === id)!;

describe('the knots', () => {
  it('are the everyday ten, the camping and canoeing knots, then the fishing knots', () => {
    expect(KNOTS.map((k) => k.name)).toEqual([
      'Square knot',
      'Bowline',
      'Clove hitch',
      'Two half hitches',
      'Figure-eight stopper',
      'Figure-eight loop',
      'Sheet bend',
      'Taut-line hitch',
      'Trucker’s hitch',
      'Cleat hitch',
      'Round turn and two half hitches',
      'Anchor bend',
      'Timber hitch',
      'Rolling hitch',
      'Prusik knot',
      'Improved clinch knot',
      'Palomar knot',
      'Uni knot',
      'Snell knot',
    ]);
    expect(new Set(KNOTS.map((k) => k.id)).size).toBe(KNOTS.length);
  });

  it.each(KNOTS)('$name has its uses, a way to remember it, and steps that finish the rope', (k) => {
    expect(k.uses.length).toBeGreaterThanOrEqual(3);
    expect(k.remember.length).toBeGreaterThan(20);
    expect(k.tightText).toBeTruthy();
    const ends = stepEnds(k);
    // Each step lays more rope, except one that moves the rope already laid.
    expect(ends.every((e, i) => (k.steps[i].pose ? e === ends[i - 1] : e > (ends[i - 1] ?? 0)))).toBe(true);
    for (const s of k.steps.filter((s) => s.pose)) expect(s.pose!.map((p) => p.length)).toEqual(k.ropes.map((r) => r.points.length));
    expect(ends.at(-1)).toBeCloseTo(1, 5);
  });

  it('each job has knots for it, and each knot is good for some job', () => {
    for (const t of TASKS) expect(KNOTS.some((k) => k.tasks.includes(t.id)), t.label).toBe(true);
    for (const k of KNOTS) expect(k.tasks.length, k.name).toBeGreaterThan(0);
  });

  it.each(KNOTS)('$name only names points its ropes have', (k) => {
    for (const r of k.ropes) {
      const last = r.points.length - 1;
      for (const [a, b] of [...(r.over ?? []), ...(r.under ?? []), ...(r.behind ?? [])]) {
        expect(a).toBeGreaterThanOrEqual(0);
        expect(b).toBeLessThanOrEqual(last);
        expect(a).toBeLessThan(b);
      }
    }
    for (const s of k.steps) expect(s.at).toBeLessThanOrEqual(k.ropes[s.rope ?? 0].points.length - 1);
  });
});

// Which piece goes over at each crossing is what makes each knot that knot. These pin the
// patterns checked by eye and by hand against how each knot is tied (docs/DESIGN.md).
describe('crossings', () => {
  it('the figure-eight alternates over and under all the way along', () => {
    expect(pattern(knot('figure8'))).toBe('OUOUOUOU');
    expect(pattern(knot('figure8loop'))).toBe('OUOUOUOU');
  });

  it('the square knot: each rope goes the same way past both parts of the other', () => {
    // Blue's two parts both cross over yellow's bend; yellow's both pass under then over blue.
    expect(pattern(knot('square'), 0)).toBe('UOUUOU');
    expect(pattern(knot('square'), 1)).toBe('OUOOUO');
  });

  it('the bowline: up through the hole, behind the tree, back down the hole', () => {
    expect(pattern(knot('bowline'))).toBe('OUUOOUOUUOUOOU');
  });

  it('the half hitches alternate: over the line, behind it, and back out over the rope below', () => {
    expect(pattern(knot('clove'))).toBe('OU');
    // Tucked under the rope below instead, the end would just pull out.
    expect(pattern(knot('halfhitches'))).toBe('UOUOUOUOUOUO');
    expect(pattern(knot('tautline'))).toBe('UOUOUOUOUOUOUOUO');
    expect(pattern(knot('trucker'))).toBe('OUOUOUOUUOOUUO');
    expect(pattern(knot('cleat'))).toBe('UUUUUUOOOOOOUO');
  });

  it('the camping and canoeing knots', () => {
    // The same hitches as two half hitches: the round turn only crosses the post.
    expect(pattern(knot('roundturn'))).toBe(pattern(knot('halfhitches')));
    // Around the line, then under both turns (but over the piece behind the ring), then a half hitch.
    expect(pattern(knot('anchor'))).toBe('UOUOOUOOUUOUUOUO');
    // Around the line, then twists that go over then under their own rope.
    expect(pattern(knot('timber'))).toBe('UOUOUOUOOUUOUOUO');
    // Both turns pass inside the line; the end crosses back over and tucks under that crossing.
    expect(pattern(knot('rolling'))).toBe('OOOOUUUUUUUUOOOOOU');
    // The loop (laid first) is crossed by the wraps hooking through it: two in and back out,
    // then the end on through.
    expect(pattern(knot('prusik'))).toBe('UUUUUOOOOO');
  });

  it('the fishing knots: turns go over then under, tucks go through their loops', () => {
    expect(pattern(knot('clinch'))).toBe('OUOUOUOUOUUOUUOUOUOUOUOUOOUOOU');
    expect(pattern(knot('palomar'))).toBe('OUOUOU'); // a true overhand, tied in doubled line
    expect(pattern(knot('uni'))).toBe('UOUOUOUOUOUUOUOUOUOUOOUOOUUOOUUOOUUOOUUOOUUO');
    expect(pattern(knot('snell'))).toBe('UOUOUOUOUOUOUOOUUOOUUOOUUOOUUOOUUOOUOUOUOUOUOU');
  });

  it('the sheet bend: the thin rope goes round behind the U and tucks under itself', () => {
    expect(pattern(knot('sheetbend'), 0)).toBe('OUOUUO');
    expect(pattern(knot('sheetbend'), 1)).toBe('UOOUUOUO');
  });
});
