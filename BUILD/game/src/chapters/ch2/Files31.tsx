// CH2 3.1《十四份檔案》SC2-05～11 的工作站段落（取代舊的 R1～R3、CH2_021～040 與三條滑桿）。
// 三螢幕：左＝簡報第五頁，中＝R，右＝十二週旅客數 → 局內推演 → 標記名單；擴音一直開著。
// 每週平均 → 盲查（可重抽，保留第一張存根）→ 照賣方數字標記 → 取出查得完的 → 桌上翻十四份 → 回報處長
// →（撤回／加試 1%／換一批旅客／問簡報上怎麼寫）→ 翻回第五頁 → 登船 → 奧斯卡那邊另一支電話 → 回牆前點安布拉原單 →「先別收」。
// 整段是一支可以從頭重跑的腳本：做過的事都記在 gs.ch2.k31，重跑時跳過；讀檔只重播當句。
import { motion } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { SceneClock } from '../../components/Comms'
import { WorkstationShell } from '../../components/WorkstationShell'
import type { DossierStep } from '../../components/WorkstationShell'
import { ABORT, Seq, useEngine, useSequence } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import type { RTask } from '../../rlab/tasks'
import { ch2Env, describeCh2, sp2 } from './data'
import { DeskHud } from './DeskStage'
import { FileDesk31 } from './FileDesk31'
import type { Near, StubRow } from './FileDesk31'
import type { Action31 } from './folders31'
import { HarbourBoard } from './HarbourBoard'
import { BEATS, CAP, SAID, SELLER, STRESS, blindBeat, blindDraw, describeK31Env, foldersOf, k31Chunks, k31Env, newRound, nextWeek, printOf, stressed, stubOf, takeBeat, taskBlind, taskMark, taskSize, taskTake, weekOf, zerosIn } from './k31'
import type { Beat, Cue, Decision, K31Round, K31State } from './k31'
import { k31Resume } from './k31flow'
import { DeckSheet } from './KestrelDeck'
import { blindQueue } from './kestrel31'
import { drain, enqueue, heard, k31Of, once, patchK31, play } from './k31play'
import type { PlayHooks } from './k31play'
import { init32 } from './n32'
import { saveCh2Checkpoint } from './start'
import './k31.css'

type Scene = 'ws' | 'desk' | 'wall'
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
type Right = 'weeks' | 'sim' | 'flagged'
type Ending = null | 'p5' | 'sail' | 'gone' | 'back'

const STEPS: DossierStep[] = [
  { id: 0, code: '壹', label: '壹 平常一週多少人' },
  { id: 1, code: '貳', label: '貳 盲查十四份' },
  { id: 2, code: '參', label: '參 照賣方數字試一次' },
  { id: 3, code: '肆', label: '肆 十四份檔案' },
]
const clockProgress = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h * 60 + m - 19 * 60) / (21 * 60 + 10 - 19 * 60)
}

