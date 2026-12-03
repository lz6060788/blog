import { cp, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Executable browser code is bundled by Next, not copied to public. Keep the
// bundled libraries' full license texts publicly available from the same package.
const require = createRequire(import.meta.url)
const packageRoot = dirname(require.resolve('dsh-plugin-vis/package.json'))
const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const destination = join(projectRoot, 'public/plugins/ai-licenses')
await mkdir(destination, { recursive: true })
await cp(join(packageRoot, 'dist/licenses'), destination, { recursive: true })
console.log(`Prepared visualization licenses from dsh-plugin-vis ${require('dsh-plugin-vis/package.json').version}`)
