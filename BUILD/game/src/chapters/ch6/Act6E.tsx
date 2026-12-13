// 6E 另一把椅子（22:24–23:48）：薩賓娜切入頻道（冷灰空白框）；
// 第一回合首次亮出 CH4 習慣計數＋R5（加一平滑、區碼貝氏更新）；第二回合層級思考；
// 第三回合 R6 極小化極大＋三條權重滑桿與二十面骰；結局：主舷梯／補給門／引水梯／夫人小艇／游上岸。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useSequence } from '../../engine'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { Exit3, ExitRoute } from './core'
import { EXIT_IDX, ROUND_ATTR, ROUTE_ZH, R_WIN, R_WIN_R4, ZONE_R1, dieExit, dieFail, dieGuarantee, grade6E, herR3Block, minimax, r1Posterior, r2Block, roundRank, thetaOf } from './core'
import type { Ch6PlateId } from './Plates'
import { Ch6Plate } from './Plates'
import type { ActProps } from './run'
import { taskR5, taskR6 } from './tasks'

const EXIT_ZH: Record<Exit3, string> = { '3A': '前門・四層主舷梯', '3B': '補給門・二層', '3C': '引水梯・六層右舷' }
const EXIT_COLOR: Record<Exit3, string> = { '3A': '#B87333', '3B': '#3E6B53', '3C': '#6B2F2C' }
const ROUTE_LABEL: Record<ExitRoute, string> = { FRONT_DOOR: '主舷梯前門', SUPPLY_DOOR: '補給門', PILOT_LADDER: '引水梯', VDB_LAUNCH: '范德堡夫人的小艇', SWIM: '游上九號碼頭' }
const P_CATCH = 0.8
const ROLL_LIMIT_S = 60

type Phase = 'intro' | 'r1' | 'r2' | 'r3' | 'exit'

