// CH2 六階 Base R 任務（R1–R6）：每格最多 3 個帶白話副標的積木（副標只描述、不評價，避免爆雷）；
// 誤區回饋以偵探口吻點出「錯在哪個想法」；查表近似值（1.96／2.201）有專屬教學提示。
import { CHECK_TOL, numValue } from '../../rlab/rmini'
import type { Interp } from '../../rlab/rmini'
import type { RTask } from '../../rlab/tasks'
import { sp2 } from './data'

const get = (it: Interp, name: string) => numValue(it.env.get(name))
/** 判題容差：嚴格 1e-6；挖空／自由模式「近似小數」複檢時，RLab 會暫時把 CHECK_TOL 放寬到 5e-4。 */
const tolNow = () => Math.max(1e-6, CHECK_TOL.v)
const close = (a: number, b: number, tol = tolNow()) => Math.abs(a - b) < tol
const closeVec = (a: number[] | null, b: number[], tol = tolNow()) => !!a && a.length === b.length && a.every((x, i) => close(x, b[i], tol))
const fmt = (v: number, d = 3) => (Number.isInteger(v) ? String(v) : v.toFixed(d))

/** 查表常數：只用來辨認玩家手打的近似值或常見誤用，給專屬教學提示 */
const Z975 = 1.959963984540054
const Z95 = 1.6448536269514722
const T975_11 = 2.200985160091654
const T95_11 = 1.7958848187036696
const T975_12 = 2.1788128296634177

export const PAL3 = 'c("#6B2F2C", "#B87333", "#8A9095")'