export function Files31() {
  const eng = useEngine()
  const lab = useRLab()
  const engRef = useRef(eng)
  engRef.current = eng
  const labRef = useRef(lab)
  labRef.current = lab
  const k = eng.gs.ch2.k31
  const rows = useMemo(() => sp2().travel_weeks.rows.map((r) => ({ week: r.week, travelers: r.travelers })), [])

  // 這一段的終端只有每週旅客數（不帶舊 list_size、藍本或任何核對資料）
  useLayoutEffect(() => {
    labRef.current.resetEnv(k31Env(rows), { describe: describeK31Env })
  }, [rows])
  // 進度一變就存（R 未通過的次數接在讀檔前累計的後面）
  const failBase = useRef(k.fails)
  useEffect(() => {
    const g = engRef.current.gsRef.current
    if (g.phase !== 'CH2_WS_KESTREL') return
    saveCh2Checkpoint('CH2_WS_KESTREL', { ...g.ch2, k31: { ...g.ch2.k31, fails: failBase.current + labRef.current.fails } })
  }, [k, lab.fails])

  const [scene, setScene] = useState<Scene>('ws')
  const [right, setRight] = useState<Right>('weeks')
  const [step, setStep] = useState(0)
  const [clock, setClockState] = useState('19:20')
  // 加試、換週與讀檔都不讓時鐘倒退
  const setClock = (t: string) => setClockState((c) => (t > c ? t : c))
  const [ending, setEnding] = useState<Ending>(null)
  const [near, setNearState] = useState<Near>(null)
  const nearRef = useRef<Near>(null)
  const p5Wait = useRef<(() => void) | null>(null)
  const setNear = useCallback((n: Near) => {
    nearRef.current = n
    setNearState(n)
    if (n === 'p5') {
      p5Wait.current?.()
      p5Wait.current = null
    }
  }, [])
  const [deskBusy, setDeskBusyState] = useState(false)
  const deskBusyRef = useRef(false)
  const setDeskBusy = (v: boolean) => {
    deskBusyRef.current = v
    setDeskBusyState(v)
  }
  const [deskLive, setDeskLive] = useState(false)
  const deskLiveRef = useRef(false)
  const deskDone = useRef<(() => void) | null>(null)
  const backWait = useRef<(() => void) | null>(null)
  const tailWait = useRef<(() => void) | null>(null)
  const keepWait = useRef<(() => void) | null>(null)
  const tailDone = useRef(false)
  const [toast] = useState<string | null>(null)
  /** 處長翻東西（那一疊、簡報）：紙掀一角再落下，翻完才接下一句（R2 拿掉處長的手） */
  const [riffle, setRiffle] = useState<null | 'pile' | 'brief'>(null)

  const K = () => k31Of(engRef.current)
  const lastRi = () => K().rounds.length - 1
  const patchRound = (ri: number, p: Partial<K31Round> | ((r: K31Round) => Partial<K31Round>), cues: Cue[] = []) =>
    patchK31(engRef.current, (x) => ({
      rounds: x.rounds.map((r, i) => (i === ri ? { ...r, ...(typeof p === 'function' ? p(r) : p) } : r)),
      ...enqueue(engRef.current, x, cues),
    }))

  // ---------------------------------------------------------------- 演出細節（每句開口前後）
  const ringFresh = useRef(true)
  const hooks: PlayHooks = {
    before: async (_beat, _i, id) => {
      // 第十三份：舊照露出、雨聲留著，停一下才問（這一段沒有配樂可收）
      if (id === 'CH2_K092') await wait(700)
      // 答「有」之後留原本的空白再接
      if (id === 'CH2_K095') await wait(1400)
      // 處長先把那一疊翻完，才問剩下的人；簡報也是翻完才說「沒寫」
      if (id === 'CH2_K111' || id === 'CH2_K142') {
        audio.paperFlip()
        setRiffle(id === 'CH2_K111' ? 'pile' : 'brief')
        await wait(650)
        setRiffle(null)
      }
      // K152 定稿：奧斯卡拿起另一支電話撥出去（不是來電）：回鈴音，不用來電鈴聲
      if (id === 'CH2_K152' && ringFresh.current) audio.ringback()
      if (id === 'CH2_K143') {
        setEnding('sail')
        await wait(650)
        setEnding('gone')
      }
    },
  }

  const runTask = async (s: Seq, t: RTask) => {
    labRef.current.clearStage()
    return await s.until(labRef.current.request({ ...t, noLog: true }))
  }
  const onBackwards = useCallback(() => {
    const e = engRef.current
    if (heard(e, 'backwards')) return
    patchK31(e, (x) => ({ heard: [...x.heard, 'backwards'] }))
    e.say(BEATS.backwards[0], { auto: false }).catch(() => undefined)
  }, [])

  // ---------------------------------------------------------------- 主線
  useSequence(async (s) => {
    const e = engRef.current
    audio.setRain('indoor')
    ringFresh.current = !K().queue.some((q) => q.beat === 'ring')
    // 舊存檔：K158 已播完 → 直接接 3.2（不重取原單、不重問「在嗎」、不再播 K158）
    if (!(K().ambraHold && heard(e, 'keep'))) {
      await s.wait(500)
      // 3.0 的舊存檔：已經坐下、還沒有初判（不播 leave，不重走）
      if (!K().verdict || !heard(e, 'request')) await k31Resume(s, e, true)

      // ---- 壹：平常一週多少人
      setRight('weeks')
      if (!K().size) {
        await play(s, e, [once('mean')])
        labRef.current.exec('head(travel_weeks)', '十四份檔案｜先看資料', { record: false })
        const code = await runTask(s, taskSize(rows))
        patchK31(e, { size: code })
      }
      // 平均算出來就攤推演紙（共幾人、含己方幾人），台詞之後直接抽
      setRight('sim')
      await play(s, e, [once('seven'), once('printer')])
      setClock('19:30')
      await play(s, e, [once('mix')])
      if (!K().rounds.length) patchK31(e, { rounds: [newRound(1, SELLER)] })

      // ---- 每一輪
      for (;;) {
        const ri = lastRi()
        const R = () => K().rounds[ri]
        setScene('ws')
        setEnding(null)
        // 貳：盲查（加試輪沿用同週，不再盲查）
        if (!R().blindDone) {
          setStep(1)
          setRight('sim')
          let redraw = false
          for (;;) {
            const r = R()
            if (!r.blind.length || redraw) {
              const repeat = r.blind.length ? Math.max(...r.blind.map((b) => b.repeat)) + 1 : 0
              const code = await runTask(s, taskBlind(r.week, repeat, r.blind.at(-1)?.code))
              const d = blindDraw(r.week, repeat, code)
              const b = blindBeat(d, zerosIn(K().rounds))
              audio.uiTick()
              patchRound(ri, (x) => ({ blind: [...x.blind, d] }), b ? [once(b, `r${ri}:b${repeat}:${b}`)] : [])
              redraw = false
            }
            await drain(s, e, hooks)
            const c = await s.ask(
              [
                { id: 'again', label: '再抽一次', sub: '同一週、另一種亂序；第一張存根留著' },
                { id: 'keep', label: '留著第一張存根，往下' },
              ],
              '盲查存根',
            )
            if (c === 'keep') {
              patchRound(ri, { blindDone: true })
              break
            }
            redraw = true
          }
        }
        // 參：照賣方說的兩個數字
        if (ri === 0) await play(s, e, [once('paid')], hooks)
        if (!R().mark) {
          setStep(2)
          setRight('sim')
          const rs = K().rounds
          const prev = R().fpr === STRESS ? rs.find((x) => x.week === R().week && x.fpr === SELLER)?.mark : [...rs].reverse().find((x) => x.fpr === SELLER && x.mark)?.mark
          const code = await runTask(s, taskMark(R().week, R().fpr, prev ?? undefined, onBackwards))
          patchRound(ri, { mark: code })
        }
        setRight('flagged')
        if (!R().take) {
          const prev = [...K().rounds].reverse().find((x) => x.take)?.take
          const code = await runTask(s, taskTake(R(), prev ?? undefined))
          audio.uiTick()
          patchRound(ri, { take: code }, [once(takeBeat(stubOf(R()).marked), `r${ri}:take`)])
        }
        await drain(s, e, hooks)

        // 肆：桌上翻檔案
        setStep(3)
        setClock('19:45')
        setScene('desk')
        if (!R().folder) patchRound(ri, { folder: foldersOf(K().rounds, ri).start })
        await play(s, e, [once('source')], hooks)
        await drain(s, e, hooks)
        if (R().folder!.phase !== 'report' || K().queue.length) {
          deskLiveRef.current = true
          setDeskLive(true)
          await s.until(new Promise<void>((res) => (deskDone.current = res)))
          deskLiveRef.current = false
          setDeskLive(false)
        }

        // 回報處長
        setClock('19:55')
        await play(s, e, [once('recall')], hooks)
        if (!R().decision) {
          const r = R()
          const canDoubt = r.fpr === SELLER && !stressed(K().rounds, r.week)
          const doubt: Beat = r.week === 1 ? 'doubt' : 'doubtLater'
          const opts = [
            { id: 'withdraw', label: `「${SAID.withdraw}」` },
            ...(canDoubt ? [{ id: 'doubt', label: `「${SAID[doubt]}」` }] : []),
            { id: 'another', label: `「${SAID.another}」` },
            { id: 'probe', label: '翻到第五頁，問處長測過多少人' },
          ]
          // 看著存根也能答；紙尾此時還可以點：點了就先收起選項，問完紙尾再回來問
          let d: Decision | null = null
          while (!d) {
            deskLiveRef.current = true
            setDeskLive(true)
            const tail = new Promise<'tail'>((res) => (tailWait.current = () => res('tail')))
            const got = await s.until(Promise.race([s.ask(opts, '處長在等妳的建議'), tail]))
            tailWait.current = null
            deskLiveRef.current = false
            setDeskLive(false)
            if (got === 'tail') e.clearChoice()
            else d = got as Decision
            await drain(s, e, hooks)
          }
          patchRound(ri, { decision: d })
        }
        const d = R().decision!
        if (d === 'withdraw') {
          await play(s, e, [once('withdraw', `r${ri}:withdraw`)], hooks)
          break
        }
        if (d === 'probe') break
        if (d === 'doubt') {
          await play(s, e, [once(R().week === 1 ? 'doubt' : 'doubtLater', `r${ri}:doubt`), once('load')], hooks)
          if (lastRi() === ri) patchK31(e, (x) => ({ rounds: [...x.rounds, newRound(x.rounds[ri].week, STRESS)] }))
          continue
        }
        await play(s, e, [once('another', `r${ri}:another`)], hooks)
        if (lastRi() === ri) patchK31(e, (x) => ({ rounds: [...x.rounds, newRound(nextWeek(x.rounds), SELLER)] }))
      }

      // ---- 收尾：翻回第五頁 → 登船 → 另一支電話 → 回牆前
      setScene('desk')
      setClock('20:00')
      if (!K().p5 && !heard(e, 'probe')) {
        setEnding('p5')
        if (nearRef.current === 'p5') setNear(null)
        await s.until(new Promise<void>((res) => (p5Wait.current = res)))
        patchK31(e, { p5: true })
      }
      const ri = lastRi()
      const last = K().rounds[ri]
      const copy = !!last.folder && foldersOf(K().rounds, ri).view(last.folder).copy
      setEnding(heard(e, 'sail') ? 'gone' : null)
      await play(s, e, [once('probe'), once('sail'), ...(copy ? [once('copy')] : []), once('ring')], hooks)
      if (!heard(e, 'back')) {
        // 電話那頭暫時靜音：收起近讀才聽到回話；也可以直接等他回來
        setEnding('back')
        await s.until(
          new Promise<void>((res) => {
            backWait.current = res
            // 近讀開著就再等一輪：收起來之後一樣會自己等到他回來
            const tick = () => window.setTimeout(() => (nearRef.current ? tick() : res()), 4500)
            tick()
          }),
        )
        while (nearRef.current) await s.wait(200)
        await play(s, e, [once('back')], hooks)
      }
      setEnding('gone')
      setScene('wall')
      if (!K().ambraHold) {
        await s.until(new Promise<void>((res) => (keepWait.current = res)))
        patchK31(e, { ambraHold: true })
      }
      await play(s, e, [once('keep')], hooks)
      await s.wait(900)
    }
    // 3.2《兩個座位》：終端換回完整的第二章環境，匯出腳本接上這一段的重建輸入；n32 從安布拉改口開始，先存再切場。只跑一次。
    if (tailDone.current) return
    tailDone.current = true
    const total = failBase.current + labRef.current.fails
    patchK31(e, { fails: total })
    labRef.current.resetEnv(ch2Env(), { describe: describeCh2 })
    labRef.current.loadLog(k31Chunks(K()))
    if (!e.gsRef.current.ch2.n32) e.patch((g) => ({ ch2: { ...g.ch2, n32: init32() } }))
    saveCh2Checkpoint('CH2_HUB_NOTEBOOK', e.gsRef.current.ch2)
    e.go('CH2_HUB_NOTEBOOK')
  }, [])

  // ---------------------------------------------------------------- 桌面：翻卷的動作與台詞
  const deskSeq = useRef<Seq | null>(null)
  const runDesk = useCallback((fn: (s: Seq) => Promise<void>) => {
    setDeskBusy(true)
    const s = new Seq(engRef.current)
    deskSeq.current = s
    fn(s)
      .catch((err) => {
        if (err !== ABORT) console.warn('[ch2 k31 desk]', err)
      })
      .finally(() => {
        if (deskSeq.current === s) {
          deskSeq.current = null
          setDeskBusy(false)
        }
      })
  }, [])
  useEffect(() => () => deskSeq.current?.abort(), [])

  const act = useCallback(
    (a: Action31, cursor: number) => {
      if (deskBusyRef.current || !deskLiveRef.current) return
      const e = engRef.current
      const x = k31Of(e)
      if (x.queue.length) return
      const ri = x.rounds.length - 1
      const r = x.rounds[ri]
      if (!r?.folder) return
      const res = foldersOf(x.rounds, ri).step(r.folder, a, cursor)
      if (res.state === r.folder) return
      if (a === 'reveal' || a === 'file' || a === 'tick') audio.uiTick()
      patchRound(
        ri,
        { folder: res.state },
        res.cues.map((c) => ({ key: `r${ri}:${c}`, beat: c as Beat })),
      )
      if (res.cues.length) runDesk((s) => drain(s, e, hooks))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [runDesk],
  )

  // 委託、待答與收工：沒人說話、沒有待播時推一步
  const round = k.rounds.at(-1)
  const folder = round?.folder ?? null
  useEffect(() => {
    if (scene !== 'desk' || !deskLive || deskBusy || !round || !folder || k.queue.length) return
    if (folder.auto && folder.phase === 'shut') {
      const t = window.setTimeout(() => act('tick', folder.cursor), 950)
      return () => window.clearTimeout(t)
    }
    if (folder.phase === 'answer' && !eng.choice) {
      runDesk(async (s) => {
        const a = await s.ask(
          (['yes', 'hair', 'exercise'] as const).map((id) => ({ id, label: `「${SAID[id]}」` })),
          '奧斯卡・電話',
        )
        deskBusyRef.current = false
        act(a as Action31, folder.cursor)
      })
      return
    }
    if (folder.phase === 'report' && deskDone.current) {
      const f = deskDone.current
      deskDone.current = null
      f()
    }
  }, [scene, deskLive, deskBusy, round, folder, k.queue.length, eng.choice, act, runDesk])

  // 紙尾：有未查、本輪沒核到奧斯卡，點了才問米洛（每輪一次）
  const stub = round?.take ? stubOf(round) : null
  const view = round && folder ? foldersOf(k.rounds, k.rounds.length - 1).view(folder) : null
  const canCompare = !!stub && !!view?.summary && view.summary.pending > 0 && !view.summary.oscar && !round!.compared && !deskBusy && !k.queue.length && deskLive
  const onTail = () => {
    if (!canCompare) return
    const ri = k.rounds.length - 1
    patchRound(ri, { compared: true }, [once('compare', `r${ri}:compare`)])
    // 處長正在等建議：交給主線收起選項再播；還在翻卷時就直接播
    if (tailWait.current) tailWait.current()
    else runDesk((s) => drain(s, engRef.current, hooks))
  }

  const keepNote = useCallback(() => {
    keepWait.current?.()
    keepWait.current = null
  }, [])

  // ---------------------------------------------------------------- 畫面
  const writing = !!lab.task
  const choosing = !!eng.choice
  const goal =
    lab.task?.goal ??
    (scene === 'desk' ? '十四份檔案：我們的人，被找到幾個？' : step === 0 ? '回報處長星期五能派誰出勤' : step === 1 ? '先不靠紅隼：照亂序，一週查十四份' : '照賣方自己說的數字，同一批人試一次')

  const rowOf = (r: K31Round, i: number): StubRow => {
    const st = r.take ? stubOf(r) : null
    const v = r.folder ? foldersOf(k.rounds, i).view(r.folder) : null
    return {
      week: r.week,
      fpr: r.fpr,
      marked: st?.marked ?? 0,
      checked: st?.checked ?? 0,
      blind: r.blind.length ? { found: r.blind[0].found, redraws: r.blind.length - 1 } : null,
      summary: v?.summary ?? null,
    }
  }
  const hint = (() => {
    if (!view || !round) return null
    if (ending === 'p5') return '翻回簡報第五頁'
    if (ending === 'back') return '電話那頭靜了下來'
    switch (view.phase) {
      case 'shut':
        return view.auto ? null : view.canDelegate ? '翻開這一份，或交給米洛' : '翻開最上面那一份'
      case 'returned':
        return '米洛推回來的這一份，合著'
      case 'match':
        return '把米洛手上那張核對照，對到這份檔案上'
      case 'open':
        return '看完就歸檔'
      case 'lamp':
        return '燈下還有核對照'
      default:
        return canCompare ? '存根底下還有紙尾' : null
    }
  })()

  return (
    <>
      <WorkstationShell
        title="2304 室・十四份檔案"
        subtitle="十一月二十日"
        focus={writing ? 'center' : choosing ? 'right' : 'left'}
        writingR={writing}
        leftLabel="紅隼簡報・第五頁"
        left={<LeftPage stress={!!round && round.fpr === STRESS && !!round.mark} />}
        goal={goal}
        clock={<SceneClock label={clock} sub="21:10 登船" progress={clockProgress(clock)} />}
        portrait={<RightScreen k={k} mode={right} rows={rows} />}
        statusNote={
          <div className="flex items-center gap-2 bg-[#111820]/85 px-2.5 py-1.5" data-testid="k31-call-live">
            <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9B3430]" animate={{ opacity: [1, 0.25, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} />
            <span className="font-serif-tc text-[11.5px] tracking-[0.1em] text-[#E4DFD4]">奧斯卡・電話</span>
            <span className="ml-auto text-[10.5px] text-[#8E9BA3]">擴音中</span>
          </div>
        }
        toast={toast}
        dossierSteps={choosing ? undefined : STEPS}
        dossierIndex={step}
        subtitleIdleText={goal}
      />
      {scene === 'desk' && round && view && stub && (
        <FileDesk31
          round={round}
          view={view}
          files={printOf(round).files}
          stub={rowOf(round, k.rounds.length - 1)}
          past={k.rounds.slice(0, -1).map(rowOf)}
          locked={deskBusy || !deskLive || !!k.queue.length || eng.speaking}
          hint={hint}
          near={near}
          setNear={setNear}
          onAct={act}
          onTail={canCompare ? onTail : undefined}
          ending={ending}
          riffle={riffle}
          onWaitBack={() => {
            backWait.current?.()
            backWait.current = null
          }}
        />
      )}
      {(scene === 'desk' || scene === 'wall') && <DeskHud testid="k31-hud" />}
      {scene === 'wall' && (
        <HarbourBoard review keep={keepNote} />
      )}
    </>
  )
}

