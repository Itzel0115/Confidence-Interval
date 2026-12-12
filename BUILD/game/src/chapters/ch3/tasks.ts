// CH3 六階 Base R 任務（R1–R6）：每格最多 3 個帶白話副標的積木（副標只描述、不評價）；
// R1–R2 主賭廳（條件機率、期望值、凱利比例），R3–R6 藍廳與總帳稽核（binom.test、chisq.test、lm 殘差、累積概似比）。
// 檢核值一律由本局實際紀錄算出（固定牌盒＋玩家實際喊注），與 sp3_model.py／verify_sp3.R 同一套公式。
import { CHECK_TOL, numValue, pbinomFn } from '../../rlab/rmini'
import type { Interp, RList, RVal } from '../../rlab/rmini'
import type { RTask } from '../../rlab/tasks'
import { mult, pbDist, probs } from './core'
import type { BlueRound, MainHand } from './core'
import { blueDfR, mainDfR, rNum, rVec, sp3 } from './data'

const get = (it: Interp, name: string) => numValue(it.env.get(name))
const tolNow = () => Math.max(1e-6, CHECK_TOL.v)
const close = (a: number, b: number, tol = tolNow()) => Math.abs(a - b) < tol
const one = (v: number[] | null) => (v && v.length === 1 ? v[0] : null)
const fmt = (v: number, d = 4) => (Number.isInteger(v) ? String(v) : v.toFixed(d))
function item(x: RVal | undefined, key: string): RVal | undefined {
  if (!x || x.t !== 'list') return undefined
  return x.items.find(([k]) => k === key)?.[1]
}
const asList = (x: RVal | undefined) => (x && x.t === 'list' ? (x as RList) : null)

