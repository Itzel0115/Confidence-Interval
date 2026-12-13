// 6A 下毒配置盤（17:30–20:05）：5 個 GV-7 補登代幣自由加減，即時精確列舉崩盤／期望傷害／潰散；
// 17:52 范德堡夫人來電解鎖她的賓客卡；R1 驗算；送出後 20:00 灰鷗同步回條逐行彈出。
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine, useSequence } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { Alloc, GuestId, ImportLine, PlanGuest } from './core'
import { ALL_K5, GUEST_ROLE, GUEST_SHORT, PLAN_GUESTS, REF_ALLOC, TOKENS, WEIGHT, allocLabel, allocTotal, demoFlags, emptyAlloc, importRun, isCrash, kestrelScore, needFor, planEval, THR_MAIN } from './core'
import { Ch6Plate } from './Plates'
import type { ActProps } from './run'
import { taskR1 } from './tasks'
import { ch6Env, describeCh6 } from './tasks'

const CARD_ORDER: GuestId[] = ['O', 'K', 'D', 'P', 'V', 'S', 'R', 'W']
const f3 = (x: number) => x.toFixed(3)
const pct = (x: number) => `${(x * 100).toFixed(1)}%`

type Mode = 'intro' | 'plan' | 'sending' | 'receipt'

