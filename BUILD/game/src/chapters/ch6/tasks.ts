// CH6 六階 Base R 任務（R1–R6）：只用 rmini.ts 既有內建（pbinom、log(x, base = 2)、pnorm、sqrt、sum、max、which.max、barplot、abline、round、c）。
// 每格 2–3 個帶白話副標的積木；setup 靜默載入環境（主控台保持乾淨），答對後三拍暫停再出圖。
// 檢核值與 sp6_model.py／verify_sp6.R 同一套公式。
import { CHECK_TOL, numValue } from '../../rlab/rmini'
import type { Interp, RDf, RVal } from '../../rlab/rmini'
import type { LogChunk, RMode, RTask } from '../../rlab/tasks'
import { MODE_LABEL } from '../../rlab/tasks'
import type { Alloc, DemoState, GuestId, Habit, PlanGuest, Sp6Truth } from './core'
import { GUEST_SHORT, PLAN_GUESTS, ROUND_ATTR, THR_LOW, WEIGHT, allocKey, allocLabel, allocTotal, auditOrder, demoFlags, emptyAlloc, herQueue, kestrelScore, minimax, REF_ALLOC, roundRank, scoreOf, thetaOf, ZONE_R1 } from './core'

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

// ----------------------------------------------------------------- R1：存根趕不趕得上與至少兩個人被認錯（6A）
/** alloc＝按下 R 的時候座位圖上的排法。要填的兩格與判題固定是克3＋達1＋佩1；程式後半段用同一套算法算玩家自己排的那一種 */
export function taskR1(alloc: Alloc = emptyAlloc()): RTask {
  const mine = allocTotal(alloc) > 0 && allocKey(alloc) !== allocKey(REF_ALLOC) ? allocLabel(alloc) : null
  const mineCode = mine
    ? '\n' +
      [
        `# 妳現在排的 ${mine}（順序：克、達、佩、范、羅、侍）`,
        `n_mine <- ${rv(PLAN_GUESTS.map((g) => alloc[g]))}`,
        'p_mine <- 1 - pbinom(guests$need - 1, n_mine, 0.9)',
        '# 扣掉沒有人、只有一個人，還有羅許配一個人（失控值不到 5）',
        'odds <- p_mine / (1 - p_mine)',
        'short <- 1 + sum(odds) + odds[5] * sum(odds[2:4])',
        'crash_mine <- 1 - prod(1 - p_mine) * short',
        'dmg_mine <- sum(guests$w * p_mine)',
        '# 依序是：拍賣垮掉的機會、平均失控值',
        'round(c(crash_mine, dmg_mine), 4)',
      ].join('\n')
    : ''
  const pk = [3, 4, 5].map((n) => 1 - [0, 1, 2].reduce((s, k) => s + binom(k, n), 0))
  const pc = 0.81 + pk[0] * 0.18
  const ed = 5 * pk[0] + 3 * 0.9 + 2 * 0.9
  return {
    id: 'ch6_r1',
    goal: '交給芬克之前先算：克羅爾要幾張存根才夠？克3＋達1＋佩1 這樣排，至少兩個人被認錯的機會有多大？平均失控值是多少？',
    logTitle: 'R 實作 1｜訂位存根：至少兩個人被認錯的機會',
    brief: {
      title: '每一張趕不趕得上 ・ R 實作 1',
      lines: ['每一張存根各有九成趕上八點抓訂位。克羅爾要 3 張都趕上才過 0.80，達斯克和佩爾 1 張就夠。', '拍賣會垮要兩件事：至少兩個人被認錯，且現場失控值達 5 以上。', mine ? `這一題先算克3＋達1＋佩1 這一種排法，程式後半段再算妳現在排的${mine}。算完以後，座位圖右下角會照妳排的即時算出來。` : '這一題先算克3＋達1＋佩1 這一種排法。算完以後，座位圖右下角會照妳排的即時算出來。'],
      note: '想先看資料？切到「自由試跑」打 guests 或 dbinom(0:3, 3, 0.9)；試跑不計分。',
    },
    setup: [
      '# 存根盤：need＝要幾張趕上才過 0.80（侍酒師 3 張也過不了，記成 99），w＝被認錯的失控值，s0＝星期六的分數',
      `guests <- data.frame(id = ${rs(['克羅爾', '達斯克', '佩爾', '范德堡', '羅許', '侍酒師'])},`,
      '                     need = c(3, 1, 1, 3, 1, 99), w = c(5, 3, 2, 3, 1, 3),',
      `                     s0 = ${rv(PLAN_GUESTS.map((g) => Number(kestrelScore(g, 0).toFixed(3))))})`,
    ].join('\n'),
    template:
      '# 至少 3 張趕上 ＝ 1 減掉「最多幾張趕上」的機會（放 3、4、5 張）\np_k <- 1 - pbinom(⟦q⟧, c(3, 4, 5), 0.9)\npK <- p_k[1]\npD <- 0.9\npP <- 0.9\n# 克3＋達1＋佩1：三個人裡至少兩個被認錯，拍賣就垮了\np_collapse <- pD * pP + pK * (2 * 0.9 * 0.1)\n# 平均失控值：每個人的失控值乘上他被認錯的機會\nexp_dmg <- ⟦dmg⟧\nround(c(p_k, p_collapse, exp_dmg), 4)' + mineCode,
    blanks: [
      {
        id: 'q',
        answer: '2',
        chips: [
          { v: '2', zh: '最多兩張趕上（差一張）' },
          { v: '3', zh: '最多三張趕上' },
          { v: '0', zh: '一張都沒趕上' },
        ],
      },
      {
        id: 'dmg',
        answer: '5 * pK + 3 * pD + 2 * pP',
        chips: [
          { v: '5 * pK + 3 * pD + 2 * pP', zh: '失控值乘上被認錯的機會再相加' },
          { v: '5 + 3 + 2', zh: '三個人的分數直接相加' },
          { v: '5 * pK', zh: '只算克羅爾' },
        ],
      },
    ],
    freeStart: '# 目標：p_k ＝ 克羅爾放 3、4、5 張時至少 3 張趕上的機會；p_collapse ＝ 克3＋達1＋佩1 至少兩個人被認錯的機會；exp_dmg ＝ 平均失控值\n# 可用：guests、pbinom(q, size, prob)\n' + (mine ? '\n' + mineCode : ''),
    concept: '「至少三張」等於一減掉「最多兩張」。五張都給克羅爾雖然一定過 0.80，可是只有他一個人被認錯，拍賣不會垮。',
    syntax: 'pbinom(q, n, p) 是「最多 q 張趕上」的機會；c(3, 4, 5) 可以一次算三種放法。',
    check: (it) => {
      const p = get(it, 'p_k')
      if (!p || p.length !== 3) return '請把三種放法的機會存成 p_k（三個數字）。'
      if (!vecClose(p, pk)) {
        if (close(p[0], 0)) return 'p_k 第一個是 0：pbinom(3, 3, 0.9) 已經是「最多三張」的全部機會。差一張就過不了，要減掉的是「最多兩張」。'
        if (close(p[0], 1 - 0.1 ** 3)) return `p_k 第一個是 ${f3(p[0])}：這是「至少一張」。克羅爾要 3 張都趕上，該減掉的是最多兩張。`
        return `p_k 算出 ${p.map(f3).join('、')}，跟盤面對不上。至少三張 ＝ 1 − pbinom(2, n, 0.9)。`
      }
      const c = one(get(it, 'p_collapse'))
      if (c === null || !close(c, pc)) return '請保留 p_collapse 那一行。'
      const e = one(get(it, 'exp_dmg'))
      if (e === null) return '請把平均失控值存進 exp_dmg。'
      if (close(e, 10)) return 'exp_dmg 算出 10：那是三個人都被認錯的分數。平均要把每個人的分數乘上他被認錯的機會。'
      if (close(e, 5 * pk[0])) return `exp_dmg 只有 ${f3(e)}：漏了達斯克和佩爾。`
      if (!close(e, ed)) return `exp_dmg 算出 ${f3(e)}，跟盤面對不上。`
      return true
    },
    after:
      'p_all_k5 <- 0   # 五張都給克羅爾：一定過 0.80，但只有一個人被認錯，拍賣不會垮\nbarplot(c(p_collapse, p_all_k5), names.arg = c("克3+達1+佩1", "全給克5"), ylim = c(0, 1),\n        col = c("#3E6B53", "#6B2F2C"), main = "至少兩個人被認錯的機會", ylab = "機會")\nabline(h = 0.70, lty = 2, col = "#6B2F2C")',
  }
}
function binom(k: number, n: number) {
  let c = 1
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i
  return c * 0.9 ** k * 0.1 ** (n - k)
}

