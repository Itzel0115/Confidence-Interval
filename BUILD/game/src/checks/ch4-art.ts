/* CH4 美術 A 與三處程式修正（製作人 2026-12-18，CH4_ART_Claude.md）。
   驗：A106～A119 登錄且檔案在；只匯入的圖（A111、A112）沒有被畫面用到，A117～A119 由港區新底圖接上，A113～A116 由船段接上；DOC-15 的字跟原本一字不差；
   CH4_107 只在魚市那一側播；CH4_118_CLIFF 只在抓到 280 列以上才播；R5 範本第二行不再印出第一格的答案，數字跟真值一致。 */
import { DOC15, FILE_GEOM, FILE_SRC, PAPER, PHOTO_SRC, bodyPx, fileLayout, modalSpread, paperPx } from '../chapters/ch4/AaltoFile'
import { setSp4Truth } from '../chapters/ch4/data'
import type { Sp4Truth } from '../chapters/ch4/data'
import { CHAIR_TOP, LIB_BG, LIB_FG, LIB_SABINE, LIB_SCREEN, SABINE_BOX } from '../chapters/ch4/LibraryCam'
import { taskR5 } from '../chapters/ch4/tasks'
import { judgeSubmission } from '../rlab/judge'
import { Interp } from '../rlab/rmini'
import { BLANK_RE, answers, fillTemplate, solution } from '../rlab/tasks'
import { must, near, same } from './harness'
import type { Check, Ctx } from './harness'

const ALL = ['A106', 'A107', 'A108', 'A109', 'A110', 'A111', 'A112', 'A113', 'A114', 'A115', 'A116', 'A117', 'A118', 'A119']
const WIRED = ['A106', 'A107', 'A108', 'A109', 'A110']
/** 港區新底圖一批（2026-12-18）接上的三張：從 harbourGeo.ts 讀 */
const HARBOUR_WIRED = ['A117', 'A118', 'A119']
/** 第二輪場四（簡報線）接上的兩張：21:58 漫畫的 A111、A112，從 Ch4Comics.tsx 讀 */
const COMIC_WIRED = ['A111', 'A112']
/** 船段（CH4_LANE_ship_Claude.md）接上的四張：A113 剖面、A114 船殼、A115／A116 水密門，從 shipGeo.ts 讀 */
const SHIP_WIRED = ['A113', 'A114', 'A115', 'A116']
const ONLY = ALL.filter((x) => !WIRED.includes(x) && !HARBOUR_WIRED.includes(x) && !COMIC_WIRED.includes(x) && !SHIP_WIRED.includes(x))
type Asset = { id: string; wave: string; target_path: string; filename: string; dimensions: { width: number; height: number } }
const manifest = (ctx: Ctx) => JSON.parse(ctx.file('../contracts/ASSET_MANIFEST.json')) as { total_assets: number; assets: Asset[] }

/** 遊戲畫面會讀的原始碼（不含檢查本身） */
const SCREEN_SRC = [
  'src/App.tsx',
  'src/engine.tsx',
  'src/components/Media.tsx',
  'src/components/Comic.tsx',
  'src/chapters/ch4/AaltoFile.tsx',
  'src/chapters/ch4/BriefingStage.tsx',
  'src/chapters/ch4/Ch4Comics.tsx',
  'src/chapters/ch4/Ch4Office.tsx',
  'src/chapters/ch4/Ch4Opening.tsx',
  'src/chapters/ch4/Ch4Summary.tsx',
  'src/chapters/ch4/Ch4Workstation.tsx',
  'src/chapters/ch4/HarborChaseMap.tsx',
  'src/chapters/ch4/HarbourStage.tsx',
  'src/chapters/ch4/harbourGeo.ts',
  'src/chapters/ch4/LibraryCam.tsx',
  'src/chapters/ch4/Plates.tsx',
  'src/chapters/ch4/Prompter.tsx',
  'src/chapters/ch4/ShipEscapeMap.tsx',
  'src/chapters/ch4/ShipCutaway.tsx',
  'src/chapters/ch4/shipGeo.ts',
  'src/chapters/ch4/data.ts',
]

