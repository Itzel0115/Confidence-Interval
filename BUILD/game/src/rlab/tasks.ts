// CH1 三段漸進式 R 實作（BUILD_SPEC v2.3 §4＋§8＋§9）：任務規格、前言卡、值導向回饋、與匯出用 sp1_session.R 產生器。
// 所有數值的「正確答案」都取自 sp1_truth.json（Python Fraction 精確解＋R 交叉驗證）。
// v2.3：去術語牆——變數改用一看就懂的 prob／score／clue_*／risk（統計學名退居註解）；
//       積木模式只顯示「當前那一格」的 2–3 個帶中文白話副標的選項；出站只親手寫 1 次與 R2 同款的向量 R。
import type { Cand, Ev, Truth } from '../data/types'
import { approxEq, dataFrame, near, numValue } from './rmini'
import type { Interp, RVal } from './rmini'

export type RMode = 'blocks' | 'cloze' | 'free'
export const MODE_LABEL: Record<RMode, string> = { blocks: '積木', cloze: '挖空', free: '自由' }
export const MODE_SUB: Record<RMode, string> = { blocks: '點選', cloze: '打字', free: '手寫' }

export interface RChip { v: string; zh: string }
export interface RBlank { id: string; answer: string; chips: RChip[] }
export interface RBrief { title: string; lines: string[]; note?: string }
export interface RTask {
  id: string
  goal: string
  logTitle: string
  /** 艾達的資料簡報（1–2 行白話；分數來源收進 note） */
  brief?: RBrief
  setup?: string
  warn?: string
  /** ⟦id⟧ 為空格（挖空／自由模式） */
  template: string
  /** 積木模式專用範本（可預填部分空格，只考核心概念格）；未出現的空格視為已填入正解 */
  blocksTemplate?: string
  blanks: RBlank[]
  concept?: string
  syntax?: string
  /** 永遠一鍵執行 */
  oneClick?: boolean
  /** 只在這些難度下一鍵執行（其餘難度出現空格） */
  oneClickIn?: RMode[]
  /** 自由模式的起始內容：乾淨目標註解＋可用變數（不含答案） */
  freeStart?: string
  runLabel?: string
  check: (it: Interp) => true | string
  /** 解出後自動執行的收尾（繪圖、狀態銜接），一併寫入 sp1_session.R */
  after?: string
  /** （CH2 起）每次判題後回呼：讓章節偵測特定誤區（例如放反敏感度與誤報率）並觸發演出 */
  probe?: (it: Interp, verdict: true | string) => void
  /** （CH2 起）R 執行錯誤時的專屬偵探回饋；回傳 null 則用預設訊息 */
  explainError?: (err: string, code: string) => string | null
  /** 挖空／自由模式以近似小數通過時的提示（預設通用句；CH1 出站倍率用分數提示、CH2 用 qt／qnorm 提示） */
  approxNote?: string
}

/** CH1 倍率皆為分數：近似小數通過時提醒改用分數 */
export const CH1_APPROX_NOTE = '# 近似小數也算對！不過用分數（例如 10/3）更精準——已改用精確分數重算，讓之後每一步都精確：'
export const BLANK_RE = /⟦(\w+)⟧/g
export const PAL = 'c("#B87333", "#3E6B53", "#6B2F2C")'
const CAND_ORDER: Cand[] = ['A', 'B', 'C']
const ZH: Record<Cand, string> = { A: '帽子', B: '綠圍巾', C: '灰風衣' }
export const CAND_NAMES_R = 'c("帽子", "綠圍巾", "灰風衣")'
const START_R = 'c("帽子" = 1, "綠圍巾" = 1, "灰風衣" = 3) / 5'

export const EV_NATURAL: Record<Ev, string> = {
  E1: '看口袋',
  E2: '查閘口監視器',
  E3: '叫奧斯卡看鞋',
  E4: '叫奧斯卡丟籌碼',
}
/** 線索倍率在 R 裡的白話變數名（統計稱概似比 LR）。 */
export const CLUE_VAR: Record<Ev, string> = { E1: 'clue_pocket', E2: 'clue_gate', E3: 'clue_shoes', E4: 'clue_chip' }

export const isOneClick = (t: RTask, mode: RMode) => !!t.oneClick || !!t.oneClickIn?.includes(mode)

const fracR = (s: string) => (s.endsWith('/1') ? s.slice(0, -2) : s)
/** ×2.25 (9/4)：小數＋分數並列 */
export const lrText = (frac: string) => {
  const f = fracR(frac)
  const [a, b] = f.split('/').map(Number)
  const v = b ? a / b : a
  return b ? `×${v.toFixed(2)} (${f})` : `×${v}`
}
const truthVec = (truth: Truth, ev: Ev) => truth.r_lab.evidence_vector[ev]
/** 具名倍率向量：c("帽子" = 1/6, "綠圍巾" = 9/4, "灰風衣" = 9/4) */
const vecR = (truth: Truth, key: string) =>
  `c(${truth.r_lab.vectors_exact[key].map((v, i) => `"${ZH[CAND_ORDER[i]]}" = ${fracR(v)}`).join(', ')})`

