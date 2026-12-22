// CH3 工作站（直接掛載 WorkstationShell）：
// main＝大賭廳五號桌：選桌 → 規矩與死潮 → H3 玩家寫下自己的程式、自己下令 → H4 同一段程式重跑、暗語「七」→ H8 緊張的發牌員 → R2（H11）＋老先生 → H14 敲杯 → H20 八上面的九 → 破兩萬；
// corridor＝藍廳門口的羅許（全螢幕動態漫畫，全場無數字）；
// blue＝藍廳對潮 12 回合（喊弱邊、懷疑表、把想問的手留著）→ 立轉籌碼 → 洗手間「我的七，還是妳的七」→ 邀請卡。
// 第二輪：這一章不做稽核、不下結論；逐手紀錄（replay.ts）留給第五章。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { OscarPortrait, SPEAKER_ZH, SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep } from '../../components/WorkstationShell'
import { Seq, useEngine, useSequence } from '../../engine'
import type { Ch3State } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { BlueGrid, BlueRecord, BlueRoomTable, BlueStatus } from './BlueRoomTable'
import type { BlueTab, BlueView } from './BlueRoomTable'
import { BLUE_STAKES, BlueTable, ROCHE_NOTE, blueCloseLine, blueLinesAfter, blueLinesLate, KIND_ZH, firstTieHalf, h20Of, h8Of, MIN_BET, MainTable, TIER_ORDER, TIER_ZH, betAmount, fmtMoney, probs, suspFlag, SUSP_FACE } from './core'
import type { Call, Card, Kind, MainHand, Tier } from './core'
import { CH3_ENV_MARK, blueDeck, ch3Env, describeCh3, mainDeck } from './data'
import { Ch3Portrait } from './Plates'
import { clearCh3Replay, loadCh3Replay, logOfBlue, logOfMain, saveCh3Replay } from './replay'
import { loadCh3Checkpoint, saveCh3Checkpoint } from './start'
import { NO_TOOL, evalTool, hasEvPart, hasPart3, needsFreeMode, readTool, routineFromTool, taskTool, tideFrozen, toolInputs, toolInputsR, toolProgram } from './tool'
import type { ToolView } from './tool'
import { BetBlock, StageFit, TidelineTable } from './TidelineTable'
import { BlueSide, CardLink, MainSide } from './TableSide'
import { FLIP_EVENT, deadFlips, handFlip } from './felt'
import { EXTRA_CHIP, SHOE_HAND } from './TableFelt'
import type { CamZoom } from './TableFelt'
import { SHEET_HEAD, WashroomPane } from './Ch3Washroom'
import type { WashStage } from './Ch3Washroom'
import { TheoCardLayer } from './TheoCard'
import type { FeltCmp, FlipEvent } from './felt'
import type { DocId, MainTab, TrackerView } from './TidelineTable'

export const CH3_STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '壹 登船與規則' },
  { id: 1, code: '貳', label: '貳 我的程式與下令' },
  { id: 2, code: '參', label: '參 敲杯與破兩萬' },
  { id: 3, code: '肆', label: '肆 藍廳對潮' },
]
type Act = 'main' | 'corridor' | 'blue'
type BetPick = { kind: Kind; amt: number } | 'SKIP'
interface BetReq {
  kinds: Kind[]
  skip?: boolean
  prompt: string
}
type BlueAct = Call | 'TIMEOUT' | 'NOOR' | 'VDB'

const keyOf = (c: Card) => `${c.r}${c.s}`
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h < 12 ? h + 24 : h) * 60 + m
}
const progress = (hhmm: string, from: string, to: string) => Math.max(0, Math.min(1, (toMin(hhmm) - toMin(from)) / (toMin(to) - toMin(from))))
const BLUE_TIMER: Record<string, number | null> = { standard: 8, relaxed: 16, untimed: null }

