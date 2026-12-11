// CH2 工作站（直接掛載 WorkstationShell）：
// kestrel＝第二幕 R1 入境底數 → R2 紅隼基率（放反＝電話簿）→ 給處長一句話 → R3 長期平均 95% t 區間＋三滑桿 → 醫院內線；
// calib＝第四幕 R4 命中率 5:1 → 「直接值 5 倍嗎？」→ 核對頁 → R5 真實倍率 → R6 95% 區間森林圖＋搭檔判讀卡 → SC2-07 二十面骰 → SC2-08 領帶。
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
import { ch2Env, describeCh2, sp2 } from './data'
import type { ReadType } from './data'
import { CLAIM, KestrelGrid } from './KestrelGrid'
import type { GridParams, GridStage } from './KestrelGrid'
import { BlueNotebook, PartnerCard } from './Notebook'
import type { NotebookPage } from './Notebook'
import { SidePortrait } from './Plates'
import { PPV_SIM_PLOT, playerScenarioR, taskR1, taskR2, taskR3, taskR4, taskR5, taskR6 } from './tasks'

export const CH2_STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '壹 核對每週旅客數' },
  { id: 1, code: '貳', label: '貳 紅隼基率與信賴區間' },
  { id: 2, code: '參', label: '參 藍色筆記本分組' },
  { id: 3, code: '肆', label: '肆 校準判讀卡與登船' },
]
const SWAPPED_CHUNK = '# 第一次把敏感度和誤報率放反：名單變成電話簿\nswapped_len <- 7 * 0.002 + (3500 - 7) * 0.93\nround(swapped_len, 1)'
type CastId = 'rainer' | 'milo' | 'teodor_phone' | 'fink'
const PORTRAIT_OF: Partial<Record<string, CastId>> = { RAINER: 'rainer', MILO: 'milo', TEODOR: 'teodor_phone', FINK: 'fink' }
const CAST_PLACE: Record<CastId, string> = { rainer: '2304 室・簡報桌', milo: '2304 室・技術台', teodor_phone: '市立醫院・聽筒', fink: '走廊' }

/** 時計進度條：19:00 → 21:10 登船 */
const clockProgress = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h * 60 + m - 19 * 60) / (21 * 60 + 10 - 19 * 60)
}

