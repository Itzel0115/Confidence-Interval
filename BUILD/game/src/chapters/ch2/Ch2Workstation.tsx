// CH2 工作站（直接掛載 WorkstationShell）：
// kestrel＝第二幕 R1 入境底數 → R2 紅隼基率（放反＝電話簿）→ 給處長一句話 → R3 長期平均 95% t 區間＋三滑桿 → 醫院內線；
// calib＝第四幕 R4 命中率 5:1 → 「直接值 5 倍嗎？」→ 核對頁 → R5 真實倍率 → R6 95% 區間森林圖＋搭檔判讀卡
//   → 回電決定（CH2_069 之後：刻度、擴音電話或接送單；callback33.ts）→ SC2-07 二十面骰 → SC2-08 領帶。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { OscarPortrait, SPEAKER_ZH, SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep } from '../../components/WorkstationShell'
import { Seq, useEngine, useSequence } from '../../engine'
import type { Ch2State } from '../../engine'
import type { GridData } from '../../rlab/PlotPane'
import { useRLab } from '../../rlab/RLab'
import type { RTask } from '../../rlab/tasks'
import { solution } from '../../rlab/tasks'
import { ch2Env, describeCh2, sp2 } from './data'
import type { ReadType } from './data'
import { CLAIM, KestrelGrid } from './KestrelGrid'
import type { GridParams, GridStage } from './KestrelGrid'
import { BlueNotebook, PartnerCard } from './Notebook'
import type { NotebookPage } from './Notebook'
import { SidePortrait } from './Plates'
import { taskR4, taskR5, taskR6 } from './tasks'
import { Files31 } from './Files31'
import { did32, foldSeen32 } from './n32'
import { clearCh2Checkpoint, saveCh2Checkpoint } from './start'
import { AMBRA_LINES, ambraIndex, gridCaption, initialAmbra, priorLine } from './ambra33'
import type { AmbraChoice, AmbraState, Prior } from './ambra33'
import { CallbackTray, CardTonight } from './Callback33'
import { CALIB_ASK, CALIB_FIVE, CALIB_LINES as CL, TIE_OPTIONS } from './calib33'
import type { TrayStage } from './Callback33'

export const CH2_STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '壹 核對每週旅客數' },
  { id: 1, code: '貳', label: '貳 十四份檔案' },
  { id: 2, code: '參', label: '參 藍色筆記本分組' },
  { id: 3, code: '肆', label: '肆 校準判讀卡與登船' },
]
type CastId = 'rainer' | 'milo' | 'teodor_phone' | 'fink'
const PORTRAIT_OF: Partial<Record<string, CastId>> = { RAINER: 'rainer', MILO: 'milo', TEODOR: 'teodor_phone', FINK: 'fink' }
const CAST_PLACE: Record<CastId, string> = { rainer: '2304 室・簡報桌', milo: '2304 室・技術台', teodor_phone: '市立醫院・聽筒', fink: '走廊' }

/** 時計進度條：19:00 → 21:10 登船 */
const clockProgress = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h * 60 + m - 19 * 60) / (21 * 60 + 10 - 19 * 60)
}

/** CH2 工作站：kestrel＝3.1《十四份檔案》（Kestrel31）；calib＝第四幕（原樣保留） */
export function Ch2Workstation({ act }: { act: 'kestrel' | 'calib' }) {
  return act === 'kestrel' ? <Files31 /> : <CalibWorkstation act="calib" />
}

