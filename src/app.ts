// The app: two tabs, Knots and Compass. Knots is a list of knots, and a page for each that
// shows how to tie it (the knot alone, or zoomed out where it's used: the choice is
// remembered; stepped through or played straight through), what it's for and how to remember
// it. Compass is the same for compass skills (src/compassPage.ts).
import { KNOTS, TASKS, type Knot, type Task } from './knots';
import { knotSvg } from './draw';
import { SCENES, sceneSvg } from './scenes';
import { frameAt, run, timeline, type Segment } from './player';
import { mountAbout } from './about';
import { BACK_ICON, COMPASS_TAB_ICON, GEAR_ICON, INFO_ICON, KNOT_TAB_ICON, NEXT_ICON, PAUSE_ICON, PLAY_ICON, PREV_ICON, REPLAY_ICON, SHARE_ICON } from './icons';
import { CHEVRON, esc } from './html';
import { SKILLS } from './compass';
import { APP } from './share';
import { compassListHtml, SkillPage } from './compassPage';
import { openShareSheet, shareLinks } from './share';
import { getAppearance, setAppearance, type Appearance } from './theme';

/** What the knot page shows: the knot alone, or the knot where it's used. */
export type View = 'knot' | 'scene';
const VIEW_KEY = 'knots:mode';

export function getView(): View {
  try {
    // Older versions also saved 'step' and 'play', which are the knot alone.
    return localStorage.getItem(VIEW_KEY) === 'scene' ? 'scene' : 'knot';
  } catch {
    return 'knot';
  }
}

function setView(view: View): void {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // Private browsing: the choice lasts until the page closes.
  }
}


/** The list's filter: kept while the app is open, so coming back from a knot keeps it. */
let filter: Task | 'all' = 'all';

/** The two lists, a tab each. */
export type Tab = 'knots' | 'compass';
const TABS: { id: Tab; href: string; label: string; icon: string }[] = [
  { id: 'knots', href: '#/', label: 'Knots', icon: KNOT_TAB_ICON },
  { id: 'compass', href: '#/compass', label: 'Compass', icon: COMPASS_TAB_ICON },
];

/** The last tab shown, so Settings and About go back to it. */
let tab: Tab = 'knots';

const tabBar = (current: Tab) =>
  `<nav class="tabbar" aria-label="Sections">${TABS.map(
    (t) => `<a href="${t.href}"${t.id === current ? ' aria-current="page"' : ''}>${t.icon}<span>${t.label}</span></a>`,
  ).join('')}</nav>`;

/** A list's top bar: its title, then Share, Settings and About. */
function listTop(title: string): string {
  const links = shareLinks();
  return `<header class="topbar">
  <h1>${title}</h1>
  <button type="button" class="top-action top-icon" data-share aria-label="Share" aria-expanded="false">${SHARE_ICON}</button>
  <a class="top-action top-icon" href="#/settings" aria-label="Settings">${GEAR_ICON}</a>
  <a class="top-action top-icon" href="#/about" aria-label="About">${INFO_ICON}</a>
</header>
<div class="share-menu" data-share-menu hidden>
  <a class="btn" href="${links.text}">Send a text</a>
  <a class="btn secondary" href="${links.email}">Send an email</a>
</div>`;
}

function homeHtml(): string {
  return `${listTop('Knots')}
<main class="page tabbed">
  <h2 class="filter-label" id="filter-label">What do you need to do?</h2>
  <div class="chips" role="group" aria-labelledby="filter-label">${[{ id: 'all', label: 'All' }, ...TASKS]
    .map((t) => `<button type="button" class="chip" data-filter="${t.id}" aria-pressed="${t.id === filter}">${t.label}</button>`)
    .join('')}</div>
  <ul class="knot-list">${KNOTS.map(
    (k) => `<li data-knot="${k.id}"><a class="knot-card" href="#/k/${k.id}">${knotSvg(k, 1, 1)}<span class="knot-card-text"><span class="knot-card-name">${esc(k.name)}</span><span class="knot-card-summary">${esc(k.summary)}</span></span></a></li>`,
  ).join('')}</ul>
</main>
${tabBar('knots')}`;
}

const compassHtml = () => `${listTop('Compass')}
<main class="page tabbed">${compassListHtml()}</main>
${tabBar('compass')}`;

/**
 * Shows only the knots for the chosen job, easiest first (otherwise in the list's order).
 * All shows every knot in the list's order.
 */
function applyFilter(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  const list = root.querySelector<HTMLElement>('.knot-list')!;
  const items = KNOTS.map((k) => list.querySelector<HTMLElement>(`[data-knot="${k.id}"]`)!);
  const level = (i: number) => (filter === 'all' ? 0 : KNOTS[i].level);
  const order = items.map((_, i) => i).sort((a, b) => level(a) - level(b) || a - b);
  for (const i of order) {
    items[i].hidden = filter !== 'all' && !KNOTS[i].tasks.includes(filter);
    list.append(items[i]);
  }
}

