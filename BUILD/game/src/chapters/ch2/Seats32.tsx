// CH2 3.2《兩個座位》SC2-12～15：安布拉改口 → 提奧多的空位 → 撥 408 → 卡住的抽屜 → 檔案籠第三格 → 藍本 → 交給米洛。
// 由 n32.ts 的 step32 驅動（玩家能做什麼只看 permit32）；每次有效事件與每句字幕推掉都即存。
// 2304 室的 2.5D 行走由 Ch2Office（mode=notebook）負責，這裡提供熱點、互動與第一人稱鏡頭（疊在房間上）。
// 美術 A97～A99 未交：藍本用 A85b 紙面、抽屜用 A25、檔案籠用 A26 暫代（不登錄成正式件）。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { NPC_SPOT } from '../../components/OfficeNpc'
import { ABORT, Seq, useEngine } from '../../engine'
import { sp2 } from './data'
import { NOTES } from './desk'
import { SlipInk, SlipPencil } from './PickupSlip'
import { DESK_ART, DeskStage, src, useIdle } from './DeskStage'
import type { Verb } from './DeskStage'
import { did32, fold32, init32, permit32, step32 } from './n32'
import type { Action32, Event32, State32 } from './n32'
import {
  AMBRA_PENCIL, FRIEND_AFTER_COST, SAY32, SEATS, SHOE_NOTE, WARD_NOTE, clock32, foldTable, goal32, inkWords, leafRows, oscarLive32,
  sayId32, sayLines32, sideHeader, sideRows, view32, wardLive32,
} from './n32view'
import type { View32 } from './n32view'
import { saveCh2Checkpoint } from './start'
import './s32.css'

type P = { x: number; y: number }
export interface Room32Api {
  walkTo: (to: P, id?: string) => void
  info: (t: string | null) => void
}
export interface Hot32 {
  id: string
  at: P
  approach: P
  label: string
  locked?: boolean
  urgent?: boolean
}

/** 2304 室：提奧多的位子在艾達右手邊（抽屜同一張桌），檔案籠在西側 */
const TEO = { at: { x: 600, y: 156 }, approach: { x: 600, y: 186 } }
const CAGE = { at: { x: 150, y: 292 }, approach: { x: 200, y: 360 } }
const CHAIR = { at: { x: 508, y: 156 }, approach: { x: 508, y: 186 } }
const MILO = { at: { x: 822, y: 282 }, approach: NPC_SPOT.milo.approach }

const ART = {
  drawer: 'assets/illustrations/il_sp2_07_drawer_open.webp',
  cage: 'assets/illustrations/il_sp2_08_cage_notebooks.webp',
  ward: 'assets/portraits/portrait_teodor_phone.webp',
  paper: DESK_ART.sheet,
  note: DESK_ART.note,
  phone: DESK_ART.phone,
} as const
let preloaded = false
function preload32() {
  if (preloaded) return
  preloaded = true
  Object.values(ART).forEach((p) => {
    const im = new Image()
    im.decoding = 'async'
    im.src = src(p)
  })
}

const ACT_LABEL: Partial<Record<Action32, string>> = {
  finish: '放下抄件',
  dial408: '撥 408',
  speak: '問安布拉的事',
  recall: '照原話轉述',
  story: SAY32.story,
  askShoes: '問奧斯卡',
  offer: '請米洛整理',
  stay: '聽筒先別放',
  shoeRule: '再問他一句',
}