// ----------------------------------------------------------------- R1：H3 第一個正數
export function taskR1(counts: number[], tide: number): RTask {
  const p = probs(tide, counts)
  const m = mult('UP', tide)
  const evUp = p.up * m - p.dn - 0.5 * p.tie
  return {
    id: 'ch3_r1',
    goal: 'H3 潮是 7：這一手押漲，每押 1 平均贏多少？',
    logTitle: 'R 實作 1｜H3 潮 7：不放回的條件機率與期望值',
    brief: {
      title: '條件機率與期望值 ・ R 實作 1',
      lines: [
        'rem_h3＝牌盒裡還剩的 1 到 9 各幾張（已翻開的牌不放回）；ranks＝1:9。',
        '比 7 大算漲、比 7 小算退、等於 7 是平潮。押漲賠 3 倍（6 張比 7 小 : 2 張比 7 大），遇平潮輸一半。',
      ],
      note: '想先看資料？切到「自由試跑」打 rem_h3、sum(rem_h3)、rem_h3[ranks > 7]；試跑不計分。',
    },
    setup: `# H3：已翻開 鷗2、鷗4、鷗1、鑰1（兩張死潮）、鐘7；牌盒還剩 31 張\nrem_h3 <- ${rVec(counts)}`,
    template:
      '# 下一張比 7 大的機率：挑出點數大於 7 的格子，加總後除以總張數\np_up   <- sum(rem_h3[⟦cond⟧]) / sum(rem_h3)\np_down <- sum(rem_h3[ranks < 7]) / sum(rem_h3)\np_tie  <- rem_h3[7] / sum(rem_h3)\n# 押漲：贏賠 3 倍、輸賠 1、遇平潮輸一半\nev_up <- p_up * 3 - p_down - ⟦half⟧ * p_tie\nround(c("漲" = p_up, "退" = p_down, "平潮" = p_tie), 4)\nround(ev_up, 4)',
    blanks: [
      {
        id: 'cond',
        answer: 'ranks > 7',
        chips: [
          { v: 'ranks > 7', zh: '點數大於 7 的格子' },
          { v: 'ranks >= 7', zh: '點數 7 以上（含 7）' },
          { v: 'ranks < 7', zh: '點數小於 7 的格子' },
        ],
      },
      {
        id: 'half',
        answer: '0.5',
        chips: [
          { v: '0.5', zh: '輸掉注碼的一半' },
          { v: '1', zh: '輸掉整個注碼' },
          { v: '0', zh: '不輸不贏' },
        ],
      },
    ],
    freeStart: '# 目標：p_up、p_down、p_tie ＝ 下一張漲／退／平潮的機率；ev_up ＝ 押漲每押 1 的期望值\n# 可用：rem_h3（1–9 剩餘張數）、ranks（1:9）。押漲賠 3 倍，遇平潮輸一半\n',
    concept: '不放回：翻開的牌從牌盒拿掉，剩下的張數就是下一張的機率。期望值＝贏的機率×賠率－輸的機率×1－平潮的機率×輸掉的那一半。',
    syntax: '用 ranks 做條件挑出格子（例如 rem_h3[ranks > 7]），sum() 加起來再除以 sum(rem_h3)。平潮那一項要乘上「輸掉的比例」。',
    check: (it) => {
      const u = one(get(it, 'p_up'))
      const e = one(get(it, 'ev_up'))
      if (u === null) return '請把漲的機率存進 p_up。'
      if (!close(u, p.up)) {
        if (close(u, (p.nUp + p.nTie) / p.n)) return `p_up 算出 ${fmt(u)}：把等於 7 的牌也算進漲了。等於 7 是平潮，不是漲。`
        if (close(u, p.dn)) return `p_up 算出 ${fmt(u)}：這是比 7 小的牌，那是退。`
        return `p_up 算出 ${fmt(u)}，跟牌盒對不上。挑出點數大於 7 的格子再除以總張數。`
      }
      if (e === null) return '請把押漲的期望值存進 ev_up。'
      if (close(e, evUp)) return true
      if (close(e, p.up * m - p.dn - p.tie)) return `ev_up 算出 ${fmt(e)}：平潮時押漲只輸一半，不是全輸。`
      if (close(e, p.up * m - p.dn)) return `ev_up 算出 ${fmt(e)}：漏了平潮。平潮那幾張開出來，押漲要輸一半。`
      return `ev_up 算出 ${fmt(e)}，跟紀錄對不上。贏的機率×3、減輸的機率、再減平潮輸掉的那一半。`
    },
    after:
      '# 三種下注每押 1 的期望值：0 以上才是正的\nev_down <- p_down * (1/3) - p_up - 0.5 * p_tie\nev_tie  <- 11 * p_tie - 1\nev_h3 <- c("漲" = ev_up, "退" = ev_down, "平潮" = ev_tie)\nbarplot(ev_h3, col = c("#6B2F2C", "#8A9095", "#B87333"), main = "H3 潮 7：每押 1 的期望值", ylab = "期望值")\nabline(h = 0, lty = 2, col = "#1D252D")',
  }
}

