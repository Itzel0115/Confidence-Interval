// CH4 2304 室 2.5D：重用 CH1–CH3 視差底圖、雨絲與尋路。
// brief（第二輪場一，製作人 12/19）：進門只播 005，只有中間的簡報桌可以點；簡報桌上接通奧斯卡、夫人來電（Ch4BriefDesk），
//   008 播完回到房間，工作站亮起來，玩家走過去坐下。情報牆的阿爾托資料和米洛的選單拿掉了（DOC-19 路況卡沒有入口，待審）。
// epilogue（23:10 之後）：燈壓暗一半，米洛把耳機掛回脖子；艾達走到咖啡機按下按鈕 → 任務摘要卡。
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { audio } from '../../audio/AudioManager'
import { Subtitles } from '../../components/Comms'
import { DialogueStage } from '../../components/DialogueStage'
import { ASSET, MediaImage, hasMedia } from '../../components/Media'
import { NPC_SPOT, OfficeNpc } from '../../components/OfficeNpc'
import { TopBar } from '../../components/TopBar'
import { ABORT, Seq, useEngine } from '../../engine'
import type { Ch4State } from '../../engine'
import { CitySkyline, H, RainCanvas, RoomPlaceholder, VeraSprite, W, Y_BOTTOM, Y_TOP, dist, nearestWalkable, planPath, walkable } from '../../phases/Office25D'
import type { P } from '../../phases/Office25D'
import { Office3DLayer, useOffice3D } from '../../office3d/OfficeLayer'
import { AaltoFile, DOC15, FILE_SRC, PAPER } from './AaltoFile'
import { Ch4BriefDesk, DeskSubtitles } from './Ch4BriefDesk'
import { deskBeats, deskGoal } from './briefFlow'
// 只在點工作站的時候讀，Ch4Workstation 也匯入這個檔，循環匯入在這裡沒有問題
import { CLIFF_ROWS } from './Ch4Workstation'

interface Hotspot {
  /** brief：簡報桌；desk：工作站 */
  id: 'milo' | 'brief' | 'desk' | 'coffee'
  at: P
  approach: P
  label: string
  urgent?: boolean
}
/** 進門的三段：走到簡報桌之前、在簡報桌上、008 之後去工作站 */
type BriefBeat = 'enter' | 'desk' | 'seat'

