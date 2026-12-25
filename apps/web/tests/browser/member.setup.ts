import { test as setup } from '@playwright/test';
import { join } from './people';

setup('make an account for the other tests', async ({ page }) => {
  await join(page.request);
  await page.context().storageState({ path: 'test-results/.member/state.json' });
});
