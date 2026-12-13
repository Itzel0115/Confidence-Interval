// CH6 六階 Base R 任務（R1–R6）：只用 rmini.ts 既有內建（pbinom、log(x, base = 2)、pnorm、sqrt、sum、max、which.max、barplot、abline、round、c）。
// 每格 2–3 個帶白話副標的積木；setup 靜默載入環境（主控台保持乾淨），答對後三拍暫停再出圖。
// 檢核值與 sp6_model.py／verify_sp6.R 同一套公式。
import { CHECK_TOL, numValue } from '../../rlab/rmini'
import type { Interp, RDf, RVal } from '../../rlab/rmini'
import type { LogChunk, RMode, RTask } from '../../rlab/tasks'
import { MODE_LABEL } from '../../rlab/tasks'
import type { DemoState, GuestId, Habit, PlanGuest, Sp6Truth } from './core'
import { GUEST_SHORT, PLAN_GUESTS, ROUND_ATTR, WEIGHT, auditOrder, herQueue, kestrelScore, minimax, roundRank, scoreOf, thetaOf, ZONE_R1 } from './core'

const get = (it: Interp, name: string) => numValue(it.env.get(name))
const tol = () => Math.max(1e-6, CHECK_TOL.v)
const close = (a: number, b: number, t = tol()) => Math.abs(a - b) < t
const one = (v: number[] | null) => (v && v.length === 1 ? v[0] : null)
const vecClose = (v: number[] | null, w: number[]) => !!v && v.length === w.length && v.every((x, i) => close(x, w[i]))
const f3 = (x: number) => x.toFixed(3)
const rv = (xs: number[]) => `c(${xs.map((x) => String(x)).join(', ')})`
const rs = (xs: string[]) => `c(${xs.map((x) => `"${x}"`).join(', ')})`
const chr = (it: Interp, name: string): string | null => {
  const v = it.env.get(name)
  return v && v.t === 'chr' && v.v.length === 1 ? v.v[0] : null
}

export function ch6Env(): Map<string, RVal> {
  const env = new Map<string, RVal>()
  env.set('p_ok', { t: 'num', v: [0.9] })
  return env
}
const ENV_ORDER = ['post_r1', 'theta', 'p_collapse', 'exp_dmg', 'p_k', 'demo_tbl', 'm80', 'D80', 'audit_tbl', 'bits', 'p_safe_k', 'ochiai_tbl', 'och_raw', 'theta', 'post_r1', 'r_win', 'p_star', 'v_star', 'worst_die', 'guests', 'p_ok']
export function describeCh6(env: Map<string, RVal>): string[] {
  const out: string[] = []
  const short = (v: number) => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(3))
  for (const k of ENV_ORDER) {
    const v = env.get(k)
    if (!v || out.length >= 5) continue
    if (v.t === 'df') out.push(`${k} (${(v as RDf).nrow}×${(v as RDf).cols.length})`)
    else if (v.t === 'num') out.push(v.v.length === 1 ? `${k} = ${short(v.v[0])}` : v.v.length <= 3 ? `${k} ${v.v.map(short).join('/')}` : `${k} [${v.v.length}]`)
  }
  return out
}

