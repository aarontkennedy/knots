// Compass skills: what each is for, a way to remember it, and its steps, each one a picture of
// a baseplate compass that the next step turns (the dial, the compass, or you).
// Bearings are in degrees clockwise from north.

/** The parts a step can point out: the rest fade back. */
export type Part = 'plate' | 'arrow' | 'dial' | 'index' | 'needle' | 'shed';

/** Something on the horizon, at a bearing from you. */
export interface Landmark {
  kind: 'hill' | 'tree' | 'tower';
  bearing: number;
}

/** What a step shows. Each step changes only what it names; the rest carries on. */
export interface View {
  /** Out in the open, looking down at the compass in your hand (you face up the page), or on a map (north up). */
  scene: 'field' | 'map';
  /** In the field, the bearing you face: the land and the needle turn around you as you turn. */
  facing: number;
  /** The bearing set on the dial, read at the index line. */
  dial: number;
  /** On a map, the way the compass points (its direction-of-travel arrow). */
  plate: number;
  /** On a map, where the middle of the dial is, and how big the compass is drawn. */
  at: readonly [number, number];
  size: number;
  /** How much of the compass, the line on the map, the declination mark and the line ahead show (0 to 1). */
  compass: number;
  line: number;
  mark: number;
  ahead: number;
  /** Magnetic north's bearing from the map's north (east is plus). */
  decl: number;
  highlight?: Part;
}

export interface CompassStep {
  text: string;
  view?: Partial<View>;
}

export interface Skill {
  id: string;
  name: string;
  summary: string;
  uses: string[];
  remember: string;
  landmarks?: Landmark[];
  start: Partial<View>;
  steps: CompassStep[];
}

/** On the map: you, where you're going, and the line between (its bearing, and the compass laid along it). */
export const MAP_FROM = [30, 82] as const;
export const MAP_TO = [70, 34.3] as const;
export const MAP_BEARING = 40;

const FIELD: View = { scene: 'field', facing: 0, dial: 0, plate: 0, at: [50, 70], size: 1.2, compass: 1, line: 0, mark: 0, ahead: 0, decl: 0 };

/** Where the compass lies on the map with its long edge along the line, the arrow toward where you're going. */
function alongLine(size: number): Partial<View> {
  const mid = [(MAP_FROM[0] + MAP_TO[0]) / 2, (MAP_FROM[1] + MAP_TO[1]) / 2];
  const a = (MAP_BEARING * Math.PI) / 180;
  // The left edge is 15 from the dial's middle, and the baseplate's middle 6 ahead of it.
  const [dx, dy] = [15 * size, 6 * size];
  return { scene: 'map', plate: MAP_BEARING, size, at: [mid[0] + dx * Math.cos(a) - dy * Math.sin(a), mid[1] + dx * Math.sin(a) + dy * Math.cos(a)] };
}

