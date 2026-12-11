// CH2 六階 Base R 任務（R1–R6）：每格最多 3 個帶白話副標的積木；誤區回饋以偵探口吻點出「錯在哪個想法」。
import { numValue } from '../../rlab/rmini'
import type { Interp } from '../../rlab/rmini'
import type { RTask } from '../../rlab/tasks'
import { sp2 } from './data'

const get = (it: Interp, name: string) => numValue(it.env.get(name))
const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) < tol
const closeVec = (a: number[] | null, b: number[], tol = 1e-6) => !!a && a.length === b.length && a.every((x, i) => close(x, b[i], tol))
const fmt = (v: number, d = 3) => (Number.isInteger(v) ? String(v) : v.toFixed(d))

export const PAL3 = 'c("#6B2F2C", "#B87333", "#8A9095")'

// ----------------------------------------------------------------- R1：12 週入境底數
export function taskR1(): RTask {
  const S = sp2().travel_weeks.travelers_summary
  return {
    id: 'ch2_r1',
    goal: '核對入境底數：奧斯塔文一週到底有多少商務客？',
    logTitle: 'R 實作 1｜12 週入境商務客：平均、標準差、分位數',
    brief: {
      title: '樣本摘要 ・ R 實作 1',
      lines: ['travel_weeks＝過去 12 週奧斯塔文入境商務客（travelers）與紅隼名單長度（list_size）。', '處長說「一週三千五」——先用平均和標準差看這個數字站不站得住。'],
    },
    setup: '# 過去 12 週的入境商務客（前 4 週）與整體摘要\nhead(travel_weeks, 4)\nsummary(travel_weeks$travelers)',
    template:
      '# 一週平均多少人？每週上下會飄多遠？\navg_w <- ⟦f1⟧(travel_weeks$travelers)\nsd_w  <- ⟦f2⟧(travel_weeks$travelers)\nq_w   <- quantile(travel_weeks$travelers, c(0.05, 0.5, 0.95))\nround(c("平均" = avg_w, "標準差" = sd_w), 2)\nq_w',
    blanks: [
      {
        id: 'f1',
        answer: 'mean',
        chips: [
          { v: 'mean', zh: '平均（一週典型人數）' },
          { v: 'sum', zh: '加總（12 週合計）' },
          { v: 'max', zh: '最大值（最忙的一週）' },
        ],
      },
      {
        id: 'f2',
        answer: 'sd',
        chips: [
          { v: 'sd', zh: '標準差（每週飄多遠，單位：人）' },
          { v: 'var', zh: '變異數（單位是人的平方）' },
          { v: 'range', zh: '全距（只看最大與最小）' },
        ],
      },
    ],
    freeStart: '# 目標：avg_w ＝ 每週平均入境人數；sd_w ＝ 每週人數的標準差；q_w ＝ 5% / 50% / 95% 分位數\n# 可用：travel_weeks$travelers（12 個數字）\n',
    concept: '平均回答「典型的一週」；標準差回答「每週會離典型多遠」，和原始資料同單位（人）。',
    syntax: '一格用平均函式、一格用標準差函式；var() 是標準差的平方，單位會變成「人²」。',
    check: (it) => {
      const a = get(it, 'avg_w')
      const s = get(it, 'sd_w')
      const q = get(it, 'q_w')
      const okA = !!a && a.length === 1 && close(a[0], S.mean)
      const okS = !!s && s.length === 1 && close(s[0], S.sd)
      if (okA && okS && closeVec(q, [S.q05, S.q50, S.q95])) return true
      if (a && a.length === 1 && !okA) {
        if (close(a[0], S.mean * S.n)) return `avg_w 算出 ${fmt(a[0])}——這是 12 週加起來的總人數。處長問的是「一週」，要取平均。`
        if (close(a[0], 3640)) return 'avg_w 算出 3640，這是最忙的那一週。把最極端的一週當常態，名單會被高估。'
        return `avg_w 算出 ${fmt(a[0])}，和紀錄對不上——試試平均函式。`
      }
      if (s && s.length === 1 && !okS) {
        if (close(s[0], S.sd * S.sd, 1e-3)) return `sd_w 算出 ${fmt(s[0], 1)}——這是變異數，單位是「人²」。開根號（或直接用 sd()）才回到「人」。`
        return `sd_w 算出 ${fmt(s[0])}；range() 只回答最大與最小，看不出每週典型的飄動幅度。`
      }
      return '請把結果存進 avg_w（平均）、sd_w（標準差）與 q_w（分位數）。'
    },
    after:
      '# 12 週走勢：酒紅實線＝平均，灰色虛線＝5% 與 95% 分位數\nplot(travel_weeks$week, travel_weeks$travelers, type = "b", pch = 19, col = "#1D252D",\n     ylim = c(3300, 3700), main = "奧斯塔文 12 週入境商務客", xlab = "week", ylab = "travelers")\nabline(h = avg_w, col = "#6B2F2C")\nabline(h = q_w[1], lty = 2, col = "#8A9095")\nabline(h = q_w[3], lty = 2, col = "#8A9095")',
  }
}

