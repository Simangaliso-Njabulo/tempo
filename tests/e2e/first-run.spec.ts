import { expect, test } from '@playwright/test';
import { addFocusBlock, addTask, dragToTimeline } from './helpers';

test('brain dump, drag to the timeline, and undo the placement', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-25T08:30:00') });
  await page.goto('/');

  await addTask(page, 'Write the brief');
  const taskRow = page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: 'Write the brief', exact: true }),
  });
  const gripBox = await taskRow.locator('[data-drag-grip]').boundingBox();
  expect(gripBox?.width).toBeGreaterThanOrEqual(44);
  expect(gripBox?.height).toBeGreaterThanOrEqual(44);
  await dragToTimeline(page, 'Write the brief', 9 * 60);

  const block = page.getByRole('button', { name: /Write the brief.*9:00/ });
  await expect(block).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place Write the brief' })).toBeHidden();

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(block).toBeHidden();
  await expect(page.getByRole('button', { name: 'Write the brief', exact: true })).toBeVisible();
});

test('a touch movement from task text does not schedule it', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-25T08:30:00') });
  await page.goto('/');
  await addTask(page, 'Keep this in the inbox');

  const task = page.getByRole('button', { name: 'Keep this in the inbox', exact: true });
  const taskBox = await task.boundingBox();
  const timeline = page.locator('#timeline');
  await timeline.evaluate((element) => {
    element.scrollTop = 9 * 88 - 160;
  });
  const timelineBox = await timeline.boundingBox();
  if (!taskBox || !timelineBox) throw new Error('Task or timeline is not visible');

  const start = { x: taskBox.x + taskBox.width / 2, y: taskBox.y + taskBox.height / 2 };
  const finish = { x: timelineBox.x + 100, y: timelineBox.y + 248 };
  await task.dispatchEvent('pointerdown', {
    pointerId: 17,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    buttons: 1,
    clientX: start.x,
    clientY: start.y,
  });
  await page.evaluate(({ x, y }) => {
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 17,
        pointerType: 'touch',
        isPrimary: true,
        buttons: 1,
        clientX: x,
        clientY: y,
      }),
    );
    window.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 17,
        pointerType: 'touch',
        isPrimary: true,
        clientX: x,
        clientY: y,
      }),
    );
  }, finish);

  await expect(task).toBeVisible();
  await expect(page.getByRole('button', { name: /Task Keep this in the inbox/ })).toBeHidden();
});

test('keeps task data in IndexedDB after a page reload', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-25T08:30:00') });
  await page.goto('/');
  await addTask(page, 'Persist through reload');

  await page.reload();

  await expect(
    page.getByRole('button', { name: 'Persist through reload', exact: true }),
  ).toBeVisible();
});

test('a task can be placed without dragging', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-25T08:30:00') });
  await page.goto('/');

  await addTask(page, 'Place with a button');
  await page.getByRole('button', { name: 'Place Place with a button' }).click();
  await page.getByLabel('Start time').fill('14:00');
  await page.getByRole('button', { name: '45 min' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();

  await expect(page.getByRole('button', { name: /Task Place with a button/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place Place with a button' })).toBeHidden();
});

// The hint is gated on an iOS user agent (D-021), so only the iOS project sees it.
test.describe('install hint', () => {
  test.skip(({ browserName }) => browserName !== 'webkit', 'Install hint is iOS-only (D-021).');

  test('appears in the tray footer, never over the composer', async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 664 });
    await page.clock.install({ time: new Date('2026-10-25T08:30:00') });
    await page.goto('/');

    const hint = page.getByRole('button', { name: /Keep TEMPO one tap away/ });

    // Never on the first plan.
    await addFocusBlock(page, { title: 'First block', start: '09:00' });
    await expect(hint).toBeHidden();

    await addFocusBlock(page, { title: 'Second block', start: '10:00' });
    await expect(hint).toBeVisible();
    await expect(page.getByRole('button', { name: 'Dismiss install tip' })).toBeVisible();

    const hintBox = await hint.boundingBox();
    const inputBox = await page.getByLabel('Brain dump').boundingBox();
    const trayBox = await page.getByRole('region', { name: 'Task tray' }).boundingBox();
    if (!hintBox || !inputBox || !trayBox) throw new Error('missing box');

    // It is a footer: below the brain dump, inside the tray, on top of nothing.
    expect(hintBox.y).toBeGreaterThanOrEqual(inputBox.y + inputBox.height);
    expect(hintBox.y + hintBox.height).toBeLessThanOrEqual(trayBox.y + trayBox.height + 1);

    // It is reachable, not just painted over the tray.
    await hint.click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText('Add to Home Screen');
  });
});
