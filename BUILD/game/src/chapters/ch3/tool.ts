// CH3 主賭廳：玩家自己的那段 R（「我的程式」）。
// 第三手寫第一版（只算押漲的機率），之後每開一手就換進新的 tide／remain 原樣重跑；玩家想知道「押一百會怎樣」時自己加第二段。
// 第十一手再接第三段：押很多手以後，每一檔注額平均每手讓籌碼變成幾倍（取代第一輪的「R 實作 2」）。
// 這裡不判對錯：通過條件只看程式跑不跑得動、有沒有留下 p_up。分析欄顯示的永遠是玩家程式算出來的值，沒算的就空著；
// 真正的發牌與結算只走 core.ts 的桌規，不會回頭改玩家的數字。
import { Interp, numValue } from '../../rlab/rmini'
import type { RVal } from '../../rlab/rmini'
import { parseFree } from '../../rlab/tasks'
import type { RTask } from '../../rlab/tasks'
import { betAmount, kellyP, stakeTiers, tierOf } from './core'
import type { Kind } from './core'

export interface ToolView {
  /** none＝還沒寫；ok＝這一手跑完了；error＝這一手跑不動（err 是 R 的錯誤訊息） */
  state: 'none' | 'ok' | 'error'
  err?: string
  /** 程式裡 up_cards／down_cards 圈到的點數（長度 9）；沒定義＝null */
  up: boolean[] | null
  down: boolean[] | null
  /** 玩家程式算出的機率（0 到 1）；沒算＝undefined */
  p: Partial<Record<Kind, number>>
  /** 玩家程式算出的「每百元平均淨利」（元）；沒算＝undefined */
  ev: Partial<Record<Kind, number>>
  /** 第三段：這一手的幾檔注額（stakes）與每一檔「照這樣押到最後一手，籌碼變成幾倍」；沒寫第三段＝undefined */
  stakes?: number[]
  fin?: Partial<Record<Kind, number[]>>
  /** 第三段：每一檔押一次的平均淨利（元）；絨布第 3 欄在這幾檔注額上改用這個 */
  net?: Partial<Record<Kind, number[]>>
}
export const NO_TOOL: ToolView = { state: 'none', up: null, down: null, p: {}, ev: {} }

const num = (v: number[]): RVal => ({ t: 'num', v })
const int = (v: number[]): RVal => ({ t: 'num', v, int: true })

/** 押一百、押中了，桌上實際付的淨利（元）：絨布賠率乘一百後以十元為單位捨去（core.settle 同一條規則）。潮是 1 或 9 會重翻，那兩格用不到。 */
const R19 = [1, 2, 3, 4, 5, 6, 7, 8, 9]
export const NET_UP = R19.map((r) => (r === 9 ? Infinity : Math.floor((10 * (r - 1)) / (9 - r)) * 10))
export const NET_DOWN = R19.map((r) => (r === 1 ? Infinity : Math.floor((10 * (9 - r)) / (r - 1)) * 10))

/** 這一手的籌碼與第幾手：第三段要的 bank、stakes、hands_left 都從這裡來，每一手換新 */
export interface ToolMoney {
  bank: number
  hand: number
}
/** 連這一手在內，到第 24 手還有幾手（第 11 手是 14） */
export const handsLeft = (hand: number) => Math.max(1, 25 - hand)
/** 每一手餵給玩家程式的輸入：tide＝現在的潮；remain＝牌格上記的各點數剩幾張（玩家記錯，這裡就跟著錯）；bank、stakes、hands_left＝這一手的籌碼、幾檔注額、剩幾手 */
export function toolInputs(tide: number, remain: number[], money?: ToolMoney): [string, RVal][] {
  const out: [string, RVal][] = [
    ['ranks', int([1, 2, 3, 4, 5, 6, 7, 8, 9])],
    ['tide', int([tide])],
    ['remain', int([...remain])],
    ['net_up', num(NET_UP)],
    ['net_down', num(NET_DOWN)],
  ]
  if (money) out.push(['bank', num([money.bank])], ['stakes', num(stakeTiers(money.bank))], ['hands_left', num([handsLeft(money.hand)])])
  return out
}
export const toolInputsR = (tide: number, remain: number[], money?: ToolMoney) =>
  `tide <- ${tide}\nremain <- c(${remain.join(', ')})` + (money ? `\nbank <- ${money.bank}\nstakes <- c(${stakeTiers(money.bank).join(', ')})\nhands_left <- ${handsLeft(money.hand)}` : '')