// ----------------------------------------------------------------- R2：回條算九點半會認錯誰（6B）
export function taskR2(k: number[]): RTask {
  // 侍酒師不在座位表上；只有他的補登多到門檻 0.50 會點到他時才列進來（晚宴上改門檻真的會認錯他）
  const andre = demoFlags(k, THR_LOW).fl.includes('W')
  const ids: GuestId[] = ['O', 'K', 'D', 'P', 'V', 'S', 'R', ...(andre ? (['W'] as GuestId[]) : [])]
  const score = ids.map((g) => Number(scoreOf(g, k).toFixed(3)))
  const w = ids.map((g) => (g === 'O' ? 0 : g === 'S' ? 3 : WEIGHT[g as PlanGuest]))
  const absurd = ids.map((g) => (g === 'O' ? 0 : 1))
  const f80 = ids.map((_, i) => score[i] >= 0.8 && absurd[i] === 1)
  const m80 = f80.filter(Boolean).length
  const D80 = w.reduce((s, x, i) => s + (f80[i] ? x : 0), 0)
  const n50 = ids.filter((_, i) => score[i] >= 0.5 && absurd[i] === 1).length - m80
  return {
    id: 'ch6_r2',
    goal: '回條進來了：九點半紅隼會認錯幾個人、現場失控值有多少？門檻改成 0.50 會多認錯誰？',
    logTitle: 'R 實作 2｜回條：九點半會認錯誰',
    brief: {
      title: '挑出符合條件的人 ・ R 實作 2',
      lines: ['demo_tbl＝艾達用米洛的複製品照回條算出來的分數，九點半羅許會照座位一個一個掃。score 是紅隼分數，w 是被認錯的失控值，absurd＝1 代表這個人被點名會很離譜。', '奧斯卡本來就是羅許要示範的人，不算被認錯。'],
      note: '奧斯卡進餐廳以後要不要開口，先看這一題的答案。',
    },
    setup: [
      '# 回條算出來的分數（照羅許的座位表）：score＝紅隼分數、w＝失控值、absurd＝被點名會很離譜',
      `demo_tbl <- data.frame(id = ${rs(ids.map((g) => GUEST_SHORT[g]))},`,
      `                       score = ${rv(score)},`,
      `                       w = ${rv(w)}, absurd = ${rv(absurd)})`,
    ].join('\n'),
    template:
      '# 今晚的門檻是多少？過門檻而且離譜的人才算被認錯\nthr <- ⟦thr⟧\nflag80 <- demo_tbl$score >= thr & demo_tbl$absurd == 1\nm80 <- ⟦cnt⟧(flag80)\nD80 <- sum(demo_tbl$w[flag80])\n# 門檻改成簡報上 93% 用的 0.50，會多認錯幾個人？\nnew50 <- sum(demo_tbl$score >= 0.50 & demo_tbl$absurd == 1) - m80\nc(m80 = m80, D80 = D80, new50 = new50)',
    blanks: [
      {
        id: 'thr',
        answer: '0.80',
        chips: [
          { v: '0.80', zh: '今晚示範用的門檻' },
          { v: '0.50', zh: '簡報上 93% 用的門檻' },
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
    freeStart: '# 目標：m80 ＝ 門檻 0.80 時被認錯的人數；D80 ＝ 現場失控值總和；new50 ＝ 改成 0.50 會多認錯的人數\n# 可用：demo_tbl$score、demo_tbl$w、demo_tbl$absurd\n',
    concept: '拍賣會垮要兩件事同時成立：至少兩個人被認錯，加起來至少 5 分。只差一點的時候，才需要奧斯卡開口。',
    syntax: '兩個條件同時成立用 &；logical 向量可以直接拿來挑 w 裡對應的數字。',
    check: (it) => {
      const th = one(get(it, 'thr'))
      if (th !== null && close(th, 0.5)) return 'thr 用了 0.50：那是簡報上 93% 用的門檻。羅許今晚示範用的是 0.80。'
      if (th !== null && !close(th, 0.8)) return `thr 是 ${f3(th)}：今晚示範用的門檻是 0.80。`
      const m = one(get(it, 'm80'))
      const D = one(get(it, 'D80'))
      const n = one(get(it, 'new50'))
      if (m === null) return '請把被認錯的人數存進 m80。'
      if (m !== m80) {
        if (m === m80 + 1 && score[0] >= 0.8) return `m80 算出 ${m}：把奧斯卡也算進去了。他是羅許要示範的人，absurd 是 0。`
        if (m < 1 && m > 0) return 'm80 是一個比例：mean() 算的是佔幾成，要數人數用 sum()。'
        if (m === 7) return 'm80 是 7：length() 數的是全部列數。'
        return `m80 算出 ${m}，跟回條對不上。門檻用今晚的 0.80。`
      }
      if (D === null || D !== D80) return `D80 算出 ${D ?? '空'}：用 flag80 去挑 demo_tbl$w，再加總。`
      if (n === null || n !== n50) return '請保留 new50 那一行。'
      return true
    },
    after:
      'flag80 <- demo_tbl$score >= 0.80 & demo_tbl$absurd == 1\nbarplot(demo_tbl$score, names.arg = demo_tbl$id, ylim = c(0, 1), col = ifelse(flag80, "#6B2F2C", "#8A9095"),\n        main = "九點半：紅隼分數", ylab = "score")\nabline(h = c(0.50, 0.80), lty = 2, col = "#6B2F2C")',
  }
}

// ----------------------------------------------------------------- R3：她先翻誰與米洛來不來得及（6C）
export function taskR3(demo: DemoState, d0: number): RTask {
  const fl = demo.fl
  const s0 = fl.map((g) => Number(kestrelScore(g, 0).toFixed(3)))
  const bits = s0.map((x) => -Math.log2(x))
  const firstBits = fl[bits.indexOf(Math.max(...bits))]
  const order = auditOrder(fl).filter((g) => g !== 'V')
  const nFirst = order.length ? herQueue([order[0]], demo.k).length : 0
  // 羅許本人也被認錯：她先翻老闆的，不照多不該出現的順序；空格照樣考「誰最不該出現」，存在 most_odd
  const boss = fl.includes('R')
  const firstWho = boss ? 'R' : firstBits
  const meanT = 10 + 60 * nFirst + 30 * (nFirst >= 2 ? 1 : 0)
  const varT = nFirst * 16 * 3.75 ** 2
  const meanO = d0 + 70
  const varO = (2 * 20 ** 2) / 12
  const pSafe = 0.5 * erfc(-(meanO - meanT) / Math.sqrt(varT + varO) / Math.SQRT2)
  return {
    id: 'ch6_r3',
    goal: '海爾會先翻誰？米洛來不來得及在她翻到之前撤掉？',
    logTitle: 'R 實作 3｜撤單：她會先翻誰',
    brief: {
      title: '多不該出現 ・ R 實作 3',
      lines: ['多不該出現＝負的以 2 為底的對數：星期六分數越低、今晚卻被認錯的人，越不該出現，她越先翻。', fl.includes('R') ? '例外：羅許本人被認錯時，她一定先翻老闆的。' : '她開始翻的時間 d0 已經載入（秒，從 21:45 起算）。'],
      note: '米洛撤一筆平均 60 秒、標準差 15 秒；撤掉第一筆以後帳戶鎖住 30 秒。讓同桌的人拖住海爾，每次能讓她停 25 到 45 秒。',
    },
    setup: [
      '# 被認錯的人和他們星期六的紅隼分數（她當時自己試跑過）',
      `audit_tbl <- data.frame(id = ${rs(fl.map((g) => GUEST_SHORT[g]))}, s0 = ${rv(s0)})`,
      `n_first <- ${nFirst}   # 她第一個翻的人，米洛得撤幾筆`,
      `d0 <- ${d0}   # 她開始翻的秒數`,
    ].join('\n'),
    template:
      '# 多不該出現：以 2 為底\nbits <- -log(audit_tbl$s0, base = ⟦b⟧)\n@@OPEN@@# 第一個期限：米洛撤完她第一個翻的人 T，對上她翻到的時刻 O（拖住她兩次）\nmean_T <- 10 + 60 * n_first + 30 * (n_first >= 2)\nvar_T <- n_first * 16 * 3.75^2\nmean_O <- d0 + 2 * 35\nvar_O <- 2 * 20^2 / 12\np_safe_k <- pnorm((mean_O - mean_T) / sqrt(var_T + var_O))\nround(bits, 2)\nfirst_open\nround(p_safe_k, 4)'.replace('@@OPEN@@', boss ? 'most_odd <- audit_tbl$id[⟦fn⟧(bits)]\n# 例外：老闆也被認錯，她一定先翻他的\nfirst_open <- "羅許"\n' : 'first_open <- audit_tbl$id[⟦fn⟧(bits)]\n'),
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
          { v: 'which.max', zh: '最不該出現的那一位' },
          { v: 'which.min', zh: '最該出現的那一位' },
        ],
      },
    ],
    freeStart: '# 目標：bits ＝ 每個被認錯的人有多不該出現；first_open ＝ 她第一個翻的人；p_safe_k ＝ 米洛來得及撤完第一個人的機會\n# 可用：audit_tbl$id、audit_tbl$s0、n_first、d0、log(x, base = 2)、pnorm()\n',
    concept: '她是精算師，不會照今晚的分數排。星期六最不可能被點名的人今晚被點名，最不該出現，她第一個翻。',
    syntax: 'log(x, base = 2) 是以 2 為底的對數；which.max(bits) 回傳最大那一格的位置。',
    check: (it) => {
      const b = get(it, 'bits')
      if (!b || b.length !== bits.length) return '請把每個被認錯的人有多不該出現存成 bits。'
      if (!vecClose(b, bits)) {
        if (vecClose(b, s0.map((x) => -Math.log10(x)))) return 'bits 用了以 10 為底。這裡用以 2 為底。'
        if (vecClose(b, s0.map((x) => -Math.log(x)))) return 'bits 用了自然對數。這裡用以 2 為底。'
        return 'bits 跟表對不上：多不該出現是 −log(s0, base = 2)。'
      }
      const f = chr(it, 'first_open')
      const odd = chr(it, 'most_odd')
      if (boss && odd && odd !== GUEST_SHORT[firstBits]) return `most_odd 是 ${odd}：那是最該出現的人。最不該出現的是 bits 最大的那一位。`
      if (boss && f && f !== GUEST_SHORT.R) return `first_open 是 ${f}：這一局羅許本人也被認錯，她一定先翻老闆的。`
      if (f !== GUEST_SHORT[firstWho]) return f ? `first_open 是 ${f}：那是最該出現的人。她先翻最不該出現的。` : '請保留 first_open 那一行。'
      const p = one(get(it, 'p_safe_k'))
      if (p === null || !close(p, pSafe)) return '請保留 p_safe_k 那一行。'
      return true
    },
    after: 'barplot(bits, names.arg = audit_tbl$id, col = "#6B2F2C", main = "多不該出現：她先翻最不該出現的人", ylab = "bits")',
  }
}
function erfc(x: number): number {
  // Numerical Recipes erfc（誤差 < 1.2e-7，只用於檢核容差）
  const z = Math.abs(x)
  const t = 1 / (1 + 0.5 * z)
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))))
  return x >= 0 ? r : 2 - r
}