/** 280e861 的 DOC-15 紙卡原文（Ch4Office.tsx 的 Doc15） */
/** 第二輪場一第 6 節（製作人 12/19）：簡歷三行，年份寫成 19XX、20XX；論文摘要那一行搬到第二張紙（論文首頁） */
const DOC15_ORIGINAL = {
  title: '彼得・阿爾托博士',
  code: 'DOC-15',
  lines: ['19XX 年生，52 歲。不搭飛機，只坐火車和船。', '專長：存活分析。代表作：北海船殼理賠的存活分析（19XX 到 20XX 年）。', '顧問費 40,000，范德堡夫人已付。'],
}
/** 場一第 6 節論文首頁的摘要（英文預設、中文按鈕） */
const PAPER_SPEC = {
  en: 'We study the time to first hull claim for vessels insured in the North Sea between 19XX and 20XX. When observation ended, 14% of the vessels had not yet filed a claim. We treat them as right-censored and keep them in the analysis. Dropping them, as is common in practice, makes the fleet look riskier than it is.',
  zh: '本文研究 19XX 到 20XX 年在北海投保的船隻，從投保到第一次船殼理賠隔了多久。觀察結束時，有 14% 的船還沒出過險。我們把這些船當作被截尾的資料，留在分析裡。實務上常把它們直接丟掉，這樣會把整個船隊看得比實際危險。',
}

const loadSp4 = (ctx: Ctx) => {
  const t = JSON.parse(ctx.file('public/data/sp4_truth.json')) as Sp4Truth
  setSp4Truth(t)
  return t
}
/** 照遊戲的做法：先跑 setup，再把玩家送出的程式丟給判題 */
function judgeR5(ctx: Ctx, code: string) {
  loadSp4(ctx)
  const t = taskR5()
  const env = new Interp()
  must(env.run(t.setup ?? ''), 'R5 setup 沒跑完')
  return judgeSubmission(t, 'cloze', env.env, null, code)
}