function CalibWorkstation({ act }: { act: 'kestrel' | 'calib' }) {
  const eng = useEngine()
  const lab = useRLab()
  const labRef = useRef(lab)
  labRef.current = lab
  const engRef = useRef(eng)
  engRef.current = eng
  const { patch, go } = eng
  const setCh2 = useCallback((p: Partial<Ch2State>) => patch((g) => ({ ch2: { ...g.ch2, ...p } })), [patch])

  // 換章防呆（QA 直跳）：R 環境必須是 CH2 的；第四幕進場先清掉第三幕殘留的終端畫面、圖紙與任務說明
  // （宣告在演出序列之前，effect 先執行）
  useEffect(() => {
    if (!labRef.current.hasVar('oscar_log')) labRef.current.resetEnv(ch2Env(), { describe: describeCh2 })
    else if (act === 'calib') labRef.current.clearStage()
  }, [act])

  const [clock, setClock] = useState(act === 'kestrel' ? '19:20' : '20:20')
  const [step, setStep] = useState(act === 'kestrel' ? 0 : 2)
  const [toast] = useState<string | null>(null)
  // 第二幕（3.1 起由 Files31 接手；這裡只剩第四幕會用到的版面狀態）
  const [gridStage] = useState<GridStage>(0)
  const [trap] = useState(false)
  const [sliders] = useState(false)
  const [params, setParams] = useState<GridParams>(CLAIM)
  const paramsRef = useRef(params)
  paramsRef.current = params
  const triedRef = useRef<GridParams | null>(null)
  const finishRef = useRef<(() => void) | null>(null)
  const [canFinish] = useState(false)
  const [ringing] = useState(false)
  const answerRef = useRef<(() => void) | null>(null)
  const [gridData, setGridData] = useState<GridData | null>(null)
  // 第四幕
  const [nbPage, setNbPage] = useState<NotebookPage>('log')
  const [nbGroup, setNbGroup] = useState<ReadType | 'all'>('all')
  // 3.2 在藍本裡已攤開過第 3 頁：一開始就能翻，不再閃、不再播 CH2_058
  const n32 = eng.gs.ch2.n32
  const folded32 = !!n32 && foldSeen32(n32)
  const [checkOpen, setCheckOpen] = useState(folded32)
  const [flash, setFlash] = useState(false)
  const [card, setCard] = useState<'none' | 'shown' | 'locked'>('none')
  const [callLive, setCallLive] = useState(act === 'calib')
  const [mission, setMission] = useState<'none' | 'open' | 'acked' | 'folded'>('none')
  /** 解完 R 題、圖紙剛產出：緊接討論該圖紙的對話期間中欄維持寬敞（48fr），直到劇情要玩家操作左欄才放手 */
  const [hold, setHold] = useState(false)
  const missionAck = useRef<(() => void) | null>(null)
  // 回電決定：刻度（判讀卡下方）、卡上的鉛筆數字、中欄的擴音電話與接送單
  const [ticks, setTicks] = useState(false)
  const [cbPrior, setCbPrior] = useState<Prior | null>(null)
  const [tray, setTray] = useState<TrayStage | null>(null)
  const [slipPencil, setSlipPencil] = useState(false)
  /** 下半頁是當場翻出來的（讀檔回來就直接攤開，不再翻一次） */
  const [unfold, setUnfold] = useState(false)
  const priorRes = useRef<((p: Prior) => void) | null>(null)
  const choiceRes = useRef<((c: AmbraChoice) => void) | null>(null)

  // 左監視器＝全螢幕動態漫畫展開起點
  const monitorRef = useCallback(
    (el: HTMLDivElement | null) => {
      if (el) eng.monitorRef.current = el
    },
    [eng.monitorRef],
  )
  useEffect(() => () => void (eng.monitorRef.current = null), [eng.monitorRef])

  const runTask = async (s: Seq, t: RTask) => {
    await s.until(labRef.current.request(t))
    setHold(true)
  }
  const onParams = useCallback((p: GridParams) => {
    setParams(p)
    if (p.ours !== CLAIM.ours || p.sens !== CLAIM.sens || p.fpr !== CLAIM.fpr) triedRef.current = p
  }, [])

  // 第二幕（舊 R1～R3、CH2_021～040、三條滑桿）已由 3.1《十四份檔案》取代：見 Kestrel31.tsx

  // ---------------------------------------------------------------- 回電決定（CH2_069 之後、CH2_070 之前）
  /** 3.2 已交棒（n32 停在 handoff、沒有待播字幕）才存：QA 直跳或沒有 3.2 存檔時不寫，免得蓋掉別段的存檔 */
  const saveAmbra = (p: Partial<AmbraState>): AmbraState => {
    const g = engRef.current.gsRef.current.ch2
    const next: AmbraState = { ...(g.ambra ?? initialAmbra(labRef.current.fails, labRef.current.log)), ...p }
    const ch2 = { ...g, ambra: next }
    setCh2({ ambra: next })
    if (g.n32?.at === 'handoff' && !g.n32.pending.length) saveCh2Checkpoint('CH2_HUB_NOTEBOOK', ch2)
    return next
  }
  /** 中欄格點圖：玩家選了事前之後改用他選的數字（還沒選照舊用事前三成） */
  const gridFor = (prior: Prior | null): GridData => {
    const g = gridCaption(prior, sp2().calibration[0])
    return { probs: [g.p, 1 - g.p], labels: ['真的在說謊', '其實沒有'], colors: ['#6B2F2C', '#8A9095'], seed: 20261120, caption: g.caption }
  }
  /** 讀檔直接回回電決定：R4～R6 已做完，判讀卡蓋好章、核對頁攤開、醫院那頭已掛斷 */
  const restoreCard = () => {
    setCheckOpen(true)
    setStep(3)
    setGridData(gridFor(engRef.current.gsRef.current.ch2.ambra?.prior ?? null))
    // R6 的森林圖也補回中欄：R4～R6 的標準解靜默重跑一次（不寫進匯出腳本，紀錄由 ambra.log 接回）
    for (const t of [taskR4(), taskR5(), taskR6()]) {
      const after = typeof t.after === 'string' ? t.after : ''
      labRef.current.exec([t.setup, solution(t), after].filter(Boolean).join('\n'), t.logTitle ?? t.id, { record: false, quiet: true })
    }
    labRef.current.setOutTab('plot')
    setCard('locked')
    setNbPage('card')
    setHold(false)
    setCallLive(false)
    setCh2({ partnerCard: { lying: 4.0, nervous: 1.5, gut: 1.0 } })
  }
  const callback = async (s: Seq) => {
    let a = engRef.current.gsRef.current.ch2.ambra ?? saveAmbra({})
    if (a.prior) setCbPrior(a.prior)
    if (ambraIndex(a.at) >= ambraIndex('offer')) setTray(a.choice ?? 'offer')
    if (a.at === 'done') {
      setSlipPencil(a.choice === 'call')
      return
    }
    // 1、2：米洛問、艾達想；刻度出現在判讀卡下方
    if (a.at === 'intro') {
      setNbPage('card')
      await s.say(...AMBRA_LINES.intro)
      // C002b 播完：判讀卡的下半頁往下翻出來
      setUnfold(true)
      setTicks(true)
      const p = await s.until(new Promise<Prior>((res) => (priorRes.current = res)))
      priorRes.current = null
      setTicks(false)
      setCbPrior(p)
      setGridData(gridFor(p))
      audio.uiTick()
      a = saveAmbra({ at: 'prior', prior: p })
    }
    if (a.at === 'prior') {
      await s.say(priorLine(a.prior!))
      a = saveAmbra({ at: 'offer' })
    }
    // 3：接送單擺到電話旁邊；奧斯卡一直在線上，不撥號、不亮燈
    setTray('offer')
    if (a.at === 'offer') {
      await s.wait(500)
      await s.say(...AMBRA_LINES.offer)
      a = saveAmbra({ at: 'choose' })
    }
    // 4：沒有選單，點擴音電話＝請他打，點接送單＝收起來
    if (a.at === 'choose') {
      setTray('choose')
      const c = await s.until(new Promise<AmbraChoice>((res) => (choiceRes.current = res)))
      choiceRes.current = null
      audio.uiTick()
      a = saveAmbra({ at: c, choice: c })
    }
    setTray(a.choice!)
    if (a.choice === 'call') {
      await s.say(...AMBRA_LINES.call)
      setSlipPencil(true)
      await s.say(...AMBRA_LINES.callAfter)
    } else {
      await s.say(...AMBRA_LINES.keep)
    }
    saveAmbra({ at: 'done' })
  }

  // ---------------------------------------------------------------- 第四幕
  useSequence(
    async (s) => {
      if (act !== 'calib') return
      audio.setRain('indoor')
      await s.wait(600)
      const n = engRef.current.gsRef.current.ch2.n32
      // 讀檔已走到回電決定：直接回那一拍
      if (engRef.current.gsRef.current.ch2.ambra) restoreCard()
      else {
        // 3.2 暫橋：奧斯卡在 N016 後離線；藍本裡沒按「問奧斯卡」接回的，先重接，已接過勿重撥
        if (n && !did32(n, 'askShoes')) {
          await s.ask([{ id: 'dial', label: '接回奧斯卡' }], '奧斯卡・林德　離線')
          audio.ringback()
          await s.wait(1100)
        }
        await s.say(...CL.open)
        // 定稿停用選項 B（CH2_055B 接的是舊 054）；舊存檔裡的 ask: 'B' 照樣讀得進來
        const a = (await s.ask(CALIB_ASK, '回奧斯卡')) as 'A' | 'C'
        setCh2({ ask: a })
        await s.say(CL.ask[a])
        await runTask(s, taskR4())
        // 5:1 陷阱：先讓玩家自己表態，再讓奧斯卡反問
        await s.wait(500)
        const five = (await s.ask(CALIB_FIVE, '「他在說謊」這句話，直接值 5 倍嗎？')) as 'A' | 'B'
        setCh2({ five })
        if (five === 'B') await s.say(CL.fiveB)
        await s.say(...CL.five)
        setHold(false)
        if (!(n && foldSeen32(n))) {
          setCheckOpen(true)
          setFlash(true)
          await s.say(CL.unfold)
          setFlash(false)
        }
        setNbPage('check')
        await runTask(s, taskR5())
        setStep(3)
        await s.say(...CL.check)
        if (engRef.current.gsRef.current.wrongFirst) await s.say(CL.wrongFirst)
        await s.say(CL.ci)
        await runTask(s, taskR6())
        setGridData(gridFor(null))
        setCard('shown')
        await s.say(CL.forest)
        setNbPage('card')
        await s.say(CL.card)
        setCard('locked')
        setNbPage('card')
        setHold(false)
        setCh2({ partnerCard: { lying: 4.0, nervous: 1.5, gut: 1.0 } })
        // 醫院那頭掛斷：紅點熄滅＋喀噠，奧斯卡才說提奧多那邊掛斷了
        setCallLive(false)
        audio.phoneHangup()
        await s.wait(650)
        await s.say(CL.hangup)
      }
      await callback(s)
      setClock('20:35')
      await s.say(...CL.plan)
      setMission('open')
      await s.until(new Promise<void>((res) => (missionAck.current = res)))
      setMission('acked')
      await s.comic('ch2_dice')
      // 定稿停播 CH2_073、CH2_074：骰子放進抽屜只用畫面交代（艾達關上抽屜，骰子在木軌裡滾）
      await s.wait(1400)
      engRef.current.comicStep(1)
      audio.drawerRoll()
      await s.wait(1300)
      await s.say(...CL.dice)
      await s.comicEnd({ autoMs: 700, fade: true })
      setClock('20:45')
      await s.say(CL.tieAsk)
      setMission('folded')
      const t = (await s.ask(TIE_OPTIONS, '領帶')) as 'A' | 'B' | 'C'
      const tie = t === 'A' ? 'CRIMSON' : t === 'B' ? 'NAVY' : 'SELF'
      setCh2({ tie })
      // 定稿的 078A 不再拿提奧多那句領帶當前提：選酒紅一律播 078A、079A、080A
      await s.say(...CL.tie[t])
      await s.comic('ch2_tie', tie === 'NAVY' ? 'navy' : 'crimson')
      await s.say(...CL.out)
      await s.comicEnd({ autoMs: 900, fade: true })
      // 3.1 那一段的未通過次數另記在 k31.fails（終端在兩段之間換過環境）；
      // 讀檔接回回電決定時終端歸零，校準段的次數取存在 ambra 的那一份
      const g = engRef.current.gsRef.current.ch2
      setCh2({ rFails: Math.max(labRef.current.fails, g.ambra?.calibFails ?? 0) + (g.k31?.fails ?? 0) })
      // 結算：3.2 留下的安全點到這裡才清
      clearCh2Checkpoint()
      go('CH2_SUMMARY')
    },
    [act],
  )

  // 鍵盤：任務卡一出現就接焦點；選項不自動接（連按空白鍵推對話會直接選掉第一個），按方向鍵才走進選項，Enter 說出口（Tab 留給提奧多的便條）
  const choiceKey = eng.choice ? eng.choice.options.map((o) => o.id).join('|') + (eng.choice.prompt ?? '') : ''
  const missionOpen = mission === 'open'
  useEffect(() => {
    if (act !== 'calib' || (!choiceKey && !missionOpen)) return
    const sel = '[data-choice]:not(:disabled), [data-testid=mission-ack]'
    const t = window.setTimeout(() => {
      if (choiceKey) (document.activeElement as HTMLElement | null)?.blur()
      else document.querySelector<HTMLElement>(sel)?.focus()
    }, 60)
    const h = (ev: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return
      const items = [...document.querySelectorAll<HTMLElement>(sel)].filter((x) => x.offsetParent !== null)
      if (!items.length) return
      ev.preventDefault()
      const i = items.indexOf(document.activeElement as HTMLElement)
      const d = ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 1
      items[i < 0 ? 0 : (i + d + items.length) % items.length].focus()
    }
    window.addEventListener('keydown', h)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('keydown', h)
    }
  }, [act, choiceKey, missionOpen])

  // ---------------------------------------------------------------- 版面
  const writing = !!lab.task
  const choosing = !!eng.choice
  const missionUp = mission === 'open' || mission === 'folded'
  const focus = writing ? 'center' : choosing || ringing || mission === 'open' ? 'right' : tray === 'choose' ? 'center' : hold ? 'center' : 'left'
  const goal =
    lab.task?.goal ??
    (act === 'kestrel'
      ? ringing
        ? '市立醫院外科病房的內線在響'
        : canFinish
          ? '拉拉看三條滑桿，再按「結束試算」'
          : '二十分鐘：紅隼是真的嗎？危不危險？'
      : mission !== 'none'
        ? '21:10 九號碼頭登船'
        : ticks
          ? '判讀卡：原本有幾成懷疑夜班禮賓'
          : tray || cbPrior
            ? '安布拉飯店的接送單：要不要請奧斯卡打回去'
            : card !== 'none'
          ? '搭檔判讀卡：三句話各值多少'
          : '校準搭檔：奧斯卡的判讀值多少')
  const line = eng.line
  const active = !!line && (eng.speaking || eng.awaiting)
  const castId = active && line ? PORTRAIT_OF[line.speaker] : undefined
  const compact = choosing || ringing || missionUp
  // 第二幕：主相框跟著說話者換（賴納／米洛／芬克）；第四幕回鎖奧斯卡主相紙，其他人只出小名牌
  const mainCast = act === 'kestrel' && castId && castId !== 'teodor_phone' ? castId : undefined
  const sideId = act === 'calib' ? castId : undefined

  const left =
    act === 'kestrel' ? (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col">
        <KestrelGrid
          stage={gridStage}
          params={params}
          trap={trap}
          sliders={sliders}
          onParams={onParams}
          onFinish={canFinish ? () => finishRef.current?.() : undefined}
        />
      </div>
    ) : (
      <div ref={monitorRef} className="flex min-h-0 flex-1 flex-col gap-2.5">
        <BlueNotebook
          page={nbPage}
          onPage={setNbPage}
          checkOpen={checkOpen}
          flash={flash}
          group={nbGroup}
          onGroup={setNbGroup}
          lrRevealed={step >= 3}
          card={
            card === 'none' ? null : (
              <PartnerCard
                locked={card === 'locked'}
                tonight={
                  ticks || cbPrior ? (
                    <CardTonight prior={cbPrior} choosing={ticks} unfold={unfold} row={sp2().calibration[0]} onPick={(p) => priorRes.current?.(p)} />
                  ) : undefined
                }
              />
            )
          }
        />
      </div>
    )

  const portrait = (
    <AnimatePresence mode="wait" initial={false}>
      {mainCast ? (
        <motion.div key={mainCast} className="w-full shrink-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
          <CastPortrait id={mainCast} name={SPEAKER_ZH[line!.speaker]} place={CAST_PLACE[mainCast]} compact={compact} />
        </motion.div>
      ) : (
        <motion.div key="oscar" className="w-full shrink-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
          <OscarPortrait compact={compact} />
        </motion.div>
      )}
    </AnimatePresence>
  )

  const statusNote = (
    <div className="flex shrink-0 flex-col gap-1.5">
      <AnimatePresence mode="wait">
        {sideId ? (
          <motion.div key={sideId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 bg-[#111820]/85 px-2 py-1.5" data-testid="ws-side-speaker">
            <SidePortrait id={sideId} className="h-9 w-9 shrink-0" />
            <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">{SPEAKER_ZH[line!.speaker]}</span>
            <span className="ml-auto text-[10.5px] text-[#8E9BA3]">{sideId === 'teodor_phone' ? '醫院・聽筒' : sideId === 'fink' ? '走廊' : '2304 室'}</span>
          </motion.div>
        ) : callLive ? (
          <motion.div key="call" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 bg-[#111820]/85 px-2.5 py-1.5" data-testid="ws-call-live">
            <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9B3430]" animate={{ opacity: [1, 0.25, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} />
            <span className="font-serif-tc text-[11.5px] tracking-[0.1em] text-[#E4DFD4]">市立醫院 外科病房</span>
            <span className="ml-auto text-[10.5px] text-[#8E9BA3]">通話中（未掛斷）</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )

  const rightActions = (
    <>
      {ringing && (
        <button
          className="choice choice-accent hint-pulse"
          onClick={() => {
            audio.uiTick()
            answerRef.current?.()
            answerRef.current = null
          }}
          data-testid="answer-hospital"
        >
          <div>接起內線：市立醫院外科病房</div>
          <div className="text-[11px] text-[#8FA1AB]">20:05・提奧多的病房</div>
        </button>
      )}
      {missionUp && (
        <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="paper-sheet px-3 py-2 text-[#262E36] shadow-[0_10px_22px_rgba(0,0,0,0.55)]" data-testid="mission-card" data-state={mission}>
          <div className="flex items-baseline justify-between">
            <span className="font-serif-tc text-[12.5px] font-bold tracking-[0.2em]">今晚・一句話</span>
            <span className="font-mono text-[10.5px] text-[#7A2926]">21:10・9 號碼頭</span>
          </div>
          {mission === 'open' && (
            <>
              <ol className="mt-1 space-y-0.5 font-serif-tc text-[12px] leading-snug">
                <li>一、進藍廳，設法拿到週日船長晚宴的邀請卡</li>
                <li>二、接近北海承保人協會的范德堡夫人</li>
                <li>三、21:10，9 號碼頭登船</li>
              </ol>
              <div className="mt-1.5 text-right">
                <button
                  className="choice choice-accent !w-auto !px-3 !py-1 !text-[12px]"
                  onClick={() => {
                    audio.uiTick()
                    missionAck.current?.()
                    missionAck.current = null
                  }}
                  data-testid="mission-ack"
                >
                  收到，簽核 ▸
                </button>
              </div>
            </>
          )}
        </motion.div>
      )}
    </>
  )

  return (
    <WorkstationShell
      title={act === 'kestrel' ? '2304 室・紅隼簡報' : '2304 室・藍色筆記本'}
      subtitle="十一月二十日"
      focus={focus}
      writingR={writing || hold}
      leftLabel={act === 'kestrel' ? '紅隼網格' : '藍色筆記本'}
      left={left}
      goal={goal}
      gridData={gridData}
      centerBeforeTerminal={tray ? <CallbackTray stage={tray} pencil={slipPencil} onPick={(c) => choiceRes.current?.(c)} /> : undefined}
      clock={<SceneClock label={clock} sub="21:10 登船" progress={clockProgress(clock)} />}
      portraitCompact={compact}
      portrait={portrait}
      statusNote={statusNote}
      toast={toast}
      rightActions={rightActions}
      dossierSteps={choosing ? undefined : CH2_STEPS}
      dossierIndex={step}
      dossierCompact={compact}
      subtitleIdleText={goal}
    />
  )
}

/** 第二幕主相框：說話者的大相紙（尺寸與奧斯卡相紙一致，切換不跳版） */
function CastPortrait({ id, name, place, compact }: { id: CastId; name: string; place: string; compact: boolean }) {
  return (
    <div className="paper-sheet relative w-full shrink-0 p-1.5 pb-2 shadow-[0_12px_28px_rgba(0,0,0,0.62)]" data-testid="cast-portrait" data-cast={id}>
      <motion.div
        className="relative w-full overflow-hidden bg-[#111A22]"
        initial={false}
        animate={{ height: compact ? 'clamp(124px, 20vh, 186px)' : 'clamp(182px, 31vh, 256px)' }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      >
        <SidePortrait id={id} className="h-full w-full object-[50%_22%]" />
      </motion.div>
      <div className="mt-1.5 flex items-baseline justify-between px-1">
        <span className="font-serif-tc text-[11px] font-bold tracking-[0.28em] text-[#262E36]">{name}</span>
        <span className="font-serif-tc text-[10px] tracking-[0.16em] text-[#665C50]">{place}</span>
      </div>
    </div>
  )
}
