// CH4 六階 Base R 任務（R1–R6）：每格 2–3 個帶白話副標的積木（副標只描述、不評價）。
// R1 三的法則與所需樣本數、R2 夜車常態後驗預測、R3 基率 PPV 與期望成本、R4 斷訊貝氏診斷、R5 對數常態開橋機率、R6 驗證表斷崖。
// 檢核值與 sp4_model.py／verify_sp4.R 同一套公式。
import { CHECK_TOL, Interp, numValue } from '../../rlab/rmini'
import type { RVal } from '../../rlab/rmini'
import type { RTask } from '../../rlab/tasks'
import { clock22 } from './core'
import { capturedScores, kestrelCapR, rNum, rVec, sp4, telR } from './data'

const get = (it: Interp, name: string) => numValue(it.env.get(name))
const tolNow = () => Math.max(1e-6, CHECK_TOL.v)
const close = (a: number, b: number, tol = tolNow()) => Math.abs(a - b) < tol
const one = (v: number[] | null) => (v && v.length === 1 ? v[0] : null)
const fmt = (v: number, d = 4) => (Number.isInteger(v) ? String(v) : v.toFixed(d))

// ----------------------------------------------------------------- R1：零誤報有多可靠
// 第二輪（製作人 12/18，CH4_spec 場二頁尾）：先用三個誤報率試算「300 個人都沒被誤報」有多常發生，
// 再把 1 到 2000 人一整排算出來，用 which() 挑出第一個夠的人數。答案 54.8%、22.2%、4.9%，上限 0.994%，1,497 人。
export const R1_TEMPLATE =
  '# 如果真正的誤報率是下面三種，300 個人剛好都沒被誤報的機會各是多少？\np_try <- c(0.002, 0.005, 0.01)\n(1 - p_try)^⟦n⟧\n\n# 誤報率最高到多少，300 個人都沒被誤報的機會還有 5%？\np_upper <- 1 - alpha^(1 / n_neg)\n\n# 要驗幾個人，才能把這個上限壓到 0.2%？把 1 到 2000 人一整排算出來\nn_grid <- 1:2000\nenough <- (1 - claim)^n_grid <= ⟦al⟧\nn_need <- ⟦fn⟧(enough)[1]'
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`
export function taskR1(): RTask {
  const t = sp4()
  const r = t.r1
  return {
    id: 'ch4_r1',
    goal: '300 個一般旅客都沒被誤報，誤報率最高可能到多少？要驗幾個人才夠？',
    logTitle: 'R 實作 1｜效能預覽的小字：零誤報有多可靠',
    brief: {
      title: '零誤報有多可靠 ・ R 實作 1',
      lines: ['投影片最下面那行小字：300 位一般旅客，0 個誤報。簡報說誤報率不到 0.2%。'],
      note: '想先看資料？切到「自由試跑」打 n_neg、claim；試跑不計分。',
    },
    setup: '# 投影片最下面那行小字：300 位一般旅客，0 個誤報；簡報說誤報率不到 0.2%\nn_neg <- 300\nclaim <- 0.002\nalpha <- 0.05',
    template: R1_TEMPLATE,
    blanks: [
      {
        id: 'n',
        answer: 'n_neg',
        chips: [
          { v: 'n_neg', zh: '一般旅客的人數' },
          { v: '600', zh: '驗證名單全部的人數' },
          { v: 'claim', zh: '簡報說的誤報率' },
        ],
      },
      {
        id: 'al',
        answer: 'alpha',
        chips: [
          { v: 'alpha', zh: '5%' },
          { v: 'claim', zh: '簡報說的誤報率' },
          { v: 'p_upper', zh: '剛算出的上限' },
        ],
      },
      {
        id: 'fn',
        answer: 'which',
        chips: [
          { v: 'which', zh: '哪幾個位置夠了' },
          { v: 'sum', zh: '一共有幾個夠了' },
          { v: 'max', zh: '最大的那一個' },
        ],
      },
    ],
    freeStart: '# 目標：p_upper ＝ 300 個人都沒被誤報時，誤報率最高可能到多少；n_need ＝ 要驗幾個人才能把上限壓到 claim\n# 可用：n_neg、claim、alpha\n',
    concept: '300 個人都沒被誤報，不代表誤報率是零。就算真正的誤報率是 1%，300 個人剛好都沒事的機會也還有 5% 左右。',
    syntax: '`1:2000` 是 1 到 2000 的一整排數字，算式會一次算完整排。`which()` 回答「哪幾個位置是 TRUE」，後面加 `[1]` 取第一個。',
    check: (it, code) => {
      const src = (code ?? '').replace(/\s+/g, '')
      if (/\(1-p_try\)\^600/.test(src)) return '600 是驗證名單全部的人數，裡面有 300 個是情報員。誤報只會發生在一般旅客身上，次方要放一般旅客的人數。'
      if (/\(1-p_try\)\^claim/.test(src)) return '次方要放的是人數：有幾個人都沒被誤報，就乘幾次（1 − 誤報率）。'
      const u = one(get(it, 'p_upper'))
      if (u === null) return '請把上限存進 p_upper。'
      if (!close(u, r.p_upper)) return `p_upper 算出 ${fmt(u, 6)}，跟小字對不上。上限是 1 − alpha^(1 / 一般旅客的人數)。`
      const nv = get(it, 'n_need')
      const n = one(nv)
      if (n === null || Number.isNaN(n)) return 'n_need 是 NA：1 到 2000 人裡一個夠的都沒有。比的對象要是 5%（alpha）：誤報率真的只有 0.2% 時，n 個人都沒被誤報的機會掉到 5% 以下，才算驗夠了。'
      if (n === r.n_need_which) return true
      if (n === 2000 - r.n_need_which + 1) return `n_need 是 ${n}：那是 1 到 2000 人裡一共有幾個夠，不是第一個夠的人數。要的是位置。`
      if (n === 1) return 'n_need 是 1：max 只回答最大的那個值（TRUE），不回答它在第幾個位置。'
      return `n_need 算出 ${n}，跟上限對不上。要的是第一個夠的人數。`
    },
    resultCard: (it) => {
      const u = one(get(it, 'p_upper'))
      const n = one(get(it, 'n_need'))
      if (u === null) return null
      return {
        title: '零誤報有多可靠',
        cells: [
          // 自由模式沒算這三個機率就不列
          ...(get(it, 'p_try') ? [{ label: '誤報率 0.2%、0.5%、1%：300 人都沒被誤報', value: [r.try_002, r.try_005, r.try_010].map((v) => pct(v)).join('、') }] : []),
          { label: '誤報率的上限', value: pct(u, 3) },
          { label: '要驗幾個人', value: n === null || Number.isNaN(n) ? 'NA' : n.toLocaleString('en-US') },
        ],
      }
    },
    after:
      'n_grid <- 1:2000\nplot(n_grid, (1 - claim)^n_grid * 100, type = "l", col = "#3E6B53", main = "誤報率真的是 0.2% 時，n 個人都沒被誤報的機會", xlab = "驗了幾個一般旅客", ylab = "機會（%）")\nabline(h = alpha * 100, lty = 2, col = "#6B2F2C")\nabline(v = n_neg, lty = 3, col = "#B87333")\nabline(v = n_need, lty = 3, col = "#6B2F2C")',
  }
}

// ----------------------------------------------------------------- R2：倫德站，照今晚這三段
// 第二輪（製作人 12/18 選甲，CH4_spec 場二頁尾）：pnorm 算散會前趕到的機率，qnorm 算他最早可能幾點到登船口。
// 時間都寫成 21:00 之後幾分鐘。答案 60%、大約 21:50；照過去的紀錄是 30% 和 21:55（直接顯示在時刻條上）。
export const R2_TEMPLATE =
  '# 他在 22:05 散會前走進圖書室的機率\np_before <- ⟦cdf⟧(65, mean = lib, sd = sd_all)\n\n# 他最早可能幾點到登船口？取「只有 5% 的機會比它更早」的那個時間\nearliest <- ⟦inv⟧(⟦q⟧, mean = gang, sd = sd_all)'
export const hhmm21 = (m: number) => {
  const r = Math.round(m)
  return `${21 + Math.floor(r / 60)}:${String(((r % 60) + 60) % 60).padStart(2, '0')}`
}
export function taskR2(): RTask {
  const t = sp4()
  const r = t.r2
  return {
    id: 'ch4_r2',
    goal: '照今晚這三段，阿爾托博士在散會前趕到的機會有多大？他最早可能幾點到登船口？',
    logTitle: 'R 實作 2｜倫德站：照今晚這三段重估',
    brief: {
      title: '照今晚這三段 ・ R 實作 2',
      lines: ['時間都寫成「21:00 之後幾分鐘」，22:05 散會就是 65。三段追回的平均已經算好了。'],
      note: '想先看資料？切到「自由試跑」打 back、lib、gang；試跑不計分。',
    },
    setup:
      '# 三段各追回幾分鐘，平均下來一段追回 8.7 分鐘\nback <- c(5, 11, 10)\n# 表定 21:30 到中央車站，倫德站時還晚 26 分鐘，下一段照平均再追回一些\narrive <- 30 + 26 - mean(back)\ngang <- arrive + 13    # 坐計程車到登船口\nlib <- arrive + 16     # 走進圖書室\n# 這一段會快會慢、三段的平均不一定準、計程車也會快會慢，合起來前後大約差 6.5 分鐘\nsd_all <- sqrt(5^2 + 5^2 / 3 + 3^2)',
    template: R2_TEMPLATE,
    blanks: [
      {
        id: 'cdf',
        answer: 'pnorm',
        chips: [
          { v: 'pnorm', zh: '給時間，問機率' },
          { v: 'qnorm', zh: '給機率，問時間' },
          { v: 'dnorm', zh: '曲線在那一點的高度' },
        ],
      },
      {
        id: 'inv',
        answer: 'qnorm',
        chips: [
          { v: 'qnorm', zh: '給機率，問時間' },
          { v: 'pnorm', zh: '給時間，問機率' },
          { v: 'mean', zh: '平均' },
        ],
      },
      {
        id: 'q',
        answer: '0.05',
        chips: [
          { v: '0.05', zh: '' },
          { v: '0.95', zh: '' },
          { v: '0.5', zh: '' },
        ],
      },
    ],
    freeStart: '# 目標：p_before ＝ 22:05（65）散會前走進圖書室的機率；earliest ＝ 只有 5% 的機會比它更早到登船口的時間\n# 可用：back、arrive、gang、lib、sd_all（時間都是 21:00 之後幾分鐘）\n',
    concept: '同一個分布可以問兩個方向。給一個時間，問「比它早到的機率」用 `pnorm`。給一個機率，問「對應到幾點」用 `qnorm`。',
    syntax: '`pnorm(時間, mean = , sd = )` 回答機率。`qnorm(機率, mean = , sd = )` 回答時間。',
    check: (it) => {
      const p = one(get(it, 'p_before'))
      const e = one(get(it, 'earliest'))
      if (p === null) return '請把機率存進 p_before。'
      if (Number.isNaN(p)) return 'p_before 算不出來（NaN）：qnorm 要的是一個機率，65 是時間。給時間、問機率要用 pnorm。'
      if (!close(p, r.p_before)) {
        if (p > 0 && p < 0.2) return `p_before 是 ${fmt(p)}：那是曲線在 22:05 那一點的高度，不是機率。要的是比 22:05 早的機會。`
        return `p_before 算出 ${fmt(p)}，跟今晚這三段對不上。用 lib 和 sd_all，問比 65 早的機率。`
      }
      if (e === null) return '請把最早的時間存進 earliest。'
      if (close(e, r.earliest)) return true
      if (e >= 0 && e <= 1) return `earliest 是 ${fmt(e)}：這是一個機率，不是時間。給機率、問幾點要用 qnorm。`
      if (close(e, r.gang)) return `earliest 算出 ${fmt(e, 1)}，就是平均（${hhmm21(e)}）：一半的機會比它早。最早的時間要取只有 5% 的機會更早的那一點。`
      if (e > r.gang) return `earliest 算出 ${fmt(e, 1)}，大約 ${hhmm21(e)}：那是只有 5% 的機會比它更晚的時間。我們要的是最早，取 5% 那一端。`
      return `earliest 算出 ${fmt(e, 1)}，跟今晚這三段對不上。用 gang 和 sd_all，取只有 5% 的機會比它更早的時間。`
    },
    resultCard: (it) => {
      const p = one(get(it, 'p_before'))
      const e = one(get(it, 'earliest'))
      if (p === null) return null
      return {
        title: '照今晚這三段',
        cells: [
          { label: '散會前趕到的機會', value: Number.isNaN(p) ? 'NaN' : pct(p, 0) },
          { label: '最早到登船口', value: e === null || Number.isNaN(e) || e < 1 ? '—' : `大約 ${hhmm21(e)}` },
        ],
        note: `照過去的紀錄算是 ${pct(r.old_p_before, 0)} 和 ${hhmm21(r.old_earliest)}，時刻條上會一起列出來。`,
      }
    },
    after:
      'xs <- seq(40, 90, by = 0.5)\nplot(xs, dnorm(xs, gang, sd_all), type = "l", col = "#6B2F2C", main = "他幾點到登船口（21:00 之後幾分鐘）", xlab = "21:00 之後幾分鐘", ylab = "密度")\nlines(xs, dnorm(xs, 30 + 26 - 4 + 13, sqrt(5^2 + 3^2)), col = "#3E6B53")\nabline(v = earliest, lty = 3, col = "#6B2F2C")\nabline(v = 65, lty = 2, col = "#B87333")\nlegend("topright", legend = c("照今晚這三段", "照過去的紀錄", "22:05 散會"), col = c("#6B2F2C", "#3E6B53", "#B87333"), lty = c(1, 1, 2))',
  }
}

// ----------------------------------------------------------------- R3：兩個門檻一年差多少錢（第二輪場三：結構不動，只把字改成一般的說法）
export function taskR3(): RTask {
  const t = sp4()
  const r = t.r3
  const ins = t.insurance
  return {
    id: 'ch4_r3',
    goal: '照夫人協會的數字，門檻 0.5 和 0.8 一年差多少錢？最壞的情況下，被點名的船東有幾成真的有問題？',
    logTitle: 'R 實作 3｜兩個門檻一年差多少錢',
    brief: {
      title: '兩個門檻的一年成本 ・ R 實作 3',
      lines: [
        'N＝一年審的船東數、pi＝有問題的比例；c_fn＝漏掉一個要賠的錢、c_fp＝錯擋一個少收的保費（單位：萬）。',
        'p_upper＝R1 算出的誤報率上限。sens05、sens08＝兩個門檻各抓到幾成的情報員。',
      ],
      note: '想先看資料？切到「自由試跑」打 N * pi、c_fn / c_fp；試跑不計分。',
    },
    setup: `# 范德堡夫人的協會：一年審 N 個船東、有問題的比例 pi；漏掉一個賠 120 萬、錯擋一個少收 1.5 萬（單位：萬）\nN <- ${ins.N}\npi <- ${rNum(ins.pi)}\nsens05 <- ${rNum(ins.sens05)}\nsens08 <- ${rNum(ins.sens08)}\nc_fn <- ${rNum(ins.c_fn)}\nc_fp <- ${rNum(ins.c_fp)}\np_upper <- 1 - alpha^(1 / n_neg)`,
    template:
      'pos <- N * pi\nneg <- N - pos\ntp_05 <- pos * sens05\nfn_05 <- pos - tp_05\nfn_08 <- pos - pos * sens08\n# 0.8 門檻比 0.5 多放走的人，乘上漏掉一個要賠的錢\ndiff_fn <- (fn_08 - fn_05) * ⟦loss⟧\n# 最壞的情況：0.5 門檻的誤報率高到 95% 上限，錯擋的人少收的保費\nmax_fp <- neg * ⟦up⟧ * c_fp\n# 最壞的情況下，0.5 門檻點名的船東裡真的有問題的比例\nppv_worst <- tp_05 / (tp_05 + ⟦fpw⟧)\nround(c(diff_fn = diff_fn, max_fp = max_fp, ppv_worst = ppv_worst), 4)',
    blanks: [
      {
        id: 'loss',
        answer: 'c_fn',
        chips: [
          { v: 'c_fn', zh: '漏掉一個要賠的錢' },
          { v: 'c_fp', zh: '錯擋一個少收的保費' },
          { v: 'pos', zh: '有問題的船東數' },
        ],
      },
      {
        id: 'up',
        answer: 'p_upper',
        chips: [
          { v: 'p_upper', zh: '誤報率的 95% 上限' },
          { v: 'claim', zh: '簡報說的誤報率' },
          { v: 'alpha', zh: '5%' },
        ],
      },
      {
        id: 'fpw',
        answer: 'neg * p_upper',
        chips: [
          { v: 'neg * p_upper', zh: '沒問題的船東數乘上限' },
          { v: 'pos * p_upper', zh: '有問題的船東數乘上限' },
          { v: 'neg * claim', zh: '沒問題的船東數乘簡報的誤報率' },
        ],
      },
    ],
    freeStart: '# 目標：diff_fn ＝ 0.8 一年多放走的人要賠的錢；max_fp ＝ 最壞的情況下 0.5 錯擋的人少收的保費；ppv_worst ＝ 最壞的情況下，被點名的船東有幾成真的有問題\n# 可用：N、pi、sens05、sens08、c_fn、c_fp、p_upper\n',
    concept: '驗證名單一半是情報員，所以被點名的人看起來全都對。夫人的協會 200 個船東裡才 1 個有問題，同樣的誤報率會讓名單上大部分是沒問題的船東。',
    syntax: 'c(diff_fn = …, max_fp = …) 把幾個結果排在一起，每個都有名字。round(x, 4) 取到小數第四位。',
    check: (it) => {
      const d = one(get(it, 'diff_fn'))
      const m = one(get(it, 'max_fp'))
      const p = one(get(it, 'ppv_worst'))
      if (d === null) return '0.8 一年多放走的人要賠多少錢，要存進 diff_fn。'
      if (!close(d, r.diff_fn, 1e-6)) {
        if (close(d, (r.fn_08 - r.fn_05) * ins.c_fp, 1e-6)) return `diff_fn 算出 ${fmt(d)}：乘的是錯擋一個少收的保費。多放走的是有問題的船東，要乘漏掉一個要賠的錢。`
        return `diff_fn 算出 ${fmt(d)}，跟夫人報的數字對不上。多放走的人數乘上漏掉一個要賠的錢。`
      }
      if (m === null) return '最壞的情況下 0.5 錯擋的人少收多少保費，要存進 max_fp。'
      if (!close(m, r.max_fp, 1e-6)) {
        if (close(m, r.neg * ins.claim * ins.c_fp, 1e-6)) return `max_fp 算出 ${fmt(m)}：用的是簡報說的 0.2%。最壞的情況要用 R1 算出的上限：只驗了 300 個人，誤報率可能高到那裡。`
        return `max_fp 算出 ${fmt(m)}，跟上限對不上。沒問題的船東數乘上限，再乘少收的保費。`
      }
      if (p === null) return '最壞的情況下被點名的船東有幾成真的有問題，要存進 ppv_worst。'
      if (close(p, r.ppv_worst)) return true
      if (close(p, r.ppv_claim)) return `ppv_worst 算出 ${fmt(p)}：用的是簡報說的誤報率。最壞的情況下錯抓的人數是沒問題的船東數乘上限。`
      return `ppv_worst 算出 ${fmt(p)}，對不上。分母是「真的抓到的」加「錯抓的」，錯抓的人是沒問題的船東數乘上限。`
    },
    after:
      '# 畫圖要用的人數：沒問題的船東、兩個門檻各漏掉幾個\nneg <- N - N * pi\nfn_05 <- N * pi - N * pi * sens05\nfn_08 <- N * pi - N * pi * sens08\nfpr <- seq(0, 0.02, by = 0.0005)\ncost05 <- fn_05 * c_fn + neg * fpr * c_fp\ncost08 <- rep(fn_08 * c_fn, length(fpr))\nplot(fpr * 100, cost05, type = "l", col = "#B87333", ylim = c(400, 740), main = "兩個門檻的一年期望成本", xlab = "0.5 門檻的真實誤報率（%）", ylab = "期望成本（萬）")\nlines(fpr * 100, cost08, col = "#3E6B53")\nabline(v = p_upper * 100, lty = 2, col = "#6B2F2C")\nabline(v = diff_fn / (neg * c_fp) * 100, lty = 3, col = "#1D252D")\nlegend("topleft", legend = c("門檻 0.5", "門檻 0.8", "95% 上限", "兩邊一樣貴"), col = c("#B87333", "#3E6B53", "#6B2F2C", "#1D252D"), lty = c(1, 1, 2, 3))',
  }
}