export function fillTemplate(tpl: string, values: Record<string, string>): string {
  return tpl.replace(BLANK_RE, (_, id: string) => values[id] || '___')
}
export const answers = (t: RTask) => Object.fromEntries(t.blanks.map((b) => [b.id, b.answer]))
export function solution(t: RTask): string {
  return fillTemplate(t.template, answers(t))
}
export const blankIds = (tpl: string) => [...tpl.matchAll(BLANK_RE)].map((m) => m[1])
/** 某難度下實際使用的範本 */
export const templateFor = (t: RTask, mode: RMode) => (mode === 'blocks' && t.blocksTemplate ? t.blocksTemplate : t.template)

/** 自由模式文字 → 嘗試反推回挖空格內容（切回挖空／積木時同步草稿）。 */
export function parseFree(t: RTask, text: string): Record<string, string> | null {
  const norm = (s: string) => s.replace(/[ \t]+/g, ' ').trim()
  const parts = t.template.split(BLANK_RE)
  let re = ''
  const ids: string[] = []
  parts.forEach((p, i) => {
    if (i % 2 === 0) re += norm(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*').replace(/\n/g, '\\s*')
    else {
      ids.push(p)
      re += '\\s*(.+?)\\s*'
    }
  })
  const m = new RegExp(`^${re}$`, 's').exec(norm(text))
  if (!m) return null
  const out: Record<string, string> = {}
  ids.forEach((id, i) => {
    const v = m[i + 1].trim()
    if (v !== '___') out[id] = v
  })
  return out
}

function get(it: Interp, name: string): number[] | null {
  return numValue(it.env.get(name))
}
function probs(truth: Truth, key: string, table: 'posteriors' | 'posteriors_independent_ref' = 'posteriors'): number[] {
  const p = truth.platform[table][key]
  return p ? CAND_ORDER.map((c) => p[c] ?? 0) : []
}
const pctTxt = (v: number) => `${(v * 100).toFixed(1)}%`
const norm = (v: number[]) => {
  const s = v.reduce((a, b) => a + b, 0)
  return v.map((x) => x / s)
}
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)

// ----------------------------------------------------------------- 初始環境
export function initialEnv(truth: Truth): Map<string, RVal> {
  const env = new Map<string, RVal>()
  env.set('tram_log', dataFrame([['day', truth.tram_log.day], ['delay_min', truth.tram_log.delay_min]]))
  return env
}

