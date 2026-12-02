import test from 'node:test';
import assert from 'node:assert/strict';
import { validatedVisualSource } from '../public/plugins/ai-visuals.js';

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
