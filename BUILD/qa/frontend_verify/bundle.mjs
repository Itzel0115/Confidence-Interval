/* 把一支 TypeScript 檢查腳本連同遊戲模組打包成 node 可跑的 ESM（用 vite 帶進來的 esbuild，不加相依套件）。
   用法：node bundle.mjs <entry.ts> <輸出資料夾> [其他參數…]；遊戲原始碼一律讀，不寫。 */
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const game = join(here, '..', '..', 'game')
const require = createRequire(join(game, 'package.json'))
const { build } = require('esbuild')
const [entry, outArg, ...rest] = process.argv.slice(2)
const out = resolve(outArg)
mkdirSync(out, { recursive: true })
const file = join(out, basename(entry).replace(/\.ts$/, '.bundle.mjs'))
const r = await build({ entryPoints: [resolve(here, entry)], bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'warning', alias: { '@game': join(game, 'src') } })
writeFileSync(file, r.outputFiles[0].text)
const data = (n) => JSON.parse(readFileSync(join(game, 'public', 'data', n), 'utf8'))
const m = await import(pathToFileURL(file).href)
await m.main({ data, out, args: rest, repo: join(here, '..', '..', '..'), read: (p) => readFileSync(join(here, '..', '..', p), 'utf8') })
