// CH2 的 2304 室 2.5D 場景（重用 CH1 視差底圖、雨絲與尋路）：
// brief＝第一段（進門 → 第一人稱簡報桌：翻簡報、擴音電話、三張抄件 → 情報牆：釘上、連到碼頭、問出船長晚宴 → 入座）；
// notebook＝3.2《兩個座位》（安布拉改口 → 提奧多的空位 → 撥 408 → 抽屜 → 檔案籠第三格 → 藍本）；流程與鏡頭在 Seats32.tsx，這裡只提供房間與行走。
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { ChoiceArea, Subtitles } from '../../components/Comms'
import { ASSET, MediaImage } from '../../components/Media'
import { DialogueStage } from '../../components/DialogueStage'
import { NPC_SPOT, OfficeNpc } from '../../components/OfficeNpc'
import { TopBar } from '../../components/TopBar'
import { ABORT, Seq, useEngine, useSequence } from '../../engine'
import type { Ch2State } from '../../engine'
import { CitySkyline, H, RainCanvas, RoomPlaceholder, VeraSprite, W, Y_BOTTOM, Y_TOP, dist, nearestWalkable, planPath, walkable } from '../../phases/Office25D'
import type { P } from '../../phases/Office25D'
import { Office3DLayer, useOffice3D } from '../../office3d/OfficeLayer'
import type { Decal } from '../../office3d/scene'
import { BriefDesk } from './BriefDesk'
import { HarbourBoard } from './HarbourBoard'
import { DeskHud, preloadDeskArt } from './DeskStage'
import { k31CanTalk, k31NeedsVerdict, k31Resume, k31Talk } from './k31flow'
import { beatIndex } from './desk'
import type { DeskBeat } from './desk'
import { saveCh2Checkpoint } from './start'
import { useSeats32 } from './Seats32'
import type { Room32Api } from './Seats32'

interface Hotspot {
  id: string
  at: P
  approach: P
  label: string
  locked?: boolean
  urgent?: boolean
}

type Modal = null
/** 情報牆的三顆圖釘在 2.5D 場景裡的位置（原畫 px，和下面 wall-pins 那一層同一處） */
const PINS: Decal[] = [
  [840, 0],
  [926, -3],
  [1012, 1.5],
].map(([x, dy]) => ({ x, y: 526 + dy, w: 10, h: 10, color: '#7A2926', opacity: 0.85, round: true }))
/** 第一段的第一人稱畫面（room＝2.5D 辦公室；Review＝做完之後回來重看） */
type Stage = 'room' | 'desk' | 'wall' | 'deskReview' | 'wallReview'
const GREET = ['CH2_002b', 'CH2_002c', 'CH2_002d']
const stageForBeat = (b: DeskBeat): Stage => (b === 'open' || b === 'call' || b === 'note1' || b === 'notes' ? 'desk' : b === 'wall' ? 'wall' : 'room')


