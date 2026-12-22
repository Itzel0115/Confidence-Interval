/* 純邏輯檢查：把 src/checks/index.ts 連同它引用的遊戲模組打包成一支 node 腳本後執行。
   不碰 React、不開瀏覽器；用的是 vite 已經帶進來的 esbuild，不另外加相依套件。
   用法：npm run check（在 BUILD/game 底下）；可加關鍵字只跑名稱相符的檢查，例如 npm run check -- ch5 */
import { build } from 'esbuild'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'node_modules', '.tmp', 'checks.mjs')
// src/checks/fixes/ 底下一個檔案對一個修正（default export 是 Check[]），自動收進來；撤回某個修正時檔案跟著消失，不用改總表
const fixes = readdirSync(join(root, 'src', 'checks', 'fixes')).filter((f) => f.endsWith('.ts')).sort()
const entry = [
  "import { CHECKS as BASE } from './index'",
  ...fixes.map((f, i) => `import f${i} from './fixes/${f}'`),
  `export const CHECKS = [...BASE, ${fixes.map((_, i) => `...f${i}`).join(', ')}]`,
].join('\n')
const res = await build({
  stdin: { contents: entry, resolveDir: join(root, 'src', 'checks'), loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  logLevel: 'warning',
})
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, res.outputFiles[0].text)

const { CHECKS } = await import(pathToFileURL(out).href + '?t=' + Date.now())
const data = (name) => JSON.parse(readFileSync(join(root, 'public', 'data', name), 'utf8'))
const ctx = {
  sp1: data('sp1_truth.json'),
  ch1Script: data('ch1_script.json'),
  ch2Script: data('ch2_script.json'),
  sp2: data('sp2_truth.json'),
  /** 合約資料夾的同名劇本；兩份必須一字不差 */
  ch2ScriptContract: readFileSync(join(root, '..', 'contracts', 'ch2_script.json'), 'utf8'),
  ch2ScriptPublic: readFileSync(join(root, 'public', 'data', 'ch2_script.json'), 'utf8'),
  /** 讀遊戲專案裡的一個文字檔（相對於 BUILD/game；只讀不改），給「畫面上不能再出現的字」這類檢查用 */
  file: (rel) => readFileSync(join(root, rel), 'utf8'),
}
const want = process.argv[2]
let failed = 0
let ran = 0
for (const c of CHECKS) {
  if (want && !c.name.includes(want)) continue
  ran += 1
  try {
    const note = c.run(ctx)
    console.log(`  ok    ${c.name}${note ? `  (${note})` : ''}`)
  } catch (e) {
    failed += 1
    console.log(`  FAIL  ${c.name}\n        ${e instanceof Error ? e.message : String(e)}`)
  }
}
console.log(failed ? `\n${failed} / ${ran} 項沒過` : `\n${ran} 項全部通過`)
process.exit(failed ? 1 : 0)
