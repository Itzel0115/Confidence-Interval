// 場三　查帳（21:48–22:02）：海爾上九層無線電室，一筆一筆翻 GV-7 帳戶的訂票紀錄。
// 玩家先在名牌列點一個人，猜她先翻誰；R 實作 3 之後才印出她翻的順序；排米洛撤單的順序（拖存根），
// 開始後兩條時間軸（海爾翻檔、米洛撤單），兩張「讓同桌的人拖住海爾」的牌，第 100 到 140 秒不能用。
// 計時、鎖 30 秒、拖延秒數、發現的判定都照舊（raceAll）。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine, useSequence } from '../../engine'
import { Stub } from './Act6A'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { GuestId, PlanGuest, Rec } from './core'
import { KROLL_WIN, PLAN_GUESTS, auditOrder, canStall, grade6C, herQueue, kestrelScore, raceAll, scaleA, scoreQueue } from './core'
import { assetUrl } from './Plates'
import type { ActProps } from './run'
import { GuestStrip, PLACE, STRIP_NAME, STRIP_ROLE, StripFace, useCh6UI, walkVia } from './Stage6'
import { taskR3 } from './tasks'

type Phase = 'brief' | 'guess' | 'queue' | 'race' | 'done'
type Top = 'radio' | 'kroll' | 'tart'

const RADIO_SRC = 'assets/ch6/ch6_radio_room_clean_A140.webp'
const HAIER_SRC = 'assets/ch6/ch6_sabine_headset_A141.webp'
const CHAIR_FRONT_SRC = 'assets/ch6/ch6_radio_chair_front_A140f.webp'
const KROLL_SRC = 'assets/ch6/ch6_kroll_silence_A135.webp'
const TART_SRC = 'assets/ch6/ch6_chocolate_tart_A136.webp'
/** A140 中間那台螢幕（0～1） */
const MONITOR = { x: 0.322, y: 0.31, w: 0.14, h: 0.25 }

/** F4 / F14 共用：無線電室三層疊合（A140 底圖 → A141 海爾左移 3.3% → A140f 椅背與近側扶手前景） */
export function RadioRoomComposite({ filter }: { filter?: string }) {
  return (
    <div className="absolute inset-0" style={filter ? { filter } : undefined} data-testid="radio-room-composite">
      <img src={assetUrl(RADIO_SRC)} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      <img src={assetUrl(HAIER_SRC)} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ transform: 'translateX(-3.3%)' }} draggable={false} />
      <img src={assetUrl(CHAIR_FRONT_SRC)} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
    </div>
  )
}

const recName = (r: Rec) => `${STRIP_NAME[r.g as GuestId]} 第 ${r.id.slice(1)} 筆`