// ----------------------------------------------------------------- R 實作 1：sum() 數天數 vs mean() 算比例
export function taskTram(truth: Truth): RTask {
  const S = truth.tram_log.summary
  const late = S.late_count
  const rate = S.ontime_rate
  const n = S.n
  return {
    id: 'tram',
    goal: '回答奧斯卡：過去 90 天，七號車誤點幾天？準點率多少？',
    logTitle: 'R 實作 1｜七號車過去 90 天準點紀錄',
    brief: {
      title: '基本統計量 ・ R 實作 1',
      lines: [`tram_log＝七號車過去 ${n} 天誤點紀錄（晚 2 分鐘以上算誤點；最大延誤 ${S.max_delay} 分鐘）。`, '用 R 最常用的基本統計函式，算出「誤點幾天」和「準點率」。'],
    },
    setup:
      '# 七號車過去 90 天的延誤基本統計量（單位：分鐘）\nsummary(tram_log$delay_min)\n# 比較運算會把每天轉成 TRUE（誤點）或 FALSE（準點）：\nhead(tram_log$delay_min >= 2, 6)',
    template:
      '# 哪個函式數「有幾天」？哪個算「佔幾成」？\nlate_days <- ⟦cnt⟧(tram_log$delay_min >= 2)\nontime    <- ⟦rate⟧(tram_log$delay_min < 2)\nc("誤點天數" = late_days, "準點率" = round(ontime, 3))',
    blanks: [
      {
        id: 'cnt',
        answer: 'sum',
        chips: [
          { v: 'sum', zh: '加總（數 TRUE 有幾個）' },
          { v: 'mean', zh: '平均（TRUE 佔幾成）' },
          { v: 'length', zh: '總長度（全部幾天）' },
        ],
      },
      {
        id: 'rate',
        answer: 'mean',
        chips: [
          { v: 'mean', zh: '平均（TRUE 佔幾成）' },
          { v: 'sum', zh: '加總（數 TRUE 有幾個）' },
          { v: 'length', zh: '總長度（全部幾天）' },
        ],
      },
    ],
    freeStart:
      '# 目標：late_days ＝ 晚 2 分鐘以上（>= 2）的天數；ontime ＝ 準點（< 2）天數佔全部的比例\n# 可用：tram_log$delay_min（90 個數字）\n# 提示：比較運算會得到 TRUE/FALSE；試試 table()、summary() 探索\n',
    concept: '比較運算得到一串 TRUE / FALSE。把 TRUE 當 1、FALSE 當 0：全部加起來就是「幾天」，取平均就是「比例」。',
    syntax: '一格用加總函式、一格用平均函式；length() 只會回答「總共幾天」。',
    check: (it) => {
      const ld = get(it, 'late_days')
      const ot = get(it, 'ontime')
      const okL = !!ld && ld.length === 1 && near(ld[0], late)
      const okO = !!ot && ot.length === 1 && near(ot[0], rate)
      if (okL && okO) return true
      if (ld && ld.length === 1 && !okL) {
        if (ld[0] === n) return `late_days 算出 ${n}——length() 數的是向量總長度（全部 ${n} 天），不管 TRUE 還是 FALSE。要數 TRUE 有幾個，用 sum()。`
        if (Math.abs(ld[0] - late / n) < 1e-9) return `late_days 算出 ${ld[0].toFixed(3)}，這是「比例」不是「天數」——mean() 是平均；sum() 才會把 TRUE 當 1 加總成天數。`
        if (ld[0] === 1) return 'max() 只告訴你「至少有一天是 TRUE」；要數「有幾天」得把 TRUE 全部加起來。'
        return `late_days 算出 ${ld[0]}，和紀錄不符——門檻是 delay_min >= 2。`
      }
      if (ot && ot.length === 1 && !okO) {
        if (Math.abs(ot[0] - (n - late)) < 1e-9) return `ontime 算出 ${n - late}，這是準點的「天數」——要「比例」用 mean()（等於 ${n - late} / ${n}）。`
        if (ot[0] === n) return `ontime 算出 ${n}——length() 只回答總共幾天，不是準點的比例。`
        if (ot[0] === 1) return 'max() 只說「有準點的日子」；準點率要用 mean() 取 TRUE 的比例。'
        return `ontime 算出 ${ot[0]}；準點率應該介於 0 與 1 之間。`
      }
      return '請把結果存進 late_days（天數）與 ontime（比例）。'
    },
    after:
      '# 畫出 90 天誤點分布：酒紅＝晚 2 分鐘以上\nplot(tram_log$day, tram_log$delay_min, pch = 19, ylim = c(0, 5),\n     col = ifelse(tram_log$delay_min >= 2, "#6B2F2C", "#8A9095"),\n     main = sprintf("準點率 %.1f%%", 100 * mean(tram_log$delay_min < 2)), xlab = "day", ylab = "delay_min")\nabline(h = 2, lty = 2, col = "#6B2F2C")',
  }
}

// ----------------------------------------------------------------- R 實作 2：基本向量評分（貝氏更新）
const BAR = 'barplot(prob, ylim = c(0, 1), col = pal, main = "誰是真正的交貨人？")'

/** CH1_020 之後才執行：只定義 prob（20 / 20 / 60），不預先洩露任何線索倍率。 */
export function platformBaseline(): string {
  return [
    '# 奧斯卡的第一手觀察：只有灰風衣一直摸內袋（4 次）→ 基準佔比：灰風衣 60%、另兩人各 20%',
    `prob <- ${START_R}   # 目前評分佔比（統計稱先驗 prior）`,
    `pal  <- ${PAL}`,
    'round(prob, 3)',
    BAR,
  ].join('\n')
}
export const BASELINE_BRIEF: RBrief = {
  title: '基本向量評分 ・ 月台起點',
  lines: ['只憑「灰風衣摸了四次內袋」：先給三人基準佔比 prob（20% / 20% / 60%）。', '之後每查到一條線索，就用向量乘法幫三人重新計分。'],
}

