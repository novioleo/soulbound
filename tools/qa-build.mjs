// Build-level regression checks (no browser needed).
//   node tools/qa-build.mjs
//
// 1. the real content loads and is ordered by act + numeric id
// 2. a brand-new level JSON is discovered and reaches the final HTML without
//    touching build.mjs, the engine or the app
// 3. malformed content is rejected with a clear error
// 4. the built HTML has a parseable embedded content block and valid script
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { cp, mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent, validateContent, ContentError } from './content.mjs';
import { buildProject } from '../build.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const contentBlock = (html) => {
  const match = html.match(/<script id="soulbound-content" type="application\/json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'built HTML contains the content block');
  return JSON.parse(match[1]);
};

const content = await loadContent(root);
assert.ok(content.acts.length > 0 && content.levels.length > 0);
const actOrder = new Map(content.acts.map((act, index) => [act.id, index]));
for (let i = 1; i < content.levels.length; i += 1) {
  const a = content.levels[i - 1];
  const b = content.levels[i];
  const orderA = [actOrder.get(a.act), Number(a.id)];
  const orderB = [actOrder.get(b.act), Number(b.id)];
  assert.ok(orderA[0] < orderB[0] || (orderA[0] === orderB[0] && orderA[1] < orderB[1]), `levels stay ordered at ${a.id}`);
}
console.log(`✓ loaded ${content.levels.length} ordered levels in ${content.acts.length} acts`);

const temp = await mkdtemp(join(tmpdir(), 'soulbound-build-'));
try {
  await cp(join(root, 'src'), join(temp, 'src'), { recursive: true });
  await mkdir(join(temp, 'src', 'levels'), { recursive: true });

  const lastActIndex = content.acts.length - 1;
  const lastAct = content.acts[lastActIndex];
  const nextId = String(Math.max(...content.levels.map((level) => Number(level.id))) + 1);
  const template = content.levels.find((level) => level.act === lastAct.id) || content.levels.at(-1);
  const fresh = structuredClone(template);
  fresh.id = nextId;
  fresh.act = lastAct.id;
  fresh.name = '自动发现测试关';
  const freshFile = join(temp, 'src', 'levels', `${nextId}.json`);
  await writeFile(freshFile, JSON.stringify(fresh, null, 2), 'utf8');

  const discovered = await loadContent(temp);
  assert.equal(discovered.levels.length, content.levels.length + 1, 'new level file is auto-discovered');
  const added = discovered.levels.find((level) => level.id === nextId);
  assert.ok(added, 'new level keeps its id');
  assert.equal(added.act, lastAct.id);

  const result = await buildProject({ rootDir: temp, outDir: join(temp, 'dist') });
  const embedded = contentBlock(result.html);
  assert.equal(embedded.levels.length, content.levels.length + 1, 'new level reaches the final HTML');
  assert.equal(embedded.levels.find((level) => level.id === nextId)?.name, '自动发现测试关');
  assert.ok(!/\/\*__[A-Z]+__\*\//.test(result.html), 'no template placeholder is left behind');
  assert.ok(!/<script[^>]+\bsrc=/i.test(result.html), 'result is a single self-contained HTML');
  assert.ok(!/<link[^>]+stylesheet/i.test(result.html), 'no external stylesheet is required');

  const inline = result.html.match(/<script>\s*(?:\/\*[\s\S]*?\*\/\s*)?\(function \(\) \{([\s\S]*?)<\/script>/);
  assert.ok(inline, 'main inline script found');
  new vm.Script(result.html.match(/<script>([\s\S]*?)<\/script>/)[1], { filename: 'index.html' });
  console.log('✓ new src/levels/*.json file was discovered, validated and embedded without code changes');

  // A bad map must fail validation with the offending level named in the message.
  const bad = structuredClone(fresh);
  bad.rooms[0].map[0] = `${bad.rooms[0].map[0]}#`;
  const badFile = join(temp, 'src', 'levels', `${nextId}.json`);
  await writeFile(badFile, JSON.stringify(bad, null, 2), 'utf8');
  await assert.rejects(loadContent(temp), (error) => {
    assert.ok(error instanceof ContentError);
    assert.match(error.message, new RegExp(`${nextId}\\.json`));
    assert.match(error.message, /宽度/);
    return true;
  });
  const dangling = structuredClone(fresh);
  dangling.rooms[0].levers = [{ id: 'test-lever', x: 1, y: 1, mode: 'toggle', gate: 'missing-gate' }];
  const danglingErrors = validateContent({ acts: content.acts, levels: [dangling] });
  assert.ok(danglingErrors.some((line) => line.includes('missing-gate')), 'dangling references are reported');
  console.log('✓ malformed maps and dangling mechanism references are rejected');

  // The real project builds to a self-contained HTML with the exact content.
  const real = await buildProject({ rootDir: root, outDir: join(temp, 'real-dist') });
  assert.deepEqual(contentBlock(real.html), JSON.parse(JSON.stringify(content)));
  console.log(`✓ production build: ${(real.bytes / 1024).toFixed(1)} KB single HTML, embedded content matches JSON files`);
} finally {
  await rm(temp, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
}

console.log('ALL BUILD TESTS PASSED');
