// CH3 工作站（直接掛載 WorkstationShell）：
// main＝大賭廳五號桌：選桌 → 規矩與死潮 → R1（H3）→ 暗語「七」→ H8 緊張的發牌員 → R2（H11）＋老先生 → H14 敲杯 → H20 八上面的九 → 破兩萬；
// corridor＝藍廳門口的羅許（全螢幕動態漫畫，全場無數字）；
// blue＝藍廳對潮 12 回合（喊弱邊、懷疑表、標記勝率異常）→ R3 → 立轉籌碼 → 洗手間稽核 R4、R5、R6。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { OscarPortrait, SPEAKER_ZH, SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep } from '../../components/WorkstationShell'
import { Seq, useEngine, useSequence } from '../../engine'
import type { Ch3State } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import type { RTask } from '../../rlab/tasks'
import { BlueRoomTable } from './BlueRoomTable'
import type { BlueTab, BlueView } from './BlueRoomTable'
import { BLUE_STAKES, BlueTable, KIND_ZH, MainTable, TIER_ORDER, TIER_ZH, betAmount, evs, fmtMoney, mult, probs, referenceMain, suspFlag, SUSP_FACE } from './core'
import type { Call, Card, Kind, MainHand, Tier } from './core'
import { blueDeck, ch3Env, describeCh3, mainDeck } from './data'
import { Ch3Portrait } from './Plates'
import { taskR1, taskR2, taskR3, taskR4, taskR5, taskR6 } from './tasks'
import { TidelineTable, multShort } from './TidelineTable'
import type { DocId, MainTab, TrackerView } from './TidelineTable'

