// The About page: what the app is, how to install it, safety, privacy, and copyright.
// Keep it in step with LICENSE, docs/LEGAL.md and public/THIRD_PARTY_NOTICES.txt.

/** Copyright holder, as named in LICENSE. */
export const OWNER = 'aarontkennedy';
export const YEAR = 2026;
export const FEEDBACK_EMAIL = 'aarontkennedy@gmail.com';

const NOTICES_URL = 'THIRD_PARTY_NOTICES.txt';

const html = `
  <p>Useful knots for around the house, camp, boat and fishing, and how to find your way with
  a compass: what each is for, a way to remember it, and how to do it, made by ${OWNER}. No ads, no accounts and no tracking. After your first visit, it works without
  an internet connection, so it’s there at the campsite or on the water.</p>

  <h2>Add it to your phone</h2>
  <p>Add Knots &amp; Compass to your home screen and it opens full screen like any other app, without
  the browser’s address bar.</p>

  <h3>iPhone or iPad</h3>
  <ol>
    <li>Open this page in <b>Safari</b>.</li>
    <li>Tap the <b>Share</b> button: a square with an arrow pointing up. It’s at the
      bottom of the screen on iPhone and at the top on iPad.</li>
    <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
    <li>If you see <b>Open as Web App</b>, make sure it’s switched on.</li>
    <li>Tap <b>Add</b>.</li>
  </ol>

  <h3>Android</h3>
  <ol>
    <li>Open this page in <b>Chrome</b>.</li>
    <li>Tap the menu button: three dots in the top corner.</li>
    <li>Tap <b>Add to home screen</b> or <b>Install app</b>, then <b>Install</b>.</li>
  </ol>
  <p>In Samsung Internet, tap the menu button (three lines), then <b>Add page to</b> and
  <b>Home screen</b>.</p>
  <p>From then on, open Knots &amp; Compass from its icon on your home screen. Open it once while
  you’re online, and after that it works anywhere.</p>
  <p>To send Knots &amp; Compass to someone else, tap the <b>Share</b> button at the top of either
  list: three dots joined by lines. You can send it by text or email.</p>

  <h2>Use it safely</h2>
  <p>This app is for learning everyday knots. Practice a knot before you rely on it,
  check it each time you tie it, and leave a good length of tail.</p>
  <p>Don’t trust your safety to a knot you learned here alone. For climbing, rescue,
  lifting, or anything where a failure could hurt someone, learn from a qualified
  instructor and use gear rated for the job.</p>
  <p>Practice with a map and compass somewhere you know before you rely on them in the
  backcountry, and don’t count on a phone alone to find your way. The app is provided as is,
  without any warranty.</p>

  <h2>Feedback</h2>
  <p>Found a mistake, or have a knot you’d like to see? Send an email.</p>
  <p><a class="btn" href="mailto:${FEEDBACK_EMAIL}?subject=Knots%20%26%20Compass%20feedback">Email feedback</a></p>
  <p>Or write to <b>${FEEDBACK_EMAIL}</b>.</p>

  <h2>Privacy</h2>
  <p>Your settings are saved only on this device. The app doesn’t collect or send
  anything. Its files are delivered by GitHub Pages, like any website.</p>

  <h2>Copyright</h2>
  <p>&copy; ${YEAR} ${OWNER}. All rights reserved.</p>
  <p>You’re welcome to use the app. Its code, drawings and text may not be copied,
  changed or shared without permission.</p>
  <p>The knots themselves are traditional and belong to no one. The drawings and
  instructions here are the app’s own.</p>

  <h2>Third-party software</h2>
  <p>Offline support uses Workbox by Google, under the MIT License.</p>
  <details>
    <summary>Show the license notices</summary>
    <pre data-notices></pre>
  </details>`;

/** Renders the About page into `main`. The license notices load when first opened. */
export function mountAbout(main: HTMLElement): void {
  main.innerHTML = html;
  const details = main.querySelector('details')!;
  const notices = main.querySelector<HTMLElement>('[data-notices]')!;
  let loaded = false;
  details.addEventListener('toggle', async () => {
    if (!details.open || loaded) return;
    notices.textContent = 'Loading…';
    try {
      const res = await fetch(NOTICES_URL);
      if (!res.ok) throw new Error(String(res.status));
      notices.textContent = await res.text();
      loaded = true;
    } catch {
      notices.textContent = 'Couldn’t load the notices. Connect to the internet once and try again.';
    }
  });
}
