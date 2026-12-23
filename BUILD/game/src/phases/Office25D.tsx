// 2304 室 2.5D 辦公室（M1.8）：全螢幕電影視口。
// L0 雨夜城市 → 窗外雨絲（置於透明拱窗後方，由室內底圖像素級自動遮擋，絕不淋到電腦螢幕！）→ L1 室內實繪底圖 → L2 透視行走層 → L3 冷墨藍暗角。
// 浮動 HUD：透明漸層 TopBar、左上目標、左下操作提示、下中電影字幕（無人說話時完全淡出）。
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { ASSET, MediaImage, hasMedia } from '../components/Media'
import { Subtitles } from '../components/Comms'
import { DialogueStage } from '../components/DialogueStage'
import { NPC_SPOT, OfficeNpc } from '../components/OfficeNpc'
import { TopBar } from '../components/TopBar'
import { useEngine, useSequence } from '../engine'
import { Office3DLayer, useOffice3D } from '../office3d/OfficeLayer'

export type P = { x: number; y: number }
type Rect = { x: number; y: number; w: number; h: number }
// 邏輯座標＝底圖 1920×1080 ÷ 1.92
export const W = 1000
export const H = 562.5

// 可行走區（對齊 bg_office_room_clean.webp）：北側平台走道 → 寬幅中央樓梯 → 下層地板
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
export const Y_TOP = 172
export const Y_BOTTOM = 552

const inRect = (p: P, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
export const walkable = (p: P) => WALK.some((r) => inRect(p, r)) && !BLOCK.some((r) => inRect(p, r))
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y)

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