// ====================================================================================== 控制器
/** on＝這一場是 3.2（Ch2Office mode=notebook）；brief 模式下整個控制器不動 */
export function useSeats32(api: React.MutableRefObject<Room32Api>, on: boolean) {
  const eng = useEngine()
  const engRef = useRef(eng)
  engRef.current = eng
  const s = on ? eng.gs.ch2.n32 : null
  const idle = useIdle()

  // 進場：登錄艾達說出口的選項句；QA 直跳時補一份初始狀態（正常由 Files31 的 keep 收尾寫入）
  useEffect(() => {
    if (!on) return
    const e = engRef.current
    preload32()
    e.registerLines(sayLines32())
    if (!e.gsRef.current.ch2.n32) e.patch((g) => ({ ch2: { ...g.ch2, n32: init32() } }))
    saveCh2Checkpoint('CH2_HUB_NOTEBOOK', e.gsRef.current.ch2)
  }, [on])

  /** 一次有效事件：用最新 state 校驗，寫回並即存 */
  const dispatch = useCallback((ev: Event32) => {
    const e = engRef.current
    const cur = e.gsRef.current.ch2.n32
    if (!cur) return false
    const next = step32(cur, ev)
    if (next === cur) return false
    if (typeof ev === 'string' && SAY32[ev]) e.logLine(sayId32(ev, cur))
    e.patch((g) => ({ ch2: { ...g.ch2, n32: next, ...(ev === 'green' ? { green: true } : {}) } }))
    saveCh2Checkpoint('CH2_HUB_NOTEBOOK', e.gsRef.current.ch2)
    return true
  }, [])
  const act = useCallback((a: Action32) => dispatch(a), [dispatch])

  // ---------------------------------------------------------------- 字幕：只演 pending[0]，玩家推掉才 ack
  const [ring, setRing] = useState(0)
  const ringSkip = useRef<(() => void) | null>(null)
  const [jolt, setJolt] = useState(0)
  const head = s?.pending[0] ?? null
  useEffect(() => {
    if (!head) return
    const seq = new Seq(engRef.current)
    let alive = true
    const before = async () => {
      if (head === 'CH2_N002') await seq.wait(650)
      if (head === 'CH2_N013') await seq.wait(450)
      if (head === 'CH2_N022') {
        // 四聲回鈴，逐聲可讀；可略
        for (let i = 1; i <= 4; i++) {
          setRing(i)
          audio.ringback()
          const skipped = await seq.until(
            new Promise<boolean>((res) => {
              const t = window.setTimeout(() => res(false), 1500)
              ringSkip.current = () => {
                window.clearTimeout(t)
                res(true)
              }
            }),
          )
          if (skipped) break
        }
        ringSkip.current = null
        setRing(0)
        await seq.wait(250)
      }
      if (head === 'CH2_N039') {
        // 第一次拉：只有木頭一頓
        setJolt((j) => j + 1)
        audio.woodThunk()
        await seq.wait(700)
      }
      if (head === 'CH2_N033') await seq.wait(900)
      if (head === 'CH2_N042') await seq.wait(500)
    }
    ;(async () => {
      await before()
      await seq.say(head)
      if (alive) dispatch({ ack: head })
    })().catch((err) => {
      if (err !== ABORT) console.warn('[3.2]', err)
    })
    return () => {
      alive = false
      ringSkip.current = null
      setRing(0)
      seq.abort()
    }
  }, [head, dispatch])

  // ---------------------------------------------------------------- 交棒：已存好，才切到校準
  const handoff = s?.at === 'handoff' && !s.pending.length
  useEffect(() => {
    if (!handoff) return
    const e = engRef.current
    saveCh2Checkpoint('CH2_HUB_NOTEBOOK', e.gsRef.current.ch2)
    const t = window.setTimeout(() => e.go('CH2_WS_CALIB'), 700)
    return () => window.clearTimeout(t)
  }, [handoff])

  // ---------------------------------------------------------------- 本地 UI（近讀、回看抽屜）
  const [peek, setPeek] = useState(false)
  const [zoom, setZoom] = useState<null | 'tax' | 'prog' | 'page0' | 'page1'>(null)
  const [prog, setProg] = useState(0)
  // 綠本那兩句還在說：稅單就攤著（讀檔回來也一樣）
  const greenLive = !!s && s.at === 'shelf' && s.pending.some((id) => id === 'CH2_N043' || id === 'CH2_N044')
  const shownZoom = zoom ?? (greenLive ? 'tax' : null)
  useEffect(() => {
    if (!on) return
    engRef.current.holdAuto(!!shownZoom)
    return () => engRef.current.holdAuto(false)
  }, [shownZoom, on])

  const baseView: View32 = s ? view32(s) : 'board'
  const view: View32 = baseView === 'room' && peek && s && (s.at === 'key' || s.at === 'chair') ? 'drawer' : baseView
  // 離開房間（進第一人稱）或換場時，收掉回看
  useEffect(() => {
    if (baseView !== 'room') setPeek(false)
  }, [baseView])
  useEffect(() => {
    setZoom(null)
    setProg(0)
  }, [view])

  // 米洛說完（N021），自己走去空位
  const walked = useRef(false)
  useEffect(() => {
    if (!s || s.at !== 'room' || s.pending.length || !did32(s, 'milo') || walked.current) return
    walked.current = true
    api.current.walkTo(TEO.approach, 'teo')
  }, [s, api])

  // ---------------------------------------------------------------- 2304 室熱點
  const hotspots: Hot32[] = useMemo(() => {
    if (!s) return []
    const can = permit32(s)
    const out: Hot32[] = []
    if (s.at === 'room') {
      out.push({ id: 'teo', ...TEO, label: '提奧多的空位', urgent: true })
      if (can.includes('milo')) out.push({ id: 'milo', ...MILO, label: '米洛' })
    }
    if (s.at === 'key' || s.at === 'chair') out.push({ id: 'drawer', ...TEO, label: '提奧多的抽屜' })
    if (s.at === 'key') out.push({ id: 'cage', ...CAGE, label: '檔案籠第三格', urgent: true })
    if (s.at === 'chair') {
      out.push({ id: 'cage', ...CAGE, label: '檔案籠第三格' })
      out.push({ id: 'chair', ...CHAIR, label: '入座', urgent: true })
    }
    return out
  }, [s])

  const interact = useCallback(
    (id: string) => {
      const e = engRef.current
      const cur = e.gsRef.current.ch2.n32
      if (!cur) return
      if (e.line && (e.speaking || e.awaiting)) return
      if (id === 'teo') dispatch('desk')
      else if (id === 'milo') dispatch('milo')
      else if (id === 'drawer') setPeek(true)
      else if (id === 'cage') {
        if (cur.at === 'chair') api.current.info('第三格只剩綠色那本。')
        else {
          // R2：拿到鑰匙後點籠門就開（鎖特寫與轉鑰匙拿掉）
          audio.keyTurn()
          dispatch('cage')
        }
      } else if (id === 'chair') dispatch('sit')
    },
    [dispatch, api],
  )
  /** 直接走到空位：走近時才問（N017） */
  const onNear = useCallback(
    (id: string | null) => {
      if (id === 'teo') {
        const cur = engRef.current.gsRef.current.ch2.n32
        if (cur && permit32(cur).includes('desk')) dispatch('desk')
      }
    },
    [dispatch],
  )

  // ---------------------------------------------------------------- 鍵盤（第一人稱鏡頭）：方向鍵選、Enter 做；Esc 收近讀
  const viewRef = useRef(view)
  viewRef.current = view
  useEffect(() => {
    if (!on) return
    const h = (ev: KeyboardEvent) => {
      const e = engRef.current
      const cur = e.gsRef.current.ch2.n32
      if (!cur || e.noteOpen || e.logOpen) return
      const el = ev.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      if (ringSkip.current && (ev.key === ' ' || ev.key === 'Enter')) {
        ev.preventDefault()
        ringSkip.current()
        return
      }
      if (viewRef.current === 'room') return
      // Space 也推字幕：拖過把手、點過紙之後焦點留在按鈕上，全域的 Space 會略過按鈕
      const spaceOnButton = ev.key === ' ' && !ev.repeat && el?.tagName === 'BUTTON'
      if ((ev.key === 'Enter' || spaceOnButton) && e.line && (e.speaking || e.awaiting)) {
        ev.preventDefault()
        e.skipLine()
        return
      }
      if (ev.key === 'Escape') {
        if (zoomRef.current) setZoom(null)
        else if (peekRef.current) setPeek(false)
        return
      }
      const handled = keyRef.current?.(ev)
      if (handled) {
        ev.preventDefault()
        return
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) {
        const items = [...document.querySelectorAll<HTMLElement>('.ch2d [data-k32]')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null)
        if (!items.length) return
        ev.preventDefault()
        const i = items.indexOf(document.activeElement as HTMLElement)
        const d = ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 1
        items[i < 0 ? (d > 0 ? 0 : items.length - 1) : (i + d + items.length) % items.length].focus()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [on])

  // 房間裡的兩個選項：出現時接焦點；焦點在選項上時 ↑↓ 換選項、Enter／Space 說出口、Esc 放開回到走路。
  // 用捕獲階段先攔，避免 Ch2Office 把 ↑↓ 當走路、把 Enter 當靠近熱點的互動。
  useEffect(() => {
    if (!on) return
    const h = (ev: KeyboardEvent) => {
      const box = document.querySelector<HTMLElement>('[data-testid="s32-room-opts"]')
      const cur = document.activeElement as HTMLElement | null
      if (!box || !cur || !box.contains(cur)) return
      const items = [...box.querySelectorAll<HTMLButtonElement>('button')]
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        ev.preventDefault()
        ev.stopPropagation()
        const i = items.indexOf(cur as HTMLButtonElement)
        items[(i + (ev.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length]?.focus()
      } else if (ev.key === 'Escape') {
        ev.stopPropagation()
        cur.blur()
      } else if (ev.key === 'Enter' || ev.key === ' ' || ev.key.toLowerCase() === 'e') ev.stopPropagation()
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [on])
  const zoomRef = useRef(shownZoom)
  zoomRef.current = shownZoom
  const peekRef = useRef(peek)
  peekRef.current = peek
  /** 各鏡頭自己要吃的鍵（抽屜的 ↑↓、藍本的 ←→） */
  const keyRef = useRef<((e: KeyboardEvent) => boolean) | null>(null)

  const ctx: Ctx32 = { s: s ?? init32(), act, dispatch, idle, ring, skipRing: () => ringSkip.current?.(), jolt, zoom: shownZoom, setZoom, prog, setProg, keyRef, peek, closePeek: () => setPeek(false) }
  const overlay: ReactNode = !s || view === 'room' ? null : <Overlay32 view={view} ctx={ctx} />
  // 病房那條線：回鈴響完、提奧多接起（N022 開口）就算通了
  const wardOn = !!s && (wardLive32(s) || (s.pending[0] === 'CH2_N022' && ring === 0 && eng.line?.id === 'CH2_N022'))
  const hud: ReactNode = s ? <Hud32 s={s} ward={wardOn} room={view === 'room'} idle={idle} act={act} /> : null

  return { s, view, hotspots, interact, onNear, goal: s ? goal32(s) : '', clock: s ? clock32(s) : '20:00', overlay, hud }
}

interface Ctx32 {
  s: State32
  act: (a: Action32) => boolean
  dispatch: (e: Event32) => boolean
  idle: boolean
  ring: number
  skipRing: () => void
  jolt: number
  zoom: null | 'tax' | 'prog' | 'page0' | 'page1'
  setZoom: (z: null | 'tax' | 'prog' | 'page0' | 'page1') => void
  prog: number
  setProg: (n: number) => void
  keyRef: React.MutableRefObject<((e: KeyboardEvent) => boolean) | null>
  peek: boolean
  closePeek: () => void
}

// ====================================================================================== 抬頭：兩條線、房間裡的選項
function Hud32({ s, ward, room, idle, act }: { s: State32; ward: boolean; room: boolean; idle: boolean; act: (a: Action32) => boolean }) {
  const can = permit32(s)
  const opts = room && idle ? (['stay', 'shoeRule'] as Action32[]).filter((a) => can.includes(a)) : []
  return (
    <>
      <div className="s32-lines" data-testid="s32-lines">
        <LineChip who="奧斯卡・林德" where="安布拉" live={oscarLive32(s)} testid="s32-line-oscar" />
        {did32(s, 'dial408') && <LineChip who="提奧多・布拉斯克" where="市立醫院 408" live={ward} testid="s32-line-ward" />}
      </div>
      {opts.length > 0 && (
        <div className="s32-room-opts ch2d-choice" data-testid="s32-room-opts">
          {opts.map((a, i) => (
            <button key={a} className="choice" onClick={() => act(a)} data-testid={`s32-${a}`} autoFocus={i === 0}>
              {ACT_LABEL[a]}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
function LineChip({ who, where, live, testid }: { who: string; where: string; live: boolean; testid: string }) {
  return (
    <div className={`s32-chip ${live ? 'live' : 'off'}`} data-testid={testid} data-live={live}>
      <i />
      <b>{who}</b>
      <span>{where}</span>
      <em>{live ? '通話中' : '離線'}</em>
    </div>
  )
}

// ====================================================================================== 第一人稱鏡頭
function Overlay32({ view, ctx }: { view: View32; ctx: Ctx32 }) {
  // 換鏡頭時清掉上一個鏡頭的按鍵
  useEffect(() => () => void (ctx.keyRef.current = null), [view, ctx.keyRef])
  switch (view) {
    case 'board':
      return <Board32 ctx={ctx} />
    case 'phone':
      return <Phone32 ctx={ctx} />
    case 'drawer':
      return <Drawer32 ctx={ctx} />
    case 'shelf':
      return <Shelf32 ctx={ctx} />
    case 'book':
      return <Book32 ctx={ctx} />
    default:
      return null
  }
}

/** 舞台右下的選項（艾達說出口的話，或一個動作）；只在沒人說話時出現 */
function Opts({ ctx, list, label }: { ctx: Ctx32; list: Action32[]; label?: (a: Action32) => string }) {
  const can = permit32(ctx.s)
  const shown = ctx.idle ? list.filter((a) => can.includes(a)) : []
  if (!shown.length) return null
  return (
    <div className="s32-opts ch2d-choice" data-testid="s32-opts">
      {shown.map((a) => (
        <button key={a} className="choice" data-k32 onClick={() => ctx.act(a)} data-testid={`s32-${a}`}>
          {label?.(a) ?? ACT_LABEL[a] ?? SAY32[a]}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- 牆前：安布拉的原單（A87 覆在 A92 上）
function Slip({ i, cls, style, children, onClick, testid, k }: { i: number; cls: string; style?: React.CSSProperties; children?: ReactNode; onClick?: () => void; testid: string; k?: boolean }) {
  const n = NOTES[i]
  const body = (
    <>
      <img src={src(ART.note)} alt="" draggable={false} />
      <SlipInk i={i} lit={['dest']}>
        {children}
      </SlipInk>
      <i className="stamp">Milo</i>
    </>
  )
  return onClick ? (
    <button className={`d-note ${cls}`} style={style} onClick={onClick} data-k32={k ? '' : undefined} data-testid={testid} aria-label={`${n.hotel}的抄件`}>
      {body}
    </button>
  ) : (
    <section className={`d-note ${cls}`} style={style} data-testid={testid}>
      {body}
    </section>
  )
}

function Board32({ ctx }: { ctx: Ctx32 }) {
  const { s, act, idle } = ctx
  const can = permit32(s)
  const lifted = did32(s, 'turnSlip')
  // N001 說完，艾達才在邊欄記下
  const pencil = lifted || !s.pending.includes('CH2_N001')
  const tell = can.includes('tell') && idle
  const others = can.includes('others') && idle
  const verb: Verb | null = can.includes('turnSlip') ? { text: '掀起紙角', x: 690, y: 430, onClick: () => act('turnSlip'), testid: 's32-turn' } : null
  return (
    <DeskStage bg={DESK_ART.board} testid="s32-board" verb={verb}>
      <img className="ch2d-bg" src={src(DESK_ART.board)} alt="" draggable={false} />
      <div className="ch2d-shade" />
      <div className={`s32-board ${lifted ? 'lifted' : ''}`}>
        {[2, 1].map((i) => (
          <Slip key={i} i={i} cls={`s32-under u${i}`} onClick={others ? () => act('others') : undefined} k={others} testid={`s32-under-${i}`} />
        ))}
        <Slip i={0} cls="s32-ambra" testid="s32-ambra">
          {pencil && (
            <SlipPencil lines={AMBRA_PENCIL} at="top" testid="s32-ambra-pencil" />
          )}
          {tell && (
            <button className="s32-flight" onClick={() => act('tell')} data-k32 data-testid="s32-tell" aria-label={SAY32.tell}>
              <span>{SAY32.tell}</span>
            </button>
          )}
          {can.includes('turnSlip') && <button className="s32-corner" onClick={() => act('turnSlip')} data-k32 data-testid="s32-corner" aria-label="掀起紙角" />}
        </Slip>
      </div>
      <Opts ctx={ctx} list={['friend', 'cost', 'finish']} label={(a) => (a === 'friend' && did32(s, 'cost') ? FRIEND_AFTER_COST : (ACT_LABEL[a] ?? SAY32[a] ?? a))} />
    </DeskStage>
  )
}

// ---------------------------------------------------------------- 提奧多桌上的電話 → 408 病房
function Phone32({ ctx }: { ctx: Ctx32 }) {
  const { s, act, idle, ring } = ctx
  const { line } = useEngine()
  const can = permit32(s)
  const ringing = ring > 0
  // 第四聲切 A17：回鈴還沒響完（或剛按下撥號、第一聲還沒出來）都不算接通
  const connected = did32(s, 'dial408') && !ringing && !(s.pending[0] === 'CH2_N022' && line?.id !== 'CH2_N022')
  const verb: Verb | null = can.includes('dial408') ? { text: ACT_LABEL.dial408!, x: 700, y: 430, onClick: () => act('dial408'), testid: 's32-dial' } : null
  return (
    <DeskStage bg={ART.drawer} testid="s32-phone" verb={verb}>
      <img className="ch2d-bg s32-teo-desk" src={src(ART.drawer)} alt="" draggable={false} />
      <div className="ch2d-shade" />
      <button className={`s32-phone ${can.includes('dial408') ? 'hot' : ''}`} onClick={() => act('dial408')} disabled={!can.includes('dial408')} data-k32 data-testid="s32-phone" aria-label="提奧多桌上的電話">
        <img src={src(ART.phone)} alt="" draggable={false} />
      </button>
      <div className="s32-ward-note" data-testid="s32-ward-note">
        <img src={src(ART.note)} alt="" draggable={false} />
        {WARD_NOTE.map((t, i) => (
          <span key={i} style={{ top: `${24 + i * 17}%` }}>
            {t}
          </span>
        ))}
      </div>
      {/* 手上的原單：問安布拉的事 */}
      {did32(s, 'dial408') && (
        <button
          className={`s32-held ${can.includes('speak') && idle ? 'hot' : ''}`}
          onClick={() => act('speak')}
          disabled={!can.includes('speak')}
          data-k32
          data-testid="s32-held"
          aria-label={ACT_LABEL.speak}
        >
          <img src={src(ART.note)} alt="" draggable={false} />
          <SlipInk i={0} lit={['dest']}>
            <SlipPencil lines={AMBRA_PENCIL} at="top" />
          </SlipInk>
          {can.includes('speak') && idle && <em className="ch2d-verb s32-held-verb">{ACT_LABEL.speak}</em>}
        </button>
      )}
      <AnimatePresence>
        {ringing && (
          <motion.button className="s32-ring" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={ctx.skipRing} data-testid="s32-ring" data-ring={ring}>
            <span>嘟……</span>
            <small>第 {ring} 聲</small>
          </motion.button>
        )}
        {connected && (
          <motion.figure className="s32-ward" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }} data-testid="s32-ward">
            <img src={src(ART.ward)} alt="市立醫院 408 病房：床頭櫃上沒掛的聽筒與一碟綠色果凍" draggable={false} />
            <figcaption>市立醫院　408 病房</figcaption>
          </motion.figure>
        )}
      </AnimatePresence>
      <Opts ctx={ctx} list={['recall']} />
    </DeskStage>
  )
}

// ---------------------------------------------------------------- 抽屜（A25）：關著只框把手與前板；拉、卡、上抬、拉開
/* A25 1920×1080（原圖比例）：鑰匙 (450,680) 390×150、把手 (1290,1000)。開著時整張上移 120px 讓把手避開字幕；
   關著時放大 1.3 倍，只留前板與把手。換算後的舞台座標寫在 s32.css。 */

function Drawer32({ ctx }: { ctx: Ctx32 }) {
  const { s, act, idle, jolt, keyRef, peek } = ctx
  const can = permit32(s)
  const closed = s.at === 'shut' || s.at === 'stuck' || s.at === 'lifted'
  const keyGone = did32(s, 'takeKey')
  const [grip, setGrip] = useState<null | { x: number; y: number }>(null)
  /** 首個直接拉的手勢若被拿來走近（還在說話或還沒問完），保留意圖，等 N032 讀完再實際碰壁 */
  const intent = useRef(false)
  const pull = useCallback(() => {
    if (ctx.act('pull')) return true
    if (s.at === 'shut' && !did32(s, 'story') && !did32(s, 'short')) {
      intent.current = true
      return ctx.act('short')
    }
    if (s.at === 'shut') intent.current = true
    return false
  }, [ctx, s])
  useEffect(() => {
    if (s.at === 'shut' && !s.pending.length && intent.current && permit32(s).includes('pull')) {
      intent.current = false
      ctx.act('pull')
    }
  }, [s, ctx])
  const lift = useCallback(() => ctx.act('lift'), [ctx])
  // 鍵盤：↑ 上抬、↓ 往外拉（放開能續，不靠長按）
  useEffect(() => {
    keyRef.current = (e) => {
      if (!closed) return false
      if (e.key === 'ArrowUp' && s.at === 'stuck') return lift(), true
      if (e.key === 'ArrowDown' && (s.at === 'shut' || s.at === 'lifted')) return pull(), true
      return false
    }
  }, [closed, s.at, keyRef, lift, pull])
  // 手勢：按住把手，往上推 → 上抬；往下（朝自己）拉 → 拉；連續一筆或分兩筆都行。點一下＝拉。
  const onDown = (e: React.PointerEvent) => {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setGrip({ x: e.clientX, y: e.clientY })
  }
  const onMove = (e: React.PointerEvent) => {
    if (!grip) return
    const dy = e.clientY - grip.y
    const cur = s
    if (dy < -18 && cur.at === 'stuck') {
      if (lift()) setGrip({ x: e.clientX, y: e.clientY })
    } else if (dy > 22 && (cur.at === 'lifted' || cur.at === 'shut')) {
      pull()
      setGrip(null)
    }
  }
  const onUp = (e: React.PointerEvent) => {
    if (grip && Math.abs(e.clientY - grip.y) < 6 && Math.abs(e.clientX - grip.x) < 6 && (s.at === 'shut' || s.at === 'lifted')) pull()
    setGrip(null)
  }

  const verb: Verb | null = !closed
    ? null
    : s.at === 'stuck' && can.includes('lift')
      ? { text: '往上抬', x: 700, y: 330, onClick: lift, testid: 's32-lift-verb' }
      : can.includes('pull') || (s.at === 'shut' && can.includes('short'))
        ? { text: '拉開', x: 700, y: 330, onClick: () => void pull(), testid: 's32-pull-verb' }
        : null
  return (
    <DeskStage bg={ART.drawer} testid="s32-drawer" verb={verb} exit={peek ? { text: '回到房間', onClick: ctx.closePeek } : null}>
      <div className="s32-drawer-dark" />
      <AnimatePresence initial={false}>
        {closed ? (
          <motion.div key="closed" className="s32-front-wrap" exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            <motion.div
              key={jolt}
              className={`s32-front ${s.at === 'lifted' ? 'up' : ''}`}
              animate={jolt && s.at === 'stuck' ? { x: [0, 0, 0], y: [0, 9, -2, 0] } : {}}
              transition={{ duration: 0.32 }}
              data-state={s.at}
              data-testid="s32-front"
            >
              <img src={src(ART.drawer)} alt="提奧多抽屜的前板與黃銅把手" draggable={false} />
            </motion.div>
            <button
              className="s32-knob"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={() => setGrip(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (s.at === 'stuck') lift()
                  else pull()
                }
              }}
              data-k32
              data-testid="s32-knob"
              aria-label="抽屜把手"
            />
          </motion.div>
        ) : (
          <motion.div key="open" className="s32-open" initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} data-testid="s32-open">
            <img className="s32-open-art" src={src(ART.drawer)} alt="打開的抽屜：黃銅鑰匙、迴紋針、口香糖" draggable={false} />
            {/* 取走鑰匙：同一張圖旁邊乾淨的木面蓋上（A98 未交前的暫代，已配準，不整張閃換） */}
            <AnimatePresence>{keyGone && <motion.i className="s32-clean" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} data-testid="s32-key-gone" />}</AnimatePresence>
            {!keyGone && (
              <button className="s32-key" onClick={() => act('takeKey')} disabled={!can.includes('takeKey')} data-k32 data-testid="s32-key" aria-label="黃銅鑰匙" />
            )}
            {/* 節目單：舊紙對摺（A99 未交前用 A87 白紙暫代） */}
            <button className="s32-prog-folded" onClick={() => openProg(ctx)} data-k32 data-testid="s32-prog" aria-label="一張對摺的舊紙">
              <img src={src(ART.note)} alt="" draggable={false} />
            </button>
            {/* 未寄的信封：A87 白紙背摺，只露一角；不能拆 */}
            <i className="s32-envelope" aria-hidden data-testid="s32-envelope">
              <img src={src(ART.note)} alt="" draggable={false} />
            </i>
            <button className="s32-knob open" onClick={() => act('repair')} disabled={!can.includes('repair')} data-k32 data-testid="s32-repair" aria-label="抽屜把手" />
          </motion.div>
        )}
      </AnimatePresence>
      {!closed && idle && can.includes('takeKey') && <span className="ch2d-verb s32-key-verb">拿鑰匙</span>}
      <Programme ctx={ctx} />
      <Opts ctx={ctx} list={['story']} />
    </DeskStage>
  )
}
function openProg(ctx: Ctx32) {
  // 第一次看才記一次（之後無聲重看）；不播台詞、不跳提示
  if (!did32(ctx.s, 'programme')) ctx.act('programme')
  ctx.setProg(0)
  ctx.setZoom('prog')
}
/** 節目單近讀：兩折依次攤開，只有兩個相鄰的座號 */
function Programme({ ctx }: { ctx: Ctx32 }) {
  const open = ctx.zoom === 'prog'
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="s32-zoom" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => ctx.setZoom(null)} data-testid="s32-prog-zoom">
          <motion.button
            className="s32-prog"
            data-fold={ctx.prog}
            onClick={(e) => {
              e.stopPropagation()
              if (ctx.prog < 2) ctx.setProg(ctx.prog + 1)
              else ctx.setZoom(null)
            }}
            data-k32
            data-testid="s32-prog-paper"
            autoFocus
            aria-label="舊節目單"
          >
            <span className="sheet">
              <img src={src(ART.note)} alt="" draggable={false} />
            </span>
            {/* 兩折依次攤開：先翻開右半，再翻開下半；攤平才看得到座號 */}
            <motion.span className="flap v" initial={false} animate={{ scaleX: ctx.prog >= 1 ? 0 : 1 }} transition={{ duration: 0.45 }} />
            <motion.span className="flap h" initial={false} animate={{ scaleY: ctx.prog >= 2 ? 0 : 1 }} transition={{ duration: 0.45 }} />
            {ctx.prog >= 2 && (
              <motion.span className="seats" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} data-testid="s32-seats">
                {SEATS.map((n) => (
                  <b key={n}>{n}</b>
                ))}
              </motion.span>
            )}
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ---------------------------------------------------------------- 第三格（A26）：左藍右綠
function Shelf32({ ctx }: { ctx: Ctx32 }) {
  const { s, act, idle } = ctx
  const can = permit32(s)
  const tax = ctx.zoom === 'tax'
  const onGreen = () => {
    if (!did32(s, 'green')) {
      if (!act('green')) return
    }
    ctx.setZoom('tax')
  }
  return (
    <DeskStage bg={ART.cage} testid="s32-shelf">
      <img className="ch2d-bg s32-cage-shelf" src={src(ART.cage)} alt="檔案籠第三格：左邊藍色、右邊綠色兩本硬殼筆記本" draggable={false} />
      <div className="ch2d-shade" />
      <button className="s32-book blue" onClick={() => act('blue')} disabled={!can.includes('blue') || tax} data-k32 data-testid="s32-blue" aria-label="藍色筆記本" />
      <button className="s32-book green" onClick={onGreen} disabled={tax || (!did32(s, 'green') && !can.includes('green'))} data-k32 data-testid="s32-green" aria-label="綠色筆記本" />
      {idle && !tax && can.includes('blue') && (
        <span className="ch2d-verb" style={{ left: 300, top: 600 - 70 - 40 }}>
          拿藍色那本
        </span>
      )}
      <AnimatePresence>
        {tax && (
          <motion.div className="s32-zoom" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => ctx.setZoom(null)} data-testid="s32-tax">
            <div className="s32-tax" onClick={(e) => e.stopPropagation()}>
              <img src={src(ART.paper)} alt="" draggable={false} />
              <h4>綜合所得稅申報草稿</h4>
              <small>提奧多・布拉斯克</small>
              <dl>
                <dt>薪資所得</dt>
                <dd>（鉛筆塗改三次）</dd>
                <dt>醫療費用列舉扣除</dt>
                <dd className="wine">「今年會很多」</dd>
                <dt>捐贈</dt>
                <dd data-testid="s32-tax-donation">安布拉員工互助會</dd>
              </dl>
              <p>頁緣一行小字：「不要給奧斯卡看。」</p>
              <button className="s32-tax-back" onClick={() => ctx.setZoom(null)} data-k32 data-testid="s32-tax-back" autoFocus>
                闔上，放回去
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </DeskStage>
  )
}

// ---------------------------------------------------------------- 藍本：兩個跨頁、另摺的第 3 頁
function Book32({ ctx }: { ctx: Ctx32 }) {
  const { s, dispatch, keyRef, idle } = ctx
  const can = permit32(s)
  const page = s.page as 1 | 2 | 3
  const log = sp2().oscar_log
  const unfolded = did32(s, 'unfold')
  const zoomSide = ctx.zoom === 'page0' ? 0 : ctx.zoom === 'page1' ? 1 : null
  const flip = useCallback(
    (to: number) => {
      if (to < 1 || to > 3 || to === page) return
      ctx.setZoom(null)
      dispatch({ page: to })
    },
    [page, dispatch, ctx],
  )
  useEffect(() => {
    keyRef.current = (e) => {
      if (e.key === 'ArrowRight' && !ctx.zoom) return flip(page + 1), true
      if (e.key === 'ArrowLeft' && !ctx.zoom) return flip(page - 1), true
      return false
    }
  }, [page, flip, keyRef, ctx.zoom])
  const rows = page === 3 ? [] : leafRows(log, page)
  const fold = foldTable(sp2().calibration.find((c) => c.key === 'lying')!, fold32)
  return (
    <DeskStage bg={ART.drawer} testid="s32-book">
      <img className="ch2d-bg s32-ws-bg" src={src(ART.drawer)} alt="" draggable={false} />
      <div className="s32-lamp" />
      <div className="s32-cover" data-page={page} data-testid="s32-spread">
        {page !== 3 ? (
          ([0, 1] as const).map((side) => (
            <button key={side} className={`s32-leaf ${side ? 'r' : 'l'}`} onClick={() => ctx.setZoom(side ? 'page1' : 'page0')} data-k32 data-testid={`s32-leaf-${side}`} aria-label={`第 ${page} 頁${side ? '右' : '左'}面，近讀`}>
              <span className="paper">
                <img src={src(ART.paper)} alt="" draggable={false} />
              </span>
              <LeafText rows={sideRows(rows, side)} />
            </button>
          ))
        ) : (
          <div className={`s32-foldpage ${unfolded ? '' : 'folded'}`} data-testid="s32-foldpage">
            <span className="paper">
              <img src={src(ART.paper)} alt="" draggable={false} />
            </span>
            {!unfolded ? (
              <button className="s32-folded" onClick={() => dispatch('unfold')} disabled={!can.includes('unfold')} data-k32 data-testid="s32-unfold" aria-label="另摺的一頁：攤開">
                {idle && can.includes('unfold') && <span className="ch2d-verb s32-unfold-verb">攤開</span>}
              </button>
            ) : (
              <motion.table className="s32-fold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.2 }} data-testid="s32-fold">
                <thead>
                  <tr>
                    <th />
                    {fold.cols.map((c) => (
                      <th key={c}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fold.rows.map((r, i) => (
                    <tr key={r}>
                      <th>{r}</th>
                      {fold.cells[i].map((v, j) => (
                        <td key={j} data-testid={`s32-fold-${i}${j}`}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>{fold.foot}</td>
                  </tr>
                </tfoot>
              </motion.table>
            )}
          </div>
        )}
        {page === 2 && (
          <div className="s32-shoe-note" data-testid="s32-shoe-note">
            {SHOE_NOTE.map((t) => (
              <span key={t}>{t}</span>
            ))}
            {idle && can.includes('askShoes') && (
              <button className="ch2d-verb s32-ask" onClick={() => dispatch('askShoes')} data-k32 data-testid="s32-askShoes">
                {ACT_LABEL.askShoes}
              </button>
            )}
          </div>
        )}
      </div>
      {/* 頁緣：直跳、逆翻 */}
      <nav className="s32-tabs" aria-label="翻頁">
        {[1, 2, 3].map((n) => (
          <button key={n} className={n === page ? 'on' : ''} onClick={() => flip(n)} data-testid={`s32-tab-${n}`} aria-label={`第 ${n} 頁`} aria-current={n === page}>
            {n}
          </button>
        ))}
      </nav>
      <button className="s32-turn prev" onClick={() => flip(page - 1)} disabled={page === 1} data-testid="s32-prev" aria-label="往回翻">
        ‹
      </button>
      <button className="s32-turn next" onClick={() => flip(page + 1)} disabled={page === 3} data-testid="s32-next" aria-label="往後翻">
        ›
      </button>
      <span className="s32-folio" data-testid="s32-folio">
        {page}／3
      </span>
      <AnimatePresence>
        {zoomSide !== null && page !== 3 && (
          <motion.div className="s32-zoom" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => ctx.setZoom(null)} data-testid="s32-page-zoom">
            <div className="s32-leaf big" onClick={(e) => e.stopPropagation()}>
              <span className="paper">
                <img src={src(ART.paper)} alt="" draggable={false} />
              </span>
              <LeafText rows={sideRows(rows, zoomSide)} />
              <button className="s32-zoom-back" onClick={() => ctx.setZoom(null)} data-k32 data-testid="s32-zoom-back" autoFocus>
                放回（Esc）
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!ctx.zoom && <Opts ctx={ctx} list={['offer']} />}
    </DeskStage>
  )
}

function LeafText({ rows }: { rows: ReturnType<typeof leafRows> }) {
  return (
    <span className="s32-text">
      <span className="hd">{sideHeader(rows)}</span>
      {rows.map((r, i) => {
        const words = inkWords(r)
        return (
          <span className="row" key={r.read_id} data-read={r.read_id}>
            <span className="no">{r.read_id}</span>
            {(i === 0 || rows[i - 1].op !== r.op) && <span className="op">{r.op}</span>}
            <span className="s32-ink">
              {words && <em>{words}</em>}
              {r.subject}
            </span>
            <span className="s32-pen">{r.verify_by}</span>
          </span>
        )
      })}
    </span>
  )
}