// ----------------------------------------------------------------- R2：紅隼基率與名單組成
export function taskR2(onTrap: (fp: number, len: number) => void): RTask {
  const B = sp2().grid_scenarios.baseline_7_02_93
  return {
    id: 'ch2_r2',
    goal: '紅隼每週交出的名單上，有幾成真的是我們的人？',
    logTitle: 'R 實作 2｜紅隼名單：期望人數與「我們的人」佔比',
    brief: {
      title: '基率與陽性預測值 ・ R 實作 2',
      lines: ['紅隼宣稱：我們的人十個抓到九個多（0.93）；無辜旅客只有千分之二被誤標（0.002）。', '先算「期望名單」：一週 3,500 人裡，名單上會有幾個我們的人、幾個無辜旅客。'],
      note: '敏感度＝我們的人被標記的比例；誤報率＝無辜者被標記的比例。兩個比例乘的「人群」不一樣。',
    },
    setup: '# 處長的數字：奧斯塔文每週約 3,500 名商務客；我們在那邊的人 7 位\nn_week <- 3500\nours   <- 7',
    template:
      '# 期望名單＝被抓到的我們的人＋被誤標的無辜旅客\ntp <- ours * ⟦sens⟧\nfp <- (n_week - ours) * ⟦fpr⟧\nlist_len <- tp + fp\nppv <- tp / list_len\nround(c("我們的人" = tp, "無辜旅客" = fp, "名單長度" = list_len, "佔比" = ppv), 4)',
    blanks: [
      {
        id: 'sens',
        answer: '0.93',
        chips: [
          { v: '0.93', zh: '敏感度：我們的人被抓到的比例' },
          { v: '0.002', zh: '誤報率：無辜旅客被誤標的比例' },
        ],
      },
      {
        id: 'fpr',
        answer: '0.002',
        chips: [
          { v: '0.002', zh: '誤報率：無辜旅客被誤標的比例' },
          { v: '0.93', zh: '敏感度：我們的人被抓到的比例' },
        ],
      },
    ],
    freeStart: '# 目標：tp ＝ 名單上期望有幾個我們的人；fp ＝ 期望有幾個無辜旅客\n#       list_len ＝ 名單長度；ppv ＝ 名單上我們的人佔幾成\n# 可用：n_week（3500）、ours（7）；紅隼宣稱敏感度 0.93、誤報率 0.002\n',
    concept: '名單上的人來自兩群：我們的人（7 位）×敏感度，加上無辜旅客（3,493 位）×誤報率。基數差了五百倍，千分之二也會長出七個人。',
    syntax: '敏感度乘「我們的人」，誤報率乘「其餘旅客」。',
    check: (it) => {
      const tp = get(it, 'tp')
      const fp = get(it, 'fp')
      const ppv = get(it, 'ppv')
      const len = get(it, 'list_len')
      if (tp && fp && ppv && len && close(tp[0], B.tp) && close(fp[0], B.fp) && close(len[0], B.list_len) && close(ppv[0], B.ppv)) return true
      if (fp && fp.length === 1 && fp[0] > 1000)
        return `fp 算出 ${Math.round(fp[0]).toLocaleString('en-US')} 人——一週的名單比電話簿還厚。0.93 是「抓到我們的人」的比例，不能拿去乘 3,493 名無辜旅客。`
      if (tp && tp.length === 1 && close(tp[0], 7 * 0.002)) return 'tp 只有 0.014 人：敏感度和誤報率放反了。我們的人該乘 0.93。'
      return '請算出 tp、fp、list_len 與 ppv。'
    },
    probe: (it) => {
      const fp = get(it, 'fp')
      const len = get(it, 'list_len')
      if (fp && fp.length === 1 && fp[0] > 1000) onTrap(fp[0], len?.[0] ?? fp[0])
    },
    after:
      '# 名單組成：酒紅＝我們的人，銅色＝被誤標的無辜旅客\ncomp <- c("我們的人" = tp, "無辜旅客" = fp)\nbarplot(comp, ylim = c(0, 8), col = c("#6B2F2C", "#B87333"),\n        main = sprintf("每週名單 %.1f 人，我們的人佔 %.0f%%", list_len, 100 * ppv))',
  }
}