/** 每條線索的來源說明（倍率從哪來）。 */
const EV_SOURCE: Record<'E2' | 'E3' | 'E4', { obs: string; calc: string; brief: string; note: string }> = {
  E2: {
    obs: '米洛的閘口監視器：綠圍巾、灰風衣從港區側進站，帽子從舊城側',
    calc: '交貨人 90% 走港區側、其他人 40% → 港區側 0.9 ÷ 0.4 = ×2.25 (9/4)；舊城側 0.1 ÷ 0.6 = ×0.17 (1/6)',
    brief: '閘口監視器：港區側進站的人權重 ×2.25 (9/4)、舊城側 ×0.17 (1/6)。',
    note: '交貨人 90% 走港區側、其他人 40% → 0.9 ÷ 0.4 = 9/4；舊城側 0.1 ÷ 0.6 = 1/6',
  },
  E3: {
    obs: '奧斯卡看鞋：綠圍巾、灰風衣穿久站的軟底黑鞋，帽子穿銀行硬底鞋',
    calc: '交貨人 90% 穿軟底鞋、其他人 30% → 軟底 0.9 ÷ 0.3 = ×3；硬底 0.1 ÷ 0.7 = ×0.14 (1/7)',
    brief: '看鞋：穿久站軟底鞋的人權重 ×3、硬底鞋 ×0.14 (1/7)。',
    note: '交貨人 90% 穿軟底鞋、其他人 30% → 0.9 ÷ 0.3 = 3；硬底 0.1 ÷ 0.7 = 1/7',
  },
  E4: {
    obs: '奧斯卡丟籌碼：只有綠圍巾的眼睛先落到地磚上',
    calc: '發牌員聽到籌碼落地 85% 會看、路人 15% → 看了 ×5.67 (17/3)；沒看 ×0.18 (3/17)',
    brief: '丟籌碼：本能看籌碼的人權重 ×5.67 (17/3)、沒看的人 ×0.18 (3/17)。',
    note: '發牌員 85% 會看、路人 15% → 0.85 ÷ 0.15 = 17/3；沒看 0.15 ÷ 0.85 = 3/17',
  },
}

/** 奧斯卡／米洛回報完畢後，才在 Console 定義這條線索的倍率向量。 */
export function defineEvidence(truth: Truth, ev: Ev): string {
  const s = EV_SOURCE[ev as 'E2' | 'E3' | 'E4']
  const vn = CLUE_VAR[ev]
  return `# ${s.obs}\n# 倍率：${s.calc}（統計稱概似比 LR）\n${vn} <- ${vecR(truth, truthVec(truth, ev))}`
}

function probCheck(truth: Truth, key: string, prevKey?: string, ev?: Ev): (it: Interp) => true | string {
  const want = probs(truth, key)
  return (it) => {
    const p = get(it, 'prob')
    if (approxEq(p, want)) return true
    if (p && p.length === 3) {
      if (approxEq(p, probs(truth, key, 'posteriors_independent_ref')))
        return '這正是「獨立連乘」的誤算——閘口和鞋子都在問「是不是賭場員工」，員工證據被重複計分了。'
      if (prevKey && ev) {
        const prev = probs(truth, prevKey)
        const lr = truth.r_lab.vectors[truthVec(truth, ev)]
        if (approxEq(p, norm(prev.map((x, i) => x + lr[i]))))
          return '用 + 是把倍率「加」上去——倍率的意思是「放大幾倍」，要用乘的：×2.25 就是可能性放大 2.25 倍。'
        if (approxEq(p, norm(prev.map((x, i) => x * (i === 1 ? 1 : 0)))) || p.filter((x) => Math.abs(x) < 1e-12).length === 2)
          return 'c(0, 1, 0) 等於直接把另外兩人歸零——單一條線索不是鐵證，倍率只會放大或縮小，不會武斷排除任何人。'
        if (approxEq(p, norm(prev.map((x) => x * x))))
          return 'prob 是目前機率，不是這條線索的倍率。要乘的是剛定義的 clue_ 向量。'
      }
      const s = sum(p)
      if (Math.abs(s - 3) < 1e-6) return 'prob 加總變成 3（300%）——mean() 是「平均」，除以平均會讓三人加總變 3。要除以總和才會回到 100%。'
      if (Math.abs(s - 1) > 1e-6) return `prob 加總是 ${s.toFixed(3)}，不是 1——length() 只是人數 3；要除以三人的總和才會回到 100%。`
      return `prob 算出 ${p.map(pctTxt).join(' / ')}，和這條線索的結果不符；乘上的倍率選對了嗎？`
    }
    return 'prob 應該是三個人的機率（長度 3 的向量）。'
  }
}

const OP_CHIPS: RChip[] = [
  { v: '*', zh: '乘（套用倍率）' },
  { v: '+', zh: '加（直接相加）' },
]
const SUM_CHIPS: RChip[] = [
  { v: 'sum', zh: '加總（讓合計＝100%）' },
  { v: 'mean', zh: '平均' },
  { v: 'length', zh: '人數（3 個）' },
]

