// CH4 六階 Base R 任務（R1–R6）：每格 2–3 個帶白話副標的積木（副標只描述、不評價）。
// R1 三的法則與所需樣本數、R2 夜車常態後驗預測、R3 基率 PPV 與期望成本、R4 斷訊貝氏診斷、R5 對數常態開橋機率、R6 驗證表斷崖。
// 檢核值與 sp4_model.py／verify_sp4.R 同一套公式。
import { CHECK_TOL, numValue } from '../../rlab/rmini'
import type { Interp } from '../../rlab/rmini'
import type { RTask } from '../../rlab/tasks'
import { capturedScores, kestrelCapR, rNum, rVec, sp4, telR } from './data'

const get = (it: Interp, name: string) => numValue(it.env.get(name))
const tolNow = () => Math.max(1e-6, CHECK_TOL.v)
const close = (a: number, b: number, tol = tolNow()) => Math.abs(a - b) < tol
const one = (v: number[] | null) => (v && v.length === 1 ? v[0] : null)
const fmt = (v: number, d = 4) => (Number.isInteger(v) ? String(v) : v.toFixed(d))

// ----------------------------------------------------------------- R1：三的法則
export function taskR1(): RTask {
  const t = sp4()
  return {
    id: 'ch4_r1',
    goal: '三百個裡零個：誤報率最多可能到多少？要幾個負例才撐得起千分之二？',
    logTitle: 'R 實作 1｜S1 零誤報：95% 上界與所需負例',
    brief: {
      title: '三的法則與樣本數 ・ R 實作 1',
      lines: [
        '投影片註腳：負例 n_neg＝300 位商務旅客，零誤報；宣稱誤報率 claim＝千分之二。',
        '零誤報時，誤報率 p 的 95% 上界滿足 (1 − p)^n＝alpha，所以 p＝1 − alpha^(1/n)。',
      ],
      note: '想先看資料？切到「自由試跑」打 n_neg、3 / n_neg；試跑不計分。',
    },
    setup: '# 投影片 S1 註腳：負例 300 位商務旅客，零誤報；行銷宣稱誤報率 ≤ 0.2%\nn_neg <- 300\nalpha <- 0.05\nclaim <- 0.002',
    template:
      '# 零誤報時，誤報率的 95% 上界：(1 - p)^n = alpha 解出 p\np_upper <- 1 - alpha^(1 / ⟦n⟧)\n# 要把上界壓到宣稱的千分之二，需要幾個負例？\nn_need <- ceiling(log(alpha) / log(1 - ⟦cl⟧))\nround(p_upper, 6)\nn_need',
    blanks: [
      {
        id: 'n',
        answer: 'n_neg',
        chips: [
          { v: 'n_neg', zh: '負例人數' },
          { v: '600', zh: '驗證集全部人數' },
          { v: '3', zh: '三的法則裡的 3' },
        ],
      },
      {
        id: 'cl',
        answer: 'claim',
        chips: [
          { v: 'claim', zh: '行銷宣稱的誤報率' },
          { v: 'p_upper', zh: '剛算出的上界' },
          { v: 'alpha', zh: '顯著水準' },
        ],
      },
    ],
    freeStart: '# 目標：p_upper ＝ 零誤報時誤報率的 95% 上界；n_need ＝ 要把上界壓到 claim 所需的負例人數\n# 可用：n_neg、alpha、claim。提示：(1 - p)^n = alpha\n',
    concept: '三百個人裡一個誤報都沒有，不代表誤報率是零；它只說明誤報率大概不會超過 3／n。精確一點的上界是 1 − 0.05^(1/n)。',
    syntax: '次方用 ^，開 n 次方就是 ^(1 / n)。ceiling() 無條件進位。',
    check: (it) => {
      const u = one(get(it, 'p_upper'))
      const n = one(get(it, 'n_need'))
      if (u === null) return '請把上界存進 p_upper。'
      if (!close(u, t.r1.p_upper)) {
        if (close(u, 1 - 0.05 ** (1 / 600))) return `p_upper 算出 ${fmt(u, 6)}：用了全部六百人。誤報只會發生在負例身上，只有那三百位商務旅客算數。`
        if (close(u, 1 - 0.05 ** (1 / 3))) return `p_upper 算出 ${fmt(u, 6)}：3 是三的法則的分子，不是人數。這裡要放負例人數。`
        return `p_upper 算出 ${fmt(u, 6)}，跟註腳對不上。上界是 1 − alpha^(1 / 負例人數)。`
      }
      if (n === null) return '請把所需負例存進 n_need。'
      if (n === t.r1.n_need) return true
      if (n === 300) return 'n_need 寫成 300：那是她手上有的，不是撐起千分之二需要的。'
      if (n < 0) return `n_need 是 ${n}：負號跑掉了。log(alpha) 和 log(1 − claim) 都是負數，相除會是正的。`
      return `n_need 算出 ${n}，跟宣稱對不上。把 log(alpha) 除以 log(1 − 宣稱的誤報率)，再無條件進位。`
    },
    after:
      'n_grid <- seq(100, 1800, by = 50)\nup_grid <- 1 - alpha^(1 / n_grid)\nplot(n_grid, up_grid * 100, type = "l", col = "#3E6B53", main = "零誤報時誤報率的 95% 上界", xlab = "負例人數", ylab = "上界（%）")\nabline(h = claim * 100, lty = 2, col = "#6B2F2C")\nabline(v = n_neg, lty = 3, col = "#B87333")\nabline(v = n_need, lty = 3, col = "#6B2F2C")\npoints(c(n_neg, n_need), c(p_upper, claim) * 100, pch = 19, col = c("#B87333", "#6B2F2C"))',
  }
}

