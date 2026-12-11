// 掃描 public/assets 與 public/audio，產出 public/media_manifest.json。
// 前端只請求清單內存在的檔案 → 佔位期零 404、零 console error。
// 由 npm 的 predev / prebuild 自動執行；放入新美術或 VO 後重新 `npm run dev` 即可。
import { readdirSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public')
const exts = /\.(png|jpe?g|webp|svg|wav|mp3|ogg)$/i
const files = []
function walk(dir) {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (exts.test(name)) files.push(relative(root, p).split(sep).join('/'))
  }
}
walk(join(root, 'assets'))
walk(join(root, 'audio'))
files.sort()
writeFileSync(join(root, 'media_manifest.json'),
  JSON.stringify({ generated: new Date().toISOString(), files }, null, 2) + '\n')
console.log(`[scan-media] ${files.length} media file(s) listed in public/media_manifest.json`)
