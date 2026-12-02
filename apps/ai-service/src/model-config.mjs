import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import yaml from 'js-yaml'

function rows(document) {
  if (!Array.isArray(document)) throw new Error('Model profile must be a YAML patch array')
  return document.flatMap(row => row?.insert ? [...rows(row.insert), row] : [row])
}

/** Resolve one existing API-key-backed model, never copying unrelated credentials. */
export async function loadModelConfig(sourceHome, profile = 'desktop', environment = process.env) {
  if (!/^[a-zA-Z0-9_-]+$/.test(profile)) throw new Error('Invalid model source profile')
  let entries, credentials
  try {
    entries = rows(yaml.load(await readFile(join(sourceHome, 'profiles', profile, 'cordis.patch.yml'), 'utf8')))
    credentials = yaml.load(await readFile(join(sourceHome, '.credentials.yaml'), 'utf8'))
  } catch {
    // YAML parse errors can include source snippets containing credentials.
    throw new Error('Cannot read model configuration; use a plain YAML profile and local API-key reference')
  }
  const selection = Object.assign({}, ...entries.filter(row => row?.id === 'agent-default-model').map(row => row.config))
  if (typeof selection.provider !== 'string' || typeof selection.model !== 'string') throw new Error('Source profile has no explicit default model')
  const providers = Object.assign({}, ...entries.filter(row => row?.id === 'llm-pi-ai').map(row => row.config?.providers))
  const provider = providers[selection.provider]
  if (!provider || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(provider.apiKeyEnv || '')) throw new Error('Only explicit llm-pi-ai API-key references can be reused; configure other authentication in the new app')
  // Inline secrets and executable YAML are deliberately not supported by this importer.
  const inspect = value => {
    if (!value || typeof value !== 'object') return
    for (const [key, child] of Object.entries(value)) {
      if (/^(apiKey|authorization|password|token|secret|headers)$/i.test(key)) throw new Error('Inline model credentials are not supported; use apiKeyEnv')
      inspect(child)
    }
  }
  inspect(provider)
  if (provider.baseURL) {
    let url
    try { url = new URL(provider.baseURL) } catch { throw new Error('Invalid model endpoint URL') }
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('Reused model must have a clean HTTPS endpoint')
  }
  const ref = provider.apiKeyEnv
  const secret = environment[ref] || credentials?.refs?.[ref]
  if (typeof secret !== 'string' || !secret.trim()) throw new Error('The selected model credential is not configured')
  return {
    selection: { provider: selection.provider, model: selection.model },
    patch: [
      { id: 'agent-default-model', config: { provider: selection.provider, model: selection.model } },
      { id: 'llm-pi-ai', config: { providers: { [selection.provider]: provider } } },
    ],
    environment: { [ref]: secret },
  }
}
