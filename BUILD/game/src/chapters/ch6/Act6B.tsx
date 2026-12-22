// 場二　晚宴示範（20:05–21:48）：先在 2304 室用回條寫 R 實作 2（算還沒發生的事），座位圖上用鉛筆圈人；
// 船剖面：奧斯卡上八層；餐廳（il_sp6_02）裡羅許先認出奧斯卡（A131、A132），21:30 紅隼把分數一行一行投在畫裡的銀幕上，
// 被認錯的人當場有反應；三張「奧斯卡可以做的事」與「讓示範結束」。run.demo 的形狀不變。
import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useSequence } from '../../engine'
import type { Seq } from '../../engine'
import { CARD_GUESTS, Crop, DESK_SRC, PLACE_CARD_SRC, Receipt, SEAT, SEATING_SRC } from './Act6A'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { DemoState, GuestId, PlanGuest, Tier } from './core'
import { PLAN_GUESTS, SCAN_ORDER, THR_LOW, THR_MAIN, WEIGHT, applyI1, applyI2, applyI3, d0Of, demoCrash, demoFlags, demoInit, grade6A, grade6B, scoreOf, tierOf } from './core'
import { assetUrl } from './Plates'
import type { ActProps } from './run'
import { GuestStrip, PLACE, STRIP_NAME, useCh6UI, walkVia } from './Stage6'
import { taskR2 } from './tasks'

const TIER_ZH: Record<Tier, string> = { ROUT: '買家全部離席', COLLAPSE: '拍賣垮了', REMEDY: '補了幾句才垮', SAFETY_NET: '夫人先離席' }
type Remedy = 'I1' | 'I2' | 'I3' | 'end'

/** 被認錯時那個人的反應（安德烈不在桌上，由奧斯卡接話） */
export const HIT_LINE: Partial<Record<GuestId, string>> = { K: 'CH6_012_KROLL', D: 'CH6_013_DASK', P: 'CH6_014_PELL', V: 'CH6_015_VDB', R: 'CH6L_6B_ROCHE_SELF', W: 'CH6L_6B_ANDRE' }
/** 有放存根卻沒被認錯 */
export const MISS_LINE: Partial<Record<GuestId, string>> = { K: 'CH6L_6B_KROLL_NOT', D: 'CH6L_6B_DASK_NOT', P: 'CH6L_6B_PELL_LOW', V: 'CH6L_6B_VDB_NOT' }

const IMG = {
  roche: 'assets/ch6/ch6_roche_remembers_A131.webp',
  oscar: 'assets/ch6/ch6_oscar_answers_A132.webp',
  dask: 'assets/ch6/ch6_dask_rises_A133.webp',
  radio: 'assets/ch6/ch6_roche_takes_radio_A134.webp',
}
const DINNER = 'assets/illustrations/il_sp6_02_captains_table.webp'
const COLLAPSE = 'assets/illustrations/il_sp6_04_dinner_collapse.webp'
/** il_sp6_02 裡的銀幕外框多邊形（0～100%），沿羅許頭髮裁開左下角 */
const SCREEN_CLIP = 'polygon(50.75% 19.45%, 83.06% 17%, 83.18% 49.1%, 54.16% 49.4%, 53.74% 46.76%, 52.9% 43.36%, 51.94% 39.74%, 50.75% 38.47%)'
/** 銀幕內文安全框（避開左下羅許頭髮與上緣傾斜邊） */
const SCREEN_INNER = { left: '55.0%', top: '19.6%', width: '27.2%', height: '28.8%' }

type Phase = 'desk' | 'dinner' | 'scan' | 'remedy' | 'done'

