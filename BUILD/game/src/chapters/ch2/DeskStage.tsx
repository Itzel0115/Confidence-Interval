// 簡報桌與情報牆共用的 1280×720 舞台（Batch 3.0-E）。
// 字幕、頂列、通話紀錄與選項沿用辦公室那一份（Ch2Office 只掛一次，疊在舞台上方）；這裡只管畫面與點選。
// 非 16:9：同一張淨景放大模糊鋪滿視窗，前景紙、手與點擊座標仍在等比的 16:9 舞台裡，不拉扁、不裁切。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ChoiceArea, Subtitles } from '../../components/Comms'
import { useEngine } from '../../engine'
import './desk.css'

const D = 'assets/ch2desk/'
/** 第一段用到的圖層（全部都在 media_manifest 裡；原檔見 ASSET_MANIFEST A84～A93、紅隼簡報內頁 A100～A104） */
export const DESK_ART = {
  desk: `${D}ch2_briefing_desk_clean_A84.webp`,
  cover: `${D}ch2_kestrel_cover_A85a.webp`,
  sheet: `${D}ch2_kestrel_inner_stack_A85b.webp`,
  curl: `${D}ch2_kestrel_page_curl_A85c.webp`,
  price: `${D}ch2_kestrel_price_sheet_A86.webp`,
  note: `${D}ch2_concierge_note_A87.webp`,
  phone: `${D}ch2_speakerphone_A88.webp`,
  chief: `${D}ch2_rainer_push_A89.webp`,
  ada: `${D}ch2_ada_hold_A90.webp`,
  milo: `${D}ch2_milo_slide_A91.webp`,
  board: `${D}ch2_harbour_board_A92.webp`,
  photo: `${D}ch2_board_photo_A93.webp`,
  pin: `${D}ch2_board_pin_A93.webp`,
  strip: `${D}ch2_board_strip_A93.webp`,
  pencil: `${D}ch2_board_pencil_A93.webp`,
  deck1: `${D}ch2_kestrel_p1_arrivals_A100.webp`,
  deck2: `${D}ch2_kestrel_p2_feed_A101.webp`,
  deck3: `${D}ch2_kestrel_p3_seven_A102.webp`,
  deck4: `${D}ch2_kestrel_p4_harbour_A103.webp`,
  seal: `${D}ch2_kestrel_seal_A104.webp`,
  ship: 'assets/illustrations/il_sp2_01_meridian_ship.webp',
  roche: 'assets/illustrations/il_sp2_06_roche_dossier.webp',
} as const
export const src = (p: string) => `./${p}`

/** 進 2304 室就先把圖層載進快取，走到桌前不會一張一張冒出來 */
let preloaded = false
export function preloadDeskArt() {
  if (preloaded) return
  preloaded = true
  ;[...Object.values(DESK_ART), ...SPEAKER_ART_SRC].forEach((p) => {
    const im = new Image()
    im.decoding = 'async'
    im.src = src(p)
  })
}