export function Ch4Office({ mode }: { mode: 'brief' | 'epilogue' }) {
  const eng = useEngine()
  const { go, patch, noteOpen, logOpen } = eng
  const engRef = useRef(eng)
  engRef.current = eng
  const setCh4 = useCallback((p: Partial<Ch4State>) => patch((g) => ({ ch4: { ...g.ch4, ...p } })), [patch])

  const [vera, setVera] = useState<P>(mode === 'brief' ? { x: 905, y: 528 } : { x: 508, y: 196 })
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
  const lockRef = useRef(false)
  const busyRef = useRef(false)
  const [info, setInfo] = useState<string | null>(null)
  useEffect(() => {
    if (!info) return
    const t = window.setTimeout(() => setInfo(null), Math.min(7000, 2600 + info.length * 90))
    return () => window.clearTimeout(t)
  }, [info])
  const [beat, setBeat] = useState<BriefBeat>('enter')
  const [desk, setDesk] = useState<{ open: boolean; connected: boolean; vdb: boolean; photos: 0 | 1 | 3 }>({ open: false, connected: false, vdb: false, photos: 0 })
  const modalRef = useRef(false)
  modalRef.current = noteOpen || logOpen || desk.open
  const [leaving, setLeaving] = useState(false)
  const [zoom, setZoom] = useState(false)

  const seqRef = useRef<Seq | null>(null)
  const run = useCallback((fn: (s: Seq) => Promise<void>) => {
    seqRef.current?.abort()
    const s = new Seq(engRef.current)
    seqRef.current = s
    busyRef.current = true
    fn(s)
      .catch((e) => {
        if (e !== ABORT) console.warn('[ch4 office]', e)
      })
      .finally(() => {
        if (seqRef.current === s) busyRef.current = false
      })
  }, [])
  useEffect(() => () => seqRef.current?.abort(), [])
  useEffect(() => {
    audio.setRain('indoor')
    if (mode === 'brief') {
      audio.elevatorDing()
      run(async (s) => {
        await s.wait(700)
        await s.say('CH4_005')
      })
    } else setInfo('23:10 之後的 2304 室。咖啡機在西側。')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hotspots: Hotspot[] = useMemo(
    () =>
      mode === 'brief'
        ? beat === 'seat'
          ? [{ id: 'desk', at: { x: 508, y: 156 }, approach: { x: 508, y: 186 }, label: '工作站：卷宗在鍵盤上', urgent: true }]
          : beat === 'enter'
            ? [{ id: 'brief', at: { x: 486, y: 442 }, approach: { x: 486, y: 528 }, label: '簡報桌：擴音電話在閃', urgent: true }]
            : []
        : [
            { id: 'coffee', at: { x: 96, y: 368 }, approach: { x: 146, y: 392 }, label: '咖啡機', urgent: true },
            { id: 'milo', at: { x: 822, y: 282 }, approach: NPC_SPOT.milo.approach, label: '米洛' },
            { id: 'desk', at: { x: 508, y: 156 }, approach: { x: 508, y: 186 }, label: '工作站螢幕：驗證表那一頁' },
          ],
    [mode, beat],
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
      if (mode === 'epilogue') {
        if (id === 'milo') return setInfo('米洛把耳機掛回脖子上，螢幕還停在驗證表那一頁。')
        // 工作站的提示跟 118_CLIFF／118_PARTIAL 對上：抓到 280 列以上才看得到斷層
        if (id === 'desk')
          return setInfo((engRef.current.gsRef.current.ch4.sp4a?.rows ?? 600) >= CLIFF_ROWS ? '第 279 列，0.613。下一列，0.136。中間什麼都沒有。' : '抓到的最後一列還在 0.6 以上，再下面就沒有了。')
        if (id === 'coffee') {
          lockRef.current = true
          run(async (s) => {
            audio.uiTick()
            await s.wait(300)
            audio.steamHiss()
            await s.say('CH4_119_COFFEE', 'CH4_119_VERA')
            setLeaving(true)
            await s.wait(900)
            go('CH4_SUMMARY')
          })
        }
        return
      }
      if (id === 'brief') {
        audio.uiTick()
        setInfo(null)
        setBeat('desk')
        setDesk((d) => ({ ...d, open: true }))
        return
      }
      if (id === 'desk') {
        lockRef.current = true
        setZoom(true)
        audio.uiTick()
        window.setTimeout(() => go('CH4_WS_BRIEFING'), 650)
      }
    },
    [mode, go, run],
  )
  /** 簡報桌：按擴音鍵之後一路播到 008（briefFlow.deskBeats），再回到房間 */
  const onPhone = useCallback(() => {
    if (busyRef.current) return
    audio.uiTick()
    setDesk((d) => ({ ...d, connected: true }))
    run(async (s) => {
      await s.wait(500)
      for (const b of deskBeats(engRef.current.gsRef.current.ch4.vdbSusp)) {
        if (b.vdb) audio.uiTick()
        setDesk((d) => ({ ...d, vdb: b.vdb, photos: b.photos }))
        if (b.vdb || b.photos) await s.wait(b.photos === 3 && b.lines[0] === 'CH4_015' ? 450 : 260)
        await s.say(...b.lines)
      }
      setCh4({ doc15: true })
      await s.wait(500)
      setDesk((d) => ({ ...d, open: false }))
      setBeat('seat')
    })
  }, [run, setCh4])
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
  }, [hotspots])

  useEffect(() => {
    if (modalRef.current) {
      keys.current.clear()
      pathRef.current = []
      pendingRef.current = null
    }
  }, [noteOpen, logOpen, desk.open])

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
      } else acc = 0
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
  const dim = mode === 'epilogue'
  // 簡報桌接通之後收掉（補修 3）；008 播完換成今晚的目標
  const goal = mode === 'brief' ? deskGoal(beat, desk.connected) : { label: '當前目標', text: '去咖啡機那裡' }
  const clockLabel = mode === 'brief' ? '20:32' : '23:14'

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0B1117] select-none" data-testid={`ch4-office-${mode}`}>
      <motion.div
        className="absolute left-1/2 top-1/2"
        style={{ width: 'min(max(100vw, calc(100vh * 16 / 9)), 111vw)', aspectRatio: '16 / 9', x: '-50%', y: '-50%', transformOrigin: '51% 28%' }}
        animate={{ scale: zoom ? 1.6 : 1, opacity: zoom ? 0.2 : 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div ref={stageRef} className="relative h-full w-full cursor-pointer overflow-hidden" onClick={onStageClick} data-testid="ch4-office-stage">
          <div className="absolute inset-0" style={{ transform: `translateX(${parallax}px)` }}>
            <MediaImage path={ASSET.officeCity} alt="窗外雨夜城市" className="absolute -left-[2%] top-0 h-[24%] w-[104%] object-cover" fallback={<CitySkyline />} />
          </div>
          {!o3.live && <RainCanvas />}
          <MediaImage path={ASSET.officeRoom} alt="2304 室" className="absolute inset-0 h-full w-full object-cover" fallback={<RoomPlaceholder lit={!dim} />} />
          <Office3DLayer view={o3} pos={vera} walking={walking} frame={frame} facing={facing} look={nearest} dim={dim} paused={desk.open} />
          {dim && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: 'radial-gradient(18% 16% at 51% 30%, rgba(214,190,150,0.12), transparent 70%), radial-gradient(12% 12% at 10% 64%, rgba(214,190,150,0.08), transparent 70%), rgba(6,10,14,0.5)', zIndex: 2 }}
            />
          )}
          {hotspots.map((h) => {
            const near = nearest?.id === h.id
            return (
              <div key={h.id} data-hotspot={h.id} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${(h.at.x / W) * 100}%`, top: `${(h.at.y / H) * 100}%`, zIndex: 600 }}>
                <motion.div
                  className="mx-auto h-[11px] w-[11px] rotate-45 border"
                  style={{ borderColor: h.urgent ? '#C89A5B' : near ? '#D6CEBE' : 'rgba(214,206,190,0.5)', background: h.urgent ? 'rgba(200,154,91,0.4)' : near ? 'rgba(214,206,190,0.22)' : 'transparent' }}
                  animate={h.urgent ? { scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] } : { opacity: [0.5, 1, 0.5] }}
                  transition={{ repeat: Infinity, duration: h.urgent ? 1.1 : 2.4 }}
                />
                <AnimatePresence>
                  {(near || h.urgent) && !subActive && (
                    <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap bg-[#111A22]/90 px-2.5 py-0.5 text-[12px] text-[#E4DFD4] shadow-md" data-testid="hotspot-label">
                      {near && <span className="mr-1 font-mono text-[#C89A5B]">[E]</span>}
                      {h.label}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
          <div style={{ opacity: dim ? 0.8 : 1 }}>
            {/* 進門那一段米洛不能點（只有簡報桌可以點）；23:10 之後照舊 */}
            <OfficeNpc kind="milo" stageW={stageW} in3d={o3.live} onTalk={() => mode === 'epilogue' && walkTo(NPC_SPOT.milo.approach, 'milo')} />
          </div>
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
      </motion.div>

      <TopBar floating />
      <AnimatePresence>
        {goal && (
          <motion.div key={goal.label} className="pointer-events-none absolute left-6 top-14 z-40 max-w-[44vw]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
            <div className="flex items-baseline gap-3 font-serif-tc text-[11px] tracking-[0.35em] text-[#C8A679]/85" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}>
              <span>{goal.label}</span>
              <span className="font-mono tracking-normal text-[#D6CEBE]/80">{clockLabel}</span>
            </div>
            <div className="font-serif-tc mt-0.5 text-[15.5px] text-[#F2ECE0]" style={{ textShadow: '0 2px 12px rgba(0,0,0,0.95)' }} data-testid="office-goal">
              {goal.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!desk.open && <DialogueStage placeOf={(sp) => (sp === 'MILO' ? '技術台' : sp === 'OSCAR' ? '白鴿洗衣店' : undefined)} />}
      <AnimatePresence>{desk.open && <Ch4BriefDesk connected={desk.connected} vdb={desk.vdb} photos={desk.photos} onPhone={desk.connected ? undefined : onPhone} />}</AnimatePresence>
      <div className={`pointer-events-none absolute bottom-4 left-5 z-30 text-[11.5px] leading-snug text-[#8FA1AB] transition-opacity duration-500 ${subActive ? 'opacity-0' : hasWalked ? 'opacity-40' : 'opacity-90'}`} data-testid="office-hint">
        WASD／方向鍵移動 ・ 點地面自動走過去 ・ 靠近菱形標記按 <span className="font-mono text-[#D6CEBE]">E</span>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-[55] flex justify-center px-4">
        <div className="pointer-events-auto w-[min(860px,90vw)]">
          {/* 簡報桌上那通電話：夫人的名字寫「范德堡夫人（電話）」（補修 2），其他照 2304 室那一份 */}
          {desk.open ? <DeskSubtitles /> : <Subtitles variant="overlay" />}
        </div>
      </div>
      {eng.choice && (
        <div className="absolute bottom-[150px] right-8 z-[60] w-[min(360px,40vw)] space-y-1.5 bg-[#0D141A]/90 px-4 py-3 shadow-[0_18px_40px_rgba(0,0,0,0.6)]" data-testid="office-choices">
          {eng.choice.prompt && <div className="font-serif-tc text-[12.5px] tracking-[0.2em] text-[#C8A679]">{eng.choice.prompt}</div>}
          {eng.choice.options.map((o) => (
            <button key={o.id} className="choice" data-choice={o.id} onClick={() => eng.choice?.resolve(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
      )}
      <AnimatePresence>
        {info && !desk.open && (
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
    </div>
  )
}

// ----------------------------------------------------------------- 紙本文件
export function PaperDoc({ title, code, children, w = 460 }: { title: string; code: string; children: ReactNode; w?: number }) {
  return (
    <div className="paper-sheet relative px-6 py-5 text-[#242D35] shadow-[0_30px_60px_rgba(0,0,0,0.6)]" style={{ background: '#E8E0CF', width: `min(${w}px, 86vw)` }} data-doc={code}>
      <div className="flex items-baseline justify-between pb-2" style={{ boxShadow: '0 1px 0 rgba(36,45,53,0.2)' }}>
        <span className="font-serif-tc text-[16px] font-bold tracking-[0.25em]">{title}</span>
        <span className="font-mono text-[11px] text-[#7A2926]">{code}</span>
      </div>
      <div className="mt-3 font-serif-tc text-[13px] leading-[1.75]">{children}</div>
    </div>
  )
}
/** DOC-15：A107 卷宗載得到就用卷宗（width／stack 見 AaltoFile），載不到退回紙卡（簡歷三行加論文摘要）。字都來自 AaltoFile 的 DOC15、PAPER。 */
export function Doc15({ width, stack = false }: { width?: number; stack?: boolean }) {
  if (hasMedia(FILE_SRC) && width) return <AaltoFile width={width} stack={stack} />
  return (
    <PaperDoc title={DOC15.title} code={DOC15.code}>
      {DOC15.lines.map((l) => (
        <div key={l}>{l}</div>
      ))}
      <div className="mt-2 text-[12px] text-[#4F5A62]">{PAPER.zh.abstract}</div>
    </PaperDoc>
  )
}
export function Doc19() {
  return (
    <PaperDoc title="港區路況卡" code="DOC-19">
      <div>市交通局行車時間與橋梁時刻表，米洛列印。</div>
      <div>鹽倉開合橋：22:30 開橋，拖船通過約六分鐘。</div>
      <div>上城纜車：末班 22:41 發車。</div>
      <div className="mt-2 text-[12px] italic text-[#7A2926]">註記：雨夜車牌讀不到，上表只有晴天。</div>
    </PaperDoc>
  )
}
