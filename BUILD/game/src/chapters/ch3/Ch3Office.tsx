// CH3 深夜 2304 室 2.5D 收尾（00:40）：重用 CH1／CH2 視差底圖、雨絲與尋路；燈壓暗一半。
// 熱點：米洛（可選，打盹喃喃）／情報牆（新釘上的船長晚宴邀請卡）／工作站螢幕便利貼（已標記才有）／咖啡機（必經，展開甲板簡訊）／電梯（下樓進結算）。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { DialogueStage } from '../../components/DialogueStage'
import { ASSET, MediaImage } from '../../components/Media'
import { NPC_SPOT, OfficeNpc } from '../../components/OfficeNpc'
import { TopBar } from '../../components/TopBar'
import { ABORT, Seq, useEngine } from '../../engine'
import type { Ch3State } from '../../engine'
import { CitySkyline, H, RainCanvas, RoomPlaceholder, VeraSprite, W, Y_BOTTOM, Y_TOP, dist, nearestWalkable, planPath, walkable } from '../../phases/Office25D'
import type { P } from '../../phases/Office25D'
import { Office3DLayer, useOffice3D } from '../../office3d/OfficeLayer'
import type { Decal } from '../../office3d/scene'

interface Hotspot {
  id: 'milo' | 'wall' | 'screen' | 'coffee' | 'elevator'
  at: P
  approach: P
  label: string
  locked?: boolean
  urgent?: boolean
}

/** 情報牆上的邀請卡在 2.5D 場景裡的位置（原畫 px，和下面 wall-invite 那一層同一處） */
const INVITE: Decal[] = [{ x: 933, y: 546.5, w: 46, h: 34.5, rot: -4, color: '#E8E0CF', opacity: 0.8 }]