// ----------------------------------------------------------------- R4：對好時間與吻合度（6D）
export function taskR4(t: Sp6Truth): RTask {
  const ds = ['B', 'C', 'E', 'F'] as const
  const sc = ds.map((d) => t.drives[d].scan)
  const all = sc.map((s) => s.all.M / Math.sqrt(s.all.n_call * s.all.n_q))
  const raw = sc.map((s) => s.raw.M / Math.sqrt(s.raw.n_call * s.raw.n_q))
  return {
    id: 'ch6_r4',
    goal: '四顆硬碟對好時間以後，哪一顆只在她去硬碟拿資料時閃？',
    logTitle: 'R 實作 4｜主硬碟：哪一顆只在去硬碟拿資料時閃',
    brief: {
      title: '吻合度 ・ R 實作 4',
      lines: ['ochiai_tbl＝四顆硬碟對好時間以後跟查詢對上的筆數：m_all／n_all 用全部查詢，m_raw／n_raw 只用去硬碟拿的查詢。', '吻合度＝對上的筆數除以根號（奧斯卡喊的燈號數乘查詢數），1 代表每一次都對上。'],
      note: '從記憶體拿的查詢不用碰硬碟。主硬碟只會在她去硬碟拿資料時閃。每顆硬碟都用自己對得最準的秒數，左邊面板的數字是滑桿停的那個秒數，所以會不一樣。',
    },
    setup: [
      '# 四顆硬碟對好時間（奧斯卡晚了幾秒）以後的吻合結果（燈號和查詢差 0.3 秒內一對一配對）',
      `ochiai_tbl <- data.frame(drive = ${rs([...ds])},`,
      `                         m_all = ${rv(sc.map((s) => s.all.M))}, n_call = ${rv(sc.map((s) => s.all.n_call))}, n_all = ${rv(sc.map((s) => s.all.n_q))},`,
      `                         m_raw = ${rv(sc.map((s) => s.raw.M))}, n_raw = ${rv(sc.map((s) => s.raw.n_q))})`,
    ].join('\n'),
    template:
      'och_all <- ochiai_tbl$m_all / sqrt(ochiai_tbl$n_call * ochiai_tbl$n_all)\n# 只看去硬碟拿的查詢：分母換成這種查詢的筆數\noch_raw <- ochiai_tbl$m_raw / sqrt(ochiai_tbl$n_call * ⟦nq⟧)\nmain_drive <- ochiai_tbl$drive[which.max(⟦v⟧)]\nround(och_all, 3)\nround(och_raw, 3)\nmain_drive',
    blanks: [
      {
        id: 'nq',
        answer: 'ochiai_tbl$n_raw',
        chips: [
          { v: 'ochiai_tbl$n_raw', zh: '去硬碟拿的查詢筆數' },
          { v: 'ochiai_tbl$n_all', zh: '全部查詢的筆數' },
          { v: 'ochiai_tbl$m_raw', zh: '對上的筆數' },
        ],
      },
      {
        id: 'v',
        answer: 'och_raw',
        chips: [
          { v: 'och_raw', zh: '只看去硬碟拿的吻合度' },
          { v: 'och_all', zh: '全部查詢的吻合度' },
        ],
      },
    ],
    freeStart: '# 目標：och_all、och_raw ＝ 四顆硬碟兩種篩法的吻合度；main_drive ＝ 只看去硬碟拿的查詢時最吻合的那一顆\n# 可用：ochiai_tbl 的 drive、m_all、n_call、n_all、m_raw、n_raw\n',
    concept: '查詢紀錄每一筆查詢都寫一次，連從記憶體拿的也閃，所以用全部查詢比它最完美。只看去硬碟拿的，假的那顆就露出來了。',
    syntax: '向量逐格相除；which.max() 找最大那一格的位置，再拿去挑 drive。',
    check: (it) => {
      const a = get(it, 'och_all')
      const r = get(it, 'och_raw')
      if (!vecClose(a, all)) return '請保留 och_all 那一行。'
      if (!r || !vecClose(r, raw)) {
        if (r && vecClose(r, sc.map((s) => s.raw.M / Math.sqrt(s.raw.n_call * s.all.n_q)))) return 'och_raw 的分母用了全部查詢數。只看去硬碟拿的時候，分母也要換成這種查詢的筆數。'
        return 'och_raw 跟表對不上：m_raw ÷ √(n_call × n_raw)。'
      }
      const m = chr(it, 'main_drive')
      if (m === 'E') return 'main_drive 是 E：那是用全部查詢比出來的。E 連從記憶體拿的查詢都閃，它在記帳，不是主硬碟。'
      if (m !== 'C') return '請用只看去硬碟拿的吻合度挑出主硬碟。'
      return true
    },
    after:
      'barplot(rbind(och_all, och_raw), beside = TRUE, names.arg = ochiai_tbl$drive, ylim = c(0, 1.1),\n        col = c("#8A9095", "#3E6B53"), legend.text = c("全部查詢", "只看去硬碟拿的"), main = "四顆硬碟的吻合度", ylab = "吻合度")\nabline(h = 0.90, lty = 2, col = "#6B2F2C")',
  }
}

