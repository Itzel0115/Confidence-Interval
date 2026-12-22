// 場四　六顆硬碟（22:05–22:18）：奧斯卡從八層下到四層事務長辦公室，打開機櫃（A137＋六顆 A138）。
// 玩家點硬碟看標籤；米洛記下她每一次叫紅隼的時間，奧斯卡喊燈號，兩條紀錄用「奧斯卡晚了幾秒」對齊；
// R 實作 4 之後叫奧斯卡拔一顆（A139 伸手、A139g 握住）。拔錯了，貼著 S.H. 的全部帶走。
// 吻合度、對齊、評等照舊（matchPairs、ochiai、grade6D）。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { useSequence } from '../../engine'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { DriveId } from './core'
import { DRIVES, grade6D, matchPairs, ochiai } from './core'
import { assetUrl } from './Plates'
import type { ActProps } from './run'
import { BrassSlider, PLACE, useCh6UI, walkVia } from './Stage6'
import { taskR4 } from './tasks'

type Slot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
type Pick = 'B' | 'C' | 'E' | 'F'
const SLOTS: Slot[] = ['A', 'B', 'C', 'D', 'E', 'F']
/** 標籤：S.H. 是她自己寫的縮寫，不改 */
const LABEL: Record<Slot, string> = { A: '監視錄影', B: '賭場', C: '無線電室 S.H. 勿動', D: '系統', E: '無線電室 S.H. 勿動', F: '客房' }
const LABEL_SHORT: Record<Slot, string> = { A: '監視錄影', B: '賭場', C: 'S.H.', D: '系統', E: 'S.H.', F: '客房' }
const W = 30

const RACK_SRC = 'assets/ch6/ch6_rack_empty_A137.webp'
const CADDY_SRC = 'assets/ch6/ch6_drive_caddy_A138.webp'
const HAND_REACH = 'assets/ch6/ch6_oscar_drive_grip_A139.webp'
const HAND_GRIP = 'assets/ch6/ch6_oscar_drive_grip_A139g.webp'
/** F6：A138（2172×724）五段水平拉伸鋪滿 A137 六格；總寬 58.8%（左緣 25.9%～84.7%），格高 18.5% */
const CADDY_W = 2172
const CADDY_LEFT = 25.9
const CADDY_SPAN = 58.8
const CADDY_H = 18.5
const SLOT_TOP = [8.3, 21.1, 33.8, 46.5, 59.1, 71.6]
const SLICES = [
  { sx0: 0, sx1: 529, left: 25.9, width: 7.8 },
  { sx0: 529, sx1: 618, left: 33.7, width: 10.3 },
  { sx0: 618, sx1: 1573, left: 44.0, width: 23.0 },
  { sx0: 1573, sx1: 1689, left: 67.0, width: 10.6 },
  { sx0: 1689, sx1: 2172, left: 77.6, width: 7.1 },
] as const
/** 往上三格位移時，以握點為中心微轉手臂（度）避免下緣露切邊 */
const HAND_ROT = [-6, -4, -2, 0, 0, 0]

type Phase = 'map' | 'labels' | 'brief' | 'align' | 'pick' | 'done'

