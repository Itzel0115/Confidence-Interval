/* CH4 船內線（場五，CH4_LANE_ship_Claude.md）。
   驗：七句取代提示字的台詞各在對的條件下播；拆出來的七句緊接在原句後面；選項的字照場五；船內不再跳提示字；
   同樣的選擇，被看見幾次、延誤幾格、追兵機率雲、路線風險都跟 1d0ad27 一樣（指紋）；
   船剖面小圖：奧斯卡走的每一步都沿著船上的通道、停在台詞說的那一格；剪影站的層和淡淡程度從機率雲算；畫面上的字照場五；水密門在對的台詞換圖。 */
import { CAM_COVER, EDGES, NODES, PURSUERS, PURSUER_SEEN, PURSUER_ZH, ROUTES, applyCam, beliefP1, beliefP2, beliefP3, beliefP4, routeRisk, shipTally } from '../chapters/ch4/core'
import type { Beliefs, ShipPicks } from '../chapters/ch4/core'
import { setSp4Truth } from '../chapters/ch4/data'
import type { Sp4Truth } from '../chapters/ch4/data'
import { readStairDecidedBy } from '../chapters/ch4/start'
import { dropKey, taskR4 } from '../chapters/ch4/tasks'
import type { Tele } from '../chapters/ch4/tasks'
import { CAM_VIEW, CUT_SRC, DECKS, DECK_BAND, DECK_ZH, DOOR_CLOSED_SRC, DOOR_OPEN_SRC, HULL_RIM_SRC, HULL_SRC, NAMED, standOf, standOpacity, walkPath } from '../chapters/ch4/shipGeo'
import { initialCh4 } from '../engine'
import { judgeSubmission } from '../rlab/judge'
import { Interp } from '../rlab/rmini'
import { answers, fillTemplate, solution } from '../rlab/tasks'
import { must, near, same } from './harness'
import type { Check, Ctx } from './harness'

/** FNV-1a 32 位元，夠用來比「整批結果有沒有變」 */
function fnv(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}
const r9 = (x: number) => Math.round(x * 1e9) / 1e9
const bsKey = (bs: Beliefs) => PURSUERS.map((p) => bs[p].map(r9))

/** 船內段的原始碼（從「船內」標題到「港區」標題） */
export function shipSrc(ctx: Ctx) {
  const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx').replace(/\r\n/g, '\n')
  const a = ws.indexOf('// ================================================================ 船內')
  const b = ws.indexOf('// ================================================================ 港區')
  must(a > 0 && b > a, '找不到船內段')
  return { ws, ship: ws.slice(a, b) }
}
type Line = { id: string; zh: string; branch?: string; speaker?: string }
const scriptOf = (ctx: Ctx) => new Map((JSON.parse(ctx.file('public/data/ch4_script.json')) as { lines: Line[] }).lines.map((l) => [l.id, l]))

/** 船內的機率雲和路線風險：三種撤離餘裕 × 每一步的信念 × 每條路線 × 每支攝影機（1d0ad27 的程式算出來的指紋） */
export function shipDigest(): { n: number; digest: string } {
  const all: unknown[] = []
  for (const m of [0, 1, 2] as const) {
    const steps: [string, Beliefs][] = [['P1', beliefP1(m)], ['P2', beliefP2(m)]]
    for (const cc of [false, true]) for (const md of [false, true]) steps.push([`P3${cc}${md}`, beliefP3(m, cc, md)])
    for (const cc of [false, true]) for (const via of ['P3_casino', 'P3_alley'] as const) for (const md of [false, true]) steps.push([`P4${cc}${via}${md}`, beliefP4(m, cc, via, md)])
    for (const [k, bs] of steps) {
      all.push([m, k, bsKey(bs)])
      for (const [rk, route] of Object.entries(ROUTES)) {
        const r = routeRisk(bs, route)
        all.push([m, k, rk, r9(r.total), ...PURSUERS.map((p) => r9(r[p]))])
      }
      for (const cam of Object.keys(CAM_COVER)) for (const st of [3, 4, 10]) all.push([m, k, cam, st, bsKey(applyCam(bs, cam, st, m))])
    }
  }
  return { n: all.length, digest: fnv(JSON.stringify(all)) }
}
/** 1d0ad27 上算出來的指紋（2026-12-19） */
const SHIP_DIGEST_1D0AD27 = '533b46c1'