export function Act6E({ t, f, run, setRun, next }: ActProps) {
  const R = useRHold()
  const th = useMemo(() => thetaOf(f.habit), [f.habit])
  const r4 = f.hasFrontDoorCode
  const rr = r4 ? R_WIN_R4 : R_WIN
  const mm = useMemo(() => minimax(rr), [rr])
  const qHer = useMemo(() => minimax(R_WIN).q_star, [])
  const fx = t.fixed_6e
  const [phase, setPhase] = useState<Phase>('intro')
  const [clock, setClock] = useState('22:24')
  const [plate, setPlate] = useState<Ch6PlateId>('il_sp6_06_sabine_radio')
  const [r5Done, setR5Done] = useState(false)
  const [c1, setC1] = useState<string | null>(null)
  const [c2, setC2] = useState<string | null>(null)
  const [reroll, setReroll] = useState(false)
  const total = reroll ? 18 : 20
  const def = t.best_die[r4 ? 'R4' : 'noR4'].w
  const [wa, setWa] = useState(def[0])
  const [wb, setWb] = useState(def[1])
  const w = [wa, wb, Math.max(0, total - wa - wb)]
  const wRef = useRef(w)
  wRef.current = w
  const rerollRef = useRef(reroll)
  rerollRef.current = reroll
  const [rolling, setRolling] = useState(false)
  const [face, setFace] = useState<number | null>(null)
  const [left, setLeft] = useState(ROLL_LIMIT_S)
  const gate = useGate<'roll' | 'timeout'>()
  const [route, setRoute] = useState<ExitRoute | null>(null)

  useSequence(
    async (s) => {
      audio.trainWhistle()
      await s.say('CH6_024')
      audio.squelch()
      await s.wait(500)
      await s.say('CH6_025', 'CH6_026')
      // ------------------------------------------------ 第一回合
      setPhase('r1')
      setClock('22:30')
      await R.run(s, taskR5(f.habit))
      setR5Done(true)
      R.setHold(false)
      const rank1 = roundRank(th, 1)
      const b1 = rank1[0].o
      const post = r1Posterior(th, ZONE_R1[b1])
      const p1 = await s.ask(
        Object.keys(ROUND_ATTR[1]).map((o) => ({ id: o, label: `${o}　${ROUTE_ZH[o]}`, sub: `她守這條的機率 ${post[o].toFixed(3)}` })),
        '第一回合：奧斯卡走哪一條？',
      )
      setC1(p1)
      const contact1 = p1 === b1 && fx.u1 < P_CATCH
      if (p1 === b1) await s.say(contact1 ? 'CH6_027_R1_HIT' : 'CH6L_6E_R1_LUCK')
      else if (p1 === '1B') await s.say('CH6_027_R1_OK')
      else if (p1 === '1C') await s.say('CH6L_6E_R1_C')
      else await s.say('CH6L_6E_R1_LUCK')
      // ------------------------------------------------ 第二回合
      setPhase('r2')
      setClock('22:48')
      await s.say('CH6_028')
      const b2 = r2Block(th, p1)
      const p2 = await s.ask(
        roundRank(th, 2).map((x, i) => ({ id: x.o, label: `${x.o}　${ROUTE_ZH[x.o]}`, sub: `習慣排名第 ${i + 1}` })),
        '第二回合：她在讀你的部署。走哪一條？',
      )
      setC2(p2)
      const contact2 = p2 === b2 && fx.u2 < P_CATCH
      if (contact2) await s.say(run.demo?.fl.includes('K') ? 'CH6_029_R2_KROLL' : 'CH6L_6E_R2_PLAIN')
      else await s.say('CH6_029_R2_OK')
      await s.say('CH6L_6E_R2_ADA')
      // ------------------------------------------------ 第三回合
      setPhase('r3')
      setClock('23:04')
      await R.run(s, taskR6(r4))
      R.setHold(false)
      await s.say('CH6_030', 'CH6_031')
      setLeft(ROLL_LIMIT_S)
      const iv = window.setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000)
      const to = window.setTimeout(() => gate.fire('timeout'), ROLL_LIMIT_S * 1000)
      let act: 'roll' | 'timeout'
      try {
        act = await gate.wait(s)
      } finally {
        window.clearInterval(iv)
        window.clearTimeout(to)
      }
      const wFinal = [...wRef.current]
      const rer = rerollRef.current
      let exit: Exit3
      let die: number | null = null
      if (act === 'roll') {
        setRolling(true)
        for (let i = 0; i < 12; i++) {
          setFace(1 + ((i * 7 + 3) % 20))
          if (i % 3 === 0) audio.chipClink()
          await s.wait(90 + i * 9)
        }
        die = rer ? fx.die_reroll : fx.die
        setFace(die)
        setRolling(false)
        await s.say('CH6_032')
        exit = dieExit(die, wFinal)
        await s.say(exit === '3A' ? 'CH6L_6E_DIE_A' : exit === '3B' ? 'CH6L_6E_DIE_B' : 'CH6L_6E_DIE_C')
      } else {
        exit = '3B'
        await s.say('CH6L_6E_TIMEOUT')
      }
      const b3 = herR3Block(fx.v3, qHer)
      const u3 = rer ? fx.u3_reroll : fx.u3
      const fail3 = exit === b3 ? u3 < P_CATCH : u3 < rr[EXIT_IDX[exit]]
      const vdbFlagged = !!run.demo?.fl.includes('V')
      const rt: ExitRoute = !fail3 ? ({ '3A': 'FRONT_DOOR', '3B': 'SUPPLY_DOOR', '3C': 'PILOT_LADDER' } as const)[exit] : exit !== '3C' && !vdbFlagged ? 'VDB_LAUNCH' : 'SWIM'
      setRoute(rt)
      setPhase('exit')
      setPlate('il_sp6_07_gangway_exit')
      setClock('23:18')
      audio.setRain('platform')
      if (rt === 'FRONT_DOOR') await s.say('CH6_033_FRONT')
      else if (rt === 'SUPPLY_DOOR') await s.say('CH6L_6E_EXIT_SUPPLY', 'CH6L_6E_PIER')
      else if (rt === 'PILOT_LADDER') await s.say('CH6L_6E_EXIT_PILOT', 'CH6L_6E_PIER')
      else if (rt === 'VDB_LAUNCH') await s.say('CH6_033_LAUNCH', 'CH6L_6E_LAUNCH_OK', 'CH6L_6E_PIER')
      else await s.say('CH6_033_SWIM', 'CH6L_6E_PIER')
      setClock('23:48')
      audio.trainWhistle()
      await s.say('CH6_034', 'CH6_035')
      const contacts = (contact1 ? 1 : 0) + (contact2 ? 1 : 0)
      const r1Best = post[p1] <= Math.min(...Object.values(post)) + 1e-12
      const guarantee = act === 'roll' ? dieGuarantee(wFinal, rr) : 0.8
      const tot = wFinal.reduce((a, b) => a + b, 0)
      const weightsClose = act === 'roll' && wFinal.every((x, i) => Math.abs(x / tot - mm.p_star[i]) <= 0.05)
      const avoided = p2 !== b2
      const g = grade6E(contacts, fail3, r1Best, guarantee, avoided, weightsClose, avoided)
      setRun((r) => ({
        exitRoute: rt,
        rolledDie: act === 'roll',
        dieValue: die,
        weights: wFinal,
        grades: { ...r.grades, '6E': g },
        notes: { ...r.notes, '6E': `第一回合 ${p1}・第二回合 ${p2}・${act === 'roll' ? `骰子 ${wFinal.join('/')} 擲出 ${die}` : '沒有擲骰'}・${ROUTE_LABEL[rt]}・保證上限 ${guarantee.toFixed(4)}` },
      }))
      await s.wait(1200)
      next()
    },
    [],
  )

  // 空白鍵／Enter 也能擲骰
  const canRoll = phase === 'r3' && gate.waiting
  useEffect(() => {
    if (!canRoll) return
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'text'))) return
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault()
        gate.fire('roll')
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [canRoll, gate])

  const fails = dieFail(w, rr)
  const g = Math.max(...fails)

  // ------------------------------------------------------------- 左欄
  const habitTable = (
    <div className="paper-sheet px-3 py-2" data-testid="habit-reveal">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="font-serif-tc text-[12px] font-bold tracking-[0.2em] text-[#262E36]">她手上的表：昨晚的習慣</span>
        <span className="font-serif-tc text-[11px] text-[#665C50]">{f.habitKnown ? '取自第四章的追逐' : '參考局'}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-[12px] text-[#3A3128]">
        {(
          [
            ['往水邊', f.habit.W, f.habit.nW],
            ['走員工通道', f.habit.S, f.habit.nS],
            ['往下層甲板', f.habit.D, f.habit.nD],
          ] as const
        ).map(([lab, k, n], i) => (
          <div key={lab} className="flex flex-col">
            <span className="font-serif-tc">{lab}</span>
            <span className="font-mono text-[15px] font-bold">
              {k}／{n}
            </span>
            <span className="font-mono text-[11px] text-[#665C50]">{r5Done ? `加一平滑 ${th[i].toFixed(3)}` : '　'}</span>
          </div>
        ))}
      </div>
    </div>
  )
  const note = (
    <div className="bg-[#E9E1CF] px-3 py-2 shadow-[0_6px_16px_rgba(0,0,0,0.4)]" style={{ transform: 'rotate(-1.2deg)' }} data-testid="ch5-note">
      <div className="font-serif-tc text-[10.5px] tracking-[0.2em] text-[#665C50]">抽屜裡的便條</div>
      <div className="font-serif-tc text-[18px] text-[#262E36]">{f.note}</div>
    </div>
  )
  const routes = (rnd: 1 | 2) => {
    const rank = roundRank(th, rnd)
    const post = rnd === 1 && r5Done ? r1Posterior(th, ZONE_R1[rank[0].o]) : null
    const mine = rnd === 1 ? c1 : c2
    return (
      <div className="flex flex-col gap-1.5 bg-[#0F161C]/90 px-3 py-2">
        <div className="font-serif-tc text-[11px] tracking-[0.2em] text-[#8E9BA3]">{rnd === 1 ? `米洛截到保全頻道：「兩個人，${ZONE_R1[rank[0].o]} 區。」` : '層級思考：你多想一層，她都在三列裡等你'}</div>
        {rank.map((x, i) => (
          <div key={x.o} className={`grid grid-cols-[42px_1fr_auto] items-center gap-2 text-[12.5px] ${mine === x.o ? 'text-[#F0E9DC]' : 'text-[#D6CEBE]'}`}>
            <span className="font-mono text-[#C8A679]">{x.o}</span>
            <span className="font-serif-tc">
              {ROUTE_ZH[x.o]}
              {rnd === 1 && <span className="ml-2 text-[11px] text-[#8E9BA3]">終點 {ZONE_R1[x.o]} 區</span>}
              {rnd === 2 && <span className="ml-2 text-[11px] text-[#8E9BA3]">{['照習慣走（第零層）', '避開她的第一名（第一層）', '猜她會猜你避開（第二層）'][i]}</span>}
            </span>
            <span className="font-mono text-[11.5px] text-[#8E9BA3]">
              習慣 {x.s.toFixed(3)}
              {post && <span className="ml-2 text-[#E4C48F]">守 {post[x.o].toFixed(3)}</span>}
            </span>
          </div>
        ))}
        {rnd === 2 && c1 && <div className="text-[11px] text-[#8E9BA3]">她守的不是路，是排名：你第一回合選了排名第 {roundRank(th, 1).findIndex((x) => x.o === c1) + 1} 的那條。</div>}
      </div>
    )
  }
  const dieStrip = (
    <div className="flex h-5 w-full" aria-label="二十面骰分段">
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1
        const e = dieExit(n, w)
        return (
          <div key={n} className="flex flex-1 items-center justify-center font-mono text-[9.5px] text-[#F0E9DC]" style={{ background: EXIT_COLOR[e], opacity: face === n ? 1 : 0.72, outline: face === n ? '2px solid #F0E9DC' : undefined }}>
            {n}
          </div>
        )
      })}
      {reroll && <div className="flex w-[9%] items-center justify-center bg-[#2A3640] font-mono text-[9.5px] text-[#8E9BA3]">19 20 重擲</div>}
    </div>
  )
  const dice = (
    <div className="flex flex-col gap-2 bg-[#0F161C]/90 px-3 py-2" data-testid="dice-panel">
      <div className="flex items-baseline justify-between">
        <span className="font-serif-tc text-[12px] tracking-[0.2em] text-[#E4DFD4]">二十面骰的分段</span>
        <span className="text-[11px] text-[#8E9BA3]">單押任一出口：最壞 0.800・理論最佳 {mm.v_star.toFixed(3)}</span>
      </div>
      {dieStrip}
      <div className="grid grid-cols-3 gap-3">
        {(['3A', '3B', '3C'] as Exit3[]).map((e, i) => (
          <div key={e} className="flex flex-col gap-1">
            <span className="font-serif-tc text-[12px]" style={{ color: EXIT_COLOR[e] === '#6B2F2C' ? '#C46A62' : EXIT_COLOR[e] === '#3E6B53' ? '#7A9C88' : '#D79A5E' }}>
              {EXIT_ZH[e]}
            </span>
            {i < 2 ? (
              <input
                type="range"
                min={0}
                max={total}
                value={i === 0 ? wa : wb}
                disabled={phase !== 'r3' || rolling || face !== null}
                onChange={(ev) => {
                  const v = Number(ev.target.value)
                  if (i === 0) {
                    setWa(Math.min(v, total))
                    if (v + wb > total) setWb(total - v)
                  } else {
                    setWb(Math.min(v, total - wa))
                  }
                }}
                aria-label={`${EXIT_ZH[e]} 面數`}
                data-testid={`w-${e}`}
              />
            ) : (
              <div className="h-[18px] text-[11px] text-[#8E9BA3]">剩下的面</div>
            )}
            <span className="font-mono text-[12px] text-[#D6CEBE]">
              {w[i]} 面・她守這裡 {fails[i].toFixed(4)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-end justify-between">
        <div>
          <div className="font-serif-tc text-[11px] tracking-[0.2em] text-[#8E9BA3]">保證上限（她守哪裡都不會更糟）</div>
          <div className={`font-mono text-[30px] leading-none tabular ${g <= 0.36 ? 'text-[#E4C48F]' : 'text-[#D6CEBE]'}`} data-testid="die-guarantee">
            {g.toFixed(4)}
          </div>
        </div>
        <label className="flex items-center gap-2 text-[12px] text-[#D6CEBE]">
          <input
            type="checkbox"
            checked={reroll}
            disabled={phase !== 'r3' || rolling || face !== null}
            onChange={(e) => {
              const on = e.target.checked
              setReroll(on)
              const tt = on ? 18 : 20
              const a = Math.min(wa, tt)
              setWa(a)
              setWb(Math.min(wb, tt - a))
            }}
          />
          19、20 重擲
        </label>
        <DieFace face={face} rolling={rolling} />
      </div>
    </div>
  )

  const leftCol = (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1" data-testid="other-chair">
      {!R.showR && (
        <div className="relative h-[clamp(110px,22vh,220px)] shrink-0 overflow-hidden">
          <AnimatePresence mode="sync">
            <motion.div key={plate} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
              <Ch6Plate id={plate} className="absolute inset-0" rain={phase === 'exit' ? 'heavy' : 'light'} />
            </motion.div>
          </AnimatePresence>
          {route && <div className="absolute bottom-3 left-3 bg-[#0D141A]/80 px-3 py-1 font-serif-tc text-[13px] tracking-[0.2em] text-[#F0E9DC]">{ROUTE_LABEL[route]}</div>}
        </div>
      )}
      {phase !== 'intro' && (
        <div className="grid grid-cols-[auto_1fr] items-start gap-3">
          {note}
          {habitTable}
        </div>
      )}
      {phase === 'r1' && routes(1)}
      {phase === 'r2' && routes(2)}
      {(phase === 'r3' || phase === 'exit') && dice}
    </div>
  )

  const rightActions =
    phase === 'r3' && gate.waiting ? (
      <ActionCard title={`她在等。${left} 秒後奧斯卡會自己決定`}>
        <button className="choice choice-accent text-left" onClick={() => gate.fire('roll')} data-testid="btn-roll">
          <div className="font-serif-tc text-[14px]">擲出二十面骰</div>
          <div className="text-[11px] text-[#8E9BA3]">
            {w.join('／')}・保證上限 {g.toFixed(4)}
          </div>
        </button>
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={4}
      title="子午線號・離岸"
      subtitle="伍 另一把椅子"
      clock={clock}
      clockSub={phase === 'exit' ? '九號碼頭' : '離岸倒數'}
      progress={{ intro: 0.05, r1: 0.25, r2: 0.5, r3: 0.75, exit: 1 }[phase]}
      left={leftCol}
      goal={phase === 'r3' ? '設定骰子的分段：讓她不論守哪裡，最壞情況都一樣低' : phase === 'r2' ? '她在讀你的部署' : phase === 'r1' ? '她照習慣部署：她守哪一條？' : '有人切進頻道'}
      showR={R.showR}
      rightActions={rightActions}
      sabineBlank
    />
  )
}

/** 2D 骰面：滾動時旋轉、停下時顯示點數 */
function DieFace({ face, rolling }: { face: number | null; rolling: boolean }) {
  return (
    <motion.div
      className="relative flex h-16 w-16 items-center justify-center"
      animate={rolling ? { rotate: [0, 120, 240, 360], x: [0, 6, -4, 0] } : { rotate: 0, x: 0 }}
      transition={rolling ? { repeat: Infinity, duration: 0.5, ease: 'linear' } : { duration: 0.3 }}
      data-testid="die-face"
      aria-live="polite"
      aria-label={face ? `骰子 ${face}` : '骰子'}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        <polygon points="50,4 93,28 93,72 50,96 7,72 7,28" fill="#DCCFB4" stroke="#8A8170" strokeWidth="2" />
        <polygon points="50,22 76,66 24,66" fill="none" stroke="#B5A98F" strokeWidth="1.5" />
      </svg>
      <span className="relative font-mono text-[20px] font-bold text-[#262E36]">{face ?? '20'}</span>
    </motion.div>
  )
}