// ----------------------------------------------------------------- R2：H11 期望值最大的不該押最多
export function taskR2(counts: number[], tide: number, fUp: number): RTask {
  const p = probs(tide, counts)
  const evTie = 11 * p.tie - 1
  const fTie = evTie / 10
  return {
    id: 'ch3_r2',
    goal: 'H11 潮是 6：平潮的期望值比較高，該押多少？',
    logTitle: 'R 實作 2｜H11 潮 6：期望值與凱利比例',
    brief: {
      title: '期望值與凱利比例 ・ R 實作 2',
      lines: [
        `這一手兩注都是正的：押漲贏的機率 ${(p.up * 100).toFixed(1)}%；押平潮贏的機率只有 ${(p.tie * 100).toFixed(1)}%，但賠十倍。`,
        '凱利比例＝長期讓籌碼長得最快的下注比例。押漲的已經算好（f_up11），換妳算平潮的。',
      ],
      note: '平潮押 1 開中：拿回本金 1，再贏 10。',
    },
    setup: `# H11：潮 6，牌盒還剩 ${p.n} 張\nrem_h11 <- ${rVec(counts)}\np_up11 <- sum(rem_h11[ranks > 6]) / sum(rem_h11)\np_dn11 <- sum(rem_h11[ranks < 6]) / sum(rem_h11)\np_ti11 <- rem_h11[6] / sum(rem_h11)\nf_up11 <- ${rNum(fUp)}  # 押漲的凱利比例（艾達的追蹤器已算好）`,
    template:
      '# 平潮：開中拿回本金再贏 10，沒中輸 1\nev_tie <- ⟦pay⟧ * p_ti11 - 1\nev_up11 <- p_up11 * (5/3) - p_dn11 - 0.5 * p_ti11\n# 平潮注的凱利比例＝期望值 ÷ 賠率\nf_tie <- ev_tie / ⟦div⟧\nround(c("期望值・漲" = ev_up11, "期望值・平潮" = ev_tie), 4)\nround(c("凱利・漲" = f_up11, "凱利・平潮" = f_tie), 4)',
    blanks: [
      {
        id: 'pay',
        answer: '11',
        chips: [
          { v: '11', zh: '開中時拿回的總倍數（含本金）' },
          { v: '10', zh: '只算贏的部分' },
          { v: '1', zh: '本金' },
        ],
      },
      {
        id: 'div',
        answer: '10',
        chips: [
          { v: '10', zh: '平潮的賠率' },
          { v: '11', zh: '拿回的總倍數' },
          { v: '1', zh: '本金' },
        ],
      },
    ],
    freeStart: '# 目標：ev_tie ＝ 平潮每押 1 的期望值；f_tie ＝ 平潮的凱利比例（期望值 ÷ 賠率 10）\n# 可用：p_up11、p_dn11、p_ti11、f_up11\n',
    concept: '期望值看的是「平均」，凱利比例還看「多常贏」。平潮賠十倍但十次只中一次多，押重了，連輸幾手就回不來。',
    syntax: '開中時拿回 1＋10＝11 倍，所以 ev_tie ＝ 11 × p_ti11 − 1；平潮注的凱利比例＝期望值除以賠率 10。',
    check: (it) => {
      const e = one(get(it, 'ev_tie'))
      const f = one(get(it, 'f_tie'))
      if (e === null) return '請把平潮的期望值存進 ev_tie。'
      if (!close(e, evTie)) {
        if (close(e, 10 * p.tie - 1)) return `ev_tie 算出 ${fmt(e)}：只算了贏的 10，開中時本金也會拿回來，共 11 倍。`
        return `ev_tie 算出 ${fmt(e)}，跟紀錄對不上。開中拿回 11 倍、沒中輸 1。`
      }
      if (f === null) return '請把平潮的凱利比例存進 f_tie。'
      if (close(f, fTie)) return true
      if (close(f, evTie / 11)) return `f_tie 算出 ${fmt(f)}：除的是賠率（贏多少），不是拿回的總倍數。`
      if (close(f, evTie)) return `f_tie 算出 ${fmt(f)}：這還是期望值。凱利比例要再除以賠率。`
      return `f_tie 算出 ${fmt(f)}，跟紀錄對不上。`
    },
    after:
      '# 期望值最大的，不一定該押最多\ncmp11 <- c("期望值・漲" = ev_up11, "期望值・平潮" = ev_tie, "凱利・漲" = f_up11, "凱利・平潮" = f_tie)\nbarplot(cmp11, col = c("#6B2F2C", "#B87333", "#6B2F2C", "#B87333"), main = "H11 潮 6：期望值與凱利比例", ylab = "每押 1")\nabline(h = 0, lty = 2, col = "#1D252D")',
  }
}