export const SKILLS: Skill[] = [
  {
    id: 'parts',
    name: 'Parts of a compass',
    summary: 'What each part of a baseplate compass does, and the names the other skills use.',
    uses: ['Knowing what to turn and what to read', 'Choosing a compass: a baseplate with a turning dial does everything here', 'Following map and compass instructions'],
    remember: 'The arrow on the baseplate points where you go; the red end of the needle points north; the dial turns, and you read it at the index line.',
    start: { facing: 300, dial: 0 },
    steps: [
      { text: 'The baseplate: clear, so a map shows through, with rulers along its edges.', view: { highlight: 'plate' } },
      { text: 'The direction-of-travel arrow points the way you’re going.', view: { highlight: 'arrow' } },
      { text: 'The dial turns, and is marked in degrees all the way round.', view: { highlight: 'dial', dial: 50 } },
      { text: 'You read the bearing set on the dial at the index line.', view: { highlight: 'index' } },
      { text: 'The needle swings to point its red end at magnetic north.', view: { highlight: 'needle' } },
      { text: 'The orienting arrow and lines turn with the dial. Red end in the orienting arrow is called “red in the shed”.', view: { highlight: 'shed', facing: 50 } },
    ],
  },
  {
    id: 'north',
    name: 'Find north',
    summary: 'Which way is north, and from that, east, south and west.',
    uses: ['Getting your bearings at camp or a trailhead', 'Lining up a map with the land', 'Knowing where the sun will rise and set'],
    remember: 'Dial to N, then turn yourself until the red is in the shed. The arrow points north.',
    start: { facing: 120, dial: 210 },
    steps: [
      { text: 'Hold the compass flat in front of you, away from metal, phones and car keys.' },
      { text: 'Turn the dial so N is at the index line.', view: { dial: 0 } },
      { text: 'Turn yourself, not the compass, until the red end of the needle sits in the orienting arrow.', view: { facing: 0 } },
      { text: 'The direction-of-travel arrow now points to magnetic north. East is to your right.', view: { highlight: 'arrow' } },
    ],
  },
  {
    id: 'take',
    name: 'Take a bearing',
    summary: 'The bearing to something you can see, to find it again or show it on a map.',
    uses: ['Heading for a hill or a lookout you can see now, before trees hide it', 'Finding where you are on a map from two landmarks', 'Noting the way back to camp'],
    remember: 'Point the arrow at it, turn the dial until red is in the shed, read the index line.',
    landmarks: [{ kind: 'hill', bearing: 60 }, { kind: 'tree', bearing: 330 }, { kind: 'tower', bearing: 120 }],
    start: { facing: 15, dial: 0 },
    steps: [
      { text: 'Face the landmark, and point the direction-of-travel arrow straight at it.', view: { facing: 60, ahead: 1 } },
      { text: 'Holding the compass still, turn the dial until the orienting arrow lines up under the red end of the needle.', view: { dial: 60 } },
      { text: 'Read the bearing at the index line: 60°.', view: { highlight: 'index' } },
    ],
  },
  {
    id: 'follow',
    name: 'Follow a bearing',
    summary: 'Walk or paddle in a straight line on a bearing, even when you can’t see where you’re going.',
    uses: ['Crossing woods, fog or open water toward a place on the map', 'Going back to a landmark whose bearing you took', 'Keeping a straight line when the trail is gone'],
    remember: 'Set the bearing, turn yourself until red is in the shed, then walk to something the arrow points at. Check again there.',
    landmarks: [{ kind: 'tree', bearing: 135 }, { kind: 'hill', bearing: 200 }, { kind: 'tower', bearing: 90 }],
    start: { facing: 210, dial: 0 },
    steps: [
      { text: 'Turn the dial to set your bearing at the index line: 135°.', view: { dial: 135 } },
      { text: 'Hold the compass flat in front of you, and turn yourself until the red end of the needle sits in the orienting arrow.', view: { facing: 135 } },
      { text: 'Pick something the arrow points at, such as a tree, and walk to it. Check the compass again there, and pick the next.', view: { ahead: 1 } },
    ],
  },
  {
    id: 'back',
    name: 'Go back the way you came',
    summary: 'The bearing home: the opposite of the one that brought you here.',
    uses: ['Getting back to camp, the car or the canoe', 'Turning back in bad weather', 'Retracing a bearing to check it'],
    remember: 'Add 180° to your bearing, or take 180° away if it’s more than 180°.',
    landmarks: [{ kind: 'tree', bearing: 135 }, { kind: 'tower', bearing: 315 }, { kind: 'hill', bearing: 250 }],
    start: { facing: 135, dial: 135 },
    steps: [
      { text: 'You came out on 135°.' },
      { text: 'Add 180°, or take 180° away if your bearing is more than 180°: 135° + 180° = 315°. Set that at the index line.', view: { dial: 315 } },
      { text: 'Turn yourself until the red end of the needle sits in the orienting arrow, and walk the way the arrow points.', view: { facing: 315, ahead: 1 } },
    ],
  },
  {
    id: 'map',
    name: 'Take a bearing from a map',
    summary: 'The bearing to somewhere on the map, to follow on the ground.',
    uses: ['Heading for a lake, a campsite or a road you can’t see', 'Planning a route across country before you set out', 'Finding a bearing for each leg of a route'],
    remember: 'Edge along the line, arrow toward where you’re going. Turn the dial until its lines run with the map’s north–south lines, N to north. Ignore the needle.',
    start: { ...alongLine(0.72), compass: 0, line: 0, dial: 330 },
    steps: [
      { text: 'Draw a line on the map from where you are to where you’re going.', view: { line: 1 } },
      { text: 'Lay the compass with one long edge along the line, the direction-of-travel arrow toward where you’re going.', view: { compass: 1 } },
      { text: 'Turn the dial until its orienting lines run with the map’s north–south lines, N toward the top of the map. Ignore the needle.', view: { dial: MAP_BEARING } },
      { text: 'Read the bearing at the index line: 40°. Adjust it for declination if your area needs it, then follow it.', view: { highlight: 'index' } },
    ],
  },
  {
    id: 'declination',
    name: 'Adjust for declination',
    summary: 'Correcting for the difference between the map’s north and the needle’s.',
    uses: ['Following a bearing taken from a map', 'Plotting a bearing taken in the field on a map', 'Anywhere the difference is more than a few degrees'],
    remember: 'Map to compass: east is least, west is best. Compass to map, do the opposite. Or set the declination on your compass, if it has the adjustment, and skip the sums.',
    start: { ...alongLine(0.72), line: 1, dial: MAP_BEARING, decl: 10 },
    steps: [
      { text: 'The map shows its declination: how far magnetic north, where the needle points, is from the map’s north. Here it’s 10° east.', view: { mark: 1 } },
      { text: 'With east declination, take it away (east is least): 40° on the map is 40° − 10° = 30° to follow.', view: { dial: 30 } },
      { text: 'With west declination, add it (west is best): 40° on the map would be 40° + 10° = 50°.', view: { decl: -10, dial: 50 } },
    ],
  },
];

