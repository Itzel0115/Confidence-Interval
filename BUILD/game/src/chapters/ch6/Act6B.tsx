// 6B 船長晚宴與現場示範（21:00–21:48）：跑馬燈逐一掃描七位賓客，右上角即時傷害 D／荒謬人數 m；
// 克羅爾被標時環境音壓低 6 dB、只說「……林德。」；R2 現場核算；I1／I2／I3 補救牌；未崩盤則觸發安全網。
import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useSequence } from '../../engine'
import type { Seq } from '../../engine'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { DemoState, GuestId, Tier } from './core'
import { GUEST_ZH, SCAN_ORDER, WEIGHT, applyI1, applyI2, applyI3, d0Of, demoCrash, demoInit, grade6A, grade6B, scoreOf, tierOf } from './core'
import type { Ch6PlateId } from './Plates'
import { Ch6Plate } from './Plates'
import type { ActProps } from './run'
import { taskR2 } from './tasks'

const TIER_ZH: Record<Tier, string> = { ROUT: '全場潰散', COLLAPSE: '拍賣崩盤', REMEDY: '補救後崩盤', SAFETY_NET: '安全網：夫人離席' }
type Remedy = 'I1' | 'I2' | 'I3' | 'end'

export function Act6B({ t, run, setRun, next }: ActProps) {
  const R = useRHold()
  const [demo, setDemo] = useState<DemoState>(() => demoInit(run.k))
  const demoRef = useRef(demo)
  const setD = (d: DemoState) => {
    demoRef.current = d
    setDemo(d)
  }
  const [revealed, setRevealed] = useState(0)
  const revealedRef = useRef(0)
  const [plate, setPlate] = useState<Ch6PlateId>('il_sp6_02_captains_table')
  const [clock, setClock] = useState('21:00')
  const [phase, setPhase] = useState<'scan' | 'remedy' | 'done'>('scan')
  const [tier, setTier] = useState<Tier | null>(null)
  const pendingI1 = useRef<boolean | null>(null)
  const [i1Asked, setI1Asked] = useState(false)
  const flags = useRef({ i1Good: false, i1Early: false, over: false, i3Back: false })
  const gate = useGate<Remedy>()
  const fl = (g: GuestId, d: DemoState) => g !== 'S' && scoreOf(g, d.k) >= d.thr
  const absurdSeen = () => SCAN_ORDER.slice(0, revealedRef.current).some((g) => g !== 'O' && fl(g, demoRef.current))

  const playI1 = async (s: Seq) => {
    const seen = pendingI1.current
    pendingI1.current = null
    if (seen === null) return
    const before = demoRef.current
    const d = applyI1(before, seen)
    setD(d)
    if (d.i1) {
      flags.current.i1Good = true
      await s.say('CH6L_6B_I1')
    } else {
      flags.current.i1Early = true
      await s.say('CH6L_6B_I1_EARLY')
    }
  }

  useSequence(
    async (s) => {
      audio.setRain('indoor')
      await s.say('CH6_010', 'CH6_011')
      setRevealed(1)
      revealedRef.current = 1
      for (let i = 1; i < SCAN_ORDER.length; i++) {
        await s.wait(900)
        const g = SCAN_ORDER[i]
        setRevealed(i + 1)
        revealedRef.current = i + 1
        audio.uiTick()
        const d = demoRef.current
        const hit = fl(g, d)
        const planned = g !== 'S' && run.alloc[g as keyof typeof run.alloc] > 0
        if (g === 'K' && hit) {
          audio.duckRain(-6, 3200)
          setPlate('il_sp6_03_kroll_doorway')
          await s.wait(700)
          await s.say('CH6_012_KROLL')
        } else if (g === 'K' && planned) await s.say('CH6L_6B_KROLL_NOT')
        else if (g === 'D' && hit) {
          setPlate('il_sp6_04_dinner_collapse')
          await s.say('CH6_013_DASK')
        } else if (g === 'P' && hit) await s.say('CH6_014_PELL')
        else if (g === 'P' && planned) await s.say('CH6L_6B_PELL_LOW')
        else if (g === 'V' && hit) await s.say('CH6_015_VDB')
        await playI1(s)
      }
      await s.wait(600)
      await playI1(s)
      setClock('21:24')
      // R2：現場核算
      await R.run(s, taskR2(demoRef.current.k))
      R.setHold(false)
      setPhase('remedy')
      if (!demoCrash(demoRef.current)) await s.say('CH6L_6B_REMEDY_NEED')
      for (;;) {
        const act = await gate.wait(s)
        if (act === 'end') break
        const before = demoRef.current
        const already = demoCrash(before)
        if (act === 'I1') {
          pendingI1.current = absurdSeen()
          await playI1(s)
        } else if (act === 'I2') {
          await s.say('CH6L_6B_I2', 'CH6L_6B_I2_ROCHE')
          const d = applyI2(before, run.alloc, t)
          setD(d)
          audio.squelch()
        } else {
          await s.say('CH6L_6B_I3')
          const d = applyI3(before)
          setD(d)
          if (d.adj > before.adj) await s.say('CH6L_6B_I3_DASK')
          else {
            flags.current.i3Back = true
            await s.say('CH6L_6B_I3_NONE')
          }
        }
        if (already && act !== 'I1') {
          flags.current.over = true
          await s.say('CH6L_6B_OVER')
        }
      }
      // 收場
      const d = demoRef.current
      const tr = tierOf(d)
      setTier(tr)
      setPhase('done')
      setClock('21:46')
      if (tr === 'SAFETY_NET') {
        await s.say('CH6L_6B_SAFETY', 'CH6L_6B_SAFETY_SELWYN')
      } else {
        setPlate('il_sp6_04_dinner_collapse')
        await s.say('CH6_016_SELWYN')
        if (d.fl.includes('K')) await s.say('CH6_017_ROCHE')
        else await s.say('CH6L_6B_DESSERT')
      }
      const base = d.baseCrash
      const remedyRight = base ? !d.usedI2 && !d.usedI3 : tr === 'REMEDY'
      const g6B = grade6B(tr, flags.current.i1Good, flags.current.over, flags.current.i3Back, flags.current.i1Early)
      const g6A = grade6A(run.alloc, t, tr, remedyRight)
      const d0 = d0Of(d.m, tr === 'ROUT', d.fl.includes('R'), d.usedI2)
      setRun((r) => ({
        demo: d,
        tier: tr,
        i1Good: flags.current.i1Good,
        i1Early: flags.current.i1Early,
        overRemedy: flags.current.over,
        i3Backfire: flags.current.i3Back,
        remedyRight,
        d0,
        grades: { ...r.grades, '6A': g6A, '6B': g6B },
        notes: { ...r.notes, '6B': `${TIER_ZH[tr]}・${d.m} 位荒謬對象、傷害 ${d.D} 分${d.usedI2 ? '・用了重新同步' : ''}${d.usedI3 ? '・質疑門檻' : ''}` },
      }))
      await s.wait(800)
      next()
    },
    [],
  )

  const shownD = (() => {
    const d = demo
    if (phase !== 'scan') return { D: d.D, m: d.m }
    const vis = SCAN_ORDER.slice(0, revealed).filter((g) => g !== 'O' && g !== 'S' && fl(g, d)) as (keyof typeof WEIGHT)[]
    return { D: vis.reduce((s, g) => s + WEIGHT[g], 0) + (d.i1 ? 1 : 0) + d.adj, m: vis.length }
  })()
  const crashNow = shownD.m >= 2 && shownD.D >= 5

  const left = (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="dinner-demo">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence mode="sync">
          <motion.div key={plate} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
            <Ch6Plate id={plate} className="absolute inset-0" kenBurns={0.05} />
          </motion.div>
        </AnimatePresence>
        <div className="absolute right-3 top-3 flex gap-3 bg-[#0D141A]/80 px-3 py-1.5 font-mono tabular" data-testid="dinner-counter">
          <span className={shownD.D >= 5 ? 'text-[#E4C48F]' : 'text-[#D6CEBE]'}>傷害 D {shownD.D}</span>
          <span className={shownD.m >= 2 ? 'text-[#E4C48F]' : 'text-[#D6CEBE]'}>荒謬 m {shownD.m}</span>
          <span className="font-serif-tc text-[12px] text-[#8E9BA3]">門檻 {demo.thr.toFixed(2)}</span>
        </div>
        {tier && (
          <motion.div className="absolute left-3 top-3 bg-[#6B2F2C]/90 px-3 py-1 font-serif-tc text-[13px] tracking-[0.2em] text-[#F0E9DC]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {TIER_ZH[tier]}
          </motion.div>
        )}
      </div>
      <div className="shrink-0 bg-[#0A0F13] px-3 py-2" data-testid="marquee">
        <div className="mb-1 font-serif-tc text-[11px] tracking-[0.22em] text-[#8E9BA3]">紅隼現場掃描</div>
        <div className="grid grid-cols-1 gap-0.5 font-mono text-[12.5px]">
          {SCAN_ORDER.slice(0, revealed).map((g) => {
            const sc = scoreOf(g, demo.k)
            const hit = fl(g, demo)
            return (
              <motion.div key={g} className="flex justify-between" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}>
                <span className={hit ? 'text-[#F0E9DC]' : 'text-[#8E9BA3]'}>{GUEST_ZH[g]}</span>
                <span className={hit ? 'text-[#E4C48F]' : 'text-[#8E9BA3]'}>
                  {sc.toFixed(3)} {hit ? '［標記］' : ''}
                </span>
              </motion.div>
            )
          })}
        </div>
        {demo.retried.length > 0 && (
          <div className="mt-1 text-[11px] text-[#8E9BA3]">
            重新同步：{demo.retried.map((l) => `${l.g}${l.n} ${l.ok ? '補上' : '又逾時'}`).join('、')}
          </div>
        )}
      </div>
    </div>
  )

  const card = (id: Exclude<Remedy, 'end'>, title: string, sub: string, disabled: boolean) => (
    <button className="choice text-left" disabled={disabled} onClick={() => (phase === 'scan' ? askI1() : gate.fire(id))} data-testid={`remedy-${id}`}>
      <div className="font-serif-tc text-[13.5px]">{title}</div>
      <div className="text-[11px] text-[#8E9BA3]">{sub}</div>
    </button>
  )
  const askI1 = () => {
    if (i1Asked || demo.i1 || demo.i1Wasted) return
    setI1Asked(true)
    pendingI1.current = absurdSeen()
  }
  const scanCards = phase === 'scan' && revealed >= 1 && !R.showR
  const rightActions =
    scanCards || (phase === 'remedy' && gate.waiting) ? (
      <ActionCard title={crashNow ? '現場已崩盤：補救牌不必再打' : '現場提詞與補救牌'}>
        {card('I1', '替被冒犯的賓客說一句', '傷害加一分；要在有人被荒謬指認之後', i1Asked || demo.i1 || demo.i1Wasted)}
        {phase === 'remedy' && card('I2', '建議羅許手動重新同步', `重抽逾時的那幾筆；她開工提早三十秒`, demo.usedI2)}
        {phase === 'remedy' && card('I3', '質疑門檻為何從 0.50 改成 0.80', '門檻降回 0.50：有人新跨線加一分，沒有就扣一分', demo.usedI3)}
        {phase === 'remedy' && (
          <button className="choice choice-accent text-left" onClick={() => gate.fire('end')} data-testid="remedy-end">
            <div className="font-serif-tc text-[14px]">讓示範結束</div>
            <div className="text-[11px] text-[#8E9BA3]">{crashNow ? '兩位以上荒謬、傷害五分以上' : '還沒崩盤：夫人會出手當安全網'}</div>
          </button>
        )}
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={1}
      title="子午線號・船長餐廳"
      subtitle="貳 晚宴示範"
      clock={clock}
      clockSub="船長晚宴"
      progress={phase === 'done' ? 1 : phase === 'remedy' ? 0.7 : revealed / 10}
      left={left}
      goal={phase === 'scan' ? '盯住跑馬燈：至少兩位荒謬對象、傷害五分以上' : phase === 'remedy' ? '要不要打補救牌？' : '示範結束'}
      showR={R.showR}
      rightActions={rightActions}
    />
  )
}