/** 第一次主動線索：挖空 3 格（乘 vs 加、倍率 vs 武斷歸零、正規化）；積木預填線索名只考 2 格。 */
export function taskFirstUpdate(truth: Truth, ev: Ev, key: string, prevKey: string): RTask {
  const vn = CLUE_VAR[ev]
  const src = EV_SOURCE[ev as 'E2' | 'E3' | 'E4']
  const head = '# 讓線索倍率作用在目前的機率上，再讓三人加總回到 100%'
  const tail = '\nprob  <- score / ⟦norm⟧(score)   # 更新後的機率（統計稱後驗 posterior）\nround(prob, 3)'
  return {
    id: `upd1_${ev}`,
    approxNote: CH1_APPROX_NOTE,
    goal: `把「${EV_NATURAL[ev]}」寫進 R：更新三個人的機率`,
    logTitle: `R 實作 2｜第一次機率更新（${EV_NATURAL[ev]}）`,
    brief: { title: '艾達的資料簡報 ・ R 實作 2', lines: [src.brief, `${vn} 是這條線索的倍率：乘上去、再除以總和，三人加起來仍是 100%。`], note: src.note },
    setup: defineEvidence(truth, ev),
    template: `${head}\nscore <- prob ⟦op⟧ ⟦clue⟧${tail}`,
    blocksTemplate: `${head}\nscore <- prob ⟦op⟧ ${vn}${tail}`,
    blanks: [
      { id: 'op', answer: '*', chips: OP_CHIPS },
      {
        id: 'clue',
        answer: vn,
        chips: [
          { v: vn, zh: '這條線索的倍率' },
          { v: 'c(0, 1, 0)', zh: '直接把另兩人歸零' },
          { v: 'prob', zh: '目前機率（自己再乘一次）' },
        ],
      },
      { id: 'norm', answer: 'sum', chips: SUM_CHIPS },
    ],
    freeStart: `# 目標：用線索倍率 ${vn} 更新 prob（三人機率），更新後加總仍為 1\n# 可用：prob（目前機率）、${vn}（線索倍率）\n`,
    concept: '「目前的可能性 × 這條線索讓它放大幾倍」，再全部除以總和，讓三個人加起來回到 100%。',
    syntax: `乘法運算子 *；倍率向量 ${vn}；加總函式 sum。`,
    check: probCheck(truth, key, prevKey, ev),
    after: BAR,
  }
}

/** 第二次起的一般線索：積木＝一鍵覆核；挖空／自由＝1 格 which.max 找頭號目標。 */
export function taskOneClick(truth: Truth, ev: Ev, key: string): RTask {
  const vn = CLUE_VAR[ev]
  const p = truth.platform.posteriors[key]
  const top = CAND_ORDER.reduce((a, c) => ((p[c] ?? 0) > (p[a] ?? 0) ? c : a), 'A' as Cand)
  const base = probCheck(truth, key)
  const src = EV_SOURCE[ev as 'E2' | 'E3' | 'E4']
  return {
    id: `updn_${ev}`,
    approxNote: CH1_APPROX_NOTE,
    goal: `新線索「${EV_NATURAL[ev]}」到手——更新 prob，找出目前的頭號目標`,
    logTitle: `R 實作 2｜更新（${EV_NATURAL[ev]}）`,
    brief: { title: '艾達的資料簡報 ・ 線索更新', lines: [src.brief, '同樣兩步：乘上倍率、除以總和；再讓 R 直接說出誰最可能。'], note: src.note },
    setup: defineEvidence(truth, ev),
    template: `# ${EV_NATURAL[ev]}：同樣的步驟\nscore <- prob * ${vn}; prob <- score / sum(score)\nround(prob, 3)\nnames(⟦top⟧(prob))   # 目前的頭號目標是誰？`,
    blanks: [
      {
        id: 'top',
        answer: 'which.max',
        chips: [
          { v: 'which.max', zh: '找出最大的是「誰」' },
          { v: 'max', zh: '最大的「數值」（名字會掉）' },
          { v: 'sort', zh: '由小到大全部排好' },
        ],
      },
    ],
    oneClickIn: ['blocks'],
    freeStart: `# 目標：用 ${vn} 更新 prob，並印出目前機率最高的人名\n# 可用：prob、${vn}；names()、which.max()\nscore <- prob * ${vn}; prob <- score / sum(score)\n`,
    concept: 'max() 給的是最大值本身（名字會掉）；which.max() 給的是「第幾個」並保留名字。',
    syntax: '空格填「找出最大值位置」的函式 which.max。',
    runLabel: '執行 R 更新',
    check: (it) => {
      const b = base(it)
      if (b !== true) return b
      const lv = it.lastVisible
      if (!lv || lv.t === 'num') return true // 自由模式只更新 prob、沒印名字也接受
      if (lv.t === 'chr' && lv.v.length === 1 && lv.v[0] === ZH[top]) return true
      if (lv.t === 'null') return 'names(max(prob)) 是 NULL——max() 只回傳最大值本身，名字掉了；which.max() 才會保留名字。'
      if (lv.t === 'chr' && lv.v.length > 1) return 'sort() 會把三個人全部由小到大排好；只要頭號目標，用 which.max()。'
      return `prob 已更新；最後一行要印出機率最高者的名字（目前是「${ZH[top]}」）。`
    },
    after: BAR,
  }
}