// ----------------------------------------------------------------- R3：前 8 回合 binom.test
export function taskR3(rs: BlueRound[]): RTask {
  const r8 = rs.slice(0, 8)
  const obs = r8.filter((r) => r.win).length
  const pbar = r8.reduce((a, r) => a + r.w / r.n, 0) / 8
  const pv = obs > 0 ? pbinomFn(obs - 1, 8, pbar, false) : 1
  return {
    id: 'ch3_r3',
    goal: '藍廳前 8 回合：這麼會贏，算不算正常波動？',
    logTitle: 'R 實作 3｜藍廳前 8 回合：單邊二項檢定',
    brief: {
      title: '二項檢定 ・ R 實作 3',
      lines: [
        'blue8＝前 8 回合：奧斯卡喊的那一邊、公平發牌時那一邊會贏的機率（p_call）、有沒有贏（win）。',
        '把 8 回合的平均勝率當成每一手的勝率，問：公平發牌之下，贏這麼多次（或更多）的機率有多小？',
      ],
      note: 'alternative = "greater"：只問「贏得太多」這一邊。',
    },
    setup: `# 藍廳前 8 回合（本局實際喊注）\n${blueDfR('blue8', r8, false)}\nobs8 <- sum(blue8$win)\nn8 <- nrow(blue8)`,
    template:
      '# 8 回合平均下來，每回合公平發牌的勝率\np_bar8 <- ⟦fn⟧(blue8$p_call)\nexp8 <- sum(blue8$p_call)\n# 公平發牌下，贏 obs8 次或更多的機率\nbt8 <- ⟦test⟧(obs8, n8, p = p_bar8, alternative = "greater")\nbt8\nround(c("公平預期" = exp8, "實際" = obs8), 2)',
    blanks: [
      {
        id: 'fn',
        answer: 'mean',
        chips: [
          { v: 'mean', zh: '平均' },
          { v: 'sum', zh: '加總' },
          { v: 'max', zh: '最大值' },
        ],
      },
      {
        id: 'test',
        answer: 'binom.test',
        chips: [
          { v: 'binom.test', zh: '二項檢定：n 次裡成功幾次' },
          { v: 'chisq.test', zh: '卡方檢定：觀察次數 vs 期望次數' },
          { v: 't.test', zh: 't 檢定：平均數' },
        ],
      },
    ],
    freeStart: '# 目標：p_bar8 ＝ 前 8 回合的平均勝率；bt8 ＝ 單邊二項檢定（alternative = "greater"）的結果\n# 可用：blue8（8×4）、obs8、n8\n',
    concept: '二項檢定問的是：如果每回合真的只有這麼一點勝率，n 次裡贏這麼多次的機會有多大。p 值很小，代表「公平發牌」這個說法很難解釋眼前的結果。',
    syntax: 'binom.test(成功次數, 試驗次數, p = 每次成功機率, alternative = "greater")；結果裡的 p.value 就是那個機率。',
    check: (it) => {
      const pb = one(get(it, 'p_bar8'))
      if (pb === null) return '請把前 8 回合的平均勝率存進 p_bar8。'
      if (!close(pb, pbar)) {
        if (close(pb, pbar * 8)) return `p_bar8 算出 ${fmt(pb)}：這是 8 回合加起來的預期勝場，不是每一回合的勝率。`
        return `p_bar8 算出 ${fmt(pb)}，跟紀錄對不上。取 8 個 p_call 的平均。`
      }
      const bt = asList(it.env.get('bt8'))
      if (!bt) return '請把檢定結果存進 bt8。'
      const p = one(numValue(item(bt, 'p.value')))
      const method = item(bt, 'method')
      const name = method && method.t === 'chr' ? method.v[0] : ''
      if (!/binomial/i.test(name)) return `bt8 用的是「${name || '別的檢定'}」。問的是 8 次裡贏幾次，要用二項檢定。`
      if (p === null) return 'bt8 裡找不到 p 值。'
      if (close(p, pv, 1e-6)) return true
      return `bt8 的 p 值是 ${fmt(p, 5)}。檢查 p = p_bar8，以及 alternative = "greater"。`
    },
    after:
      '# 前 8 回合：公平發牌的預期勝場 vs 實際勝場\ncmp8 <- c("公平預期" = exp8, "實際勝場" = obs8)\nbarplot(cmp8, col = c("#8A9095", "#6B2F2C"), main = "藍廳前 8 回合：喊的那一邊贏了幾次", ylab = "勝場")',
  }
}