export function Act6B({ t, run, setRun, next }: ActProps) {
  const R = useRHold()
  const ui = useCh6UI()
  const [demo, setDemo] = useState<DemoState>(() => demoInit(run.k))
  const demoRef = useRef(demo)
  const setD = (d: DemoState) => {
    demoRef.current = d
    setDemo(d)
  }
  const [revealed, setRevealed] = useState(0)
  const revealedRef = useRef(0)
  const [phase, setPhase] = useState<Phase>('desk')
  const [r2Done, setR2Done] = useState(false)
  const [closeUp, setCloseUp] = useState<string | null>(null)
  const [after, setAfter] = useState(false)
  const [clock, setClock] = useState('20:05')
  const [tier, setTier] = useState<Tier | null>(null)
  const [extra, setExtra] = useState<GuestId[]>([])
  const wantI1 = useRef(false)
  const [i1Asked, setI1Asked] = useState(false)
  const flags = useRef({ i1Good: false, i1Early: false, over: false, i3Back: false })
  const gate = useGate<Remedy>()
  const fl = (g: GuestId, d: DemoState) => g !== 'S' && g !== 'O' && scoreOf(g, d.k) >= d.thr

  const playI1 = async (s: Seq) => {
    const d = applyI1(demoRef.current, true)
    setD(d)
    flags.current.i1Good = true
    await s.say('CH6L_6B_I1')
  }
  const shotOf = async (s: Seq, img: string, ...ids: string[]) => {
    setCloseUp(img)
    await s.say(...ids)
  }

  useSequence(
    async (s) => {
      audio.setRain('indoor')
      // 20:05 還在 2304 室：用回條算今晚會認錯誰（R 實作 2 搬到晚宴之前）
      await s.say('CH6_009B', 'CH6_009C')
      await R.run(s, taskR2(run.k))
      R.setHold(false)
      setR2Done(true)
      const init = demoInit(run.k)
      await s.wait(900)
      await s.say(demoCrash(init) ? 'CH6_009D_OK' : 'CH6_009D_SHORT')
      // 船剖面：奧斯卡從客房上八層
      setClock('21:00')
      await ui.showMap(s, {
        key: '6B',
        time: '21:00',
        title: '奧斯卡上八層・船長餐廳',
        decks: [6, 8],
        oscar: walkVia({ x: 1170, y: 479 }, PLACE.dining),
        haier: [{ x: PLACE.dining.x + 120, y: PLACE.dining.y }],
        places: ['dining'],
      })
      setPhase('dinner')
      await shotOf(s, IMG.roche, 'CH6_009E')
      await shotOf(s, IMG.oscar, 'CH6_009F')
      await shotOf(s, IMG.roche, 'CH6_009G')
      await shotOf(s, IMG.oscar, 'CH6_009H')
      setCloseUp(null)
      setClock('21:30')
      setPhase('scan')
      await s.say('CH6_010', 'CH6_010A')
      setRevealed(1)
      revealedRef.current = 1
      await s.say('CH6_011')
      for (let i = 1; i < SCAN_ORDER.length; i++) {
        await s.wait(1000)
        const g = SCAN_ORDER[i]
        setRevealed(i + 1)
        revealedRef.current = i + 1
        audio.uiTick()
        const d = demoRef.current
        const hit = fl(g, d)
        if (hit) audio.alertPulse()
        const planned = g !== 'S' && run.alloc[g as PlanGuest] > 0
        if (hit && HIT_LINE[g]) {
          if (g === 'K') audio.duckRain(-6, 3200)
          if (g === 'D') await shotOf(s, IMG.dask, HIT_LINE[g]!)
          else await s.say(HIT_LINE[g]!)
          setCloseUp(null)
        } else if (planned && MISS_LINE[g]) await s.say(MISS_LINE[g]!)
        if (wantI1.current) {
          wantI1.current = false
          await playI1(s)
        }
      }
      await s.wait(600)
      if (wantI1.current) {
        wantI1.current = false
        await playI1(s)
      }
      setClock('21:38')
      setPhase('remedy')
      if (!demoCrash(demoRef.current)) await s.say('CH6L_6B_REMEDY_NEED')
      for (;;) {
        const act = await gate.wait(s)
        if (act === 'end') break
        const before = demoRef.current
        const already = demoCrash(before)
        if (act === 'I1') {
          setI1Asked(true)
          await playI1(s)
          continue
        }
        if (already) flags.current.over = true
        if (act === 'I2') {
          await s.say('CH6L_6B_I2', 'CH6L_6B_I2_ROCHE')
          const d = applyI2(before, run.alloc, t)
          setD(d)
          audio.squelch()
          // 銀幕重跑
          setRevealed(1)
          revealedRef.current = 1
          for (let i = 1; i < SCAN_ORDER.length; i++) {
            await s.wait(450)
            setRevealed(i + 1)
            revealedRef.current = i + 1
          }
          for (const g of SCAN_ORDER.filter((x) => d.fl.includes(x as PlanGuest) && !before.fl.includes(x as PlanGuest))) if (HIT_LINE[g]) await s.say(HIT_LINE[g]!)
        } else {
          await s.say('CH6L_6B_I3')
          const d = applyI3(before)
          setD(d)
          const fresh = d.fl.filter((x) => !before.fl.includes(x))
          setExtra((e) => [...e, ...fresh])
          if (d.adj > before.adj) {
            await s.say('CH6L_6B_I3_DASK')
            for (const g of fresh) if (HIT_LINE[g]) await s.say(HIT_LINE[g]!)
          } else {
            flags.current.i3Back = true
            await s.say('CH6L_6B_I3_NONE')
          }
        }
        if (already) await s.say('CH6L_6B_OVER')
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
        await s.say('CH6_016_SELWYN')
        if (d.fl.includes('K')) await shotOf(s, IMG.radio, 'CH6_017_ROCHE')
        else await s.say('CH6L_6B_DESSERT')
        setCloseUp(null)
        setAfter(true)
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
        notes: { ...r.notes, '6B': `${TIER_ZH[tr]}・${d.m} 人被認錯、現場失控值 ${d.D}${d.usedI2 ? '・重新抓了一次訂位' : ''}${d.usedI3 ? '・問了門檻' : ''}` },
      }))
      await s.wait(800)
      next()
    },
    [],
  )

  const shown = (() => {
    const d = demo
    if (phase === 'remedy' || phase === 'done') return { D: d.D, m: d.m }
    const vis = SCAN_ORDER.slice(0, revealed).filter((g) => fl(g, d)) as PlanGuest[]
    return { D: vis.reduce((s, g) => s + WEIGHT[g], 0) + (d.i1 ? 1 : 0) + d.adj, m: vis.length }
  })()
  const crashNow = shown.m >= 2 && shown.D >= 5
  const flaggedNow = (g: GuestId) => (phase === 'remedy' || phase === 'done' ? demo.fl.includes(g as PlanGuest) : SCAN_ORDER.slice(0, revealed).includes(g) && fl(g, demo)) || (g === 'W' && demo.fl.includes('W'))

  const desk = phase === 'desk'
  const left = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5" data-testid="dinner-demo">
      {!R.showR && <GuestStrip badge={(g) => (desk ? (r2Done && demoFlags(run.k, THR_MAIN).fl.includes(g as PlanGuest) ? { text: '會被認錯', tone: 'dim' } : null) : flaggedNow(g) ? { text: '被認錯', tone: 'wine' } : null)} />}
      {desk ? (
        <DeskSeating k={run.k} alloc={run.alloc} circles={r2Done} narrow={R.showR} lines={run.importLines} />
      ) : (
        <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0A0F13]" style={{ containerType: 'size' }}>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden" style={{ width: 'min(100cqw, calc(100cqh * 1671 / 941))', aspectRatio: '1671 / 941' }} data-testid="dinner-stage">
            <motion.img src={assetUrl(after ? COLLAPSE : DINNER)} key={after ? 'c' : 'd'} alt="" className="absolute inset-0 h-full w-full object-cover" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} draggable={false} />
            {!after && (phase === 'scan' || phase === 'remedy' || phase === 'done') && <ScreenScores demo={demo} revealed={revealed} />}
            <Meter D={shown.D} m={shown.m} crash={crashNow} />
            {tier && (
              <motion.div className="absolute left-3 top-3 bg-[#5B2724]/92 px-3 py-1 font-serif-tc text-[13px] tracking-[0.2em] text-[#F0E9DC]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} data-testid="dinner-tier">
                {TIER_ZH[tier]}
              </motion.div>
            )}
            <AnimatePresence>
              {closeUp && (
                <motion.div key={closeUp} className="absolute bottom-3 left-3 w-[40%] overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.7)] ring-1 ring-[#C8A679]/50" style={{ aspectRatio: '1672 / 941' }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }} data-testid="dinner-closeup" data-img={closeUp}>
                  <img src={assetUrl(closeUp)} alt="" className="h-full w-full object-cover" draggable={false} />
                </motion.div>
              )}
            </AnimatePresence>
            {extra.length > 0 && <div className="absolute bottom-3 right-3 bg-[#0B1116]/85 px-2 py-1 font-serif-tc text-[12px] text-[#E2D6BF]">門檻改回 0.50：{extra.map((g) => STRIP_NAME[g]).join('、')}</div>}
          </div>
        </div>
      )}
    </div>
  )

  const card = (id: Exclude<Remedy, 'end'>, title: string, sub: string, disabled: boolean) => (
    <button className="choice text-left" disabled={disabled} onClick={() => (phase === 'scan' ? askI1() : gate.fire(id))} data-testid={`remedy-${id}`}>
      <div className="font-serif-tc text-[13.5px]">{title}</div>
      <div className="text-[12px] text-[#8E9BA3]">{sub}</div>
    </button>
  )
  const askI1 = () => {
    if (shown.m === 0 || i1Asked || demo.i1) return
    setI1Asked(true)
    wantI1.current = true
  }
  const scanCards = phase === 'scan' && revealed >= 1
  const rightActions =
    scanCards || (phase === 'remedy' && gate.waiting) ? (
      <ActionCard title={crashNow ? '拍賣已經垮了，不用再說了' : '奧斯卡可以做的事'}>
        {card('I1', '替被認錯的人說一句', '現場失控值 +1；要等有人被認錯', shown.m === 0 || i1Asked || demo.i1)}
        {phase === 'remedy' && card('I2', '請羅許重新抓一次訂位', '沒趕上的那幾筆再試一次；海爾會提早回去查', demo.usedI2)}
        {phase === 'remedy' && card('I3', '問羅許為什麼改成 0.80', '門檻改回 0.50：多認錯人會拉高現場失控值，沒有反而幫羅許解圍', demo.usedI3)}
        {phase === 'remedy' && (
          <button className="choice choice-accent text-left" onClick={() => gate.fire('end')} data-testid="remedy-end">
            <div className="font-serif-tc text-[14px]">讓示範結束</div>
            <div className="text-[12px] text-[#8E9BA3]">{crashNow ? '已經認錯兩個人，且現場失控值已滿 5' : '還不夠：夫人會先離席'}</div>
          </button>
        )}
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={1}
      title={desk ? '總部 2304 室' : '子午線號・八層 船長餐廳'}
      subtitle="貳 晚宴示範"
      clock={clock}
      clockSub={desk ? '晚宴前' : '船長晚宴'}
      progress={phase === 'done' ? 1 : phase === 'remedy' ? 0.7 : phase === 'scan' ? 0.3 + revealed / 20 : 0.1}
      left={left}
      goal={desk ? '回條進來了：先算九點半紅隼會認錯誰' : phase === 'scan' ? '看銀幕：紅隼一個一個打分數' : phase === 'remedy' ? '還要奧斯卡說什麼嗎？' : phase === 'dinner' ? '羅許認出奧斯卡了' : '示範結束'}
      showR={R.showR}
      rightActions={rightActions}
    />
  )
}

