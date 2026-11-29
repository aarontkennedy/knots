// The Compass tab: a list of compass skills, and a page for each that steps through it with
// the same controls as a knot (Back, Again, Play, Next), what it's for and how to remember it.
import { between, SKILLS, views, type Skill, type View } from './compass';
import { compassArt } from './compassDraw';
import { run, PAUSE_MS } from './player';
import { CHEVRON, esc } from './html';
import { NEXT_ICON, PAUSE_ICON, PLAY_ICON, PREV_ICON, REPLAY_ICON } from './icons';

/** Milliseconds for a step's turn of the dial, the compass or you. */
export const TURN_MS = 1400;

/** When step `i` starts, played straight through. */
const startOf = (i: number) => i * (TURN_MS + PAUSE_MS);

/** The whole skill's length, played straight through. */
export const totalOf = (skill: Skill) => startOf(skill.steps.length - 1) + TURN_MS;

const ease = (f: number) => (f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2);

/** What to draw at time `t`, and which step it's on. */
export function frameAt(skill: Skill, t: number): { view: View; step: number } {
  const all = views(skill);
  const step = Math.max(0, Math.min(skill.steps.length - 1, Math.floor(t / (TURN_MS + PAUSE_MS))));
  const f = Math.max(0, Math.min(1, (t - startOf(step)) / TURN_MS));
  return { view: between(all[step], all[step + 1], ease(f)), step };
}

/** A skill's picture once it's done, nothing faded: for its card in the list. */
export const skillThumb = (skill: Skill) => compassArt({ ...views(skill).at(-1)!, highlight: undefined }, skill.landmarks);

export function compassListHtml(): string {
  return `<ul class="knot-list">${SKILLS.map(
    (s) =>
      `<li><a class="knot-card" href="#/c/${s.id}">${skillThumb(s)}<span class="knot-card-text"><span class="knot-card-name">${esc(s.name)}</span><span class="knot-card-summary">${esc(s.summary)}</span></span></a></li>`,
  ).join('')}</ul>`;
}

function skillHtml(s: Skill): string {
  return `<header class="topbar"><a class="back" href="#/compass">${CHEVRON}<span>Compass</span></a></header>
<main class="page knot">
  <h1>${esc(s.name)}</h1>
  <p class="summary">${esc(s.summary)}</p>
  <div class="art" data-art></div>
  <div class="controls">
    <button type="button" data-back aria-label="Back">${PREV_ICON}</button>
    <button type="button" data-again aria-label="Show this step again">${REPLAY_ICON}</button>
    <button type="button" data-play></button>
    <button type="button" data-next class="primary" aria-label="Next">${NEXT_ICON}</button>
  </div>
  <p class="step-count" data-count></p>
  <p class="caption" data-caption aria-live="polite"></p>
  <section><h2>What it’s for</h2><ul class="uses">${s.uses.map((u) => `<li>${esc(u)}</li>`).join('')}</ul></section>
  <section><h2>Remember it</h2><p class="remember">${esc(s.remember)}</p></section>
</main>`;
}

/** A skill's page: Back, Again and Next show one step and stop; Play runs on to the end. */
export class SkillPage {
  private t = 0;
  private step = 0;
  private stop: () => void = () => {};
  private playing = false;
  private readonly total: number;
  private readonly q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;

  constructor(
    private readonly root: HTMLElement,
    private readonly skill: Skill,
  ) {
    this.total = totalOf(skill);
    root.innerHTML = skillHtml(skill);
    const n = skill.steps.length;
    this.q('[data-back]').addEventListener('click', () => this.showStep(this.step - 1));
    this.q('[data-again]').addEventListener('click', () => this.showStep(this.step));
    // Next on the last step goes back to the first.
    this.q('[data-next]').addEventListener('click', () => this.showStep((this.step + 1) % n));
    this.q('[data-play]').addEventListener('click', () => (this.playing ? this.pause() : this.play(this.t >= this.total ? 0 : this.t)));
    this.showStep(0);
  }

  private setPlayButton(): void {
    const b = this.q('[data-play]');
    b.innerHTML = this.playing ? PAUSE_ICON : PLAY_ICON;
    b.setAttribute('aria-label', this.playing ? 'Pause' : this.t >= this.total ? 'Play again' : 'Play');
  }

  private draw(t: number): void {
    this.t = t;
    const { view, step } = frameAt(this.skill, t);
    this.q('[data-art]').innerHTML = compassArt(view, this.skill.landmarks);
    if (step !== this.step || !this.q('[data-caption]').textContent) this.setStep(step);
  }

  private setStep(step: number): void {
    this.step = step;
    this.q('[data-count]').textContent = `Step ${step + 1} of ${this.skill.steps.length}`;
    this.q('[data-caption]').textContent = this.skill.steps[step].text;
    this.q<HTMLButtonElement>('[data-back]').disabled = step === 0;
  }

  showStep(step: number): void {
    this.stop();
    this.playing = false;
    const n = Math.max(0, Math.min(this.skill.steps.length - 1, step));
    this.setStep(n);
    this.stop = run(startOf(n), startOf(n) + TURN_MS, (t) => this.draw(t), () => this.setPlayButton());
    this.setPlayButton();
  }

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

  destroy(): void {
    this.stop();
  }
}