function useStageScale() {
  const [s, setS] = useState(() => Math.min(window.innerWidth / 1280, window.innerHeight / 720))
  useLayoutEffect(() => {
    const f = () => setS(Math.min(window.innerWidth / 1280, window.innerHeight / 720))
    f()
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return s
}

/** 把畫面座標換成舞台座標（1280×720） */
export function toStage(el: HTMLElement | null, clientX: number, clientY: number) {
  if (!el) return { x: 0, y: 0 }
  const r = el.getBoundingClientRect()
  return { x: ((clientX - r.left) * 1280) / r.width, y: ((clientY - r.top) * 720) / r.height }
}

/** 停住等玩家時，貼在目標旁的一個動詞（可點，等於直接做那件事） */
export interface Verb {
  text: string
  /** 舞台座標：字的左上角 */
  x: number
  y: number
  onClick?: () => void
  testid?: string
}

/** 有人在說話或正在選擇：動詞與停留提示都收起來 */
export function useIdle() {
  const { line, speaking, awaiting, choice } = useEngine()
  return !choice && !(line && (speaking || awaiting))
}

export function DeskStage({
  children,
  bg,
  pick = '',
  verb,
  exit,
  stageRef,
  testid,
}: {
  children: ReactNode
  /** 這一幕的淨景（非 16:9 時鋪滿兩側） */
  bg: string
  pick?: string
  verb?: Verb | null
  /** 回看時離開這一幕的出口（左下角一個字，不是工具列） */
  exit?: { text: string; onClick: () => void } | null
  stageRef?: React.RefObject<HTMLDivElement | null>
  testid: string
}) {
  const scale = useStageScale()
  const idle = useIdle()
  const own = useRef<HTMLDivElement>(null)
  const ref = stageRef ?? own
  // 舞台開著時把鍵盤焦點留在舞台上（Space 推進字幕不會被殘留焦點的按鈕吃掉）
  useEffect(() => {
    const el = document.activeElement as HTMLElement | null
    if (el && el !== document.body) el.blur()
  }, [])
  const stop = (fn?: () => void) => (e: React.MouseEvent) => {
    ;(e.currentTarget as HTMLElement).blur()
    e.stopPropagation()
    fn?.()
  }
  return (
    <div className="ch2d-veil z-[38]" data-testid={`${testid}-veil`}>
      <img className="ch2d-ext" src={src(bg)} alt="" aria-hidden draggable={false} />
      <div ref={ref} className="ch2d" data-pick={pick} style={{ transform: `scale(${scale})` }} data-testid={testid}>
        {children}
        {verb && idle && (
          <button className="ch2d-verb" style={{ left: verb.x, top: verb.y }} onClick={stop(verb.onClick)} tabIndex={verb.onClick ? 0 : -1} data-testid={verb.testid ?? 'desk-verb'}>
            {verb.text}
          </button>
        )}
        {exit && (
          <button className="ch2d-exit" onClick={stop(exit.onClick)} data-testid={`${testid}-exit`}>
            {exit.text}
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * 舞台用的字幕與選項：全遊戲共用的 Subtitles（辦公室同一款：字體、寬度、說話者、漸層、繼續提示）與 ChoiceArea，
 * 疊在舞台之上、對齊舞台下緣。同一畫面只掛一份（辦公室由 Ch2Office 掛；工作站的桌面由其控制器掛）。
 */
/** 字幕左側的講者小肖像（E.1）：艾達、米洛、賴納沿用辦公室半身像；奧斯卡用通話頭像（現在的他，不是 A95 舊照）。
 *  x／y／z：裁到頭肩的位置與放大倍數（相對肖像框）。 */
const SPEAKER_ART: Record<string, { src: string; x: number; y: number; z: number }> = {
  VERA: { src: 'assets/portraits/bust_ada_calm.webp', x: 44, y: 0, z: 2.05 },
  MILO: { src: 'assets/portraits/bust_milo_calm.webp', x: 47, y: 0, z: 2.05 },
  RAINER: { src: 'assets/portraits/bust_rainer_calm.webp', x: 54, y: 0, z: 2.05 },
  OSCAR: { src: 'assets/portraits/portrait_oscar_calm.webp', x: 60, y: 6, z: 1.55 },
}
export const SPEAKER_ART_SRC = Object.values(SPEAKER_ART).map((a) => a.src)

/** 當下講者：有字幕、沒有選項時才有；換句之間的空檔不收起，同一人續句不閃 */
function useSpeaker() {
  const { line, awaiting, speaking, choice } = useEngine()
  const live = !!line && (awaiting || speaking) && !choice
  const who = live && SPEAKER_ART[line!.speaker] ? line!.speaker : ''
  const [shown, setShown] = useState(who)
  useEffect(() => {
    if (who) {
      setShown(who)
      return
    }
    const t = window.setTimeout(() => setShown(''), choice ? 0 : 320)
    return () => window.clearTimeout(t)
  }, [who, choice])
  return shown
}

function SpeakerPortrait({ scale }: { scale: number }) {
  const who = useSpeaker()
  const a = who ? SPEAKER_ART[who] : null
  const h = 96 * scale
  const w = 84 * scale
  return (
    <div className="ch2d-speaker" style={{ width: w, height: h }} aria-hidden data-testid="speaker-portrait" data-speaker={who || undefined}>
      <AnimatePresence>
        {a && (
          <motion.img
            key={who}
            src={src(a.src)}
            alt=""
            draggable={false}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ width: `${a.z * 100}%`, left: `${50 - a.x * a.z}%`, top: `${-a.y * a.z}%` }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

/** portrait：字幕左側顯示講者小肖像（只在 2304 室的簡報桌與情報牆開） */
export function DeskHud({ testid = 'desk-hud', portrait = false }: { testid?: string; portrait?: boolean }) {
  const scale = useStageScale()
  const { choice } = useEngine()
  const w = 1280 * scale
  const h = 720 * scale
  return (
    <div
      className="pointer-events-none fixed z-[39]"
      style={{ left: `calc(50% - ${w / 2}px)`, top: `calc(50% - ${h / 2}px)`, width: w, height: h }}
      data-testid={testid}
    >
      <div className="absolute inset-x-0 bottom-5 flex justify-center px-4">
        <div className="pointer-events-auto relative w-[min(860px,90%)]">
          {portrait && <SpeakerPortrait scale={scale} />}
          <Subtitles variant="overlay" />
        </div>
      </div>
      {choice && (
        <div className="ch2d-choice pointer-events-auto absolute bottom-[112px] right-6 w-[min(380px,34%)]" data-testid="desk-choice">
          <ChoiceArea />
        </div>
      )}
    </div>
  )
}
