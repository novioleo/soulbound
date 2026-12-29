import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const template = await readFile(join(src, 'index.template.html'), 'utf8');
const css = await readFile(join(src, 'style.css'), 'utf8');
const parts = [];
for (const name of ['data.js', 'core.js', 'render.js', 'ui.js']) {
  parts.push(await readFile(join(src, name), 'utf8'));
}
const script = [
  '(function () {',
  "  'use strict';",
  parts.join('\n\n'),
  '})();'
].join('\n');

const output = template
  .replace('/*__STYLES__*/', () => css)
  .replace('/*__SCRIPT__*/', () => script);

await writeFile(join(root, 'index.html'), output, 'utf8');
const bytes = Buffer.byteLength(output, 'utf8');
console.log(`built index.html (${(bytes / 1024).toFixed(1)} KB)`);