// ----------------------------------------------------------------- R4：藍廳精確尾機率＋主賭廳卡方
export function taskR4(rs: BlueRound[], hs: MainHand[]): RTask {
  const ps = rs.map((r) => r.w / r.n)
  const pb = pbDist(ps)
  const obs = rs.filter((r) => r.win).length
  const tail = pb.slice(obs).reduce((a, b) => a + b, 0)
  const pm = hs.reduce((a, h) => a + h.pWin, 0) / hs.length
  return {
    id: 'ch3_r4',
    goal: '藍廳 12 回合的尾機率，和主賭廳是不是公平',
    logTitle: 'R 實作 4｜藍廳精確尾機率與主賭廳公平對照',
    brief: {
      title: '精確尾機率與卡方檢定 ・ R 實作 4',
      lines: [
        'pb_blue＝公平發牌時，藍廳 12 回合贏 0 到 12 次的精確機率（每回合勝率不同，逐回合算出來的）；k_vals＝0:12。',
        'main21＝主賭廳每一注：公平的勝率 p_win 與有沒有贏。主賭廳是對照組：同一艘船、沒有努兒。',
      ],
      note: '卡方檢定把「實際贏幾次、輸幾次」跟「照勝率該贏幾次、輸幾次」比；p 值大，代表看不出不公平。',
    },
    setup: [
      '# 藍廳 12 回合（本局實際喊注）',
      blueDfR('blue12', rs, true),
      'obs_blue <- sum(blue12$win)',
      'k_vals <- 0:12',
      '# 公平發牌下贏 0–12 次的精確機率（Poisson-binomial：每回合勝率不同，逐回合卷積）',
      `pb_blue <- ${rVec(pb)}`,
      '# 主賭廳每一注（對照組）',
      mainDfR(hs),
      'p_main <- mean(main21$p_win)',
      'main_obs <- c(sum(main21$win), nrow(main21) - sum(main21$win))',
    ].join('\n'),
    template:
      '# 藍廳：公平發牌下，贏 obs_blue 次或更多的機率\np_pb <- sum(pb_blue[⟦tail⟧])\n# 主賭廳：實際輸贏次數 vs 照勝率該有的次數\nct_main <- ⟦chi⟧(main_obs, p = c(p_main, 1 - p_main))\nround(c("藍廳尾機率" = p_pb, "主賭廳 p 值" = ct_main$p.value), 6)\nct_main',
    blanks: [
      {
        id: 'tail',
        answer: 'k_vals >= obs_blue',
        chips: [
          { v: 'k_vals >= obs_blue', zh: '至少贏這麼多次' },
          { v: 'k_vals == obs_blue', zh: '剛好贏這麼多次' },
          { v: 'k_vals <= obs_blue', zh: '最多贏這麼多次' },
        ],
      },
      {
        id: 'chi',
        answer: 'chisq.test',
        chips: [
          { v: 'chisq.test', zh: '卡方檢定：觀察次數 vs 期望次數' },
          { v: 'binom.test', zh: '二項檢定：單一勝率' },
          { v: 't.test', zh: 't 檢定：平均數' },
        ],
      },
    ],
    freeStart: '# 目標：p_pb ＝ 藍廳公平發牌下至少贏 obs_blue 次的機率；ct_main ＝ 主賭廳的卡方適合度檢定\n# 可用：pb_blue、k_vals、obs_blue、main_obs、p_main\n',
    concept: '尾機率要把「這麼多次或更多」全部加起來，不是只看剛好那一格。主賭廳是對照組：如果主賭廳也不正常，可能是艾達的格子算錯；主賭廳正常，問題就在藍廳。',
    syntax: '用 k_vals 做條件挑出 pb_blue 的格子再 sum()；chisq.test(觀察次數, p = 機率向量)。',
    check: (it) => {
      const v = one(get(it, 'p_pb'))
      if (v === null) return '請把藍廳的尾機率存進 p_pb。'
      if (!close(v, tail, 1e-9)) {
        if (close(v, pb[obs], 1e-9)) return `p_pb 算出 ${fmt(v, 6)}：這是「剛好贏 ${obs} 次」。尾機率要把 ${obs} 次以上全部加起來。`
        if (close(v, pb.slice(0, obs + 1).reduce((a, b) => a + b, 0), 1e-9)) return `p_pb 算出 ${fmt(v, 6)}：這是「最多贏 ${obs} 次」，方向反了。`
        return `p_pb 算出 ${fmt(v, 6)}，跟紀錄對不上。`
      }
      const ct = asList(it.env.get('ct_main'))
      if (!ct) return '請把主賭廳的檢定結果存進 ct_main。'
      const method = item(ct, 'method')
      const name = method && method.t === 'chr' ? method.v[0] : ''
      if (!/Chi-squared/i.test(name)) return `ct_main 用的是「${name || '別的檢定'}」。比的是輸贏次數 vs 期望次數，用卡方檢定。`
      const n = hs.length
      const w = hs.filter((h) => h.win).length
      const e1 = n * pm
      const e2 = n * (1 - pm)
      const stat = (w - e1) ** 2 / e1 + (n - w - e2) ** 2 / e2
      const s = one(numValue(item(ct, 'statistic')))
      if (s !== null && close(s, stat, 1e-6)) return true
      return 'ct_main 的統計量跟紀錄對不上。檢查 p = c(p_main, 1 - p_main)。'
    },
    after:
      '# 公平發牌下藍廳 0–12 勝的分布：酒紅＝至少贏這麼多次\nbarplot(pb_blue, names.arg = k_vals, col = ifelse(k_vals >= obs_blue, "#6B2F2C", "#8A9095"), main = "公平發牌時，藍廳 12 回合會贏幾次", xlab = "勝場", ylab = "機率")',
  }
}