// ----------------------------------------------------------------- R3：名單長度的 95% t 信賴區間＋四組「如果」
export function taskR3(): RTask {
  const L = sp2().travel_weeks.list_size_summary
  const G = sp2().grid_scenarios
  const sim = [G.baseline_7_02_93.ppv, G.whatif_ours20.ppv, G.whatif_fpr1pct.ppv, G.whatif_sens80.ppv]
  return {
    id: 'ch2_r3',
    goal: '12 週只是樣本：紅隼名單的長期平均，落在哪個範圍？',
    logTitle: 'R 實作 3｜名單長度 95% 信賴區間（Student t）與四組「如果」',
    brief: {
      title: '信賴區間 ・ R 實作 3',
      lines: ['x＝紅隼過去 12 週實際交出的名單長度（平均 13.5 人）。只有 12 週，平均本身也會晃。', '用 t 分布算 95% 信賴區間，再用 t.test() 驗算一次。'],
      note: '樣本少（12 週）、母體標準差未知 → 用 Student t，而不是常態分布的 1.96。',
    },
    setup: '# 紅隼過去 12 週實際交出的名單長度\nx <- travel_weeks$list_size\nx',
    template:
      '# 標準誤＝樣本標準差 ÷ √樣本數；t 臨界值看自由度 n − 1\nse <- ⟦sd_fn⟧(x) / sqrt(length(x))\ntc <- ⟦qt_fn⟧(0.975, df = length(x) - 1)\nci_list <- mean(x) + c(-1, 1) * tc * se\nround(ci_list, 3)\nt.test(x)$conf.int\n# 四組「如果」：簡報宣稱／我們的人 20 位／誤報率 1%／敏感度 80%\nours_s <- c(7, 20, 7, 7)\nfpr_s  <- c(0.002, 0.002, 0.01, 0.002)\nsens_s <- c(0.93, 0.93, 0.93, 0.80)\nppv_sim <- ours_s * sens_s / (ours_s * sens_s + (n_week - ours_s) * fpr_s)\nnames(ppv_sim) <- c("宣稱", "我們20人", "誤報1%", "敏感80%")\nround(ppv_sim, 4)',
    blanks: [
      {
        id: 'sd_fn',
        answer: 'sd',
        chips: [
          { v: 'sd', zh: '樣本標準差（每週飄多遠）' },
          { v: 'var', zh: '變異數（單位平方）' },
          { v: 'mean', zh: '平均（不是離散程度）' },
        ],
      },
      {
        id: 'qt_fn',
        answer: 'qt',
        chips: [
          { v: 'qt', zh: 'Student t 分位數（小樣本）' },
          { v: 'qnorm', zh: '常態分位數（大樣本才適用）' },
        ],
      },
    ],
    freeStart:
      '# 目標：se ＝ 標準誤；tc ＝ 自由度 n−1 的 t 臨界值（97.5% 分位）；ci_list ＝ 平均 ± tc × se\n#       ppv_sim ＝ 四組情境（宣稱／我們20人／誤報1%／敏感80%）的名單佔比\n# 可用：x（12 週名單長度）、n_week\n',
    concept: '信賴區間＝樣本平均 ± 臨界值 × 標準誤。12 週的樣本很小，t 分布比常態分布寬一點，區間也就誠實地寬一點。',
    syntax: '第一格用標準差函式；第二格用 t 分布的分位數函式（帶 df）。',
    explainError: (err) => {
      if (/unused argument \(df/.test(err)) return 'qnorm() 不吃 df：常態分布沒有自由度。小樣本、母體標準差未知時，要用 Student t 的 qt()。'
      return null
    },
    check: (it) => {
      const ci = get(it, 'ci_list')
      const se = get(it, 'se')
      const tc = get(it, 'tc')
      const ps = get(it, 'ppv_sim')
      const okCi = closeVec(ci, [L.ci95_lo, L.ci95_hi])
      if (okCi && closeVec(ps, sim)) return true
      if (se && se.length === 1 && close(se[0], (L.sd * L.sd) / Math.sqrt(L.n))) return 'se 用了變異數：標準誤是「標準差」÷ √n，單位要跟名單長度一樣是「人」。'
      if (tc && tc.length === 1 && close(tc[0], 1.959963984540054)) return 'tc ＝ 1.96 是常態分布的臨界值。只有 12 週的樣本要用 t 分布（df = 11），臨界值約 2.20。'
      if (ci && !okCi) return `ci_list 算出 [${ci.map((v) => v.toFixed(3)).join(', ')}]，和 t.test() 不一致——檢查標準誤與臨界值。`
      return '請算出 se、tc、ci_list 與 ppv_sim。'
    },
    after:
      '# 12 週名單長度：酒紅實線＝平均，酒紅虛線＝95% 信賴區間\nplot(travel_weeks$week, x, type = "b", pch = 19, col = "#8A9095", ylim = c(8, 18),\n     main = "紅隼 12 週名單長度與 95% 信賴區間", xlab = "week", ylab = "list_size")\nabline(h = mean(x), col = "#6B2F2C")\nabline(h = ci_list[1], lty = 2, col = "#6B2F2C")\nabline(h = ci_list[2], lty = 2, col = "#6B2F2C")',
  }
}

/** CH2_035：四組情境的名單佔比長條圖（R3 解出後由劇情帶出） */
export const PPV_SIM_PLOT =
  '# 四組「如果」：名單上我們的人佔幾成\nbarplot(ppv_sim, ylim = c(0, 1), col = c("#6B2F2C", "#3E6B53", "#B87333", "#8A9095"),\n        main = "如果紅隼沒吹牛……名單上我們的人佔幾成")'

// ----------------------------------------------------------------- R4：40 筆判讀分組命中率（5:1 陷阱）
export function taskR4(): RTask {
  const C = sp2().calibration
  const rate = C.map((c) => c.hit_rate)
  return {
    id: 'ch2_r4',
    goal: '奧斯卡說「他在說謊」，事後有幾成被證實？',
    logTitle: 'R 實作 4｜藍色筆記本：三類判讀分組命中率',
    brief: {
      title: '分組摘要 ・ R 實作 4',
      lines: ['oscar_log＝提奧多記下的 40 次判讀：類型（說謊／緊張／直覺）與事後有沒有被證實。', '依判讀類型分組，算每一類「說了之後被證實」的比例。'],
    },
    setup: '# 藍色筆記本：奧斯卡四年 40 次判讀（前 5 筆）\nn_reads <- nrow(oscar_log)\nhead(oscar_log, 5)\ntable(oscar_log$read_type, oscar_log$verified)',
    template:
      '# 依判讀類型分組，算「說了之後被證實」的比例\nhit_rate <- ⟦grp⟧(oscar_log$verified, oscar_log$read_type, ⟦fn⟧)\nhit_odds <- hit_rate / (1 - hit_rate)\nround(hit_rate, 4)\nround(hit_odds, 2)',
    blanks: [
      {
        id: 'grp',
        answer: 'tapply',
        chips: [
          { v: 'tapply', zh: '分組套用（每類各算一次）' },
          { v: 'table', zh: '列聯表（只數次數）' },
        ],
      },
      {
        id: 'fn',
        answer: 'mean',
        chips: [
          { v: 'mean', zh: '平均（TRUE 佔幾成）' },
          { v: 'sum', zh: '加總（證實了幾次）' },
          { v: 'length', zh: '長度（說了幾次）' },
        ],
      },
    ],
    freeStart: '# 目標：hit_rate ＝ 三類判讀各自被證實的比例（依 說謊／緊張／直覺 排序）；hit_odds ＝ 對應的勝算\n# 可用：oscar_log$verified（TRUE/FALSE）、oscar_log$read_type（三類）\n',
    concept: 'tapply(值, 分組, 函式)：把 40 筆依類型分三堆，每堆各算一次。TRUE/FALSE 取平均就是證實比例。',
    syntax: '第一格是「分組套用」的函式；第二格把 TRUE/FALSE 變成比例。',
    explainError: (err, code) => {
      if (/table\s*\(/.test(code) || /same length|all arguments/.test(err)) return 'table() 會把第三個參數也當成分組欄位——它只數次數，不會套用函式。分組後再套函式要用 tapply()。'
      return null
    },
    check: (it) => {
      const h = get(it, 'hit_rate')
      const o = get(it, 'hit_odds')
      if (closeVec(h, rate) && closeVec(o, C.map((c) => c.hit_odds))) return true
      if (h && closeVec(h, C.map((c) => c.said_true))) return `hit_rate 算出 ${h.join(' / ')}——這是證實的「次數」。三類說的次數不同（18 / 12 / 10），要比較得用比例。`
      if (h && closeVec(h, C.map((c) => c.said))) return `hit_rate 算出 ${h.join(' / ')}——這是每類「說了幾次」，沒看有沒有被證實。`
      return '請把三類命中率存進 hit_rate，勝算存進 hit_odds。'
    },
    after: `# 三類判讀：說了之後被證實的比例\nbarplot(hit_rate, ylim = c(0, 1), col = ${PAL3},\n        main = "奧斯卡的判讀：說了之後被證實的比例")`,
  }
}

// ----------------------------------------------------------------- R5：核對頁 2×2 → 真實概似比
export function taskR5(): RTask {
  const C = sp2().calibration
  const lr = C.map((c) => c.lr_pos)
  return {
    id: 'ch2_r5',
    goal: '核對頁：奧斯卡的每一類判讀，真的值多少倍？',
    logTitle: 'R 實作 5｜核對頁 2×2：真實倍率（概似比）',
    brief: {
      title: '概似比 ・ R 實作 5',
      lines: ['命中率 5:1 混進了「那一桌本來就有多少騙子」。核對頁把真的有事、其實沒事的人都記下來了。', '倍率＝真的有事時他說中的比例 ÷ 其實沒事時他也這麼說的比例。'],
      note: '統計學名：tpr＝真陽性率、fpr＝偽陽性率、lr＝陽性概似比（LR+）。',
    },
    setup: '# 藍色筆記本第 3 頁：核對頁\ncheck_page',
    template:
      '# 真的有事時，他說中的比例；其實沒事時，他也這麼說的比例\ntpr <- check_page$said_true / check_page$n_true\nfpr <- check_page$said_false / check_page$n_false\nlr  <- ⟦ratio⟧\nnames(lr) <- check_page$read_type\nround(lr, 2)',
    blanks: [
      {
        id: 'ratio',
        answer: 'tpr / fpr',
        chips: [
          { v: 'tpr / fpr', zh: '說中率 ÷ 誤判率（真實倍率）' },
          { v: 'fpr / tpr', zh: '誤判率 ÷ 說中率' },
          { v: 'hit_odds', zh: '沿用筆記本勝算 5 / 1.4 / 1' },
        ],
      },
    ],
    freeStart: '# 目標：tpr、fpr 由核對頁算出；lr ＝ 三類判讀的真實倍率（依 說謊／緊張／直覺）\n# 可用：check_page（said_true、n_true、said_false、n_false）\n',
    concept: '真實倍率只看「他的話」本身：有事時說中的機率 ÷ 沒事時誤判的機率。跟那一桌本來有多少騙子無關。',
    syntax: '分子是真的有事時說中的比例，分母是其實沒事時誤判的比例。',
    check: (it) => {
      const v = get(it, 'lr')
      if (closeVec(v, lr)) return true
      if (v && closeVec(v, lr.map((x) => 1 / x))) return `lr 算出 ${v.map((x) => fmt(x, 2)).join(' / ')}——分子分母顛倒了。倍率大於 1 才代表「他說出口，嫌疑變大」。`
      if (v && closeVec(v, C.map((c) => c.hit_odds))) return 'lr 還是 5 / 1.4 / 1：筆記本的勝算混進了事前比例（那一桌本來就有多少人在說謊）。用核對頁的 tpr ÷ fpr。'
      return '請把三類真實倍率存進 lr。'
    },
    after:
      `# 恆等式：筆記本勝算 ＝ 事前勝算 × 真實倍率\nprior_odds <- check_page$n_true / check_page$n_false\nround(rbind("事前勝算" = prior_odds, "真實倍率" = lr, "相乘" = prior_odds * lr, "筆記本勝算" = hit_odds), 3)\nbarplot(rbind("筆記本勝算" = hit_odds, "真實倍率" = lr), beside = TRUE, ylim = c(0, 6),\n        col = c("#8A9095", "#6B2F2C"), legend.text = TRUE, main = "筆記本勝算 vs 真實倍率")`,
  }
}

// ----------------------------------------------------------------- R6：對數法 95% CI＋事前 30% 的後驗區間＋森林圖
export function taskR6(): RTask {
  const C = sp2().calibration
  const L = C[0]
  return {
    id: 'ch2_r6',
    goal: '每張判讀卡的倍率，誤差有多大？',
    logTitle: 'R 實作 6｜判讀倍率的 95% 信賴區間與森林圖',
    brief: {
      title: '對數概似比區間 ・ R 實作 6',
      lines: ['核對頁每類只有二、三十筆，倍率 4.0 本身也會晃。', '在對數尺度上用常態近似算 95% 區間，再換算成事前 30% 時的嫌疑範圍。'],
      note: 'se_log＝log(LR) 的標準誤（Katz 對數法）；z＝標準常態 97.5% 分位數。',
    },
    template:
      '# 對數尺度上的標準誤（四個格子的倒數和）\na  <- check_page$said_true\nn1 <- check_page$n_true\nb  <- check_page$said_false\nn0 <- check_page$n_false\nse_log <- sqrt(1/a - 1/n1 + 1/b - 1/n0)\nz <- ⟦z_expr⟧\nci_lo <- exp(log(lr) - z * se_log)\nci_hi <- exp(log(lr) + z * se_log)\nround(cbind(lr, ci_lo, ci_hi), 3)\n# 事前 30% 的人，奧斯卡說「他在說謊」之後：嫌疑落在哪裡？\npost_ci <- (0.3/0.7 * c(ci_lo[1], lr[1], ci_hi[1])) / (1 + 0.3/0.7 * c(ci_lo[1], lr[1], ci_hi[1]))\nnames(post_ci) <- c("下限", "點估計", "上限")\nround(post_ci, 4)',
    blanks: [
      {
        id: 'z_expr',
        answer: 'qnorm(0.975)',
        chips: [
          { v: 'qnorm(0.975)', zh: '雙尾 95%（每邊留 2.5%）' },
          { v: 'qnorm(0.95)', zh: '單尾 95%（區間會太窄）' },
        ],
      },
    ],
    freeStart: '# 目標：se_log、z（雙尾 95%）、ci_lo / ci_hi ＝ 三類倍率的 95% 區間；post_ci ＝ 事前 30% 時「說謊」判讀後的機率（下限、點估計、上限）\n# 可用：lr、check_page\n',
    concept: '倍率是比值，左右不對稱。先取 log 變成加減，算完區間再 exp 回來：區間跨過 1，就代表「這句話可能根本沒資訊」。',
    syntax: '雙尾 95% 區間，兩邊各留 2.5%，所以取 97.5% 分位數。',
    check: (it) => {
      const lo = get(it, 'ci_lo')
      const hi = get(it, 'ci_hi')
      const pc = get(it, 'post_ci')
      const okLo = closeVec(lo, C.map((c) => c.ci95_lo))
      if (okLo && closeVec(hi, C.map((c) => c.ci95_hi)) && closeVec(pc, [L.p030_ci_lo, L.p030_point, L.p030_ci_hi])) return true
      const z = get(it, 'z')
      if (z && z.length === 1 && close(z[0], 1.6448536269514722)) return 'z ≈ 1.645 是單尾 95%：兩邊各漏掉 5%，區間只剩 90% 的把握。雙尾 95% 要取 qnorm(0.975)。'
      if (lo && !okLo) return `ci_lo 算出 ${lo.map((v) => fmt(v, 3)).join(' / ')}，和核對頁對不上——檢查 se_log 的四個格子。`
      return '請算出 ci_lo、ci_hi 與 post_ci。'
    },
    after:
      '# 搭檔判讀卡：三類倍率與 95% 信賴區間（對數橫軸；虛線 1＝沒有資訊）\nplot(lr, 3:1, xlim = c(0.25, 12), ylim = c(0.5, 3.5), log = "x", yaxt = "n", pch = 19, col = "#6B2F2C",\n     main = "搭檔判讀卡：倍率與 95% 信賴區間", xlab = "likelihood ratio (log scale)", ylab = "")\nsegments(ci_lo, 3:1, ci_hi, 3:1, col = "#1D252D", lwd = 2)\nabline(v = 1, lty = 2, col = "#6B2F2C")\naxis(2, at = 3:1, labels = names(lr), las = 1)\ntext(lr, 3:1, labels = sprintf("%.1f", lr), pos = 3)',
  }
}

/** 檢核用：R2 放反時名單長度（電話簿） */
export const trapListLen = () => sp2().grid_scenarios.trap_swapped.list_len