export function Act6C({ t, run, setRun, next }: ActProps) {
  const eng = useEngine()
  const engRef = useRef(eng)
  engRef.current = eng
  const R = useRHold()
  const ui = useCh6UI()
  const demo = run.demo!
  const fl = demo.fl
  const kroll = fl.includes('K')
  /** 克羅爾被收了對講機（場二垮了、他又被認錯，也就是播過 CH6_017_ROCHE） */
  const krollOut = kroll && run.tier !== 'SAFETY_NET'
  const order = useMemo(() => auditOrder(fl), [fl])
  const herQ = useMemo(() => herQueue(fl, demo.k), [fl, demo.k])
  const defQ = useMemo(() => scoreQueue(fl, demo.k), [fl, demo.k])
  const A = useMemo(() => scaleA(t.fixed_6c.A120, kroll), [t, kroll])
  const X = t.fixed_6c.X
  const S = t.fixed_6c.S
  const d0 = run.d0
  const [phase, setPhase] = useState<Phase>('brief')
  const [orderShown, setOrderShown] = useState(false)
  const [queue, setQueue] = useState<Rec[]>(defQ)
  const queueRef = useRef(queue)
  queueRef.current = queue
  const [now, setNow] = useState(0)
  const nowRef = useRef(0)
  const [stalls, setStalls] = useState<number[]>([])
  const stallsRef = useRef<number[]>([])
  const [usedCards, setUsedCards] = useState<('pell' | 'dask')[]>([])
  const [step, setStep] = useState(false)
  const stepRef = useRef(false)
  const gate = useGate<'go' | 'step'>()
  const guessGate = useGate<GuestId>()
  const [guess, setGuess] = useState<GuestId | null>(null)
  const [clock, setClock] = useState('21:48')
  const [top, setTop] = useState<Top>('radio')
  const [drag, setDrag] = useState<number | null>(null)
  /** 進行中的台詞排成一條，不會互相插話（鎖住、拖住她、第 100 秒的甜點） */
  const autoQ = useRef<Promise<unknown>>(Promise.resolve())
  const raceOver = useRef(false)
  /** 還有幾段話沒說完：時間軸等他們說完再走，事件和台詞才對得上 */
  const talking = useRef(0)
  const sayAuto = (ids: string[], before?: (id: string) => void, after?: () => void) => {
    talking.current += 1
    autoQ.current = autoQ.current.then(async () => {
      for (const id of ids) {
        if (raceOver.current) return
        before?.(id)
        await engRef.current.say(id, { auto: true })
      }
      after?.()
    }).finally(() => {
      talking.current -= 1
    })
  }

  const res = useMemo(() => raceAll(queue, order, d0, X, S, A, stalls), [queue, order, d0, X, S, A, stalls])
  const endT = Math.max(...res.opens.map((o) => o.t), ...Object.values(res.done), 60)
  const horizon = Math.max(endT + 40, 300)

  useSequence(
    async (s) => {
      audio.setRain('indoor')
      await ui.showMap(s, {
        key: '6C',
        time: '21:48',
        title: '海爾離席・上九層無線電室',
        decks: [8, 9],
        haier: walkVia({ x: PLACE.dining.x + 120, y: PLACE.dining.y }, PLACE.radio),
        oscar: [PLACE.dining],
        places: ['dining', 'radio'],
      })
      await s.say('CH6_017A', 'CH6_018')
      if (herQ.length === 0) {
        await s.say('CH6L_6C_NONE')
        setRun((r) => ({ discovered6C: false, grades: { ...r.grades, '6C': { outcome: 'A', judgment: 'A', analysis: 'A' } }, notes: { ...r.notes, '6C': '沒有要撤的訂票紀錄' } }))
        await s.wait(600)
        next()
        return
      }
      await s.say('CH6_018A', 'CH6_018B', 'CH6_018C', 'CH6_019', 'CH6_019A')
      // 猜她先翻誰：點名牌列上被認錯的人
      setPhase('guess')
      const pick = await guessGate.wait(s)
      setGuess(pick)
      audio.uiTick()
      await s.wait(500)
      // R3
      await R.run(s, taskR3(demo, d0))
      R.setHold(false)
      setOrderShown(true)
      setPhase('queue')
      await s.say('CH6_018D')
      await gate.wait(s)
      setPhase('race')
      audio.setMusic(['duty', 2])
      await s.say('CH6L_6C_START')
      // 兩條時間軸
      let lockSaid = false
      let sitSaid = false
      const q = queueRef.current
      for (;;) {
        const r = raceAll(q, order, d0, X, S, A, stallsRef.current)
        const last = Math.max(...r.opens.map((o) => o.t))
        const firstDisc = r.opens.find((o) => o.disc)
        const stopAt = firstDisc ? firstDisc.t : last
        if (nowRef.current >= stopAt) break
        if (talking.current > 0 && !stepRef.current) {
          await s.wait(100)
          continue
        }
        if (stepRef.current) {
          await gate.wait(s)
          nowRef.current = Math.min(stopAt, nowRef.current + 10)
        } else {
          await s.wait(100)
          nowRef.current = Math.min(stopAt, nowRef.current + 1)
        }
        setNow(nowRef.current)
        setClock(nowRef.current < 600 ? '21:5' + Math.min(9, 2 + Math.floor(nowRef.current / 60)) : '22:02')
        if (!lockSaid && q.length >= 2 && r.done[q[0].id] !== undefined && nowRef.current >= r.done[q[0].id]) {
          lockSaid = true
          sayAuto(['CH6L_6C_LOCK'])
        }
        // 第 100 到 140 秒：克羅爾被停職的那一路，上半畫面換成餐廳（A135 → A136）
        if (krollOut) setTop(nowRef.current >= KROLL_WIN[0] && nowRef.current <= KROLL_WIN[1] ? (nowRef.current < (KROLL_WIN[0] + KROLL_WIN[1]) / 2 ? 'kroll' : 'tart') : 'radio')
        if (!sitSaid && nowRef.current >= KROLL_WIN[0]) {
          sitSaid = true
          if (krollOut) sayAuto(['CH6L_6C_SIT_KROLL0', 'CH6L_6C_SIT_KROLL'])
          else sayAuto(['CH6L_6C_SIT_ROCHE0', 'CH6L_6C_SIT_ROCHE', 'CH6L_6C_SIT_ROCHE2'])
        }
      }
      const fin = raceAll(q, order, d0, X, S, A, stallsRef.current)
      raceOver.current = true
      setPhase('done')
      audio.setMusic(['duty', 1])
      setTop('radio')
      setClock('22:02')
      eng.stopDialogue()
      await s.wait(300)
      if (fin.discovered) await s.say('CH6_020_DISC', 'CH6_020_DISC_VDB')
      else await s.say('CH6_020_CLEAN')
      const valid = [...stallsRef.current].sort((a, b) => a - b).filter(canStall).slice(0, 2)
      const queueOk = q.map((x) => x.id).join() === herQ.map((x) => x.id).join()
      const queueChanged = q.map((x) => x.id).join() !== defQ.map((x) => x.id).join()
      const cardsOk = !fin.discovered || valid.length === 2
      const predictOk = pick === order[0]
      const g = grade6C(fin.firstDisc, queueOk, cardsOk, predictOk, queueChanged)
      setRun((r) => ({
        discovered6C: fin.discovered,
        grades: { ...r.grades, '6C': g },
        notes: { ...r.notes, '6C': `${fin.discovered ? `她翻到第 ${fin.firstDisc} 份就發現了` : '全部撤乾淨，她一筆都沒翻到'}・米洛撤單的順序 ${q.map(recName).join('、')}・拖住她 ${valid.length} 次` },
      }))
      await s.wait(700)
      next()
    },
    [],
  )

  const moveTo = (from: number, to: number) => {
    if (phase !== 'queue' || from === to || to < 0 || to >= queue.length) return
    audio.uiTick()
    const q = [...queue]
    const [x] = q.splice(from, 1)
    q.splice(to, 0, x)
    setQueue(q)
  }
  const lockNow = phase === 'race' && !canStall(now)
  const useStall = (card: 'pell' | 'dask') => {
    if (phase !== 'race' || usedCards.includes(card) || stalls.length >= 2 || lockNow) return
    const ts = Math.round(now * 10) / 10
    const n = [...stallsRef.current, ts]
    stallsRef.current = n
    setStalls(n)
    setUsedCards((u) => [...u, card])
    audio.glassTap(2)
    const ids = card === 'pell' ? ['CH6L_6C_STALL1', 'CH6L_6C_STALL1_PELL', 'CH6L_6C_STALL1_MILO'] : ['CH6L_6C_STALL2', 'CH6L_6C_STALL2_SELWYN', 'CH6L_6C_STALL2_MILO']
    sayAuto(ids)
  }
  const setStepMode = (v: boolean) => {
    stepRef.current = v
    setStep(v)
    if (!v && gate.waiting && phase === 'race') gate.fire('step')
  }

  // 她現在翻到誰（螢幕上那一格）
  const reading = phase === 'race' || phase === 'done' ? [...res.opens].reverse().find((o) => o.t <= now) : undefined
  const recDone = (r: Rec) => (phase === 'race' || phase === 'done') && res.done[r.id] !== undefined && res.done[r.id] <= now
  const doneCount = phase === 'race' || phase === 'done' ? queue.filter(recDone).length : 0
  const prevDoneRef = useRef(0)
  useEffect(() => {
    if (phase === 'race' && doneCount > prevDoneRef.current) audio.terminalPass()
    prevDoneRef.current = doneCount
  }, [phase, doneCount])

  const badge = (g: GuestId) => {
    if (!fl.includes(g as PlanGuest)) return null
    const recs = queue.filter((r) => r.g === g)
    if ((phase === 'race' || phase === 'done') && recs.length > 0) return recs.every(recDone) ? { text: '撤乾淨', tone: 'green' as const } : { text: '還沒撤', tone: 'brass' as const }
    if (guess === g) return { text: '我猜先翻他', tone: 'brass' as const }
    return { text: '被認錯', tone: 'wine' as const }
  }

  // ------------------------------------------------------------- 上半：無線電室
  const stage = (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0A0F13]" style={{ containerType: 'size' }} data-testid="radio-stage">
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden" style={{ width: 'max(100cqw, calc(100cqh * 1672 / 941))', aspectRatio: '1672 / 941' }}>
        <AnimatePresence mode="sync">
          {top === 'radio' && (
            <motion.div key="radio" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
              <RadioRoomComposite />
              <div className="pointer-events-none absolute flex flex-col items-center justify-center text-center" style={{ left: `${MONITOR.x * 100}%`, top: `${MONITOR.y * 100}%`, width: `${MONITOR.w * 100}%`, height: `${MONITOR.h * 100}%`, mixBlendMode: 'screen' }} data-testid="radio-monitor">
                <span className="font-mono text-[12px] tracking-[0.1em] text-[#BFD8CF]/85">GV-7</span>
                {reading && <span className="font-serif-tc text-[13px] text-[#E7F2EC]/90">{STRIP_NAME[reading.g]}</span>}
              </div>
            </motion.div>
          )}
          {top !== 'radio' && (
            <motion.img key={top} src={assetUrl(top === 'kroll' ? KROLL_SRC : TART_SRC)} alt="" className="absolute inset-0 h-full w-full object-cover" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} draggable={false} />
          )}
        </AnimatePresence>
      </div>
      <div className="absolute left-3 top-3 bg-[#0B1116]/85 px-2.5 py-1 font-serif-tc text-[12px] tracking-[0.14em] text-[#C9BFAE]">{top === 'radio' ? '九層 無線電室' : '八層 船長餐廳'}</div>
      {orderShown && (
        <div className="absolute bottom-2 left-3 right-3 flex flex-wrap items-center gap-x-2 gap-y-1 bg-[#0B1116]/88 px-2.5 py-1.5 font-serif-tc text-[13px] text-[#E4DCCB]" data-testid="her-order">
          <span className="text-[12px] tracking-[0.12em] text-[#8E9BA3]">她翻的順序</span>
          {order.map((g, i) => (
            <span key={g} className="flex items-center gap-1">
              <span className="font-mono text-[12px] text-[#C8A679]">{i + 1}</span>
              {STRIP_NAME[g]}
              {g === 'V' && <span className="text-[12px] text-[#8E9BA3]">（她會自己作證，不用撤）</span>}
            </span>
          ))}
        </div>
      )}
    </div>
  )

  // ------------------------------------------------------------- 米洛撤單的順序（拖存根）
  const queuePanel = (
    <div className="shrink-0 bg-[#111820]/90 px-3 py-2" data-testid="race-queue">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="font-serif-tc text-[13px] tracking-[0.16em] text-[#E4DFD4]">米洛撤單的順序</span>
        <span className="font-serif-tc text-[12px] text-[#8E9BA3]">{phase === 'queue' ? '拖存根換位置，或用 ◀ ▶' : '撤掉第一筆以後，帳戶會鎖半分鐘'}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {queue.map((r, i) => {
          const done = recDone(r)
          return (
            <div
              key={r.id}
              className={`relative flex items-center gap-1 ${phase === 'queue' ? 'cursor-grab' : ''} ${drag === i ? 'opacity-40' : ''}`}
              draggable={phase === 'queue'}
              onDragStart={(e) => {
                setDrag(i)
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', String(i))
              }}
              onDragEnd={() => setDrag(null)}
              onDragOver={(e) => phase === 'queue' && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const from = Number(e.dataTransfer.getData('text/plain'))
                setDrag(null)
                if (Number.isFinite(from)) moveTo(from, i)
              }}
              data-testid={`queue-${r.id}`}
            >
              {phase === 'queue' && (
                <button className="h-7 w-5 font-mono text-[12px] text-[#C8A679] disabled:opacity-25" onClick={() => moveTo(i, i - 1)} disabled={i === 0} aria-label={`${recName(r)} 往前`}>
                  ◀
                </button>
              )}
              <div className="relative w-[118px]">
                <Stub className={`w-full ${done ? 'opacity-35 grayscale' : ''}`} />
                <span className="absolute inset-0 flex flex-col items-center justify-center font-serif-tc leading-tight text-[#2A2620]">
                  <span className="text-[12px]">
                    <span className="font-mono">{i + 1}</span>・{STRIP_NAME[r.g as GuestId]}
                  </span>
                  <span className="text-[12px]">第 {r.id.slice(1)} 筆</span>
                </span>
                {done && <span className="absolute right-1 top-0.5 rotate-[-8deg] border border-[#2F5C45] px-1 font-serif-tc text-[12px] text-[#2F5C45]">撤乾淨</span>}
              </div>
              {phase === 'queue' && (
                <button className="h-7 w-5 font-mono text-[12px] text-[#C8A679] disabled:opacity-25" onClick={() => moveTo(i, i + 1)} disabled={i === queue.length - 1} aria-label={`${recName(r)} 往後`}>
                  ▶
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )

  // ------------------------------------------------------------- 兩條時間軸
  const X0 = (x: number) => `${(Math.max(0, Math.min(horizon, x)) / horizon) * 100}%`
  const starts = queue.map((_, i) => (i === 0 ? 10 : res.done[queue[i - 1].id]))
  const nextOpen = res.opens.find((o) => o.t > now)
  const timeline = (
    <div className="relative shrink-0 bg-[#0A0F13] px-3 pb-2 pt-1.5" data-testid="race-timeline">
      <div className="mb-1 flex justify-between font-serif-tc text-[12px] tracking-[0.12em] text-[#8E9BA3]">
        <span>
          開始後 <span className="font-mono text-[#E4DCCB]">{now.toFixed(0)}</span> 秒
        </span>
        <span>{nextOpen ? `她下一次翻檔：${nextOpen.t.toFixed(0)} 秒（${STRIP_NAME[nextOpen.g]}）` : '她已經翻完了'}</span>
      </div>
      <div className="relative h-[78px] overflow-hidden">
        <div className="absolute inset-y-0 bg-[#8E9BA3]/14" style={{ left: X0(KROLL_WIN[0]), width: `${((KROLL_WIN[1] - KROLL_WIN[0]) / horizon) * 100}%` }} data-testid="kroll-window" />
        <div className="absolute left-0 top-0 font-serif-tc text-[12px] text-[#8E9BA3]">米洛撤單</div>
        {queue.map((r, i) => {
          const st = starts[i]
          const dn = res.done[r.id]
          const fillTo = Math.min(now, dn)
          return (
            <div key={r.id} className="absolute top-[17px] h-5" style={{ left: X0(st), width: `${((dn - st) / horizon) * 100}%` }}>
              <div className="absolute inset-0 bg-[#2A3640]" />
              {i === 1 && <div className="absolute inset-y-0 left-0 bg-[#6B2F2C]/55" style={{ width: `${(30 / (dn - st)) * 100}%` }} title="帳戶鎖住 30 秒" />}
              <div className="absolute inset-y-0 left-0 bg-[#3E6B53]" style={{ width: `${Math.max(0, Math.min(1, (fillTo - st) / (dn - st))) * 100}%` }} />
              <span className="absolute inset-0 flex items-center justify-center overflow-hidden whitespace-nowrap font-serif-tc text-[12px] text-[#F0E9DC]">{STRIP_NAME[r.g as GuestId]}</span>
            </div>
          )
        })}
        <div className="absolute left-0 top-[40px] font-serif-tc text-[12px] text-[#8E9BA3]">海爾翻檔</div>
        {orderShown &&
          res.opens.map((o, j) => (
            <div key={j} className="absolute top-[57px] h-5" style={{ left: X0(o.t), width: `${(A[j] / horizon) * 100}%` }}>
              <div className={`absolute inset-0 ${o.t <= now ? (o.disc ? 'bg-[#9B3430]' : 'bg-[#4B5A66]') : 'bg-[#1E2830] ring-1 ring-[#4B5A66]'}`} />
              <span className="absolute inset-0 flex items-center justify-center overflow-hidden whitespace-nowrap font-serif-tc text-[12px] text-[#F0E9DC]">{STRIP_NAME[o.g]}</span>
            </div>
          ))}
        {stalls.map((ts, i) => (
          <div key={i} className="absolute top-[52px] h-1 bg-[#C89A5B]" style={{ left: X0(ts), width: `${(S[i] / horizon) * 100}%` }} />
        ))}
        <motion.div className="absolute inset-y-0 w-px bg-[#F0E9DC]" animate={{ left: X0(now) }} transition={{ duration: 0.1, ease: 'linear' }} />
      </div>
    </div>
  )

  // 寫 R 實作 3 時左欄顯示「查帳對象參考卡」，避免左欄整片空白
  const auditRefCard = (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-[#0C131A]/94 p-3" style={{ borderLeft: '2px solid #C8A679' }} data-testid="r3-audit-ref">
      <div className="flex items-baseline justify-between gap-2 border-b border-[#26333E] pb-1.5">
        <span className="font-serif-tc text-[14px] font-bold tracking-[0.14em] text-[#EDE4D2]">查帳對象參考卡</span>
        <span className="font-mono text-[12px] text-[#C8A679]">d0 = {d0} 秒</span>
      </div>
      <div className="bg-[#131C25] px-2.5 py-2 font-serif-tc text-[12.5px] leading-relaxed text-[#D6CEBE]">
        <div>星期六分數 s0 越低 → 越不該出現 → 海爾越先翻。</div>
        {fl.includes('R') && <div className="mt-0.5 text-[#E4C48F]">例外：羅許本人被認錯時，她一定先翻老闆的。</div>}
        {fl.includes('V') && <div className="mt-0.5 text-[#9AA6AE]">范德堡夫人會自己作證，不用撤她的紀錄。</div>}
      </div>
      <div className="flex flex-col gap-1.5">
        {fl.map((g) => {
          const s0 = kestrelScore(g, 0)
          const stubCnt = demo.k[PLAN_GUESTS.indexOf(g)] ?? 0
          return (
            <div key={g} className="flex items-center gap-2.5 bg-[#121A22] px-2.5 py-1.5 ring-1 ring-[#26333E]" data-audit-guest={g}>
              <StripFace g={g} size={34} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-serif-tc text-[13.5px] font-bold text-[#EDE4D2]">{STRIP_NAME[g]}</span>
                  {guess === g && <span className="bg-[#3A3120] px-1.5 font-serif-tc text-[12px] text-[#E4C48F]">妳猜先翻他</span>}
                </div>
                <div className="font-serif-tc text-[12px] text-[#8E9BA3]">
                  {STRIP_ROLE[g]}・存根 {g === 'V' ? '免撤' : `${stubCnt} 筆`}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono text-[12px] text-[#8E9BA3]">星期六 s0</div>
                <div className="font-mono text-[14px] font-bold text-[#E4C48F]">{s0.toFixed(3)}</div>
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-auto border-t border-[#26333E] pt-2 font-serif-tc text-[12px] leading-relaxed text-[#9AA6AE]">
        <div>米洛撤單：每筆約 60 秒（第 1 筆後帳戶鎖 30 秒）</div>
        <div>同桌拖住海爾：每次可多爭取 25–45 秒</div>
      </div>
    </div>
  )

  const showLower = phase === 'queue' || phase === 'race' || phase === 'done'
  const left = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5" data-testid="cleanup-race" data-phase={phase} data-qa-first={eng.qa ? order[0] : undefined} data-qa-herq={eng.qa ? herQ.map((x) => x.id).join(',') : undefined}>
      {!R.showR && (
        <GuestStrip
          badge={badge}
          pickable={phase === 'guess' ? (g) => fl.includes(g as PlanGuest) : undefined}
          onPick={phase === 'guess' ? (g) => guessGate.fire(g) : undefined}
          testid="guess-strip"
        />
      )}
      {R.showR ? auditRefCard : stage}
      {showLower && queuePanel}
      {showLower && timeline}
    </div>
  )

  const lockText = krollOut ? '克羅爾站在奧斯卡旁邊，現在不能開口' : '羅許站在奧斯卡旁邊，現在不能開口'
  const stallCard = (card: 'pell' | 'dask', title: string) => {
    const used = usedCards.includes(card)
    return (
      <button className="choice text-left" disabled={used || stalls.length >= 2 || lockNow} onClick={() => useStall(card)} data-testid={`stall-${card}`}>
        <div className="font-serif-tc text-[14px]">{title}</div>
        <div className="text-[12px] text-[#8E9BA3]">{used ? '已經用過了' : lockNow ? lockText : '她會晚一點才翻下一份'}</div>
      </button>
    )
  }
  const stepToggle = (
    <button className={`choice text-left ${step ? 'choice-accent' : ''}`} onClick={() => setStepMode(!step)} aria-pressed={step} data-testid="race-stepmode">
      <div className="font-serif-tc text-[13px]">{step ? '一次走 10 秒：開著' : '一次走 10 秒'}</div>
    </button>
  )
  const rightActions =
    phase === 'queue' && gate.waiting ? (
      <ActionCard title="排好了就開始">
        <button className="choice choice-accent text-left" onClick={() => gate.fire('go')} data-testid="race-go">
          <div className="font-serif-tc text-[14px]">開始撤</div>
          <div className="text-[12px] text-[#8E9BA3]">{queue.map((x) => STRIP_NAME[x.g as GuestId]).join('、')}</div>
        </button>
        {stepToggle}
      </ActionCard>
    ) : phase === 'race' ? (
      <ActionCard title="讓同桌的人拖住海爾">
        {stallCard('pell', '讓佩爾要求重算分數')}
        {stallCard('dask', '讓少校叫海爾下來解釋')}
        {stepToggle}
        {step && (
          <button className="btn" onClick={() => gate.fire('step')} disabled={!gate.waiting} data-testid="race-step">
            往前 10 秒
          </button>
        )}
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={2}
      title="子午線號・九層 無線電室"
      subtitle="參 清除競速"
      clock={clock}
      clockSub="查帳"
      progress={phase === 'done' ? 1 : phase === 'race' ? Math.min(1, now / Math.max(1, endT)) : 0.15}
      left={left}
      goal={phase === 'guess' ? '海爾會先翻誰的訂票紀錄？點上面的名牌' : phase === 'queue' ? '排米洛撤單的順序' : phase === 'race' ? '趕在她翻到之前撤掉；來不及就讓奧斯卡拖住她' : '有人在翻 GV-7 帳戶'}
      showR={R.showR}
      rightActions={rightActions}
    />
  )
}
