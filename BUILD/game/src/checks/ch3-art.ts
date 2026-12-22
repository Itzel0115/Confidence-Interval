/* CH3 美術 A：Wave12 接進主賭廳（製作人 2026-12-16，CH3_ART_Claude.md）。
   驗：A70～A81、A105 登錄且檔案在；桌面透視對得上 A37 原本兩張牌；翻牌照 core 揭露的順序一張一張來（第 2 手兩張死潮分開翻）；
   鏡頭被擋時桌上沒有牌面；注額級距沿用；舊的局部裁切、CSS 斜條紋、夫人漫畫上的紅圈都拿掉了。 */
import { MainTable } from '../chapters/ch3/core'
import type { Card } from '../chapters/ch3/core'
import { A37_QUADS, CARD_H, CARD_W, SLOT_DX, deadFlips, feltSlots, feltToWorld, handFlip, stacksFor } from '../chapters/ch3/felt'
import type { FeltCmp } from '../chapters/ch3/felt'
import { must, same } from './harness'
import type { Check, Ctx } from './harness'

const IDS = ['A70', 'A71', 'A72', 'A73', 'A74', 'A75', 'A76', 'A77', 'A78', 'A79', 'A80', 'A81', 'A105']
const txt = (c: Card) => `${c.s}${c.r}`
const deckOf = (ctx: Ctx): Card[] => (JSON.parse(ctx.file('public/data/sp3_truth.json')) as { decks: { main: [number, string][] } }).decks.main.map(([r, s]) => ({ r, s }))

/** 照遊戲 reveal() 的順序打一局（前兩手奧斯卡付座位費押漲一百，其餘照常規），記下每一次翻牌 */
function playFlips(ctx: Ctx) {
  const t = new MainTable(deckOf(ctx))
  const flips: (FeltCmp & { hand: number })[] = []
  while (!t.done) {
    const prev = t.tide
    const b = t.routine()
    const h = t.play(b.kind, b.amt)
    flips.push({ ...handFlip(t, prev), hand: h.hand })
    for (const d of deadFlips(t)) flips.push({ ...d, hand: h.hand })
  }
  return { t, flips }
}