// ----------------------------------------------------------------- R2：夜車趨勢預測
export function taskR2(): RTask {
  const t = sp4()
  const r = t.r2
  return {
    id: 'ch4_r2',
    goal: '三段全都追得比模型快：重算阿爾托走進圖書室的時刻，和 22:05 散會前撞期的機率',
    logTitle: 'R 實作 2｜倫德站：趨勢調整的到站預測',
    brief: {
      title: '常態後驗預測 ・ R 實作 2',
      lines: [
        'delta＝凱瑟、瓦恩、倫德三段各追回幾分鐘（負＝追回）；倫德那班晚 late_lund＝26 分。',
        '時刻表模型說一段平均追 4 分；三段實測平均是多少？再加上計程車的 16 分鐘進圖書室。',
      ],
      note: '想先看資料？切到「自由試跑」打 delta、mean(delta)；試跑不計分。',
    },
    setup:
      '# N37 夜車：凱瑟、瓦恩、倫德三段各追回幾分鐘（負＝追回）；倫德 20:50 那班晚 26 分\ndelta <- c(-5, -11, -10)\nlate_lund <- 26\nsd_seg <- 5\nsd_taxi <- 3\n# 時刻表模型：最後一段平均追回 4 分；到中央車站後 16 分鐘進圖書室\nsched_mean <- 21*60 + 30 + late_lund - 4 + 16\nsched_sd <- sqrt(sd_seg^2 + sd_taxi^2)',
    template:
      '# 趨勢：用三段實測的平均追回量，取代時刻表的「一段追 4 分」\nd_bar <- ⟦fn⟧(delta)\nlib_mean <- 21*60 + 30 + late_lund + d_bar + 16\n# 預測標準差：最後一段本身的變動、平均值的不確定、計程車\nsd_lib <- sqrt(sd_seg^2 + sd_seg^2 / ⟦n_obs⟧ + sd_taxi^2)\n# 他在 22:05 散會前就走進圖書室的機率\np_2205 <- ⟦cdf⟧(22*60 + 5, mean = lib_mean, sd = sd_lib)\nround(c(d_bar = d_bar, lib_mean = lib_mean, sd_lib = sd_lib, p_2205 = p_2205), 4)',
    blanks: [
      {
        id: 'fn',
        answer: 'mean',
        chips: [
          { v: 'mean', zh: '平均' },
          { v: 'median', zh: '中位數' },
          { v: 'sum', zh: '加總' },
        ],
      },
      {
        id: 'n_obs',
        answer: 'length(delta)',
        chips: [
          { v: 'length(delta)', zh: '量到的段數' },
          { v: '1', zh: '當成只量一次' },
        ],
      },
      {
        id: 'cdf',
        answer: 'pnorm',
        chips: [
          { v: 'pnorm', zh: '常態累積機率' },
          { v: 'dnorm', zh: '常態密度' },
          { v: 'qnorm', zh: '常態分位數' },
        ],
      },
    ],
    freeStart: '# 目標：d_bar、lib_mean（午夜起算分鐘）、sd_lib、p_2205 ＝ 22:05 前走進圖書室的機率\n# 可用：delta、late_lund、sd_seg、sd_taxi、sched_mean、sched_sd\n',
    concept: '殘差全部同號，代表模型的平均錯了，不是運氣不好。用三段實測的平均當新的趨勢；平均值本身也有不確定，所以變異數要再加 sd_seg² ／ 段數。',
    syntax: 'pnorm(x, mean = , sd = ) 給「小於 x」的機率。sqrt() 開根號。',
    check: (it) => {
      const d = one(get(it, 'd_bar'))
      const s = one(get(it, 'sd_lib'))
      const p = one(get(it, 'p_2205'))
      if (d === null) return '請把三段平均存進 d_bar。'
      if (!close(d, r.d_bar)) {
        if (close(d, -10)) return 'd_bar 是 −10：那是中位數。三段裡有一段只追 5 分，平均會把它算進去。'
        if (close(d, -26)) return 'd_bar 是 −26：把三段加起來了。這裡要的是一段平均追回多少。'
        return `d_bar 算出 ${fmt(d)}，跟三站紀錄對不上。`
      }
      if (s === null) return '請把預測標準差存進 sd_lib。'
      if (!close(s, r.sd_lib)) {
        if (close(s, r.sd_lib_no_n)) return `sd_lib 算出 ${fmt(s)}：把平均當成只量一次，帶太寬了。我們量了三段，平均值的變異要除以 3。`
        if (close(s, r.sd_lib_no_taxi)) return `sd_lib 算出 ${fmt(s)}：漏了計程車那段 sd_taxi²，帶太窄了。他到站之後還要坐車。`
        return `sd_lib 算出 ${fmt(s)}，跟紀錄對不上。`
      }
      if (p === null) return '請把撞期機率存進 p_2205。'
      if (close(p, r.p_2205)) return true
      if (p < 0.2 && p > 0 && close(p, Math.exp(-((1325 - r.lib_mean) ** 2) / (2 * r.sd_lib ** 2)) / (r.sd_lib * Math.sqrt(2 * Math.PI)))) return `p_2205 算出 ${fmt(p)}：那是密度的高度，不是機率。要的是「小於 22:05」的累積機率。`
      return `p_2205 算出 ${fmt(p)}，跟預測對不上。用常態累積機率算 22:05 之前到的機率。`
    },
    after:
      'xs <- seq(45, 95, by = 0.5)\nplot(xs, dnorm(xs, lib_mean - 21*60, sd_lib), type = "l", col = "#6B2F2C", ylim = c(0, 0.075), main = "阿爾托博士走進圖書室的時刻", xlab = "21:00 之後幾分鐘", ylab = "密度")\nlines(xs, dnorm(xs, sched_mean - 21*60, sched_sd), col = "#3E6B53")\nabline(v = 65, lty = 2, col = "#B87333")\nlegend("topright", legend = c("趨勢調整", "時刻表模型", "22:05 散會"), col = c("#6B2F2C", "#3E6B53", "#B87333"), lty = c(1, 1, 2))',
  }
}