/** The view at each step's end: each step carries on from the one before. */
export function views(skill: Skill): View[] {
  const out: View[] = [];
  let v: View = { ...FIELD, ...skill.start, highlight: undefined };
  const first = v;
  for (const s of skill.steps) {
    v = { ...v, highlight: undefined, ...s.view };
    out.push(v);
  }
  return [first, ...out];
}

/** Turns the short way round from one bearing to another. */
const turn = (a: number, b: number, f: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * f;
const mix = (a: number, b: number, f: number) => a + (b - a) * f;

/** Part-way (`f`, 0 to 1) from one view to the next. The highlight shows from the start. */
export function between(a: View, b: View, f: number): View {
  return {
    ...b,
    facing: turn(a.facing, b.facing, f),
    dial: turn(a.dial, b.dial, f),
    plate: turn(a.plate, b.plate, f),
    at: [mix(a.at[0], b.at[0], f), mix(a.at[1], b.at[1], f)],
    size: mix(a.size, b.size, f),
    compass: mix(a.compass, b.compass, f),
    line: mix(a.line, b.line, f),
    mark: mix(a.mark, b.mark, f),
    ahead: mix(a.ahead, b.ahead, f),
    decl: mix(a.decl, b.decl, f),
  };
}

/** Where the needle's red end points on the page: north, turned as you turn (or as the map's declination says). */
export const needleAngle = (v: View) => (v.scene === 'field' ? -v.facing : v.decl);

/** Where the orienting arrow points on the page: the dial's N. */
export const shedAngle = (v: View) => (v.scene === 'field' ? 0 : v.plate) - v.dial;

/** Whether the red end of the needle sits in the orienting arrow. */
export const redInShed = (v: View) => Math.abs(((((needleAngle(v) - shedAngle(v)) % 360) + 540) % 360) - 180) < 0.5;