/** 左螢幕：簡報第五頁（加試時鉛筆在一般旅客那一欄旁邊寫 1%） */
function LeftPage({ stress }: { stress: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.8)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const f = () => setScale(Math.min((el.clientWidth - 24) / 405, (el.clientHeight - 24) / 540))
    f()
    const ro = new ResizeObserver(f)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={box} className="k31-left" data-testid="k31-left-p5">
      <div className="ch2d k31-page" style={{ transform: `scale(${Math.max(0.3, scale)})` }}>
        <DeckSheet ids="k31">
          {stress && (
            <span className="k31-pencil" data-testid="k31-pencil">
              試 1%
            </span>
          )}
        </DeckSheet>
      </div>
    </div>
  )
}

/** 右螢幕：十二週 → 局內推演（盲查存根）→ 標記名單（印出來的部分與紙尾） */
function RightScreen({ k, mode, rows }: { k: K31State; mode: Right; rows: { week: number; travelers: number }[] }) {
  const r = k.rounds.at(-1)
  if (mode === 'weeks')
    return (
      <div className="k31-right" data-testid="k31-right-weeks">
        <h5>
          過去十二週<small>商務旅客（人）</small>
        </h5>
        <table>
          <tbody>
            {rows.map((x) => (
              <tr key={x.week}>
                <td>第 {x.week} 週</td>
                <td>{x.travelers.toLocaleString('en-US')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  const w = weekOf(r?.week ?? 1)
  if (mode === 'sim' || !r) {
    const first = r?.blind[0]
    const lastDraw = r?.blind.at(-1)
    return (
      <div className="k31-right" data-testid="k31-right-sim">
        <h5>
          局內推演<small>第 {w.week} 週</small>
        </h5>
        <p className="k31-pop" data-testid="k31-pop">
          共 {w.trial.agent.length.toLocaleString('en-US')} 人，含己方 {w.staff.length} 人
        </p>
        {r && first && <BlindStub ids={blindQ(r.week, first.repeat)} staff={w.staff} label="第一張存根" />}
        {r && lastDraw && lastDraw !== first && <BlindStub ids={blindQ(r.week, lastDraw.repeat)} staff={w.staff} label={`重抽 ${r.blind.length - 1} 次・最新一張（旁證）`} />}
      </div>
    )
  }
  const { flagged } = printOf(r)
  const printed = !!r.take
  return (
    <div className="k31-right" data-testid="k31-right-flagged">
      <h5>
        紅隼名單<small>
          第 {r.week} 週・誤報率 {r.fpr === SELLER ? '0.2%' : '1%'}・標記 {flagged.length}
        </small>
      </h5>
      {flagged.length === 0 ? (
        <p className="k31-note">一個編號也沒有。</p>
      ) : (
        <div className="k31-ids">
          {flagged.map((id, i) => (
            <span key={id} className={printed && i >= CAP ? 'cut' : ''}>
              {String(id).padStart(4, '0')}
            </span>
          ))}
        </div>
      )}
      {printed && flagged.length > CAP && <p className="k31-note">印出全單；第 {CAP} 行以下等下星期。</p>}
    </div>
  )
}
const blindQ = (week: number, repeat: number) => blindQueue(weekOf(week), repeat).slice(0, CAP)
/** 盲查存根：鉛筆劃掉查過的十四個；米洛對到的才圈起來 */
function BlindStub({ ids, staff, label }: { ids: number[]; staff: number[]; label: string }) {
  return (
    <div data-testid="k31-blind-stub">
      <p className="k31-note">{label}</p>
      <div className="k31-ids">
        {ids.map((id) => (
          <span key={id} className={staff.includes(id) ? 'o' : 'x'}>
            {String(id).padStart(4, '0')}
          </span>
        ))}
      </div>
    </div>
  )
}