// ----------------------------------------------------------------- R3：基率、PPV 與期望成本
export function taskR3(): RTask {
  const t = sp4()
  const r = t.r3
  const ins = t.insurance
  return {
    id: 'ch4_r3',
    goal: '夫人的一萬個船東：0.5 和 0.8 哪個門檻便宜？最壞情況下被點名的人有幾成是真的？',
    logTitle: 'R 實作 3｜S5 個案：基率、漏報成本與最壞誤報上界',
    brief: {
      title: '基率 PPV 與期望成本 ・ R 實作 3',
      lines: [
        'N＝一年審的船東數、pi＝有問題的比例；c_fn＝漏掉一個的損失、c_fp＝錯擋一個少收的錢（單位：萬）。',
        'p_upper＝R1 算出的誤報率上界。sens05、sens08＝兩個門檻的敏感度。',
      ],
      note: '想先看資料？切到「自由試跑」打 N * pi、c_fn / c_fp；試跑不計分。',
    },
    setup: `# 范德堡夫人的協會：一年審 N 個船東、有問題的比例 pi；漏掉一個賠 120 萬、錯擋一個少收 1.5 萬（單位：萬）\nN <- ${ins.N}\npi <- ${rNum(ins.pi)}\nsens05 <- ${rNum(ins.sens05)}\nsens08 <- ${rNum(ins.sens08)}\nc_fn <- ${rNum(ins.c_fn)}\nc_fp <- ${rNum(ins.c_fp)}\np_upper <- 1 - alpha^(1 / n_neg)`,
    template:
      'pos <- N * pi\nneg <- N - pos\ntp_05 <- pos * sens05\nfn_05 <- pos - tp_05\nfn_08 <- pos - pos * sens08\n# 0.8 門檻比 0.5 多漏的人，乘上每漏一個的損失\ndiff_fn <- (fn_08 - fn_05) * ⟦loss⟧\n# 最壞情況：0.5 門檻的誤報率碰到 95% 上界，多擋錯的成本\nmax_fp <- neg * ⟦up⟧ * c_fp\n# 最壞情況下，0.5 門檻點名的人裡真的有問題的比例\nppv_worst <- tp_05 / (tp_05 + ⟦fpw⟧)\nround(c(diff_fn = diff_fn, max_fp = max_fp, ppv_worst = ppv_worst), 4)',
    blanks: [
      {
        id: 'loss',
        answer: 'c_fn',
        chips: [
          { v: 'c_fn', zh: '漏掉一個的損失' },
          { v: 'c_fp', zh: '錯擋一個少收的錢' },
          { v: 'pos', zh: '有問題的人數' },
        ],
      },
      {
        id: 'up',
        answer: 'p_upper',
        chips: [
          { v: 'p_upper', zh: '誤報率的 95% 上界' },
          { v: 'claim', zh: '行銷宣稱的誤報率' },
          { v: 'alpha', zh: '顯著水準' },
        ],
      },
      {
        id: 'fpw',
        answer: 'neg * p_upper',
        chips: [
          { v: 'neg * p_upper', zh: '負例數乘上界' },
          { v: 'pos * p_upper', zh: '正例數乘上界' },
          { v: 'neg * claim', zh: '負例數乘宣稱值' },
        ],
      },
    ],
    freeStart: '# 目標：diff_fn ＝ 0.8 比 0.5 多漏的成本；max_fp ＝ 最壞誤報成本；ppv_worst ＝ 最壞情況下的陽性預測值\n# 可用：N、pi、sens05、sens08、c_fn、c_fp、p_upper\n',
    concept: '驗證集正負各半，PPV 看起來是 1.000；到了千分之五的世界，同樣的誤報率會讓點名名單裡大部分是無辜的人。',
    syntax: '向量具名：c(a = x, b = y)。round(x, 4) 取四位。',
    check: (it) => {
      const d = one(get(it, 'diff_fn'))
      const m = one(get(it, 'max_fp'))
      const p = one(get(it, 'ppv_worst'))
      if (d === null) return '請把漏報成本差存進 diff_fn。'
      if (!close(d, r.diff_fn, 1e-6)) {
        if (close(d, (r.fn_08 - r.fn_05) * ins.c_fp, 1e-6)) return `diff_fn 算出 ${fmt(d)}：乘的是錯擋的錢。多漏的人是放走的間諜，要乘漏掉一個的損失。`
        return `diff_fn 算出 ${fmt(d)}，跟夫人給的數字對不上。`
      }
      if (m === null) return '請把最壞誤報成本存進 max_fp。'
      if (!close(m, r.max_fp, 1e-6)) {
        if (close(m, r.neg * ins.claim * ins.c_fp, 1e-6)) return `max_fp 算出 ${fmt(m)}：用了行銷的千分之二。最壞情況要用三百個樣本撐得住的上界。`
        return `max_fp 算出 ${fmt(m)}，跟上界對不上。`
      }
      if (p === null) return '請把最壞 PPV 存進 ppv_worst。'
      if (close(p, r.ppv_worst)) return true
      if (close(p, r.ppv_claim)) return `ppv_worst 算出 ${fmt(p)}：用了宣稱值。最壞情況的誤報人數是負例數乘上界。`
      return `ppv_worst 算出 ${fmt(p)}，跟紀錄對不上。分母是「真的抓到的」加「錯抓的」。`
    },
    after:
      'fpr <- seq(0, 0.02, by = 0.0005)\ncost05 <- fn_05 * c_fn + neg * fpr * c_fp\ncost08 <- rep(fn_08 * c_fn, length(fpr))\nplot(fpr * 100, cost05, type = "l", col = "#B87333", ylim = c(400, 740), main = "兩個門檻的一年期望成本", xlab = "0.5 門檻的真實誤報率（%）", ylab = "期望成本（萬）")\nlines(fpr * 100, cost08, col = "#3E6B53")\nabline(v = p_upper * 100, lty = 2, col = "#6B2F2C")\nabline(v = diff_fn / (neg * c_fp) * 100, lty = 3, col = "#1D252D")\nlegend("topleft", legend = c("門檻 0.5", "門檻 0.8", "95% 上界", "損益兩平"), col = c("#B87333", "#3E6B53", "#6B2F2C", "#1D252D"), lty = c(1, 1, 2, 3))',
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
    '# 每種遙測長成這樣的機率（概似）：依序是艙壁、干擾、電池',
    `l_aud  <- ${rVec(L.audio)}`,
    `l_rssi <- ${rVec(L.rssi)}`,
    ...(ex.includes('noise') ? [`l_noise <- ${rVec(L.noise)}`, `l_ripple <- ${rVec(L.ripple)}   # 雜訊底上那 4 秒雷達漣漪：三種原因都一樣會有`] : []),
    ...(ex.includes('batt') ? [`l_batt <- ${rVec(L.batt)}`] : []),
    ...(ex.includes('wifi') ? [`l_wifi <- ${rVec(L.wifi)}`] : []),
  ]
  const chips =
    ex.length === 0
      ? [
          { v: '1', zh: '沒有別的遙測' },
          { v: 'l_aud', zh: '再乘一次音訊' },
        ]
      : [
          { v: answer, zh: '米洛拉出的遙測' },
          ...(ex.includes('noise') ? [{ v: 'l_ripple', zh: '雷達漣漪' }] : [{ v: 'l_aud', zh: '再乘一次音訊' }]),
          { v: '1', zh: '不用別的遙測' },
        ]
  return {
    id: 'ch4_r4',
    goal: '二十秒斷訊：金屬艙壁、干擾器，還是耳機電池？',
    logTitle: 'R 實作 4｜22:01 梯井斷訊：三種原因的後驗機率',
    brief: {
      title: '斷訊貝氏診斷 ・ R 實作 4',
      lines: [
        'prior＝三種原因的事前機率；l_＝每條遙測在三種原因下長成這樣的機率（概似）。',
        `預設只有音訊與訊號強度；${ex.length ? `米洛另外拉了 ${ex.map((x) => TELE_ZH[x]).join('、')}。` : '米洛沒有另外拉遙測。'}`,
      ],
      note: '想先看資料？切到「自由試跑」打 tel、prior * l_aud；試跑不計分。',
    },
    setup: lines.join('\n'),
    template: `# 事前乘上每一條遙測的概似，再除以總和\nraw_post <- prior * l_aud * l_rssi * ⟦extra⟧\npost <- raw_post / ⟦norm⟧(raw_post)\nround(post, 4)`,
    blanks: [
      { id: 'extra', answer, chips },
      {
        id: 'norm',
        answer: 'sum',
        chips: [
          { v: 'sum', zh: '加總' },
          { v: 'max', zh: '最大值' },
          { v: 'length', zh: '個數' },
        ],
      },
    ],
    freeStart: '# 目標：post ＝ 艙壁、干擾、電池三種原因的後驗機率（加起來是 1）\n# 可用：prior、tel、l_aud、l_rssi' + (ex.length ? `、${ex.map((x) => `l_${x}`).join('、')}` : '') + '\n',
    concept: '三種原因都會讓音訊瞬間靜音，那條證據的概似幾乎一樣，乘進去等於沒乘。真正能分辨的是訊號怎麼掉：一層一層掉的是艙壁。',
    syntax: '向量逐項相乘：prior * l_aud；除以 sum() 讓三個數加起來等於 1。',
    check: (it) => {
      const v = get(it, 'post')
      if (!v || v.length !== 3) return '請把三種原因的後驗機率存進 post（三個數）。'
      if (post.every((p, i) => close(v[i], p))) return true
      const s = v.reduce((a, b) => a + b, 0)
      if (!close(s, 1, 1e-6)) return `post 加起來是 ${fmt(s)}：還沒除以總和。後驗三個數要加起來等於 1。`
      if (close(v[0], t.dropout.posteriors.default[0]) && ex.length) return `post 艙壁 ${fmt(v[0])}：米洛拉出來的遙測沒有乘進去。雷達漣漪三種原因都一樣，它不是證據。`
      return `post 艙壁 ${fmt(v[0])}，跟遙測對不上。`
    },
    after:
      'plot(tel$sec, tel$rssi, type = "l", col = "#6B2F2C", ylim = c(-100, -55), main = "22:01 梯井斷訊：訊號強度與雜訊底", xlab = "22:01:00 之後幾秒", ylab = "dBm")\nlines(tel$sec, tel$noise, col = "#3E6B53")\nabline(h = -97 + 14, lty = 2, col = "#B87333")',
  }
}