/** 相依陷阱：閘口＋鞋子同時到手。setup 精簡 3 行印出「獨立連乘 6.75x vs 合併計算 3.14x」，再從 base 乘一次合併倍率。 */
export function taskDependent(truth: Truth, ev: Ev, key: string, prevKey: string, hasChip: boolean): RTask {
  const indepB = truth.r_lab.vectors.lr_gate[1] * truth.r_lab.vectors.lr_shoes[1]
  const jointB = truth.r_lab.vectors.joint_employ[1]
  const want = probs(truth, key)
  const prev = probs(truth, prevKey)
  const joint = truth.r_lab.vectors.joint_employ
  const head = '# 從還沒算過任何員工線索的起點 base 出發，只乘一次「合併倍率」'
  const tail = '\nprob  <- score / sum(score)\nround(prob, 3)'
  return {
    id: `dep_${ev}`,
    approxNote: CH1_APPROX_NOTE,
    goal: '相依警告：閘口和鞋子在問同一件事——改用合併倍率重新計算',
    logTitle: 'R 實作 2｜相依陷阱：閘口＋鞋子改用合併倍率',
    warn: 'Warning: 閘口與鞋子都在篩選「是不是賭場員工」，不可當成兩條獨立線索連乘',
    brief: {
      title: '艾達的資料簡報 ・ 相依陷阱',
      lines: [
        `員工幾乎一定「港區進站＋軟底鞋」兩樣都有：直接連乘是 ×${indepB.toFixed(2)}，合併計算只有 ×${jointB.toFixed(2)} (22/7)——灌水逾 2 倍。`,
        `base＝還沒算進員工線索的起點${hasChip ? '（已含丟籌碼）' : '（只看口袋）'}。`,
      ],
      note: '聯合表：兩樣同時出現 交貨人 0.88 vs 其他人 0.28 → 22/7；都沒有 0.08 vs 0.58 → 4/29',
    },
    setup: [
      defineEvidence(truth, ev),
      `clue_both <- ${vecR(truth, 'joint_employ')}   # 閘口＋鞋子一起看的合併倍率`,
      'round(rbind("獨立連乘" = clue_gate * clue_shoes, "合併計算" = clue_both), 2)',
      `base <- ${START_R}${hasChip ? ' * clue_chip' : ''}   # 還沒算員工線索的起點`,
    ].join('\n'),
    template: `${head}\nscore <- ⟦from⟧ * ⟦lr⟧${tail}`,
    blocksTemplate: `${head}\nscore <- base * ⟦lr⟧${tail}`,
    blanks: [
      {
        id: 'from',
        answer: 'base',
        chips: [
          { v: 'base', zh: '還沒算員工線索的起點' },
          { v: 'prob', zh: '目前機率（已含一次員工線索）' },
        ],
      },
      {
        id: 'lr',
        answer: 'clue_both',
        chips: [
          { v: 'clue_both', zh: `合併倍率 ×${jointB.toFixed(2)}` },
          { v: 'clue_gate * clue_shoes', zh: `兩條各乘一次 ×${indepB.toFixed(2)}` },
        ],
      },
    ],
    freeStart: '# 目標：用合併倍率重新算 prob（員工資訊只能算一次）\n# 可用：base、clue_both、prob（已含一次員工線索）\n',
    concept: '兩條線索若在回答同一個問題，就不能各自相乘——要用「兩個一起出現」的合併倍率，而且只乘一次。',
    syntax: '起點用 base；倍率用 clue_both。',
    check: (it) => {
      const p = get(it, 'prob')
      if (approxEq(p, want)) return true
      if (p && p.length === 3) {
        if (approxEq(p, norm(prev.map((x, i) => x * joint[i]))))
          return '這樣員工資訊會被算三次！prob 裡已經算過一次閘口或鞋子，合併倍率又把兩樣都算進去——要從 base 出發。'
        if (approxEq(p, probs(truth, key, 'posteriors_independent_ref')))
          return `這正是「重複連乘」：clue_gate * clue_shoes 是 ×${indepB.toFixed(2)}，真實只有 ×${jointB.toFixed(2)}——同一件事被算了兩次，員工證據灌水了。`
        return `prob 算出 ${p.map(pctTxt).join(' / ')}，和合併計算的結果不符。`
      }
      return 'prob 應該是三個人的機率（長度 3 的向量）。'
    },
    after:
      'indep <- base * clue_gate * clue_shoes; indep <- indep / sum(indep)   # 重複連乘的誤算（對照）\ncmp <- rbind("合併計算（正確）" = prob, "重複連乘（灌水）" = indep)\nround(cmp, 3)\nbarplot(cmp, beside = TRUE, ylim = c(0, 1), col = c("#3E6B53", "#B87333"), legend.text = TRUE, main = "合併計算 vs 重複連乘")',
  }
}

