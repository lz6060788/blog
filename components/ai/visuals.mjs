// Presentation adapter for the existing DSH visualization plugin.
// Its validator, HTML sanitizer, Dagre layout and ECharts renderer remain authoritative.
import { createVisual, parseVisualFence } from 'dsh-plugin-vis/browser';

const labels = { bar_chart: '数值对比', pie_chart: '构成占比', flowchart: '关系与流程', html_fragment: '信息卡片' };
const theme = {
  paper: '#fff', ink: '#202020', muted: '#616161', line: '#e4e4e4', wash: '#f7f7f7',
  blue: '#292929', 'blue-wash': '#f5f5f5', mint: '#555', 'mint-wash': '#fafafa', amber: '#777',
  'series-1': '#252525', 'series-2': '#606060', 'series-3': '#999', 'series-4': '#c2c2c2',
  'series-5': '#454545', 'series-6': '#7c7c7c', 'series-7': '#b0b0b0', 'series-8': '#dedede'
};
const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

export function validatedVisualSource(source) {
  if (typeof source !== 'string' || source.length > 65536) return null;
  if (parseVisualFence('json', source)) return source;
  // Some model plugins append one surplus closing brace. Only remove that
  // suffix when the complete remaining document passes the original contract.
  // Never infer missing values, repair inner JSON, or relax schema validation.
  const trimmed = source.trim();
  if (trimmed.endsWith('}')) {
    const candidate = trimmed.slice(0, -1);
    if (parseVisualFence('json', candidate)) return candidate;
  }
  return null;
}

export function themedVisual(source) {
  source = validatedVisualSource(source);
  if (!source) return null;
  const visual = createVisual('json', source);
  if (!visual) return null;
  for (const [key, value] of Object.entries(theme)) visual.style.setProperty(`--dv-${key}`, value);
  // Static host styling only; model-supplied HTML still passes through the plugin sanitizer.
  const style = node('style', '', '.card{border:0;border-radius:0;padding:0;font-size:13px;line-height:1.7}h3{font-size:16px;font-weight:600;margin:0 0 20px;letter-spacing:0}:host([expanded]) h3{display:none}.fragment .panel{border-radius:6px}.flow{padding-bottom:6px;scrollbar-width:thin;scrollbar-color:#ccc transparent}');
  visual.shadowRoot.append(style);
  return visual;
}

function dataDetails(spec) {
  const args = spec.arguments;
  if (!args.data && !args.nodes) return null;
  const details = node('details', 'visual-data');
  details.append(node('summary', '', args.data ? '查看数据' : '查看关系'));
  const wrap = node('div', 'table-wrap');
  const table = node('table');
  const columns = args.data ? ['项目', args.unit ? `数值（${args.unit}）` : '数值'] : ['起点', '关系', '终点'];
  const head = node('thead'), heading = node('tr');
  for (const label of columns) { const cell = node('th', '', label); cell.scope = 'col'; heading.append(cell); }
  head.append(heading); table.append(head);
  const body = node('tbody');
  const names = new Map(args.nodes?.map(item => [item.id, item.label]));
  const rows = args.data ? args.data.map(item => [item.label, new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 12 }).format(item.value)])
    : args.edges.length ? args.edges.map(edge => [names.get(edge.from), edge.label || '→', names.get(edge.to)]) : args.nodes.map(item => [item.label, '—', '—']);
  for (const values of rows) { const row = node('tr'); for (const value of values) row.append(node('td', '', value)); body.append(row); }
  table.append(body); wrap.append(table); details.append(wrap); return details;
}

export function createVisualCard(source, onExpand) {
  source = validatedVisualSource(source);
  if (!source) return null;
  const spec = parseVisualFence('json', source);
  if (!spec) return null;
  const visual = themedVisual(source);
  const figure = node('figure', 'visual-card');
  figure.setAttribute('aria-label', spec.arguments.title);
  const toolbar = node('div', 'visual-toolbar');
  toolbar.append(node('span', 'visual-kind', labels[spec.name]));
  const expand = node('button', 'visual-expand', '放大查看 ↗');
  expand.type = 'button'; expand.setAttribute('aria-label', `放大查看：${spec.arguments.title}`);
  expand.onclick = () => onExpand(source, spec.arguments.title, expand);
  toolbar.append(expand); figure.append(toolbar, visual);
  const details = dataDetails(spec); if (details) figure.append(details);
  return figure;
}
