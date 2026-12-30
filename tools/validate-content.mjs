// Validate every level file without building or opening a browser.
//   node tools/validate-content.mjs
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent, ContentError } from './content.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

try {
  const content = await loadContent(root);
  console.log(`内容校验通过：${content.acts.length} 幕、${content.levels.length} 个关卡。`);
  for (const act of content.acts) {
    const levels = content.levels.filter((level) => level.act === act.id);
    console.log(
      `  ${act.label} · ${act.name}：${levels.length} 关 `
      + `(${levels.map((level) => level.id).join(', ')})`
    );
  }
} catch (error) {
  if (error instanceof ContentError) {
    console.error(error.message);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
