import { expect, test, type Page } from '@playwright/test';
import { letIn } from '../../src/studio/gate/gate';
import { watchProblems } from './helpers';

test.describe.configure({ timeout: 90_000 });
test.skip(({ isMobile }) => isMobile, 'The studio is for a desk, not for a phone');

/** What the door keeps for somebody who has given the right password, which is written nowhere. */
async function enter(page: Page): Promise<void> {
  const kept: [string, string][] = [];
  const storage = { setItem: (key: string, value: string) => kept.push([key, value]) };
  letIn(storage as unknown as Storage);
  await page.addInitScript((entries) => {
    for (const [key, value] of entries) window.localStorage.setItem(key, value);
  }, kept);
}

test('keeps out whoever does not know the password', async ({ page }) => {
  await page.goto('/studio/');
  await page.getByLabel('Tên đăng nhập').fill('chocho');
  await page.getByLabel('Mật khẩu').fill('đoán đại');
  await page.getByRole('button', { name: 'Vào xưởng' }).click();
  await expect(page.getByRole('alert')).toHaveText('Sai tên hoặc mật khẩu.');
  await expect(page.getByRole('navigation', { name: 'Các mục' })).toHaveCount(0);
});

test('shows every room, and keeps what is said about a thing', async ({ page }) => {
  const problems = watchProblems(page);
  await enter(page);
  await page.goto('/studio/');
  const rooms = page.getByRole('navigation', { name: 'Các mục' });
  const note = page.getByRole('textbox', { name: 'Góp ý' });

  await page.goto('/studio/#/flows/scolding');
  await expect(page.getByRole('heading', { name: 'Phá làng phá xóm thì bị la' })).toBeVisible();
  await page.getByRole('button', { name: 'Cần sửa' }).click();
  await note.fill('La nhẹ thôi');
  await page.reload();
  await expect(note).toHaveValue('La nhẹ thôi');

  await rooms.getByRole('link', { name: 'Góp ý' }).click();
  await expect(page.getByText('La nhẹ thôi').first()).toBeVisible();

  await rooms.getByRole('link', { name: 'Tài sản' }).click();
  await expect(page.locator('canvas, img').first()).toBeVisible({ timeout: 30_000 });
  await rooms.getByRole('link', { name: 'Chuyển động' }).click();
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 });
  await rooms.getByRole('link', { name: 'Bản đồ' }).click();
  await expect(page.locator('.mark').first()).toBeVisible({ timeout: 60_000 });

  await page.getByRole('button', { name: 'Thoát' }).click();
  await expect(page.getByRole('button', { name: 'Vào xưởng' })).toBeVisible();
  expect(problems).toEqual([]);
});
