// Start an unauthenticated Google sign-in from the deployed app. Never submit an identity,
// capture credentials or log the OAuth URL, which includes transient state.
import { chromium } from 'playwright';
const project = process.argv[2];
if (!['todo-test-3e90b', 'todo-c739d'].includes(project)) throw Error('Unknown Firebase site');
const origin = 'https://' + project + '.web.app';
const browser = await chromium.launch({ headless: true });
try {
  let verified = false;
  for (let attempt = 0; attempt < 3 && !verified; attempt++) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    let phase = 'loading the sign-in page';
    try {
      const page = await context.newPage();
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      phase = 'loading the configured provider';
      const google = page.getByRole('button', { name: 'Continue with Google', exact: true });
      await google.waitFor({ state: 'visible', timeout: 20000 });
      if (await page.locator('aside').count()) throw Error();
      phase = 'opening the popup with one click';
      const [popup] = await Promise.all([
        page.waitForEvent('popup', { timeout: 15000 }),
        google.click({ timeout: 10000 }),
      ]);
      phase = 'reaching the Google account picker';
      await popup.waitForURL((u) => u.origin === 'https://accounts.google.com', {
        waitUntil: 'domcontentloaded',
        timeout: 30000,
      });
      const url = new URL(popup.url());
      if (url.origin !== 'https://accounts.google.com' || /error|denied|rejected/i.test(url.pathname))
        throw Error();
      const rejected = popup.getByText(
        /redirect_uri_mismatch|invalid_client|invalid_request|access blocked|authorization error/i,
      );
      if (await rejected.first().isVisible()) throw Error();
      await popup.close();
      phase = 'recovering after cancellation';
      await page
        .locator('#authNotice')
        .filter({ hasText: /cancelled/i })
        .waitFor({ timeout: 12000 });
      if (!(await google.isEnabled()) || (await page.locator('aside').count())) throw Error();
      verified = true;
      console.log(
        project,
        'one click reached accounts.google.com. Cancellation returned to the signed-out screen.',
      );
    } catch {
      console.log(project, 'Google login check stopped while ' + phase);
    } finally {
      await context.close();
    }
  }
  if (!verified) throw Error('Google popup smoke test failed');
} finally {
  await browser.close();
}