// ----------------------------------------------------------------- R1：二項跨線機率與期望傷害（6A）
export function taskR1(): RTask {
  const pk = [3, 4, 5].map((n) => 1 - [0, 1, 2].reduce((s, k) => s + binom(k, n), 0))
  const pc = 0.81 + pk[0] * 0.18
  const ed = 5 * pk[0] + 3 * 0.9 + 2 * 0.9
  return {
    id: 'ch6_r1',
    goal: '送出前先驗算：克羅爾要幾個代幣才穩？參考配置的崩盤機率與期望傷害是多少？',
    logTitle: 'R 實作 1｜補登代幣：跨線機率與崩盤機率',
    brief: {
      title: '二項分配與期望值 ・ R 實作 1',
      lines: ['每一筆補登各有九成趕上八點同步。克羅爾要三筆全中才跨過 0.80，達斯克與佩爾各一筆就夠。', '崩盤規則：至少兩位荒謬對象被標，而且傷害合計五分以上。'],
      note: '想先看資料？切到「自由試跑」打 guests 或 dbinom(0:3, 3, 0.9)；試跑不計分。',
    },
    setup: [
      '# 補登代幣盤：need＝跨過 0.80 所需成功筆數（侍酒師三筆也跨不過，記成 99），w＝可信度傷害，s0＝週六分數',
      `guests <- data.frame(id = ${rs(['克羅爾', '達斯克', '佩爾', '范德堡', '羅許', '侍酒師'])},`,
      '                     need = c(3, 1, 1, 3, 1, 99), w = c(5, 3, 2, 3, 1, 3),',
      `                     s0 = ${rv(PLAN_GUESTS.map((g) => Number(kestrelScore(g, 0).toFixed(3))))})`,
    ].join('\n'),
    template:
      '# 至少 3 筆成功 ＝ 1 減掉「最多幾筆成功」的機率（補登 3、4、5 筆）\np_k <- 1 - pbinom(⟦q⟧, c(3, 4, 5), 0.9)\npK <- p_k[1]\npD <- 0.9\npP <- 0.9\n# 參考配置 克3＋達1＋佩1：三人裡至少兩人被標就崩盤\np_collapse <- pD * pP + pK * (2 * 0.9 * 0.1)\n# 期望傷害：每個人的傷害權重乘上他被標的機率\nexp_dmg <- ⟦dmg⟧\nround(c(p_k, p_collapse, exp_dmg), 4)',
    blanks: [
      {
        id: 'q',
        answer: '2',
        chips: [
          { v: '2', zh: '最多兩筆成功（差一筆）' },
          { v: '3', zh: '最多三筆成功' },
          { v: '0', zh: '一筆都沒成功' },
        ],
      },
      {
        id: 'dmg',
        answer: '5 * pK + 3 * pD + 2 * pP',
        chips: [
          { v: '5 * pK + 3 * pD + 2 * pP', zh: '權重乘上被標機率再相加' },
          { v: '5 + 3 + 2', zh: '三人的權重直接相加' },
          { v: '5 * pK', zh: '只算克羅爾' },
        ],
      },
    ],
    freeStart: '# 目標：p_k ＝ 克羅爾補登 3、4、5 筆時至少 3 筆成功的機率；p_collapse ＝ 克3＋達1＋佩1 的崩盤機率；exp_dmg ＝ 期望傷害\n# 可用：guests、pbinom(q, size, prob)\n',
    concept: '「至少三筆」等於一減掉「最多兩筆」。全押克羅爾雖然一定跨線，可是只有一位荒謬對象，崩盤機率是零。',
    syntax: 'pbinom(q, n, p) 是「最多 q 筆成功」的累積機率；c(3, 4, 5) 可以一次算三種代幣數。',
    check: (it) => {
      const p = get(it, 'p_k')
      if (!p || p.length !== 3) return '請把三種代幣數的跨線機率存成 p_k（三個數字）。'
      if (!vecClose(p, pk)) {
        if (close(p[0], 0)) return 'p_k 第一個是 0：pbinom(3, 3, 0.9) 已經是「最多三筆」的全部機率。差一筆就跨線，要減掉的是「最多兩筆」。'
        if (close(p[0], 1 - 0.1 ** 3)) return `p_k 第一個是 ${f3(p[0])}：這是「至少一筆」。克羅爾要三筆全中，該減掉的是最多兩筆。`
        return `p_k 算出 ${p.map(f3).join('、')}，跟盤面對不上。至少三筆 ＝ 1 − pbinom(2, n, 0.9)。`
      }
      const c = one(get(it, 'p_collapse'))
      if (c === null || !close(c, pc)) return '請保留 p_collapse 那一行。'
      const e = one(get(it, 'exp_dmg'))
      if (e === null) return '請把期望傷害存進 exp_dmg。'
      if (close(e, 10)) return 'exp_dmg 算出 10：那是三人全中的傷害。期望值要把每個人的權重乘上他被標的機率。'
      if (close(e, 5 * pk[0])) return `exp_dmg 只有 ${f3(e)}：漏了達斯克和佩爾。`
      if (!close(e, ed)) return `exp_dmg 算出 ${f3(e)}，跟盤面對不上。`
      return true
    },
    after:
      'p_all_k5 <- 0   # 全押克羅爾：一定跨線，但只有一位荒謬對象（m = 1），不會崩盤\nbarplot(c(p_collapse, p_all_k5), names.arg = c("克3+達1+佩1", "全押克5"), ylim = c(0, 1),\n        col = c("#3E6B53", "#6B2F2C"), main = "崩盤機率：至少兩位荒謬對象", ylab = "機率")\nabline(h = 0.70, lty = 2, col = "#6B2F2C")',
  }
}
function binom(k: number, n: number) {
  let c = 1
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i
  return c * 0.9 ** k * 0.1 ** (n - k)
}

