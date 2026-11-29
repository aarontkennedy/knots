import { expect, test } from '@playwright/test';

test('opens a knot from the list and steps through tying it', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Knots', exact: true })).toBeVisible();
  await expect(page.locator('.knot-card')).toHaveCount(19);

  await page.getByRole('link', { name: /Bowline/ }).click();
  await expect(page.getByRole('heading', { name: 'Bowline' })).toBeVisible();
  await expect(page.locator('[data-count]')).toHaveText('Step 1 of 5');
  await expect(page.getByRole('button', { name: 'Knot', exact: true })).toHaveAttribute('aria-pressed', 'true');

  for (let i = 2; i <= 4; i++) {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('[data-count]')).toHaveText(`Step ${i} of 5`);
  }
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('[data-count]')).toHaveText('Step 5 of 5: pull tight');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('[data-count]')).toHaveText('Step 1 of 5');

  await page.getByRole('link', { name: 'All knots' }).click();
  await expect(page.locator('.knot-card')).toHaveCount(19);
});

test('the Compass tab lists compass skills, and steps through one', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Compass', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Compass', exact: true })).toBeVisible();
  await expect(page.locator('.knot-card')).toHaveCount(7);
  await page.getByRole('link', { name: /Follow a bearing/ }).click();
  await expect(page.locator('[data-count]')).toHaveText('Step 1 of 3');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('[data-count]')).toHaveText('Step 2 of 3');
  await page.getByRole('link', { name: 'Compass' }).click();
  await page.getByRole('link', { name: 'Knots', exact: true }).click();
  await expect(page.locator('.knot-card')).toHaveCount(19);
});

test('every compass skill fits the phone screen, above the tabs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/compass');
  // The last card scrolls clear of the tab bar.
  await page.locator('.knot-card').last().scrollIntoViewIfNeeded();
  const [card, tabs] = await Promise.all([page.locator('.knot-card').last().boundingBox(), page.locator('.tabbar').boundingBox()]);
  expect(card!.y + card!.height).toBeLessThanOrEqual(tabs!.y);
  const hrefs = await page.locator('.knot-card').evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
  for (const href of hrefs) {
    await page.goto(`./${href}`);
    await expect(page.locator('[data-art] svg')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), href).toBeLessThanOrEqual(0);
  }
});

test('plays straight through', async ({ page }) => {
  await page.goto('./#/k/clove');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  // The whole clove hitch plays in a few seconds.
  await expect(page.locator('[data-count]')).toHaveText('Step 4 of 4: pull tight', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
});

test('the list and every knot page fit the phone screen without sideways scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'list').toBeLessThanOrEqual(0);
  const ids = await page.locator('.knot-card').evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
  for (const href of ids) {
    await page.goto(`./${href}`);
    await expect(page.locator('[data-art] svg')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, href).toBeLessThanOrEqual(0);
  }
});

test('narrows the list to knots for a job', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Tie on a fishing hook' }).click();
  await expect(page.locator('.knot-card:visible')).toHaveCount(4);
  await page.getByRole('button', { name: 'Join two ropes' }).click();
  await expect(page.locator('.knot-card:visible')).toHaveCount(3);
  await page.getByRole('link', { name: /Sheet bend/ }).click();
  await page.getByRole('link', { name: 'All knots' }).click();
  await expect(page.locator('.knot-card:visible')).toHaveCount(3);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.locator('.knot-card:visible')).toHaveCount(19);
});

test('Share offers text and email when the browser has no share sheet', async ({ page }) => {
  await page.addInitScript(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('link', { name: 'Send a text' })).toHaveAttribute('href', /^sms:\?&body=/);
  await expect(page.getByRole('link', { name: 'Send an email' })).toHaveAttribute('href', /^mailto:/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('In use shows the knot zoomed out in its setting, and is remembered', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/k/square');
  await page.getByRole('button', { name: 'In use' }).click();
  await expect(page.locator('[data-scene]')).toHaveText('In use: Tying up a bundle of firewood.');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
  for (const id of ['bowline', 'trucker', 'snell']) {
    await page.goto(`./#/k/${id}`);
    await expect(page.locator('.scene-art')).toBeVisible();
    await expect(page.locator('[data-scene]')).toHaveText(/^In use: /);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});