export const CH3_STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '壹 登船與規則' },
  { id: 1, code: '貳', label: '貳 算牌與凱利控管' },
  { id: 2, code: '參', label: '參 敲杯與破兩萬' },
  { id: 3, code: '肆', label: '肆 藍廳對潮與稽核' },
]
type Act = 'main' | 'corridor' | 'blue'
type BetPick = { kind: Kind; tier: Tier } | 'SKIP'
interface BetReq {
  kinds: Kind[]
  skip?: boolean
  prompt: string
}
type BlueAct = Call | 'TIMEOUT' | 'FLAG' | 'NOOR' | 'VDB'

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
    if (!labRef.current.hasVar('table_audit')) labRef.current.resetEnv(ch3Env(), { describe: describeCh3 })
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
  useEffect(() => () => void (toastTimer.current && window.clearTimeout(toastTimer.current)), [])
  /** 解完 R 題、圖紙剛產出：討論圖紙的對話期間中欄維持寬敞 */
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

  // ================================================================ 主賭廳
  const T = useRef<MainTable | null>(null)
  const [tab, setTab] = useState<MainTab>('live')
  const [doc, setDoc] = useState<DocId>('doc10')
  const [mv, setMv] = useState<TrackerView | null>(null)
  const last = useRef<TrackerView['last']>(null)
  const flash = useRef<string | null>(null)
  const spot = useRef<number | null>(null)
  const montage = useRef(false)
  /** H14：攝影機被擋（hide＝被擋住的那張；ghost＝敲杯輸入的點數） */
  const over = useRef<{ ghost: number | null } | null>(null)
  const syncMain = useCallback(() => {
    const t = T.current
    if (!t) return
    const counts = [...t.counts]
    const gone = new Set(t.revealed.map(keyOf))
    let tide: Card | null = t.tide
    let ghost: number | null = null
    if (over.current) {
      counts[t.tide.r - 1] += 1
      gone.delete(keyOf(t.tide))
      tide = null
      ghost = over.current.ghost
      if (ghost) counts[ghost - 1] = Math.max(0, counts[ghost - 1] - 1)
    }
    const tr = tide?.r ?? ghost
    const live = !!tr && tr > 1 && tr < 9
    setMv({
      tide,
      counts,
      gone,
      p: live ? probs(tr!, counts) : null,
      ev: live ? evs(tr!, counts) : null,
      bank: t.bank,
      hand: t.hand + 1,
      last: last.current,
      blocked: !!over.current && !over.current.ghost,
      tapGhost: ghost,
      flash: flash.current,
      spot: spot.current,
      montage: montage.current,
    })
  }, [])

  // 下注面板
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

  const syncBank = () => {
    const t = T.current!
    setCh3({ mainHands: [...t.hands], bank: t.bank })
  }
  /** 開一手：潮定 → 翻牌 → 結算 → 死潮重翻 */
  const reveal = async (s: Seq, kind: Kind, amt: number, fast = false): Promise<MainHand> => {
    const t = T.current!
    await s.wait(fast ? 260 : 520)
    const prevTide = t.tide.r
    const h = t.play(kind, amt)
    audio.chipClink()
    const card = t.tide
    const outcome: 'UP' | 'DOWN' | 'TIE' = card.r > prevTide ? 'UP' : card.r < prevTide ? 'DOWN' : 'TIE'
    last.current = { prevTide, card, kind, amt, net: h.net, outcome }
    flash.current = keyOf(card)
    setClock(h.clock)
    syncMain()
    syncBank()
    await s.wait(fast ? 520 : 900)
    flash.current = null
    for (const d of t.redrawDead()) {
      flash.current = keyOf(d.next)
      syncMain()
      await s.wait(fast ? 320 : 520)
    }
    flash.current = null
    syncMain()
    return h
  }
  const routine = async (s: Seq) => {
    const t = T.current!
    const r = t.routine()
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
  const playHand = async (s: Seq, req: BetReq): Promise<{ h: MainHand; pick: BetPick }> => {
    const t = T.current!
    const pick = await askBet(s, req)
    const p = pick === 'SKIP' ? { kind: 'DOWN' as Kind, amt: 100 } : { kind: pick.kind, amt: betAmount(pick.tier, t.bank).amt }
    const h = await reveal(s, p.kind, p.amt)
    return { h, pick }
  }
  const FREE: BetReq = { kinds: ['UP', 'DOWN', 'TIE'], prompt: '這一手押什麼？' }

  useSequence(
    async (s) => {
      if (act !== 'main') return
      const t = new MainTable(mainDeck())
      T.current = t
      last.current = null
      over.current = null
      setCh3({ mainHands: [], bank: t.bank, reached: false })
      syncMain()
      audio.setRain('off')
      await s.wait(600)
      await s.say('CH3_005', 'CH3_006', 'CH3_007', 'CH3_008', 'CH3_009', 'CH3_010', 'CH3_011', 'CH3_012', 'CH3_013')
      const table = (await s.ask(
        [
          { id: 'A', label: '五號桌：剛洗好的牌，見習發牌員' },
          { id: 'B', label: '一號桌：已經發了二十七張，剩最後三手' },
          { id: 'C', label: '三號桌：綠圍巾那位' },
        ],
        '選哪一桌？',
      )) as 'A' | 'B' | 'C'
      setCh3({ table })
      if (table === 'B') await s.say('CH3_014B', 'CH3_015B', 'CH3_016B')
      else await s.say(`CH3_014${table}`)
      setTab('grid')
      await s.say('CH3_017', 'CH3_018', 'CH3_019', 'CH3_020', 'CH3_021')
      await askMainBrief(s)
      // 示範牌 M0：H1–H2（奧斯卡自付座位費，放慢讓玩家親眼看懂兩手開牌結算）
      montage.current = true
      syncMain()
      while (!t.done && t.hand + 1 < 3) {
        const r = t.routine()
        await reveal(s, r.kind, r.amt, false)
        await s.wait(550)
      }
      montage.current = false
      syncMain()
      await s.say('CH3_022', 'CH3_023', 'CH3_024')
      // ---- R1（H3）
      setStep(1)
      const q3 = t.quote()
      await runTask(s, taskR1(q3.counts, q3.tide))
      await s.say('CH3_025', 'CH3_026')
      setHold(false)
      const r3 = await playHand(s, { kinds: ['UP'], prompt: 'H3 潮 7（剛算出押漲 +8.1／百）：押多少？' })
      if (!r3.h.win) {
        const big = r3.pick !== 'SKIP' && (r3.pick.tier === 'mid' || r3.pick.tier === 'big')
        await s.say(big ? 'CH3_027B' : 'CH3_027', 'CH3_028')
      }
      await s.say('CH3_029', 'CH3_030', 'CH3_031', 'CH3_032', 'CH3_033', 'CH3_034')
      if (!t.done) await playHand(s, { kinds: ['UP'], prompt: 'H4 潮 3，押漲：押多少？' })
      // 蒙太奇 M1：H5–H7（H6 見習生多推一枚）
      await s.say('CH3_035')
      await montageTo(s, 7)
      await s.say('CH3_036', 'CH3_037', 'CH3_038')
      await montageTo(s, 8)
      // ---- H8 緊張的發牌員
      if (!t.done) {
        await s.say('CH3_039', 'CH3_040')
        setCardHi('nervous')
        await s.say('CH3_041')
        const c8 = (await s.ask(
          [
            { id: 'A', label: '講機率：「牌不知道她緊張。」押漲 800' },
            { id: 'B', label: '放行，但限注：押退 300' },
            { id: 'C', label: '交給他：押退 1,000' },
          ],
          '奧斯卡想押退',
        )) as 'A' | 'B' | 'C'
        setCh3({ h8: c8 })
        if (c8 === 'A') {
          await s.say('CH3_042A')
          await reveal(s, 'UP', 800)
          await s.say('CH3_043A', 'CH3_044A')
        } else {
          await reveal(s, 'DOWN', c8 === 'B' ? 300 : 1000)
          await s.say(`CH3_042${c8}`, 'CH3_044BC')
        }
        setCardHi(null)
      }
      await montageTo(s, 11)
      // ---- R2（H11）＋韋斯特霍姆先生
      if (!t.done) {
        await s.say('CH3_045', 'CH3_046')
        const q11 = t.quote()
        await runTask(s, taskR2(q11.counts, q11.tide, q11.rec.fs.UP))
        setHold(false)
        const r11 = await playHand(s, { ...FREE, prompt: 'H11 潮 6（參考凱利比例）：押什麼、押多少？' })
        if (r11.h.kind === 'UP' && r11.h.win) await s.say('CH3_047')
        const om = (await s.ask(
          [
            { id: 'A', label: '讓他跟' },
            { id: 'B', label: '請他自己下' },
            { id: 'C', label: '問他筆記本記了什麼' },
          ],
          '韋斯特霍姆先生要跟注',
        )) as 'A' | 'B' | 'C'
        setCh3({ oldman: om })
        await s.say(`CH3_048${om}`)
      }
      await montageTo(s, 13)
      if (!t.done) {
        const r13 = await playHand(s, { ...FREE, prompt: 'H13：押什麼、押多少？' })
        if (r13.h.kind === 'UP' && r13.h.win) await s.say('CH3_049')
      }
      // ---- H14 敲杯
      let tapWrong = false
      if (!t.done && t.hand + 1 === 14) {
        setStep(2)
        setTab('grid')
        const pick = await askBet(s, { ...FREE, prompt: 'H14：押什麼、押多少？' })
        over.current = { ghost: null }
        const p = pick === 'SKIP' ? { kind: 'DOWN' as Kind, amt: 100 } : { kind: pick.kind, amt: betAmount(pick.tier, t.bank).amt }
        await reveal(s, p.kind, p.amt)
        setTab('live')
        await s.say('CH3_050', 'CH3_050B')
        setTab('grid')
        setTap('listen')
        setRipple((n) => n + 1)
        audio.glassTap(2)
        const v = await s.until(new Promise<number>((res) => (tapRes.current = res)))
        setTap(null)
        setCh3({ tap: v })
        if (v === 2) {
          over.current = null
          syncMain()
          await s.say('CH3_050C_OK')
        } else {
          over.current = { ghost: v }
          tapWrong = true
          syncMain()
        }
      }
      if (!t.done && t.hand + 1 === 15) {
        const pick = await askBet(s, { ...FREE, prompt: 'H15：押什麼、押多少？' })
        if (tapWrong) {
          await s.say('CH3_050C_ERR')
          over.current = null
          syncMain()
          showToast('攝影機拍到了：剛才那張是錨 2，格子已更正')
          await s.wait(500)
        }
        const p = pick === 'SKIP' ? { kind: 'DOWN' as Kind, amt: 100 } : { kind: pick.kind, amt: betAmount(pick.tier, t.bank).amt }
        await reveal(s, p.kind, p.amt)
      }
      over.current = null
      await montageTo(s, 18)
      if (!t.done && t.hand + 1 === 18) await playHand(s, { ...FREE, prompt: 'H18：押什麼、押多少？' })
      await montageTo(s, 20)
      // ---- H20 八上面的九
      if (!t.done && t.hand + 1 === 20) {
        spot.current = 9
        syncMain()
        await s.say('CH3_051', 'CH3_051B')
        const pick = await askBet(s, { kinds: ['UP'], skip: true, prompt: 'H20 潮 8：在八上面押漲？' })
        let kind: Kind = 'DOWN'
        let amt = 100
        let h20: Ch3State['h20'] = 'SKIP'
        if (pick !== 'SKIP') {
          const per = (await s.ask(
            [
              { id: 'A', label: '「九還有四張。」' },
              { id: 'B', label: '「三，賠七。」' },
              { id: 'C', label: '「方向是漲，大小你決定。」' },
            ],
            '給奧斯卡一個點頭的理由',
          )) as 'A' | 'B' | 'C'
          h20 = per
          kind = 'UP'
          amt = per === 'C' ? 500 : betAmount(pick.tier, t.bank).amt
        }
        setCh3({ h20 })
        await s.comic('ch3_eight_nine')
        await s.wait(500)
        engRef.current.comicStep(1)
        const h = await reveal(s, kind, amt)
        spot.current = null
        syncMain()
        if (h20 === 'SKIP') await s.say('CH3_051D')
        else if (h.win) await s.say('CH3_051C')
        await s.comicEnd({ autoMs: 900, fade: true })
      }
      // ---- H21 起：直到破兩萬、輸光或第 24 手
      while (!t.done) {
        const q = t.quote()
        if (q.playable) await playHand(s, { ...FREE, prompt: `H${q.hand}：押什麼、押多少？` })
        else {
          montage.current = true
          await routine(s)
          montage.current = false
          syncMain()
        }
      }
      const reached = t.bank >= 20000
      setCh3({ reached, mainHands: [...t.hands], bank: t.bank })
      setClock('22:40')
      if (reached) await s.say('CH3_051E')
      else await s.say('CH3_051F', 'CH3_051G')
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
      setCh3({ roche: c })
      await s.say(`CH3_054${c}`)
      await s.comicEnd({ autoMs: 700, fade: true })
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
  const [invite, setInvite] = useState(false)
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
      flagged: c.flagged,
      canAct: false,
      askedNoor: c.askNoor,
      askedVdb: c.askVdb,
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
      // 進藍廳：收掉主賭廳 R2 的任務說明、終端畫面與圖紙
      labRef.current.clearStage()
      const b = new BlueTable(blueDeck())
      B.current = b
      setCh3({ blueRounds: [], blueNet: 0, susp: 0 })
      syncBlue()
      audio.setRain('off')
      await s.wait(600)
      const c0 = ch3()
      await s.say(c0.reached ? 'CH3_055' : 'CH3_055B')
      if (c0.tie === 'NAVY') await s.say('CH3_056B', 'CH3_056B2')
      else await s.say('CH3_056A')
      await s.say('CH3_057', 'CH3_058', 'CH3_059')
      await askBlueBrief(s)
      const said = new Set<string>()
      for (let r = 1; r <= 12; r++) {
        for (const d of b.redrawDead()) {
          bflash.current = keyOf(d.next)
          syncBlue()
          await s.wait(420)
        }
        bflash.current = null
        setClock(b.rounds.length ? b.rounds[b.rounds.length - 1].clock : '22:52')
        syncBlue()
        if (r === 5) await s.say('CH3_063')
        // 等喊注（期間可標記、可問奧斯卡）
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
          if (a === 'FLAG') {
            const lastR = b.rounds[b.rounds.length - 1]
            setCh3({ flagged: true, flagTail: lastR?.tail ?? 1, flagRound: lastR?.round ?? 0 })
            syncBlue()
            await s.say('CH3_069B', 'CH3_069C')
            continue
          }
          if (a === 'NOOR') {
            setCh3({ askNoor: true })
            syncBlue()
            await s.say('CH3_066')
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
        await s.wait(700)
        bflash.current = null
        syncBlue()
        // 回合後台詞
        if (r === 1) await s.say(rd.win ? 'CH3_060' : 'CH3_060B')
        if (r >= 2 && !rd.win && rd.intent === 'LOSE' && !said.has('061')) {
          said.add('061')
          await s.say('CH3_061', 'CH3_061B')
        }
        if (!timeout && rd.pCall < 0.2 && !said.has('062')) {
          said.add('062')
          await s.say('CH3_062')
        }
        const prev = b.rounds[b.rounds.length - 2]
        if (r >= 5 && rd.win && rd.intent === 'LOSE' && prev?.win && !said.has('065')) {
          said.add('065')
          await s.say('CH3_065', 'CH3_065B', 'CH3_065C')
        }
        if (r === 9 && rd.win && suspFlag(b.susp) >= 2) await s.say('CH3_072')
        if (r >= 9 && !rd.win && !said.has('073')) {
          said.add('073')
          await s.say('CH3_073')
        }
        if (r === 8) {
          await s.say('CH3_067', 'CH3_068', 'CH3_069')
          await runTask(s, taskR3([...b.rounds]))
          setHold(false)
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
      }
      const net = b.cum
      setCh3({ blueRounds: [...b.rounds], blueNet: net, susp: b.susp })
      await s.say(net > 0 ? 'CH3_074' : 'CH3_074B', `CH3_074_S${suspFlag(b.susp)}`)
      // ---- 洗手間稽核
      setClock('00:20')
      await s.say(net > 0 ? 'CH3_075' : net === 0 ? 'CH3_075B' : 'CH3_075C', 'CH3_076', 'CH3_077')
      const c7 = (await s.ask(
        [
          { id: 'A', label: '「先報你的七，我來換算。」' },
          { id: 'B', label: '「兩個都說。」' },
          { id: 'C', label: '「你的七和我的七，差多少？」' },
        ],
        '我的七，還是妳的七？',
      )) as 'A' | 'B' | 'C'
      setCh3({ r2: c7 })
      await s.say(`CH3_078${c7}`)
      setClock('00:30')
      setInvite(true)
      await s.say('CH3_079')
      if (!ch3().flagged) {
        const f = await s.ask(
          [
            { id: 'Y', label: '標記：勝率異常' },
            { id: 'N', label: '不標記，就當他今晚手氣好' },
          ],
          '十二回合結束。手牌紀錄上要不要標記？',
        )
        if (f === 'Y') {
          const lastR = b.rounds[b.rounds.length - 1]
          setCh3({ flagged: true, flagTail: lastR.tail, flagRound: 12 })
          syncBlue()
        }
      }
      setInvite(false)
      await s.say('CH3_080')
      const mainHands = ch3().mainHands.length ? ch3().mainHands : referenceMain(mainDeck()).hands
      await runTask(s, taskR4([...b.rounds], mainHands))
      await s.say('CH3_081', 'CH3_082')
      setHold(false)
      await runTask(s, taskR5())
      await s.say('CH3_083', 'CH3_084', 'CH3_085')
      setHold(false)
      await runTask(s, taskR6([...b.rounds]))
      await s.say('CH3_086', 'CH3_087')
      setCh3({ rFails: labRef.current.fails })
      go('CH3_HUB_EPILOGUE')
    },
    [act],
  )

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
          ? '喊弱邊，但別低得離譜'
          : invite
            ? '船長晚宴邀請卡'
            : '藍廳對潮：讓夫人贏，而且不能被看穿')

  const tableName = eng.gs.ch3.table === 'B' ? '一號桌' : '五號桌'
  const wideStage = !showR
  const left =
    act === 'blue' ? (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        {bv && (
          <BlueRoomTable
            tab={btab}
            onTab={setBtab}
            v={{ ...bv, canAct: bv.canAct && calling }}
            wide={wideStage}
            hoverCall={calling ? hover : null}
            briefOpen={blueBrief}
            onBriefDone={() => {
              audio.uiTick()
              blueBriefRes.current?.()
              blueBriefRes.current = null
            }}
            onFlag={() => sendBlue('FLAG')}
            onAsk={(w) => sendBlue(w === 'noor' ? 'NOOR' : 'VDB')}
          />
        )}
      </div>
    ) : (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        {mv ? (
          <TidelineTable
            tab={act === 'corridor' ? 'live' : tab}
            onTab={setTab}
            v={mv}
            doc={doc}
            onDoc={setDoc}
            calc={!lab.task}
            wide={wideStage && act !== 'corridor'}
            hoverKind={bet ? hoverKind : null}
            tableName={tableName}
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
            v={{ tide: null, counts: [4, 4, 4, 4, 4, 4, 4, 4, 4], gone: new Set(), p: null, ev: null, bank: ch3().bank, hand: 24, last: null, blocked: false, tapGhost: null, flash: null, spot: null, montage: false }}
          />
        )}
      </div>
    )

  const sideSpeaker = speaking && line && (line.speaker === 'VDB' || line.speaker === 'ROCHE' || line.speaker === 'NOOR') ? line.speaker : null
  const statusNote = (
    <div className="flex shrink-0 flex-col gap-1.5">
      {act === 'blue' && bv && <SuspicionMeter susp={ch3().susp} hover={hover && B.current && calling ? (hover === 'UP' ? B.current.sides().up.inc : B.current.sides().dn.inc) : null} />}
      <AnimatePresence mode="wait">
        {sideSpeaker && act !== 'blue' ? (
          <motion.div key={sideSpeaker} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 bg-[#111820]/85 px-2 py-1.5" data-testid="ws-side-speaker">
            <Ch3Portrait id={sideSpeaker === 'VDB' ? 'vanderbilt' : sideSpeaker === 'ROCHE' ? 'roche' : 'noor'} className="h-9 w-9 shrink-0" />
            <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">{SPEAKER_ZH[line!.speaker]}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {cardHi && <MiniPartnerCard hi={cardHi} v={ch3().partner} />}
    </div>
  )

  const rightActions = (
    <>
      {bet && T.current && (
        <BetPanel
          req={bet}
          bank={T.current.bank}
          tide={mv?.tide?.r ?? mv?.tapGhost ?? T.current.tide.r}
          onHover={setHoverKind}
          onPick={(p) => betRes.current?.(p)}
        />
      )}
      {tap === 'listen' && (
        <TapPad
          ripple={ripple}
          onReplay={() => {
            setRipple((n) => n + 1)
            audio.glassTap(2)
          }}
          onPick={(v) => {
            if (v === 1 || v === 9) return showToast(`${v} 是死潮：發牌員會當場重翻，桌上不會停在那張。`)
            if (v === 8) return showToast('8 是平潮：發牌員會喊出來，耳機裡聽得到。')
            audio.uiTick()
            tapRes.current?.(v)
            tapRes.current = null
          }}
        />
      )}
      {calling && B.current && <CallPanel b={B.current} deadline={deadline} onHover={setHover} onCall={(c) => sendBlue(c)} />}
      {invite && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="paper-sheet px-3 py-2.5 text-[#262E36] shadow-[0_10px_22px_rgba(0,0,0,0.55)]" style={{ background: '#E8E0CF' }} data-testid="doc13-invite">
          <div className="flex items-baseline justify-between">
            <span className="font-serif-tc text-[13px] font-bold tracking-[0.24em]">船長晚宴</span>
            <span className="font-mono text-[10.5px] text-[#7A2926]">DOC-13</span>
          </div>
          <div className="mt-1 font-serif-tc text-[12px] leading-snug">敬請林德先生光臨。星期日晚上九點，子午線號船長餐廳。</div>
          <div className="mt-1 text-right font-serif-tc text-[11px] italic text-[#5B473C]">船東 卡西米爾・羅許 敬邀</div>
        </motion.div>
      )}
    </>
  )

  const title = act === 'blue' ? '子午線號・藍廳對潮' : act === 'corridor' ? '子午線號・藍廳門口' : `子午線號・大賭廳${tableName}`
  const clockNode =
    act === 'main' ? (
      <SceneClock label={clock} sub="目標 20,000" progress={progress(clock, '21:10', '22:40')} />
    ) : (
      <SceneClock label={clock} sub={act === 'corridor' ? '藍廳' : '00:30 收桌'} progress={progress(clock, '22:45', '00:30')} />
    )

  return (
    <WorkstationShell
      title={title}
      subtitle="十一月二十日"
      focus={focus}
      writingR={showR}
      hideCenter={!showR}
      leftLabel={act === 'blue' ? '藍廳桌面' : '潮線追蹤器'}
      left={left}
      goal={goal}
      clock={clockNode}
      portraitCompact={compact}
      portrait={<OscarPortrait compact={compact} />}
      statusNote={statusNote}
      toast={toast}
      rightActions={rightActions}
      dossierSteps={choosing || acting ? undefined : CH3_STEPS}
      dossierIndex={step}
      dossierCompact={compact}
      subtitleIdleText={goal}
    />
  )
}

// ---------------------------------------------------------------- 下注面板
function BetPanel({
  req,
  bank,
  tide,
  onHover,
  onPick,
}: {
  req: BetReq
  bank: number
  tide?: number | null
  onHover: (k: Kind | null) => void
  onPick: (p: BetPick) => void
}) {
  const [kind, setKind] = useState<Kind | null>(req.kinds.length === 1 ? req.kinds[0] : null)
  const [tier, setTier] = useState<Tier | null>(null)
  const validTide = !!tide && tide > 1 && tide < 9
  const amt = tier ? betAmount(tier, bank).amt : 0
  const winAmt = kind && tier && validTide ? (kind === 'TIE' ? amt * 10 : Math.floor((amt * mult(kind, tide!)) / 10) * 10) : 0
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5 bg-[#0F171E]/90 px-2.5 py-2" data-testid="bet-panel">
      <div className="font-serif-tc text-[12px] tracking-[0.12em] text-[#C8A679]">{req.prompt}</div>
      <div className="flex gap-1">
        {req.kinds.map((k) => (
          <button
            key={k}
            className={`btn flex flex-1 flex-col items-center !px-1 !py-1 leading-tight ${kind === k ? 'btn-on' : ''}`}
            disabled={req.kinds.length === 1}
            onMouseEnter={() => onHover(k)}
            onMouseLeave={() => onHover(kind)}
            onFocus={() => onHover(k)}
            onClick={() => {
              setKind(k)
              onHover(k)
            }}
            data-bet-kind={k}
          >
            <span className="text-[12.5px]">押{KIND_ZH[k]}</span>
            {validTide && <span className="font-mono text-[10.5px] text-[#C8A679]">{multShort(k, tide!)}</span>}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1">
        {TIER_ORDER.map((t) => {
          const a = betAmount(t, bank).amt
          return (
            <button key={t} className={`btn !px-1 !py-1 !text-[12px] ${tier === t ? 'btn-on' : ''}`} onClick={() => setTier(t)} data-bet-tier={t}>
              {TIER_ZH[t]} <span className="font-mono tabular">{fmtMoney(a)}</span>
            </button>
          )
        })}
      </div>
      {kind && tier && validTide && (
        <div className="flex items-center justify-between bg-[#0B1218] px-2.5 py-1 font-mono text-[11.5px] tabular" data-testid="bet-payoff-preview">
          <span className="text-[#9fc3a9]">中 +{fmtMoney(winAmt)}</span>
          <span className="text-[#E7A39B]">沒中 -{fmtMoney(amt)}</span>
        </div>
      )}
      <button
        className="choice choice-accent !py-1.5 text-center"
        disabled={!kind || !tier}
        onClick={() => {
          audio.uiTick()
          if (kind && tier) onPick({ kind, tier })
        }}
        data-testid="bet-confirm"
      >
        {kind && tier ? `押${KIND_ZH[kind]} ${fmtMoney(amt)}，潮定` : '選方向與注碼'}
      </button>
      {req.skip && (
        <button className="btn btn-ghost !py-1 !text-[12px]" onClick={() => onPick('SKIP')} data-testid="bet-skip">
          不押漲：最低注押退 100
        </button>
      )}
    </motion.div>
  )
}

// ---------------------------------------------------------------- 敲杯
function TapPad({ ripple, onReplay, onPick }: { ripple: number; onReplay: () => void; onPick: (v: number) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative flex flex-col gap-1.5 overflow-hidden bg-[#0F171E]/90 px-2.5 py-2" data-testid="tap-pad">
      <div className="relative flex h-[46px] items-center justify-center">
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
        <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">戒指敲杯</span>
      </div>
      <div className="font-serif-tc text-[12px] text-[#C8A679]">剛才那張是幾？</div>
      <div className="grid grid-cols-9 gap-1">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} className="btn !px-0 !py-1 font-mono !text-[13px]" onClick={() => onPick(i + 1)} data-tap={i + 1}>
            {i + 1}
          </button>
        ))}
      </div>
      <button className="btn btn-ghost !py-0.5 !text-[11.5px]" onClick={onReplay} data-testid="tap-replay">
        重播敲杯聲
      </button>
    </motion.div>
  )
}

// ---------------------------------------------------------------- 藍廳喊注
function CallPanel({ b, deadline, onHover, onCall }: { b: BlueTable; deadline: { at: number; total: number } | null; onHover: (c: Call | null) => void; onCall: (c: Call) => void }) {
  const sd = b.sides()
  const even = sd.up.w === sd.dn.w
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1.5" data-testid="call-panel">
      {deadline && <Countdown deadline={deadline} />}
      {(['UP', 'DOWN'] as Call[]).map((c) => {
        const side = c === 'UP' ? sd.up : sd.dn
        const tag = even ? '〔同率〕' : sd.weak === c ? '〔想輸〕' : '〔掩護〕'
        return (
          <button
            key={c}
            className={`choice ${!even && sd.weak === c ? 'choice-accent' : ''}`}
            onMouseEnter={() => onHover(c)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(c)}
            onBlur={() => onHover(null)}
            onClick={() => onCall(c)}
            data-call={c}
          >
            <div className="flex items-baseline justify-between gap-1 whitespace-nowrap">
              <span>
                喊{KIND_ZH[c]} <span className="text-[11px] text-[#C8A679]">{tag}</span>
              </span>
              <span className="font-mono text-[11.5px] tabular text-[#D6CEBE]">
                {side.w}/{sd.n}・{(side.p * 100).toFixed(1)}%
              </span>
            </div>
          </button>
        )
      })}
    </motion.div>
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
      <span className="font-mono text-[11px] tabular text-[#8E9BA3]">{Math.ceil(left / 1000)}</span>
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