/** 6B 補救：排除錯誤對象（先補 names 防呆，再歸零並正規化），用 lab.exec() 即時刷新圖表。 */
export function remedyNote(truth: Truth, excluded: Cand): string {
  void truth
  return [
    `# 排除錯誤對象後重新正規化（${ZH[excluded]}不是交貨人）`,
    `names(prob) <- ${CAND_NAMES_R}`,
    `prob["${ZH[excluded]}"] <- 0; prob <- prob / sum(prob)`,
    'round(prob, 3)',
    BAR,
  ].join('\n')
}
export function remedyChipNote(truth: Truth): string {
  return [
    '# 車門口補救：丟籌碼，只有發牌員會看（看了 ×5.67 (17/3)、沒看 ×0.18 (3/17)）',
    `clue_chip <- ${vecR(truth, 'lr_chip')}`,
    `names(prob) <- ${CAND_NAMES_R}`,
    'score <- prob * clue_chip; prob <- score / sum(score)',
    'round(prob, 3)',
    BAR,
  ].join('\n')
}

// ----------------------------------------------------------------- 出站（方案 1）：與 R2 同款的 2 行向量寫法
const PLOT_PATH =
  'plot(path, type = "b", pch = 19, ylim = c(0, 1), col = "#6B2F2C", main = sprintf("被跟機率 %.1f%%", 100 * path[length(path)]), xlab = "回報", ylab = "被跟機率")\nabline(h = 0.5, lty = 2, col = "#6B2F2C")'
export const EXIT_FRAC: Record<'N' | 'R' | 'S', string> = { N: '4/7', R: '10/3', S: '15/11' }

export function taskExitRisk(truth: Truth, cls: 'R' | 'S'): RTask {
  const lr = EXIT_FRAC[cls]
  const want = truth.exit.sequences[cls === 'R' ? 'arcade_R' : 'arcade_S'][0]
  const otherCls = cls === 'R' ? 'S' : 'R'
  const other = truth.exit.sequences[cls === 'R' ? 'arcade_S' : 'arcade_R'][0]
  const label = truth.exit.class_label[cls]
  return {
    id: `exit_${cls}`,
    approxNote: CH1_APPROX_NOTE,
    goal: '和算嫌疑人一模一樣：把兩支監視器的判讀寫進 R，看被跟機率有沒有衝破 50%',
    logTitle: `出站｜CAM-01 ＋ CAM-02 判讀（${label}）`,
    brief: {
      title: '艾達的資料簡報 ・ 出站',
      lines: [`同一套寫法：被跟 25% / 沒被跟 75% 乘上倍率、再除以總和。妳判讀為「${label}」：${lrText(lr)}。`],
      note: '重複目擊：真被跟的人 20% 會被兩支鏡頭拍到、沒被跟只有 6% → 10/3；單次可疑 0.30 ÷ 0.22 = 15/11',
    },
    template:
      '# 和剛才算嫌疑人一模一樣：把「被跟 25% / 沒被跟 75%」乘上倍率再除以總和\nrisk  <- c("被跟" = 0.25, "沒被跟" = 0.75)\nscore <- risk * c(⟦lr⟧, 1)\nrisk  <- score / ⟦norm⟧(score)\nround(risk["被跟"], 3)',
    blanks: [
      {
        id: 'lr',
        answer: lr,
        chips: [
          { v: '10/3', zh: '重複目擊 ×3.3' },
          { v: '15/11', zh: '單次可疑 ×1.4' },
        ],
      },
      {
        id: 'norm',
        answer: 'sum',
        chips: [
          { v: 'sum', zh: '加總（讓兩項合計＝100%）' },
          { v: 'mean', zh: '平均' },
        ],
      },
    ],
    freeStart: `# 目標：risk ＝ c(被跟, 沒被跟) 在這次判讀（${label}）之後的機率\n# 可用：起點 被跟 0.25 / 沒被跟 0.75；倍率 重複目擊 10/3、單次可疑 15/11\n`,
    concept: '和月台上一樣：可能性 × 倍率，再除以總和。只有「被跟」這一項要乘倍率，「沒被跟」乘 1。',
    syntax: `倍率填 ${lr}；正規化用 sum。`,
    runLabel: '執行 R',
    check: (it) => {
      const r = get(it, 'risk')
      if (r && r.length === 2 && approxEq([r[0]], [want]) && approxEq([r[0] + r[1]], [1])) return true
      if (r && r.length === 2) {
        if (approxEq([r[0]], [other]))
          return `妳把兩支鏡頭判讀為「${label}」，倍率要用 ${lr}（${truth.exit.class_label[otherCls]}才是 ${EXIT_FRAC[otherCls]}）。`
        const s = r[0] + r[1]
        if (Math.abs(s - 2) < 1e-6) return 'risk 加總變成 2（200%）——除以平均會讓兩項加總變 2。要除以總和（sum）。'
        if (Math.abs(s - 1) > 1e-6) return `risk 加總是 ${s.toFixed(3)}，不是 1——要除以兩項的總和。`
        return `被跟機率算出 ${pctTxt(r[0])}；倍率要對應妳的判讀「${label}」。`
      }
      return 'risk 應該是「被跟／沒被跟」兩個機率（長度 2 的向量）。'
    },
    after: `path <- c(0.25, risk[["被跟"]])   # 被跟機率的折線\ncat(sprintf("小知識：統計學把 p / (1 - p) 叫做「勝算 odds」：%.3f / %.3f = %.2f\\n", risk[["被跟"]], risk[["沒被跟"]], risk[["被跟"]] / risk[["沒被跟"]]))\n${PLOT_PATH}`,
  }
}

