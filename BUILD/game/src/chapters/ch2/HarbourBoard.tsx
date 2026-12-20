// CH2 第一段・情報牆（Batch 3.0-E 返工；3.0-D 的 A92 港區城市圖近景＋A93 相紙、圖釘、便箋與彩鉛線）。
// 三張抄件一次釘上 → 把接送單和泊位連起來（點船照、照片題字、「九號碼頭」或長堤任何一處都算，三條線一起畫上）
// → 主動問奧斯卡才換話題（點船照也能直接問星期天）→ 船長晚宴寫上便箋 → 價目表放到旁邊：邀請卡、藍廳、九點十分登船
// → 3.1 已整合：B040 之後不掛斷，在牆邊直接接 K001（k31AtWall），回來才寫 desk.done。
// 牆上的東西（釘好、連好、問過什麼、聽完什麼）存在 gs.ch2.desk；之後安布拉飯店改口時可以回到同一張單子（keep）。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { ABORT, Seq, useEngine } from '../../engine'
import type { Ch2State } from '../../engine'
import { ASK_LABEL, ASK_PROMPT, BOARD, DESK_LINES, NOTES, mapRegion, pencilFrom } from './desk'
import type { DeskProgress, DeskSaid, WallAsk } from './desk'
import { DESK_ART, DeskStage, src, toStage } from './DeskStage'
import type { Verb } from './DeskStage'
import { SlipInk } from './PickupSlip'
import { K31Page5, k31AtWall } from './k31flow'

/** 3.1 已接上：B040 之後直接進 K001（不播 B041、不掛斷）。3.0 單獨跑時改回 false。 */
const K31_HANDOFF = true

type Gate = null | 'pin' | 'link' | 'ask' | 'price'
const REDUCED = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
type Place = 'airport' | 'town' | 'pier'


/** 牆上的地名：程式排印，壓在 A92 上（地圖本身沒有任何字）；可點、可用 Tab 走到，按鈕四周留白 */
const LABELS: { id: Place; text: string; x: number; y: number }[] = [
  { id: 'airport', text: '國際機場', x: 150, y: 288 },
  { id: 'town', text: '舊城', x: 468, y: 318 },
  { id: 'pier', text: '九號碼頭', x: 888, y: 398 },
]
const PAD = { x: 18, y: 14 }

function WallNote({ i, style, testid }: { i: number; style?: React.CSSProperties; testid?: string }) {
  return (
    <div className="w-note" style={style} data-testid={testid}>
      <img src={src(DESK_ART.note)} alt="" draggable={false} />
      <SlipInk i={i} lit={['dest']} />
    </div>
  )
}

const noop = () => undefined

const Pin = ({ style }: { style?: React.CSSProperties }) => <img className="w-pin" src={src(DESK_ART.pin)} alt="" draggable={false} style={style} />