export function Ch3Workstation({ act }: { act: Act }) {
  const eng = useEngine()
  const lab = useRLab()
  const labRef = useRef(lab)
  labRef.current = lab
  const engRef = useRef(eng)
  engRef.current = eng
  const { patch, go } = eng
  const setCh3 = useCallback((p: Partial<Ch3State>) => patch((g) => ({ ch3: { ...g.ch3, ...p } })), [patch])
  const ch3 = () => engRef.current.gsRef.current.ch3

  // 換章防呆（QA 直跳）：R 環境必須是 CH3 的
  useEffect(() => {
    if (!labRef.current.hasVar(CH3_ENV_MARK)) labRef.current.resetEnv(ch3Env(), { describe: describeCh3 })
  }, [])

  const [clock, setClock] = useState(act === 'main' ? '21:10' : act === 'corridor' ? '22:45' : '22:50')
  const [step, setStep] = useState(act === 'main' ? 0 : act === 'corridor' ? 2 : 3)
  const [toast, setToastState] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)
  const showToast = useCallback((msg: string, ms = 3400) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToastState(msg)
    toastTimer.current = window.setTimeout(() => {
      toastTimer.current = null
      setToastState(null)
    }, ms)
  }, [])
  // 第三段答對停住時，圖已經畫好：輸出區直接翻到圖表（按「繼續」就回牌桌，看圖要在這之前）
  const p3Pending = !!lab.solvedPending && lab.task?.id === 'ch3_tool_v3'
  useEffect(() => {
    if (p3Pending) labRef.current.setOutTab('plot')
  }, [p3Pending])
  useEffect(() => () => void (toastTimer.current && window.clearTimeout(toastTimer.current)), [])
  /** 解完 R 題、圖紙剛產出：討論圖紙的對話期間中欄維持寬敞 */
  const [hold, setHold] = useState(false)
  const monitorRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (el) eng.monitorRef.current = el
    },
    [eng.monitorRef],
  )
  useEffect(() => () => void (eng.monitorRef.current = null), [eng.monitorRef])

  // ================================================================ 主賭廳
  const T = useRef<MainTable | null>(null)
  const [tab, setTab] = useState<MainTab>('live')
  const [doc, setDoc] = useState<DocId>('doc10')
  const [mv, setMv] = useState<TrackerView | null>(null)
  const last = useRef<TrackerView['last']>(null)
  const flash = useRef<string | null>(null)
  const spot = useRef<number | null>(null)
  const montage = useRef(false)
  /** H14：攝影機被擋（ghost＝玩家照敲杯聲記下的點數；還沒記＝null） */
  const over = useRef<{ ghost: number | null } | null>(null)
  /** 敲杯記錯：鏡頭回來後桌上那張跟牌格不一樣。玩家按「更正牌格」之前，牌格照她記的算。 */
  const fix = useRef<{ heard: number; actual: Card } | null>(null)
  /** 玩家自己的程式（每手重跑）與它這一手算出來的東西 */
  const toolCode = useRef<string | null>(null)
  const toolView = useRef<ToolView>(NO_TOOL)
  const toolHand = useRef<number | null>(null)
  const pTools = useRef<Record<number, number | null>>({})
  const stack = useRef<TrackerView['stack']>(null)
  const push = useRef<TrackerView['push']>(null)
  const pushId = useRef(0)
  /** 桌上正在並排比的那兩張（剛翻開的牌和它要比的潮）；沒有在翻牌就是 null */
  const cmp = useRef<FeltCmp | null>(null)
  /** 死潮重翻：core 一次把死潮翻完，桌上一張一張翻。還沒翻上桌的那幾張，牌格與當前潮先不算進去 */
  const unseen = useRef<Card[]>([])
  const flipSeq = useRef(0)
  /**
   * 每翻開一張牌（照 core 揭露的順序：這一手開出來的牌、死潮重翻的每一張）呼叫一次，牌已經畫在桌上之後才呼叫。
   * 本批沒有掛任何東西；之後的場次要在某一張牌翻開時接台詞，就在這裡 await s.say(...)。同一個時點也會對 window 發 FLIP_EVENT。
   */
  const onFlip = useRef<((e: FlipEvent, s: Seq) => Promise<void> | void) | null>(null)
  const flipped = async (s: Seq, c: FeltCmp, hand: number) => {
    flipSeq.current += 1
    const e: FlipEvent = { seq: flipSeq.current, hand, kind: c.dead ? 'DEAD' : 'HAND', card: c.card, prev: c.prev, at: c.at, seen: !over.current }
    window.dispatchEvent(new CustomEvent<FlipEvent>(FLIP_EVENT, { detail: e }))
    await onFlip.current?.(e, s)
  }
  /** 牌格（艾達的帳本）：攝影機拍到的自動記；被擋住那張照她敲杯聽到的記，記錯就一路錯到她自己更正 */
  const ledger = () => {
    const t = T.current!
    const counts = [...t.counts]
    const gone = new Set(t.revealed.map(keyOf))
    let tide: Card | null = t.tide
    let ghost: number | null = null
    if (unseen.current.length && !over.current) {
      for (const c of unseen.current) {
        counts[c.r - 1] += 1
        gone.delete(keyOf(c))
      }
      tide = cmp.current?.card ?? tide
    }
    if (over.current) {
      counts[t.tide.r - 1] += 1
      gone.delete(keyOf(t.tide))
      tide = null
      ghost = over.current.ghost
      if (ghost) counts[ghost - 1] = Math.max(0, counts[ghost - 1] - 1)
    }
    if (fix.current) {
      const { heard, actual } = fix.current
      counts[actual.r - 1] += 1
      gone.delete(keyOf(actual))
      counts[heard - 1] = Math.max(0, counts[heard - 1] - 1)
    }
    return { counts, gone, tide, ghost, tr: tide?.r ?? ghost }
  }
  const syncMain = useCallback(() => {
    const t = T.current
    if (!t) return
    const L = ledger()
    setMv({
      tide: L.tide,
      counts: L.counts,
      gone: L.gone,
      tool: toolView.current,
      toolHand: toolHand.current,
      bank: t.bank,
      hand: t.hand + 1,
      last: over.current ? null : last.current,
      blocked: !!over.current && !over.current.ghost,
      tapGhost: L.ghost,
      flash: flash.current,
      spot: spot.current,
      montage: montage.current,
      mismatch: fix.current,
      stack: stack.current,
      push: push.current,
      settle: settleRef.current,
      felt: { n: t.revealed.length, cmp: cmp.current, camOff: !!over.current },
    })
  }, [])
  /** 用這一手的潮與牌格把玩家的程式重跑一次。show＝印在主控台（玩家自己下令的手）；否則靜默（快轉的常規手） */
  const runTool = (show: boolean, record?: string) => {
    const code = toolCode.current
    const L = ledger()
    if (!code || !L.tr || L.tr <= 1 || L.tr >= 9) return
    // 自己下令的手、快轉的常規手、讀檔後重算，全部走同一條路：只有這一手的輸入的全新環境。差別只在印不印到主控台
    const m = money()
    const r = labRef.current.rerun(toolProgram(code), toolInputs(L.tr, L.counts, m), { inputsR: toolInputsR(L.tr, L.counts, m), record, quiet: !show })
    toolView.current = r.ok ? readTool(r.env) : { ...NO_TOOL, state: 'error', err: r.err ?? 'R 回報錯誤' }
    toolHand.current = T.current!.hand + 1
  }
  /** 這一手的籌碼與第幾手（第三段的 bank、stakes、hands_left 每一手換新） */
  const money = () => ({ bank: T.current!.bank, hand: T.current!.hand + 1 })
  /** 打開「我的程式」：stage 1 只算機率、stage 2 接上押一百的期望、stage 3 押多少撐得最久；送出後就是之後每一手重跑的那一段 */
  const openTool = async (stage: 1 | 2 | 3, wait: <X>(p: Promise<X>) => Promise<X>) => {
    const L = ledger()
    if (!L.tr) return
    const task = taskTool(stage, L.tr, L.counts, toolCode.current, money())
    if (needsFreeMode(task, task.initCode)) labRef.current.setMode('free')
    const code = await wait(labRef.current.request(task))
    toolCode.current = code
    setCh3({ toolCode: code })
    toolView.current = evalTool(code, L.tr, L.counts, money())
    toolHand.current = T.current!.hand + 1
    syncMain()
  }
  /** 等玩家下令的時候，玩家自己點分析欄的按鈕來改程式或接著寫（不在劇情序列裡） */
  const editTool = (extend: boolean) => {
    if (!betRes.current || labRef.current.task) return
    audio.uiTick()
    void openTool(hasPart3(toolCode.current) ? 3 : extend || hasEvPart(toolCode.current) ? 2 : 1, (p) => p)
  }
  const fixLedger = () => {
    if (!fix.current) return
    audio.uiTick()
    fix.current = null
    setCh3({ ledgerClean: true, tapLedger: { phase: 'FIXED', heard: ch3().tapLedger?.heard ?? null, actual: ch3().tapLedger?.actual ?? null } })
    runTool(!!betRes.current)
    syncMain()
    // 更正當下就存：重開遊戲不會回到沒更正的牌格
    saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
  }
  /** 敲杯那張牌的狀態：改記憶體裡的遮擋／對不上旗標，同時寫進章節狀態（存檔用） */
  const setTapLedger = (phase: 'WAIT' | 'GHOST' | 'MISMATCH', heard: number | null, actual: Card) => {
    over.current = phase === 'WAIT' ? { ghost: null } : phase === 'GHOST' ? { ghost: heard } : null
    fix.current = phase === 'MISMATCH' && heard ? { heard, actual } : null
    setCh3({ tapLedger: { phase, heard, actual: { r: actual.r, s: actual.s } } })
  }
  /** 讀檔：把敲杯那張牌的狀態原樣放回來 */
  const restoreTapLedger = () => {
    const s = ch3().tapLedger
    over.current = null
    fix.current = null
    if (!s) return
    if (s.phase === 'WAIT') over.current = { ghost: null }
    else if (s.phase === 'GHOST') over.current = { ghost: s.heard }
    else if (s.phase === 'MISMATCH' && s.heard && s.actual) fix.current = { heard: s.heard, actual: s.actual as Card }
  }

  // 下令面板
  const [bet, setBet] = useState<BetReq | null>(null)
  const [hoverKind, setHoverKind] = useState<Kind | null>(null)
  const betRes = useRef<((b: BetPick) => void) | null>(null)
  // 主賭廳開局桌卡確認（看懂三秒規則再發示範牌）
  const [mainBrief, setMainBrief] = useState(false)
  const mainBriefRes = useRef<(() => void) | null>(null)
  const askMainBrief = async (s: Seq) => {
    setMainBrief(true)
    await s.until(new Promise<void>((res) => (mainBriefRes.current = res)))
    setMainBrief(false)
  }
  const askBet = async (s: Seq, req: BetReq): Promise<BetPick> => {
    setHoverKind(req.kinds.length === 1 ? req.kinds[0] : null)
    setBet(req)
    const b = await s.until(new Promise<BetPick>((res) => (betRes.current = res)))
    betRes.current = null
    setBet(null)
    setHoverKind(null)
    return b
  }
  // H8／問夫人：搭檔判讀卡亮哪一行
  const [cardHi, setCardHi] = useState<'nervous' | 'gut' | null>(null)
  // H14 敲杯
  const [tap, setTap] = useState<'listen' | null>(null)
  const tapRes = useRef<((v: number) => void) | null>(null)
  const [ripple, setRipple] = useState(0)
  /** H14 敲杯聲：音效之外，粗花呢上跟著一個一個浮出「叮」（重播時也再出一次） */
  const [dings, setDings] = useState(0)
  const glassTaps = () => {
    audio.glassTap(2)
    setDings((n) => n + 1)
  }
  // 提奧多的卡片：落在鍵盤上 → 點開 → 收起來；之後收在螢幕左緣，整章隨時可以再打開
  const [cardMode, setCardMode] = useState<'drop' | 'open' | 'tab' | null>(() => (engRef.current.gsRef.current.ch3.cardRead ? 'tab' : null))
  const cardRes = useRef<(() => void) | null>(null)
  const askCard = async (s: Seq) => {
    setCardMode('drop')
    await s.until(new Promise<void>((res) => (cardRes.current = res)))
    setCardMode('tab')
  }
  const openCard = useCallback(() => {
    audio.uiTick()
    setCardMode('open')
  }, [])
  const closeCard = useCallback(() => {
    audio.uiTick()
    const r = cardRes.current
    cardRes.current = null
    setCardMode('tab')
    r?.()
  }, [])
  // 示範兩手：桌上出「開牌」，玩家按一次翻一張
  const [deal, setDeal] = useState(false)
  const dealRes = useRef<(() => void) | null>(null)
  const askDeal = async (s: Seq) => {
    setDeal(true)
    await s.until(new Promise<void>((res) => (dealRes.current = res)))
    setDeal(false)
  }
  /** 第 2 手開出鷗一之後的死潮重翻（鑰一、鐘七）：core 一次翻完，桌上等玩家按「開牌」一張一張翻 */
  const demoTail = useRef<FeltCmp[]>([])
  const settleRef = useRef<'lose' | 'win' | null>(null)
  /** 示範第 k 次開牌：1、2＝奧斯卡自付座位費押漲一百的兩手；3、4＝第 2 手之後的兩張死潮重翻 */
  const demoFlip = async (s: Seq, k: number) => {
    const t = T.current!
    if (k <= 2) {
      await pushChips(s, 'UP', 100)
      const prevCard = t.tide
      const h = t.play('UP', 100)
      const card = t.tide
      last.current = { prevTide: prevCard.r, card, kind: 'UP', amt: 100, net: h.net, outcome: card.r > prevCard.r ? 'UP' : card.r < prevCard.r ? 'DOWN' : 'TIE' }
      flash.current = keyOf(card)
      cmp.current = handFlip(t, prevCard)
      if (k === 2) {
        demoTail.current = deadFlips(t)
        unseen.current = demoTail.current.map((d) => d.card)
      }
      setClock(h.clock)
      setCh3({ demoFlips: k })
      syncMain()
      syncBank()
      saveMain()
      await flipped(s, cmp.current, h.hand)
      await s.wait(500)
      settleRef.current = h.net < 0 ? 'lose' : 'win'
      syncMain()
      await s.wait(h.net < 0 ? 800 : 1400)
      settleRef.current = null
      push.current = null
      flash.current = null
      syncMain()
      return
    }
    const d = demoTail.current[k - 3]
    if (!d) {
      setCh3({ demoFlips: 4 })
      return
    }
    unseen.current = demoTail.current.slice(k - 2).map((x) => x.card)
    flash.current = keyOf(d.card)
    cmp.current = d
    setCh3({ demoFlips: k })
    syncMain()
    saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
    await flipped(s, d, t.hand)
    await s.wait(700)
    if (k === 4) {
      // 第四張不報牌：畫面上的潮自己換成 7
      unseen.current = []
      cmp.current = null
      flash.current = null
      syncMain()
    }
  }
  /** 示範第 k 次開牌之後的台詞（第 4 次不報牌，接 023） */
  const demoLines = async (s: Seq, k: number) => {
    if (k === 1) await s.say('CH3_022', 'CH3_022a')
    else if (k === 2) await s.say('CH3_022b')
    else if (k === 3) await s.say('CH3_022c')
  }
  // H4：把握報一個 1 到 9 的數字（點在鏡頭畫面左下角的絨布上，點完留在那裡）
  const [conf, setConf] = useState<{ pick: number | null; open: boolean } | null>(null)
  const confRes = useRef<((v: number) => void) | null>(null)
  const askConf = async (s: Seq) => {
    setConf({ pick: null, open: true })
    const v = await s.until(new Promise<number>((res) => (confRes.current = res)))
    confRes.current = null
    return v
  }
  const pickConf = (n: number) => {
    const r = confRes.current
    if (!r) return
    confRes.current = null
    audio.uiTick()
    setConf({ pick: n, open: false })
    r(n)
  }
  // 鍵盤：數字鍵 1 到 9 直接報數字（打字中的輸入框不攔）
  const confOpen = !!conf?.open
  useEffect(() => {
    if (!confOpen) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (/^[1-9]$/.test(e.key)) {
        e.preventDefault()
        pickConf(Number(e.key))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confOpen])
  /** 第 4 手播 028W 時「改程式」亮起來，到這一手打完 */
  const [editHi, setEditHi] = useState(false)
  /** 第 8 手鏡頭推近 */
  const [zoom, setZoom] = useState<CamZoom | null>(null)
  /** 第一段寫完第一次回到看桌：鏡頭從角落推到最大（一次） */
  const [camIntro, setCamIntro] = useState(false)
  /** 第 6 手多推過來的那一枚 */
  const [extra, setExtra] = useState<'out' | 'back' | null>(null)
  // H20：押了漲，奧斯卡要一個點頭的理由。三個地方可以點：牌格裡剩下的 9、下令面板上「中了拿多少」、再按一次通訊鍵
  const [point, setPoint] = useState<{ kind: Kind; amt: number } | null>(null)
  const pointRes = useRef<((w: 'A' | 'B' | 'C') => void) | null>(null)
  const askPoint = async (s: Seq, b: { kind: Kind; amt: number }) => {
    setPoint(b)
    const w = await s.until(new Promise<'A' | 'B' | 'C'>((res) => (pointRes.current = res)))
    pointRes.current = null
    setPoint(null)
    return w
  }
  const sendPoint = (w: 'A' | 'B' | 'C') => {
    const r = pointRes.current
    if (!r) return
    pointRes.current = null
    audio.uiTick()
    r(w)
  }

  const syncBank = () => {
    const t = T.current!
    setCh3({ mainHands: [...t.hands], bank: t.bank })
  }
  /** 每打完一手：逐手紀錄與中途存檔都寫進 localStorage */
  /** 從存檔接續：把先前累積的 R 匯出段落放回終端（重新整理後才不會少段） */
  const restoreLog = () => {
    const rl = loadCh3Checkpoint()?.rlog
    if (rl?.length && !labRef.current.log.length) labRef.current.loadLog(rl)
  }
  const saveMain = () => {
    const t = T.current!
    saveCh3Replay({ source: 'player', main: t.hands.map((h) => logOfMain(h, pTools.current[h.hand] ?? null)), blue: [], blueDone: false })
    saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
  }
  /** 通訊鍵按下之後：奧斯卡把這一注推出去（鏡頭在他袖口上，畫面跟著往前一頓；籌碼滑進桌面、落定） */
  const pushChips = async (s: Seq, kind: Kind, amt: number, fast = false) => {
    pushId.current += 1
    stack.current = null
    settleRef.current = null
    push.current = { kind, amt, id: pushId.current }
    syncMain()
    audio.chipDrop(true)
    await s.wait(430)
    audio.chipClink()
    if (amt > 1000) {
      await s.wait(110)
      audio.chipClink()
    }
    await s.wait(fast ? 380 : 520)
  }
  /** 開一手：潮定 → 翻牌 → 結算 → 死潮重翻 */
  const reveal = async (s: Seq, kind: Kind, amt: number, fast = false): Promise<MainHand> => {
    const t = T.current!
    await s.wait(fast ? 260 : 520)
    const prevCard = t.tide
    const prevTide = prevCard.r
    const h = t.play(kind, amt)
    if (fast) audio.chipClink()
    const card = t.tide
    const outcome: 'UP' | 'DOWN' | 'TIE' = card.r > prevTide ? 'UP' : card.r < prevTide ? 'DOWN' : 'TIE'
    last.current = { prevTide, card, kind, amt, net: h.net, outcome }
    flash.current = keyOf(card)
    cmp.current = handFlip(t, prevCard)
    setClock(h.clock)
    syncMain()
    syncBank()
    saveMain()
    await flipped(s, cmp.current, h.hand)
    await s.wait(fast ? 420 : 700)
    // 收付：輸了發牌員把注收走；贏了賠的那一疊推過來，一起收回手邊
    if (push.current) {
      settleRef.current = h.net < 0 ? 'lose' : 'win'
      syncMain()
      if (h.net > 0) audio.chipClink()
      await s.wait(h.net < 0 ? 800 : 1400)
    }
    settleRef.current = null
    flash.current = null
    push.current = null
    // 死潮一張一張翻：桌上每一張都分開翻開，各發一次翻牌事件
    const deads = deadFlips(t)
    for (const [i, d] of deads.entries()) {
      unseen.current = deads.slice(i + 1).map((x) => x.card)
      flash.current = keyOf(d.card)
      cmp.current = d
      syncMain()
      await flipped(s, d, h.hand)
      await s.wait(fast ? 320 : 520)
    }
    unseen.current = []
    cmp.current = null
    flash.current = null
    // 新的潮定了：同一段程式換上新的牌面自己重跑（快轉時不洗主控台）
    if (!t.done) runTool(!fast)
    syncMain()
    // 押漲或押退開出平潮的第一次：整晚只說一次（從逐手紀錄判斷）
    if (firstTieHalf(t.hands, h)) await s.say('CH3_027H')
    return h
  }
  /** 快轉手（艾達的常規）：照玩家自己的程式押。前兩手是奧斯卡自付的座位費。 */
  const routine = async (s: Seq) => {
    const t = T.current!
    let r: { kind: Kind; amt: number }
    if (t.hand + 1 <= 2) r = { kind: 'UP', amt: 100 }
    else {
      runTool(false)
      r = routineFromTool(toolView.current, t.tide.r, t.bank)
      // 快轉也看得到推注：照她的程式押的那一注推出去
      await pushChips(s, r.kind, r.amt, true)
    }
    return reveal(s, r.kind, r.amt, true)
  }
  /** 快轉到第 n 手之前（不含 n） */
  const montageTo = async (s: Seq, n: number) => {
    const t = T.current!
    if (t.done || t.hand + 1 >= n) return
    montage.current = true
    syncMain()
    while (!t.done && t.hand + 1 < n) await routine(s)
    montage.current = false
    syncMain()
  }
  /** 記一筆：玩家下令當下，她的程式對這個方向算的機率跟牌盒真實狀態對不對得上（只用來評「分析品質」，不顯示） */
  const noteOrder = (kind: Kind) => {
    const t = T.current!
    const tv = toolView.current
    const mine = tv.state === 'ok' && toolHand.current === t.hand + 1 ? tv.p[kind] : undefined
    pTools.current[t.hand + 1] = mine ?? null
    if (!toolCode.current) return
    const pr = probs(t.tide.r, t.counts)
    const truth = kind === 'UP' ? pr.up : kind === 'DOWN' ? pr.dn : pr.tie
    const [a, b] = ch3().toolHits
    if (mine !== undefined || tv.state === 'error') setCh3({ toolHits: [a + (mine !== undefined && Math.abs(mine - truth) < 1e-6 ? 1 : 0), b + 1] })
  }
  /** 玩家自己下令的一手：程式先重跑 → 等她下令（方向、金額、通訊鍵）→ 奧斯卡的回應 → 推注 → 開牌 */
  const playHand = async (s: Seq, req: BetReq, onOrder?: (p: { kind: Kind; amt: number }) => Promise<void>): Promise<{ h: MainHand; pick: BetPick; p: { kind: Kind; amt: number } }> => {
    const t = T.current!
    if (toolHand.current !== t.hand + 1) runTool(true)
    syncMain()
    const pick = await askBet(s, req)
    const p = pick === 'SKIP' ? { kind: 'DOWN' as Kind, amt: 100 } : pick
    noteOrder(p.kind)
    if (onOrder) await onOrder(p)
    await pushChips(s, p.kind, p.amt)
    const h = await reveal(s, p.kind, p.amt)
    return { h, pick, p }
  }
  const FREE: BetReq = { kinds: ['UP', 'DOWN', 'TIE'], prompt: '這一手押什麼？' }

  useSequence(
    async (s) => {
      if (act !== 'main') return
      const t = new MainTable(mainDeck())
      T.current = t
      last.current = null
      over.current = null
      fix.current = null
      push.current = null
      stack.current = null
      settleRef.current = null
      cmp.current = null
      unseen.current = []
      demoTail.current = []
      flipSeq.current = 0
      const saved = ch3()
      // 從存檔接續（任何一個等玩家動作的地方都有存檔，包括還沒讀卡片、示範翻到一半）
      const resumed = saved.resume
      const at = () => t.hand + 1
      if (resumed) {
        // 固定牌盒下，照存下來的逐手下注原樣重打，回到同一個牌面
        for (const h of saved.mainHands) {
          t.redrawDead()
          t.play(h.kind, h.amt)
        }
        const tail = deadFlips(t)
        // 示範翻到第 2、3 張之間：死潮重翻在牌盒裡已經翻完，桌上還沒翻開的那幾張先不算進牌格
        if ((saved.demoFlips === 2 || saved.demoFlips === 3) && tail.length >= 2) {
          demoTail.current = tail
          const i = t.revealed.indexOf(tail[0].prev)
          cmp.current = saved.demoFlips === 2 ? { prev: t.revealed[i - 1], card: t.revealed[i], at: i, dead: false } : tail[0]
          unseen.current = tail.slice(saved.demoFlips - 2).map((d) => d.card)
        }
        restoreLog()
        restoreTapLedger()
        toolCode.current = saved.toolCode
        pTools.current = {}
        for (const h of loadCh3Replay()?.main ?? []) pTools.current[h.n] = h.pTool ?? null
        setCh3({ resume: false, mainHands: [...t.hands], bank: t.bank })
        saveMain()
        setClock(t.hands[t.hands.length - 1]?.clock ?? '21:10')
        setTab('grid')
        setStep(at() >= 14 ? 2 : at() >= 3 ? 1 : 0)
        runTool(false)
        syncMain()
        showToast(`從存檔接續：主賭廳第 ${at()} 手`)
      } else {
        toolCode.current = null
        toolView.current = NO_TOOL
        toolHand.current = null
        pTools.current = {}
        setCh3({ resume: false, mainHands: [], bank: t.bank, reached: false, toolCode: null, toolHits: [0, 0], ledgerClean: true, tapLedger: null, tap: null, kept: [], cardRead: false, demoFlips: 0, beats: [], conf4: null, h20Bet: null, h20: null })
        clearCh3Replay()
        syncMain()
        // 一進工作站就存：卡片還沒讀就重新整理，也回到卡片
        saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
      }
      /** 這一拍做完了沒（存在章節狀態裡，讀檔後已經播過的台詞不重播） */
      const beat = (id: string) => ch3().beats.includes(id)
      const mark = (id: string) => {
        if (!beat(id)) setCh3({ beats: [...ch3().beats, id] })
        saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
      }
      const once = async (id: string, f: () => Promise<unknown>) => {
        if (beat(id)) return
        await f()
        mark(id)
      }
      audio.setRain('off')
      await s.wait(600)
      // ---- 提奧多的卡片：落在鍵盤上，讀完收起來才播 005
      if (!ch3().cardRead) {
        await askCard(s)
        setCh3({ cardRead: true })
        saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
      }
      // ---- 登船、選桌、規則卡、示範兩手（玩家按一次「開牌」翻一張）
      if (ch3().demoFlips < 4) {
        await once('boarded', () => s.say('CH3_005', 'CH3_006', 'CH3_007', 'CH3_008', 'CH3_009', 'CH3_010', 'CH3_011', 'CH3_012', 'CH3_013'))
        await once('table', async () => {
          const table = (await s.ask(
            [
              { id: 'A', label: '五號桌：剛洗好的牌，見習發牌員' },
              { id: 'B', label: '一號桌：已經發了一陣子' },
              { id: 'C', label: '三號桌：喬里・法爾克' },
            ],
            '選哪一桌？',
          )) as 'A' | 'B' | 'C'
          setCh3({ table })
          if (table === 'B') await s.say('CH3_014B', 'CH3_015B', 'CH3_016B')
          else await s.say(`CH3_014${table}`)
        })
        setTab('grid')
        // 奧斯卡一坐下，規則卡就跳出來；看完按掉才播 017 到 021
        await once('rules', () => askMainBrief(s))
        await once('rules-talk', () => s.say('CH3_017', 'CH3_018', 'CH3_019', 'CH3_020', 'CH3_021'))
        for (;;) {
          const k = ch3().demoFlips
          if (k > 0) await once(`demo-${k}`, () => demoLines(s, k))
          if (k >= 4) break
          await askDeal(s)
          await demoFlip(s, k + 1)
        }
      }
      // ---- H3：奧斯卡在等。玩家寫下自己的第一版程式，再自己決定押哪邊、押多少
      if (!t.done && at() === 3) {
        await once('h3-023', () => s.say('CH3_023', 'CH3_024B'))
        setStep(1)
        if (!toolCode.current) {
          await openTool(1, (p) => s.until(p))
          setHold(true)
          setCamIntro(true)
        }
        await once('h3-025', () => s.say('CH3_025'))
        setHold(false)
        const r3 = await playHand(s, { ...FREE, prompt: '第三手・潮 7：奧斯卡在等妳下令' }, async (p) => {
          await s.say(p.kind === 'UP' ? 'CH3_026' : p.kind === 'DOWN' ? 'CH3_026D' : 'CH3_026T')
        })
        // 只報結果，不評這個決定
        if (r3.h.win) await s.say('CH3_027D')
        else await s.say(r3.p.amt >= 1000 ? 'CH3_027B' : 'CH3_027')
      }
      // ---- H4：同一段程式換上新的潮，自己重跑。把潮寫死的話，米洛會發現亮的還是剛才那幾張
      if (!t.done && at() === 4) {
        if (!beat('h4-028')) runTool(true, '同一段程式，換上第四手的牌再跑一次')
        syncMain()
        const frozen = toolView.current.state === 'ok' && tideFrozen(toolView.current.up, t.tide.r)
        if (frozen) setEditHi(true)
        await once('h4-028', () => s.say(frozen ? 'CH3_028W' : 'CH3_028'))
        await once('h4-031R', () => s.say('CH3_031R'))
        // 把握報一個 1 到 9 的數字：沒有標準答案，奧斯卡不評
        if (ch3().conf4 === null) {
          const c = await askConf(s)
          setCh3({ conf4: c })
          saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
        }
        setConf({ pick: ch3().conf4, open: false })
        await once('h4-033R', () => s.say('CH3_033R'))
        await playHand(s, { ...FREE, prompt: `第四手・潮 ${t.tide.r}：押哪邊、押多少？` })
        setEditHi(false)
        setConf(null)
      }
      // ---- 常規之前：程式還沒算平均賺賠，奧斯卡問一句，玩家把同一段程式接著寫下去
      if (!t.done && at() === 5) {
        if (!hasEvPart(toolCode.current)) {
          await once('h5-035Q', () => s.say('CH3_035Q'))
          await openTool(2, (p) => s.until(p))
          setHold(true)
        }
        await once('h5-035N', () => s.say('CH3_035N'))
        setHold(false)
        // 快轉 H5、H6：每一手的推注、翻牌、收付都看得到
        await montageTo(s, 7)
      }
      // ---- H6 見習發牌員多推一枚：畫面停一下，奧斯卡的手把它推回去
      if (!t.done && at() === 7 && !beat('h6-chip')) {
        const h6 = t.hands.find((h) => h.hand === 6)
        // 這段戲要第 6 手是贏的才說得通；第 6 手輸了的路線不演（待製作人決定，見回報）
        if (h6 && h6.net > 0) {
          // 鏡頭推近到那一枚（跟第 8 手推近同一個做法；減少動態時直接切換取景），停住，奧斯卡的手推回去，再拉回來
          setExtra('out')
          setZoom(EXTRA_CHIP)
          audio.chipClink()
          await s.wait(1600)
          setExtra('back')
          await s.wait(700)
          audio.chipClink()
          await s.wait(1100)
          setExtra(null)
          setZoom(null)
          await s.wait(900)
          await s.say('CH3_036', 'CH3_037', 'CH3_038')
        }
        mark('h6-chip')
      }
      await montageTo(s, 8)
      // ---- H8 緊張的發牌員
      if (!t.done && at() === 8) {
        await once('h8-039', () => s.say('CH3_039', 'CH3_040'))
        setCardHi('nervous')
        if (!beat('h8-041')) {
          // 鏡頭推近見習發牌員按在牌盒上的手（A70 推近，不畫新圖）
          setZoom(SHOE_HAND)
          await s.wait(900)
          await s.say('CH3_041')
          mark('h8-041')
        }
        setZoom(null)
        // 不跳選單：押哪邊、押多少就是聽不聽他。押漲或押平潮＝A（不聽），押退不到一千＝B（聽一半），押退一千以上＝C（全聽）
        let c8: 'A' | 'B' | 'C' = 'A'
        await playHand(s, { ...FREE, prompt: '第 8 手：押什麼、押多少？' }, async (p) => {
          c8 = h8Of(p.kind, p.amt)
          setCh3({ h8: c8 })
          if (c8 === 'A') await s.say('CH3_042A')
        })
        setCardHi(null)
        if (c8 === 'A') await s.say('CH3_043A', 'CH3_044A')
        else await s.say(`CH3_042${c8}`, 'CH3_044BC')
      }
      await montageTo(s, 11)
      // ---- H11 韋斯特霍姆先生
      if (!t.done && at() === 11) {
        await once('h11-046R', () => s.say('CH3_045', 'CH3_046R'))
        // 「我的程式」第三段：接在她自己的程式後面，之後每一手一起重跑
        if (!hasPart3(toolCode.current)) {
          await openTool(3, (p) => s.until(p))
          setHold(true)
        }
        setHold(false)
        await playHand(s, { ...FREE, prompt: '第 11 手：押什麼、押多少？' })
      }
      // 開牌後：不管押哪邊、輸贏，老先生都開口；接著三選一（讀檔回到開牌後也接得上）
      if (at() === 12 && t.hands.some((h) => h.hand === 11) && ch3().oldman === null) {
        await once('h11-047', () => s.say('CH3_047'))
        labRef.current.clearStage()
        const om = (await s.ask(
          [
            { id: 'A', label: '讓他跟' },
            { id: 'B', label: '請他自己下' },
            { id: 'C', label: '問他筆記本記了什麼' },
          ],
          '韋斯特霍姆先生要跟注',
        )) as 'A' | 'B' | 'C'
        setCh3({ oldman: om })
        saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
        await s.say(`CH3_048${om}`)
      }
      await montageTo(s, 13)
      if (!t.done && at() === 13) {
        const r13 = await playHand(s, { ...FREE, prompt: '第 13 手：押什麼、押多少？' })
        if (r13.h.kind === 'UP' && r13.h.win) await s.say('CH3_049')
      }
      // ---- H14 敲杯：開牌那一秒鏡頭被擋，牌格收不到這張牌，只能照杯子的聲音自己記。
      // 每一步都寫進存檔（tapLedger）：還沒填、填了但鏡頭沒回來、發現對不上、已更正，讀檔後和連續玩得到同一張牌格。
      if (!t.done && at() === 14) {
        setStep(2)
        setTab('grid')
        if (toolHand.current !== 14) runTool(true)
        syncMain()
        const pick = await askBet(s, { ...FREE, prompt: '第 14 手：押什麼、押多少？' })
        const p = pick === 'SKIP' ? { kind: 'DOWN' as Kind, amt: 100 } : pick
        noteOrder(p.kind)
        await pushChips(s, p.kind, p.amt)
        over.current = { ghost: null }
        // 先記下「等敲杯」再開牌：開牌那一刻的存檔就已經帶著這個狀態
        setCh3({ tapLedger: { phase: 'WAIT', heard: null, actual: null } })
        await reveal(s, p.kind, p.amt)
        setTapLedger('WAIT', null, t.tide)
        syncMain()
        saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
      }
      if (!t.done && at() === 15 && ch3().tapLedger?.phase === 'WAIT') {
        setStep(2)
        await once('h14-050', async () => {
          setTab('live')
          await s.say('CH3_050', 'CH3_050B')
        })
        setTab('grid')
        setTap('listen')
        setRipple((n) => n + 1)
        glassTaps()
        const v = await s.until(new Promise<number>((res) => (tapRes.current = res)))
        setTap(null)
        if (v === t.tide.r) {
          over.current = null
          setCh3({ tap: v, tapLedger: null })
          runTool(true)
          syncMain()
          saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
          await s.say('CH3_050C_OK')
        } else {
          // 記錯了：沒有人會告訴她。下一手的潮與牌格都照她記的算
          setCh3({ tap: v, ledgerClean: false })
          setTapLedger('GHOST', v, t.tide)
          runTool(true)
          syncMain()
          saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
        }
      }
      if (!t.done && at() === 15) {
        setStep(2)
        setTab('grid')
        runTool(true)
        syncMain()
        const pick = await askBet(s, { ...FREE, prompt: '第 15 手：押什麼、押多少？' })
        const p = pick === 'SKIP' ? { kind: 'DOWN' as Kind, amt: 100 } : pick
        noteOrder(p.kind)
        const tl = ch3().tapLedger
        if (tl?.phase === 'GHOST' && tl.heard) {
          // 老先生坐回去，鏡頭回來了：桌上那張看得到，牌格上還是她記的那個數。米洛不說對錯，要不要更正由她決定
          setTapLedger('MISMATCH', tl.heard, t.tide)
          syncMain()
          saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
          await s.say('CH3_050M')
        }
        await pushChips(s, p.kind, p.amt)
        await reveal(s, p.kind, p.amt)
      }
      await montageTo(s, 18)
      if (!t.done && at() === 18) await playHand(s, { ...FREE, prompt: '第 18 手：押什麼、押多少？' })
      await montageTo(s, 20)
      // ---- H20：跟其他手一樣自由下注，不標 9、不給提示
      if (!t.done && at() === 20) {
        await once('h20-051', () => s.say('CH3_051'))
        if (toolHand.current !== 20) runTool(true)
        syncMain()
        if (!ch3().h20Bet) {
          const pick = await askBet(s, { ...FREE, prompt: '第 20 手：押什麼、押多少？' })
          const p = pick === 'SKIP' ? { kind: 'DOWN' as Kind, amt: 100 } : pick
          setCh3({ h20Bet: p })
          saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
        }
        const b20 = ch3().h20Bet!
        let amt = b20.amt
        if (b20.kind === 'UP') {
          await once('h20-051B', () => s.say('CH3_051B'))
          // 給奧斯卡一個點頭的理由：牌格裡剩下的 9、漲那一塊的「中了拿多少」、或不解釋直接再按一次通訊鍵
          if (ch3().h20 === null) {
            const w = await askPoint(s, b20)
            setCh3({ h20: h20Of(b20.kind, w) })
            saveCh3Checkpoint('CH3_WS_MAIN', ch3(), labRef.current.log)
          }
          const w = ch3().h20 as 'A' | 'B' | 'C'
          await once('h20-051P', () => s.say(w === 'A' ? 'CH3_051P1' : w === 'B' ? 'CH3_051P2' : 'CH3_051P3'))
          await once('h20-051Q', () => s.say('CH3_051Q'))
          if (w === 'C') amt = Math.min(500, t.bank)
        } else if (ch3().h20 === null) {
          setCh3({ h20: h20Of(b20.kind, null) })
        }
        noteOrder(b20.kind)
        await pushChips(s, b20.kind, amt)
        await s.comic('ch3_eight_nine', ch3().table === 'B' ? '一號桌' : '五號桌')
        await s.wait(500)
        engRef.current.comicStep(1)
        const h = await reveal(s, b20.kind, amt)
        if (ch3().h20 === 'SKIP') await s.say('CH3_051D')
        else if (h.win) await s.say('CH3_051C')
        await s.comicEnd({ autoMs: 900, fade: true })
      }
      // ---- H21 起：直到破兩萬、輸光或第 24 手
      while (!t.done) {
        const q = t.quote()
        if (q.playable) await playHand(s, { ...FREE, prompt: `第 ${q.hand} 手：押什麼、押多少？` })
        else {
          montage.current = true
          syncMain()
          await routine(s)
          montage.current = false
          syncMain()
        }
      }
      const reached = t.bank >= 20000
      setCh3({ reached, mainHands: [...t.hands], bank: t.bank, rFails: labRef.current.fails })
      setClock('22:40')
      if (reached) await s.say('CH3_051E')
      else await s.say('CH3_051F', 'CH3_051G')
      saveCh3Checkpoint('CH3_CORRIDOR', ch3(), labRef.current.log)
      go('CH3_CORRIDOR')
    },
    [act],
  )

  // ================================================================ 藍廳門口
  useSequence(
    async (s) => {
      if (act !== 'corridor') return
      audio.setRain('off')
      await s.wait(500)
      await s.comic('ch3_roche_door', ch3().tie === 'NAVY' ? 'navy' : 'crimson')
      await s.say('CH3_052', 'CH3_053', 'CH3_053B', 'CH3_054')
      const c = (await s.ask(
        [
          { id: 'A', label: '問他：「他認出你了嗎？」' },
          { id: 'B', label: '在手牌紀錄加註「22:45 羅許，藍廳門口」' },
          { id: 'C', label: '沉默，等他' },
        ],
        '藍廳門口',
      )) as 'A' | 'B' | 'C'
      setCh3({ roche: c, rocheNote: c === 'B' })
      await s.say(`CH3_054${c}`)
      await s.comicEnd({ autoMs: 700, fade: true })
      saveCh3Checkpoint('CH3_WS_BLUE', { ...ch3(), blueRounds: [] })
      go('CH3_WS_BLUE')
    },
    [act],
  )

  // ================================================================ 藍廳
  const B = useRef<BlueTable | null>(null)
  const [btab, setBtab] = useState<BlueTab>('live')
  const [bv, setBv] = useState<BlueView | null>(null)
  const bflash = useRef<string | null>(null)
  const [calling, setCalling] = useState(false)
  const callRes = useRef<((a: BlueAct) => void) | null>(null)
  const [deadline, setDeadline] = useState<{ at: number; total: number } | null>(null)
  const [hover, setHover] = useState<Call | null>(null)
  /** 藍廳：玩家按過「查勝率」 */
  const [odds, setOdds] = useState(false)
  // 場六：洗手間（圖 → 敲門 → 邀請卡 → 十二手紀錄單）
  const [wash, setWash] = useState<WashStage | null>(null)
  const [knock, setKnock] = useState(false)
  const sheetRes = useRef<(() => void) | null>(null)
  const invite = wash === 'invite' || wash === 'sheet'
  const thumbOn = useRef(false)
  const blueClosed = useRef(false)
  const keepSave = useRef<(() => void) | null>(null)
  const [blueBrief, setBlueBrief] = useState(false)
  const blueBriefRes = useRef<(() => void) | null>(null)
  const askBlueBrief = async (s: Seq) => {
    setBlueBrief(true)
    await s.until(new Promise<void>((res) => (blueBriefRes.current = res)))
    setBlueBrief(false)
  }
  const syncBlue = useCallback(() => {
    const b = B.current
    if (!b) return
    const c = engRef.current.gsRef.current.ch3
    setBv({
      tide: b.tide,
      counts: [...b.counts],
      gone: new Set(b.revealed.map(keyOf)),
      rounds: [...b.rounds],
      round: b.round,
      stake: BLUE_STAKES[Math.min(11, b.round)],
      flash: bflash.current,
      kept: c.kept,
      canAct: false,
      askedNoor: c.askNoor,
      askedVdb: c.askVdb,
      note: c.rocheNote ? ROCHE_NOTE : null,
      thumb: thumbOn.current,
    })
  }, [])
  const sendBlue = (a: BlueAct) => {
    const r = callRes.current
    if (!r) return
    callRes.current = null
    audio.uiTick()
    r(a)
  }
  // 計時（R5 起，依時間模式）
  useEffect(() => {
    if (!deadline) return
    const ms = Math.max(0, deadline.at - Date.now())
    const id = window.setTimeout(() => sendBlue('TIMEOUT'), ms)
    return () => window.clearTimeout(id)
  }, [deadline])

  useSequence(
    async (s) => {
      if (act !== 'blue') return
      // 進藍廳：收掉主賭廳的任務說明、終端畫面與圖紙
      labRef.current.clearStage()
      const b = new BlueTable(blueDeck())
      B.current = b
      const saved = ch3()
      const resumed = saved.resume && saved.blueRounds.length > 0
      // 接續（含剛進藍廳、一手都還沒喊的存檔）：主賭廳累積的 R 段落要放回來
      if (saved.resume) restoreLog()
      if (resumed) {
        for (const r of saved.blueRounds) {
          b.redrawDead()
          b.play(r.call, r.timeout)
        }
        setCh3({ resume: false, blueRounds: [...b.rounds], blueNet: b.cum, susp: b.susp })
        showToast(b.round >= 12 ? '從存檔接續：藍廳收桌' : `從存檔接續：藍廳第 ${b.round + 1} 手`)
      } else setCh3({ resume: false, blueRounds: [], blueNet: 0, susp: 0, kept: [] })
      // 主賭廳那一段的逐手紀錄：沿用已經存下來的（同一晚）
      const mainLog = loadCh3Replay()?.main ?? ch3().mainHands.map((h) => logOfMain(h))
      const saveBlue = (done: boolean) => {
        const kept = ch3().kept
        saveCh3Replay({ source: 'player', main: mainLog, blue: b.rounds.map((r) => logOfBlue(r, kept.includes(r.round))), blueDone: done, ...(ch3().rocheNote ? { blueNote: ROCHE_NOTE } : {}) })
        saveCh3Checkpoint('CH3_WS_BLUE', ch3())
      }
      keepSave.current = () => saveBlue(b.round >= 12 && blueClosed.current)
      blueClosed.current = false
      syncBlue()
      audio.setRain('off')
      await s.wait(600)
      const c0 = ch3()
      if (!resumed) {
        await s.say(c0.reached ? 'CH3_055' : 'CH3_055B')
        if (c0.tie === 'NAVY') await s.say('CH3_056B', 'CH3_056B2')
        else await s.say('CH3_056A')
        await s.say('CH3_057', 'CH3_058', 'CH3_059')
        await askBlueBrief(s)
      }
      for (let r = b.round + 1; r <= 12; r++) {
        for (const d of b.redrawDead()) {
          bflash.current = keyOf(d.next)
          syncBlue()
          await s.wait(420)
        }
        bflash.current = null
        setClock(b.rounds.length ? b.rounds[b.rounds.length - 1].clock : '22:52')
        syncBlue()
        if (r === 5) await s.say('CH3_063')
        // 等喊注（期間可以把任何一手留著、可以問奧斯卡）
        let call: Call
        let timeout = false
        for (;;) {
          const secs = r >= 5 ? BLUE_TIMER[engRef.current.gsRef.current.timeMode] ?? null : null
          setCalling(true)
          setBv((v) => (v ? { ...v, canAct: true } : v))
          if (secs) setDeadline({ at: Date.now() + secs * 1000, total: secs * 1000 })
          const a = await s.until(new Promise<BlueAct>((res) => (callRes.current = res)))
          setDeadline(null)
          setCalling(false)
          setHover(null)
          setBv((v) => (v ? { ...v, canAct: false } : v))
          if (a === 'NOOR') {
            setCh3({ askNoor: true })
            // 鏡頭切到努兒的拇指（A81），播完切回
            thumbOn.current = true
            syncBlue()
            await s.say('CH3_066')
            thumbOn.current = false
            syncBlue()
            continue
          }
          if (a === 'VDB') {
            setCh3({ askVdb: true })
            syncBlue()
            setCardHi('gut')
            await s.say('CH3_066B', 'CH3_066C')
            setCardHi(null)
            continue
          }
          if (a === 'TIMEOUT') {
            const sd = b.sides()
            call = sd.weak === 'UP' ? 'DOWN' : 'UP'
            timeout = true
            await s.say('CH3_064')
          } else call = a
          break
        }
        await s.wait(380)
        const rd = b.play(call, timeout)
        audio.chipClink()
        bflash.current = keyOf(b.tide)
        setClock(rd.clock)
        syncBlue()
        setCh3({ blueRounds: [...b.rounds], blueNet: b.cum, susp: b.susp })
        saveBlue(false)
        await s.wait(700)
        bflash.current = null
        syncBlue()
        // 回合後台詞：照實作單第 10 節由上到下；只播一次的從回合紀錄判斷（重整後不重播）
        const after = blueLinesAfter(b.rounds, r)
        if (after.length) await s.say(...after)
        // 第一次把某一手留著：米洛看到她圈起來。她說不出哪裡怪，只是先留著（存在 beats，重整後不重播）
        if (ch3().kept.length > 0 && !ch3().beats.includes('blue-069B')) {
          setCh3({ beats: [...ch3().beats, 'blue-069B'] })
          await s.say('CH3_069B', 'CH3_069C')
        }
        if (r === 8) {
          await s.say('CH3_067')
          await s.comic('ch3_lady_chip')
          await s.say('CH3_070')
          const l = (await s.ask(
            [
              { id: 'A', label: '承認：「是的，夫人。」' },
              { id: 'B', label: '用禮儀擋：「在藍廳讓客人很失禮。」' },
              { id: 'C', label: '反問：「您希望我怎麼喊？」' },
            ],
            '「你在讓我嗎，林德先生？」',
          )) as 'A' | 'B' | 'C'
          setCh3({ lady: l })
          await s.say(`CH3_070${l}`)
          engRef.current.comicStep(1)
          await s.say('CH3_071')
          await s.comicEnd({ autoMs: 800, fade: true })
        }
        const late = blueLinesLate(b.rounds, r)
        if (late.length) await s.say(...late)
      }
      const net = b.cum
      setCh3({ blueRounds: [...b.rounds], blueNet: net, susp: b.susp })
      // 收局之後的每一拍都記在 beats（跟著存檔）：重整後接回同一拍，不重播
      const beatB = (id: string) => ch3().beats.includes(id)
      const markB = (id: string) => {
        if (!beatB(id)) setCh3({ beats: [...ch3().beats, id] })
        saveCh3Checkpoint('CH3_WS_BLUE', ch3())
      }
      if (!beatB('blue-074')) {
        await s.say(blueCloseLine(net), `CH3_074_S${suspFlag(b.susp)}`)
        markB('blue-074')
      }
      // ---- 洗手間：鏡頭換成洗手間的圖，不再掛藍廳賭桌
      setClock('00:20')
      setWash('room')
      if (!beatB('wash-077')) {
        await s.wait(700)
        await s.say(net > 0 ? 'CH3_075' : net === 0 ? 'CH3_075B' : 'CH3_075C', 'CH3_076', 'CH3_077')
        markB('wash-077')
      }
      // 「我的七，還是妳的七？」這一章不回答（CH5_068_A 才回）：艾達還沒回答，就有人敲門
      if (!beatB('wash-079')) {
        await s.wait(350)
        setKnock(true)
        audio.woodThunk()
        await s.wait(330)
        audio.woodThunk()
        await s.wait(1100)
        setKnock(false)
        // 079：圖暗下去，邀請卡滑進畫面中間
        setClock('00:30')
        setWash('invite')
        await s.wait(650)
        await s.say('CH3_079')
        markB('wash-079')
      }
      // 十二手紀錄單：圈或取消，按「收進卷宗」（一手都不圈也可以收）。這一章不替她下結論
      setClock('00:30')
      setWash('sheet')
      await s.until(new Promise<void>((res) => (sheetRes.current = res)))
      blueClosed.current = true
      saveBlue(true)
      setWash('invite')
      await s.say('CH3_080', 'CH3_087')
      setCh3({ rFails: Math.max(ch3().rFails, labRef.current.fails) })
      saveCh3Checkpoint('CH3_HUB_EPILOGUE', ch3())
      go('CH3_HUB_EPILOGUE')
    },
    [act],
  )
  /** 把某一手留著／放回去（純介面動作，隨時可按；逐手紀錄跟著更新） */
  const toggleKeep = (round: number) => {
    const cur = ch3().kept
    audio.uiTick()
    setCh3({ kept: cur.includes(round) ? cur.filter((x) => x !== round) : [...cur, round].sort((a, b) => a - b) })
    syncBlue()
    keepSave.current?.()
  }

  // ================================================================ 版面
  const writing = !!lab.task
  const showR = writing || hold
  const choosing = !!eng.choice
  const acting = !!bet || tap === 'listen' || calling
  const focus = writing ? 'center' : choosing || acting ? 'right' : hold ? 'center' : 'left'
  const line = eng.line
  const speaking = !!line && (eng.speaking || eng.awaiting)
  const compact = choosing || acting || invite || act === 'blue'
  const goal =
    lab.task?.goal ??
    (act === 'main'
      ? tap === 'listen'
        ? '聽杯子：奧斯卡敲了幾下？'
        : bet
          ? bet.prompt
          : '五千籌碼，在潮線桌上贏到兩萬'
      : act === 'corridor'
        ? '藍廳門口'
        : calling
          ? '照說明卡喊，讓夫人贏；哪一手想問，就留著'
          : wash === 'sheet'
            ? SHEET_HEAD
            : invite
              ? '船長晚宴邀請卡'
              : wash
                ? '藍廳收桌'
                : '藍廳對潮：讓夫人贏，而且不能被看穿')

  const tableName = eng.gs.ch3.table === 'B' ? '一號桌' : eng.gs.ch3.table ? '五號桌' : ''
  // 看桌：主賭廳與藍廳（含洗手間）同一個骨架。鏡頭放大、下注列貼在鏡頭正下方、右邊一塊放狀態、牌格、她的程式
  const tableView = !showR && (act === 'main' || act === 'blue')
  const sideOn = tableView && !wash
  useEffect(() => {
    if (!camIntro || showR) return
    const id = window.setTimeout(() => setCamIntro(false), 1200)
    return () => window.clearTimeout(id)
  }, [camIntro, showR])
  // 疊在袖扣鏡頭畫面上的：第 4 手的 1 到 9（照原本放在鏡頭左下角的絨布上）
  const camOverlay =
    act !== 'main' ? null : (
      <>
        {conf && (
          <div className="absolute bottom-2.5 left-2.5 z-20" data-testid="conf-pad" data-open={conf.open ? 1 : 0}>
            {conf.open ? (
              <div className="grid grid-cols-5 gap-[3px] bg-[#0D1A14]/80 p-1 shadow-[0_6px_16px_rgba(0,0,0,0.5)]">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <button
                    key={n}
                    className="h-8 w-8 bg-[#1F3A2C] font-mono text-[15px] text-[#EFE9DC] hover:bg-[#2C5240] focus:bg-[#2C5240] focus:outline focus:outline-2 focus:outline-[#E9D9B4]"
                    onClick={() => pickConf(n)}
                    data-conf={n}
                  >
                    {n}
                  </button>
                ))}
              </div>
            ) : (
              conf.pick !== null && (
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#E9D9B4]/80 bg-[#1F3A2C]/85 font-mono text-[18px] text-[#F4EFE4]" data-testid="conf-pick">
                  {conf.pick}
                </div>
              )
            )}
          </div>
        )}
      </>
    )
  const wideStage = !showR
  const mvx: TrackerView | null = mv ? { ...mv, dings, zoom, extra } : null
  const betHover = bet || point ? hoverKind : null
  const demo = act === 'main' && eng.gs.ch3.demoFlips < 4 && !toolCode.current && (mv?.hand ?? 1) <= 3
  const dealClick = () => {
    audio.uiTick()
    const r = dealRes.current
    dealRes.current = null
    r?.()
  }
  const mainRow =
    act === 'main' && mvx && T.current ? (
      tap === 'listen' ? (
        <TapRow
          ripple={ripple}
          onReplay={() => {
            setRipple((n) => n + 1)
            glassTaps()
          }}
          onPick={(v) => {
            if (v === 1 || v === 9) return showToast(`${v} 是死潮：發牌員會當場重翻，桌上不會停在那張。`)
            if (v === 8) return showToast('8 是平潮：發牌員會喊出來，耳機裡聽得到。')
            audio.uiTick()
            tapRes.current?.(v)
            tapRes.current = null
          }}
        />
      ) : point ? (
        <BetRow
          key={`point-${T.current.hand}`}
          v={mvx}
          req={{ kinds: [point.kind], prompt: '第 20 手：押什麼、押多少？' }}
          bank={T.current.bank}
          lock={point}
          onHover={setHoverKind}
          onStack={(st) => {
            stack.current = st
            syncMain()
          }}
          onPick={() => undefined}
          onPoint={(w) => sendPoint(w)}
        />
      ) : bet && !lab.task ? (
        <BetRow
          key={`${T.current.hand}-${bet.prompt}`}
          v={mvx}
          req={bet}
          bank={T.current.bank}
          onHover={setHoverKind}
          onStack={(st) => {
            stack.current = st
            syncMain()
          }}
          onPick={(p) => betRes.current?.(p)}
        />
      ) : (
        <StaticRow v={mvx} bank={T.current.bank} demo={demo} onDeal={deal ? dealClick : undefined} />
      )
    ) : null

  const bvx: BlueView | null = bv ? { ...bv, canAct: bv.canAct && calling } : null
  const toggleOdds = () => {
    audio.uiTick()
    setOdds((x) => !x)
  }
  const blueRow =
    act === 'blue' && bvx && !wash ? (
      <BlueRow v={bvx} b={B.current} calling={calling} deadline={deadline} oddsOn={odds} onHover={setHover} onCall={(c) => sendBlue(c)} onKeep={toggleKeep} onAsk={(w) => sendBlue(w === 'noor' ? 'NOOR' : 'VDB')} />
    ) : null

  const left =
    act === 'blue' ? (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        {wash && bv ? (
          // 洗手間、邀請卡、十二手紀錄單：鏡頭照同樣的大小，其他不變
          <StageFit row={<div className="h-full" />}>
            <div className="absolute inset-0 flex">
              <WashroomPane
                stage={wash}
                knock={knock}
                rounds={bv.rounds}
                kept={bv.kept}
                note={bv.note ?? null}
                onKeep={toggleKeep}
                onDone={() => {
                  audio.uiTick()
                  const r = sheetRes.current
                  sheetRes.current = null
                  r?.()
                }}
              />
            </div>
          </StageFit>
        ) : bvx && (
          <BlueRoomTable
            tab={btab}
            onTab={setBtab}
            v={bvx}
            wide={wideStage}
            hoverCall={calling ? hover : null}
            briefOpen={blueBrief}
            onBriefDone={() => {
              audio.uiTick()
              blueBriefRes.current?.()
              blueBriefRes.current = null
            }}
            onKeep={toggleKeep}
            onAsk={(w) => sendBlue(w === 'noor' ? 'NOOR' : 'VDB')}
            betRow={blueRow}
            oddsOn={odds}
            onOdds={toggleOdds}
          />
        )}
      </div>
    ) : (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        {mvx ? (
          <TidelineTable
            tab={act === 'corridor' ? 'live' : tab}
            onTab={setTab}
            v={mvx}
            camOverlay={camOverlay}
            onPickNine={point ? () => sendPoint('A') : undefined}
            doc={doc}
            onDoc={setDoc}
            onFixLedger={fixLedger}
            wide={wideStage && act !== 'corridor'}
            hoverKind={betHover}
            tableName={tableName}
            betRow={mainRow}
            camIntro={camIntro}
            briefOpen={mainBrief}
            onBriefDone={() => {
              audio.uiTick()
              mainBriefRes.current?.()
              mainBriefRes.current = null
            }}
          />
        ) : (
          <TidelineTable
            tab="live"
            onTab={setTab}
            doc={doc}
            onDoc={setDoc}
            wide={wideStage && act !== 'corridor'}
            tableName={tableName}
            v={{ tide: null, counts: [4, 4, 4, 4, 4, 4, 4, 4, 4], gone: new Set(), tool: NO_TOOL, toolHand: null, bank: ch3().bank, hand: 24, last: null, blocked: false, tapGhost: null, flash: null, spot: null, montage: false, mismatch: null, stack: null, push: null }}
          />
        )}
      </div>
    )

  const sideSpeaker = speaking && line && (line.speaker === 'VDB' || line.speaker === 'ROCHE' || line.speaker === 'NOOR') ? line.speaker : null
  const meter = act === 'blue' && bv ? <SuspicionMeter susp={ch3().susp} hover={hover && B.current && calling ? (hover === 'UP' ? B.current.sides().up.inc : B.current.sides().dn.inc) : null} /> : null
  const speakerNote = (
    <AnimatePresence mode="wait">
      {sideSpeaker && act !== 'blue' ? (
        <motion.div key={sideSpeaker} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 bg-[#111820]/85 px-2 py-1.5" data-testid="ws-side-speaker">
          <Ch3Portrait id={sideSpeaker === 'VDB' ? 'vanderbilt' : sideSpeaker === 'ROCHE' ? 'roche' : 'noor'} className="h-9 w-9 shrink-0" />
          <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">{SPEAKER_ZH[line!.speaker]}</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
  const statusNote = sideOn ? (
    sideSpeaker || cardHi ? (
      <div className="flex shrink-0 flex-col gap-1.5">
        {speakerNote}
        {cardHi && <MiniPartnerCard hi={cardHi} v={ch3().partner} />}
      </div>
    ) : null
  ) : (
    <div className="flex shrink-0 flex-col gap-1.5">
      {meter}
      {speakerNote}
      {cardHi && <MiniPartnerCard hi={cardHi} v={ch3().partner} />}
    </div>
  )
  const sideNote = tap === 'listen' ? '聽杯子：奧斯卡敲了幾下？' : bet && !lab.task ? bet.prompt : point ? '第 20 手：押什麼、押多少？' : null
  const portrait = !sideOn ? (
    <OscarPortrait compact={compact} />
  ) : act === 'main' && mvx ? (
    <MainSide
      v={mvx}
      code={eng.gs.ch3.toolCode ?? toolCode.current}
      hoverKind={betHover}
      canEdit={!!bet && !lab.task}
      editHi={editHi}
      onEditTool={() => editTool(false)}
      onExtendTool={() => editTool(true)}
      onFixLedger={fixLedger}
      onPickNine={point ? () => sendPoint('A') : undefined}
      note={sideNote}
      onCard={cardMode === 'tab' ? openCard : undefined}
      program={!choosing}
    />
  ) : act === 'blue' && bvx ? (
    <BlueSide
      status={<BlueStatus v={bvx} onCard={cardMode === 'tab' ? <CardLink onCard={openCard} /> : null} />}
      meter={meter}
      grid={<BlueGrid v={bvx} wide slim hoverCall={calling ? hover : null} oddsOn={odds} onOdds={toggleOdds} />}
      record={<BlueRecord v={bvx} onKeep={toggleKeep} />}
      program={!choosing}
    />
  ) : (
    <OscarPortrait compact={compact} />
  )

  const title = act === 'blue' ? (wash ? '子午線號・洗手間' : '子午線號・藍廳對潮') : act === 'corridor' ? '子午線號・藍廳門口' : `子午線號・大賭廳${tableName}`
  const clockNode =
    act === 'main' ? (
      <SceneClock label={clock} sub="目標 20,000" progress={progress(clock, '21:10', '22:40')} />
    ) : (
      <SceneClock label={clock} sub={act === 'corridor' ? '藍廳' : '00:30 收桌'} progress={progress(clock, '22:45', '00:30')} />
    )

  return (
    <>
    {/* 看桌時「提奧多的卡片」收在右邊狀態旁邊，螢幕左緣那一張不擋鏡頭 */}
    <TheoCardLayer mode={sideOn && cardMode === 'tab' ? null : cardMode} onOpen={openCard} onClose={closeCard} />
    <WorkstationShell
      title={title}
      subtitle="十一月二十日"
      focus={focus}
      writingR={showR}
      hideCenter={!showR}
      wideCols={tableView ? '66fr 34fr' : undefined}
      leftLabel={act === 'blue' ? (wash ? '洗手間' : '藍廳桌面') : '潮線追蹤器'}
      left={left}
      goal={goal}
      clock={clockNode}
      portraitCompact={compact}
      portrait={portrait}
      statusNote={statusNote}
      toast={toast}
      dossierSteps={sideOn || choosing || acting ? undefined : CH3_STEPS}
      dossierIndex={step}
      dossierCompact={compact}
      subtitleIdleText={goal}
    />
    </>
  )
}

// ---------------------------------------------------------------- 下注列（主賭廳）
// 貼在鏡頭正下方：押退、押平潮、押漲三塊（機率和平均來自她的程式，中了和沒中來自 settle），四疊籌碼，通訊鍵。
// 方向、籌碼疊都由玩家定；按下通訊鍵，奧斯卡才把注推出去。不標哪一塊比較好。
/** 方向由左到右：退、平潮、漲（跟牌格一致） */
const KIND_KEYS: Kind[] = ['DOWN', 'TIE', 'UP']
const CHIP_DIR = 'assets/ch3table/'
/** 四疊籌碼用桌上那幾疊的圖（不畫新圖），越大疊越高 */
const STACK_IMG: Record<Tier, { src: string; h: number }> = {
  min: { src: `${CHIP_DIR}ch3_chips_navy_short.webp`, h: 18 },
  small: { src: `${CHIP_DIR}ch3_chips_navy_short.webp`, h: 26 },
  mid: { src: `${CHIP_DIR}ch3_chips_navy_medium.webp`, h: 32 },
  big: { src: `${CHIP_DIR}ch3_chips_burgundy_tall.webp`, h: 38 },
}
const stacksOf = (bank: number) => TIER_ORDER.map((tr) => ({ tr, amt: betAmount(tr, bank).amt }))

function StackButton({ tr, amt, on, disabled, onEnter, onLeave, onPick }: { tr: Tier; amt: number; on: boolean; disabled: boolean; onEnter: () => void; onLeave: () => void; onPick: () => void }) {
  const img = STACK_IMG[tr]
  return (
    <button
      className={`flex h-full w-[48px] shrink-0 flex-col items-center justify-between py-1.5 transition-colors disabled:cursor-default ${on ? 'bg-[#1F2B33]' : 'bg-[#0F171E]/92 enabled:hover:bg-[#18232B]'}`}
      style={{ boxShadow: on ? 'inset 0 0 0 1.5px #C89A5B' : 'inset 0 0 0 1px rgba(214,206,190,0.12)' }}
      disabled={disabled}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
      onClick={onPick}
      data-bet-tier={tr}
      data-on={on ? 1 : 0}
      title={fmtMoney(amt)}
    >
      <span className={`font-serif-tc text-[12px] ${on ? 'text-[#F0E9DC]' : 'text-[#8E9BA3]'}`}>{TIER_ZH[tr]}</span>
      <img src={img.src} alt="" draggable={false} className="pointer-events-none w-auto select-none" style={{ height: img.h }} />
      <span className={`font-mono text-[12px] tabular ${on ? 'text-[#F0E9DC]' : 'text-[#C8D0D6]'}`}>{fmtMoney(amt)}</span>
    </button>
  )
}

/** 通訊鍵：在最右邊，上面寫這一注的方向和金額 */
function CommKey({ ready, label, onClick, on = false }: { ready: boolean; label: string; onClick?: () => void; on?: boolean }) {
  return (
    <button
      className={`flex h-full w-[84px] shrink-0 flex-col items-center justify-center gap-1 transition-colors ${ready ? 'bg-[#2A2219] text-[#F4EFE4] hover:bg-[#3A2E20]' : 'bg-[#0F171E]/92 text-[#6E7D87]'}`}
      style={{ boxShadow: ready || on ? 'inset 0 0 0 1.5px #C89A5B' : 'inset 0 0 0 1px rgba(214,206,190,0.12)' }}
      disabled={!ready}
      onClick={onClick}
      data-testid="bet-confirm"
    >
      <span className="font-serif-tc text-[14px] tracking-[0.16em]">通訊鍵</span>
      <span className="whitespace-nowrap font-serif-tc text-[12px]">{label}</span>
    </button>
  )
}

function BetRow({
  v,
  req,
  bank,
  onHover,
  onStack,
  onPick,
  lock,
  onPoint,
}: {
  v: TrackerView
  req: BetReq
  bank: number
  onHover: (k: Kind | null) => void
  onStack: (s: { kind: Kind; amt: number } | null) => void
  onPick: (p: BetPick) => void
  /** 第 20 手等理由：方向和注額已經定了，下注列上只剩漲那一塊的「中了」和通訊鍵可以點（牌格裡的 9 在右邊） */
  lock?: { kind: Kind; amt: number }
  onPoint?: (w: 'B' | 'C') => void
}) {
  const stacks = stacksOf(bank)
  const [kind, setKind] = useState<Kind | null>(lock ? lock.kind : req.kinds.length === 1 ? req.kinds[0] : null)
  /** 選了哪一疊（第幾檔）；第 20 手鎖住時就是那一注 */
  const [tier, setTier] = useState<number | null>(null)
  const [hovTier, setHovTier] = useState<number | null>(null)
  const [hovKind, setHovKind] = useState<Kind | null>(null)
  const amt = lock ? lock.amt : tier !== null ? stacks[tier].amt : 0
  /** 三塊照多少錢算：滑到的那一疊 → 選了的那一疊 → 都沒有用押一百 */
  const shown = lock ? lock.amt : hovTier !== null ? stacks[hovTier].amt : amt || MIN_BET
  const stackCb = useRef(onStack)
  stackCb.current = onStack
  useEffect(() => {
    stackCb.current(amt > 0 ? { kind: kind ?? 'UP', amt } : null)
  }, [kind, amt])
  useEffect(() => () => stackCb.current(null), [])
  const onHoverRef = useRef(onHover)
  onHoverRef.current = onHover
  const ready = !!kind && amt >= MIN_BET
  const confirm = () => {
    if (lock) return onPoint?.('C')
    audio.uiTick()
    if (kind && ready) onPick({ kind, amt })
  }
  const pickTier = (i: number) => {
    audio.chipDrop(false)
    setTier(i)
  }
  // 鍵盤：左右選方向（退、平潮、漲）、上下選籌碼疊（最低、小、中、大）、Enter 是通訊鍵。Tab 留給提奧多的便條
  const keyRef = useRef({ kind, tier, ready, confirm })
  keyRef.current = { kind, tier, ready, confirm }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      const cur = keyRef.current
      if (e.key === 'Enter') {
        e.preventDefault()
        if (cur.ready) cur.confirm()
        return
      }
      if (lock) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        const order = KIND_KEYS.filter((k) => req.kinds.includes(k))
        const i = cur.kind ? order.indexOf(cur.kind) : e.key === 'ArrowLeft' ? order.length : -1
        const next = order[Math.max(0, Math.min(order.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)))]
        setKind(next)
        onHoverRef.current(next)
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        const i = cur.tier === null ? (e.key === 'ArrowUp' ? 0 : TIER_ORDER.length - 1) : cur.tier + (e.key === 'ArrowUp' ? 1 : -1)
        audio.chipDrop(false)
        setTier(Math.max(0, Math.min(TIER_ORDER.length - 1, i)))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lock, req.kinds, bank])
  const enter = (k: Kind) => {
    setHovKind(k)
    onHover(k)
  }
  const leave = () => {
    setHovKind(null)
    onHover(kind)
  }
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="flex h-full gap-1.5" data-testid="bet-panel" data-lock={lock ? 1 : 0}>
      <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5">
        {KIND_KEYS.map((k) => {
          const can = req.kinds.includes(k) && !lock
          const block = (
            <BetBlock
              k={k}
              v={v}
              amt={shown}
              on={kind === k}
              hovered={hovKind === k}
              win={lock && k === 'UP' ? (txt) => <button className="text-left text-[#9fc3a9] underline decoration-[#9fc3a9]/50 underline-offset-[3px] hover:text-[#C9E6D2]" onClick={() => onPoint?.('B')} data-testid="bet-win-point">{txt}</button> : undefined}
            />
          )
          return can ? (
            <button
              key={k}
              className="h-full min-w-0 text-left"
              onMouseEnter={() => enter(k)}
              onMouseLeave={leave}
              onFocus={() => enter(k)}
              onBlur={leave}
              onClick={() => {
                audio.uiTick()
                setKind(k)
                onHover(k)
              }}
              data-bet-kind={k}
            >
              {block}
            </button>
          ) : (
            <div key={k} className={`h-full min-w-0 ${lock ? '' : 'opacity-45'}`} onMouseEnter={lock ? () => enter(k) : undefined} onMouseLeave={lock ? leave : undefined} data-bet-kind={k} data-disabled={1}>
              {block}
            </div>
          )
        })}
      </div>
      <div className="flex shrink-0 gap-1">
        {stacks.map((s, i) => (
          <StackButton
            key={s.tr}
            tr={s.tr}
            amt={s.amt}
            on={lock ? s.amt === lock.amt && stacks.findIndex((x) => x.amt === lock.amt) === i : tier === i}
            disabled={!!lock}
            onEnter={() => setHovTier(i)}
            onLeave={() => setHovTier(null)}
            onPick={() => pickTier(i)}
          />
        ))}
      </div>
      <CommKey ready={ready} label={ready ? `押${KIND_ZH[kind!]} ${fmtMoney(amt)}` : !kind ? '先選方向' : '再選籌碼'} onClick={confirm} />
    </motion.div>
  )
}