/** 1d0ad27 的船內段：每個選擇加幾次被看見、幾格延誤（照原本寫在序列裡的 k.spot、k.delay） */
const TALLY_1D0AD27 = (c: ShipPicks) => ({
  spot: (c.p1 === 'side' ? 1 : 0) + (c.diag === 'other' ? 1 : 0) + (c.p4 === 'gangway' || c.p4 === 'pilot' ? 1 : 0),
  delay: (c.p1 === 'side' ? 1 : 0) + (c.p2 === 'up' ? 3 : 0) + (c.diag === 'other' ? 1 : 0) + (c.p4 === 'pilot' ? 2 : 0),
})

export const CH4_SHIP_CHECKS: Check[] = [
  {
    name: 'ch4 場五接線：七句取代提示字的台詞各在對的條件下播；船內不再跳提示字',
    run: (ctx) => {
      const { ship } = shipSrc(ctx)
      const byId = scriptOf(ctx)
      const NEW = ['CH4_089_ALLEY', 'CH4_089_STAND', 'CH4_094_WAIT', 'CH4_096_QUIET', 'CH4_099_PILOT', 'CH4_098_CASINO', 'CH4_098_SIX']
      for (const id of NEW) {
        must(!!byId.get(id)?.zh, `劇本檔沒有 ${id}`)
        must(ship.includes(`'${id}'`), `${id} 沒有接到船內`)
      }
      must(!/showToast\(/.test(ship), '船內段還有提示字')
      const has = (re: RegExp, why: string) => must(re.test(ship), why)
      has(/if \(p1 === 'second'\) await s\.say\('CH4_089_R3'\)\s*else if \(p1 === 'side'\) await s\.say\('CH4_089_SPOT', 'CH4_089_SPOT2'\)\s*else await s\.say\('CH4_089_ALLEY'\)/, '089_ALLEY：選「走船員巷子」')
      has(/const stood = before <= thr && standing\.current > thr[\s\S]{0,260}?if \(stood\) await s\.say\('CH4_089_STAND'\)/, '089_STAND：任何一個決定站太久')
      has(/\} else if \(dg === 'other'\) \{\s*await s\.say\('CH4_094_MISS'\)\s*\} else await s\.say\('CH4_094_WAIT'\)/, '094_WAIT：選「先等」')
      has(/await s\.say\(c === 'call' \? 'CH4_096_CALLOUT' : 'CH4_096_QUIET'\)/, '096_QUIET：選「不點破」')
      has(/if \(p4 === 'pilot'\) await s\.say\('CH4_099_PILOT'\)\s*await s\.say\('CH4_099_SUPPLY', 'CH4_099_SUPPLY2'\)/, '099_PILOT：選引水梯，接 099_SUPPLY')
      has(/if \(ev\.cam === 'gangway'\) \{[\s\S]{0,80}?await s\.say\('CH4_098_CAM'\)\s*\} else await s\.say\(ev\.cam === 'casino' \? 'CH4_098_CASINO' : 'CH4_098_SIX'\)/, '098_CASINO／098_SIX：賭場和六層走廊的攝影機')
      // 舊提示字都不在了
      const ws = shipSrc(ctx).ws
      for (const old of ['奧斯卡從備餐間後門鑽進船員巷子', '站太久了：追兵又往前走了一格', '等了二十秒，奧斯卡自己回線了', '他彎腰替一位夫人撿起籌碼', '引水梯下面沒有船，還撞上圍巾', '五層賭場攝影機：圍巾在輪盤那桌', '六層走廊攝影機：畫面裡沒有追兵的人'])
        must(!ws.includes(old), `還有舊提示字「${old}」`)
      return `${NEW.length} 句`
    },
  },
  {
    name: 'ch4 場五接線：拆出來的七句緊接在原句後面（096_CALLOUT2 點破和不點破都播）；選項的字照場五；用到的句子都沒停播',
    run: (ctx) => {
      const { ship, ws } = shipSrc(ctx)
      const byId = scriptOf(ctx)
      const has = (re: RegExp, why: string) => must(re.test(ship), why)
      has(/s\.say\('CH4_087', 'CH4_088', 'CH4_088A'\)/, '088A 接在 088 後面')
      has(/s\.say\('CH4_089_SPOT', 'CH4_089_SPOT2'\)/, '089_SPOT2 接在 089_SPOT 後面')
      has(/s\.say\('CH4_092', 'CH4_092A'\)/, '092A 接在 092 後面')
      has(/await s\.say\(c === 'call' \? 'CH4_096_CALLOUT' : 'CH4_096_QUIET'\)\s*\/\/[^\n]*\n\s*await s\.say\('CH4_096_CALLOUT2'\)/, '096_CALLOUT2 接在點破、不點破後面')
      has(/s\.say\('CH4_097', 'CH4_097A'\)/, '097A 接在 097 後面')
      has(/s\.say\('CH4_099_SUPPLY', 'CH4_099_SUPPLY2'\)/, '099_SUPPLY2 接在 099_SUPPLY 後面')
      has(/s\.say\('CH4_099_GANGWAY', 'CH4_099_GANGWAY2'\)/, '099_GANGWAY2 接在 099_GANGWAY 後面')
      for (const t of [
        "label: '走船員巷子', sub: '艾達自己決定'",
        "label: '「那就第二條走廊。」', sub: '照奧斯卡的話回他'",
        "label: '側門出去，混進大樓梯散場的人'",
        "'22:00 船尾樓梯：往上還是往下？'",
        "label: '往下，六層不停'",
        "label: '往上，躲進八層冷凍庫'",
        "label: '讓奧斯卡自己選', sub: '他會往下'",
        "label: '巷子', sub: '艾達想走這邊'",
        "label: '賭場', sub: '奧斯卡想走這邊'",
        "'他又開始評地毯了。'",
        "label: '「奧斯卡，你每次怕，就會開始點評。」'",
        "label: '四層登船口'",
        "'21:59 備餐間：往哪裡走？'",
        "'22:02 五層：四百個人，還是巷子？'",
        "'22:06 三個出口'",
        "label: '二層補給門', sub: '洗衣房的拉斯穆斯會開門'",
        "label: '六層引水梯'",
      ])
        must(ship.includes(t), `少了 ${t}`)
      for (const t of ['後面那扇巷子', '每間飯店都有第二條走廊', '側門大樓梯', '艉梯', '六樓不停', '八樓冷凍庫', "'你選'", '巷子線', '賭場線', '開始評鑑', '他在評地毯', '四層主舷梯']) must(!ship.includes(t), `還有舊字 ${t}`)
      must(ws.includes("['gangway', '4 層登船口']") && !ws.includes('4 層舷梯'), '攝影機按鈕寫「4 層登船口」')
      const used = [...ship.matchAll(/'(CH4_[0-9A-Z_]+)'/g)].map((m) => m[1]).filter((id) => !id.startsWith('CH4_WS') && !id.startsWith('CH4_HUB'))
      for (const id of used) must(byId.has(id) && byId.get(id)!.branch !== 'retired_round2', `${id} 不存在或已停播`)
      return `船內用到 ${new Set(used).size} 句`
    },
  },
  {
    name: 'ch4 場五：同樣的選擇，被看見次數和延誤跟 1d0ad27 一樣；機率雲、路線風險、攝影機的更新跟 1d0ad27 一樣（指紋）',
    run: (ctx) => {
      let n = 0
      for (const p1 of ['alley', 'second', 'side'] as const)
        for (const p2 of ['down', 'up'] as const)
          for (const diag of ['bulkhead', 'wait', 'other'] as const)
            for (const p4 of ['supply', 'gangway', 'pilot'] as const) {
              const c = { p1, p2, diag, p4 }
              same(shipTally(c), TALLY_1D0AD27(c), JSON.stringify(c))
              n += 1
            }
      const { ship } = shipSrc(ctx)
      must(!/k\.(spot|delay) \+=/.test(ship), '船內段不再自己加 k.spot、k.delay')
      must(/const k = shipTally\(\{ p1: p1 as ShipPicks\['p1'\], p2: dir, diag: dg as ShipPicks\['diag'\], p4: p4 as ShipPicks\['p4'\] \}\)/.test(ship), '船內段用 shipTally 算')
      must(/if \(stood\) setCh4\(\{ dDelay: ch4\(\)\.dDelay \+ 1 \}\)/.test(ship), '站太久照舊加一格延誤')
      same(NODES.length, 39, '格子數')
      const d = shipDigest()
      same(d.digest, SHIP_DIGEST_1D0AD27, `機率雲與路線風險指紋（${d.n} 筆）`)
      return `${n} 種選法；指紋 ${d.digest}（${d.n} 筆）`
    },
  },
]