// ----------------------------------------------------------------- R2：現場傷害核算與門檻靈敏度（6B）
export function taskR2(k: number[]): RTask {
  const ids: GuestId[] = ['O', 'K', 'D', 'P', 'V', 'S', 'R']
  const score = ids.map((g) => Number(scoreOf(g, k).toFixed(3)))
  const w = ids.map((g) => (g === 'O' ? 0 : g === 'S' ? 3 : WEIGHT[g as PlanGuest]))
  const absurd = ids.map((g) => (g === 'O' ? 0 : 1))
  const f80 = ids.map((_, i) => score[i] >= 0.8 && absurd[i] === 1)
  const m80 = f80.filter(Boolean).length
  const D80 = w.reduce((s, x, i) => s + (f80[i] ? x : 0), 0)
  const n50 = ids.filter((_, i) => score[i] >= 0.5 && absurd[i] === 1).length - m80
  return {
    id: 'ch6_r2',
    goal: '示範剛跑完：現在有幾位荒謬對象、傷害幾分？門檻改回 0.50 會多標到誰？',
    logTitle: 'R 實作 2｜晚宴示範：荒謬指認與門檻靈敏度',
    brief: {
      title: '邏輯向量與加總 ・ R 實作 2',
      lines: ['demo_tbl＝羅許剛才逐一掃描的七個人：score 是紅隼分數，w 是可信度傷害，absurd＝1 代表被標出來會很荒謬。', '奧斯卡本來就是羅許的示範品，不算荒謬對象。'],
      note: '補救牌要不要打，先看這一題的答案。',
    },
    setup: [
      '# 船長晚宴示範掃描（依羅許的座位表）：score＝紅隼分數、w＝可信度傷害、absurd＝被標會很荒謬',
      `demo_tbl <- data.frame(id = ${rs(ids.map((g) => GUEST_SHORT[g]))},`,
      `                       score = ${rv(score)},`,
      `                       w = ${rv(w)}, absurd = ${rv(absurd)})`,
    ].join('\n'),
    template:
      '# 今晚的門檻是多少？跨線而且荒謬的人才算數\nthr <- ⟦thr⟧\nflag80 <- demo_tbl$score >= thr & demo_tbl$absurd == 1\nm80 <- ⟦cnt⟧(flag80)\nD80 <- sum(demo_tbl$w[flag80])\n# 如果門檻改回簡報上的 0.50，會多標到幾個人？\nnew50 <- sum(demo_tbl$score >= 0.50 & demo_tbl$absurd == 1) - m80\nc(m80 = m80, D80 = D80, new50 = new50)',
    blanks: [
      {
        id: 'thr',
        answer: '0.80',
        chips: [
          { v: '0.80', zh: '今晚示範用的門檻' },
          { v: '0.50', zh: '簡報上寫的門檻' },
          { v: '0.978', zh: '奧斯卡的分數' },
        ],
      },
      {
        id: 'cnt',
        answer: 'sum',
        chips: [
          { v: 'sum', zh: '數 TRUE 有幾個' },
          { v: 'mean', zh: 'TRUE 佔幾成' },
          { v: 'length', zh: '總共幾列' },
        ],
      },
    ],
    freeStart: '# 目標：m80 ＝ 0.80 門檻下被標的荒謬對象人數；D80 ＝ 他們的傷害合計；new50 ＝ 改成 0.50 會多標的人數\n# 可用：demo_tbl$score、demo_tbl$w、demo_tbl$absurd\n',
    concept: '崩盤要兩件事同時成立：荒謬對象至少兩位，傷害合計至少五分。只差一點的時候，才值得打補救牌。',
    syntax: '兩個條件同時成立用 &；logical 向量可以直接拿來挑 w 裡對應的數字。',
    check: (it) => {
      const th = one(get(it, 'thr'))
      if (th !== null && close(th, 0.5)) return 'thr 用了 0.50：那是簡報上寫的門檻。羅許今晚示範用的是零點八零。'
      if (th !== null && !close(th, 0.8)) return `thr 是 ${f3(th)}：今晚示範用的門檻是 0.80。`
      const m = one(get(it, 'm80'))
      const D = one(get(it, 'D80'))
      const n = one(get(it, 'new50'))
      if (m === null) return '請把被標的荒謬人數存進 m80。'
      if (m !== m80) {
        if (m === m80 + 1 && score[0] >= 0.8) return `m80 算出 ${m}：把奧斯卡也算進去了。他是羅許的示範品，absurd 是 0。`
        if (m < 1 && m > 0) return 'm80 是一個比例：mean() 算的是佔幾成，要數人數用 sum()。'
        if (m === 7) return 'm80 是 7：length() 數的是全部列數。'
        return `m80 算出 ${m}，跟跑馬燈對不上。門檻用今晚的 0.80。`
      }
      if (D === null || D !== D80) return `D80 算出 ${D ?? '空'}：用 flag80 去挑 demo_tbl$w，再加總。`
      if (n === null || n !== n50) return '請保留 new50 那一行。'
      return true
    },
    after:
      'barplot(demo_tbl$score, names.arg = demo_tbl$id, ylim = c(0, 1), col = ifelse(flag80, "#6B2F2C", "#8A9095"),\n        main = "船長晚宴示範：紅隼分數", ylab = "score")\nabline(h = c(0.50, 0.80), lty = 2, col = "#6B2F2C")',
  }
}