export function Ch2Office({ mode }: { mode: 'brief' | 'notebook' }) {
  const eng = useEngine()
  const { go, patch, noteOpen, logOpen } = eng
  const engRef = useRef(eng)
  engRef.current = eng
  const ch2 = eng.gs.ch2
  const setCh2 = useCallback((p: Partial<Ch2State>) => patch((g) => ({ ch2: { ...g.ch2, ...p } })), [patch])

  // 3.2 從情報牆前起步（安布拉的原單還在牆上）
  const [vera, setVera] = useState<P>(mode === 'brief' ? { x: 905, y: 530 } : { x: 520, y: 371 })
  const veraRef = useRef(vera)
  const [facing, setFacing] = useState<1 | -1>(-1)
  const [walking, setWalking] = useState(false)
  const [hasWalked, setHasWalked] = useState(false)
  const [frame, setFrame] = useState(0)
  const [stageW, setStageW] = useState(1280)
  const pathRef = useRef<P[]>([])
  const pendingRef = useRef<string | null>(null)
  const keys = useRef(new Set<string>())
  const stageRef = useRef<HTMLDivElement>(null)
  const o3 = useOffice3D()
  const stageCtl = useAnimationControls()
  const lockRef = useRef(false)
  const busyRef = useRef(false)
  const [, setBusyState] = useState(false)
  const setBusy = (v: boolean) => {
    busyRef.current = v
    setBusyState(v)
  }
  const [info, setInfo] = useState<string | null>(null)
  // 提示條自動消失（不必手動點掉）
  useEffect(() => {
    if (!info) return
    const t = window.setTimeout(() => setInfo(null), Math.min(7000, 2600 + info.length * 90))
    return () => window.clearTimeout(t)
  }, [info])
  /** 進場演出（開場對話／醫院電話）期間：不准點熱點另起序列，避免互相砍台詞 */
  const introRef = useRef(true)
  const [modal] = useState<Modal>(null)
  const [stage, setStage] = useState<Stage>(() => (mode === 'brief' ? stageForBeat(eng.gs.ch2.desk.beat) : 'room'))
  // 3.2：熱點、互動、第一人稱鏡頭與兩條電話線都由 Seats32 推（房間只負責走）
  const api32 = useRef<Room32Api>({ walkTo: () => undefined, info: () => undefined })
  const r32 = useSeats32(api32, mode === 'notebook')
  const in32 = mode === 'notebook' && !!r32.overlay
  const modalRef = useRef(false)
  modalRef.current = noteOpen || logOpen || !!modal || stage !== 'room' || in32
  const [seated, setSeated] = useState(false)
  const [floorMark, setFloorMark] = useState<{ x: number; y: number; k: number } | null>(null)
  useEffect(() => {
    if (!floorMark) return
    const t = window.setTimeout(() => setFloorMark((m) => (m && m.k === floorMark.k ? null : m)), 560)
    return () => window.clearTimeout(t)
  }, [floorMark])

  // 第一段進度（存在 gs.ch2.desk；讀檔回來也對得上）
  const deskBeat = ch2.desk.beat
  const briefDone = deskBeat === 'done'
  const atWall = beatIndex(deskBeat) >= beatIndex('wall')
  /** 開場米洛那三句：玩家直接走去簡報桌就收掉；聽完過就不再整段重講 */
  const greetCut = useRef(false)
  const greetHeard = useRef(false)
  useEffect(() => {
    preloadDeskArt()
  }, [mode])
  // 第一段的進度一有變動就存（讀檔回到該節點開頭；已看過的頁、物件與欄位保留）
  useEffect(() => {
    if (mode === 'brief') saveCh2Checkpoint('CH2_HUB_BRIEF', engRef.current.gsRef.current.ch2)
  }, [mode, ch2.desk])

  const seqRef = useRef<Seq | null>(null)
  const run = useCallback((fn: (s: Seq) => Promise<void>) => {
    seqRef.current?.abort()
    const s = new Seq(engRef.current)
    seqRef.current = s
    setBusy(true)
    fn(s)
      .catch((e) => {
        if (e !== ABORT) console.warn('[ch2 office]', e)
      })
      .finally(() => {
        if (seqRef.current === s) setBusy(false)
      })
  }, [])
  useEffect(() => () => seqRef.current?.abort(), [])

  const tookCoat = !!eng.gs.tookCoat
  /** 3.1：新局在情報牆就答完初判；3.0 的舊存檔（desk 已 done、沒有初判）進房時就地補上，答完才能入座 */
  const verdictDue = mode === 'brief' && briefDone && k31NeedsVerdict(eng)
  const chairReady = briefDone && !verdictDue
  // 依進度高亮「下一步主目標」：desk → wall → chair（3.2 由 Seats32 標）
  const nextId = !atWall ? 'desk' : !briefDone ? 'wall' : 'chair'

  const hotspots: Hotspot[] = useMemo(() => {
    const coatAt: Hotspot = tookCoat
      ? { id: 'coat', at: { x: 560, y: 150 }, approach: { x: 570, y: 186 }, label: '椅背上的外套' }
      : { id: 'coat', at: { x: 794, y: 470 }, approach: { x: 760, y: 522 }, label: '門口衣架上的外套' }
    if (mode === 'notebook') return r32.hotspots
    return [
        { id: 'desk', at: { x: 486, y: 442 }, approach: { x: 486, y: 528 }, label: atWall ? '簡報桌（再看一次）' : '簡報桌：處長在等', urgent: nextId === 'desk' },
        { id: 'wall', at: { x: 490, y: 300 }, approach: { x: 520, y: 371 }, label: briefDone ? '情報牆（三張抄件）' : '情報牆：三張抄件', locked: !atWall, urgent: nextId === 'wall' },
        { id: 'mug', at: { x: 440, y: 152 }, approach: { x: 440, y: 186 }, label: '桌上的白瓷杯' },
        { id: 'chair', at: { x: 508, y: 156 }, approach: { x: 508, y: 186 }, label: '入座', locked: !chairReady, urgent: nextId === 'chair' },
        coatAt,
        { id: 'coffee', at: { x: 96, y: 368 }, approach: { x: 146, y: 392 }, label: '咖啡機' },
        { id: 'milo', at: { x: 822, y: 282 }, approach: NPC_SPOT.milo.approach, label: '米洛' },
      ]
  }, [mode, briefDone, atWall, chairReady, tookCoat, nextId, r32.hotspots])
  const nearest =
    hotspots
      .filter((h) => dist(vera, h.approach) < 44)
      .sort((a, b) => dist(vera, a.approach) - dist(vera, b.approach))[0] ?? null
  // 3.2：直接走到提奧多的空位，走近時才問
  const onNear32 = r32.onNear
  const nearId = nearest?.id ?? null
  useEffect(() => {
    if (mode === 'notebook') onNear32(nearId)
  }, [mode, nearId, onNear32])

  // ---------------------------------------------------------------- 進場演出
  useSequence(
    async (s) => {
      audio.setRain('indoor')
      introRef.current = true
      try {
      if (mode === 'brief') {
        const beat0 = engRef.current.gsRef.current.ch2.desk.beat
        // 3.0 舊存檔：牆上的事做完了，但還沒回答處長的問題（3.1 初判）→ 就地接上，答完才能入座
        if (beat0 === 'done' && k31NeedsVerdict(engRef.current)) {
          await s.wait(600)
          await k31Resume(s, engRef.current, false)
          return
        }
        // 讀檔回到簡報桌、情報牆或入座前：不再重播進門
        if (beat0 !== 'enter') return
        audio.elevatorDing()
        await s.wait(900)
        // 米洛迎上來（三句短寒暄；邊說邊可以走，直接走到簡報桌就收掉）
        for (const id of GREET) {
          if (greetCut.current) break
          await s.say(id)
        }
        if (!greetCut.current) {
          greetHeard.current = true
          setInfo('處長在中間簡報桌等妳。')
        }
      }
      } finally {
        introRef.current = false
      }
    },
    [mode],
  )

  // ---------------------------------------------------------------- 互動
  const interact = useCallback(
    (id: string) => {
      if (lockRef.current) return
      const h = hotspots.find((x) => x.id === id)
      if (!h) return
      if (mode === 'notebook') {
        r32.interact(id)
        return
      }
      const e = engRef.current
      // 進門寒暄時直接走到簡報桌：收掉米洛的話，直接開始
      let cut = false
      if (mode === 'brief' && id === 'desk' && introRef.current && !busyRef.current && !e.choice) {
        greetCut.current = true
        e.skipLine()
        introRef.current = false
        cut = true
      }
      if (!cut && (busyRef.current || introRef.current || e.speaking || e.awaiting || !!e.choice) && id !== 'coffee' && id !== 'coat') {
        setInfo('等這段話說完。')
        return
      }
      if (id === 'chair') {
        if (!chairReady) {
          setInfo(verdictDue ? '等這段話說完。' : atWall ? '情報牆上的事還沒做完。' : '處長在簡報桌等妳。')
          return
        }
        lockRef.current = true
        setInfo(null)
        eng.clearLine()
        setSeated(true)
        void stageCtl.start({ scale: 2.35, transition: { duration: 0.6, ease: [0.65, 0, 0.35, 1] } }).then(() => go('CH2_WS_KESTREL'))
        return
      }
      if (id === 'coat') {
        setInfo(
          !eng.gs.ch1Known
            ? '墨藍呢絨外套掛在門口衣架上。今晚雨不會停，出門前記得帶走。'
            : eng.gs.tookCoat
              ? '墨藍呢絨外套搭在椅背上。昨晚她記得帶走了，今天又穿了回來。'
              : '墨藍呢絨外套還掛在門口衣架上——昨晚她空手進了電梯，今天一進門就看見它在等。',
        )
        return
      }
      if (id === 'coffee') {
        setInfo('咖啡機水箱上多了一張米洛的便條：「提奧多住院期間，水垢歸艾達。」')
        return
      }
      if (id === 'milo') {
        setInfo(null)
        if (mode === 'brief') {
          // 3.1：答完初判、入座前可以找米洛說一次話
          if (briefDone && k31CanTalk(e, 'milo')) run((s) => k31Talk(s, engRef.current, 'milo'))
          else if (atWall) setInfo('米洛嘴裡還咬著三明治，朝北側平台抬了抬下巴：處長在等妳。')
          // 進門那三句沒聽完：整段補上（不單播最後一句）；聽過了就只是抬下巴
          else if (!greetHeard.current && deskBeat === 'enter')
            run(async (s) => {
              await s.say(...GREET)
              greetHeard.current = true
            })
          else setInfo('米洛朝中間的簡報桌抬了抬下巴：處長在等妳。')
        }
        return
      }
      if (id === 'mug') {
        if (mode === 'brief' && !ch2.mug) {
          setInfo('白色瓷杯，麥克筆寫著「柯倫」。字往右邊歪了一點。')
          setCh2({ mug: true })
          run(async (s) => {
            await s.say('CH2_019')
          })
        } else setInfo('白色瓷杯，麥克筆寫著有點歪的「柯倫」。杯底還有一圈今天的咖啡。')
        return
      }
      // ---------------- 第一段：第一人稱簡報桌與情報牆
      if (id === 'desk') {
        setInfo(null)
        // 3.1：答完初判、入座前，處長那裡可以再問一次（沒得說才回桌前重看）
        if (briefDone && k31CanTalk(e, 'rainer')) {
          run((s) => k31Talk(s, engRef.current, 'rainer'))
          return
        }
        e.clearLine()
        setStage(atWall ? 'deskReview' : 'desk')
        return
      }
      if (id === 'wall') {
        if (!atWall) {
          setInfo('先聽處長要什麼。')
          return
        }
        setInfo(null)
        setStage(briefDone ? 'wallReview' : 'wall')
        return
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hotspots, chairReady, mode, briefDone, atWall, eng, go, stageCtl, ch2.mug, setCh2, run, r32],
  )
  const interactRef = useRef(interact)
  interactRef.current = interact

  const walkTo = useCallback((target: P, then?: string) => {
    if (lockRef.current) return
    const t = nearestWalkable(target)
    if (!t) return
    pathRef.current = planPath(veraRef.current, t)
    pendingRef.current = then ?? null
  }, [])
  api32.current = { walkTo, info: setInfo }

  // ---------------------------------------------------------------- 輸入與行走迴圈（同 CH1 規格：WASD／點地面／E）
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (modalRef.current) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      const k = e.key.toLowerCase()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keys.current.add(k)
        pathRef.current = []
        pendingRef.current = null
        e.preventDefault()
      }
      if (k === 'e' || k === 'enter') {
        const h = hotspots
          .filter((x) => dist(veraRef.current, x.approach) < 44)
          .sort((a, b) => dist(veraRef.current, a.approach) - dist(veraRef.current, b.approach))[0]
        if (h) interactRef.current(h.id)
      }
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotspots, interact, modal])

  useEffect(() => {
    if (modalRef.current) {
      keys.current.clear()
      pathRef.current = []
      pendingRef.current = null
    }
  }, [noteOpen, logOpen, modal, in32])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let acc = 0
    const loop = () => {
      const now = performance.now()
      const dt = Math.min(0.2, (now - last) / 1000)
      last = now
      const k = keys.current
      let p = veraRef.current
      const speed = 230
      let moved = false
      if (!lockRef.current && !modalRef.current) {
        const dx = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0)
        const dy = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0)
        if (dx || dy) {
          const n = Math.hypot(dx, dy)
          const nx = { x: p.x + (dx / n) * speed * dt, y: p.y + (dy / n) * speed * dt * 0.8 }
          if (walkable(nx)) p = nx
          else if (walkable({ x: nx.x, y: p.y })) p = { x: nx.x, y: p.y }
          else if (walkable({ x: p.x, y: nx.y })) p = { x: p.x, y: nx.y }
          if (dx) setFacing(dx > 0 ? 1 : -1)
          moved = true
        } else if (pathRef.current.length) {
          const tgt = pathRef.current[0]
          const d = dist(p, tgt)
          const step = speed * dt
          if (d <= step) {
            p = tgt
            pathRef.current.shift()
            if (!pathRef.current.length && pendingRef.current) {
              const id = pendingRef.current
              pendingRef.current = null
              interactRef.current(id)
            }
          } else {
            p = { x: p.x + ((tgt.x - p.x) / d) * step, y: p.y + ((tgt.y - p.y) / d) * step }
            if (Math.abs(tgt.x - p.x) > 1) setFacing(tgt.x > p.x ? 1 : -1)
          }
          moved = true
        }
      }
      if (moved) {
        acc += dt
        if (acc > 0.174) {
          acc = 0
          setFrame((f) => f + 1)
          if (Math.random() < 0.5) audio.footstep(false)
        }
        veraRef.current = p
        setVera(p)
        setHasWalked(true)
      }
      setWalking(moved)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setStageW(el.offsetWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const onStageClick = (e: React.MouseEvent) => {
    if (modalRef.current) return
    const r = stageRef.current!.getBoundingClientRect()
    const p = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
    const hit = hotspots.find((h) => dist(p, h.at) < 45 || dist(p, h.approach) < 28)
    if (hit) walkTo(hit.approach, hit.id)
    else {
      const t = nearestWalkable(p)
      if (t && !lockRef.current) setFloorMark({ x: t.x, y: t.y, k: performance.now() })
      walkTo(p)
    }
  }

  // ---------------------------------------------------------------- 視覺
  const scale = 0.72 + (0.28 * (vera.y - Y_TOP)) / (Y_BOTTOM - Y_TOP)
  const parallax = (vera.x / W - 0.5) * -28
  const subActive = !!eng.line && (eng.speaking || eng.awaiting)
  const goal =
    mode === 'notebook'
      ? r32.goal
      : !atWall
        ? deskBeat === 'enter'
          ? '走到簡報桌：處長在等'
          : '簡報桌：奧斯卡在線上'
        : !briefDone
          ? '情報牆：三張抄件'
          : '回北側平台入座：二十分鐘'
  const clock = mode === 'notebook' ? r32.clock : briefDone ? '19:14' : atWall ? '19:10' : deskBeat === 'enter' ? '18:57' : '19:00'
  const leaveStage = useCallback(() => {
    engRef.current.clearLine()
    setStage('room')
  }, [])
  const leaveWall = useCallback(() => {
    engRef.current.clearLine()
    setStage('room')
    if (engRef.current.gsRef.current.ch2.desk.beat === 'done') setInfo('三張抄件留在牆上。工作站的椅子在北側平台。')
  }, [])
  const roomHud = stage === 'room' && !in32

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#111A22] select-none" data-testid="ch2-office" data-mode={mode}>
      <div className="absolute left-1/2 top-1/2" inert={!roomHud} style={{ width: 'min(max(100vw, calc(100vh * 16 / 9)), 111vw)', aspectRatio: '16 / 9', transform: 'translate(-50%, -50%)' }}>
        <motion.div
          ref={stageRef}
          animate={stageCtl}
          initial={{ scale: 1, opacity: 1 }}
          style={{ transformOrigin: '50.8% 28%' }}
          className="relative h-full w-full cursor-pointer overflow-hidden"
          onClick={onStageClick}
          data-testid="ch2-office-stage"
        >
          <div className="absolute inset-0" style={{ transform: `translateX(${parallax}px)` }}>
            <MediaImage path={ASSET.officeCity} alt="窗外雨夜城市" className="absolute -left-[2%] top-0 h-[24%] w-[104%] object-cover" fallback={<CitySkyline />} />
          </div>
          {!o3.live && <RainCanvas />}
          <MediaImage path={ASSET.officeRoom} alt="2304 室" className="absolute inset-0 h-full w-full object-cover" fallback={<RoomPlaceholder lit />} />
          <Office3DLayer view={o3} pos={vera} walking={walking} frame={frame} facing={facing} look={nearest} decals={mode === 'brief' && ch2.desk.pinned ? PINS : undefined} paused={!roomHud} />
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(40% 32% at 49% 78%, rgba(214,190,150,0.07), transparent 70%)' }} />
          {/* 情報牆已釘上的照片：只留低調的小圖釘，不在牆面畫突兀的白矩形 */}
          {mode === 'brief' && ch2.desk.pinned && (
            <div className="pointer-events-none absolute flex justify-between" style={{ left: '43.5%', top: '48.2%', width: '9.5%', zIndex: 300, opacity: o3.live ? 0 : undefined }} data-testid="wall-pins">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="block h-[7px] w-[7px] rounded-full transition-opacity duration-500"
                  style={{ background: '#7A2926', boxShadow: '0 1px 2px rgba(0,0,0,0.7)', opacity: 0.85, transform: `translateY(${[0, -2, 1][i]}px)` }}
                />
              ))}
            </div>
          )}
          {hotspots.map((h) => {
            const near = nearest?.id === h.id
            return (
              <div
                key={h.id}
                data-hotspot={h.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${(h.at.x / W) * 100}%`, top: `${(h.at.y / H) * 100}%`, zIndex: 600 }}
              >
                <motion.div
                  className="mx-auto h-[11px] w-[11px] rotate-45 border"
                  style={{
                    borderColor: h.urgent ? '#D79563' : near ? '#D6CEBE' : 'rgba(214,206,190,0.5)',
                    background: h.urgent ? 'rgba(215,149,99,0.4)' : near ? 'rgba(214,206,190,0.22)' : 'transparent',
                  }}
                  animate={h.locked ? { opacity: 0.3 } : h.urgent ? { scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] } : { opacity: [0.5, 1, 0.5] }}
                  transition={h.locked ? { duration: 0.3 } : { repeat: Infinity, duration: h.urgent ? 1.1 : 2.4 }}
                />
                <AnimatePresence>
                  {(near || h.urgent) && !h.locked && !subActive && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap bg-[#111A22]/90 px-2.5 py-0.5 text-[12px] text-[#E4DFD4] shadow-md"
                      data-testid="hotspot-label"
                    >
                      {near && <span className="mr-1 font-mono text-[#D79563]">[E]</span>}
                      {h.label}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
          {mode === 'brief' && <OfficeNpc kind="rainer" stageW={stageW} in3d={o3.live} glow={nextId === 'desk'} onTalk={() => walkTo(NPC_SPOT.rainer.approach, 'desk')} />}
          <OfficeNpc kind="milo" stageW={stageW} in3d={o3.live} onTalk={() => walkTo(NPC_SPOT.milo.approach, 'milo')} />
          <div
            className="absolute"
            style={{
              left: `${(vera.x / W) * 100}%`,
              top: `${(vera.y / H) * 100}%`,
              transform: `translate(-50%, -94%) scale(${scale})`,
              transformOrigin: '50% 94%',
              zIndex: Math.round(vera.y),
              opacity: o3.live ? 0 : undefined,
            }}
            data-testid="vera"
          >
            <div className="pointer-events-none absolute left-1/2 h-[8px] w-[46%] -translate-x-1/2 rounded-[50%] bg-[#0B1117]/70 blur-[3px]" style={{ top: 'calc(94% - 4px)' }} />
            <VeraSprite frame={frame} walking={walking} facing={facing} height={Math.round(stageW * 0.15)} />
          </div>
          {/* 點地面：0.5s 黃銅菱形落點光暈（同 CH1） */}
          <AnimatePresence>
            {floorMark && (
              <motion.div
                key={floorMark.k}
                className="pointer-events-none absolute"
                style={{ left: `${(floorMark.x / W) * 100}%`, top: `${(floorMark.y / H) * 100}%`, zIndex: 599 }}
                initial={{ opacity: 0.95, scale: 0.4 }}
                animate={{ opacity: 0, scale: 1.6 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                data-testid="floor-mark"
              >
                <div
                  className="h-[14px] w-[22px] -translate-x-1/2 -translate-y-1/2"
                  style={{ clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)', background: 'radial-gradient(circle, rgba(200,154,91,0.95), rgba(200,154,91,0.25) 70%)', boxShadow: '0 0 10px rgba(200,154,91,0.8)' }}
                />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 180px 50px rgba(11,17,23,0.85)', zIndex: 700 }} />
          {seated && <div className="pointer-events-none absolute inset-0 bg-[#111A22] opacity-0 animate-[fadein_0.6s_ease-in_forwards]" style={{ zIndex: 800 }} />}
        </motion.div>
      </div>

      {/* ------------------------------------------------ 浮動電影 HUD */}
      {/* 頂列只有這一份：第一人稱畫面開著時抬到舞台之上（同一顆便條、通話紀錄、設定、全螢幕） */}
      <div className={roomHud ? 'contents' : 'fixed inset-x-0 top-0 z-[39]'}>
        <TopBar floating />
      </div>
      <div className="pointer-events-none absolute left-6 top-14 z-30 max-w-[44vw]" hidden={!roomHud}>
        <div className="flex items-baseline gap-3 font-serif-tc text-[11px] tracking-[0.35em] text-[#C8A679]/85" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}>
          <span>當前目標</span>
          <span className="font-mono tracking-normal text-[#D6CEBE]/80">{clock}</span>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={goal}
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="font-serif-tc mt-0.5 text-[15.5px] text-[#F2ECE0]"
            style={{ textShadow: '0 2px 12px rgba(0,0,0,0.95)' }}
            data-testid="office-goal"
          >
            {goal}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* 右上：3.2 的兩條電話線（奧斯卡、408 病房）與房間裡的選項 */}
      {r32.hud}

      {/* 《逆轉裁判》風左右半身大立繪對話舞台（取代左下 96px 小方框；缺圖退回肖像大相框／剪影） */}
      {roomHud && mode === 'brief' && <DialogueStage placeOf={(sp) => (sp === 'TEODOR' ? '市立醫院・聽筒' : sp === 'RAINER' ? '簡報桌' : sp === 'MILO' ? '技術台' : undefined)} />}
      <div
        className={`pointer-events-none absolute bottom-4 left-5 z-30 text-[11.5px] leading-snug text-[#8FA1AB] transition-[opacity,transform] duration-500 ${subActive ? '-translate-y-3 opacity-0' : hasWalked ? 'opacity-40' : 'opacity-90'}`}
        data-testid="office-hint"
      >
        WASD／方向鍵移動 ・ 點地面自動走過去 ・ 靠近菱形標記按 <span className="font-mono text-[#D6CEBE]">E</span>
      </div>
      {/* 字幕層高於紙感彈窗（z-50）：綠本開著時也看得到、點得到。簡報桌與情報牆用同一款字幕，對齊舞台下緣（DeskHud） */}
      {(!roomHud || mode === 'notebook') && <DeskHud portrait />}
      {roomHud && mode === 'brief' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[55] flex justify-center px-4">
          <div className="pointer-events-auto w-[min(860px,90vw)]">
            <Subtitles variant="overlay" />
          </div>
        </div>
      )}
      {/* 三選一 */}
      {roomHud && mode === 'brief' && eng.choice && (
        <div className="absolute bottom-[112px] right-6 z-40 w-[min(380px,34vw)] bg-[#111A22]/94 p-3 shadow-2xl" data-testid="office-choice">
          <ChoiceArea />
        </div>
      )}
      <AnimatePresence>
        {info && !modal && roomHud && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute left-1/2 top-16 z-40 max-w-[min(560px,70vw)] -translate-x-1/2 cursor-pointer bg-[#111A22]/92 px-4 py-2 text-[14px] text-[#E4DFD4] shadow-lg"
            onClick={() => setInfo(null)}
            data-testid="office-info"
          >
            {info} <span className="ml-2 text-[11px] text-[#8FA1AB]">（點擊關閉）</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------------------------------ 第一段的第一人稱畫面 */}
      {mode === 'brief' && (stage === 'desk' || stage === 'deskReview') && (
        <BriefDesk key={stage} review={stage === 'deskReview'} onCarry={() => setStage('wall')} onLeave={leaveStage} />
      )}
      {mode === 'brief' && (stage === 'wall' || stage === 'wallReview') && <HarbourBoard key={stage} review={stage === 'wallReview'} onLeave={leaveWall} />}
      {mode === 'notebook' && r32.overlay}
    </div>
  )
}
