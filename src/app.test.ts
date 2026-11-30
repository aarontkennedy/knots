import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getView, startApp } from './app';
import { KNOTS } from './knots';
import { SKILLS } from './compass';

let stop = () => {};
const root = () => document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root().querySelector<T>(sel)!;
const click = (sel: string) => $(sel).click();
const go = (hash: string) => {
  location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

beforeEach(async () => {
  // Changing location.hash fires hashchange later: let any from the last test go by first.
  await new Promise((r) => setTimeout(r, 0));
  // Steps show finished at once, as for someone who asks for less motion.
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
  document.body.innerHTML = '<div id="app"></div>';
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

describe('the list', () => {
  it('shows every knot with its picture, linking to its page', () => {
    stop = startApp(root());
    const cards = root().querySelectorAll<HTMLAnchorElement>('.knot-card');
    expect(cards).toHaveLength(KNOTS.length);
    expect(cards[1].getAttribute('href')).toBe('#/k/bowline');
    expect(cards[1].textContent).toContain('Bowline');
    expect(cards[1].querySelector('svg')).not.toBeNull();
    expect(document.title).toBe('Knots & Compass');
  });

  it('filters the knots by the job you need done, and keeps the filter', () => {
    stop = startApp(root());
    const shown = () => [...root().querySelectorAll<HTMLElement>('.knot-list li')].filter((li) => !li.hidden).map((li) => li.querySelector('.knot-card-name')!.textContent);
    expect(shown()).toHaveLength(KNOTS.length);
    expect($('[data-filter="all"]').getAttribute('aria-pressed')).toBe('true');
    click('[data-filter="join"]');
    expect(shown()).toEqual(['Square knot', 'Sheet bend', 'Uni knot']);
    // The easiest knots for the job come first.
    click('[data-filter="tie"]');
    expect(shown()).toEqual([
      'Clove hitch', 'Two half hitches', 'Cleat hitch', 'Round turn and two half hitches', 'Timber hitch',
      'Bowline', 'Taut-line hitch', 'Anchor bend', 'Rolling hitch',
    ]);
    click('[data-filter="join"]');
    expect($('[data-filter="join"]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-filter="all"]').getAttribute('aria-pressed')).toBe('false');
    go('#/k/square');
    go('#/');
    expect(shown()).toHaveLength(3);
    click('[data-filter="all"]');
    expect(shown()).toEqual(KNOTS.map((k) => k.name));
  });

  it('offers text and email links when the phone has no share sheet', async () => {
    stop = startApp(root());
    const menu = $('[data-share-menu]');
    expect(menu.hidden).toBe(true);
    click('[data-share]');
    await vi.waitFor(() => expect(menu.hidden).toBe(false));
    expect($('[data-share]').getAttribute('aria-expanded')).toBe('true');
    expect($('.share-menu a').getAttribute('href')).toMatch(/^sms:\?&body=/);
    click('[data-share]');
    await vi.waitFor(() => expect(menu.hidden).toBe(true));
  });

  it('opens the share sheet when the phone has one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    stop = startApp(root());
    click('[data-share]');
    await vi.waitFor(() => expect(share).toHaveBeenCalled());
    expect($('[data-share-menu]').hidden).toBe(true);
    Reflect.deleteProperty(navigator, 'share');
  });

  it('has Settings and About buttons, named for screen readers', () => {
    stop = startApp(root());
    expect($('[aria-label="Settings"]').getAttribute('href')).toBe('#/settings');
    expect($('[aria-label="About"]').getAttribute('href')).toBe('#/about');
  });

  it('is where an unknown address goes', () => {
    location.hash = '#/k/nope';
    stop = startApp(root());
    expect($('h1').textContent).toBe('Knots');
  });
});

describe('a knot page', () => {
  const open = (id: string) => {
    stop = startApp(root());
    go(`#/k/${id}`);
  };
  const caption = () => $('[data-caption]').textContent;
  const count = () => $('[data-count]').textContent;

  it('shows the knot, its uses and a way to remember it', () => {
    open('bowline');
    const k = KNOTS[1];
    expect($('h1').textContent).toBe('Bowline');
    expect(document.title).toBe('Bowline - Knots & Compass');
    expect(root().querySelectorAll('.uses li')).toHaveLength(k.uses.length);
    expect($('.remember').textContent).toBe(k.remember);
    expect($('.not-for')).toBeNull();
  });

  it('says what a knot is not for, when it has that', () => {
    open('square');
    expect([...root().querySelectorAll('.not-for li')].map((li) => li.textContent)).toEqual(['Joining two ropes that will take a load']);
    expect([...root().querySelectorAll('section h2')].map((h) => h.textContent)).toEqual(['What it’s for', 'Not for', 'Remember it']);
    expect($('.back').getAttribute('href')).toBe('#/');
  });

  const label = (sel: string) => $(sel).getAttribute('aria-label');

  it('starts on the first step of the knot alone', () => {
    open('figure8');
    expect($('[data-view="knot"]').getAttribute('aria-pressed')).toBe('true');
    expect(count()).toBe('Step 1 of 4');
    expect(caption()).toBe(KNOTS[4].steps[0].text);
    expect($<HTMLButtonElement>('[data-back]').disabled).toBe(true);
    expect(label('[data-play]')).toBe('Play');
    expect($('[data-scene]').textContent).toBe('');
    expect($('[data-art] svg')).not.toBeNull();
  });

  it('steps forward to the pull tight and back again', () => {
    open('figure8');
    const k = KNOTS[4];
    click('[data-next]');
    expect(count()).toBe('Step 2 of 4');
    expect(caption()).toBe(k.steps[1].text);
    click('[data-next]');
    click('[data-next]');
    expect(count()).toBe('Step 4 of 4: pull tight');
    expect(caption()).toBe(k.tightText);
    click('[data-back]');
    expect(count()).toBe('Step 3 of 4');
    click('[data-again]');
    expect(count()).toBe('Step 3 of 4');
    // Next on the last step goes back to the first.
    click('[data-next]');
    click('[data-next]');
    expect(count()).toBe('Step 1 of 4');
  });

  it('plays straight through, and plays again from the start at the end', () => {
    open('figure8');
    // With less motion it plays to the end at once.
    click('[data-play]');
    expect(count()).toBe('Step 4 of 4: pull tight');
    expect(label('[data-play]')).toBe('Play again');
    expect($<HTMLButtonElement>('[data-next]').disabled).toBe(false);
    click('[data-back]');
    expect(count()).toBe('Step 3 of 4');
    expect(label('[data-play]')).toBe('Play');
  });

  it('pauses, carries on, and stops when stepping', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('requestAnimationFrame', undefined);
    vi.useFakeTimers();
    open('square');
    vi.advanceTimersByTime(5000);
    expect(count()).toBe('Step 1 of 4');
    click('[data-play]');
    expect(label('[data-play]')).toBe('Pause');
    expect($('[data-play] .fill')).not.toBeNull();
    vi.advanceTimersByTime(3000);
    click('[data-play]');
    expect(label('[data-play]')).toBe('Play');
    const paused = count();
    vi.advanceTimersByTime(20000);
    expect(count()).toBe(paused);
    click('[data-play]');
    vi.advanceTimersByTime(30000);
    expect(count()).toBe('Step 4 of 4: pull tight');
    expect(label('[data-play]')).toBe('Play again');
    click('[data-play]');
    vi.advanceTimersByTime(100);
    expect(count()).toBe('Step 1 of 4');
    // Next stops playing: it shows the one step.
    click('[data-next]');
    expect(label('[data-play]')).toBe('Play');
    vi.advanceTimersByTime(30000);
    expect(count()).toBe('Step 2 of 4');
  });
});

describe('the tabs', () => {
  const tabs = () => [...root().querySelectorAll<HTMLAnchorElement>('.tabbar a')].map((a) => [a.textContent, a.getAttribute('href'), a.getAttribute('aria-current')]);

  it('show Knots and Compass along the bottom of each list, marking the one you’re on', () => {
    stop = startApp(root());
    expect(tabs()).toEqual([['Knots', '#/', 'page'], ['Compass', '#/compass', null]]);
    go('#/compass');
    expect(tabs()).toEqual([['Knots', '#/', null], ['Compass', '#/compass', 'page']]);
    expect($('h1').textContent).toBe('Compass');
    expect(document.title).toBe('Compass - Knots & Compass');
    go('#/k/bowline');
    expect(root().querySelector('.tabbar')).toBeNull();
  });

  it('list the compass skills, each linking to its page', () => {
    stop = startApp(root());
    go('#/compass');
    const cards = root().querySelectorAll<HTMLAnchorElement>('.knot-card');
    expect(cards).toHaveLength(SKILLS.length);
    expect(cards[2].getAttribute('href')).toBe('#/c/take');
    expect(cards[2].textContent).toContain('Take a bearing');
    expect(cards[2].querySelector('svg.compass-art')).not.toBeNull();
  });

  it('send Settings and About back to the tab they came from', () => {
    stop = startApp(root());
    go('#/compass');
    go('#/settings');
    expect($('.back-icon').getAttribute('href')).toBe('#/compass');
    expect($('.back-icon').getAttribute('aria-label')).toBe('Back to compass');
    go('#/');
    go('#/about');
    expect($('.back-icon').getAttribute('href')).toBe('#/');
  });
});

describe('a compass skill', () => {
  it('shows its steps, its uses and a way to remember it, and steps through', () => {
    stop = startApp(root());
    go('#/c/take');
    const s = SKILLS.find((x) => x.id === 'take')!;
    expect($('h1').textContent).toBe('Take a bearing');
    expect(document.title).toBe('Take a bearing - Knots & Compass');
    expect($('.back').getAttribute('href')).toBe('#/compass');
    expect(root().querySelectorAll('.uses li')).toHaveLength(s.uses.length);
    expect($('.remember').textContent).toBe(s.remember);
    expect($('[data-count]').textContent).toBe('Step 1 of 3');
    expect($('[data-caption]').textContent).toBe(s.steps[0].text);
    expect($<HTMLButtonElement>('[data-back]').disabled).toBe(true);
    click('[data-next]');
    click('[data-next]');
    expect($('[data-count]').textContent).toBe('Step 3 of 3');
    expect($('[data-art] svg').classList.contains('compass-art')).toBe(true);
    click('[data-again]');
    expect($('[data-count]').textContent).toBe('Step 3 of 3');
    click('[data-back]');
    expect($('[data-count]').textContent).toBe('Step 2 of 3');
    click('[data-next]');
    click('[data-next]'); // past the last step: back to the first
    expect($('[data-count]').textContent).toBe('Step 1 of 3');
  });

  it('plays straight through, and plays again from the start', () => {
    stop = startApp(root());
    go('#/c/north');
    click('[data-play]');
    expect($('[data-count]').textContent).toBe('Step 4 of 4');
    expect($('[data-play]').getAttribute('aria-label')).toBe('Play again');
    click('[data-play]');
    expect($('[data-count]').textContent).toBe('Step 4 of 4');
  });

  it('goes back to the list for a skill it doesn’t have', () => {
    stop = startApp(root());
    go('#/c/nope');
    expect($('h1').textContent).toBe('Knots');
  });
});

describe('Settings and About', () => {
  it('chooses light or dark, showing the choice', () => {
    stop = startApp(root());
    go('#/settings');
    expect($('h1').textContent).toBe('Settings');
    expect(document.title).toBe('Settings - Knots & Compass');
    expect($('[data-appearance="auto"]').getAttribute('aria-pressed')).toBe('true');
    click('[data-appearance="dark"]');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect($('[data-appearance="dark"]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-appearance="auto"]').getAttribute('aria-pressed')).toBe('false');
    click('[data-appearance="auto"]');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect($('.back-icon').getAttribute('href')).toBe('#/');
  });

  it('shows the About page', () => {
    stop = startApp(root());
    go('#/about');
    expect($('h1').textContent).toBe('About');
    expect(document.title).toBe('About - Knots & Compass');
    expect($('.about').textContent).toContain('Add it to your phone');
  });
});

describe('in use', () => {
  it('shows the knot zoomed out where it\u2019s used, keeping the step, and remembers the choice', () => {
    stop = startApp(root());
    go('#/k/figure8');
    click('[data-next]');
    click('[data-view="scene"]');
    expect(getView()).toBe('scene');
    expect($('[data-scene]').textContent).toMatch(/^In use: .*pulley block/);
    expect($('[data-art] svg').classList.contains('scene-art')).toBe(true);
    expect($('[data-count]').textContent).toBe('Step 2 of 4');
    click('[data-view="scene"]'); // already chosen: nothing changes
    click('[data-play]');
    expect($('[data-count]').textContent).toBe('Step 4 of 4: pull tight');
    click('[data-view="knot"]');
    expect(getView()).toBe('knot');
    expect($('[data-scene]').textContent).toBe('');
    expect($('[data-art] svg').classList.contains('scene-art')).toBe(false);
    expect($('[data-count]').textContent).toBe('Step 4 of 4: pull tight');
  });

  it('opens in use when that was the last choice', () => {
    localStorage.setItem('knots:mode', 'scene');
    stop = startApp(root());
    go('#/k/cleat');
    expect($('[data-view="scene"]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-scene]').textContent).toBe('In use: A boat tied up to a cleat on the dock.');
    expect($('[data-count]').textContent).toBe('Step 1 of 4');
  });
});

describe('getView', () => {
  it('defaults to the knot alone, also for the old step and play choices, and when storage is blocked', () => {
    expect(getView()).toBe('knot');
    localStorage.setItem('knots:mode', 'play');
    expect(getView()).toBe('knot');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(getView()).toBe('knot');
  });

  it('still switches views when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    stop = startApp(root());
    go('#/k/clove');
    click('[data-view="scene"]');
    expect($('[data-view="scene"]').getAttribute('aria-pressed')).toBe('true');
  });
});