export function Ch2Workstation({ act }: { act: 'kestrel' | 'calib' }) {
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
  // 第二幕
  const [gridStage, setGridStage] = useState<GridStage>(0)
  const [trap, setTrap] = useState(false)
  const trapSeen = useRef(false)
  const [sliders, setSliders] = useState(false)
  const [params, setParams] = useState<GridParams>(CLAIM)
  const paramsRef = useRef(params)
  paramsRef.current = params
  const triedRef = useRef<GridParams | null>(null)
  const finishRef = useRef<(() => void) | null>(null)
  const [canFinish, setCanFinish] = useState(false)
  const [ringing, setRinging] = useState(false)
  const answerRef = useRef<(() => void) | null>(null)
  const [gridData, setGridData] = useState<GridData | null>(null)
  // 第四幕
  const [nbPage, setNbPage] = useState<NotebookPage>('log')
  const [nbGroup, setNbGroup] = useState<ReadType | 'all'>('all')
  const [checkOpen, setCheckOpen] = useState(false)
  const [flash, setFlash] = useState(false)
  const [card, setCard] = useState<'none' | 'shown' | 'locked'>('none')
  const [callLive, setCallLive] = useState(act === 'calib')
  const [mission, setMission] = useState<'none' | 'open' | 'acked' | 'folded'>('none')
  /** 解完 R 題、圖紙剛產出：緊接討論該圖紙的對話期間中欄維持寬敞（48fr），直到劇情要玩家操作左欄才放手 */
  const [hold, setHold] = useState(false)
  const missionAck = useRef<(() => void) | null>(null)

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
  const onTrap = useCallback(
    (fp: number) => {
      setTrap(true)
      setCh2({ trap: true })
      if (!trapSeen.current) {
        trapSeen.current = true
        labRef.current.record('R 實作 2｜先放反的版本：電話簿', SWAPPED_CHUNK)
        showToast(`名單 ${Math.round(fp).toLocaleString('en-US')} 人——放反了`, 3200)
        engRef.current.say('CH2_029', { auto: true }).catch(() => undefined)
      }
    },
    [setCh2, showToast],
  )
  const onParams = useCallback((p: GridParams) => {
    setParams(p)
    if (p.ours !== CLAIM.ours || p.sens !== CLAIM.sens || p.fpr !== CLAIM.fpr) triedRef.current = p
  }, [])

  // ---------------------------------------------------------------- 第二幕
  useSequence(
    async (s) => {
      if (act !== 'kestrel') return
      audio.setRain('indoor')
      await s.wait(600)
      await s.say('CH2_021', 'CH2_022')
      await runTask(s, taskR1())
      await s.say('CH2_023')
      setClock('19:40')
      setStep(1)
      await s.say('CH2_024', 'CH2_025')
      setHold(false)
      setGridStage(1)
      await s.say('CH2_026', 'CH2_027', 'CH2_028')
      await runTask(s, taskR2((fp) => onTrap(fp)))
      setTrap(false)
      setGridStage(2)
      const B = sp2().grid_scenarios.baseline_7_02_93
      setGridData({
        probs: [B.ppv, 1 - B.ppv],
        labels: ['我們的人', '無辜旅客'],
        colors: ['#6B2F2C', '#B87333'],
        seed: 20261120,
        caption: `名單上每 1,000 人：約 ${Math.round(B.ppv * 1000)} 個是我們的人`,
      })
      // 網格亮出後留一口氣，再回給處長
      await s.wait(900)
      const r = (await s.ask(
        [
          { id: 'A', label: '「它每週交出十四個名字，一半是我們的人。」' },
          { id: 'B', label: '「我們在那邊的人，十個裡它抓得到九個。」' },
          { id: 'C', label: '「如果它沒吹牛：每週十四個名字，一半是我們的人。」' },
        ],
        '回給處長一句話',
      )) as 'A' | 'B' | 'C'
      setCh2({ reply: r })
      if (r === 'B') await s.say('CH2_030B', 'CH2_032B', 'CH2_033B', 'CH2_034B')
      else await s.say(`CH2_030${r}`, `CH2_031${r}`, 'CH2_032AC', 'CH2_033AC', 'CH2_034AC')
      // R3 開場：先收掉 R2 的千次網格，圖紙只留這一題
      setGridData(null)
      await runTask(s, taskR3())
      setHold(false)
      setSliders(true)
      setCanFinish(true)
      showToast('左邊的網格可以拉了：我們的人、誤報率、辨識準確率', 3600)
      await s.until(new Promise<void>((res) => (finishRef.current = res)))
      setCanFinish(false)
      setParams(CLAIM)
      // 結束試算：此時才清屏（R3 的 t.test 結果一直留到這裡），再跑四組「如果」
      labRef.current.clearView()
      const tried = triedRef.current
      if (tried) labRef.current.exec(playerScenarioR(tried.ours, tried.sens, tried.fpr), 'R 實作 3｜妳在網格上拉的情境')
      labRef.current.exec(PPV_SIM_PLOT, 'R 實作 3｜四組「如果」：名單佔比')
      setHold(true)
      await s.say('CH2_035', 'CH2_035b', 'CH2_036', 'CH2_037', 'CH2_037b', 'CH2_038', 'CH2_039', 'CH2_040')
      setClock('20:05')
      setHold(false)
      setRinging(true)
      audio.phoneRing()
      await s.until(new Promise<void>((res) => (answerRef.current = res)))
      go('CH2_HUB_NOTEBOOK')
    },
    [act],
  )

  // ---------------------------------------------------------------- 第四幕
  useSequence(
    async (s) => {
      if (act !== 'calib') return
      audio.setRain('indoor')
      await s.wait(600)
      await s.say('CH2_053', 'CH2_054')
      const a = (await s.ask(
        [
          { id: 'A', label: '「做完告訴你。」' },
          { id: 'B', label: '「你是能把機率條推得最遠的那個。」' },
          { id: 'C', label: '「你猜你的『說謊』十次對幾次？」' },
        ],
        '回奧斯卡',
      )) as 'A' | 'B' | 'C'
      setCh2({ ask: a })
      await s.say(`CH2_055${a}`)
      await runTask(s, taskR4())
      // 5:1 陷阱：先讓玩家自己表態，再讓奧斯卡反問
      await s.wait(500)
      const five = (await s.ask(
        [
          { id: 'A', label: '「可以直接當 5 倍用。」' },
          { id: 'B', label: '「還要看現場本來有多少騙子。」' },
        ],
        '「他在說謊」這句話，直接值 5 倍嗎？',
      )) as 'A' | 'B'
      setCh2({ five })
      if (five === 'B') await s.say('CH2_056B_PRE')
      await s.say('CH2_056', 'CH2_057')
      setHold(false)
      setCheckOpen(true)
      setFlash(true)
      await s.say('CH2_058')
      setFlash(false)
      setNbPage('check')
      await runTask(s, taskR5())
      setStep(3)
      await s.say('CH2_059', 'CH2_060', 'CH2_061', 'CH2_062', 'CH2_063', 'CH2_064')
      if (engRef.current.gsRef.current.wrongFirst) await s.say('CH2_065')
      await s.say('CH2_066')
      await runTask(s, taskR6())
      const L = sp2().calibration[0]
      setGridData({
        probs: [L.p030_point, 1 - L.p030_point],
        labels: ['真的在說謊', '其實沒有'],
        colors: ['#6B2F2C', '#8A9095'],
        seed: 20261120,
        caption: `事前三成，他說「他在說謊」之後：每 1,000 次約 ${Math.round(L.p030_point * 1000)} 次是真的`,
      })
      setCard('shown')
      await s.say('CH2_067')
      setNbPage('card')
      await s.say('CH2_068')
      setCard('locked')
      setNbPage('card')
      setHold(false)
      setCh2({ partnerCard: { lying: 4.0, nervous: 1.5, gut: 1.0 } })
      // 醫院那頭掛斷：紅點熄滅＋喀噠，奧斯卡才說「另一頭好像喀噠一聲掛掉了」
      setCallLive(false)
      audio.phoneHangup()
      await s.wait(650)
      await s.say('CH2_069')
      setClock('20:35')
      await s.say('CH2_070', 'CH2_071', 'CH2_072')
      setMission('open')
      await s.until(new Promise<void>((res) => (missionAck.current = res)))
      setMission('acked')
      await s.comic('ch2_dice')
      await s.say('CH2_073')
      // 艾達關上抽屜：骰子在木軌裡滾（影子同步滑入）
      engRef.current.comicStep(1)
      audio.drawerRoll()
      await s.say('CH2_074', 'CH2_075', 'CH2_076')
      await s.comicEnd({ autoMs: 700, fade: true })
      setClock('20:45')
      await s.say('CH2_077')
      setMission('folded')
      const t = (await s.ask(
        [
          { id: 'A', label: '「酒紅絲質。」' },
          { id: 'B', label: '「深藍針織。」' },
          { id: 'C', label: '「你自己挑。」' },
        ],
        '領帶',
      )) as 'A' | 'B' | 'C'
      const tie = t === 'A' ? 'CRIMSON' : t === 'B' ? 'NAVY' : 'SELF'
      setCh2({ tie })
      if (t === 'A') await s.say('CH2_078A', 'CH2_079A', 'CH2_080A')
      else await s.say(`CH2_078${t}`)
      await s.comic('ch2_tie', tie === 'NAVY' ? 'navy' : 'crimson')
      await s.say('CH2_081', 'CH2_082', 'CH2_083')
      await s.comicEnd({ autoMs: 900, fade: true })
      setCh2({ rFails: labRef.current.fails })
      go('CH2_SUMMARY')
    },
    [act],
  )

  // ---------------------------------------------------------------- 版面
  const writing = !!lab.task
  const choosing = !!eng.choice
  const missionUp = mission === 'open' || mission === 'folded'
  const focus = writing ? 'center' : choosing || ringing || mission === 'open' ? 'right' : hold ? 'center' : 'left'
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
          card={card === 'none' ? null : <PartnerCard locked={card === 'locked'} />}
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
                <li>一、進藍廳，贏週日船長晚宴的邀請卡</li>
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
