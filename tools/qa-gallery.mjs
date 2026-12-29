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
  await sleep(450);
  await page.evaluate(`window.__soulbound.ui.unlockAll()`);
  const total = await page.evaluate(`window.__soulbound.snapshot().progress.completed.length`);
  for (let i = 0; i < total; i += 1) {
    await page.evaluate(`window.__soulbound.startLevel(${i}, {skipIntro:true})`);
    await sleep(280);
    await page.screenshot(join(root, 'shots', `level-${i + 1}.png`));
  }
  console.log(`gallery done (${total} rooms)`);
}
finally {
  await browser.close();
}
