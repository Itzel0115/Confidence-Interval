// CH2 回電決定的畫面：判讀卡翻出來的下半頁（今晚這一題），以及工作站中欄上方的擴音電話與安布拉飯店接送單。
// 打不打不用選單：點擴音電話＝請他打，點接送單＝收起來。鍵盤照 3.2 的慣例：方向鍵在可點的東西之間移動，Enter 或空白鍵點下去。
// 美術沿用既有原畫：A88 擴音電話、A87 便箋（與 3.2 手上那張原單同一張），字一律程式排印。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { DESK_ART, src } from './DeskStage'
import { SlipInk, SlipPencil } from './PickupSlip'
import { AMBRA_PENCIL } from './n32view'
import { CALL_PENCIL, HOVER, KEEP_PENCIL, PRIORS, TONIGHT_PRIOR, TONIGHT_Q, tonightLines } from './ambra33'
import type { AmbraChoice, LyingRow, Prior } from './ambra33'
import './callback33.css'

/** 方向鍵在 [data-cb33] 之間移動焦點（沒有焦點時從第一個開始）；只在 on 時攔 */
function useArrowFocus(on: boolean) {
  useEffect(() => {
    if (!on) return
    const h = (ev: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return
      const items = [...document.querySelectorAll<HTMLElement>('[data-cb33]')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null)
      if (!items.length) return
      ev.preventDefault()
      const i = items.indexOf(document.activeElement as HTMLElement)
      const d = ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 1
      items[i < 0 ? (d > 0 ? 0 : items.length - 1) : (i + d + items.length) % items.length].focus()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [on])
}

/**
 * 判讀卡的下半頁（今晚這一題）：C002b 播完往下翻出來。鉛筆寫「夜班禮賓在說謊嗎」「我原本覺得」，後面四個數字可以圈；
 * 滑過或方向鍵停在上面先預覽下面三行，點下去（或 Enter）才算數。選定後依序寫出勝算、現在、保守算。
 * 讀檔回到同一拍時直接是翻開的，已選的數字圈著（unfold＝false）。
 */
export function CardTonight({ prior, choosing, unfold, row, onPick }: { prior: Prior | null; choosing: boolean; unfold: boolean; row: LyingRow; onPick: (p: Prior) => void }) {
  const reduced = useReducedMotion()
  const [hover, setHover] = useState<Prior | null>(null)
  useArrowFocus(choosing)
  useEffect(() => {
    if (!choosing) setHover(null)
  }, [choosing])
  const shown = prior ?? hover
  const t = shown ? tonightLines(shown, row) : null
  return (
    <motion.div
      className="cb33-tonight paper-sheet"
      style={{ transformOrigin: '50% 0', transformPerspective: 900 }}
      initial={unfold && !reduced ? { rotateX: -96, opacity: 0.4 } : false}
      animate={{ rotateX: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.3, 0.7, 0.3, 1] }}
      data-testid="cb33-tonight"
    >
      <div className="cb33-tonight-q" data-tonight-q>
        {TONIGHT_Q}
      </div>
      <div className="cb33-tonight-prior" role="group" aria-label={`${TONIGHT_Q}，${TONIGHT_PRIOR}`}>
        <span>{TONIGHT_PRIOR}</span>
        {PRIORS.map((p) => (
          <button
            key={p}
            className={`cb33-pick ${prior === p ? 'on' : ''} ${hover === p && !prior ? 'hover' : ''}`}
            disabled={!choosing}
            data-cb33={choosing ? '' : undefined}
            data-testid={`cb33-prior-${p}`}
            onMouseEnter={() => choosing && setHover(p)}
            onMouseLeave={() => setHover((h) => (h === p ? null : h))}
            onFocus={() => choosing && setHover(p)}
            onBlur={() => setHover((h) => (h === p ? null : h))}
            onClick={(e) => {
              if (!choosing) return
              e.currentTarget.blur()
              onPick(p)
            }}
          >
            {p}%
          </button>
        ))}
      </div>
      <div className={`cb33-tonight-lines ${prior ? '' : 'preview'}`} data-testid={prior ? 'cb33-card-pencil' : undefined} data-prior={t?.prior} data-post={t?.post} data-low={t?.low}>
        {t &&
          [t.odds, t.now, t.cons].map((line, i) => (
            <motion.span
              key={`${shown}-${i}`}
              className={i === 1 ? 'now' : ''}
              initial={prior && !reduced ? { opacity: 0, x: -4 } : false}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: prior ? 0.15 + i * 0.4 : 0 }}
            >
              {line}
            </motion.span>
          ))}
      </div>
    </motion.div>
  )
}