export function Act6A({ t, run, setRun, next }: ActProps) {
  const eng = useEngine()
  const lab = useRLab()
  const R = useRHold()
  const [mode, setMode] = useState<Mode>('intro')
  const [alloc, setAlloc] = useState<Alloc>(emptyAlloc())
  const [slots, setSlots] = useState<PlanGuest[]>([])
  const [vdbOpen, setVdbOpen] = useState(false)
  const [r1Done, setR1Done] = useState(false)
  const [clock, setClock] = useState('17:30')
  const [lines, setLines] = useState<ImportLine[]>([])
  const [shown, setShown] = useState(0)
  const [warnOne, setWarnOne] = useState(false)
  const said = useRef<Set<string>>(new Set())
  const gate = useGate<'r1' | 'send'>()
  const allocRef = useRef(alloc)
  allocRef.current = alloc
  const slotsRef = useRef(slots)
  slotsRef.current = slots

  const m = useMemo(() => planEval(alloc), [alloc])
  const used = allocTotal(alloc)

  useSequence(
    async (s) => {
      lab.resetEnv(ch6Env(), { describe: describeCh6 })
      audio.setRain('indoor')
      await s.say('CH6L_6A_OPEN', 'CH6_005', 'CH6_006', 'CH6_008')
      setMode('plan')
      await s.wait(1600)
      setClock('17:52')
      audio.phoneRing()
      await s.wait(900)
      await s.say('CH6_007')
      setVdbOpen(true)
      // 規劃：先 R1 驗算，再送出
      for (;;) {
        const act = await gate.wait(s)
        if (act === 'r1') {
          setClock('18:40')
          await R.run(s, taskR1())
          setR1Done(true)
          await s.say('CH6L_6A_ADA_IRONED')
          R.setHold(false)
          continue
        }
        break
      }
      // 送出批次
      setMode('sending')
      const a = allocRef.current
      const sl = slotsRef.current
      await s.say('CH6L_6A_SENT')
      setClock('20:00')
      audio.squelch()
      const res = importRun(sl, t)
      setLines(res.lines)
      setMode('receipt')
      for (let i = 1; i <= res.lines.length; i++) {
        setShown(i)
        audio.uiTick()
        await s.wait(520)
      }
      const f = demoFlags(res.k, THR_MAIN)
      const ref = PLAN_GUESTS.every((g) => a[g] === REF_ALLOC[g])
      if (ref) await s.say('CH6_009_REF')
      else {
        await s.say('CH6_009_ALT')
        if (res.lines.some((l) => !l.ok)) await s.say('CH6L_6A_SYNC_FAIL')
      }
      setRun({ alloc: a, slots: sl, importLines: res.lines, k: res.k, notes: { ...run.notes, '6A': `${allocLabel(a)}・崩盤機率 ${pct(planEval(a).crash)}・同步後 ${f.m} 位荒謬對象、傷害 ${f.D} 分${isCrash(f.D, f.m) ? '' : '（未達崩盤）'}` } })
      setClock('20:05')
      await s.wait(600)
      next()
    },
    [],
  )

  const sayOnce = (id: string) => {
    if (said.current.has(id) || !gate.waiting) return
    said.current.add(id)
    void eng.say(id)
  }
  const add = (g: PlanGuest, d: 1 | -1) => {
    if (mode !== 'plan') return
    if (d === 1 && used >= TOKENS) return
    if (d === -1 && alloc[g] === 0) return
    audio.chipClink()
    setWarnOne(false)
    setAlloc((a) => ({ ...a, [g]: a[g] + d }))
    setSlots((sl) => {
      if (d === 1) return [...sl, g]
      const i = sl.lastIndexOf(g)
      return i < 0 ? sl : [...sl.slice(0, i), ...sl.slice(i + 1)]
    })
    if (d === 1 && g === 'W') sayOnce('CH6L_6A_SOMM')
    if (d === 1 && g === 'R') sayOnce('CH6L_6A_ROCHE')
  }
  const preset = (a: Alloc) => {
    if (mode !== 'plan') return
    audio.chipClink()
    setAlloc({ ...a })
    setSlots(PLAN_GUESTS.flatMap((g) => Array.from({ length: a[g] }, () => g)))
  }
  const targets = PLAN_GUESTS.filter((g) => alloc[g] > 0).length
  const trySend = () => {
    if (used === 0) return
    if (targets <= 1 && !warnOne) {
      setWarnOne(true)
      sayOnce('CH6L_6A_FINK_TWO')
      return
    }
    gate.fire('send')
  }

  const narrow = R.showR
  const left = (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1" data-testid="poison-planner">
      {!narrow && (
        <div className="relative h-[clamp(90px,16vh,150px)] shrink-0 overflow-hidden">
          <Ch6Plate id="il_sp6_01_pier_boarding" rain="light" className="absolute inset-0" />
          <div className="absolute bottom-2 left-3 font-serif-tc text-[12px] tracking-[0.3em] text-[#E4DFD4]/85">灰鷗企業介面・GV-7 補登</div>
        </div>
      )}
      <div className="flex items-baseline justify-between px-0.5">
        <span className="font-serif-tc text-[13px] tracking-[0.2em] text-[#E4DFD4]">補登代幣</span>
        <span className="flex items-center gap-1.5" aria-label={`已用 ${used} 枚，共 ${TOKENS} 枚`}>
          {Array.from({ length: TOKENS }, (_, i) => (
            <span key={i} className={`inline-block h-3 w-3 rounded-full ${i < used ? 'bg-[#C89A5B]' : 'bg-[#2A3640] ring-1 ring-[#4B616E]'}`} />
          ))}
          <span className="ml-1 font-mono text-[12px] text-[#C8A679]">
            {used}/{TOKENS}
          </span>
        </span>
      </div>
      <div className={`grid gap-2 ${narrow ? 'grid-cols-2' : 'grid-cols-4'}`}>
        {CARD_ORDER.map((g) => (
          <GuestCard key={g} g={g} n={g === 'O' || g === 'S' ? 0 : alloc[g as PlanGuest]} locked={g === 'V' && !vdbOpen} canAdd={mode === 'plan' && used < TOKENS} canEdit={mode === 'plan'} onAdd={(d) => add(g as PlanGuest, d)} />
        ))}
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2 bg-[#0F161C]/90 px-3 py-2" data-testid="plan-metrics">
        <Metric label="崩盤機率" sub="至少兩位荒謬對象、傷害五分以上" v={pct(m.crash)} hot={m.crash >= 0.7} />
        <Metric label="期望傷害" sub="每人傷害乘上被標機率" v={m.expDmg.toFixed(2)} hot={m.expDmg >= 5} />
        <Metric label="潰散機率" sub="傷害八分以上" v={pct(m.rout)} hot={m.rout >= 0.5} />
      </div>
      {mode === 'plan' && (
        <div className="flex flex-wrap items-center gap-2 px-0.5 text-[12px]">
          <span className="font-serif-tc text-[#8E9BA3]">快速對照</span>
          <button className="btn btn-ghost !px-2 !py-1 !text-[12px]" onClick={() => preset(REF_ALLOC)} data-testid="preset-ref">
            克3＋達1＋佩1
          </button>
          <button className="btn btn-ghost !px-2 !py-1 !text-[12px]" onClick={() => preset(ALL_K5)} data-testid="preset-k5">
            全押克5
          </button>
          <button className="btn btn-ghost !px-2 !py-1 !text-[12px]" onClick={() => preset(emptyAlloc())}>
            清空
          </button>
          <span className="ml-auto font-serif-tc text-[11px] text-[#8E9BA3]">第六筆會轉週一人工審核，上限五筆</span>
        </div>
      )}
      <AnimatePresence>{mode === 'receipt' && <Receipt lines={lines} shown={shown} />}</AnimatePresence>
    </div>
  )

  const rightActions =
    mode === 'plan' && gate.waiting && !R.writing ? (
      <ActionCard title="下一步">
        <button className={`choice ${r1Done ? '' : 'choice-accent'} text-left`} onClick={() => gate.fire('r1')} data-testid="btn-r1">
          <div className="font-serif-tc text-[14px]">{r1Done ? '再驗算一次' : '用 R 驗算跨線機率'}</div>
          <div className="text-[11.5px] text-[#8E9BA3]">二項分配：至少幾筆成功</div>
        </button>
        <button className={`choice ${r1Done ? 'choice-accent' : ''} text-left`} disabled={used === 0 || !r1Done} onClick={trySend} data-testid="btn-send">
          <div className="font-serif-tc text-[14px]">{warnOne ? '仍要送出' : '送出批次'}</div>
          <div className="text-[11.5px] text-[#8E9BA3]">{r1Done ? `${allocLabel(alloc)}・八點同步` : '先完成 R 驗算'}</div>
        </button>
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={0}
      title="子午線號・事務長室外走廊"
      subtitle="壹 下毒配置"
      clock={clock}
      clockSub="11月22日 星期日"
      progress={mode === 'receipt' ? 1 : mode === 'plan' ? 0.4 : 0.1}
      left={left}
      goal={mode === 'plan' ? '分配五個補登代幣：至少兩位荒謬對象、傷害合計五分以上' : mode === 'receipt' ? '八點同步回條' : '聽簡報'}
      showR={R.showR}
      rightActions={rightActions}
    />
  )
}

function Metric({ label, sub, v, hot }: { label: string; sub: string; v: string; hot: boolean }) {
  return (
    <div className="flex flex-col">
      <span className="font-serif-tc text-[11px] tracking-[0.16em] text-[#8E9BA3]">{label}</span>
      <span className={`font-mono text-[22px] leading-tight tabular ${hot ? 'text-[#E4C48F]' : 'text-[#D6CEBE]'}`}>{v}</span>
      <span className="text-[10.5px] leading-tight text-[#8E9BA3]/80">{sub}</span>
    </div>
  )
}

function GuestCard({ g, n, locked, canAdd, canEdit, onAdd }: { g: GuestId; n: number; locked: boolean; canAdd: boolean; canEdit: boolean; onAdd: (d: 1 | -1) => void }) {
  const fixed = g === 'O'
  const blank = g === 'S'
  const s0 = kestrelScore(g, 0)
  const need = needFor(g, THR_MAIN)
  const now = kestrelScore(g, Math.min(n, 3))
  const w = g === 'O' || g === 'S' ? null : WEIGHT[g]
  const cross = now >= THR_MAIN
  return (
    <div className={`relative flex flex-col gap-1 px-2.5 py-2 ${blank || locked ? 'bg-[#141B21]/70' : 'paper-sheet'} ${cross && !fixed ? 'ring-1 ring-[#6B2F2C]' : ''}`} data-testid={`guest-${g}`}>
      <div className="flex items-baseline justify-between">
        <span className={`font-serif-tc text-[14px] font-bold ${blank || locked ? 'text-[#8E9BA3]' : 'text-[#262E36]'}`}>{GUEST_SHORT[g]}</span>
        {w !== null && <span className={`font-mono text-[11px] ${locked ? 'text-[#8E9BA3]' : 'text-[#6B2F2C]'}`}>傷害 {w}</span>}
      </div>
      <div className={`text-[10.5px] leading-tight ${blank || locked ? 'text-[#8E9BA3]/80' : 'text-[#665C50]'}`}>{GUEST_ROLE[g]}</div>
      {blank ? (
        <div className="mt-1 text-[11px] leading-snug text-[#8E9BA3]">簽到表上只簽了一個大寫 S，資料抓不到</div>
      ) : locked ? (
        <div className="mt-1 text-[11px] leading-snug text-[#8E9BA3]">缺出生日期，暫時無法補登</div>
      ) : (
        <>
          <div className="flex items-baseline gap-2 font-mono text-[11.5px] text-[#262E36]">
            <span>週六 {f3(s0)}</span>
            <span className={cross ? 'font-bold text-[#6B2F2C]' : ''}>現在 {f3(now)}</span>
          </div>
          <div className="text-[10.5px] text-[#665C50]">
            {fixed ? '羅許的示範品，不補登' : need === null ? '三筆也跨不過 0.80' : `跨 0.80 需 ${need} 筆成功`}
            {g === 'R' && '・被標時她二十秒就開工'}
          </div>
          {!fixed && (
            <div className="mt-0.5 flex items-center gap-1.5">
              <button className="flex h-6 w-6 items-center justify-center bg-[#262E36] text-[14px] leading-none text-[#F0E9DC] hover:bg-[#3A4650] disabled:opacity-25" disabled={!canEdit || n === 0} onClick={() => onAdd(-1)} aria-label={`減少 ${GUEST_SHORT[g]} 一筆`}>
                －
              </button>
              <span className="w-6 text-center font-mono text-[14px] text-[#262E36]">{n}</span>
              <button className="flex h-6 w-6 items-center justify-center bg-[#262E36] text-[14px] leading-none text-[#F0E9DC] hover:bg-[#3A4650] disabled:opacity-25" disabled={!canAdd} onClick={() => onAdd(1)} aria-label={`增加 ${GUEST_SHORT[g]} 一筆`}>
                ＋
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Receipt({ lines, shown }: { lines: ImportLine[]; shown: number }) {
  return (
    <motion.div className="bg-[#0F161C]/95 px-3 py-2 font-mono text-[12px]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} data-testid="sync-receipt">
      <div className="mb-1 font-serif-tc text-[11px] tracking-[0.22em] text-[#8E9BA3]">20:00 灰鷗同步回條</div>
      {lines.slice(0, shown).map((l, i) => (
        <motion.div key={i} className="flex justify-between" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <span className="text-[#D6CEBE]">
            第 {i + 1} 筆・{GUEST_SHORT[l.g]} 第 {l.n} 筆
          </span>
          <span className={l.ok ? 'text-[#7A9C88]' : 'text-[#C46A62]'}>
            u = {l.u.toFixed(4)}・{l.ok ? '已同步' : '逾時失敗'}
          </span>
        </motion.div>
      ))}
    </motion.div>
  )
}
