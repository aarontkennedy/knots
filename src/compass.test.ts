import { describe, expect, it } from 'vitest';
import { between, MAP_BEARING, MAP_FROM, MAP_TO, needleAngle, redInShed, SKILLS, views } from './compass';
import { compassArt } from './compassDraw';
import { frameAt, totalOf, TURN_MS } from './compassPage';
import { PAUSE_MS } from './player';

const skill = (id: string) => SKILLS.find((s) => s.id === id)!;
const last = (id: string) => views(skill(id)).at(-1)!;

describe('the compass skills', () => {
  it('each has its uses, a way to remember it, and steps', () => {
    expect(new Set(SKILLS.map((s) => s.id)).size).toBe(SKILLS.length);
    for (const s of SKILLS) {
      expect(s.uses.length, s.id).toBeGreaterThanOrEqual(3);
      expect(s.remember.length, s.id).toBeGreaterThan(20);
      expect(s.steps.length, s.id).toBeGreaterThan(0);
    }
  });

  it('ends each skill in the field with red in the shed, facing the bearing on the dial', () => {
    for (const id of ['north', 'take', 'follow', 'back']) {
      const v = last(id);
      expect(redInShed(v), id).toBe(true);
      expect(v.facing, id).toBe(v.dial);
    }
    expect(last('north').dial).toBe(0);
    expect(last('take').dial).toBe(60);
    expect(last('back').dial).toBe((135 + 180) % 360);
  });

  it('lays the compass on the map along the line, set to the line’s bearing', () => {
    const [dx, dy] = [MAP_TO[0] - MAP_FROM[0], MAP_FROM[1] - MAP_TO[1]];
    expect((Math.atan2(dx, dy) * 180) / Math.PI).toBeCloseTo(MAP_BEARING, 0);
    const v = last('map');
    expect(v.plate).toBe(MAP_BEARING);
    expect(v.dial).toBe(MAP_BEARING);
    // The compass's left edge (15 from the dial's middle, across the compass) is on the line.
    const a = (MAP_BEARING * Math.PI) / 180;
    const edge = [v.at[0] - 15 * v.size * Math.cos(a), v.at[1] - 15 * v.size * Math.sin(a)];
    const cross = (edge[0] - MAP_FROM[0]) * -dy - (edge[1] - MAP_FROM[1]) * dx;
    expect(Math.abs(cross) / Math.hypot(dx, dy)).toBeLessThan(0.01);
  });

  it('takes east declination away and adds west, map to compass', () => {
    const [, east, west] = views(skill('declination')).slice(1);
    expect(east).toMatchObject({ decl: 10, dial: MAP_BEARING - 10 });
    expect(west).toMatchObject({ decl: -10, dial: MAP_BEARING + 10 });
  });

  it('turns the short way round, and the needle with you', () => {
    const [a, b] = [last('take'), { ...last('take'), facing: 350, dial: 350 }];
    expect(between({ ...a, facing: 10 }, b, 0.5).facing).toBeCloseTo(0);
    expect(needleAngle({ ...a, facing: 90 })).toBe(-90);
    expect(needleAngle({ ...last('map'), decl: 10 })).toBe(10);
  });
});

describe('the drawings', () => {
  it('draw every step of every skill', () => {
    for (const s of SKILLS)
      for (const v of views(s)) {
        const svg = compassArt(v, s.landmarks);
        expect(svg, s.id).not.toContain('NaN');
        expect(svg).toMatch(/^<svg class="knot-art compass-art"/);
      }
  });

  it('fade all but the part a step points out, and ring a small one', () => {
    const v = views(skill('parts'))[4]; // the index line
    const svg = compassArt(v);
    expect(svg.match(/class="c-dim"/g)).toHaveLength(5);
    expect(svg).toContain('class="c-ring"');
    expect(compassArt({ ...v, highlight: undefined })).not.toContain('c-dim');
  });

  it('show the land you face, the map and its declination mark', () => {
    expect(compassArt(last('take'), skill('take').landmarks)).toContain('c-hill');
    expect(compassArt(last('map'))).toContain('c-route');
    expect(compassArt(last('declination'))).toContain('MN');
    expect(compassArt({ ...last('map'), compass: 0 })).not.toContain('c-plate');
  });
});

describe('playing a skill', () => {
  it('turns through each step, then pauses', () => {
    const s = skill('take');
    expect(totalOf(s)).toBe(2 * (TURN_MS + PAUSE_MS) + TURN_MS);
    expect(frameAt(s, 0)).toMatchObject({ step: 0, view: { facing: 15 } });
    expect(frameAt(s, TURN_MS).view.facing).toBe(60);
    expect(frameAt(s, TURN_MS + PAUSE_MS / 2)).toMatchObject({ step: 0, view: { dial: 0 } });
    expect(frameAt(s, TURN_MS + PAUSE_MS + TURN_MS / 2).view.dial).toBeCloseTo(30);
    expect(frameAt(s, totalOf(s))).toMatchObject({ step: 2, view: { dial: 60, highlight: 'index' } });
  });
});
