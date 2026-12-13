/* CH5 工作站（直接掛載 WorkstationShell，無 R 時 76fr 24fr 寬屏、寫 R 時 30fr 48fr 22fr 三欄 RStudio）：
   幕壹 捷徑拆解（B02 R1 R2 → B04 DOC-20 → B05 R3）、幕貳 樓下的車（B06 雜湊 → B15 情報、分類、兩次微即時）、
   幕參 藍廳與天平（B07 R4 → B09 R5、label_src）、幕肆 反下毒決議（B10 提奧多 → B11 R6 → B14 04:25 電話）。 */
import { motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { OscarPortrait, SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep, WorkstationFocus } from '../../components/WorkstationShell'
import { useEngine, useSequence } from '../../engine'
import type { Seq } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import type { RTask } from '../../rlab/tasks'
import type { Ch5FlagsIn } from './flags'
import { emptyRun, gradeCh5 } from './grade'
import type { Ch5Run } from './grade'
import {
  BlueRoomPanel,
  CarWatchPanel,
  Doc20Card,
  DrawerNote,
  FinkScalePanel,
  HashPanel,
  LabelSrcCard,
  MicroPanel,
  MimicTabletPanel,
  ModelLabPanel,
  RegionCard,
} from './Panels'
import type { HashTry, Intel, MicroReq } from './Panels'
import { Ch5Plate, SidePortrait } from './Plates'
import type { Ch5Who } from './Plates'
import { taskR1, taskR2, taskR3, taskR4, taskR5, taskR5b, taskR6 } from './tasks'

export const CH5_STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '壹 捷徑拆解' },
  { id: 1, code: '貳', label: '貳 樓下的車' },
  { id: 2, code: '參', label: '參 藍廳與天平' },
  { id: 3, code: '肆', label: '肆 反下毒決議' },
]

