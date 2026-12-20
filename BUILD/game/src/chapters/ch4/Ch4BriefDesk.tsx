// CH4 簡報桌（場一，製作人 12/19）：2304 室中間那張桌子的第一人稱畫面，桌上一台擴音電話。
// 玩家按擴音鍵接通奧斯卡（電話上顯示「奧斯卡・白鴿洗衣店」）；夫人打進來，電話上多一行「范德堡夫人（電話）」；
// 夫人講到夜車（014）時夜車那張圖滑到桌上，講到船和圖書室（015）時另外兩張滑到桌上（原本序幕的三格）。
// 桌子和電話的圖借第二章（ch2/DeskStage 的 DESK_ART），這裡只讀不改；版面、樣式是這一章自己的（ch4desk.css）。
// 播哪幾句由 Ch4Office 照 briefFlow.deskBeats 播；這個元件只管畫面和那一顆擴音鍵。字幕用 2304 室那一份（疊在上面）。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useLayoutEffect, useState } from 'react'
import { SPEAKER_ZH } from '../../components/Comms'
import { ASSET } from '../../components/Media'
import { useEngine } from '../../engine'
import { subtitleText } from '../../logic/subtitle'
import { DESK_ART, src } from '../ch2/DeskStage'
import { DESK_SPEAKER } from './briefFlow'
import './ch4desk.css'

/** 三張圖：照片、圖下的小字、落在桌上的位置（舞台座標，左上角）與角度 */
export const DESK_PHOTOS = [
  { id: 'train', path: ASSET.illustration('il_sp4_02_night_train'), caption: 'N37 夜車・倫德鐵橋', x: 96, y: 236, r: -5, from: { x: -420, y: 60 } },
  { id: 'ship', path: DESK_ART.ship, caption: '子午線號・九號碼頭', x: 432, y: 124, r: 3, from: { x: 0, y: -380 } },
  { id: 'library', path: ASSET.illustration('il_sp4_01_library'), caption: '子午線號・七層圖書室', x: 470, y: 352, r: -2, from: { x: 0, y: 420 } },
] as const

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

export function Ch4BriefDesk({
  connected,
  vdb,
  photos,
  onPhone,
}: {
  /** 已按擴音鍵接通奧斯卡 */
  connected: boolean
  /** 夫人在線上（電話上多一行） */
  vdb: boolean
  /** 桌上已經有幾張圖 */
  photos: 0 | 1 | 3
  /** 按擴音鍵；接通之後是 undefined */
  onPhone?: () => void
}) {
  const scale = useStageScale()
  const { line, speaking, awaiting, choice } = useEngine()
  const idle = !choice && !(line && (speaking || awaiting))
  const reduced = useReducedMotion()
  // 舞台開著時把鍵盤焦點留在舞台上（空白鍵推字幕不會被殘留焦點的按鈕吃掉）
  useEffect(() => {
    const el = document.activeElement as HTMLElement | null
    if (el && el !== document.body) el.blur()
  }, [])
  const press = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur()
    e.stopPropagation()
    onPhone?.()
  }
  return (
    <motion.div className="ch4d-veil z-[38]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }} data-testid="ch4-desk-veil">
      <img className="ch4d-ext" src={src(DESK_ART.desk)} alt="" aria-hidden draggable={false} />
      <div className="ch4d" style={{ transform: `scale(${scale})` }} data-testid="ch4-desk" data-connected={connected ? 1 : 0} data-vdb={vdb ? 1 : 0} data-photos={photos}>
        <img className="ch4d-bg" src={src(DESK_ART.desk)} alt="2304 室簡報桌" draggable={false} />
        {DESK_PHOTOS.map((p, i) =>
          i < photos ? (
            <motion.figure
              key={p.id}
              className="ch4d-pic m-0"
              style={{ left: p.x, top: p.y }}
              initial={reduced ? { opacity: 0, rotate: p.r } : { x: p.from.x, y: p.from.y, rotate: p.r * 3, opacity: 0.4 }}
              animate={{ x: 0, y: 0, rotate: p.r, opacity: 1 }}
              transition={reduced ? { duration: 0.4 } : { duration: 0.7, ease: [0.2, 0.7, 0.24, 1], delay: i === 2 ? 0.35 : 0 }}
              data-testid={`desk-photo-${p.id}`}
            >
              <img src={src(p.path)} alt="" draggable={false} />
              <span>{p.caption}</span>
            </motion.figure>
          ) : null,
        )}
        <button
          className={`ch4d-phone ${!connected ? 'hot' : ''}`}
          aria-label={connected ? '擴音中・奧斯卡' : '按擴音鍵接通奧斯卡'}
          aria-pressed={connected}
          onClick={press}
          disabled={connected}
          data-testid="ch4-desk-phone"
        >
          <img src={src(DESK_ART.phone)} alt="" draggable={false} />
          <i />
        </button>
        <AnimatePresence>
          {connected && (
            <motion.div className="ch4d-caller" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} data-testid="ch4-desk-caller">
              <small>擴音中</small>
              <div data-live="1">奧斯卡・白鴿洗衣店</div>
              <AnimatePresence>
                {vdb && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} data-live="1" data-testid="ch4-desk-caller-vdb">
                    范德堡夫人（電話）
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
        {!connected && idle && (
          <button className="ch4d-verb" style={{ left: 880, top: 248 }} onClick={press} data-testid="verb-speaker">
            按擴音鍵
          </button>
        )}
        <div className="ch4d-shade" />
      </div>
    </motion.div>
  )
}

