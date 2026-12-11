// 2304 室 2.5D 辦公室（M1.8）：全螢幕電影視口。
// L0 雨夜城市 → 窗外雨絲（置於透明拱窗後方，由室內底圖像素級自動遮擋，絕不淋到電腦螢幕！）→ L1 室內實繪底圖 → L2 透視行走層 → L3 冷墨藍暗角。
// 浮動 HUD：透明漸層 TopBar、左上目標、左下操作提示、下中電影字幕（無人說話時完全淡出）。
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { ASSET, MediaImage, hasMedia } from '../components/Media'
import { Subtitles } from '../components/Comms'
import { TopBar } from '../components/TopBar'
import { useEngine, useSequence } from '../engine'

type P = { x: number; y: number }
type Rect = { x: number; y: number; w: number; h: number }
// 邏輯座標＝底圖 1920×1080 ÷ 1.92
const W = 1000
const H = 562.5

// 可行走區（對齊 bg_office_room_clean.png）：北側平台走道 → 寬幅中央樓梯 → 下層地板
const WALK: Rect[] = [
  { x: 110, y: 172, w: 810, h: 28 },
  { x: 290, y: 196, w: 420, h: 60 },
  { x: 40, y: 252, w: 950, h: 300 },
]
// 障礙物：檔案室、情報板、地圖簡報桌、沙發區、咖啡台、技術工作台、電梯門廳、傘架
const BLOCK: Rect[] = [
  { x: 0, y: 250, w: 268, h: 92 },
  { x: 372, y: 250, w: 268, h: 114 },
  { x: 340, y: 378, w: 292, h: 128 },
  { x: 40, y: 410, w: 276, h: 142 },
  { x: 40, y: 340, w: 80, h: 72 },
  { x: 730, y: 250, w: 270, h: 106 },
  { x: 796, y: 352, w: 204, h: 150 },
  { x: 780, y: 488, w: 28, h: 42 },
]
// 實繪三扇拱窗覆蓋帶（置於 L1 透明拱窗後方，由實繪牆柱與螢幕自動 100% 精準遮擋，絕不淋進室內）
const WINDOWS: Rect[] = [
  { x: 255, y: 0, w: 135, h: 136 },
  { x: 412, y: 0, w: 176, h: 136 },
  { x: 608, y: 0, w: 135, h: 136 },
]
/** 拱窗路徑：上方半橢圓拱頂＋下方直框。 */
function archPath(ctx: CanvasRenderingContext2D, w: Rect, sx: number, sy: number) {
  const cx = (w.x + w.w / 2) * sx
  const rx = (w.w / 2) * sx
  const ry = Math.min(w.w * 0.42, w.h * 0.45) * sy
  const top = w.y * sy
  const bottom = (w.y + w.h) * sy
  ctx.moveTo(w.x * sx, bottom)
  ctx.lineTo(w.x * sx, top + ry)
  ctx.ellipse(cx, top + ry, rx, ry, 0, Math.PI, 2 * Math.PI)
  ctx.lineTo((w.x + w.w) * sx, bottom)
  ctx.closePath()
}
const Y_TOP = 172
const Y_BOTTOM = 552

const inRect = (p: P, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
const walkable = (p: P) => WALK.some((r) => inRect(p, r)) && !BLOCK.some((r) => inRect(p, r))
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y)

// ---------------------------------------------------------------- 網格尋路（BFS＋視線拉直）
const CELL = 6
const GW = Math.ceil(W / CELL)
const GH = Math.ceil(H / CELL)
const cellCenter = (i: number, j: number): P => ({ x: i * CELL + CELL / 2, y: j * CELL + CELL / 2 })
const GRID: boolean[] = (() => {
  const g = new Array<boolean>(GW * GH)
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) g[j * GW + i] = walkable(cellCenter(i, j))
  return g
})()
const cellOf = (p: P): [number, number] => [
  Math.min(GW - 1, Math.max(0, Math.floor(p.x / CELL))),
  Math.min(GH - 1, Math.max(0, Math.floor(p.y / CELL))),
]