// ----------------------------------------------------------------- R3：資訊意外度與清除期限常態近似（6C）
export function taskR3(demo: DemoState, d0: number): RTask {
  const fl = demo.fl
  const s0 = fl.map((g) => Number(kestrelScore(g, 0).toFixed(3)))
  const bits = s0.map((x) => -Math.log2(x))
  const firstBits = fl[bits.indexOf(Math.max(...bits))]
  const order = auditOrder(fl).filter((g) => g !== 'V')
  const nFirst = order.length ? herQueue([order[0]], demo.k).length : 0
  const meanT = 10 + 60 * nFirst + 30 * (nFirst >= 2 ? 1 : 0)
  const varT = nFirst * 16 * 3.75 ** 2
  const meanO = d0 + 70
  const varO = (2 * 20 ** 2) / 12
  const pSafe = 0.5 * erfc(-(meanO - meanT) / Math.sqrt(varT + varO) / Math.SQRT2)
  return {
    id: 'ch6_r3',
    goal: '她會先開誰的檔案？米洛在她開檔前回滾完的機率有多高？',
    logTitle: 'R 實作 3｜清除競速：意外程度與第一個期限',
    brief: {
      title: '資訊量與常態近似 ・ R 實作 3',
      lines: ['意外程度＝負的以 2 為底的對數（位元）：週六分數越低的人今晚被標，越不該出現，她越先查。', fl.includes('R') ? '例外：羅許本人被標時，她一定先查老闆。' : '她開工時間 d0 已經載入（秒，從 21:45 起算）。'],
      note: '回滾每筆平均 60 秒、標準差 15 秒；第二筆固定卡 30 秒索引鎖。兩張拖延卡各讓她停 25 到 45 秒。',
    },
    setup: [
      '# 被標的人與他們週六的紅隼分數（她當時自己試跑過）',
      `audit_tbl <- data.frame(id = ${rs(fl.map((g) => GUEST_SHORT[g]))}, s0 = ${rv(s0)})`,
      `n_first <- ${nFirst}   # 她第一份要查的檔案裡，米洛得回滾幾筆`,
      `d0 <- ${d0}   # 她開始開檔的秒數`,
    ].join('\n'),
    template:
      '# 意外程度（位元）：以 2 為底\nbits <- -log(audit_tbl$s0, base = ⟦b⟧)\nfirst_open <- audit_tbl$id[⟦fn⟧(bits)]\n# 第一個期限：米洛回滾完第一份檔 T，對上她開檔的時刻 O（用兩張拖延卡）\nmean_T <- 10 + 60 * n_first + 30 * (n_first >= 2)\nvar_T <- n_first * 16 * 3.75^2\nmean_O <- d0 + 2 * 35\nvar_O <- 2 * 20^2 / 12\np_safe_k <- pnorm((mean_O - mean_T) / sqrt(var_T + var_O))\nround(bits, 2)\nfirst_open\nround(p_safe_k, 4)',
    blanks: [
      {
        id: 'b',
        answer: '2',
        chips: [
          { v: '2', zh: '以 2 為底（位元）' },
          { v: '10', zh: '以 10 為底' },
          { v: 'exp(1)', zh: '自然對數' },
        ],
      },
      {
        id: 'fn',
        answer: 'which.max',
        chips: [
          { v: 'which.max', zh: '最意外的那一位' },
          { v: 'which.min', zh: '最不意外的那一位' },
        ],
      },
    ],
    freeStart: '# 目標：bits ＝ 每位被標者的意外程度；first_open ＝ 她第一個開的人；p_safe_k ＝ 第一個期限來得及的機率\n# 可用：audit_tbl$id、audit_tbl$s0、n_first、d0、log(x, base = 2)、pnorm()\n',
    concept: '她是精算師，不會照現在的高分排。原本最不可能被標的人今晚被標，資訊量最大，她第一個查。',
    syntax: 'log(x, base = 2) 是以 2 為底的對數；which.max(bits) 回傳最大那一格的位置。',
    check: (it) => {
      const b = get(it, 'bits')
      if (!b || b.length !== bits.length) return '請把每位被標者的意外程度存成 bits。'
      if (!vecClose(b, bits)) {
        if (vecClose(b, s0.map((x) => -Math.log10(x)))) return 'bits 用了以 10 為底。資訊量的單位是位元，以 2 為底。'
        if (vecClose(b, s0.map((x) => -Math.log(x)))) return 'bits 用了自然對數。位元要以 2 為底。'
        return 'bits 跟表對不上：意外程度是 −log(s0, base = 2)。'
      }
      const f = chr(it, 'first_open')
      if (f !== GUEST_SHORT[firstBits]) return f ? `first_open 是 ${f}：那是最不意外的人。她先查最不該出現的。` : '請保留 first_open 那一行。'
      const p = one(get(it, 'p_safe_k'))
      if (p === null || !close(p, pSafe)) return '請保留 p_safe_k 那一行。'
      return true
    },
    after: 'barplot(bits, names.arg = audit_tbl$id, col = "#6B2F2C", main = "意外程度（位元）：她先查最不該出現的人", ylab = "bits")',
  }
}
function erfc(x: number): number {
  // Numerical Recipes erfc（誤差 < 1.2e-7，只用於檢核容差）
  const z = Math.abs(x)
  const t = 1 / (1 + 0.5 * z)
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))))
  return x >= 0 ? r : 2 - r
}

