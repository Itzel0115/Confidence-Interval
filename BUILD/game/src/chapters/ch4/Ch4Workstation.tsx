// CH4 工作站（直接掛載 WorkstationShell）：
// briefing＝七層圖書室・假博士與夜車（SP4A：B0 暖身 → B1 R1 → B2 ROC → B3 倫德站 R2 → B4 → B5 讓他說 → B6 R3 → B7 註腳 → B8 擷取 → B9 中央站 → B10 → B11 兩位阿爾托）；
// ship＝船內追兵雲脫逃（P1 → P2 → 二十秒斷訊 R4 → P3 → P4）；harbor＝雨夜港區（D1 → D2 → R5 → D3 開合橋 → D4 → D5 → D6 → 末班纜車）；
// epilogue＝23:10 驗證表 R6（之後回 2304 室）。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { OscarPortrait, SPEAKER_ZH, SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep } from '../../components/WorkstationShell'
import { Seq, useEngine, useSequence } from '../../engine'
import type { Ch4State } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import type { RTask } from '../../rlab/tasks'
import { BridgeStrip } from './BridgeStrip'
import { callLines, funicularLines } from './scene7Lines'
import { BriefingStage } from './BriefingStage'
import type { BriefTab, CaptureView, SlideId } from './BriefingStage'
import { revealAt } from './BoardingCutaway'
import type { BoardView } from './BoardingCutaway'
import { AaltoFileModal, AaltoFileTab } from './AaltoFile'
import {
  AUC_LINES,
  AUC_OPTIONS,
  AUC_PROMPT,
  B1_PRECISE,
  B10_PRECISE,
  B10_SELF,
  B4_REMEDY,
  B9_DASK_LINES,
  B9_GO,
  B9_OPTIONS,
  B9_PROMPT,
  DASK_OPTIONS,
  DASK_PROMPT,
  DOOR_OPTIONS,
  DOOR_PROMPT,
  QUICK_OPTIONS,
  QUICK_PROMPT,
  arrivalLines,
  callLine,
  daskLine,
  departure,
  leaveCase,
  leaveOrder,
  quickLines,
  B5_LET_LINES,
  B5_OPTIONS,
  B5_PROMPT,
  B6_EXTRA_ASK,
  B7_MANGLE,
  BOARDING_LINES,
  BOARD_BEATS,
  BOARD_DOOR,
  BOARD_START,
  QA_OPTIONS,
  QA_PROMPT,
  TABLE_TIMING,
  mangleLines,
  reactionLine,
  DOOR_LINES,
  ENTRY_SEAT_LINE,
  ENTRY_STAGE_LINE,
  LUND_LINES,
  LUND_OPTIONS,
  LUND_PROMPT,
  OPENING_LINES,
  S1_LINE,
  TELL_LINES,
  TONIGHT_GOAL,
  VAERN_LINES,
  WARMUP_LINES,
  ZERO_LINES,
  aucLines,
  camLine,
} from './briefFlow'
import type { Reaction } from './briefFlow'
import { LibraryEntry, SEAT_CARDS, STAGE_CARDS } from './LibraryEntry'
import type { EntryView } from './LibraryEntry'
import {
  ROUTES,
  SEGS,
  T_ARRIVAL,
  applyCam,
  beliefP1,
  beliefP2,
  beliefP3,
  beliefP4,
  g0Value,
  gradeChips,
  harborRun,
  routeRisk,
  shipTally,
  sp4aRun,
} from './core'
import type { Beliefs, HarborPolicy, HarborResult, ShipPicks, Sp4aPlan, Win } from './core'
import { ch4Env, describeCh4, sp4 } from './data'
import { HarborChaseMap } from './HarborChaseMap'
import type { HarborView } from './HarborChaseMap'
import { Ch4Office } from './Ch4Office'
import { Ch4Plate, Ch4Portrait, PORTRAIT_ROLE } from './Plates'
import { ASSET, MediaImage } from '../../components/Media'
import type { Ch4PlateId } from './Plates'
import { ChipComposer, MicroPanel, OpponentBars } from './Prompter'
import type { ComposeOut, ComposeReq, MicroReq } from './Prompter'
import { ShipEscapeMap } from './ShipEscapeMap'
import type { ShipOption, ShipView } from './ShipEscapeMap'
import { STEP_S } from './ShipCutaway'
import { DOOR_CLOSED_SRC, DOOR_OPEN_SRC, NAMED, shortest, walkPath } from './shipGeo'
import type { Pursuer } from './core'
import { TELE_ZH, taskR1, taskR2, taskR3, taskR4, taskR5, taskR6 } from './tasks'
import type { Tele } from './tasks'

/** 驗證表的斷崖在第 279 列和第 280 列之間：抓到這麼多列，CH4_118_CLIFF 才有東西可念 */
export const CLIFF_ROWS = 280
export const CH4_STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '壹 效能與夜車' },
  { id: 1, code: '貳', label: '貳 校準與門檻' },
  { id: 2, code: '參', label: '參 表格與撤離' },
  { id: 3, code: '肆', label: '肆 脫逃與末班車' },
]
export type Ch4Act = 'briefing' | 'ship' | 'harbor' | 'epilogue'
type ComposeResult = ComposeOut | { kind: 'timeout' }
type ShipEv = { kind: 'pick'; id: string } | { kind: 'combine' } | { kind: 'cam'; cam: string }
type HarborEv = { kind: 'pick'; id: string } | { kind: 'cam' } | { kind: 'mc' } | { kind: 'rain' }
interface ShipReq {
  key: string
  options: (ShipOption & { sub?: string })[]
}
interface HarborReq {
  key: string
  prompt: string
  options: { id: string; label: string; sub?: string }[]
  mc: boolean
}