/** 不能點的時候：示範兩手（三塊不顯示字，「開牌」在這一列）、下令之後到結算完（顯示剛下的那一注）、快轉的手（奧斯卡照她的程式押了什麼） */
function StaticRow({ v, bank, demo, onDeal }: { v: TrackerView; bank: number; demo: boolean; onDeal?: () => void }) {
  const stacks = stacksOf(bank)
  const p = v.push
  const shown = p?.amt ?? MIN_BET
  const at = p ? stacks.findIndex((s) => s.amt === p.amt) : -1
  return (
    <div className="flex h-full gap-1.5" data-testid="bet-row-static" data-mode={demo ? 'demo' : v.montage ? 'montage' : p ? 'pushed' : 'idle'}>
      <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5">
        {KIND_KEYS.map((k) => (
          <div key={k} className="h-full min-w-0" data-bet-kind={k} data-disabled={1}>
            <BetBlock k={k} v={v} amt={shown} blank={demo} on={!demo && p?.kind === k} />
          </div>
        ))}
      </div>
      {demo ? (
        <div className="flex w-[284px] shrink-0 items-center justify-center bg-[#0F171E]/92" style={{ boxShadow: 'inset 0 0 0 1px rgba(214,206,190,0.12)' }}>
          {onDeal && (
            <button className="choice choice-accent !w-auto !px-8 !py-2 text-center text-[15px] tracking-[0.3em]" autoFocus onClick={onDeal} data-testid="demo-deal">
              開牌
            </button>
          )}
        </div>
      ) : v.montage ? (
        <div className="flex w-[284px] shrink-0 flex-col items-center justify-center gap-1 bg-[#0F171E]/92 px-2" style={{ boxShadow: 'inset 0 0 0 1px rgba(214,206,190,0.12)' }} data-testid="bet-montage">
          <span className="font-serif-tc text-[13px] tracking-[0.08em] text-[#C8A679]">快轉：奧斯卡照妳的程式押</span>
          <span className="font-serif-tc text-[13px] text-[#E4DFD4]">{p ? `押${KIND_ZH[p.kind]} ${fmtMoney(p.amt)}` : ' '}</span>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 gap-1">
            {stacks.map((s, i) => (
              <StackButton key={s.tr} tr={s.tr} amt={s.amt} on={i === at} disabled onEnter={() => undefined} onLeave={() => undefined} onPick={() => undefined} />
            ))}
          </div>
          <CommKey ready={false} on={!!p} label={p ? `押${KIND_ZH[p.kind]} ${fmtMoney(p.amt)}` : ' '} />
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- 敲杯（第 14 手：鏡頭整個是粗花呢，1 到 9 和重播在下注列）
function TapRow({ ripple, onReplay, onPick }: { ripple: number; onReplay: () => void; onPick: (v: number) => void }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex h-full items-center gap-3 bg-[#0F171E]/92 px-3" style={{ boxShadow: 'inset 0 0 0 1px rgba(214,206,190,0.12)' }} data-testid="tap-pad">
      <div className="relative flex h-full w-[88px] shrink-0 items-center justify-center overflow-hidden">
        {[0, 1].map((i) => (
          <motion.span
            key={`${ripple}-${i}`}
            className="absolute h-8 w-8 rounded-full"
            style={{ boxShadow: '0 0 0 2px rgba(233,217,180,0.7)' }}
            initial={{ scale: 0.3, opacity: 0.9 }}
            animate={{ scale: 2.6, opacity: 0 }}
            transition={{ duration: 1.1, delay: i * 0.58, ease: 'easeOut' }}
          />
        ))}
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#E4DFD4]">戒指敲杯</span>
      </div>
      <div className="shrink-0 font-serif-tc text-[14px] text-[#C8A679]">剛才那張是幾？</div>
      <div className="grid min-w-0 flex-1 grid-cols-9 gap-1">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} className="btn !h-10 justify-center !px-0 !py-0 font-mono !text-[15px]" onClick={() => onPick(i + 1)} data-tap={i + 1}>
            {i + 1}
          </button>
        ))}
      </div>
      <button className="btn btn-ghost shrink-0 whitespace-nowrap !px-2.5 !py-1 !text-[12px]" onClick={onReplay} data-testid="tap-replay">
        重播敲杯聲
      </button>
    </motion.div>
  )
}