type View = 'lab' | 'doc20' | 'region' | 'hash' | 'car' | 'blue' | 'fink' | 'drawer' | 'mimic' | 'call'
type Ev =
  | { k: 'gv7off' }
  | { k: 'hash'; r: HashTry }
  | { k: 'hashAuto' }
  | { k: 'intel'; v: Intel }
  | { k: 'classify'; v: 'GUARD' | 'HUNT' }
  | { k: 'kroll'; n: number }
  | { k: 'scatter' }

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const remainLabel = (hhmm: string) => {
  const r = 21 * 60 - mins(hhmm)
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`
}
const progressOf = (hhmm: string) => Math.max(0, Math.min(1, (mins(hhmm) - mins('01:30')) / (mins('04:40') - mins('01:30'))))

export function Ch5Workstation({ inputs, onDone }: { inputs: Ch5FlagsIn; onDone: (run: Ch5Run) => void }) {
  const eng = useEngine()
  const lab = useRLab()
  const labRef = useRef(lab)
  labRef.current = lab
  const engRef = useRef(eng)
  engRef.current = eng
  const partial = inputs.capture === 'PARTIAL'
  const withEv4 = !inputs.reached20k
  const tm = () => engRef.current.gsRef.current.timeMode
  const scaled = (sec: number) => (tm() === 'untimed' ? null : tm() === 'relaxed' ? sec * 2 : sec)
  const run = useRef<Ch5Run>({ ...emptyRun(), ev4: withEv4 })

  const [view, setView] = useState<View>('lab')
  const [clock, setClock] = useState('01:36')
  const [step, setStep] = useState(0)
  const [goal, setGoal] = useState('先讀驗證表：分數在中間斷成兩截')
  const [hold, setHold] = useState(false)
  const [toast, setToastState] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)
  const showToast = useCallback((msg: string, ms = 4200) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToastState(msg)
    toastTimer.current = window.setTimeout(() => {
      toastTimer.current = null
      setToastState(null)
    }, ms)
  }, [])
  useEffect(() => () => void (toastTimer.current && window.clearTimeout(toastTimer.current)), [])

  /* 面板狀態 */
  const [mask, setMask] = useState(0)
  const maskRef = useRef(0)
  const [labelSrc, setLabelSrc] = useState(false)
  const [found, setFound] = useState({ r1: false, r2: false })
  const [docStage, setDocStage] = useState<0 | 1 | 2>(0)
  const [regionOn, setRegionOn] = useState(false)
  const [hashFound, setHashFound] = useState(false)
  const [hashMisses, setHashMisses] = useState(0)
  const [bought, setBought] = useState<Intel[]>([])
  const [canBuy, setCanBuy] = useState(false)
  const [classifyOpen, setClassifyOpen] = useState(false)
  const [carPlate, setCarPlate] = useState<'il_sp5_03_car_outside' | 'il_sp5_05_night_shift' | 'il_sp5_04_canal_umbrella'>('il_sp5_03_car_outside')
  const [blueSolved, setBlueSolved] = useState(false)
  const [excluded, setExcluded] = useState<string[]>([])
  const [finkToggle, setFinkToggle] = useState(false)
  const [finkSolved, setFinkSolved] = useState(false)
  const [srcCard, setSrcCard] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [kroll, setKroll] = useState(0)
  const [scatter, setScatter] = useState(false)
  const krollRef = useRef(0)
  const scatterRef = useRef(false)
  const beatRef = useRef<'B02' | 'LATER'>('B02')

  /* 面板事件 → 序列 */
  const evRes = useRef<((e: Ev) => void) | null>(null)
  const fire = (e: Ev) => evRes.current?.(e)
  const nextEv = (s: Seq) =>
    s.until(
      new Promise<Ev>((res) => {
        evRes.current = (e) => {
          evRes.current = null
          res(e)
        }
      }),
    )

  /* 微即時窗 */
  const [micro, setMicro] = useState<MicroReq | null>(null)
  const microRes = useRef<((id: string) => void) | null>(null)
  const runMicro = async (s: Seq, prompt: string, options: MicroReq['options'], seconds: number, timeoutId: string) => {
    const sec = scaled(seconds)
    let timer: number | undefined
    const p = new Promise<string>((res) => {
      microRes.current = res
      if (sec !== null) timer = window.setTimeout(() => res('__timeout'), sec * 1000)
    })
    setMicro({ prompt, options, deadline: sec === null ? null : { at: Date.now() + sec * 1000, total: sec * 1000 } })
    try {
      const r = await s.until(p)
      return r === '__timeout' ? { id: timeoutId, timeout: true } : { id: r, timeout: false }
    } finally {
      window.clearTimeout(timer)
      microRes.current = null
      setMicro(null)
    }
  }

  /* R 任務：送出未通過次數逐題記下（評價「分析品質」） */
  const runTask = async (s: Seq, t: RTask) => {
    const f0 = labRef.current.fails
    await s.until(labRef.current.request(t))
    run.current.rFails[t.id] = Math.max(0, labRef.current.fails - f0)
    setHold(true)
  }
  const beat = (c: string, g: string) => {
    setClock(c)
    setGoal(g)
  }

  useSequence(async (s) => {
    /* ============================== 幕壹 捷徑拆解 ============================== */
    audio.setRain('indoor')
    await s.wait(500)
    await s.say('CH5_009', 'CH5_010', 'CH5_011')
    setGoal('R1：做一張標籤 × GV-7 的交叉表')
    await runTask(s, taskR1(partial))
    setFound((f) => ({ ...f, r1: true }))
    await s.say('CH5_012', 'CH5_013')
    setHold(false)
    if (!partial) {
      setGoal('左欄：把 GV-7 的開關關掉，看 AUC 剩多少')
      await s.say('CH5_X02_GV7OFF')
      while (!(maskRef.current & 1)) await nextEv(s)
      await s.wait(900)
    }
    setGoal('R2：只用 GV-7 一欄的迴歸，與七欄排列重要度')
    await runTask(s, taskR2())
    setFound((f) => ({ ...f, r2: true }))
    await s.say('CH5_014', 'CH5_015')
    setHold(false)

    beat('02:05', '查 GV-7 是誰的帳戶')
    setView('doc20')
    setDocStage(0)
    await s.say('CH5_016', 'CH5_017')
    setDocStage(1)
    audio.uiTick()
    await s.say('CH5_018')
    setDocStage(2)
    await s.say('CH5_019')

    beat('02:35', '港區真實人口：拿到外面準不準？')
    setView('region')
    await s.say('CH5_020', 'CH5_021')
    setGoal('R3：119 名 GV-7 持有者的混淆表與陽性預測值')
    await runTask(s, taskR3())
    setRegionOn(true)
    await s.say('CH5_022')
    setHold(false)
    setGoal('先給賴納哪個數字？')
    const b05 = await s.ask(
      [
        { id: 'good', label: '三十九比一百一十三：被點名的人裡，三個只有一個是我們的人' },
        { id: '093', label: '九成三：簡報說它的準確率是九成三' },
        { id: '119', label: '三十九比一百一十九：持有者裡三成是我們的人' },
      ],
      '回答賴納',
    )
    run.current.b05 = b05 as Ch5Run['b05']
    await s.say(b05 === 'good' ? 'CH5_023_GOOD' : 'CH5_023_WRONG')

    /* ============================== 幕貳 樓下的車 ============================== */
    beatRef.current = 'LATER'
    setStep(1)
    beat('02:45', '示範名單：把奧斯卡拼成灰鷗旅客鍵')
    setView('hash')
    await s.say('CH5_024', 'CH5_025')
    let misses = 0
    for (;;) {
      const e = await nextEv(s)
      if (e.k === 'hash') {
        if (e.r.hits > 0) break
        misses += 1
        setHashMisses(misses)
        run.current.hashMisses = misses
        if (misses === 3) showToast('米洛把建檔規則放大貼在螢幕邊。')
      } else if (e.k === 'hashAuto') {
        run.current.hashAuto = true
        await s.say('CH5_X06_AUTO')
        break
      }
    }
    setHashFound(true)
    audio.shutterClick()
    await s.say('CH5_026', 'CH5_027')

    beat('02:50', '樓下的車：守還是獵？')
    setView('car')
    audio.setRain('street')
    await s.say('CH5_028', 'CH5_029')
    setGoal('收集情報（最多三條），再判斷那台車')
    let warned = false
    setCanBuy(true)
    setClassifyOpen(true)
    for (;;) {
      const e = await nextEv(s)
      if (e.k === 'intel') {
        if (run.current.intel.includes(e.v)) continue
        run.current.intel = [...run.current.intel, e.v]
        setBought(run.current.intel)
        setCanBuy(false)
        setClassifyOpen(false)
        await s.say(e.v === 'cam' ? 'CH5_030_CAM' : e.v === 'log' ? 'CH5_031_LOG' : 'CH5_032_ASK')
        setCanBuy(run.current.intel.length < 3)
        setClassifyOpen(true)
      } else if (e.k === 'classify') {
        if (run.current.intel.length < 2 && !warned) {
          warned = true
          setClassifyOpen(false)
          await s.say('CH5_X15_ONE')
          setClassifyOpen(true)
          continue
        }
        run.current.classify = e.v
        break
      }
    }
    setCanBuy(false)
    setClassifyOpen(false)
    if (run.current.classify === 'HUNT') await s.say('CH5_X15_HUNT')
    setCarPlate('il_sp5_05_night_shift')
    setGoal('他走進一樓洗衣店了')
    await s.say('CH5_033_DOOR')
    const m1 = await runMicro(
      s,
      '司機抱著襯衫走進一樓。叫奧斯卡：',
      [
        { id: 'STAY', label: '照常：別動，讓他看你烘衣服' },
        { id: 'DARK', label: '關燈：假裝沒人' },
        { id: 'WATER', label: '後門：沿運河撤離' },
      ],
      5,
      'WATER',
    )
    run.current.carOutcome = m1.id as Ch5Run['carOutcome']
    run.current.micro1Timeout = m1.timeout
    if (m1.timeout) showToast('時間到：奧斯卡自己從後門走了。')
    if (m1.id === 'DARK') setCarPlate('il_sp5_03_car_outside')
    if (m1.id === 'WATER') setCarPlate('il_sp5_04_canal_umbrella')
    await s.say(m1.id === 'STAY' ? 'CH5_034_STAY' : m1.id === 'DARK' ? 'CH5_034_DARK' : 'CH5_034_WATER')
    setCarPlate('il_sp5_05_night_shift')
    await s.wait(500)
    const m2 = await runMicro(
      s,
      '他起身時掉了一盒火柴：',
      [
        { id: 'PICK', label: '撿起來還他' },
        { id: 'LEAVE', label: '別動' },
      ],
      3,
      'PICK',
    )
    run.current.micro2 = m2.id as Ch5Run['micro2']
    await s.say(m2.id === 'PICK' ? 'CH5_035_PICK' : 'CH5_035_LEAVE')

    /* ============================== 幕參 藍廳與天平 ============================== */
    setStep(2)
    beat('02:58', '藍廳：十二手想輸的局贏了九手')
    setView('blue')
    audio.setRain('indoor')
    await s.say('CH5_036', 'CH5_037')
    if (inputs.flaggedLuck) await s.say('CH5_X07_LUCK_MILO', 'CH5_X07_LUCK_VERA')
    else await s.say('CH5_X07_NOLUCK_MILO', 'CH5_X07_NOLUCK_VERA')
    setGoal('R4：精確尾機率與努兒模型概似比')
    await runTask(s, taskR4())
    setBlueSolved(true)
    await s.say('CH5_038')
    setHold(false)

    beat('03:22', '芬克的假說天平')
    setView('fink')
    await s.say('CH5_039', 'CH5_040')
    if (withEv4) await s.say('CH5_X09_EV4_MILO')
    await s.say('CH5_041')
    setFinkToggle(true)
    setGoal('回應芬克：兩張卡不獨立怎麼辦？')
    const b09 = await s.ask(
      [
        { id: 'worst', label: '最壞情況：把最強的 EV-1 整張拿掉再算' },
        { id: 'merge', label: '把 EV-1 和 EV-2 合併成一張' },
        { id: 'refuse', label: '它們是獨立的，照乘' },
      ],
      '回應芬克',
    )
    run.current.b09 = b09 as Ch5Run['b09']
    if (b09 === 'worst') setExcluded(['EV-1'])
    else if (b09 === 'merge') await s.say('CH5_X09_MERGE_FINK')
    else {
      await s.say('CH5_X09_REFUSE_FINK', 'CH5_X09_REFUSE_RAINER')
      setExcluded(['EV-1'])
    }
    setGoal('R5：事後機率與拿掉 EV-1 的最壞情況')
    await runTask(s, taskR5(withEv4))
    setFinkSolved(true)
    await s.say(withEv4 ? 'CH5_X09_EV4_VERA' : 'CH5_042')
    setHold(false)
    await s.say('CH5_043')
    setGoal('打開隱藏欄位 label_src')
    await runTask(s, taskR5b())
    setLabelSrc(true)
    setSrcCard(true)
    await s.say(run.current.circularEarly ? 'CH5_044_EARLY' : 'CH5_044_LATE')
    await s.say('CH5_045')
    setHold(false)

    /* ============================== 幕肆 反下毒決議 ============================== */
    setStep(3)
    beat('03:45', '病房來電')
    setView('drawer')
    audio.phoneRing()
    await s.wait(1400)
    await s.say('CH5_046', 'CH5_047', 'CH5_048')
    await s.say(inputs.sp2Tie === 'SELF' ? 'CH5_049_SELF' : 'CH5_049_PICKED')
    audio.phoneHangup()
    setGoal('寫一張便條，收進抽屜')
    const n = await s.ask(
      [
        { id: '水', label: '水' },
        { id: '水。每一次。', label: '水。每一次。' },
        { id: '她也看得到', label: '她也看得到' },
      ],
      '抽屜便條',
    )
    run.current.note = n as Ch5Run['note']
    setNote(n)
    audio.drawerRoll()
    await s.wait(2800)

    beat('04:00', '賴納的會：一句話')
    setView('region')
    await s.say('CH5_050', 'CH5_051', 'CH5_052', 'CH5_053', 'CH5_054', 'CH5_055')
    setView('mimic')
    await s.say('CH5_056')
    setGoal('把克羅爾的補登滑桿拉到 3，再點驗證散布圖')
    while (!(krollRef.current >= 3 && scatterRef.current)) {
      await nextEv(s)
    }
    await s.wait(600)
    setGoal('R6：用仿製係數算 0 到 3 筆的分數')
    await runTask(s, taskR6())
    await s.say('CH5_057', 'CH5_058', 'CH5_059', 'CH5_060')
    setHold(false)

    /* ============================== 04:25 最安靜的一通電話 ============================== */
    beat('04:25', '打給奧斯卡')
    setView('call')
    audio.setRain('street')
    audio.phoneRing()
    await s.wait(1600)
    await s.say('CH5_061', 'CH5_062', 'CH5_063', 'CH5_064', 'CH5_065', 'CH5_066', 'CH5_067')
    const b14 = await s.ask(
      [
        { id: 'A', label: '計畫的機率，明天我給你一個數。' },
        { id: 'B', label: '你可以說不。我等。' },
        { id: 'C', label: '這次你從前門進去。' },
      ],
      '對奧斯卡說',
    )
    run.current.b14 = b14 as Ch5Run['b14']
    await s.say(`CH5_068_${b14}`)
    await s.say(`CH5_069_${gradeCh5(run.current).oscar}`)
    await s.say('CH5_070')
    audio.phoneHangup()
    await s.wait(900)
    onDone(run.current)
  }, [])

  /* ---------------------------------------------------------------- 右欄主相框：依說話者切換 */
  const [who, setWho] = useState<Ch5Who | 'OSCAR'>('OSCAR')
  const sp = eng.line?.speaker
  useEffect(() => {
    if (view === 'call') setWho('OSCAR')
    else if (sp === 'MILO' || sp === 'RAINER' || sp === 'FINK' || sp === 'TEODOR') setWho(sp)
    else if (sp === 'OSCAR') setWho('OSCAR')
  }, [sp, view])

  const writing = !!lab.task
  const showR = writing || hold
  const choosing = !!eng.choice || !!micro
  const compact = choosing || classifyOpen
  const focus: WorkstationFocus = writing ? 'center' : choosing ? 'right' : 'left'

  const onToggle = (bit: number) => {
    const next = mask ^ (1 << bit)
    setMask(next)
    maskRef.current = next
    if (bit === 0 && next & 1) fire({ k: 'gv7off' })
  }
  const onLabelSrc = () => {
    if (!labelSrc && beatRef.current === 'B02') {
      run.current.circularEarly = true
      run.current.circularAt = 'B02'
      showToast('label_src：C 公開確認、P 專屬來源。P 類那一欄，GV-7 全部不是零。')
    }
    setLabelSrc((v) => !v)
  }

  const left =
    view === 'lab' ? (
      <ModelLabPanel partial={partial} mask={mask} onToggle={onToggle} labelSrc={labelSrc} onLabelSrc={onLabelSrc} found={found} />
    ) : view === 'doc20' ? (
      <Doc20Card stage={docStage} />
    ) : view === 'region' ? (
      <RegionCard revealed={regionOn} />
    ) : view === 'hash' ? (
      <HashPanel found={hashFound} misses={hashMisses} onTry={(r) => fire({ k: 'hash', r })} autoAvailable={hashMisses >= 5 && !hashFound} onAuto={() => fire({ k: 'hashAuto' })} />
    ) : view === 'car' ? (
      <CarWatchPanel bought={bought} canBuy={canBuy} onIntel={(v) => fire({ k: 'intel', v })} classify={classifyOpen} onClassify={(v) => fire({ k: 'classify', v })} rocheNoticed={inputs.rocheGuardsNoticed} plate={carPlate} />
    ) : view === 'blue' ? (
      <BlueRoomPanel solved={blueSolved} />
    ) : view === 'fink' ? (
      <div className="flex h-full min-h-0 flex-col gap-2">
        <div className="min-h-0 flex-1">
          <FinkScalePanel withEv4={withEv4} excluded={excluded} onToggle={(id) => setExcluded((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]))} solved={finkSolved} canToggle={finkToggle} />
        </div>
        {srcCard && <LabelSrcCard />}
      </div>
    ) : view === 'drawer' ? (
      <DrawerNote text={note} />
    ) : view === 'mimic' ? (
      <MimicTabletPanel
        level={kroll}
        onLevel={(n) => {
          setKroll(n)
          krollRef.current = n
          audio.uiTick()
          fire({ k: 'kroll', n })
        }}
        scatter={scatter}
        onScatter={() => {
          setScatter(true)
          scatterRef.current = true
          audio.uiTick()
          fire({ k: 'scatter' })
        }}
      />
    ) : (
      <motion.div className="relative h-full w-full overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6 }} data-testid="ch5-call">
        <Ch5Plate id="il_sp5_06_laundry_window" kenBurns={0.06} className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(8,12,16,0.15), rgba(8,12,16,0.55))' }} />
      </motion.div>
    )

  const portrait =
    who === 'OSCAR' ? (
      <OscarPortrait compact={compact} />
    ) : (
      <SidePortrait who={who} compact={compact} />
    )

  const rightActions = <>{micro && <MicroPanel req={micro} onPick={(id) => microRes.current?.(id)} />}</>
  const call = view === 'call'
  const sceneSub = call ? '白鴿洗衣店・二樓' : `距晚宴 ${remainLabel(clock)}`

  return (
    <WorkstationShell
      title={call ? '04:25・電話' : '2304 室・夜班'}
      subtitle="十一月二十二日 星期日"
      focus={focus}
      writingR={showR}
      hideCenter={!showR}
      leftLabel={call ? '白鴿洗衣店' : '分析板'}
      left={left}
      goal={goal}
      clock={<SceneClock label={clock} sub={sceneSub} progress={progressOf(clock)} />}
      portraitCompact={compact}
      portrait={portrait}
      statusNote={writing ? <span className="font-serif-tc text-[11px] text-[#8E9BA3]">寫程式時，劇情會停在這裡等妳</span> : undefined}
      toast={toast}
      rightActions={rightActions}
      dossierSteps={choosing || call ? undefined : CH5_STEPS}
      dossierIndex={step}
      dossierCompact={compact}
      subtitleIdleText={goal}
    />
  )
}
