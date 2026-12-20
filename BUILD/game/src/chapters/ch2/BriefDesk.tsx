// CH2 第一段・簡報桌（Batch 3.0-E 返工；3.0-D 的 A84 第一人稱桌面）。
// 賴納推來簡報 → 艾達直接拿起東西看（簡報、價目表、兩張照片）→ 接通擴音的奧斯卡 → 依她手上拿的東西換話題
// → 米洛遞安布拉的抄件，點「送往」或「房號」都能看出他直接去九號碼頭 →「還有兩張」→ 三張帶到牆前。
// 字幕、選項、頂列由 Ch2Office 掛的共用那一份負責；這裡不攔字幕：點物件不推台詞，放回物件也不會變成下一句。
// 進度存在 gs.ch2.desk：節點（beat）＋已播完的話（said）；讀檔回到所在節點，聽過的不再重講。
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Seq, ABORT, useEngine } from '../../engine'
import type { Ch2State } from '../../engine'
import { DESK_LINES, beatIndex, laterBeat } from './desk'
import type { DeskBeat, DeskProgress, DeskSaid, NoteField } from './desk'
import { DESK_ART, DeskStage, src } from './DeskStage'
import type { Verb } from './DeskStage'
import { DeckCoverInk, DeckInk } from './KestrelDeck'
import { SlipInk } from './PickupSlip'

type Pick = '' | 'file' | 'price' | 'ship' | 'roche'
/** 場景停住、等玩家動手的地方（只在這時候貼一個動詞） */
type Gate = null | 'connect' | 'paper' | 'note' | 'carry'
type Ask = 'date' | 'time' | 'port'

const REDUCED = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const SLIDE = 'cubic-bezier(.24,.64,.18,1)'

// 簡報內頁的字由 KestrelDeck 共用元件排印（R2：賣方的 AI 產品簡報）

// A85c 捲角紙背貼到簡報上的仿射矩陣（三個對位點，原畫布座標 → 簡報座標，再縮到 405px 寬）
const CURL_MATRIX = (() => {
  const points = [
    [510, 773],
    [1015, 730],
    [1052, 1375],
  ]
  const dest = [
    [493, 760],
    [975, 786],
    [514, 1342],
  ]
  const [[x0, y0], [x1, y1], [x2, y2]] = points
  const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
  const map = (k: number) => {
    const a = dest[0][k]
    const b = dest[1][k] - a
    const c = dest[2][k] - a
    const m = (b * (y2 - y0) - c * (y1 - y0)) / det
    const r = (c * (x1 - x0) - b * (x2 - x0)) / det
    return [m, r, ((a - m * x0 - r * y0) * 405) / 1086]
  }
  const X = map(0)
  const Y = map(1)
  return `matrix(${[X[0], Y[0], X[1], Y[1], X[2], Y[2]].join(',')})`
})()

/** 三張抄件同時在桌上時各自的位置（第一張讓到左邊） */
const NOTE_AT = [
  'translate(286px,96px) scale(.8) rotate(-6deg)',
  'translate(506px,74px) scale(.8) rotate(2deg)',
  'translate(728px,100px) scale(.8) rotate(-2.5deg)',
]
const NOTE_ALONE = 'translate(462px,84px) rotate(-4deg)'

/** 拿起來細看的物件（div＋role=button：照片裡還有可點的煙囪與報紙，不能是巢狀 button） */
function Prop({
  className,
  label,
  pressed,
  onPick,
  propRef,
  testid,
  children,
  extra,
}: {
  className: string
  label: string
  pressed: boolean
  onPick: () => void
  propRef?: React.RefObject<HTMLDivElement | null>
  testid: string
  children: React.ReactNode
  extra?: Record<string, string | number>
}) {
  return (
    <div
      ref={propRef}
      role="button"
      tabIndex={0}
      className={className}
      aria-label={label}
      aria-pressed={pressed}
      onClick={(e) => {
        e.stopPropagation()
        onPick()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          e.stopPropagation()
          onPick()
        }
      }}
      data-testid={testid}
      {...extra}
    >
      {children}
    </div>
  )
}

