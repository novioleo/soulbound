import { launchBrowser, sleep } from './cdp.mjs';
import { pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const url = pathToFileURL(join(root, 'index.html')).href;
const browser = await launchBrowser();
try {
  const page = browser.page;
  await page.setViewport(1440, 900);
  await page.navigate(url);
  await sleep(700);
  console.log('title:', await page.evaluate(`({
    title: document.title,
    screen: document.querySelector('#titleScreen').hidden,
    play: document.querySelector('#btnPlayText').textContent,
    api: typeof window.__soulbound,
    canvas: !!document.querySelector('#heroCanvas')
  })`));
  await page.screenshot(join(root, 'shots', '01-title.png'));
  await page.click(963, 560);
  await sleep(300);
  if (!(await page.evaluate(`!document.querySelector('#selectScreen').hidden`))) {
    // Fallback: directly open selection if the first click was not on the button.
    await page.evaluate(`document.querySelector('#btnSelect').click()`);
    await sleep(200);
  }
  await page.screenshot(join(root, 'shots', '02-select.png'));
  console.log('select:', await page.evaluate(`({
    cards: document.querySelectorAll('.level-card').length,
    unlocked: [...document.querySelectorAll('.level-card')].filter(x=>!x.disabled).length
  })`));
  console.log('exceptions:', page.exceptions);
  console.log('consoleErrors:', page.console.filter((x) => x.type === 'error'));
} finally {
  await browser.close();
}
