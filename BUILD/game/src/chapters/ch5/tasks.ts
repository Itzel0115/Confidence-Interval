/* CH5 六階 Base R 任務（R1 到 R6，外加 R5 續的一鍵交叉表）：每格 2 到 3 個帶白話副標的積木（副標只描述、不評價）。
   R1 捷徑交叉表與分組均分、R2 單欄迴歸與排列重要度、R3 港區 PPV、R4 藍廳逐手公平勝率與累積期望勝場（資料＝玩家第三章的逐手紀錄）、
   R5 芬克天平（桌上兩張卡、翻掉一張的敏感度）、R6 克羅爾補登 0 到 3 筆。只用 rmini.ts 既有函式；R4、R5 的檢核值由 investigation.ts 依本局資料即時計算。 */
import { CHECK_TOL, numValue } from '../../rlab/rmini'
import type { Interp } from '../../rlab/rmini'
import type { RTask } from '../../rlab/tasks'
import { blueR, capFacts, capRows, ch5Replay, finkR, kestrelCapR, mimicR, regionR, sp5 } from './data'
import { PRIOR_H1, blueFacts, postH1 } from './investigation'
import type { Ch5Replay, TableOutcome } from './investigation'

const get = (it: Interp, name: string) => numValue(it.env.get(name))
const tolNow = () => Math.max(1e-6, CHECK_TOL.v)
const close = (a: number, b: number, tol = tolNow()) => Math.abs(a - b) < tol
const one = (v: number[] | null) => (v && v.length === 1 ? v[0] : null)
const fmt = (v: number, d = 4) => (Number.isInteger(v) ? String(v) : v.toFixed(d))
const vecClose = (a: number[] | null, b: number[]) => !!a && a.length === b.length && a.every((x, i) => close(x, b[i]))

const pct1 = (v: number) => `${(v * 100).toFixed(1)}%`
const R2_SUBSET_HINT = '這裡要用 subset() 才會進到 kestrel_cap 裡找 kestrel_score 並留下符合條件的列；table() 和 sum() 不是用來篩選列的。'
const GENERIC_ERR = (err: string): string | null => {
  if (/not found/.test(err)) return `R 找不到某個名字：${err.replace(/^Error.*?:\s*/, '')}。檢查一下拼字，或看看上方變數列有哪些物件。`
  if (/argument|closure|invalid/.test(err)) return '這個函式不吃這種參數。換一塊積木試試，或把滑鼠移到積木上看說明。'
  return null
}

