// CH4 工作站（直接掛載 WorkstationShell）：
// briefing＝七層圖書室・假博士與夜車（SP4A：B0 暖身 → B1 R1 → B2 ROC → B3 倫德站 R2 → B4 → B5 讓他說 → B6 R3 → B7 註腳 → B8 擷取 → B9 中央站 → B10 → B11 兩位阿爾托）；
// ship＝船內追兵雲脫逃（P1 → P2 → 二十秒斷訊 R4 → P3 → P4）；harbor＝雨夜港區（D1 → D2 → R5 → D3 開合橋 → D4 → D5 → D6 → 末班纜車）；
// epilogue＝23:10 驗證表 R6（之後回 2304 室）。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { OscarPortrait, SPEAKER_ZH, SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep } from '../../components/WorkstationShell'
import { Seq, useEngine, useSequence } from '../../engine'
import type { Ch4State } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import type { RTask } from '../../rlab/tasks'
import { BriefingStage } from './BriefingStage'
import type { BriefTab, CaptureView, SlideId } from './BriefingStage'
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
  sp4aRun,
} from './core'
import type { Beliefs, HarborPolicy, HarborResult, Sp4aPlan, Win } from './core'
import { ch4Env, describeCh4, sp4 } from './data'
import { HarborChaseMap } from './HarborChaseMap'
import type { HarborView } from './HarborChaseMap'
import { Ch4Office } from './Ch4Office'
import { Ch4Plate, Ch4Portrait } from './Plates'
import { ASSET, MediaImage } from '../../components/Media'
import type { Ch4PlateId } from './Plates'
import { ChipComposer, MicroPanel, OpponentBars } from './Prompter'
import type { ComposeOut, ComposeReq, MicroReq } from './Prompter'
import { ShipEscapeMap } from './ShipEscapeMap'
import type { ShipOption, ShipView } from './ShipEscapeMap'
import { TELE_ZH, taskR1, taskR2, taskR3, taskR4, taskR5, taskR6 } from './tasks'
import type { Tele } from './tasks'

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
const progressOf = (label: string, from: string, to: string) => Math.max(0, Math.min(1, (toSec(label) - toSec(from)) / (toSec(to) - toSec(from))))

