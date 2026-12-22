/* CH5 工作站（直接掛載 WorkstationShell）。第二輪（CH5_ALL_Claude.md；規格 CH5_spec 場一到場八）照八場重排：
   幕壹：場一尾（01:34 簡報總結頁的小字）、場二（01:36 奧斯卡來電、R1、附錄 B、C、R2）、場三（02:05 灰鷗帳戶與公文、擴音電話叫醒處長、02:35 R3、三疊紙）；
   幕貳：場四（02:45 示範名單、擴音電話＝通訊鍵；02:50 樓下的車，線索疊在窗外的圖上）；
   幕參：場五（02:58 芬克進門、紀錄單、袖扣鏡頭、R4、筆記本）、場六（03:22 證據夾、R5、label_src、指出那一格）；
   幕肆：場七（03:45 提奧多、04:00 賴納下樓、匯入工具、散布圖、R6、存根）、場八（04:25 電話）。
   每一幕開始寫中途存檔；重新整理回到那一幕的開頭。會配音的台詞不嵌每局不同的數字，數字只出現在面板與筆記本上。 */
import { motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { OscarPortrait, SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep, WorkstationFocus } from '../../components/WorkstationShell'
import { useEngine, useSequence } from '../../engine'
import type { Seq } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import type { RTask } from '../../rlab/tasks'
import { priorChunks, replaySig, saveCheckpoint } from './checkpoint'
import type { TellState } from './checkpoint'
import { sp5 } from './data'
import {
  ART,
  BlueDeskPanel,
  CarScenePanel,
  DEMO_LINE,
  DeckPanel,
  FolderPanel,
  GreyGullPanel,
  Img,
  ImportTool,
  KrollPanel,
  LabPanel,
  LabelSrcCard,
  RegionCard,
  Speakerphone,
  WallNote,
} from './Desk'
import type { BluePhase, CarPlate, Clue, DeckStep, FinkSolved, MemoStage, NoteLine, TablePhase } from './Desk'
import type { Ch5FlagsIn } from './flags'
import { emptyRun, gradeCh5 } from './grade'
import type { Ch5Run } from './grade'
import { RECORD_ZH, acceptedPost, blueFacts, evidenceCards, tableOutcome, tableSens, verdictOf } from './investigation'
import type { Ch5Replay, Claim, Strength, TableOutcome } from './investigation'
import { DrawerNote, HashPanel, MicroPanel } from './Panels'
import type { HashTry, MicroReq } from './Panels'
import { Ch5Plate, SidePortrait } from './Plates'
import type { Ch5Who } from './Plates'
import { taskR1, taskR2, taskR3, taskR4, taskR5, taskR5b, taskR6 } from './tasks'

export const CH5_STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '壹 拆開那張表' },
  { id: 1, code: '貳', label: '貳 樓下的車' },
  { id: 2, code: '參', label: '參 芬克的審查' },
  { id: 3, code: '肆', label: '肆 四點的會' },
]

/** 從第幾幕開始（1＝從頭）；中途存檔接續或開發跳轉時帶入當時的本局紀錄與通訊鍵狀態 */
export interface Ch5Start {
  act: 1 | 2 | 3 | 4
  run?: Ch5Run
  tell?: TellState
}

type View = 'deck' | 'lab' | 'doc20' | 'region' | 'hash' | 'car' | 'blue' | 'fink' | 'drawer' | 'meeting' | 'mimic' | 'call'
type Ev =
  | { k: 'demo' }
  | { k: 'gv7off' }
  | { k: 'bud' }
  | { k: 'rainer' }
  | { k: 'stack'; v: 'good' | '093' | '119' }
  | { k: 'hash'; r: HashTry }
  | { k: 'hashAuto' }
  | { k: 'intel'; v: Clue }
  | { k: 'classify'; v: 'GUARD' | 'HUNT' }
  | { k: 'video' }
  | { k: 'slots'; v: [string, string] }
  | { k: 'swap'; v: string }
  | { k: 'cell'; v: 'C' | 'P' }
  | { k: 'scatter' }
  | { k: 'stub' }
  | { k: 'tell' }
