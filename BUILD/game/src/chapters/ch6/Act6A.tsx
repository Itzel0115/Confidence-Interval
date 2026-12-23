// 場一　序幕到八點回條（17:30–20:05）：2304 室的桌上攤著奧斯卡拍回來的座位圖（A128），
// 名牌（A129）放在盤子前，五張訂位存根（A120）從桌邊拖到名牌旁；R 實作 1 寫完才出現機率；
// 芬克簽名（A124）後送出，八點的回條（A130）一行一行印出來。算法照舊（planEval、importRun、sp6_truth.plans）。
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as RPointerEvent } from 'react'
import { audio } from '../../audio/AudioManager'
import { useEngine, useSequence } from '../../engine'
import { useRLab } from '../../rlab/RLab'
import { ActionCard, Ch6Shell, useGate, useRHold } from './Ch6Shell'
import type { Alloc, GuestId, ImportLine, PlanGuest } from './core'
import { PLAN_GUESTS, TOKENS, WEIGHT, allocLabel, allocTotal, demoFlags, emptyAlloc, importRun, isCrash, kestrelScore, needFor, planEval, THR_MAIN } from './core'
import { assetUrl } from './Plates'
import type { ActProps } from './run'
import { GuestStrip, STRIP_NAME, STRIP_ROLE, StripFace } from './Stage6'
import { taskR1 } from './tasks'
import { ch6Env, describeCh6 } from './tasks'

const f3 = (x: number) => x.toFixed(3)
const pct = (x: number) => `${(x * 100).toFixed(1)}%`

export const DESK_SRC = 'assets/ch2desk/ch2_briefing_desk_clean_A84.webp'
export const SEATING_SRC = 'assets/ch6/ch6_dinner_seating_A128.webp'
export const PLACE_CARD_SRC = 'assets/ch6/ch6_place_card_A129a.webp'
export const STUB_SRC = 'assets/ch5/ch5_gv7_stub_A120.webp'
export const RECEIPT_SRC = 'assets/ch6/ch6_gv7_sync_receipt_A130.webp'
export const PEN_SRC = 'assets/ch5/ch5_fink_pen_A124.webp'

/** 名牌在座位圖（A128）上的位置（0～1）：六個人坐在盤子前，克羅爾在門邊，安德烈在酒櫃旁 */
export const SEAT: Record<GuestId, { x: number; y: number; where?: string }> = {
  R: { x: 0.361, y: 0.36 },
  S: { x: 0.63, y: 0.36 },
  O: { x: 0.192, y: 0.56 },
  V: { x: 0.806, y: 0.56 },
  D: { x: 0.361, y: 0.74 },
  P: { x: 0.63, y: 0.74 },
  K: { x: 0.085, y: 0.14, where: '門邊' },
  W: { x: 0.2, y: 0.9, where: '酒櫃旁' },
}
export const CARD_GUESTS: GuestId[] = ['K', 'R', 'S', 'O', 'V', 'D', 'P', 'W']

/** 只顯示透明圖裡有畫的那一塊（box 是原圖像素） */
export function Crop({ src, w, box, className = '', style }: { src: string; w: number; h?: number; box: [number, number, number, number]; className?: string; style?: CSSProperties }) {
  const [x0, y0, x1, y1] = box
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ aspectRatio: `${x1 - x0} / ${y1 - y0}`, ...style }}>
      <img src={assetUrl(src)} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none" style={{ width: `${(w / (x1 - x0)) * 100}%`, left: `${(-x0 / (x1 - x0)) * 100}%`, top: `${(-y0 / (y1 - y0)) * 100}%` }} />
    </div>
  )
}
export const Stub = ({ className = '', style }: { className?: string; style?: CSSProperties }) => <Crop src={STUB_SRC} w={1880} box={[117, 156, 1766, 774]} className={className} style={style} />

type Mode = 'intro' | 'plan' | 'signing' | 'receipt'
const CARD_LINE: Partial<Record<GuestId, string>> = { O: 'CH6_008_O', K: 'CH6_008_K', D: 'CH6_008_D', P: 'CH6_008_P', S: 'CH6_008', R: 'CH6_008_R', W: 'CH6_008_W', V: 'CH6_008_V' }