const toSec = (hhmmStr: string) => {
  const [h, m] = hhmmStr.split(':').map(Number)
  return (h - 21) * 3600 + m * 60
}
/** 21:00 起算秒 → HH:MM */
const hhmmOf = (sec: number) => {
  const m = Math.floor(sec / 60)
  return `${21 + Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}
const progressOf = (label: string, from: string, to: string) => Math.max(0, Math.min(1, (toSec(label) - toSec(from)) / (toSec(to) - toSec(from))))

// 詞塊份量不對時的偵探式回饋（不透露正確答案，只說哪裡不對）
const FEEDBACK: Record<string, string> = {
  soft: '太軟：內容是對的，但保留語讓這句話站不住。',
  hard: '太硬：內容是對的，但房間裡有人會覺得被頂撞。',
  half: '半對：主張和數字沒有接在一起，對方只會記住其中一半。',
  wrong: '說錯了：那個數字對不上這個主張，海爾記下了。',
  wrong2: '份量差太多：同一句話，口氣完全不對。',
  timeout: '時間到：奧斯卡用飯店的比喻硬撐過去。',
}

export function Ch4Workstation({ act, onDone }: { act: Ch4Act; onDone?: () => void }) {
  const eng = useEngine()
  const lab = useRLab()
  const labRef = useRef(lab)
  labRef.current = lab
  const engRef = useRef(eng)
  engRef.current = eng
  const { patch, go } = eng
  const setCh4 = useCallback((p: Partial<Ch4State>) => patch((g) => ({ ch4: { ...g.ch4, ...p } })), [patch])
  const ch4 = () => engRef.current.gsRef.current.ch4
  const tm = () => engRef.current.gsRef.current.timeMode
  const scaled = (sec: number) => (tm() === 'untimed' ? null : tm() === 'relaxed' ? sec * 2 : sec)

  useEffect(() => {
    if (!labRef.current.hasVar('claim')) labRef.current.resetEnv(ch4Env(), { describe: describeCh4 })
  }, [])

  const [clock, setClock] = useState(act === 'briefing' ? '20:35' : act === 'ship' ? '21:59' : act === 'harbor' ? '22:12' : '23:10')
  const [step, setStep] = useState(act === 'briefing' ? 0 : 3)
  const [toast, setToastState] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)
  const showToast = useCallback((msg: string, ms = 3800) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToastState(msg)
    toastTimer.current = window.setTimeout(() => {
      toastTimer.current = null
      setToastState(null)
    }, ms)
  }, [])
  useEffect(() => () => void (toastTimer.current && window.clearTimeout(toastTimer.current)), [])
  const [hold, setHold] = useState(false)
  const runTask = async (s: Seq, t: RTask) => {
    await s.until(labRef.current.request(t))
    setHold(true)
  }
  const monitorRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (el) eng.monitorRef.current = el
    },
    [eng.monitorRef],
  )
  useEffect(() => () => void (eng.monitorRef.current = null), [eng.monitorRef])

  // ---------------------------------------------------------------- 微即時窗口與拼句窗
  const [micro, setMicro] = useState<MicroReq | null>(null)
  const microRes = useRef<((id: string) => void) | null>(null)
  const runMicro = async (s: Seq, prompt: string, options: MicroReq['options'], seconds: number | null, timeoutId = 'timeout') => {
    const sec = seconds === null ? null : scaled(seconds)
    let timer: number | undefined
    const p = new Promise<string>((res) => {
      microRes.current = res
      if (sec !== null) timer = window.setTimeout(() => res(timeoutId), sec * 1000)
    })
    setMicro({ prompt, options, deadline: sec === null ? null : { at: Date.now() + sec * 1000, total: sec * 1000 } })
    try {
      return await s.until(p)
    } finally {
      window.clearTimeout(timer)
      microRes.current = null
      setMicro(null)
    }
  }
  const [compose, setCompose] = useState<ComposeReq | null>(null)
  const [extraUsed, setExtraUsed] = useState(false)
  const composeRes = useRef<((o: ComposeResult) => void) | null>(null)
  const stallUsed = useRef(false)
  const plan = useRef<Sp4aPlan>({ ask: 'wait', early_asks: [], stall: [], B2: 'timeout', roc: 'timeout' })
  const [bars, setBars] = useState({ S: 25, D: 30, E: 0 })
  const snap = (stop?: Parameters<typeof sp4aRun>[1]) => {
    const r = sp4aRun(plan.current, stop)
    setBars({ S: r.S, D: r.D, E: r.E })
    return r
  }
  /** 一個拼句窗：回傳玩家的詞塊與是否在這窗按了「給我看表格」 */
  const chipBeat = async (s: Seq, win: Win | 'B0', o: { canAskTable?: boolean; extraAsk?: string; onExtra?: () => Promise<void> } = {}) => {
    let asked = false
    const soft = win === 'B0' ? null : scaled(45)
    let at = soft === null ? null : Date.now() + soft * 1000
    for (;;) {
      let timer: number | undefined
      const p = new Promise<ComposeResult>((res) => {
        composeRes.current = res
        if (at !== null) timer = window.setTimeout(() => res({ kind: 'timeout' }), Math.max(0, at - Date.now()))
      })
      setCompose({ win, deadline: at === null || soft === null ? null : { at, total: soft * 1000 }, stallLeft: stallUsed.current ? 0 : 1, tableOpen: false, canAskTable: !!o.canAskTable && !asked, extraAsk: o.extraAsk })
      let out: ComposeResult
      try {
        out = await s.until(p)
      } finally {
        window.clearTimeout(timer)
        composeRes.current = null
      }
      if (out.kind === 'send') {
        setCompose(null)
        return { pick: [out.a, out.n, out.h] as [number, number, number], asked }
      }
      if (out.kind === 'timeout') {
        setCompose(null)
        return { pick: 'timeout' as const, asked }
      }
      if (out.kind === 'stall' && !stallUsed.current && win !== 'B0') {
        stallUsed.current = true
        plan.current.stall = [win === 'B5W' ? 'B5' : win]
        showToast('奧斯卡：「讓我換個說法。」海爾多等了一分鐘，耐心少了一點。')
        if (soft !== null) at = Date.now() + soft * 1000
        snap()
      } else if (out.kind === 'table') {
        asked = true
        showToast('記下了：這句說完，奧斯卡就開口要表格。')
      } else if (out.kind === 'extra' && o.onExtra) {
        setExtraUsed(true)
        setCompose(null)
        await o.onExtra()
      }
    }
  }
  /** B1／B2／B4 要表格一律太早；B5、B6 看薩賓娜的投入 */
  const registerAsk = (win: 'B1' | 'B2' | 'B4' | 'B5' | 'B6') => {
    const r = sp4aRun(plan.current, win)
    const thr = win === 'B5' ? 4 : win === 'B6' ? 3 : 99
    if (r.E >= thr && plan.current.ask === 'wait') {
      plan.current.ask = win
      return true
    }
    plan.current.early_asks = [...(plan.current.early_asks ?? []), win]
    return false
  }
  /** 場三：太早要表格改成海爾說 070_LATER（取代提示字） */
  const askTable = async (s: Seq, win: 'B1' | 'B2' | 'B4' | 'B5' | 'B6') => {
    if (!registerAsk(win)) await s.say('CH4_070_LATER')
  }
  /** 場三：拼得不精準時照零誤報那一窗播反應台詞，提示字留在下面當說明 */
  const react = async (s: Seq, win: 'B4' | 'B6' | 'B7', g: Reaction) => {
    const line = reactionLine(win, g)
    if (line) await s.say(line)
    if (g !== 'precise') showToast(FEEDBACK[g])
  }

  // ================================================================ 上半場
  // 場一（製作人 12/19）：21:06 進圖書室之前工作站上沒有圖書室。左欄先是檔案（卷宗蓋在上面），020B 起是夜車時刻條，21:05 疊上袖扣鏡頭小畫面。
  const [inLib, setInLib] = useState(act !== 'briefing')
  useEffect(() => {
    if (act === 'briefing') audio.setMusic(inLib ? ['briefing', 0] : ['duty', 1])
  }, [act, inLib])
  const [tabs, setTabs] = useState<BriefTab[]>(act === 'briefing' ? ['docs'] : ['live', 'train', 'docs'])
  const [btab, setBtab] = useState<BriefTab>(act === 'briefing' ? 'docs' : 'live')
  const [slide, setSlide] = useState<SlideId>('S1')
  const [board, setBoard] = useState<BoardView | null>(null)
  /** 阿爾托的卷宗：open＝蓋在工作站上；stored＝收在螢幕左緣；glow＝場二 032 之後標籤亮起來 */
  const [file, setFile] = useState({ open: false, stored: act !== 'briefing', glow: false })
  const fileRes = useRef<(() => void) | null>(null)
  const closeFile = useCallback(() => {
    setFile((f) => ({ ...f, open: false, stored: true }))
    fileRes.current?.()
    fileRes.current = null
  }, [])
  // 快捷鍵 F 開合「阿爾托的卷宗」（輸入框／R 編輯器聚焦時不誤觸）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'f' || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable || el.closest('.cm-editor'))) return
      setFile((f) => (f.stored ? { ...f, open: !f.open, glow: false } : f))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const [overdue, setOverdue] = useState(false)
  // 場二：進圖書室的過場（全螢幕插畫、玩家控節奏介紹卡與細黃銅引導線），之後左欄先放同一張插畫，036 才換成圖書室鏡頭
  const [entry, setEntry] = useState<EntryView | null>(null)
  const entrySkip = useRef(false)
  const entryNextRes = useRef<(() => void) | null>(null)
  const [libPlate, setLibPlate] = useState(false)
  const nextEntry = useCallback(() => {
    entryNextRes.current?.()
    entryNextRes.current = null
  }, [])
  const skipEntry = useCallback(() => {
    entrySkip.current = true
    entryNextRes.current?.()
    entryNextRes.current = null
    setEntry(null)
  }, [])
  /** 等待玩家點擊「下一位 ▸」（或點畫面／按空白鍵）；略過時立刻放行 */
  const waitEntryNext = async (s: Seq) => {
    if (entrySkip.current) return
    setEntry((e) => (e ? { ...e, waiting: true } : e))
    await s.until(
      new Promise<void>((res) => {
        if (entrySkip.current) {
          res()
          return
        }
        entryNextRes.current = res
      }),
    )
    entryNextRes.current = null
    setEntry((e) => (e ? { ...e, waiting: false } : e))
  }
  // 零誤報：038 之後等玩家點註腳
  const [footWait, setFootWait] = useState(false)
  const waitFoot = async (s: Seq) => {
    setFootWait(true)
    try {
      await s.until(new Promise<void>((res) => (footRes.current = res)))
    } finally {
      setFootWait(false)
    }
  }
  const [estimates, setEstimates] = useState(false)
  const [footnote, setFootnote] = useState(false)
  const footRes = useRef<(() => void) | null>(null)
  const [capture, setCapture] = useState<CaptureView | null>(null)
  const [quick, setQuick] = useState(false)
  const quickRes = useRef<((id: string) => void) | null>(null)
  const [known, setKnown] = useState<2 | 3 | 4 | 5>(act === 'briefing' ? 2 : 5)
  const [trend, setTrend] = useState(false)
  const [wrap, setWrap] = useState(65)
  const [trainEdit, setTrainEdit] = useState(false)
  const trendRef = useRef(false)
  trendRef.current = trend
  const wrapRef = useRef(65)
  wrapRef.current = wrap
  const [speakingSide, setSpeakingSide] = useState<'SABINE' | 'DASK' | null>(null)
  useEffect(() => {
    const sp = eng.line?.speaker
    setSpeakingSide(eng.speaking && (sp === 'SABINE' || sp === 'DASK') ? sp : null)
  }, [eng.line, eng.speaking])

  /** B8：表格打開 → 達斯克打斷（D ≥ 60）→ 擷取動畫 → FULL／PARTIAL */
  const captureSeq = async (s: Seq) => {
    setBtab('live')
    setSlide('B8')
    const pre = sp4aRun({ ...plan.current, dask_reply: 'curve' }, undefined)
    setClock(pre.open ? pre.open.slice(0, 5) : '21:44')
    setCapture({ pct: 0, rows: 0, done: false })
    // 場四第 1 段：米洛先接上鏡像（071），少校的打斷改在接上之後
    const creep = window.setInterval(() => setCapture((c) => (c && !c.done && c.pct < 0.06 ? { ...c, pct: c.pct + 0.004, rows: Math.floor((c.pct + 0.004) * 600) } : c)), 200)
    await s.say('CH4_071')
    if (pre.D_open >= 60) {
      await s.say('CH4_073_DASK')
      const d = await runMicro(s, DASK_PROMPT, DASK_OPTIONS.map((o) => ({ ...o })), 5)
      plan.current.dask_reply = d === 'curve' ? 'curve' : d === 'agree' ? 'agree' : 'timeout'
      await s.say(daskLine(d))
    }
    window.clearInterval(creep)
    snap('open')
    const full = sp4aRun(plan.current)
    const target = Math.min(1, (full.cap_sec ?? 0) / 90)
    const from = Math.min(target, 0.06)
    setQuick(true)
    const total = Math.max(2400, (target - from) * 7000)
    const t0 = Date.now()
    let animDone = false
    const anim = new Promise<void>((res) => {
      const iv = window.setInterval(() => {
        const k = Math.min(1, (Date.now() - t0) / total)
        const pct = from + (target - from) * k
        setCapture({ pct, rows: Math.floor(pct * 600 + 1e-9), done: k >= 1 })
        if (k >= 1) {
          window.clearInterval(iv)
          animDone = true
          res()
        }
      }, 120)
    })
    // 表格捲的時候可以隨口問一句：海爾當場回答（取代提示字）
    const picked = new Promise<string>((res) => (quickRes.current = res))
    const first = await s.until(Promise.race([anim.then(() => ''), picked]))
    if (first) {
      setQuick(false)
      if (first === 'gv7') {
        plan.current.gv7 = true
        snap()
      }
      await s.say(...quickLines(first))
      if (!animDone) await s.until(anim)
    }
    quickRes.current = null
    setQuick(false)
    const fin = sp4aRun(plan.current)
    setCapture({ pct: target, rows: fin.rows ?? 0, done: true })
    snap()
    if (fin.capture === 'FULL') await s.say('CH4_072_FULL')
    else await s.say('CH4_072_PART', 'CH4_072_PART_V')
  }
  const arrivalSeq = async (s: Seq) => {
    setClock('21:47')
    audio.trainWhistle()
    setKnown(5)
    await s.say(...arrivalLines(trendRef.current))
  }
  /** 從哪個門出去（3 秒）：漫畫開著時選項出現在漫畫上，不然在右欄 */
  const doorAsk = async (s: Seq) => {
    const ex = await s.until(
      (async () => {
        const sec = scaled(3)
        let timer: number | undefined
        const p = engRef.current.ask(DOOR_OPTIONS.map((o) => ({ ...o })), DOOR_PROMPT(sec))
        const t = sec
          ? new Promise<string>((res) => {
              timer = window.setTimeout(() => {
                engRef.current.choice?.resolve('timeout')
                res('timeout')
              }, sec * 1000)
            })
          : new Promise<string>(() => {})
        const r = await Promise.race([p, t])
        window.clearTimeout(timer)
        return r
      })(),
    )
    plan.current.exit_dir = ex === 'left' || ex === 'bookwall' ? ex : 'timeout'
  }

  /** 時鐘快轉（021B 之後 20:41 → 21:05）：大約 1.6 秒走完 */
  const fastForward = async (s: Seq, from: string, to: string) => {
    const a = toSec(from) / 60
    const b = toSec(to) / 60
    const n = b - a
    for (let i = 1; i <= n; i++) {
      await s.wait(Math.round(1600 / n))
      const m = a + i
      setClock(`${21 + Math.floor(m / 60)}:${String(((m % 60) + 60) % 60).padStart(2, '0')}`)
    }
  }

  useSequence(
    async (s) => {
      if (act !== 'briefing') return
      setStep(0)
      // ---------------- 場一第 6 拍：卷宗落在鍵盤上（016 到 008 在 2304 室的簡報桌播完了）
      setClock('20:35')
      setFile({ open: true, stored: false, glow: false })
      await s.until(new Promise<void>((res) => (fileRes.current = res)))
      await s.wait(350)
      // ---------------- 第 7 拍：瓦恩站（020B 時時刻條出現，020 時瓦恩站那一列填上）
      const [l20a, l20b, ...vaern] = VAERN_LINES
      await s.say(l20a)
      setTabs(['train', 'docs'])
      setBtab('train')
      await s.say(l20b)
      setClock('20:41')
      setKnown(3)
      await s.say(...vaern)
      // ---------------- 20:41 → 21:05 登船（不加台詞）
      await fastForward(s, '20:41', '21:05')
      await s.comic('ch4_pier_boarding')
      await s.comicEnd({ autoMs: 3000, fade: true })
      // ---------------- 第 8 拍：登船船剖面（009A），左欄換到船剖面，整艘船蓋著船殼；不疊右下袖扣小圖
      setTabs(['train', 'ship', 'docs'])
      setBtab('ship')
      setBoard({ oscar: BOARD_START, walking: false, revealed: [], shown: [], roche: false, flash: null })
      const [l9a] = BOARDING_LINES
      await s.say(l9a)
      // 022 起奧斯卡沿大樓梯往上走，走到哪一格揭開哪一格，指到的手下出現（場一第 8 節）；走完跟台詞講完都到了才往下
      let flashKey = 0
      const board0 = { current: BOARD_START }
      const walkTo = async (cell: string) => {
        const from = board0.current
        if (from === cell) return
        setBoard((b) => b && { ...b, walking: true })
        for (const c of shortest(from, cell).slice(1)) {
          board0.current = c
          setBoard((b) => b && { ...b, oscar: c, revealed: [...new Set([...b.revealed, ...revealAt(c)])] })
          await s.wait(Math.round(STEP_S * 1000))
        }
        setBoard((b) => b && { ...b, walking: false })
      }
      for (const beat of BOARD_BEATS) {
        const walk = (async () => {
          for (const st of beat.stops) {
            await walkTo(st.cell)
            const who = st.who
            setBoard((b) => b && { ...b, revealed: [...new Set([...b.revealed, ...revealAt(st.cell, who)])], shown: who ? [...b.shown, who] : b.shown, flash: who ? { ids: [who], key: ++flashKey } : b.flash })
            await s.wait(1100)
          }
          if (beat.roche) setBoard((b) => b && { ...b, roche: true })
        })()
        await Promise.all([walk, s.say(beat.line)])
      }
      // ---------------- 第 9 拍：圖書室門口
      await Promise.all([walkTo(BOARD_DOOR), s.say(...DOOR_LINES)])
      setBoard(null)
      // ---------------- 進圖書室的過場（玩家控節奏：台詞說完停住等「下一位 ▸」，頂部常駐 1/4→4/4 名牌列）
      setInLib(true)
      setTabs(['live', 'train', 'docs'])
      setBtab('live')
      setLibPlate(true)
      setSlide('S0')
      setClock('21:06')
      entrySkip.current = false
      const seenCards: typeof SEAT_CARDS = [SEAT_CARDS[0]]
      setEntry({ stage: 'seats', card: SEAT_CARDS[0], seen: [...seenCards], waiting: false, isLast: false })
      await s.wait(500)
      await s.say(ENTRY_SEAT_LINE)
      if (!entrySkip.current) await waitEntryNext(s)
      for (const id of SEAT_CARDS.slice(1)) {
        if (entrySkip.current) break
        seenCards.push(id)
        setEntry({ stage: 'seats', card: id, seen: [...seenCards], waiting: true, isLast: false })
        await waitEntryNext(s)
      }
      if (!entrySkip.current) {
        seenCards.push(STAGE_CARDS[0])
        setEntry({ stage: 'stage', card: STAGE_CARDS[0], seen: [...seenCards], waiting: false, isLast: true })
        await s.wait(350)
      }
      await s.say(ENTRY_STAGE_LINE)
      if (!entrySkip.current) await waitEntryNext(s)
      if (!entrySkip.current) {
        const r = engRef.current.monitorRef.current?.getBoundingClientRect()
        setEntry({ stage: 'shrink', card: null, seen: [...seenCards], waiting: false, to: r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null })
        await s.wait(650)
      }
      setEntry(null)
      // ---------------- B0 暖身（032 之後卷宗的標籤亮起來；詞塊在舊插畫上拼）
      await s.say(...WARMUP_LINES)
      setFile((f) => ({ ...f, glow: !f.open }))
      const b0 = await chipBeat(s, 'B0')
      setFile((f) => ({ ...f, glow: false }))
      const good = b0.pick !== 'timeout' && b0.pick[0] === 2
      setCh4({ b0: good ? 'good' : 'ok' })
      if (good) await s.say('CH4_033_GOOD', 'CH4_033_SAB')
      else await s.say('CH4_033_OK')
      // ---------------- 21:10 開場：036 時左欄換成正式簡報的樣子，036E 換到「效能預覽」
      setClock('21:10')
      setLibPlate(false)
      await s.say(...OPENING_LINES)
      setSlide('S1')
      await s.say(S1_LINE)
      // ---------------- B1 零誤報：038 之後點註腳才進 R1
      await s.say(...ZERO_LINES)
      await waitFoot(s)
      audio.shutterClick()
      setFootnote(true)
      await s.wait(900)
      await runTask(s, taskR1())
      setHold(false)
      setFootnote(false)
      const b1 = await chipBeat(s, 'B1', { canAskTable: true })
      plan.current.B1 = b1.pick
      const g1 = b1.pick === 'timeout' ? 'timeout' : gradeChips('B1', ...b1.pick)
      if (g1 === 'wrong' && b1.pick !== 'timeout' && b1.pick[1] === 3) {
        await s.say('CH4_039_WRONG')
        const rm = await runMicro(
          s,
          '補一句數字：要驗幾個一般旅客，上限才會降到千分之二？',
          [
            { id: 'ok', label: '大約 1,500 個' },
            { id: 'no', label: '大約 300 個' },
          ],
          6,
        )
        plan.current.remedy_B1 = rm === 'ok'
        if (rm !== 'ok') await s.say('CH4_039_W2')
      } else if (g1 === 'precise') await s.say(...B1_PRECISE)
      else if (g1 === 'soft' || g1 === 'timeout') {
        await s.say('CH4_039_SOFT')
        if (g1 === 'timeout') showToast(FEEDBACK.timeout)
      } else if (g1 === 'hard' || g1 === 'half') {
        await s.say('CH4_039_HARD')
        showToast(FEEDBACK[g1])
      } else {
        await s.say('CH4_039_WRONG')
        showToast(FEEDBACK[g1])
      }
      if (b1.asked) await askTable(s, 'B1')
      snap('B1')
      // ---------------- B2 AUC
      setClock('21:14')
      setSlide('S2')
      await s.say(...AUC_LINES)
      const b2 = await runMicro(s, AUC_PROMPT, AUC_OPTIONS.map((o) => ({ ...o })), 5)
      // 「放過少校」跟五秒內沒選算法一樣
      plan.current.B2 = b2 === 'counter' || b2 === 'grace' || b2 === 'explain' ? b2 : 'timeout'
      await s.say(...aucLines(b2))
      if (b2 === 'counter' || b2 === 'grace') {
        const roc = await runMicro(s, '奧斯卡卡住了。替他接上那個詞：', [{ id: 'press', label: 'ROC' }], 4)
        plan.current.roc = roc === 'press' ? 'press' : 'timeout'
        await s.say(roc === 'press' ? 'CH4_045_ROC_OK' : 'CH4_045_SAB_SMILE')
      } else if (b2 === 'explain') plan.current.roc = 'press'
      snap('B2')
      // ---------------- B3 倫德站
      setClock('21:16')
      audio.trainWhistle()
      await s.comic('ch4_night_train')
      await s.say('CH4_046')
      engRef.current.comicStep(1)
      await s.comicEnd({ autoMs: 900, fade: true })
      setKnown(4)
      setBtab('train')
      await s.say(...LUND_LINES)
      await runTask(s, taskR2())
      setHold(false)
      setEstimates(true)
      setBtab('train')
      await s.say('CH4_049A')
      setTrainEdit(true)
      let lund = await runMicro(s, LUND_PROMPT, LUND_OPTIONS.map((o) => ({ ...o })), null)
      // 還照過去的紀錄算：米洛提醒一次（取代提示字），再訂一次
      if (!trendRef.current) {
        await s.say('CH4_049B')
        lund = await runMicro(s, LUND_PROMPT, LUND_OPTIONS.map((o) => ({ ...o })), null)
      }
      setTrainEdit(false)
      setCh4({ trend: trendRef.current, wrapLine: wrapRef.current, trendTold: lund === 'tell' })
      // 場四「最晚離開照線走」：模擬照這條線和有沒有告訴他算離席時間
      plan.current.line = wrapRef.current * 60
      plan.current.told = lund === 'tell'
      if (lund === 'tell') await s.say(...TELL_LINES)
      setBtab('live')
      // ---------------- B4 混淆矩陣（場三第 1 段）
      setStep(1)
      setClock('21:19')
      setSlide('S3')
      await s.say('CH4_052', 'CH4_053', 'CH4_054')
      const b4 = await chipBeat(s, 'B4', { canAskTable: true })
      plan.current.B4 = b4.pick
      const g4 = b4.pick === 'timeout' ? 'timeout' : gradeChips('B4', ...b4.pick)
      if (g4 === 'precise') {
        await s.say('CH4_055_P', 'CH4_055_SAB')
        if (b4.pick !== 'timeout' && b4.pick[0] === 2 && b4.pick[2] === 1) await s.say('CH4_055_DASK')
        await s.say('CH4_056')
      } else if (g4 === 'wrong') {
        await react(s, 'B4', g4)
        const rm = await runMicro(s, B4_REMEDY.prompt, B4_REMEDY.options.map((o) => ({ ...o })), 6)
        plan.current.remedy_B4 = rm === 'ok'
        await s.say(rm === 'ok' ? 'CH4_055_DASK' : 'CH4_055_W2')
      } else await react(s, 'B4', g4)
      if (b4.asked) await askTable(s, 'B4')
      snap('B4')
      // ---------------- B5 讓他說（場三第 2 段）
      setClock('21:25')
      setSlide('S4')
      await s.say('CH4_057', 'CH4_058')
      const b5 = await runMicro(s, B5_PROMPT, B5_OPTIONS.map((o) => ({ ...o })), scaled(45) === null ? null : 45)
      if (b5 === 'you' || b5 === 'word') {
        plan.current.B5 = b5
        await s.say(...B5_LET_LINES)
      } else if (b5 === 'script') {
        const w = await chipBeat(s, 'B5W', { canAskTable: true })
        plan.current.B5 = w.pick === 'timeout' ? 'timeout' : w.pick
        // 兩種沒人開口都播 059_NONE，不再跳提示字
        await s.say(w.pick !== 'timeout' ? 'CH4_059_SCRIPT' : 'CH4_059_NONE')
        if (w.asked) await askTable(s, 'B5')
      } else {
        plan.current.B5 = 'timeout'
        await s.say('CH4_059_NONE')
      }
      snap('B5')
      if (plan.current.ask === 'B5') {
        await s.say('CH4_070_RAW', 'CH4_070_VDB')
        await captureSeq(s)
        setSlide('S5')
      }
      // ---------------- B6 個案與門檻（場三第 3 段：換投影片之前米洛先回報夜車）
      setClock('21:31')
      setOverdue(true)
      // 夜車在這一場出現一次：米洛回報時切到時刻條，看得到中央車站「還沒回報」
      setBtab('train')
      await s.say('CH4_061A')
      setBtab('live')
      setSlide('S5')
      await s.say('CH4_061', 'CH4_062', 'CH4_063')
      await runTask(s, taskR3())
      setHold(false)
      const b6 = await chipBeat(s, 'B6', {
        canAskTable: plan.current.ask === 'wait',
        extraAsk: B6_EXTRA_ASK,
        onExtra: async () => {
          plan.current.ask_seven = true
          await s.say('CH4_065_SEVEN')
          snap()
        },
      })
      plan.current.B6 = b6.pick
      const g6 = b6.pick === 'timeout' ? 'timeout' : gradeChips('B6', ...b6.pick)
      if (g6 === 'precise') await s.say('CH4_064_P', 'CH4_064_VDB', 'CH4_064_OSCAR_ASIDE')
      else await react(s, 'B6', g6)
      if (b6.asked) await askTable(s, 'B6')
      snap('B6')
      if (plan.current.ask === 'B6') {
        await s.say('CH4_070_RAW', 'CH4_070_VDB')
        await captureSeq(s)
      }
      // ---------------- B7 外部驗證（場三第 4 段：067A 之後才出現「放大註腳」，068 不唸註腳）
      setStep(2)
      setClock('21:38')
      setSlide('S6')
      await s.say('CH4_066', 'CH4_067', 'CH4_067A')
      await waitFoot(s)
      audio.shutterClick()
      setFootnote(true)
      setCh4({ footnote: true })
      await s.say('CH4_068')
      const b7 = await chipBeat(s, 'B7')
      plan.current.B7 = b7.pick
      plan.current.mangle_b7 = 'ok'
      const g7 = b7.pick === 'timeout' ? 'timeout' : gradeChips('B7', ...b7.pick)
      if (b7.pick !== 'timeout' && b7.pick[1] === 1) {
        await s.say('CH4_069_MANGLE')
        const m = await runMicro(s, B7_MANGLE.prompt, B7_MANGLE.options.map((o) => ({ ...o })), 4)
        plan.current.mangle_b7 = m === 'better' ? 'better' : m === 'ok' ? 'ok' : 'fail'
        await s.say(...mangleLines(m))
      } else if (g7 === 'precise') await s.say('CH4_069_P')
      else await react(s, 'B7', g7)
      snap('B7')
      // ---------------- 開口要表格（場三第 5 段）
      const alreadyOpen = plan.current.ask === 'B5' || plan.current.ask === 'B6'
      if (!alreadyOpen) {
        let now = b7.pick !== 'timeout' && b7.pick[0] === 3
        let waited = false
        if (!now) {
          const c = await s.ask(TABLE_TIMING.options.map((o) => ({ ...o })), TABLE_TIMING.prompt)
          now = c === 'now'
          waited = !now
        }
        if (now) {
          plan.current.ask = 'B7'
          const r = snap('B7')
          if (r.log.includes('b7_declined')) {
            await s.say('CH4_070_LATER')
            plan.current.ask = 'wait'
            plan.current.qa = 'interrupt'
          }
        }
        if (plan.current.ask !== 'B7') {
          if (!plan.current.qa) {
            if (waited) {
              setClock('21:43')
              await s.say('CH4_070A')
            }
            const q = await s.ask(QA_OPTIONS.map((o) => ({ ...o })), QA_PROMPT)
            if (q === 'qa_start') plan.current.ask = 'qa_start'
            else plan.current.qa = q as 'interrupt' | 'let_finish'
          }
        }
        const pre = sp4aRun({ ...plan.current, dask_reply: 'curve' })
        const arrivalFirst = (pre.open_sec ?? 0) > T_ARRIVAL
        if (arrivalFirst) {
          await arrivalSeq(s)
          await s.say('CH4_070_RAW', 'CH4_070_VDB')
          await captureSeq(s)
        } else {
          await s.say('CH4_070_RAW', 'CH4_070_VDB')
          await captureSeq(s)
        }
      }
      // ---------------- B9 中央站到站（表格已經打開才出現選項）
      const probe = sp4aRun({ ...plan.current, b9: 'A' })
      let b9: 'A' | 'B' | 'C' = 'A'
      let b9Right = true
      if (probe.b9_needed && (probe.open_sec ?? 0) <= T_ARRIVAL) {
        await arrivalSeq(s)
        b9 = (await s.ask(B9_OPTIONS.map((o) => ({ ...o })), B9_PROMPT)) as 'A' | 'B' | 'C'
        plan.current.b9 = b9
        if (b9 === 'B') await s.say(...B9_DASK_LINES)
        if (b9 === 'C') {
          const g = await runMicro(s, B9_GO.prompt, B9_GO.options.map((o) => ({ ...o })), 4)
          plan.current.b9_go = g === 'go'
          if (g === 'go') b9 = 'A'
        }
        b9Right = b9 === 'A'
      }
      snap()
      // ---------------- B10 夫人的問題（到了那條線還沒問：跳過提詞，夫人自己問）
      let b10Self = b9 === 'C' || !sp4aRun(plan.current).b10_counted
      if (!b10Self) {
        await s.say('CH4_078')
        const b10 = await chipBeat(s, 'B10')
        plan.current.B10 = b10.pick
        const g10 = b10.pick === 'timeout' ? 'timeout' : gradeChips('B10', ...b10.pick)
        if (g10 === 'precise') await s.say(...B10_PRECISE)
        else {
          showToast(FEEDBACK[g10])
          b10Self = true
        }
      }
      if (b10Self) await s.say(...B10_SELF)
      // ---------------- 離席與兩位博士（場四第 4 段：他幾點走決定 21:58 他在哪裡）
      const dep = departure(snap())
      setClock(hhmmOf(dep.sec))
      const order = leaveOrder(leaveCase(dep.sec))
      if (order[0] === 'door') await s.say(callLine(dep.by, ch4().trendTold))
      for (const k of order) {
        if (k === 'door') await doorAsk(s)
        else if (k === 'comic') {
          await s.comic('ch4_aalto_gangway')
          setClock('21:58')
        } else if (k === 'A112') engRef.current.comicStep(2)
        else if (k === 'end') await s.comicEnd({ autoMs: 900, fade: true })
        else {
          if (k === 'CH4_082') engRef.current.comicStep(1)
          await s.say(k)
        }
      }
      const fin = snap()
      const p = plan.current
      setCh4({
        plan: { ...p },
        sp4a: fin,
        sp4aJ: {
          askedEarlyOk: !fin.refused && (p.ask === 'B5' || p.ask === 'B6' || p.ask === 'B7'),
          trendWrap: ch4().trend && ch4().wrapLine <= 50,
          b9Right,
          tableBeforeVdb: p.qa !== 'vdb_first',
        },
        rFails: labRef.current.fails,
      })
      go('CH4_WS_SHIP')
    },
    [act],
  )

  // ================================================================ 船內
  const margin = () => (ch4().sp4a?.margin ?? 2) as 0 | 1 | 2
  const [beliefs, setBeliefs] = useState<Beliefs | null>(null)
  const beliefsRef = useRef<Beliefs | null>(null)
  const [oscarCell, setOscarCell] = useState('7PA')
  const [shipReq, setShipReq] = useState<ShipReq | null>(null)
  const [shipHover, setShipHover] = useState<string | null>(null)
  const [combined, setCombined] = useState(false)
  const [waiting, setWaiting] = useState<'combine' | 'cam' | 'mc' | null>(null)
  const shipRes = useRef<((e: ShipEv) => void) | null>(null)
  const [camsUsed, setCamsUsed] = useState<string[]>([])
  const camsRef = useRef<string[]>([])
  const standing = useRef(0)
  const [plate, setPlate] = useState<Ch4PlateId | 'main_hall' | null>(null)
  const [drop, setDrop] = useState(false)
  const [tele, setTele] = useState<Tele[] | null>(null)
  const teleRes = useRef<((t: Tele[]) => void) | null>(null)
  const putBeliefs = (b: Beliefs) => {
    beliefsRef.current = b
    setBeliefs(b)
  }
  // ---- 船剖面小圖：奧斯卡沿選的路走、攝影機、台詞提到誰、水密門
  const reduceMotion = useReducedMotion() ?? false
  const oscarRef = useRef('7PA')
  oscarRef.current = oscarCell
  const [walking, setWalking] = useState(false)
  const walkTimer = useRef<number | null>(null)
  const stopWalk = () => {
    if (walkTimer.current) window.clearInterval(walkTimer.current)
    walkTimer.current = null
    setWalking(false)
  }
  useEffect(() => () => void (walkTimer.current && window.clearInterval(walkTimer.current)), [])
  /** 台詞說完：走路停下，站到停點 */
  const arrive = (cell: string) => {
    stopWalk()
    setOscarCell(cell)
  }
  /** 選完路：從現在的格子沿那條路一格一格走到下一個停點（格子圖的白點跟著走）；減少動態時直接到 */
  const walkTo = (route: string[], to: string) => {
    stopWalk()
    const path = walkPath(oscarRef.current, route, to)
    if (reduceMotion || path.length < 2) {
      setOscarCell(to)
      return
    }
    let i = 1
    setWalking(true)
    setOscarCell(path[1])
    walkTimer.current = window.setInterval(() => {
      i += 1
      if (i >= path.length) {
        stopWalk()
        return
      }
      setOscarCell(path[i])
    }, STEP_S * 1000)
  }
  const [camLive, setCamLive] = useState<{ cam: string; key: number; shot: boolean } | null>(null)
  const camTimer = useRef<number | null>(null)
  useEffect(() => () => void (camTimer.current && window.clearTimeout(camTimer.current)), [])
  const [flash, setFlash] = useState<{ ids: Pursuer[]; key: number } | null>(null)
  useEffect(() => {
    if (act !== 'ship' || !eng.line) return
    const ids = NAMED[eng.line.id]
    if (ids) setFlash({ ids, key: Date.now() })
  }, [act, eng.line])
  /** 右側插畫格：斷訊加上寫 R4 的時間是關著的水密門（A115），奧斯卡回線那一句換成他推開門（A116） */
  const [door, setDoor] = useState<'closed' | 'open' | null>(null)
  const shipDecide = async (s: Seq, key: string, title: string, options: ShipReq['options'], camStep: number) => {
    setShipTitle(title)
    setCombined(false)
    setShipReq({ key, options })
    const t0 = Date.now()
    let virtual = 0
    for (;;) {
      const ev = await s.until(new Promise<ShipEv>((res) => (shipRes.current = res)))
      shipRes.current = null
      if (ev.kind === 'combine') {
        setWaiting('combine')
        await s.wait(1600)
        virtual += 10
        setWaiting(null)
        setCombined(true)
        audio.uiTick()
      } else if (ev.kind === 'cam') {
        if (camsRef.current.length >= 3 || camsRef.current.includes(ev.cam)) continue
        setWaiting('cam')
        audio.shutterClick()
        if (camTimer.current) window.clearTimeout(camTimer.current)
        const camKey = Date.now()
        setCamLive({ cam: ev.cam, key: camKey, shot: false })
        await s.wait(2200)
        virtual += 20
        setWaiting(null)
        setCamLive({ cam: ev.cam, key: camKey, shot: true })
        camsRef.current = [...camsRef.current, ev.cam]
        setCamsUsed(camsRef.current)
        if (ev.cam === 'casino' && key === 'P3') {
          setCh4({ casinoCam: true })
          putBeliefs(beliefP3(margin(), true, ch4().diag === 'other'))
        } else putBeliefs(applyCam(beliefsRef.current!, ev.cam, camStep, margin()))
        const other = camLine(ev.cam, camStep, margin())
        if (other) {
          if (ev.cam === 'gangway') setPlate('il_sp4_05_gangway_guards')
          await s.say(other)
        } else if (ev.cam === 'gangway') {
          setPlate('il_sp4_05_gangway_guards')
          await s.say('CH4_098_CAM')
        } else await s.say(ev.cam === 'casino' ? 'CH4_098_CASINO' : 'CH4_098_SIX')
        // 小截圖在米洛那句說完後再留一會兒
        camTimer.current = window.setTimeout(() => setCamLive((c) => (c && c.key === camKey ? null : c)), 2600)
      } else {
        const bs = beliefsRef.current!
        const risk = Object.fromEntries(options.map((o) => [o.id, routeRisk(bs, o.route).total]))
        const best = Math.min(...Object.values(risk))
        setCh4({ judg: { ...ch4().judg, [key]: risk[ev.id] <= best + 0.05 } })
        const thr = tm() === 'untimed' ? Infinity : tm() === 'relaxed' ? 120 : 60
        const before = standing.current
        standing.current += (Date.now() - t0) / 1000 + virtual
        const stood = before <= thr && standing.current > thr
        if (stood) setCh4({ dDelay: ch4().dDelay + 1 })
        setShipReq(null)
        setShipHover(null)
        // 站太久（取代提示字）：米洛先報追兵又往前了，奧斯卡再接選的那條路
        if (stood) await s.say('CH4_089_STAND')
        return ev.id
      }
    }
  }
  const [shipTitle, setShipTitle] = useState('')

  useSequence(
    async (s) => {
      if (act !== 'ship') return
      setStep(3)
      setClock('21:59')
      const m = margin()
      putBeliefs(beliefP1(m))
      setOscarCell('7PA')
      await s.say('CH4_087', 'CH4_088', 'CH4_088A')
      // P1
      const p1 = await shipDecide(
        s,
        'P1',
        '21:59 備餐間：往哪裡走？',
        [
          { id: 'alley', label: '走船員巷子', sub: '艾達自己決定', route: ROUTES.P1_staff },
          { id: 'second', label: '「那就第二條走廊。」', sub: '照奧斯卡的話回他', route: ROUTES.P1_staff },
          { id: 'side', label: '側門出去，混進大樓梯散場的人', route: ROUTES.P1_public },
        ],
        3,
      )
      walkTo(p1 === 'side' ? ROUTES.P1_public : ROUTES.P1_staff, '6CA')
      setCh4({ p1: p1 as Ch4State['p1'], r3: p1 === 'second' })
      if (p1 === 'second') await s.say('CH4_089_R3')
      else if (p1 === 'side') await s.say('CH4_089_SPOT', 'CH4_089_SPOT2')
      else await s.say('CH4_089_ALLEY')
      arrive('6CA')
      // P2
      setClock('22:00')
      putBeliefs(beliefP2(m))
      await s.say('CH4_090')
      const p2 = await shipDecide(
        s,
        'P2',
        '22:00 船尾樓梯：往上還是往下？',
        [
          { id: 'down', label: '往下，六層不停', route: ROUTES.P2_down },
          { id: 'up', label: '往上，躲進八層冷凍庫', route: ROUTES.P2_up },
          { id: 'you', label: '讓奧斯卡自己選', sub: '他會往下', route: ROUTES.P2_down },
        ],
        4,
      )
      const dir = p2 === 'up' ? 'up' : 'down'
      walkTo(dir === 'up' ? ROUTES.P2_up : ROUTES.P2_down, '5CA')
      setCh4({ p2: dir, p2By: p2 === 'you' ? 'oscar' : 'ada' })
      if (dir === 'up') await s.say('CH4_091_UP')
      else await s.say('CH4_091_DOWN')
      arrive('5CA')
      // 二十秒斷訊
      setClock('22:01')
      audio.radioDrop()
      setDrop(true)
      setDoor('closed')
      await s.say('CH4_092', 'CH4_092A')
      const sec = scaled(20)
      const picked = await s.until(
        new Promise<Tele[]>((res) => {
          teleRes.current = res
          setTele([])
          if (sec !== null) window.setTimeout(() => res(teleSel.current), sec * 1000)
        }),
      )
      teleRes.current = null
      setTele(null)
      setCh4({ dropExtra: picked })
      await s.say('CH4_093')
      await runTask(s, taskR4(picked))
      setHold(false)
      const dg = await s.ask(
        [
          { id: 'bulkhead', label: '金屬艙壁' },
          { id: 'wait', label: '先等' },
          { id: 'other', label: '干擾或電池' },
        ],
        '斷訊的原因：',
      )
      setDrop(false)
      setDoor('open')
      setCh4({ diag: dg as Ch4State['diag'], judg: { ...ch4().judg, diag: dg === 'bulkhead' } })
      if (dg === 'bulkhead') {
        setCh4({ casinoCam: true })
        await s.say('CH4_094_OK')
        setDoor(null)
        await s.say('CH4_094_OK_V')
      } else if (dg === 'other') {
        await s.say('CH4_094_MISS')
      } else await s.say('CH4_094_WAIT')
      setDoor(null)
      // P3
      setClock('22:02')
      putBeliefs(beliefP3(m, ch4().casinoCam, dg === 'other'))
      await s.say('CH4_095')
      setPlate('il_sp4_04_service_corridor')
      const p3 = await shipDecide(
        s,
        'P3',
        '22:02 五層：四百個人，還是巷子？',
        [
          { id: 'alley', label: '巷子', sub: '艾達想走這邊', route: ROUTES.P3_alley },
          { id: 'casino', label: '賭場', sub: '奧斯卡想走這邊', route: ROUTES.P3_casino },
        ],
        4,
      )
      setCh4({ p3: p3 as 'casino' | 'alley' })
      walkTo(p3 === 'casino' ? ROUTES.P3_casino : ROUTES.P3_alley, p3 === 'casino' ? '3X' : '3CF')
      if (p3 === 'casino') {
        setPlate('main_hall')
        await s.say('CH4_096_CASINO')
        const c = await s.ask(
          [
            { id: 'call', label: '「奧斯卡，你每次怕，就會開始點評。」' },
            { id: 'quiet', label: '不點破' },
          ],
          '他又開始評地毯了。',
        )
        setCh4({ callout: c === 'call' })
        await s.say(c === 'call' ? 'CH4_096_CALLOUT' : 'CH4_096_QUIET')
        // 點破和不點破都接 096_CALLOUT2
        await s.say('CH4_096_CALLOUT2')
        arrive('3X')
      } else {
        await s.say('CH4_096_ALLEY')
        arrive('3CF')
      }
      // P4
      setClock('22:06')
      setPlate('il_sp4_05_gangway_guards')
      putBeliefs(beliefP4(m, ch4().casinoCam, p3 === 'alley' ? 'P3_alley' : 'P3_casino', dg === 'other'))
      await s.say('CH4_097', 'CH4_097A')
      const p4 = await shipDecide(
        s,
        'P4',
        '22:06 三個出口',
        [
          { id: 'supply', label: '二層補給門', sub: '洗衣房的拉斯穆斯會開門', route: ROUTES.P4_supply },
          { id: 'gangway', label: '四層登船口', route: ROUTES.P4_gangway },
          { id: 'pilot', label: '六層引水梯', route: ROUTES.P4_pilot },
        ],
        10,
      )
      setCh4({ p4: p4 as Ch4State['p4'] })
      walkTo(p4 === 'gangway' ? ROUTES.P4_gangway : p4 === 'pilot' ? ROUTES.P4_pilot : ROUTES.P4_supply, p4 === 'gangway' ? '4PM' : '2CM')
      if (p4 === 'gangway') {
        await s.say('CH4_099_GANGWAY', 'CH4_099_GANGWAY2')
        arrive('4PM')
      } else {
        if (p4 === 'pilot') await s.say('CH4_099_PILOT')
        await s.say('CH4_099_SUPPLY', 'CH4_099_SUPPLY2')
        arrive('2CM')
      }
      setPlate(null)
      const k = shipTally({ p1: p1 as ShipPicks['p1'], p2: dir, diag: dg as ShipPicks['diag'], p4: p4 as ShipPicks['p4'] })
      setCh4({
        kSpot: ch4().kSpot + k.spot,
        dDelay: ch4().dDelay + k.delay,
        shipCams: camsRef.current,
        rFails: labRef.current.fails,
      })
      go('CH4_WS_HARBOR')
    },
    [act],
  )
  const teleSel = useRef<Tele[]>([])
  const [teleUi, setTeleUi] = useState<Tele[]>([])
  const toggleTele = (t: Tele) => {
    const cur = teleSel.current
    const next = cur.includes(t) ? cur.filter((x) => x !== t) : cur.length >= 2 ? cur : [...cur, t]
    teleSel.current = next
    setTeleUi(next)
  }

  // ================================================================ 港區
  const pol = useRef<Partial<HarborPolicy>>({})
  const rainRef = useRef(false)
  const [rain, setRain] = useState(false)
  const rainLinePending = useRef(false)
  const [hv, setHv] = useState<HarborView | null>(null)
  const [harborReq, setHarborReq] = useState<HarborReq | null>(null)
  const [harborHover, setHarborHover] = useState<string | null>(null)
  useEffect(() => setHarborHover(null), [harborReq?.key])
  const harborRes = useRef<((e: HarborEv) => void) | null>(null)
  const harborCams = useRef(0)
  const beforeBridge = useRef(true)
  const g0 = useRef(2.5)
  const harborBeat = useRef<'D1' | 'D2' | 'B10' | 'late'>('D1')
  const [secondAdj, setSecondAdj] = useState<'offer' | 'done' | null>(null)
  const polNow = (): Partial<HarborPolicy> => ({ ...pol.current, rain_ready: ch4().rainAt !== null && ch4().rainAt !== 'late' })
  const runHarbor = (): HarborResult => harborRun(g0.current, polNow())
  const legsUntil = (r: HarborResult, node: string) => {
    const out: [string, number][] = []
    for (const lg of r.legs) {
      out.push(lg)
      if (SEGS[lg[0]][1] === node) break
    }
    return out
  }
  const evT = (r: HarborResult, name: string) => r.events.find(([n]) => n === name)?.[1] ?? 13
  /** 右上角的時鐘跟地圖同一個時刻：路線不同，到每個路口的時間就不同，不能寫死 */
  const harborClock = useRef('')
  const syncHarbor = (node: string, extra: Partial<HarborView> = {}) => {
    const r = runHarbor()
    const nodeEv = node === 'X' ? 'gate' : node === 'L' ? 'board' : node
    if (node !== 'G') {
      harborClock.current = `22:${String(Math.floor(evT(r, nodeEv))).padStart(2, '0')}`
      setClock(harborClock.current)
    }
    setHv((prev) => ({
      at: node,
      t: node === 'G' ? 13 : evT(r, nodeEv),
      bLag: prev?.bLag ?? g0.current,
      aAt: prev?.aAt ?? null,
      legs: node === 'G' ? [] : legsUntil(r, node === 'X' ? 'X' : node),
      rain: rainRef.current,
      rainReady: rainRef.current,
      mc: null,
      waiting: null,
      title: prev?.title ?? '',
      inset: prev?.inset ?? null,
      g0: g0.current,
      pol: polNow(),
      ...extra,
    }))
    return r
  }
  const onRain = () => {
    if (rainRef.current) return
    rainRef.current = true
    setRain(true)
    audio.uiTick()
    setCh4({ rainAt: harborBeat.current === 'D1' ? 'D2' : harborBeat.current })
    rainLinePending.current = true
    setHv((v) => (v ? { ...v, rain: true, rainReady: true } : v))
    // 正在等岔路選擇：喚醒迴圈，立刻播「今天不是晴天」
    harborRes.current?.({ kind: 'rain' })
  }
  const rain2Pending = useRef(false)
  const flushRain = async (s: Seq) => {
    if (rainLinePending.current) {
      rainLinePending.current = false
      await s.say('CH4_103')
    }
    // 按「雨天模型偏樂觀」：艾達自己說為什麼再往慢的那邊調（取代原本的提示字）
    if (rain2Pending.current) {
      rain2Pending.current = false
      await s.say('CH4_107_RAIN2')
    }
  }
  /** 右下角的港區攝影機小窗：卸貨巷 A118、電車廣場 A119，跟著台詞開關 */
  const setInset = (k: HarborView['inset']) => setHv((v) => (v ? { ...v, inset: k } : v))
  const harborDecide = async (s: Seq, key: string, title: string, options: HarborReq['options'], micro?: number) => {
    const truth = sp4().harbor.conditional[key]
    // 題目開頭的時刻換成這一局真的到這裡的時刻
    const prompt = harborClock.current ? title.replace(/^22:\d\d/, harborClock.current) : title
    setHarborReq({ key, prompt, options, mc: !!truth })
    let picked = ''
    let timer: number | undefined
    const sec = micro ? scaled(micro) : null
    const deadline = sec !== null ? Date.now() + sec * 1000 : null
    setHarborDeadline(deadline !== null && sec !== null ? { at: deadline, total: sec * 1000 } : null)
    // 台詞播的時候（攝影機、雨天模型那幾句）玩家點的路照收，等台詞播完再處理；不然那一下會被吃掉
    let queued: HarborEv | null = null
    // 上一段台詞還在播的時候就按了雨天那兩顆鍵：進岔路先把那幾句說完，不要等到選了路才說
    await flushRain(s)
    while (picked === '') {
      const ev: HarborEv =
        queued ??
        (await s.until(
          new Promise<HarborEv>((res) => {
            harborRes.current = res
            if (deadline !== null) timer = window.setTimeout(() => res({ kind: 'pick', id: 'timeout' }), Math.max(0, deadline - Date.now()))
          }),
        ))
      queued = null
      window.clearTimeout(timer)
      harborRes.current = (e) => {
        if (!queued || e.kind === 'pick') queued = e
      }
      if (ev.kind === 'pick') {
        picked = ev.id
        setHarborReq(null)
        setHarborDeadline(null)
      }
      await flushRain(s)
      if (ev.kind === 'pick') break
      else if (ev.kind === 'mc' && truth) {
        setHv((v) => (v ? { ...v, waiting: 'mc' } : v))
        await s.wait(1800)
        if (beforeBridge.current) pol.current.pre_waits = (pol.current.pre_waits ?? 0) + 1
        setCh4({ mcRuns: ch4().mcRuns + 1, preWaits: pol.current.pre_waits ?? 0 })
        setHv((v) => (v ? { ...v, waiting: null, mc: options.filter((o) => truth[o.id]).map((o) => ({ label: o.label, opt: truth[o.id] })) } : v))
      } else if (ev.kind === 'cam' && harborCams.current < 4) {
        setHv((v) => (v ? { ...v, waiting: 'cam' } : v))
        audio.shutterClick()
        await s.wait(1800)
        harborCams.current += 1
        if (beforeBridge.current) pol.current.pre_waits = (pol.current.pre_waits ?? 0) + 1
        setCh4({ harborCams: harborCams.current, preWaits: pol.current.pre_waits ?? 0 })
        const aNorth = key === 'D3' || key === 'D2'
        setHv((v) => (v ? { ...v, waiting: null, aAt: key === 'D1' ? "Y'" : aNorth ? 'T' : key === 'D5' ? 'O' : (v.aAt ?? 'T') } : v))
        // 攝影機看到的東西由米洛說（取代原本的提示字）
        await s.say(key === 'D1' ? 'CH4_101_CAM' : key === 'D3' || key === 'D2' ? 'CH4_102_CAM' : key === 'D5' ? 'CH4_108_CAM' : 'CH4_109_CAM')
      }
    }
    harborRes.current = null
    setHarborReq(null)
    setHarborDeadline(null)
    if (truth) {
      const ids = options.map((o) => o.id).filter((id) => truth[id])
      const pk = picked === 'timeout' ? ids[0] : picked
      if (truth[pk]) {
        const bestClean = Math.max(...ids.map((id) => truth[id].clean))
        const bestOn = Math.max(...ids.map((id) => truth[id].on_time))
        let ok = truth[pk].clean >= bestClean - 0.05 || truth[pk].on_time >= bestOn - 0.02
        if (!ok && (key === 'D4' || key === 'D6') && bestClean - truth[pk].clean <= 0.12) ok = true
        if (key === 'D6' && pk === 'uphill') ok = true
        setCh4({ judg: { ...ch4().judg, [key]: ok } })
      }
    }
    return picked
  }
  const [harborDeadline, setHarborDeadline] = useState<{ at: number; total: number } | null>(null)

  useSequence(
    async (s) => {
      if (act !== 'harbor') return
      setStep(3)
      setClock('22:12')
      g0.current = g0Value(margin(), ch4().kSpot, ch4().dDelay)
      pol.current = { pre_waits: 0 }
      syncHarbor('G', { title: '22:12 九號碼頭閘門', bLag: g0.current })
      // 009C 從 2304 室移到這裡：交通局的資料只有晴天，是後面雨天模型的前因（每一局都播）
      await s.say('CH4_100', 'CH4_101', 'CH4_009C')
      // D1
      const d1 = await harborDecide(s, 'D1', '22:13 閘門外：哪一條路？', [
        { id: 'quay', label: '碼頭便道', sub: ch4().r3 ? '「第二條。」' : '貨櫃之間的那條' },
        { id: 'customs', label: '海關路', sub: '路寬，但灰車停在北邊' },
      ])
      pol.current.d1 = d1 === 'customs' ? 'customs' : 'quay'
      setCh4({ d1: pol.current.d1 })
      // 選碼頭便道而且場五沒說過「第二條」：兩個人的默契從這裡開始（105_RAP 接這個）
      if (pol.current.d1 === 'quay' && !ch4().r3) {
        setCh4({ r3: true })
        await s.say('CH4_101_R3', 'CH4_101_R3V')
      }
      harborBeat.current = 'D2'
      syncHarbor(pol.current.d1 === 'quay' ? 'Y' : "Y'", { title: '貨櫃場' })
      if (pol.current.d1 === 'quay') await s.say('CH4_102')
      else {
        // 跑了幾分鐘在路段卡上
        setHv((v) => (v ? { ...v, aAt: "Y'" } : v))
        await s.say('CH4_102_CUSTOMS')
      }
      // D2
      const d2 = await harborDecide(s, 'D2', '22:17 貨櫃場：黑車的大燈在後面。', [
        { id: 'hide', label: '熄燈，裝成停著的空車', sub: '停兩分半鐘' },
        { id: 'go', label: '不停，直衝' },
      ])
      pol.current.d2 = d2 === 'go' ? 'go' : 'hide'
      setCh4({ d2: pol.current.d2 })
      await flushRain(s)
      const r2 = runHarbor()
      if (pol.current.d2 === 'hide') {
        if (r2.events.some(([n]) => n === 'hide_ok')) {
          await s.say('CH4_103_HIDE')
          setHv((v) => (v ? { ...v, bLag: null } : v))
        } else await s.say('CH4_103_FAIL')
      } else await s.say('CH4_103_GO')
      harborBeat.current = 'B10'
      syncHarbor('S', { title: '鹽倉街口' })
      await s.say('CH4_104', 'CH4_104A')
      // R5 與 D3
      await s.say('CH4_105_R5')
      await runTask(s, taskR5(evT(runHarbor(), 'S')))
      setHold(false)
      await flushRain(s)
      if (ch4().r3) await s.say('CH4_105_RAP')
      harborBeat.current = 'late'
      const d3 = await harborDecide(
        s,
        'D3',
        '22:29 鹽倉開合橋：過，還是繞？',
        [
          { id: 'cross', label: '過橋', sub: '開了就左轉電車橋，不要等' },
          { id: 'detour', label: '左轉，繞電車廣場' },
        ],
        15,
      )
      beforeBridge.current = false
      pol.current.d3 = d3 === 'detour' ? 'detour' : 'cross'
      if (d3 === 'timeout') await s.say('CH4_105_TIMEOUT')
      setCh4({ d3: pol.current.d3, preWaits: pol.current.pre_waits ?? 0 })
      const r3 = runHarbor()
      audio.gateBell()
      // 開合橋的漫畫格（A52）只在被柵欄敲到時播；順利通過和繞路由地圖自己演（製作人 2026-12-19）
      if (pol.current.d3 === 'cross' && r3.bridge === 'scrape') {
        await s.comic('ch4_drawbridge')
        engRef.current.comicStep(1)
        await s.say('CH4_106_CROSS', 'CH4_106_CROSS2')
        await s.comicEnd({ autoMs: 900, fade: true })
        if (r3.B_lost) setHv((v) => (v ? { ...v, bLag: null } : v))
        syncHarbor(r3.side, { title: r3.side === 'F' ? '魚市' : '電車廣場' })
      } else {
        if (r3.B_lost) setHv((v) => (v ? { ...v, bLag: null } : v))
        syncHarbor(r3.side, { title: r3.side === 'F' ? '魚市' : '電車廣場' })
        if (pol.current.d3 === 'cross' && r3.bridge === 'none') await s.say('CH4_106_CLEAN')
        else {
          // 到電車廣場：右下角換 A119
          setInset('plaza')
          await s.say('CH4_106_DETOUR')
        }
      }
      // D4（同時提供雨天模型二次調整）。CH4_107 講的是魚市街的魚貨車：只有到魚市那一側才播；電車廣場那一側播 107_T（A119）
      if (r3.side === 'F') await s.say('CH4_107')
      else {
        setInset('plaza')
        await s.say('CH4_107_T')
      }
      setInset(null)
      // 「四段都比雨天的估法還慢」要真的開了四段才說得出口：繞電車橋到這裡只有三段，等到舊城下再給這顆鍵
      const offerAdj = (node: string) => {
        if (rainRef.current && legsUntil(runHarbor(), node).length === 4) setSecondAdj((v) => v ?? 'offer')
      }
      offerAdj(r3.side)
      const d4 = await harborDecide(
        s,
        'D4',
        r3.side === 'F' ? '22:31 魚市：卸貨巷還是魚市街？' : '22:31 電車廣場：機廠還是平交道？',
        r3.side === 'F'
          ? [
              { id: 'staff', label: '卸貨巷', sub: '兩公尺一，車寬一公尺七' },
              { id: 'public', label: '魚市街', sub: '等魚貨車一分鐘' },
            ]
          : [
              { id: 'staff', label: '電車機廠' },
              { id: 'public', label: '廣場平交道', sub: '可能要等電車' },
            ],
      )
      pol.current.d4 = d4 === 'public' ? 'public' : 'staff'
      setCh4({ d4: pol.current.d4 })
      setSecondAdj((v) => (v === 'done' ? 'done' : null))
      // 地圖在回應那句的同時開往舊城下；卸貨巷那句配 A118
      syncHarbor('H', { title: '舊城下' })
      if (r3.side === 'F') {
        if (pol.current.d4 === 'staff') {
          setInset('fish')
          await s.say('CH4_107_ALLEY')
          setInset(null)
        } else await s.say('CH4_107_PUBLIC')
      } else await s.say(pol.current.d4 === 'staff' ? 'CH4_107_DEPOT' : 'CH4_107_CROSSING')
      // D5
      offerAdj('H')
      await s.say('CH4_108', 'CH4_108_TURN')
      const d5 = await harborDecide(
        s,
        'D5',
        '他已經在轉了：',
        [
          { id: 'harbor', label: '港邊路' },
          { id: 'bell', label: '等等，鐘樓街' },
        ],
        4,
      )
      pol.current.d5 = d5 === 'bell' ? 'bell' : 'harbor'
      setSecondAdj((v) => (v === 'done' ? 'done' : null))
      setCh4({ d5: pol.current.d5 })
      syncHarbor('O', { title: '舊城口' })
      if (pol.current.d5 === 'bell') await s.say('CH4_108_BELL')
      // D6
      await s.say('CH4_109', 'CH4_109A')
      const d6 = await harborDecide(s, 'D6', '22:36 煞車像海綿：', [
        { id: 'canal', label: '運河堤', sub: '快，但是濕石板陡坡' },
        { id: 'uphill', label: '上坡巷', sub: '繞以前是銀行的麵包店' },
      ])
      pol.current.d6 = d6 === 'canal' ? 'canal' : 'uphill'
      setCh4({ d6: pol.current.d6 })
      const fin = runHarbor()
      // 地圖在奧斯卡講上坡或打滑那句的同時開往纜車下站；原本在那句之後才更新，緊接著漫畫就蓋上，畫面上看不到
      syncHarbor('L', { title: '上城纜車下站' })
      if (pol.current.d6 === 'canal') {
        if (fin.events.some(([n]) => n === 'skid')) await s.say('CH4_109_SKID')
        else await s.say('CH4_109_SLIDE')
      } else await s.say('CH4_109_UPHILL')
      // 末班纜車：照 harborRun 的結果分兩種寫法，地圖上 L 站演的是同一個結果（模擬、判定、存檔都不動）
      await s.comic('ch4_funicular')
      // 先到月台的是哪台車、追兵發車前還是發車後到：見 scene7Lines.ts
      const fl = funicularLines(fin)
      await s.say('CH4_110', 'CH4_111', fl.first, ...fl.before)
      setClock('22:41')
      engRef.current.comicStep(1)
      await s.say(fl.door, fl.after)
      const ord = await s.ask(
        [
          { id: 'drink', label: '酒' },
          { id: 'shoes', label: '鞋' },
          { id: 'dryer', label: '洗衣店有烘乾機' },
        ],
        '幫他決定順序：',
      )
      setCh4({ order: ord as Ch4State['order'] })
      await s.say(ord === 'drink' ? 'CH4_114_DRINK' : ord === 'shoes' ? 'CH4_114_SHOES' : 'CH4_114_DRYER')
      await s.comicEnd({ autoMs: 900, fade: true })
      await s.say('CH4_115', 'CH4_115_VERA')
      setCh4({ harbor: fin, rFails: labRef.current.fails, preWaits: pol.current.pre_waits ?? 0, rainSecondAdjust: ch4().rainSecondAdjust })
      go('CH4_HUB_EPILOGUE')
    },
    [act],
  )

  // ================================================================ 23:10 驗證表
  useSequence(
    async (s) => {
      if (act !== 'epilogue') return
      setStep(3)
      setClock('23:10')
      setBtab('live')
      setSlide('B8')
      const rows = ch4().sp4a?.rows ?? 600
      setCapture({ pct: rows / 600, rows, done: true })
      await s.say('CH4_116')
      // 船上查過兩支以上攝影機：艾達自己看過羅許的人；沒查過就問奧斯卡，兩邊都接 116A
      await s.say(...callLines(ch4().shipCams.length))
      await s.say('CH4_117_R6')
      await runTask(s, taskR6(rows))
      // CH4_118_CLIFF 講的是 0.2 到 0.6 之間沒有人：抓到 280 列以上才播；沒抓到播 118_PARTIAL，R6 的結果照舊
      if (rows >= CLIFF_ROWS) await s.say('CH4_118_CLIFF')
      else await s.say('CH4_118_PARTIAL')
      setHold(false)
      setCh4({ rFails: labRef.current.fails })
      onDone?.()
    },
    [act],
  )

  // ================================================================ 版面
  const writing = !!lab.task
  const showR = writing || hold
  const choosing = !!eng.choice
  const acting = !!micro || !!compose || !!shipReq || !!harborReq || !!tele || trainEdit
  const focus = writing ? 'center' : choosing || acting ? 'right' : hold ? 'center' : 'left'
  const compact = choosing || acting || act === 'briefing'
  const wideStage = !showR

  const goal =
    lab.task?.goal ??
    (act === 'briefing'
      ? compose
        ? '替奧斯卡拼一句話：主張、數字、保留語'
        : trainEdit
          ? LUND_PROMPT
          : TONIGHT_GOAL
      : act === 'ship'
        ? tele
          ? '二十秒斷訊：要米洛再拉哪幾條紀錄？'
          : '帶奧斯卡下船，不被四個人看見'
        : act === 'harbor'
          ? '22:41 末班纜車，車門關上之前'
          : '驗證表：中間到底有沒有人')

  const shipView: ShipView | null =
    beliefs && act === 'ship'
      ? {
          beliefs,
          oscar: oscarCell,
          options: shipReq?.options ?? [],
          hover: shipHover,
          combined,
          waiting: waiting === 'mc' ? null : waiting,
          camsSeen: camsUsed,
          guardsNoticed: camsUsed.length >= 2,
          title: shipTitle,
          walking,
          drop,
          cam: camLive,
          flash,
          collapsed: showR,
        }
      : null

  const left =
    act === 'ship' ? (
      <div ref={monitorRef} className="relative flex min-h-0 flex-1 flex-col">
        {shipView && <ShipEscapeMap v={shipView} />}
        {drop && <TelemetryStrip extra={tele ? teleUi : (ch4().dropExtra as Tele[])} />}
      </div>
    ) : act === 'harbor' ? (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        {hv && (
          <HarborChaseMap
            v={{ ...hv, rain }}
            onRain={onRain}
            choice={harborReq ? { key: harborReq.key, ids: harborReq.options.map((o) => o.id) } : null}
            hoverOption={harborHover}
          />
        )}
      </div>
    ) : (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        <BriefingStage
          tab={btab}
          onTab={setBtab}
          slide={slide}
          footnote={footnote}
          onFootnote={
            // 只在流程等玩家點的時候出現（S1 在 038 之後、S6 在 067A 之後）
            footWait
              ? () => {
                  footRes.current?.()
                  footRes.current = null
                }
              : undefined
          }
          capture={capture}
          train={{ known, trend, wrap, estimates, overdue }}
          onTrend={trainEdit ? setTrend : undefined}
          onWrap={trainEdit ? setWrap : undefined}
          wide={wideStage}
          prompting={!!compose}
          tabs={tabs}
          board={board}
          plate={libPlate}
        />
      </div>
    )

  const statusNote = (
    <div className="flex shrink-0 flex-col gap-1.5">
      {act === 'briefing' && inLib && <OpponentBars S={bars.S} D={bars.D} E={bars.E} speaking={speakingSide} compact={!!compose} />}
      {act === 'briefing' && !compose && eng.line && eng.speaking && (eng.line.speaker === 'PELL' || eng.line.speaker === 'VDB') && (
        <div className="flex items-center gap-2 bg-[#111820]/85 px-2 py-1.5" style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,91,0.45)' }} data-testid="ws-guest-speaker">
          <Ch4Portrait id={eng.line.speaker === 'PELL' ? 'pell' : 'vanderbilt'} className="h-10 w-10 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="font-serif-tc text-[12px] tracking-[0.16em] text-[#E4DFD4]">{SPEAKER_ZH[eng.line.speaker]}</div>
            <div className="font-serif-tc text-[10.5px] text-[#8E9BA3]">{PORTRAIT_ROLE(eng.line.speaker === 'PELL' ? 'pell' : 'vanderbilt')}</div>
          </div>
        </div>
      )}
      {act !== 'briefing' && eng.line && eng.speaking && (eng.line.speaker === 'MILO' || eng.line.speaker === 'BENNO' || eng.line.speaker === 'VDB') && (
        <div className="flex items-center gap-2 bg-[#111820]/85 px-2 py-1.5" data-testid="ws-side-speaker">
          {eng.line.speaker === 'VDB' && <Ch4Portrait id="vanderbilt" className="h-9 w-9 shrink-0" />}
          <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">{SPEAKER_ZH[eng.line.speaker]}</span>
        </div>
      )}
    </div>
  )

  const rightActions = (
    <>
      {compose && <ChipComposer req={compose} extraUsed={extraUsed} onOut={(o) => composeRes.current?.(o)} />}
      {micro && <MicroPanel req={micro} onPick={(id) => microRes.current?.(id)} />}
      {quick && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5 2xl:gap-2" data-testid="ch4-quick">
          <div className="font-serif-tc text-[13px] text-[#C8C0B2] 2xl:text-[14.5px]">{QUICK_PROMPT}</div>
          {QUICK_OPTIONS.map(({ id, label }) => (
            <button
              key={id}
              className="btn !justify-start !px-3 !py-1.5 !text-[13px] 2xl:!py-2 2xl:!text-[14.5px]"
              onClick={() => {
                audio.uiTick()
                setQuick(false)
                quickRes.current?.(id)
              }}
              data-quick={id}
            >
              {label}
            </button>
          ))}
        </motion.div>
      )}
      {shipReq && act === 'ship' && (
        <ShipPanel
          req={shipReq}
          camsUsed={camsUsed}
          combined={combined}
          busy={!!waiting}
          onHover={setShipHover}
          onEv={(e) => shipRes.current?.(e)}
          beliefs={beliefs}
        />
      )}
      {tele && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5" data-testid="ch4-tele">
          <div className="font-serif-tc text-[12.5px] text-[#E4DFD4]">預設只有聲音和訊號強度。再拉哪幾條紀錄？（最多兩條，一條 8 秒）</div>
          {(['noise', 'batt', 'wifi'] as Tele[]).map((t) => (
            <button key={t} className={`choice ${teleUi.includes(t) ? 'choice-accent' : ''}`} onClick={() => toggleTele(t)} data-tele={t}>
              {teleUi.includes(t) ? '已拉出・' : ''}
              {TELE_ZH[t]}
            </button>
          ))}
          <button className="choice choice-accent text-center" onClick={() => teleRes.current?.(teleSel.current)} data-testid="ch4-tele-done">
            就這樣，開始算
          </button>
        </motion.div>
      )}
      {harborReq && act === 'harbor' && (
        <HarborPanel
          req={harborReq}
          deadline={harborDeadline}
          camsLeft={4 - harborCams.current}
          beforeBridge={beforeBridge.current}
          busy={!!hv?.waiting}
          onHover={setHarborHover}
          onEv={(e) => harborRes.current?.(e)}
          strip={harborReq.key === 'D3' ? <BridgeStrip rain={!!hv?.rain} /> : null}
        />
      )}
      {secondAdj === 'offer' && act === 'harbor' && (
        <button
          className="btn !py-1 !text-[11.5px]"
          onClick={() => {
            audio.uiTick()
            setSecondAdj('done')
            setCh4({ rainSecondAdjust: true })
            // 艾達說 107_RAIN2（取代原本的提示字）：叫醒正在等岔路的迴圈
            rain2Pending.current = true
            harborRes.current?.({ kind: 'rain' })
          }}
          data-testid="harbor-second-adjust"
        >
          雨天模型偏樂觀
        </button>
      )}
    </>
  )

  const title = act === 'ship' ? '子午線號・船員通道與甲板' : act === 'harbor' ? '港區夜路・上城纜車線' : act === 'epilogue' ? '2304 室・驗證表' : inLib ? '子午線號・七層圖書室' : '工作站・2304 室'
  const clockNode =
    act === 'briefing' ? (
      <SceneClock label={clock} sub="22:05 散會" progress={progressOf(clock, '21:06', '21:58')} />
    ) : act === 'ship' ? (
      <SceneClock label={clock} sub="船內" progress={progressOf(clock, '21:59', '22:12')} />
    ) : act === 'harbor' ? (
      <SceneClock label={clock} sub="末班 22:41" progress={progressOf(clock, '22:12', '22:41')} />
    ) : (
      <SceneClock label={clock} sub="白鴿洗衣店" progress={1} />
    )
  const oscarMood = { calm: '冷靜', listening: '聆聽中', weary: '緊繃' }[eng.gs.expression]
  const portrait =
    act === 'ship' && door ? (
      <FramePlate
        id={door === 'open' ? 'door_open' : 'door_closed'}
        compact={compact}
        caption="梯井・水密門"
        tag={door === 'open' ? '回線' : '斷訊中'}
        testid="ch4-door"
        voice={door === 'open'}
      >
        <MediaImage path={door === 'open' ? DOOR_OPEN_SRC : DOOR_CLOSED_SRC} alt={door === 'open' ? '奧斯卡推開水密門' : '關著的水密門'} className="h-full w-full object-cover object-[24%_50%]" fallback={<div className="h-full w-full bg-[#1A242C]" />} />
      </FramePlate>
    ) : act === 'ship' && plate && !showR ? (
      <FramePlate id={plate} compact={compact} caption={PLATE_CAPTION[plate]} tag="奧斯卡" testid="ship-plate" voice>
        {plate === 'main_hall' ? <MainHallThumb /> : <Ch4Plate id={plate} kenBurns={0.03} className="absolute inset-0 h-full w-full" />}
      </FramePlate>
    ) : compose ? (
      /* 項目 7：提詞器啟用時自動收折為 48px 精簡橫向名片條，1280×720 免捲動看全三排詞塊與刻度 */
      <div
        className="flex h-[48px] shrink-0 items-center gap-2.5 border border-[#B59E78]/35 bg-[#101820] px-2"
        data-testid="ch4-oscar-compact"
      >
        <MediaImage
          path={ASSET.portrait(eng.gs.expression)}
          alt="奧斯卡"
          className="h-[36px] w-[36px] shrink-0 border border-[#B59E78]/40 object-cover object-[50%_18%]"
          fallback={<div className="h-[36px] w-[36px] shrink-0 bg-[#18232D]" />}
        />
        <div className="min-w-0 flex-1">
          <div className="font-serif-tc text-[13px] tracking-[0.2em] text-[#DCD4C4] 2xl:text-[14px]">奧斯卡</div>
          <div className="font-serif-tc text-[11.5px] text-[#9AABB5] 2xl:text-[12.5px]">{oscarMood} ・ 等候提詞</div>
        </div>
        {eng.line?.speaker === 'OSCAR' && eng.speaking && (
          <div className="flex items-end gap-0.5 pr-1" aria-label="語音聲波">
            {[0, 1, 2].map((i) => (
              <motion.span key={i} className="w-[2.5px] bg-[#B59E78]" animate={{ height: [3, 11, 4, 9, 3] }} transition={{ repeat: Infinity, duration: 0.7 + i * 0.14 }} />
            ))}
          </div>
        )}
      </div>
    ) : (
      <div style={{ filter: drop ? 'grayscale(1) brightness(0.6)' : undefined, transition: 'filter 400ms' }} data-testid="ch4-oscar-portrait" data-drop={drop ? 1 : 0}>
        <OscarPortrait compact={compact} />
      </div>
    )

  /* 項目 8：CH4 專用動態欄寬 — 寫 R 平衡三欄（35fr 45fr 20fr，保留完整奧斯卡大肖像），簡報問答拓寬右欄（66fr 34fr） */
  const ch4Cols = showR ? '35fr 45fr 20fr' : compose || micro || quick || (act === 'briefing' && !!eng.choice) ? '66fr 34fr' : undefined

  return (
    <>
    <WorkstationShell
      title={title}
      subtitle="十一月二十一日"
      topRightExtra={file.stored ? <AaltoFileTab glow={file.glow} active={file.open} onOpen={() => setFile((f) => ({ ...f, open: !f.open, glow: false }))} /> : undefined}
      ch4Cols={ch4Cols}
      focus={focus}
      writingR={showR}
      hideCenter={!showR}
      leftLabel={act === 'ship' ? '側剖面' : act === 'harbor' ? '港區路網' : inLib ? '袖扣與投影片' : '卷宗與夜車'}
      left={left}
      goal={goal}
      clock={clockNode}
      portraitCompact={compact}
      portrait={portrait}
      statusNote={statusNote}
      toast={toast}
      rightActions={rightActions}
      dossierSteps={choosing || acting ? undefined : CH4_STEPS}
      dossierIndex={step}
      dossierCompact={compact}
      subtitleIdleText={goal}
    />
    <AnimatePresence>{entry && <LibraryEntry key="entry" v={entry} onNext={nextEntry} onSkip={skipEntry} />}</AnimatePresence>
    <AnimatePresence>
      {file.open && (
        <motion.div key="file" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -60, scale: 0.9 }} transition={{ duration: 0.35 }}>
          <AaltoFileModal onClose={closeFile} />
        </motion.div>
      )}
    </AnimatePresence>
    </>
  )
}

// ---------------------------------------------------------------- 船內選項面板
function ShipPanel({
  req,
  camsUsed,
  combined,
  busy,
  onHover,
  onEv,
  beliefs,
}: {
  req: ShipReq
  camsUsed: string[]
  combined: boolean
  busy: boolean
  onHover: (id: string | null) => void
  onEv: (e: ShipEv) => void
  beliefs: Beliefs | null
}) {
  const risks = useMemo(() => (combined && beliefs ? Object.fromEntries(req.options.map((o) => [o.id, routeRisk(beliefs, o.route).total])) : null), [combined, beliefs, req.options])
  const cams: [string, string][] = [
    ['cam6', '6 層走廊'],
    ['casino', '5 層賭場'],
    ['gangway', '4 層登船口'],
  ]
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5" data-testid="ship-panel" data-key={req.key}>
      {req.options.map((o) => (
        <button
          key={o.id}
          className="choice"
          disabled={busy}
          onMouseEnter={() => onHover(o.id)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(o.id)}
          onBlur={() => onHover(null)}
          onClick={() => {
            audio.uiTick()
            onEv({ kind: 'pick', id: o.id })
          }}
          data-ship={o.id}
        >
          <div className="flex items-baseline justify-between gap-1">
            <span>{o.label}</span>
            {risks && <span className="font-mono text-[11px] text-[#E9D9B4]">{(risks[o.id] * 100).toFixed(1)}%</span>}
          </div>
          {o.sub && <div className="text-[11px] text-[#8FA1AB]">{o.sub}</div>}
        </button>
      ))}
      <button className="btn !py-1 !text-[11.5px]" disabled={busy || combined} onClick={() => onEv({ kind: 'combine' })} data-testid="ship-combine">
        {combined ? '已合起來算' : '合起來算（等 10 秒）'}
      </button>
      <div className="font-serif-tc text-[11px] text-[#8E9BA3]">船上攝影機 剩 {3 - camsUsed.length}/3（等 20 秒）</div>
      <div className="grid grid-cols-3 gap-1">
        {cams.map(([id, zh]) => (
          <button key={id} className="btn !px-1 !py-1 !text-[11px]" disabled={busy || camsUsed.length >= 3 || camsUsed.includes(id)} onClick={() => onEv({ kind: 'cam', cam: id })} data-cam={id}>
            {zh}
          </button>
        ))}
      </div>
    </motion.div>
  )
}

// ---------------------------------------------------------------- 港區選項面板
function HarborPanel({
  req,
  deadline,
  camsLeft,
  beforeBridge,
  busy,
  onHover,
  onEv,
  strip,
}: {
  req: HarborReq
  deadline: { at: number; total: number } | null
  camsLeft: number
  beforeBridge: boolean
  busy: boolean
  onHover: (id: string | null) => void
  onEv: (e: HarborEv) => void
  /** 開合橋（D3）的開橋紙帶 */
  strip?: React.ReactNode
}) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!deadline) return
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [deadline])
  const left = deadline ? Math.max(0, deadline.at - now) : 0
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5" data-testid="harbor-panel" data-key={req.key}>
      <div className="font-serif-tc text-[12.5px] text-[#E4DFD4]">{req.prompt}</div>
      {deadline && (
        <div className="flex items-center gap-2">
          <div className="h-[4px] flex-1 bg-[#1E2A33]">
            <div className="h-full bg-[#C8A679]" style={{ width: `${(left / deadline.total) * 100}%`, transition: 'width 100ms linear' }} />
          </div>
          <span className="font-mono text-[11px] tabular text-[#8E9BA3]">{Math.ceil(left / 1000)}</span>
        </div>
      )}
      {strip}
      {req.options.map((o) => (
        <button
          key={o.id}
          className="choice"
          disabled={busy}
          onMouseEnter={() => onHover(o.id)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(o.id)}
          onBlur={() => onHover(null)}
          onClick={() => {
            audio.uiTick()
            onHover(null)
            onEv({ kind: 'pick', id: o.id })
          }}
          data-harbor={o.id}
        >
          <div>{o.label}</div>
          {o.sub && <div className="text-[11px] text-[#8FA1AB]">{o.sub}</div>}
        </button>
      ))}
      {req.mc && (
        <button className="btn !py-1 !text-[11.5px]" disabled={busy} onClick={() => onEv({ kind: 'mc' })} data-testid="harbor-mc-run">
          跑一千次模擬（路口等 15 秒）
        </button>
      )}
      <button className="btn !py-1 !text-[11.5px]" disabled={busy || camsLeft <= 0} onClick={() => onEv({ kind: 'cam' })} data-testid="harbor-cam">
        港區攝影機 剩 {camsLeft}/4（等 15 秒）
      </button>
      {beforeBridge && <div className="font-serif-tc text-[10.5px] text-[#8E9BA3]">過橋之前，每查一次或跑一次模擬，都會晚 15 秒到橋頭。</div>}
    </motion.div>
  )
}

// ---------------------------------------------------------------- 斷訊紀錄條
function TelemetryStrip({ extra }: { extra: Tele[] }) {
  const t = sp4().dropout.telemetry
  const X = (sec: number) => 8 + (sec / 20) * 284
  const row = (k: number, lo: number, hi: number, y0: number) =>
    t.map((r, i) => `${i ? 'L' : 'M'}${X(r[0]).toFixed(1)} ${(y0 + 22 - ((r[k] - lo) / (hi - lo)) * 22).toFixed(1)}`).join(' ')
  const lines: { key: string; zh: string; d: string }[] = [
    { key: 'audio', zh: '聲音', d: row(3, 0, 1, 0) },
    { key: 'rssi', zh: '訊號強度', d: row(1, -100, -55, 0) },
    ...(extra.includes('noise') ? [{ key: 'noise', zh: '雜訊底', d: row(2, -100, -80, 0) }] : []),
    ...(extra.includes('batt') ? [{ key: 'batt', zh: '耳機電池', d: row(4, 3.5, 3.9, 0) }] : []),
    ...(extra.includes('wifi') ? [{ key: 'wifi', zh: '米洛 Wi-Fi', d: row(5, 0, 1, 0) }] : []),
  ]
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="shrink-0 border-t border-[#24313B] bg-[#0B1117]/95 px-3 py-2" data-testid="ch4-telemetry">
      <div className="mb-1 font-serif-tc text-[11.5px] tracking-[0.2em] text-[#E7A39B]">22:01:10 斷訊・紀錄</div>
      {lines.map((l) => (
        <div key={l.key} className="flex items-center gap-2" data-tele-line={l.key}>
          <span className="w-[64px] shrink-0 font-serif-tc text-[11px] text-[#D6CEBE]">{l.zh}</span>
          <svg viewBox="0 0 300 24" className="h-[24px] min-w-0 flex-1">
            <path d={l.d} fill="none" stroke={l.key === 'rssi' ? '#E7A39B' : '#C8A679'} strokeWidth="1.6" />
          </svg>
        </div>
      ))}
    </motion.div>
  )
}

/** CH4_HUB_EPILOGUE：先在工作站看驗證表（R6），再回 2304 室走到咖啡機。 */
export function Ch4Epilogue() {
  const [stage, setStage] = useState<'ws' | 'office'>('ws')
  return stage === 'ws' ? <Ch4Workstation act="epilogue" onDone={() => setStage('office')} /> : <Ch4Office mode="epilogue" />
}

/** 右側插畫格（跟奧斯卡的肖像同一格、同樣的相紙框和高度）：斷訊和寫 R4 時是關著的水密門（A115），回線那一句是他推開門（A116）；
 *  P3、P4 換成他所在地方的插畫（原本疊在地圖右上角，現在上面是船剖面小圖，搬到這一格才不會蓋住船尾）。他說話時右下角有聲波 */
const PLATE_CAPTION: Record<string, string> = {
  il_sp4_04_service_corridor: '五層・船員巷子',
  main_hall: '五層・大賭廳',
  il_sp4_05_gangway_guards: '四層・登船口',
}
function FramePlate({ id, compact, caption, tag, testid, voice, children }: { id: string; compact: boolean; caption: string; tag: string; testid: string; voice: boolean; children: ReactNode }) {
  const { line, speaking } = useEngine()
  const oscar = line?.speaker === 'OSCAR'
  return (
    <div className="paper-sheet relative w-full shrink-0 p-1.5 pb-2 shadow-[0_12px_28px_rgba(0,0,0,0.62)]" data-testid={testid} data-door={id === 'door_open' ? 'open' : id === 'door_closed' ? 'closed' : undefined} data-plate={id}>
      <motion.div className="relative w-full overflow-hidden bg-[#111A22]" animate={{ height: compact ? 'clamp(124px, 20vh, 186px)' : 'clamp(182px, 31vh, 256px)' }} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}>
        <AnimatePresence mode="wait">
          <motion.div key={id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            {children}
          </motion.div>
        </AnimatePresence>
        {voice && oscar && speaking && (
          <div className="absolute bottom-2 right-2 flex items-end gap-0.5 bg-[#0A1016]/55 px-1.5 py-1" aria-label="語音聲波">
            {[0, 1, 2, 3].map((i) => (
              <motion.span key={i} className="w-[3px] bg-[#F2ECE0]/90" animate={{ height: [3, 12, 5, 10, 3] }} transition={{ repeat: Infinity, duration: 0.7 + i * 0.13 }} />
            ))}
          </div>
        )}
      </motion.div>
      <div className="mt-1.5 flex items-baseline justify-between px-1">
        <span className="font-serif-tc text-[11px] font-bold tracking-[0.28em] text-[#262E36]">{caption}</span>
        <span className="font-serif-tc text-[10px] tracking-[0.16em] text-[#665C50]">{tag}</span>
      </div>
    </div>
  )
}

/** P3 賭場線：沿用 CH3 大賭廳插畫（A37）；缺圖時只留暗色 */
function MainHallThumb() {
  return <MediaImage path={ASSET.illustration('il_sp3_01_main_hall')} alt="大賭廳" className="absolute inset-0 h-full w-full object-cover" fallback={<div className="absolute inset-0 bg-[#101A16]" />} />
}
