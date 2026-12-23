/* 2304 室 2.5D 畫面層：座標換算、熱點接近點、退路旗標、延後載入。畫面本身另用無頭 Chrome 截圖看。 */
import { BASE_PULL, K, atlasRow, headingOf, pullAt, sectorOf, standAt, standOf, toLogic } from '../../office3d/coords'
import { DEFAULT_VIEW, planView } from '../../office3d/pref'
import { D_NORTH_WALL, D_STAIR_BOTTOM, D_STAIR_TOP, PLAT, screenOf } from '../../office3d/spec'
import { must, near, same } from '../harness'
import type { Check, Ctx } from '../harness'

type P = { x: number; y: number }
type Rect = P & { w: number; h: number }
const OFFICE = 'src/phases/Office25D.tsx'
const NPC = 'src/components/OfficeNpc.tsx'
const OFFICES = [OFFICE, 'src/chapters/ch2/Ch2Office.tsx', 'src/chapters/ch3/Ch3Office.tsx', 'src/chapters/ch4/Ch4Office.tsx']

/** 可走範圍直接讀遊戲的 WALK、BLOCK，兩邊不會各寫一份 */
function walkableOf(ctx: Ctx) {
  const src = ctx.file(OFFICE)
  const rects = (name: string): Rect[] => {
    const body = src.slice(src.indexOf(`const ${name}: Rect[] = [`)).split(']')[1]
    const out = [...(name + body).matchAll(/x: (\d+), y: (\d+), w: (\d+), h: (\d+)/g)].map((m) => ({ x: +m[1], y: +m[2], w: +m[3], h: +m[4] }))
    must(out.length > 2, `讀不到 ${name}`)
    return out
  }
  const inR = (p: P, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
  const W = rects('WALK')
  const B = rects('BLOCK')
  return (p: P) => W.some((r) => inR(p, r)) && !B.some((r) => inR(p, r))
}
const pts = (s: string, re: RegExp) => [...s.matchAll(re)].map((m) => ({ x: +m[1], y: +m[2] }))

export default [
  {
    name: '2.5D 辦公室：邏輯、畫面、世界座標來回一致，樓梯連續不跳',
    run: (ctx) => {
      const ok = walkableOf(ctx)
      let n = 0
      for (let x = 0; x <= 1000; x += 5) {
        let prev: { y: number; D: number; Y: number } | null = null
        for (let y = 170; y <= 552; y += 1) {
          const p = { x, y }
          if (!ok(p)) {
            prev = null
            continue
          }
          n += 1
          const w = standOf(p)
          const b = toLogic(w)
          near(b.x, x, `(${x},${y}) 來回 x`, 1e-9)
          near(b.y, y, `(${x},${y}) 來回 y`, 1e-9)
          near(screenOf(w.x, w.Y, w.D)[1], y * K, `(${x},${y}) 畫面 y`, 1e-9)
          must(w.D <= D_NORTH_WALL && w.Y >= -1e-9 && w.Y <= PLAT + 1e-9, `(${x},${y}) 高度或深度超出房間`)
          must(w.zone !== 'platform' || w.Y === PLAT, `(${x},${y}) 平台高度`)
          must(w.zone !== 'floor' || w.Y === 0, `(${x},${y}) 地板高度`)
          must(w.zone !== 'stairs' || (w.D <= D_STAIR_TOP && w.D >= D_STAIR_BOTTOM), `(${x},${y}) 樓梯深度`)
          if (prev && prev.y === y - 1) {
            // 往畫面下走一格，只會往前或往下，而且一格不會跨超過 5 個世界單位
            must(w.D <= prev.D + 1e-9 && w.Y <= prev.Y + 1e-9, `(${x},${y}) 往前走卻變遠或變高`)
            must(prev.D - w.D < 5 && prev.Y - w.Y < 5, `(${x},${y}) 位置跳了一段`)
          }
          prev = { y, D: w.D, Y: w.Y }
        }
      }
      must(n > 20000, `只掃到 ${n} 點`)
      return `${n} 個可走位置`
    },
  },
  {
    name: '2.5D 辦公室：每個場景的起點與熱點接近點都站得上去，不在家具輪廓裡',
    run: (ctx) => {
      const ok = walkableOf(ctx)
      const all: [string, P][] = []
      for (const f of [...OFFICES, 'src/chapters/ch2/Seats32.tsx', NPC]) {
        const s = ctx.file(f)
        const found = [...pts(s, /approach: \{ x: (\d+), y: (\d+) \}/g), ...s.split('\n').filter((l) => l.includes('useState<P>(')).flatMap((l) => pts(l, /\{ x: (\d+), y: (\d+) \}/g))]
        must(found.length > 0, `${f} 找不到接近點`)
        found.forEach((p) => all.push([f, p]))
      }
      for (const [f, p] of all) {
        // 賴納、米洛的接近點也在 NPC_SPOT；全部要能走、要踩在面上、不必靠「往前挪」才看得到
        must(ok(p), `${f} (${p.x},${p.y}) 不在可走範圍`)
        const w = standOf(p)
        must(w.zone === 'platform' ? w.Y === PLAT : w.Y === 0, `${f} (${p.x},${p.y}) 懸空：高 ${w.Y}`)
        near(pullAt(w), BASE_PULL, `${f} (${p.x},${p.y}) 站進家具裡`, 1e-9)
      }
      must(all.length >= 30, `只找到 ${all.length} 點`)
      return `${all.length} 點`
    },
  },
  {
    name: '2.5D 辦公室：八方向對得上圖集，交界有遲滯',
    run: () => {
      const dirs: [number, number, number][] = [
        [0, 1, 0],
        [1, 0.47, 1],
        [1, 0, 2],
        [1, -0.47, 3],
        [0, -1, 4],
        [-1, 0.47, -1],
        [-1, 0, -2],
        [-1, -0.47, -3],
      ]
      for (const [dx, dy, want] of dirs) {
        const s = sectorOf(headingOf(dx, dy), want === 0 ? 4 : 0)
        same(Math.abs(want) === 4 ? Math.abs(s) : s, want, `方向 (${dx},${dy})`)
      }
      same(atlasRow(-2), { row: 2, flip: true }, '朝西用朝東的圖鏡射')
      same(atlasRow(-4), { row: 4, flip: false }, '背面不鏡射')
      same(sectorOf((Math.PI / 8) * 1.1, 0), 0, '剛過交界不換方向')
      same(sectorOf(Math.PI / 4, 0), 1, '走穩了才換')
    },
  },
  {
    name: '2.5D 辦公室：網址、設定、失敗紀錄決定用哪一種，失敗一律回平面',
    run: () => {
      for (const stored of [null, '25d', 'flat']) for (const broken of [false, true]) same(planView('2d', stored, broken).want, false, `?office=2d（設定 ${stored}、失敗 ${broken}）`)
      for (const param of [null, '25d', '3d']) for (const stored of [null, '25d', 'flat']) same(planView(param, stored, true).want, false, `失敗過（網址 ${param}、設定 ${stored}）`)
      same(planView(null, 'flat', false).want, false, '設定選平面')
      same(planView(null, '25d', false), { want: true, forced: true }, '設定選 2.5D：不因為慢就換掉')
      same(planView('25d', 'flat', false), { want: true, forced: true }, '網址蓋過設定')
      same(planView(null, null, false), { want: DEFAULT_VIEW === '25d', forced: false }, '沒設定過：照預設，太慢會自動換平面')
      same(planView(null, '亂寫', false), planView(null, null, false), '看不懂的設定當作沒設定')
      return `預設 ${DEFAULT_VIEW}`
    },
  },
  {
    name: '2.5D 辦公室：three.js 只從動態載入進來，平面圖層與測試用標記都還在，素材已登錄',
    run: (ctx) => {
      const layer = ctx.file('src/office3d/OfficeLayer.tsx')
      must(layer.includes("await import('./scene')"), '場景用動態 import')
      must(!/^import (?!type).*'\.\/scene'/m.test(layer), 'OfficeLayer 不能靜態匯入場景')
      for (const f of [...OFFICES, NPC, 'src/components/TopBar.tsx', 'src/office3d/OfficeLayer.tsx', 'src/office3d/coords.ts', 'src/office3d/spec.ts', 'src/office3d/pref.ts']) {
        const s = ctx.file(f)
        must(!s.includes("from 'three'"), `${f} 靜態匯入 three`)
        must(!/^import (?!type).*office3d\/scene'/m.test(s), `${f} 靜態匯入場景`)
      }
      for (const f of OFFICES) {
        const s = ctx.file(f)
        for (const k of ['<Office3DLayer view={o3}', '{!o3.live && <RainCanvas />}', 'ASSET.officeRoom', '<VeraSprite', 'data-testid="vera"', 'data-hotspot={h.id}']) must(s.includes(k), `${f} 少了 ${k}`)
      }
      const m = JSON.parse(ctx.file('../contracts/ASSET_MANIFEST.json')) as { assets: { target_path: string }[] }
      const media = ctx.file('public/media_manifest.json')
      for (const n of ['sprite_ada_walk8', 'sprite_ada_walk8_normal', 'sprite_milo_stand', 'sprite_milo_stand_normal']) {
        const p = `assets/office/${n}.webp`
        must(media.includes(`"${p}"`), `${p} 不在 media_manifest`)
        must(m.assets.some((a) => a.target_path === `BUILD/game/public/${p}`), `${p} 沒登錄在 ASSET_MANIFEST`)
      }
      near(standAt(0, 1080).D, 0, '畫面下緣就是深度 0', 1e-9)
    },
  },
] as Check[]
