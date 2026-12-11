// CH2 的 2304 室 2.5D 場景（重用 CH1 視差底圖、雨絲與尋路）：
// brief＝第一幕簡報（簡報桌 → 紙本 → 擴音電話 → 情報牆釘照片 → 入座）；
// notebook＝第三幕（醫院麻醉電話 → 提奧多的抽屜 → 檔案籠第三格 → 入座）。
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { ChoiceArea, Subtitles } from '../../components/Comms'
import { ASSET, MediaImage, hasMedia } from '../../components/Media'
import { DialogueStage } from '../../components/DialogueStage'
import { NPC_SPOT, OfficeNpc } from '../../components/OfficeNpc'
import { TopBar } from '../../components/TopBar'
import { ABORT, Seq, useEngine, useSequence } from '../../engine'
import type { Ch2State } from '../../engine'
import { CitySkyline, H, RainCanvas, RoomPlaceholder, VeraSprite, W, Y_BOTTOM, Y_TOP, dist, nearestWalkable, planPath, walkable } from '../../phases/Office25D'
import type { P } from '../../phases/Office25D'
import { hasSp2, sp2 } from './data'
import { DrawerSvg, PhoneSvg } from './Plates'

interface Hotspot {
  id: string
  at: P
  approach: P
  label: string
  locked?: boolean
  urgent?: boolean
}

type Modal = null | 'papers' | 'wall' | 'drawer' | 'cage' | 'tax'