export function Ch3Office() {
  const eng = useEngine()
  const { go, patch, noteOpen, logOpen } = eng
  const engRef = useRef(eng)
  engRef.current = eng
  const ch3 = eng.gs.ch3
  const setCh3 = useCallback((p: Partial<Ch3State>) => patch((g) => ({ ch3: { ...g.ch3, ...p } })), [patch])

  const [vera, setVera] = useState<P>({ x: 508, y: 188 })
  const veraRef = useRef(vera)
  const [facing, setFacing] = useState<1 | -1>(1)
  const [walking, setWalking] = useState(false)
  const [hasWalked, setHasWalked] = useState(false)
  const [frame, setFrame] = useState(0)
  const [stageW, setStageW] = useState(1280)
  const pathRef = useRef<P[]>([])
  const pendingRef = useRef<string | null>(null)
  const keys = useRef(new Set<string>())
  const stageRef = useRef<HTMLDivElement>(null)
  const o3 = useOffice3D()
  const lockRef = useRef(false)
  const busyRef = useRef(false)
  const [info, setInfo] = useState<string | null>(null)
  useEffect(() => {
    if (!info) return
    const t = window.setTimeout(() => setInfo(null), Math.min(7000, 2600 + info.length * 90))
    return () => window.clearTimeout(t)
  }, [info])
  const [card, setCard] = useState(false)
  const modalRef = useRef(false)
  modalRef.current = noteOpen || logOpen || card
  const [leaving, setLeaving] = useState(false)
  const [milo, setMilo] = useState(false)

  const seqRef = useRef<Seq | null>(null)
  const run = useCallback((fn: (s: Seq) => Promise<void>) => {
    seqRef.current?.abort()
    const s = new Seq(engRef.current)
    seqRef.current = s
    busyRef.current = true
    fn(s)
      .catch((e) => {
        if (e !== ABORT) console.warn('[ch3 office]', e)
      })
      .finally(() => {
        if (seqRef.current === s) busyRef.current = false
      })
  }, [])
  useEffect(() => () => seqRef.current?.abort(), [])
  useEffect(() => {
    audio.setRain('indoor')
    audio.elevatorDing()
    setInfo('半夜的 2304 室。咖啡機在西側。')
  }, [])

  const done = ch3.deckMsg
  const hotspots: Hotspot[] = useMemo(
    () => [
      { id: 'coffee', at: { x: 96, y: 368 }, approach: { x: 146, y: 392 }, label: done ? '咖啡機（水箱空了）' : '咖啡機', urgent: !done },
      { id: 'wall', at: { x: 490, y: 300 }, approach: { x: 490, y: 370 }, label: '情報牆：新釘上的卡片' },
      ...(ch3.kept.length ? [{ id: 'screen' as const, at: { x: 508, y: 156 }, approach: { x: 508, y: 186 }, label: '工作站螢幕上的便利貼' }] : []),
      { id: 'milo', at: { x: 822, y: 282 }, approach: NPC_SPOT.milo.approach, label: '米洛（睡著了）' },
      { id: 'elevator', at: { x: 915, y: 440 }, approach: { x: 905, y: 528 }, label: done ? '電梯：下樓' : '電梯', locked: !done, urgent: done },
    ],
    [done, ch3.kept.length],
  )
  const nearest =
    hotspots
      .filter((h) => dist(vera, h.approach) < 44)
      .sort((a, b) => dist(vera, a.approach) - dist(vera, b.approach))[0] ?? null

  const interact = useCallback(
    (id: string) => {
      if (lockRef.current) return
      const e = engRef.current
      if (busyRef.current || e.speaking || e.awaiting || !!e.comic) {
        setInfo('等這段說完。')
        return
      }
      if (id === 'milo') {
        setMilo(true)
        run(async (s) => {
          await s.say('CH3_090')
          setInfo('米洛趴在技術台上睡著了，手邊壓著半袋花生。別吵醒他。')
        })
        return
      }
      if (id === 'wall') {
        audio.uiTick()
        setInfo(null)
        setCard(true)
        return
      }
      if (id === 'screen') {
        setInfo(`螢幕邊貼著今晚那張便利貼：「藍廳第 ${ch3.kept.join('、')} 手，先留著。」底下是米洛的字：「留著幹嘛？」`)
        return
      }
      if (id === 'coffee') {
        if (done) {
          setInfo('水箱是空的。明天早上再說。')
          return
        }
        setInfo(null)
        run(async (s) => {
          setInfo('水箱是空的。')
          await s.wait(1400)
          // 手機震兩下：聲音線索一律有看得見的字
          setInfo('手機震了兩下。')
          audio.uiTick()
          await s.wait(180)
          audio.uiTick()
          await s.wait(1100)
          setInfo(null)
          // 先看到奧斯卡的名字和照片，再出簡訊泡泡。CH3_091 停播；CH3_092 只出在泡泡上（記進對話紀錄，不出字幕）
          await s.comic('ch3_deck_msg')
          await s.wait(1200)
          engRef.current.comicStep(1)
          audio.uiTick()
          engRef.current.logLine('CH3_092')
          await s.comicEnd({ autoMs: 5200, fade: true })
          setCh3({ deckMsg: true })
          setInfo('電梯在東側。今晚可以下班了。')
        })
        return
      }
      if (id === 'elevator') {
        if (!done) {
          setInfo('還不想走，先去倒杯咖啡。')
          return
        }
        lockRef.current = true
        setLeaving(true)
        audio.elevatorDing()
        window.setTimeout(() => go('CH3_SUMMARY'), 900)
      }
    },
    [done, go, run, setCh3],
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

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && card) {
        setCard(false)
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
  }, [hotspots, card])

  useEffect(() => {
    if (modalRef.current) {
      keys.current.clear()
      pathRef.current = []
      pendingRef.current = null
    }
  }, [noteOpen, logOpen, card])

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
      } else {
        acc = 0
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
    else walkTo(p)
  }

  const scale = 0.72 + (0.28 * (vera.y - Y_TOP)) / (Y_BOTTOM - Y_TOP)
  const parallax = (vera.x / W - 0.5) * -28
  const subActive = !!eng.line && (eng.speaking || eng.awaiting)
  const goal = done ? '搭電梯下樓' : '倒杯咖啡，今晚結束了'

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0B1117] select-none" data-testid="ch3-office">
      <div className="absolute left-1/2 top-1/2" style={{ width: 'min(max(100vw, calc(100vh * 16 / 9)), 111vw)', aspectRatio: '16 / 9', transform: 'translate(-50%, -50%)' }}>
        <div ref={stageRef} className="relative h-full w-full cursor-pointer overflow-hidden" onClick={onStageClick} data-testid="ch3-office-stage">
          <div className="absolute inset-0" style={{ transform: `translateX(${parallax}px)` }}>
            <MediaImage path={ASSET.officeCity} alt="窗外雨夜城市" className="absolute -left-[2%] top-0 h-[24%] w-[104%] object-cover" fallback={<CitySkyline />} />
          </div>
          {!o3.live && <RainCanvas />}
          <MediaImage path={ASSET.officeRoom} alt="2304 室" className="absolute inset-0 h-full w-full object-cover" fallback={<RoomPlaceholder lit={false} />} />
          <Office3DLayer view={o3} pos={vera} walking={walking} frame={frame} facing={facing} look={nearest} decals={INVITE} dim />
          {/* 燈光壓暗一半：只留工作站與技術台的檯燈 */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(18% 16% at 51% 30%, rgba(214,190,150,0.10), transparent 70%), radial-gradient(14% 14% at 82% 50%, rgba(214,190,150,0.08), transparent 70%), rgba(6,10,14,0.5)', zIndex: 2 }}
          />
          {/* 情報牆新釘的卡片 */}
          <div className="pointer-events-none absolute" style={{ left: '47.4%', top: '49%', width: '2.4%', height: '3.2%', background: '#E8E0CF', opacity: o3.live ? 0 : 0.8, transform: 'rotate(-4deg)', zIndex: 300 }} data-testid="wall-invite" />
          {hotspots.map((h) => {
            const near = nearest?.id === h.id
            return (
              <div key={h.id} data-hotspot={h.id} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${(h.at.x / W) * 100}%`, top: `${(h.at.y / H) * 100}%`, zIndex: 600 }}>
                <motion.div
                  className="mx-auto h-[11px] w-[11px] rotate-45 border"
                  style={{ borderColor: h.urgent ? '#D79563' : near ? '#D6CEBE' : 'rgba(214,206,190,0.5)', background: h.urgent ? 'rgba(215,149,99,0.4)' : near ? 'rgba(214,206,190,0.22)' : 'transparent' }}
                  animate={h.locked ? { opacity: 0.3 } : h.urgent ? { scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] } : { opacity: [0.5, 1, 0.5] }}
                  transition={h.locked ? { duration: 0.3 } : { repeat: Infinity, duration: h.urgent ? 1.1 : 2.4 }}
                />
                <AnimatePresence>
                  {(near || h.urgent) && !h.locked && !subActive && (
                    <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap bg-[#111A22]/90 px-2.5 py-0.5 text-[12px] text-[#E4DFD4] shadow-md" data-testid="hotspot-label">
                      {near && <span className="mr-1 font-mono text-[#D79563]">[E]</span>}
                      {h.label}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
          <div style={{ opacity: 0.78 }}>
            <OfficeNpc kind="milo" stageW={stageW} in3d={o3.live} onTalk={() => walkTo(NPC_SPOT.milo.approach, 'milo')} />
          </div>
          {/* 米洛打盹：慢慢浮起的 z */}
          {!milo && (
            <motion.div
              className="pointer-events-none absolute font-serif-tc text-[13px] text-[#D6CEBE]/60"
              style={{ left: `${(NPC_SPOT.milo.at.x / W) * 100 + 1.5}%`, top: `${(NPC_SPOT.milo.at.y / H) * 100 - 10}%`, zIndex: 650 }}
              animate={{ y: [0, -14], opacity: [0, 0.8, 0] }}
              transition={{ repeat: Infinity, duration: 2.6 }}
            >
              z
            </motion.div>
          )}
          <div
            className="absolute"
            style={{ left: `${(vera.x / W) * 100}%`, top: `${(vera.y / H) * 100}%`, transform: `translate(-50%, -94%) scale(${scale})`, transformOrigin: '50% 94%', zIndex: Math.round(vera.y), opacity: o3.live ? 0 : undefined }}
            data-testid="vera"
          >
            <div className="pointer-events-none absolute left-1/2 h-[8px] w-[46%] -translate-x-1/2 rounded-[50%] bg-[#0B1117]/70 blur-[3px]" style={{ top: 'calc(94% - 4px)' }} />
            <VeraSprite frame={frame} walking={walking} facing={facing} height={Math.round(stageW * 0.15)} />
          </div>
          <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 200px 70px rgba(8,12,16,0.9)', zIndex: 700 }} />
          {leaving && <div className="pointer-events-none absolute inset-0 bg-[#0B1117] opacity-0 animate-[fadein_0.8s_ease-in_forwards]" style={{ zIndex: 800 }} />}
        </div>
      </div>

      <TopBar floating />
      <div className="pointer-events-none absolute left-6 top-14 z-30 max-w-[44vw]">
        <div className="flex items-baseline gap-3 font-serif-tc text-[11px] tracking-[0.35em] text-[#C8A679]/85" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}>
          <span>當前目標</span>
          <span className="font-mono tracking-normal text-[#D6CEBE]/80">00:40</span>
        </div>
        <div className="font-serif-tc mt-0.5 text-[15.5px] text-[#F2ECE0]" style={{ textShadow: '0 2px 12px rgba(0,0,0,0.95)' }} data-testid="office-goal">
          {goal}
        </div>
      </div>
      <DialogueStage placeOf={(sp) => (sp === 'MILO' ? '技術台・打盹' : sp === 'OSCAR' ? '子午線號・甲板' : undefined)} />
      <div className={`pointer-events-none absolute bottom-4 left-5 z-30 text-[11.5px] leading-snug text-[#8FA1AB] transition-opacity duration-500 ${subActive ? 'opacity-0' : hasWalked ? 'opacity-40' : 'opacity-90'}`} data-testid="office-hint">
        WASD／方向鍵移動 ・ 點地面自動走過去 ・ 靠近菱形標記按 <span className="font-mono text-[#D6CEBE]">E</span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[55] flex justify-center px-4">
        <div className="pointer-events-auto w-[min(860px,90vw)]">
          <Subtitles variant="overlay" />
        </div>
      </div>
      <AnimatePresence>
        {info && !card && (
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
      <AnimatePresence>
        {card && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C131A]/75 px-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCard(false)} data-testid="wall-card">
            <motion.div
              className="paper-sheet relative w-[min(460px,86vw)] px-6 py-5 text-[#242D35] shadow-[0_30px_60px_rgba(0,0,0,0.6)]"
              style={{ background: '#E8E0CF' }}
              initial={{ y: 16, rotate: -1.5 }}
              animate={{ y: 0, rotate: -0.6 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-baseline justify-between pb-2" style={{ boxShadow: '0 1px 0 rgba(36,45,53,0.2)' }}>
                <span className="font-serif-tc text-[16px] font-bold tracking-[0.3em]">船長晚宴</span>
                <span className="font-mono text-[11px] text-[#7A2926]">DOC-13・翻拍</span>
              </div>
              <p className="mt-3 font-serif-tc text-[13.5px] leading-[1.8]">敬請林德先生光臨。星期日晚上九點，子午線號船長餐廳。</p>
              <p className="mt-1 text-right font-serif-tc text-[12px] italic text-[#5B473C]">船東 卡西米爾・羅許 敬邀</p>
              <div className="absolute -right-3 -top-3 rotate-6 px-2.5 py-1 font-serif-tc text-[13px] text-[#3B3A2C] shadow-md" style={{ background: '#E7D98B' }}>
                週日 21:00
              </div>
              <div className="mt-4 text-right">
                <button className="btn" onClick={() => setCard(false)} data-testid="wall-card-close">
                  放回牆上
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