// ----------------------------------------------------------------- R5：table_audit 迴歸與殘差
export function taskR5(): RTask {
  const T = sp3().r_tasks.r5
  return {
    id: 'ch3_r5',
    goal: '12 場牌局：哪一張桌子離迴歸線最遠？',
    logTitle: 'R 實作 5｜12 場牌局總帳：簡單線性迴歸與殘差',
    brief: {
      title: '線性迴歸與殘差 ・ R 實作 5',
      lines: [
        'table_audit＝子午線號近五晚 12 場牌局：公平發牌下的預期勝場（exp_wins）與實際勝場（obs_wins）。第 12 筆是今晚。',
        '配一條迴歸線，算每一場離線多遠（殘差），找出離得最遠的那一場。',
      ],
      note: '殘差＝實際－迴歸線預測。公平的桌子都貼著線；被動過手腳的桌子會飄出去。',
    },
    template:
      '# 實際勝場對預期勝場的迴歸線\nfit <- ⟦mod⟧(obs_wins ~ exp_wins, data = table_audit)\nres <- ⟦res_fn⟧(fit)\nz_res <- res / sd(res)\n# 離線最遠（殘差絕對值最大）的是第幾場\noutlier_idx <- ⟦idx_fn⟧(abs(res))\nround(coef(fit), 4)\ntable_audit$table[outlier_idx]\nround(c("殘差" = unname(res[outlier_idx]), "z" = unname(z_res[outlier_idx]), "rstandard" = unname(rstandard(fit)[outlier_idx])), 3)',
    blanks: [
      {
        id: 'mod',
        answer: 'lm',
        chips: [
          { v: 'lm', zh: '線性迴歸' },
          { v: 'cor', zh: '相關係數' },
          { v: 'mean', zh: '平均' },
        ],
      },
      {
        id: 'res_fn',
        answer: 'residuals',
        chips: [
          { v: 'residuals', zh: '殘差：實際減預測' },
          { v: 'fitted', zh: '迴歸線上的預測值' },
          { v: 'coef', zh: '截距與斜率' },
        ],
      },
      {
        id: 'idx_fn',
        answer: 'which.max',
        chips: [
          { v: 'which.max', zh: '最大值在第幾個' },
          { v: 'max', zh: '最大值本身' },
          { v: 'which.min', zh: '最小值在第幾個' },
        ],
      },
    ],
    freeStart: '# 目標：fit ＝ obs_wins 對 exp_wins 的線性迴歸；res ＝ 殘差；outlier_idx ＝ 殘差絕對值最大的是第幾場\n# 可用：table_audit（12×4）\n',
    concept: '迴歸線描述「預期勝場多，實際勝場也多」的正常關係。殘差是每一場偏離這個關係的量；除以殘差的標準差，就知道離得有幾個標準差遠。',
    syntax: 'lm(y ~ x, data = 資料框) 配迴歸；residuals(fit) 取殘差；which.max(abs(res)) 找絕對值最大的位置。',
    check: (it) => {
      const fit = asList(it.env.get('fit'))
      if (!fit || fit.cls !== 'lm' || !fit.lm) return 'fit 需要是一條迴歸線（lm 的結果）。'
      if (fit.lm.yname !== 'obs_wins' || fit.lm.xname !== 'exp_wins') return '迴歸要用實際勝場（obs_wins）對預期勝場（exp_wins）：obs_wins ~ exp_wins。'
      const res = get(it, 'res')
      if (!res || res.length !== 12) return '請把殘差存進 res（12 個數字）。'
      if (!res.every((v, i) => close(v, T.residuals[i], 1e-6))) return 'res 跟迴歸殘差對不上：fitted() 是線上的預測值，coef() 是截距和斜率；殘差要用 residuals()。'
      const k = one(get(it, 'outlier_idx'))
      if (k === null) return '請把離線最遠的位置存進 outlier_idx。'
      if (k === T.outlier_idx) return true
      if (close(k, Math.max(...res.map(Math.abs)))) return `outlier_idx 算出 ${fmt(k, 3)}：這是最大的殘差本身，要的是「第幾場」。`
      return `outlier_idx 是 ${k}：那一場不是離線最遠的。記得先取絕對值，往下飄的也算。`
    },
    after:
      '# 12 場牌局：酒紅實線＝迴歸線，灰虛線＝公平線（實際＝預期）\nplot(table_audit$exp_wins, table_audit$obs_wins, pch = 19, col = ifelse(seq_len(nrow(table_audit)) == outlier_idx, "#6B2F2C", "#1D252D"),\n     xlim = c(2, 14), ylim = c(2, 14), main = "子午線號 12 場牌局：預期 vs 實際勝場", xlab = "公平發牌的預期勝場", ylab = "實際勝場")\nabline(fit, col = "#6B2F2C")\nabline(0, 1, lty = 2, col = "#8A9095")\ntext(table_audit$exp_wins[outlier_idx], table_audit$obs_wins[outlier_idx], labels = "藍廳(努兒)", pos = 4, col = "#6B2F2C")',
  }
}