/* ----------------------------------------------------------------- R1：情報員和一般旅客差在哪一欄（第四章抓到的列） */
const lmInfo = (it: Interp, name: string) => {
  const v = it.env.get(name)
  return v && v.t === 'list' && v.lm ? v.lm : null
}
const dfRows = (it: Interp, name: string) => {
  const v = it.env.get(name)
  return v && v.t === 'df' ? v.nrow : null
}
/** table(label, gv7_n > 0) 照 R 的排法（列、欄都照字母順序，只留出現過的那幾類），逐欄攤平 */
function capTable(n: number): number[] {
  const rows = capRows(n)
  const labs = [0, 1].filter((l) => rows.some((r) => r[8] === l))
  const gvs = [false, true].filter((g) => rows.some((r) => r[1] > 0 === g))
  const out: number[] = []
  for (const g of gvs) for (const l of labs) out.push(rows.filter((r) => r[8] === l && r[1] > 0 === g).length)
  return out
}
export function taskR1(n: number): RTask {
  const f = capFacts(n)
  const cells = capTable(n)
  return {
    id: 'ch5_r1',
    goal: '海爾標的情報員和一般旅客，差在哪一欄？用抓到的列數數看。',
    logTitle: 'R 實作 1｜情報員和一般旅客差在哪一欄',
    brief: {
      title: '差在哪一欄 ・ R 實作 1',
      lines: ['kestrel_cap＝昨晚抓到的那幾列。label 1 是海爾標的情報員，0 是一般旅客；gv7_n＝過去兩年的訂票紀錄裡，標著 GV-7 的有幾筆。', 'kestrel_cap$gv7_n > 0 會給每個人一個 TRUE／FALSE：有沒有用過 GV-7。'],
      note: f.used > n ? `抓到的不到 200 列，這一題用名次最前面的 ${f.used} 列。想先看資料？切到「自由試跑」打 head(kestrel_cap)；試跑不計分。` : '想先看資料？切到「自由試跑」打 head(kestrel_cap)、nrow(kestrel_cap)；試跑不計分。',
    },
    setup: kestrelCapR(n),
    template:
      '# 抓到的每一列：label 1 是海爾標的情報員，0 是一般旅客；gv7_n 是過去兩年訂票紀錄裡標著 GV-7 的筆數\ntab_gv7 <- ⟦fn⟧(kestrel_cap$label, kestrel_cap$gv7_n > 0)\ntab_gv7\n# 一般旅客裡，用過 GV-7 的是哪些人？\nodd <- subset(kestrel_cap, label == ⟦who⟧ & gv7_n > 0)\nnrow(odd)',
    blanks: [
      { id: 'fn', answer: 'table', chips: [{ v: 'table', zh: '逐格數人數' }, { v: 'sum', zh: '全部加起來' }, { v: 'mean', zh: '取平均' }] },
      { id: 'who', answer: '0', chips: [{ v: '0', zh: '一般旅客' }, { v: '1', zh: '情報員' }] },
    ],
    freeStart: '# 目標：tab_gv7＝label 和 (gv7_n > 0) 的交叉表；odd＝label 是 0、又用過 GV-7 的那幾列\n# 可用：kestrel_cap\n',
    concept: '交叉表把兩個分類排成格子，哪一格空著一眼就看得出來。空著的格子要分清楚：是真的沒有人，還是手上的資料根本沒抓到這種人。',
    syntax: 'table(a, b) 做兩欄交叉表；subset(資料框, 條件) 留下條件是 TRUE 的列；nrow() 數有幾列。',
    check: (it) => {
      const tab = get(it, 'tab_gv7')
      if (!tab) return '請把交叉表存進 tab_gv7。'
      if (tab.length === 1 && cells.length > 1) return `tab_gv7 只剩一個數字 ${fmt(tab[0])}：整欄被加起來或平均掉了。要看的是每一格有幾個人。`
      if (!vecClose(tab, cells)) return 'tab_gv7 的格子對不上。列放 kestrel_cap$label，欄放 kestrel_cap$gv7_n > 0。'
      const k = dfRows(it, 'odd')
      if (k === null) return '請把篩出來的那幾列存進 odd。'
      if (k === f.neg_gv) return true
      if (k === f.pos_gv) return `odd 有 ${k} 列：這些是用過 GV-7 的情報員。要找的是 label 是 0 的一般旅客。`
      return `odd 有 ${k} 列，跟抓到的列對不上。條件是 label 是 0，而且 gv7_n 大於 0。`
    },
    explainError: (err) => (/subset|label/.test(err) ? 'subset 的第二個參數是條件，例如 gv7_n > 2。' : GENERIC_ERR(err)),
    after:
      'barplot(tab_gv7, beside = TRUE, col = c("#8A9095", "#6B2F2C")[seq_len(nrow(tab_gv7))], main = "抓到的列：有沒有用過 GV-7", xlab = "用過 GV-7", ylab = "人數")',
  }
}