function nearestWalkable(p: P, maxD = 120): P | null {
  if (walkable(p)) return p
  let best: P | null = null
  let bd = Infinity
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      if (!GRID[j * GW + i]) continue
      const c = cellCenter(i, j)
      const d = dist(p, c)
      if (d < bd) {
        bd = d
        best = c
      }
    }
  return bd <= maxD ? best : null
}

function lineClear(a: P, b: P): boolean {
  const n = Math.ceil(dist(a, b) / 3)
  for (let k = 1; k < n; k++) {
    const t = k / n
    if (!walkable({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) return false
  }
  return true
}

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

function planPath(from: P, to: P): P[] {
  if (lineClear(from, to)) return [to]
  const [si, sj] = cellOf(from)
  const [ti, tj] = cellOf(to)
  const prev = new Int32Array(GW * GH).fill(-2)
  const start = sj * GW + si
  const goal = tj * GW + ti
  const q: number[] = [start]
  prev[start] = -1
  let found = false
  for (let h = 0; h < q.length; h++) {
    const c = q[h]
    if (c === goal) {
      found = true
      break
    }
    const i = c % GW
    const j = (c - i) / GW
    for (const [di, dj] of DIRS) {
      const ni = i + di
      const nj = j + dj
      if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue
      const nc = nj * GW + ni
      if (prev[nc] !== -2 || !GRID[nc]) continue
      prev[nc] = c
      q.push(nc)
    }
  }
  if (!found) return [to]
  const cells: P[] = []
  for (let c = goal; c !== -1; c = prev[c]) cells.push(cellCenter(c % GW, Math.floor(c / GW)))
  cells.reverse()
  cells[cells.length - 1] = to
  // 視線拉直：每次跳到最遠的可直達點
  const out: P[] = []
  let cur = from
  let k = 0
  while (k < cells.length) {
    let far = k
    for (let m = cells.length - 1; m > k; m--)
      if (lineClear(cur, cells[m])) {
        far = m
        break
      }
    out.push(cells[far])
    cur = cells[far]
    k = far + 1
  }
  return out
}

interface Hotspot {
  id: string
  at: P
  approach: P
  label: string
}

export function Office25D({ mode }: { mode: 'arrive' | 'epilogue' }) {
  const eng = useEngine()
  const { go, say, patch, noteOpen, logOpen } = eng
  const [vera, setVera] = useState<P>(mode === 'arrive' ? { x: 905, y: 530 } : { x: 508, y: 188 })
  const veraRef = useRef(vera)
  const [facing, setFacing] = useState<1 | -1>(-1)
  const [walking, setWalking] = useState(false)
  const [hasWalked, setHasWalked] = useState(false)
  const pathRef = useRef<P[]>([])
  const pendingRef = useRef<string | null>(null)
  const keys = useRef(new Set<string>())
  const [seated, setSeated] = useState(false)
  const [floorMark, setFloorMark] = useState<{ x: number; y: number; k: number } | null>(null)
  const subActive = !!eng.line && (eng.speaking || eng.awaiting)
  useEffect(() => {
    if (!floorMark) return
    const t = window.setTimeout(() => setFloorMark((m) => (m && m.k === floorMark.k ? null : m)), 560)
    return () => window.clearTimeout(t)
  }, [floorMark])
  const [info, setInfo] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [introDone, setIntroDone] = useState(false)
  const [chairReady, setChairReady] = useState(mode === 'epilogue')
  const chairReadyRef = useRef(chairReady)
  chairReadyRef.current = chairReady
  const [coatTaken, setCoatTaken] = useState(false)
  const [frame, setFrame] = useState(0)
  const [stageW, setStageW] = useState(1280)
  const stageCtl = useAnimationControls()
  const stageRef = useRef<HTMLDivElement>(null)
  const lockRef = useRef(false)
  // 便條或對話紀錄開著時鎖定 WASD／E／點地面
  const modalRef = useRef(false)
  modalRef.current = noteOpen || logOpen

  const hotspots: Hotspot[] = useMemo(
    () =>
      mode === 'arrive'
        ? [{ id: 'chair', at: { x: 508, y: 156 }, approach: { x: 508, y: 186 }, label: '入座' }]
        : [
            { id: 'coat', at: { x: 540, y: 150 }, approach: { x: 540, y: 186 }, label: coatTaken ? '外套（已拿）' : '拿外套' },
            { id: 'wall', at: { x: 490, y: 300 }, approach: { x: 490, y: 370 }, label: '情報板' },
            { id: 'mug', at: { x: 800, y: 280 }, approach: { x: 760, y: 366 }, label: '提奧多的杯子' },
            { id: 'elevator', at: { x: 915, y: 440 }, approach: { x: 905, y: 528 }, label: '進電梯' },
          ],
    [mode, coatTaken],
  )
  const nearest = hotspots.find((h) => dist(vera, h.approach) < 40) ?? null

  // ---------------------------------------------------------------- 演出
  useSequence(
    async (s) => {
      audio.setRain('indoor')
      if (mode === 'arrive') {
        audio.elevatorDing()
        await s.wait(900)
        await s.say('CH1_005', 'CH1_006', 'CH1_007', 'CH1_008', 'CH1_009')
        // 米洛把狀況說完（CH1_009）才解鎖入座
        setChairReady(true)
        await s.say('CH1_009b')
        setIntroDone(true)
        await s.wait(15000)
        if (!lockRef.current) await s.sayAuto('CH1_010')
      } else {
        await s.wait(800)
        await s.say('CH1_093')
        await s.wait(600)
        audio.phoneRing()
        await s.wait(2200)
        await s.say('CH1_094', 'CH1_095', 'CH1_096')
        setIntroDone(true)
        await s.wait(60000)
        setToast('右螢幕亮了一次｜櫃檯：咖啡館的咖啡機是壞的。我留了一張紙條給老闆。')
      }
    },
    [mode],
  )

  // ---------------------------------------------------------------- 互動
  const interact = useCallback(
    async (id: string) => {
      if (lockRef.current) return
      if (id === 'chair') {
        if (!chairReadyRef.current) {
          setInfo('先聽米洛把狀況說完。')
          return
        }
        lockRef.current = true
        setInfo(null)
        eng.clearLine() // §10-5：入座時清掉殘留台詞，不讓字幕跟進工作站
        setSeated(true)
        await stageCtl.start({ scale: 2.35, transition: { duration: 0.6, ease: [0.65, 0, 0.35, 1] } })
        go('WORKSTATION_BOOT')
        return
      }
      if (id === 'coat') {
        if (!coatTaken) {
          setCoatTaken(true)
          patch({ tookCoat: true })
        }
        setInfo('墨藍色。今晚她就是為了這件外套回來的。')
        return
      }
      if (id === 'wall') return setInfo('情報板：子午線號徽記照片——一條經線穿過一艘船的剪影。旁邊空著。')
      if (id === 'mug') return setInfo('提奧多的杯子（米洛拿到技術台了）：白色瓷杯，安布拉大飯店的徽記，杯口有一個小缺角。')
      if (id === 'elevator') {
        lockRef.current = true
        setInfo(null)
        audio.elevatorDing()
        try {
          await say(eng.gsRef.current.tookCoat ? 'CH1_098' : 'CH1_097', { auto: true })
        } catch {
          /* ignore */
        }
        await stageCtl.start({ opacity: 0, transition: { duration: 0.8 } })
        go('SUMMARY_CARD')
      }
    },
    [coatTaken, eng, go, patch, say, stageCtl],
  )

  const walkTo = useCallback((target: P, then?: string) => {
    if (lockRef.current) return
    const t = nearestWalkable(target)
    if (!t) return
    pathRef.current = planPath(veraRef.current, t)
    pendingRef.current = then ?? null
  }, [])

  // ---------------------------------------------------------------- 輸入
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
        const h = hotspots.find((x) => dist(veraRef.current, x.approach) < 40)
        if (h) void interact(h.id)
      }
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [hotspots, interact])

  useEffect(() => {
    if (noteOpen || logOpen) {
      keys.current.clear()
      pathRef.current = []
      pendingRef.current = null
    }
  }, [noteOpen, logOpen])

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let acc = 0
    const loop = () => {
      const now = performance.now()
      const dt = Math.min(0.2, (now - last) / 1000) // 節流環境下仍維持步速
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
              void interact(id)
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
          // 約 5.75 fps 的走路循環（幀數由精靈圖寬高比自動偵測）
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
  }, [interact])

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

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setStageW(el.offsetWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // ---------------------------------------------------------------- 視覺
  const scale = 0.72 + (0.28 * (vera.y - Y_TOP)) / (Y_BOTTOM - Y_TOP)
  const parallax = (vera.x / W - 0.5) * -28 // ±14px
  const lit = mode === 'epilogue'
  const goal =
    mode === 'arrive'
      ? chairReady
        ? '走上北側平台，坐到工作站前'
        : '聽米洛說明狀況'
      : introDone
        ? '自由走動・走進電梯結束本章'
        : '收尾'

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#111A22] select-none" data-testid="office-root">
      {/* 舞台：等比鋪滿視窗（16:9 時零黑邊）；較窄比例最多左右各裁 5%（保住電梯與檔案室），其餘以墨藍底融合 */}
      <div
        className="absolute left-1/2 top-1/2"
        style={{ width: 'min(max(100vw, calc(100vh * 16 / 9)), 111vw)', aspectRatio: '16 / 9', transform: 'translate(-50%, -50%)' }}
      >
        <motion.div
          ref={stageRef}
          animate={stageCtl}
          initial={{ scale: 1, opacity: 1 }}
          style={{ transformOrigin: '50.8% 28%' }}
          className="relative h-full w-full cursor-pointer overflow-hidden"
          onClick={onStageClick}
          data-testid="office-stage"
        >
          {/* L0 雨夜城市（視差 ±14px） */}
          <div className="absolute inset-0" style={{ transform: `translateX(${parallax}px)` }}>
            <MediaImage path={ASSET.officeCity} alt="窗外雨夜城市" className="absolute -left-[2%] top-0 h-[24%] w-[104%] object-cover" fallback={<CitySkyline />} />
          </div>
          {/* 窗外雨絲：置於 L1 室內底圖後方，透過透明拱窗自然透出，螢幕與石柱 100% 遮擋不淋雨 */}
          <RainCanvas />
          {/* L1 室內實繪底圖（三扇拱窗具真透明 Alpha） */}
          <MediaImage path={ASSET.officeRoom} alt="2304 室" className="absolute inset-0 h-full w-full object-cover" fallback={<RoomPlaceholder lit={lit} />} />
          {lit && <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(55% 45% at 78% 62%, rgba(214,206,190,0.05), transparent 70%)' }} />}
          {/* L2 透視行走層：菱形熱點 */}
          {hotspots.map((h) => {
            const near = nearest?.id === h.id
            const locked = h.id === 'chair' && !chairReady
            return (
              <div
                key={h.id}
                data-hotspot={h.id}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${(h.at.x / W) * 100}%`, top: `${(h.at.y / H) * 100}%`, zIndex: 600 }}
              >
                <motion.div
                  className="mx-auto h-[11px] w-[11px] rotate-45 border"
                  style={{ borderColor: near ? '#D6CEBE' : 'rgba(214,206,190,0.5)', background: near ? 'rgba(214,206,190,0.22)' : 'transparent' }}
                  animate={locked ? { opacity: 0.3 } : { opacity: [0.5, 1, 0.5] }}
                  transition={locked ? { duration: 0.3 } : { repeat: Infinity, duration: 2.4 }}
                />
                <AnimatePresence>
                  {near && !locked && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap border border-[#2F404B] bg-[#111A22]/85 px-2 py-0.5 text-[12px] text-[#E4DFD4]"
                      data-testid="hotspot-label"
                    >
                      <span className="mr-1 font-mono text-[#D6CEBE]">[E]</span>
                      {h.label}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
          <div
            className="absolute"
            style={{
              left: `${(vera.x / W) * 100}%`,
              top: `${(vera.y / H) * 100}%`,
              transform: `translate(-50%, -94%) scale(${scale})`,
              transformOrigin: '50% 94%',
              zIndex: Math.round(vera.y),
            }}
            data-testid="vera"
          >
            {/* 腳底接觸陰影：貼齊精靈圖腳底（圖底約 6% 留白） */}
            <div className="pointer-events-none absolute left-1/2 h-[8px] w-[46%] -translate-x-1/2 rounded-[50%] bg-[#0B1117]/70 blur-[3px]" style={{ top: 'calc(94% - 4px)' }} />
            <VeraSprite frame={frame} walking={walking} facing={facing} height={Math.round(stageW * 0.15)} />
          </div>
          {/* 點地面：0.5s 黃銅菱形落點光暈 */}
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
          {/* L3 冷墨藍暗角 */}
          <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 180px 50px rgba(11,17,23,0.85)', zIndex: 700 }} />
          {seated && <div className="pointer-events-none absolute inset-0 bg-[#111A22] opacity-0 animate-[fadein_0.6s_ease-in_forwards]" style={{ zIndex: 800 }} />}
        </motion.div>
      </div>

      {/* ------------------------------------------------ 浮動電影 HUD */}
      <TopBar floating />
      <div className="pointer-events-none absolute left-6 top-14 z-30 max-w-[44vw]">
        <div className="font-serif-tc text-[11px] tracking-[0.35em] text-[#C8A679]/85" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}>
          當前目標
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
      <div
        className={`pointer-events-none absolute bottom-4 left-5 z-30 text-[11.5px] leading-snug text-[#8FA1AB] transition-[opacity,transform] duration-500 ${subActive ? '-translate-y-3 opacity-0' : hasWalked ? 'opacity-40' : 'opacity-90'}`}
        data-testid="office-hint"
      >
        WASD／方向鍵移動 ・ 點地面自動走過去 ・ 靠近菱形標記按 <span className="font-mono text-[#D6CEBE]">E</span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-30 flex justify-center px-4">
        <div className="pointer-events-auto w-[min(860px,90vw)]">
          <Subtitles variant="overlay" />
        </div>
      </div>
      <AnimatePresence>
        {info && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute left-1/2 top-16 z-40 max-w-[min(560px,80vw)] -translate-x-1/2 cursor-pointer border border-[#2F404B] bg-[#111A22]/92 px-4 py-2 text-[14px] text-[#E4DFD4]"
            onClick={() => setInfo(null)}
            data-testid="office-info"
          >
            {info} <span className="ml-2 text-[11px] text-[#8FA1AB]">（點擊關閉）</span>
          </motion.div>
        )}
      </AnimatePresence>
      {toast && (
        <div
          className="absolute right-4 top-16 z-40 max-w-xs cursor-pointer border border-[#2F404B] bg-[#111A22]/92 px-3 py-2 text-[13px] text-[#E4DFD4]"
          onClick={() => setToast(null)}
        >
          {toast}
        </div>
      )}
    </div>
  )
}

/** 精靈圖：自動偵測幀數 = round(寬/高)；待機顯示第 1 幀（索引 1），走路循環全部幀。圖面朝右，朝左時水平翻轉。 */
const spriteInfo: { frames: number; ratio: number; ready: boolean } = { frames: 4, ratio: 1, ready: false }
function useSpriteFrames(path: string) {
  const [, force] = useState(0)
  useEffect(() => {
    if (spriteInfo.ready) return
    const img = new Image()
    img.onload = () => {
      const h = img.naturalHeight || 1
      spriteInfo.frames = Math.max(1, Math.round(img.naturalWidth / h))
      spriteInfo.ratio = img.naturalWidth / spriteInfo.frames / h
      spriteInfo.ready = true
      force((x) => x + 1)
    }
    img.src = `./${path}`
  }, [path])
  return spriteInfo
}

function VeraSprite({ frame, walking, facing, height }: { frame: number; walking: boolean; facing: 1 | -1; height: number }) {
  const has = hasMedia(ASSET.veraSprite)
  const info = useSpriteFrames(ASSET.veraSprite)
  if (has) {
    const n = info.frames
    const idx = walking ? frame % n : Math.min(1, n - 1)
    const fw = height * info.ratio
    return (
      <div
        role="img"
        aria-label="艾達"
        data-frames={n}
        data-frame={idx}
        style={{
          position: 'relative',
          width: fw,
          height,
          backgroundImage: `url(./${ASSET.veraSprite})`,
          backgroundSize: `${fw * n}px ${height}px`,
          backgroundPosition: `-${idx * fw}px 0`,
          backgroundRepeat: 'no-repeat',
          transform: `scaleX(${facing})`,
          imageRendering: 'auto',
        }}
      />
    )
  }
  const bob = walking && frame % 2 ? -2 : 0
  return (
    <div
      className="relative flex flex-col items-center justify-end"
      style={{ height, transform: `translateY(${bob}px) scaleX(${facing})`, paddingBottom: '6%' }}
      aria-label="艾達（佔位）"
    >
      <div className="h-4 w-4 rotate-45 border border-[#8FA1AB]/50 bg-[#202D38]" />
      <div className="mt-1.5 h-12 w-9 border border-[#E4DFD4]/60 bg-[#17222C]" />
    </div>
  )
}

function CitySkyline() {
  return (
    <svg className="absolute -left-[2%] top-0 h-[24%] w-[104%]" viewBox="0 0 1040 135" preserveAspectRatio="none">
      <rect width="1040" height="135" fill="#18222b" />
      {Array.from({ length: 26 }, (_, i) => {
        const h = 40 + ((i * 37) % 70)
        return <rect key={i} x={i * 40} y={135 - h} width={34} height={h} fill={i % 3 ? '#17222C' : '#202D38'} />
      })}
      {Array.from({ length: 22 }, (_, i) => (
        <rect key={`w${i}`} x={((i * 53) % 1020) + 8} y={80 + ((i * 17) % 40)} width="3" height="4" fill="#D6CEBE" opacity="0.35" />
      ))}
    </svg>
  )
}

function RoomPlaceholder({ lit }: { lit: boolean }) {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <rect width={W} height={H} fill={lit ? '#202D38' : '#17222C'} />
      {WINDOWS.map((w, i) => (
        <rect key={i} x={w.x} y={w.y} width={w.w} height={w.h} fill="#111A22" stroke="#2F404B" />
      ))}
      {WALK.map((r, i) => (
        <rect key={`w${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="#1B2730" />
      ))}
      {BLOCK.map((r, i) => (
        <rect key={`b${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="#202D38" stroke="#2F404B" />
      ))}
      <rect x={388} y={115} width={250} height={57} fill="#202D38" stroke="#2F404B" />
    </svg>
  )
}

function RainCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    let raf = 0
    const bottom = Math.max(...WINDOWS.map((w) => w.y + w.h))
    const left = Math.min(...WINDOWS.map((w) => w.x)) - 20
    const span = Math.max(...WINDOWS.map((w) => w.x + w.w)) - left
    const drops = Array.from({ length: 120 }, () => ({ x: left + Math.random() * span, y: Math.random() * bottom, v: 240 + Math.random() * 200 }))
    let last = performance.now()
    const resize = () => {
      const r = cv.getBoundingClientRect()
      cv.width = Math.max(1, Math.floor(r.width))
      cv.height = Math.max(1, Math.floor(r.height))
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)
    const loop = () => {
      const now = performance.now()
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const sx = cv.width / W
      const sy = cv.height / H
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.save()
      ctx.beginPath()
      for (const w of WINDOWS) archPath(ctx, w, sx, sy)
      ctx.clip()
      ctx.strokeStyle = 'rgba(176,192,200,0.22)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (const d of drops) {
        d.y += d.v * dt
        d.x += d.v * dt * 0.12
        if (d.y > bottom) {
          d.y = -12
          d.x = left + Math.random() * span
        }
        ctx.moveTo(d.x * sx, d.y * sy)
        ctx.lineTo((d.x + 1.6) * sx, (d.y + 11) * sy)
      }
      ctx.stroke()
      ctx.restore()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
}