// ----------------------------------------------------------------- R6：努兒模型的累積概似比
export function taskR6(rs: BlueRound[]): RTask {
  const steps = rs.map((r) => (r.win ? r.q / (r.w / r.n) : (1 - r.q) / (1 - r.w / r.n)))
  const cum: number[] = []
  steps.reduce((a, s) => {
    cum.push(a * s)
    return a * s
  }, 1)
  const total = cum[cum.length - 1]
  return {
    id: 'ch3_r6',
    goal: '努兒偷看頂兩張 vs 公平發牌：證據倍數有多高？',
    logTitle: 'R 實作 6｜努兒發第二張：12 回合累積概似比',
    brief: {
      title: '累積概似比 ・ R 實作 6',
      lines: [
        'blue12 多了一欄 q_noor：如果努兒偷看頂兩張、只要有一張讓奧斯卡贏就發那一張，喊的那一邊會贏的機率。',
        '每一回合：贏了，證據倍數＝q_noor ÷ p_call；輸了，＝(1 − q_noor) ÷ (1 − p_call)。把 12 回合連乘起來。',
      ],
      note: '倍數大於 1 支持「努兒放水」，小於 1 支持「公平發牌」。這跟第一章的線索倍率、第二章的判讀卡是同一件事。',
    },
    template:
      '# 每一回合的證據倍數：贏和輸要用不同的比\nlr_step <- ifelse(blue12$win == 1, ⟦win_lr⟧, (1 - blue12$q_noor) / (1 - blue12$p_call))\n# 一回合一回合累積起來\ncum_lr <- ⟦cum_fn⟧(lr_step)\ntotal_lr <- prod(lr_step)\nround(cum_lr, 2)\nround(total_lr, 2)',
    blanks: [
      {
        id: 'win_lr',
        answer: 'blue12$q_noor / blue12$p_call',
        chips: [
          { v: 'blue12$q_noor / blue12$p_call', zh: '努兒模型的勝率 ÷ 公平勝率' },
          { v: 'blue12$p_call / blue12$q_noor', zh: '公平勝率 ÷ 努兒模型的勝率' },
          { v: 'blue12$q_noor - blue12$p_call', zh: '兩個勝率相減' },
        ],
      },
      {
        id: 'cum_fn',
        answer: 'cumprod',
        chips: [
          { v: 'cumprod', zh: '逐項累乘' },
          { v: 'cumsum', zh: '逐項累加' },
          { v: 'prod', zh: '全部乘起來（只剩一個數）' },
        ],
      },
    ],
    freeStart: '# 目標：lr_step ＝ 每回合的證據倍數；cum_lr ＝ 逐回合累乘；total_lr ＝ 12 回合的總倍數\n# 可用：blue12（p_call、q_noor、win）\n',
    concept: '獨立的證據要相乘，不是相加。每一回合各自問一次「哪個解釋比較說得通」，乘起來就是整晚的證據倍數。',
    syntax: 'ifelse(條件, 成立時, 不成立時) 逐列選；cumprod() 逐項累乘，prod() 只給最後的總乘積。',
    check: (it) => {
      const l = get(it, 'lr_step')
      if (!l || l.length !== steps.length) return '請把每回合的證據倍數存進 lr_step（12 個數字）。'
      if (!l.every((v, i) => close(v, steps[i], 1e-9))) {
        const inv = rs.map((r, i) => (r.win ? (r.w / r.n) / r.q : steps[i]))
        if (l.every((v, i) => close(v, inv[i], 1e-9))) return '贏的回合倍數放反了：問的是「努兒放水」比「公平」更能解釋幾倍，努兒模型的勝率放分子。'
        return 'lr_step 跟紀錄對不上。贏的回合用 q_noor ÷ p_call。'
      }
      const c = get(it, 'cum_lr')
      if (!c) return '請把累積倍數存進 cum_lr。'
      if (c.length === 1 && close(c[0], total, 1e-9)) return 'cum_lr 只有一個數：prod() 直接給了總乘積。要看每一回合累積到哪裡，用逐項累乘。'
      if (c.length !== cum.length || !c.every((v, i) => close(v, cum[i], 1e-9 * Math.max(1, cum[i])))) return 'cum_lr 跟紀錄對不上：證據要累乘，不是累加。'
      const t = one(get(it, 'total_lr'))
      if (t === null || !close(t, total, 1e-9 * Math.max(1, total))) return '請把 12 回合的總倍數存進 total_lr。'
      return true
    },
    after:
      '# 12 回合累積證據倍數：灰虛線＝1（兩種解釋一樣好）\nplot(seq_along(cum_lr), cum_lr, type = "b", pch = 19, col = "#6B2F2C", main = "努兒偷看頂兩張 vs 公平發牌：累積證據倍數", xlab = "回合", ylab = "累積倍數")\nabline(h = 1, lty = 2, col = "#8A9095")',
  }
}