/** 逃脫實況：每推進一段，背景靜默把同款向量更新寫進 Console 與 sp1_session.R。 */
export function exitUpdateCode(truth: Truth, title: string, classes: ('N' | 'R')[]): string {
  const lines = classes.map(
    (c) => `risk <- risk * c(${EXIT_FRAC[c]}, 1); risk <- risk / sum(risk); path <- c(path, risk[["被跟"]])   # ${truth.exit.class_label[c]} ${lrText(EXIT_FRAC[c])}`,
  )
  return `# ${title}\n${lines.join('\n')}\nround(path, 3)\n${PLOT_PATH}`
}

// ----------------------------------------------------------------- 環境變數條（精簡換行，最多 5 個核心變數）
const ENV_PRIORITY = ['risk', 'path', 'prob', 'base', 'clue_both', 'clue_chip', 'clue_shoes', 'clue_gate', 'late_days', 'ontime', 'tram_log']
export function describeEnv(env: Map<string, RVal>): string[] {
  const out: string[] = []
  const pct = (v: number) => `${Math.round(v * 1000) / 10}%`
  const short = (v: number) => (Number.isInteger(v) ? String(v) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2))
  for (const k of ENV_PRIORITY) {
    const v = env.get(k)
    if (!v || out.length >= 5) continue
    if (v.t === 'df') out.push(`${k} (${v.nrow}×${v.cols.length})`)
    else if (v.t === 'num') {
      if (k === 'risk' && v.v.length === 2) out.push(`risk 被跟 ${pct(v.v[0])}`)
      else if (k === 'path') out.push(`path ${v.v.map(pct).join('→')}`)
      else if (v.v.length === 1) out.push(`${k} = ${short(v.v[0])}`)
      else if (v.v.length === 3 && Math.abs(sum(v.v) - 1) < 1e-6) out.push(`${k} ${v.v.map((x) => Math.round(x * 100)).join('/')}%`)
      else if (v.v.length <= 4) out.push(`${k} ×${v.v.map(short).join('/')}`)
      else out.push(`${k} [${v.v.length}]`)
    }
  }
  return out
}

// ----------------------------------------------------------------- 匯出 sp1_session.R
export interface LogChunk { title: string; code: string }

export function buildSessionScript(truth: Truth, chunks: LogChunk[], meta: { mode: RMode; when: string; overall?: string }): string {
  const delays = truth.tram_log.delay_min.map((d) => String(d))
  const rows: string[] = []
  for (let i = 0; i < delays.length; i += 15) rows.push('    ' + delays.slice(i, i + 15).join(', '))
  const header = [
    '# =============================================================================',
    '# sp1_session.R — 《信賴區間》CH1 換座・SP1《月台上的三個人》本局 R 腳本',
    `# 匯出時間：${meta.when} ・ R 終端難度：${MODE_LABEL[meta.mode]}${meta.overall ? ` ・ 綜合評價：${meta.overall}` : ''}`,
    '# 用法：Rscript sp1_session.R（圖存成 sp1_session_01.png …）或在 RStudio 中 Source',
    '# 資料：tram_log 為固定種子 20261119 的合成資料；月台／出站數值與遊戲內 Python + R 驗證表一致',
    '# 變數對照（白話名 ↔ 統計學名）：',
    '#   prob  ＝ 目前機率（先驗 prior／後驗 posterior）    score ＝ 乘完倍率、還沒正規化的分數',
    '#   clue_ ＝ 線索倍率（概似比 likelihood ratio, LR）  clue_both ＝ 相依線索的合併倍率（聯合 LR）',
    '#   risk  ＝ c(被跟, 沒被跟) 的機率                  path  ＝ 每次回報後的被跟機率',
    '# =============================================================================',
    '',
    'if (!interactive()) png("sp1_session_%02d.png", width = 960, height = 600, res = 110)',
    '',
    `tram_log <- data.frame(`,
    `  day       = 1:${truth.tram_log.day.length},`,
    `  delay_min = c(`,
    rows.join(',\n'),
    '  )',
    ')',
  ].join('\n')
  const body = chunks.map((c) => `\n# ---- ${c.title} ----\n${c.code}`).join('\n')
  const footer = '\n\nif (!interactive()) invisible(dev.off())\ncat("sp1_session.R 執行完畢\\n")\n'
  return `${header}\n${body}${footer}`
}