export function Act6D({ t, setRun, next }: ActProps) {
  const R = useRHold()
  const ui = useCh6UI()
  const reduce = useReducedMotion()
  const [tau, setTau] = useState(0)
  const [raw, setRaw] = useState(false)
  const [phase, setPhase] = useState<Phase>('map')
  const [clock, setClock] = useState('22:05')
  const [gone, setGone] = useState<Slot[]>([])
  const [hand, setHand] = useState<{ slot: Slot; stage: 'reach' | 'grip' | 'out' } | null>(null)
  const [seen, setSeen] = useState<Slot[]>([])
  const [focus, setFocus] = useState<Slot | null>(null)
  const [view, setView] = useState<DriveId>('C')
  const [lit, setLit] = useState<Slot[]>([])
  const gate = useGate<'r4' | Pick>()
  const labelGate = useGate<Slot>()
  const [r4Done, setR4Done] = useState(false)
  const stats = useMemo(
    () =>
      Object.fromEntries(
        DRIVES.map((d) => {
          const dr = t.drives[d]
          const qs = raw ? dr.raw : [...dr.raw, ...dr.cache]
          const M = matchPairs(dr.call, qs, tau).length
          return [d, { M, nc: dr.call.length, nq: qs.length, o: ochiai(M, dr.call.length, qs.length) }]
        }),
      ) as Record<DriveId, { M: number; nc: number; nq: number; o: number }>,
    [t, raw, tau],
  )
  const viewRef = useRef({ tau, raw })
  viewRef.current = { tau, raw }
  const flash = async (sl: Slot[], ms = 520) => {
    setLit(sl)
    await new Promise((r) => setTimeout(r, ms))
    setLit([])
  }

  useSequence(
    async (s) => {
      audio.setRain('indoor')
      // 船剖面：奧斯卡從八層下四層，海爾在九層；在剖面圖上播三句
      ui.setBeat(
        {
          key: '6D',
          time: '22:05',
          title: '奧斯卡下四層・事務長辦公室',
          decks: [8, 4, 9],
          oscar: walkVia(PLACE.dining, PLACE.purser),
          haier: [PLACE.radio],
          places: ['dining', 'purser', 'radio'],
        },
        true,
      )
      await s.say('CH6_021P1', 'CH6_021P2', 'CH6_021P3')
      ui.close()
      setClock('22:07')
      setPhase('labels')
      await s.say('CH6_021', 'CH6_021A')
      // 點硬碟看標籤：A、D 各一句；C 和 E 都看過才播 021D，之後自動往下
      const got = new Set<Slot>()
      for (;;) {
        const sl = await labelGate.wait(s)
        if (got.has(sl)) continue
        got.add(sl)
        setSeen([...got])
        if (sl === 'A') {
          setLit(['A'])
          await s.say('CH6_021B')
          setLit([])
        } else if (sl === 'D') {
          void flash(['D'], 700)
          await s.say('CH6_021C')
        }
        if (got.has('C') && got.has('E')) {
          await s.wait(400)
          await s.say('CH6_021D')
          break
        }
      }
      setFocus(null)
      setPhase('brief')
      await s.say('CH6_022', 'CH6_022A', 'CH6_022D', 'CH6_022B', 'CH6_022C')
      setClock('22:09')
      setPhase('align')
      for (;;) {
        const a = await gate.wait(s)
        if (a === 'r4') {
          await R.run(s, taskR4(t))
          setR4Done(true)
          R.setHold(false)
          setPhase('pick')
          continue
        }
        // 叫奧斯卡拔
        const at = viewRef.current
        const first = a
        await s.say('CH6_023_GO')
        await pull(s, first)
        const lo = t.drives.C.scan.raw.tau_lo
        const hi = t.drives.C.scan.raw.tau_hi
        const tauOnPeak = at.tau >= lo - 1e-9 && at.tau <= hi + 1e-9
        if (first === 'C') {
          await s.say('CH6L_6D_PULL_C')
        } else {
          setClock('22:16')
          await s.say('CH6_023_WRONG', 'CH6_023_WRONG2')
          // 貼著 S.H. 的全部帶走：C、E 還在的都拔
          for (const sl of ['C', 'E'] as Pick[]) if (sl !== first) await pull(s, sl)
        }
        setClock('22:18')
        audio.gateBell()
        setPhase('done')
        const g = grade6D(first === 'C', at.raw, first === 'C', tauOnPeak)
        setRun((r) => ({
          driveFirstTry: first === 'C',
          grades: { ...r.grades, '6D': g },
          notes: { ...r.notes, '6D': `${first === 'C' ? '一次就拔對 C' : `先拔了 ${first}，貼著 S.H. 的全部帶走，多花 90 秒`}・拔的時候對齊 ${at.tau.toFixed(2)} 秒、${at.raw ? '只看去硬碟拿的' : '看全部查詢'}` },
        }))
        await s.wait(900)
        next()
        return
      }
    },
    [],
  )

  /** 奧斯卡伸手（A139）、握住（A139g）、往鏡頭抽出並連硬碟一起往右下移出畫面 */
  async function pull(s: { wait: (ms: number) => Promise<void> }, sl: Slot) {
    setHand({ slot: sl, stage: 'reach' })
    await s.wait(reduce ? 200 : 750)
    setHand({ slot: sl, stage: 'grip' })
    audio.drawerRoll()
    await s.wait(reduce ? 200 : 600)
    setHand({ slot: sl, stage: 'out' })
    setGone((g) => [...g, sl])
    await s.wait(reduce ? 200 : 800)
    setHand(null)
  }

  // 對時間的畫面播放：游標在那一顆的 30 秒紀錄上走，奧斯卡喊到的時候燈亮
  const [cursor, setCursor] = useState(0)
  useEffect(() => {
    if (phase !== 'align' && phase !== 'pick') return
    if (reduce) return
    let x = 0
    const calls = t.drives[view].call
    const id = window.setInterval(() => {
      const nx = (x + 0.25) % W
      if (calls.some((c) => c > x && c <= nx)) void flash([view], 360)
      x = nx
      setCursor(nx)
    }, 100)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, view, reduce, t])

  const clickSlot = (sl: Slot) => {
    if (phase === 'labels') {
      setFocus(sl)
      audio.uiTick()
      labelGate.fire(sl)
    } else if (phase === 'align' || phase === 'pick') {
      setFocus(sl)
      if (sl !== 'A' && sl !== 'D') setView(sl as DriveId)
    } else setFocus((f) => (f === sl ? null : sl))
  }

  // ------------------------------------------------------------- 機櫃
  const showLabel = (sl: Slot) => seen.includes(sl) || phase === 'align' || phase === 'pick' || phase === 'done' || phase === 'brief'
  const handIdx = hand ? SLOTS.indexOf(hand.slot) : -1
  const handDy = handIdx >= 0 ? SLOT_TOP[handIdx] - 46.5 : 0
  const handRot = handIdx >= 0 ? HAND_ROT[handIdx] : 0
  const rack = (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0A0F13]" style={{ containerType: 'size' }} data-testid="drive-rack" data-phase={phase} data-hand-stage={hand?.stage ?? ''} data-hand-slot={hand?.slot ?? ''}>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden" style={{ width: 'min(100cqw, calc(100cqh * 1672 / 941))', aspectRatio: '1672 / 941' }}>
        <img src={assetUrl(RACK_SRC)} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        {SLOTS.map((sl, i) => {
          const out = gone.includes(sl)
          const on = lit.includes(sl)
          const gripped = hand?.slot === sl && hand.stage === 'grip'
          const pulling = hand?.slot === sl && hand.stage === 'out'
          return (
            <AnimatePresence key={sl}>
              {!out || pulling ? (
                <motion.button
                  className="absolute outline-none focus-visible:ring-1 focus-visible:ring-[#C8A679]"
                  style={{
                    left: `${CADDY_LEFT}%`,
                    top: `${SLOT_TOP[i]}%`,
                    width: `${CADDY_SPAN}%`,
                    height: `${CADDY_H}%`,
                    zIndex: gripped || pulling ? 12 : 2,
                    transformOrigin: '50% 50%',
                    filter: gripped || pulling ? 'drop-shadow(0 12px 18px rgba(0,0,0,0.82))' : undefined,
                  }}
                  animate={pulling ? { scale: 1.04, x: '30%', y: '18%', opacity: [1, 1, 0] } : gripped ? { scale: 1.04, x: '0%', y: '0%', opacity: 1 } : { scale: 1, x: '0%', y: '0%', opacity: 1 }}
                  transition={{ duration: reduce ? 0 : pulling ? 0.72 : 0.25, times: pulling ? [0, 0.72, 1] : undefined, ease: pulling ? 'easeIn' : 'easeOut' }}
                  onClick={() => clickSlot(sl)}
                  aria-label={`硬碟 ${sl}${showLabel(sl) ? `，標籤：${LABEL[sl]}` : ''}`}
                  data-testid={`drive-${sl}`}
                  data-gone={out ? '1' : '0'}
                  data-lit={on ? '1' : '0'}
                >
                  {/* 五段拉伸 A138（接縫重疊 1px 防細縫，燈孔段維持正圓） */}
                  {SLICES.map((s, k) => {
                    const sw = s.sx1 - s.sx0
                    const relL = ((s.left - CADDY_LEFT) / CADDY_SPAN) * 100
                    const relW = (s.width / CADDY_SPAN) * 100
                    return (
                      <span
                        key={k}
                        className="pointer-events-none absolute inset-y-0 overflow-hidden"
                        style={{ left: `${relL}%`, width: k < SLICES.length - 1 ? `calc(${relW}% + 1px)` : `${relW}%` }}
                      >
                        <img
                          src={assetUrl(CADDY_SRC)}
                          alt=""
                          className="absolute top-0 h-full max-w-none"
                          style={{ width: `${(CADDY_W / sw) * 100}%`, left: `${-(s.sx0 / sw) * 100}%` }}
                          draggable={false}
                        />
                      </span>
                    )
                  })}
                  {/* 字母牌（左邊標籤窗：A138 237～486 / 529） */}
                  <span className="pointer-events-none absolute flex items-center justify-center bg-[#DDD4C2] shadow-[inset_0_0_0_1px_rgba(30,26,20,0.35)]" style={{ left: '5.9%', top: '42.4%', width: '6.3%', height: '17.6%' }}>
                    <span className="font-mono text-[12px] font-bold leading-none text-[#231E18]">{sl}</span>
                  </span>
                  {/* 紙標籤（貼在橫把右邊、燈孔左邊，不蓋到橫把） */}
                  {showLabel(sl) && (
                    <span
                      className={`pointer-events-none absolute top-1/2 flex -translate-y-1/2 items-center justify-center px-1.5 py-[2px] text-center font-serif-tc text-[12px] leading-[1.15] shadow-[0_1px_4px_rgba(0,0,0,0.5)] ${
                        focus === sl ? 'bg-[#EFE5CE] text-[#1D1812] ring-1 ring-[#C8A679]' : 'bg-[#DDD4C2]/95 text-[#231E18]'
                      }`}
                      style={{ left: '70.8%', width: '19.2%', maxHeight: '48%' }}
                      data-testid={`drive-label-${sl}`}
                    >
                      {LABEL[sl]}
                    </span>
                  )}
                  {/* 燈（右邊圓孔：A138 1825～1928） */}
                  <span
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{
                      left: '92.6%',
                      top: '50.8%',
                      width: '2.5%',
                      aspectRatio: '1',
                      background: on ? 'radial-gradient(circle,#FFF3C8 0%,#E7B95A 58%,rgba(231,185,90,0) 100%)' : 'transparent',
                      boxShadow: on ? '0 0 14px 5px rgba(231,185,90,0.6)' : 'none',
                    }}
                  />
                </motion.button>
              ) : null}
            </AnimatePresence>
          )
        })}
        <AnimatePresence>
          {hand && (
            <motion.div
              key={`${hand.slot}-${hand.stage === 'reach' ? 'r' : 'g'}`}
              className="pointer-events-none absolute inset-0 z-20"
              style={{
                transformOrigin: '55.5% 100%',
                maskImage: handDy < 0 ? 'linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%)' : undefined,
                WebkitMaskImage: handDy < 0 ? 'linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%)' : undefined,
              }}
              initial={{ x: hand.stage === 'reach' ? '26%' : '0%', y: `${handDy}%`, scale: 1.02, opacity: hand.stage === 'reach' ? 0 : 1 }}
              animate={
                hand.stage === 'out'
                  ? { x: '26%', y: `${handDy + 16}%`, scale: 1.04, opacity: [1, 1, 0] }
                  : { x: '0%', y: `${handDy}%`, scale: 1.02, opacity: 1 }
              }
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0 : hand.stage === 'out' ? 0.72 : 0.45, times: hand.stage === 'out' ? [0, 0.72, 1] : undefined, ease: hand.stage === 'out' ? 'easeIn' : 'easeOut' }}
              data-testid="oscar-hand"
              data-hand-art={hand.stage === 'reach' ? 'reach' : 'grip'}
            >
              <img
                src={assetUrl(hand.stage === 'reach' ? HAND_REACH : HAND_GRIP)}
                alt=""
                className="h-full w-full object-cover"
                style={{ transform: handRot ? `rotate(${handRot}deg)` : undefined, transformOrigin: '55.5% 56%' }}
                draggable={false}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="absolute bottom-2 left-3 bg-[#0B1116]/85 px-2.5 py-1 font-serif-tc text-[12px] text-[#C9BFAE]">四層 事務長辦公室・機櫃　燈只在奧斯卡喊的時候亮</div>
    </div>
  )

  // ------------------------------------------------------------- 兩條紀錄（對時間）
  const X0 = (x: number) => `${(Math.max(0, Math.min(W, x)) / W) * 100}%`
  const dr = t.drives[view]
  const qs = raw ? dr.raw : [...dr.raw, ...dr.cache]
  const pairs = matchPairs(dr.call, qs, tau)
  const records = (
    <div className="shrink-0 bg-[#0A0F13] px-3 pb-2 pt-1.5" data-testid="drive-align">
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 font-serif-tc text-[12px] tracking-[0.12em] text-[#8E9BA3]">看哪一顆的紀錄</span>
        {DRIVES.map((d) => (
          <button key={d} className={`px-2 py-0.5 font-mono text-[12px] ${view === d ? 'bg-[#3A3120] text-[#F0E4CC] ring-1 ring-[#C8A679]' : 'bg-[#141C22] text-[#AEB8BF]'} ${gone.includes(d) ? 'opacity-40' : ''}`} onClick={() => setView(d)} data-testid={`view-${d}`}>
            {d}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-3 font-serif-tc text-[12px] text-[#8E9BA3]" data-testid="ochiai-table">
          {DRIVES.map((d) => (
            <span key={d}>
              <span className="font-mono">{d}</span> 吻合度 <span className={`font-mono ${stats[d].o >= 0.9 ? 'text-[#E4C48F]' : 'text-[#D6CEBE]'}`}>{stats[d].o.toFixed(2)}</span>
            </span>
          ))}
        </span>
      </div>
      <div className="relative h-[74px]">
        <span className="absolute left-0 top-[4px] w-[92px] font-serif-tc text-[12px] text-[#8E9BA3]">奧斯卡喊的燈號</span>
        <span className="absolute left-0 top-[46px] w-[92px] font-serif-tc text-[12px] text-[#8E9BA3]">米洛記的查詢</span>
        <div className="absolute inset-y-0 left-[100px] right-2">
          <div className="absolute inset-x-0 top-[13px] h-px bg-[#2A333B]" />
          <div className="absolute inset-x-0 top-[55px] h-px bg-[#2A333B]" />
          <svg className="absolute inset-0 h-full w-full overflow-visible" preserveAspectRatio="none" viewBox={`0 0 ${W} 74`}>
            {pairs.map(([q, c], i) => (
              <line key={i} x1={c} y1={22} x2={q + tau} y2={46} stroke="#C8A679" strokeWidth={0.08} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 1.2 }} />
            ))}
          </svg>
          {dr.call.map((x, i) => (
            <span key={`c${i}`} className="absolute top-[4px] h-[18px] w-[4px] -translate-x-1/2 bg-[#C8A679]" style={{ left: X0(x) }} />
          ))}
          {dr.raw.map((x, i) => (
            <span key={`r${i}`} className="absolute top-[46px] h-[18px] w-[5px] -translate-x-1/2 bg-[#E8DCC4]" style={{ left: X0(x + tau) }} />
          ))}
          {!raw && dr.cache.map((x, i) => <span key={`k${i}`} className="absolute top-[46px] h-[18px] w-[5px] -translate-x-1/2 bg-[#5B6670]" style={{ left: X0(x + tau) }} />)}
          {(phase === 'align' || phase === 'pick') && !reduce && <span className="absolute inset-y-0 w-px bg-[#F0E9DC]/40" style={{ left: X0(cursor) }} />}
        </div>
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-serif-tc text-[12px] text-[#8E9BA3]">亮的＝真的去硬碟拿（慢）　灰的＝從記憶體拿（快）</span>
        <span className="font-serif-tc text-[13px] text-[#D6CEBE]">奧斯卡晚了幾秒</span>
        <BrassSlider value={tau} min={0} max={4} step={0.05} onChange={setTau} label="奧斯卡晚了幾秒" testid="lag-slider" className="w-44" />
        <span className="font-mono text-[13px] text-[#C8A679]">{tau.toFixed(2)} 秒</span>
        <span className="flex gap-1">
          <button className={`px-2 py-0.5 font-serif-tc text-[12px] ${raw ? 'bg-[#3A3120] text-[#F0E4CC] ring-1 ring-[#C8A679]' : 'bg-[#141C22] text-[#AEB8BF]'}`} onClick={() => setRaw(true)} data-testid="toggle-raw">
            只看去硬碟拿的
          </button>
          <button className={`px-2 py-0.5 font-serif-tc text-[12px] ${!raw ? 'bg-[#3A3120] text-[#F0E4CC] ring-1 ring-[#C8A679]' : 'bg-[#141C22] text-[#AEB8BF]'}`} onClick={() => setRaw(false)} data-testid="toggle-all">
            全部查詢
          </button>
        </span>
        <span className="ml-auto font-serif-tc text-[13px] text-[#D6CEBE]">
          {view} 的吻合度 <span className="font-mono text-[16px] text-[#E4C48F]">{stats[view].o.toFixed(2)}</span>
        </span>
      </div>
    </div>
  )

  const showRecords = phase === 'align' || phase === 'pick' || phase === 'done'
  const left = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      {!R.showR && rack}
      {showRecords && records}
    </div>
  )

  const rightActions =
    gate.waiting && !R.writing ? (
      <ActionCard title={phase === 'pick' ? '只有一次機會：拔哪一顆？' : '對好時間以後'}>
        {phase === 'align' && (
          <button className="choice choice-accent text-left" onClick={() => gate.fire('r4')} data-testid="btn-r4">
            <div className="font-serif-tc text-[14px]">寫 R：比每一顆的吻合度</div>
            <div className="text-[12px] text-[#8E9BA3]">全部查詢和只看去硬碟拿的，各算一次</div>
          </button>
        )}
        {phase === 'pick' &&
          (['B', 'C', 'E', 'F'] as Pick[]).map((d) => (
            <button key={d} className="choice text-left" onClick={() => gate.fire(d)} disabled={!r4Done} data-testid={`pull-${d}`}>
              <div className="font-serif-tc text-[14px]">叫奧斯卡拔 {d}</div>
              <div className="text-[12px] text-[#8E9BA3]">{LABEL_SHORT[d]}</div>
            </button>
          ))}
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={3}
      title="子午線號・四層 事務長辦公室"
      subtitle="肆 硬碟對齊"
      clock={clock}
      clockSub="機櫃"
      progress={phase === 'done' ? 1 : phase === 'pick' ? 0.7 : phase === 'align' ? 0.4 : 0.15}
      left={left}
      goal={phase === 'labels' ? '點硬碟看標籤：C 和 E 的標籤要看' : phase === 'align' ? '拉「奧斯卡晚了幾秒」、切換查詢，找出只跟著去硬碟拿資料閃的那一顆' : phase === 'pick' ? '叫奧斯卡拔一顆' : '奧斯卡進了事務長辦公室'}
      showR={R.showR}
      rightActions={rightActions}
    />
  )
}