/** 通訊鍵（桌上的擴音電話）：hidden 還沒查到／已經講了；armed 亮著可以按；queued 按下了、撥號中，等這句話說完才接通；early／mid 已經告訴他 */
type Tell = TellState | 'queued'

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const remainLabel = (hhmm: string) => {
  const r = 21 * 60 - mins(hhmm)
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`
}
const progressOf = (hhmm: string) => Math.max(0, Math.min(1, (mins(hhmm) - mins('01:30')) / (mins('04:40') - mins('01:30'))))

const START_VIEW: Record<number, View> = { 1: 'deck', 2: 'hash', 3: 'blue', 4: 'drawer' }
const START_CLOCK: Record<number, string> = { 1: '01:34', 2: '02:45', 3: '02:58', 4: '03:45' }
const START_GOAL: Record<number, string> = { 1: '看海爾沒放出來的那一頁', 2: '示範名單：照格式拼出奧斯卡的編號', 3: '內部審查的芬克到了', 4: '提奧多打來了' }
const S_KEY: Record<Strength, 'STRONG' | 'WEAK' | 'NONE' | 'REVERSE'> = { strong: 'STRONG', weak: 'WEAK', none: 'NONE', reverse: 'REVERSE' }
const CLAIM_SHORT: Record<Claim, string> = { rigged: '她在幫他贏', unsure: '還看不出來', fair: '看不出她偏袒誰' }
const solvedOf = (out: TableOutcome): FinkSolved => ({ postTwo: out.postTwo, postOne: out.postOne, accepted: acceptedPost(out), same: out.sameSource, sens: tableSens(out) })

export function Ch5Workstation({ inputs, replay, start, onDone, onExitArchive }: { inputs: Ch5FlagsIn; replay: Ch5Replay; start?: Ch5Start; onDone: (run: Ch5Run) => void; onExitArchive?: () => void }) {
  void onExitArchive
  const eng = useEngine()
  const lab = useRLab()
  const labRef = useRef(lab)
  labRef.current = lab
  const engRef = useRef(eng)
  engRef.current = eng
  const from = start?.act ?? 1
  const rows = inputs.capturedRows
  const tier = inputs.capture
  const withEv4 = !inputs.reached20k
  /* 存檔裡沒有那晚的逐手紀錄：藍廳那一段只當練習，不對那晚的牌或發牌員下任何結論 */
  const noLog = replay.origin === 'demo-fallback'
  const facts = useMemo(() => blueFacts(replay.data.blue), [replay])
  const cards = useMemo(() => evidenceCards(sp5(), facts.strength, withEv4, noLog), [facts, withEv4, noLog])
  const cardOf = (id: string) => cards.find((c) => c.id === id) ?? cards[0]
  const tm = () => engRef.current.gsRef.current.timeMode
  const scaled = (sec: number) => (tm() === 'untimed' ? null : tm() === 'relaxed' ? sec * 2 : sec)
  const run = useRef<Ch5Run>({
    ...emptyRun(),
    ...(start?.run ?? {}),
    ev4: withEv4,
    blue: { exp: facts.exp, wins: facts.wins, sd: facts.sd, strength: facts.strength, claim: start?.run?.blue?.claim ?? null, origin: replay.origin },
  })

  const [view, setView] = useState<View>(START_VIEW[from])
  const [clock, setClock] = useState(START_CLOCK[from])
  const [step, setStep] = useState(from - 1)
  const [goal, setGoal] = useState(START_GOAL[from])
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
  /** 沒有配音：電話鈴、掛斷這類聲音都配一行看得到的字 */
  const cue = (sound: () => void, text: string) => {
    sound()
    showToast(text, 2600)
  }

  /* 場一：簡報總結頁 */
  const [deckStep, setDeckStep] = useState<DeckStep>('locked')
  /* 場二：附錄、開關、隱藏欄位 */
  const [page, setPage] = useState<0 | 1 | 2>(from >= 2 ? 2 : 0)
  const [mask, setMask] = useState(0)
  const maskRef = useRef(0)
  const [labelSrc, setLabelSrc] = useState(from >= 4)
  const [found, setFound] = useState({ r1: from >= 2, r2: from >= 2 })
  const [oscarLine, setOscarLine] = useState(false)
  /* 場三：帳戶清單、公文、擴音電話、三疊紙 */
  const [memo, setMemo] = useState<MemoStage>('list')
  const [bud, setBud] = useState(false)
  const [clip, setClip] = useState(!!run.current.clipLifted)
  const [gv7Note, setGv7Note] = useState(false)
  const [rainerKey, setRainerKey] = useState<'off' | 'lit' | 'dialing'>('off')
  const [regionOn, setRegionOn] = useState(from >= 2)
  const [stacks, setStacks] = useState(false)
  const [stackPicked, setStackPicked] = useState<string | null>(null)
  /* 場四 */
  const [hashFound, setHashFound] = useState(from >= 3)
  const [hashMisses, setHashMisses] = useState(run.current.hashMisses)
  const [clues, setClues] = useState<Clue[]>(run.current.intel)
  const [canBuy, setCanBuy] = useState(false)
  const [judge, setJudge] = useState(false)
  const [verdict, setVerdict] = useState<'GUARD' | 'HUNT' | null>(null)
  const [carPlate, setCarPlate] = useState<CarPlate>('il_sp5_06_laundry_window')
  const [dark, setDark] = useState(false)
  const [matchbox, setMatchbox] = useState(false)
  /* 場五、場六 */
  const [bluePhase, setBluePhase] = useState<BluePhase>('room')
  const [sheet, setSheet] = useState(false)
  const [video, setVideo] = useState(false)
  const [blueSolved, setBlueSolved] = useState(false)
  const [notebook, setNotebook] = useState<NoteLine[] | null>(null)
  const [writing, setWriting] = useState(false)
  const [turning, setTurning] = useState(false)
  const [nbClosed, setNbClosed] = useState(false)
  const [folderOpen, setFolderOpen] = useState(false)
  const [tablePhase, setTablePhase] = useState<TablePhase>('locked')
  const [fixed, setFixed] = useState<[string, string] | null>(null)
  const [flipped, setFlipped] = useState<string | null>(null)
  const [finkSolved, setFinkSolved] = useState<FinkSolved | null>(null)
  const [srcCard, setSrcCard] = useState(false)
  const [pointing, setPointing] = useState(false)
  const [srcDone, setSrcDone] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)
  /* 場七 */
  const [note, setNote] = useState<string | null>(null)
  const [importOn, setImportOn] = useState(false)
  const [annexLate, setAnnexLate] = useState(false)
  const [scatterOk, setScatterOk] = useState(false)
  const [scatterOpen, setScatterOpen] = useState(false)
  const [scored, setScored] = useState(false)
  const [stubs, setStubs] = useState(0)
  const stubsRef = useRef(0)
  const beatRef = useRef<'B02' | 'LATER'>(from >= 2 ? 'LATER' : 'B02')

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
  /** 等某一種事件；中間按了擴音電話就先接通再繼續等 */
  const waitFor = async <K extends Ev['k']>(s: Seq, k: K): Promise<Extract<Ev, { k: K }>> => {
    for (;;) {
      const e = await nextEv(s)
      if (e.k === k) return e as Extract<Ev, { k: K }>
      if (e.k === 'tell') await tellPoint(s)
    }
  }

  /* 通訊鍵：查到 0.978 之後，桌上的擴音電話亮著奧斯卡的名字；按下去撥號，等眼前這句話說完才接通 */
  const [tell, setTellState] = useState<Tell>(start?.tell ?? (from >= 3 ? 'armed' : 'hidden'))
  const tellRef = useRef<Tell>(tell)
  const setTell = (t: Tell) => {
    tellRef.current = t
    setTellState(t)
  }
  /** 那台車判斷完了沒：之前講＝early，之後講＝mid */
  const carDone = useRef(from >= 3)
  const freeAsk = useRef(run.current.tell === 'early')
  const pressComm = () => {
    if (tellRef.current !== 'armed') return
    setTell('queued')
    fire({ k: 'tell' })
  }
  const tellPoint = async (s: Seq) => {
    if (tellRef.current !== 'queued') return
    const when = carDone.current ? 'mid' : 'early'
    await s.say('CH5_T01', 'CH5_T02', 'CH5_T03', when === 'early' ? 'CH5_T04_EARLY' : 'CH5_T04_MID')
    run.current.tell = when
    setTell(when)
  }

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
  /** 芬克的鋼筆寫一行（A124 的手進畫面，寫完收走） */
  const pen = async (s: Seq, text: string) => {
    setNotebook((nb) => [...(nb ?? []), { text, key: `${Date.now()}-${text}` }])
    setWriting(true)
    await s.wait(Math.min(2600, 120 * text.length + 700))
    setWriting(false)
    await s.wait(250)
  }
  /** 每一幕開始寫一次中途存檔（按下還沒接通的通訊鍵，存成「還沒講」） */
  const checkpoint = (act: 2 | 3 | 4) =>
    saveCheckpoint(
      {
        act,
        run: run.current,
        tell: tellRef.current === 'queued' ? 'armed' : tellRef.current,
        chunks: [...priorChunks(), ...labRef.current.log],
        replaySig: replaySig(replay),
      },
      replay,
    )
  const settleTable = (out: TableOutcome) => {
    run.current.table = { slots: out.slots.map((c) => c.id), flipped: out.flipped.id, same: out.sameSource, postTwo: out.postTwo, postOne: out.postOne }
  }

  useSequence(async (s) => {
    audio.setRain('indoor')
    await s.wait(500)
    if (from <= 1) {
      /* ============================== 場一（尾）01:34 海爾沒放出來的那一頁 ============================== */
      await s.say('CH5_005C')
      setDeckStep('browse')
      await waitFor(s, 'demo')
      setDeckStep('found')
      await s.say('CH5_006')
      setDeckStep('pinned')
      audio.uiTick()
      await s.wait(500)
      await s.say('CH5_007', 'CH5_008', 'CH5_008A')

      /* ============================== 場二 01:36 奧斯卡來電、差在哪一欄 ============================== */
      beat('01:36', '奧斯卡打來了')
      setView('lab')
      setOscarLine(true)
      cue(() => audio.phoneRing(), '電話響了：奧斯卡・白鴿洗衣店')
      await s.wait(1400)
      await s.say('CH5_009', 'CH5_010', 'CH5_010A', 'CH5_010B', 'CH5_010C', 'CH5_010D', 'CH5_015', 'CH5_015A')
      cue(() => audio.phoneHangup(), '奧斯卡掛了電話')
      setOscarLine(false)
      await s.wait(600)
      await s.say('CH5_011')
      setGoal('R1：情報員和一般旅客，差在哪一欄')
      await runTask(s, taskR1(rows))
      setFound((f) => ({ ...f, r1: true }))
      await s.say(rows >= 280 ? 'CH5_012' : 'CH5_012_FEW')
      setHold(false)
      setPage(1)
      setGoal('附錄 B：海爾印的特徵摘要')
      await s.say('CH5_012A', rows >= 280 ? 'CH5_012B_CHECK' : 'CH5_012B_ONLY', 'CH5_013')
      setPage(2)
      setGoal('附錄 C：撥撥看，拿掉哪一欄差最多')
      await s.say('CH5_X02_GV7OFF')
      while (!(maskRef.current & 1)) await waitFor(s, 'gv7off')
      await s.wait(900)
      await s.say('CH5_X02B', 'CH5_013A')
      setGoal('R2：GV-7 和出差次數，誰解釋得多')
      await runTask(s, taskR2(rows))
      setFound((f) => ({ ...f, r2: true }))
      await s.say('CH5_014', 'CH5_014A', 'CH5_014B')
      setHold(false)

      /* ============================== 場三 02:05 GV-7 是誰的帳戶 ============================== */
      beatRef.current = 'LATER'
      beat('02:05', '在清單上找第四處的帳戶')
      setView('doc20')
      setMemo('list')
      await s.say('CH5_016', 'CH5_016A')
      await waitFor(s, 'bud')
      setBud(true)
      await s.say('CH5_017')
      setMemo('memo')
      setGoal('預算室的公文')
      audio.uiTick()
      await s.say('CH5_018')
      setMemo('stamp')
      audio.uiTick()
      await s.wait(900)
      await s.say('CH5_019', 'CH5_019A')
      setGv7Note(true)
      await s.say('CH5_019B', 'CH5_019C', 'CH5_019D')
      setGoal('按桌上的擴音電話，叫醒處長')
      setRainerKey('lit')
      await waitFor(s, 'rainer')
      setRainerKey('dialing')
      cue(() => audio.phoneRing(), '撥號中……')
      await s.wait(2200)
      setRainerKey('off')
      beat('02:35', '賴納處長進門了')
      await s.wait(700)
      await s.say('CH5_020', 'CH5_020A', 'CH5_020B')
      setView('region')
      await s.say('CH5_021')
      setGoal('R3：被點名的人裡，有幾成是我們的人')
      await runTask(s, taskR3())
      setRegionOn(true)
      await s.say('CH5_022')
      setHold(false)
      setGoal('推一疊給賴納')
      setStacks(true)
      const st = await waitFor(s, 'stack')
      setStackPicked(st.v)
      run.current.b05 = st.v
      if (st.v === '093') await s.say('CH5_023_WRONG')
      else if (st.v === '119') await s.say('CH5_023_119')
      await s.say('CH5_023_GOOD', 'CH5_023_GOOD2', 'CH5_023_GOOD3', 'CH5_023A')
      setStacks(false)
    }

    /* ============================== 場四 02:45 示範名單、02:50 樓下的車 ============================== */
    if (from <= 2) {
      beatRef.current = 'LATER'
      setStep(1)
      checkpoint(2)
      beat('02:45', '示範名單：照格式拼出奧斯卡的編號')
      setView('hash')
      await s.say('CH5_024', 'CH5_025', 'CH5_025A', 'CH5_025C', 'CH5_025D')
      let misses = 0
      for (;;) {
        const e = await nextEv(s)
        if (e.k === 'hash') {
          if (e.r.hits > 0) break
          misses += 1
          setHashMisses(misses)
          run.current.hashMisses = misses
          if (misses === 3) showToast('米洛把格式放大貼在螢幕邊。')
        } else if (e.k === 'hashAuto') {
          run.current.hashAuto = true
          await s.say('CH5_X06_AUTO')
          break
        }
      }
      setHashFound(true)
      audio.shutterClick()
      await s.say('CH5_026', 'CH5_027', 'CH5_X27_KEY', 'CH5_X27_ADA')
      setTell('armed')
      cue(() => audio.uiTick(), '桌上的擴音電話亮了：奧斯卡・白鴿洗衣店')

      beat('02:50', '樓下的車：來抓他，還是來看著他？')
      setView('car')
      setCarPlate('il_sp5_06_laundry_window')
      audio.setRain('street')
      audio.setMusic(['duty', 2])
      await s.wait(900)
      /* 車出現之前就按了的，先接通再讓奧斯卡開口 */
      await tellPoint(s)
      await s.say(run.current.tell === 'early' ? 'CH5_028_TOLD' : 'CH5_028')
      setCarPlate('il_sp5_03_car_outside')
      await s.say('CH5_029')
      setGoal('最多查三條線索，再判斷那台車')
      let warned = false
      /* 先講的話，奧斯卡自己盯著街上：「請奧斯卡自己看」那一條不算次數 */
      const paid = () => run.current.intel.length - (freeAsk.current && run.current.intel.includes('ask') ? 1 : 0)
      const tellEarly = async () => {
        if (tellRef.current !== 'queued') return
        setCanBuy(false)
        setJudge(false)
        await tellPoint(s)
        freeAsk.current = true
        if (!run.current.intel.includes('ask')) {
          run.current.intel = [...run.current.intel, 'ask']
          setClues(run.current.intel)
          await s.say('CH5_T05_FREE')
        }
        showToast('奧斯卡自己盯著街上，他報的這一條不算次數。')
      }
      if (run.current.tell === 'early') {
        freeAsk.current = true
        showToast('奧斯卡自己盯著街上，他報的這一條不算次數。')
      }
      await tellEarly()
      setCanBuy(paid() < 3)
      setJudge(true)
      for (;;) {
        const e = await nextEv(s)
        if (e.k === 'tell') {
          await tellEarly()
          setCanBuy(paid() < 3)
          setJudge(true)
        } else if (e.k === 'intel') {
          if (run.current.intel.includes(e.v)) continue
          run.current.intel = [...run.current.intel, e.v]
          setClues(run.current.intel)
          setCanBuy(false)
          setJudge(false)
          const free = e.v === 'ask' && run.current.tell === 'early'
          await s.say(e.v === 'cam' ? 'CH5_030_CAM' : e.v === 'log' ? 'CH5_031_LOG' : free ? 'CH5_T05_FREE' : 'CH5_032_ASK')
          await tellEarly()
          setCanBuy(paid() < 3)
          setJudge(true)
        } else if (e.k === 'classify') {
          if (run.current.intel.length < 2 && !warned) {
            warned = true
            setJudge(false)
            await s.say('CH5_X15_ONE')
            await tellEarly()
            setCanBuy(paid() < 3)
            setJudge(true)
            continue
          }
          run.current.classify = e.v
          setVerdict(e.v)
          break
        }
      }
      carDone.current = true
      setCanBuy(false)
      setJudge(false)
      if (run.current.classify === 'HUNT') await s.say('CH5_X15_HUNT')
      setGoal('他走進一樓了')
      await s.say('CH5_033_DOOR')
      const m1 = await runMicro(
        s,
        '他走進一樓了，叫奧斯卡：',
        [
          { id: 'STAY', label: '照常下樓，讓他看你烘衣服' },
          { id: 'DARK', label: '關燈，假裝沒人' },
          { id: 'WATER', label: '從後門出去，沿著運河走' },
        ],
        5,
        'WATER',
      )
      run.current.carOutcome = m1.id as Ch5Run['carOutcome']
      run.current.micro1Timeout = m1.timeout
      if (m1.timeout) await s.say('CH5_034_TIMEOUT')
      if (m1.id === 'STAY') setCarPlate('il_sp5_05_night_shift')
      if (m1.id === 'DARK') setDark(true)
      if (m1.id === 'WATER') setCarPlate('il_sp5_04_canal_umbrella')
      await s.say(m1.id === 'STAY' ? (run.current.tell === 'early' ? 'CH5_034_STAY_TOLD' : 'CH5_034_STAY') : m1.id === 'DARK' ? 'CH5_034_DARK' : 'CH5_034_WATER')
      setDark(false)
      setCarPlate('il_sp5_05_night_shift')
      await s.wait(700)
      setMatchbox(true)
      await s.wait(900)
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
      setMatchbox(false)
      await tellPoint(s)
    }

    /* ============================== 場五 02:58 芬克的審查：藍廳 ============================== */
    if (from <= 3) {
      carDone.current = true
      setStep(2)
      checkpoint(3)
      beat('02:58', '內部審查的芬克到了')
      setView('blue')
      setBluePhase('room')
      audio.setRain('indoor')
      audio.setMusic(['duty', 1])
      await s.wait(600)
      await s.say('CH5_036A')
      setBluePhase('fink')
      await s.wait(500)
      await s.say('CH5_036C')
      setBluePhase('desk')
      await s.wait(2000)
      await s.say('CH5_036E')
      if (noLog) {
        setSheet(true)
        setVideo(true)
        await s.wait(700)
        await s.say('CH5_X01_DEMO', 'CH5_X07_DEMO_VERA', 'CH5_X07_DEMO_FINK')
        setGoal('R4（練習）：用訓練牌局算，照規矩發牌大概會贏幾手')
        await runTask(s, taskR4(replay))
        setBlueSolved(true)
        setHold(false)
        await s.wait(600)
        await s.say('CH5_X08_DEMO_FINK')
        setNotebook([])
        await pen(s, '藍廳：沒有紀錄')
        setTurning(true)
        await s.wait(1600)
        setTurning(false)
        setNotebook([])
      } else {
        setSheet(true)
        await s.wait(1200)
        await s.say(facts.kept.length > 0 ? 'CH5_X07_KEPT_VERA' : 'CH5_X07_NOKEPT_VERA')
        setVideo(true)
        setGoal('點袖扣鏡頭錄影，看那晚發牌的手')
        await waitFor(s, 'video')
        await s.wait(400)
        await s.say(inputs.askedNoor ? 'CH5_036D_ASKED' : 'CH5_036D_NEW', 'CH5_036B')
        setGoal('R4：一手一手算，照規矩發牌他大概會贏幾手')
        await runTask(s, taskR4(replay))
        setBlueSolved(true)
        setHold(false)
        await s.wait(900)
        setGoal('回答芬克：這十二手說了什麼？')
        const claim = (await s.ask(
          [
            { id: 'rigged', label: '她在幫他贏。' },
            { id: 'unsure', label: '有差距，可是這點差距手氣也做得到，還看不出來。' },
            { id: 'fair', label: '看不出她偏袒誰。' },
          ],
          '回答芬克',
        )) as Claim
        run.current.blue.claim = claim
        const S = S_KEY[facts.strength]
        /* 芬克照玩家的話記，再寫自己的那一行；差距再大也不替玩家改口 */
        setNotebook([])
        await pen(s, `柯倫：${CLAIM_SHORT[claim]}`)
        await s.say(`CH5_X08_${S}_${claim.toUpperCase()}`)
        await pen(s, `芬克：${RECORD_ZH[facts.strength]}`)
        if (facts.strength === 'strong') await s.say('CH5_X08_STRONG_ASK')
      }
      await tellPoint(s)

      /* ============================== 場六 03:22 卡本身：船東為什麼請他上晚宴 ============================== */
      beat('03:22', '船東為什麼請他上晚宴')
      setView('fink')
      setFixed(null)
      setFlipped(null)
      setNbClosed(false)
      setNotebook((nb) => nb ?? [])
      setTurning(true)
      await s.wait(1500)
      setTurning(false)
      setNotebook([])
      await s.say('CH5_039', 'CH5_040', 'CH5_040A')
      setFolderOpen(true)
      audio.uiTick()
      await s.wait(500)
      if (withEv4) await s.say('CH5_X09_EV4_MILO')
      await s.say('CH5_X09_SLOTS')
      setGoal('挑兩張證據放進夾子；放定之前可以換')
      setTablePhase('pick')
      let slots: [string, string] = ['', '']
      for (;;) {
        const e = await nextEv(s)
        if (e.k === 'tell') {
          setTablePhase('locked')
          await tellPoint(s)
          setTablePhase('pick')
        } else if (e.k === 'slots') {
          slots = e.v
          break
        }
      }
      setFixed(slots)
      setTablePhase('locked')
      let out = tableOutcome(cardOf(slots[0]), cardOf(slots[1]))
      if (out.sameSource) {
        await s.say('CH5_041')
        setFlipped(out.flipped.id)
        audio.uiTick()
        await s.wait(1100)
        await s.say('CH5_041B')
        setGoal('芬克翻過去一張：怎麼回應？')
        const b09 = await s.ask(
          [
            { id: 'worst', label: '那就只算剩下這張' },
            { id: 'swap', label: '會還沒開，我換一張上來' },
            { id: 'refuse', label: '這是兩件事，兩張都要算' },
          ],
          '回應芬克',
        )
        run.current.b09 = b09 as Ch5Run['b09']
        if (b09 === 'swap') {
          await s.say('CH5_X09_SWAP_FINK')
          for (;;) {
            setGoal('從盤子裡換一張上來')
            setTablePhase('swap')
            const e = await waitFor(s, 'swap')
            const gone = out.flipped.id
            slots = slots.map((id) => (id === gone ? e.v : id)) as [string, string]
            setFlipped(null)
            setFixed(slots)
            setTablePhase('locked')
            out = tableOutcome(cardOf(slots[0]), cardOf(slots[1]))
            if (!out.sameSource) {
              await s.say('CH5_X09_SWAP_OK')
              break
            }
            await s.say('CH5_X09_SWAP_SAME')
            setFlipped(out.flipped.id)
            audio.uiTick()
            await s.wait(1100)
            /* 換上來的還是同一夥：再翻一次，盤子裡還有不同來源的卡就讓她再換，沒有了就只算剩下那張 */
            const left = cards.filter((c) => !c.off && !slots.includes(c.id) && c.src !== out.left.src)
            if (left.length === 0) break
          }
        } else if (b09 === 'refuse') await s.say('CH5_X09_REFUSE_FINK')
      } else {
        run.current.b09 = 'indep'
        await s.say('CH5_X09_INDEP')
      }
      settleTable(out)
      setGoal('R5：兩張都算，和只留一張')
      await runTask(s, taskR5(out))
      setFinkSolved(solvedOf(out))
      setHold(false)
      await s.wait(600)
      await s.say(`CH5_043_${verdictOf(acceptedPost(out))}`, 'CH5_043')
      setGoal('打開隱藏欄位 label_src')
      await runTask(s, taskR5b())
      setLabelSrc(true)
      setSrcCard(true)
      setHold(false)
      if (!run.current.circularEarly) {
        await s.say('CH5_X09_POINT')
        setGoal('表上哪一格不對勁？點那一格')
        setPointing(true)
        let toldC = false
        for (;;) {
          const e = await waitFor(s, 'cell')
          if (e.v === 'P') break
          if (!toldC) {
            toldC = true
            setPointing(false)
            await s.say('CH5_X09_POINT_C')
            setPointing(true)
          }
        }
        setPointing(false)
        await s.say('CH5_044_LATE')
      } else await s.say('CH5_044_EARLY')
      setSrcDone(true)
      await s.say('CH5_045')
      setWriting(true)
      await s.wait(1100)
      setWriting(false)
      setNbClosed(true)
      await s.wait(900)
      await tellPoint(s)
    }

    /* ============================== 場七 03:45 提奧多、04:00 四點的會 ============================== */
    carDone.current = true
    setStep(3)
    checkpoint(4)
    if (from === 4) {
      /* 接續：桌上兩張卡照存檔還原（沒有紀錄就用兩個不同來源的那一組） */
      const ids = (run.current.table?.slots ?? ['EV-2', 'EV-3']).filter((id) => !cardOf(id).off)
      settleTable(ids.length === 2 ? tableOutcome(cardOf(ids[0]), cardOf(ids[1])) : tableOutcome(cardOf('EV-2'), cardOf('EV-3')))
    }
    beat('03:45', '提奧多打來了')
    setView('drawer')
    cue(() => audio.phoneRing(), '電話響了：提奧多・醫院病房')
    await s.wait(1400)
    await s.say('CH5_046', 'CH5_047', 'CH5_048')
    await s.say(inputs.sp2Tie !== 'NAVY' ? 'CH5_049_SELF' : 'CH5_049_PICKED')
    cue(() => audio.phoneHangup(), '提奧多掛了電話')
    setGoal('把提奧多說的寫成一張便條，收進二十面骰旁的抽屜')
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
    await tellPoint(s)

    beat('04:00', '賴納下樓來開會')
    setView('meeting')
    await s.wait(1600)
    await s.say('CH5_050', 'CH5_051', 'CH5_052', 'CH5_053')
    setImportOn(true)
    if (!run.current.clipLifted) setAnnexLate(true)
    await s.say('CH5_054', 'CH5_055')
    setView('mimic')
    await s.say('CH5_056', 'CH5_056A')
    setGoal('先點散布圖：複製品跟紅隼打的分數一樣嗎？')
    setScatterOk(true)
    await waitFor(s, 'scatter')
    await s.wait(900)
    setGoal('R6：用複製品算克羅爾補登 0 到 3 筆的分數')
    await runTask(s, taskR6())
    setScored(true)
    setHold(false)
    setGoal('把存根一張一張拖到克羅爾的檔案上')
    while (stubsRef.current < 3) await waitFor(s, 'stub')
    await s.wait(900)
    await s.say('CH5_057', 'CH5_058', 'CH5_059', 'CH5_060')
    await tellPoint(s)

    /* ============================== 場八 04:25 最安靜的一通電話 ============================== */
    const told = tellRef.current === 'early' || tellRef.current === 'mid'
    if (!told) run.current.tell = 'late'
    setTell('hidden')
    beat('04:25', '打給奧斯卡')
    setView('call')
    audio.setRain('street')
    audio.setMusic(null) // 最安靜的一通電話：只留雨聲
    cue(() => audio.phoneRing(), '撥號中……')
    await s.wait(1600)
    const t = run.current.table
    const verdict = verdictOf(t ? (t.same ? t.postOne : t.postTwo) : 1)
    const S4 = S_KEY[facts.strength]
    await s.say('CH5_061', 'CH5_062', 'CH5_063', ...(told ? [] : ['CH5_064', 'CH5_064A']), 'CH5_065', `CH5_X66_${verdict}`, 'CH5_067', ...(noLog ? [] : [`CH5_X64_${S4}`, `CH5_X08_OSCAR_${S4}`]), 'CH5_066', 'CH5_066A', 'CH5_067B', 'CH5_067C', 'CH5_067D')
    const b14 = await s.ask(
      [
        { id: 'A', label: '剩下的三成，我會一筆一筆盯著。' },
        { id: 'B', label: '你可以說不，我等你。' },
        { id: 'C', label: '這次你從前門進去。' },
      ],
      '對奧斯卡說',
    )
    run.current.b14 = b14 as Ch5Run['b14']
    await s.say(`CH5_068_${b14}`)
    await s.say(`CH5_069_${gradeCh5(run.current).oscar}`)
    await s.say('CH5_070')
    // 奧斯卡接著說「已經 4 點 40 分了」
    setClock('04:40')
    await s.say('CH5_070A')
    cue(() => audio.phoneHangup(), '奧斯卡掛了電話')
    await s.wait(900)
    onDone(run.current)
  }, [])

  /* ---------------------------------------------------------------- 右欄主相框：依說話者切換 */
  const [who, setWho] = useState<Ch5Who | 'OSCAR'>(from === 3 ? 'MILO' : 'MILO')
  const sp = eng.line?.speaker
  useEffect(() => {
    if (view === 'call') setWho('OSCAR')
    else if (sp === 'MILO' || sp === 'RAINER' || sp === 'FINK' || sp === 'TEODOR') setWho(sp)
    else if (sp === 'OSCAR') setWho('OSCAR')
  }, [sp, view])

  const writingR = !!lab.task
  const showR = writingR || hold
  const choosing = !!eng.choice || !!micro
  const compact = choosing || judge
  const focus: WorkstationFocus = writingR ? 'center' : choosing ? 'right' : 'left'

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
      showToast('label_src：C 公開確認、P 專屬來源。')
    }
    setLabelSrc((v) => !v)
  }
  const notesWall = (
    <>
      <WallNote tilt={-1.5} tone="#D9D1C1">驗證表：抓到 {rows} 列</WallNote>
      <WallNote tilt={1.2} tone="#CFC6B4">
        比米洛早一秒的人：從子午線號連出來
      </WallNote>
      {deckStep === 'pinned' && (
        <WallNote tilt={-0.8} tone="#C9B27A" testid="ch5-demo-pinned">
          {DEMO_LINE}
        </WallNote>
      )}
    </>
  )

  const DESK_VIEWS: View[] = ['deck', 'lab', 'doc20', 'region', 'hash', 'fink', 'mimic']
  const leftInner =
    view === 'deck' ? (
      <DeckPanel n={rows} tier={tier} step={deckStep} onFound={() => fire({ k: 'demo' })} wall={notesWall} />
    ) : view === 'lab' ? (
      <LabPanel n={rows} tier={tier} page={page} mask={mask} onToggle={onToggle} labelSrc={labelSrc} onLabelSrc={onLabelSrc} found={found} />
    ) : view === 'doc20' ? (
      <GreyGullPanel
        stage={memo}
        picked={bud}
        onPick={() => fire({ k: 'bud' })}
        clipLifted={clip}
        onLift={() => {
          setClip((v) => !v)
          run.current.clipLifted = true
        }}
        bottomNote={
          gv7Note ? (
            <WallNote tilt={-1.2} tone="#C9B27A" testid="ch5-gv7-note">
              GV-7：第四處情報員共用的訂票帳戶
            </WallNote>
          ) : undefined
        }
      />
    ) : view === 'region' ? (
      <RegionCard revealed={regionOn} stacks={stacks} picked={stackPicked} onStack={(v) => fire({ k: 'stack', v })} />
    ) : view === 'hash' ? (
      <HashPanel found={hashFound} misses={hashMisses} onTry={(r) => fire({ k: 'hash', r })} autoAvailable={hashMisses >= 3 && !hashFound} onAuto={() => fire({ k: 'hashAuto' })} />
    ) : view === 'car' ? (
      <CarScenePanel plate={carPlate} clues={clues} canBuy={canBuy} onClue={(v) => fire({ k: 'intel', v })} judge={judge} onJudge={(v) => fire({ k: 'classify', v })} verdict={verdict} dark={dark} matchbox={matchbox} rocheNoticed={inputs.rocheGuardsNoticed} />
    ) : view === 'blue' ? (
      <BlueDeskPanel phase={bluePhase} replay={replay} sheet={sheet} video={video} onVideo={() => fire({ k: 'video' })} solved={blueSolved} notebook={notebook} writing={writing} turning={turning} />
    ) : view === 'fink' ? (
      <div className="flex h-full min-h-0 flex-col gap-2">
        <div className="min-h-0 flex-1">
          <FolderPanel cards={cards} phase={tablePhase} fixed={fixed} flipped={flipped} solved={finkSolved} onConfirm={(v) => fire({ k: 'slots', v })} onSwap={(v) => fire({ k: 'swap', v })} open={folderOpen} compact={showR} closed={nbClosed} />
        </div>
        {srcCard && (
          <LabelSrcCard
            pointing={pointing}
            done={srcDone}
            flash={flash}
            compact={showR}
            onCell={(row) => {
              audio.uiTick()
              if (row === 'C') {
                setFlash(`C${Date.now() % 2}`)
                window.setTimeout(() => setFlash(null), 520)
              }
              fire({ k: 'cell', v: row })
            }}
          />
        )}
      </div>
    ) : view === 'drawer' ? (
      <DrawerNote text={note} />
    ) : view === 'meeting' ? (
      <div className="relative h-full min-h-0 overflow-hidden bg-[#0B0F14]" data-testid="ch5-meeting">
        <Img path={ART.office} className="absolute inset-0 h-full w-full object-cover" />
        <motion.span className="absolute left-[93.2%] top-[73%] h-[1.1%] w-[2.2%] rounded-full bg-[#F0A24B]" initial={{ opacity: 1 }} animate={{ opacity: [1, 0.3, 1, 0.2] }} transition={{ duration: 1.6 }} style={{ boxShadow: '0 0 14px 6px rgba(240,162,75,0.6)' }} data-testid="ch5-lift-light" />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(8,12,16,0.1), rgba(8,12,16,0.7))' }} />
        {importOn && (
          <div className="absolute inset-x-3 bottom-3">
            <ImportTool annex={annexLate} />
          </div>
        )}
      </div>
    ) : view === 'mimic' ? (
      <KrollPanel
        scatter={scatterOk}
        scatterOpen={scatterOpen}
        onScatter={() => {
          setScatterOpen(true)
          audio.uiTick()
          fire({ k: 'scatter' })
        }}
        stubs={stubs}
        scored={scored}
        compact={showR}
        onStub={() => {
          if (stubsRef.current >= 3) return
          stubsRef.current += 1
          setStubs(stubsRef.current)
          audio.uiTick()
          fire({ k: 'stub' })
        }}
        importTool={<ImportTool annex={annexLate} inline />}
      />
    ) : (
      <motion.div className="relative h-full w-full overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6 }} data-testid="ch5-call">
        <Ch5Plate id="il_sp5_06_laundry_window" kenBurns={0.06} className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(8,12,16,0.15), rgba(8,12,16,0.55))' }} />
      </motion.div>
    )

  const left = DESK_VIEWS.includes(view) ? (
    <div className="relative h-full min-h-0 overflow-hidden bg-[#070B10]">
      <Img
        path={ART.woodDesk}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.28]"
        style={{ filter: 'saturate(0.42) brightness(0.58) contrast(1.08)' }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(78% 76% at 50% 45%, rgba(14,21,28,0.12) 0%, rgba(7,11,16,0.74) 100%)' }}
      />
      <div className="relative z-10 h-full min-h-0">{leftInner}</div>
    </div>
  ) : (
    leftInner
  )

  const oscarPlace = view === 'call' || oscarLine || view === 'car'
  const portrait =
    who === 'OSCAR' ? (
      <div className="relative">
        <OscarPortrait compact={compact} />
        {oscarPlace && <span className="pointer-events-none absolute left-3 top-3 bg-[#0D141A]/85 px-2 py-[2px] font-serif-tc text-[12px] tracking-[0.16em] text-[#E4DFD4]" data-testid="ch5-oscar-place">白鴿洗衣店</span>}
      </div>
    ) : (
      <SidePortrait who={who} compact={compact} />
    )

  const call = view === 'call'
  const keyOn = (tell === 'armed' || tell === 'queued') && !call
  const rightActions = (
    <>
      {micro && <MicroPanel req={micro} onPick={(id) => microRes.current?.(id)} />}
      {rainerKey !== 'off' && !micro && <Speakerphone lit label="賴納處長・家裡" dialing={rainerKey === 'dialing'} onPress={() => fire({ k: 'rainer' })} testid="ch5-speaker-rainer" />}
      {keyOn && !micro && rainerKey === 'off' && <Speakerphone lit label="奧斯卡・白鴿洗衣店" dialing={tell === 'queued'} onPress={pressComm} testid="ch5-comm-key" />}
    </>
  )
  const sceneSub = call ? '白鴿洗衣店・二樓' : `距晚宴 ${remainLabel(clock)}`

  return (
    <WorkstationShell
      title={call ? `${clock}・電話` : '2304 室・夜班'}
      subtitle="11 月 22 日 星期日"
      focus={focus}
      writingR={showR}
      hideCenter={!showR}
      leftLabel={call ? '白鴿洗衣店' : '桌面'}
      left={left}
      goal={goal}
      clock={<SceneClock label={clock} sub={sceneSub} progress={progressOf(clock)} />}
      portraitCompact={compact}
      portrait={portrait}
      statusNote={writingR ? <span className="font-serif-tc text-[12px] text-[#8E9BA3]">寫程式時，劇情會停在這裡等妳</span> : undefined}
      toast={toast}
      rightActions={rightActions}
      dossierSteps={choosing || call ? undefined : CH5_STEPS}
      dossierIndex={step}
      dossierCompact={compact}
      subtitleIdleText={goal}
    />
  )
}