export const CH3_ART_CHECKS: Check[] = [
  {
    name: 'ch3 美術 A：A70～A81、A105 登錄在 ASSET_MANIFEST，檔案在 ch3table/',
    run: (ctx) => {
      const m = JSON.parse(ctx.file('../contracts/ASSET_MANIFEST.json')) as { total_assets: number; assets: { id: string; wave: string; target_path: string; filename: string }[] }
      same(m.total_assets, m.assets.length, 'total_assets 等於實際筆數')
      for (const id of IDS) {
        const a = m.assets.filter((x) => x.id === id)
        must(a.length === 1, `${id} 應該剛好登錄一次（找到 ${a.length}）`)
        must(a[0].wave === 'round2_ch3_wave12', `${id} 的 wave 是 ${a[0].wave}`)
        must(a[0].target_path === `BUILD/game/public/assets/ch3table/${a[0].filename}`, `${id} 的路徑 ${a[0].target_path}`)
        ctx.file(`public/assets/ch3table/${a[0].filename}`)
        must(ctx.file('public/media_manifest.json').includes(`assets/ch3table/${a[0].filename}`), `${id} 不在 media_manifest`)
      }
      same(m.assets.find((x) => x.id === 'A73')?.filename, 'ch3_cuff_push_ring.webp', 'A73 檔名')
      same(m.assets.find((x) => x.id === 'A105')?.filename, 'il_sp3_07_washroom.webp', 'A105 檔名')
      must(!m.assets.some((x) => /^ch3_cuff_push\.(png|webp)$/.test(x.filename)), '沒有戒指的 ch3_cuff_push 不匯入')
      return `${IDS.length} 筆，共 ${m.total_assets}`
    },
  },
  {
    name: 'ch3 美術 A：桌面透視把兩個牌位放回 A37 原本兩張牌的位置（四個角誤差 8 px 內）',
    run: () => {
      const corners = (dx: number): [number, number][] => [
        [13 + dx, 19],
        [686 + dx, 19],
        [686 + dx, 982],
        [13 + dx, 982],
      ]
      let worst = 0
      ;[0, SLOT_DX].forEach((dx, k) =>
        corners(dx).forEach(([x, y], i) => {
          const [u, v] = feltToWorld(x, y)
          const [wu, wv] = A37_QUADS[k][i]
          worst = Math.max(worst, Math.hypot(u - wu, v - wv))
        }),
      )
      must(worst < 8, `最大誤差 ${worst.toFixed(1)} px`)
      const [cx, cy] = feltToWorld(CARD_W / 2, CARD_H / 2)
      must(Math.abs(cx / 1672 - 0.39) < 0.03 && Math.abs(cy / 941 - 0.8) < 0.03, `左牌中心（實作單說約 39%、80%）在 ${(cx / 16.72).toFixed(1)}%、${(cy / 9.41).toFixed(1)}%`)
      return `最大誤差 ${worst.toFixed(1)} px，左牌中心 ${(cx / 16.72).toFixed(1)}%、${(cy / 9.41).toFixed(1)}%`
    },
  },
  {
    name: 'ch3 美術 A：桌上一張一張翻牌，順序跟 core 揭露的一樣；第 2 手兩張死潮分開翻',
    run: (ctx) => {
      const { t, flips } = playFlips(ctx)
      same(flips.map((f) => txt(f.card)), t.revealed.slice(1).map(txt), '翻牌順序＝牌盒揭露順序（第一張潮以外）')
      flips.forEach((f, i) => {
        same(f.at, i + 1, `第 ${i + 1} 次翻牌的位置`)
        same(txt(f.prev), txt(t.revealed[i]), `第 ${i + 1} 次翻牌左邊那張`)
      })
      const h2 = flips.filter((f) => f.hand === 2)
      same(
        h2.map((f) => [f.dead ? '死潮重翻' : '開牌', txt(f.card)]),
        [
          ['開牌', '鷗1'],
          ['死潮重翻', '鑰1'],
          ['死潮重翻', '鐘7'],
        ],
        '第 2 手（CH3_022b、022c 那幾張）',
      )
      same(txt(flips[0].card), '鷗4', '第 1 手開出來的牌')
      return `${flips.length} 次翻牌，其中死潮 ${flips.filter((f) => f.dead).length} 次`
    },
  },
  {
    name: 'ch3 美術 A：牌位——平常左邊是當前潮、右邊是牌背；翻牌時並排；鏡頭被擋時沒有任何牌面',
    run: () => {
      const a: Card = { r: 5, s: '錨' }
      const b: Card = { r: 2, s: '鑰' }
      same(feltSlots({ n: 6, cmp: null, camOff: false }, a), [
        { id: 5, slot: 0, face: a },
        { id: 6, slot: 1, face: null },
      ], '平常')
      same(feltSlots({ n: 7, cmp: { prev: a, card: b, at: 6, dead: false }, camOff: false }, b), [
        { id: 5, slot: 0, face: a },
        { id: 6, slot: 1, face: b },
      ], '翻牌那一刻（右邊那張跟先前的牌背是同一個元件）')
      for (const f of [
        { n: 7, cmp: null, camOff: true },
        { n: 7, cmp: { prev: a, card: b, at: 6, dead: false }, camOff: true },
      ])
        must(feltSlots(f, b).every((s) => s.face === null), '鏡頭被擋時桌上露出了牌面')
      same(feltSlots({ n: 0, cmp: null, camOff: false }, null), [], '還沒開局')
    },
  },
  {
    name: 'ch3 美術 A：注額級距沿用（塔數與塔高），舊畫法都拿掉了',
    run: (ctx) => {
      same([100, 300, 301, 1000, 1001, 2500, 2501, 5000].map(stacksFor), [[0], [0], [1], [1], [1, 0], [1, 0], [2, 1, 0], [2, 1, 0]], '級距')
      const table = ctx.file('src/chapters/ch3/TidelineTable.tsx')
      const felt = ctx.file('src/chapters/ch3/TableFelt.tsx')
      must(!/CHIP_CROPS|il_sp3_01_main_hall|repeating-linear-gradient/.test(table), 'TidelineTable 還留著 A37 局部裁切或 CSS 斜條紋')
      must(!/il_sp3_01_main_hall\.(?:png|webp)|repeating-linear-gradient/.test(felt), 'TableFelt 還在用 A37 或 CSS 斜條紋')
      for (const f of ['ch3_table_clean', 'ch3_tweed_occlusion', 'ch3_cuff_push_ring', 'ch3_card_back', 'ch3_chips_burgundy_tall']) must(felt.includes(f), `TableFelt 沒用到 ${f}`)
      must(!felt.includes('ch3_noor_thumb') && !felt.includes('il_sp3_07_washroom'), 'A81、A105 本批只登錄，不上畫面')
      const comics = ctx.file('src/chapters/ch3/Ch3Comics.tsx')
      must(!comics.includes('ch3-chip-spin'), '夫人轉籌碼的漫畫還疊著程式畫的紅圈')
      must(comics.includes('il_sp3_05_lady_chip'), '夫人轉籌碼的漫畫沒有用 A42')
    },
  },
]