export function Ch2Office({ mode }: { mode: 'brief' | 'notebook' }) {
  const eng = useEngine()
  const { go, patch, noteOpen, logOpen } = eng
  const engRef = useRef(eng)
  engRef.current = eng
  const ch2 = eng.gs.ch2
  const setCh2 = useCallback((p: Partial<Ch2State>) => patch((g) => ({ ch2: { ...g.ch2, ...p } })), [patch])

  const [vera, setVera] = useState<P>(mode === 'brief' ? { x: 905, y: 530 } : { x: 508, y: 188 })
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
  const stageCtl = useAnimationControls()
  const lockRef = useRef(false)
  const busyRef = useRef(false)
  const [busy, setBusyState] = useState(false)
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
  const [modal, setModal] = useState<Modal>(null)
  const modalRef = useRef(false)
  modalRef.current = noteOpen || logOpen || !!modal
  const [seated, setSeated] = useState(false)
  const [floorMark, setFloorMark] = useState<{ x: number; y: number; k: number } | null>(null)
  useEffect(() => {
    if (!floorMark) return
    const t = window.setTimeout(() => setFloorMark((m) => (m && m.k === floorMark.k ? null : m)), 560)
    return () => window.clearTimeout(t)
  }, [floorMark])

  // 第一幕進度
  const [briefDone, setBriefDone] = useState(false)
  const [speaker, setSpeaker] = useState(false)
  const [pinned, setPinned] = useState<number[]>([])
  const papersClosed = useRef<(() => void) | null>(null)
  // 第三幕進度
  const [call, setCall] = useState<'ringing' | 'open' | 'held' | null>(mode === 'notebook' ? 'ringing' : null)
  const [callDone, setCallDone] = useState(false)
  const [drawer, setDrawer] = useState<'shut' | 'stuck' | 'lifted' | 'open'>('shut')
  const [hasKey, setHasKey] = useState(false)
  const [blue, setBlue] = useState(false)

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
  const chairReady = mode === 'brief' ? briefDone && ch2.wall : blue
  // 依進度高亮「下一步主目標」：desk → wall → chair／drawer → cage → chair
  const nextId = mode === 'brief' ? (!briefDone ? 'desk' : !ch2.wall ? 'wall' : 'chair') : !callDone ? null : !hasKey ? 'drawer' : !blue ? 'cage' : 'chair'

  const hotspots: Hotspot[] = useMemo(() => {
    const coatAt: Hotspot = tookCoat
      ? { id: 'coat', at: { x: 560, y: 150 }, approach: { x: 570, y: 186 }, label: '椅背上的外套' }
      : { id: 'coat', at: { x: 794, y: 470 }, approach: { x: 760, y: 522 }, label: '門口衣架上的外套' }
    if (mode === 'brief')
      return [
        { id: 'desk', at: { x: 486, y: 442 }, approach: { x: 486, y: 528 }, label: briefDone ? '簡報桌（紙本）' : '簡報桌：處長在等', urgent: nextId === 'desk' },
        { id: 'wall', at: { x: 490, y: 300 }, approach: { x: 520, y: 371 }, label: ch2.wall ? '情報牆' : '情報牆：釘上照片', locked: !briefDone, urgent: nextId === 'wall' },
        { id: 'mug', at: { x: 440, y: 152 }, approach: { x: 440, y: 186 }, label: '桌上的白瓷杯' },
        { id: 'chair', at: { x: 508, y: 156 }, approach: { x: 508, y: 186 }, label: '入座', locked: !chairReady, urgent: nextId === 'chair' },
        coatAt,
        { id: 'coffee', at: { x: 96, y: 368 }, approach: { x: 146, y: 392 }, label: '咖啡機' },
        { id: 'milo', at: { x: 822, y: 282 }, approach: NPC_SPOT.milo.approach, label: '米洛' },
      ]
    return [
      { id: 'drawer', at: { x: 600, y: 156 }, approach: { x: 600, y: 186 }, label: hasKey ? '提奧多的抽屜（已開）' : '提奧多的抽屜', locked: !callDone, urgent: nextId === 'drawer' },
      { id: 'cage', at: { x: 150, y: 292 }, approach: { x: 200, y: 360 }, label: blue ? '檔案籠（已取）' : '檔案籠第三格', locked: !callDone || !hasKey, urgent: nextId === 'cage' },
      { id: 'chair', at: { x: 508, y: 156 }, approach: { x: 508, y: 186 }, label: '入座', locked: !chairReady, urgent: nextId === 'chair' },
      { id: 'mug', at: { x: 440, y: 152 }, approach: { x: 440, y: 186 }, label: '桌上的白瓷杯' },
      { id: 'milo', at: { x: 822, y: 282 }, approach: NPC_SPOT.milo.approach, label: '米洛' },
    ]
  }, [mode, briefDone, ch2.wall, chairReady, tookCoat, hasKey, blue, callDone, nextId])
  const nearest =
    hotspots
      .filter((h) => dist(vera, h.approach) < 44)
      .sort((a, b) => dist(vera, a.approach) - dist(vera, b.approach))[0] ?? null

  // ---------------------------------------------------------------- 進場演出
  useSequence(
    async (s) => {
      audio.setRain('indoor')
      introRef.current = true
      try {
      if (mode === 'brief') {
        audio.elevatorDing()
        await s.wait(900)
        // 米洛迎上來：一進門就知道今晚要做什麼
        await s.say('CH2_002b', 'CH2_002c', 'CH2_002d')
        setInfo('處長在中間簡報桌等妳。')
      } else {
        stageCtl.set({ scale: 2.35 })
        await s.wait(80)
        await stageCtl.start({ scale: 1, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } })
        audio.phoneRing()
        await s.wait(900)
        setCall('open')
        await s.say('CH2_041', 'CH2_042', 'CH2_043', 'CH2_044', 'CH2_045', 'CH2_046', 'CH2_047', 'CH2_048', 'CH2_049')
        setCall('held')
        setCallDone(true)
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
      const e = engRef.current
      if ((busyRef.current || introRef.current || e.speaking || e.awaiting || !!e.choice) && id !== 'coffee' && id !== 'coat') {
        setInfo('等這段話說完。')
        return
      }
      if (id === 'chair') {
        if (!chairReady) {
          setInfo(mode === 'brief' ? (briefDone ? '先把照片釘上情報牆。' : '處長在簡報桌等妳。') : !callDone ? '電話還沒講完。' : !hasKey ? '先打開右手邊提奧多的抽屜，拿檔案籠鑰匙。' : '先去檔案籠拿藍色筆記本。')
          return
        }
        lockRef.current = true
        setInfo(null)
        eng.clearLine()
        setSeated(true)
        void stageCtl.start({ scale: 2.35, transition: { duration: 0.6, ease: [0.65, 0, 0.35, 1] } }).then(() => go(mode === 'brief' ? 'CH2_WS_KESTREL' : 'CH2_WS_CALIB'))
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
          run(async (s) => {
            await s.say(briefDone ? 'CH2_006' : 'CH2_002d')
          })
        } else if (blue) {
          run(async (s) => {
            await s.say('CH2_052')
          })
        } else setInfo(!hasKey ? '米洛朝提奧多的座位抬了抬下巴：鑰匙一向收在那個會卡住的抽屜裡。' : '米洛指了指西側檔案室：第三格，藍色那本。')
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
      // ---------------- 第一幕
      if (id === 'desk') {
        setInfo(null)
        if (briefDone) {
          setModal('papers')
          return
        }
        run(async (s) => {
          await s.say('CH2_003')
          const b = (await s.ask([
            { id: 'A', label: '「還不知道。」', sub: '老實說：二十分鐘前它才印出來' },
            { id: 'B', label: '「東西是真的。準不準是另一回事。」', sub: '先分開「真」和「準」' },
            { id: 'C', label: '「真不真、危不危險，是兩個問題。」', sub: '兩件事都要回答' },
          ])) as 'A' | 'B' | 'C'
          setCh2({ brief: b })
          await s.say(`CH2_004${b}`, 'CH2_005', 'CH2_006')
          setModal('papers')
          await s.until(new Promise<void>((res) => (papersClosed.current = res)))
          await s.say('CH2_007', 'CH2_008', 'CH2_009')
          setSpeaker(true)
          audio.uiTick()
          await s.say('CH2_010')
          // 擴音那頭：蒸氣熨斗嘶一聲
          audio.steamHiss()
          await s.say('CH2_011', 'CH2_012', 'CH2_013')
          audio.steamHiss()
          await s.say('CH2_014', 'CH2_015', 'CH2_016', 'CH2_017')
          const f = (await s.ask(
            [
              { id: 'A', label: '「羅許記得你嗎？」' },
              { id: 'B', label: '「船上你認識誰？」' },
              { id: 'C', label: '「夠了，去燙你的襯衫。」' },
            ],
            '追問奧斯卡（擴音中）',
          )) as 'A' | 'B' | 'C'
          setCh2({ follow: f })
          await s.say(`CH2_018${f}`)
          setSpeaker(false)
          setBriefDone(true)
          setInfo('情報牆空著三個圖釘位。')
        })
        return
      }
      if (id === 'wall') {
        if (!briefDone) {
          setInfo('先聽處長要什麼。')
          return
        }
        setInfo(null)
        setModal('wall')
        return
      }
      // ---------------- 第三幕
      if (id === 'drawer') {
        if (!callDone) {
          setInfo('電話還沒講完。')
          return
        }
        if (hasKey) {
          setInfo('抽屜裡只剩迴紋針和那條沒拆的口香糖。')
          return
        }
        if (drawer === 'shut') {
          audio.uiTick()
          setDrawer('stuck')
          setInfo('抽屜卡住了——記得提奧多說要往上抬再拉。再按 E，或點下方按鈕。')
          return
        }
        // 卡住時再按 E：依序「往上抬起」→「向外拉開」
        if (drawer === 'stuck') {
          liftDrawer()
          return
        }
        if (drawer === 'lifted') {
          pullDrawer()
          return
        }
        if (drawer === 'open') setModal('drawer')
        return
      }
      if (id === 'cage') {
        if (!callDone) {
          setInfo('電話還沒講完。')
          return
        }
        if (!hasKey) {
          setInfo('檔案籠鎖著。鑰匙在提奧多的抽屜。')
          return
        }
        if (blue) {
          setInfo('第三格只剩綠色那本。提奧多說了不要看。')
          return
        }
        setInfo(null)
        setModal('cage')
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hotspots, chairReady, mode, briefDone, callDone, eng, go, stageCtl, ch2.mug, setCh2, run, hasKey, drawer, blue],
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

  // ---------------------------------------------------------------- 輸入與行走迴圈（同 CH1 規格：WASD／點地面／E）
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modal && modal !== 'wall') {
        closeModal()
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
  }, [noteOpen, logOpen, modal])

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

  const closeModal = () => {
    const m = modal
    setModal(null)
    if (m === 'papers') {
      papersClosed.current?.()
      papersClosed.current = null
    }
  }

  // ---------------------------------------------------------------- 牆面、抽屜、檔案籠動作
  const pin = (i: number) => {
    if (pinned.includes(i)) return
    audio.plaqueSnap()
    const next = [...pinned, i]
    setPinned(next)
    if (next.length === 3)
      run(async (s) => {
        // 讓米洛的便條掛上去，看一眼，再自然收起情報牆，處長才開口（字幕不再被彈窗壓住）
        await s.wait(1700)
        setCh2({ wall: true })
        setModal(null)
        await s.wait(350)
        await s.say('CH2_020')
        setInfo('照片都釘好了。工作站的椅子在北側平台。')
      })
  }
  const liftDrawer = () => {
    audio.uiTick()
    setDrawer('lifted')
  }
  const pullDrawer = () => {
    audio.plaqueSnap()
    setDrawer('open')
    setInfo(null)
    setModal('drawer')
  }
  const takeKey = () => {
    audio.uiTick()
    setHasKey(true)
    setModal(null)
    setInfo('黃銅鑰匙到手。檔案籠在西側檔案室。')
  }
  const openGreen = () => {
    setModal('tax')
    if (!ch2.green) {
      setCh2({ green: true })
      run(async (s) => {
        await s.say('CH2_050')
      })
    }
  }
  const takeBlue = () => {
    audio.uiTick()
    setBlue(true)
    setModal(null)
    run(async (s) => {
      await s.say('CH2_051', 'CH2_052')
      setInfo('藍色筆記本掃進終端了。回座位。')
    })
  }

  // ---------------------------------------------------------------- 視覺
  const scale = 0.72 + (0.28 * (vera.y - Y_TOP)) / (Y_BOTTOM - Y_TOP)
  const parallax = (vera.x / W - 0.5) * -28
  const subActive = !!eng.line && (eng.speaking || eng.awaiting)
  const goal =
    mode === 'brief'
      ? !briefDone
        ? '走到簡報桌：處長要一句話'
        : !ch2.wall
          ? '到情報牆，把三張照片釘上去'
          : '回北側平台入座：二十分鐘'
      : !callDone
        ? '市立醫院外科病房來電'
        : !hasKey
          ? '打開提奧多的抽屜，拿檔案籠鑰匙'
          : !blue
            ? '檔案籠第三格：藍色那本'
            : '回座位'
  const clock = mode === 'brief' ? (briefDone ? '19:14' : '19:00') : callDone ? '20:12' : '20:05'

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#111A22] select-none" data-testid="ch2-office" data-mode={mode}>
      <div className="absolute left-1/2 top-1/2" style={{ width: 'min(max(100vw, calc(100vh * 16 / 9)), 111vw)', aspectRatio: '16 / 9', transform: 'translate(-50%, -50%)' }}>
        <motion.div
          ref={stageRef}
          animate={stageCtl}
          initial={{ scale: mode === 'notebook' ? 2.35 : 1, opacity: 1 }}
          style={{ transformOrigin: '50.8% 28%' }}
          className="relative h-full w-full cursor-pointer overflow-hidden"
          onClick={onStageClick}
          data-testid="ch2-office-stage"
        >
          <div className="absolute inset-0" style={{ transform: `translateX(${parallax}px)` }}>
            <MediaImage path={ASSET.officeCity} alt="窗外雨夜城市" className="absolute -left-[2%] top-0 h-[24%] w-[104%] object-cover" fallback={<CitySkyline />} />
          </div>
          <RainCanvas />
          <MediaImage path={ASSET.officeRoom} alt="2304 室" className="absolute inset-0 h-full w-full object-cover" fallback={<RoomPlaceholder lit />} />
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(40% 32% at 49% 78%, rgba(214,190,150,0.07), transparent 70%)' }} />
          {/* 情報牆已釘上的照片：只留低調的小圖釘，不在牆面畫突兀的白矩形 */}
          {mode === 'brief' && pinned.length > 0 && (
            <div className="pointer-events-none absolute flex justify-between" style={{ left: '43.5%', top: '48.2%', width: '9.5%', zIndex: 300 }} data-testid="wall-pins">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="block h-[7px] w-[7px] rounded-full transition-opacity duration-500"
                  style={{ background: '#7A2926', boxShadow: '0 1px 2px rgba(0,0,0,0.7)', opacity: pinned.includes(i) ? 0.85 : 0, transform: `translateY(${[0, -2, 1][i]}px)` }}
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
          {mode === 'brief' && <OfficeNpc kind="rainer" stageW={stageW} glow={nextId === 'desk'} onTalk={() => walkTo(NPC_SPOT.rainer.approach, 'desk')} />}
          <OfficeNpc kind="milo" stageW={stageW} onTalk={() => walkTo(NPC_SPOT.milo.approach, 'milo')} />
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
      <TopBar floating />
      <div className="pointer-events-none absolute left-6 top-14 z-30 max-w-[44vw]">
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

      {/* 右上：擴音電話／醫院通話狀態 */}
      <div className="pointer-events-none absolute right-5 top-14 z-30 flex flex-col items-end gap-2">
        <AnimatePresence>
          {speaker && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 bg-[#111A22]/92 px-3 py-1.5 shadow-lg" data-testid="speakerphone">
              <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#6E9481]" animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} />
              <span className="font-serif-tc text-[12.5px] tracking-[0.15em] text-[#E4DFD4]">擴音中・奧斯卡</span>
              <span className="text-[11px] text-[#8E9BA3]">白鴿洗衣店樓上</span>
            </motion.div>
          )}
          {call && (
            <HospitalCall key="call" state={call} />
          )}
        </AnimatePresence>
      </div>

      {/* 《逆轉裁判》風左右半身大立繪對話舞台（取代左下 96px 小方框；缺圖退回肖像大相框／剪影） */}
      <DialogueStage placeOf={(sp) => (sp === 'OSCAR' && speaker ? '擴音・洗衣店樓上' : sp === 'TEODOR' ? '市立醫院・聽筒' : sp === 'RAINER' ? '簡報桌' : sp === 'MILO' ? '技術台' : undefined)} />
      <div
        className={`pointer-events-none absolute bottom-4 left-5 z-30 text-[11.5px] leading-snug text-[#8FA1AB] transition-[opacity,transform] duration-500 ${subActive ? '-translate-y-3 opacity-0' : hasWalked ? 'opacity-40' : 'opacity-90'}`}
        data-testid="office-hint"
      >
        WASD／方向鍵移動 ・ 點地面自動走過去 ・ 靠近菱形標記按 <span className="font-mono text-[#D6CEBE]">E</span>
      </div>
      {/* 字幕層高於紙感彈窗（z-50）：情報牆、綠本開著時也看得到、點得到 */}
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[55] flex justify-center px-4">
        <div className="pointer-events-auto w-[min(860px,90vw)]">
          <Subtitles variant="overlay" />
        </div>
      </div>
      {/* 三選一 */}
      {eng.choice && (
        <div className="absolute bottom-[112px] right-6 z-40 w-[min(380px,34vw)] bg-[#111A22]/94 p-3 shadow-2xl" data-testid="office-choice">
          <ChoiceArea />
        </div>
      )}
      {/* 抽屜兩段式 */}
      <AnimatePresence>
        {mode === 'notebook' && (drawer === 'stuck' || drawer === 'lifted') && nearest?.id === 'drawer' && !modal && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute bottom-[112px] left-1/2 z-40 flex -translate-x-1/2 gap-2" data-testid="drawer-steps">
            <button className="choice !w-auto px-5" disabled={drawer !== 'stuck'} onClick={liftDrawer} data-testid="drawer-lift">
              ① 往上抬起
            </button>
            <button className="choice choice-accent !w-auto px-5" disabled={drawer !== 'lifted'} onClick={pullDrawer} data-testid="drawer-pull">
              ② 向外拉開
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {info && !modal && (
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

      {/* ------------------------------------------------ 實體紙感彈窗 */}
      <AnimatePresence>
        {modal && (
          <motion.div
            key={modal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C131A]/75 px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              // 有台詞時點背景＝推進字幕；沒台詞才收起彈窗（情報牆除外）
              const e = engRef.current
              if (e.speaking || e.awaiting) e.skipLine()
              else if (modal !== 'wall') closeModal()
            }}
          >
            {modal === 'papers' && <PapersSheet onClose={closeModal} />}
            {modal === 'wall' && <WallBoard pinned={pinned} onPin={pin} done={ch2.wall} busy={busy} onClose={() => setModal(null)} />}
            {modal === 'drawer' && (
              <Sheet title="提奧多的抽屜" tag="往上抬，再拉" onClose={closeModal} wide>
                <div className="relative h-[230px] overflow-hidden" data-testid="drawer-art">
                  <MediaImage
                    path={ASSET.illustration('il_sp2_07_drawer_open')}
                    alt="提奧多的抽屜：黃銅鑰匙、迴紋針、口香糖"
                    className="h-full w-full object-cover object-bottom"
                    fallback={<DrawerSvg dice={false} />}
                  />
                </div>
                <p className="mt-3 text-[14px] leading-relaxed">一把黃銅鑰匙、一整盒迴紋針、一條沒拆的口香糖。鑰匙圈上貼著膠帶，提奧多的字：「籠」。</p>
                <div className="mt-4 text-right">
                  <button className="choice choice-accent !w-auto px-5" onClick={takeKey} data-testid="take-key">
                    取走黃銅鑰匙
                  </button>
                </div>
              </Sheet>
            )}
            {modal === 'cage' && (
              <Sheet title="檔案籠・第三格" tag="鑰匙：籠" onClose={closeModal} wide={hasMedia(CAGE_ART)}>
                <p className="text-[13.5px] leading-relaxed text-[#3B454D]">兩本一樣大小的硬殼筆記本並排躺著。</p>
                {hasMedia(CAGE_ART) ? (
                  <CageNotebooks onBlue={takeBlue} onGreen={openGreen} />
                ) : (
                  <div className="mt-4 flex justify-center gap-6">
                    <NotebookSpine color="#22364A" label="藍色筆記本" onClick={takeBlue} testid="nb-blue" />
                    <NotebookSpine color="#3E6B53" label="綠色筆記本" onClick={openGreen} testid="nb-green" />
                  </div>
                )}
              </Sheet>
            )}
            {modal === 'tax' && (
              <Sheet title="綜合所得稅申報草稿" tag="提奧多・布拉斯克" onClose={() => setModal('cage')}>
                <div className="space-y-1.5 font-mono text-[12.5px] text-[#2B3740]">
                  <div className="flex justify-between"><span>薪資所得</span><span>（鉛筆塗改三次）</span></div>
                  <div className="flex justify-between"><span>醫療費用列舉扣除</span><span className="text-[#7A2926]">「今年會很多」</span></div>
                  <div className="flex justify-between"><span>捐贈</span><span>安布拉員工互助會</span></div>
                </div>
                <p className="mt-3 text-[12.5px] text-[#5B473C]">頁緣一行小字：「不要給奧斯卡看。」</p>
                <div className="mt-4 text-right">
                  <button className="btn" onClick={() => setModal('cage')} data-testid="tax-back">
                    闔上，放回去
                  </button>
                </div>
              </Sheet>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ---------------------------------------------------------------- 子元件
function Sheet({ title, tag, children, onClose, wide = false }: { title: string; tag?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <motion.div
      role="dialog"
      aria-label={title}
      className={`paper-sheet ${wide ? 'w-[min(620px,92vw)]' : 'w-[min(540px,92vw)]'} px-8 py-7 text-[#242D35] shadow-[0_24px_60px_rgba(0,0,0,0.75)]`}
      style={{ backgroundColor: '#E2DAC9' }}
      initial={{ y: 18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 14, opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-baseline justify-between border-b border-[#242D35]/20 pb-2">
        <span className="font-serif-tc text-[17px] font-bold tracking-[0.2em]">{title}</span>
        {tag && <span className="font-mono text-[11px] text-[#5B473C]">{tag}</span>}
      </div>
      <div className="mt-4">{children}</div>
      <div className="mt-4 text-right text-[11.5px] text-[#5B473C]">
        <button className="underline underline-offset-4 hover:text-[#1D252D]" onClick={onClose}>
          收起（Esc）
        </button>
      </div>
    </motion.div>
  )
}

/** 《紅隼簡報》摘要＋《拍賣價目表》：實體機密文件（迴紋針、獵鷹徽記、紅筆圈註、打字機附錄表；雙線框報價單＋斑駁印章） */
const LIST_FALLBACK = [11, 14, 16, 12, 15, 13, 10, 17, 13, 14, 12, 15]
const PEN_RED = '#A3322C'
const GRAPHITE = '#5F6468'
/** 印章斑駁：雜訊遮罩（不是均勻色塊） */
const MOTTLE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='80'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='7'/%3E%3CfeColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.7'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E\")"

function PapersSheet({ onClose }: { onClose: () => void }) {
  const weeks = hasSp2() ? sp2().travel_weeks.rows.map((r) => r.list_size) : LIST_FALLBACK
  return (
    <motion.div
      role="dialog"
      aria-label="紅隼簡報與價目表"
      className="flex w-[min(940px,94vw)] items-start gap-6"
      initial={{ y: 18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 14, opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
      data-testid="papers"
    >
      {/* ---------------- 左頁：紅隼簡報摘要 */}
      <div className="paper-sheet relative flex-[1.38] px-7 pb-5 pt-6 text-[#242D35] shadow-[0_24px_60px_rgba(0,0,0,0.75)]" style={{ backgroundColor: '#E4DCCB', transform: 'rotate(-0.6deg)' }} data-testid="papers-kestrel">
        <PaperClip />
        <div className="flex items-center gap-3.5 pb-2.5" style={{ boxShadow: 'inset 0 -1px 0 rgba(36,45,53,0.22)' }}>
          <FalconCrest />
          <div className="min-w-0">
            <div className="font-serif-tc text-[22px] font-bold leading-none tracking-[0.42em]">紅隼</div>
            <div className="mt-1 font-serif-tc text-[11.5px] tracking-[0.2em] text-[#5B473C]">商務差旅辨識系統・簡報摘要</div>
          </div>
          <div className="ml-auto self-start text-right">
            <div className="inline-block px-1.5 py-[1px] font-serif-tc text-[10.5px] font-bold tracking-[0.3em]" style={{ color: '#7A2926', boxShadow: 'inset 0 0 0 1.5px rgba(122,41,38,0.75)' }}>
              機密
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#6C6157]">試行版・僅供評估</div>
          </div>
        </div>

        <div className="mt-3 space-y-2 text-[13px] leading-relaxed">
          <div className="grid grid-cols-[62px_1fr] gap-2">
            <span className="font-serif-tc text-[12px] tracking-[0.1em] text-[#6C5A4D]">第 1 頁</span>
            <span>交叉比對入境、訂房與付款紀錄，每週自動標記「可能為外國情報人員」的商務旅客。</span>
          </div>
          <div className="grid grid-cols-[62px_1fr] gap-2">
            <span className="font-serif-tc text-[12px] tracking-[0.1em] text-[#6C5A4D]">第 3 頁</span>
            <span>試行地點：本市港口。每週入境商務旅客約 3,500 人。</span>
          </div>
        </div>

        {/* 第 5 頁：醒目數據卡＋紅筆圈註＋鉛筆問號 */}
        <div className="relative mt-3 bg-[#1D252D]/[0.05] px-4 pb-3 pt-2" data-testid="papers-p5">
          <div className="flex items-baseline justify-between">
            <span className="font-serif-tc text-[12px] tracking-[0.1em] text-[#6C5A4D]">第 5 頁・成效</span>
            <span className="font-serif-tc text-[11px] text-[#5B473C]">經嚴格驗證</span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-4">
            <Circled label="辨識準確率" value="93%" seed={0} />
            <Circled label="誤報率" value="0.2%" seed={1} />
          </div>
          <span className="pointer-events-none absolute -right-1 top-1 select-none font-serif-tc text-[30px] italic leading-none" style={{ color: GRAPHITE, opacity: 0.75, transform: 'rotate(12deg)' }} aria-hidden data-testid="papers-pencil">
            ?
          </span>
          <span className="pointer-events-none absolute -bottom-0.5 right-6 select-none font-serif-tc text-[11px] italic" style={{ color: GRAPHITE, opacity: 0.8, transform: 'rotate(-3deg)' }}>
            誰驗的？
          </span>
        </div>

        {/* 附錄：12 週名單長度，2×6 打字機等寬表 */}
        <div className="mt-3.5">
          <div className="font-serif-tc text-[12px] tracking-[0.1em] text-[#6C5A4D]">附錄・過去 12 週每週交出的名單長度</div>
          <div className="mt-1.5 grid grid-cols-6 font-mono" data-testid="papers-appendix">
            {weeks.map((v, i) => (
              <div key={i} className="flex flex-col items-center py-1" style={{ boxShadow: `inset ${i % 6 ? '1px' : '0'} ${i >= 6 ? '1px' : '0'} 0 rgba(36,45,53,0.16)` }}>
                <span className="text-[9.5px] tracking-[0.08em] text-[#7A6E62]">W{String(i + 1).padStart(2, '0')}</span>
                <span className="text-[15px] leading-tight text-[#1D252D]" style={{ textShadow: '0.4px 0 0 rgba(29,37,45,0.45)' }}>
                  {v}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ---------------- 右頁：價目表（雙線歐式邊框＋正式報價單） */}
      <div className="paper-sheet relative mt-5 flex-1 p-3 text-[#242D35] shadow-[0_24px_60px_rgba(0,0,0,0.75)]" style={{ backgroundColor: '#DCD3C0', transform: 'rotate(0.8deg)' }} data-testid="papers-price">
        <div className="relative px-6 pb-5 pt-5" style={{ boxShadow: 'inset 0 0 0 1px rgba(59,47,40,0.55), inset 0 0 0 4px #DCD3C0, inset 0 0 0 5px rgba(59,47,40,0.4)' }}>
          <div className="text-center">
            <div className="font-serif-tc text-[21px] font-bold tracking-[0.6em] pl-[0.6em]">價目表</div>
            <svg viewBox="0 0 160 12" className="mx-auto mt-1.5 h-[10px] w-[140px]" aria-hidden>
              <path d="M2 6 H66 M94 6 H158" stroke="#3B2F28" strokeOpacity="0.5" strokeWidth="0.8" />
              <path d="M80 1 L86 6 L80 11 L74 6 Z" fill="#7A2926" fillOpacity="0.75" />
              <circle cx="69" cy="6" r="1.2" fill="#3B2F28" fillOpacity="0.5" />
              <circle cx="91" cy="6" r="1.2" fill="#3B2F28" fillOpacity="0.5" />
            </svg>
          </div>
          <div className="mt-4 grid grid-cols-[1fr_auto] gap-x-2 font-serif-tc text-[10.5px] tracking-[0.18em] text-[#6C5A4D]">
            <span>項目</span>
            <span>價格</span>
          </div>
          <div className="mt-1 space-y-2.5 text-[13.5px]">
            {['紅隼・完整授權（含名單產生器）', '每週名單更新・一年'].map((item) => (
              <div key={item} className="grid grid-cols-[auto_1fr_auto] items-end gap-x-1.5">
                <span>{item}</span>
                <span className="mb-[5px] border-b border-dotted border-[#242D35]/45" />
                <span className="whitespace-nowrap font-serif-tc text-[11px] italic text-[#242D35]/40">私人場合面議</span>
              </div>
            ))}
          </div>
          <p className="mt-6 font-serif-tc text-[13.5px] leading-relaxed text-[#3B454D]">完整授權僅售一份，本週日於私人場合說明。</p>
          <div className="mt-10 flex items-end justify-between">
            <button className="text-[11.5px] text-[#5B473C] underline underline-offset-4 hover:text-[#1D252D]" onClick={onClose} data-testid="papers-close">
              放下紙本（Esc）
            </button>
          </div>
          <div
            className="pointer-events-none absolute bottom-7 right-4 select-none px-2.5 py-1.5 text-center font-serif-tc text-[13px] font-bold leading-tight tracking-[0.22em]"
            style={{ color: '#7A2926', boxShadow: 'inset 0 0 0 2px rgba(122,41,38,0.85), inset 0 0 0 4px transparent, inset 0 0 0 5px rgba(122,41,38,0.6)', transform: 'rotate(-9deg)', opacity: 0.86, maskImage: MOTTLE, WebkitMaskImage: MOTTLE, maskSize: '160px 80px', WebkitMaskSize: '160px 80px' }}
            data-testid="papers-stamp"
          >
            僅售一份
            <br />
            限本週日
          </div>
        </div>
      </div>
    </motion.div>
  )
}

/** 頂端金屬迴紋針 */
function PaperClip() {
  return (
    <svg viewBox="0 0 26 64" className="pointer-events-none absolute -top-5 left-10 h-[58px] w-[24px]" aria-hidden style={{ filter: 'drop-shadow(1px 2px 1.5px rgba(0,0,0,0.45))' }}>
      <defs>
        <linearGradient id="clip-metal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7E868B" />
          <stop offset="0.45" stopColor="#D9DDDF" />
          <stop offset="1" stopColor="#868E93" />
        </linearGradient>
      </defs>
      <path d="M8 46 V12 a5 5 0 0 1 10 0 V52 a8 8 0 0 1 -16 0 V18" fill="none" stroke="url(#clip-metal)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

/** 簡約幾何獵鷹徽記（硬邊切面，酒紅＋墨藍） */
function FalconCrest() {
  return (
    <svg viewBox="0 0 48 48" className="h-[46px] w-[46px] shrink-0" aria-hidden data-testid="papers-crest">
      <circle cx="24" cy="24" r="22" fill="none" stroke="#1D252D" strokeWidth="1.4" />
      <circle cx="24" cy="24" r="18.5" fill="none" stroke="#1D252D" strokeOpacity="0.35" strokeWidth="0.7" />
      <path d="M12 30 L22 13 L30 12 L36 17 L31 19 L27 18 L24 24 L33 33 L22 30 Z" fill="#1D252D" />
      <path d="M22 13 L30 12 L36 17 L31 19 L27 18 Z" fill="#7A2926" />
      <path d="M24 24 L33 33 L26 33 L20 27 Z" fill="#7A2926" fillOpacity="0.85" />
      <circle cx="29.5" cy="15.2" r="1.1" fill="#E4DCCB" />
    </svg>
  )
}

/** 紅筆圈註：手繪感不規則橢圓（兩圈不完全重合） */
function Circled({ label, value, seed }: { label: string; value: string; seed: number }) {
  const d = seed ? 'M10 34 C6 14 40 4 92 7 C134 9 152 22 146 38 C140 56 82 62 40 56 C18 53 8 46 12 30' : 'M14 30 C10 12 48 3 96 6 C140 9 154 24 148 40 C142 57 86 62 42 57 C20 54 6 44 10 26'
  return (
    <div className="relative flex flex-col items-center justify-center px-2 py-2" data-testid={`papers-circle-${seed}`}>
      <span className="font-serif-tc text-[12px] tracking-[0.18em] text-[#3B454D]">{label}</span>
      <span className="font-serif-tc text-[28px] font-bold leading-tight tracking-[0.04em]">{value}</span>
      <svg viewBox="0 0 160 64" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <path d={d} fill="none" stroke={PEN_RED} strokeWidth="2.1" strokeLinecap="round" strokeOpacity="0.82" />
      </svg>
    </div>
  )
}

const PHOTOS = [
  { title: '子午線號・九號碼頭', note: '三支煙囪，最右一支是裝飾' },
  { title: '卡西米爾・羅許', note: '安布拉大飯店 412 號房，住了十一年' },
  { title: '籌碼牌背面徽記', note: '一條經線貫穿郵輪剪影' },
]

function ShipPhotoSvg() {
  return (
    <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden>
      <rect width="160" height="100" fill="#1B2A35" />
      <path d="M20 70 L140 70 L132 82 L28 82 Z" fill="#0F171E" />
      <path d="M36 58 L124 58 L128 70 L32 70 Z" fill="#16222B" />
      {[58, 78, 98].map((x) => (
        <rect key={x} x={x} y={40} width="10" height="18" fill="#22313C" />
      ))}
      <rect x="0" y="82" width="160" height="18" fill="#0C141A" />
    </svg>
  )
}

function PlaqueCrestSvg() {
  return (
    <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden>
      <rect width="160" height="100" fill="#1C2A3A" />
      <circle cx="80" cy="50" r="38" fill="none" stroke="#C89A5B" strokeWidth="2.5" />
      <path d="M52 58 L108 58 L102 66 L58 66 Z" fill="#C89A5B" />
      <rect x="72" y="46" width="5" height="12" fill="#C89A5B" />
      <rect x="83" y="46" width="5" height="12" fill="#C89A5B" />
      <line x1="80" y1="12" x2="80" y2="88" stroke="#C89A5B" strokeWidth="2" />
    </svg>
  )
}

const PHOTO_IMG = 'h-full w-full object-cover'

function PhotoArt({ i }: { i: number }) {
  if (i === 0)
    return (
      <MediaImage
        path={ASSET.illustration('il_sp2_01_meridian_ship')}
        alt="子午線號・九號碼頭"
        className={PHOTO_IMG}
        style={{ objectPosition: '55% 50%' }}
        fallback={<ShipPhotoSvg />}
      />
    )
  if (i === 2)
    return (
      <MediaImage
        path={ASSET.illustration('il_sp1_04_plaque_reveal')}
        alt="籌碼牌背面徽記"
        className={PHOTO_IMG}
        style={{ objectPosition: '50% 45%' }}
        fallback={<PlaqueCrestSvg />}
      />
    )
  if (i === 1)
    return (
      <div className="relative h-full w-full" data-testid="roche-photo">
        <MediaImage
          path={ASSET.illustration('il_sp2_06_roche_dossier')}
          alt="卡西米爾・羅許"
          className={PHOTO_IMG}
          style={{ objectPosition: '58% 42%' }}
          fallback={<RocheClipping />}
        />
      </div>
    )
  return <PlaqueCrestSvg />
}

/** 羅許：檔案剪報質感（舊報網點剪影＋手寫標籤），沒有建檔近照 */
function RocheClipping() {
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: '#CFC5AF' }} data-testid="roche-clipping">
      <svg viewBox="0 0 160 100" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <pattern id="roche-dots" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <circle cx="1.6" cy="1.6" r="1.05" fill="#2B2A27" />
          </pattern>
        </defs>
        {[14, 20, 26, 32, 38, 44].map((y) => (
          <rect key={y} x="8" y={y} width={y % 12 ? 44 : 38} height="2.2" fill="#5C564B" opacity="0.45" />
        ))}
        <rect x="64" y="8" width="80" height="74" fill="#B9AF98" />
        <g opacity="0.72">
          <circle cx="104" cy="36" r="14" fill="url(#roche-dots)" />
          <path d="M76 82 q4 -28 28 -30 q24 2 28 30 Z" fill="url(#roche-dots)" />
        </g>
        {[88, 93].map((y) => (
          <rect key={y} x="64" y={y} width={y === 88 ? 74 : 52} height="2" fill="#5C564B" opacity="0.5" />
        ))}
      </svg>
      <div className="absolute left-1.5 top-[58%] -rotate-3 px-1 py-[1px] font-serif-tc text-[9.5px] leading-tight text-[#7A2926]" style={{ boxShadow: 'inset 0 0 0 1px rgba(122,41,38,0.6)', background: 'rgba(231,222,203,0.85)' }}>
        安布拉 412 號・無建檔近照
      </div>
    </div>
  )
}

function WallBoard({ pinned, onPin, done, busy, onClose }: { pinned: number[]; onPin: (i: number) => void; done: boolean; busy: boolean; onClose: () => void }) {
  const all = pinned.length === 3
  return (
    <motion.div
      role="dialog"
      aria-label="情報牆"
      className="relative w-[min(860px,94vw)] px-8 py-7 shadow-[0_24px_60px_rgba(0,0,0,0.8)]"
      style={{ background: '#5A4636', backgroundImage: 'radial-gradient(rgba(0,0,0,0.18) 1px, transparent 1.5px)', backgroundSize: '7px 7px' }}
      initial={{ y: 18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 14, opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
      data-testid="wall-board"
    >
      <div className="flex items-baseline justify-between pb-4">
        <span className="font-serif-tc text-[17px] font-bold tracking-[0.25em] text-[#EFE9DC]">情報牆・子午線號</span>
        <span className="text-[12px] text-[#E4DFD4]/70">{all ? '三張都釘上了' : `點相紙釘上牆（${pinned.length} / 3）`}</span>
      </div>
      <div className="grid grid-cols-3 gap-6">
        {PHOTOS.map((p, i) => {
          const on = pinned.includes(i)
          return (
            <motion.button
              key={p.title}
              onClick={() => onPin(i)}
              disabled={on}
              className="paper-sheet relative p-2 pb-3 text-left shadow-[0_10px_22px_rgba(0,0,0,0.55)]"
              style={{ backgroundColor: '#E8E0CF' }}
              animate={on ? { rotate: [-3, 2, -1][i], y: 0, opacity: 1 } : { rotate: 0, y: 14, opacity: 0.72 }}
              whileHover={on ? {} : { y: 6, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              data-testid={`pin-${i}`}
            >
              {on && <span className="absolute left-1/2 top-[-6px] h-3 w-3 -translate-x-1/2 rounded-full bg-[#7A2926] shadow" />}
              <div className="h-[110px] overflow-hidden">
                <PhotoArt i={i} />
              </div>
              <div className="mt-2 font-serif-tc text-[13.5px] font-bold text-[#1D252D]">{p.title}</div>
              <div className="text-[11.5px] text-[#4F5A62]">{p.note}</div>
            </motion.button>
          )
        })}
      </div>
      <AnimatePresence>
        {all && (
          <motion.div
            initial={{ opacity: 0, y: -10, rotate: 4 }}
            animate={{ opacity: 1, y: 0, rotate: 2 }}
            transition={{ delay: 0.3 }}
            className="paper-sheet mx-auto mt-6 w-[260px] px-4 py-3 text-center font-serif-tc text-[16px] text-[#2B3740] shadow-[0_8px_18px_rgba(0,0,0,0.5)]"
            style={{ backgroundColor: '#E7D9A0' }}
            data-testid="milo-note"
          >
            週日：船長晚宴＝？
            <div className="mt-1 text-right text-[11px] text-[#5B473C]">米洛</div>
          </motion.div>
        )}
      </AnimatePresence>
      {done && !busy && (
        <div className="mt-4 text-right">
          <button className="btn" onClick={onClose} data-testid="wall-close">
            離開情報牆
          </button>
        </div>
      )}
    </motion.div>
  )
}

/** 安布拉 412 號：遠距跟拍照，手寫標籤註明沒有建檔近照 */
const CAGE_ART = ASSET.illustration('il_sp2_08_cage_notebooks')

/** A26 檔案籠第三格實繪：直接點畫面裡的兩本筆記本（左藍・右綠） */
function CageNotebooks({ onBlue, onGreen }: { onBlue: () => void; onGreen: () => void }) {
  const spots = [
    { label: '藍色筆記本', sub: '磨損・摺角', onClick: onBlue, testid: 'nb-blue', box: { left: '15%', top: '25%', width: '33%', height: '57%' } },
    { label: '綠色筆記本', sub: '橡皮筋綁著', onClick: onGreen, testid: 'nb-green', box: { left: '50%', top: '20%', width: '42%', height: '55%' } },
  ]
  return (
    <div className="relative mt-3 aspect-video w-full overflow-hidden shadow-[inset_0_0_0_1px_rgba(36,45,53,0.35)]" data-testid="cage-art">
      <img src={`./${CAGE_ART}`} alt="檔案籠第三格：藍色與綠色筆記本" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      {spots.map((s) => (
        <motion.button
          key={s.testid}
          onClick={s.onClick}
          className="group absolute flex items-end justify-center pb-2 outline-none"
          style={s.box}
          whileHover={{ y: -4 }}
          data-testid={s.testid}
          aria-label={s.label}
        >
          <span className="absolute inset-0 shadow-[inset_0_0_0_1.5px_rgba(200,154,91,0)] transition-shadow group-hover:shadow-[inset_0_0_0_1.5px_rgba(200,154,91,0.85)] group-focus-visible:shadow-[inset_0_0_0_1.5px_rgba(200,154,91,0.85)]" />
          <span className="relative whitespace-nowrap bg-[#0D141A]/80 px-2 py-[2px] font-serif-tc text-[12.5px] tracking-[0.12em] text-[#EFE9DC]">
            {s.label}
            <span className="ml-1.5 text-[10.5px] text-[#D6CEBE]/75">{s.sub}</span>
          </span>
        </motion.button>
      ))}
    </div>
  )
}

function NotebookSpine({ color, label, onClick, testid }: { color: string; label: string; onClick: () => void; testid: string }) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ y: -8 }}
      className="relative flex h-[170px] w-[118px] flex-col justify-end p-3 text-left shadow-[0_12px_24px_rgba(0,0,0,0.5)]"
      style={{ background: color }}
      data-testid={testid}
    >
      <span className="absolute inset-y-0 left-2 w-[3px] bg-black/20" />
      <span className="font-serif-tc text-[13px] font-bold tracking-[0.15em] text-[#EFE9DC]">{label}</span>
    </motion.button>
  )
}

function HospitalCall({ state }: { state: 'ringing' | 'open' | 'held' }) {
  // 通話接通後聽筒大圖改由對話舞台右側立繪呈現，這裡只留狀態條（不重複兩張聽筒）
  const big = state === 'ringing'
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      className="paper-sheet overflow-hidden shadow-[0_14px_30px_rgba(0,0,0,0.6)]"
      style={{ width: big ? 260 : 220 }}
      data-testid="hospital-call"
      data-state={state}
    >
      {big && (
        <div className="relative h-[120px] overflow-hidden">
          <MediaImage path={ASSET.portraitById('teodor_phone')} alt="市立醫院聽筒" className="h-full w-full object-cover" fallback={<PhoneSvg />} />
        </div>
      )}
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        <motion.span className="inline-block h-1.5 w-1.5 rounded-full bg-[#7A2926]" animate={{ opacity: [1, 0.25, 1] }} transition={{ repeat: Infinity, duration: state === 'ringing' ? 0.5 : 1.4 }} />
        <span className="font-serif-tc text-[12px] font-bold tracking-[0.12em] text-[#262E36]">市立醫院 外科病房</span>
        <span className="ml-auto text-[10.5px] text-[#5B473C]">{state === 'ringing' ? '來電' : '通話中（未掛斷）'}</span>
      </div>
    </motion.div>
  )
}