/** .R 匯出用的固定前置：讓匯出的腳本在真 R 裡能獨立重跑 */
export const TOOL_PRELUDE_R = 'ranks <- 1:9\nnet_up <- floor(10 * (ranks - 1) / (9 - ranks)) * 10\nnet_down <- floor(10 * (9 - ranks) / (ranks - 1)) * 10'

function maskOf(v: RVal | undefined): boolean[] | null {
  if (!v) return null
  if (v.t === 'lgl' && v.v.length === 9) return v.v.map((x) => !!x)
  if (v.t === 'num' && v.v.length > 0 && v.v.length <= 9 && v.v.every((x) => Number.isInteger(x) && x >= 1 && x <= 9)) {
    const m = new Array<boolean>(9).fill(false)
    v.v.forEach((x) => (m[x - 1] = true))
    return m
  }
  return null
}
const one = (v: RVal | undefined): number | undefined => {
  const n = numValue(v)
  return n && n.length === 1 && Number.isFinite(n[0]) ? n[0] : undefined
}

/** 把玩家程式跑完後的環境讀成分析欄要顯示的東西（讀什麼名字就顯示什麼，不比對任何標準值） */
export function readTool(env: Map<string, RVal>): ToolView {
  const p: ToolView['p'] = {}
  const ev: ToolView['ev'] = {}
  const put = (o: Partial<Record<Kind, number>>, k: Kind, name: string) => {
    const x = one(env.get(name))
    if (x !== undefined) o[k] = x
  }
  put(p, 'UP', 'p_up')
  put(p, 'DOWN', 'p_down')
  put(p, 'TIE', 'p_tie')
  put(ev, 'UP', 'ev_up')
  put(ev, 'DOWN', 'ev_down')
  put(ev, 'TIE', 'ev_tie')
  const vec = (name: string) => {
    const v = numValue(env.get(name))
    return v && v.length > 0 && v.every(Number.isFinite) ? [...v] : undefined
  }
  const out: ToolView = { state: 'ok', up: maskOf(env.get('up_cards')), down: maskOf(env.get('down_cards')), p, ev }
  const stakes = vec('stakes')
  const fin: ToolView['fin'] = {}
  for (const [k, name] of [['UP', 'up_final'], ['DOWN', 'down_final'], ['TIE', 'tie_final']] as [Kind, string][]) {
    const v = vec(name)
    if (v && stakes && v.length === stakes.length) fin[k] = v
  }
  const net: ToolView['net'] = {}
  for (const [k, name] of [['UP', 'up_net'], ['DOWN', 'down_net'], ['TIE', 'tie_net']] as [Kind, string][]) {
    const v = vec(name)
    if (v && stakes && v.length === stakes.length) net[k] = v
  }
  if (stakes && Object.keys(fin).length) {
    out.stakes = stakes
    out.fin = fin
    out.net = net
  }
  return out
}

/**
 * 第 4 手：她的程式是不是把潮寫死了。程式圈作漲的點數（up_cards）跟第 3 手的潮 7 算出來的一樣、跟這一手的潮算出來的不一樣，就是寫死了（播 028W）。
 * 程式沒有留下 up_cards（或這一手跑不動）就當作正常（播 028）。
 */
export const upMaskOf = (tide: number) => R19.map((r) => r > tide)
export function tideFrozen(up: boolean[] | null, nowTide: number, oldTide = 7): boolean {
  if (!up || up.length !== 9) return false
  const same = (m: boolean[]) => m.every((x, i) => x === up[i])
  return same(upMaskOf(oldTide)) && !same(upMaskOf(nowTide))
}

/** 靜默重跑（快轉的常規手用；不印主控台、不留紀錄） */
export function evalTool(code: string, tide: number, remain: number[], money?: ToolMoney): ToolView {
  const it = new Interp(new Map(toolInputs(tide, remain, money)))
  const ok = it.run(toolProgram(code))
  if (!ok) {
    const err = [...it.out].reverse().find((l) => l.kind === 'err')?.text ?? 'R 回報錯誤'
    return { ...NO_TOOL, state: 'error', err }
  }
  return readTool(it.env)
}