/* ----------------------------------------------------------------- R2：GV-7 和出差次數，誰解釋得多 */
export function taskR2(n: number): RTask {
  const f = capFacts(n)
  return {
    id: 'ch5_r2',
    goal: '情報員比較常出差。紅隼看的是 GV-7，還是出差次數？',
    logTitle: 'R 實作 2｜GV-7 和出差次數，誰解釋得多',
    brief: {
      title: '誰解釋得多 ・ R 實作 2',
      lines: ['logit_s＝把紅隼分數換成對數勝算。分數貼到 0 或 1 的人換不了，所以先留下 0.01 到 0.99 之間的人。', 'gv7_cap＝GV-7 筆數，三筆以上記 3；trips_12m＝過去一年出差幾次。'],
      note: '想先看資料？切到「自由試跑」打 summary(kestrel_cap$trips_12m)；試跑不計分。',
    },
    setup: kestrelCapR(n),
    template:
      '# 只看分數沒有貼到 0 或 1 的人，logit_s 是分數換成對數勝算\nmid <- ⟦keep⟧(kestrel_cap, kestrel_score > 0.01 & kestrel_score < 0.99)\n# 只用 GV-7 筆數，能解釋分數多少\nfit_gv7 <- lm(logit_s ~ ⟦xg⟧, data = mid)\nsummary(fit_gv7)$r.squared\n# 只用一年出差幾次，能解釋分數多少\nfit_trip <- lm(logit_s ~ ⟦xt⟧, data = mid)\nsummary(fit_trip)$r.squared',
    blanks: [
      { id: 'keep', answer: 'subset', chips: [{ v: 'subset', zh: '留下符合條件的列' }, { v: 'table', zh: '逐格數人數' }, { v: 'sum', zh: '全部加起來' }] },
      { id: 'xg', answer: 'gv7_cap', chips: [{ v: 'gv7_cap', zh: 'GV-7 筆數' }, { v: 'trips_12m', zh: '一年出差幾次' }, { v: 'logit_s', zh: '分數的對數勝算' }] },
      { id: 'xt', answer: 'trips_12m', chips: [{ v: 'trips_12m', zh: '一年出差幾次' }, { v: 'gv7_cap', zh: 'GV-7 筆數' }, { v: 'logit_s', zh: '分數的對數勝算' }] },
    ],
    freeStart: '# 目標：mid＝分數在 0.01 到 0.99 之間的列；fit_gv7＝lm(logit_s ~ gv7_cap)；fit_trip＝lm(logit_s ~ trips_12m)\n# 可用：kestrel_cap\n',
    concept: 'r.squared 是這個欄位能解釋分數變化的比例，0 是完全解釋不了，1 是全部解釋。兩條迴歸各只用一個欄位，比的是誰單獨解釋得多。',
    syntax: 'lm(y ~ x, data = 資料框)；summary(fit)$r.squared 取出解釋的比例。',
    check: (it) => {
      const k = dfRows(it, 'mid')
      if (k === null) return 'mid 要是一張表：用 subset 留下分數在 0.01 到 0.99 之間的列。'
      if (k !== f.n_mid) return `mid 有 ${k} 列，應該是 ${f.n_mid} 列：條件是分數大於 0.01、小於 0.99。`
      const g = lmInfo(it, 'fit_gv7')
      const tr = lmInfo(it, 'fit_trip')
      if (!g) return '請把只用 GV-7 筆數的迴歸存進 fit_gv7。'
      if (!tr) return '請把只用出差次數的迴歸存進 fit_trip。'
      if (g.xname === 'logit_s' || tr.xname === 'logit_s') return '右邊放了 logit_s：不能拿分數解釋分數自己，R 會把這一項丟掉。右邊要放拿來解釋的那一欄。'
      if (g.xname === 'trips_12m' && tr.xname === 'gv7_cap') return 'fit_gv7 跟 fit_trip 放反了：fit_gv7 的右邊放 GV-7 筆數，fit_trip 的右邊放一年出差幾次。'
      if (g.xname !== 'gv7_cap') return 'fit_gv7 的右邊要放 GV-7 筆數（gv7_cap）。'
      if (tr.xname !== 'trips_12m') return 'fit_trip 的右邊要放一年出差幾次（trips_12m）。'
      if (!close(g.r2, f.r2_gv7, 1e-6) || !close(tr.r2, f.r2_trip, 1e-6)) return '兩條迴歸算出來的比例跟抓到的列對不上，檢查一下 mid 的條件。'
      return true
    },
    /* 第 1 格選了 table／sum：只有 subset() 會進到 kestrel_cap 裡找欄位，其他函式會在外面找 kestrel_score 而報「找不到」，不能讓它掉進「檢查拼字」 */
    explainError: (err, code) =>
      /kestrel_score|table|sum|data/.test(err) || /mid\s*<-\s*(table|sum)\s*\(/.test(code ?? '')
        ? R2_SUBSET_HINT
        : GENERIC_ERR(err),
    resultCard: (it) => {
      const g = lmInfo(it, 'fit_gv7')
      const tr = lmInfo(it, 'fit_trip')
      const k = dfRows(it, 'mid')
      if (!g || !tr) return null
      const more = g.r2 >= tr.r2
      return {
        title: '單獨一個欄位，能解釋紅隼分數多少',
        cells: [
          { label: 'GV-7 解釋比例', value: pct1(g.r2) },
          { label: '一年出差次數解釋比例', value: pct1(tr.r2) },
        ],
        note: `${k ?? f.n_mid} 列分數在 0.01 到 0.99 之間的人：${more ? `GV-7 一欄就解釋了 ${pct1(g.r2)}，出差次數只解釋 ${pct1(tr.r2)}。紅隼看的是 GV-7，不是出差次數。` : `出差次數解釋了 ${pct1(tr.r2)}，GV-7 只解釋 ${pct1(g.r2)}。`}`,
      }
    },
    after: 'barplot(c("GV-7 筆數" = summary(fit_gv7)$r.squared, "一年出差幾次" = summary(fit_trip)$r.squared), ylim = c(0, 1), col = c("#6B2F2C", "#8A9095"), main = "單獨一個欄位，能解釋紅隼分數多少", ylab = "r.squared")',
  }
}

/* ----------------------------------------------------------------- R3：被點名的人裡，有幾成是我們的人 */
export function taskR3(): RTask {
  const t = sp5()
  const r = t.region
  return {
    id: 'ch5_r3',
    goal: '處長要一個數字：拿到港區，被紅隼點名的人裡，有幾成真的是我們的情報員？',
    logTitle: 'R 實作 3｜被點名的人裡，有幾成是我們的人',
    brief: {
      title: '分母選哪一個 ・ R 實作 3',
      lines: ['region_gv7＝灰鷗介面上，兩年內在港區用 GV-7 訂過票的 119 人。group 是 ours（我們的情報員）或 civil（其他政府單位的公務員）。', 'flagged＝紅隼分數到 0.8 門檻、會被點名的人（TRUE／FALSE）。'],
      note: '想先看資料？切到「自由試跑」打 table(region_gv7$group)；試跑不計分。',
    },
    setup: regionR(),
    template:
      '# 港區兩年內用 GV-7 訂過票的人：group 是 ours（我們的情報員）或 civil（其他政府單位的公務員）\n# flagged 是紅隼分數到 0.8、會被點名的人\ntab_reg <- table(region_gv7$group, region_gv7$flagged)\ntab_reg\n# 被點名的人裡，有幾成真的是我們的情報員？\nppv_reg <- tab_reg[⟦who⟧, "TRUE"] / sum(⟦den⟧)\nround(ppv_reg, 3)',
    blanks: [
      { id: 'who', answer: '"ours"', chips: [{ v: '"ours"', zh: '我們的情報員' }, { v: '"civil"', zh: '其他政府單位的公務員' }] },
      {
        id: 'den',
        answer: 'tab_reg[, "TRUE"]',
        chips: [
          { v: 'tab_reg[, "TRUE"]', zh: '被點名的那一欄' },
          { v: 'tab_reg["ours", ]', zh: '我們的情報員那一列' },
          { v: 'tab_reg', zh: '整張表，119 人' },
        ],
      },
    ],
    freeStart: '# 目標：tab_reg＝group 和 flagged 的交叉表；ppv_reg＝被點名的人裡 group 是 "ours" 的比例\n# 可用：region_gv7（119 列）\n',
    concept: '同一個分子，換一個分母就是另一個問題。處長問的是「被點名的人裡有幾成是我們的」，分母就是被點名的那一欄。簡報上的準確率是在賣方自己挑的人身上量的，那些一般旅客沒有一個用過 GV-7。',
    syntax: 'tab["列名", "欄名"] 取出一格；tab[, "欄名"] 取出整欄，tab["列名", ] 取出整列；sum() 加起來。',
    check: (it) => {
      const p = one(get(it, 'ppv_reg'))
      if (p === null) return '請把比例存進 ppv_reg。'
      if (close(p, r.ppv)) return true
      if (close(p, r.flag_civil / r.flagged)) return `ppv_reg 是 ${fmt(p, 3)}：分子取到其他政府單位的公務員。處長問的是我們的情報員。`
      if (close(p, r.flag_ours / r.ours_hold)) return `ppv_reg 是 ${fmt(p, 3)}：分母放了我們的情報員那一列，問的就變成「我們的人有幾成被點名」。處長要的分母是被點名的那一欄。`
      if (close(p, r.flag_ours / r.holders)) return `ppv_reg 是 ${fmt(p, 3)}：分母放了整張表，沒被點名的人也算進去了。`
      return `ppv_reg 算出 ${fmt(p, 3)}，跟灰鷗的名單對不上。`
    },
    explainError: (err) => (/subscript|bounds/.test(err) ? '表上沒有這個名字：列名是 "civil"、"ours"，欄名是 "FALSE"、"TRUE"，都要加引號。' : GENERIC_ERR(err)),
    after:
      'barplot(tab_reg[, "TRUE"], col = c("#B87333", "#6B2F2C"), names.arg = c("其他政府單位的公務員", "我們的情報員"), main = "被紅隼點名的 113 人", ylab = "人數")',
  }
}

/* ----------------------------------------------------------------- R4：藍廳，公平發牌該贏幾手 */
export function taskR4(r: Ch5Replay = ch5Replay()): RTask {
  const f = blueFacts(r.data.blue)
  const n = f.n
  const hasMain = r.data.main.length > 0
  /* 存檔裡沒有那晚的逐手紀錄：同一題改成練習，資料標明是訓練牌局，結果不進任何判斷 */
  const noLog = r.origin === 'demo-fallback'
  return {
    id: 'ch5_r4',
    goal: noLog ? '練習：用訓練牌局算，照規矩發牌十二手大概會贏幾手？' : '芬克的問題：如果照規矩發牌，那晚十二手他大概會贏幾手？',
    logTitle: noLog ? 'R 實作 4（練習，訓練牌局）｜每一手照規矩發牌贏的機率、該贏的手數對實際贏的手數' : 'R 實作 4｜藍廳：每一手照規矩發牌贏的機率、該贏的手數對實際贏的手數',
    brief: {
      title: noLog ? '訓練牌局十二手 ・ R 實作 4（練習）' : '那晚的十二手 ・ R 實作 4',
      lines: [
        noLog
          ? 'blue_hands＝訓練牌局的十二手（不是那晚的紀錄）：n_win 是喊的那一邊當時還有幾張會贏，n_left 是牌盒還剩幾張，won＝1 是贏。'
          : 'blue_hands＝藍廳十二手的紀錄：n_win 是他喊的那一邊當時還有幾張會贏，n_left 是牌盒還剩幾張，won＝1 是贏。',
        '每一手牌盒裡剩的牌都不一樣，所以每一手照規矩發牌贏的機率也不一樣；一手一手算，再加起來，就是他大概會贏幾手。',
      ],
      note: noLog
        ? '這一題只練算法：存檔裡沒有那晚的逐手紀錄，算出來的數字不對那晚的牌或發牌員下任何結論，也不列入評價。'
        : `想先看資料？切到「自由試跑」打 blue_hands、blue_hands[blue_hands$kept, ]${hasMain ? '、main_hands' : ''}；試跑不計分。`,
    },
    setup: blueR(r),
    template:
      '# 每一手：照規矩發牌的話，他喊的那邊贏的機率\np_fair <- blue_hands$⟦win⟧ / blue_hands$⟦left⟧\n# 十二手加起來：照規矩發牌，他大概會贏幾手；實際贏了幾手\nexp_wins <- ⟦agg⟧(p_fair)\nact_wins <- sum(blue_hands$won)\n# 手氣好壞平常會差幾手（粗估：每手的機率都是看過前面的牌才知道的）\nswing <- sqrt(sum(p_fair * (1 - p_fair)))\nround(c(exp_wins = exp_wins, act_wins = act_wins, gap = act_wins - exp_wins, swing = swing), 2)',
    blanks: [
      { id: 'win', answer: 'n_win', chips: [{ v: 'n_win', zh: '會讓他贏的張數' }, { v: 'n_left', zh: '牌盒還剩的張數' }, { v: 'won', zh: '這手有沒有贏' }] },
      { id: 'left', answer: 'n_left', chips: [{ v: 'n_left', zh: '牌盒還剩的張數' }, { v: 'n_win', zh: '會讓他贏的張數' }] },
      { id: 'agg', answer: 'sum', chips: [{ v: 'sum', zh: '全部加起來' }, { v: 'mean', zh: '取平均' }, { v: 'prod', zh: '全部乘起來' }] },
    ],
    freeStart: `# 目標：exp_wins＝照規矩發牌，十二手他大概會贏幾手（該贏）；act_wins＝實際贏的手數\n# 可用：blue_hands（hand、tide、call、n_win、n_left、won、stake、kept）${hasMain ? '、main_hands' : ''}\n`,
    concept: '牌不放回，前面翻過的牌會改變後面的機率，所以不能把每一手都當五成。每一手照規矩發牌贏的機率＝會贏的張數 ÷ 剩下的張數；十二個機率加起來，就是照規矩發牌他大概會贏幾手。他每一手喊哪邊都是看過前面的牌才決定的，所以起伏只是粗估；差距再大，也只夠說值得調錄影。',
    syntax: '資料框$欄位 取一整欄；兩欄相除會逐手對應；sum() 加總。',
    check: (it) => {
      const e = one(get(it, 'exp_wins'))
      const a = one(get(it, 'act_wins'))
      const p = get(it, 'p_fair')
      if (p && p.length === n && p.some((x) => x > 1 + 1e-9)) return 'p_fair 有超過 1 的值：分子分母放反了。會贏的張數在上面，剩下的張數在下面。'
      if (p && p.length === n && vecClose(p, f.won)) return 'p_fair 放成了輸贏紀錄（0 跟 1）。要的是翻牌之前的機率：會贏的張數 ÷ 剩下的張數。'
      if (e === null) return '請把照規矩發牌該贏的手數存進 exp_wins。'
      if (!close(e, f.exp)) {
        if (close(e, n)) return `exp_wins 是 ${n}：那是手數。該贏的手數是每一手照規矩發牌贏的機率加起來。`
        if (close(e, f.exp / n)) return `exp_wins 是 ${fmt(e, 3)}：那是平均一手的勝率。十二手合起來要加總。`
        if (close(e, f.wins)) return `exp_wins 是 ${fmt(e, 0)}：那是實際贏的手數。要算的是照規矩發牌「應該」贏幾手。`
        if (e < 1e-3) return `exp_wins 是 ${e.toExponential(2)}：機率被連乘了。那是十二手全贏的機率，不是平均贏幾手。`
        return `exp_wins 算出 ${fmt(e, 3)}，跟這十二手的紀錄對不上。每一手照規矩發牌贏的機率＝n_win ÷ n_left。`
      }
      if (a === null) return '請把實際贏的手數存進 act_wins。'
      if (!close(a, f.wins)) return `act_wins 算出 ${fmt(a, 2)}，可是紀錄上 won 是 1 的有 ${f.wins} 手。`
      return true
    },
    explainError: (err) => (/'(n_win|n_left|won)' not found/.test(err) ? 'n_win、n_left、won 都是 blue_hands 裡的欄位，前面要加 blue_hands$ 才取得到。' : GENERIC_ERR(err)),
    after:
      `# 兩條累積線：實際贏的手數（紅）對照規矩發牌累積該贏的手數（灰）\np_chk <- blue_hands$n_win / blue_hands$n_left\nplot(blue_hands$hand, cumsum(blue_hands$won), type = "b", pch = 19, col = "#6B2F2C", ylim = c(0, 12), main = "${noLog ? '訓練牌局十二手（練習）' : '藍廳十二手'}：累積贏的手數", xlab = "第幾手", ylab = "累積贏的手數")\nlines(blue_hands$hand, cumsum(p_chk), col = "#8A9095")\npoints(blue_hands$hand, cumsum(p_chk), pch = 1, col = "#8A9095")`,
  }
}

/* ----------------------------------------------------------------- R5：芬克天平（桌上兩張卡） */
export function taskR5(o: TableOutcome): RTask {
  const [c1, c2] = o.slots
  const keep = o.flipIdx === 1 ? 2 : 1
  return {
    id: 'ch5_r5',
    goal: o.sameSource ? '桌上兩張卡都算，他已經在替對面做事的機率是多少？芬克翻過去一張，只剩另一張呢？' : '桌上兩張卡都算，他已經在替對面做事的機率是多少？少掉比較重的那張呢？',
    logTitle: 'R 實作 5｜芬克審查：兩張卡一起算、拿掉一張，與判斷值換一組的對照',
    brief: {
      title: '兩種說法 ・ R 實作 5',
      lines: [
        `ev_fink＝桌上的兩張卡：第 1 列「${c1.zh}」、第 2 列「${c2.zh}」。p_h1 是說法一（他已經在替對面做事）成立時會看到這張卡的機率，p_h2 是說法二（紅隼要拿他示範）成立時的機率；兩欄都是芬克給的判斷值（by 欄寫著出處），不是從資料算出來的。`,
        `芬克原本覺得說法一有三成：odds0＝0.30 / 0.70。${o.sameSource ? `她翻過去的是第 ${o.flipIdx} 列「${o.flipped.zh}」` : `兩張來源不同，她當作可以相乘（這是假設，不是保證）；所以她還要看少掉比較重的第 ${o.flipIdx} 列「${o.flipped.zh}」之後的數字`}。`,
      ],
      note: '想先看資料？切到「自由試跑」打 ev_fink、ev_fink$p_h2 / ev_fink$p_h1；試跑不計分。',
    },
    setup: finkR([c1, c2]),
    template:
      `# 每張卡偏向說法二的倍數\nlr_f <- ev_fink$⟦num⟧ / ev_fink$⟦den⟧\nodds0 <- 0.30 / 0.70\npost_two <- (odds0 / prod(lr_f)) / (1 + odds0 / prod(lr_f))\n# ${o.sameSource ? '芬克翻過去一張：只留桌上還開著的那張' : '芬克要看少掉比較重那張之後的數字'}\nlr_left <- lr_f[⟦keep⟧]\npost_one <- (odds0 / prod(lr_left)) / (1 + odds0 / prod(lr_left))\nround(c(post_two = post_two, post_one = post_one), 3)`,
    blanks: [
      { id: 'num', answer: 'p_h2', chips: [{ v: 'p_h2', zh: '說法二下的機率' }, { v: 'p_h1', zh: '說法一下的機率' }] },
      { id: 'den', answer: 'p_h1', chips: [{ v: 'p_h1', zh: '說法一下的機率' }, { v: 'p_h2', zh: '說法二下的機率' }] },
      { id: 'keep', answer: `-${o.flipIdx}`, chips: [{ v: `-${o.flipIdx}`, zh: `拿掉第 ${o.flipIdx} 列` }, { v: `-${keep}`, zh: `拿掉第 ${keep} 列` }, { v: '1:2', zh: '兩列都留' }] },
    ],
    freeStart: '# 目標：post_two＝兩張卡都算之後，說法一的機率；post_one＝只留沒被翻過去那張之後，說法一的機率\n# 可用：ev_fink。提示：算完之後的勝算＝原本的勝算 ÷ 各張卡的倍數連乘\n',
    concept: '倍數能相乘，前提是兩張卡各自獨立地透露消息。同一組人做的兩件事，很可能是同一個消息被算了兩次；出自不同的人，也只是「當作可以相乘」，沒有人保證。所以單張的數字照樣要看。卡上的機率與芬克原本覺得的三成都是審查假設：跑完之後會列出把分量看輕一半、看重一倍時，算完之後的機率。',
    syntax: '向量 [-1] 是「拿掉第一格」；prod() 連乘。',
    check: (it) => {
      const p2 = one(get(it, 'post_two'))
      const p1 = one(get(it, 'post_one'))
      if (p2 === null) return '請把兩張卡都算之後的機率存進 post_two。'
      if (!close(p2, o.postTwo)) {
        if (close(p2, PRIOR_H1) && !close(o.postTwo, PRIOR_H1)) return 'post_two 還是 0.30：分子分母放了同一欄，每張卡的倍數都變成 1，等於沒放卡。'
        if (close(p2, postH1([1 / c1.lr, 1 / c2.lr]))) return `post_two 算出 ${fmt(p2, 3)}：兩個說法放反了。倍數是說法二的機率除以說法一的機率。`
        return `post_two 算出 ${fmt(p2, 4)}，跟桌上這兩張卡對不上。`
      }
      if (p1 === null) return '請把只留一張卡之後的機率存進 post_one。'
      if (close(p1, o.postOne)) return true
      if (close(p1, postH1([o.flipped.lr])) && !close(o.flipped.lr, o.left.lr)) return `post_one 算出 ${fmt(p1, 4)}：留下的是被翻過去的那張。芬克要看的是少了它之後的數字。`
      if (close(p1, o.postTwo)) return 'post_one 跟 post_two 一樣：兩張都還留著。'
      return `post_one 算出 ${fmt(p1, 4)}，跟留下的那張卡對不上。`
    },
    explainError: (err) => (/'(p_h1|p_h2)' not found/.test(err) ? 'p_h1、p_h2 都是 ev_fink 裡的欄位，前面要加 ev_fink$ 才取得到。' : GENERIC_ERR(err)),
    after:
      `# 判斷值是審查假設：把${o.sameSource ? '留下那張卡' : '兩張卡'}的分量看輕一半（half）、照紀錄（as_is）、看重一倍（double），算完之後的機率各是多少\nlr_used <- (ev_fink$p_h2 / ev_fink$p_h1)${o.sameSource ? `[-${o.flipIdx}]` : ''}\nodds0 <- 0.30 / 0.70\nodds_half <- odds0 / prod(lr_used ^ 0.5)\nodds_double <- odds0 / prod(lr_used ^ 2)\nround(c(half = odds_half / (1 + odds_half), as_is = ${o.sameSource ? 'post_one' : 'post_two'}, double = odds_double / (1 + odds_double)), 3)\n` +
      'barplot(c("兩張都算" = post_two, "只留一張" = post_one), ylim = c(0, 0.4), col = c("#3E6B53", "#B87333"), main = "他在替對面做事的機率（算完之後），虛線是一成", ylab = "機率")\nabline(h = 0.10, lty = 2, col = "#6B2F2C")',
  }
}

/** R5 續：芬克問「標準答案從哪來」，一鍵打開 label_src */
export function taskR5b(): RTask {
  return {
    id: 'ch5_r5b',
    goal: '海爾那 300 個正確答案是從哪裡來的？把隱藏欄位打開。',
    logTitle: 'R 實作 5（續）｜標準答案的來源：label_src × GV-7',
    oneClick: true,
    runLabel: '打開 label_src',
    brief: { title: '標準答案的來源 ・ R 實作 5（續）', lines: ['val＝海爾的 600 列驗證表。label＝1 是情報員；label_src＝標準答案的來源；gv7_n＝用過幾筆 GV-7。'] },
    template:
      '# 情報員的標準答案來源（C＝公開確認、P＝專屬來源）× 有沒有用過 GV-7\npos_src <- val$label_src[val$label == 1]\ntab_src <- table(pos_src, val$gv7_n[val$label == 1] > 0)\ntab_src',
    blanks: [],
    concept: 'C 是公開確認過的情報員，P 是海爾自己的來源。兩列分開看，各有幾個人用過 GV-7。',
    check: (it) => (get(it, 'tab_src') ? true : '請執行這段，打開 label_src。'),
  }
}

/* ----------------------------------------------------------------- R6：克羅爾補登 */
export function taskR6(): RTask {
  const t = sp5()
  const k = t.kroll.mimic
  return {
    id: 'ch5_r6',
    goal: '替克羅爾補登 0 到 3 筆 GV-7：紅隼會給他幾分？第幾筆跨過 0.8？',
    logTitle: 'R 實作 6｜用複製品替克羅爾補登 0 到 3 筆',
    brief: {
      title: '用複製品試算 ・ R 實作 6',
      lines: [
        'mimic_coef＝複製品的 10 個係數：gv7_1、gv7_2、gv7_3p 是一筆、兩筆、三筆以上各自的加分。',
        'kroll＝保全主管克羅爾的檔案：一年 3 趟、單程 0.10、不是公司付款、提前 20 天訂位，原本零筆 GV-7。',
      ],
      note: '想先看資料？切到「自由試跑」打 mimic_coef、kroll；試跑不計分。',
    },
    setup: mimicR(),
    template:
      '# 克羅爾原本的對數勝算（零筆 GV-7）\nbase_l <- mimic_coef["intercept"] + mimic_coef["trips_12m"] * kroll["trips_12m"] + mimic_coef["oneway_ratio"] * kroll["oneway_ratio"] + mimic_coef["lead_days"] * kroll["lead_days"]\n# 補登 0、1、2、3 筆時各自多拿的加分\nadd_gv7 <- c(0, mimic_coef["gv7_1"], mimic_coef["gv7_2"], mimic_coef["gv7_3p"])\nkroll_scores <- 1 / (1 + exp(-(base_l + ⟦a⟧)))\nround(kroll_scores, 3)\n# 第幾筆開始跨過門檻\ncross_at <- which(kroll_scores >= ⟦thr⟧)[1] - 1\ncross_at',
    blanks: [
      {
        id: 'a',
        answer: 'add_gv7',
        chips: [
          { v: 'add_gv7', zh: '一、二、三筆各自的加分' },
          { v: '0:3 * mimic_coef["gv7_1"]', zh: '每多一筆加一樣多' },
        ],
      },
      { id: 'thr', answer: '0.80', chips: [{ v: '0.80', zh: '晚宴示範的門檻' }, { v: '0.5', zh: '一半' }, { v: '0.978', zh: '奧斯卡的分數' }] },
    ],
    freeStart: '# 目標：kroll_scores＝補登 0、1、2、3 筆時複製品打的分數；cross_at＝第一個到 0.80 的筆數\n# 可用：mimic_coef、kroll\n',
    concept: '複製品跟原版誤差不到千分之一，所以可以拿它預先排練：替一個絕不可能是我們的人補登三筆舊紀錄，他就會跨過門檻，在買家面前被紅隼當場點名。',
    syntax: 'mimic_coef["gv7_1"] 用名字取係數；1 / (1 + exp(-x)) 把對數勝算換回分數。',
    check: (it) => {
      const s = get(it, 'kroll_scores')
      const c = one(get(it, 'cross_at'))
      if (!s) return '請把四個分數存進 kroll_scores。'
      if (s.length !== 4) return `kroll_scores 只有 ${s.length} 個數字：要的是 0、1、2、3 筆各一個。`
      if (!vecClose(s, k)) {
        if (close(s[0], k[0]) && close(s[1], k[1])) return `兩筆變成 ${fmt(s[2], 3)}、三筆 ${fmt(s[3], 3)}：GV-7 的加分不是每筆一樣多。第一筆跳很大，後面才慢慢加，請用各自的係數。`
        return `kroll_scores 算出 ${s.map((x) => fmt(x, 3)).join('、')}，跟複製品對不上。`
      }
      if (c === null || Number.isNaN(c)) return '門檻設得太高，四個分數都沒跨過去。晚宴示範的門檻是 0.80。'
      if (c === t.kroll.cross_at) return true
      return `cross_at 是 ${c}：這個門檻不是晚宴示範用的那條線。`
    },
    explainError: GENERIC_ERR,
    after:
      'barplot(kroll_scores, names.arg = c("0 筆", "1 筆", "2 筆", "3 筆"), ylim = c(0, 1), col = c("#8A9095", "#8A9095", "#B87333", "#6B2F2C"), main = "克羅爾補登 GV-7：紅隼會給他幾分", ylab = "紅隼分數")\nabline(h = 0.80, lty = 2, col = "#6B2F2C")',
  }
}