export function Act6A({ t, run, setRun, next }: ActProps) {
  const eng = useEngine()
  const lab = useRLab()
  const R = useRHold()
  const [mode, setMode] = useState<Mode>('intro')
  const [alloc, setAlloc] = useState<Alloc>(emptyAlloc())
  const [slots, setSlots] = useState<PlanGuest[]>([])
  const [vdbOpen, setVdbOpen] = useState(false)
  const [r1Done, setR1Done] = useState(false)
  const [clock, setClock] = useState('17:34')
  const [lines, setLines] = useState<ImportLine[]>([])
  const [shown, setShown] = useState(0)
  const [warnOne, setWarnOne] = useState(false)
  const [open, setOpen] = useState<GuestId | null>(null)
  const [held, setHeld] = useState(false)
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const said = useRef<Set<string>>(new Set())
  const signed = useRef(false)
  const r1DoneRef = useRef(false)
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
      await s.say('CH6_002A', 'CH6_002B', 'CH6_005', 'CH6_006', 'CH6_006A', 'CH6_008_BDAY', 'CH6_008_ASK')
      setMode('plan')
      await s.wait(1600)
      setClock('17:52')
      await s.wait(700)
      await s.say('CH6_007', 'CH6_007A', 'CH6_007B')
      setVdbOpen(true)
      // 第一次按「用 R 算」或「交給芬克簽名」：芬克先說要簽名，接著寫 R 實作 1；R 寫完才能送出
      for (;;) {
        const act = await gate.wait(s)
        if (!signed.current) {
          signed.current = true
          await s.say('CH6_008_SIGN', 'CH6_008_SIGN2')
        }
        if (act === 'r1' || !r1DoneRef.current) {
          setClock('18:40')
          await R.run(s, taskR1(allocRef.current))
          r1DoneRef.current = true
          setR1Done(true)
          R.setHold(false)
          continue
        }
        break
      }
      // 送出：芬克簽名，米洛一筆一筆送進灰鷗
      setMode('signing')
      setOpen(null)
      setHeld(false)
      const a = allocRef.current
      const sl = slotsRef.current
      await s.wait(280)
      audio.penScratch()
      await s.wait(820)
      audio.stampThud()
      await s.wait(520)
      await s.say('CH6L_6A_SENT')
      setClock('20:00')
      audio.squelch()
      const res = importRun(sl, t)
      setLines(res.lines)
      setMode('receipt')
      for (let i = 1; i <= res.lines.length; i++) {
        setShown(i)
        audio.uiTick()
        await s.wait(620)
      }
      const f = demoFlags(res.k, THR_MAIN)
      if (res.lines.every((l) => l.ok)) await s.say('CH6_009_OK')
      else await s.say('CH6_009_ALT', 'CH6L_6A_SYNC_FAIL')
      setRun({
        alloc: a,
        slots: sl,
        importLines: res.lines,
        k: res.k,
        notes: { ...run.notes, '6A': `存根 ${allocLabel(a)}・拍賣會垮的機會 ${pct(planEval(a).crash)}・回條進來後 ${f.m} 人會被認錯、現場失控值 ${f.D}${isCrash(f.D, f.m) ? '' : '（還不夠）'}` },
      })
      setClock('20:05')
      await s.wait(600)
      next()
    },
    [],
  )

  /** 名牌第一次點的時候奧斯卡（塞爾溫是米洛）說一句；夫人鎖著時不說 */
  const sayOnce = (...ids: string[]) => {
    if (said.current.has(ids[0]) || !gate.waiting || eng.speaking) return
    said.current.add(ids[0])
    void (async () => {
      for (const id of ids) await eng.say(id)
    })()
  }
  const canPlace = (g: GuestId) => mode === 'plan' && g !== 'O' && g !== 'S' && !(g === 'V' && !vdbOpen)
  const place = (g: GuestId) => {
    if (!canPlace(g) || allocTotal(allocRef.current) >= TOKENS) return
    const pg = g as PlanGuest
    audio.paperFlip()
    setWarnOne(false)
    setAlloc((a) => ({ ...a, [pg]: a[pg] + 1 }))
    setSlots((sl) => [...sl, pg])
    setHeld(false)
    if (pg === 'W') sayOnce('CH6L_6A_SOMM_V', 'CH6L_6A_SOMM')
    if (pg === 'R') sayOnce('CH6L_6A_ROCHE')
  }
  const takeBack = (g: PlanGuest) => {
    if (mode !== 'plan' || allocRef.current[g] === 0) return
    audio.paperFlip()
    setWarnOne(false)
    setAlloc((a) => ({ ...a, [g]: a[g] - 1 }))
    setSlots((sl) => {
      const i = sl.lastIndexOf(g)
      return i < 0 ? sl : [...sl.slice(0, i), ...sl.slice(i + 1)]
    })
  }
  const clearAll = () => {
    if (mode !== 'plan') return
    audio.paperFlip()
    setAlloc(emptyAlloc())
    setSlots([])
    setWarnOne(false)
  }
  const clickCard = (g: GuestId) => {
    if (held && canPlace(g)) return place(g)
    setOpen((o) => (o === g ? null : g))
    if (mode === 'plan' && !(g === 'V' && !vdbOpen)) sayOnce(CARD_LINE[g]!)
  }
  const targets = PLAN_GUESTS.filter((g) => alloc[g] > 0).length
  const trySend = () => {
    if (used === 0) return
    if (r1DoneRef.current && targets <= 1 && !warnOne) {
      setWarnOne(true)
      sayOnce('CH6L_6A_FINK_TWO')
      return
    }
    gate.fire('send')
  }

  // 拖存根：從桌邊（或名牌旁的那一疊）拖到名牌上；放在名牌外就回到桌邊。沒拖動＝點一下。
  const onStubDown = (e: RPointerEvent, from: PlanGuest | null) => {
    if (mode !== 'plan' || (from === null && allocTotal(allocRef.current) >= TOKENS)) return
    e.preventDefault()
    e.stopPropagation()
    const x0 = e.clientX
    const y0 = e.clientY
    let moved = false
    const move = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) moved = true
      if (moved) setDrag({ x: ev.clientX, y: ev.clientY })
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setDrag(null)
      if (!moved) {
        // 桌邊的存根：拿起來，再點名牌放上去；名牌旁的那一疊：點一下收回一張
        if (from === null) setHeld((h) => !h)
        else takeBack(from)
        return
      }
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]') as HTMLElement | null
      const to = (el?.dataset.drop ?? null) as GuestId | 'tray' | null
      if (from !== null && to !== from) takeBack(from)
      if (to && to !== 'tray' && to !== from) place(to)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const narrow = R.showR
  const free = TOKENS - used
  const left = (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5" data-testid="poison-planner">
      {!narrow && <GuestStrip badge={(g) => (g !== 'O' && g !== 'S' && alloc[g as PlanGuest] > 0 ? { text: `存根 ${alloc[g as PlanGuest]}` } : null)} />}
      <div
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{ backgroundImage: `linear-gradient(rgba(8,12,16,0.35), rgba(8,12,16,0.55)), url(${assetUrl(DESK_SRC)})`, backgroundSize: 'cover', backgroundPosition: 'center 60%' }}
        onClick={() => setOpen(null)}
      >
        {narrow ? (
          <NarrowList alloc={alloc} vdbOpen={vdbOpen} />
        ) : (
          <div className="absolute inset-0 flex gap-3 p-3">
            <div className="flex min-w-0 flex-[2.3] flex-col gap-2">
              {/* 座位圖照片 */}
              <div className="relative min-h-0 flex-1" style={{ containerType: 'size' }}>
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-[-1.2deg] bg-[#E9E1D0] p-[6px] pb-[10px] shadow-[0_14px_30px_rgba(0,0,0,0.6)]" style={{ width: 'min(100cqw, calc(100cqh * 1672 / 941))', aspectRatio: '1672 / 941' }} data-testid="seating-photo">
                  <div className="relative h-full w-full">
                    <img src={assetUrl(SEATING_SRC)} alt="船長餐廳的座位圖" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                    {CARD_GUESTS.map((g) => (
                      <PlaceCard key={g} g={g} n={g === 'O' || g === 'S' ? 0 : alloc[g as PlanGuest]} locked={g === 'V' && !vdbOpen} dim={g === 'O' || g === 'S'} active={open === g} target={held && canPlace(g)} onClick={() => clickCard(g)} onStubDown={(e) => onStubDown(e, g as PlanGuest)} />
                    ))}
                    {r1Done && <Metrics m={m} />}
                  </div>
                </div>
              </div>
              {/* 桌邊的存根 */}
              <div className="flex shrink-0 items-end gap-2" data-drop="tray" data-testid="stub-tray">
                <div className="flex shrink-0 flex-col whitespace-nowrap pb-1 font-serif-tc text-[12px] leading-tight text-[#C9BFAE]">
                  <span>訂位存根</span>
                  <span className="font-mono text-[#C8A679]">
                    {free} / {TOKENS}
                  </span>
                </div>
                {Array.from({ length: TOKENS }, (_, i) => (
                  <button
                    key={i}
                    className={`relative w-[clamp(64px,8.5vw,120px)] transition-transform ${i < free ? '' : 'pointer-events-none opacity-0'}`}
                    style={{ transform: `rotate(${(i - 2) * 1.6}deg) translateY(${held && i === free - 1 ? -8 : 0}px)` }}
                    onPointerDown={(e) => i === free - 1 && onStubDown(e, null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        if (mode === 'plan' && free > 0) setHeld((h) => !h)
                      }
                    }}
                    disabled={mode !== 'plan' || i !== free - 1}
                    aria-label={held ? '放下存根' : '拿起一張存根'}
                    data-testid={i === free - 1 ? 'stub-top' : undefined}
                  >
                    <Stub className={`w-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)] ${held && i === free - 1 ? 'ring-2 ring-[#C8A679]' : ''}`} />
                  </button>
                ))}
                {held && <span className="pb-1 font-serif-tc text-[12px] text-[#E4C48F]">點一張名牌放上去</span>}
              </div>
            </div>
            {/* 右邊：簽名時呈《行動核准簽署單》＋左上貼邊伸入的芬克執筆；20:00 回條時手完全退場，只留清晰回條紙 */}
            <div className="relative flex min-w-0 flex-1 flex-col justify-end overflow-hidden">
              <AnimatePresence mode="wait">
                {mode === 'signing' ? (
                  <motion.div
                    key="signing-sheet"
                    className="relative flex h-full w-full flex-col justify-start overflow-hidden"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    data-testid="fink-approval-sheet"
                  >
                    {/* 芬克執鋼筆：從容器上緣貼邊自然伸入（絕不浮空斷袖），筆尖落在簽署欄上 */}
                    <motion.div
                      className="pointer-events-none absolute -top-1 left-[-8%] z-20 w-[90%]"
                      initial={{ opacity: 0, x: -34, y: -38 }}
                      animate={{ opacity: 1, x: [0, 7, 14, 10], y: [0, 3, -1, 1] }}
                      exit={{ opacity: 0, x: -40, y: -44 }}
                      transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                      data-testid="fink-pen"
                    >
                      <Crop src={PEN_SRC} w={1856} box={[282, 0, 1085, 725]} className="w-full drop-shadow-[0_12px_20px_rgba(0,0,0,0.55)]" />
                    </motion.div>

                    {/* 紙質《行動核准簽署單》：mt-[24%] 依欄寬連動，雙解析度下筆尖皆自然落於紙面簽署區 */}
                    <div className="paper-sheet relative z-10 mt-[24%] flex flex-col px-4 py-3.5 text-[#262E36] shadow-[0_14px_30px_rgba(0,0,0,0.62)]">
                      <div className="font-mono text-[12px] tracking-[0.18em] text-[#665C50]">第四處 2304 室・行動核准</div>
                      <div className="mt-0.5 font-serif-tc text-[17px] font-bold tracking-[0.16em] text-[#1D252D]">行動核准簽署單</div>
                      <div className="my-2 h-px bg-[#262E36]/20" />
                      <div className="space-y-1 font-serif-tc text-[12.5px] text-[#3A3128]">
                        <div className="text-[#665C50]">本次提交存根配置</div>
                        <div className="font-bold text-[#1D252D]">{allocLabel(alloc)}</div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 pt-1 text-[12px]">
                          {PLAN_GUESTS.filter((g) => alloc[g] > 0).map((g) => (
                            <div key={g} className="flex justify-between border-b border-[#262E36]/12 pb-0.5">
                              <span>{STRIP_NAME[g]}</span>
                              <span className="font-mono">{alloc[g]} 筆</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="mt-4 flex items-end justify-between border-t border-[#262E36]/25 pt-2.5">
                        <div>
                          <div className="font-serif-tc text-[12px] text-[#665C50]">審查官簽署</div>
                          <motion.div
                            className="mt-0.5 font-serif-tc text-[20px] font-bold italic tracking-[0.22em] text-[#1F2730]"
                            initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
                            animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
                            transition={{ delay: 0.35, duration: 0.65, ease: 'easeOut' }}
                            data-testid="fink-signature"
                          >
                            芬克
                          </motion.div>
                        </div>
                        <motion.div
                          className="border-2 border-[#7A2A25] px-2 py-0.5 font-serif-tc text-[13px] font-bold tracking-[0.26em] text-[#7A2A25]"
                          style={{ rotate: -8 }}
                          initial={{ opacity: 0, scale: 1.7 }}
                          animate={{ opacity: 0.92, scale: 1 }}
                          transition={{ delay: 0.95, type: 'spring', stiffness: 360, damping: 18 }}
                          data-testid="fink-stamp"
                        >
                          核准
                        </motion.div>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="receipt-wrap"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                  >
                    <Receipt lines={lines} shown={shown} printing={mode === 'receipt'} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
        <AnimatePresence>{open && !narrow && <CardDetail g={open} n={open === 'O' || open === 'S' ? 0 : alloc[open as PlanGuest]} locked={open === 'V' && !vdbOpen} canTake={mode === 'plan'} onTake={() => takeBack(open as PlanGuest)} onPlace={() => place(open)} canPlace={canPlace(open) && used < TOKENS} />}</AnimatePresence>
        {drag && (
          <div className="pointer-events-none fixed z-50 w-[110px] -translate-x-1/2 -translate-y-1/2" style={{ left: drag.x, top: drag.y }}>
            <Stub className="w-full opacity-90 drop-shadow-[0_8px_12px_rgba(0,0,0,0.6)]" />
          </div>
        )}
      </div>
    </div>
  )

  const rightActions =
    mode === 'plan' && gate.waiting && !R.writing ? (
      <ActionCard title="下一步">
        <button className={`choice ${r1Done ? '' : 'choice-accent'} text-left`} onClick={() => gate.fire('r1')} data-testid="btn-r1">
          <div className="font-serif-tc text-[14px]">用 R 算一種排法</div>
          <div className="text-[12px] text-[#8E9BA3]">至少兩個人被認錯的機會</div>
        </button>
        <button className={`choice ${r1Done ? 'choice-accent' : ''} text-left`} disabled={used === 0} onClick={trySend} data-testid="btn-send">
          <div className="font-serif-tc text-[14px]">{warnOne ? '照這樣送出' : '交給芬克簽名'}</div>
          <div className="text-[12px] text-[#8E9BA3]">{r1Done ? allocLabel(alloc) : '先用 R 算一次'}</div>
        </button>
        <button className="btn btn-ghost !justify-start !px-2 !py-1 !text-[12px]" disabled={used === 0} onClick={clearAll} data-testid="btn-clear">
          存根全部收回
        </button>
      </ActionCard>
    ) : undefined

  return (
    <Ch6Shell
      step={0}
      title="總部 2304 室"
      subtitle="壹 下毒配置"
      clock={clock}
      clockSub="11月22日 星期日"
      progress={mode === 'receipt' ? 1 : mode === 'plan' ? 0.4 : 0.1}
      left={left}
      goal={mode === 'plan' ? '把五張訂位存根放到名牌旁：至少兩個人被認錯，且現場失控值達 5 以上' : mode === 'receipt' ? '八點的回條' : mode === 'signing' ? '芬克在簽名' : '座位表傳回來了'}
      showR={R.showR}
      rightActions={rightActions}
    />
  )
}

/** 座位圖上的名牌（A129 空白名牌加字）；放了存根就疊在旁邊、標張數 */
function PlaceCard({ g, n, locked, dim, active, target, onClick, onStubDown }: { g: GuestId; n: number; locked: boolean; dim: boolean; active: boolean; target: boolean; onClick: () => void; onStubDown: (e: RPointerEvent) => void }) {
  const p = SEAT[g]
  return (
    <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: '15.5%' }} data-drop={dim || locked ? undefined : g} data-testid={`guest-${g}`}>
      <button
        className={`relative block w-full transition-transform ${active ? 'scale-[1.06]' : 'hover:scale-[1.04]'} ${dim ? 'opacity-55' : ''}`}
        onClick={(e) => {
          e.stopPropagation()
          onClick()
        }}
        aria-label={`${g === 'O' ? '奧斯卡' : STRIP_NAME[g]}的名牌`}
      >
        <Crop src={PLACE_CARD_SRC} w={487} box={[6, 6, 481, 215]} className={`w-full drop-shadow-[0_3px_5px_rgba(0,0,0,0.55)] ${target ? 'ring-2 ring-[#C8A679]' : active ? 'ring-1 ring-[#C8A679]' : ''}`} />
        <span className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
          <span className="font-serif-tc text-[13px] font-bold tracking-[0.06em] text-[#2A2620]">{g === 'O' ? '奧斯卡' : STRIP_NAME[g]}</span>
          <span className={`font-serif-tc text-[12px] ${locked ? 'text-[#7A4540]' : 'text-[#5E554A]'}`}>{locked ? '生日還沒問到' : dim ? (g === 'O' ? '不放存根' : '資料抓不到') : `失控值 +${WEIGHT[g as PlanGuest]}`}</span>
        </span>
      </button>
      {p.where && <span className="pointer-events-none absolute -top-4 left-0 font-serif-tc text-[12px] text-[#E6DCC8] [text-shadow:0_1px_3px_#000]">{p.where}</span>}
      {n > 0 && (
        <div className="absolute -right-[42%] top-1/2 w-[48%] -translate-y-1/2 cursor-grab" onPointerDown={onStubDown} title="拖回桌邊，或點一下收回一張" data-testid={`stack-${g}`}>
          <div className="relative w-full" style={{ aspectRatio: '1649 / 618' }}>
            {Array.from({ length: Math.min(n, 5) }, (_, i) => (
              <Stub key={i} className="absolute left-0 w-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]" style={{ top: `${-i * 5}px`, transform: `rotate(${(i % 2 ? 3 : -2) + i}deg)` }} />
            ))}
          </div>
          <span className="absolute -right-1 -top-3 bg-[#3A3120] px-1 font-mono text-[12px] text-[#F0E4CC]">×{n}</span>
        </div>
      )}
    </div>
  )
}

/** 點名牌翻開：是誰、紅隼星期六給幾分、要補幾筆才過 0.80、被認錯的話有多難看 */
function CardDetail({ g, n, locked, canTake, onTake, canPlace, onPlace }: { g: GuestId; n: number; locked: boolean; canTake: boolean; onTake: () => void; canPlace: boolean; onPlace: () => void }) {
  const need = needFor(g, THR_MAIN)
  const plan = g !== 'O' && g !== 'S'
  return (
    <motion.div className="absolute right-3 top-3 z-20 w-[min(300px,46%)] bg-[#10171D]/96 px-3 py-2.5 shadow-[0_12px_28px_rgba(0,0,0,0.6)]" style={{ borderLeft: '2px solid #C8A679' }} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onClick={(e) => e.stopPropagation()} data-testid="card-detail">
      <div className="flex items-center gap-2.5">
        <StripFace g={g} size={46} />
        <div>
          <div className="font-serif-tc text-[15px] tracking-[0.08em] text-[#EDE4D2]">{g === 'O' ? '奧斯卡・林德' : STRIP_NAME[g]}</div>
          <div className="font-serif-tc text-[12px] text-[#8E9BA3]">{STRIP_ROLE[g]}</div>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-serif-tc text-[13px] text-[#CFC4AE]">
        {locked ? (
          <span className="col-span-2">她的生日還沒問到，灰鷗補登一定要填生日</span>
        ) : g === 'S' ? (
          <span className="col-span-2">只簽了一個大寫的 S，資料抓不到</span>
        ) : (
          <>
            <span className="text-[#8E9BA3]">紅隼星期六</span>
            <span className="font-mono">{f3(kestrelScore(g, 0))}</span>
            {plan && (
              <>
                <span className="text-[#8E9BA3]">過 0.80 要補</span>
                <span>{need === null ? '補滿三筆也過不了' : `${need} 筆`}</span>
                <span className="text-[#8E9BA3]">被認錯的話</span>
                <span>失控值 +{WEIGHT[g as PlanGuest]}</span>
                <span className="text-[#8E9BA3]">放了存根</span>
                <span className="font-mono">{n} 張</span>
              </>
            )}
            {g === 'O' && <span className="col-span-2">羅許本來就要點他，不放存根</span>}
          </>
        )}
      </div>
      {plan && !locked && (
        <div className="mt-2 flex gap-2">
          <button className="btn btn-ghost !px-2 !py-1 !text-[12px]" disabled={!canPlace} onClick={onPlace} data-testid="card-place">
            放一張存根
          </button>
          <button className="btn btn-ghost !px-2 !py-1 !text-[12px]" disabled={!canTake || n === 0} onClick={onTake} data-testid="card-take">
            收回一張
          </button>
        </div>
      )}
    </motion.div>
  )
}

/** R 實作 1 寫完才出現：跟著存根變 */
function Metrics({ m }: { m: ReturnType<typeof planEval> }) {
  return (
    <motion.div className="absolute bottom-1.5 right-1.5 flex gap-3 bg-[#0B1116]/88 px-2.5 py-1.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} data-testid="plan-metrics" onClick={(e) => e.stopPropagation()}>
      <Metric label="拍賣會垮的機會" v={pct(m.crash)} hot={m.crash >= 0.7} />
      <Metric label="平均失控值" v={m.expDmg.toFixed(2)} hot={m.expDmg >= 5} />
      <Metric label="買家全部離席的機會" v={pct(m.rout)} hot={m.rout >= 0.5} />
    </motion.div>
  )
}
function Metric({ label, v, hot }: { label: string; v: string; hot: boolean }) {
  return (
    <div className="flex flex-col">
      <span className="font-serif-tc text-[12px] tracking-[0.08em] text-[#8E9BA3]">{label}</span>
      <span className={`font-mono text-[18px] leading-tight tabular ${hot ? 'text-[#E4C48F]' : 'text-[#D6CEBE]'}`}>{v}</span>
    </div>
  )
}

/** 寫 R 時左欄變窄：座位圖收成一欄名牌清單，存根數留著 */
function NarrowList({ alloc, vdbOpen }: { alloc: Alloc; vdbOpen: boolean }) {
  return (
    <div className="absolute inset-0 flex flex-col gap-1 overflow-y-auto bg-[#0B1116]/80 p-2" data-testid="narrow-cards">
      {CARD_GUESTS.map((g) => (
        <div key={g} className="flex items-center gap-2 px-1 py-0.5">
          <StripFace g={g} size={28} />
          <span className="min-w-0 flex-1 truncate font-serif-tc text-[13px] text-[#EDE4D2]">{g === 'O' ? '奧斯卡' : STRIP_NAME[g]}</span>
          <span className="font-serif-tc text-[12px] text-[#8E9BA3]">{g === 'O' || g === 'S' ? '—' : g === 'V' && !vdbOpen ? '鎖著' : `存根 ${alloc[g as PlanGuest]}・失控值 +${WEIGHT[g as PlanGuest]}`}</span>
        </div>
      ))}
    </div>
  )
}

/** 八點的回條（A130）：只印「誰　第幾筆　入帳／逾時」，逾時的那一行用紅筆圈起來 */
export function Receipt({ lines, shown, printing }: { lines: ImportLine[]; shown: number; printing: boolean }) {
  return (
    <div className="relative w-full" data-testid="sync-receipt">
      <Crop src={RECEIPT_SRC} w={1632} box={[101, 155, 1536, 956]} className={`w-full drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)] transition-opacity ${printing ? 'opacity-100' : 'opacity-70'}`} />
      <div className="absolute inset-0 flex flex-col px-[12%] py-[7%] text-[12.5px] text-[#2E2A24]">
        <div className="mb-1 font-serif-tc text-[12px] tracking-[0.16em] text-[#5E554A]">灰鷗・GV-7　20:00 回條</div>
        {lines.slice(0, shown).map((l, i) => (
          <motion.div key={i} className="relative flex justify-between font-serif-tc" initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} data-ok={l.ok ? '1' : '0'}>
            <span>{STRIP_NAME[l.g]}</span>
            <span>第 {l.n} 筆</span>
            <span className={l.ok ? '' : 'text-[#7A2A25]'}>{l.ok ? '入帳' : '逾時'}</span>
            {!l.ok && <motion.span className="pointer-events-none absolute -inset-x-1 -inset-y-[1px] rounded-[50%] border-2 border-[#9E3B33]/80" initial={{ opacity: 0, scale: 1.2 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25 }} />}
          </motion.div>
        ))}
      </div>
    </div>
  )
}