const V1_TEMPLATE = '# 這一手開出來的牌比潮大，就是漲\nup_cards <- ⟦cond⟧\np_up <- sum(remain[up_cards]) / ⟦den⟧\np_up'
const V2_LINES =
  '# 押一百：每種結果的機率 × 那種結果桌上實際進出的錢\ndown_cards <- ranks < tide\np_down <- sum(remain[down_cards]) / sum(remain)\np_tie <- ⟦tie⟧\ntie_loss <- ⟦half⟧\nev_up <- p_up * net_up[tide] - p_down * 100 - p_tie * tie_loss\nev_down <- p_down * net_down[tide] - p_up * 100 - p_tie * tie_loss\nev_tie <- p_tie * 1000 - (1 - p_tie) * 100\nround(c(up = ev_up, down = ev_down, tie = ev_tie), 1)'

const toolErr = (err: string) => {
  if (/['‘"]?(p_down|p_tie)['’"]?.*not found|not found.*(p_down|p_tie)/.test(err)) return '第三段要用到第二段算的 p_down（開出比潮小的機率）和 p_tie（開出平潮的機率）。妳的第二段沒有留下這兩個名字：回到第二段，把這兩個機率各存成 p_down、p_tie。'
  if (/object .* not found|找不到物件|not found/.test(err)) return 'R 找不到這個名字。這段程式每次都從乾淨的桌面開始，只有 ranks、tide、remain、net_up、net_down；其他要用的都得在這段裡自己算出來。'
  return null
}
const checkP = (name: string) => (it: Interp): true | string => {
  const v = numValue(it.env.get(name))
  if (!v) return `程式跑完了，但沒有留下 ${name}。把算出來的機率存進 ${name}。`
  if (v.length !== 1) return `${name} 現在有 ${v.length} 個數字。奧斯卡要的是一個機率。`
  if (!(v[0] >= 0 && v[0] <= 1)) return `${name} 算出 ${Number(v[0].toFixed(4))}。機率要落在 0 到 1 之間。`
  return true
}

const V2_MARK = '# 押一百'
/** 玩家的程式裡有沒有「押一百的期望」那一段 */
export const hasEvPart = (code: string | null) => !!code && /\bev_up\b/.test(code)

// ---------------------------------------------------------------- 第三段：押多少撐得最久
const V3_MARK = '# 押很多手以後'
const V3_LINES =
  '# 押很多手以後，籌碼平均每手變成原來的幾倍\n# stakes＝桌上的幾檔注額，bank＝手上的籌碼，每一手都會換成當時的數字\nwin_pay <- floor(stakes * (tide - 1) / (10 * (9 - tide))) * 10\nup_win  <- 1 + win_pay / bank\nup_half <- 1 - (stakes / 2) / bank\nup_lose <- ⟦lose⟧\nup_times <- up_win^p_up * up_half^p_tie * up_lose^⟦pdown⟧\nbest <- stakes[⟦pick⟧]\nbest'
/**
 * 寫完第三段自動接上的部分（不用玩家寫）：押退、押平潮照同一套算，再取 hands_left 次方＝照這樣押到最後一手變成幾倍。
 * 每一手跟她的程式一起重跑（絨布上的第 4 行就是這裡的 up_final／down_final／tie_final）。
 */
export const V3_AFTER =
  '# 押退、押平潮也照同一套算（自動接上）\nup_pay <- floor(stakes * (tide - 1) / (10 * (9 - tide))) * 10\ndown_pay <- floor(stakes * (9 - tide) / (10 * (tide - 1))) * 10\ndown_times <- (1 + down_pay / bank)^p_down * (1 - (stakes / 2) / bank)^p_tie * (1 - stakes / bank)^p_up\ntie_times <- (1 + 10 * stakes / bank)^p_tie * (1 - stakes / bank)^(1 - p_tie)\n# 照這樣押到最後一手，籌碼變成幾倍\nup_final <- up_times^hands_left\ndown_final <- down_times^hands_left\ntie_final <- tie_times^hands_left\n# 每一檔押一次的平均淨利（元）\nup_net <- p_up * up_pay - p_tie * stakes / 2 - p_down * stakes\ndown_net <- p_down * down_pay - p_tie * stakes / 2 - p_up * stakes\ntie_net <- p_tie * 10 * stakes - (1 - p_tie) * stakes'
/** 第三段寫完那一次才畫的圖（內建的 R 只有一張圖：橫軸是幾檔注額，點是押到最後一手的倍數，旁邊標平均淨利） */
const V3_PLOT =
  'round(rbind(stakes, up_net, up_final, tie_final, down_final), 4)\nbest\nplot(stakes, up_final, type = "b", pch = 19, xlim = c(0, max(stakes) * 1.15), ylim = c(min(c(up_final, 1)) * 0.95, max(up_final) * 1.08), main = "押漲：照這樣押到最後一手，籌碼變成幾倍", xlab = "注額", ylab = "押到最後一手的倍數")\nabline(h = 1, lty = 2)\ntext(stakes, up_final, labels = paste0("平均 +", round(up_net)), pos = 3)'
/**
 * 匯出的 R 腳本：第三段寫好以後的每一手，換上當時的 tide、remain、bank、stakes、hands_left 把她的程式重跑一次。
 * 她的程式原文包成函式（讀 ranks、net_up、net_down 這三個前置變數），其餘五個是每一手的輸入。
 */
export function part3SessionR(code: string, hands: { hand: number; tide: number; counts: number[]; bank: number; net: number }[]): string {
  if (!hasPart3(code) || !hands.length) return ''
  const body = `${code.replace(/\s+$/, '')}\n${V3_AFTER}`
    .split('\n')
    .map((l) => `  ${l}`)
    .join('\n')
  const bankBefore = hands.map((h) => h.bank - h.net)
  return [
    'my_part3 <- function(tide, remain, bank, stakes, hands_left) {',
    body,
    '  list(best = best, up_final = up_final, tie_final = tie_final, down_final = down_final)',
    '}',
    'my_hands <- data.frame(',
    `  hand       = c(${hands.map((h) => h.hand).join(', ')}),`,
    `  tide       = c(${hands.map((h) => h.tide).join(', ')}),`,
    `  bank       = c(${bankBefore.join(', ')}),`,
    `  hands_left = c(${hands.map((h) => handsLeft(h.hand)).join(', ')})`,
    ')',
    `my_remain <- list(${hands.map((h) => `c(${h.counts.join(', ')})`).join(', ')})`,
    `my_stakes <- list(${bankBefore.map((b) => `c(${stakeTiers(b).join(', ')})`).join(', ')})`,
    'for (i in seq_len(nrow(my_hands))) {',
    '  stakes <- my_stakes[[i]]',
    '  r <- my_part3(my_hands$tide[i], my_remain[[i]], my_hands$bank[i], stakes, my_hands$hands_left[i])',
    '  cat(sprintf("第 %d 手：潮 %d，籌碼 %d，還剩 %d 手，best %d\\n", my_hands$hand[i], my_hands$tide[i], my_hands$bank[i], my_hands$hands_left[i], r$best))',
    '  print(round(rbind(stakes, up_final = r$up_final, tie_final = r$tie_final, down_final = r$down_final), 4))',
    '}',
  ].join('\n')
}
/** 玩家的程式裡有沒有第三段 */
export const hasPart3 = (code: string | null) => !!code && /\bup_times\b/.test(code)
/** 每一手實際重跑的程式：她寫的那一份，寫了第三段就再接上自動的部分 */
export const toolProgram = (code: string) => (hasPart3(code) ? `${code.replace(/\s+$/, '')}\n${V3_AFTER}` : code)

/**
 * 打開「我的程式」。stage 1＝只算押漲的機率；stage 2＝後面再接上押一百的期望。
 * code＝玩家目前的程式（沒有就從空白範本開始）。同一段程式貫穿整晚：
 * 對得回範本的（積木／挖空寫的）四格都還能重選；玩家自己改寫過的，上半段原樣留著，只能用自由輸入接著改。
 */
/** 玩家程式會寫出來的名字：每次進編輯器先拿掉，免得舊值看起來像這一版算出來的 */
const TOOL_OUTPUTS = ['up_cards', 'down_cards', 'p_up', 'p_down', 'p_tie', 'tie_loss', 'tie_cost', 'ev_up', 'ev_down', 'ev_tie', 'win_pay', 'up_win', 'up_half', 'up_lose', 'up_times', 'best', 'up_pay', 'down_pay', 'down_times', 'tie_times', 'up_final', 'down_final', 'tie_final', 'up_net']
export function taskTool(stage: 1 | 2 | 3, tide: number, remain: number[], code?: string | null, money?: ToolMoney): RTask {
  const left = remain.reduce((a, b) => a + b, 0)
  const setup = `${TOOL_PRELUDE_R}\n${toolInputsR(tide, remain, money)}`
  const freshVars = toolInputs(tide, remain, money)
  if (stage === 3) return taskTool3(tide, remain, code ?? '', money ?? { bank: 5000, hand: 11 }, setup, freshVars)
  const cond = {
    id: 'cond',
    answer: 'ranks > tide',
    chips: [
      { v: 'ranks > tide', zh: '比現在的潮大的點數' },
      { v: 'ranks > 7', zh: '比 7 大的點數' },
      { v: 'ranks < tide', zh: '比現在的潮小的點數' },
    ],
  }
  const den = {
    id: 'den',
    answer: 'sum(remain)',
    chips: [
      { v: 'sum(remain)', zh: '牌盒裡還剩的張數' },
      { v: '36', zh: '整副牌三十六張' },
      { v: 'length(remain)', zh: '九種點數' },
    ],
  }
  if (stage === 1) {
    return {
      id: 'ch3_tool_v1',
      tool: true,
      freshVars,
      clearVars: TOOL_OUTPUTS,
      runLabel: '執行',
      goal: '奧斯卡在等：這一手開出來比潮大的機會有多少？',
      logTitle: '我的程式｜這一手押漲的機率',
      brief: {
        title: '潮線 ・ 我的程式',
        lines: [
          `tide＝現在的潮（${tide}）；remain＝1 到 9 各還剩幾張（牌格最下面那一列，現在共 ${left} 張）；ranks＝1 到 9。`,
          '這段程式之後每開一手都會換上新的 tide 和 remain 再跑一次，算出來的數字直接顯示在牌格的分析欄。',
        ],
        note: '想先看資料？切到「自由試跑」打 remain、ranks > tide、remain[ranks > 7]；試跑不會改到妳的程式。',
      },
      setup,
      template: V1_TEMPLATE,
      blanks: [cond, den],
      freeStart: '# 目標：p_up＝這一手開出來比潮大的機率\n# 可用：ranks（1 到 9）、tide（現在的潮）、remain（各點數還剩幾張）\n# 想讓牌格標出妳圈了哪些點數，把它們存進 up_cards\n',
      initCode: code ?? undefined,
      concept: '牌發出去不放回：機率＝還在牌盒裡會贏的張數 ÷ 還在牌盒裡的總張數。',
      syntax: 'remain[ranks > tide] 會挑出比潮大的那幾格；sum() 加總。',
      check: checkP('p_up'),
      explainError: toolErr,
    }
  }
  // stage 2：上半段＝玩家現有的程式。對得回第一版範本就沿用範本（四格都能重選），否則原文照搬。
  const cur = (code ?? '').replace(/\s+$/, '')
  const cut = cur.indexOf(V2_MARK)
  const headText = (cut >= 0 ? cur.slice(0, cut) : cur).replace(/\s+$/, '')
  const v1 = taskTool(1, tide, remain)
  const headIsTemplate = !headText || parseFree(v1, headText) !== null
  const head = headIsTemplate ? V1_TEMPLATE : headText
  const template = `${head}\n${V2_LINES}`
  const init = cut >= 0 ? cur : headText ? `${headText}\n${V2_LINES.replace(/⟦[^⟧]+⟧/g, '___')}` : undefined
  return {
    id: 'ch3_tool_v2',
    tool: true,
    freshVars,
    clearVars: TOOL_OUTPUTS,
    runLabel: '執行',
    goal: '押一百下去，平均淨賺多少？照桌上實際付的錢算',
    logTitle: '我的程式｜每百元平均淨利',
    brief: {
      title: '潮線 ・ 我的程式（接著寫）',
      lines: [
        'net_up[tide]、net_down[tide]＝押一百、押中了，桌上實際付的淨利（賠付以十元為單位捨去）。平潮另押，中了淨賺一千。',
        '桌規第四條：押漲或押退遇到平潮，不是全輸。規則卡在「桌卡筆記」。',
      ],
      note: '上半段是妳原本的程式。試跑可以打 net_up、net_up[tide]、remain[tide] 看看。',
    },
    setup,
    template,
    blanks: [
      ...(headIsTemplate ? [cond, den] : []),
      {
        id: 'tie',
        answer: 'remain[tide] / sum(remain)',
        chips: [
          { v: 'remain[tide] / sum(remain)', zh: '跟潮同點的張數 ÷ 剩下的張數' },
          { v: '1 - p_up - p_down', zh: '扣掉漲和退，剩下的' },
          { v: '1 / 9', zh: '九種點數裡的一種' },
        ],
      },
      {
        id: 'half',
        answer: '50',
        chips: [
          { v: '50', zh: '賠掉半注' },
          { v: '100', zh: '整注賠掉' },
          { v: '0', zh: '原注退回' },
        ],
      },
    ],
    freeStart: '# 目標：p_up，以及 ev_up、ev_down、ev_tie＝各押一百的平均淨利（元）\n# 可用：ranks、tide、remain、net_up[tide]、net_down[tide]（押一百押中了實際淨賺幾元）；平潮中了淨賺一千\n',
    initCode: init,
    concept: '平均淨利＝每一種結果的機率 × 那種結果實際賺到（或賠掉）的錢，全部加起來。',
    syntax: '向量[位置] 取出那一格：net_up[tide] 是現在這個潮押漲一百、押中了實際淨賺的錢。',
    check: (it) => {
      const a = checkP('p_up')(it)
      if (a !== true) return a
      for (const n of ['ev_up', 'ev_down']) {
        const v = numValue(it.env.get(n))
        if (!v || v.length !== 1 || !Number.isFinite(v[0])) return `程式跑完了，但 ${n} 不是一個數字。`
      }
      return true
    },
    explainError: toolErr,
  }
}

/**
 * 第三段（第十一手）：接在她的程式後面。上兩段對得回範本就沿用範本（前面的空格都還能重選），否則原文照搬，只挖第三段的三格。
 * 通過條件不判對錯：跑得動、留下跟 stakes 一樣長的 up_times 和一個數字的 best。
 */
function taskTool3(tide: number, remain: number[], code: string, money: ToolMoney, setup: string, freshVars: [string, RVal][]): RTask {
  const cur = code.replace(/\s+$/, '')
  const cut = cur.indexOf(V3_MARK)
  const headText = (cut >= 0 ? cur.slice(0, cut) : cur).replace(/\s+$/, '')
  const v2 = taskTool(2, tide, remain)
  const headIsTemplate = !headText || parseFree(v2, headText) !== null
  const head = headIsTemplate ? v2.template : headText
  const template = `${head}\n${V3_LINES}`
  const init = cut >= 0 ? cur : headText ? `${headText}\n${V3_LINES.replace(/⟦[^⟧]+⟧/g, '___')}` : undefined
  const stakes = stakeTiers(money.bank)
  const fmtM = (x: number) => x.toLocaleString('en-US')
  return {
    id: 'ch3_tool_v3',
    tool: true,
    freshVars,
    clearVars: TOOL_OUTPUTS,
    runLabel: '執行',
    goal: '老先生連押多少都照抄：押多少，撐得最久？',
    logTitle: '我的程式｜押很多手以後，籌碼平均每手變成幾倍',
    brief: {
      title: '潮線 ・ 我的程式（第三段）',
      lines: [
        `stakes＝桌上押得下去的幾檔注額（現在是 ${stakes.map(fmtM).join('、')}）；bank＝手上的籌碼（${fmtM(money.bank)}）；hands_left＝連這一手在內還剩幾手（${handsLeft(money.hand)}）。三個都跟 tide、remain 一樣，每一手換成當時的數字。`,
        '押中、開平潮、沒中，籌碼各變成原來的幾倍。三種結果照機率輪流發生很多手以後，平均每手變成幾倍？',
      ],
      note: '上面是妳原本的程式。試跑可以打 stakes、win_pay / bank、1 - stakes / bank 看看。',
    },
    setup,
    template,
    blanks: [
      ...(headIsTemplate ? (v2.blanks ?? []) : []),
      {
        id: 'lose',
        answer: '1 - stakes / bank',
        chips: [
          { v: '1 - stakes / bank', zh: '整注賠掉，剩下的比例' },
          { v: '1 - (stakes / 2) / bank', zh: '賠掉半注，剩下的比例' },
          { v: '1 + win_pay / bank', zh: '押中了，變成的比例' },
        ],
      },
      {
        id: 'pdown',
        answer: 'p_down',
        chips: [
          { v: 'p_down', zh: '開出比潮小的機率' },
          { v: 'p_up', zh: '開出比潮大的機率' },
          { v: 'p_tie', zh: '開出平潮的機率' },
        ],
      },
      {
        id: 'pick',
        answer: 'which.max(up_times)',
        chips: [
          { v: 'which.max(up_times)', zh: '倍數最大的是第幾檔' },
          { v: 'which.min(up_times)', zh: '倍數最小的是第幾檔' },
          { v: 'length(up_times)', zh: '一共有幾檔' },
        ],
      },
    ],
    freeStart:
      '# 目標：up_times＝每一檔注額押漲，平均每手籌碼變成原來的幾倍（跟 stakes 一樣長）；best＝up_times 最大的那一檔注額\n# 可用：stakes、bank、tide、p_up、p_down、p_tie；押漲押中實付 floor(stakes * (tide - 1) / (10 * (9 - tide))) * 10\n',
    initCode: init,
    concept: '平均淨利最高的那一檔，押下去不一定撐得最久：輸一次賠掉的比例越大，要贏好幾次才補得回來。看「平均每手變成幾倍」，大於 1 才是越押越多。',
    syntax: 'x^p 是 x 的 p 次方，x 是向量時每一格各自算；which.max(x) 回報 x 裡最大的是第幾個；stakes[那個位置] 就是那一檔的注額。',
    check: (it) => {
      for (const n of ['p_down', 'p_tie']) {
        if (!numValue(it.env.get(n))) return `第三段要用到第二段算的 ${n}。妳的程式裡沒有這個名字：回到第二段，把${n === 'p_down' ? '開出比潮小' : '開出平潮'}的機率存成 ${n}。`
      }
      const u = numValue(it.env.get('up_times'))
      if (!u) return '程式跑完了，但沒有留下 up_times。把每一檔注額平均每手變成幾倍存進 up_times。'
      if (u.length !== stakes.length) return `up_times 有 ${u.length} 個數字，stakes 有 ${stakes.length} 檔。每一檔注額各要一個倍數。`
      const b = numValue(it.env.get('best'))
      if (!b || b.length !== 1) return 'best 要是一個數字：挑出來的那一檔注額。'
      return true
    },
    explainError: toolErr,
    // 答對停住時就把圖畫出來（CH3 按「繼續」會直接回牌桌，圖要在這之前看得到）
    rerunnable: true,
    after: `${V3_AFTER}\n${V3_PLOT}`,
  }
}

/** 重新打開工具時：上一版對得回空格就用玩家目前的難度；對不回（玩家自己改寫過）就只能用自由輸入接著改。 */
export const needsFreeMode = (task: RTask, prev: string | undefined) => !!prev && parseFree(task, prev) === null

/**
 * 快轉手怎麼押（艾達的常規＝照自己的程式押）：規則跟 core.recommend 同一套（方向取 Kelly 比例最大的，級距照比例），
 * 但機率用玩家程式算出來的。程式沒算出三個機率就只押最低注；程式壞了就最低注押漲。
 */
export function routineFromTool(v: ToolView, tide: number, bank: number): { kind: Kind; amt: number } {
  const min = betAmount('min', bank).amt
  if (v.state !== 'ok') return { kind: 'UP', amt: min }
  const { UP: up, DOWN: dn, TIE: tie } = v.p
  if (up === undefined) return { kind: 'UP', amt: min }
  if (dn === undefined || tie === undefined || v.ev.UP === undefined) return { kind: up >= 0.5 ? 'UP' : 'DOWN', amt: min }
  const p = { up, dn, tie }
  const fs: Record<Kind, number> = { UP: kellyP('UP', tide, p), DOWN: kellyP('DOWN', tide, p), TIE: kellyP('TIE', tide, p) }
  let best: Kind = 'UP'
  for (const k of ['DOWN', 'TIE'] as Kind[]) if (fs[k] > fs[best]) best = k
  if (!(fs[best] > 0)) return { kind: (v.ev.UP ?? -1) > (v.ev.DOWN ?? -1) ? 'UP' : 'DOWN', amt: min }
  return { kind: best, amt: betAmount(tierOf(fs[best]), bank).amt }
}