// ----------------------------------------------------------------- R4：時移對齊與 Ochiai 吻合度（6D）
export function taskR4(t: Sp6Truth): RTask {
  const ds = ['B', 'C', 'E', 'F'] as const
  const sc = ds.map((d) => t.drives[d].scan)
  const all = sc.map((s) => s.all.M / Math.sqrt(s.all.n_call * s.all.n_q))
  const raw = sc.map((s) => s.raw.M / Math.sqrt(s.raw.n_call * s.raw.n_q))
  return {
    id: 'ch6_r4',
    goal: '四台硬碟各自對齊之後，哪一台真的只跟著原始資料查詢閃？',
    logTitle: 'R 實作 4｜主硬碟：時移對齊與 Ochiai 吻合度',
    brief: {
      title: '吻合度與篩選 ・ R 實作 4',
      lines: ['ochiai_tbl＝四台硬碟在最佳時移下的吻合筆數：m_all／n_all 用全部查詢，m_raw／n_raw 只用讀原始訂位表的查詢。', '吻合度＝吻合筆數除以根號（喊閃數乘查詢數），1 代表每一次都對上。'],
      note: '記憶體快取不用碰硬碟。主硬碟只會在她讀原始資料時閃。',
    },
    setup: [
      '# 四台硬碟在最佳時移 tau 下的吻合結果（喊閃與查詢誤差 ±0.3 秒內一對一配對）',
      `ochiai_tbl <- data.frame(drive = ${rs([...ds])},`,
      `                         m_all = ${rv(sc.map((s) => s.all.M))}, n_call = ${rv(sc.map((s) => s.all.n_call))}, n_all = ${rv(sc.map((s) => s.all.n_q))},`,
      `                         m_raw = ${rv(sc.map((s) => s.raw.M))}, n_raw = ${rv(sc.map((s) => s.raw.n_q))})`,
    ].join('\n'),
    template:
      'och_all <- ochiai_tbl$m_all / sqrt(ochiai_tbl$n_call * ochiai_tbl$n_all)\n# 只看讀原始資料的查詢：分母換成原始查詢的筆數\noch_raw <- ochiai_tbl$m_raw / sqrt(ochiai_tbl$n_call * ⟦nq⟧)\nmain_drive <- ochiai_tbl$drive[which.max(⟦v⟧)]\nround(och_all, 3)\nround(och_raw, 3)\nmain_drive',
    blanks: [
      {
        id: 'nq',
        answer: 'ochiai_tbl$n_raw',
        chips: [
          { v: 'ochiai_tbl$n_raw', zh: '原始資料查詢的筆數' },
          { v: 'ochiai_tbl$n_all', zh: '全部查詢的筆數' },
          { v: 'ochiai_tbl$m_raw', zh: '吻合筆數' },
        ],
      },
      {
        id: 'v',
        answer: 'och_raw',
        chips: [
          { v: 'och_raw', zh: '只看原始資料的吻合度' },
          { v: 'och_all', zh: '全部查詢的吻合度' },
        ],
      },
    ],
    freeStart: '# 目標：och_all、och_raw ＝ 四台硬碟兩種篩選下的吻合度；main_drive ＝ 只看原始資料時最吻合的那一台\n# 可用：ochiai_tbl 的 drive、m_all、n_call、n_all、m_raw、n_raw\n',
    concept: '查詢日誌每一筆查詢都寫一次，連快取也閃，所以用全部查詢比它最完美。只看原始資料，誘餌就露餡了。',
    syntax: '向量逐格相除；which.max() 找最大那一格的位置，再拿去挑 drive。',
    check: (it) => {
      const a = get(it, 'och_all')
      const r = get(it, 'och_raw')
      if (!vecClose(a, all)) return '請保留 och_all 那一行。'
      if (!r || !vecClose(r, raw)) {
        if (r && vecClose(r, sc.map((s) => s.raw.M / Math.sqrt(s.raw.n_call * s.all.n_q)))) return 'och_raw 的分母用了全部查詢數。只看原始資料時，分母也要換成原始查詢的筆數。'
        return 'och_raw 跟表對不上：m_raw ÷ √(n_call × n_raw)。'
      }
      const m = chr(it, 'main_drive')
      if (m === 'E') return 'main_drive 是 E：那是用全部查詢比出來的。E 連快取查詢都閃，它是查詢日誌，是誘餌。'
      if (m !== 'C') return '請用只看原始資料的吻合度挑出主硬碟。'
      return true
    },
    after:
      'barplot(rbind(och_all, och_raw), beside = TRUE, names.arg = ochiai_tbl$drive, ylim = c(0, 1.1),\n        col = c("#8A9095", "#3E6B53"), legend.text = c("全部查詢", "只看原始資料"), main = "四台硬碟的吻合度", ylab = "Ochiai")\nabline(h = 0.90, lty = 2, col = "#6B2F2C")',
  }
}

