import { importHistory } from './src/import-history.mjs'
const source = process.argv[2]
if (!source || !process.env.DSH_HOME) throw new Error('Usage: DSH_HOME=<new-home> node import-history.mjs <existing-dsh-home>')
console.log(JSON.stringify(await importHistory(source, process.env.DSH_HOME), null, 2))