/** Share: the phone's share sheet, or text and email links where there isn't one. */
function setUpShare(root: HTMLElement): void {
  const button = root.querySelector<HTMLButtonElement>('[data-share]')!;
  const menu = root.querySelector<HTMLElement>('[data-share-menu]')!;
  button.addEventListener('click', async () => {
    if (await openShareSheet()) return;
    menu.hidden = !menu.hidden;
    button.setAttribute('aria-expanded', String(!menu.hidden));
  });
}

function setUpFilter(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      filter = b.dataset.filter as Task | 'all';
      applyFilter(root);
    }),
  );
  applyFilter(root);
}

/** A page under the list (About, Settings): back arrow, centered title. */
const subHeader = (title: string) =>
  `<header class="topbar sub"><a class="back-icon top-icon" href="${TABS.find((t) => t.id === tab)!.href}" aria-label="Back to ${tab}">${BACK_ICON}</a><h1>${title}</h1></header>`;

function showAbout(root: HTMLElement): void {
  root.innerHTML = `${subHeader('About')}<main class="page prose about"></main>`;
  mountAbout(root.querySelector<HTMLElement>('.about')!);
}

function showSettings(root: HTMLElement): void {
  const choices: [Appearance, string][] = [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']];
  const now = getAppearance();
  root.innerHTML = `${subHeader('Settings')}
<main class="page">
  <section class="setting">
    <h2>Appearance</h2>
    <div class="segmented" role="group" aria-label="Appearance">${choices
      .map(([id, label]) => `<button type="button" data-appearance="${id}" aria-pressed="${id === now}">${label}</button>`)
      .join('')}</div>
    <p class="setting-note">Automatic follows your phone’s light or dark mode.</p>
  </section>
</main>`;
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-appearance]');
  buttons.forEach((btn) =>
    btn.addEventListener('click', () => {
      setAppearance(btn.dataset.appearance as Appearance);
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    }),
  );
}

function knotHtml(k: Knot, view: View): string {
  return `<header class="topbar"><a class="back" href="#/">${CHEVRON}<span>All knots</span></a></header>
<main class="page knot">
  <h1>${esc(k.name)}</h1>
  <p class="summary">${esc(k.summary)}</p>
  <div class="art" data-art></div>
  <div class="mode" role="group" aria-label="What to show">
    <button type="button" data-view="knot" aria-pressed="${view === 'knot'}">Knot</button>
    <button type="button" data-view="scene" aria-pressed="${view === 'scene'}">In use</button>
  </div>
  <div class="controls">
    <button type="button" data-back aria-label="Back">${PREV_ICON}</button>
    <button type="button" data-again aria-label="Show this step again">${REPLAY_ICON}</button>
    <button type="button" data-play></button>
    <button type="button" data-next class="primary" aria-label="Next">${NEXT_ICON}</button>
  </div>
  <p class="scene-caption" data-scene></p>
  <p class="step-count" data-count></p>
  <p class="caption" data-caption aria-live="polite"></p>
  <section><h2>What it’s for</h2><ul class="uses">${k.uses.map((u) => `<li>${esc(u)}</li>`).join('')}</ul></section>
  ${k.notFor ? `<section><h2>Not for</h2><ul class="uses not-for">${k.notFor.map((u) => `<li>${esc(u)}</li>`).join('')}</ul></section>` : ''}
  <section><h2>Remember it</h2><p class="remember">${esc(k.remember)}</p></section>
</main>`;
}

/**
 * A knot's page: draws frames of its timeline and handles the controls. Back, Again and Next
 * animate one step and stop; Play runs on from there to the end, and Pause stops it.
 */
class KnotPage {
  private segments: Segment[];
  private total: number;
  private t = 0;
  private step = 0;
  private stop: () => void = () => {};
  private playing = false;
  private readonly q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;

