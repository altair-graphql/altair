import { expect, test } from '@playwright/test';

const apiUrl = 'http://127.0.0.1:3000';
const redirectUrl = 'http://localhost:1234';
const codeChallenge = 'a'.repeat(43);
const email = process.env.MOCKATOO_TEST_EMAIL;
const password = process.env.MOCKATOO_TEST_PASSWORD;

test('development OAuth redirects to Mockatoo authorize', async ({ page }) => {
  await page.goto(
    `${apiUrl}/auth/github/login?state=${encodeURIComponent(redirectUrl)}&code_challenge=${codeChallenge}`
  );

  const mockURL = new URL(page.url());
  expect(mockURL.origin).toBe('https://app.mockatoo.globalunderdog.com');
  expect(mockURL.searchParams.get('next')).toContain(
    '/github/login/oauth/authorize'
  );
});

test('full Mockatoo sign-in', async ({ page }) => {
  if (!email || !password) {
    console.log('::notice::Skipping full sign-in: Mockatoo credentials are absent');
    test.skip(true, 'MOCKATOO_TEST_EMAIL/PASSWORD are absent');
  }

  await page.goto(
    `${apiUrl}/auth/github/login?state=${encodeURIComponent(redirectUrl)}&code_challenge=${codeChallenge}`
  );
  console.log(`Mockatoo page: ${page.url()} | ${await page.title()}`);
  console.log((await page.locator('body').innerText()).slice(0, 500));
  await page.locator('input[type="email"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole('button', { name: 'Log in with password' }).click();
  await page.getByRole('button', { name: 'Authorize', exact: true }).click();
  await expect(page).toHaveURL(/http:\/\/localhost:1234\/\?handoff_code=/);
});
