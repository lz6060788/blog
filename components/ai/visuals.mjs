// Render with the plugin's own markup and styling.
import { createVisual, parseVisualFence } from 'dsh-plugin-vis/browser';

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

export function createInlineVisual(source) {
  source = validatedVisualSource(source);
  if (!source) return null;
  return createVisual('json', source);
}