export const CH4_ART_CHECKS: Check[] = [
  {
    name: 'ch4 美術 A：A106～A119 登錄在 ASSET_MANIFEST（wave round2_ch4），檔案在 ch4stage/，media_manifest 有',
    run: (ctx) => {
      const m = manifest(ctx)
      same(m.total_assets, m.assets.length, 'total_assets 等於實際筆數')
      const media = ctx.file('public/media_manifest.json')
      for (const id of ALL) {
        const a = m.assets.filter((x) => x.id === id)
        must(a.length === 1, `${id} 應該剛好登錄一次（找到 ${a.length}）`)
        must(a[0].wave === 'round2_ch4', `${id} 的 wave 是 ${a[0].wave}`)
        must(a[0].filename.endsWith(`_${id}.webp`), `${id} 的檔名 ${a[0].filename}`)
        must(a[0].target_path === `BUILD/game/public/assets/ch4stage/${a[0].filename}`, `${id} 的路徑 ${a[0].target_path}`)
        ctx.file(`public/assets/ch4stage/${a[0].filename}`)
        must(media.includes(`"assets/ch4stage/${a[0].filename}"`), `${id} 不在 media_manifest`)
      }
      same(m.assets.find((x) => x.id === 'A116')?.filename, 'ch4_stairwell_open_A116.webp', 'A116 檔名')
      const dims = (id: string) => m.assets.find((x) => x.id === id)!.dimensions
      same(dims('A107'), { width: 1536, height: 1024 }, 'A107 尺寸')
      same(dims('A108'), { width: 1672, height: 941 }, 'A108 尺寸')
      same(dims('A109'), { width: 1024, height: 1536 }, 'A109 尺寸')
      return `${ALL.length} 筆，共 ${m.total_assets}`
    },
  },
  {
    name: 'ch4 美術 A：還只匯入的圖一張都不剩；接上的五張路徑對得上；A117～A119 由港區新底圖接上；A111、A112 接在 21:58 漫畫，A113～A116 由船段接上',
    run: (ctx) => {
      const m = manifest(ctx)
      const src = SCREEN_SRC.map((p) => [p, ctx.file(p)] as const)
      const fn = (id: string) => `assets/ch4stage/${m.assets.find((x) => x.id === id)!.filename}`
      for (const id of ONLY) {
        const fn = m.assets.find((x) => x.id === id)!.filename
        for (const [p, s] of src) {
          must(!s.includes(fn), `${p} 用到了只匯入的 ${fn}`)
          must(!s.includes(fn.replace(/\.webp$/, '')), `${p} 提到 ${fn}`)
        }
      }
      // ch4stage/ 只能從 AaltoFile、LibraryCam、harbourGeo、shipGeo、Ch4Comics 五支讀，路徑寫死成常數
      for (const [p, s] of src) if (s.includes('ch4stage')) must(/AaltoFile|LibraryCam|harbourGeo|shipGeo|Ch4Comics/.test(p), `${p} 直接讀 ch4stage/`)
      const comics = src.find(([p]) => p.endsWith('Ch4Comics.tsx'))![1]
      for (const id of COMIC_WIRED) must(comics.includes(fn(id)), `Ch4Comics 沒接上 ${id}`)
      const geo = src.find(([p]) => p.endsWith('harbourGeo.ts'))![1]
      for (const id of HARBOUR_WIRED) must(geo.includes(fn(id)), `harbourGeo 沒接上 ${id}`)
      const ship = src.find(([p]) => p.endsWith('shipGeo.ts'))![1]
      for (const id of [...SHIP_WIRED, 'A114r']) must(ship.includes(fn(id)), `shipGeo 沒接上 ${id}`)
      same([PHOTO_SRC, FILE_SRC, LIB_BG, LIB_SABINE, LIB_FG], WIRED.map(fn), '接上的五張')
      same(ONLY, [], '還只匯入的圖')
      return '只匯入的圖一張都不剩'
    },
  },
  {
    name: 'ch4 美術 A＋場一：DOC-15 簡歷三行和論文首頁照場一第 6 節；字只寫在 AaltoFile 一處；載不到 A107 退回紙卡',
    run: (ctx) => {
      same({ title: DOC15.title, code: DOC15.code, lines: DOC15.lines }, DOC15_ORIGINAL, 'DOC-15 的字')
      same(DOC15.label, DOC15_ORIGINAL.title, '相角下標籤')
      same({ en: PAPER.en.abstract, zh: PAPER.zh.abstract }, PAPER_SPEC, '論文摘要')
      const office = ctx.file('src/chapters/ch4/Ch4Office.tsx')
      const file = ctx.file('src/chapters/ch4/AaltoFile.tsx')
      const stage = ctx.file('src/chapters/ch4/BriefingStage.tsx')
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx')
      for (const l of [...DOC15_ORIGINAL.lines, PAPER_SPEC.en, PAPER_SPEC.zh]) {
        same(file.split(l).length - 1, 1, `AaltoFile 裡「${l.slice(0, 10)}…」出現次數`)
        must(!office.includes(l) && !stage.includes(l) && !ws.includes(l), `「${l.slice(0, 10)}…」又寫死在別處`)
      }
      must(/hasMedia\(FILE_SRC\) && width\) return <AaltoFile/.test(office), '載不到 A107 要退回紙卡')
      must(/<Doc15 width=/.test(stage), '文件分頁用 Doc15')
      must(/<AaltoFileModal onClose=\{closeFile\} \/>/.test(ws) && /<AaltoFileTab /.test(ws), '工作站上卷宗打開、收到左緣')
      must(/export function Doc19\(\)/.test(office) && office.includes('<PaperDoc title="港區路況卡" code="DOC-19">'), 'Doc19 不動（場一拿掉入口，列待審）')
      return 'title、三行、論文首頁中英文、編號'
    },
  },
  {
    name: 'ch4 場一：卷宗在 1280×720 內文不小於 13 px、紙高約 379 px；欄寬不夠攤開就左右頁上下疊放',
    run: () => {
      // 工作站上打開：1280×720 照示意圖紙高 379 px
      const m720 = modalSpread(1280, 720)
      const m1080 = modalSpread(1920, 1080)
      must(!m720.stack && bodyPx(m720.width) >= 13, `1280×720 要攤開、內文 ≥ 13 px（${JSON.stringify(m720)}）`)
      near(paperPx(m720.width).h, 379, '1280×720 紙高', 12)
      must(!m1080.stack && bodyPx(m1080.width) <= 20, '1920×1080 攤開')
      // 文件分頁 926×554（1280×720 實測）、寫 R 時左欄約 360 寬
      const docs = fileLayout(926 - 8, 554 - 8, 64)
      must(bodyPx(docs.width) >= 13, '文件分頁內文 ≥ 13 px')
      const narrow = fileLayout(360 - 8, 554 - 8, 64)
      must(narrow.stack, `窄欄應該疊放（${JSON.stringify(narrow)}）`)
      const S = (narrow.width * 1536) / FILE_GEOM.rightPage.w
      must(bodyPx(S) >= 13, '疊放時內文 ≥ 13 px')
      // 量自 A107：照片在四個相角圍出的範圍內，紙在右頁
      const { photo, paper } = FILE_GEOM
      must(photo.x > 300 && photo.x + photo.w < 630 && photo.y > 210 && photo.y + photo.h < 540, '照片範圍')
      must(paper.x > 768 && paper.x + paper.w < 1400, '右頁紙範圍')
      return `1280×720 整本 ${m720.width} 寬、紙高 ${paperPx(m720.width).h.toFixed(0)}、內文 ${bodyPx(m720.width).toFixed(1)} px；1920×1080 整本 ${m1080.width} 寬；窄欄疊放每頁 ${narrow.width} 寬`
    },
  },
  {
    name: 'ch4 美術 A：圖書室三層合成：薩賓娜在銀幕左邊不蓋到銀幕，下緣藏在椅背後；A108 載不到退回 il_sp4_01_library；序幕縮成一格',
    run: (ctx) => {
      must(SABINE_BOX.x + SABINE_BOX.w * (888 / 1024) < LIB_SCREEN.x, '薩賓娜（含手）要在銀幕左緣之前')
      const bottom = SABINE_BOX.y + SABINE_BOX.h
      const xs = [SABINE_BOX.x + SABINE_BOX.w * (94 / 1024), SABINE_BOX.x + SABINE_BOX.w * (887 / 1024)]
      const topAt = (x: number) => {
        for (let i = 0; i < CHAIR_TOP.length - 1; i++) {
          const [x0, y0] = CHAIR_TOP[i]
          const [x1, y1] = CHAIR_TOP[i + 1]
          if ((x - x0) * (x - x1) <= 0) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1)
        }
        return CHAIR_TOP[CHAIR_TOP.length - 1][1]
      }
      for (let x = Math.floor(xs[0]); x <= xs[1]; x += 4) must(bottom > topAt(x) + 4, `x=${x} 薩賓娜的下緣 ${bottom} 沒藏到椅背 ${topAt(x).toFixed(0)} 後面`)
      const stage = ctx.file('src/chapters/ch4/BriefingStage.tsx')
      const cam = ctx.file('src/chapters/ch4/LibraryCam.tsx')
      // CH4_LIBRARY_Claude.md 改版：鏡頭改成整張橫的 16:9，取景由 viewFor 給（原本是 kenBurns 0.03 的直格）
      must(/<LibraryCam\s+key=\{narrow \? 'narrow' : 'wide'\}\s+view=\{viewFor\(ez,/.test(stage), 'live 分頁用 LibraryCam，取景照 viewFor')
      // 場二（製作人 12/19）：進圖書室到 036 之前，實景那一格放舊的圖書室插畫；只能經 LIBRARY_PLATE 一處
      same(stage.split('il_sp4_01_library').length - 1, 1, 'BriefingStage 裡 il_sp4_01_library 只出現在 LIBRARY_PLATE')
      must(/export const LIBRARY_PLATE = 'il_sp4_01_library'/.test(stage), '舊插畫只在 LIBRARY_PLATE')
      must(cam.includes('const fallback = <Ch4Plate id="il_sp4_01_library"') && cam.includes('{has ? <img src={`./${LIB_BG}`}') && cam.includes(': fallback}'), 'A108 載不到退回 il_sp4_01_library')
      must(stage.includes('袖扣鏡頭・七層圖書室'), '標籤留著')
      // 第二輪場一：序幕縮成一格（白鴿洗衣店樓上），船、夜車、圖書室三格改在簡報桌上出現
      must(!ctx.file('src/chapters/ch4/Ch4Opening.tsx').includes('il_sp4_01_library'), '序幕不再有圖書室那一格')
      // CH4_LIBRARY_Claude.md 改版：投影片投在銀幕上（原本這一項驗的是銀幕空著）。LibraryCam 只留一個 screen 插槽，不認得投影片和鏡像
      must(/data-testid="lib-screen"[\s\S]{0,200}\{screen\?\.\(light\)\}/.test(cam) && !/RawMirror|<Slide/.test(cam), '銀幕上的內容從 screen 插槽來，鏡像不進 LibraryCam')
      return `下緣 y ${bottom.toFixed(0)}，手停在 x ${(SABINE_BOX.x + SABINE_BOX.w * (888 / 1024)).toFixed(0)}（銀幕 ${LIB_SCREEN.x}）`
    },
  },
  {
    name: 'ch4 修正：CH4_107（魚市街的魚貨車）只在過橋到魚市那一側（r3.side F）才播',
    run: (ctx) => {
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx')
      const calls = ws.match(/[^\n]*s\.say\('CH4_107'\)[^\n]*/g) ?? []
      same(calls.length, 1, "s.say('CH4_107') 的次數")
      same(calls[0]?.trim(), "if (r3.side === 'F') await s.say('CH4_107')", 'CH4_107 的條件')
      // 選項照舊：兩側的題目與選項文字不變
      for (const t of ["'22:31 魚市：卸貨巷還是魚市街？'", "'22:31 電車廣場：機廠還是平交道？'", "label: '卸貨巷', sub: '兩公尺一，車寬一公尺七'", "label: '魚市街', sub: '等魚貨車一分鐘'", "label: '電車機廠'", "label: '廣場平交道', sub: '可能要等電車'"])
        must(ws.includes(t), `D4 的字 ${t}`)
      // 場六接線之後：魚市那一側回應卸貨巷（107_ALLEY）或魚市街（107_PUBLIC），電車廣場那一側先播 107_T
      must(/if \(r3\.side === 'F'\) \{\s*if \(pol\.current\.d4 === 'staff'\) \{\s*setInset\('fish'\)\s*await s\.say\('CH4_107_ALLEY'\)/.test(ws), 'CH4_107_ALLEY 只在魚市那一側走卸貨巷時播')
      return '電車廣場那一側播 107_T'
    },
  },
  {
    name: 'ch4 修正：CH4_118_CLIFF 只在抓到 280 列以上才播，沒抓到播 118_PARTIAL，R6 照舊跑',
    run: (ctx) => {
      const ws = ctx.file('src/chapters/ch4/Ch4Workstation.tsx')
      must(/export const CLIFF_ROWS = 280\b/.test(ws), 'CLIFF_ROWS = 280')
      const calls = ws.match(/[^\n]*s\.say\('CH4_118_CLIFF'\)[^\n]*/g) ?? []
      same(calls.length, 1, "s.say('CH4_118_CLIFF') 的次數")
      same(calls[0]?.trim(), "if (rows >= CLIFF_ROWS) await s.say('CH4_118_CLIFF')", 'CLIFF 的條件')
      // 場七：沒抓到 280 列的玩家播 118_PARTIAL
      must(/if \(rows >= CLIFF_ROWS\) await s\.say\('CH4_118_CLIFF'\)\n\s*else await s\.say\('CH4_118_PARTIAL'\)/.test(ws.replace(/\r\n/g, '\n')), '118_PARTIAL 接在 CLIFF 的 else')
      must(/await runTask\(s, taskR6\(rows\)\)\n\s*\/\/[^\n]*\n\s*if \(rows >= CLIFF_ROWS\)/.test(ws.replace(/\r\n/g, '\n')), 'R6 照舊在前面跑')
      // 斷崖真的在第 279、280 列之間（RawMirror 標紅的那兩列）
      const t = loadSp4(ctx) as unknown as { kestrel_rows: number[][] }
      const byRank = [...t.kestrel_rows].sort((a, b) => a[10] - b[10])
      const gaps = byRank.slice(1).map((r, i) => byRank[i][9] - r[9])
      const at = gaps.indexOf(Math.max(...gaps))
      same(at + 1, 279, '分數落差最大的地方在第幾列之後')
      return `第 279 列 ${byRank[278][9].toFixed(3)}，第 280 列 ${byRank[279][9].toFixed(3)}`
    },
  },
  {
    name: 'ch4 修正：R5 範本第二行不再印出第一格的答案；解答的 p_dry、p_rain 等於真值，判題照過',
    run: (ctx) => {
      const sp = loadSp4(ctx)
      const t = taskR5()
      const lines = t.template.split('\n')
      const first = lines.findIndex((l) => l.includes('⟦ln_fn⟧'))
      const ans = answers(t)
      for (const l of lines.slice(first + 1)) must(!l.replace(BLANK_RE, '').includes(ans.ln_fn), `第一格的答案 ${ans.ln_fn} 印在後面：${l}`)
      // 新空格的選項跟第一格同一組
      const chips = (id: string) => t.blanks.find((b) => b.id === id)!.chips
      same(chips('ln_fn_rain'), chips('ln_fn'), '第二行空格的選項')
      same(ans.ln_fn_rain, 'plnorm', '第二行空格的答案')
      same(
        t.blanks.map((b) => b.id),
        ['ln_fn', 'ln_fn_rain', 'M', 'tail'],
        '空格順序',
      )
      const j = judgeR5(ctx, solution(t))
      same(j.status, 'ok', '範本解答')
      const h = sp.harbor.r5
      const v = (k: string) => (j.sandbox.env.get(k) as { v: number[] }).v[0]
      near(v('p_dry'), h.p_dry, 'p_dry', 1e-12)
      near(v('p_rain'), h.p_rain, 'p_rain', 1e-12)
      // 第二行填錯函式不會過
      for (const wrong of ['pnorm', 'dlnorm']) {
        const w = judgeR5(ctx, fillTemplate(t.template, { ...ans, ln_fn_rain: wrong }))
        must(w.status !== 'ok', `第二行填 ${wrong} 卻過了`)
        must(!(w.message ?? '').includes('倍率'), `第二行填 ${wrong} 被說成倍率的問題：${w.message}`)
      }
      // 原本的回饋照舊：少乘雨夜倍率、拿錯尾巴
      must(judgeR5(ctx, fillTemplate(t.template, { ...ans, M: '1' })).message?.includes('沒乘上雨夜倍率'), '少乘倍率的回饋')
      must(judgeR5(ctx, fillTemplate(t.template, { ...ans, tail: 'TRUE' })).message?.includes('lower.tail = FALSE'), '拿錯尾巴的回饋')
      return `p_dry ${h.p_dry.toFixed(6)}、p_rain ${h.p_rain.toFixed(6)}`
    },
  },
]