// 詞塊份量不對時的偵探式回饋（不透露正確答案，只說哪裡不對）
const FEEDBACK: Record<string, string> = {
  soft: '太軟：內容是對的，但保留語讓這句話站不住。',
  hard: '太硬：內容是對的，但房間裡有人會覺得被頂撞。',
  half: '半對：主張和數字沒有接在一起，對方只會記住其中一半。',
  wrong: '說錯了：那個數字撐不起這個主張，薩賓娜記下了。',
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

  const [clock, setClock] = useState(act === 'briefing' ? '21:06' : act === 'ship' ? '21:59' : act === 'harbor' ? '22:12' : '23:10')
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
        showToast('奧斯卡：「讓我換個說法。」薩賓娜多等了一分鐘，耐心少了一點。')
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
    showToast('太早了：薩賓娜把表格留到問答時間，房間的溫度掉了一格。')
    return false
  }

  // ================================================================ 上半場
  const [btab, setBtab] = useState<BriefTab>('live')
  const [slide, setSlide] = useState<SlideId>('S1')
  const [footnote, setFootnote] = useState(false)
  const footRes = useRef<(() => void) | null>(null)
  const [capture, setCapture] = useState<CaptureView | null>(null)
  const [quick, setQuick] = useState(false)
  const [known, setKnown] = useState<3 | 4 | 5>(3)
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
    if (pre.D_open >= 60) {
      await s.say('CH4_073_DASK')
      const d = await runMicro(
        s,
        '少校要切回 ROC。替奧斯卡接一句：',
        [
          { id: 'curve', label: '曲線是結論，表格是證詞' },
          { id: 'agree', label: '好主意，少校' },
        ],
        5,
      )
      plan.current.dask_reply = d === 'curve' ? 'curve' : d === 'agree' ? 'agree' : 'timeout'
      if (d === 'timeout') showToast('少校等她捲完；他的耐心掉了一截。')
    }
    const r = snap('open')
    const full = sp4aRun(plan.current)
    void r
    const target = Math.min(1, (full.cap_sec ?? 0) / 90)
    setQuick(true)
    const total = Math.max(2400, target * 7000)
    const t0 = Date.now()
    const anim = new Promise<void>((res) => {
      const iv = window.setInterval(() => {
        const k = Math.min(1, (Date.now() - t0) / total)
        const pct = target * k
        setCapture({ pct, rows: Math.floor(pct * 600 + 1e-9), done: k >= 1 })
        if (k >= 1) {
          window.clearInterval(iv)
          res()
        }
      }, 120)
    })
    await s.say('CH4_071')
    await s.until(anim)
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
    await s.say('CH4_074')
    await s.say(trendRef.current ? 'CH4_075_TREND' : 'CH4_075_NOTREND')
    await s.say('CH4_076', 'CH4_077')
  }

  useSequence(
    async (s) => {
      if (act !== 'briefing') return
      setStep(0)
      await s.say('CH4_016', `CH4_017_S${ch4().vdbSusp}`, 'CH4_018', 'CH4_019')
      setBtab('train')
      await s.say('CH4_020', 'CH4_021')
      setBtab('live')
      await s.say('CH4_022', 'CH4_023', 'CH4_024', 'CH4_025')
      // ---------------- B0
      setClock('21:06')
      await s.say('CH4_028')
      if (ch4().vdbSusp >= 2) await s.say('CH4_029_SUSP')
      await s.say('CH4_030', 'CH4_031', 'CH4_032')
      const b0 = await chipBeat(s, 'B0')
      const good = b0.pick !== 'timeout' && b0.pick[0] === 2
      setCh4({ b0: good ? 'good' : 'ok' })
      if (good) await s.say('CH4_033_GOOD', 'CH4_033_SAB')
      else await s.say('CH4_033_OK')
      await s.say('CH4_034', 'CH4_035')
      // ---------------- B1
      setClock('21:10')
      setSlide('S1')
      await s.say('CH4_036', 'CH4_037', 'CH4_038')
      await runTask(s, taskR1())
      setHold(false)
      const b1 = await chipBeat(s, 'B1', { canAskTable: true })
      plan.current.B1 = b1.pick
      const g1 = b1.pick === 'timeout' ? 'timeout' : gradeChips('B1', ...b1.pick)
      if (g1 === 'wrong' && b1.pick !== 'timeout' && b1.pick[1] === 3) {
        await s.say('CH4_039_WRONG')
        const rm = await runMicro(
          s,
          '補一句數字：要幾個負例才撐得起千分之二？',
          [
            { id: 'ok', label: '大約一千五' },
            { id: 'no', label: '大約三百' },
          ],
          6,
        )
        plan.current.remedy_B1 = rm === 'ok'
        if (rm !== 'ok') showToast('三百個是她手上有的；撐起千分之二要大約一千五百個。')
      } else if (g1 === 'precise') await s.say('CH4_039_P', 'CH4_040_P', 'CH4_041_P', 'CH4_041_V')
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
      if (b1.asked) registerAsk('B1')
      snap('B1')
      // ---------------- B2
      setClock('21:14')
      setSlide('S2')
      await s.say('CH4_042', 'CH4_043', 'CH4_044')
      const b2 = await runMicro(
        s,
        '少校把 AUC 說成準確率。五秒內決定：',
        [
          { id: 'counter', label: '頂回去：那是排序，不是準確率' },
          { id: 'grace', label: '給台階：這個說法很常見，只是那是排序' },
          { id: 'explain', label: '講清楚：從頭解釋 ROC 曲線' },
        ],
        5,
      )
      plan.current.B2 = b2 === 'counter' || b2 === 'grace' || b2 === 'explain' ? b2 : 'timeout'
      if (b2 === 'counter' || b2 === 'grace') {
        await s.say('CH4_045_SOFT_GIVE')
        const roc = await runMicro(s, '奧斯卡卡住了。替他接上那個詞：', [{ id: 'press', label: 'ROC' }], 4)
        plan.current.roc = roc === 'press' ? 'press' : 'timeout'
        await s.say(roc === 'press' ? 'CH4_045_ROC_OK' : 'CH4_045_SAB_SMILE')
      } else if (b2 === 'explain') {
        plan.current.roc = 'press'
        await s.say('CH4_045_ROC_OK')
        showToast('講得很完整，但房間裡只有一個人需要上課，少校不喜歡被教。')
      } else await s.say('CH4_045_PASS')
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
      await s.say('CH4_047', 'CH4_048', 'CH4_049')
      await runTask(s, taskR2())
      setHold(false)
      setBtab('train')
      setTrainEdit(true)
      await runMicro(
        s,
        '在夜車時刻條上決定模型與收尾線，準備好就告訴奧斯卡。',
        [
          { id: 'tell', label: '告訴奧斯卡這條收尾線' },
          { id: 'keep', label: '先不說，照原本的節奏' },
        ],
        null,
      ).then(async (c) => {
        setTrainEdit(false)
        const tw = trendRef.current && wrapRef.current <= 50
        setCh4({ trend: trendRef.current, wrapLine: wrapRef.current, trendTold: c === 'tell' })
        if (c === 'tell') {
          if (tw && ch4().rapportIn >= 2) await s.say('CH4_050_RAP', 'CH4_050_RAP2', 'CH4_050_RAP3')
          else await s.say('CH4_051_OSCAR')
        }
        if (!trendRef.current) showToast('三段殘差全是負的。時刻表模型還在用一段追四分鐘。')
      })
      setBtab('live')
      // ---------------- B4
      setStep(1)
      setClock('21:19')
      setSlide('S3')
      await s.say('CH4_052', 'CH4_053', 'CH4_054')
      const b4 = await chipBeat(s, 'B4', { canAskTable: true })
      plan.current.B4 = b4.pick
      const g4 = b4.pick === 'timeout' ? 'timeout' : gradeChips('B4', ...b4.pick)
      if (g4 === 'precise') {
        await s.say('CH4_055_P')
        if (b4.pick !== 'timeout' && b4.pick[0] === 2 && b4.pick[2] === 1) await s.say('CH4_055_DASK')
        await s.say('CH4_056')
      } else if (g4 === 'wrong') {
        showToast(FEEDBACK.wrong)
        const rm = await runMicro(
          s,
          '補一句：為什麼那張表上的精確度是 1.000？',
          [
            { id: 'ok', label: '那是因為正負各半' },
            { id: 'no', label: '那是因為模型很強' },
          ],
          6,
        )
        plan.current.remedy_B4 = rm === 'ok'
      } else showToast(FEEDBACK[g4])
      if (b4.asked) registerAsk('B4')
      snap('B4')
      // ---------------- B5 讓他說
      setClock('21:25')
      setSlide('S4')
      await s.say('CH4_057', 'CH4_058')
      const b5 = await runMicro(
        s,
        '奧斯卡想自己問她一件事。',
        [
          { id: 'you', label: '你來。' },
          { id: 'word', label: '給他一個詞：「乘錢」' },
          { id: 'script', label: '寫整句' },
        ],
        scaled(45) === null ? null : 45,
      )
      if (b5 === 'you' || b5 === 'word') {
        plan.current.B5 = b5
        await s.say('CH4_059_LET', 'CH4_060_LET')
      } else if (b5 === 'script') {
        const w = await chipBeat(s, 'B5W', { canAskTable: true })
        plan.current.B5 = w.pick === 'timeout' ? 'timeout' : w.pick
        if (w.pick !== 'timeout') await s.say('CH4_059_SCRIPT')
        else showToast(FEEDBACK.timeout)
        if (w.asked) registerAsk('B5')
      } else {
        plan.current.B5 = 'timeout'
        showToast('沒人開口，薩賓娜翻到下一張。')
      }
      snap('B5')
      if (plan.current.ask === 'B5') {
        await s.say('CH4_070_RAW', 'CH4_070_VDB')
        await captureSeq(s)
        setSlide('S5')
      }
      // ---------------- B6 個案與門檻
      setClock('21:31')
      setSlide('S5')
      await s.say('CH4_061', 'CH4_062', 'CH4_063')
      await runTask(s, taskR3())
      setHold(false)
      const b6 = await chipBeat(s, 'B6', {
        canAskTable: plan.current.ask === 'wait',
        extraAsk: '加問：七個特徵，為什麼卡片只有五個？',
        onExtra: async () => {
          plan.current.ask_seven = true
          await s.say('CH4_065_SEVEN')
          snap()
        },
      })
      plan.current.B6 = b6.pick
      const g6 = b6.pick === 'timeout' ? 'timeout' : gradeChips('B6', ...b6.pick)
      if (g6 === 'precise') await s.say('CH4_064_P', 'CH4_064_VDB', 'CH4_064_OSCAR_ASIDE')
      else showToast(FEEDBACK[g6])
      if (b6.asked) registerAsk('B6')
      snap('B6')
      if (plan.current.ask === 'B6') {
        await s.say('CH4_070_RAW', 'CH4_070_VDB')
        await captureSeq(s)
      }
      // ---------------- B7 外部驗證
      setStep(2)
      setClock('21:38')
      setSlide('S6')
      await s.say('CH4_066', 'CH4_067')
      await s.until(new Promise<void>((res) => (footRes.current = res)))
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
        const m = await runMicro(
          s,
          '「打五折」？四秒內替他改口：',
          [
            { id: 'better', label: '同一批人，切五份，自己考自己' },
            { id: 'ok', label: '五折交叉驗證' },
          ],
          4,
        )
        plan.current.mangle_b7 = m === 'better' ? 'better' : m === 'ok' ? 'ok' : 'fail'
        if (m === 'better') await s.say('CH4_069_BETTER', 'CH4_069_SAB')
        else if (m === 'timeout') await s.say('CH4_069_FAIL')
      } else if (g7 !== 'precise') showToast(FEEDBACK[g7])
      snap('B7')
      // ---------------- 表格時機
      const alreadyOpen = plan.current.ask === 'B5' || plan.current.ask === 'B6'
      if (!alreadyOpen) {
        let now = b7.pick !== 'timeout' && b7.pick[0] === 3
        if (!now) {
          const c = await s.ask(
            [
              { id: 'now', label: '現在要表格', sub: '她剛承認了註腳，房間還站在你這邊' },
              { id: 'later', label: '等問答', sub: '21:43 起佩爾先生主持問答' },
            ],
            '原始驗證表：什麼時候開口？',
          )
          now = c === 'now'
        }
        if (now) {
          plan.current.ask = 'B7'
          const r = snap('B7')
          if (r.log.includes('b7_declined')) {
            showToast('薩賓娜把表格留到問答：她還不夠信任這位博士。')
            plan.current.ask = 'wait'
            plan.current.qa = 'interrupt'
          }
        }
        if (plan.current.ask !== 'B7') {
          if (!plan.current.qa) {
            const q = await s.ask(
              [
                { id: 'qa_start', label: '問答一開始就要' },
                { id: 'interrupt', label: '21:47 打斷佩爾' },
                { id: 'let_finish', label: '等佩爾講完再要' },
              ],
              '問答時間：怎麼開口？',
            )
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
      // ---------------- B9 中央站到站
      const probe = sp4aRun({ ...plan.current, b9: 'A' })
      let b9: 'A' | 'B' | 'C' = 'A'
      let b9Right = true
      if (probe.b9_needed && (probe.open_sec ?? 0) <= T_ARRIVAL) {
        await arrivalSeq(s)
        const c = await s.ask(
          [
            { id: 'A', label: '守住發言權，馬上問夫人的問題' },
            { id: 'B', label: '讓達斯克先問' },
            { id: 'C', label: '直接收尾' },
          ],
          '他十二分鐘後就上舷梯。',
        )
        b9 = c as 'A' | 'B' | 'C'
        plan.current.b9 = b9
        if (b9 === 'C') {
          const g = await runMicro(s, '奧斯卡想走。夫人的問題還沒問：', [{ id: 'go', label: '去問。' }], 4)
          plan.current.b9_go = g === 'go'
          if (g === 'go') b9 = 'A'
        }
        b9Right = b9 === 'A'
      }
      snap()
      // ---------------- B10 四萬塊問題
      let b10Self = b9 === 'C'
      if (!b10Self) {
        await s.say('CH4_078')
        const b10 = await chipBeat(s, 'B10')
        plan.current.B10 = b10.pick
        const g10 = b10.pick === 'timeout' ? 'timeout' : gradeChips('B10', ...b10.pick)
        if (g10 === 'precise') await s.say('CH4_079_P', 'CH4_080_P', 'CH4_081_VDB')
        else {
          showToast(FEEDBACK[g10])
          b10Self = true
        }
      }
      if (b10Self) await s.say('CH4_081_SELF')
      const pre11 = snap()
      setClock(pre11.wrap ? pre11.wrap.slice(0, 5) : '21:50')
      // ---------------- B11 兩位阿爾托博士
      await s.comic('ch4_aalto_gangway')
      setClock('21:58')
      await s.say('CH4_082')
      engRef.current.comicStep(1)
      await s.say('CH4_083', 'CH4_084')
      const ex = await s.until(
        (async () => {
          const sec = scaled(3)
          let timer: number | undefined
          const p = engRef.current.ask(
            [
              { id: 'left', label: '左手邊，備餐間' },
              { id: 'bookwall', label: '書牆後面，小門' },
            ],
            sec ? `撤離方向（${sec} 秒）` : '撤離方向',
          )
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
      const fin = snap()
      await s.say(fin.margin === 2 ? 'CH4_085_M2' : fin.margin === 1 ? 'CH4_085_M1' : 'CH4_085_M0')
      await s.say('CH4_086')
      await s.comicEnd({ autoMs: 900, fade: true })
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
        await s.wait(2200)
        virtual += 20
        setWaiting(null)
        camsRef.current = [...camsRef.current, ev.cam]
        setCamsUsed(camsRef.current)
        if (ev.cam === 'casino' && key === 'P3') {
          setCh4({ casinoCam: true })
          putBeliefs(beliefP3(margin(), true, ch4().diag === 'other'))
        } else putBeliefs(applyCam(beliefsRef.current!, ev.cam, camStep, margin()))
        if (ev.cam === 'gangway') {
          setPlate('il_sp4_05_gangway_guards')
          await s.say('CH4_098_CAM')
        } else showToast(ev.cam === 'casino' ? '五層賭場攝影機：圍巾在輪盤那桌。' : '六層走廊攝影機：畫面裡沒有追兵的人。')
      } else {
        const bs = beliefsRef.current!
        const risk = Object.fromEntries(options.map((o) => [o.id, routeRisk(bs, o.route).total]))
        const best = Math.min(...Object.values(risk))
        setCh4({ judg: { ...ch4().judg, [key]: risk[ev.id] <= best + 0.05 } })
        const thr = tm() === 'untimed' ? Infinity : tm() === 'relaxed' ? 120 : 60
        const before = standing.current
        standing.current += (Date.now() - t0) / 1000 + virtual
        if (before <= thr && standing.current > thr) {
          setCh4({ dDelay: ch4().dDelay + 1 })
          showToast('站太久了：追兵又往前走了一格。')
        }
        setShipReq(null)
        setShipHover(null)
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
      await s.say('CH4_087', 'CH4_088')
      // P1
      const p1 = await shipDecide(
        s,
        'P1',
        '21:59 備餐間：往哪裡走？',
        [
          { id: 'alley', label: '後面那扇巷子', route: ROUTES.P1_staff },
          { id: 'second', label: '「那就第二條走廊。」', sub: '每間飯店都有第二條走廊', route: ROUTES.P1_staff },
          { id: 'side', label: '側門大樓梯', route: ROUTES.P1_public },
        ],
        3,
      )
      const k = { spot: 0, delay: 0 }
      setCh4({ p1: p1 as Ch4State['p1'], r3: p1 === 'second' })
      if (p1 === 'second') await s.say('CH4_089_R3')
      else if (p1 === 'side') {
        k.spot += 1
        k.delay += 1
        await s.say('CH4_089_SPOT')
      } else showToast('奧斯卡從備餐間後門鑽進船員巷子。')
      setOscarCell('6CA')
      // P2
      setClock('22:00')
      putBeliefs(beliefP2(m))
      await s.say('CH4_090')
      const p2 = await shipDecide(
        s,
        'P2',
        '22:00 艉梯：往上還是往下？',
        [
          { id: 'down', label: '往下，六樓不停', route: ROUTES.P2_down },
          { id: 'up', label: '往上，八樓冷凍庫', route: ROUTES.P2_up },
          { id: 'you', label: '你選', sub: '奧斯卡會往下', route: ROUTES.P2_down },
        ],
        4,
      )
      const dir = p2 === 'up' ? 'up' : 'down'
      setCh4({ p2: dir })
      if (dir === 'up') {
        k.delay += 3
        await s.say('CH4_091_UP')
      } else await s.say('CH4_091_DOWN')
      setOscarCell('5CA')
      // 二十秒斷訊
      setClock('22:01')
      audio.radioDrop()
      setDrop(true)
      await s.say('CH4_092')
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
      setCh4({ diag: dg as Ch4State['diag'], judg: { ...ch4().judg, diag: dg === 'bulkhead' } })
      if (dg === 'bulkhead') {
        setCh4({ casinoCam: true })
        await s.say('CH4_094_OK', 'CH4_094_OK_V')
      } else if (dg === 'other') {
        k.spot += 1
        k.delay += 1
        await s.say('CH4_094_MISS')
      } else showToast('等了二十秒，奧斯卡自己回線了。這二十秒他什麼都聽不到。')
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
          { id: 'alley', label: '巷子線', sub: '艾達的選擇', route: ROUTES.P3_alley },
          { id: 'casino', label: '賭場線', sub: '奧斯卡：四百個人裡沒人會盯著穿禮服的人看', route: ROUTES.P3_casino },
        ],
        4,
      )
      setCh4({ p3: p3 as 'casino' | 'alley' })
      if (p3 === 'casino') {
        setPlate('main_hall')
        await s.say('CH4_096_CASINO')
        const c = await s.ask(
          [
            { id: 'call', label: '「奧斯卡，你每次怕，就會開始評鑑。」' },
            { id: 'quiet', label: '不點破' },
          ],
          '他在評地毯。',
        )
        setCh4({ callout: c === 'call' })
        if (c === 'call') await s.say('CH4_096_CALLOUT')
        else showToast('他彎腰替一位夫人撿起籌碼，穿出右舷玻璃門。')
        setOscarCell('3X')
      } else {
        await s.say('CH4_096_ALLEY')
        setOscarCell('3CF')
      }
      // P4
      setClock('22:06')
      setPlate('il_sp4_05_gangway_guards')
      putBeliefs(beliefP4(m, ch4().casinoCam, p3 === 'alley' ? 'P3_alley' : 'P3_casino', dg === 'other'))
      await s.say('CH4_097')
      const p4 = await shipDecide(
        s,
        'P4',
        '22:06 三個出口',
        [
          { id: 'supply', label: '二層補給門', sub: '洗衣房的拉斯穆斯會開門', route: ROUTES.P4_supply },
          { id: 'gangway', label: '四層主舷梯', route: ROUTES.P4_gangway },
          { id: 'pilot', label: '六層引水梯', route: ROUTES.P4_pilot },
        ],
        10,
      )
      setCh4({ p4: p4 as Ch4State['p4'] })
      if (p4 === 'gangway') {
        k.spot += 1
        await s.say('CH4_099_GANGWAY')
        setOscarCell('4PM')
      } else {
        if (p4 === 'pilot') {
          k.spot += 1
          k.delay += 2
          showToast('引水梯下面沒有船，還撞上圍巾。奧斯卡翻過欄杆，繞回補給門。')
        }
        await s.say('CH4_099_SUPPLY')
        setOscarCell('2CM')
      }
      setPlate(null)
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
  const harborRes = useRef<((e: HarborEv) => void) | null>(null)
  const harborCams = useRef(0)
  const beforeBridge = useRef(true)
  const g0 = useRef(2.5)
  const harborBeat = useRef<'D1' | 'D2' | 'B10' | 'late'>('D1')
  const [secondAdj, setSecondAdj] = useState<'offer' | 'done' | null>(null)
  const runHarbor = (): HarborResult => harborRun(g0.current, { ...pol.current, rain_ready: ch4().rainAt !== null && ch4().rainAt !== 'late' })
  const legsUntil = (r: HarborResult, node: string) => {
    const out: [string, number][] = []
    for (const lg of r.legs) {
      out.push(lg)
      if (SEGS[lg[0]][1] === node) break
    }
    return out
  }
  const evT = (r: HarborResult, name: string) => r.events.find(([n]) => n === name)?.[1] ?? 13
  const syncHarbor = (node: string, extra: Partial<HarborView> = {}) => {
    const r = runHarbor()
    const nodeEv = node === 'X' ? 'gate' : node === 'L' ? 'board' : node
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
  const flushRain = async (s: Seq) => {
    if (rainLinePending.current) {
      rainLinePending.current = false
      await s.say('CH4_103')
    }
  }
  const harborDecide = async (s: Seq, key: string, prompt: string, options: HarborReq['options'], micro?: number) => {
    const truth = sp4().harbor.conditional[key]
    setHarborReq({ key, prompt, options, mc: !!truth })
    let picked = ''
    let timer: number | undefined
    const sec = micro ? scaled(micro) : null
    const deadline = sec !== null ? Date.now() + sec * 1000 : null
    setHarborDeadline(deadline !== null && sec !== null ? { at: deadline, total: sec * 1000 } : null)
    while (picked === '') {
      const ev = await s.until(
        new Promise<HarborEv>((res) => {
          harborRes.current = res
          if (deadline !== null) timer = window.setTimeout(() => res({ kind: 'pick', id: 'timeout' }), Math.max(0, deadline - Date.now()))
        }),
      )
      window.clearTimeout(timer)
      harborRes.current = null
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
        setHv((v) => (v ? { ...v, waiting: null, aAt: aNorth ? 'T' : key === 'D5' ? 'O' : (v.aAt ?? 'T') } : v))
        showToast(
          key === 'D1'
            ? '閘口攝影機：灰色廂型車在海關路北邊，沒熄火。'
            : key === 'D3' || key === 'D2'
              ? '港區攝影機：甲車在電車廣場北段；乙車在貨櫃場出口。'
              : key === 'D5'
                ? '鐘樓街攝影機：甲車正往鐘樓街開。'
                : '攝影機：甲車往上城的方向繞。',
        )
      }
    }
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
      await s.say('CH4_100', 'CH4_101')
      // D1
      const d1 = await harborDecide(s, 'D1', '22:13 閘門外：哪一條路？', [
        { id: 'quay', label: '碼頭便道', sub: ch4().r3 ? '「第二條。」' : '貨櫃之間的那條' },
        { id: 'customs', label: '海關路', sub: '路寬，但甲車停在北邊' },
      ])
      pol.current.d1 = d1 === 'customs' ? 'customs' : 'quay'
      setCh4({ d1: pol.current.d1 })
      if (pol.current.d1 === 'quay' && !ch4().r3) {
        setCh4({ r3: true })
        showToast('奧斯卡：「第二條。」艾達：「第二條。」')
      }
      harborBeat.current = 'D2'
      const r1 = syncHarbor(pol.current.d1 === 'quay' ? 'Y' : "Y'", { title: '貨櫃場' })
      setClock('22:17')
      if (pol.current.d1 === 'quay') await s.say('CH4_102')
      else {
        setHv((v) => (v ? { ...v, aAt: "Y'" } : v))
        showToast(`海關路跑了 ${r1.legs[0][1].toFixed(1)} 分鐘，甲車看到你們了。`)
      }
      // D2
      const d2 = await harborDecide(s, 'D2', '22:17 貨櫃場：乙車的大燈在後面。', [
        { id: 'hide', label: '熄燈，假裝家具', sub: '停兩分半鐘' },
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
      } else showToast('不停直衝：乙車貼得很近。')
      harborBeat.current = 'B10'
      syncHarbor('S', { title: '鹽倉街口' })
      setClock('22:25')
      await s.say('CH4_104')
      // R5 與 D3
      await s.say('CH4_105_R5')
      await runTask(s, taskR5())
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
      if (d3 === 'timeout') showToast('時間到：奧斯卡照自己的習慣，直接上橋。')
      setCh4({ d3: pol.current.d3, preWaits: pol.current.pre_waits ?? 0 })
      const r3 = runHarbor()
      audio.gateBell()
      await s.comic('ch4_drawbridge')
      setClock('22:29')
      if (pol.current.d3 === 'cross' && r3.bridge === 'scrape') {
        engRef.current.comicStep(1)
        await s.say('CH4_106_CROSS')
      } else if (pol.current.d3 === 'cross' && r3.bridge === 'none') showToast('柵欄還沒放下，老車搶過了橋。')
      else await s.say('CH4_106_DETOUR')
      await s.comicEnd({ autoMs: 900, fade: true })
      if (r3.B_lost) setHv((v) => (v ? { ...v, bLag: null } : v))
      syncHarbor(r3.side, { title: r3.side === 'F' ? '魚市' : '電車廣場' })
      setClock('22:31')
      // D4（同時提供雨天模型二次調整）
      await s.say('CH4_107')
      if (rainRef.current) setSecondAdj('offer')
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
      if (pol.current.d4 === 'staff' && r3.side === 'F') await s.say('CH4_107_ALLEY')
      setSecondAdj((v) => (v === 'done' ? 'done' : null))
      syncHarbor('H', { title: '舊城下' })
      // D5
      setClock('22:34')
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
      setCh4({ d5: pol.current.d5 })
      syncHarbor('O', { title: '舊城口' })
      // D6
      setClock('22:36')
      await s.say('CH4_109')
      const d6 = await harborDecide(s, 'D6', '22:36 煞車像海綿：', [
        { id: 'canal', label: '運河堤', sub: '快，但是濕石板陡坡' },
        { id: 'uphill', label: '上坡巷', sub: '繞以前是銀行的麵包店' },
      ])
      pol.current.d6 = d6 === 'canal' ? 'canal' : 'uphill'
      setCh4({ d6: pol.current.d6 })
      const fin = runHarbor()
      if (pol.current.d6 === 'canal') {
        if (fin.events.some(([n]) => n === 'skid')) await s.say('CH4_109_SKID')
        else showToast('老車在濕石板上滑了一下，停穩了。')
      } else await s.say('CH4_109_UPHILL')
      syncHarbor('L', { title: '上城纜車下站' })
      setClock('22:38')
      // 末班纜車
      await s.comic('ch4_funicular')
      await s.say('CH4_110', 'CH4_111', 'CH4_112', 'CH4_113')
      setClock('22:41')
      engRef.current.comicStep(1)
      await s.say('CH4_114')
      const ord = await s.ask(
        [
          { id: 'drink', label: '酒' },
          { id: 'shoes', label: '鞋' },
          { id: 'dryer', label: '洗衣店有烘乾機' },
        ],
        '順序妳決定：',
      )
      setCh4({ order: ord as Ch4State['order'] })
      await s.say(ord === 'drink' ? 'CH4_114_DRINK' : ord === 'shoes' ? 'CH4_114_SHOES' : 'CH4_114_DRYER')
      await s.comicEnd({ autoMs: 900, fade: true })
      await s.say('CH4_115')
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
      const noticed = ch4().shipCams.length >= 2
      if (noticed) await s.say('CH4_116_NOTICED')
      await s.say('CH4_117_R6')
      await runTask(s, taskR6(rows))
      await s.say('CH4_118_CLIFF')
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
          ? '夜車時刻條：選模型，拉收尾線'
          : '讓薩賓娜打開原始表九十秒、替夫人問問題、真博士上舷梯前撤離'
      : act === 'ship'
        ? tele
          ? '二十秒斷訊：要米洛再拉哪幾條遙測？'
          : '帶奧斯卡下船，不被四個人看見'
        : act === 'harbor'
          ? '22:41 末班纜車，車門關上之前'
          : '驗證表：中間到底有沒有人')

  const shipView: ShipView | null =
    beliefs && act === 'ship'
      ? { beliefs, oscar: oscarCell, options: shipReq?.options ?? [], hover: shipHover, combined, waiting: waiting === 'mc' ? null : waiting, camsSeen: camsUsed, guardsNoticed: camsUsed.length >= 2, title: shipTitle }
      : null

  const left =
    act === 'ship' ? (
      <div ref={monitorRef} className="relative flex min-h-0 flex-1 flex-col">
        {shipView && <ShipEscapeMap v={shipView} />}
        <AnimatePresence>
          {plate && !showR && (
            <motion.div key={plate} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute right-3 top-9 h-[24%] w-[30%] overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.6)]" data-testid="ship-plate">
              {plate === 'main_hall' ? <MainHallThumb /> : <Ch4Plate id={plate} kenBurns={0.03} className="absolute inset-0 h-full w-full" />}
            </motion.div>
          )}
        </AnimatePresence>
        {drop && <TelemetryStrip extra={tele ? teleUi : (ch4().dropExtra as Tele[])} />}
      </div>
    ) : act === 'harbor' ? (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        {hv && <HarborChaseMap v={{ ...hv, rain }} onRain={onRain} />}
      </div>
    ) : (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        <BriefingStage
          tab={btab}
          onTab={setBtab}
          slide={slide}
          footnote={footnote}
          onFootnote={
            footRes.current || (slide === 'S6' && !footnote)
              ? () => {
                  footRes.current?.()
                  footRes.current = null
                }
              : undefined
          }
          capture={capture}
          train={{ known, trend, wrap }}
          onTrend={trainEdit ? setTrend : undefined}
          onWrap={trainEdit ? setWrap : undefined}
          abstract={ch4().b0 !== null}
          wide={wideStage}
        />
      </div>
    )

  const statusNote = (
    <div className="flex shrink-0 flex-col gap-1.5">
      {act === 'briefing' && <OpponentBars S={bars.S} D={bars.D} E={bars.E} speaking={speakingSide} compact={!!compose} />}
      {act === 'briefing' && !compose && eng.line && eng.speaking && (eng.line.speaker === 'PELL' || eng.line.speaker === 'VDB') && (
        <div className="flex items-center gap-2 bg-[#111820]/85 px-2 py-1.5" style={{ boxShadow: 'inset 0 0 0 1px rgba(200,154,91,0.45)' }} data-testid="ws-guest-speaker">
          <Ch4Portrait id={eng.line.speaker === 'PELL' ? 'pell' : 'vanderbilt'} className="h-10 w-10 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="font-serif-tc text-[12px] tracking-[0.16em] text-[#E4DFD4]">{SPEAKER_ZH[eng.line.speaker]}</div>
            <div className="font-serif-tc text-[10.5px] text-[#8E9BA3]">{eng.line.speaker === 'PELL' ? '民間買家・執行長' : '北海承保人協會'}</div>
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
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1" data-testid="ch4-quick">
          <div className="font-serif-tc text-[11.5px] text-[#8E9BA3]">擷取中，可以讓奧斯卡隨口問一句：</div>
          {[
            ['gv7', 'gv7_n 是什麼？'],
            ['slow', '請慢慢捲，我年紀大了'],
            ['page', '這一頁先停一下'],
          ].map(([id, label]) => (
            <button
              key={id}
              className="btn !justify-start !px-2 !py-1 !text-[11.5px]"
              onClick={() => {
                audio.uiTick()
                setQuick(false)
                if (id === 'gv7') {
                  plan.current.gv7 = true
                  snap()
                  showToast('薩賓娜的手停了一下：「一個衍生欄位，博士。」她捲得快了一點。')
                } else showToast('奧斯卡說得很自然，薩賓娜點了點頭。')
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
          <div className="font-serif-tc text-[12.5px] text-[#E4DFD4]">預設只有音訊與訊號強度。再拉哪幾條？（最多兩條，每條八秒）</div>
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
          onEv={(e) => harborRes.current?.(e)}
        />
      )}
      {secondAdj === 'offer' && act === 'harbor' && (
        <button
          className="btn !py-1 !text-[11.5px]"
          onClick={() => {
            audio.uiTick()
            setSecondAdj('done')
            setCh4({ rainSecondAdjust: true })
            showToast('四段全比雨天模型慢，機率只有十六分之一：雨天模型偏樂觀，再往右推一點。')
          }}
          data-testid="harbor-second-adjust"
        >
          雨天模型偏樂觀
        </button>
      )}
    </>
  )

  const title = act === 'ship' ? '子午線號・船員通道與甲板' : act === 'harbor' ? '港區夜路・上城纜車線' : act === 'epilogue' ? '2304 室・驗證表' : '子午線號・七層圖書室'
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
  const portrait = (
    <div style={{ filter: drop ? 'grayscale(1) brightness(0.6)' : undefined, transition: 'filter 400ms' }} data-testid="ch4-oscar-portrait" data-drop={drop ? 1 : 0}>
      <OscarPortrait compact={compact} />
    </div>
  )

  return (
    <WorkstationShell
      title={title}
      subtitle="十一月二十一日"
      focus={focus}
      writingR={showR}
      hideCenter={!showR}
      leftLabel={act === 'ship' ? '側剖面' : act === 'harbor' ? '港區路網' : '袖扣與投影片'}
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
    ['gangway', '4 層舷梯'],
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
  onEv,
}: {
  req: HarborReq
  deadline: { at: number; total: number } | null
  camsLeft: number
  beforeBridge: boolean
  busy: boolean
  onEv: (e: HarborEv) => void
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
      {req.options.map((o) => (
        <button
          key={o.id}
          className="choice"
          disabled={busy}
          onClick={() => {
            audio.uiTick()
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

// ---------------------------------------------------------------- 斷訊遙測條
function TelemetryStrip({ extra }: { extra: Tele[] }) {
  const t = sp4().dropout.telemetry
  const X = (sec: number) => 8 + (sec / 20) * 284
  const row = (k: number, lo: number, hi: number, y0: number) =>
    t.map((r, i) => `${i ? 'L' : 'M'}${X(r[0]).toFixed(1)} ${(y0 + 22 - ((r[k] - lo) / (hi - lo)) * 22).toFixed(1)}`).join(' ')
  const lines: { key: string; zh: string; d: string }[] = [
    { key: 'audio', zh: '音訊', d: row(3, 0, 1, 0) },
    { key: 'rssi', zh: '訊號強度', d: row(1, -100, -55, 0) },
    ...(extra.includes('noise') ? [{ key: 'noise', zh: '雜訊底', d: row(2, -100, -80, 0) }] : []),
    ...(extra.includes('batt') ? [{ key: 'batt', zh: '耳機電池', d: row(4, 3.5, 3.9, 0) }] : []),
    ...(extra.includes('wifi') ? [{ key: 'wifi', zh: '米洛 Wi-Fi', d: row(5, 0, 1, 0) }] : []),
  ]
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="shrink-0 border-t border-[#24313B] bg-[#0B1117]/95 px-3 py-2" data-testid="ch4-telemetry">
      <div className="mb-1 font-serif-tc text-[11.5px] tracking-[0.2em] text-[#E7A39B]">22:01:10 斷訊・遙測</div>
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

/** P3 賭場線：沿用 CH3 大賭廳插畫（A37）；缺圖時只留暗色 */
function MainHallThumb() {
  return <MediaImage path={ASSET.illustration('il_sp3_01_main_hall')} alt="大賭廳" className="absolute inset-0 h-full w-full object-cover" fallback={<div className="absolute inset-0 bg-[#101A16]" />} />
}