// ----------------------------------------------------------------- R5：拉普拉斯習慣模型與貝氏區碼更新（6E 第一回合）
export function taskR5(h: Habit): RTask {
  const th = thetaOf(h)
  const top = roundRank(th, 1)[0].o
  const opts = Object.keys(ROUND_ATTR[1])
  const prior = opts.map((o) => 0.1 + (o === top ? 0.7 : 0))
  const zone = ZONE_R1[top]
  const lik = opts.map((o) => (ZONE_R1[o] === zone ? 1 : 0))
  const lk = `lik_${zone}`
  const z = prior.reduce((s, p, i) => s + p * lik[i], 0)
  const post = prior.map((p, i) => (p * lik[i]) / z)
  const sc = opts.map((o) => ROUND_ATTR[1][o].reduce((s, a, i) => s * (a ? th[i] : 1 - th[i]), 1))
  return {
    id: 'ch6_r5',
    goal: '她照習慣部署：算出她的估計，再加上米洛截到的區碼，她這回合守哪一條？',
    logTitle: 'R 實作 5｜第一回合：拉普拉斯平滑與貝氏更新',
    brief: {
      title: '加一平滑與貝氏定理 ・ R 實作 5',
      lines: [`昨晚的追逐裡，奧斯卡往水邊 ${h.W}／${h.nW} 次、走員工通道 ${h.S}／${h.nS} 次、往下 ${h.D}／${h.nD} 次。她把它記成了表。`, `米洛截到保全頻道：「兩個人，${zone} 區。」一 A 與一 C 的終點在 B 區，一 B 在 D 區。`],
      note: '艾達對「她照習慣守最高分那條」有七成把握，剩下三成平均分給三條。',
    },
    setup: [
      '# 她手上的習慣資料：往水邊、員工通道、往下（k＝次數、n＝機會）',
      `habit_k <- c(${h.W}, ${h.S}, ${h.D})`,
      `habit_n <- c(${h.nW}, ${h.nS}, ${h.nD})`,
      '# 艾達的事前：七成把握她守習慣分數最高的那條，三成平均分給三條（依 1A、1B、1C）',
      `prior_r1 <- ${rv(prior.map((x) => Number(x.toFixed(10))))}`,
      `${lk} <- ${rv(lik)}   # 聽到「${zone} 區」：該條路的終點在 ${zone} 區才可能出現這句`,
    ].join('\n'),
    template:
      `# 加一平滑：次數很少時，別讓 5/6 直接變成「每一次」\ntheta <- (habit_k + ⟦a⟧) / (habit_n + 2)\nscore_1A <- theta[1] * theta[2] * theta[3]\nscore_1B <- theta[1] * (1 - theta[2]) * (1 - theta[3])\nscore_1C <- (1 - theta[1]) * (1 - theta[2]) * (1 - theta[3])\n# 聽到區碼之後：事前乘上可能性，再除以總和\npost_r1 <- (prior_r1 * ${lk}) / ⟦z⟧\nround(theta, 3)\nround(c(score_1A, score_1B, score_1C), 3)\nround(post_r1, 3)`,
    blanks: [
      {
        id: 'a',
        answer: '1',
        chips: [
          { v: '1', zh: '次數加一（加一平滑）' },
          { v: '0', zh: '直接用次數比例' },
          { v: '2', zh: '次數加二' },
        ],
      },
      {
        id: 'z',
        answer: `sum(prior_r1 * ${lk})`,
        chips: [
          { v: `sum(prior_r1 * ${lk})`, zh: '所有可能情況的總和' },
          { v: 'sum(prior_r1)', zh: '只加事前' },
          { v: `length(${lk})`, zh: '選項個數' },
        ],
      },
    ],
    freeStart: `# 目標：theta ＝ 三個習慣的加一平滑估計；post_r1 ＝ 聽到區碼後她守 1A、1B、1C 的機率\n# 可用：habit_k、habit_n、prior_r1、${lk}\n`,
    concept: '習慣分數只拿來排名，三條的分數加起來不是 1。真正的機率要用貝氏定理：事前乘上「聽到這句話」的可能性，再正規化。',
    syntax: '向量逐格運算；theta[1] 取第一格。',
    check: (it) => {
      const t = get(it, 'theta')
      if (!t || t.length !== 3) return '請把三個習慣的估計存成 theta。'
      if (!vecClose(t, th)) {
        if (vecClose(t, [h.W / (h.nW + 2), h.S / (h.nS + 2), h.D / (h.nD + 2)])) return 'theta 少加了分子的 1：加一平滑是 (k + 1) / (n + 2)。'
        if (vecClose(t, [(h.W + 2) / (h.nW + 2), (h.S + 2) / (h.nS + 2), (h.D + 2) / (h.nD + 2)])) return 'theta 分子加了 2：往水邊會超過 1。加一平滑是 (k + 1) / (n + 2)。'
        return 'theta 跟她的表對不上：(k + 1) / (n + 2)。'
      }
      const p = get(it, 'post_r1')
      if (!p || !vecClose(p, post)) {
        if (p && vecClose(p, prior.map((x, i) => x * lik[i]))) return 'post_r1 沒有正規化：加起來不是 1。要除以所有可能情況的總和。'
        if (p && vecClose(p, prior.map((x, i) => (x * lik[i]) / 3))) return `post_r1 除以了選項個數。正規化要除以 sum(prior_r1 * ${lk})。`
        return 'post_r1 跟貝氏更新對不上。'
      }
      if (!vecClose([one(get(it, 'score_1A')) ?? NaN, one(get(it, 'score_1B')) ?? NaN, one(get(it, 'score_1C')) ?? NaN], sc)) return '請保留三條路的習慣分數。'
      return true
    },
    after: 'barplot(post_r1, names.arg = c("守 1A", "守 1B", "守 1C"), ylim = c(0, 1), col = "#6B2F2C",\n        main = "聽到區碼之後：她這回合守哪一條", ylab = "機率")',
  }
}

