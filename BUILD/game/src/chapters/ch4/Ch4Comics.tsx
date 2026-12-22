// CH4 全螢幕動態漫畫：九號碼頭登船（第六章的 il_sp6_01）、倫德鐵橋夜車（A48）、兩位阿爾托博士（A49）、鹽倉開合橋（A52）、末班纜車（A53）。
// 撤離方向、開合橋與點酒三處在漫畫裡直接給選項（同步出現在右欄，任一邊點選即可）。
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { audio } from '../../audio/AudioManager'
import { LivingComicFrame, registerComicScene } from '../../components/Comic'
import { ASSET } from '../../components/Media'
import { useEngine } from '../../engine'
import type { ComicState } from '../../engine'
import { Ch4Plate, Ch4PlateFallback } from './Plates'

function ComicChoices({ variant = 'default' }: { variant?: 'default' | 'funicular' }) {
  const { choice } = useEngine()
  const cur = useRef(choice)
  cur.current = choice
  return (
    <AnimatePresence>
      {choice &&
        (variant === 'funicular' ? (
          <motion.div
            className="absolute inset-x-0 bottom-[104px] z-20 flex justify-center px-6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            data-testid="comic-choices"
            data-variant="funicular"
          >
            <div className="w-[min(720px,90vw)] text-center">
              {choice.prompt && (
                <div className="mb-2.5 font-serif-tc text-[12.5px] tracking-[0.22em] text-[#DCD4C4] drop-shadow-[0_2px_10px_#000]">
                  {choice.prompt}
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                {choice.options.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    disabled={o.disabled}
                    data-choice={o.id}
                    onClick={() => {
                      audio.uiTick()
                      if (cur.current === choice) choice.resolve(o.id)
                    }}
                    className="border border-[#B59E78]/35 bg-[#090E13]/78 px-3.5 py-2.5 text-center font-serif-tc text-[#D4CEC2] backdrop-blur-[10px] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B59E78] hover:bg-[#141E27]/94 disabled:opacity-45"
                  >
                    <div className="text-[14.5px] font-medium text-[#DCD4C4]">{o.label}</div>
                    {o.sub && <div className="mt-1 text-[11px] text-[#7F8D96]">{o.sub}</div>}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            className="absolute inset-x-0 bottom-[150px] z-20 flex justify-center px-6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            data-testid="comic-choices"
          >
            <div className="w-[min(560px,86vw)] space-y-1.5 bg-[#0D141A]/88 px-4 py-3 shadow-[0_18px_40px_rgba(0,0,0,0.6)]">
              {choice.prompt && <div className="font-serif-tc text-[12.5px] tracking-[0.2em] text-[#C8A679]">{choice.prompt}</div>}
              {choice.options.map((o) => (
                <button key={o.id} className="choice" disabled={o.disabled} data-choice={o.id} onClick={() => cur.current === choice && choice.resolve(o.id)}>
                  <div>{o.label}</div>
                  {o.sub && <div className="text-[11px] text-[#8FA1AB]">{o.sub}</div>}
                </button>
              ))}
            </div>
          </motion.div>
        ))}
    </AnimatePresence>
  )
}

const Vignette = ({ k = 0.8 }: { k?: number }) => <div className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 230px 80px rgba(9,13,18,${k})` }} />

function NightTrain({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch4-night-train">
      <Ch4Plate id="il_sp4_02_night_train" rain="heavy" kenBurns={0.06} className="absolute inset-0 h-full w-full" />
      <motion.div
        className="pointer-events-none absolute inset-y-0 w-[30%]"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(245,231,196,0.10), transparent)' }}
        initial={{ left: '-30%' }}
        animate={{ left: step >= 1 ? '110%' : '60%' }}
        transition={{ duration: 2.6, ease: 'easeInOut' }}
      />
      <Vignette />
    </div>
  )
}
/** 21:05 九號碼頭登船（場一，製作人 12/19）：穿大衣的背影在雨裡走上登船棧橋。這張是第六章的圖，第六章會再出現一次。 */
export const PIER_BOARDING = 'il_sp6_01_pier_boarding'
function PierBoarding() {
  return (
    <div className="absolute inset-0" data-testid="ch4-pier-boarding">
      <LivingComicFrame src={ASSET.illustration(PIER_BOARDING)} rain="normal" kenBurns={0.05} className="absolute inset-0 h-full w-full" fallback={<Ch4PlateFallback id="il_sp4_05_gangway_guards" rain="normal" />} />
      <Vignette />
    </div>
  )
}
// 第二輪場四（製作人 12/18）：21:58 登船口換成 A111（真博士在雨中遞證件），簽到卡疊在右上角；083 之後切到 A112（少校在圖書室接電話回頭），播 083A。
// step 0：A111；step 1：簽到卡；step 2：A112。
export const A111_SRC = 'assets/ch4stage/ch4_aalto_checkpoint_A111.webp'
export const A112_SRC = 'assets/ch4stage/ch4_dask_turn_A112.webp'
export const CHECKIN_TITLE = '登船口簽到・21:58'
export const GANGWAY_TAG = '21:58 子午線號登船口'
/** A112 是圖書室：切過去時標籤跟著換 */
export const DASK_TAG = '21:58 子午線號七層圖書室'
function AaltoGangway({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch4-aalto-gangway" data-step={step}>
      <LivingComicFrame src={A111_SRC} rain="normal" kenBurns={0.05} className="absolute inset-0 h-full w-full" fallback={<Ch4PlateFallback id="il_sp4_03_aalto_gangway" rain="normal" />} />
      <AnimatePresence>
        {step === 1 && (
          <motion.div
            className="absolute right-[5%] top-[9%] w-[min(300px,34vw)] bg-[#E8E0CF] px-4 py-3 text-[#242D35] shadow-[0_20px_44px_rgba(0,0,0,0.6)]"
            initial={{ opacity: 0, y: -10, rotate: 2 }}
            animate={{ opacity: 1, y: 0, rotate: 1 }}
            exit={{ opacity: 0 }}
            data-testid="ch4-gangway-checkin"
          >
            <div className="font-serif-tc text-[12px] font-bold tracking-[0.3em]">{CHECKIN_TITLE}</div>
            <div className="mt-1.5 font-mono text-[12px] leading-relaxed">
              <div>21:05　P. AALTO　已登船</div>
              <div className="text-[#7A2926]">21:58　P. AALTO　重複</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {step >= 2 && (
          <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} data-testid="ch4-dask-turn">
            <LivingComicFrame src={A112_SRC} rain="none" kenBurns={0.04} className="absolute inset-0 h-full w-full" fallback={<div className="absolute inset-0 bg-[#141C24]" />} />
          </motion.div>
        )}
      </AnimatePresence>
      <Vignette />
      <ComicChoices />
    </div>
  )
}
function Drawbridge({ step }: { step: number }) {
  return (
    <div className="absolute inset-0" data-testid="ch4-drawbridge">
      <Ch4Plate id="il_sp4_06_drawbridge" rain="heavy" kenBurns={0.05} className="absolute inset-0 h-full w-full" />
      <motion.div
        className="pointer-events-none absolute right-[22%] top-[18%] h-4 w-4 rounded-full"
        style={{ background: '#D0837B' }}
        animate={{ opacity: [0.2, 1, 0.2] }}
        transition={{ repeat: Infinity, duration: 0.42 }}
      />
      {step >= 1 && (
        <motion.div className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.4, 0] }} transition={{ duration: 0.6 }} style={{ background: 'rgba(233,217,180,0.5)' }} />
      )}
      <Vignette />
      <ComicChoices />
    </div>
  )
}
function Funicular({ step }: { step: number }) {
  const reduce = useReducedMotion() ?? false
  const closed = step >= 1
  useEffect(() => {
    if (closed) audio.funicularClose()
  }, [closed])
  const woodFrameStyle = {
    border: '24px solid #241913',
    boxShadow: 'inset 0 0 0 1.5px rgba(181,158,120,0.30), inset 0 0 42px rgba(8,13,19,0.68)',
    background: 'linear-gradient(125deg, rgba(205,220,232,0.08) 0%, rgba(205,220,232,0.01) 38%, rgba(10,16,22,0.24) 100%)',
    backdropFilter: 'blur(1px)',
  } as const
  const handleStyle = {
    top: '52%',
    width: 9,
    height: 74,
    borderRadius: 4,
    background: 'linear-gradient(90deg, #5C482D, #C7B185 45%, #725937)',
    boxShadow: '0 4px 12px rgba(0,0,0,0.78)',
  } as const
  return (
    <motion.div
      className="absolute inset-0 overflow-hidden bg-[#070B0F]"
      animate={closed && !reduce ? { y: [0, 2.5, -1, 0], scale: [1, 1.004, 1, 1] } : { y: 0, scale: 1 }}
      transition={closed && !reduce ? { delay: 0.76, duration: 0.24, ease: 'easeOut' } : { duration: 0 }}
      data-testid="ch4-funicular"
      data-closed={closed ? 1 : 0}
    >
      <Ch4Plate id="il_sp4_07_funicular_doors" rain="normal" kenBurns={0.04} className="absolute inset-0 h-full w-full" />
      {/* 左扇深胡桃木＋舊黃銅手把微霧雨玻車門 */}
      <motion.div
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2"
        style={{
          borderRight: '13px solid #140F0C',
          boxShadow: 'inset -1.5px 0 0 rgba(181,158,120,0.36), 14px 0 32px rgba(0,0,0,0.72)',
        }}
        initial={false}
        animate={{ x: closed ? '0%' : '-78%' }}
        transition={{ duration: reduce ? 0 : 0.82, ease: [0.22, 1, 0.36, 1] }}
        data-testid="funicular-door-left"
      >
        <div className="absolute inset-0" style={woodFrameStyle} />
        <div className="absolute right-[19px]" style={handleStyle} />
      </motion.div>
      {/* 右扇深胡桃木＋舊黃銅手把微霧雨玻車門 */}
      <motion.div
        className="pointer-events-none absolute inset-y-0 right-0 w-1/2"
        style={{
          borderLeft: '13px solid #140F0C',
          boxShadow: 'inset 1.5px 0 0 rgba(181,158,120,0.36), -14px 0 32px rgba(0,0,0,0.72)',
        }}
        initial={false}
        animate={{ x: closed ? '0%' : '78%' }}
        transition={{ duration: reduce ? 0 : 0.82, ease: [0.22, 1, 0.36, 1] }}
        data-testid="funicular-door-right"
      >
        <div className="absolute inset-0" style={woodFrameStyle} />
        <div className="absolute left-[19px]" style={handleStyle} />
      </motion.div>
      {/* 鎖合瞬間中線黃銅門縫細閃反光 */}
      {closed && !reduce && (
        <motion.div
          className="pointer-events-none absolute inset-y-0 left-1/2 -ml-px w-[2px]"
          style={{ background: 'linear-gradient(180deg, transparent, rgba(220,206,174,0.82), transparent)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ delay: 0.76, duration: 0.55, ease: 'easeOut' }}
          data-testid="funicular-seam-glint"
        />
      )}
      <Vignette k={0.62} />
      <ComicChoices variant="funicular" />
    </motion.div>
  )
}

let registered = false
export function registerCh4Comics() {
  if (registered) return
  registered = true
  registerComicScene('ch4_pier_boarding', { tag: () => '21:05 九號碼頭・子午線號登船口', render: () => <PierBoarding /> })
  registerComicScene('ch4_night_train', { tag: () => '21:16 倫德鐵橋・N37', render: (c: ComicState) => <NightTrain step={c.step} /> })
  registerComicScene('ch4_aalto_gangway', { tag: (c: ComicState) => (c.step >= 2 ? DASK_TAG : GANGWAY_TAG), render: (c: ComicState) => <AaltoGangway step={c.step} /> })
  registerComicScene('ch4_drawbridge', { tag: () => '22:29 鹽倉開合橋', render: (c: ComicState) => <Drawbridge step={c.step} /> })
  registerComicScene('ch4_funicular', { tag: () => '22:41 上城纜車下站', render: (c: ComicState) => <Funicular step={c.step} /> })
}
