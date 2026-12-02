import { build } from 'esbuild'
await build({ entryPoints: ['src/host.mjs'], outfile: 'dist/host.js', bundle: true, platform: 'node', format: 'esm', target: 'node22', banner: { js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);' } })