// ----------------------------------------------------------------- R4：斷訊貝氏診斷
export type Tele = 'noise' | 'batt' | 'wifi'
export const TELE_ZH: Record<Tele, string> = { noise: '雜訊底', batt: '耳機電池', wifi: '米洛 Wi-Fi' }
export function dropKey(extra: Tele[]): string {
  const s = new Set(extra)
  const k = (['noise', 'batt', 'wifi'] as Tele[]).filter((x) => s.has(x))
  return k.length === 0 ? 'default' : k.join('_')
}
export function taskR4(extra: Tele[]): RTask {
  const t = sp4()
  const L = t.dropout.lik
  const key = dropKey(extra)
  const post = t.dropout.posteriors[key]
  const ex = (['noise', 'batt', 'wifi'] as Tele[]).filter((x) => extra.includes(x))
  const answer = ex.length ? ex.map((x) => `l_${x}`).join(' * ') : '1'
  const lines = [
    `prior <- c(bulkhead = ${rNum(t.dropout.prior[0])}, jammer = ${rNum(t.dropout.prior[1])}, battery = ${rNum(t.dropout.prior[2])})`,
    telR(),
    '# 每條紀錄長成這樣的機率：依序是艙壁、干擾、電池',
    `l_aud  <- ${rVec(L.audio)}`,
    `l_rssi <- ${rVec(L.rssi)}`,
    ...(ex.includes('noise') ? [`l_noise <- ${rVec(L.noise)}`, `l_ripple <- ${rVec(L.ripple)}   # 雜訊底上那 4 秒雷達漣漪：三種原因都一樣會有`] : []),
    ...(ex.includes('batt') ? [`l_batt <- ${rVec(L.batt)}`] : []),
    ...(ex.includes('wifi') ? [`l_wifi <- ${rVec(L.wifi)}`] : []),
  ]
  const chips =
    ex.length === 0
      ? [
          { v: '1', zh: '沒有別的紀錄' },
          { v: 'l_aud', zh: '再乘一次聲音' },
        ]
      : [
          { v: answer, zh: '米洛拉出的紀錄' },
          ...(ex.includes('noise') ? [{ v: 'l_ripple', zh: '雷達漣漪' }] : [{ v: 'l_aud', zh: '再乘一次聲音' }]),
          { v: '1', zh: '不用別的紀錄' },
        ]
  return {
    id: 'ch4_r4',
    goal: '奧斯卡斷訊 20 秒：是金屬艙壁、干擾器，還是耳機沒電？',
    logTitle: 'R 實作 4｜梯井斷訊是哪一種原因',
    brief: {
      title: '斷訊的原因 ・ R 實作 4',
      lines: [
        'prior＝還沒看紀錄之前，三種原因各有多可能；l_ 開頭的＝每一條紀錄在三種原因下，長成現在這樣的機率。',
        `預設只有聲音和訊號強度；${ex.length ? `米洛另外拉了 ${ex.map((x) => TELE_ZH[x]).join('、')}。` : '米洛沒有另外拉紀錄。'}`,
      ],
      note: '想先看資料？切到「自由試跑」打 tel、prior * l_aud；試跑不計分。',
    },
    setup: lines.join('\n'),
    template: `# 事前乘上每一條紀錄的機率，再換成加起來是 1 的比例\nraw_post <- prior * l_aud * l_rssi * ⟦extra⟧\npost <- ⟦norm⟧(raw_post)\nround(post, 4)`,
    blanks: [
      { id: 'extra', answer, chips },
      {
        id: 'norm',
        answer: 'prop.table',
        chips: [
          { v: 'prop.table', zh: '換成比例（加起來是 1）' },
          { v: 'sum', zh: '加總' },
          { v: 'max', zh: '最大值' },
        ],
      },
    ],
    freeStart: '# 目標：post ＝ 看過紀錄之後，艙壁、干擾、電池三種原因各有多可能（加起來是 1）\n# 可用：prior、tel、l_aud、l_rssi' + (ex.length ? `、${ex.map((x) => `l_${x}`).join('、')}` : '') + '\n',
    concept: '三種原因都會讓聲音一下子斷掉，這條紀錄在三種原因下的機率幾乎一樣，乘進去等於沒乘。真正分得出來的是訊號怎麼掉：一層一層往下掉的是金屬艙壁。',
    syntax: 'prior * l_aud 會把三個數一個對一個相乘。prop.table() 把一排數字換成比例，三個數加起來等於 1。',
    check: (it) => {
      const v = get(it, 'post')
      if (v && v.length === 1) return `post 只剩一個數 ${fmt(v[0])}：加總或取最大值會把三個數併成一個。要的是三個加起來是 1 的比例，用 prop.table()。`
      if (!v || v.length !== 3) return '請把三種原因各有多可能存進 post（三個數）。'
      if (post.every((p, i) => close(v[i], p))) return true
      const s = v.reduce((a, b) => a + b, 0)
      if (!close(s, 1, 1e-6)) return `post 加起來是 ${fmt(s)}：還沒換成比例。三個數要加起來等於 1，用 prop.table()。`
      if (close(v[0], t.dropout.posteriors.default[0]) && ex.length) return `post 艙壁 ${fmt(v[0])}：米洛拉出來的紀錄沒有乘進去。雷達漣漪三種原因都一樣，它分不出是哪一種。`
      return `post 艙壁 ${fmt(v[0])}，跟紀錄對不上。`
    },
    after:
      'plot(tel$sec, tel$rssi, type = "l", col = "#6B2F2C", ylim = c(-100, -55), main = "22:01 梯井斷訊：訊號強度與雜訊底", xlab = "22:01:00 之後幾秒", ylab = "dBm")\nlines(tel$sec, tel$noise, col = "#3E6B53")\nabline(h = -97 + 14, lty = 2, col = "#B87333")',
  }
}

