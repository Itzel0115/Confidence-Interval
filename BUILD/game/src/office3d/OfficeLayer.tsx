// 2304 室的 2.5D 畫面層。只負責畫：位置、熱點、演出、鍵盤與存檔都在各章的辦公室元件裡，照舊。
// 用法：const o3 = useOffice3D()；o3.live 為真時收起平面的雨、艾達與米洛，<Office3DLayer view={o3} …/> 放在底圖之後。
// 平面圖層一直留在底下：載入中、建不起來、繪圖環境中斷或太慢時，玩家看到的就是原本的畫面。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ASSET, hasMedia } from '../components/Media'
import { NPC_SPOT } from '../components/OfficeNpc'
import { toScreen } from './coords'
import { reportOfficeFailure, useOfficeView } from './pref'
import type { Decal, OfficeScene } from './scene'

export interface Office3D {
  want: boolean
  forced: boolean
  /** 2.5D 已經畫出第一格 */
  live: boolean
  setLive: (v: boolean) => void
}
export function useOffice3D(enabled = true): Office3D {
  const { plan } = useOfficeView()
  const want = enabled && plan.want
  const [live, setLive] = useState(false)
  return { want, forced: plan.forced, live: live && want, setLive }
}

const URLS = { room: ASSET.officeRoom, city: ASSET.officeCity, ada: ASSET.adaWalk8, adaN: ASSET.adaWalk8Normal, milo: ASSET.miloStand, miloN: ASSET.miloStandNormal }
const NONE: Decal[] = []
/** 卡就別硬撐：先把高解析度螢幕降到一倍，還是很慢就回平面（毫秒／格，取中位數） */
const SOFT_MS = 24
const SLOW_MS = 50
const SAMPLE = 45
/** 慢到這種程度不用等滿一輪 */
const HOPELESS_MS = 120
const QUICK = 12

export function Office3DLayer({ view, pos, walking, frame, facing, look = null, dim = false, decals = NONE, paused = false }: { view: Office3D; pos: { x: number; y: number }; walking: boolean; frame: number; facing: 1 | -1; look?: { id: string; at: { x: number; y: number } } | null; dim?: boolean; decals?: Decal[]; paused?: boolean }) {
  const { want, forced, live, setLive } = view
  const boxRef = useRef<HTMLDivElement>(null)
  const now = useRef({ pos, walking, frame, paused, facing, look })
  now.current = { pos, walking, frame, paused, facing, look }
  const urls = useMemo(() => Object.entries(URLS), [])
  const [scene, setScene] = useState<OfficeScene | null>(null)

  const start = useCallback(() => {
    const box = boxRef.current
    if (!box) return () => undefined
    // canvas 自己建、自己丟：關掉再打開時要一張乾淨的
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .25s linear'
    canvas.dataset.testid = 'office-3d'
    box.appendChild(canvas)
    let dead = false
    let raf = 0
    let made: OfficeScene | null = null
    let level = 2
    const undo: (() => void)[] = []
    const stop = () => {
      if (dead) return
      dead = true
      cancelAnimationFrame(raf)
      undo.forEach((f) => f())
      setScene(null)
      setLive(false)
      made?.dispose()
      canvas.remove()
    }
    const fail = (why: string) => {
      if (dead) return
      stop()
      reportOfficeFailure(why)
    }
    const lost = (e: Event) => {
      e.preventDefault()
      fail('context-lost')
    }
    canvas.addEventListener('webglcontextlost', lost)
    undo.push(() => canvas.removeEventListener('webglcontextlost', lost))

    const boot = async () => {
      if (!urls.every(([, p]) => hasMedia(p))) throw new Error('missing-art')
      const { createOfficeScene } = await import('./scene')
      if (dead) return
      const [mx, my] = toScreen(NPC_SPOT.milo.at)
      const s = await createOfficeScene(canvas, {
        urls: Object.fromEntries(urls.map(([k, p]) => [k, `./${p}`])) as typeof URLS,
        milo: { sx: mx, sy: my },
        facing: now.current.facing,
        rejectSlow: !forced,
      })
      if (dead) return s.dispose()
      made = s
      const size = () => s.resize(box.offsetWidth, box.offsetHeight, Math.min(window.devicePixelRatio || 1, level))
      size()
      const ro = new ResizeObserver(size)
      ro.observe(box)
      undo.push(() => ro.disconnect())
      await s.ready()
      if (dead) return
      setScene(s)

      let last = performance.now()
      let first = true
      let drawn: { x: number; y: number } | null = null
      let times: number[] = []
      const loop = () => {
        raf = 0
        if (dead) return
        const t = performance.now()
        const ms = t - last
        last = t
        const c = now.current
        // 暫停時至少把最後的位置畫完，免得停在走到一半的那一格
        if (!c.paused || c.pos !== drawn) {
          drawn = c.pos
          const [sx, sy] = toScreen(c.pos)
          try {
            // 停在熱點旁就面向它；米洛的標記在頭頂，改看他站的地方
            const at = c.look && (c.look.id === 'milo' ? NPC_SPOT.milo.at : c.look.at)
            s.render(Math.min(0.1, ms / 1000), { sx, sy, walking: c.walking, frame: c.frame, look: at && toScreen(at) })
          } catch (e) {
            fail(e instanceof Error ? e.message : 'render')
            return
          }
        }
        if (first) {
          first = false
          canvas.style.opacity = '1'
          setLive(true)
        } else if (!forced && !c.paused) {
          times.push(ms)
          const mid = [...times].sort((a, b) => a - b)[times.length >> 1]
          if (times.length >= SAMPLE || (times.length >= QUICK && mid > HOPELESS_MS)) {
            times = []
            if (mid > SOFT_MS && level > 1 && window.devicePixelRatio > 1) {
              level = 1
              size()
            } else if (mid > SLOW_MS) {
              fail(`slow ${Math.round(mid)}ms`)
              return
            }
          }
        }
        raf = requestAnimationFrame(loop)
      }
      // 分頁在背景就不畫
      const vis = () => {
        if (document.hidden) {
          cancelAnimationFrame(raf)
          raf = 0
        } else if (!raf && !dead) {
          last = performance.now()
          times = []
          raf = requestAnimationFrame(loop)
        }
      }
      document.addEventListener('visibilitychange', vis)
      undo.push(() => document.removeEventListener('visibilitychange', vis))
      if (document.hidden) return
      raf = requestAnimationFrame(loop)
    }
    boot().catch((e) => fail(e instanceof Error ? e.message : String(e)))
    return stop
  }, [forced, setLive, urls])

  useEffect(() => (want ? start() : undefined), [want, start])

  // 燈光氣氛、情報板上的東西、減少動態
  useEffect(() => {
    if (!scene) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => scene.setMood({ dim, decals, calm: mq.matches })
    f()
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [scene, dim, decals])

  // 自動測試與除錯（?qa=1）
  useEffect(() => {
    if (!scene || !new URLSearchParams(window.location.search).has('qa')) return
    const w = window as unknown as { __office3d?: OfficeScene }
    w.__office3d = scene
    return () => {
      delete w.__office3d
    }
  }, [scene])

  return <div ref={boxRef} className="pointer-events-none absolute inset-0" data-testid="office-3d-box" data-live={live} aria-hidden />
}
