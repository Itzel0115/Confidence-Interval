/* CH4 港區新底圖（A149）。驗：16 條路都有中心線、鍵名等於 SEGS、端點落在 SEGS 的起訖節點；
   畫面用的時間軸（harbourTrace）跟 harborRun 全部組合逐項一樣；harborRun 本身跟 da0b7df 一樣（指紋）；
   時間軸首尾相接、到每個節點的時刻等於 harborRun 的事件時刻；地圖上的字改成灰車、黑車；素材登錄。 */
import { DEFAULT_POLICY, SEGS, harborRun } from '../chapters/ch4/core'
import type { HarborPolicy, HarborResult } from '../chapters/ch4/core'
import { CAR, GEO, HARBOUR_CARS, HARBOUR_FISH, HARBOUR_MAP, HARBOUR_OCCLUSION, HARBOUR_PARTS, HARBOUR_PLAZA, HARBOUR_ROADLIGHT, HARBOUR_TRAM, HARBOUR_BRIDGE_OPEN, HARBOUR_OCCLUSION_OPEN, BRIDGE_DECK_FADE_MS, FISH_J, NODE_PT, ROUTE, BARRIER, DECK_OPEN_HULL, GREY_SPOT, X_HOLD, atArc, SEG_KEYS, choiceSegs, routeAt } from '../chapters/ch4/harbourGeo'
import { bridgeAt, carRect, convexOverlap, deckClearT, runPath, skidSpan, stagePoses } from '../chapters/ch4/HarbourStage'
import type { RunPath } from '../chapters/ch4/HarbourStage'
import { setSp4Truth } from '../chapters/ch4/data'
import { R6_CLIFF_ROWS, taskR5, taskR6 } from '../chapters/ch4/tasks'
import { STRIP, pct } from '../chapters/ch4/BridgeStrip'
import { callLines, funicularLines } from '../chapters/ch4/scene7Lines'
import { harbourTrace, lagAt, oscAt } from '../chapters/ch4/harbourTrace'
import type { HarbourTrace } from '../chapters/ch4/harbourTrace'
import { pngExists, readPng } from './ch4-png'
import type { Rgba } from './ch4-png'
import { must, near, same } from './harness'
import type { Check } from './harness'
import type { Pt } from '../chapters/ch4/harbourGeo'

/** 畫面上這一刻畫出來的車（跟 HarbourStage 的條件一樣：黑車沒失聯、灰車在跟、沿線距離不是負的） */
function drawnCars(tr: HarbourTrace, rp: RunPath, skid: [number, number] | null, t: number) {
  const P = stagePoses(tr, rp, skid, t)
  const out: { k: 'oscar' | 'black' | 'grey'; x: number; y: number; a: number }[] = [{ k: 'oscar', ...P.osc }]
  if (P.bVisible && P.bS !== null && P.bLag !== null && P.bS >= 0) out.push({ k: 'black', ...atArc(rp.poly, P.bS) })
  if (lagAt(tr.a, t) !== null && P.aS !== null && P.aS >= 0) out.push({ k: 'grey', ...atArc(rp.poly, P.aS) })
  return out
}
/** 放下的欄杆畫出來的長方形（A151 欄杆照 Barrier 元件的縮放：樞軸前後、上下各多少 px） */
function barrierRect(): Pt[] {
  const [bx0, by0, bx1, by1] = BARRIER.src
  const sc = BARRIER.len / (bx1 - bx0)
  const u0 = -(BARRIER.pivotSrc[0] - bx0) * sc
  const u1 = (bx1 - BARRIER.pivotSrc[0]) * sc
  const v0 = -(BARRIER.pivotSrc[1] - by0) * sc * 1.7
  const v1 = (by1 - BARRIER.pivotSrc[1]) * sc * 1.7
  const r = (BARRIER.downDeg * Math.PI) / 180
  const u: Pt = [Math.cos(r), Math.sin(r)]
  const v: Pt = [-u[1], u[0]]
  const [px, py] = BARRIER.pivot
  const at = (a: number, b: number): Pt => [px + u[0] * a + v[0] * b, py + u[1] * a + v[1] * b]
  return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]
}
/** 兩個凸多邊形的最短距離（重疊時是 0） */
function polyDist(A: Pt[], B: Pt[]): number {
  if (convexOverlap(A, B)) return 0
  const pd = (p: Pt, a: Pt, b: Pt) => {
    const ab: Pt = [b[0] - a[0], b[1] - a[1]]
    const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2)))
    return Math.hypot(p[0] - a[0] - ab[0] * k, p[1] - a[1] - ab[1] * k)
  }
  let d = Infinity
  for (const [P, Q] of [[A, B], [B, A]])
    for (const p of P) for (let i = 0; i < Q.length; i++) d = Math.min(d, pd(p, Q[i], Q[(i + 1) % Q.length]))
  return d
}
/** 點在凸多邊形裡（含邊） */
function inConvex(P: Pt[], q: Pt): boolean {
  let sign = 0
  for (let i = 0; i < P.length; i++) {
    const a = P[i]
    const b = P[(i + 1) % P.length]
    const c = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])
    if (Math.abs(c) < 1e-9) continue
    if (sign === 0) sign = Math.sign(c)
    else if (Math.sign(c) !== sign) return false
  }
  return true
}

/** 全部組合：起跑差距 0.5–2.5（每 0.25）、D1–D6、提前等待 0–3 次、雨天模式有沒有及時切 */
const BRIDGE0 = 30
function* grid(): Generator<[number, Partial<HarborPolicy>]> {
  for (let gi = 0; gi <= 8; gi++)
    for (const d1 of ['quay', 'customs'] as const)
      for (const d2 of ['hide', 'go'] as const)
        for (const d3 of ['cross', 'detour'] as const)
          for (const d4 of ['staff', 'public'] as const)
            for (const d5 of ['harbor', 'bell'] as const)
              for (const d6 of ['canal', 'uphill'] as const)
                for (let pw = 0; pw <= 3; pw++)
                  for (const rr of [true, false]) yield [0.5 + gi * 0.25, { d1, d2, d3, d4, d5, d6, pre_waits: pw, rain_ready: rr }]
}
/** FNV-1a 32 位元，夠用來比「整批結果有沒有變」 */
function fnv(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}
const pick = (r: HarborResult) => [r.board, r.t_L, r.A_plat, r.B_plat, r.first, r.damage, r.clean, r.on_time, r.B_lost, r.bridge, r.t_gate, r.side, r.events, r.g_final, r.t_d3, r.legs]
/** da0b7df 的 harborRun 跑上面全部組合的指紋（2026-12-18 在 da0b7df 上算出） */
const DA0B7DF_DIGEST = '65604c49'