// ----------------------------------------------------------------- R5：對數常態開橋機率
/** arrive＝這一局實際到鹽倉街口的時刻（22 點之後幾分鐘）。題目固定照 22:25:48 出發、剩 4.2 分鐘算；走得比較快的路線，說明多一行講清楚 */
export function taskR5(arrive?: number): RTask {
  const t = sp4()
  const h = t.harbor.r5
  const early = arrive !== undefined && 30 - arrive > 4.25
  return {
    id: 'ch4_r5',
    goal: '22:30 開合橋就要打開：照晴天和雨天的估法，各有多少機會趕不上？',
    logTitle: 'R 實作 5｜開合橋趕不趕得上',
    brief: {
      title: '開橋前趕不趕得上 ・ R 實作 5',
      lines: [
        '鹽倉街口到開合橋，晴天一般要 m_dry＝3.0 分鐘，s_dry＝0.10 是快慢的幅度（取對數之後的標準差）；22:25:48 出發，離開橋還剩 t_limit＝4.2 分鐘。',
        '雨天：時間乘 M_rain、幅度乘 S_rain，這兩個倍率是借鄰港去年雨夜的。',
        ...(early ? [`妳今晚走的路比較快，${clock22(arrive)} 就到鹽倉街口，離開橋還有 ${(30 - arrive).toFixed(1)} 分鐘。這一題照 22:25:48 出發、剩 4.2 分鐘來算，實際只會更來得及。`] : []),
      ],
      note: '想先看資料？切到「自由試跑」打 z_e1a、z_e2a（前兩段比估的慢了幾個標準差）；試跑不計分。',
    },
    setup: `# 鹽倉街口到開合橋這一段：晴天中位數 3.0 分、對數標準差 0.10；22:25:48 出發，還剩 4.2 分鐘開橋\nm_dry <- 3.0\ns_dry <- 0.10\nM_rain <- 1.30\nS_rain <- 1.50\nt_limit <- 4.2\n# 前兩段實跑的殘差 z 值（晴天模型、雨天模型）\nz_e1a <- c(dry = ${rNum(h.z_e1a_dry)}, rain = ${rNum(h.z_e1a_rain)})\nz_e2a <- c(dry = ${rNum(h.z_e2a_dry)}, rain = ${rNum(h.z_e2a_rain)})`,
    template:
      '# 晴天模型：這一段跑超過 t_limit 分鐘（撞上開橋）的機率\np_dry <- ⟦ln_fn⟧(t_limit, meanlog = log(m_dry), sdlog = s_dry, lower.tail = FALSE)\n# 雨天模型：中位數乘雨夜倍率、對數標準差乘 S_rain\np_rain <- ⟦ln_fn_rain⟧(t_limit, meanlog = log(m_dry * ⟦M⟧), sdlog = s_dry * S_rain, lower.tail = ⟦tail⟧)\nround(c(p_dry = p_dry, p_rain = p_rain), 6)',
    blanks: [
      {
        id: 'ln_fn',
        answer: 'plnorm',
        chips: [
          { v: 'plnorm', zh: '對數常態累積機率' },
          { v: 'pnorm', zh: '常態累積機率' },
          { v: 'dlnorm', zh: '對數常態密度' },
        ],
      },
      // 第二行原本直接印出 plnorm，等於把第 1 格的答案寫在下一行。改成同一組選項的空格（CH4_ART_Claude.md 第 4 節）
      {
        id: 'ln_fn_rain',
        answer: 'plnorm',
        chips: [
          { v: 'plnorm', zh: '對數常態累積機率' },
          { v: 'pnorm', zh: '常態累積機率' },
          { v: 'dlnorm', zh: '對數常態密度' },
        ],
      },
      {
        id: 'M',
        answer: 'M_rain',
        chips: [
          { v: 'M_rain', zh: '雨夜的時間倍率' },
          { v: 'S_rain', zh: '雨夜的幅度倍率' },
          { v: '1', zh: '不乘倍率' },
        ],
      },
      {
        id: 'tail',
        answer: 'FALSE',
        chips: [
          { v: 'FALSE', zh: '超過 t_limit 那一邊' },
          { v: 'TRUE', zh: '不到 t_limit 那一邊' },
        ],
      },
    ],
    freeStart: '# 目標：p_dry、p_rain ＝ 晴天／雨天模型下這一段跑超過 t_limit 分鐘的機率\n# 可用：m_dry、s_dry、M_rain、S_rain、t_limit、z_e1a、z_e2a\n',
    concept: '開車的時間不會是負的，塞起來又可能拖很久，慢的那一邊拖得比較長，所以用對數常態。前兩段比晴天的估法慢了 2.8 和 3.5 個標準差，是晴天的估法不適用今晚，不是我們運氣差。',
    syntax: 'plnorm(q, meanlog = , sdlog = , lower.tail = FALSE) 給「超過 q」的機率。',
    check: (it) => {
      const d = one(get(it, 'p_dry'))
      const r = one(get(it, 'p_rain'))
      if (d === null) return '請把晴天趕不上的機率存進 p_dry。'
      if (!close(d, h.p_dry, 1e-7)) {
        if (d < 1e-12) return `p_dry 幾乎是 0：分鐘數直接套了常態分布。行車時間要先取對數，用對數常態。`
        return `p_dry 算出 ${fmt(d, 6)}，跟晴天的估法對不上。`
      }
      if (r === null) return '請把雨天趕不上的機率存進 p_rain。'
      if (close(r, h.p_rain)) return true
      if (close(r, h.p_rain_lower)) return `p_rain 算出 ${fmt(r)}：那是趕得上的機率。我們要的是趕不上的那一邊，lower.tail = FALSE。`
      // 第二行的空格選了 pnorm：小到不像「沒乘倍率」（0.0124），用原本那句對不上，不要誤導成倍率的問題
      if (r < 1e-3) return `p_rain 算出 ${fmt(r, 6)}，跟雨天的估法對不上。`
      if (close(r, 1 - h.p_rain_lower) === false && r < 0.05) return `p_rain 算出 ${fmt(r, 6)}：時間沒乘上雨夜倍率，算的還是晴天。`
      return `p_rain 算出 ${fmt(r)}，跟雨天的估法對不上。`
    },
    explainError: (err, code) =>
      /unused argument/.test(err) && /\b(pnorm|dlnorm)\s*\(/.test(code)
        ? /\bpnorm\s*\(/.test(code)
          ? 'pnorm 沒有 meanlog、sdlog 這兩個參數：分鐘數直接套了常態分布。行車時間要先取對數，用對數常態。'
          : 'dlnorm 沒有 lower.tail：它給的是曲線在那一點的高度，不是機率。要的是超過 t_limit 的機率。'
        : null,
    after:
      'xs <- seq(2, 6.5, by = 0.02)\nplot(xs, dlnorm(xs, log(m_dry * M_rain), s_dry * S_rain), type = "l", col = "#3E6B53", ylim = c(0, 1.45), main = "往開合橋這一段的行車時間", xlab = "分鐘", ylab = "密度")\nlines(xs, dlnorm(xs, log(m_dry), s_dry), col = "#B87333")\nabline(v = t_limit, lty = 2, col = "#6B2F2C")\nlegend("topright", legend = c("雨天模型", "晴天模型", "22:30 開橋"), col = c("#3E6B53", "#B87333", "#6B2F2C"), lty = c(1, 1, 2))',
  }
}

// ----------------------------------------------------------------- R6：驗證表斷崖
/** 抓到這麼多列才看得到第 279、280 列之間的斷層（等於 Ch4Workstation 的 CLIFF_ROWS，檢查會對） */
export const R6_CLIFF_ROWS = 280
/** 把前六列的分數換成 0.2、0.3、0.45、0.55、0.6、0.7 再跑一次：照 0.2 到 0.6 數會數到 4 個 */
function r6Probe(it: Interp, code: string): 'ok' | 'empty' | 'fixed' {
  const cap = it.env.get('kestrel_cap')
  if (!code.trim() || !cap || cap.t !== 'df' || cap.nrow < 10) return 'ok'
  const put = [0.2, 0.3, 0.45, 0.55, 0.6, 0.7]
  const cols = cap.cols.map(([k, v]): [string, RVal] => (k === 'kestrel_score' && v.t === 'num' ? [k, { t: 'num', v: v.v.map((x, i) => put[i] ?? x) }] : [k, v]))
  const sb = new Interp(new Map(it.env))
  sb.env.set('kestrel_cap', { ...cap, cols })
  if (!sb.run(code)) return 'ok'
  const m = one(get(sb, 'mid_cnt'))
  return m === 4 ? 'ok' : m === 0 && /0?\.2\s*&[^\n]*<\s*0?\.20?\b/.test(code) ? 'empty' : 'fixed'
}
export function taskR6(rows: number): RTask {
  const n = Math.max(1, Math.min(600, rows))
  // 沒抓到 280 列：概念提示和圖的標題不能照全表寫（製作人 2026-12-19）
  const cliff = n >= R6_CLIFF_ROWS
  const sc = capturedScores(n)
  const sorted = [...sc].sort((a, b) => b - a)
  const mid = sorted.filter((s) => s >= 0.2 && s < 0.6).length
  let gap = 0
  for (let i = 1; i < sorted.length; i++) gap = Math.max(gap, Math.abs(sorted[i] - sorted[i - 1]))
  const full = n >= 280
  return {
    id: 'ch4_r6',
    goal: full ? '紅隼驗證表：0.2 到 0.6 之間到底有幾個人？分數在哪裡斷掉？' : '只抓到排名前段：這些列裡分數最低的是多少？中間有沒有人？',
    logTitle: 'R 實作 6｜23:10 驗證表：中間是空的',
    brief: {
      title: '驗證表斷崖檢視 ・ R 實作 6',
      lines: [
        `kestrel_cap＝鏡像擷取的驗證表，${n} 列（依分數排名），kestrel_score＝紅隼分數，label＝1 是情報員。`,
        '投影片 S4 的校準圖，0.2 到 0.6 四格是空的。數一數，再看排好的分數哪裡落差最大。',
      ],
      note: '想先看資料？切到「自由試跑」打 head(kestrel_cap)、summary(kestrel_cap$kestrel_score)；試跑不計分。',
    },
    setup: kestrelCapR(n),
    template:
      'scores <- sort(kestrel_cap$kestrel_score, decreasing = TRUE)\n# 0.2 到 0.6 之間有幾個人？\nmid_cnt <- sum(scores >= 0.2 & scores < ⟦hi⟧)\n# 排好的分數，相鄰兩個之間最大的落差\nmax_gap <- max(abs(⟦df_fn⟧(scores)))\nc(mid_cnt = mid_cnt, max_gap = max_gap, lowest = min(scores))',
    blanks: [
      {
        id: 'hi',
        answer: '0.6',
        chips: [
          { v: '0.6', zh: '校準圖空白的上緣' },
          { v: '1', zh: '分數的最大值' },
          { v: '0.2', zh: '跟下緣一樣' },
        ],
      },
      {
        id: 'df_fn',
        answer: 'diff',
        chips: [
          { v: 'diff', zh: '相鄰兩項相減' },
          { v: 'cumsum', zh: '累加' },
          { v: 'rev', zh: '倒過來排' },
        ],
      },
    ],
    freeStart: '# 目標：mid_cnt ＝ 分數落在 0.2 到 0.6 的人數；max_gap ＝ 排好的分數相鄰最大落差\n# 可用：kestrel_cap（kestrel_score、label）\n',
    concept: cliff
      ? '一個真的在打分數的模型，分數會連續分布。分數不是在 0.613 以上，就是在 0.136 以下，中間一個人都沒有，這張表像是先知道答案再排的。'
      : '一個真的在打分數的模型，分數會連續分布。抓到的這幾列全在 0.6 以上，還看不出中間有沒有人。',
    syntax: 'sort(x, decreasing = TRUE) 由大到小；diff(x) 相鄰兩項相減；sum(條件) 數有幾個 TRUE。',
    check: (it, code) => {
      const m = one(get(it, 'mid_cnt'))
      const g = one(get(it, 'max_gap'))
      if (m === null) return '請把中間的人數存進 mid_cnt。'
      if (m !== mid) {
        if (m === 0 && mid !== 0) return 'mid_cnt 是 0：上緣跟下緣一樣，區間是空的。要數的是 0.2 到 0.6。'
        return `mid_cnt 算出 ${m}：上緣不對。校準圖空白的那四格是 0.2 到 0.6。`
      }
      // 正確答案本來就是 0，空的區間也是 0：換一份中間有人的分數重跑，看她數的是不是 0.2 到 0.6
      const probe = r6Probe(it, code ?? '')
      if (probe === 'empty') return 'mid_cnt 是 0：上緣跟下緣一樣，區間是空的。要數的是 0.2 到 0.6。'
      if (probe === 'fixed') return 'mid_cnt 沒有跟著分數走：換一份中間有人的分數，它數到的人數不對。要從 kestrel_score 數出 0.2 到 0.6 的人。'
      if (g === null) return '請把最大落差存進 max_gap。'
      if (close(g, gap, 1e-9)) return true
      return `max_gap 算出 ${fmt(g)}：要先把相鄰兩個分數相減，再取絕對值的最大值。`
    },
    after: `hist(kestrel_cap$kestrel_score, breaks = seq(0, 1, by = 0.1), right = FALSE, col = "#B87333", border = "#1D252D", main = "${cliff ? '紅隼分數十區間：中間沒有人' : `紅隼分數十區間：只抓到前 ${n} 列`}", xlab = "紅隼分數", ylab = "人數")`,
  }
}