  constructor(
    private readonly root: HTMLElement,
    private readonly knot: Knot,
    private view: View,
  ) {
    ({ segments: this.segments, total: this.total } = this.timeline());
    root.innerHTML = knotHtml(knot, view);
    this.q('[data-back]').addEventListener('click', () => this.showStep(this.step - 1));
    this.q('[data-again]').addEventListener('click', () => this.showStep(this.step));
    // Next on the last step goes back to the first.
    this.q('[data-next]').addEventListener('click', () => this.showStep((this.step + 1) % this.steps));
    this.q('[data-play]').addEventListener('click', () => (this.playing ? this.pause() : this.play(this.t >= this.total ? 0 : this.t)));
    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => this.setView(b.dataset.view as View)));
    this.setScene();
    this.showStep(0);
  }

  /** The play button: Pause while playing, Play (or Play again at the end) when stopped. */
  private setPlayButton(): void {
    const b = this.q('[data-play]');
    b.innerHTML = this.playing ? PAUSE_ICON : PLAY_ICON;
    b.setAttribute('aria-label', this.playing ? 'Pause' : this.t >= this.total ? 'Play again' : 'Play');
  }

  private setScene(): void {
    this.q('[data-scene]').textContent = this.view === 'scene' ? `In use: ${SCENES[this.knot.id].caption}` : '';
  }

  /** The steps, and pulling tight. */
  private get steps() {
    return this.knot.steps.length + 1;
  }

  /** The timeline for the current view: "in use" may end with the knot at work. */
  private timeline() {
    return timeline(this.knot, this.view === 'scene' && !!SCENES[this.knot.id].slide);
  }

  private caption(step: number): string {
    return step < this.knot.steps.length ? this.knot.steps[step].text : this.knot.tightText;
  }

  private draw(t: number): void {
    this.t = t;
    const f = frameAt(this.segments, t);
    this.q('[data-art]').innerHTML =
      this.view === 'scene' ? sceneSvg(this.knot, SCENES[this.knot.id], f.progress, f.tight, f.slide, f.moved)
        : knotSvg(this.knot, f.progress, f.tight, '', f.moved);
    if (f.step !== this.step || !this.q('[data-caption]').textContent) this.setStep(f.step);
  }

  private setStep(step: number): void {
    this.step = step;
    this.q('[data-count]').textContent = step === this.steps - 1 ? `Step ${step + 1} of ${this.steps}: pull tight` : `Step ${step + 1} of ${this.steps}`;
    this.q('[data-caption]').textContent = this.caption(step);
    this.q<HTMLButtonElement>('[data-back]').disabled = step === 0;
  }

  /** Animates one step (on the last step in use, with the scene's last beat), then stops. */
  showStep(step: number): void {
    this.stop();
    this.playing = false;
    const n = Math.max(0, Math.min(this.steps - 1, step));
    const parts = this.segments.filter((s) => s.step === n);
    this.setStep(n);
    this.stop = run(parts[0].start, parts[parts.length - 1].end, (t) => this.draw(t), () => this.setPlayButton());
    this.setPlayButton();
  }

  /** Plays through to the end, from time `t`. */
  play(t: number): void {
    this.stop();
    this.playing = true;
    this.setPlayButton();
    this.stop = run(t, this.total, (now) => this.draw(now), () => {
      this.playing = false;
      this.setPlayButton();
    });
  }

  pause(): void {
    this.stop();
    this.playing = false;
    this.setPlayButton();
  }

  setView(view: View): void {
    if (view === this.view) return;
    this.view = view;
    setView(view);
    this.root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    this.setScene();
    ({ segments: this.segments, total: this.total } = this.timeline());
    this.showStep(this.step);
  }

  destroy(): void {
    this.stop();
  }
}

/** Shows the page for the current address, and follows changes to it. */
export function startApp(root: HTMLElement): () => void {
  let page: KnotPage | SkillPage | null = null;
  const show = () => {
    page?.destroy();
    page = null;
    const id = /^#\/k\/([\w-]+)$/.exec(location.hash)?.[1];
    const knot = KNOTS.find((k) => k.id === id);
    const skillId = /^#\/c\/([\w-]+)$/.exec(location.hash)?.[1];
    const skill = SKILLS.find((s) => s.id === skillId);
    if (knot) {
      tab = 'knots';
      document.title = `${knot.name} - ${APP}`;
      page = new KnotPage(root, knot, getView());
    } else if (skill) {
      tab = 'compass';
      document.title = `${skill.name} - ${APP}`;
      page = new SkillPage(root, skill);
    } else if (location.hash === '#/compass') {
      tab = 'compass';
      document.title = `Compass - ${APP}`;
      root.innerHTML = compassHtml();
      setUpShare(root);
    } else if (location.hash === '#/about') {
      document.title = `About - ${APP}`;
      showAbout(root);
    } else if (location.hash === '#/settings') {
      document.title = `Settings - ${APP}`;
      showSettings(root);
    } else {
      tab = 'knots';
      document.title = APP;
      root.innerHTML = homeHtml();
      setUpShare(root);
      setUpFilter(root);
    }
    document.documentElement.scrollTop = 0;
  };
  window.addEventListener('hashchange', show);
  show();
  return () => {
    window.removeEventListener('hashchange', show);
    page?.destroy();
  };
}