export const CH4_HARBOUR_CHECKS: Check[] = [
  {
    name: 'ch4 港區：16 條路都有中心線，鍵名等於 SEGS，兩端落在 SEGS 的起訖節點',
    run: () => {
      same([...SEG_KEYS].sort(), Object.keys(SEGS).sort(), '路段鍵名')
      for (const k of SEG_KEYS) {
        const [a, b] = SEGS[k]
        const pts = (GEO.roads as Record<string, unknown[]>)[k]
        same([pts[0], pts[pts.length - 1]], [a, b], `${k} 起訖`)
        must(ROUTE[k].len > 40, `${k} 太短`)
        const p0 = routeAt(k, 0)
        const p1 = routeAt(k, 1)
        near(p0.x, NODE_PT[a][0], `${k} 起點 x`, 1e-6)
        near(p1.y, NODE_PT[b][1], `${k} 終點 y`, 1e-6)
        // 中心線都在 A149 的 16:9 取景裡
        for (const [x, y] of ROUTE[k].pts) must(x >= 0 && x <= 1536 && y >= GEO.frame[1] && y <= GEO.frame[3], `${k} 有點跑出取景 (${x}, ${y})`)
      }
      return `${SEG_KEYS.length} 條`
    },
  },
  {
    name: 'ch4 港區：畫面時間軸跟 harborRun 全部組合逐項一樣；harborRun 跟 da0b7df 一樣（指紋）',
    run: () => {
      let n = 0
      const all: unknown[] = []
      for (const [g0, pol] of grid()) {
        const r = harborRun(g0, pol)
        const tr = harbourTrace(g0, pol)
        same(pick(tr.res), pick(r), `g0=${g0} ${JSON.stringify(pol)}`)
        all.push(pick(r))
        n += 1
      }
      const dg = fnv(JSON.stringify(all))
      same(dg, DA0B7DF_DIGEST, 'harborRun 全部組合的指紋')
      return `${n} 組，指紋 ${dg}`
    },
  },
  {
    name: 'ch4 港區：時間軸首尾相接，抵達每個節點的時刻等於 harborRun 的事件時刻，開過的路依序等於 legs',
    run: () => {
      let n = 0
      for (const [g0, pol] of grid()) {
        const tr = harbourTrace(g0, pol)
        const r = tr.res
        for (let i = 1; i < tr.osc.length; i++) near(tr.osc[i].t0, tr.osc[i - 1].t1, `第 ${i} 段接不上 ${JSON.stringify(pol)}`, 1e-9)
        same(
          tr.osc.filter((p) => p.kind === 'drive').map((p) => (p as { seg: string }).seg),
          r.legs.map(([k]) => k),
          '開過的路',
        )
        // 每段開車結束、在節點停完的那一刻 = harborRun 記的節點時刻
        for (const [name, t] of r.events) {
          if (!['Y', "Y'", 'S', 'F', 'T', 'H', 'O'].includes(name)) continue
          const at = oscAt(tr, t + 1e-7)
          must(at.node === name || (at.seg !== null && SEGS[at.seg][0] === name), `${name} 在 ${t} 應在節點上，得到 ${JSON.stringify(at)}`)
        }
        const L = oscAt(tr, r.t_L + 1e-7)
        same(L.node, 'L', '抵達纜車下站')
        n += 1
      }
      return `${n} 組`
    },
  },
  {
    name: 'ch4 港區：開橋擦車只在 scrape、開橋改道走 eXT、電車只在 e5d 等、黑車失聯即撤（固定抽樣下的實際分布）',
    run: () => {
      const cnt = { scrape: 0, open: 0, none: 0, tram: 0, lost: 0, cleanB: 0, cleanA: 0 }
      for (const [g0, pol] of grid()) {
        const tr = harbourTrace(g0, pol)
        const r = tr.res
        const segs = r.legs.map(([k]) => k)
        if (pol.d3 === 'cross') {
          if (r.bridge === 'scrape') {
            cnt.scrape += 1
            must(tr.hits.some((h) => h.why === 'scrape') && segs.includes('e4'), 'scrape 要有擦撞並且過橋')
          } else if (r.bridge === 'open') {
            cnt.open += 1
            must(segs.includes('eXT') && !segs.includes('e4'), 'open 要留在西岸走 eXT')
          } else {
            cnt.none += 1
            must(segs.includes('e4'), 'none 直接過橋')
          }
        } else must(segs.includes('e3d') && r.bridge === 'none', 'detour 走 e3d')
        if (tr.tramWait) {
          cnt.tram += 1
          must(segs.includes('e5d'), '只有平交道會等電車')
        }
        if (r.B_lost) {
          cnt.lost += 1
          must(tr.bLostAt !== null, '黑車失聯要有時刻')
        } else must(tr.bLostAt === null, '沒失聯就沒有失聯時刻')
        if (!r.clean) r.B_plat < r.A_plat ? (cnt.cleanB += 1) : (cnt.cleanA += 1)
      }
      return `擦車 ${cnt.scrape}、開橋改道 ${cnt.open}、搶過 ${cnt.none}、等電車 ${cnt.tram}、黑車失聯 ${cnt.lost}；不乾淨的局黑車先到 ${cnt.cleanB}、灰車先到 ${cnt.cleanA}`
    },
  },
  {
    name: 'ch4 港區：岔路只亮可選的路；預設政策走得通；三台車長度符合港區規格',
    run: () => {
      for (const [key, at] of [['D1', 'Y'], ['D3', 'S'], ['D4', 'F'], ['D4', 'T'], ['D5', 'H'], ['D6', 'O']] as const) {
        const c = choiceSegs(key, at)
        same(Object.keys(c).length, 2, `${key}@${at} 兩個選項`)
        for (const segs of Object.values(c)) for (const s of segs) must(SEGS[s], `${key} 指到不存在的路 ${s}`)
      }
      same(choiceSegs('D2', 'Y'), {}, 'D2 不亮路')
      must(harbourTrace(2.5, DEFAULT_POLICY).osc.length > 5, '預設政策')
      must(CAR.oscar.len >= 84 && CAR.oscar.len <= 92, '奧斯卡 84–92')
      must(CAR.grey.len >= 82 && CAR.grey.len <= 88, '灰車 82–88')
      must(CAR.black.len >= 76 && CAR.black.len <= 84, '黑車 76–84')
    },
  },
  {
    name: 'ch4 港區：地圖元件自己畫的字改成灰車、黑車；素材路徑都在 ch4stage 而且登錄',
    run: (ctx) => {
      const src = ctx.file('src/chapters/ch4/HarborChaseMap.tsx') + ctx.file('src/chapters/ch4/HarbourStage.tsx')
      for (const old of ['甲車', '乙車']) must(!src.includes(old), `地圖元件還有「${old}」`)
      for (const s of ['黑車：甩掉了', '黑車：落後約', '灰車']) must(src.includes(s), `地圖元件少了「${s}」`)
      const media = ctx.file('public/media_manifest.json')
      const m = JSON.parse(ctx.file('../contracts/ASSET_MANIFEST.json')) as { assets: { id: string; target_path: string }[] }
      for (const p of [HARBOUR_MAP, HARBOUR_OCCLUSION, HARBOUR_ROADLIGHT, HARBOUR_CARS, HARBOUR_TRAM, HARBOUR_PARTS, HARBOUR_FISH, HARBOUR_PLAZA]) {
        ctx.file(`public/${p}`)
        must(media.includes(`"${p}"`), `${p} 不在 media_manifest`)
        must(m.assets.some((a) => a.target_path === `BUILD/game/public/${p}`), `${p} 沒登錄在 ASSET_MANIFEST`)
      }
    },
  },
  {
    name: 'ch4 港區補修：魚市街停在路口北端 J、港邊路從 J 往東不折返、鐘樓街從 J 開下來過 H；路口圓角；運河堤每局都打滑；A52 只在擦車時播',
    run: (ctx) => {
      const seen = new Set<string>()
      let fish = 0
      let canal = 0
      let skids = 0
      let maxTurn = 0
      for (const [g0, pol] of grid()) {
        const tr = harbourTrace(g0, pol)
        if (pol.d6 === 'canal') {
          canal++
          if (tr.hits.some((h) => h.why === 'skid')) skids++
        } else must(!tr.hits.some((h) => h.why === 'skid'), '上坡巷不該打滑')
        // 畫法只看走了哪些路：同一組路只算一次
        const key = tr.res.legs.map((l) => l[0]).join(',')
        if (seen.has(key)) continue
        seen.add(key)
        const rp = runPath(tr)
        const P = rp.poly.pts
        for (let i = 1; i + 1 < P.length; i++) {
          const a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0])
          const b = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0])
          let d = Math.abs(b - a)
          if (d > Math.PI) d = 2 * Math.PI - d
          maxTurn = Math.max(maxTurn, (d * 180) / Math.PI)
        }
        const i5 = rp.legs.findIndex((l) => l.seg === 'e5b')
        if (i5 < 0) continue
        fish++
        const at = (s: number) => {
          let j = 1
          while (j < rp.poly.cum.length - 1 && rp.poly.cum[j] < s) j++
          return P[j]
        }
        const stop = at(rp.legs[i5].s1)
        must(Math.hypot(stop[0] - FISH_J[0], stop[1] - FISH_J[1]) < 16, `魚市街的停車點不在 J：(${stop[0].toFixed(0)}, ${stop[1].toFixed(0)})`)
        const next = rp.legs[i5 + 1]
        const H = NODE_PT.H
        let nearH = Infinity
        for (let s = next.s0; s <= next.s1; s += 4) {
          const p = at(s)
          nearH = Math.min(nearH, Math.hypot(p[0] - H[0], p[1] - H[1]))
        }
        if (next.seg === 'e6a') must(nearH > 60, `港邊路又開回 H 附近（${nearH.toFixed(0)} px）`)
        else must(nearH < 16, `鐘樓街沒有開過 H（圓角內縮 16 px 內）（${nearH.toFixed(0)} px）`)
      }
      must(maxTurn < 35, `整條線有 ${maxTurn.toFixed(0)} 度的折角`)
      same(skids, canal, '運河堤打滑的局數')
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx').replace(/\r\n/g, '\n')
      const calls = ws.split('\n').flatMap((l, i) => (l.includes("s.comic('ch4_drawbridge')") ? [i] : []))
      same(calls.length, 1, 'A52 漫畫格的呼叫數')
      must(ws.split('\n')[calls[0] - 1].includes("r3.bridge === 'scrape'"), 'A52 漫畫格不在擦車那一支裡')
      return `路線組合 ${seen.size}、走魚市街 ${fish}；最大折角 ${maxTurn.toFixed(1)} 度；運河堤 ${canal} 局都打滑`
    },
  },  {
    name: 'ch4 場六接線：提示字全換成台詞，每句在該播的條件下播；009C 接在 101 後面；拆句接在原句後面；電車廣場那一側有台詞',
    run: (ctx) => {
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx').replace(/\r\n/g, '\n')
      const a = ws.indexOf('// ================================================================ 港區')
      const b = ws.indexOf('// ================================================================ 版面')
      const harbor = ws.slice(a, b)
      const script = JSON.parse(ctx.file('public/data/ch4_script.json')) as { lines: { id: string; zh: string; muted?: boolean }[] }
      const byId = new Map(script.lines.map((l) => [l.id, l]))
      const NEW = ['CH4_101_R3', 'CH4_101_R3V', 'CH4_102_CUSTOMS', 'CH4_103_GO', 'CH4_104A', 'CH4_105_TIMEOUT', 'CH4_106_CROSS2', 'CH4_106_CLEAN', 'CH4_107_PUBLIC', 'CH4_107_T', 'CH4_107_DEPOT', 'CH4_107_CROSSING', 'CH4_107_RAIN2', 'CH4_108_BELL', 'CH4_109A', 'CH4_109_SLIDE', 'CH4_101_CAM', 'CH4_102_CAM', 'CH4_108_CAM', 'CH4_109_CAM']
      for (const id of [...NEW, 'CH4_009C']) {
        const l = byId.get(id)
        must(!!l && !!l.zh, `劇本檔沒有 ${id}`)
        must(harbor.includes(`'${id}'`), `${id} 沒有接到港區`)
      }
      // 港區（含雨天模型偏樂觀的按鈕）不再有提示字
      must(!/showToast\(/.test(harbor.slice(0, harbor.indexOf('// ================================================================ 23:10'))), '港區還有提示字')
      must(!/showToast\('四段全比雨天模型慢/.test(ws), '「雨天模型偏樂觀」還是提示字')
      const has = (re: RegExp, why: string) => must(re.test(harbor), why)
      has(/s\.say\('CH4_100', 'CH4_101', 'CH4_009C'\)/, '009C 要接在 101 後面，每一局都播')
      has(/if \(pol\.current\.d1 === 'quay' && !ch4\(\)\.r3\) \{\s*setCh4\(\{ r3: true \}\)\s*await s\.say\('CH4_101_R3', 'CH4_101_R3V'\)/, '101_R3、101_R3V：碼頭便道而且還沒有「第二條」的默契')
      has(/if \(pol\.current\.d1 === 'quay'\) await s\.say\('CH4_102'\)\s*else \{[\s\S]{0,160}?await s\.say\('CH4_102_CUSTOMS'\)/, '102_CUSTOMS：海關路')
      has(/\} else await s\.say\('CH4_103_GO'\)/, '103_GO：不停直衝')
      has(/s\.say\('CH4_104', 'CH4_104A'\)/, '104A 接在 104 後面')
      has(/if \(ch4\(\)\.r3\) await s\.say\('CH4_105_RAP'\)/, '105_RAP：有「第二條」的默契才播')
      has(/if \(d3 === 'timeout'\) await s\.say\('CH4_105_TIMEOUT'\)/, '105_TIMEOUT：15 秒內沒選')
      has(/r3\.bridge === 'scrape'\) \{[\s\S]{0,120}s\.say\('CH4_106_CROSS', 'CH4_106_CROSS2'\)/, '106_CROSS2 接在 106_CROSS 後面，擦車那一支')
      has(/if \(pol\.current\.d3 === 'cross' && r3\.bridge === 'none'\) await s\.say\('CH4_106_CLEAN'\)\s*else \{[\s\S]{0,60}?setInset\('plaza'\)\s*await s\.say\('CH4_106_DETOUR'\)/, '106_CLEAN：過橋沒被敲到；其他到電車廣場播 106_DETOUR 配 A119')
      has(/if \(r3\.side === 'F'\) await s\.say\('CH4_107'\)\s*else \{\s*setInset\('plaza'\)\s*await s\.say\('CH4_107_T'\)/, '107_T：電車廣場那一側，配 A119')
      has(/if \(r3\.side === 'F'\) \{\s*if \(pol\.current\.d4 === 'staff'\) \{\s*setInset\('fish'\)\s*await s\.say\('CH4_107_ALLEY'\)\s*setInset\(null\)\s*\} else await s\.say\('CH4_107_PUBLIC'\)\s*\} else await s\.say\(pol\.current\.d4 === 'staff' \? 'CH4_107_DEPOT' : 'CH4_107_CROSSING'\)/, '107_ALLEY（A118）／107_PUBLIC／107_DEPOT／107_CROSSING 的條件')
      has(/if \(pol\.current\.d5 === 'bell'\) await s\.say\('CH4_108_BELL'\)/, '108_BELL：喊了「等等，鐘樓街」')
      has(/s\.say\('CH4_109', 'CH4_109A'\)/, '109A 接在 109 後面')
      has(/if \(fin\.events\.some\(\(\[n\]\) => n === 'skid'\)\) await s\.say\('CH4_109_SKID'\)\s*else await s\.say\('CH4_109_SLIDE'\)/, '109_SLIDE：運河堤沒打滑')
      has(/s\.say\(key === 'D1' \? 'CH4_101_CAM' : key === 'D3' \|\| key === 'D2' \? 'CH4_102_CAM' : key === 'D5' \? 'CH4_108_CAM' : 'CH4_109_CAM'\)/, '四句攝影機台詞的岔路')
      must(/rain2Pending\.current = true\s*harborRes\.current\?\.\(\{ kind: 'rain' \}\)/.test(ws) && /if \(rain2Pending\.current\) \{\s*rain2Pending\.current = false\s*await s\.say\('CH4_107_RAIN2'\)/.test(harbor), '107_RAIN2：按「雨天模型偏樂觀」')
      // 選項、題目、地圖上的字
      for (const t of ["sub: '路寬，但灰車停在北邊'", "'22:17 貨櫃場：黑車的大燈在後面。'", "label: '熄燈，裝成停著的空車'"]) must(harbor.includes(t), `少了 ${t}`)
      for (const t of ['假裝家具', '甲車停在北邊', '乙車的大燈']) must(!harbor.includes(t), `還有舊字 ${t}`)
      // 這一場用到的句子沒有被標停播
      const used = [...harbor.matchAll(/'(CH4_[0-9A-Z_]+)'/g)].map((m) => m[1]).filter((id) => !id.startsWith('CH4_HUB'))
      for (const id of used) must(byId.has(id) && !byId.get(id)!.muted, `${id} 不存在或已停播`)
      return `新句 ${NEW.length} 句都接上；港區用到 ${new Set(used).size} 句`
    },
  },
  {
    name: 'ch4 場六接線：遊戲裡沒有「甲車」「乙車」；R5 的說明照場六定稿',
    run: (ctx) => {
      const files = ['AaltoFile.tsx', 'BriefingStage.tsx', 'Ch4Comics.tsx', 'Ch4Office.tsx', 'Ch4Opening.tsx', 'Ch4Summary.tsx', 'Ch4Workstation.tsx', 'HarborChaseMap.tsx', 'HarbourStage.tsx', 'LibraryCam.tsx', 'Plates.tsx', 'Prompter.tsx', 'ShipEscapeMap.tsx', 'core.ts', 'data.ts', 'harbourGeo.ts', 'harbourTrace.ts', 'index.ts', 'libraryView.ts', 'start.ts', 'tasks.ts'].map((f) => `src/chapters/ch4/${f}`)
      for (const f of [...files, 'public/data/ch4_script.json', 'public/data/sp4_truth.json', '../contracts/ch4_script.json', 'src/components/Media.tsx'])
        for (const old of ['甲車', '乙車']) must(!ctx.file(f).includes(old), `${f} 還有「${old}」`)
      const t = taskR5()
      same(t.goal, '22:30 開合橋就要打開：照晴天和雨天的估法，各有多少機會趕不上？', 'R5 目標')
      same(t.logTitle, 'R 實作 5｜開合橋趕不趕得上', 'R5 紀錄標題')
      same(t.brief?.title, '開橋前趕不趕得上 ・ R 實作 5', 'R5 說明標題')
      same(
        t.brief?.lines,
        ['鹽倉街口到開合橋，晴天一般要 m_dry＝3.0 分鐘，s_dry＝0.10 是快慢的幅度（取對數之後的標準差）；22:25:48 出發，離開橋還剩 t_limit＝4.2 分鐘。', '雨天：時間乘 M_rain、幅度乘 S_rain，這兩個倍率是借鄰港去年雨夜的。'],
        'R5 說明',
      )
      return `查了 ${files.length + 4} 個檔`
    },
  },  {
    name: 'ch4 開橋紙帶：只在開合橋（D3）的面板上；開橋線在 R5 的 t_limit；兩條分布用 R5 的參數，斜紋那一截的面積等於 R5 的 p_dry、p_rain；機率直接拿真值；倒數照舊 15 秒',
    run: (ctx) => {
      const sp = JSON.parse(ctx.file('public/data/sp4_truth.json')) as { harbor: { r5: { p_dry: number; p_rain: number } } }
      const h = sp.harbor.r5
      const setup = taskR5().setup ?? ''
      const num = (k: string) => Number(new RegExp(`^${k} <- ([0-9.]+)$`, 'm').exec(setup)?.[1])
      same(
        { m_dry: STRIP.m_dry, s_dry: STRIP.s_dry, M_rain: STRIP.M_rain, S_rain: STRIP.S_rain, t_limit: STRIP.t_limit },
        { m_dry: num('m_dry'), s_dry: num('s_dry'), M_rain: num('M_rain'), S_rain: num('S_rain'), t_limit: num('t_limit') },
        '紙帶的參數跟 R5 一樣',
      )
      must(setup.includes(`22:25:48 出發`) && STRIP.depart === '22:25:48', '出發時刻 22:25:48，開橋線落在 22:30')
      // 常態尾巴（Abramowitz–Stegun 7.1.26，誤差 1.5e-7）：畫出來那一截的面積要等於 R5 的答案
      const upper = (z: number) => {
        const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2))
        const e = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-(z * z) / 2)
        return z >= 0 ? e / 2 : 1 - e / 2
      }
      const tail = (m: number, sd: number) => upper((Math.log(STRIP.t_limit) - Math.log(m)) / sd)
      near(tail(STRIP.m_dry, STRIP.s_dry), h.p_dry, '晴天斜紋的面積', 1e-6)
      near(tail(STRIP.m_dry * STRIP.M_rain, STRIP.s_dry * STRIP.S_rain), h.p_rain, '雨天斜紋的面積', 1e-6)
      same([pct(h.p_dry), pct(h.p_rain)], ['0.04%', '31.1%'], '紙帶上的字')
      const src = ctx.file('src/chapters/ch4/BridgeStrip.tsx')
      must(/const h = sp4\(\)\.harbor\.r5/.test(src) && src.includes('pct(h.p_rain)') && src.includes('pct(h.p_dry)'), '機率直接拿 R5 的真值')
      must(!/plnorm|pnorm|erf/.test(src.replace(/\/\/.*$/gm, '')), '紙帶自己不算機率')
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx').replace(/\r\n/g, '\n')
      must(ws.includes("strip={harborReq.key === 'D3' ? <BridgeStrip rain={!!hv?.rain} /> : null}"), '紙帶只給 D3，沒切雨天模型時淡一點')
      must(/'22:29 鹽倉開合橋：過，還是繞？',[\s\S]{0,260}?\],\s*15,\s*\)/.test(ws), 'D3 的倒數還是 15 秒')
      return `晴天 ${pct(h.p_dry)}、雨天 ${pct(h.p_rain)}；斜紋面積跟 R5 差不到 1e-6`
    },
  },  {
    name: 'ch4 場七：纜車下站四種組合（先到的是灰車或黑車 × 追兵發車前或發車後）各播對的句子；23:10 兩條路；118 兩條路；咖啡機、工作站提示、結算卡的字照列數換',
    run: (ctx) => {
      const script = JSON.parse(ctx.file('public/data/ch4_script.json')) as { lines: { id: string; muted?: boolean }[] }
      const ok = new Set(script.lines.filter((l) => !l.muted).map((l) => l.id))
      const combos = new Map<string, number>()
      for (const [g0, pol] of grid()) {
        const r = harborRun(g0, pol)
        const f = funicularLines(r)
        const gray = r.A_plat < r.B_plat
        same(f.first, gray ? 'CH4_112_GRAY' : 'CH4_112', '112 看先到月台的車')
        same([...f.before, f.door], r.clean ? ['CH4_113_CLEAN', 'CH4_114_CLEAN'] : ['CH4_113', 'CH4_113_ASK', 'CH4_113_BENNO', 'CH4_114'], '發車前／發車後')
        same(f.after, 'CH4_114A', '兩種都接 114A')
        for (const id of [f.first, ...f.before, f.door, f.after]) must(ok.has(id), `${id} 不在劇本或已停播`)
        // 地圖上 L 站演的是同一個結果：乾淨上車的局追兵在發車（board）之後才到
        if (r.clean) must(Math.min(r.A_plat, r.B_plat) >= 41 && r.board <= 41, '乾淨上車的局追兵發車後才到')
        const k = `${gray ? '灰車' : '黑車'}先到・${r.clean ? '發車後' : '發車前'}`
        combos.set(k, (combos.get(k) ?? 0) + 1)
      }
      same(callLines(2), ['CH4_116_NOTICED', 'CH4_116A'], '船上查過兩支以上')
      same(callLines(1), ['CH4_116_ASK', 'CH4_116_SURE', 'CH4_116A'], '船上查不到兩支')
      for (const id of [...callLines(0), ...callLines(3), 'CH4_115_VERA', 'CH4_118_PARTIAL', 'CH4_119_VERA']) must(ok.has(id), `${id} 不在劇本或已停播`)
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx').replace(/\r\n/g, '\n')
      must(/const fl = funicularLines\(fin\)\s*await s\.say\('CH4_110', 'CH4_111', fl\.first, \.\.\.fl\.before\)\s*setClock\('22:41'\)\s*engRef\.current\.comicStep\(1\)\s*await s\.say\(fl\.door, fl\.after\)\s*const ord = await s\.ask\(/.test(ws), '纜車下站照 funicularLines 播，再出順序的選項')
      must(ws.includes("'幫他決定順序：'") && !ws.includes('順序妳決定'), '選項題目「幫他決定順序：」')
      must(ws.includes("await s.say('CH4_115', 'CH4_115_VERA')"), '115 之後接 115_VERA')
      must(/await s\.say\('CH4_116'\)\s*(\/\/[^\n]*\s*)?await s\.say\(\.\.\.callLines\(ch4\(\)\.shipCams\.length\)\)\s*await s\.say\('CH4_117_R6'\)/.test(ws), '23:10 照 callLines 播')
      const office = ctx.file('src/chapters/ch4/Ch4Office.tsx')
      must(office.includes("await s.say('CH4_119_COFFEE', 'CH4_119_VERA')"), '咖啡機之後 119_VERA')
      must(office.includes("(engRef.current.gsRef.current.ch4.sp4a?.rows ?? 600) >= CLIFF_ROWS ? '第 279 列，0.613。下一列，0.136。中間什麼都沒有。' : '抓到的最後一列還在 0.6 以上，再下面就沒有了。'"), '工作站提示照列數')
      const sum = ctx.file('src/chapters/ch4/Ch4Summary.tsx')
      must(sum.includes('奧斯卡，白鴿洗衣店') && !sum.includes('奧斯卡，上城纜車'), '結算卡大字下面的地點')
      must(sum.includes("a.capture === 'FULL' ? '2304 室的咖啡機開始滴了。600 列驗證表都在。' : `2304 室的咖啡機開始滴了。驗證表只抓到前 ${a.rows ?? 0} 列。`"), '結算卡頁尾照列數')
      must(!sum.includes('01:30，咖啡機'), '頁尾不再寫 01:30')
      return [...combos].map(([k, n]) => `${k} ${n}`).join('、')
    },
  },  {
    name: 'ch4 港區補修 4：R5 兩個詞跟說明對齊；沒抓到 280 列時結算卡、R6 概念提示、R6 圖的標題不照全表寫，280 列以上照舊',
    run: (ctx) => {
      setSp4Truth(JSON.parse(ctx.file('public/data/sp4_truth.json')))
      const r5 = taskR5()
      same(r5.blanks.find((b) => b.id === 'M')!.chips.find((c) => c.v === 'S_rain')?.zh, '雨夜的幅度倍率', 'S_rain 的說明')
      same(r5.brief?.note, '想先看資料？切到「自由試跑」打 z_e1a、z_e2a（前兩段比估的慢了幾個標準差）；試跑不計分。', 'R5 小字')
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx')
      same(R6_CLIFF_ROWS, Number(/export const CLIFF_ROWS = (\d+)/.exec(ws)?.[1]), 'R6 的門檻等於 CLIFF_ROWS')
      const aft = (t: { after?: unknown }) => (typeof t.after === 'string' ? t.after : '')
      const full = taskR6(600)
      const part = taskR6(266)
      const edge = taskR6(280)
      same(full.concept, '一個真的在打分數的模型，分數會連續分布。分數不是在 0.613 以上，就是在 0.136 以下，中間一個人都沒有，這張表像是先知道答案再排的。', '600 列的概念提示照舊')
      same(edge.concept, full.concept, '剛好 280 列照舊')
      same(part.concept, '一個真的在打分數的模型，分數會連續分布。抓到的這幾列全在 0.6 以上，還看不出中間有沒有人。', '266 列的概念提示')
      must(aft(full).includes('main = "紅隼分數十區間：中間沒有人"'), '600 列的圖標題照舊')
      must(aft(part).includes('main = "紅隼分數十區間：只抓到前 266 列"'), '266 列的圖標題')
      must(!aft(part).includes('中間沒有人') && !(part.concept ?? '').includes('0.613'), '266 列不能照全表寫')
      const sum = ctx.file('src/chapters/ch4/Ch4Summary.tsx')
      must(sum.includes('{(a.rows ?? 600) >= R6_CLIFF_ROWS ? (') && sum.includes('`抓到的 ${a.rows ?? 0} 列分數都在 0.6 以上，中間有沒有人，答案在沒抓到的那一半。`'), '結算卡那一段照列數')
      return '266 列：三處都換；280、600 列照舊'
    },
  },  {
    name: 'ch4 港區第 5 節：橋面打開的圖（A152）接上了，檔案在而且是 1536×1024；挖洞的遮擋圖（A149c）也在；舞台照時間淡入淡出、減少動態直接換',
    run: (ctx) => {
      must(HARBOUR_BRIDGE_OPEN === 'assets/ch4stage/ch4_harbour_bridge_open_A152.png', `HARBOUR_BRIDGE_OPEN 是 ${HARBOUR_BRIDGE_OPEN}`)
      for (const p of [HARBOUR_BRIDGE_OPEN, HARBOUR_OCCLUSION_OPEN]) {
        const img = readPng(`public/${p}`)
        same([img.w, img.h], [1536, 1024], `${p} 的尺寸`)
      }
      const st = ctx.file('src/chapters/ch4/HarbourStage.tsx')
      same(BRIDGE_DECK_FADE_MS, 600, '淡入淡出的毫秒數')
      must(st.includes('style={{ opacity: deckOpen ? 1 : 0,') && st.includes("transition: reduced ? 'filter 900ms ease' : `opacity ${BRIDGE_DECK_FADE_MS}ms ease, filter 900ms ease`"), '橋面照 deckOpen 淡入淡出，減少動態時不淡')
      must(st.includes('opacity: HARBOUR_BRIDGE_OPEN && deckOpen ? 0 : 1'), '完整的 A149a 在橋打開時淡出，露出挖洞的 A149c')
      // 圖層順序：路面光 → 橋面 → 車 → A149c → A149a → 柵欄
      const at = (k: string) => st.indexOf(k)
      const order = ['src={HARBOUR_ROADLIGHT}', 'src={HARBOUR_BRIDGE_OPEN}', '<Car c={CAR.oscar}', 'src={HARBOUR_OCCLUSION_OPEN}', 'src={HARBOUR_OCCLUSION}', '<Barrier']
      for (let i = 1; i < order.length; i++) must(at(order[i - 1]) >= 0 && at(order[i - 1]) < at(order[i]), `${order[i - 1]} 要在 ${order[i]} 前面`)
      // 第 6 節改過：擦車的局等奧斯卡的車身離開橋面範圍才打開（clearT），其他照舊
      must(st.includes("const deckOpen = t >= BRIDGE_T.open && t < bridgeOpenEnd && t >= clearT && (tr.res.bridge === 'open' || tr.res.bridge === 'scrape' || tr.bBlockAt !== null)"), 'deckOpen 的條件')
      const media = ctx.file('public/media_manifest.json')
      for (const p of [HARBOUR_BRIDGE_OPEN, HARBOUR_OCCLUSION_OPEN]) must(media.includes(`"${p}"`), `${p} 不在 media_manifest`)
      return 'A152、A149c 各 1536×1024；600 ms'
    },
  },
  {
    name: 'ch4 港區第 5 節：處理後的橋面疊圖只改了透明度，不透明範圍沒有超出原圖（x 757–855、y 292–403，8521 像素）',
    run: () => {
      const deck = readPng(`public/${HARBOUR_BRIDGE_OPEN}`)
      let n = 0
      let soft = 0
      let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1
      for (let y = 0; y < deck.h; y++)
        for (let x = 0; x < deck.w; x++) {
          const a = deck.px[(y * deck.w + x) * 4 + 3]
          if (!a) continue
          n += 1
          if (a < 255) soft += 1
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
        }
      same([x0, x1, y0, y1, n], [757, 855, 292, 403, 8521], '不透明範圍（x0、x1、y0、y1、像素數）')
      must(soft > 0, '邊緣沒有做成半透明')
      // 以 docs/verification 的原圖逐像素核對：範圍完全相同、顏色一個值都沒改
      const SRC = '../../docs/verification/CH4_bridge_open_A152_1536x1024.png'
      if (!pngExists(SRC)) return `範圍、像素數對；原檔不在這台機器，沒有逐像素對（邊緣半透明 ${soft}）`
      const src = readPng(SRC)
      for (let i = 0; i < src.px.length; i += 4) {
        const inS = src.px[i + 3] > 0
        const inD = deck.px[i + 3] > 0
        if (inS !== inD) throw new Error(`第 ${i / 4} 個像素：原圖${inS ? '不透明' : '透明'}，處理後${inD ? '不透明' : '透明'}`)
        if (inS) for (let c = 0; c < 3; c++) must(src.px[i + c] === deck.px[i + c], `第 ${i / 4} 個像素的顏色改了`)
      }
      return `跟原檔逐像素對過：範圍相同、顏色沒改，邊緣半透明 ${soft} 像素`
    },
  },
  {
    name: 'ch4 港區第 5 節：挖洞的遮擋圖（A149c）在橋面範圍內沒有不透明像素，範圍外跟 A149a 完全相同',
    run: () => {
      const deck = readPng(`public/${HARBOUR_BRIDGE_OPEN}`)
      const full: Rgba = readPng(`public/${HARBOUR_OCCLUSION}`)
      const hole: Rgba = readPng(`public/${HARBOUR_OCCLUSION_OPEN}`)
      let cut = 0
      for (let i = 0; i < deck.px.length; i += 4) {
        if (deck.px[i + 3] > 0) {
          must(hole.px[i + 3] === 0, `第 ${i / 4} 個像素在橋面範圍內，A149c 還是不透明`)
          if (full.px[i + 3] > 0) cut += 1
        } else {
          // 透明的像素只比透明度（顏色沒有意義）；不透明的四個值都要一樣
          must(hole.px[i + 3] === full.px[i + 3], `第 ${i / 4} 個像素在範圍外，A149c 的透明度跟 A149a 不同`)
          if (full.px[i + 3] > 0) for (let c = 0; c < 3; c++) must(hole.px[i + c] === full.px[i + c], `第 ${i / 4} 個像素在範圍外，A149c 的顏色跟 A149a 不同`)
        }
      }
      return `範圍內挖掉 A149a 的 ${cut} 個不透明像素，範圍外相同`
    },
  },  {
    name: 'ch4 港區第 6 節：橋面打開的每一格（4608 組逐 0.01 分鐘），三台車的車身和 A152 不透明範圍的交集是 0；擦車的局等奧斯卡離開才打開',
    run: () => {
      const deck = readPng(`public/${HARBOUR_BRIDGE_OPEN}`)
      const opaque: Pt[] = []
      for (let y = 0; y < deck.h; y++) for (let x = 0; x < deck.w; x++) if (deck.px[(y * deck.w + x) * 4 + 3] > 0) opaque.push([x, y])
      // 凸包要包住每一個不透明像素（四個角）
      for (const [x, y] of opaque) for (const c of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] as Pt[]) must(inConvex(DECK_OPEN_HULL, c), `像素 (${x},${y}) 不在 DECK_OPEN_HULL 裡`)
      // 灰車的已知位置離橋很遠
      for (const [k, g] of Object.entries(GREY_SPOT)) must(!convexOverlap(carRect(CAR.grey, g.x, g.y, g.a), DECK_OPEN_HULL), `灰車在 ${k} 的位置碰到橋面範圍`)
      let frames = 0
      let runs = 0
      let scrape = 0
      let latest = 0
      for (const [g0, pol] of grid()) {
        const tr = harbourTrace(g0, pol)
        const rp = runPath(tr)
        const skid = skidSpan(tr)
        const clearT = deckClearT(tr, rp, skid)
        let any = false
        for (let i = 0; BRIDGE0 + i * 0.01 < BRIDGE0 + tr.bridgeD; i++) {
          const t = BRIDGE0 + i * 0.01
          if (!bridgeAt(tr, t, clearT).deckOpen) continue
          any = true
          frames++
          for (const c of drawnCars(tr, rp, skid, t)) {
            const R = carRect(CAR[c.k], c.x, c.y, c.a)
            if (!convexOverlap(R, DECK_OPEN_HULL)) continue
            // 碰到凸包才逐像素看：像素方格的中心落在車身裡（車身每邊放寬 0.5 px）
            const big = carRect({ ...CAR[c.k], len: CAR[c.k].len + 1 }, c.x, c.y, c.a)
            const wide = big.map(([x, y], j) => {
              const o = big[(j + 2) % 4]
              const d = Math.hypot(x - o[0], y - o[1]) || 1
              return [x + ((x - o[0]) / d) * 0.5, y + ((y - o[1]) / d) * 0.5] as Pt
            })
            for (const [x, y] of opaque) if (inConvex(wide, [x + 0.5, y + 0.5])) throw new Error(`g0=${g0} ${JSON.stringify(pol)} t=${t.toFixed(2)}：${c.k} 的車身壓到橋面像素 (${x},${y})`)
          }
        }
        if (any) runs++
        if (tr.res.bridge === 'scrape') {
          scrape++
          latest = Math.max(latest, clearT)
        }
      }
      must(runs > 0 && scrape > 0, '沒有開橋或擦車的局')
      return `${runs} 局開橋，${frames} 格都沒壓到；擦車 ${scrape} 局最晚 22:${(Math.floor(latest)).toString().padStart(2, '0')}:${Math.round((latest % 1) * 60).toString().padStart(2, '0')} 打開`
    },
  },
  {
    name: 'ch4 港區第 6 節：欄杆完全放下時，因為開橋停在橋頭的車（奧斯卡猶豫、被擋的黑車）不跨過欄杆、離欄杆 4 px 以上；奧斯卡轉進 eXT 不穿過欄杆；停點在 X_HOLD',
    run: () => {
      const bar = barrierRect()
      let stopped = 0
      let minStop = Infinity
      let minMove = Infinity
      let holds = 0
      // 第 6 節以外、照實數出來回報的：沒開橋的局追車在 F 撞上奧斯卡後畫在後面 100 px（GAP），剛好在放下的欄杆上
      const older = new Set<string>()
      for (const [g0, pol] of grid()) {
        const tr = harbourTrace(g0, pol)
        const rp = runPath(tr)
        const skid = skidSpan(tr)
        const clearT = deckClearT(tr, rp, skid)
        if (rp.hold !== null) {
          const h = atArc(rp.poly, rp.hold)
          must(Math.hypot(h.x - X_HOLD[0], h.y - X_HOLD[1]) < 0.5, `停點不在 X_HOLD：(${h.x.toFixed(1)}, ${h.y.toFixed(1)})`)
          holds++
        }
        let prev: ReturnType<typeof drawnCars> | null = null
        for (let i = 0; BRIDGE0 + i * 0.01 < BRIDGE0 + tr.bridgeD; i++) {
          const t = BRIDGE0 + i * 0.01
          const cars = drawnCars(tr, rp, skid, t)
          if (bridgeAt(tr, t, clearT).barrierDown < 1) {
            prev = cars
            continue
          }
          for (const c of cars) {
            const d = polyDist(carRect(CAR[c.k], c.x, c.y, c.a), bar)
            const p = prev?.find((q) => q.k === c.k)
            const still = p !== undefined && Math.hypot(p.x - c.x, p.y - c.y) < 1e-6
            // 管的是第 6 節的車：開橋停在橋頭的奧斯卡和被擋的黑車（停著、開進停點）、開橋的局奧斯卡轉進 eXT。
            // 擦車的局奧斯卡 22:30 還在欄杆底下開過去（就是被欄杆擦到那一下），沒開橋的局追車撞車後的畫法，都不在這裡管
            const mine = tr.res.bridge === 'open' ? c.k !== 'grey' : c.k === 'black' && tr.bBlockAt !== null
            if (!mine) {
              if (d === 0 && c.k !== 'oscar') older.add(`${g0}${JSON.stringify(pol)}`)
              continue
            }
            if (d === 0) throw new Error(`g0=${g0} ${JSON.stringify(pol)} t=${t.toFixed(2)}：${c.k}${still ? '停著' : '開著'}跨過放下的欄杆`)
            if (still) {
              stopped++
              minStop = Math.min(minStop, d)
              if (d < 4) throw new Error(`g0=${g0} ${JSON.stringify(pol)} t=${t.toFixed(2)}：${c.k} 停著離欄杆只有 ${d.toFixed(1)} px`)
            } else minMove = Math.min(minMove, d)
          }
          prev = cars
        }
      }
      must(stopped > 0, '沒有停在橋頭的格')
      return `過 X 的局 ${holds}；停在橋頭 ${stopped} 格，離欄杆最近 ${minStop.toFixed(1)} px；開著的最近 ${minMove.toFixed(1)} px；另有 ${older.size} 局（沒開橋、追車撞車後）追車畫在欄杆上，第 6 節以外`
    },
  },
  {
    name: 'ch4 港區視覺精修：懸停路線預覽與冷暗風險牌、雙錐羽化雨夜車燈與濕地煞車尾燈（去車底光墊）、統一底部毛玻璃 HUD 橫條',
    run: (ctx) => {
      const st = ctx.file('src/chapters/ch4/HarbourStage.tsx')
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx')
      must(st.includes('hoverOption') && st.includes("'harbor-risk-badge'") && ws.includes('onHover={setHarborHover}'), '懸停選項即時預覽路線與風險牌')
      must(!st.includes('開橋機率') && st.includes('sp4().harbor.r5.p_rain') && st.includes('pct(') && st.includes("'22:30 開橋'") && st.includes('的機會趕不上'), 'D3 開橋風險牌使用 R5 真值 p_rain，不寫死數字也不誤寫為開橋機率')
      must(st.includes('data-lights="v2"') && st.includes("clipPath: 'polygon(36% 100%, 64% 100%, 100% 0%, 0% 0%)'") && !st.includes('rgba(242,222,176,0.32)'), '雙錐羽化前大燈、雙點煞車尾燈且已移除車底光墊')
      must(st.includes('data-testid="harbor-hud"') && st.includes('backdrop-blur-[8px]'), '底部毛玻璃 HUD 橫條整合時鐘、黑車距離與行程')
      const comics = ctx.file('src/chapters/ch4/Ch4Comics.tsx')
      must(!comics.includes('bg-[#0B1116]/70'), '纜車關門已移除半透明黑方塊')
      must(comics.includes('data-testid="funicular-door-left"') && comics.includes('data-testid="funicular-door-right"') && comics.includes('data-testid="funicular-seam-glint"') && comics.includes('variant="funicular"'), '纜車雙扇深胡桃木黃銅玻璃門、門縫反光與毛玻璃橫排三卡')
      return '懸停導航、雙錐光束、雙點尾燈、底部 HUD、纜車木門'
    },
  },
]