export function nearestWalkable(p: P, maxD = 120): P | null {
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

export function planPath(from: P, to: P): P[] {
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
  const [phoneState, setPhoneState] = useState<'idle' | 'ringing' | 'done'>('idle')
  const [docModal, setDocModal] = useState<null | 'doc02' | 'doc03' | 'milo'>(null)
  const [miloTopic, setMiloTopic] = useState<number>(0)
  const [chairReady, setChairReady] = useState(mode === 'epilogue')
  const chairReadyRef = useRef(chairReady)
  chairReadyRef.current = chairReady
  const [coatTaken, setCoatTaken] = useState(false)
  const [frame, setFrame] = useState(0)
  const [stageW, setStageW] = useState(1280)
  const stageCtl = useAnimationControls()
  const stageRef = useRef<HTMLDivElement>(null)
  const o3 = useOffice3D(mode === 'arrive')
  const lockRef = useRef(false)
  const phoneAnsweredRef = useRef<(() => void) | null>(null)
  // 便條、對話紀錄或收尾文件彈窗開著時鎖定 WASD／E／點地面
  const modalRef = useRef(false)
  modalRef.current = noteOpen || logOpen || !!docModal

  const hotspots: Hotspot[] = useMemo(
    () =>
      mode === 'arrive'
        ? [{ id: 'chair', at: { x: 508, y: 156 }, approach: { x: 508, y: 186 }, label: '入座' }]
        : [
            ...(phoneState === 'ringing' ? [{ id: 'phone', at: { x: 432, y: 152 }, approach: { x: 432, y: 186 }, label: '接聽來電：賴納' }] : []),
            { id: 'coat', at: { x: 540, y: 150 }, approach: { x: 540, y: 186 }, label: coatTaken ? '外套（已拿）' : '拿外套' },
            { id: 'wall', at: { x: 490, y: 300 }, approach: { x: 490, y: 370 }, label: '情報板・證物單' },
            { id: 'roster', at: { x: 205, y: 292 }, approach: { x: 280, y: 332 }, label: '夜間值勤表' },
            { id: 'coffee', at: { x: 96, y: 368 }, approach: { x: 146, y: 392 }, label: '咖啡機' },
            { id: 'milo', at: { x: 822, y: 282 }, approach: NPC_SPOT.milo.approach, label: '跟米洛聊兩句' },
            { id: 'elevator', at: { x: 915, y: 440 }, approach: { x: 905, y: 528 }, label: '進電梯' },
          ],
    [mode, coatTaken, phoneState],
  )
  const nearest =
    hotspots
      .filter((h) => dist(vera, h.approach) < 44)
      .sort((a, b) => dist(vera, a.approach) - dist(vera, b.approach))[0] ?? null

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
        await s.say('CH1_009b', 'CH1_009c')
        setIntroDone(true)
        await s.wait(15000)
        if (!lockRef.current) await s.sayAuto('CH1_010')
      } else {
        await s.wait(700)
        await s.say('CH1_093')
        await s.wait(500)
        setPhoneState('ringing')
        audio.phoneRing()
        // 等玩家親自走去工作站接起賴納的電話
        await s.until(new Promise<void>((res) => (phoneAnsweredRef.current = res)))
        setPhoneState('done')
        await s.say('CH1_094', 'CH1_095', 'CH1_096')
        setIntroDone(true)
        await s.wait(45000)
        setToast('右螢幕亮了一次｜奧斯卡：咖啡館的咖啡機壞了，我留了一張紙條給老闆。')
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
      if (id === 'phone') {
        setInfo(null)
        phoneAnsweredRef.current?.()
        phoneAnsweredRef.current = null
        return
      }
      if (id === 'coat') {
        if (!coatTaken) {
          setCoatTaken(true)
          patch({ tookCoat: true })
        }
        setInfo('墨藍呢絨外套。今晚她原本只是上樓拿回這件衣服的。')
        return
      }
      if (id === 'wall') {
        setInfo(null)
        setDocModal('doc03')
        return
      }
      if (id === 'roster') {
        setInfo(null)
        setDocModal('doc02')
        return
      }
      if (id === 'coffee') {
        setInfo('咖啡機水箱邊緣結了一圈白白的鈣質水垢，少說三個月沒清過。旁邊的咖啡罐只剩不到兩匙。')
        return
      }
      if (id === 'milo') {
        if (mode === 'arrive') {
          if (chairReadyRef.current) setInfo('米洛朝北側平台抬了抬下巴：「三聯螢幕都替妳開好了，快上去坐。」')
          return
        }
        setInfo(null)
        setMiloTopic(0)
        setDocModal('milo')
        return
      }
      if (id === 'elevator') {
        if (mode !== 'arrive' && phoneState === 'idle') {
          setInfo('先聽米洛把話說完。')
          return
        }
        if (phoneState === 'ringing') {
          setInfo('桌上的內線電話還在響，先接一下賴納處長再走吧。')
          return
        }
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
    [coatTaken, eng, go, mode, patch, phoneState, say, stageCtl],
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

  // ---------------------------------------------------------------- 輸入
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && docModal) {
        setDocModal(null)
        return
      }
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
        if (h) void interactRef.current(h.id)
      }
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [hotspots, interact, docModal])

  useEffect(() => {
    if (noteOpen || logOpen || docModal) {
      keys.current.clear()
      pathRef.current = []
      pendingRef.current = null
    }
  }, [noteOpen, logOpen, docModal])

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
              void interactRef.current(id)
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
      : phoneState === 'ringing'
        ? '工作站的內線電話在響：接聽賴納處長來電'
        : introDone
          ? '自由看看辦公室・搭電梯結束今晚值班'
          : '值班收尾'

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
          {!o3.live && <RainCanvas />}
          {/* L1 室內實繪底圖（三扇拱窗具真透明 Alpha） */}
          <MediaImage path={ASSET.officeRoom} alt="2304 室" className="absolute inset-0 h-full w-full object-cover" fallback={<RoomPlaceholder lit={lit} />} />
          {/* 2.5D 畫面層：蓋在平面底圖上，畫房間、窗外、艾達與米洛；退回平面時整層不在 */}
          <Office3DLayer view={o3} pos={vera} walking={walking} frame={frame} facing={facing} />
          {lit && <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(55% 45% at 78% 62%, rgba(214,206,190,0.05), transparent 70%)' }} />}
          {/* L2 透視行走層：菱形熱點 */}
          {hotspots.map((h) => {
            const near = nearest?.id === h.id
            const locked = h.id === 'chair' && !chairReady
            const urgent = h.id === 'phone'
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
                    borderColor: urgent ? '#D79563' : near ? '#D6CEBE' : 'rgba(214,206,190,0.5)',
                    background: urgent ? 'rgba(215,149,99,0.4)' : near ? 'rgba(214,206,190,0.22)' : 'transparent',
                  }}
                  animate={locked ? { opacity: 0.3 } : urgent ? { scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] } : { opacity: [0.5, 1, 0.5] }}
                  transition={locked ? { duration: 0.3 } : { repeat: Infinity, duration: urgent ? 1.1 : 2.4 }}
                />
                <AnimatePresence>
                  {(near || urgent) && !locked && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap bg-[#111A22]/90 px-2.5 py-0.5 text-[12px] text-[#E4DFD4] shadow-md"
                      data-testid="hotspot-label"
                    >
                      <span className="mr-1 font-mono text-[#D79563]">[E]</span>
                      {h.label}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
          {/* CH1 開場與收尾：米洛站在東側技術台旁，點他本人就能互動 */}
          <OfficeNpc kind="milo" stageW={stageW} in3d={o3.live} onTalk={() => walkTo(NPC_SPOT.milo.approach, 'milo')} />
          <div
            className="absolute"
            style={{
              left: `${(vera.x / W) * 100}%`,
              top: `${(vera.y / H) * 100}%`,
              transform: `translate(-50%, -94%) scale(${scale})`,
              transformOrigin: '50% 94%',
              zIndex: Math.round(vera.y),
              opacity: o3.live ? 0 : undefined, // 2.5D 開著時由場景畫，這裡只留位置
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
      {/* 《逆轉裁判》風左右半身大立繪對話舞台（與 CH2 統一） */}
      <DialogueStage placeOf={(sp) => (sp === 'MILO' ? '技術台' : sp === 'RAINER' ? '內線來電' : undefined)} />
      <div
        className={`pointer-events-none absolute bottom-4 left-5 z-30 text-[11.5px] leading-snug text-[#8FA1AB] transition-[opacity,transform] duration-500 ${subActive ? '-translate-y-3 opacity-0' : hasWalked ? 'opacity-40' : 'opacity-90'}`}
        data-testid="office-hint"
      >
        WASD／方向鍵移動 ・ 點地面自動走過去 ・ 靠近菱形標記按 <span className="font-mono text-[#D6CEBE]">E</span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[55] flex justify-center px-4">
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
          className="absolute right-4 top-16 z-40 max-w-xs cursor-pointer bg-[#111A22]/94 px-3.5 py-2 text-[13px] text-[#E4DFD4] shadow-xl"
          onClick={() => setToast(null)}
        >
          {toast}
        </div>
      )}
      {/* ------------------------------------------------ 收尾文件與米洛閒聊（實體紙感，零 AI 直線） */}
      <AnimatePresence>
        {docModal && (
          <motion.div
            key={docModal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C131A]/75 px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDocModal(null)}
          >
            {docModal === 'doc02' && (
              <motion.div
                role="dialog"
                aria-label="DOC-02 夜間值勤表"
                className="w-[min(540px,92vw)] px-8 py-7 text-[#242D35] shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
                style={{ background: '#E2DAC9' }}
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 14, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-baseline justify-between border-b border-[#242D35]/20 pb-2">
                  <span className="font-serif-tc text-[17px] font-bold tracking-[0.2em]">二三零四室・夜間值勤表</span>
                  <span className="font-mono text-[11px] text-[#5B473C]">十一月第三週</span>
                </div>
                <div className="mt-4 space-y-2.5 font-serif-tc text-[14.5px] leading-relaxed">
                  <div className="flex justify-between border-b border-[#242D35]/10 pb-1.5 text-[#58636C]">
                    <span>11/18（三） 21:00–02:00</span>
                    <span>提奧多・布拉斯克 ／ 米洛</span>
                  </div>
                  <div className="flex justify-between border-b border-[#242D35]/10 pb-1.5">
                    <span>11/19（四） 21:00–02:00</span>
                    <span>
                      <s className="mr-2 text-[#6F7880]">提奧多</s>
                      <span className="font-bold text-[#7A2926]">艾達・柯倫（臨時接線）</span>
                    </span>
                  </div>
                  <div className="flex justify-between pb-1">
                    <span>11/20（五） 19:00</span>
                    <span className="font-bold">全員簡報・子午線號記憶卡（賴納親批）</span>
                  </div>
                </div>
                <p className="mt-4 text-[12.5px] leading-relaxed text-[#4F5A62]">
                  鉛筆註記（米洛筆跡）：提奧多在市立醫院 408 病房，手術順利。安布拉那個缺角馬克杯我先幫他收在技術台抽屜。
                </p>
                <div className="mt-5 text-right text-[11.5px] text-[#5B473C]">
                  <button className="underline underline-offset-4 hover:text-[#1D252D]" onClick={() => setDocModal(null)}>
                    合上值勤表（Esc）
                  </button>
                </div>
              </motion.div>
            )}
            {docModal === 'doc03' && (
              <motion.div
                role="dialog"
                aria-label="DOC-03 證物登記單"
                className="w-[min(540px,92vw)] px-8 py-7 text-[#242D35] shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
                style={{ background: '#E2DAC9' }}
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 14, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-baseline justify-between border-b border-[#242D35]/20 pb-2">
                  <span className="font-serif-tc text-[17px] font-bold tracking-[0.2em]">證物登記單・鐘樓站案</span>
                  <span className="font-mono text-[11px] text-[#7A2926]">待解封</span>
                </div>
                <dl className="mt-4 space-y-2.5 text-[14px] leading-relaxed">
                  <div className="grid grid-cols-[96px_1fr] gap-2">
                    <dt className="font-serif-tc text-[#5B473C]">入庫物品</dt>
                    <dd>深墨藍大額賭場籌碼牌一枚（中空改裝）、微型記憶卡一張</dd>
                  </div>
                  <div className="grid grid-cols-[96px_1fr] gap-2">
                    <dt className="font-serif-tc text-[#5B473C]">背蓋徽記</dt>
                    <dd>一條垂直經線貫穿遠洋郵輪剪影——奧斯卡確認為「子午線號」（羅許名下）</dd>
                  </div>
                  <div className="grid grid-cols-[96px_1fr] gap-2">
                    <dt className="font-serif-tc text-[#5B473C]">取得時間</dt>
                    <dd>11 月 19 日 22:04（{eng.gs.wrongFirst ? '車門口補救得手' : '首次指定命中'}，{eng.gs.arrival ?? '22:14'} 抵達安全點）</dd>
                  </div>
                  <div className="grid grid-cols-[96px_1fr] gap-2">
                    <dt className="font-serif-tc text-[#5B473C]">記憶卡內容</dt>
                    <dd className="text-[#7A2926]">留待明晚 19:00 簡報由分析科接手拆解</dd>
                  </div>
                </dl>
                <div className="mt-5 text-right text-[11.5px] text-[#5B473C]">
                  <button className="underline underline-offset-4 hover:text-[#1D252D]" onClick={() => setDocModal(null)}>
                    收好登記單（Esc）
                  </button>
                </div>
              </motion.div>
            )}
            {docModal === 'milo' && (
              <motion.div
                role="dialog"
                aria-label="與米洛對話"
                className="w-[min(580px,92vw)] bg-[#141D26] px-7 py-6 text-[#E5DDD0] shadow-[0_24px_60px_rgba(0,0,0,0.82)]"
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 14, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-baseline justify-between pb-3">
                  <span className="font-serif-tc text-[17px] font-bold tracking-[0.2em] text-[#F2ECE0]">米洛・技術台邊</span>
                  <span className="text-[12px] text-[#8E9BA3]">他正把提奧多的安布拉缺角杯收進抽屜</span>
                </div>
                <div className="flex flex-wrap gap-2 pb-4">
                  {['提奧多的那條歪線', '奧斯卡這個人', '你不早點回家嗎？'].map((title, idx) => (
                    <button
                      key={title}
                      onClick={() => setMiloTopic(idx)}
                      className={`px-3 py-1.5 font-serif-tc text-[13px] tracking-[0.06em] transition-colors ${
                        miloTopic === idx ? 'bg-[#E2DAC9] font-bold text-[#1D252D]' : 'bg-[#1D2834] text-[#C8C0B2] hover:bg-[#243240]'
                      }`}
                    >
                      {title}
                    </button>
                  ))}
                </div>
                <div className="min-h-[112px] bg-[#0E151C] px-5 py-4 text-[14.5px] leading-[1.8] text-[#E5DDD0]">
                  {miloTopic === 0 && (
                    <p>
                      「妳有沒有看到便條最底下「22:04 七號」後面那條歪掉的線？他寫到那裡突然彎下腰。救護員來的時候他還抓著那張紙不放，一直說奧斯卡還在3 號月台淋雨，還好妳剛好回來拿外套。」
                    </p>
                  )}
                  {miloTopic === 1 && (
                    <p>
                      「奧斯卡以前在安布拉飯店當了十幾年的禮賓，跟提奧多搭檔最久。妳只要跟他說「你決定」，他一定會選對別人最方便的那條路，都不太顧自己。
                      {eng.gs.wrongFirst
                        ? '剛才車門口那麼趕，他摸錯人還記得把東西塞回人家口袋，真是拿他沒辦法。'
                        : '聽他剛才跟妳開玩笑的口氣，應該已經把妳當自己人了。'}
                      」
                    </p>
                  )}
                  {miloTopic === 2 && (
                    <p>
                      「我等雨小一點再走。處長說明天晚上七點開會，我要先把3 號月台的監視器畫面備份好。妳別忘了把椅子上的外套拿走，明天見，艾達。」
                    </p>
                  )}
                </div>
                <div className="mt-4 text-right text-[12px] text-[#8E9BA3]">
                  <button className="underline underline-offset-4 hover:text-[#F2ECE0]" onClick={() => setDocModal(null)}>
                    先忙你的吧（Esc）
                  </button>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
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

export function VeraSprite({ frame, walking, facing, height }: { frame: number; walking: boolean; facing: 1 | -1; height: number }) {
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

export function CitySkyline() {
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

export function RoomPlaceholder({ lit }: { lit: boolean }) {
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

export function RainCanvas() {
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