// ----------------------------------------------------------------- R1：12 週入境底數
export function taskR1(): RTask {
  const S = sp2().travel_weeks.travelers_summary
  return {
    id: 'ch2_r1',
    goal: '核對每週旅客數：這座港口一週到底有多少商務客？',
    logTitle: 'R 實作 1｜12 週入境商務客：平均、標準差、分位數',
    brief: {
      title: '樣本摘要 ・ R 實作 1',
      lines: [
        'travel_weeks＝本市港口過去 12 週商務旅客人數（travelers）與紅隼名單長度（list_size）。',
        '先摸清資料：幾週、幾個欄位、最少與最多；再用平均和標準差，看簡報的「一週約 3,500 人」站不站得住。',
      ],
      note: '想先看看資料？切到上方「自由試跑」打 head(travel_weeks)、names(travel_weeks)、str(travel_weeks)；試跑不計分、不影響任務。',
    },
    template:
      '# 先摸清資料（幾列幾欄、最少最多），再看一週典型多少人、每週飄多遠\nsize_w <- ⟦f0⟧(travel_weeks)\nrng_w  <- range(travel_weeks$travelers)\navg_w <- ⟦f1⟧(travel_weeks$travelers)\nsd_w  <- ⟦f2⟧(travel_weeks$travelers)\nq_w   <- quantile(travel_weeks$travelers, c(0.05, 0.5, 0.95))\nsize_w; rng_w\nround(c("平均" = avg_w, "標準差" = sd_w), 2)\nq_w',
    blanks: [
      {
        id: 'f0',
        answer: 'dim',
        chips: [
          { v: 'dim', zh: '維度（列數與欄數）' },
          { v: 'nrow', zh: '列數（只有週數）' },
          { v: 'length', zh: '長度（資料框＝欄位數）' },
        ],
      },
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
          { v: 'sd', zh: '標準差（單位：人）' },
          { v: 'var', zh: '變異數（單位：人²）' },
          { v: 'range', zh: '全距（最小與最大）' },
        ],
      },
    ],
    freeStart:
      '# 目標：size_w ＝ 資料的列數與欄數；rng_w ＝ 旅客數最少與最多\n#       avg_w ＝ 每週平均入境人數；sd_w ＝ 每週人數的標準差；q_w ＝ 5% / 50% / 95% 分位數\n# 可用：travel_weeks（資料框）、travel_weeks$travelers（12 個數字）\n',
    concept: '先看資料多大、最少最多，再算平均與標準差。平均回答「典型的一週」；標準差回答「每週會離典型多遠」，和原始資料同單位（人）。',
    syntax: '第一格要同時回答列數和欄數；再來一格用平均函式、一格用標準差函式；var() 是標準差的平方，單位會變成「人²」。',
    check: (it) => {
      const z = get(it, 'size_w')
      const r = get(it, 'rng_w')
      const okZ = closeVec(z, [S.n, 3])
      if (z && !okZ) {
        if (z.length === 1 && close(z[0], S.n)) return 'size_w 只回答了列數（12 週）。這份資料有幾個欄位也要一起看，換成同時回答兩者的函式。'
        if (z.length === 1 && close(z[0], 3)) return 'size_w 算出 3：length() 對資料框回答的是「欄位數」，不是週數。要同時看列數與欄數。'
        return `size_w 算出 ${z.join(' / ')}，和資料對不上。試試回答「幾列幾欄」的函式。`
      }
      if (!z) return '請把資料的列數與欄數存進 size_w。'
      const tv = sp2().travel_weeks.rows.map((w) => w.travelers)
      if (!closeVec(r, [Math.min(...tv), Math.max(...tv)])) return '請把旅客數的最小與最大存進 rng_w（range 會一次回答兩個）。'
      const a = get(it, 'avg_w')
      const s = get(it, 'sd_w')
      const q = get(it, 'q_w')
      const okA = !!a && a.length === 1 && close(a[0], S.mean)
      const okS = !!s && s.length === 1 && close(s[0], S.sd)
      if (okA && okS && closeVec(q, [S.q05, S.q50, S.q95])) return true
      if (a && a.length === 1 && !okA) {
        if (close(a[0], S.mean * S.n)) return `avg_w 算出 ${fmt(a[0])}——這是 12 週加起來的總人數。問的是「一週」，要取平均。`
        if (close(a[0], 3640)) return 'avg_w 算出 3640，這是最忙的那一週。把最極端的一週當常態，名單會被高估。'
        return `avg_w 算出 ${fmt(a[0])}，和紀錄對不上——試試平均函式。`
      }
      if (s && !okS) {
        if (s.length === 2) return `sd_w 算出兩個數字（${s.map((v) => fmt(v, 0)).join(' 與 ')}）——range() 只回答最小和最大，看不出每週典型會飄多遠。換成標準差函式。`
        if (s.length === 1 && close(s[0], S.sd * S.sd, 1e-3)) return `sd_w 算出 ${fmt(s[0], 1)}——這是變異數，單位是「人²」。開根號（或直接用 sd()）才回到「人」。`
        return `sd_w 算出 ${s.map((v) => fmt(v)).join(' / ')}，和紀錄對不上——試試標準差函式。`
      }
      return '請把結果存進 avg_w（平均）、sd_w（標準差）與 q_w（分位數）。'
    },
    after:
      '# 12 週走勢：酒紅實線＝平均，灰色虛線＝5% 與 95% 分位數\nplot(travel_weeks$week, travel_weeks$travelers, type = "b", pch = 19, col = "#1D252D",\n     ylim = c(3300, 3700), main = "本市港口 12 週入境商務客", xlab = "週次", ylab = "商務旅客（人）")\nabline(h = avg_w, col = "#6B2F2C")\nabline(h = q_w[1], lty = 2, col = "#8A9095")\nabline(h = q_w[3], lty = 2, col = "#8A9095")',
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
      lines: ['紅隼宣稱：我們的人十個抓到九個多（0.93）；無辜旅客只有千分之二被誤標（0.002）。', '先算「期望名單」：一週約 3,500 名商務客裡，名單上會有幾個我們的人、幾個無辜旅客。'],
      note: '辨識準確率（敏感度）＝抓到我們的人的比例；誤報率＝誤抓無辜者的比例。兩個比例乘的「人群」不一樣。',
    },
    setup: '# 簡報附錄與 12 週資料：本市每週約 3,500 名商務客；我們在外勤的人 7 位\nn_week <- 3500\nours   <- 7',
    template:
      '# 期望名單＝被抓到的我們的人＋被誤標的無辜旅客\ntp <- ours * ⟦sens⟧\nfp <- (n_week - ours) * ⟦fpr⟧\nlist_len <- tp + fp\nppv <- tp / list_len\nround(c("我們的人" = tp, "無辜旅客" = fp, "名單長度" = list_len, "佔比" = ppv), 4)',
    blanks: [
      {
        id: 'sens',
        answer: '0.93',
        chips: [
          { v: '0.93', zh: '辨識準確率：我們的人被抓到的比例' },
          { v: '0.002', zh: '誤報率：無辜旅客被誤標的比例' },
        ],
      },
      {
        id: 'fpr',
        answer: '0.002',
        chips: [
          { v: '0.002', zh: '誤報率：無辜旅客被誤標的比例' },
          { v: '0.93', zh: '辨識準確率：我們的人被抓到的比例' },
        ],
      },
    ],
    freeStart: '# 目標：tp ＝ 名單上期望有幾個我們的人；fp ＝ 期望有幾個無辜旅客\n#       list_len ＝ 名單長度；ppv ＝ 名單上我們的人佔幾成\n# 可用：n_week（3500）、ours（7）；紅隼宣稱敏感度 0.93、誤報率 0.002\n',
    concept: '名單上的人來自兩群：我們的人（7 位）×辨識準確率，加上無辜旅客（3,493 位）×誤報率。基數差了五百倍，千分之二也會長出七個人。',
    syntax: '辨識準確率乘「我們的人」，誤報率乘「其餘旅客」。',
    check: (it) => {
      const tp = get(it, 'tp')
      const fp = get(it, 'fp')
      const ppv = get(it, 'ppv')
      const len = get(it, 'list_len')
      if (tp && fp && ppv && len && close(tp[0], B.tp) && close(fp[0], B.fp) && close(len[0], B.list_len) && close(ppv[0], B.ppv)) return true
      if (fp && fp.length === 1 && fp[0] > 1000)
        return `fp 算出 ${Math.round(fp[0]).toLocaleString('en-US')} 人——一週的名單比電話簿還厚。0.93 是「抓到我們的人」的比例，不能拿去乘 3,493 名無辜旅客。`
      if (tp && tp.length === 1 && close(tp[0], 7 * 0.002)) return 'tp 只有 0.014 人：敏感度和誤報率放反了。我們的人該乘 0.93。'
      if (fp && fp.length === 1 && close(fp[0], 3500 * 0.002, 1e-6))
        return 'fp 算出 7——把我們的 7 個人也算進「無辜旅客」了。會被誤標的只有其餘 3,493 人：n_week − ours。'
      return '請算出 tp、fp、list_len 與 ppv。'
    },
    probe: (it) => {
      const fp = get(it, 'fp')
      const len = get(it, 'list_len')
      if (fp && fp.length === 1 && fp[0] > 1000) onTrap(fp[0], len?.[0] ?? fp[0])
    },
    after:
      '# 名單組成：酒紅＝我們的人，銅色＝被誤標的無辜旅客\ncomp <- c("我們的人" = tp, "無辜旅客" = fp)\nbarplot(comp, ylim = c(0, 8), col = c("#6B2F2C", "#B87333"), ylab = "期望人數",\n        main = sprintf("每週名單 %.1f 人，我們的人佔 %.0f%%", list_len, 100 * ppv))',
  }
}

