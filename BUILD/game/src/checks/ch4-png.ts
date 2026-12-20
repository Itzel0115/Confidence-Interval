/* CH4 港區檢查用的小 PNG 解碼器：只讀 8 位元、不交錯的 RGBA（色彩型態 6）和 RGB（型態 2），
   給「橋面打開的疊圖、挖洞的遮擋圖」這幾項像素檢查用。檢查是打包成 node 腳本跑的（scripts/run-checks.mjs），
   這裡用 node 內建的 fs、zlib（process.getBuiltinModule），不另外加相依套件，也不進遊戲的打包結果。 */

interface NodeFs {
  existsSync: (p: string) => boolean
  readFileSync: (p: string) => Uint8Array
}
interface NodeZlib {
  inflateSync: (b: Uint8Array) => Uint8Array
}
interface NodeProcess {
  cwd: () => string
  getBuiltinModule: (name: string) => unknown
}

const proc = () => (globalThis as unknown as { process: NodeProcess }).process
const fs = () => proc().getBuiltinModule('node:fs') as NodeFs
const zlib = () => proc().getBuiltinModule('node:zlib') as NodeZlib

/** 相對於 BUILD/game（npm run check 的工作目錄） */
const abs = (rel: string) => `${proc().cwd()}/${rel}`

export function pngExists(rel: string) {
  return fs().existsSync(abs(rel))
}

export interface Rgba {
  w: number
  h: number
  /** w*h*4，RGBA */
  px: Uint8Array
}

export function readPng(rel: string): Rgba {
  const b = fs().readFileSync(abs(rel))
  const sig = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let i = 0; i < 8; i++) if (b[i] !== sig[i]) throw new Error(`${rel} 不是 PNG`)
  const u32 = (o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
  let o = 8
  let w = 0
  let h = 0
  let ct = 0
  const idat: Uint8Array[] = []
  while (o < b.length) {
    const len = u32(o)
    const type = String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7])
    const data = b.subarray(o + 8, o + 8 + len)
    if (type === 'IHDR') {
      w = u32(o + 8)
      h = u32(o + 12)
      const depth = data[8]
      ct = data[9]
      if (depth !== 8 || (ct !== 6 && ct !== 2) || data[12] !== 0) throw new Error(`${rel}：只支援 8 位元、不交錯的 RGBA／RGB（depth ${depth}、type ${ct}、interlace ${data[12]}）`)
    } else if (type === 'IDAT') idat.push(data)
    else if (type === 'IEND') break
    o += 12 + len
  }
  let total = 0
  for (const d of idat) total += d.length
  const z = new Uint8Array(total)
  let k = 0
  for (const d of idat) {
    z.set(d, k)
    k += d.length
  }
  const raw = zlib().inflateSync(z)
  const bpp = ct === 6 ? 4 : 3
  const stride = w * bpp
  const cur = new Uint8Array(stride)
  const prev = new Uint8Array(stride)
  const px = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0
      const up = prev[i]
      const c = i >= bpp ? prev[i - bpp] : 0
      let v = row[i]
      if (f === 1) v += a
      else if (f === 2) v += up
      else if (f === 3) v += (a + up) >> 1
      else if (f === 4) {
        const p = a + up - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - up)
        const pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c
      } else if (f !== 0) throw new Error(`${rel}：第 ${y} 列的濾波 ${f} 不認得`)
      cur[i] = v & 255
    }
    for (let x = 0; x < w; x++) {
      const q = (y * w + x) * 4
      px[q] = cur[x * bpp]
      px[q + 1] = cur[x * bpp + 1]
      px[q + 2] = cur[x * bpp + 2]
      px[q + 3] = bpp === 4 ? cur[x * bpp + 3] : 255
    }
    prev.set(cur)
  }
  return { w, h, px }
}