export function HarbourBoard({ review = false, onLeave = noop, keep }: { review?: boolean; onLeave?: () => void; keep?: () => void }) {
  const eng = useEngine()
  const engRef = useRef(eng)
  engRef.current = eng
  const desk = eng.gs.ch2.desk
  const deskRef = useRef(desk)
  deskRef.current = desk
  const setDesk = useCallback(
    (p: Partial<DeskProgress> | ((d: DeskProgress) => Partial<DeskProgress>)) =>
      eng.patch((g) => {
        const next = { ...g.ch2.desk, ...(typeof p === 'function' ? p(g.ch2.desk) : p) }
        deskRef.current = next
        return { ch2: { ...g.ch2, desk: next } as Ch2State }
      }),
    [eng],
  )
  const said = (k: DeskSaid) => deskRef.current.said.includes(k)
  const markSaid = (k: DeskSaid) => setDesk((d) => ({ said: d.said.includes(k) ? d.said : [...d.said, k] }))
  /** keep：3.1 收尾回到牆前，只看完成畫面、拿安布拉那張原單 */
  const still = review || !!keep
  const stageRef = useRef<HTMLDivElement>(null)
  const [gate, setGateState] = useState<Gate>(null)
  const gateRef = useRef<Gate>(null)
  const setGate = (g: Gate) => {
    gateRef.current = g
    setGateState(g)
  }
  const done = desk.beat === 'done'
  /** 晚宴便箋：聽完 B036 才寫上；價目表在 B039 時放到旁邊 */
  const [strip, setStrip] = useState(desk.said.includes('supper') || still)
  const [price, setPrice] = useState(desk.said.includes('invite') || still)
  /** 放大回看的抄件 */
  const [zoom, setZoom] = useState<number | null>(null)
  /** 價目表拿近讀（E.1：B036 之後要她親手拿近，讀清「本週日於私人場合說明」才接 B039） */
  const [priceZoom, setPriceZoom] = useState(false)
  /** 停太久：價目表輕輕亮起 */
  const [priceHot, setPriceHot] = useState(false)
  const priceWaiting = price && !still && !desk.priceRead
  useEffect(() => {
    if (!priceWaiting) {
      setPriceHot(false)
      return
    }
    const t = window.setTimeout(() => setPriceHot(true), 7000)
    return () => window.clearTimeout(t)
  }, [priceWaiting])

  // ---------------------------------------------------------------- 玩家的要求（不砍正在說的那句）
  const req = useRef({ wrong: [] as Place[], hint: false })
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
  const wrongSaid = useRef(new Set<Place>())

  // ---------------------------------------------------------------- 主線
  useEffect(() => {
    if (still) return
    const s = new Seq(engRef.current)
    const r = req.current
    let hinted = false
    const talk = async (k: DeskSaid, ...ids: string[]) => {
      if (said(k)) return
      await s.say(...ids)
      markSaid(k)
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
      if (deskRef.current.beat === 'done') return
      await s.wait(500)
      while (!deskRef.current.pinned) await idle('pin')
      if (!deskRef.current.linked) {
        const t0 = performance.now()
        while (!deskRef.current.linked) {
          // 點錯地方：說一句，不擋下一下點對
          while (r.wrong.length && !deskRef.current.linked) {
            const w = r.wrong.shift()!
            await s.say(w === 'airport' ? DESK_LINES.wrongAirport : DESK_LINES.wrongTown)
          }
          if (deskRef.current.linked) break
          // 細看抄件或停太久：米洛提一句泊位寫在船照底下（只說一次）
          if (!hinted && (r.hint || performance.now() - t0 > 16000)) {
            hinted = true
            await s.say(DESK_LINES.mapHint)
            continue
          }
          await idle('link', hinted ? undefined : 4000)
        }
        await s.wait(700)
      }
      await talk('linkTalk', ...DESK_LINES.wallLinked)
      // 主動提問才換話題；問過的不再出現。晚宴選了就記 asked（讀檔重播 B036，聽完才記 said）；
      // 車錢與誰知道答完才記，回答中重整，這題還在
      const recordAsk = (a: WallAsk) => setDesk((d) => ({ asked: d.asked.includes(a) ? d.asked : [...d.asked, a] }))
      const askSide = async (ids: WallAsk[]) => {
        const asked = deskRef.current.asked
        const opts = ids.filter((id) => !asked.includes(id)).map((id) => ({ id, label: ASK_LABEL[id] }))
        if (!opts.length) return null
        setGate('ask')
        try {
          return (await s.ask(opts, ASK_PROMPT)) as WallAsk | 'price'
        } finally {
          setGate(null)
        }
      }
      while (!said('supper')) {
        let a: WallAsk
        if (deskRef.current.asked.includes('supper')) a = 'supper'
        else {
          a = (await askSide(['supper', 'payer', 'know'])) as WallAsk
          if (a === 'supper') recordAsk(a)
        }
        await s.say(DESK_LINES.ask[a])
        if (a === 'supper') markSaid('supper')
        else recordAsk(a)
      }
      // B036 之後：晚宴便箋釘上；價目表釘到旁邊
      if (!said('invite')) {
        if (!deskRef.current.priceRead) {
          audio.plaqueSnap()
          setStrip(true)
          await s.wait(900)
          audio.uiTick()
          setPrice(true)
          // 等她親手拿近讀；沒問的旁問還能問，不強迫問完
          while (!deskRef.current.priceRead) {
            const a = await askSide(['payer', 'know'])
            if (a === null) await idle('price')
            else if (a !== 'price') {
              await s.say(DESK_LINES.ask[a])
              recordAsk(a)
            }
          }
          await s.wait(REDUCED() ? 60 : 420)
        }
        setStrip(true)
        setPrice(true)
        // B039 她照著念那一行，拿近的價目表還在眼前；念完放回牆上（讀檔回來沒拿近也照念）
        await s.say(DESK_LINES.invite[0])
        setPriceZoom(false)
        await talk('invite', ...DESK_LINES.invite.slice(1))
      }
      setStrip(true)
      setPrice(true)
      if (K31_HANDOFF) {
        // 3.1：不掛斷，處長在牆邊接著問（K001「等一下，你會賭錢喔？」起）；存檔與讀檔接續都在 gs.ch2.k31
        await k31AtWall(s, engRef.current)
      } else {
        await talk('leave', DESK_LINES.leave)
        audio.phoneHangup()
      }
      setDesk({ beat: 'done' })
    }
    flow().catch((e) => {
      if (e !== ABORT) console.warn('[ch2 wall]', e)
    })
    return () => s.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still])

  // ---------------------------------------------------------------- 玩家動作
  const pinAll = () => {
    if (still || deskRef.current.pinned) return
    audio.pinPush()
    setDesk({ pinned: true })
    poke()
  }
  /** 船照、題字、「九號碼頭」、長堤：都連到同一艘船，三條線一起畫上 */
  const link = () => {
    if (still || !deskRef.current.pinned || deskRef.current.linked) return
    audio.pinPush()
    setDesk({ linked: true })
    poke()
  }
  const wrong = (p: Place) => {
    if (still || !deskRef.current.pinned || deskRef.current.linked || wrongSaid.current.has(p)) return
    wrongSaid.current.add(p)
    req.current.wrong.push(p)
    poke()
  }
  /** 點船照：還沒連就是連線；在問問題時等於直接問「船上星期天有什麼活動？」 */
  const onShip = () => {
    const d = deskRef.current
    if (!d.linked) {
      link()
      return
    }
    const c = engRef.current.choice
    if (c && gateRef.current === 'ask' && c.options.some((o) => o.id === 'supper')) c.resolve('supper')
  }
  const onPlace = (p: Place) => (p === 'pier' ? link() : wrong(p))
  /** 點價目表：拿近讀。等著她讀時，順便收起還開著的旁問 */
  const openPrice = () => {
    setPriceZoom(true)
    if (still || deskRef.current.priceRead || !deskRef.current.said.includes('supper')) return
    setDesk({ priceRead: true })
    const c = engRef.current.choice
    if (c && gateRef.current === 'ask') c.resolve('price')
    else poke()
  }
  const onMap = (e: React.MouseEvent) => {
    if (still || !deskRef.current.pinned || deskRef.current.linked) return
    const r = mapRegion(toStage(stageRef.current, e.clientX, e.clientY))
    if (r === 'jetty' || r === 'ship') link()
    else if (r === 'airport' || r === 'town') wrong(r)
  }
  const openNote = (i: number) => {
    setZoom(i)
    if (!still && gateRef.current === 'link') req.current.hint = true
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const en = engRef.current
      if (en.logOpen || en.noteOpen) return
      if (e.key === 'Escape') {
        if (priceZoom) setPriceZoom(false)
        else if (zoom !== null) setZoom(null)
        else if (!keep && (review || deskRef.current.beat === 'done')) onLeave()
        return
      }
      // 鍵盤連線：方向鍵在可點的地名與船照之間移動，Enter 選定（不必拖曳）
      if (e.key.startsWith('Arrow') && stageRef.current) {
        // 有選項時方向鍵走選項（字幕與選項在舞台外的 DeskHud）；否則走地名與船照
        const live = en.choice
          ? [
              ...document.querySelectorAll<HTMLButtonElement>('[data-testid=desk-choice] [data-choice]:not(:disabled)'),
              ...stageRef.current.querySelectorAll<HTMLButtonElement>('.w-price.live'),
            ]
          : [...stageRef.current.querySelectorAll<HTMLButtonElement>('.w-label.live, .w-photo.live, .w-price.live')]
        if (live.length) {
          e.preventDefault()
          const i = live.indexOf(document.activeElement as HTMLButtonElement)
          const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown'
          live[i < 0 ? (fwd ? 0 : live.length - 1) : (i + (fwd ? 1 : -1) + live.length) % live.length].focus({ preventScroll: true })
          return
        }
      }
      if ((e.key === ' ' || e.code === 'Space') && !e.repeat && !en.speaking && !en.awaiting && !en.choice) {
        const el = e.target as HTMLElement | null
        if (el?.tagName === 'BUTTON') return
        if (priceZoom) {
          e.preventDefault()
          setPriceZoom(false)
        } else if (zoom !== null) {
          e.preventDefault()
          setZoom(null)
        } else if (gateRef.current === 'price') {
          e.preventDefault()
          openPrice()
        } else if (gateRef.current === 'pin') {
          e.preventDefault()
          pinAll()
        }
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review, onLeave, zoom, keep, priceZoom])

  const blurThen = (fn: () => void) => (e: React.MouseEvent) => {
    ;(e.currentTarget as HTMLElement).blur()
    e.stopPropagation()
    fn()
  }
  const pinned = desk.pinned || still
  const linked = desk.linked || still
  const linking = !still && pinned && !linked
  const shipLive = linking || gate === 'ask'
  const verb: Verb | null = keep
    ? { text: '安布拉那張原單', x: BOARD.notes[0].x + 4, y: BOARD.notes[0].y - 44, onClick: keep, testid: 'verb-keep' }
    : still
      ? null
      : gate === 'pin'
        ? { text: '釘上', x: 262, y: 452, onClick: pinAll, testid: 'verb-pin' }
        : gate === 'link'
          ? { text: '把接送單和泊位連起來', x: 100, y: 336, testid: 'verb-link' }
          : priceWaiting && !priceZoom && (gate === 'price' || gate === 'ask')
            ? { text: '把價目表拿近看', x: 966, y: 404, onClick: openPrice, testid: 'verb-price' }
            : null

  return (
    <DeskStage
      bg={DESK_ART.board}
      verb={verb}
      exit={keep ? null : review ? { text: '離開情報牆', onClick: onLeave } : done ? { text: '回到房間', onClick: onLeave } : null}
      stageRef={stageRef}
      testid="harbour-board"
    >
      <img className="ch2d-bg" src={src(DESK_ART.board)} alt="2304 室情報牆：港區城市圖" draggable={false} />
      <div className={`w-map ${linking ? 'linking' : ''}`} onClick={onMap} data-testid="wall-map" />
      {LABELS.map((l) => (
        <button
          key={l.id}
          className={`w-label ${linking ? 'live' : ''}`}
          style={{ left: l.x - PAD.x, top: l.y - PAD.y, padding: `${PAD.y}px ${PAD.x}px` }}
          tabIndex={linking ? 0 : -1}
          onClick={blurThen(() => onPlace(l.id))}
          data-testid={`label-${l.id}`}
        >
          {l.text}
        </button>
      ))}
      {/* 船照：米洛先釘上的 A18，貼在 A93 相紙上，背註由程式寫；整張（含題字）可點 */}
      <button
        className={`w-photo ${shipLive ? 'live' : ''}`}
        style={{ left: BOARD.ship.x, top: BOARD.ship.y, width: BOARD.ship.w, height: BOARD.ship.h, transform: 'rotate(2.5deg)' }}
        tabIndex={shipLive ? 0 : -1}
        aria-label={linking ? '子午線號・九號碼頭（連到這裡）' : '子午線號：問星期天船上的活動'}
        onClick={blurThen(onShip)}
        data-testid="wall-ship"
      >
        <img className="paper" src={src(DESK_ART.photo)} alt="" draggable={false} />
        <img className="shot" src={src(DESK_ART.ship)} alt="子午線號・九號碼頭" draggable={false} />
        <span data-testid="wall-ship-caption">
          子午線號　九號碼頭<i>The Meridian</i>
        </span>
        <Pin />
      </button>
      {/* 抄件到碼頭的彩鉛線（三條一起） */}
      {linked &&
        [0, 1, 2].map((i) => {
          const l = pencilFrom(i)
          return (
            <motion.img
              key={i}
              className="w-line"
              src={src(DESK_ART.pencil)}
              alt=""
              draggable={false}
              style={{ left: l.x, top: l.y, width: l.len, rotate: l.deg, originX: 0 }}
              initial={still || desk.said.includes('linkTalk') ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.55, delay: i * 0.12, ease: [0.3, 0.6, 0.3, 1] }}
              data-testid={`wall-line-${i}`}
            />
          )
        })}
      {/* 三張抄件：釘上前在手邊一疊（圖釘就在上面），釘上後落在左下陸地；點一張放大細看 */}
      {pinned ? (
        BOARD.notes.map((b, i) => (
          <motion.div
            key={i}
            className="absolute"
            style={{ left: b.x, top: b.y, width: b.w, height: b.h, zIndex: 4 }}
            initial={still ? false : { x: -40 + i * 10, y: 90, rotate: -8 + i * 4, opacity: 0.7 }}
            animate={{ x: 0, y: 0, rotate: [-3, 2, -1.5][i], opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 22, delay: i * 0.08 }}
          >
            <button
              className={`w-notebtn ${keep && i === 0 ? 'keep' : ''}`}
              aria-label={keep && i === 0 ? '取下安布拉那張原單' : `細看${NOTES[i].hotel}的接送單`}
              onClick={blurThen(() => (keep && i === 0 ? keep() : openNote(i)))}
              data-testid={keep && i === 0 ? 'wall-note-keep' : `wall-note-btn-${i}`}
            >
              <WallNote i={i} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} testid={`wall-note-${i}`} />
            </button>
            <Pin />
          </motion.div>
        ))
      ) : (
        <button className="w-stack" onClick={blurThen(pinAll)} aria-label="把三張抄件釘上牆" data-testid="wall-stack">
          {[2, 1, 0].map((i) => (
            <WallNote key={i} i={i} style={{ left: i * 26, top: 8 - i * 4, transform: `rotate(${-6 + i * 5}deg)` }} />
          ))}
          <span className="w-pins" aria-hidden>
            <Pin style={{ left: 0, top: 0, transform: 'rotate(-20deg)' }} />
            <Pin style={{ left: 16, top: 6, transform: 'rotate(15deg)' }} />
            <Pin style={{ left: 32, top: -2, transform: 'rotate(-5deg)' }} />
          </span>
        </button>
      )}
      {/* 船長晚宴便箋（聽完答案才寫上） */}
      {strip && (
        <motion.div
          className="w-strip"
          style={{ left: BOARD.strip.x, top: BOARD.strip.y, width: BOARD.strip.w, height: BOARD.strip.h, rotate: -2 }}
          initial={still ? false : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          data-testid="wall-strip"
        >
          <img className="paper" src={src(DESK_ART.strip)} alt="" draggable={false} />
          <span>
            週日
            <em>
              船長晚宴
              <motion.img
                className="w-under"
                src={src(DESK_ART.pencil)}
                alt=""
                draggable={false}
                initial={still ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.5, delay: 0.5 }}
              />
            </em>
            <small style={{ fontSize: 13, marginLeft: 10, opacity: 0.75 }}>只收邀請卡</small>
          </span>
          <Pin style={{ left: '8%' }} />
        </motion.div>
      )}
      {/* 她把價目表釘到晚宴便箋旁邊；點它拿近讀（B039「本週日於私人場合說明。」） */}
      {price && (
        <motion.button
          type="button"
          className={`w-price ${priceWaiting ? 'live' : ''} ${priceHot && !priceZoom ? 'hot' : ''}`}
          aria-label="價目表（拿近看）"
          initial={still ? false : { opacity: 0, x: 60, rotate: 9 }}
          animate={{ opacity: 1, x: 0, rotate: 4 }}
          transition={{ duration: 0.45, ease: [0.2, 0.7, 0.24, 1] }}
          onClick={blurThen(openPrice)}
          data-testid="wall-price"
        >
          <img src={src(DESK_ART.price)} alt="" draggable={false} />
          <span>
            價目表
            <small>
              完整授權僅售一份。
              <br />
              本週日於私人場合說明。
            </small>
          </span>
          <Pin style={{ left: '46%' }} />
        </motion.button>
      )}
      <div className="ch2d-shade" />
      {/* 細看一張抄件（點任何地方或 Esc 放回） */}
      <AnimatePresence>
        {zoom !== null && (
          <motion.div
            className="w-zoom"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              e.stopPropagation()
              setZoom(null)
            }}
            data-testid="wall-zoom"
          >
            <motion.div initial={{ scale: 0.6, y: 60 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.7, opacity: 0 }} transition={{ duration: 0.28 }}>
              <WallNote i={zoom} style={{ position: 'relative', width: 264, height: 352 }} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* 拿近的價目表（點任何地方、Esc 或 Space 放回；第一次拿近時 B039 念完自動放回） */}
      <AnimatePresence>
        {priceZoom && (
          <motion.div
            className="w-zoom"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              e.stopPropagation()
              setPriceZoom(false)
            }}
            data-testid="wall-price-zoom"
          >
            <motion.div className="w-price-big" initial={{ scale: 0.4, x: 260, y: -40, rotate: 4 }} animate={{ scale: 1, x: 0, y: 0, rotate: 1.5 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.3 }}>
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
                  <b>本週日於私人場合說明。</b>
                </span>
              </article>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {!keep && <K31Page5 />}
    </DeskStage>
  )
}