const TELE_SETS: Tele[][] = [[], ['noise'], ['batt'], ['wifi'], ['noise', 'batt'], ['noise', 'wifi'], ['batt', 'wifi']]
function judgeR4(ctx: Ctx, extra: Tele[], fill?: (a: Record<string, string>) => Record<string, string>) {
  setSp4Truth(JSON.parse(ctx.file('public/data/sp4_truth.json')) as Sp4Truth)
  const t = taskR4(extra)
  const env = new Interp()
  must(env.run(t.setup ?? ''), 'R4 setup 沒跑完')
  const code = fill ? fillTemplate(t.template, fill(answers(t))) : solution(t)
  return { t, j: judgeSubmission(t, 'cloze', env.env, null, code) }
}

CH4_SHIP_CHECKS.push(
  {
    name: 'ch4 場五 R4：第二格的答案是 prop.table，範本第二行是 post <- ⟦norm⟧(raw_post)；七種拉法的解答都等於真值（Python 算的 sp4_truth）；填 sum、max 不會過；說明照場五',
    run: (ctx) => {
      const T = JSON.parse(ctx.file('public/data/sp4_truth.json')) as Sp4Truth
      let n = 0
      for (const ex of TELE_SETS) {
        const { t, j } = judgeR4(ctx, ex)
        same(j.status, 'ok', `解答（${ex.join('+') || '沒拉'}）`)
        const post = (j.sandbox.env.get('post') as { v: number[] }).v
        const want = T.dropout.posteriors[dropKey(ex)]
        for (let i = 0; i < 3; i++) near(post[i], want[i], `post[${i}]（${ex.join('+') || '沒拉'}）`, 1e-12)
        same(answers(t).norm, 'prop.table', '第二格答案')
        same(t.blanks.find((b) => b.id === 'norm')!.chips, [{ v: 'prop.table', zh: '換成比例（加起來是 1）' }, { v: 'sum', zh: '加總' }, { v: 'max', zh: '最大值' }], '第二格選項')
        must(t.template.split('\n')[2] === 'post <- ⟦norm⟧(raw_post)', `範本第二行：${t.template.split('\n')[2]}`)
        for (const wrong of ['sum', 'max']) {
          const w = judgeR4(ctx, ex, (a) => ({ ...a, norm: wrong })).j
          must(w.status !== 'ok', `第二格填 ${wrong} 卻過了`)
          must((w.message ?? '').includes('prop.table()'), `第二格填 ${wrong} 的回饋沒指向 prop.table：${w.message}`)
        }
        for (const c of t.blanks.find((b) => b.id === 'extra')!.chips) must(!/遙測|音訊/.test(c.zh), `空格 1 還有舊字：${c.zh}`)
        n += 1
      }
      const t = taskR4(['noise', 'batt'])
      same(t.goal, '奧斯卡斷訊 20 秒：是金屬艙壁、干擾器，還是耳機沒電？', 'R4 目標')
      same(t.logTitle, 'R 實作 4｜梯井斷訊是哪一種原因', 'R4 紀錄標題')
      same(t.brief?.title, '斷訊的原因 ・ R 實作 4', 'R4 說明標題')
      same(t.brief?.lines, ['prior＝還沒看紀錄之前，三種原因各有多可能；l_ 開頭的＝每一條紀錄在三種原因下，長成現在這樣的機率。', '預設只有聲音和訊號強度；米洛另外拉了 雜訊底、耳機電池。'], 'R4 說明')
      must(t.template.startsWith('# 事前乘上每一條紀錄的機率，再換成加起來是 1 的比例\n'), 'R4 範本註解')
      must((t.setup ?? '').includes('# 每條紀錄長成這樣的機率：依序是艙壁、干擾、電池'), 'R4 準備區註解')
      same(t.concept, '三種原因都會讓聲音一下子斷掉，這條紀錄在三種原因下的機率幾乎一樣，乘進去等於沒乘。真正分得出來的是訊號怎麼掉：一層一層往下掉的是金屬艙壁。', 'R4 概念提示')
      same(t.syntax, 'prior * l_aud 會把三個數一個對一個相乘。prop.table() 把一排數字換成比例，三個數加起來等於 1。', 'R4 語法提示')
      // 拉了紀錄卻沒乘進去、乘了雷達漣漪：回饋照舊分得出來
      must(judgeR4(ctx, ['noise', 'batt'], (a) => ({ ...a, extra: '1' })).j.message?.includes('沒有乘進去'), '沒乘紀錄的回饋')
      return `${n} 種拉法；艙壁 ${T.dropout.posteriors.default[0].toFixed(4)}（沒拉）、${T.dropout.posteriors.noise_batt[0].toFixed(4)}（雜訊底＋電池）`
    },
  },
  {
    name: 'ch4 場五旗標：船尾樓梯「誰決定的」，狀態預設艾達；選「讓奧斯卡自己選」存成奧斯卡；ci_ch4_flags 舊存檔讀不到當成艾達',
    run: (ctx) => {
      same(initialCh4().p2By, 'ada', '狀態預設')
      const { ship } = shipSrc(ctx)
      must(ship.includes("setCh4({ p2: dir, p2By: p2 === 'you' ? 'oscar' : 'ada' })"), '船尾樓梯寫入 p2By')
      // 方向照舊：讓奧斯卡自己選還是往下
      must(ship.includes("const dir = p2 === 'up' ? 'up' : 'down'"), '方向照舊')
      const sum = ctx.file('src/chapters/ch4/Ch4Summary.tsx')
      must(sum.includes("stairDecidedBy: ch4.p2By === 'oscar' ? 'OSCAR' : 'ADA',"), '結算寫入 ci_ch4_flags.stairDecidedBy')
      same(readStairDecidedBy(null), 'ADA', '沒有旗標')
      same(readStairDecidedBy({ capture: 'FULL', capturedRows: 600 }), 'ADA', '舊存檔沒有這一欄')
      same(readStairDecidedBy({ stairDecidedBy: 'OSCAR' }), 'OSCAR', '奧斯卡')
      same(readStairDecidedBy({ stairDecidedBy: 'oscar' }), 'ADA', '值不對')
      // 既有欄位名字沒變
      const st = ctx.file('src/chapters/ch4/start.ts')
      for (const k of ['capture', 'capturedRows', 'exitMargin', 'carDamage', 'rapport', 'rocheGuardsNoticed', 'askedSevenFeatures', 'rainSecondAdjust', 'habit']) must(new RegExp(`\\n  ${k}: `).test(st.replace(/\r\n/g, '\n')), `Ch4Flags 少了 ${k}`)
      return 'p2By／stairDecidedBy'
    },
  },

  {
    name: 'ch4 場五小圖：奧斯卡沿著船上的通道一格一格走，停在台詞說的那一格；每一種選法都走得到',
    run: () => {
      const adj = new Set(EDGES.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]))
      const legs: [string, string[], string][] = []
      // 照 Ch4Workstation 的四次 walkTo：P1 → 6CA，P2 → 5CA，P3 → 3X／3CF，P4 → 4PM／2CM
      for (const r1 of [ROUTES.P1_staff, ROUTES.P1_public]) legs.push(['7PA', r1, '6CA'])
      for (const r2 of [ROUTES.P2_up, ROUTES.P2_down]) legs.push(['6CA', r2, '5CA'])
      legs.push(['5CA', ROUTES.P3_casino, '3X'], ['5CA', ROUTES.P3_alley, '3CF'])
      for (const from of ['3X', '3CF']) legs.push([from, ROUTES.P4_gangway, '4PM'], [from, ROUTES.P4_pilot, '2CM'], [from, ROUTES.P4_supply, '2CM'])
      let steps = 0
      for (const [from, route, to] of legs) {
        const path = walkPath(from, route, to)
        same(path[0], from, `${from}→${to} 起點`)
        same(path[path.length - 1], to, `${from}→${to} 終點`)
        for (let i = 1; i < path.length; i++) must(adj.has(`${path[i - 1]}|${path[i]}`), `${from}→${to} 第 ${i} 步 ${path[i - 1]}→${path[i]} 不是通道`)
        for (const n of path) must(NODES.includes(n), `${n} 不是格子`)
        steps += path.length - 1
      }
      // 滑過選項的虛線：從奧斯卡現在那格走到路線最後一格
      for (const [k, r] of Object.entries(ROUTES)) {
        const path = walkPath(r[0], r, r[r.length - 1])
        same(path[path.length - 1], r[r.length - 1], `${k} 虛線終點`)
      }
      return `${legs.length} 段、${steps} 步`
    },
  },
  {
    name: 'ch4 場五小圖：剪影站在機率最大的那一層，越不確定越淡；台詞點名誰誰就閃；攝影機截圖照場五',
    run: (ctx) => {
      let n = 0
      for (const m of [0, 1, 2] as const)
        for (const bs of [beliefP1(m), beliefP2(m), beliefP3(m, true), beliefP3(m, false, true), beliefP4(m, true, 'P3_alley'), beliefP4(m, false, 'P3_casino', true)]) {
          for (const st of standOf(bs)) {
            const mass: Record<number, number> = {}
            NODES.forEach((c, i) => {
              const d = Number(c[0])
              mass[d] = (mass[d] ?? 0) + (bs[st.p][i] ?? 0)
            })
            const best = Math.max(...DECKS.map((d) => mass[d] ?? 0))
            near(mass[st.deck] ?? 0, best, `${st.p} 站的層`, 1e-12)
            near(st.conf, best, `${st.p} 的確定程度`, 1e-12)
            const op = standOpacity(st.conf)
            must(op >= 0.28 && op <= 1, `${st.p} 淡淡程度 ${op}`)
            n++
          }
        }
      must(standOpacity(1) === 1 && Math.abs(standOpacity(0) - 0.28) < 1e-12, '最確定 1、最不確定 0.28')
      // 點名：那一句真的提到那個人
      const lines = scriptOf(ctx)
      for (const [id, ps] of Object.entries(NAMED)) {
        const l = lines.get(id)
        must(!!l, `${id} 不在台詞表`)
        for (const p of ps) must(l!.zh.includes(PURSUER_ZH[p].replace(/的$/, '')), `${id} 沒有提到${PURSUER_ZH[p]}`)
      }
      same(CAM_VIEW.casino.shot, 'il_sp3_01_main_hall', '賭場攝影機的截圖')
      same(CAM_VIEW.gangway.shot, 'il_sp4_05_gangway_guards', '登船口攝影機的截圖')
      same([CAM_VIEW.cam6.deck, CAM_VIEW.casino.deck, CAM_VIEW.gangway.deck], [6, 5, 4], '攝影機在哪一層')
      // 層的帶子由上往下接起來
      for (let i = 1; i < DECKS.length; i++) same(DECK_BAND[DECKS[i]][0], DECK_BAND[DECKS[i - 1]][1], `${DECKS[i]} 層接在 ${DECKS[i - 1]} 層下面`)
      return `${n} 個剪影；${Object.keys(NAMED).length} 句點名`
    },
  },
  {
    name: 'ch4 場五小圖：畫面上的字照場五（登船口、四個人的名字和小字、羅許的保全、紀錄）；斷訊和寫 R4 時關門（A115），回線那三句開門（A116）；寫 R 收成一條',
    run: (ctx) => {
      const { ws, ship } = shipSrc(ctx)
      const map = ctx.file('src/chapters/ch4/ShipEscapeMap.tsx')
      const cut = ctx.file('src/chapters/ch4/ShipCutaway.tsx')
      same(DECK_ZH[4], '四層 登船口', '四層的名字')
      for (const [p, s] of [['ShipEscapeMap', map], ['ShipCutaway', cut], ['shipGeo', ctx.file('src/chapters/ch4/shipGeo.ts')], ['core', ctx.file('src/chapters/ch4/core.ts')]] as const) must(!s.includes('四層 舷梯'), `${p} 還有「四層 舷梯」`)
      same(PURSUER_ZH, { ring: '戴戒指的', flat: '平頭的', scarf: '戴圍巾的', glove: '戴灰手套的' }, '四個人的名字')
      same(PURSUER_SEEN, { ring: '跟在少校後面', flat: '登船口', scarf: '賭場門口', glove: '六層套房' }, '四個人的小字')
      must(map.includes('上校的手下') && map.includes('羅許的保全') && map.includes('PURSUER_SEEN[p]'), '圖例標題、小字、灰菱形')
      must(map.includes('會經過：') && map.includes('PURSUER_ZH[p]'), '「會經過」用名字')
      must(!map.includes('data-cell='), '船內已移除下方 39 格示意圖，以側剖面為唯一戰術主圖')
      must(map.includes('deckLabelPos(') && map.includes('data-testid="ship-tac-bar"') && map.includes('data-prob-chip='), '戰術主圖具內緣樓牌、機率小牌與 56px 戰術列')
      must(cut.includes('data-heat-fog='), '船剖面整合低飽和追兵機率光霧')
      must(!/遙測/.test(ship) && ws.includes('>22:01:10 斷訊・紀錄<'), '斷訊那一條叫「紀錄」')
      // 收成一條、斷訊、攝影機、閃一下、走路都接進小圖
      must(/collapsed: showR/.test(ws), '寫 R 時小圖收成一條')
      for (const k of ['walking,', 'drop,', 'cam: camLive', 'flash,']) must(ws.includes(k), `小圖少了 ${k}`)
      // 水密門：關門在 092 之前，開門在選完原因之後；094_OK_V 前收起來
      const i092 = ship.indexOf("await s.say('CH4_092', 'CH4_092A')")
      const iClose = ship.lastIndexOf("setDoor('closed')", i092)
      const iOpen = ship.indexOf("setDoor('open')")
      const iOk = ship.indexOf("await s.say('CH4_094_OK')")
      const iMiss = ship.indexOf("await s.say('CH4_094_MISS')")
      const iWait = ship.indexOf("await s.say('CH4_094_WAIT')")
      const iV = ship.indexOf("await s.say('CH4_094_OK_V')")
      must(iClose > 0 && iClose < i092, '斷訊時關門')
      must(iOpen > i092 && iOpen < iOk && iOpen < iMiss && iOpen < iWait, '三句回線前開門')
      must(ship.lastIndexOf('setDoor(null)', iV) > iOk, '094_OK_V 前收起門')
      must(ws.includes('door === \'open\' ? DOOR_OPEN_SRC : DOOR_CLOSED_SRC'), '門的兩張圖')
      same([CUT_SRC, HULL_SRC, DOOR_CLOSED_SRC, DOOR_OPEN_SRC].map((x) => x.match(/A11\d/)![0]), ['A113', 'A114', 'A115', 'A116'], '四張圖')
      must(HULL_RIM_SRC.endsWith('_A114r.webp'), '船殼邊')
      // 減少動態：走路直接到、雜訊停住、閃一下不動
      must(/reduceMotion \|\| path\.length < 2/.test(ship), '減少動態時直接到')
      must((cut.match(/useReducedMotion/g) ?? []).length >= 2, '小圖讀減少動態')
      return '登船口、四個名字、紀錄、A115／A116'
    },
  },
)