// ----------------------------------------------------------------- R5：她會守哪一條（6E 第一回合）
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
    goal: '照表算出她最可能守哪一條，再把米洛聽到的那一區算進去',
    logTitle: 'R 實作 5｜第一回合：她會守哪一條',
    brief: {
      title: '第一回合：她會守哪一條 ・ R 實作 5',
      lines: [`昨晚的追逐裡，奧斯卡往水邊 ${h.W}／${h.nW} 次、走員工通道 ${h.S}／${h.nS} 次、往下 ${h.D}／${h.nD} 次。艾達手上的紀錄跟她的一樣。`, `米洛聽到她說：「兩個人，去 ${zone} 區。」巷子和大樓梯走到底是 B 區，右舷甲板走到底是 D 區。`],
      note: '艾達覺得她大概七成會照這張表守分數最高的那條，剩下三成平均分給三條。',
    },
    setup: [
      '# 艾達手上的紀錄：往水邊、員工通道、往下（k＝次數、n＝機會）',
      `habit_k <- c(${h.W}, ${h.S}, ${h.D})`,
      `habit_n <- c(${h.nW}, ${h.nS}, ${h.nD})`,
      '# 艾達的事前：七成她照表守分數最高的那條，三成平均分給三條（依 1A、1B、1C）',
      `prior_r1 <- ${rv(prior.map((x) => Number(x.toFixed(10))))}`,
      `${lk} <- ${rv(lik)}   # 聽到「去 ${zone} 區」：那條路走到底在 ${zone} 區，才會聽到這句`,
    ].join('\n'),
    template:
      `# 加一平滑：次數很少時，別讓 5/5 直接變成「每一次」\ntheta <- (habit_k + ⟦a⟧) / (habit_n + 2)\nscore_1A <- theta[1] * theta[2] * theta[3]\nscore_1B <- theta[1] * (1 - theta[2]) * (1 - theta[3])\nscore_1C <- (1 - theta[1]) * (1 - theta[2]) * (1 - theta[3])\n# 聽到她派人去的那一區以後：事前乘上「會聽到這句」的機會，再除以總和\npost_r1 <- (prior_r1 * ${lk}) / ⟦z⟧\nround(theta, 3)\nround(c(score_1A, score_1B, score_1C), 3)\nround(post_r1, 3)`,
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
    freeStart: `# 目標：theta ＝ 三個習慣的估計（加一平滑）；post_r1 ＝ 聽到她派人去的那一區以後，她守 1A、1B、1C 的機會\n# 可用：habit_k、habit_n、prior_r1、${lk}\n`,
    concept: '照表算的分數只拿來排名，三條加起來不是 1。真正的機會要把事前乘上「會聽到這句話」的機會，再除以總和。',
    syntax: '向量逐格運算；theta[1] 取第一格。',
    check: (it) => {
      const t = get(it, 'theta')
      if (!t || t.length !== 3) return '請把三個習慣的估計存成 theta。'
      if (!vecClose(t, th)) {
        if (vecClose(t, [h.W / (h.nW + 2), h.S / (h.nS + 2), h.D / (h.nD + 2)])) return 'theta 少加了分子的 1：加一平滑是 (k + 1) / (n + 2)。'
        if (vecClose(t, [(h.W + 2) / (h.nW + 2), (h.S + 2) / (h.nS + 2), (h.D + 2) / (h.nD + 2)])) return 'theta 分子加了 2：每一次都往水邊的時候，會直接變成 1。加一平滑是 (k + 1) / (n + 2)。'
        return 'theta 跟艾達的表對不上：(k + 1) / (n + 2)。'
      }
      const p = get(it, 'post_r1')
      if (!p || !vecClose(p, post)) {
        if (p && vecClose(p, prior.map((x, i) => x * lik[i]))) return 'post_r1 沒有除以總和：加起來不是 1。要除以所有可能情況的總和。'
        if (p && vecClose(p, prior.map((x, i) => (x * lik[i]) / 3))) return `post_r1 除以了選項個數。要除以 sum(prior_r1 * ${lk})。`
        return 'post_r1 跟米洛聽到的那一區對不上。'
      }
      if (!vecClose([one(get(it, 'score_1A')) ?? NaN, one(get(it, 'score_1B')) ?? NaN, one(get(it, 'score_1C')) ?? NaN], sc)) return '請保留三條路的習慣分數。'
      return true
    },
    after: 'barplot(post_r1, names.arg = c("守 1A", "守 1B", "守 1C"), ylim = c(0, 1), col = "#6B2F2C",\n        main = "聽到她派人去的那一區以後：她守哪一條", ylab = "機會")',
  }
}

