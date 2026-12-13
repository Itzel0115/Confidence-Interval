// 6C 清除競速（21:48–22:02）：先預測她第一個開誰的檔，R3 算意外程度與第一個期限；
// 排好米洛的回滾佇列後啟動雙軌時間軸（標準即時／節拍步進），手握兩張拖延卡（t = 100–140 秒鎖定）。
import { motion } from 'framer-motion'
import { useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine, useSequence } from '../../engine'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { PlanGuest, Rec } from './core'
import { GUEST_SHORT, KROLL_WIN, auditOrder, bitsOf, canStall, grade6C, herQueue, kestrelScore, raceAll, scaleA, scoreOf, scoreQueue } from './core'
import { Ch6Plate } from './Plates'
import type { ActProps } from './run'
import { taskR3 } from './tasks'

type Phase = 'brief' | 'queue' | 'race' | 'done'

export function Act6C({ t, run, setRun, next }: ActProps) {
  const eng = useEngine()
  const engRef = useRef(eng)
  engRef.current = eng
  const R = useRHold()
  const demo = run.demo!
  const fl = demo.fl
  const kroll = fl.includes('K')
  const order = useMemo(() => auditOrder(fl), [fl])
  const herQ = useMemo(() => herQueue(fl, demo.k), [fl, demo.k])
  const defQ = useMemo(() => scoreQueue(fl, demo.k), [fl, demo.k])
  const A = useMemo(() => scaleA(t.fixed_6c.A120, kroll), [t, kroll])
  const X = t.fixed_6c.X
  const S = t.fixed_6c.S
  const d0 = run.d0
  const [phase, setPhase] = useState<Phase>('brief')
  const [queue, setQueue] = useState<Rec[]>(defQ)
  const queueRef = useRef(queue)
  queueRef.current = queue
  const [now, setNow] = useState(0)
  const nowRef = useRef(0)
  const [stalls, setStalls] = useState<number[]>([])
  const stallsRef = useRef<number[]>([])
  const [step, setStep] = useState(false)
  const stepRef = useRef(false)
  const gate = useGate<'go' | 'step'>()
  const [clock, setClock] = useState('21:48')
  const predict = useRef<string | null>(null)

  const res = useMemo(() => raceAll(queue, order, d0, X, S, A, stalls), [queue, order, d0, X, S, A, stalls])
  const endT = Math.max(...res.opens.map((o) => o.t), ...Object.values(res.done), 60)
  const horizon = Math.max(endT + 40, 300)

  useSequence(
    async (s) => {
      audio.setRain('indoor')
      await s.say('CH6_018', 'CH6_019')
      if (herQ.length === 0) {
        await s.say('CH6L_6C_NONE')
        setRun((r) => ({ discovered6C: false, grades: { ...r.grades, '6C': { outcome: 'A', judgment: 'A', analysis: 'A' } }, notes: { ...r.notes, '6C': '沒有需要回滾的補登紀錄' } }))
        await s.wait(600)
        next()
        return
      }
      // 預測她第一個開誰
      const cand = order
      const pick = await s.ask(
        cand.map((g) => ({ id: g, label: `${GUEST_SHORT[g]}`, sub: `現在分數 ${scoreOf(g, demo.k).toFixed(3)}・週六 ${kestrelScore(g, 0).toFixed(3)}` })),
        '她第一個會打開誰的檔案？',
      )
      predict.current = pick
      // R3
      await R.run(s, taskR3(demo, d0))
      R.setHold(false)
      setPhase('queue')
      await gate.wait(s)
      setPhase('race')
      await s.say('CH6L_6C_START')
      // 雙軌賽跑
      let lockSaid = false
      let lockKrollSaid = false
      const q = queueRef.current
      for (;;) {
        const r = raceAll(q, order, d0, X, S, A, stallsRef.current)
        const last = Math.max(...r.opens.map((o) => o.t))
        const firstDisc = r.opens.find((o) => o.disc)
        const stopAt = firstDisc ? firstDisc.t : last
        if (nowRef.current >= stopAt) break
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
          void engRef.current.say('CH6L_6C_LOCK', { auto: true })
        }
        if (!lockKrollSaid && nowRef.current >= KROLL_WIN[0]) {
          lockKrollSaid = true
          void engRef.current.say(kroll ? 'CH6L_6C_SIT_KROLL' : 'CH6L_6C_SIT_ROCHE', { auto: true })
        }
      }
      const fin = raceAll(q, order, d0, X, S, A, stallsRef.current)
      setPhase('done')
      setClock('22:02')
      eng.stopDialogue()
      if (fin.discovered) await s.say('CH6_020_DISC')
      else await s.say('CH6_020_CLEAN')
      const valid = [...stallsRef.current].sort((a, b) => a - b).filter(canStall).slice(0, 2)
      const queueOk = q.map((x) => x.id).join() === herQ.map((x) => x.id).join()
      const queueChanged = q.map((x) => x.id).join() !== defQ.map((x) => x.id).join()
      const cardsOk = !fin.discovered || valid.length === 2
      const predictOk = predict.current === order[0]
      const g = grade6C(fin.firstDisc, queueOk, cardsOk, predictOk, queueChanged)
      setRun((r) => ({
        discovered6C: fin.discovered,
        grades: { ...r.grades, '6C': g },
        notes: { ...r.notes, '6C': `${fin.discovered ? `第 ${fin.firstDisc} 份檔被抓到` : '全數回滾、她一筆都沒抓到'}・佇列 ${q.map((x) => x.id).join(' ')}・拖延卡 ${valid.length} 張` },
      }))
      await s.wait(700)
      next()
    },
    [],
  )

  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (phase !== 'queue' || j < 0 || j >= queue.length) return
    audio.uiTick()
    const q = [...queue]
    ;[q[i], q[j]] = [q[j], q[i]]
    setQueue(q)
  }
  const stallsLeft = 2 - stalls.length
  const lockNow = !canStall(now)
  const useStall = () => {
    if (phase !== 'race' || stallsLeft <= 0 || lockNow) return
    const ts = Math.round(now * 10) / 10
    const n = [...stallsRef.current, ts]
    stallsRef.current = n
    setStalls(n)
    audio.glassTap(2)
    const first = n.length === 1
    void (async () => {
      await engRef.current.say(first ? 'CH6L_6C_STALL1' : 'CH6L_6C_STALL2', { auto: true })
      await engRef.current.say(first ? 'CH6L_6C_STALL1_PELL' : 'CH6L_6C_STALL2_SELWYN', { auto: true })
    })()
  }
  const setStepMode = (v: boolean) => {
    stepRef.current = v
    setStep(v)
    if (!v && gate.waiting && phase === 'race') gate.fire('step')
  }

  // ------------------------------------------------------------- 雙軌時間軸
  const X0 = (x: number) => `${(Math.max(0, Math.min(horizon, x)) / horizon) * 100}%`
  const starts = queue.map((_, i) => (i === 0 ? 10 : res.done[queue[i - 1].id]))
  const nextOpen = res.opens.find((o) => o.t > now)
  const timeline = (
    <div className="relative bg-[#0A0F13] px-3 pb-3 pt-2" data-testid="race-timeline">
      <div className="mb-1 flex justify-between font-serif-tc text-[11px] tracking-[0.18em] text-[#8E9BA3]">
        <span>t = {now.toFixed(0)} 秒</span>
        <span>{nextOpen ? `她下一次開檔：${nextOpen.t.toFixed(1)} 秒（${GUEST_SHORT[nextOpen.g]}）` : '她已開完所有檔案'}</span>
      </div>
      <div className="relative h-[86px]">
        <div className="absolute inset-y-0 bg-[#C89A5B]/10" style={{ left: X0(KROLL_WIN[0]), width: `${((KROLL_WIN[1] - KROLL_WIN[0]) / horizon) * 100}%` }} title="克羅爾在旁邊：不能發動拖延卡" />
        <div className="absolute left-0 top-0 font-serif-tc text-[10.5px] text-[#8E9BA3]">米洛回滾</div>
        {queue.map((r, i) => {
          const st = starts[i]
          const dn = res.done[r.id]
          const fillTo = Math.min(now, dn)
          return (
            <div key={r.id} className="absolute top-4 h-5" style={{ left: X0(st), width: `${((dn - st) / horizon) * 100}%` }}>
              <div className="absolute inset-0 bg-[#2A3640]" />
              {i === 1 && <div className="absolute inset-y-0 left-0 bg-[#6B2F2C]/50" style={{ width: `${(30 / (dn - st)) * 100}%` }} title="索引鎖 30 秒" />}
              <div className="absolute inset-y-0 left-0 bg-[#3E6B53]" style={{ width: `${Math.max(0, Math.min(1, (fillTo - st) / (dn - st))) * 100}%` }} />
              <span className="absolute inset-0 flex items-center justify-center font-mono text-[10.5px] text-[#F0E9DC]">{r.id}</span>
            </div>
          )
        })}
        <div className="absolute left-0 top-11 font-serif-tc text-[10.5px] text-[#8E9BA3]">薩賓娜開檔</div>
        {res.opens.map((o, j) => (
          <div key={j} className="absolute top-[60px] h-5" style={{ left: X0(o.t), width: `${(A[j] / horizon) * 100}%` }}>
            <div className={`absolute inset-0 ${o.t <= now ? (o.disc ? 'bg-[#9B3430]' : 'bg-[#4B5A66]') : 'bg-[#1E2830] ring-1 ring-[#4B5A66]'}`} />
            <span className="absolute inset-0 flex items-center justify-center font-mono text-[10.5px] text-[#F0E9DC]">{GUEST_SHORT[o.g]}</span>
          </div>
        ))}
        {stalls.map((ts, i) => (
          <div key={i} className="absolute top-[52px] h-1.5 bg-[#C89A5B]" style={{ left: X0(ts), width: `${(S[i] / horizon) * 100}%` }} title="拖延卡" />
        ))}
        <motion.div className="absolute inset-y-0 w-px bg-[#F0E9DC]" animate={{ left: X0(now) }} transition={{ duration: 0.1, ease: 'linear' }} />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-[#8E9BA3]/70">
        <span>0</span>
        <span>開工 d0 = {d0} 秒</span>
        <span>{horizon.toFixed(0)} 秒</span>
      </div>
    </div>
  )

  const queuePanel = (
    <div className="bg-[#111820]/85 px-3 py-2" data-testid="race-queue">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">米洛的回滾順序</span>
        <span className="text-[11px] text-[#8E9BA3]">預設依現在分數；第二筆固定多 30 秒索引鎖</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {queue.map((r, i) => (
          <div key={r.id} className="flex items-center gap-1 bg-[#1A232A] px-2 py-1">
            <span className="font-mono text-[11px] text-[#8E9BA3]">{i + 1}</span>
            <span className="font-serif-tc text-[13px] text-[#F0E9DC]">
              {GUEST_SHORT[r.g as PlanGuest]} {r.id.slice(1)}
            </span>
            <span className="font-mono text-[10.5px] text-[#C8A679]">{bitsOf(r.g).toFixed(2)} 位元</span>
            {phase === 'queue' && (
              <>
                <button className="btn btn-ghost !h-5 !w-5 !p-0 !text-[11px]" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${r.id} 往前`}>
                  ▲
                </button>
                <button className="btn btn-ghost !h-5 !w-5 !p-0 !text-[11px]" onClick={() => move(i, 1)} disabled={i === queue.length - 1} aria-label={`${r.id} 往後`}>
                  ▼
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )

  const left = (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="cleanup-race">
      {!R.showR && (
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <Ch6Plate id="il_sp6_06_sabine_radio" className="absolute inset-0" rain="light" />
          <div className="absolute left-3 top-3 bg-[#0D141A]/80 px-3 py-1.5 font-serif-tc text-[12px] text-[#D6CEBE]">
            她的開檔順序依意外程度：{order.map((g) => `${GUEST_SHORT[g]} ${bitsOf(g).toFixed(2)}`).join('、')}
            {phase === 'brief' ? '（先預測再驗算）' : ''}
          </div>
        </div>
      )}
      {queuePanel}
      {timeline}
    </div>
  )

  const rightActions =
    phase === 'queue' && gate.waiting ? (
      <ActionCard title="排好順序">
        <button className="choice choice-accent text-left" onClick={() => gate.fire('go')} data-testid="race-go">
          <div className="font-serif-tc text-[14px]">開始回滾</div>
          <div className="text-[11px] text-[#8E9BA3]">{queue.map((x) => x.id).join('、')}</div>
        </button>
        <label className="flex items-center gap-2 text-[12px] text-[#D6CEBE]">
          <input type="checkbox" checked={step} onChange={(e) => setStepMode(e.target.checked)} data-testid="race-stepmode" />
          節拍步進（每按一次前進 10 秒）
        </label>
      </ActionCard>
    ) : phase === 'race' ? (
      <ActionCard title={lockNow ? '克羅爾在旁邊：拖延卡暫時不能用' : `拖延卡 剩 ${stallsLeft} 張`}>
        <button className="choice text-left" disabled={stallsLeft <= 0 || lockNow} onClick={useStall} data-testid="stall-card">
          <div className="font-serif-tc text-[14px]">{stalls.length === 0 ? '找佩爾抱怨分數' : '問上校還出不出價'}</div>
          <div className="text-[11px] text-[#8E9BA3]">讓她晚 25 到 45 秒開下一份檔</div>
        </button>
        <label className="flex items-center gap-2 text-[12px] text-[#D6CEBE]">
          <input type="checkbox" checked={step} onChange={(e) => setStepMode(e.target.checked)} />
          節拍步進
        </label>
        {step && (
          <button className="btn" onClick={() => gate.fire('step')} disabled={!gate.waiting} data-testid="race-step">
            前進 10 秒
          </button>
        )}
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={2}
      title="子午線號・九層無線電室"
      subtitle="參 清除競速"
      clock={clock}
      clockSub="清除競速"
      progress={phase === 'done' ? 1 : phase === 'race' ? Math.min(1, now / Math.max(1, endT)) : 0.15}
      left={left}
      goal={phase === 'queue' ? '照她的開檔順序排米洛的回滾佇列' : phase === 'race' ? '在她打開檔案前回滾完；必要時打拖延卡' : '她會先查誰？'}
      showR={R.showR}
      rightActions={rightActions}
    />
  )
}