// ----------------------------------------------------------------- R6：極小化極大混合策略與二十面骰（6E 第三回合）
export function taskR6(r4: boolean): RTask {
  const r = r4 ? [0.05, 0.05, 0.15] : [0.1, 0.05, 0.15]
  const mm = minimax(r)
  const faces = r4 ? [7, 7, 6] : [7, 6, 7]
  const pd = faces.map((x) => x / 20)
  const base = pd.reduce((s, p, i) => s + p * r[i], 0)
  const worst = Math.max(...pd.map((p, i) => p * (0.8 - r[i]) + base))
  return {
    id: 'ch6_r6',
    goal: '她猜得到我，猜不到骰子：理論最佳的守法是什麼？二十面骰能做到多接近？',
    logTitle: 'R 實作 6｜第三回合：極小化極大與二十面骰',
    brief: {
      title: '混合策略 ・ R 實作 6',
      lines: ['被她守住的出口，八成會被攔。沒被守的出口也有時窗風險 r_win：舷梯在收、補給船在解纜、引水梯在雨裡。', r4 ? '前門暗語讓前門的時窗風險從一成降成半成。' : '三個出口的時窗風險依序是前門、補給門、引水梯。'],
      note: '只要做任何一個確定的選擇，她守那裡時就是八成。骰子要讓她不論守哪裡，我們的最壞情況都一樣低。',
    },
    setup: [
      '# 三個出口（前門、補給門、引水梯）沒被守時錯過時窗的機率',
      `r_win <- ${rv(r)}`,
      `faces_ref <- ${rv(faces)}   # 二十面骰的分段（面數）`,
    ].join('\n'),
    template:
      '# 她守出口 b 時我們被攔的機率 ＝ p_b × (0.8 − r_b) ＋ Σ p × r；讓三個一樣大\na <- 0.8 - r_win\np_star <- (1 / a) / sum(⟦inv⟧)\nv_star <- 1 / sum(1 / a) + sum(p_star * r_win)\n# 二十面骰做得到的比例\np_die <- faces_ref / ⟦tot⟧\nworst_die <- max(p_die * a + sum(p_die * r_win))\nround(p_star, 3)\nround(c(v_star, worst_die), 4)',
    blanks: [
      {
        id: 'inv',
        answer: '1 / a',
        chips: [
          { v: '1 / a', zh: '和 a 成反比' },
          { v: 'a', zh: '和 a 成正比' },
          { v: 'r_win', zh: '照時窗風險分' },
        ],
      },
      {
        id: 'tot',
        answer: '20',
        chips: [
          { v: '20', zh: '骰子的總面數' },
          { v: '3', zh: '出口個數' },
          { v: 'sum(r_win)', zh: '時窗風險總和' },
        ],
      },
    ],
    freeStart: '# 目標：p_star ＝ 理論最佳的三出口比例；v_star ＝ 保證上限；worst_die ＝ faces_ref 這顆骰子的保證上限\n# 可用：r_win、faces_ref\n',
    concept: '任何確定的選擇，最壞都是八成。混合策略讓她怎麼守都一樣：比例和 0.8 − r 成反比。',
    syntax: 'max() 取三種守法裡最壞的那一個。',
    check: (it) => {
      const p = get(it, 'p_star')
      if (!p || !vecClose(p, mm.p_star)) {
        if (p && vecClose(p, mm.a.map((x) => x / mm.a.reduce((s, y) => s + y, 0)))) return 'p_star 和 a 成正比了：越容易被攔的出口反而給越多面。要跟 0.8 − r 成反比。'
        return 'p_star 跟理論解對不上：(1 / a) / sum(1 / a)。'
      }
      const v = one(get(it, 'v_star'))
      if (v === null || !close(v, mm.v_star)) return '請保留 v_star 那一行。'
      const w = one(get(it, 'worst_die'))
      if (w === null) return '請把骰子的保證上限存進 worst_die。'
      if (!close(w, worst)) return `worst_die 算出 ${f3(w)}：p_die 要除以骰子的總面數 20。`
      return true
    },
    after:
      'barplot(p_die * a + sum(p_die * r_win), names.arg = c("守3A", "守3B", "守3C"), ylim = c(0, 0.9), col = "#3E6B53",\n        main = "二十面骰：她守哪裡，我們被攔的機率", ylab = "機率")\nabline(h = c(v_star, 0.80), lty = 2, col = "#6B2F2C")',
  }
}

