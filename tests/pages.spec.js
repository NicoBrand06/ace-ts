import { test, expect } from '@playwright/test';

// Collect real script crashes on the page (not missing fonts or the absent backend).
function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  return errors;
}
// Nothing should stick out past the screen edge and force sideways scrolling.
async function expectNoSideScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test('home page loads and asks to sign in', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page).toHaveTitle('Ace.dat');
  await expect(page.locator('.acctGate')).toBeVisible();
  await expect(page.locator('#acU')).toBeVisible();
  await expect(page.locator('#acP')).toBeVisible();
  await expectNoSideScroll(page);
  expect(errors).toEqual([]);
});

test('sign-up option switches the form', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-m=up]').click();
  await expect(page.locator('#acGo')).toBeVisible();
});

test('shared link opens the sign-in gate, not a blank page', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?share=abc123');
  await expect(page.locator('.acctGate')).toBeVisible();
  expect(errors).toEqual([]);
});

test('stats page loads and asks for the site password', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/stats.html');
  await expect(page).toHaveTitle('Ace.dat stats');
  await expect(page.locator('#pw')).toBeVisible();
  await expectNoSideScroll(page);
  expect(errors).toEqual([]);
});
