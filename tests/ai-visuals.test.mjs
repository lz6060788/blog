import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { basename } from 'node:path';
import { validatedVisualSource } from '../components/ai/visuals.mjs';

test('Blog and DSH use the same pinned visualization release', async () => {
  const root = new URL('../', import.meta.url);
  const readJson = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
  const app = await readJson('package.json');
  const lock = await readJson('package-lock.json');
  const installed = createRequire(import.meta.url)('dsh-plugin-vis/package.json');
  const dependency = app.dependencies['dsh-plugin-vis'];
  assert.match(dependency, /^file:vendor\/dsh-plugin-vis-[\d.]+\.tgz$/);
  const archivePath = dependency.slice(5);
  const locked = lock.packages['node_modules/dsh-plugin-vis'];
  assert.equal(locked.resolved, dependency);
  assert.equal(locked.version, installed.version);
  assert.equal(basename(archivePath), `dsh-plugin-vis-${installed.version}.tgz`);
  const archive = await readFile(new URL(archivePath, root));
  const integrity = 'sha512-' + createHash('sha512').update(archive).digest('base64');
  assert.equal(locked.integrity, integrity);
  assert.equal(lock.packages[''].dependencies['dsh-plugin-vis'], dependency);
  assert.deepEqual(archive, await readFile(new URL(`apps/ai-service/packages/${basename(archivePath)}`, root)));
  const dockerfile = await readFile(new URL('apps/ai-service/Dockerfile', root), 'utf8');
  assert.ok(dockerfile.includes(`ENV AI_VIS_PACKAGE=/app/packages/${basename(archivePath)}`));
  assert.equal(installed.exports['./browser'], './dist/browser.js');
});

const chart = { $dsh: 'vis/v1', name: 'bar_chart', arguments: { title: '输入的示例数据', unit: '分钟', data: [{ label: '阅读', value: 30 }, { label: '笔记', value: 15 }] } };
test('visual adapter preserves data while accepting exactly one surplus terminal brace', () => {
  const source = JSON.stringify(chart);
  assert.equal(validatedVisualSource(source), source);
  assert.deepEqual(JSON.parse(validatedVisualSource(source + '}\n')), chart);
  assert.equal(validatedVisualSource(source + '}}'), null);
  assert.equal(validatedVisualSource(source + '\n{"extra":true}'), null);
  assert.equal(validatedVisualSource(source.replace('30', '30,')), null);
});
test('visual adapter keeps the plugin schema and size limits authoritative', () => {
  assert.equal(validatedVisualSource(JSON.stringify({ ...chart, onclick: 'alert(1)' }) + '}'), null);
  assert.equal(validatedVisualSource(JSON.stringify({ ...chart, $dsh: 'vis/v2' })), null);
  assert.equal(validatedVisualSource(JSON.stringify({ ...chart, arguments: { ...chart.arguments, data: [{ label: '阅读', value: '30' }] } })), null);
  assert.equal(validatedVisualSource(JSON.stringify({ $dsh: 'vis/v1', name: 'flowchart', arguments: { title: '流程', nodes: [{ id: 'a', label: 'A' }], edges: [{ from: 'a', to: 'missing' }] } }) + '}'), null);
  assert.equal(validatedVisualSource(JSON.stringify({ $dsh: 'vis/v1', name: 'pie_chart', arguments: { title: '空数据', data: [{ label: 'A', value: 0 }] } })), null);
  assert.equal(validatedVisualSource(' '.repeat(65536) + JSON.stringify(chart)), null);
  assert.equal(validatedVisualSource('{"ordinary":"json"}'), null);
});