// ----------------------------------------------------------------- 匯出 sp6_session.R
export function buildSp6Script(chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string; line?: string }): string {
  const header = [
    '# =============================================================================',
    '# sp6_session.R ・ 《信賴區間》第六章《子午線》：本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    ...(meta.line ? [`# 本局路線：${meta.line}`] : []),
    '# 用法：Rscript sp6_session.R（圖存成 sp6_session_01.png …），或在 RStudio 中按 Source with Echo 逐段看輸出',
    '# 資料：全部是合成規則資料（紅隼分數函數、補登同步、晚宴掃描、硬碟閃爍、習慣計數），各段自帶本局實際數值',
    '# 變數對照（白話名／統計學名）：',
    '#   p_k        ＝ 至少 need 筆成功的機率（二項分配上尾）   exp_dmg ＝ 期望傷害（期望值）',
    '#   bits       ＝ 意外程度 −log2(s0)（資訊量，位元）       p_safe_k ＝ 第一個期限來得及的常態近似機率',
    '#   och_raw    ＝ 只看原始資料查詢的 Ochiai 吻合度         theta ＝ 加一平滑（拉普拉斯）估計',
    '#   post_r1    ＝ 聽到區碼後的貝氏後驗                      p_star、v_star ＝ 極小化極大混合策略與保證上限',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp6_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    '# 開場就在環境裡的常數：每一筆補登趕上八點同步的機率',
    'p_ok <- 0.9',
  ].join('\n')
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n')
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp6_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
