import { launchBrowser, sleep } from './cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const url = pathToFileURL(join(root, 'index.html')).href;
const browser = await launchBrowser();
try {
  const page = browser.page;
  await page.setViewport(1440, 900);
  await page.navigate(url);
  await sleep(500);
  await page.evaluate(`window.__soulbound.ui.unlockAll(); window.__soulbound.startLevel(0);`);
  await sleep(350);
  await page.screenshot(join(root, 'shots', '03-intro-l1.png'));
  await page.evaluate(`window.__soulbound.skipIntro()`);
  await sleep(300);
  await page.screenshot(join(root, 'shots', '04-l1-start.png'));
  console.log('state', JSON.stringify(await page.evaluate(`window.__soulbound.snapshot()`), null, 2));
  console.log('exceptions:', page.exceptions);
  console.log('consoleErrors:', page.console.filter((x) => x.type === 'error'));
} finally {
  await browser.close();
}