export type TrayStage = 'offer' | 'choose' | AmbraChoice
/**
 * 中欄上方：擴音電話（奧斯卡在線上，燈一直亮著）與安布拉飯店的接送單。
 * choose 時兩樣東西都可以點，滑鼠移上去或鍵盤停在上面才出現動詞。
 */
export function CallbackTray({ stage, pencil, onPick }: { stage: TrayStage; pencil: boolean; onPick: (c: AmbraChoice) => void }) {
  const choosing = stage === 'choose'
  const [hover, setHover] = useState<AmbraChoice | null>(null)
  useArrowFocus(choosing)
  useEffect(() => {
    if (!choosing) setHover(null)
  }, [choosing])
  const kept = stage === 'keep'
  const bind = (c: AmbraChoice) => ({
    onMouseEnter: () => choosing && setHover(c),
    onMouseLeave: () => setHover((h) => (h === c ? null : h)),
    onFocus: () => choosing && setHover(c),
    onBlur: () => setHover((h) => (h === c ? null : h)),
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!choosing) return
      e.currentTarget.blur()
      onPick(c)
    },
  })
  return (
    <motion.div className="cb33-tray" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} data-testid="cb33-tray" data-stage={stage}>
      <button
        className={`cb33-phone ${choosing ? 'hot' : ''}`}
        disabled={!choosing}
        aria-label={choosing ? `擴音電話：${HOVER.call}` : '擴音中・奧斯卡'}
        data-cb33={choosing ? '' : undefined}
        data-testid="cb33-phone"
        {...bind('call')}
      >
        <img src={src(DESK_ART.phone)} alt="" draggable={false} />
        <i aria-hidden />
        {hover === 'call' && <em className="ch2d-verb cb33-verb">{HOVER.call}</em>}
      </button>
      <motion.button
        className={`cb33-slip ${choosing ? 'hot' : ''}`}
        disabled={!choosing}
        aria-label={choosing ? `安布拉飯店的接送單：${HOVER.keep}` : '安布拉飯店的接送單'}
        data-cb33={choosing ? '' : undefined}
        data-testid="cb33-slip"
        data-kept={kept}
        initial={false}
        animate={kept ? { x: 46, y: 34, rotate: 9, scale: 0.84 } : { x: 0, y: 0, rotate: -4, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        {...bind('keep')}
      >
        <img src={src(DESK_ART.note)} alt="" draggable={false} />
        <SlipInk i={0} lit={['dest']}>
          <SlipPencil lines={AMBRA_PENCIL} at="top" />
        <AnimatePresence>
          {pencil && stage === 'call' && (
            <motion.span key="call" className="sl-pencil foot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} data-testid="cb33-slip-call">
              {CALL_PENCIL.map((t) => (
                <i key={t}>{t}</i>
              ))}
            </motion.span>
          )}
          {kept && (
            <motion.span key="keep" className="sl-pencil q" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.35 }} data-testid="cb33-slip-keep">
              {KEEP_PENCIL}
            </motion.span>
          )}
        </AnimatePresence>
        </SlipInk>
        {hover === 'keep' && <em className="ch2d-verb cb33-verb">{HOVER.keep}</em>}
      </motion.button>
    </motion.div>
  )
}