// ----------------------------------------------------------------- R3：名單長期平均的 95% t 信賴區間（編輯區 6 行）
export function taskR3(): RTask {
  const L = sp2().travel_weeks.list_size_summary
  const ciWith = (t: number) => [L.mean - t * L.se, L.mean + t * L.se]
  return {
    id: 'ch2_r3',
    goal: '12 週只是樣本：紅隼名單的長期平均，落在哪個範圍？',
    logTitle: 'R 實作 3｜名單長期平均的 95% 信賴區間（Student t）',
    brief: {
      title: '信賴區間 ・ R 實作 3',
      lines: ['x＝紅隼過去 12 週實際交出的名單長度（平均 13.5 人）。只有 12 週，平均本身也會晃。', '算出「長期平均」的 95% 信賴區間，再用 t.test() 驗算一次。'],
      note: '樣本少（12 週）、母體標準差未知 → 用 Student t；臨界值要看自由度 n − 1。',
    },
    setup: '# 紅隼過去 12 週實際交出的名單長度\nx <- travel_weeks$list_size',
    template:
      '# 標準誤＝樣本標準差 ÷ √樣本數；t 臨界值看自由度 n − 1\nse <- ⟦sd_fn⟧(x) / sqrt(length(x))\ntc <- ⟦qt_fn⟧(0.975, df = length(x) - 1)\nci_list <- mean(x) + c(-1, 1) * tc * se\nround(ci_list, 3)\nt.test(x)$conf.int',
    blanks: [
      {
        id: 'sd_fn',
        answer: 'sd',
        chips: [
          { v: 'sd', zh: '標準差（單位：人）' },
          { v: 'var', zh: '變異數（單位：人²）' },
          { v: 'mean', zh: '平均（典型的一週）' },
        ],
      },
      {
        id: 'qt_fn',
        answer: 'qt',
        chips: [
          { v: 'qt', zh: 't 分布的分位數（要給自由度 df）' },
          { v: 'qnorm', zh: '標準常態的分位數' },
        ],
      },
    ],
    freeStart: '# 目標：se ＝ 標準誤；tc ＝ 自由度 n−1 的 t 臨界值（97.5% 分位）；ci_list ＝ 平均 ± tc × se\n# 可用：x（12 週名單長度）\n',
    concept: '信賴區間＝樣本平均 ± 臨界值 × 標準誤。12 週的樣本很小，t 分布比常態分布寬一點，區間也就誠實地寬一點。',
    syntax: '第一格用標準差函式；第二格用 t 分布的分位數函式（帶 df）。',
    approxNote: '# 近似值也算對！查表的 2.201 只是近似，在 R 裡直接寫 qt(0.975, df = 11) 更準確——已改用精確值重算：',
    explainError: (err) => {
      if (/unused argument \(df/.test(err)) return 'qnorm() 不吃 df：常態分布沒有自由度。小樣本、母體標準差未知時，要用 Student t 的 qt()。'
      return null
    },
    check: (it) => {
      const ci = get(it, 'ci_list')
      const se = get(it, 'se')
      const tc = get(it, 'tc')
      const okCi = closeVec(ci, [L.ci95_lo, L.ci95_hi])
      if (okCi) return true
      if (se && se.length === 1 && close(se[0], (L.sd * L.sd) / Math.sqrt(L.n), 1e-6)) return 'se 用了變異數：標準誤是「標準差」÷ √n，單位要跟名單長度一樣是「人」。'
      if (tc && tc.length === 1) {
        const t = tc[0]
        if (close(t, Z975, 1e-4)) return 'tc ≈ 1.96 是常態分布的臨界值。只有 12 週的樣本要用 t 分布（df = 11），臨界值約 2.20。'
        if (close(t, T95_11, 1e-4)) return 'tc ≈ 1.80 是 qt(0.95, 11)：那是單尾 95%。雙尾 95% 兩邊各留 2.5%，要取 0.975。'
        if (close(t, T975_12, 1e-4)) return 'tc ≈ 2.18 用了 df = 12。自由度是樣本數減一：12 週 → df = 11。'
        if (!close(t, T975_11, 1e-9) && Math.abs(t - T975_11) < 0.002) return `tc ＝ ${t}：2.201 是查表近似值。在 R 裡直接寫 qt(0.975, df = 11) 更準確。`
      }
      if (ci && ci.length === 2 && closeVec(ci, ciWith(Z975), 1e-6)) return 'ci_list 用了 1.96：那是常態分布。12 週的小樣本要用 qt(0.975, df = 11)。'
      if (ci && !okCi) return `ci_list 算出 [${ci.map((v) => v.toFixed(3)).join(', ')}]，和 t.test() 不一致——檢查標準誤與臨界值。`
      return '請算出 se、tc 與 ci_list。'
    },
    after:
      '# 12 週名單：酒紅實線＝平均，酒紅虛線＝長期平均的 95% 信賴區間；灰點＝各週實際值\nplot(travel_weeks$week, x, type = "b", pch = 19, col = "#8A9095", ylim = c(8, 18),\n     main = "12 週名單：長期平均 95% 信賴區間（虛線）與各週實際值", xlab = "週次", ylab = "名單長度（人）")\nabline(h = mean(x), col = "#6B2F2C")\nabline(h = ci_list[1], lty = 2, col = "#6B2F2C")\nabline(h = ci_list[2], lty = 2, col = "#6B2F2C")\n# 對照：t.test() 驗算的同一組 95% 信賴區間\nround(ci_list, 3)',
  }
}

/** 結束試算後：四組「如果」的名單佔比（向量運算＋長條圖；寫入 sp2_session.R） */
export const PPV_SIM_PLOT =
  '# 四組「如果」：簡報宣稱／我們的人 20 位／誤報率 1%／敏感度 80%\nours_s <- c(7, 20, 7, 7)\nfpr_s  <- c(0.002, 0.002, 0.01, 0.002)\nsens_s <- c(0.93, 0.93, 0.93, 0.80)\nppv_sim <- ours_s * sens_s / (ours_s * sens_s + (n_week - ours_s) * fpr_s)\nnames(ppv_sim) <- c("宣稱", "我們20人", "誤報1%", "敏感80%")\nround(ppv_sim, 4)\nbarplot(ppv_sim, ylim = c(0, 1), col = c("#6B2F2C", "#3E6B53", "#B87333", "#8A9095"),\n        main = "四組「如果」：我們的人佔幾成", ylab = "名單佔比")'

/** 玩家自己拉過的滑桿情境（結束試算時寫入 sp2_session.R） */
export function playerScenarioR(ours: number, sens: number, fpr: number): string {
  return [
    '# 妳在網格上親手拉的情境（我們的人／敏感度／誤報率）',
    `ours_try <- ${ours}`,
    `sens_try <- ${Number(sens.toFixed(4))}`,
    `fpr_try  <- ${Number(fpr.toFixed(5))}`,
    'len_try  <- ours_try * sens_try + (n_week - ours_try) * fpr_try',
    'ppv_try  <- ours_try * sens_try / len_try',
    'round(c("名單長度" = len_try, "我們的人佔比" = ppv_try), 4)',
  ].join('\n')
}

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
      note: '想先數數看？切到上方「自由試跑」打 head(oscar_log) 或 table(oscar_log$read_type, oscar_log$verified)。',
    },
    setup: '# 藍色筆記本：奧斯卡四年 40 次判讀\nn_reads <- nrow(oscar_log)',
    template:
      '# 依判讀類型分組，算「說了之後被證實」的比例\nhit_rate <- ⟦grp⟧(oscar_log$verified, oscar_log$read_type, ⟦fn⟧)\nhit_odds <- hit_rate / (1 - hit_rate)\nround(hit_rate, 4)\nround(hit_odds, 2)',
    blanks: [
      {
        id: 'grp',
        answer: 'tapply',
        chips: [
          { v: 'tapply', zh: '分組套用（每類各算一次）' },
          { v: 'table', zh: '列聯表（數次數）' },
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
    after: `# 三類判讀：說了之後被證實的比例\nbarplot(hit_rate, ylim = c(0, 1), col = ${PAL3}, ylab = "被證實的比例",\n        main = "奧斯卡的判讀：說了之後被證實的比例")`,
  }
}

// ----------------------------------------------------------------- R5：核對頁 2×2 → 真實概似比（考分母：全部真的有事 vs 他說過幾次）
export function taskR5(): RTask {
  const C = sp2().calibration
  const lr = C.map((c) => c.lr_pos)
  const tprOk = C.map((c) => c.said_true / c.n_true)
  return {
    id: 'ch2_r5',
    goal: '核對頁：奧斯卡的每一類判讀，真的值多少倍？',
    logTitle: 'R 實作 5｜核對頁 2×2：真實倍率（概似比）',
    brief: {
      title: '概似比 ・ R 實作 5',
      lines: ['命中率 5:1 混進了「那一桌本來就有多少騙子」。核對頁把真的有事、其實沒事的人都記下來了。', '倍率＝真的有事時他說中的比例 ÷ 其實沒事時他也這麼說的比例。'],
      note: '統計學名：tpr＝真陽性率、fpr＝偽陽性率、lr＝陽性概似比（LR+）。',
    },
    template:
      '# 真的有事的人裡，他說中幾成？其實沒事的人裡，他也這麼說幾成？\ntpr <- check_page$said_true / ⟦den⟧\nfpr <- check_page$said_false / check_page$n_false\nlr  <- ⟦ratio⟧\nnames(lr) <- check_page$read_type\nround(lr, 2)',
    blanks: [
      {
        id: 'den',
        answer: 'check_page$n_true',
        chips: [
          { v: 'check_page$n_true', zh: '真的有事的總人數（含他沒說的）' },
          { v: '(check_page$said_true + check_page$said_false)', zh: '他這麼說過的總次數' },
        ],
      },
      {
        id: 'ratio',
        answer: 'tpr / fpr',
        chips: [
          { v: 'tpr / fpr', zh: '說中率 ÷ 誤判率' },
          { v: 'fpr / tpr', zh: '誤判率 ÷ 說中率' },
          { v: 'hit_odds', zh: '沿用筆記本勝算' },
        ],
      },
    ],
    freeStart: '# 目標：tpr、fpr 由核對頁算出；lr ＝ 三類判讀的真實倍率（依 說謊／緊張／直覺）\n# 可用：check_page（said_true、n_true、said_false、n_false）\n',
    concept: '真實倍率只看「他的話」本身：有事時說中的機率 ÷ 沒事時誤判的機率。分母是「真的有事的全部人」，不是「他說過幾次」——後者又把那一桌有多少騙子混了回來。',
    syntax: '第一格是真的有事的總人數；第二格是說中率 ÷ 誤判率。',
    check: (it) => {
      const v = get(it, 'lr')
      const tpr = get(it, 'tpr')
      if (closeVec(v, lr)) return true
      if (tpr && closeVec(tpr, C.map((c) => c.hit_rate)))
        return 'tpr 算出 0.83 / 0.58 / 0.50——這是「他說了之後被證實」的命中率，分母是他說過幾次，又把那一桌有多少騙子混回來了。分母要用真的有事的全部人數 n_true。'
      if (tpr && !closeVec(tpr, tprOk)) return `tpr 算出 ${tpr.map((x) => fmt(x, 2)).join(' / ')}——檢查分母：要除以真的有事的全部人數 n_true。`
      if (v && closeVec(v, lr.map((x) => 1 / x))) return `lr 算出 ${v.map((x) => fmt(x, 2)).join(' / ')}——分子分母顛倒了。倍率大於 1 才代表「他說出口，嫌疑變大」。`
      if (v && closeVec(v, C.map((c) => c.hit_odds))) return 'lr 還是 5 / 1.4 / 1：筆記本的勝算混進了事前比例（那一桌本來就有多少人在說謊）。用核對頁的 tpr ÷ fpr。'
      return '請把三類真實倍率存進 lr。'
    },
    after:
      `# 恆等式：筆記本勝算 ＝ 事前勝算 × 真實倍率\nprior_odds <- check_page$n_true / check_page$n_false\nround(rbind("事前勝算" = prior_odds, "真實倍率" = lr, "相乘" = prior_odds * lr, "筆記本勝算" = hit_odds), 3)\nbarplot(rbind("筆記本勝算" = hit_odds, "真實倍率" = lr), beside = TRUE, ylim = c(0, 6), ylab = "倍數",\n        col = c("#8A9095", "#6B2F2C"), legend.text = TRUE, main = "筆記本勝算 vs 真實倍率")`,
  }
}

// ----------------------------------------------------------------- R6：對數法 95% CI＋事前 30% 的後驗區間＋森林圖
export function taskR6(): RTask {
  const C = sp2().calibration
  const L = C[0]
  const pc = [L.p030_ci_lo, L.p030_point, L.p030_ci_hi]
  const odds = pc.map((p) => p / (1 - p))
  return {
    id: 'ch2_r6',
    goal: '每張判讀卡的倍率，誤差有多大？',
    logTitle: 'R 實作 6｜判讀倍率的 95% 信賴區間與森林圖',
    brief: {
      title: '對數概似比區間 ・ R 實作 6',
      lines: ['核對頁每類只有二、三十筆，倍率 4.0 本身也會晃。', '在對數尺度上算 95% 區間，再換算成「事前三成」時的嫌疑範圍。'],
      note: 'Katz 對數法：se_log ＝ √(1/a − 1/n1 + 1/b − 1/n0)；log(lr) ± z × se_log，再 exp 還原；z＝標準常態 97.5% 分位數。',
    },
    setup:
      '# 核對頁四個格子：a＝有事時他說了、n1＝有事的總數、b＝沒事時他也說了、n0＝沒事的總數\na  <- check_page$said_true\nn1 <- check_page$n_true\nb  <- check_page$said_false\nn0 <- check_page$n_false\n# log(倍率) 的標準誤（Katz 對數法）\nse_log <- sqrt(1/a - 1/n1 + 1/b - 1/n0)',
    template:
      'z <- ⟦z_expr⟧\nci_lo <- exp(log(lr) - z * se_log)\nci_hi <- exp(log(lr) + z * se_log)\nround(cbind(lr, ci_lo, ci_hi), 3)\n# 事前三成：先換成勝算乘倍率，再換回機率（下限、點估計、上限）\npost_odds <- 0.3 / 0.7 * c(ci_lo[1], lr[1], ci_hi[1])\npost_ci <- ⟦to_p⟧\nnames(post_ci) <- c("下限", "點估計", "上限")\nround(post_ci, 4)',
    blanks: [
      {
        id: 'z_expr',
        answer: 'qnorm(0.975)',
        chips: [
          { v: 'qnorm(0.975)', zh: '標準常態 97.5% 分位數' },
          { v: 'qnorm(0.95)', zh: '標準常態 95% 分位數' },
        ],
      },
      {
        id: 'to_p',
        answer: 'post_odds / (1 + post_odds)',
        chips: [
          { v: 'post_odds / (1 + post_odds)', zh: '勝算換回機率' },
          { v: 'post_odds', zh: '直接沿用勝算' },
          { v: '0.3 * c(ci_lo[1], lr[1], ci_hi[1])', zh: '事前三成直接乘倍率' },
        ],
      },
    ],
    freeStart:
      '# 目標：z（雙尾 95%）、ci_lo / ci_hi ＝ 三類倍率的 95% 區間；post_ci ＝ 事前 30% 時「說謊」判讀後的機率（下限、點估計、上限）\n# 可用：lr、se_log（已算好）；log(lr) ± z × se_log 再 exp 還原；勝算 o 換回機率是 o / (1 + o)\n',
    concept: '倍率是比值，左右不對稱。先取 log 變成加減，算完區間再 exp 回來：區間跨過 1，就代表「這句話可能根本沒資訊」。倍率乘的是勝算，不是機率。',
    syntax: '第一格：雙尾 95% 兩邊各留 2.5%，取 97.5% 分位數。第二格：勝算 o 換回機率＝o / (1 + o)。',
    approxNote: '# 近似值也算對！查表的 1.96 只是近似，在 R 裡直接寫 qnorm(0.975) 更準確——已改用精確值重算：',
    check: (it) => {
      const lo = get(it, 'ci_lo')
      const hi = get(it, 'ci_hi')
      const post = get(it, 'post_ci')
      const okLo = closeVec(lo, C.map((c) => c.ci95_lo))
      const okHi = closeVec(hi, C.map((c) => c.ci95_hi))
      if (okLo && okHi && closeVec(post, pc)) return true
      const z = get(it, 'z')
      if (z && z.length === 1) {
        if (close(z[0], Z95, 1e-4)) return 'z ≈ 1.645 是單尾 95%：兩邊各漏掉 5%，區間只剩 90% 的把握。雙尾 95% 要取 qnorm(0.975)。'
        if (!close(z[0], Z975, 1e-9) && Math.abs(z[0] - Z975) < 0.002) return `z ＝ ${z[0]}：1.96 只是查表近似值，在 R 裡直接寫 qnorm(0.975) 更準確。`
      }
      if (lo && !okLo) return `ci_lo 算出 ${lo.map((v) => fmt(v, 3)).join(' / ')}，和核對頁對不上——檢查 z 與 exp 還原那一步。`
      if (post && post.length === 3) {
        if (closeVec(post, odds, 1e-6)) return 'post_ci 出現 1.71——那還是「勝算」。勝算 o 要換回機率：o / (1 + o)。'
        if (post.some((p) => p > 1)) return `post_ci 算出 ${post.map((p) => fmt(p, 3)).join(' / ')}——機率不會超過 1。倍率乘的是勝算（0.3 / 0.7），乘完再換回機率。`
      }
      return '請算出 ci_lo、ci_hi 與 post_ci。'
    },
    after:
      '# 搭檔判讀卡：三類倍率與 95% 信賴區間（對數橫軸；虛線 1＝沒有資訊）\nplot(lr, 3:1, type = "n", xlim = c(0.25, 15), ylim = c(0.5, 3.5), log = "x", yaxt = "n",\n     main = "搭檔判讀卡：倍率與 95% 信賴區間", xlab = "倍率（對數尺度）", ylab = "")\nabline(v = 1, lty = 2, col = "#6B2F2C")\nsegments(ci_lo, 3:1, ci_hi, 3:1, col = "#1D252D", lwd = 2)\npoints(lr, 3:1, pch = 19, col = "#6B2F2C")\naxis(2, at = 3:1, labels = check_page$read_type, las = 1)\ntext(ci_hi, 3:1, labels = sprintf("%.1f", lr), pos = 4)',
  }
}

/** 檢核用：R2 放反時名單長度（電話簿） */
export const trapListLen = () => sp2().grid_scenarios.trap_swapped.list_len