export function BriefDesk({ review = false, onCarry, onLeave }: { review?: boolean; onCarry: () => void; onLeave: () => void }) {
  const eng = useEngine()
  const engRef = useRef(eng)
  engRef.current = eng
  const desk = eng.gs.ch2.desk
  const deskRef = useRef(desk)
  deskRef.current = desk
  const setDesk = useCallback(
    (p: Partial<DeskProgress> | ((d: DeskProgress) => Partial<DeskProgress>)) =>
      eng.patch((g) => {
        const cur = g.ch2.desk
        const next = { ...cur, ...(typeof p === 'function' ? p(cur) : p) }
        next.beat = laterBeat(cur.beat, next.beat)
        deskRef.current = next
        return { ch2: { ...g.ch2, desk: next } as Ch2State }
      }),
    [eng],
  )
  const said = (k: DeskSaid) => deskRef.current.said.includes(k)
  const markSaid = (k: DeskSaid) => setDesk((d) => ({ said: d.said.includes(k) ? d.said : [...d.said, k] }))
  const beat = desk.beat
  const connected = beatIndex(beat) >= beatIndex('call')

  const stageRef = useRef<HTMLDivElement>(null)
  const [pick, setPickState] = useState<Pick>('')
  const pickRef = useRef<Pick>('')
  /** 桌上抄件：0＝還沒給、1＝安布拉一張、3＝三張；手上沒拿東西時攤在桌上 */
  const [notes, setNotes] = useState(() => (beatIndex(beat) >= beatIndex('notes') ? 3 : beatIndex(beat) >= beatIndex('note1') ? 1 : 0))
  const [gate, setGateState] = useState<Gate>(null)
  const gateRef = useRef<Gate>(null)
  const setGate = (g: Gate) => {
    gateRef.current = g
    setGateState(g)
  }
  /** 「房號 —」那條路：目的地那一欄在說到時亮起來 */
  const [destLit, setDestLit] = useState(desk.solved)

  // ---------------------------------------------------------------- 玩家的要求（不打斷正在說的那句；主線在句與句之間接手）
  const req = useRef({ connect: connected, price: false, funnel: false, paper: false, route: null as null | 'dest' | 'room', asks: [] as Ask[], carry: false })
  const wake = useRef<(() => void) | null>(null)
  const poke = () => {
    const w = wake.current
    wake.current = null
    w?.()
  }
  const nextReq = (ms?: number) =>
    new Promise<void>((res) => {
      wake.current = res
      if (ms) window.setTimeout(res, ms)
    })

  // ---------------------------------------------------------------- 物件
  const setPick = useCallback(
    (id: Pick) => {
      pickRef.current = id
      setPickState(id)
      if (id === 'price' || id === 'ship' || id === 'roche') setDesk((d) => (d.seen[id] ? {} : { seen: { ...d.seen, [id]: true } }))
    },
    [setDesk],
  )
  // 拿起東西細看時暫停自動播放（放回去再接著走）
  useEffect(() => {
    eng.holdAuto(!!pick)
  }, [pick, eng])
  useEffect(() => () => engRef.current.holdAuto(false), [])

  // ---------------------------------------------------------------- 翻頁（約半秒的連續遮罩；可中途改翻）
  const [page, setPage] = useState(review ? desk.page : 0)
  const pageRef = useRef(page)
  const [turnPair, setTurnPair] = useState<{ top: number; bottom: number; reverse: boolean; key: number } | null>(null)
  const anim = useRef(0)
  const fileRef = useRef<HTMLDivElement>(null)
  const closedRef = useRef<HTMLSpanElement>(null)
  const printRef = useRef<HTMLSpanElement>(null)
  const oldRef = useRef<HTMLSpanElement>(null)
  const curlRef = useRef<HTMLImageElement>(null)
  const clearFold = () => {
    cancelAnimationFrame(anim.current)
    anim.current = 0
    for (const el of [closedRef.current, printRef.current, oldRef.current]) if (el) el.style.clipPath = ''
  }
  const settle = useCallback(
    (n: number) => {
      clearFold()
      pageRef.current = n
      setPage(n)
      setTurnPair(null)
      setDesk((d) => ({ page: Math.max(d.page, n), seen: n === 5 ? { ...d.seen, p5: true } : d.seen }))
    },
    [setDesk],
  )
  const turn = useCallback(
    (n: number) => {
      const from = pageRef.current
      if (n === from && !turnPair) return
      if (pickRef.current !== 'file') setPick('file')
      clearFold()
      audio.paperFlip()
      if (REDUCED()) {
        settle(n)
        return
      }
      pageRef.current = n
      setPage(n)
      const reverse = n < from
      setTurnPair({ top: reverse ? n : from, bottom: reverse ? from : n, reverse, key: performance.now() })
    },
    [settle, setPick, turnPair],
  )
  useLayoutEffect(() => {
    if (!turnPair) return
    const face = turnPair.top === 0 ? closedRef.current : oldRef.current
    const print = printRef.current
    const curl = curlRef.current
    if (!face || !print || !curl) return
    const target = turnPair.reverse ? turnPair.top : turnPair.bottom
    const render = (v: number) => {
      const u = turnPair.reverse ? 1 - v : v
      const b = 1.83 * (1 - u)
      const x = b / 0.83
      face.style.clipPath = `polygon(0 0,${x * 100}% 0,0 ${b * 100}%)`
      print.style.clipPath = `polygon(${x * 100}% 0,230% 0,230% 210%,0 210%,0 ${b * 100}%)`
      const k = Math.min(1, Math.max(0.005, (1.676 - b) / 0.386), Math.max(0.005, b / 0.68))
      let dx: number
      let dy: number
      if (b >= 1.29) {
        dx = (1 - k) * 365
        dy = (1 - k) * 504
      } else {
        dx = ((b - 1.29 * k) * 405) / 1.66
        dy = (b - 1.29 * k) * 270
      }
      curl.style.transform = `translate(${dx}px,${dy}px) scale(${k}) ${CURL_MATRIX}`
      curl.style.opacity = String(Math.min(1, u * 13, (1 - u) * 4))
    }
    render(0)
    let start: number | undefined
    const frame = (t: number) => {
      if (start === undefined) start = t
      const p = Math.min(1, (t - start) / 495)
      render(p * p * (3 - 2 * p))
      if (p < 1) anim.current = requestAnimationFrame(frame)
      else settle(target)
    }
    anim.current = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(anim.current)
  }, [turnPair, settle])
  const turning = !!turnPair
  const coverShown = turning ? turnPair.top === 0 : page === 0
  const sheetShown = turning || page !== 0
  const printPage = turning ? turnPair.bottom : page

  // ---------------------------------------------------------------- 手（Web Animations，照試閱的節奏）
  const chiefRef = useRef<HTMLImageElement>(null)
  const miloRef = useRef<HTMLImageElement>(null)
  const priceRef = useRef<HTMLDivElement>(null)
  const noteRefs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)]
  const motions = useRef<Animation[]>([])
  const stopMotions = () => {
    motions.current.forEach((a) => a.cancel())
    motions.current = []
  }
  const move = (el: Element | null, frames: Keyframe[], ms: number) => {
    if (!el) return
    motions.current.push(el.animate(frames, { duration: ms, fill: 'backwards' }))
  }
  const pushFolder = () => {
    stopMotions()
    if (REDUCED()) return
    const timing = [
      { offset: 0, translate: '-9px -112px', easing: SLIDE },
      { offset: 0.42, translate: '0px 0px' },
      { offset: 1, translate: '0px 0px' },
    ]
    for (const el of [fileRef.current, priceRef.current]) move(el, timing.map((f) => ({ ...f, translate: f.offset ? '0px 34px' : '-9px -78px' })), 1640)
    move(
      chiefRef.current,
      [...timing.slice(0, 2), { offset: 0.65, translate: '0px 0px', easing: 'cubic-bezier(.4,.08,.6,.94)' }, { offset: 1, translate: '-36px -207px' }].map((k) => ({ ...k, visibility: 'visible' })),
      1640,
    )
  }
  const slideMilo = () =>
    move(
      miloRef.current,
      [
        { offset: 0, transform: 'translate(505px,-27px)', easing: SLIDE },
        { offset: 0.38, transform: 'translate(0px,0px)' },
        { offset: 0.5, transform: 'translate(0px,0px)', easing: 'cubic-bezier(.35,.04,.5,.92)' },
        { offset: 0.8, transform: 'translate(380px,-44px)' },
        { offset: 1, transform: 'translate(380px,-44px)' },
      ].map((k) => ({ ...k, visibility: 'visible' })),
      1680,
    )
  const giveNote = () => {
    stopMotions()
    if (REDUCED()) return
    const press = 'translate(735px,225px) scale(.78) rotate(-4deg)'
    move(
      noteRefs[0].current,
      [
        { offset: 0, transform: 'translate(1240px,198px) scale(.78) rotate(-4deg)', easing: SLIDE },
        { offset: 0.38, transform: press },
        { offset: 0.66, transform: press, easing: SLIDE },
        { offset: 1, transform: NOTE_ALONE },
      ],
      1680,
    )
    slideMilo()
  }
  const giveTwo = () => {
    stopMotions()
    if (REDUCED()) return
    ;[1, 2].forEach((i) => {
      const press = `translate(${735 + (i - 1) * 40}px,${225 + (i - 1) * 14}px) scale(.74) rotate(${i === 1 ? -2 : 3}deg)`
      move(
        noteRefs[i].current,
        [
          { offset: 0, transform: `translate(1240px,${198 + i * 10}px) scale(.74) rotate(-4deg)`, easing: SLIDE },
          { offset: 0.38, transform: press },
          { offset: 0.66, transform: press, easing: SLIDE },
          { offset: 1, transform: NOTE_AT[i] },
        ],
        1680 + (i - 1) * 140,
      )
    })
    slideMilo()
  }
  useEffect(() => () => stopMotions(), [])

  // ---------------------------------------------------------------- 主線
  useEffect(() => {
    if (review) return
    const s = new Seq(engRef.current)
    const r = req.current
    const talk = async (k: DeskSaid, ...ids: string[]) => {
      if (said(k)) return
      await s.say(...ids)
      markSaid(k)
    }
    /** 句與句之間：玩家先前要的東西（拉出價目表、點假煙囪、讀抄件的小欄位） */
    const pump = async () => {
      if (r.price && !said('price')) await talk('price', ...DESK_LINES.price)
      if (r.funnel && !said('funnel') && req.current.connect) await talk('funnel', DESK_LINES.funnel)
      while (r.asks.length && !deskRef.current.solved) {
        const f = r.asks.shift()!
        await s.say(DESK_LINES.field[f])
      }
    }
    /** 沒拉出價目表就往下走：賴納推近，連同第五頁一起攤開 */
    const pushPrice = async () => {
      if (said('price')) return
      if (!deskRef.current.seen.p5) settle(5)
      if (pickRef.current !== 'price') setPick('price')
      await s.wait(REDUCED() ? 120 : 420)
      await s.say(DESK_LINES.pricePush)
      await talk('price', ...DESK_LINES.price)
    }
    const idle = async (g: Gate, ms?: number) => {
      setGate(g)
      try {
        await s.until(nextReq(ms))
      } finally {
        setGate(null)
      }
    }
    const flow = async () => {
      let b = deskRef.current.beat
      if (b === 'enter') {
        setDesk({ beat: 'open' })
        b = 'open'
      }
      if (b === 'open') {
        pushFolder()
        await s.wait(REDUCED() ? 200 : 900)
        if (!said('opening')) {
          for (const id of DESK_LINES.opening) {
            if (r.connect) break
            await pump()
            if (r.connect) break
            await s.say(id)
          }
          markSaid('opening')
        }
        while (!r.connect) {
          await pump()
          if (r.connect) break
          if (!said('offer')) {
            await talk('offer', DESK_LINES.offer)
            continue
          }
          await idle('connect')
        }
        b = 'call'
      }
      if (b === 'call') {
        r.connect = true
        setDesk({ beat: 'call' })
        if (!said('greet')) {
          audio.uiTick()
          await s.wait(420)
        }
        await talk('greet', DESK_LINES.greet)
        await pump()
        // 依她手上的東西換話題：拿著羅許的相片就先說他；拿著船照或價目表就直接問星期天
        const held = pickRef.current
        const fresh = !said('ship') && !said('roche')
        const fast = fresh && (held === 'ship' || held === 'price')
        if (!fast) {
          if (fresh && held === 'roche') {
            await talk('roche', DESK_LINES.askRoche, DESK_LINES.roche)
            await pump()
            await talk('ship', DESK_LINES.owner)
          } else {
            await talk('ship', ...DESK_LINES.ship)
            await pump()
            if (!said('roche')) {
              await s.wait(REDUCED() ? 100 : 450)
              await talk('roche', DESK_LINES.askRoche, DESK_LINES.roche)
            }
          }
          await pump()
          if (!said('paper')) {
            // 她正拿著羅許的相片：給一點時間點那份報紙；沒點就照常往下說
            if (!r.paper && pickRef.current === 'roche') await idle('paper', 2600)
            if (r.paper) await talk('paper', ...DESK_LINES.paperTouch)
            else await talk('paper', DESK_LINES.paperPlain)
          }
          await pump()
          if (!said('steam')) {
            audio.steamHiss()
            await talk('steam', ...DESK_LINES.steam)
          }
        }
        await pump()
        await pushPrice()
        if (!said('sunday')) {
          // 快走（拿著船照或價目表接通）：問星期天之前，先由處長問出船東（B009、B009a），後面就不必再補 B010a
          if (!said('ship')) {
            await talk('ship', ...DESK_LINES.ship)
            await pump()
          }
          await s.say(DESK_LINES.sunday[0])
          // 還缺的前情補一次：他替羅許送了十一年報（B015a），再接 B017
          if (!said('roche')) await talk('roche', DESK_LINES.background)
          await talk('sunday', ...DESK_LINES.sunday.slice(1))
        }
        await pump()
        if (!said('handoff')) {
          setPick('')
          setNotes(1)
          giveNote()
          await s.say(DESK_LINES.handoff)
          setDesk({ beat: 'note1' })
          if (!r.route) await s.say(DESK_LINES.wait)
          markSaid('handoff')
        }
        b = 'note1'
      }
      if (b === 'note1') {
        setDesk({ beat: 'note1' })
        setNotes((n) => Math.max(n, 1))
        while (!r.route && !deskRef.current.solved) {
          await pump()
          if (r.route) break
          await idle('note')
        }
        if (!deskRef.current.solved) {
          if (pickRef.current) setPick('')
          if (r.route === 'room') {
            await s.say(DESK_LINES.room[0], DESK_LINES.room[1])
            setDestLit(true)
            audio.uiTick()
            await s.wait(REDUCED() ? 100 : 420)
            await s.say(DESK_LINES.room[2])
          } else {
            setDestLit(true)
            await s.say(...DESK_LINES.dest)
          }
          setDesk({ solved: true })
        }
        setDestLit(true)
        await talk('twoMore', ...DESK_LINES.twoMore)
        b = 'notes'
      }
      if (b === 'notes') {
        setDesk({ beat: 'notes' })
        if (pickRef.current) setPick('')
        setNotes(3)
        if (!said('others')) {
          giveTwo()
          await s.wait(REDUCED() ? 150 : 900)
        }
        await talk('others', ...DESK_LINES.others)
        await talk('carry', DESK_LINES.carry)
        while (!r.carry) {
          await pump()
          if (r.carry) break
          await idle('carry')
        }
        audio.uiTick()
        setDesk({ beat: 'wall' })
        onCarry()
      }
    }
    flow().catch((e) => {
      if (e !== ABORT) console.warn('[ch2 desk]', e)
    })
    return () => s.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review])

  // ---------------------------------------------------------------- 玩家動作
  const busy = () => {
    const e = engRef.current
    return !!(e.line && (e.speaking || e.awaiting)) || !!e.choice
  }
  const connect = () => {
    if (review || req.current.connect) return
    req.current.connect = true
    poke()
  }
  const heardAsk = useRef(new Set<Ask>())
  const checkField = (f: NoteField) => {
    if (review || beatIndex(deskRef.current.beat) > beatIndex('note1') || deskRef.current.solved) return
    setDesk((d) => (d.fields.includes(f) ? {} : { fields: [...d.fields, f] }))
    const r = req.current
    if (f === 'dest' || f === 'room') {
      if (r.route) return
      r.route = f
      stopMotions()
      poke()
      return
    }
    // 日期、時間、接客：短回應，不推主線；同一欄只回一次
    if (!heardAsk.current.has(f)) {
      heardAsk.current.add(f)
      r.asks.push(f)
      if (!busy()) poke()
    }
  }
  const onProp = (id: Pick) => {
    stopMotions()
    if (pickRef.current === id) {
      if (id === 'file') turn(Math.min(5, pageRef.current + 1))
      return
    }
    setPick(id)
    if (id === 'price' && !review && !said('price')) {
      req.current.price = true
      if (!busy()) poke()
    }
  }
  const putBack = () => {
    if (pickRef.current) setPick('')
  }
  const onFunnel = () => {
    if (review || !req.current.connect || said('funnel') || req.current.funnel) return
    req.current.funnel = true
    if (!busy()) poke()
  }
  const onPaper = () => {
    if (review || !req.current.connect || said('paper') || req.current.paper) return
    req.current.paper = true
    if (gateRef.current === 'paper') poke()
  }
  const showNotes = () => {
    setPick('')
    // 焦點只放在抄件上（Tab 才走到各欄）：連按空白鍵不會替玩家答出目的地
    window.setTimeout(() => noteRefs[0].current?.focus({ preventScroll: true }), 30)
  }
  const carry = () => {
    if (gateRef.current !== 'carry' || req.current.carry) return
    req.current.carry = true
    poke()
  }

  // Esc 放回；Space 在停住時做這一步最自然的事（接通／翻出抄件／帶到牆前），從不替玩家回答；方向鍵翻頁
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      if (engRef.current.logOpen || engRef.current.noteOpen) return
      if (e.key === 'Escape') {
        if (pickRef.current) setPick('')
        else if (review) onLeave()
        return
      }
      const en = engRef.current
      if ((e.key === ' ' || e.code === 'Space') && !e.repeat && !en.speaking && !en.awaiting && !en.choice && el?.tagName !== 'BUTTON' && el?.getAttribute('role') !== 'button') {
        const g = gateRef.current
        if (g === 'connect') {
          e.preventDefault()
          connect()
        } else if (g === 'note') {
          e.preventDefault()
          showNotes()
        } else if (g === 'carry') {
          e.preventDefault()
          carry()
        }
      }
      // 鍵盤讀抄件：上下鍵在各欄之間移動，Enter 讀那一欄（Tab 留給提奧多的便條）
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !pickRef.current && noteRefs[0].current && !noteRefs[0].current.hidden) {
        const fields = [...noteRefs[0].current.querySelectorAll<HTMLButtonElement>('button[data-field]')]
        if (fields.length) {
          e.preventDefault()
          const i = fields.indexOf(document.activeElement as HTMLButtonElement)
          const n = i < 0 ? (e.key === 'ArrowDown' ? 0 : fields.length - 1) : (i + (e.key === 'ArrowDown' ? 1 : -1) + fields.length) % fields.length
          fields[n].focus({ preventScroll: true })
        }
      }
      if (e.key === 'ArrowRight' && pickRef.current === 'file') turn(Math.min(5, pageRef.current + 1))
      if (e.key === 'ArrowLeft' && pickRef.current === 'file') turn(Math.max(0, pageRef.current - 1))
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review, onLeave, turn, setPick])

  // 滾輪翻頁（可有可無：拿著簡報時才有用，半秒內只翻一頁）
  const wheelAt = useRef(0)
  const onWheel = (e: React.WheelEvent) => {
    if (pickRef.current !== 'file' || Math.abs(e.deltaY) < 8) return
    const now = performance.now()
    if (now - wheelAt.current < 450) return
    wheelAt.current = now
    turn(e.deltaY > 0 ? Math.min(5, pageRef.current + 1) : Math.max(0, pageRef.current - 1))
  }

  const blurThen = (fn: () => void) => (e: React.MouseEvent) => {
    ;(e.currentTarget as HTMLElement).blur()
    e.stopPropagation()
    fn()
  }
  const lit = (f: NoteField) => (f === 'dest' ? destLit || desk.solved : false)
  const notesShown = notes > 0 && pick === ''
  const verb: Verb | null = review
    ? null
    : gate === 'connect'
      ? { text: '接通', x: 958, y: 214, onClick: connect, testid: 'verb-connect' }
      : gate === 'note' && notesShown
        ? { text: '看看他這次怎麼安排的', x: 530, y: 528, testid: 'verb-note' }
        : gate === 'note'
          ? { text: '看看他這次怎麼安排的', x: 1040, y: 520, onClick: showNotes, testid: 'verb-note' }
          : gate === 'carry'
            ? { text: '帶到牆前', x: 584, y: 512, onClick: carry, testid: 'verb-carry' }
            : null
  const noteStyle = (i: number) => ({ transform: notes === 1 ? NOTE_ALONE : NOTE_AT[i] })
  const filePicked = pick === 'file'

  return (
    <DeskStage
      bg={DESK_ART.desk}
      pick={pick}
      verb={verb}
      exit={review ? { text: '回到房間', onClick: onLeave } : null}
      stageRef={stageRef}
      testid="brief-desk"
    >
      <img className="ch2d-bg" src={src(DESK_ART.desk)} alt="2304 室簡報桌" draggable={false} />
      <div
        className="ch2d-actors"
        onClick={(e) => {
          if (e.target !== e.currentTarget) return
          // 點空處：手上有東西就放回（不推字幕）；手上沒東西才等於點字幕
          if (pickRef.current) putBack()
          else if (engRef.current.awaiting) engRef.current.skipLine()
        }}
        onWheel={onWheel}
        data-testid="desk-backdrop"
      >
        <button
          className={`d-phone ${gate === 'connect' ? 'hot' : ''}`}
          aria-label={connected ? '擴音中・奧斯卡' : '擴音電話：接通奧斯卡'}
          aria-pressed={connected}
          title={connected ? '奧斯卡・擴音中' : '接通奧斯卡'}
          onClick={blurThen(connect)}
          data-testid="desk-phone"
        >
          <img src={src(DESK_ART.phone)} alt="" draggable={false} />
          <i />
        </button>
        {[0, 1, 2].map((i) =>
          i < notes ? (
            <section
              key={i}
              ref={noteRefs[i]}
              tabIndex={-1}
              className={`d-note ${notes === 3 && gate === 'carry' ? 'stack' : ''}`}
              hidden={!notesShown}
              style={noteStyle(i)}
              onClick={(e) => {
                e.stopPropagation()
                if (notes === 3) carry()
              }}
              data-testid={`desk-note-${i}`}
            >
              <img src={src(DESK_ART.note)} alt="" draggable={false} />
              <SlipInk
                i={i}
                lit={(['dest'] as NoteField[]).filter((f) => notes > 1 || lit(f))}
                field={
                  i === 0 && notes === 1
                    ? (f, content, cls) => (
                        <button
                          key={f}
                          className={`${cls} ${lit(f) ? 'checked' : ''} ${f === 'room' && desk.fields.includes('room') ? 'read' : ''}`}
                          data-field={f}
                          onClick={blurThen(() => checkField(f))}
                          data-testid={`note-${f}`}
                        >
                          {content}
                        </button>
                      )
                    : undefined
                }
              />
              <i className="stamp">Milo</i>
            </section>
          ) : null,
        )}
        <Prop
          className={`prop d-file ${turning ? 'half' : ''}`}
          label={page ? `紅隼簡報第${page}頁` : '紅隼簡報封面'}
          pressed={filePicked}
          onPick={() => onProp('file')}
          propRef={fileRef}
          testid="desk-file"
          extra={{ 'data-page': page }}
        >
          <img src={src(DESK_ART.sheet)} alt="" hidden={!sheetShown} draggable={false} />
          <span ref={closedRef} className="d-closed" hidden={!coverShown}>
            <img src={src(DESK_ART.cover)} alt="" draggable={false} />
            <DeckCoverInk />
          </span>
          <span ref={printRef} className="d-print">
            <DeckInk n={printPage} />
          </span>
          <span ref={oldRef} className="d-old">
            {turning && turnPair.top ? <DeckInk n={turnPair.top} /> : null}
          </span>
          <img ref={curlRef} className="d-folded" src={src(DESK_ART.curl)} alt="" draggable={false} />
          {filePicked && (
            <>
              {page > 0 && (
                <button className="d-edge" aria-label="往回翻一頁" onClick={blurThen(() => turn(Math.max(0, pageRef.current - 1)))} data-testid="file-edge" />
              )}
              {page < 5 && (
                <button className="d-corner" aria-label="翻下一頁" onClick={blurThen(() => turn(Math.min(5, pageRef.current + 1)))} data-testid="file-corner" />
              )}
              {page !== 5 && (
                <button className="d-tab" aria-label="翻到第五頁" onClick={blurThen(() => turn(5))} data-testid="file-tab">
                  5
                </button>
              )}
            </>
          )}
        </Prop>
        {/* 價目表壓在簡報底下，只露出一條邊：這條邊單獨可點（簡報的方框不會把它蓋掉） */}
        {pick === '' && <button className="d-price-peek" aria-label="抽出簡報底下的價目表" onClick={blurThen(() => onProp('price'))} data-testid="desk-price-peek" />}
        <Prop className={`prop d-price ${filePicked && !desk.seen.price ? 'peek' : ''}`} label="價目表" pressed={pick === 'price'} onPick={() => onProp('price')} propRef={priceRef} testid="desk-price">
          <img src={src(DESK_ART.price)} alt="" draggable={false} />
          <article>
            <span className="brand">KESTREL</span>
            <strong>價目表</strong>
            <span className="row">
              項目<i>金額</i>
            </span>
            <span className="row">
              完整授權<i>　　　</i>
            </span>
            <span className="fine">
              完整授權僅售一份。
              <br />
              本週日於私人場合說明。
            </span>
          </article>
        </Prop>
        <Prop className="prop pic d-ship" label="子午線號的相片" pressed={pick === 'ship'} onPick={() => onProp('ship')} testid="desk-ship">
          <img src={src(DESK_ART.ship)} alt="" draggable={false} />
          <span>
            子午線號　九號碼頭<i>The Meridian</i>
          </span>
          {pick === 'ship' && connected && !desk.said.includes('funnel') && (
            <button className="spot" style={{ left: 254, top: 74, width: 36, height: 60 }} aria-label="第三支煙囪" onClick={blurThen(onFunnel)} data-testid="ship-funnel" />
          )}
        </Prop>
        <Prop className="prop pic d-roche" label="羅許的相片" pressed={pick === 'roche'} onPick={() => onProp('roche')} testid="desk-roche">
          <img src={src(DESK_ART.roche)} alt="" draggable={false} />
          <span>
            安布拉大飯店<i>Casimir Roche</i>
          </span>
          {pick === 'roche' && connected && !desk.said.includes('paper') && (
            <button className={`spot ${gate === 'paper' ? 'hot' : ''}`} style={{ left: 205, top: 72, width: 36, height: 34 }} aria-label="他手上的報紙" onClick={blurThen(onPaper)} data-testid="roche-paper" />
          )}
        </Prop>
        <img ref={chiefRef} className="hand h-chief" src={src(DESK_ART.chief)} alt="" draggable={false} />
        <img className="hand h-ada" src={src(DESK_ART.ada)} alt="" draggable={false} />
        <img className="hand h-ada h-thumb" src={src(DESK_ART.ada)} alt="" draggable={false} />
        <img ref={miloRef} className="hand h-milo" src={src(DESK_ART.milo)} alt="" draggable={false} />
      </div>
      <div className="ch2d-shade" />
    </DeskStage>
  )
}

export type { DeskBeat }