// ----------------------------------------------------------------- R5：對數常態開橋機率
export function taskR5(): RTask {
  const t = sp4()
  const h = t.harbor.r5
  return {
    id: 'ch4_r5',
    goal: '22:30 開合橋：照晴天模型和雨天模型，這一段撞上開橋的機率各是多少？',
    logTitle: 'R 實作 5｜鹽倉開合橋：晴天與雨天的對數常態',
    brief: {
      title: '對數常態開橋機率 ・ R 實作 5',
      lines: [
        '鹽倉街口到開合橋：晴天中位數 m_dry＝3.0 分、對數標準差 s_dry＝0.10；22:25:48 出發，還剩 t_limit＝4.2 分。',
        '雨天模型：中位數乘 M_rain、對數標準差乘 S_rain（借鄰港去年的雨夜倍率）。',
      ],
      note: '想先看資料？切到「自由試跑」打 z_e1a、z_e2a（前兩段的殘差 z 值）；試跑不計分。',
    },
    setup: `# 鹽倉街口到開合橋這一段：晴天中位數 3.0 分、對數標準差 0.10；22:25:48 出發，還剩 4.2 分鐘開橋\nm_dry <- 3.0\ns_dry <- 0.10\nM_rain <- 1.30\nS_rain <- 1.50\nt_limit <- 4.2\n# 前兩段實跑的殘差 z 值（晴天模型、雨天模型）\nz_e1a <- c(dry = ${rNum(h.z_e1a_dry)}, rain = ${rNum(h.z_e1a_rain)})\nz_e2a <- c(dry = ${rNum(h.z_e2a_dry)}, rain = ${rNum(h.z_e2a_rain)})`,
    template:
      '# 晴天模型：這一段跑超過 t_limit 分鐘（撞上開橋）的機率\np_dry <- ⟦ln_fn⟧(t_limit, meanlog = log(m_dry), sdlog = s_dry, lower.tail = FALSE)\n# 雨天模型：中位數乘雨夜倍率、對數標準差乘 S_rain\np_rain <- plnorm(t_limit, meanlog = log(m_dry * ⟦M⟧), sdlog = s_dry * S_rain, lower.tail = ⟦tail⟧)\nround(c(p_dry = p_dry, p_rain = p_rain), 6)',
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
      {
        id: 'M',
        answer: 'M_rain',
        chips: [
          { v: 'M_rain', zh: '雨夜的時間倍率' },
          { v: 'S_rain', zh: '雨夜的離散倍率' },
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
    concept: '行車時間不會是負的，而且慢的那一側拖得比較長，所以用對數常態。前兩段在晴天模型下 z 都超過 2.8，模型本身錯了，不是我們運氣差。',
    syntax: 'plnorm(q, meanlog = , sdlog = , lower.tail = FALSE) 給「超過 q」的機率。',
    check: (it) => {
      const d = one(get(it, 'p_dry'))
      const r = one(get(it, 'p_rain'))
      if (d === null) return '請把晴天機率存進 p_dry。'
      if (!close(d, h.p_dry, 1e-7)) {
        if (d < 1e-12) return `p_dry 幾乎是 0：把分鐘直接丟進常態分布了。時間要先取對數，用對數常態。`
        return `p_dry 算出 ${fmt(d, 6)}，跟晴天模型對不上。`
      }
      if (r === null) return '請把雨天機率存進 p_rain。'
      if (close(r, h.p_rain)) return true
      if (close(r, h.p_rain_lower)) return `p_rain 算出 ${fmt(r)}：那是來得及的機率。我們要的是撞上開橋那一邊，lower.tail = FALSE。`
      if (close(r, 1 - h.p_rain_lower) === false && r < 0.05) return `p_rain 算出 ${fmt(r, 6)}：中位數沒乘上雨夜倍率，還是晴天的車流。`
      return `p_rain 算出 ${fmt(r)}，跟雨天模型對不上。`
    },
    after:
      'xs <- seq(2, 6.5, by = 0.02)\nplot(xs, dlnorm(xs, log(m_dry * M_rain), s_dry * S_rain), type = "l", col = "#3E6B53", ylim = c(0, 1.45), main = "往開合橋這一段的行車時間", xlab = "分鐘", ylab = "密度")\nlines(xs, dlnorm(xs, log(m_dry), s_dry), col = "#B87333")\nabline(v = t_limit, lty = 2, col = "#6B2F2C")\nlegend("topright", legend = c("雨天模型", "晴天模型", "22:30 開橋"), col = c("#3E6B53", "#B87333", "#6B2F2C"), lty = c(1, 1, 2))',
  }
}

// ----------------------------------------------------------------- R6：驗證表斷崖
export function taskR6(rows: number): RTask {
  const n = Math.max(1, Math.min(600, rows))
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
        `kestrel_cap＝鏡像擷取的驗證表，${n} 列（依分數排名），kestrel_score＝紅隼分數，label＝1 是間諜。`,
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
    concept: '一個真的在打分數的模型，分數會連續分布。正例全在 0.613 以上、負例全在 0.136 以下，中間一個人都沒有，這張表像是先知道答案再排的。',
    syntax: 'sort(x, decreasing = TRUE) 由大到小；diff(x) 相鄰兩項相減；sum(條件) 數有幾個 TRUE。',
    check: (it) => {
      const m = one(get(it, 'mid_cnt'))
      const g = one(get(it, 'max_gap'))
      if (m === null) return '請把中間的人數存進 mid_cnt。'
      if (m !== mid) {
        if (m === 0 && mid !== 0) return 'mid_cnt 是 0：上緣跟下緣一樣，區間是空的。要數的是 0.2 到 0.6。'
        return `mid_cnt 算出 ${m}：上緣不對。校準圖空白的那四格是 0.2 到 0.6。`
      }
      if (g === null) return '請把最大落差存進 max_gap。'
      if (close(g, gap, 1e-9)) return true
      return `max_gap 算出 ${fmt(g)}：要先把相鄰兩個分數相減，再取絕對值的最大值。`
    },
    after: 'hist(kestrel_cap$kestrel_score, breaks = seq(0, 1, by = 0.1), col = "#B87333", border = "#1D252D", main = "紅隼分數十區間：中間沒有人", xlab = "紅隼分數", ylab = "人數")',
  }
}