/** 20:05 的桌面：座位圖旁是回條；R 寫完用鉛筆圈會過 0.80 的人、虛線圈門檻 0.50 會多認錯的人 */
function DeskSeating({ k, alloc, circles, narrow, lines }: { k: number[]; alloc: Record<PlanGuest, number>; circles: boolean; narrow: boolean; lines: ActProps['run']['importLines'] }) {
  const f80 = demoFlags(k, THR_MAIN).fl
  const f50 = demoFlags(k, THR_LOW).fl.filter((g) => !f80.includes(g))
  if (narrow)
    return (
      <div className="relative min-h-0 flex-1 overflow-y-auto bg-[#0B1116]/85 p-2" data-testid="desk-seating-narrow">
        <div className="mb-1 font-serif-tc text-[12px] text-[#8E9BA3]">回條：每個人進了幾筆</div>
        {PLAN_GUESTS.map((g, i) => (
          <div key={g} className="flex justify-between px-1 font-serif-tc text-[13px] text-[#E4DCCB]">
            <span>{STRIP_NAME[g]}</span>
            <span className="text-[#C8A679]">
              {k[i]} / {alloc[g]} 筆
            </span>
          </div>
        ))}
      </div>
    )
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden" style={{ backgroundImage: `linear-gradient(rgba(8,12,16,0.35), rgba(8,12,16,0.55)), url(${assetUrl(DESK_SRC)})`, backgroundSize: 'cover', backgroundPosition: 'center 60%' }} data-testid="desk-seating">
      <div className="absolute inset-0 flex gap-3 p-3">
        <div className="relative min-w-0 flex-[2.3]" style={{ containerType: 'size' }}>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-[-1.2deg] bg-[#E9E1D0] p-[6px] pb-[10px] shadow-[0_14px_30px_rgba(0,0,0,0.6)]" style={{ width: 'min(100cqw, calc(100cqh * 1672 / 941))', aspectRatio: '1672 / 941' }}>
            <div className="relative h-full w-full">
              <img src={assetUrl(SEATING_SRC)} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
              {CARD_GUESTS.map((g) => {
                const p = SEAT[g]
                const solid = circles && f80.includes(g as PlanGuest)
                const dash = circles && f50.includes(g as PlanGuest)
                return (
                  <div key={g} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: '15.5%' }} data-circle={solid ? 'solid' : dash ? 'dash' : ''} data-testid={`seat-${g}`}>
                    <Crop src={PLACE_CARD_SRC} w={487} box={[6, 6, 481, 215]} className={`w-full ${g === 'O' || g === 'S' ? 'opacity-55' : ''}`} />
                    <span className="absolute inset-0 flex items-center justify-center font-serif-tc text-[13px] font-bold text-[#2A2620]">{g === 'O' ? '奧斯卡' : STRIP_NAME[g]}</span>
                    {(solid || dash) && (
                      <motion.span
                        className="pointer-events-none absolute -inset-x-[14%] -inset-y-[38%] rounded-[50%]"
                        style={{ border: `2.5px ${dash ? 'dashed' : 'solid'} rgba(226,214,190,0.82)`, rotate: '-4deg' }}
                        initial={{ opacity: 0, scale: 1.15 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.5, delay: 0.2 + CARD_GUESTS.indexOf(g) * 0.12 }}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-end gap-2">
          {circles && (
            <div className="bg-[#0B1116]/85 px-2 py-1.5 font-serif-tc text-[12px] leading-relaxed text-[#D8CDB8]">
              <div>實線：九點半會被認錯</div>
              <div>虛線：門檻改回 0.50 才會被認錯</div>
            </div>
          )}
          <Receipt lines={lines} shown={lines.length} printing={false} />
        </div>
      </div>
    </div>
  )
}

/** 投在餐廳銀幕上的分數：淺色投影底＋外圍微光，深藍灰字、被認錯與門檻線改酒紅 */
function ScreenScores({ demo, revealed }: { demo: DemoState; revealed: number }) {
  return (
    <motion.div
      className="pointer-events-none absolute inset-0"
      style={{ filter: 'drop-shadow(0 0 14px rgba(233,226,208,0.28))' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45 }}
      data-testid="screen-scores"
    >
      <div
        className="absolute inset-0"
        style={{
          clipPath: SCREEN_CLIP,
          background:
            'radial-gradient(120% 100% at 80% 18%, rgba(244,236,214,0.95) 0%, rgba(232,224,205,0.93) 58%, rgba(213,204,184,0.9) 100%)',
        }}
      >
        <div
          className="absolute flex flex-col justify-between py-[0.5%]"
          style={{
            ...SCREEN_INNER,
            transform: 'perspective(920px) rotateY(-12deg) rotateZ(-1.6deg) skewY(-1.4deg)',
            transformOrigin: '60% 50%',
          }}
        >
          <div className="font-serif-tc text-[12px] font-bold leading-none tracking-[0.18em] text-[#222D36]">紅隼・現場示範</div>
          <div className="relative flex flex-1 flex-col justify-evenly pt-[2%]">
            {/* 安德烈不在座位表上；門檻改回 0.50 點到他的時候才多一行 */}
            {[...SCAN_ORDER, ...(demo.fl.includes('W') ? (['W'] as GuestId[]) : [])].map((g, idx) => {
              const show = idx < revealed || g === 'W'
              const sc = scoreOf(g, demo.k)
              const hit = g !== 'S' && sc >= demo.thr
              return (
                <div
                  key={g}
                  className="flex items-center gap-[3%]"
                  style={{ opacity: show ? 1 : 0, transition: 'opacity 320ms ease' }}
                  data-hit={show && hit ? '1' : '0'}
                  data-guest={g}
                >
                  <span className={`w-[30%] shrink-0 truncate font-serif-tc text-[12px] leading-tight ${hit ? 'font-bold text-[#8C2420]' : 'text-[#222D36]'}`}>
                    {g === 'O' ? '奧斯卡' : STRIP_NAME[g]}
                  </span>
                  <span className="relative h-[5px] flex-1 bg-[#B8B09E]/75">
                    <span className="absolute inset-y-0 left-0" style={{ width: `${sc * 100}%`, background: hit ? '#8C2420' : '#4C5E6E' }} />
                    <span className="absolute -inset-y-[4px] w-[1.5px] bg-[#9E2B26]" style={{ left: `${demo.thr * 100}%` }} />
                  </span>
                  <span className={`w-[19%] shrink-0 text-right font-mono text-[12px] leading-tight ${hit ? 'font-bold text-[#8C2420]' : 'text-[#222D36]'}`}>
                    {sc.toFixed(3)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

/** 右上角「現場失控值」：滿 5 格、而且至少兩個人被認錯，拍賣就垮 */
function Meter({ D, m, crash }: { D: number; m: number; crash: boolean }) {
  return (
    <div className="absolute right-3 top-3 bg-[#0B1116]/88 px-2.5 py-1.5" data-testid="dinner-counter" data-d={D} data-m={m}>
      <div className="font-serif-tc text-[12px] tracking-[0.14em] text-[#8E9BA3]">現場失控值</div>
      <div className="mt-1 flex items-center gap-1">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className="h-3 w-5" style={{ background: i < D ? (crash ? '#9E4F4C' : '#B59E78') : '#26313A' }} />
        ))}
        <span className="ml-1.5 font-mono text-[13px] text-[#E4DCCB]">失控值 {D} / 5</span>
      </div>
      <div className="mt-0.5 font-serif-tc text-[12px] text-[#C9BFAE]">被認錯 {m} 人</div>
      <div className="mt-0.5 font-serif-tc text-[12px] text-[#8E9BA3]">≥2 人被認錯且滿 5 → 拍賣垮台</div>
    </div>
  )
}