// ----------------------------------------------------------------- R6：骰子怎麼分（6E 第三回合）
export function taskR6(r4: boolean): RTask {
  const r = r4 ? [0.05, 0.05, 0.15] : [0.1, 0.05, 0.15]
  const mm = minimax(r)
  const faces = r4 ? [7, 7, 6] : [7, 6, 7]
  const pd = faces.map((x) => x / 20)
  const base = pd.reduce((s, p, i) => s + p * r[i], 0)
  const worst = Math.max(...pd.map((p, i) => p * (0.8 - r[i]) + base))
  return {
    id: 'ch6_r6',
    goal: '三個門該照什麼比例分？二十面骰能分得多接近？',
    logTitle: 'R 實作 6｜第三回合：骰子怎麼分',
    brief: {
      title: '讓她怎麼守都一樣 ・ R 實作 6',
      lines: ['她守住的門，八成會被攔。沒人守的門也可能來不及：登船口的跳板在收、補給船在解纜、引水梯在雨裡。', r4 ? '妳跟奧斯卡在電話裡約好走前門，前門來不及的機會從一成降到半成。' : 'r_win 是三個門來不及的機會，依序是前門、補給門、引水梯。'],
      note: '只挑一個門，她守那裡時就有八成會被攔。骰子要讓她不管守哪個門，我們最壞的情況都一樣低。',
    },
    setup: [
      '# 三個門（前門、補給門、引水梯）沒人守時也來不及的機會',
      `r_win <- ${rv(r)}`,
      `faces_ref <- ${rv(faces)}   # 二十面骰的分段（面數）`,
    ].join('\n'),
    template:
      '# 她守門 b 時我們被攔的機會 ＝ p_b × (0.8 − r_b) ＋ Σ p × r；讓三個一樣大\na <- 0.8 - r_win\np_star <- (1 / a) / sum(⟦inv⟧)\nv_star <- 1 / sum(1 / a) + sum(p_star * r_win)\n# 二十面骰分得到的比例\np_die <- faces_ref / ⟦tot⟧\nworst_die <- max(p_die * a + sum(p_die * r_win))\nround(p_star, 3)\nround(c(v_star, worst_die), 4)',
    blanks: [
      {
        id: 'inv',
        answer: '1 / a',
        chips: [
          { v: '1 / a', zh: '和 a 成反比' },
          { v: 'a', zh: '和 a 成正比' },
          { v: 'r_win', zh: '照來不及的機會分' },
        ],
      },
      {
        id: 'tot',
        answer: '20',
        chips: [
          { v: '20', zh: '骰子的總面數' },
          { v: '3', zh: '門的個數' },
          { v: 'sum(r_win)', zh: '來不及的機會加總' },
        ],
      },
    ],
    freeStart: '# 目標：p_star ＝ 排得最好時三個門的比例；v_star ＝ 排得最好時最壞會被攔的機會；worst_die ＝ faces_ref 這顆骰子最壞會被攔的機會\n# 可用：r_win、faces_ref\n',
    concept: '只挑一個門，最壞就是八成。交給骰子，讓她怎麼守都一樣：比例和 0.8 − r 成反比。',
    syntax: 'max() 取三種守法裡最壞的那一個。',
    check: (it) => {
      const p = get(it, 'p_star')
      if (!p || !vecClose(p, mm.p_star)) {
        if (p && vecClose(p, mm.a.map((x) => x / mm.a.reduce((s, y) => s + y, 0)))) return 'p_star 和 a 成正比了：越容易被攔的門反而給越多面。要跟 0.8 − r 成反比。'
        const sa = mm.a.reduce((s, y) => s + y, 0)
        if (p && vecClose(p, mm.a.map((x) => 1 / x / sa))) return 'p_star 加起來不是 1：分子是 1 / a，除的卻是 a 的總和。要除以 1 / a 的總和。'
        return 'p_star 跟排得最好的比例對不上：(1 / a) / sum(1 / a)。'
      }
      const v = one(get(it, 'v_star'))
      if (v === null || !close(v, mm.v_star)) return '請保留 v_star 那一行。'
      const w = one(get(it, 'worst_die'))
      if (w === null) return '請把骰子最壞會被攔的機會存進 worst_die。'
      if (!close(w, worst)) return `worst_die 算出 ${f3(w)}：p_die 要除以骰子的總面數 20。`
      return true
    },
    after:
      'a <- 0.8 - r_win\np_die <- faces_ref / 20\nbarplot(p_die * a + sum(p_die * r_win), names.arg = c("守前門", "守補給門", "守引水梯"), ylim = c(0, 0.9), col = "#3E6B53",\n        main = "二十面骰：她守哪個門，我們被攔的機會", ylab = "機會")\nabline(h = c(v_star, 0.80), lty = 2, col = "#6B2F2C")',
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
    '# 資料：全部是合成規則資料（紅隼分數、八點抓訂位、九點半的掃描、硬碟的燈、轉彎習慣），各段自帶本局實際數值',
    '# 變數對照：',
    '#   p_k        ＝ 至少 need 張存根趕上的機會（二項分配）    exp_dmg ＝ 平均現場失控值（期望值）',
    '#   bits       ＝ 多不該出現 −log2(s0)                     p_safe_k ＝ 米洛來得及撤完第一個人的機會（常態近似）',
    '#   och_raw    ＝ 只看去硬碟拿的查詢時的吻合度             theta ＝ 三個轉彎習慣的估計（加一平滑）',
    '#   post_r1    ＝ 聽到她派人去的那一區以後她守哪一條        p_star、v_star ＝ 骰子排得最好的比例、最壞會被攔的機會',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp6_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    '# 開場就在環境裡的常數：每一張存根趕上八點抓訂位的機會',
    'p_ok <- 0.9',
  ].join('\n')
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n')
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp6_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