// ---------------------------------------------------------------- 喊注列（藍廳）
// 喊退、喊漲兩塊（名稱和〔想輸〕〔掩護〕〔同率〕；按過「查勝率」才多一行勝率），旁邊是這一手的固定注額、留著與問話、倒數條。
function BlueRow({
  v,
  b,
  calling,
  deadline,
  oddsOn,
  onHover,
  onCall,
  onKeep,
  onAsk,
}: {
  v: BlueView
  b: BlueTable | null
  calling: boolean
  deadline: { at: number; total: number } | null
  oddsOn: boolean
  onHover: (c: Call | null) => void
  onCall: (c: Call) => void
  onKeep: (round: number) => void
  onAsk: (who: 'noor' | 'vdb') => void
}) {
  const sd = calling && b ? b.sides() : null
  const even = !!sd && sd.up.w === sd.dn.w
  const t = v.tide?.r ?? null
  const validTide = !!t && t > 1 && t < 9
  const left = v.counts.reduce((a, x) => a + x, 0)
  const nDn = validTide ? v.counts.slice(0, t! - 1).reduce((a, x) => a + x, 0) : 0
  const nUp = validTide ? v.counts.slice(t!).reduce((a, x) => a + x, 0) : 0
  const last = v.rounds[v.rounds.length - 1]
  const lastKept = !!last && v.kept.includes(last.round)
  return (
    <div className="flex h-full gap-1.5" data-testid="blue-row">
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5" data-testid={calling ? 'call-panel' : undefined} data-odds={oddsOn ? 1 : 0}>
        {(['DOWN', 'UP'] as Call[]).map((c) => {
          const weak = !!sd && !even && sd.weak === c
          const tag = !sd ? '' : even ? '〔同率〕' : weak ? '〔想輸〕' : '〔掩護〕'
          const n = c === 'UP' ? nUp : nDn
          return (
            <button
              key={c}
              className={`flex h-full min-w-0 flex-col justify-center gap-1 px-3 text-left transition-colors disabled:cursor-default ${calling ? 'bg-[#121D28] enabled:hover:bg-[#1A2836]' : 'bg-[#0F171E]/92'}`}
              style={{ boxShadow: weak ? 'inset 0 0 0 1.5px #C89A5B' : 'inset 0 0 0 1px rgba(214,206,190,0.14)' }}
              disabled={!calling}
              onMouseEnter={() => onHover(c)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(c)}
              onBlur={() => onHover(null)}
              onClick={() => onCall(c)}
              data-call={calling ? c : undefined}
              data-weak={weak ? 1 : 0}
            >
              <span className="whitespace-nowrap font-serif-tc text-[15px] text-[#F0E9DC]">
                喊{KIND_ZH[c]} <span className="text-[13px] text-[#C8A679]">{tag}</span>
              </span>
              {oddsOn && validTide && (
                <span className="font-mono text-[12px] tabular text-[#C8D0D6]" data-testid={`blue-odds-${c}`}>
                  勝率 {left ? `${((n / left) * 100).toFixed(1)}%` : ''}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="flex w-[88px] shrink-0 flex-col items-center justify-center gap-0.5 bg-[#0F171E]/92" style={{ boxShadow: 'inset 0 0 0 1px rgba(214,206,190,0.12)' }}>
        <span className="font-serif-tc text-[12px] text-[#8E9BA3]">這一手的注</span>
        <span className="font-mono text-[16px] tabular text-[#F0E9DC]" data-testid="blue-stake">
          {fmtMoney(v.stake)}
        </span>
      </div>
      <div className="flex w-[236px] shrink-0 flex-col justify-center gap-1.5 bg-[#0F171E]/92 px-2.5" style={{ boxShadow: 'inset 0 0 0 1px rgba(214,206,190,0.12)' }}>
        {deadline && <Countdown deadline={deadline} />}
        <div className="flex flex-nowrap items-center gap-1.5">
          <button className={`btn whitespace-nowrap !px-2.5 !py-1 !text-[12px] ${lastKept ? 'btn-on' : ''}`} disabled={!last} onClick={() => last && onKeep(last.round)} data-testid="keep-last">
            {lastKept ? '這手留著了' : '把這手留著'}
          </button>
          <button className="btn btn-ghost whitespace-nowrap !px-2 !py-1 !text-[12px]" disabled={!v.canAct || v.askedNoor} onClick={() => onAsk('noor')} data-testid="ask-noor">
            發牌員？
          </button>
          <button className="btn btn-ghost whitespace-nowrap !px-2 !py-1 !text-[12px]" disabled={!v.canAct || v.askedVdb} onClick={() => onAsk('vdb')} data-testid="ask-vdb">
            夫人？
          </button>
        </div>
      </div>
    </div>
  )
}

function Countdown({ deadline }: { deadline: { at: number; total: number } }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [])
  const left = Math.max(0, deadline.at - now)
  return (
    <div className="flex items-center gap-2" data-testid="call-countdown">
      <div className="h-[4px] flex-1 bg-[#1E2A33]">
        <div className="h-full bg-[#C8A679]" style={{ width: `${(left / deadline.total) * 100}%`, transition: 'width 100ms linear' }} />
      </div>
      <span className="font-mono text-[12px] tabular text-[#8E9BA3]">{Math.ceil(left / 1000)}</span>
    </div>
  )
}

// ---------------------------------------------------------------- 懷疑表（不露數字）
function SuspicionMeter({ susp, hover }: { susp: number; hover: number | null }) {
  const lv = suspFlag(susp)
  const next = hover === null ? null : Math.max(0, Math.min(100, susp + hover))
  const nlv = next === null ? null : suspFlag(next)
  return (
    <div className="flex items-center gap-2 bg-[#111820]/85 px-2 py-1.5" data-testid="vdb-meter" data-level={lv}>
      <Ch3Portrait id="vanderbilt" className="h-10 w-10 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between">
          <span className="font-serif-tc text-[12px] tracking-[0.18em] text-[#E4DFD4]">范德堡夫人</span>
          <span className="font-serif-tc text-[12px] text-[#C8A679]" data-testid="vdb-face">
            {SUSP_FACE[lv]}
            {nlv !== null && nlv !== lv && <span className="ml-1 text-[#E7A39B]">▸ {SUSP_FACE[nlv]}</span>}
          </span>
        </div>
        <div className="relative mt-1 h-[3px]" style={{ background: 'linear-gradient(90deg, #3E5260, #8A7563 50%, #9B3430)' }}>
          <motion.div className="absolute -top-[4px] h-[11px] w-[2px] bg-[#F0E9DC]" initial={false} animate={{ left: `${susp}%` }} transition={{ duration: 0.5 }} />
          {next !== null && next !== susp && <div className="absolute -top-[4px] h-[11px] w-[2px] bg-[#F0E9DC]/40" style={{ left: `${next}%` }} />}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 搭檔判讀卡（CH2 帶入）
function MiniPartnerCard({ hi, v }: { hi: 'nervous' | 'gut'; v: { lying: number; nervous: number; gut: number } }) {
  const rows: ['lying' | 'nervous' | 'gut', string, number][] = [
    ['lying', '「他在說謊」', v.lying],
    ['nervous', '「他很緊張」', v.nervous],
    ['gut', '「我就是知道」', v.gut],
  ]
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="paper-sheet px-3 py-2 text-[#262E36]" style={{ background: '#E8E0CF' }} data-testid="mini-partner-card">
      <div className="font-serif-tc text-[11.5px] font-bold tracking-[0.2em]">搭檔判讀卡・奧斯卡</div>
      {rows.map(([k, label, x]) => (
        <div key={k} className="mt-0.5 flex items-baseline justify-between px-1 font-serif-tc text-[12px]" style={k === hi ? { background: 'rgba(200,154,91,0.35)' } : { opacity: 0.55 }}>
          <span>{label}</span>
          <span className="font-mono tabular">{x.toFixed(1)} 倍</span>
        </div>
      ))}
    </motion.div>
  )
}