/** 2304 室字幕（Comms 的 overlay 那一款，字體、寬度、漸層、繼續提示一樣），只有名字照簡報桌的寫法：
 *  夫人寫「范德堡夫人（電話）」，其他人照全遊戲的「名字・效果」。共用的 Subtitles 不動。 */
const FX_ZH: Record<string, string> = { phone: '電話', pa: '廣播', radio: '無線電' }
export function deskSpeakerLabel(speaker: string, radio: boolean, fx: string): { name: string; fx: string | null } {
  const own = DESK_SPEAKER[speaker]
  if (own) return { name: own, fx: null }
  return { name: SPEAKER_ZH[speaker as keyof typeof SPEAKER_ZH] ?? speaker, fx: radio ? (FX_ZH[fx] ?? null) : null }
}
export function DeskSubtitles() {
  const { line, skipLine, awaiting, speaking, subEn } = useEngine()
  const active = awaiting || speaking
  const who = line ? deskSpeakerLabel(line.speaker, !!line.radio, line.audio_fx) : null
  return (
    <AnimatePresence>
      {line && who && active && (
        <motion.div
          key="sub"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="relative cursor-pointer px-8 pb-6 pt-3 text-center"
          style={{ background: 'radial-gradient(ellipse 72% 85% at 50% 55%, rgba(8,13,18,0.86) 0%, rgba(8,13,18,0.52) 65%, transparent 100%)' }}
          onClick={(e) => {
            e.stopPropagation()
            skipLine()
          }}
          aria-live="polite"
          data-testid="subtitle-box"
        >
          <div className="font-serif-tc text-[12px] tracking-[0.36em] text-[#C8A679]" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }} data-testid="subtitle-speaker">
            {who.name}
            {who.fx && <span className="ml-2 tracking-[0.18em] text-[#A2AEB5]">・{who.fx}</span>}
          </div>
          <div
            className="font-serif-tc sub-balance mx-auto mt-1 max-w-[44em] text-[19.5px] leading-[1.68] text-[#F7F3EA]"
            style={{ textShadow: '0 2px 14px rgba(0,0,0,0.98), 0 0 28px rgba(0,0,0,0.88)' }}
            data-testid="subtitle"
          >
            {subtitleText(line.zh)}
          </div>
          {subEn && (
            <div className="sub-balance mx-auto mt-1 max-w-[54em] text-[12.5px] italic leading-snug text-[#B0BBC1]" style={{ textShadow: '0 2px 8px rgba(0,0,0,0.95)' }}>
              {line.en_final ?? line.en_draft}
            </div>
          )}
          {awaiting && (
            <div className="hint-pulse absolute bottom-1 right-4 font-serif-tc text-[11px] tracking-[0.22em] text-[#C8A679]/90" data-testid="advance-hint">
              點擊或按 Space 繼續 ▸
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
